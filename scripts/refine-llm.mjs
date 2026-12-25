import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildNodesFromMessages } from '../lib/outline-core.mjs';
import {
  buildRefinePrompt,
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

function defaultExecRunner(prompt, model) {
  const bin = resolveAgyBinary();
  const args = [
    '--disable-slash-commands',
    '--model',
    model,
    '--output-format',
    'json',
    '--print-timeout',
    '75s',
    `-p=${prompt}`
  ];
  const isJsScript = /\.(?:mjs|js|cjs)$/i.test(bin);
  const cmd = isJsScript ? process.execPath : bin;
  const cmdArgs = isJsScript ? [bin, ...args] : args;
  return new Promise((resolve, reject) => {
    execFile(
      cmd,
      cmdArgs,
      { timeout: REFINE_TIMEOUT_MS, maxBuffer: 4 * 1024 * 1024, env: { ...process.env }, windowsHide: true },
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
    const { topics, sessionTitle, flow } = parseRefinedPayloadJson(rawOutput);
    return refineOutline(conversationId, topics, { sessionTitle, flow });
  } finally {
    inFlightRefines.delete(conversationId);
  }
}

export function buildEmptyOrCurrentPayload(conversationId, lens = 'all') {
  return buildOutlinePayload(loadSession(conversationId), lens);
}
