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
import { attachCodexBranchNodes } from './codex-branches.mjs';
import { readCodexThreadMessages } from './codex-db.mjs';
import {
  loadCodexSession,
  refineCodexOutline,
  syncCodexSession
} from './codex-store.mjs';

const DEFAULT_MODEL = 'gpt-6-luna';
const REFINE_TIMEOUT_MS = 90000;

const orchestrator = createRefineOrchestrator();
export const controlAutoRefine = orchestrator.controlAuto;

export function getCodexRefineProgress(threadId) {
  return orchestrator.getProgress(threadId);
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
      return { kind: 'delta_full', text: item.text, ...(ev.type === 'item.completed' ? { done: true } : {}) };
    }
  }
  if (ev.type === 'response.output_text.delta' && typeof ev.delta === 'string' && ev.delta) {
    return { kind: 'delta', text: ev.delta };
  }
  if (ev.type === 'error' && typeof ev.message === 'string' && ev.message.trim()) {
    return { kind: 'error', error: ev.message.trim() };
  }
  if (ev.type === 'turn.failed' && ev.error && typeof ev.error.message === 'string' && ev.error.message.trim()) {
    return { kind: 'error', error: ev.error.message.trim() };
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

export function defaultCodexExecRunner(
  prompt,
  model,
  hooks = {},
  { spawnFn = spawn, schema = REFINE_OUTPUT_JSON_SCHEMA, validateEarly = parseRefinedPayloadJson } = {}
) {
  const bin = resolveCodexBinary();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-outline-refine-'));
  const schemaPath = path.join(tmpDir, 'schema.json');
  const outPath = path.join(tmpDir, 'last-message.json');
  fs.writeFileSync(schemaPath, JSON.stringify(schema, null, 2), 'utf8');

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
    '--effort',
    'low',
    '--no-read-memories',
    '--no-subagents',
    '--web-search',
    'disabled',
    '--reasoning-summary',
    'none',
    '--verbosity',
    'low',
    '--output-schema',
    schemaPath,
    '-o',
    outPath,
    '-'
  ];

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  };

  return new Promise((resolve, reject) => {
    const child = spawnFn(bin, args, {
      signal: hooks.signal,
      cwd: os.tmpdir(),
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
      env: { ...process.env }
    });
    if (child.stdin && typeof child.stdin.on === 'function') child.stdin.on('error', () => {});
    let stdout = '';
    let streamText = '';
    let lastError = '';
    let stderr = '';
    let settled = false;
    let earlyResolved = false;

    const handleLine = (line) => {
      const parsed = parseCodexExecJsonEvent(line);
      if (parsed.kind === 'init') {
        if (typeof hooks.onStage === 'function') hooks.onStage('analyzing');
      } else if (parsed.kind === 'error' && parsed.error) {
        lastError = parsed.error;
      } else if (parsed.kind === 'delta') {
        streamText += parsed.text;
        if (typeof hooks.onDelta === 'function') hooks.onDelta(streamText);
      } else if (parsed.kind === 'delta_full' && parsed.text.length >= streamText.length) {
        streamText = parsed.text;
        if (typeof hooks.onDelta === 'function') hooks.onDelta(streamText);
        if (parsed.done && !settled && streamText.trim() && typeof validateEarly === 'function') {
          try {
            validateEarly(streamText);
            settled = true;
            earlyResolved = true;
            clearTimeout(timer);
            detachChildProcess(child);
            if (child.exitCode !== null || child.signalCode !== null) {
              cleanup();
            }
            resolve(streamText);
          } catch {
            // Keep waiting for final output file / close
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
        // Ignore
      }
      cleanup();
      reject(new Error('Codex refine timed out.'));
    }, REFINE_TIMEOUT_MS);

    const splitter = createNdjsonLineSplitter(handleLine);
    child.stdout.on('data', (chunk) => {
      const text = chunk.toString('utf8');
      if (stdout.length < 2 * 1024 * 1024) stdout += text;
      splitter.feed(text);
    });
    child.stderr.on('data', (chunk) => {
      if (stderr.length < 64 * 1024) stderr += chunk.toString('utf8');
    });
    child.on('error', (err) => {
      if (earlyResolved) {
        cleanup();
        return;
      }
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      reject(new Error(String((err && err.message) || err).slice(0, 240)));
    });
    child.on('close', (code) => {
      if (earlyResolved) {
        cleanup();
        return;
      }
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      splitter.flush();
      let outputText = '';
      try {
        if (fs.existsSync(outPath)) outputText = fs.readFileSync(outPath, 'utf8').trim();
      } catch {
        // Fall through to streamText / stdout
      }
      cleanup();
      if (code !== 0 && !outputText) {
        reject(new Error(String(lastError || stderr || stdout || `codex exec exited with ${code}`).trim().slice(0, 240)));
        return;
      }
      resolve(outputText || streamText || stdout);
    });

    child.stdin.end(prompt, 'utf8');
  });
}

export async function refineCodexSessionWithLightweightModel(
  threadId,
  { runner = defaultCodexExecRunner, model = process.env.OUTLINE_CODEX_REFINE_MODEL || DEFAULT_MODEL, forceFull = false, auto = null } = {}
) {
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

  return orchestrator.run({
    sessionId: threadId,
    session,
    baseNodes,
    compactions: session.compactions || [],
    forceFull,
    auto,
    compactSchema: false,
    executePrompt: ({ prompt, hooks }) => runner(prompt, model, hooks),
    applyResult: (finalPayload) =>
      refineCodexOutline(threadId, finalPayload.topics, {
        auto,
        sessionTitle: finalPayload.sessionTitle,
        flow: finalPayload.flow
      })
  });
}

export async function synthesizeCodexGlobalSessions(
  globalVm,
  { storeDir = '', scopeKey = '', model = process.env.OUTLINE_CODEX_REFINE_MODEL || DEFAULT_MODEL, runner = defaultCodexExecRunner } = {}
) {
  return synthesizeGlobalSessions(globalVm, {
    storeDir,
    scopeKey,
    arrayMaps: true,
    runModel: ({ prompt, schema }) => runner(prompt, model, {}, { schema, validateEarly: null })
  });
}

export { REFINE_OUTPUT_JSON_SCHEMA, serializeSessionForRefine, buildRefinePrompt, parseRefinedPayloadJson };
