import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildNodesFromMessages } from '../lib/outline-core.mjs';
import {
  readCachedGlobalSynthesis,
  synthesizeGlobalSessions
} from '../lib/global-synthesis.mjs';
import {
  buildRefinePrompt,
  parseRefinedPayloadJson,
  parseRefinedTopicsJson,
  serializeSessionForRefine
} from '../lib/refine-core.mjs';
import {
  createNdjsonLineSplitter,
  createRefineOrchestrator,
  detachChildProcess
} from '../lib/refine-runner.mjs';
import { createAgyWorkerPool } from './agy-worker-pool.mjs';
import { attachBranchNodes } from './agy-branches.mjs';
import {
  buildOutlinePayload,
  getBrainDir,
  loadSession,
  readAntigravityTranscriptMessages,
  refineOutline,
  syncSessionFromTranscript
} from './agy-store.mjs';

export {
  buildRefinePrompt,
  parseRefinedPayloadJson,
  parseRefinedTopicsJson,
  serializeSessionForRefine
};

const DEFAULT_MODEL = 'Gemini Hydrogen (Low)';
const REFINE_TIMEOUT_MS = 90000;

const orchestrator = createRefineOrchestrator();
export const controlAutoRefine = orchestrator.controlAuto;
const workerPool = createAgyWorkerPool({
  resolveBin: resolveAgyBinary,
  parseChunk: parseAgyStreamJsonChunk,
  parsePayload: parseRefinedPayloadJson,
  timeoutMs: REFINE_TIMEOUT_MS
});

export function getRefineProgress(conversationId) {
  return orchestrator.getProgress(conversationId);
}

export function prewarmAgyRefineWorker(model = process.env.OUTLINE_SIDEBAR_REFINE_MODEL || DEFAULT_MODEL) {
  if (process.env.OUTLINE_AGY_PREWARM === '0') return false;
  return workerPool.prewarmStandby(model);
}

export function disposeAgyRefineWorker(conversationId) {
  return workerPool.disposeWorker(conversationId);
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
      signal: hooks.signal,
      cwd: os.tmpdir(),
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env },
      windowsHide: true
    });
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
            detachChildProcess(child);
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

    const splitter = createNdjsonLineSplitter(handleLine);
    child.stdout.on('data', (chunk) => {
      const text = chunk.toString('utf8');
      if (rawStdout.length < 4 * 1024 * 1024) rawStdout += text;
      splitter.feed(text);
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
      splitter.flush();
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

const TRANSIENT_POOL_ERROR_CODES = new Set([
  'ENOENT',
  'EPIPE',
  'ECONNRESET',
  'ECHILD',
  'ERR_STREAM_DESTROYED',
  'ERR_STREAM_WRITE_AFTER_END'
]);

/**
 * Only transparently fall back from the warm worker pool to one-shot spawn for
 * transient process/pipe/startup failures, never for timeouts, auth/quota, or model errors.
 */
export function isTransientWarmPoolError(err) {
  if (!err) return false;
  if (err.code && TRANSIENT_POOL_ERROR_CODES.has(String(err.code))) return true;
  const msg = String(err.message || err);
  if (/timed\s*out|timeout|refine model status:|unauthenticated|unauthorized|permission|quota|rate\s*limit|\b401\b|\b403\b|\b429\b/i.test(msg)) {
    return false;
  }
  return /\b(?:ENOENT|EPIPE|ECONNRESET|ECHILD|ERR_STREAM_DESTROYED|ERR_STREAM_WRITE_AFTER_END)\b|stream-json closed|broken pipe|spawn\b/i.test(msg);
}

export async function refineSessionWithLightweightModel(
  conversationId,
  { runner = defaultExecRunner, model = process.env.OUTLINE_SIDEBAR_REFINE_MODEL || DEFAULT_MODEL, forceFull = false, auto = null } = {}
) {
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
  const useWarmPool = runner === defaultExecRunner;

  return orchestrator.run({
    sessionId: conversationId,
    session,
    baseNodes,
    compactions: session.compactions || [],
    forceFull,
    auto,
    compactSchema: true,
    executePrompt: async ({ mode, prompt, hooks }) => {
      if (useWarmPool && !auto && mode !== 'chunk') {
        try {
          return await workerPool.runTurn(conversationId, prompt, model, hooks);
        } catch (err) {
          if (!isTransientWarmPoolError(err)) throw err;
          if (hooks && typeof hooks.resetProgress === 'function') hooks.resetProgress();
        }
      }
      return runner(prompt, model, hooks);
    },
    applyResult: (finalPayload) =>
      refineOutline(conversationId, finalPayload.topics, {
        auto,
        sessionTitle: finalPayload.sessionTitle,
        flow: finalPayload.flow
      })
  });
}

export function buildEmptyOrCurrentPayload(conversationId, lens = 'all') {
  return buildOutlinePayload(loadSession(conversationId), lens);
}

export { readCachedGlobalSynthesis };

/**
 * Explicit user-triggered AI synthesis of cross-session relations (never called in background).
 * Persists validated edges (`depends_on` / `parallel_explore`) to `<storeDir>/global-synthesis.json`.
 */
export async function synthesizeGlobalSessionsWithModel(
  globalVm,
  { storeDir = '', scopeKey = '', model = process.env.OUTLINE_SIDEBAR_REFINE_MODEL || DEFAULT_MODEL, execRunner = defaultExecRunner } = {}
) {
  return synthesizeGlobalSessions(globalVm, {
    storeDir,
    scopeKey,
    arrayMaps: true,
    runModel: ({ prompt }) => execRunner(prompt, model, {})
  });
}
