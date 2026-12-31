import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ensureDirSync } from '../lib/fs-utils.mjs';
import {
  MAX_DEPTH,
  STORE_KEEP,
  applyGeneratedOutline,
  applyRegroupMappings,
  attachResolvedStatuses,
  buildNodesFromMessages,
  buildNodesFromTopics,
  buildOutlineStats,
  buildRulerModel,
  clampParent,
  clearReverifiedStaleness,
  computeBranchFileConflicts,
  computeResumeBanner,
  deriveBoardViewModel,
  flagStaleNodesForFile,
  getNodeDepth,
  normalizeCompactions,
  normalizeContextUsage,
  normalizeFlowGraph,
  normalizeRelPath,
  readJsonSafe,
  renameNodeTitleInSession,
  renameSessionTitleInSession,
  resetSessionOutline,
  sanitizeId,
  toMarkdown,
  updateNodeFlagsInSession,
  upsertCommandEvidence,
  writeJsonAtomic
} from '../lib/outline-core.mjs';
import {
  applySessionSignals,
  completedTranscriptTurn,
  liveTurnState,
  clearPendingEvidence,
  createSessionPersistence,
  snapshotStaleState,
  updateTailNodeInPlace,
  upgradeOrAppendTurnNode
} from '../lib/session-store.mjs';
import {
  captureBranchFlags,
  computeBranchVisualSig,
  restoreBranchFlags
} from '../lib/branch-utils.mjs';
import {
  attachDshBranches,
  computeDshSyncSig,
  mergeDshBranchesIntoCuratedNodes,
  parseDshMessagesWithSignals
} from './dsh-sync.mjs';

export {
  MAX_DEPTH,
  STORE_KEEP,
  clampParent,
  computeResumeBanner,
  getNodeDepth,
  normalizeRelPath,
  toMarkdown
};

const activeCache = new Map();
const payloadCacheBySession = new WeakMap();

export function getStoreDir() {
  const dshHome = process.env.DSH_HOME || path.join(os.homedir(), '.dsh');
  const dir =
    process.env.DSH_OUTLINE_DATA_DIR ||
    path.join(dshHome, 'plugin-data', 'outline-sidebar');
  ensureDirSync(path.join(dir, 'sessions'));
  return dir;
}

const persistence = createSessionPersistence({
  getStoreDir,
  idField: 'sessionId',
  cacheMax: 32,
  pruneIntervalMs: 60_000
});

export const loadSession = persistence.loadSession;
export const loadSessionReadOnly = persistence.loadSessionReadOnly;
export const saveSession = persistence.saveSession;

function getActiveMapPath() {
  return path.join(getStoreDir(), 'active-sessions.json');
}

function readCachedActiveMap(filePath, fallback) {
  let st;
  try {
    st = fs.statSync(filePath);
  } catch {
    activeCache.delete(filePath);
    return fallback;
  }
  const hit = activeCache.get(filePath);
  if (hit && hit.mtimeMs === st.mtimeMs && hit.size === st.size) {
    return hit.data;
  }
  const data = readJsonSafe(filePath, fallback);
  activeCache.set(filePath, { mtimeMs: st.mtimeMs, size: st.size, data });
  return data;
}

function updateActiveCacheAfterWrite(filePath, data) {
  try {
    const st = fs.statSync(filePath);
    activeCache.set(filePath, { mtimeMs: st.mtimeMs, size: st.size, data });
  } catch {
    activeCache.delete(filePath);
  }
}

export function resolveSessionId(explicitId) {
  if (explicitId && explicitId !== 'auto' && explicitId !== 'current') {
    return sanitizeId(explicitId);
  }
  const map = readCachedActiveMap(getActiveMapPath(), { latest: 'default' });
  return map.latest || 'default';
}

export function markActiveSession(sessionId) {
  if (!sessionId) return;
  const clean = sanitizeId(sessionId);
  const mapPath = getActiveMapPath();
  const map = readCachedActiveMap(mapPath, { latest: '' });
  if (map.latest === clean) return;
  const next = { ...map, latest: clean };
  writeJsonAtomic(mapPath, next);
  updateActiveCacheAfterWrite(mapPath, next);
}

// 侧栏当前显示的聊天会话。工具的 toolCtx.sessionId 是 agent 会话，
// 恢复/续接后会和聊天会话分叉；客户端挂载时把可见会话报上来，工具优先落这里。
export function markVisibleSession(sessionId) {
  if (!sessionId) return;
  const clean = sanitizeId(sessionId);
  const mapPath = getActiveMapPath();
  const map = readCachedActiveMap(mapPath, { latest: '' });
  if (map.visible === clean) return;
  const next = { ...map, visible: clean };
  writeJsonAtomic(mapPath, next);
  updateActiveCacheAfterWrite(mapPath, next);
}

export function visibleSessionId() {
  const map = readCachedActiveMap(getActiveMapPath(), {});
  return map.visible || '';
}

/**
 * Passively records DSH `tools/result` event emissions.
 * Supports DSH built-in tools: write, edit, multi_edit, apply_patch, bash, subagent / task.
 */
export function observeDshToolResult(exec, result) {
  if (!exec || typeof exec !== 'object') return;
  const toolName = String(exec.name || '');
  if (!toolName || toolName.startsWith('outline_')) return;

  const isFileEdit = /^(write|edit|multi_edit|apply_patch|write_file|edit_file)$/i.test(toolName);
  const isStrReplaceEditor = /^str_replace_editor$/i.test(toolName);
  const isBash = /^(bash|pwsh|shell|run_command|exec)$/i.test(toolName);
  const isSubagent = /^(subagent|task|delegate|invoke_subagent|agent_team)$/i.test(toolName);
  // Early no-op fast exit: ignore read/grep/glob/ls/search without touching disk.
  if (!isFileEdit && !isStrReplaceEditor && !isBash && !isSubagent) return;

  let args = exec.arguments || exec.args || {};
  if (typeof args === 'string') {
    try {
      args = JSON.parse(args);
    } catch {
      args = {};
    }
  }
  if (!args || typeof args !== 'object') args = {};
  if (isStrReplaceEditor) {
    const editorCmd = String(args.command || '').trim().toLowerCase();
    if (editorCmd !== 'create' && editorCmd !== 'str_replace' && editorCmd !== 'insert') return;
  }

  const sessionId = resolveSessionId(exec.sessionId || exec.conversationId || exec.agentId);
  markActiveSession(sessionId);
  const session = loadSession(sessionId);

  const isOk = !(result && (result.isError || result.error));
  let dirty = false;

  if (isFileEdit || isStrReplaceEditor) {
    const rawPath = isStrReplaceEditor
      ? (args.path || '')
      : (args.file_path || args.filePath || args.path || args.Path || '');
    const rel = normalizeRelPath(rawPath, exec.cwd || session.workspace || '');
    if (rel) {
      if (!session.pendingEvidence.touchedFiles.includes(rel)) {
        session.pendingEvidence.touchedFiles.push(rel);
        dirty = true;
      }
      if (isOk) {
        const beforeStale = snapshotStaleState(session.nodes);
        flagStaleNodesForFile(session.nodes, rel);
        if (beforeStale !== snapshotStaleState(session.nodes)) dirty = true;
      }
    }
  } else if (isBash) {
    const rawCmd = args.command || args.CommandLine || args.cmd || '';
    if (rawCmd) {
      const entry = upsertCommandEvidence(
        session.pendingEvidence.commands,
        rawCmd,
        isOk
      );
      if (entry) {
        dirty = true;
        if (isOk) {
          clearReverifiedStaleness(session.nodes, [entry]);
        }
      }
    }
  } else if (isSubagent) {
    const role = String(args.name || args.role || args.preset || args.description || 'subagent').slice(0, 36);
    if (role && !session.pendingEvidence.subagents.includes(role)) {
      session.pendingEvidence.subagents.push(role);
      dirty = true;
    }
  }

  if (dirty) saveSession(session);
}

export function recordTurnNode(input = {}) {
  const sessionId = resolveSessionId(input.sessionId);
  markActiveSession(sessionId);
  const session = loadSession(sessionId);
  const roots = session.workspace ? [session.workspace] : [];
  const turnCount = Number(input._turnCount) || 0;

  upgradeOrAppendTurnNode(session, input, { roots, turnCount, source: 'tool' });

  session.clearedTranscriptSig = '';
  session.hasUnrefinedTurns = false;
  saveSession(session);
  return buildOutlinePayload(session);
}

// 侧栏的标记：pin、三档重要度、以及手动任务状态覆写。刷新/重开/精细化都在。
export function updateNodeFlags(sessionId, id, patch = {}) {
  const sid = resolveSessionId(sessionId);
  const session = loadSession(sid);
  if (!updateNodeFlagsInSession(session, id, patch)) return buildOutlinePayload(session);
  saveSession(session);
  return buildOutlinePayload(session);
}

export function renameSessionTitle(sessionId, title) {
  const sid = resolveSessionId(sessionId);
  const session = loadSession(sid);
  renameSessionTitleInSession(session, title);
  saveSession(session);
  return buildOutlinePayload(session);
}

export function renameNodeTitle(sessionId, nodeId, title) {
  const sid = resolveSessionId(sessionId);
  const session = loadSession(sid);
  if (!renameNodeTitleInSession(session, nodeId, title)) return buildOutlinePayload(session);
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

export function clearOutlineSession(sessionId, opts = {}) {
  const sid = resolveSessionId(sessionId);
  const session = loadSession(sid);
  resetSessionOutline(session);
  const syncSig = typeof opts.syncSig === 'string' ? opts.syncSig : '';
  session.clearedTranscriptSig = syncSig;
  session.transcriptSyncSig = syncSig;
  session.completedTurn = 0;
  session.refinedAt = 0;
  session.syncedTurnCount = 0;
  session.hasUnrefinedTurns = false;
  saveSession(session);
  return buildOutlinePayload(session);
}

/**
 * Syncs a DSH session outline from live `deriveMessages()` + optional `snapshotEvents()` +
 * `subagents.listDescendants()` + optional `agentTeam` projection. Preserves refined trees
 * and appends new turns incrementally (or updates the latest turn in place).
 */
export function applyDshActivityToTail(turns, dshSession) {
  if (!Array.isArray(turns) || turns.length === 0 || !dshSession) return turns;
  const tail = turns[turns.length - 1];
  if (dshSession.activity === 'running' || dshSession.activity === 'working') {
    if (tail.status !== 'NEEDOK' && tail.status !== 'ERRORED' && tail.status !== 'PAUSED') {
      tail.status = 'DOING';
    }
  } else if (dshSession.activity === 'idle' && tail.status === 'DOING') {
    tail.status = (!tail.conclusion && !tail.replyPreview) ? 'DONE' : '';
  }
  return turns;
}

export function syncSessionFromDsh(
  sessionId,
  { dshSession, cwd = '', descendants = [], sessionsService = null, agentTeam = null, force = false, preserveExistingBranches = false } = {}
) {
  const sid = resolveSessionId(sessionId);
  const roSession = loadSessionReadOnly(sid);
  if (!dshSession || typeof dshSession.deriveMessages !== 'function') {
    return roSession;
  }
  const sig = computeDshSyncSig(dshSession, descendants, agentTeam);
  if (!sig) return roSession;

  if (!force) {
    const hasCompletedTurn = !(roSession.syncedTurnCount > 0) || roSession.completedTurn !== undefined;
    if (hasCompletedTurn && roSession.transcriptSyncSig === sig) return roSession;
    if (roSession.clearedTranscriptSig && roSession.clearedTranscriptSig === sig) return roSession;
  }

  const session = persistence.isReadOnlySessionRef(roSession)
    ? structuredClone(roSession)
    : roSession;

  if (cwd) session.workspace = cwd;
  const roots = session.workspace ? [session.workspace] : [];

  let builtTurns = [];
  let events = [];
  let signalsChanged = false;
  try {
    const messages = dshSession.deriveMessages();
    events = typeof dshSession.snapshotEvents === 'function' ? dshSession.snapshotEvents() : [];
    const parsed = parseDshMessagesWithSignals(messages, roots, events);
    builtTurns = applyDshActivityToTail(buildNodesFromMessages(parsed.messages, roots), dshSession);
    session.completedTurn = completedTranscriptTurn(builtTurns);
    signalsChanged = applySessionSignals(session, {
      hasCompactions: true,
      compactions: parsed.compactions,
      hasContextUsage: true,
      contextUsage: parsed.contextUsage
    });
  } catch {
    return session;
  }

  if (builtTurns.length === 0) {
    session.transcriptSyncSig = sig;
    if (force || signalsChanged || fs.existsSync(persistence.getSessionPath(sid))) {
      clearPendingEvidence(session);
      saveSession(session);
    }
    return session;
  }

  const hasCurated =
    Boolean(session.refined) || (session.nodes || []).some((n) => n && (n.source === 'tool' || n.source === 'mcp'));

  if (force || !hasCurated || (session.nodes || []).length === 0) {
    for (const n of builtTurns) {
      n.source = 'transcript';
    }
    const withBranches = attachDshBranches(builtTurns, {
      sessionId: sid,
      descendants,
      sessionsService,
      agentTeam,
      parentCwd: session.workspace || '',
      parentEvents: events
    });
    applyGeneratedOutline(session, withBranches, false);
    clearPendingEvidence(session);
    session.clearedTranscriptSig = '';
    session.hasUnrefinedTurns = false;
    session.syncedTurnCount = builtTurns.length;
    session.transcriptSyncSig = sig;
    saveSession(session);
    return session;
  }

  const prevCount = Number(session.syncedTurnCount) || 0;
  let dirty = signalsChanged;
  if (builtTurns.length > prevCount) {
    const newTurns = builtTurns.slice(prevCount);
    const byId = new Map((session.nodes || []).map((n) => [n.id, n]));
    let activeRoot = session.nodes[session.nodes.length - 1] || null;
    const guard = new Set();
    while (activeRoot && activeRoot.parentId && byId.has(activeRoot.parentId) && !guard.has(activeRoot.id)) {
      guard.add(activeRoot.id);
      activeRoot = byId.get(activeRoot.parentId);
    }
    const activeRootId = activeRoot ? activeRoot.id : null;

    newTurns.forEach((nt, idx) => {
      delete nt._subagentCalls;
      delete nt._swarmAdds;
      for (const rel of nt.touchedFiles || []) {
        flagStaleNodesForFile(session.nodes, rel);
      }
      if (Array.isArray(nt.commands) && nt.commands.length > 0) {
        clearReverifiedStaleness(session.nodes, nt.commands);
      }
      const seq = session.nextSeq || session.nodes.length + 1;
      nt.id = `t${seq}`;
      nt.turn = prevCount + idx + 1;
      nt.parentId = clampParent(session.nodes, activeRootId);
      nt.source = 'transcript';
      session.nodes.push(nt);
      session.nextSeq = seq + 1;
    });
    session.hasUnrefinedTurns = true;
    session.clearedTranscriptSig = '';
    session.syncedTurnCount = builtTurns.length;
    dirty = true;
  } else if (builtTurns.length > 0) {
    if (updateTailNodeInPlace(session, builtTurns[builtTurns.length - 1], builtTurns.length)) {
      dirty = true;
    }
  }

  // Always refresh live branch nodes onto curated tree, preserving manual pin/importance/status
  if (preserveExistingBranches && (!Array.isArray(descendants) || descendants.length === 0) && !agentTeam) {
    const hasExistingBranches = (session.nodes || []).some((n) => n && (n.kind === 'subagent' || n.kind === 'swarm'));
    clearPendingEvidence(session);
    if (!hasExistingBranches && session.transcriptSyncSig !== sig) {
      session.transcriptSyncSig = sig;
      dirty = true;
    }
    if (dirty) saveSession(session);
    return session;
  }
  const prevBranchFlags = captureBranchFlags(session.nodes);
  const merged = mergeDshBranchesIntoCuratedNodes(session.nodes, builtTurns, {
    sessionId: sid,
    descendants,
    sessionsService,
    agentTeam,
    parentCwd: session.workspace || '',
    parentEvents: events
  });
  restoreBranchFlags(merged, prevBranchFlags);
  const prevBranchSig = computeBranchVisualSig(session.nodes);
  const nextBranchSig = computeBranchVisualSig(merged);
  if (dirty || prevBranchSig !== nextBranchSig) {
    session.nodes = merged;
    session.nextSeq = session.nodes.length + 1;
    dirty = true;
  }

  const sigChanged = session.transcriptSyncSig !== sig;
  clearPendingEvidence(session);
  session.transcriptSyncSig = sig;
  if (dirty || sigChanged) {
    saveSession(session);
  }
  return session;
}

// B: quick backfill — build flat turn nodes + tool evidence + branches from derived conversation messages.
export function backfillOutline(sessionId, messages, opts = {}) {
  const sid = resolveSessionId(sessionId);
  const session = loadSession(sid);
  if (opts.cwd) session.workspace = opts.cwd;
  const roots = session.workspace ? [session.workspace] : [];
  const events = Array.isArray(opts.events) ? opts.events : [];
  const parsed = parseDshMessagesWithSignals(messages, roots, events);
  const nodes = buildNodesFromMessages(parsed.messages, roots);
  applySessionSignals(session, {
    hasCompactions: true,
    compactions: parsed.compactions,
    hasContextUsage: true,
    contextUsage: parsed.contextUsage
  });
  // Empty-message guard: never wipe pre-existing recorded nodes if history yields 0 user turns.
  if (nodes.length > 0) {
    for (const n of nodes) n.source = 'transcript';
    const withBranches = attachDshBranches(nodes, {
      sessionId: sid,
      descendants: opts.descendants || [],
      sessionsService: opts.sessionsService || null,
      agentTeam: opts.agentTeam || null,
      parentCwd: session.workspace || '',
      parentEvents: events
    });
    applyGeneratedOutline(session, withBranches, false);
    clearPendingEvidence(session);
    session.clearedTranscriptSig = '';
    session.hasUnrefinedTurns = false;
    session.completedTurn = completedTranscriptTurn(nodes);
    session.syncedTurnCount = nodes.length;
    if (typeof opts.syncSig === 'string') session.transcriptSyncSig = opts.syncSig;
    saveSession(session);
  }
  return buildOutlinePayload(session);
}

// C: refine — rebuild the outline as a 3-level tree from an LLM topic structure, preserving evidence/pins/branches.
export function refineOutline(sessionId, topics, opts = {}) {
  const nodes = buildNodesFromTopics(topics);
  if (nodes.length === 0) {
    throw new Error('outline refine: no topics generated');
  }
  const sid = resolveSessionId(sessionId);
  const session = loadSession(sid);
  if (opts.cwd) session.workspace = opts.cwd;
  const transcriptTurns = Array.isArray(opts.transcriptTurns) ? opts.transcriptTurns : [];
  session.completedTurn = completedTranscriptTurn(transcriptTurns);
  applyGeneratedOutline(session, nodes, true, {
    transcriptTurns,
    sessionTitle: opts.sessionTitle || '',
    flow: Object.prototype.hasOwnProperty.call(opts, 'flow') ? opts.flow : null
  });
  if (
    transcriptTurns.length > 0 ||
    (Array.isArray(opts.descendants) && opts.descendants.length > 0) ||
    (opts.agentTeam && opts.agentTeam.enabled && Array.isArray(opts.agentTeam.tasks) && opts.agentTeam.tasks.length > 0)
  ) {
    session.nodes = mergeDshBranchesIntoCuratedNodes(session.nodes, transcriptTurns, {
      sessionId: sid,
      descendants: opts.descendants || [],
      sessionsService: opts.sessionsService || null,
      agentTeam: opts.agentTeam || null,
      parentCwd: session.workspace || '',
      parentEvents: Array.isArray(opts.parentEvents) ? opts.parentEvents : []
    });
    session.nextSeq = session.nodes.length + 1;
    if (transcriptTurns.length > 0) session.syncedTurnCount = transcriptTurns.length;
  }
  if (typeof opts.syncSig === 'string' && opts.syncSig) {
    session.transcriptSyncSig = opts.syncSig;
  }
  clearPendingEvidence(session);
  session.clearedTranscriptSig = '';
  session.hasUnrefinedTurns = false;
  session.refinedAt = Date.now();
  saveSession(session);
  return buildOutlinePayload(session);
}

export function buildOutlinePayload(session, lens = 'all', { includeMarkdown = true, parentSession = null } = {}) {
  const useCache = persistence.isReadOnlySessionRef(session);
  let cacheMap = null;
  let cacheKey = '';
  if (useCache) {
    cacheKey = `${lens}|${includeMarkdown ? 1 : 0}|${parentSession ? `${parentSession.sessionId || ''}:${parentSession.label || ''}` : ''}`;
    cacheMap = payloadCacheBySession.get(session);
    if (cacheMap && cacheMap.has(cacheKey)) {
      return cacheMap.get(cacheKey);
    }
  }
  const refined = Boolean(session.refined);
  const hasUnrefinedTurns = Boolean(session.hasUnrefinedTurns);
  const nodes = attachResolvedStatuses(session.nodes || [], {
    refined,
    hasUnrefinedTurns
  });
  const compactions = normalizeCompactions(session.compactions);
  const contextUsage = normalizeContextUsage(session.contextUsage);
  const branchFileConflicts = computeBranchFileConflicts(nodes);
  const flow = session.flow ? normalizeFlowGraph(session.flow, nodes) : null;
  const board = deriveBoardViewModel(nodes, flow, {
    refined,
    hasUnrefinedTurns,
    compactions
  });
  const payload = {
    sessionId: session.sessionId,
    title: session.title || '',
    isTitleManual: Boolean(session.isTitleManual),
    workspace: session.workspace || '',
    updatedAt: session.updatedAt,
    refined,
    refinedAt: Number(session.refinedAt) || 0,
    liveTurn: liveTurnState(session),
    hasUnrefinedTurns,
    parentSession: parentSession || null,
    compactions,
    contextUsage,
    branchFileConflicts,
    flow,
    board,
    resumeBanner: computeResumeBanner(nodes, { refined, hasUnrefinedTurns }),
    stats: buildOutlineStats(nodes, { refined, hasUnrefinedTurns }),
    ruler: buildRulerModel(nodes, {
      compactions,
      contextUsage
    }),
    nodes
  };
  if (includeMarkdown) {
    payload.markdown = toMarkdown({ ...session, nodes }, lens, 'auto', { refined, hasUnrefinedTurns });
  }
  if (useCache) {
    if (!cacheMap) {
      cacheMap = new Map();
      payloadCacheBySession.set(session, cacheMap);
    }
    if (cacheMap.size >= 12) {
      const oldest = cacheMap.keys().next().value;
      if (oldest !== undefined) cacheMap.delete(oldest);
    }
    cacheMap.set(cacheKey, payload);
  }
  return payload;
}
