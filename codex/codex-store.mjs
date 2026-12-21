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
  isVerificationCommand,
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
} from '../lib/outline-core.mjs';
import {
  attachCodexBranchNodes,
  computeCodexBranchSig,
  mergeCodexBranchesIntoCuratedNodes
} from './codex-branches.mjs';
import {
  getCodexThreadMeta,
  probeCodexThreadSync,
  readCodexHostLocale,
  readCodexParentThread,
  readCodexThreadMessages,
  readCodexThreadSig
} from './codex-db.mjs';

const INVALID_THREAD_IDS = new Set(['', 'auto', 'current', 'default']);
const SESSION_CACHE_MAX = 16;
const PRUNE_INTERVAL_MS = 60_000;
const sessionCache = new Map();
let lastPruneAt = 0;

export function getCodexStoreDir() {
  const dir =
    process.env.OUTLINE_CODEX_DATA_DIR ||
    path.join(os.homedir(), '.codex', 'plugin-data', 'outline-sidebar');
  fs.mkdirSync(path.join(dir, 'sessions'), { recursive: true });
  return dir;
}

export function getCodexSessionPath(threadId) {
  return path.join(getCodexStoreDir(), 'sessions', `${sanitizeId(threadId)}.json`);
}

export function requireThreadId(rawId) {
  const trimmed = String(rawId || '').trim();
  if (INVALID_THREAD_IDS.has(trimmed.toLowerCase())) {
    throw new Error('A threadId is required.');
  }
  return sanitizeId(trimmed);
}

function makeFallbackSession(cleanId) {
  return {
    conversationId: cleanId,
    title: '',
    workspace: '',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    nextSeq: 1,
    refined: false,
    hasUnrefinedTurns: false,
    transcriptSyncSig: '',
    clearedTranscriptSig: '',
    syncedTurnCount: 0,
    lastUserInput: '',
    pendingEvidence: {
      touchedFiles: [],
      commands: [],
      subagents: []
    },
    nodes: []
  };
}

function statFileSig(filePath) {
  try {
    const st = fs.statSync(filePath);
    return `${st.ino}:${Math.floor(st.mtimeMs)}:${st.size}`;
  } catch {
    return '';
  }
}

function cacheSet(filePath, sig, session) {
  if (!sig) return;
  if (sessionCache.has(filePath)) sessionCache.delete(filePath);
  else if (sessionCache.size >= SESSION_CACHE_MAX) {
    const oldestKey = sessionCache.keys().next().value;
    if (oldestKey !== undefined) sessionCache.delete(oldestKey);
  }
  sessionCache.set(filePath, { sig, session: structuredClone(session) });
}

export function loadCodexSession(threadId) {
  const cleanId = sanitizeId(threadId);
  const filePath = getCodexSessionPath(cleanId);
  const sig = statFileSig(filePath);
  if (!sig) {
    sessionCache.delete(filePath);
    return makeFallbackSession(cleanId);
  }
  const cached = sessionCache.get(filePath);
  if (cached && cached.sig === sig) {
    sessionCache.delete(filePath);
    sessionCache.set(filePath, cached);
    return structuredClone(cached.session);
  }
  const loaded = readJsonSafe(filePath, makeFallbackSession(cleanId));
  cacheSet(filePath, sig, loaded);
  return loaded;
}

export function saveCodexSession(session) {
  session.updatedAt = Date.now();
  const filePath = getCodexSessionPath(session.conversationId);
  const existedBefore = sessionCache.has(filePath) || fs.existsSync(filePath);
  writeJsonAtomic(filePath, session);
  const now = Date.now();
  if (!existedBefore || now - lastPruneAt >= PRUNE_INTERVAL_MS) {
    lastPruneAt = now;
    pruneSessionsDir(path.join(getCodexStoreDir(), 'sessions'), STORE_KEEP);
  }
  cacheSet(filePath, statFileSig(filePath), session);
}

function clearPendingEvidence(session) {
  session.pendingEvidence = { touchedFiles: [], commands: [], subagents: [] };
}

function readTranscriptTurns(threadId, roots, meta = undefined) {
  const msgs = readCodexThreadMessages(threadId, roots, meta !== undefined ? { meta } : {});
  return msgs.length > 0 ? buildNodesFromMessages(msgs, roots) : [];
}

function updateTailNodeInPlace(session, latestBuilt, latestTurnNum) {
  if (!latestBuilt || !Array.isArray(session.nodes) || session.nodes.length === 0) return false;
  const nonBranch = session.nodes.filter(
    (n) => n && !n.isTopicGroup && n.kind !== 'subagent' && n.kind !== 'swarm'
  );
  if (nonBranch.length === 0) return false;

  let tailNode =
    nonBranch.find((n) => Array.isArray(n.sourceTurns) && n.sourceTurns.includes(latestTurnNum)) ||
    nonBranch.find((n) => n.turn === latestTurnNum) ||
    null;
  if (!tailNode && nonBranch[nonBranch.length - 1].source === 'transcript') {
    tailNode = nonBranch[nonBranch.length - 1];
  }
  if (!tailNode) return false;

  let changed = false;
  const allowSummaryOverwrite = tailNode.source === 'transcript' || !tailNode.conclusion;
  if (allowSummaryOverwrite) {
    if (latestBuilt.conclusion && latestBuilt.conclusion !== tailNode.conclusion) {
      tailNode.conclusion = latestBuilt.conclusion;
      changed = true;
    }
    if (latestBuilt.replyPreview && latestBuilt.replyPreview !== tailNode.replyPreview) {
      tailNode.replyPreview = latestBuilt.replyPreview;
      changed = true;
    }
    const nextOpen = Array.isArray(latestBuilt.openItems) ? latestBuilt.openItems : [];
    if (
      tailNode.source === 'transcript' &&
      JSON.stringify(nextOpen) !== JSON.stringify(tailNode.openItems || [])
    ) {
      tailNode.openItems = nextOpen;
      changed = true;
    }
  }

  for (const rel of latestBuilt.touchedFiles || []) {
    if (!Array.isArray(tailNode.touchedFiles)) tailNode.touchedFiles = [];
    if (!tailNode.touchedFiles.includes(rel)) {
      tailNode.touchedFiles.push(rel);
      flagStaleNodesForFile(session.nodes, rel);
      changed = true;
    }
  }

  if (Array.isArray(latestBuilt.commands) && latestBuilt.commands.length > 0) {
    if (!Array.isArray(tailNode.commands)) tailNode.commands = [];
    const prevCmdSig = tailNode.commands.map((c) => `${c.command}:${c.isOk ? 1 : 0}`).join('|');
    for (const cmd of latestBuilt.commands) {
      upsertCommandEvidence(tailNode.commands, cmd.command, cmd.isOk);
    }
    tailNode.commands = tailNode.commands.slice(-12);
    const nextCmdSig = tailNode.commands.map((c) => `${c.command}:${c.isOk ? 1 : 0}`).join('|');
    if (nextCmdSig !== prevCmdSig) {
      const beforeStale = snapshotStaleState(session.nodes);
      clearReverifiedStaleness(session.nodes, latestBuilt.commands);
      tailNode.verifiedByCommand = tailNode.commands.some(
        (c) => c && c.isOk && (c.verified || isVerificationCommand(c.command))
      );
      if (snapshotStaleState(session.nodes) !== beforeStale || true) changed = true;
    }
  }

  if (!tailNode.isStatusManual) {
    const nextSt = latestBuilt.status || '';
    const prevSt = tailNode.status || '';
    if (nextSt !== prevSt) {
      tailNode.status = nextSt;
      changed = true;
    }
  }

  return changed;
}

function snapshotStaleState(nodes) {
  if (!Array.isArray(nodes) || nodes.length === 0) return '';
  return nodes.map((n) => (n && n.isStale ? `1:${(n.staleFiles || []).join(',')}` : '0')).join('|');
}

export function recordCodexHookEvent(payload) {
  if (!payload || typeof payload !== 'object') return;
  const rawId = payload.session_id || payload.thread_id || payload.conversationId;
  let threadId;
  try {
    threadId = requireThreadId(rawId);
  } catch {
    return;
  }

  const session = loadCodexSession(threadId);
  if (!session.pendingEvidence) clearPendingEvidence(session);
  const cwd = String(payload.cwd || '');
  let dirty = false;

  if (!session.workspace && cwd) {
    session.workspace = cwd;
    dirty = true;
  }

  const eventName = String(payload.hook_event_name || payload.hookEventName || '');
  if (eventName === 'PostToolUse') {
    const toolName = String(payload.tool_name || (payload.toolCall && payload.toolCall.name) || '');
    const input = (payload.tool_input && typeof payload.tool_input === 'object')
      ? payload.tool_input
      : (payload.toolCall && payload.toolCall.args) || {};
    const respText = typeof payload.tool_response === 'string'
      ? payload.tool_response
      : JSON.stringify(payload.tool_response || '');
    const isOk = !payload.error && !/exit(?:ed with)?\s+code\s*(?::|=)?\s*(?:[1-9]\d*|-\d+)/i.test(respText);

    if (/apply_patch|write_file|edit_file/i.test(toolName)) {
      const candidatePath = input.path || input.Path || '';
      if (candidatePath) {
        const rel = normalizeRelPath(String(candidatePath), cwd, cwd ? [cwd] : []);
        if (rel) {
          if (!session.pendingEvidence.touchedFiles.includes(rel)) {
            session.pendingEvidence.touchedFiles.push(rel);
            dirty = true;
          }
          if (isOk) {
            const before = snapshotStaleState(session.nodes);
            flagStaleNodesForFile(session.nodes, rel);
            if (snapshotStaleState(session.nodes) !== before) dirty = true;
          }
        }
      }
    } else if (/bash|shell|exec|command/i.test(toolName)) {
      const rawCmd = String(input.command || input.CommandLine || '');
      if (rawCmd) {
        const prev = session.pendingEvidence.commands.map((c) => `${c.command}:${c.isOk ? 1 : 0}`).join('|');
        const entry = upsertCommandEvidence(session.pendingEvidence.commands, rawCmd, isOk);
        const next = session.pendingEvidence.commands.map((c) => `${c.command}:${c.isOk ? 1 : 0}`).join('|');
        if (next !== prev) dirty = true;
        if (entry && isOk) {
          const before = snapshotStaleState(session.nodes);
          clearReverifiedStaleness(session.nodes, [entry]);
          if (snapshotStaleState(session.nodes) !== before) dirty = true;
        }
      }
    }
  }

  if (dirty) saveCodexSession(session);
}

export function syncCodexSession(threadId, { force = false } = {}) {
  const tid = requireThreadId(threadId);
  const session = loadCodexSession(tid);
  const { meta, sig, branchSig, combinedSig } = probeCodexThreadSync(tid);
  if (!session.workspace && meta && meta.cwd) {
    session.workspace = meta.cwd;
  }
  if (!sig && !branchSig) return session;

  if (!force) {
    if (session.transcriptSyncSig === combinedSig) return session;
    if (sig && session.clearedTranscriptSig === sig) return session;
  }

  const fullMeta = getCodexThreadMeta(tid) || meta;
  const metaRoots = fullMeta && Array.isArray(fullMeta.workspaceRoots) ? fullMeta.workspaceRoots : [];
  const roots = Array.from(new Set([session.workspace, ...metaRoots].filter(Boolean)));
  const builtTurns = sig ? readTranscriptTurns(tid, roots, fullMeta) : [];

  if (builtTurns.length === 0) {
    session.transcriptSyncSig = combinedSig;
    if (force || fs.existsSync(getCodexSessionPath(tid))) {
      clearPendingEvidence(session);
      saveCodexSession(session);
    }
    return session;
  }

  const hasCurated =
    Boolean(session.refined) || (session.nodes || []).some((n) => n && n.source === 'mcp');

  if (force || !hasCurated || (session.nodes || []).length === 0) {
    for (const n of builtTurns) n.source = 'transcript';
    const withBranches = attachCodexBranchNodes(builtTurns, tid);
    applyGeneratedOutline(session, withBranches, false);
    if (meta && meta.title && (!session.title || session.title.startsWith('Turn #'))) {
      session.title = meta.title.slice(0, 48);
    }
    clearPendingEvidence(session);
    session.clearedTranscriptSig = '';
    session.hasUnrefinedTurns = false;
    session.syncedTurnCount = builtTurns.length;
    session.transcriptSyncSig = combinedSig;
    saveCodexSession(session);
    return session;
  }

  const prevCount = Number(session.syncedTurnCount) || 0;
  let dirty = false;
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

  // Refresh subagent branch nodes while preserving manual flags
  const prevBranchFlags = new Map();
  for (const n of session.nodes || []) {
    if (!n || (n.kind !== 'subagent' && n.kind !== 'swarm')) continue;
    const bKey = (n.branchMeta && n.branchMeta.conversationId) || `${n.kind}:${n.title}`;
    if (bKey && !prevBranchFlags.has(bKey)) {
      prevBranchFlags.set(bKey, {
        pinned: Boolean(n.pinned),
        importance: Math.max(0, Math.min(3, Number(n.importance) || 0)),
        status: n.isStatusManual ? normalizeStatus(n.status) : '',
        isStatusManual: Boolean(n.isStatusManual && normalizeStatus(n.status)),
        statusAt: Number(n.statusAt) || 0
      });
    }
  }
  const merged = mergeCodexBranchesIntoCuratedNodes(session.nodes, builtTurns, tid);
  for (const n of merged) {
    if (!n || (n.kind !== 'subagent' && n.kind !== 'swarm')) continue;
    const bKey = (n.branchMeta && n.branchMeta.conversationId) || `${n.kind}:${n.title}`;
    const pf = bKey ? prevBranchFlags.get(bKey) : null;
    if (pf) {
      if (pf.pinned) n.pinned = true;
      if (pf.importance > (n.importance || 0)) n.importance = pf.importance;
      if (pf.isStatusManual && pf.status) {
        n.status = pf.status;
        n.isStatusManual = true;
        n.statusAt = pf.statusAt;
      }
    }
  }
  const prevBranchSig = JSON.stringify(
    (session.nodes || [])
      .filter((n) => n && (n.kind === 'subagent' || n.kind === 'swarm'))
      .map((n) => [n.title, n.branchMeta?.status, n.conclusion])
  );
  const nextBranchSig = JSON.stringify(
    merged
      .filter((n) => n && (n.kind === 'subagent' || n.kind === 'swarm'))
      .map((n) => [n.title, n.branchMeta?.status, n.conclusion])
  );
  if (dirty || prevBranchSig !== nextBranchSig) {
    session.nodes = merged;
    session.nextSeq = session.nodes.length + 1;
  }

  clearPendingEvidence(session);
  session.transcriptSyncSig = combinedSig;
  saveCodexSession(session);
  return session;
}

export function backfillCodexOutline(threadId) {
  const tid = requireThreadId(threadId);
  const session = syncCodexSession(tid, { force: true });
  return buildCodexOutlinePayload(session);
}

export function recordCodexTurnNode(input = {}) {
  const tid = requireThreadId(input.threadId || input.conversationId);
  const session = loadCodexSession(tid);
  const roots = session.workspace ? [session.workspace] : [];
  const sig = readCodexThreadSig(tid);
  const turnCount = sig ? readTranscriptTurns(tid, roots).length : 0;

  const nonBranchNodes = (session.nodes || []).filter(
    (n) => n && n.kind !== 'subagent' && n.kind !== 'swarm'
  );
  const lastTurn = nonBranchNodes[nonBranchNodes.length - 1];
  const shouldUpgradeInPlace =
    Boolean(lastTurn) &&
    lastTurn.source === 'transcript' &&
    turnCount > 0 &&
    Number(session.syncedTurnCount) === turnCount;

  if (shouldUpgradeInPlace) {
    const pending = session.pendingEvidence || { touchedFiles: [], commands: [], subagents: [] };
    lastTurn.parentId = clampParent(session.nodes, input.parentId || null, lastTurn.id);
    if (input.kind && ['turn', 'subagent', 'fork'].includes(input.kind)) lastTurn.kind = input.kind;
    if (input.title) lastTurn.title = String(input.title).trim().replace(/\s+/g, ' ').slice(0, 48);
    if (input.question !== undefined) lastTurn.question = String(input.question || '').trim().slice(0, 80);
    if (input.conclusion !== undefined) lastTurn.conclusion = String(input.conclusion || '').trim().slice(0, 220);
    if (input.status !== undefined && !lastTurn.isStatusManual) {
      const normalized = normalizeStatus(input.status);
      if (normalized) {
        lastTurn.status = normalized;
        lastTurn.statusAt = Date.now();
      }
    }
    if (Array.isArray(input.openItems)) {
      lastTurn.openItems = input.openItems.map((x) => String(x).trim()).filter(Boolean).slice(0, 6);
    }
    lastTurn.touchedFiles = Array.from(new Set([...(lastTurn.touchedFiles || []), ...(pending.touchedFiles || [])]));
    for (const cmd of pending.commands || []) {
      upsertCommandEvidence(lastTurn.commands || (lastTurn.commands = []), cmd.command, cmd.isOk);
    }
    lastTurn.commands = (lastTurn.commands || []).slice(-12);
    lastTurn.verifiedByCommand = lastTurn.commands.some(
      (c) => c && c.isOk && (c.verified || isVerificationCommand(c.command))
    );
    lastTurn.subagents = Array.from(new Set([...(lastTurn.subagents || []), ...(pending.subagents || [])])).slice(0, 5);
    lastTurn.source = 'mcp';
    clearPendingEvidence(session);
  } else {
    const node = appendTurnNode(session, input, roots);
    node.source = 'mcp';
  }

  if (sig) {
    session.transcriptSyncSig = `${sig}|${computeCodexBranchSig(tid)}`;
    session.syncedTurnCount = Math.max(session.syncedTurnCount || 0, turnCount);
  }
  session.clearedTranscriptSig = '';
  session.hasUnrefinedTurns = false;
  saveCodexSession(session);
  return buildCodexOutlinePayload(session);
}

export function regroupCodexOutlineNodes(threadId, mappings = []) {
  const tid = requireThreadId(threadId);
  const session = loadCodexSession(tid);
  applyRegroupMappings(session, mappings);
  saveCodexSession(session);
  return buildCodexOutlinePayload(session);
}

export function clearCodexOutlineSession(threadId) {
  const tid = requireThreadId(threadId);
  const session = loadCodexSession(tid);
  resetSessionOutline(session);
  const sig = readCodexThreadSig(tid);
  const branchSig = computeCodexBranchSig(tid);
  session.clearedTranscriptSig = sig;
  session.transcriptSyncSig = `${sig}|${branchSig}`;
  session.syncedTurnCount = 0;
  session.hasUnrefinedTurns = false;
  saveCodexSession(session);
  return buildCodexOutlinePayload(session);
}

export function updateCodexNodeFlags(threadId, id, patch = {}) {
  const tid = requireThreadId(threadId);
  const session = loadCodexSession(tid);
  if (!updateNodeFlagsInSession(session, id, patch)) return buildCodexOutlinePayload(session);
  saveCodexSession(session);
  return buildCodexOutlinePayload(session);
}

export function refineCodexOutline(threadId, topics, opts = {}) {
  const nodes = buildNodesFromTopics(topics);
  if (nodes.length === 0) {
    throw new Error('outline refine: topics must be a non-empty array');
  }
  const tid = requireThreadId(threadId);
  const session = loadCodexSession(tid);
  const roots = session.workspace ? [session.workspace] : [];
  const sig = readCodexThreadSig(tid);
  const builtTurns = sig ? readTranscriptTurns(tid, roots) : [];

  applyGeneratedOutline(session, nodes, true, {
    transcriptTurns: builtTurns,
    sessionTitle: opts && opts.sessionTitle
  });

  if (sig) {
    session.nodes = mergeCodexBranchesIntoCuratedNodes(session.nodes, builtTurns, tid);
    session.nextSeq = session.nodes.length + 1;
    session.syncedTurnCount = builtTurns.length;
    session.transcriptSyncSig = `${sig}|${computeCodexBranchSig(tid)}`;
  }
  clearPendingEvidence(session);
  session.clearedTranscriptSig = '';
  session.hasUnrefinedTurns = false;
  saveCodexSession(session);
  return buildCodexOutlinePayload(session);
}

export function buildCodexOutlinePayload(session, lens = 'all', { includeMarkdown = true } = {}) {
  const nodes = attachResolvedStatuses(session.nodes || [], {
    refined: Boolean(session.refined)
  });
  const payload = {
    conversationId: session.conversationId,
    title: session.title || '会话认知目录',
    workspace: session.workspace || '',
    hostLocale: readCodexHostLocale(),
    updatedAt: session.updatedAt,
    refined: Boolean(session.refined),
    hasUnrefinedTurns: Boolean(session.hasUnrefinedTurns),
    swarmParent: readCodexParentThread(session.conversationId),
    resumeBanner: computeResumeBanner(nodes, { refined: Boolean(session.refined) }),
    stats: buildOutlineStats(nodes),
    nodes
  };
  if (includeMarkdown) {
    payload.markdown = toMarkdown({ ...session, nodes }, lens);
  }
  return payload;
}

export { MAX_DEPTH, toMarkdown };
