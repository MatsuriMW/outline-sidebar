import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildNodesFromMessages } from '../lib/outline-core.mjs';
import {
  REFINE_OUTPUT_JSON_SCHEMA,
  buildRefinePrompt,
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

function defaultCodexExecRunner(prompt, model) {
  const bin = resolveCodexBinary();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-outline-refine-'));
  const schemaPath = path.join(tmpDir, 'schema.json');
  const outPath = path.join(tmpDir, 'last-message.json');
  fs.writeFileSync(schemaPath, JSON.stringify(REFINE_OUTPUT_JSON_SCHEMA, null, 2), 'utf8');

  const args = [
    'exec',
    '--ephemeral',
    '--ignore-user-config',
    '--skip-git-repo-check',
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
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env }
    });
    let stdout = '';
    let stderr = '';
    let settled = false;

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
      if (stdout.length < 2 * 1024 * 1024) stdout += chunk.toString('utf8');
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
      let outputText = '';
      try {
        if (fs.existsSync(outPath)) outputText = fs.readFileSync(outPath, 'utf8').trim();
      } catch {
        // Fall through to stdout
      }
      cleanup();
      if (code !== 0 && !outputText) {
        reject(new Error(String(stderr || stdout || `codex exec exited with ${code}`).trim().slice(0, 240)));
        return;
      }
      resolve(outputText || stdout);
    });

    child.stdin.end(prompt, 'utf8');
  });
}

export async function refineCodexSessionWithLightweightModel(
  threadId,
  { runner = defaultCodexExecRunner, model = process.env.OUTLINE_CODEX_REFINE_MODEL || DEFAULT_MODEL } = {}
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
    const serialized = serializeSessionForRefine(inputSource);
    if (serialized === '[]') {
      throw new Error('No conversation turns available to refine.');
    }
    const prompt = buildRefinePrompt(serialized);
    const rawOutput = await runner(prompt, model);
    const { topics, sessionTitle, flow } = parseRefinedPayloadJson(rawOutput);
    return refineCodexOutline(threadId, topics, { sessionTitle, flow });
  } finally {
    inFlightRefines.delete(threadId);
  }
}

export { REFINE_OUTPUT_JSON_SCHEMA, serializeSessionForRefine, buildRefinePrompt, parseRefinedPayloadJson };
