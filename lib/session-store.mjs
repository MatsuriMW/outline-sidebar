import fs from 'node:fs';
import path from 'node:path';
import {
  STORE_KEEP,
  pruneSessionsDir,
  readJsonSafe,
  sanitizeId,
  writeJsonAtomic
} from './fs-utils.mjs';
import {
  appendTurnNode,
  applyGeneratedOutline,
  applyRegroupMappings,
  attachResolvedStatuses,
  buildNodesFromTopics,
  buildOutlineStats,
  buildRulerModel,
  clampParent,
  clearReverifiedStaleness,
  clipTitleAtBoundary,
  computeBranchFileConflicts,
  computeResumeBanner,
  deriveBoardViewModel,
  flagStaleNodesForFile,
  formatDecisionChoicesWhy,
  isVerificationCommand,
  normalizeArtifacts,
  normalizeCompactions,
  normalizeContextUsage,
  normalizeFlowGraph,
  normalizeStatus,
  renameNodeTitleInSession,
  renameSessionTitleInSession,
  resetSessionOutline,
  toMarkdown,
  updateNodeFlagsInSession,
  upsertCommandEvidence
} from './outline-core.mjs';
import { isNeedsSubstantiveTitle } from './turn-builder.mjs';
import {
  captureBranchFlags,
  computeBranchVisualSig,
  restoreBranchFlags
} from './branch-utils.mjs';

export const PARSER_SCHEMA_VERSION = 'v4';

const DEFAULT_INVALID_IDS = new Set(['', 'auto', 'current', 'default']);

function statFileSig(filePath) {
  try {
    const st = fs.statSync(filePath);
    return `${st.ino}:${Math.floor(st.mtimeMs)}:${st.size}`;
  } catch {
    return '';
  }
}

export function completedTranscriptTurn(turns) {
  const tail = turns.at(-1);
  return tail?.finalReply && (!tail.status || tail.status === 'DONE') ? turns.length : 0;
}

export function liveTurnState(session) {
  const turn = session.syncedTurnCount || 0;
  return {
    turn,
    complete: Boolean(turn && (session.completedTurn === undefined || session.completedTurn === turn)),
    pending: session.completedTurn !== undefined && Boolean(!session.refined || session.hasUnrefinedTurns)
  };
}

export function clearPendingEvidence(session) {
  session.pendingEvidence = { touchedFiles: [], commands: [], subagents: [] };
}

export function snapshotStaleState(nodes) {
  if (!Array.isArray(nodes) || nodes.length === 0) return '';
  return nodes
    .map((n) => (n && n.isStale ? `1:${(n.staleFiles || []).join(',')}` : '0'))
    .join('|');
}

/**
 * Shared per-session JSON persistence with stat-sig LRU cache and throttled pruning.
 */
export function createSessionPersistence({
  getStoreDir,
  idField = 'conversationId',
  invalidIds = null,
  idErrorMessage = '',
  cacheMax = 16,
  pruneIntervalMs = 60_000
}) {
  const blocked = invalidIds ? new Set(invalidIds) : DEFAULT_INVALID_IDS;
  const sessionCache = new Map();
  const readOnlyRefs = new WeakSet();
  let lastPruneAt = 0;

  function requireId(rawId) {
    const trimmed = String(rawId || '').trim();
    if (blocked.has(trimmed.toLowerCase())) {
      throw new Error(idErrorMessage || `A ${idField} is required.`);
    }
    return sanitizeId(trimmed);
  }

  function getSessionPath(id) {
    return path.join(getStoreDir(), 'sessions', `${sanitizeId(id)}.json`);
  }

  function makeFallbackSession(cleanId) {
    const now = Date.now();
    return {
      [idField]: cleanId,
      title: '',
      isTitleManual: false,
      workspace: '',
      createdAt: now,
      updatedAt: now,
      nextSeq: 1,
      refined: false,
      refinedAt: 0,
      hasUnrefinedTurns: false,
      flow: null,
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

  function cacheSet(filePath, sig, session) {
    if (!sig) return null;
    if (sessionCache.has(filePath)) {
      sessionCache.delete(filePath);
    } else if (sessionCache.size >= cacheMax) {
      const oldestKey = sessionCache.keys().next().value;
      if (oldestKey !== undefined) sessionCache.delete(oldestKey);
    }
    const cloned = structuredClone(session);
    readOnlyRefs.add(cloned);
    sessionCache.set(filePath, { sig, session: cloned });
    return cloned;
  }

  function loadSessionEntry(id) {
    const cleanId = sanitizeId(id);
    const filePath = getSessionPath(cleanId);
    const sig = statFileSig(filePath);
    if (!sig) {
      sessionCache.delete(filePath);
      return { cached: false, session: makeFallbackSession(cleanId) };
    }
    const cached = sessionCache.get(filePath);
    if (cached && cached.sig === sig) {
      sessionCache.delete(filePath);
      sessionCache.set(filePath, cached);
      return { cached: true, session: cached.session };
    }
    const loaded = readJsonSafe(filePath, makeFallbackSession(cleanId));
    const stored = cacheSet(filePath, sig, loaded);
    return { cached: Boolean(stored), session: stored || loaded };
  }

  function loadSession(id) {
    const entry = loadSessionEntry(id);
    return entry.cached ? structuredClone(entry.session) : entry.session;
  }

  function loadSessionReadOnly(id) {
    return loadSessionEntry(id).session;
  }

  function isReadOnlySessionRef(session) {
    return Boolean(session && typeof session === 'object' && readOnlyRefs.has(session));
  }

  function saveSession(session) {
    const prevAt = Number(session.updatedAt) || 0;
    const now = Date.now();
    session.updatedAt = now > prevAt ? now : prevAt + 1;
    const filePath = getSessionPath(session[idField]);
    const existedBefore = sessionCache.has(filePath) || fs.existsSync(filePath);
    writeJsonAtomic(filePath, session);
    if (!existedBefore || now - lastPruneAt >= pruneIntervalMs) {
      lastPruneAt = now;
      pruneSessionsDir(path.join(getStoreDir(), 'sessions'), STORE_KEEP);
    }
    cacheSet(filePath, statFileSig(filePath), session);
  }

  return {
    getSessionPath,
    requireId,
    makeFallbackSession,
    loadSession,
    loadSessionReadOnly,
    isReadOnlySessionRef,
    saveSession,
    clearPendingEvidence,
    snapshotStaleState
  };
}

/**
 * Race guard: if live polling already materialized the active turn as a transcript node,
 * upgrade that node in place instead of appending a duplicate node.
 */
export function upgradeOrAppendTurnNode(session, input = {}, { roots = [], turnCount = 0, source = 'mcp' } = {}) {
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
    if (input.kind && ['turn', 'subagent', 'fork'].includes(input.kind)) {
      lastTurn.kind = input.kind;
    }
    if (input.title) {
      lastTurn.title = String(input.title).trim().replace(/\s+/g, ' ').slice(0, 48);
    }
    if (input.question !== undefined) {
      lastTurn.question = String(input.question || '').trim().slice(0, 120);
    }
    if (input.conclusion !== undefined) {
      lastTurn.conclusion = String(input.conclusion || '').trim().slice(0, 260);
    }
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
    lastTurn.touchedFiles = Array.from(
      new Set([...(lastTurn.touchedFiles || []), ...(pending.touchedFiles || [])])
    );
    for (const cmd of pending.commands || []) {
      upsertCommandEvidence(lastTurn.commands || (lastTurn.commands = []), cmd.command, cmd.isOk);
    }
    lastTurn.commands = (lastTurn.commands || []).slice(-12);
    lastTurn.verifiedByCommand = lastTurn.commands.some(
      (c) => c && c.isOk && (c.verified || isVerificationCommand(c.command))
    );
    lastTurn.subagents = Array.from(
      new Set([...(lastTurn.subagents || []), ...(pending.subagents || [])])
    ).slice(0, 5);
    lastTurn.source = source;
    clearPendingEvidence(session);
    return lastTurn;
  }

  const node = appendTurnNode(session, input, roots);
  node.source = source;
  return node;
}

/**
 * Live tail update on curated/refined sessions when the latest turn updates at the same turn count.
 * Preserves curated summaries unless blank, and always preserves manual pin/importance/status marks.
 */
export function updateTailNodeInPlace(session, latestBuilt, latestTurnNum) {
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
    if (latestBuilt.question && latestBuilt.question !== tailNode.question) {
      tailNode.question = latestBuilt.question;
      changed = true;
    }
    if (latestBuilt.conclusion && latestBuilt.conclusion !== tailNode.conclusion) {
      tailNode.conclusion = latestBuilt.conclusion;
      changed = true;
    }
    if (latestBuilt.replyPreview && latestBuilt.replyPreview !== tailNode.replyPreview) {
      tailNode.replyPreview = latestBuilt.replyPreview;
      changed = true;
    }
    if (latestBuilt.reasoningPreview && latestBuilt.reasoningPreview !== tailNode.reasoningPreview) {
      tailNode.reasoningPreview = String(latestBuilt.reasoningPreview).trim().slice(0, 260);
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
      clearReverifiedStaleness(session.nodes, latestBuilt.commands);
      tailNode.verifiedByCommand = tailNode.commands.some(
        (c) => c && c.isOk && (c.verified || isVerificationCommand(c.command))
      );
      changed = true;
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

  const nextGateReason = typeof latestBuilt.gateReason === 'string' ? latestBuilt.gateReason : '';
  const prevGateReason = typeof tailNode.gateReason === 'string' ? tailNode.gateReason : '';
  if (nextGateReason !== prevGateReason) {
    if (nextGateReason) tailNode.gateReason = nextGateReason;
    else delete tailNode.gateReason;
    changed = true;
  }

  if (Number.isFinite(latestBuilt.turnSeq) && tailNode.turnSeq !== latestBuilt.turnSeq) {
    tailNode.turnSeq = latestBuilt.turnSeq;
    changed = true;
  }

  if (Array.isArray(latestBuilt.artifacts) && latestBuilt.artifacts.length > 0) {
    const prevArts = JSON.stringify(tailNode.artifacts || []);
    const mergedArts = normalizeArtifacts([...(tailNode.artifacts || []), ...latestBuilt.artifacts]);
    if (JSON.stringify(mergedArts) !== prevArts) {
      tailNode.artifacts = mergedArts;
      changed = true;
    }
  }

  return changed;
}

function unwrapTurnsResult(raw) {
  if (Array.isArray(raw)) {
    return { turns: raw, hasCompactions: false, compactions: [], hasContextUsage: false, contextUsage: null };
  }
  if (raw && typeof raw === 'object' && Array.isArray(raw.turns)) {
    return {
      turns: raw.turns,
      hasCompactions: Object.prototype.hasOwnProperty.call(raw, 'compactions'),
      compactions: raw.compactions,
      hasContextUsage: Object.prototype.hasOwnProperty.call(raw, 'contextUsage'),
      contextUsage: raw.contextUsage
    };
  }
  return { turns: [], hasCompactions: false, compactions: [], hasContextUsage: false, contextUsage: null };
}

export function applySessionSignals(session, parsedResult) {
  let changed = false;
  if (parsedResult.hasCompactions) {
    const nextCps = normalizeCompactions(parsedResult.compactions);
    if (JSON.stringify(session.compactions || []) !== JSON.stringify(nextCps)) {
      session.compactions = nextCps;
      changed = true;
    }
  }
  if (parsedResult.hasContextUsage) {
    const nextCtx = normalizeContextUsage(parsedResult.contextUsage);
    if (JSON.stringify(session.contextUsage || null) !== JSON.stringify(nextCtx)) {
      session.contextUsage = nextCtx;
      changed = true;
    }
  }
  return changed;
}

function formatSyncSig(sig, branchSig, extraSig = '') {
  return `${PARSER_SCHEMA_VERSION}|${sig}|${branchSig}${extraSig ? `|${extraSig}` : ''}`;
}

/**
 * Losslessly backfill `decisionChoices` onto curated/refined nodes from freshly parsed turns
 * without overwriting curated titles, conclusions, pins, importance, or manual statuses.
 */
export function backfillDecisionChoicesOntoCurated(session, builtTurns = []) {
  if (!session || !Array.isArray(session.nodes) || !Array.isArray(builtTurns) || builtTurns.length === 0) {
    return false;
  }
  const byTurn = new Map();
  for (let i = 0; i < builtTurns.length; i += 1) {
    const bt = builtTurns[i];
    if (bt && Array.isArray(bt.decisionChoices) && bt.decisionChoices.length > 0) {
      byTurn.set(Number(bt.turn) || i + 1, bt.decisionChoices);
    }
  }
  if (byTurn.size === 0) return false;
  let changed = false;
  for (const n of session.nodes) {
    if (!n || n.isTopicGroup || n.kind === 'subagent' || n.kind === 'swarm') continue;
    if (Array.isArray(n.decisionChoices) && n.decisionChoices.length > 0) continue;
    const turns = Array.isArray(n.sourceTurns) && n.sourceTurns.length > 0 ? n.sourceTurns : [n.turn];
    const collected = [];
    for (const rawT of turns) {
      const tNum = Number(rawT);
      if (!Number.isFinite(tNum) || !byTurn.has(tNum)) continue;
      for (const dc of byTurn.get(tNum)) {
        if (!dc || !dc.chosen) continue;
        const dup = collected.some((x) => x.question === dc.question && x.chosen === dc.chosen);
        if (!dup && collected.length < 4) collected.push(dc);
      }
    }
    if (collected.length === 0) continue;
    n.decisionChoices = collected;
    if (!n.why) n.why = formatDecisionChoicesWhy(collected, 80);
    if (!n.stepKind || n.stepKind === 'action') n.stepKind = 'decision';
    changed = true;
  }
  return changed;
}

function purifySessionTitleIfDirty(session, builtTurns = []) {
  if (!session || session.refined || session.isTitleManual || !Array.isArray(builtTurns) || builtTurns.length === 0) return false;
  const cur = String(session.title || '').trim();
  if (cur && !isNeedsSubstantiveTitle(cur)) return false;
  for (const bt of builtTurns) {
    const cand = String((bt && bt.title) || '').trim();
    if (!cand || /^Turn\s*#\d+$/i.test(cand) || isNeedsSubstantiveTitle(cand)) continue;
    const clean = clipTitleAtBoundary(cand, 48);
    if (clean && clean !== cur) {
      session.title = clean;
      return true;
    }
  }
  return false;
}

/**
 * Shared outline store factory used by both Antigravity (`agy/agy-store.mjs`) and Codex Desktop (`codex/codex-store.mjs`).
 */
export function createSyncedOutlineStore(adapter) {
  const {
    persistence,
    probeSync,
    computeBranchSigAfterSave,
    readTranscriptTurns,
    readRootsForSync,
    attachBranches,
    mergeCuratedBranches,
    applyMetaToSession,
    getPayloadExtras
  } = adapter;

  const { getSessionPath, requireId, loadSession, loadSessionReadOnly, isReadOnlySessionRef, saveSession } = persistence;
  const payloadCacheBySession = new WeakMap();

  function syncSession(rawId, { force = false } = {}) {
    const id = requireId(rawId);
    const roSession = typeof loadSessionReadOnly === 'function' ? loadSessionReadOnly(id) : loadSession(id);
    const probe = probeSync(id, roSession);
    const { sig, branchSig } = probe;
    const combinedSig = formatSyncSig(sig, branchSig, probe.extraSig);
    const hasCompletedTurn = !sig || !(roSession.syncedTurnCount > 0) || roSession.completedTurn !== undefined;
    const canEarlyExit =
      !force &&
      hasCompletedTurn &&
      (
        (!sig && !branchSig) ||
        roSession.transcriptSyncSig === combinedSig ||
        (sig && roSession.clearedTranscriptSig === sig)
      ) &&
      (!applyMetaToSession || (roSession.workspace && roSession.title));
    if (canEarlyExit) return roSession;

    const session = typeof isReadOnlySessionRef === 'function' && isReadOnlySessionRef(roSession)
      ? structuredClone(roSession)
      : roSession;
    if (applyMetaToSession) applyMetaToSession(session, probe, { phase: 'probe' });
    if (!sig && !branchSig) return session;

    const sessionHasCompletedTurn = !sig || !(session.syncedTurnCount > 0) || session.completedTurn !== undefined;
    if (!force && sessionHasCompletedTurn) {
      if (session.transcriptSyncSig === combinedSig) return session;
      if (sig && session.clearedTranscriptSig === sig) return session;
    }

    const { roots, meta } = readRootsForSync(id, session, probe);
    const parsedResult = sig
      ? unwrapTurnsResult(readTranscriptTurns(id, roots, meta, session))
      : unwrapTurnsResult([]);
    const builtTurns = parsedResult.turns;
    session.completedTurn = completedTranscriptTurn(builtTurns);
    const signalsChanged = applySessionSignals(session, parsedResult);

    if (builtTurns.length === 0) {
      session.transcriptSyncSig = combinedSig;
      if (force || signalsChanged || fs.existsSync(getSessionPath(id))) {
        clearPendingEvidence(session);
        saveSession(session);
      }
      return session;
    }

    const hasCurated =
      Boolean(session.refined) || (session.nodes || []).some((n) => n && (n.source === 'mcp' || n.source === 'tool'));

    if (force || !hasCurated || (session.nodes || []).length === 0) {
      for (const n of builtTurns) n.source = 'transcript';
      const withBranches = attachBranches(builtTurns, id, session);
      applyGeneratedOutline(session, withBranches, false);
      purifySessionTitleIfDirty(session, builtTurns);
      if (applyMetaToSession) applyMetaToSession(session, { ...probe, meta }, { phase: 'full' });
      clearPendingEvidence(session);
      session.clearedTranscriptSig = '';
      session.hasUnrefinedTurns = false;
      session.syncedTurnCount = builtTurns.length;
      session.transcriptSyncSig = computeBranchSigAfterSave
        ? formatSyncSig(sig, computeBranchSigAfterSave(id, session.nodes), probe.extraSig)
        : combinedSig;
      saveSession(session);
      return session;
    }

    const prevCount = Number(session.syncedTurnCount) || 0;
    let dirty = signalsChanged;
    if (backfillDecisionChoicesOntoCurated(session, builtTurns)) {
      dirty = true;
    }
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

    // Refresh live branch nodes onto curated tree while preserving manual user flags
    const prevBranchFlags = captureBranchFlags(session.nodes);
    const merged = mergeCuratedBranches(session.nodes, builtTurns, id, session);
    restoreBranchFlags(merged, prevBranchFlags);
    const prevBranchSig = computeBranchVisualSig(session.nodes);
    const nextBranchSig = computeBranchVisualSig(merged);
    if (dirty || prevBranchSig !== nextBranchSig) {
      session.nodes = merged;
      session.nextSeq = session.nodes.length + 1;
    }

    clearPendingEvidence(session);
    session.transcriptSyncSig = computeBranchSigAfterSave
      ? formatSyncSig(sig, computeBranchSigAfterSave(id, session.nodes), probe.extraSig)
      : combinedSig;
    saveSession(session);
    return session;
  }

  function recordTurnNode(rawId, input = {}) {
    const id = requireId(rawId);
    const session = loadSession(id);
    const roots = session.workspace ? [session.workspace] : [];
    const probe = probeSync(id, session);
    const { sig } = probe;
    const turnCount = sig ? unwrapTurnsResult(readTranscriptTurns(id, roots)).turns.length : 0;

    upgradeOrAppendTurnNode(session, input, { roots, turnCount });

    if (sig) {
      const bSig = computeBranchSigAfterSave
        ? computeBranchSigAfterSave(id, session.nodes)
        : probe.branchSig;
      session.transcriptSyncSig = formatSyncSig(sig, bSig, probe.extraSig);
      session.syncedTurnCount = Math.max(session.syncedTurnCount || 0, turnCount);
    }
    session.clearedTranscriptSig = '';
    session.hasUnrefinedTurns = false;
    saveSession(session);
    return buildOutlinePayload(session);
  }

  function regroupOutlineNodes(rawId, mappings = []) {
    const id = requireId(rawId);
    const session = loadSession(id);
    applyRegroupMappings(session, mappings);
    saveSession(session);
    return buildOutlinePayload(session);
  }

  function clearOutlineSession(rawId) {
    const id = requireId(rawId);
    const session = loadSession(id);
    resetSessionOutline(session);
    const probe = probeSync(id, session);
    const { sig } = probe;
    const bSig = computeBranchSigAfterSave
      ? computeBranchSigAfterSave(id, [])
      : probe.branchSig;
    session.clearedTranscriptSig = sig;
    session.transcriptSyncSig = formatSyncSig(sig, bSig, probe.extraSig);
    session.completedTurn = 0;
    session.syncedTurnCount = 0;
    session.hasUnrefinedTurns = false;
    session.refinedAt = 0;
    saveSession(session);
    return buildOutlinePayload(session);
  }

  function updateNodeFlags(rawId, nodeId, patch = {}) {
    const id = requireId(rawId);
    const session = loadSession(id);
    if (!updateNodeFlagsInSession(session, nodeId, patch)) return buildOutlinePayload(session);
    saveSession(session);
    return buildOutlinePayload(session);
  }

  function renameSessionTitle(rawId, title) {
    const id = requireId(rawId);
    const session = loadSession(id);
    renameSessionTitleInSession(session, title);
    saveSession(session);
    return buildOutlinePayload(session);
  }

  function renameNodeTitle(rawId, nodeId, title) {
    const id = requireId(rawId);
    const session = loadSession(id);
    if (!renameNodeTitleInSession(session, nodeId, title)) return buildOutlinePayload(session);
    saveSession(session);
    return buildOutlinePayload(session);
  }

  function refineOutline(rawId, topics, opts = {}) {
    const nodes = buildNodesFromTopics(topics);
    if (nodes.length === 0) {
      throw new Error('outline refine: topics must be a non-empty array');
    }
    const id = requireId(rawId);
    const session = loadSession(id);
    const roots = session.workspace ? [session.workspace] : [];
    const probe = probeSync(id, session);
    const { sig } = probe;
    const parsedResult = sig ? unwrapTurnsResult(readTranscriptTurns(id, roots, undefined, session)) : unwrapTurnsResult([]);
    const builtTurns = parsedResult.turns;
    if (opts.auto && (completedTranscriptTurn(builtTurns) !== opts.auto.turn || !session.nodes.length)) {
      throw new Error('Conversation changed during automatic Refine.');
    }
    session.completedTurn = completedTranscriptTurn(builtTurns);
    applySessionSignals(session, parsedResult);

    applyGeneratedOutline(session, nodes, true, {
      transcriptTurns: builtTurns,
      sessionTitle: opts && opts.sessionTitle,
      flow: opts && Object.prototype.hasOwnProperty.call(opts, 'flow') ? opts.flow : null
    });

    if (sig) {
      session.nodes = mergeCuratedBranches(session.nodes, builtTurns, id, session);
      session.nextSeq = session.nodes.length + 1;
      session.syncedTurnCount = builtTurns.length;
      const bSig = computeBranchSigAfterSave
        ? computeBranchSigAfterSave(id, session.nodes)
        : probe.branchSig;
      session.transcriptSyncSig = formatSyncSig(sig, bSig, probe.extraSig);
    }
    clearPendingEvidence(session);
    session.clearedTranscriptSig = '';
    session.hasUnrefinedTurns = false;
    session.refinedAt = Date.now();
    saveSession(session);
    return buildOutlinePayload(session);
  }

  function buildOutlinePayload(session, lens = 'all', { includeMarkdown = true } = {}) {
    const extras = getPayloadExtras ? getPayloadExtras(session) : {};
    const useCache = typeof isReadOnlySessionRef === 'function' && isReadOnlySessionRef(session);
    let cacheMap = null;
    let cacheKey = '';
    if (useCache) {
      cacheKey = `${lens}|${includeMarkdown ? 1 : 0}|${extras ? JSON.stringify(extras) : ''}`;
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
      conversationId: session.conversationId,
      title: session.title || '',
      isTitleManual: Boolean(session.isTitleManual),
      workspace: session.workspace || '',
      ...extras,
      updatedAt: session.updatedAt,
      refined,
      refinedAt: Number(session.refinedAt) || 0,
      liveTurn: liveTurnState(session),
      hasUnrefinedTurns,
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

  return {
    syncSession,
    recordTurnNode,
    regroupOutlineNodes,
    clearOutlineSession,
    updateNodeFlags,
    renameSessionTitle,
    renameNodeTitle,
    refineOutline,
    buildOutlinePayload
  };
}
