import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MODEL_STATUSES, STATUS_INFO, buildNodesFromMessages } from '../lib/outline-core.mjs';
import { attachBranchNodes } from './branches.mjs';
import {
  buildOutlinePayload,
  getBrainDir,
  loadSession,
  readAntigravityTranscriptMessages,
  refineOutline,
  syncSessionFromTranscript
} from './store.mjs';

const DEFAULT_MODEL = 'Gemini Hydrogen (Low)';
const REFINE_MAX_CHARS = 20000;
const REFINE_TIMEOUT_MS = 75000;

const inFlightRefines = new Set();

export function resolveAgyBinary() {
  const candidates = [
    process.env.OUTLINE_SIDEBAR_AGY_BIN,
    path.join(os.homedir(), '.local', 'bin', 'agy'),
    '/opt/homebrew/bin/agy',
    '/usr/local/bin/agy'
  ].filter(Boolean);
  for (const c of candidates) {
    try {
      if (fs.existsSync(c)) return c;
    } catch {
      // Ignore probe error
    }
  }
  return 'agy';
}

export function serializeSessionForRefine(sessionOrNodes, maxChars = REFINE_MAX_CHARS) {
  const nodes = Array.isArray(sessionOrNodes)
    ? sessionOrNodes
    : Array.isArray(sessionOrNodes && sessionOrNodes.nodes)
      ? sessionOrNodes.nodes
      : [];
  const branchesByParent = new Map();
  for (const n of nodes) {
    if (n && (n.kind === 'subagent' || n.kind === 'swarm') && n.parentId) {
      if (!branchesByParent.has(n.parentId)) branchesByParent.set(n.parentId, []);
      branchesByParent.get(n.parentId).push(n.title);
    }
  }
  const turns = nodes
    .filter((n) => n && !n.isTopicGroup && n.kind !== 'subagent' && n.kind !== 'swarm')
    .map((n, idx) => {
      const item = {
        turn: idx + 1,
        title: String(n.title || '').slice(0, 80),
        user: String(n.userPreview || n.title || '').slice(0, 320),
        conclusion: String(n.conclusion || '').slice(0, 260)
      };
      if (Array.isArray(n.openItems) && n.openItems.length > 0) {
        item.openItems = n.openItems.slice(0, 4);
      }
      if (Array.isArray(n.touchedFiles) && n.touchedFiles.length > 0) {
        item.files = n.touchedFiles.slice(0, 6).map((f) => String(f).split(/[\\/]/).pop());
      }
      if (n.verifiedByCommand) item.verified = true;
      if (n.isStatusManual && n.status) item.status = n.status;
      const kids = branchesByParent.get(n.id);
      if (kids && kids.length > 0) item.branches = kids.slice(0, 5);
      return item;
    });

  if (turns.length === 0) return '[]';
  let json = JSON.stringify(turns);
  if (json.length <= maxChars) return json;

  const kept = [turns[0]];
  let budget = maxChars - JSON.stringify(kept).length;
  const tail = [];
  for (let i = turns.length - 1; i >= 1; i -= 1) {
    const cost = JSON.stringify(turns[i]).length + 2;
    if (cost > budget) break;
    tail.unshift(turns[i]);
    budget -= cost;
  }
  return JSON.stringify([...kept, ...tail]);
}

export function buildRefinePrompt(serializedTurns) {
  const statusList = MODEL_STATUSES.map((st) => `${st}(${STATUS_INFO[st].meaning})`).join(', ');
  return [
    'You are an outline organizer. Group the following conversation turns into a clean topic tree.',
    'Rules:',
    '- Output ONLY valid JSON: {"sessionTitle":"short overall title <= 20 chars","topics":[{"title":"...","children":[{"title":"...","sourceTurns":[1],"status":"DONE","question":"...","conclusion":"...","openItems":[]}]}]}',
    '- No markdown fences, no commentary, no preamble.',
    '- Max 3 levels total (root topic -> turn -> optional sub-problem).',
    '- sessionTitle: concise overall title for the whole conversation (<= 20 chars, same language as the conversation).',
    '- One root block = one distinct task or subject (clean group header noun phrase title <= 20 chars; leave conclusion/question/openItems empty on roots that have children).',
    '- Every input turn `turn` number MUST be mapped via `sourceTurns: [N]` (or `[N, M]` if merged) on its child node so pins, files, and command verification stay attached.',
    '- Child turns use concise verb-first titles <= 24 chars in the SAME language as the conversation.',
    `- Optional status per node (one of: ${statusList}).`,
    '- ONLY include `openItems` that remain genuinely unresolved at the END of the conversation; if an earlier question or choice was answered/decided in a later turn, set `openItems: []`.',
    '- Preserve snake_case identifiers verbatim (do NOT strip underscores `_`).',
    '- Put concise settled findings in conclusion (1 sentence) and analytical user questions in question (ending with ?/？).',
    '',
    'Conversation turns JSON:',
    serializedTurns
  ].join('\n');
}

export function parseRefinedPayloadJson(rawStdout) {
  let candidate = String(rawStdout || '').trim();
  if (!candidate) {
    throw new Error('Lightweight model returned empty output.');
  }
  let outerSessionTitle = '';
  // Unwrap `agy --output-format json` envelope `{ status, response }`
  try {
    const outer = JSON.parse(candidate);
    if (outer && typeof outer === 'object' && !Array.isArray(outer)) {
      if (outer.status && outer.status !== 'SUCCESS' && !outer.response) {
        throw new Error(`Refine model status: ${outer.status}`);
      }
      if (typeof outer.response === 'string') {
        candidate = outer.response.trim();
      } else if (Array.isArray(outer.topics)) {
        if (outer.topics.length === 0) throw new Error('Refined topics array is empty.');
        return {
          topics: outer.topics,
          sessionTitle: typeof outer.sessionTitle === 'string' ? outer.sessionTitle.trim() : ''
        };
      }
    }
  } catch (err) {
    if (err && /Refine model status|Refined topics array/.test(err.message)) throw err;
  }

  candidate = candidate
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  let parsed = null;
  try {
    parsed = JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      parsed = JSON.parse(candidate.slice(start, end + 1));
    }
  }

  const topics = parsed && Array.isArray(parsed.topics) ? parsed.topics : null;
  if (!topics || topics.length === 0) {
    throw new Error('Model response did not contain a non-empty topics array.');
  }
  outerSessionTitle = parsed && typeof parsed.sessionTitle === 'string' ? parsed.sessionTitle.trim() : '';
  return { topics, sessionTitle: outerSessionTitle };
}

export function parseRefinedTopicsJson(rawStdout) {
  return parseRefinedPayloadJson(rawStdout).topics;
}

function defaultExecRunner(prompt, model) {
  const bin = resolveAgyBinary();
  const args = [
    '--disable-slash-commands',
    '--model',
    model,
    '--output-format',
    'json',
    '--print-timeout',
    '60s',
    `-p=${prompt}`
  ];
  return new Promise((resolve, reject) => {
    execFile(
      bin,
      args,
      { timeout: REFINE_TIMEOUT_MS, maxBuffer: 4 * 1024 * 1024, env: { ...process.env } },
      (err, stdout, stderr) => {
        if (err) {
          reject(new Error(String((stderr || err.message || err)).trim().slice(0, 240)));
          return;
        }
        resolve(stdout);
      }
    );
  });
}

export async function refineSessionWithLightweightModel(
  conversationId,
  { runner = defaultExecRunner, model = process.env.OUTLINE_SIDEBAR_REFINE_MODEL || DEFAULT_MODEL } = {}
) {
  if (inFlightRefines.has(conversationId)) {
    throw new Error('Refinement is already running for this conversation.');
  }
  inFlightRefines.add(conversationId);
  try {
    let session = loadSession(conversationId);
    if (!session.nodes || session.nodes.length === 0) {
      session = syncSessionFromTranscript(conversationId, { force: true });
    }
    const roots = session.workspace ? [session.workspace] : [];
    const rawMsgs = readAntigravityTranscriptMessages(conversationId, roots);
    const freshTurns = rawMsgs.length > 0 ? buildNodesFromMessages(rawMsgs, roots) : [];
    const inputSource =
      freshTurns.length > 0
        ? attachBranchNodes(freshTurns, { conversationId, brainDir: getBrainDir() })
        : session;
    const serialized = serializeSessionForRefine(inputSource);
    if (serialized === '[]') {
      throw new Error('No conversation turns available to refine.');
    }
    const prompt = buildRefinePrompt(serialized);
    const rawOutput = await runner(prompt, model);
    const { topics, sessionTitle } = parseRefinedPayloadJson(rawOutput);
    return refineOutline(conversationId, topics, { sessionTitle });
  } finally {
    inFlightRefines.delete(conversationId);
  }
}

export function buildEmptyOrCurrentPayload(conversationId, lens = 'all') {
  return buildOutlinePayload(loadSession(conversationId), lens);
}
