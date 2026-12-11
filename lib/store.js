import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  MAX_DEPTH,
  STORE_KEEP,
  appendTurnNode,
  applyRegroupMappings,
  buildOutlineStats,
  clampParent,
  clearReverifiedStaleness,
  computeResumeBanner,
  flagStaleNodesForFile,
  getNodeDepth,
  normalizeRelPath,
  pruneSessionsDir,
  readJsonSafe,
  resetSessionOutline,
  sanitizeId,
  toMarkdown,
  upsertCommandEvidence,
  writeJsonAtomic
} from './outline-core.mjs';

export {
  MAX_DEPTH,
  STORE_KEEP,
  clampParent,
  computeResumeBanner,
  getNodeDepth,
  normalizeRelPath,
  toMarkdown
};

export function getStoreDir() {
  const dshHome = process.env.DSH_HOME || path.join(os.homedir(), '.dsh');
  const dir =
    process.env.DSH_OUTLINE_DATA_DIR ||
    path.join(dshHome, 'plugin-data', 'outline-sidebar');
  fs.mkdirSync(path.join(dir, 'sessions'), { recursive: true });
  return dir;
}

function getActiveMapPath() {
  return path.join(getStoreDir(), 'active-sessions.json');
}

function getSessionPath(sessionId) {
  return path.join(getStoreDir(), 'sessions', `${sanitizeId(sessionId)}.json`);
}

export function resolveSessionId(explicitId) {
  if (explicitId && explicitId !== 'auto' && explicitId !== 'current') {
    return sanitizeId(explicitId);
  }
  const map = readJsonSafe(getActiveMapPath(), { latest: 'default' });
  return map.latest || 'default';
}

export function markActiveSession(sessionId) {
  if (!sessionId) return;
  const clean = sanitizeId(sessionId);
  const map = readJsonSafe(getActiveMapPath(), { latest: clean });
  map.latest = clean;
  writeJsonAtomic(getActiveMapPath(), map);
}

export function loadSession(sessionId) {
  const cleanId = sanitizeId(sessionId);
  const fallback = {
    sessionId: cleanId,
    title: '',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    nextSeq: 1,
    pendingEvidence: {
      touchedFiles: [],
      commands: [],
      subagents: []
    },
    nodes: []
  };
  return readJsonSafe(getSessionPath(cleanId), fallback);
}

export function saveSession(session) {
  session.updatedAt = Date.now();
  writeJsonAtomic(getSessionPath(session.sessionId), session);
  pruneSessionsDir(path.join(getStoreDir(), 'sessions'), STORE_KEEP);
}

/**
 * Passively records DSH `tools/result` event emissions.
 * Supports DSH built-in tools: write, edit, multi_edit, apply_patch, bash, subagent / task.
 */
export function observeDshToolResult(exec, result) {
  if (!exec || typeof exec !== 'object') return;
  const toolName = String(exec.name || '');
  if (toolName.startsWith('outline_')) return;

  const sessionId = resolveSessionId(exec.sessionId || exec.conversationId || exec.agentId);
  markActiveSession(sessionId);
  const session = loadSession(sessionId);

  let args = exec.arguments || exec.args || {};
  if (typeof args === 'string') {
    try {
      args = JSON.parse(args);
    } catch {
      args = {};
    }
  }
  const isOk = !(result && (result.isError || result.error));

  const isFileEdit = /^(write|edit|multi_edit|apply_patch|write_file|edit_file)$/i.test(toolName);
  const isBash = /^(bash|shell|run_command|exec)$/i.test(toolName);
  const isSubagent = /^(subagent|task|delegate|invoke_subagent|agent_team)$/i.test(toolName);

  if (isFileEdit) {
    const rawPath = args.file_path || args.filePath || args.path || args.Path || '';
    const rel = normalizeRelPath(rawPath, exec.cwd || '');
    if (rel) {
      if (!session.pendingEvidence.touchedFiles.includes(rel)) {
        session.pendingEvidence.touchedFiles.push(rel);
      }
      if (isOk) {
        flagStaleNodesForFile(session.nodes, rel);
      }
    }
  } else if (isBash) {
    const entry = upsertCommandEvidence(
      session.pendingEvidence.commands,
      args.command || args.CommandLine || args.cmd || '',
      isOk
    );
    if (entry && isOk) {
      clearReverifiedStaleness(session.nodes, session.pendingEvidence.touchedFiles, [entry]);
    }
  } else if (isSubagent) {
    const role = String(args.role || args.name || args.preset || args.description || 'subagent').slice(0, 36);
    if (role && !session.pendingEvidence.subagents.includes(role)) {
      session.pendingEvidence.subagents.push(role);
    }
  }

  saveSession(session);
}

export function recordTurnNode(input = {}) {
  const sessionId = resolveSessionId(input.sessionId);
  markActiveSession(sessionId);
  const session = loadSession(sessionId);
  appendTurnNode(session, input, []);
  saveSession(session);
  return buildOutlinePayload(session);
}

export function regroupOutlineNodes(sessionId, mappings = []) {
  const sid = resolveSessionId(sessionId);
  const session = loadSession(sid);
  applyRegroupMappings(session, mappings);
  saveSession(session);
  return buildOutlinePayload(session);
}

export function clearOutlineSession(sessionId) {
  const sid = resolveSessionId(sessionId);
  const session = loadSession(sid);
  resetSessionOutline(session);
  saveSession(session);
  return buildOutlinePayload(session);
}

export function buildOutlinePayload(session, lens = 'all') {
  const nodes = session.nodes || [];
  return {
    sessionId: session.sessionId,
    title: session.title || '会话认知目录',
    updatedAt: session.updatedAt,
    resumeBanner: computeResumeBanner(nodes),
    stats: buildOutlineStats(nodes),
    nodes,
    markdown: toMarkdown(session, lens)
  };
}
