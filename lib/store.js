import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  MAX_DEPTH,
  STORE_KEEP,
  appendTurnNode,
  applyGeneratedOutline,
  applyRegroupMappings,
  attachResolvedStatuses,
  buildNodesFromMessages,
  buildNodesFromTopics,
  buildOutlineStats,
  clampParent,
  clearReverifiedStaleness,
  computeResumeBanner,
  flagStaleNodesForFile,
  getNodeDepth,
  normalizeRelPath,
  normalizeStatus,
  pruneSessionsDir,
  readJsonSafe,
  resetSessionOutline,
  sanitizeId,
  toMarkdown,
  updateNodeFlagsInSession,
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

// 侧栏当前显示的聊天会话。工具的 toolCtx.sessionId 是 agent 会话，
// 恢复/续接后会和聊天会话分叉；客户端挂载时把可见会话报上来，工具优先落这里。
export function markVisibleSession(sessionId) {
  if (!sessionId) return;
  const clean = sanitizeId(sessionId);
  const map = readJsonSafe(getActiveMapPath(), { latest: clean });
  map.visible = clean;
  writeJsonAtomic(getActiveMapPath(), map);
}

export function visibleSessionId() {
  const map = readJsonSafe(getActiveMapPath(), {});
  return map.visible || '';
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
        clearReverifiedStaleness(session.nodes, [entry]);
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

// 侧栏的标记：pin 与三档重要度。两者都写进节点本身，刷新/重开都在。
export function updateNodeFlags(sessionId, id, patch = {}) {
  const sid = resolveSessionId(sessionId);
  const session = loadSession(sid);
  if (!updateNodeFlagsInSession(session, id, patch)) return buildOutlinePayload(session);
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

// B: quick backfill — build flat turn nodes from derived conversation messages.
export function backfillOutline(sessionId, messages) {
  const sid = resolveSessionId(sessionId);
  const session = loadSession(sid);
  applyGeneratedOutline(session, buildNodesFromMessages(messages), false);
  saveSession(session);
  return buildOutlinePayload(session);
}

// C: refine — rebuild the outline as a 3-level tree from an LLM topic structure.
export function refineOutline(sessionId, topics) {
  const nodes = buildNodesFromTopics(topics);
  if (nodes.length === 0) {
    throw new Error('outline refine: no topics generated');
  }
  const sid = resolveSessionId(sessionId);
  const session = loadSession(sid);
  applyGeneratedOutline(session, nodes, true);
  saveSession(session);
  return buildOutlinePayload(session);
}

export function buildOutlinePayload(session, lens = 'all') {
  const nodes = attachResolvedStatuses(session.nodes || [], {
    refined: Boolean(session.refined)
  });
  return {
    sessionId: session.sessionId,
    title: session.title || '会话认知目录',
    updatedAt: session.updatedAt,
    refined: Boolean(session.refined),
    resumeBanner: computeResumeBanner(nodes, { refined: Boolean(session.refined) }),
    stats: buildOutlineStats(nodes),
    nodes,
    markdown: toMarkdown({ ...session, nodes }, lens)
  };
}
