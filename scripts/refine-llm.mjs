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
  buildIncrementalRefinePrompt,
  buildRefinePrompt,
  createRefineProgressTracker,
  extractIncrementalRefinePlan,
  parseRefinedPayloadJson,
  parseRefinedTopicsJson,
  serializeSessionForRefine
} from '../lib/refine-core.mjs';
import { attachBranchNodes } from './branches.mjs';
import {
  buildOutlinePayload,
  getBrainDir,
  loadSession,
  readAntigravityTranscriptMessages,
  refineOutline,
  syncSessionFromTranscript
} from './store.mjs';

export {
  buildRefinePrompt,
  parseRefinedPayloadJson,
  parseRefinedTopicsJson,
  serializeSessionForRefine
};

const DEFAULT_MODEL = 'Gemini Hydrogen (Low)';
const REFINE_TIMEOUT_MS = 90000;

const inFlightRefines = new Set();
const progressTracker = createRefineProgressTracker();

export function getRefineProgress(conversationId) {
  return progressTracker.get(conversationId);
}

/**
 * Parse a single NDJSON line emitted by `agy --output-format stream-json`.
 * Returns `{ kind: 'init' | 'delta' | 'result' | 'ignored', text?, status?, rawResult? }`.
 */
export function parseAgyStreamJsonChunk(line) {
  const trimmed = String(line || '').trim();
  if (!trimmed || !trimmed.startsWith('{')) return { kind: 'ignored' };
  let ev;
  try {
    ev = JSON.parse(trimmed);
  } catch {
    return { kind: 'ignored' };
  }
  if (!ev || typeof ev !== 'object') return { kind: 'ignored' };
  if (ev.event === 'init') return { kind: 'init' };
  if (ev.event === 'step_update' && ev.step_update && typeof ev.step_update === 'object') {
    const su = ev.step_update;
    if (su.step_type === 'agent_response') {
      const done = su.state === 'DONE';
      const delta = typeof su.text_delta === 'string' ? su.text_delta : '';
      if (delta || done) {
        return { kind: 'delta', text: delta, ...(done ? { done: true } : {}) };
      }
    }
    return { kind: 'ignored' };
  }
  if (ev.event === 'result' && ev.result && typeof ev.result === 'object') {
    const res = ev.result;
    const status = String(res.status || '');
    if (res.structured_output && typeof res.structured_output === 'object') {
      return {
        kind: 'result',
        status,
        rawResult: JSON.stringify(res.structured_output)
      };
    }
    if (typeof res.response === 'string' && res.response.trim()) {
      return { kind: 'result', status, rawResult: res.response };
    }
    return { kind: 'result', status, error: String(res.error || '') };
  }
  return { kind: 'ignored' };
}

export function resolveAgyBinary() {
  const candidates = process.platform === 'win32'
    ? [
        process.env.OUTLINE_SIDEBAR_AGY_BIN,
        path.win32.join(os.homedir(), '.local', 'bin', 'agy.exe'),
        path.win32.join(process.env.LOCALAPPDATA || path.win32.join(os.homedir(), 'AppData', 'Local'), 'Programs', 'antigravity-cli', 'agy.exe'),
        path.win32.join(process.env.APPDATA || path.win32.join(os.homedir(), 'AppData', 'Roaming'), 'npm', 'agy.cmd')
      ].filter(Boolean)
    : [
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

function defaultExecRunner(prompt, model, hooks = {}) {
  const bin = resolveAgyBinary();
  const args = [
    '--disable-slash-commands',
    '--model',
    model,
    '--output-format',
    'stream-json',
    '--print-timeout',
    '75s',
    `-p=${prompt}`
  ];
  const isJsScript = /\.(?:mjs|js|cjs)$/i.test(bin);
  const cmd = isJsScript ? process.execPath : bin;
  const cmdArgs = isJsScript ? [bin, ...args] : args;
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, cmdArgs, {
      cwd: os.tmpdir(),
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env },
      windowsHide: true
    });
    let lineBuf = '';
    let rawStdout = '';
    let stderr = '';
    let streamText = '';
    let finalResult = '';
    let finalStatus = '';
    let finalError = '';
    let sawNdjson = false;
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try {
        child.kill('SIGTERM');
      } catch {
        // Ignore kill error
      }
      reject(new Error('Refine model timed out.'));
    }, REFINE_TIMEOUT_MS);

    const handleLine = (line) => {
      const parsed = parseAgyStreamJsonChunk(line);
      if (parsed.kind === 'init') {
        sawNdjson = true;
        if (typeof hooks.onStage === 'function') hooks.onStage('analyzing');
      } else if (parsed.kind === 'delta') {
        sawNdjson = true;
        if (parsed.text) {
          streamText += parsed.text;
          if (typeof hooks.onDelta === 'function') hooks.onDelta(streamText);
        }
        if (parsed.done && !settled && streamText.trim()) {
          try {
            parseRefinedPayloadJson(streamText);
            settled = true;
            clearTimeout(timer);
            if (typeof child.unref === 'function') child.unref();
            resolve(streamText);
          } catch {
            // Incomplete or wrapped payload — keep waiting for result/close
          }
        }
      } else if (parsed.kind === 'result') {
        sawNdjson = true;
        finalStatus = parsed.status || '';
        if (parsed.rawResult) finalResult = parsed.rawResult;
        if (parsed.error) finalError = parsed.error;
      }
    };

    child.stdout.on('data', (chunk) => {
      const text = chunk.toString('utf8');
      if (rawStdout.length < 4 * 1024 * 1024) rawStdout += text;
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
      reject(new Error(String((stderr || err.message || err)).trim().slice(0, 240)));
    });
    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (lineBuf.trim()) handleLine(lineBuf);
      if (sawNdjson) {
        if (finalStatus && finalStatus !== 'SUCCESS' && !finalResult) {
          reject(new Error(String(finalError || `Refine model status: ${finalStatus}`).slice(0, 240)));
          return;
        }
        resolve(finalResult || streamText || rawStdout);
        return;
      }
      if (code !== 0 && !rawStdout.trim()) {
        reject(new Error(String(stderr || `agy exited with ${code}`).trim().slice(0, 240)));
        return;
      }
      resolve(rawStdout);
    });
  });
}

export async function refineSessionWithLightweightModel(
  conversationId,
  { runner = defaultExecRunner, model = process.env.OUTLINE_SIDEBAR_REFINE_MODEL || DEFAULT_MODEL, forceFull = false } = {}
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
    const baseNodes = Array.isArray(inputSource) ? inputSource : inputSource.nodes || [];
    const plan = !forceFull ? extractIncrementalRefinePlan(session, baseNodes) : { isIncremental: false };
    const totalTurns = plan.isIncremental
      ? plan.newTurnsCount
      : baseNodes.filter((n) => n && !n.isTopicGroup && n.kind !== 'subagent' && n.kind !== 'swarm').length;
    progressTracker.start(conversationId, {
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
    progressTracker.setStage(conversationId, 'analyzing');
    const buildPreview = ({ sessionTitle, topics }) => {
      const previewTopics = plan.isIncremental
        ? mergeIncrementalRefineOutput(plan, { topics, sessionTitle, flow: null }, session.title).topics
        : topics;
      return buildTransientRefinePreview(baseNodes, previewTopics, sessionTitle || session.title);
    };
    const rawOutput = await runner(prompt, model, {
      onStage: (stage) => progressTracker.setStage(conversationId, stage),
      onDelta: (accText) => progressTracker.updateFromStream(conversationId, accText, buildPreview)
    });
    progressTracker.setStage(conversationId, 'applying');
    const parsedDelta = parseRefinedPayloadJson(rawOutput);
    const finalPayload = plan.isIncremental
      ? mergeIncrementalRefineOutput(plan, parsedDelta, session.title)
      : parsedDelta;
    return refineOutline(conversationId, finalPayload.topics, {
      sessionTitle: finalPayload.sessionTitle,
      flow: finalPayload.flow
    });
  } finally {
    progressTracker.clear(conversationId);
    inFlightRefines.delete(conversationId);
  }
}

export function buildEmptyOrCurrentPayload(conversationId, lens = 'all') {
  return buildOutlinePayload(loadSession(conversationId), lens);
}
