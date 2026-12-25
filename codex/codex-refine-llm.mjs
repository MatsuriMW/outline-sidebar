import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  buildNodesFromMessages,
  buildTransientRefinePreview,
  mergeIncrementalRefineOutput
} from '../lib/outline-core.mjs';
import {
  REFINE_OUTPUT_JSON_SCHEMA,
  buildIncrementalRefinePrompt,
  buildRefinePrompt,
  createRefineProgressTracker,
  extractIncrementalRefinePlan,
  parseRefinedPayloadJson,
  serializeSessionForRefine
} from '../lib/refine-core.mjs';
import { attachCodexBranchNodes } from './codex-branches.mjs';
import { readCodexThreadMessages } from './codex-db.mjs';
import {
  loadCodexSession,
  refineCodexOutline,
  syncCodexSession
} from './codex-store.mjs';

const DEFAULT_MODEL = 'gpt-6-luna';
const REFINE_TIMEOUT_MS = 90000;

const inFlightRefines = new Set();
const progressTracker = createRefineProgressTracker();

export function getCodexRefineProgress(threadId) {
  return progressTracker.get(threadId);
}

/**
 * Parse a single JSONL event emitted by `codex exec --json`.
 */
export function parseCodexExecJsonEvent(line) {
  const trimmed = String(line || '').trim();
  if (!trimmed || !trimmed.startsWith('{')) return { kind: 'ignored' };
  let ev;
  try {
    ev = JSON.parse(trimmed);
  } catch {
    return { kind: 'ignored' };
  }
  if (!ev || typeof ev !== 'object') return { kind: 'ignored' };
  if (ev.type === 'thread.started' || ev.type === 'turn.started') return { kind: 'init' };
  if (ev.type === 'item.updated' || ev.type === 'item.completed') {
    const item = ev.item || {};
    if (item.type === 'agent_message' && typeof item.text === 'string' && item.text) {
      return { kind: 'delta_full', text: item.text };
    }
  }
  if (ev.type === 'response.output_text.delta' && typeof ev.delta === 'string' && ev.delta) {
    return { kind: 'delta', text: ev.delta };
  }
  return { kind: 'ignored' };
}

export function resolveCodexBinary() {
  const candidates = [
    process.env.OUTLINE_CODEX_BIN,
    '/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex',
    path.join(os.homedir(), '.local', 'bin', 'codex'),
    '/opt/homebrew/bin/codex',
    '/usr/local/bin/codex'
  ].filter(Boolean);
  for (const c of candidates) {
    try {
      if (fs.existsSync(c)) return c;
    } catch {
      // Ignore probe error
    }
  }
  return 'codex';
}

function defaultCodexExecRunner(prompt, model, hooks = {}) {
  const bin = resolveCodexBinary();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-outline-refine-'));
  const schemaPath = path.join(tmpDir, 'schema.json');
  const outPath = path.join(tmpDir, 'last-message.json');
  fs.writeFileSync(schemaPath, JSON.stringify(REFINE_OUTPUT_JSON_SCHEMA, null, 2), 'utf8');

  const args = [
    'exec',
    '--ephemeral',
    '--ignore-user-config',
    '--ignore-rules',
    '--skip-git-repo-check',
    '--json',
    '-s',
    'read-only',
    '-m',
    model,
    '-c',
    'model_reasoning_effort="low"',
    '--output-schema',
    schemaPath,
    '-o',
    outPath,
    '-'
  ];

  const cleanup = () => {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  };

  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, {
      cwd: os.tmpdir(),
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
      env: { ...process.env }
    });
    let stdout = '';
    let lineBuf = '';
    let streamText = '';
    let stderr = '';
    let settled = false;

    const handleLine = (line) => {
      const parsed = parseCodexExecJsonEvent(line);
      if (parsed.kind === 'init') {
        if (typeof hooks.onStage === 'function') hooks.onStage('analyzing');
      } else if (parsed.kind === 'delta') {
        streamText += parsed.text;
        if (typeof hooks.onDelta === 'function') hooks.onDelta(streamText);
      } else if (parsed.kind === 'delta_full' && parsed.text.length >= streamText.length) {
        streamText = parsed.text;
        if (typeof hooks.onDelta === 'function') hooks.onDelta(streamText);
      }
    };

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try {
        child.kill('SIGTERM');
      } catch {
        // Ignore
      }
      cleanup();
      reject(new Error('Codex refine timed out.'));
    }, REFINE_TIMEOUT_MS);

    child.stdout.on('data', (chunk) => {
      const text = chunk.toString('utf8');
      if (stdout.length < 2 * 1024 * 1024) stdout += text;
      lineBuf += text;
      let idx;
      while ((idx = lineBuf.indexOf('\n')) !== -1) {
        const line = lineBuf.slice(0, idx);
        lineBuf = lineBuf.slice(idx + 1);
        handleLine(line);
      }
    });
    child.stderr.on('data', (chunk) => {
      if (stderr.length < 64 * 1024) stderr += chunk.toString('utf8');
    });
    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      reject(new Error(String((err && err.message) || err).slice(0, 240)));
    });
    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (lineBuf.trim()) handleLine(lineBuf);
      let outputText = '';
      try {
        if (fs.existsSync(outPath)) outputText = fs.readFileSync(outPath, 'utf8').trim();
      } catch {
        // Fall through to streamText / stdout
      }
      cleanup();
      if (code !== 0 && !outputText) {
        reject(new Error(String(stderr || stdout || `codex exec exited with ${code}`).trim().slice(0, 240)));
        return;
      }
      resolve(outputText || streamText || stdout);
    });

    child.stdin.end(prompt, 'utf8');
  });
}

export async function refineCodexSessionWithLightweightModel(
  threadId,
  { runner = defaultCodexExecRunner, model = process.env.OUTLINE_CODEX_REFINE_MODEL || DEFAULT_MODEL, forceFull = false } = {}
) {
  if (inFlightRefines.has(threadId)) {
    throw new Error('Refinement is already running for this thread.');
  }
  inFlightRefines.add(threadId);
  try {
    let session = loadCodexSession(threadId);
    if (!session.nodes || session.nodes.length === 0) {
      session = syncCodexSession(threadId, { force: true });
    }
    const roots = session.workspace ? [session.workspace] : [];
    const rawMsgs = readCodexThreadMessages(threadId, roots);
    const freshTurns = rawMsgs.length > 0 ? buildNodesFromMessages(rawMsgs, roots) : [];
    const inputSource =
      freshTurns.length > 0 ? attachCodexBranchNodes(freshTurns, threadId) : session;
    const baseNodes = Array.isArray(inputSource) ? inputSource : inputSource.nodes || [];
    const plan = !forceFull ? extractIncrementalRefinePlan(session, baseNodes) : { isIncremental: false };
    const totalTurns = plan.isIncremental
      ? plan.newTurnsCount
      : baseNodes.filter((n) => n && !n.isTopicGroup && n.kind !== 'subagent' && n.kind !== 'swarm').length;
    progressTracker.start(threadId, {
      totalTurns,
      incremental: plan.isIncremental,
      newTurnsCount: plan.isIncremental ? plan.newTurnsCount : 0
    });

    let prompt;
    if (plan.isIncremental) {
      prompt = buildIncrementalRefinePrompt(plan);
    } else {
      const serialized = serializeSessionForRefine(inputSource);
      if (serialized === '[]') {
        throw new Error('No conversation turns available to refine.');
      }
      prompt = buildRefinePrompt(serialized);
    }
    progressTracker.setStage(threadId, 'analyzing');
    const buildPreview = ({ sessionTitle, topics }) => {
      const previewTopics = plan.isIncremental
        ? mergeIncrementalRefineOutput(plan, { topics, sessionTitle, flow: null }, session.title).topics
        : topics;
      return buildTransientRefinePreview(baseNodes, previewTopics, sessionTitle || session.title);
    };
    const rawOutput = await runner(prompt, model, {
      onStage: (stage) => progressTracker.setStage(threadId, stage),
      onDelta: (accText) => progressTracker.updateFromStream(threadId, accText, buildPreview)
    });
    progressTracker.setStage(threadId, 'applying');
    const parsedDelta = parseRefinedPayloadJson(rawOutput);
    const finalPayload = plan.isIncremental
      ? mergeIncrementalRefineOutput(plan, parsedDelta, session.title)
      : parsedDelta;
    return refineCodexOutline(threadId, finalPayload.topics, {
      sessionTitle: finalPayload.sessionTitle,
      flow: finalPayload.flow
    });
  } finally {
    progressTracker.clear(threadId);
    inFlightRefines.delete(threadId);
  }
}

export { REFINE_OUTPUT_JSON_SCHEMA, serializeSessionForRefine, buildRefinePrompt, parseRefinedPayloadJson };
