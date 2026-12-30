import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildNodesFromMessages } from '../lib/outline-core.mjs';
import { synthesizeGlobalSessions } from '../lib/global-synthesis.mjs';
import {
  REFINE_OUTPUT_JSON_SCHEMA,
  buildRefinePrompt,
  parseRefinedPayloadJson,
  serializeSessionForRefine
} from '../lib/refine-core.mjs';
import {
  createNdjsonLineSplitter,
  createRefineOrchestrator,
  detachChildProcess
} from '../lib/refine-runner.mjs';
import { readWorkBuddySessionBundle } from './workbuddy-db.mjs';
import {
  loadWorkBuddySession,
  refineWorkBuddyOutline,
  syncWorkBuddySession
} from './workbuddy-store.mjs';

const REFINE_TIMEOUT_MS = 90000;
const orchestrator = createRefineOrchestrator();
export const controlAutoRefine = orchestrator.controlAuto;

export function getWorkBuddyRefineProgress(sessionId) {
  return orchestrator.getProgress(sessionId);
}

/**
 * Parse a single NDJSON line emitted by `codebuddy --output-format stream-json --include-partial-messages`.
 */
export function parseWorkBuddyStreamJsonChunk(line) {
  const trimmed = String(line || '').trim();
  if (!trimmed || !trimmed.startsWith('{')) return { kind: 'ignored' };
  let ev;
  try {
    ev = JSON.parse(trimmed);
  } catch {
    return { kind: 'ignored' };
  }
  if (!ev || typeof ev !== 'object') return { kind: 'ignored' };
  if (ev.type === 'stream_event' && ev.event && typeof ev.event === 'object') {
    const delta = ev.event.delta;
    if (delta && delta.type === 'text_delta' && typeof delta.text === 'string' && delta.text) {
      return { kind: 'delta', text: delta.text };
    }
    return { kind: 'init' };
  }
  if (ev.type === 'content_block_delta' && ev.delta && ev.delta.type === 'text_delta' && typeof ev.delta.text === 'string') {
    return { kind: 'delta', text: ev.delta.text };
  }
  if (ev.type === 'system') return { kind: 'init' };
  if (ev.type === 'result' && ev.is_error) {
    const msg = (Array.isArray(ev.errors) && ev.errors[0]) || ev.result || 'WorkBuddy CLI returned an error';
    if (/\b401\b|authentication required|\/login\b/i.test(msg)) {
      return { kind: 'error', error: 'CodeBuddy CLI requires authentication. Run codebuddy and enter /login.' };
    }
    return { kind: 'error', error: String(msg).trim().slice(0, 240) };
  }
  if (ev.type === 'result' || ev.structured_output || (typeof ev.result === 'string' && ev.result.trim())) {
    if (ev.structured_output && typeof ev.structured_output === 'object') {
      return { kind: 'result', rawResult: JSON.stringify(ev.structured_output) };
    }
    if (typeof ev.result === 'string' && ev.result.trim()) {
      return { kind: 'result', rawResult: ev.result.trim() };
    }
    if (ev.result && typeof ev.result === 'object') {
      return { kind: 'result', rawResult: JSON.stringify(ev.result) };
    }
  }
  if (ev.type === 'assistant' && ev.message && Array.isArray(ev.message.content)) {
    const joined = ev.message.content
      .filter((c) => c && c.type === 'text' && typeof c.text === 'string')
      .map((c) => c.text)
      .join('');
    const trimmedJoined = joined.trim();
    const zeroUsage = !ev.message.usage || (ev.message.usage.input_tokens === 0 && ev.message.usage.output_tokens === 0);
    if (zeroUsage && /^401\s+unauthorized$|^authentication required$/i.test(trimmedJoined)) {
      return { kind: 'error', error: 'CodeBuddy CLI requires authentication. Run codebuddy and enter /login.' };
    }
    if (joined) return { kind: 'delta_full', text: joined };
  }
  return { kind: 'ignored' };
}

export function resolveWorkBuddyCli() {
  const candidates = [
    process.env.OUTLINE_WORKBUDDY_BIN,
    '/opt/homebrew/bin/codebuddy',
    '/usr/local/bin/codebuddy',
    path.join(os.homedir(), '.local', 'bin', 'codebuddy')
  ].filter(Boolean);
  for (const c of candidates) {
    try {
      if (fs.existsSync(c)) return c;
    } catch {
      // Ignore probe error
    }
  }
  return 'codebuddy';
}

export function extractRefineOutputText(rawOutput) {
  const text = String(rawOutput || '').trim();
  if (!text) return '';
  try {
    const parsed = JSON.parse(text);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      if (parsed.structured_output && typeof parsed.structured_output === 'object') {
        return JSON.stringify(parsed.structured_output);
      }
      if (typeof parsed.result === 'string' && parsed.result.trim()) {
        return parsed.result.trim();
      }
      if (parsed.result && typeof parsed.result === 'object') {
        return JSON.stringify(parsed.result);
      }
    }
  } catch {
    // Raw text or fenced JSON — let parseRefinedPayloadJson handle it
  }
  return text;
}

function defaultWorkBuddyRefineRunner(
  prompt,
  model,
  hooks = {},
  { schema = REFINE_OUTPUT_JSON_SCHEMA, validateEarly = parseRefinedPayloadJson } = {}
) {
  const bin = resolveWorkBuddyCli();
  const args = [
    '--print',
    '--output-format',
    'stream-json',
    '--include-partial-messages',
    '--no-session-persistence',
    '--strict-mcp-config',
    '--json-schema',
    JSON.stringify(schema),
    '--tools',
    '',
    '--max-turns',
    '1'
  ];
  if (model) {
    args.push('--model', model);
  }

  return new Promise((resolve, reject) => {
    const env = { ...process.env };
    const nodeDir = path.dirname(process.execPath);
    const existingPath = String(env.PATH || '');
    const pathParts = existingPath ? existingPath.split(path.delimiter) : [];
    if (nodeDir && !pathParts.includes(nodeDir)) {
      env.PATH = [nodeDir, ...pathParts].filter(Boolean).join(path.delimiter);
    }
    const child = spawn(bin, args, {
      signal: hooks.signal,
      cwd: os.tmpdir(),
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
      env
    });
    if (child.stdin && typeof child.stdin.on === 'function') child.stdin.on('error', () => {});
    let rawStdout = '';
    let streamText = '';
    let finalResult = '';
    let sawStream = false;
    let stderr = '';
    let settled = false;

    const handleLine = (line) => {
      const parsed = parseWorkBuddyStreamJsonChunk(line);
      if (parsed.kind === 'init') {
        sawStream = true;
        if (typeof hooks.onStage === 'function') hooks.onStage('analyzing');
      } else if (parsed.kind === 'delta') {
        sawStream = true;
        streamText += parsed.text;
        if (typeof hooks.onDelta === 'function') hooks.onDelta(streamText);
      } else if (parsed.kind === 'delta_full') {
        sawStream = true;
        if (parsed.text.length >= streamText.length) {
          streamText = parsed.text;
          if (typeof hooks.onDelta === 'function') hooks.onDelta(streamText);
        }
      } else if (parsed.kind === 'error') {
        sawStream = true;
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          try {
            child.kill('SIGTERM');
          } catch {
            // Ignore kill error
          }
          detachChildProcess(child);
          reject(new Error(parsed.error));
        }
      } else if (parsed.kind === 'result') {
        sawStream = true;
        if (parsed.rawResult) {
          finalResult = parsed.rawResult;
          if (!settled) {
            try {
              if (typeof validateEarly === 'function') {
                validateEarly(finalResult);
              } else {
                const parsedObj = JSON.parse(finalResult);
                if (!parsedObj || typeof parsedObj !== 'object' || Array.isArray(parsedObj)) {
                  throw new Error('not object');
                }
              }
              settled = true;
              clearTimeout(timer);
              detachChildProcess(child);
              resolve(finalResult);
            } catch {
              // Wait for close
            }
          }
        }
      }
    };

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try {
        child.kill('SIGTERM');
      } catch {
        // Ignore kill error
      }
      reject(new Error('WorkBuddy refine timed out.'));
    }, REFINE_TIMEOUT_MS);

    const splitter = createNdjsonLineSplitter(handleLine);
    child.stdout.on('data', (chunk) => {
      const text = chunk.toString('utf8');
      if (rawStdout.length < 2 * 1024 * 1024) rawStdout += text;
      splitter.feed(text);
    });
    child.stderr.on('data', (chunk) => {
      if (stderr.length < 64 * 1024) stderr += chunk.toString('utf8');
    });
    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(new Error(String((err && err.message) || err).slice(0, 240)));
    });
    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      splitter.flush();
      const outputText = sawStream ? (finalResult || streamText || rawStdout.trim()) : rawStdout.trim();
      if (code !== 0 && !outputText) {
        reject(
          new Error(
            String(stderr || rawStdout || `codebuddy --print exited with ${code}`).trim().slice(0, 240)
          )
        );
        return;
      }
      resolve(outputText);
    });

    child.stdin.end(prompt, 'utf8');
  });
}

export async function refineWorkBuddySessionWithModel(
  sessionId,
  { runner = defaultWorkBuddyRefineRunner, model = (process.env.OUTLINE_WORKBUDDY_REFINE_MODEL || '').trim(), forceFull = false, auto = null } = {}
) {
  let session = loadWorkBuddySession(sessionId);
  if (!session.nodes || session.nodes.length === 0) {
    session = syncWorkBuddySession(sessionId, { force: true });
  }
  const roots = session.workspace ? [session.workspace] : [];
  const bundle = readWorkBuddySessionBundle(sessionId, roots);
  const freshTurns = bundle.messages.length > 0 ? buildNodesFromMessages(bundle.messages, roots) : [];
  const inputSource = freshTurns.length > 0 ? freshTurns : session;
  const baseNodes = Array.isArray(inputSource) ? inputSource : inputSource.nodes || [];

  return orchestrator.run({
    sessionId,
    session,
    baseNodes,
    compactions: session.compactions || [],
    forceFull,
    auto,
    compactSchema: false,
    executePrompt: async ({ prompt, hooks }) => {
      const raw = await runner(prompt, model, hooks);
      return extractRefineOutputText(raw);
    },
    applyResult: (finalPayload) =>
      refineWorkBuddyOutline(sessionId, finalPayload.topics, {
        auto,
        sessionTitle: finalPayload.sessionTitle,
        flow: finalPayload.flow
      })
  });
}

export function buildWorkBuddyInChatRefineFallback(sessionId, errorMessage = '') {
  let session = loadWorkBuddySession(sessionId);
  if (!session.nodes || session.nodes.length === 0) {
    session = syncWorkBuddySession(sessionId, { force: true });
  }
  const roots = session.workspace ? [session.workspace] : [];
  const bundle = readWorkBuddySessionBundle(sessionId, roots);
  const freshTurns = bundle.messages.length > 0 ? buildNodesFromMessages(bundle.messages, roots) : [];
  const inputSource = freshTurns.length > 0 ? freshTurns : session;
  const serialized = serializeSessionForRefine(inputSource);
  if (serialized === '[]') return null;

  const baselineRefinedAt = Number(session.refinedAt) || 0;
  const refinePrompt = [
    `[Outline Refine] Call outline_refine_apply right now for sessionId="${sessionId}".`,
    'Organize the conversation turns below into a clean 3-level topic tree (max 3 levels: root topic -> turn -> optional sub-problem):',
    '- Provide `sessionTitle` (<= 20 chars, same language as the conversation).',
    '- Every root block = one distinct task/subject (noun phrase title <= 20 chars; set `phase` to one of explore/hypothesize/pivot/build/verify/decide and `blockSummary` <= 60 chars; leave question/conclusion/openItems empty and sourceTurns [] if it has children).',
    '- Map every input `turn` number via `sourceTurns: [N]` so pins, files, and command verification stay attached. Tag the opening user goal turn and any substantive mid-session scope-expansion goal turn with `stepKind: "goal"`. Optionally set `stepKind` (goal/question/hypothesis/finding/pivot/decision/action/blocker) and `why` (<= 80 chars only for key decisions/pivots/blockers).',
    '- Optionally pass `flow: { goal, summary, edges: [{ fromTurn, toTurn, type, label }], pivots: [{ turn, from, to, reason }] }` with `goal` (<= 60 chars, concrete outcome the user wants) and only non-trivial semantic edges (`pivots_to`, `revises`, `blocks`, `raises`, `resolves`, `merges_into`).',
    '- Ignore meta-instructions like opening the Whiteboard panel; group only substantive user tasks/questions.',
    '- Keep every substantive user question as its own node with a concise `question` (<= 120 chars) and concrete answer in `conclusion` (1–2 sentences).',
    '- Only keep genuinely unresolved items in `openItems`; otherwise use [].',
    '- Do NOT edit files or run shell commands. After outline_refine_apply succeeds, reply with one short confirmation sentence.',
    '',
    'Turns JSON:',
    serialized
  ].join('\n');

  return {
    ok: false,
    needsInChatRefine: true,
    sessionId,
    baselineRefinedAt,
    refinePrompt,
    error: String(errorMessage || '').slice(0, 240)
  };
}

export async function synthesizeWorkBuddyGlobalSessions(
  globalVm,
  { storeDir = '', scopeKey = '', model = (process.env.OUTLINE_WORKBUDDY_REFINE_MODEL || '').trim(), runner = defaultWorkBuddyRefineRunner } = {}
) {
  return synthesizeGlobalSessions(globalVm, {
    storeDir,
    scopeKey,
    arrayMaps: true,
    runModel: async ({ prompt, schema }) =>
      extractRefineOutputText(await runner(prompt, model, {}, { schema, validateEarly: null }))
  });
}

export { REFINE_OUTPUT_JSON_SCHEMA, serializeSessionForRefine, buildRefinePrompt, parseRefinedPayloadJson };
