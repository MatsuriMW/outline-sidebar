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
} from '../lib/outline-core.mjs';

export {
  MAX_DEPTH,
  STORE_KEEP,
  clampParent,
  computeResumeBanner,
  getNodeDepth,
  normalizeRelPath,
  toMarkdown
};

/**
 * Resolves an isolated, plugin-owned data directory.
 * Never touches internal Antigravity auth/credential directories.
 */
export function getStoreDir() {
  const dir =
    process.env.OUTLINE_SIDEBAR_DATA_DIR ||
    path.join(os.homedir(), '.gemini', 'plugin-data', 'outline-sidebar');
  fs.mkdirSync(path.join(dir, 'sessions'), { recursive: true });
  return dir;
}

function getActiveMapPath() {
  return path.join(getStoreDir(), 'active-sessions.json');
}

function getSessionPath(conversationId) {
  return path.join(getStoreDir(), 'sessions', `${sanitizeId(conversationId)}.json`);
}

export function resolveActiveConversationId(explicitId, workspaceKey) {
  if (explicitId) return sanitizeId(explicitId);
  const map = readJsonSafe(getActiveMapPath(), { latest: 'default', byWorkspace: {} });
  if (workspaceKey && map.byWorkspace) {
    const normWs = String(workspaceKey).replace(/\\/g, '/').replace(/\/+$/, '');
    if (map.byWorkspace[normWs]) return map.byWorkspace[normWs];
    for (const [ws, cid] of Object.entries(map.byWorkspace)) {
      if (normWs.startsWith(`${ws}/`) || ws.startsWith(`${normWs}/`)) {
        return cid;
      }
    }
  }
  return map.latest || 'default';
}

function recordActiveConversation(conversationId, cwd, workspacePaths = []) {
  if (!conversationId) return;
  const cleanId = sanitizeId(conversationId);
  const map = readJsonSafe(getActiveMapPath(), { latest: cleanId, byWorkspace: {} });
  map.latest = cleanId;
  const candidates = [...(Array.isArray(workspacePaths) ? workspacePaths : []), cwd]
    .filter(Boolean)
    .map((p) => String(p).replace(/\\/g, '/').replace(/\/+$/, ''));
  map.byWorkspace = map.byWorkspace || {};
  for (const ws of candidates) {
    if (ws) map.byWorkspace[ws] = cleanId;
  }
  writeJsonAtomic(getActiveMapPath(), map);
}

export function loadSession(conversationId) {
  const cleanId = sanitizeId(conversationId);
  const fallback = {
    conversationId: cleanId,
    title: '',
    workspace: '',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    nextSeq: 1,
    lastUserInput: '',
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
  writeJsonAtomic(getSessionPath(session.conversationId), session);
  pruneSessionsDir(path.join(getStoreDir(), 'sessions'), STORE_KEEP);
}

export function recordHookEvent(payload) {
  if (!payload || typeof payload !== 'object') return;
  const convId = payload.conversationId || 'default';
  const cwd = payload.cwd || '';
  const wsPaths = Array.isArray(payload.workspacePaths) ? payload.workspacePaths : [];

  recordActiveConversation(convId, cwd, wsPaths);
  const session = loadSession(convId);

  if (!session.workspace && (wsPaths[0] || cwd)) {
    session.workspace = wsPaths[0] || cwd;
  }
  if (payload.lastUserInput && typeof payload.lastUserInput === 'string') {
    session.lastUserInput = payload.lastUserInput.slice(0, 240);
    if (!session.title) {
      session.title = payload.lastUserInput.trim().split('\n')[0].slice(0, 48);
    }
  }

  if (payload.hookEventName === 'PostToolUse' && payload.toolCall) {
    const toolName = String(payload.toolCall.name || '');
    const args = payload.toolCall.args || {};
    const isOk = !payload.error;

    if (toolName === 'write_file' || toolName === 'edit_file') {
      const rel = normalizeRelPath(args.Path || args.path || '', cwd, wsPaths);
      if (rel) {
        if (!session.pendingEvidence.touchedFiles.includes(rel)) {
          session.pendingEvidence.touchedFiles.push(rel);
        }
        if (isOk) {
          flagStaleNodesForFile(session.nodes, rel);
        }
      }
    } else if (toolName === 'run_command') {
      const entry = upsertCommandEvidence(
        session.pendingEvidence.commands,
        args.CommandLine || args.command || '',
        isOk
      );
      if (entry && isOk) {
        clearReverifiedStaleness(session.nodes, session.pendingEvidence.touchedFiles, [entry]);
      }
    } else if (toolName === 'invoke_subagent') {
      const subs = Array.isArray(args.Subagents) ? args.Subagents : [];
      for (const s of subs) {
        const role = String(s.Role || s.TypeName || 'Subagent').slice(0, 40);
        if (role && !session.pendingEvidence.subagents.includes(role)) {
          session.pendingEvidence.subagents.push(role);
        }
      }
    }
  }

  saveSession(session);
}

export function recordTurnNode(input = {}) {
  const convId = resolveActiveConversationId(input.conversationId, process.cwd());
  const session = loadSession(convId);
  appendTurnNode(session, input, [session.workspace]);
  saveSession(session);
  return buildOutlinePayload(session);
}

export function regroupOutlineNodes(conversationId, mappings = []) {
  const convId = resolveActiveConversationId(conversationId, process.cwd());
  const session = loadSession(convId);
  applyRegroupMappings(session, mappings);
  saveSession(session);
  return buildOutlinePayload(session);
}

export function clearOutlineSession(conversationId) {
  const convId = resolveActiveConversationId(conversationId, process.cwd());
  const session = loadSession(convId);
  resetSessionOutline(session);
  saveSession(session);
  return buildOutlinePayload(session);
}

export function buildOutlinePayload(session, lens = 'all') {
  const nodes = session.nodes || [];
  return {
    conversationId: session.conversationId,
    title: session.title || '会话认知目录',
    updatedAt: session.updatedAt,
    resumeBanner: computeResumeBanner(nodes),
    stats: buildOutlineStats(nodes),
    nodes,
    markdown: toMarkdown(session, lens)
  };
}
