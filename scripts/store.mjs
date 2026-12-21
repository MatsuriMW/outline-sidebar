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
  isVerificationCommand,
  normalizeRelPath,
  normalizeStatus,
  parseAntigravityTranscript,
  resetSessionOutline,
  toMarkdown,
  updateNodeFlagsInSession,
  upsertCommandEvidence
} from '../lib/outline-core.mjs';
import {
  attachBranchNodes,
  computeBranchSig,
  mergeBranchesIntoCuratedNodes,
  readSwarmParent
} from './branches.mjs';
import {
  getSessionPath,
  getStoreDir,
  loadSession,
  recordHookEvent,
  requireConversationId,
  saveSession
} from './session-io.mjs';

export {
  MAX_DEPTH,
  STORE_KEEP,
  clampParent,
  computeResumeBanner,
  getNodeDepth,
  getStoreDir,
  loadSession,
  normalizeRelPath,
  recordHookEvent,
  requireConversationId,
  saveSession,
  toMarkdown
};

export function getBrainDir() {
  return (
    process.env.OUTLINE_SIDEBAR_BRAIN_DIR ||
    path.join(os.homedir(), '.gemini', 'antigravity', 'brain')
  );
}

function getTranscriptPath(conversationId) {
  const cleanId = requireConversationId(conversationId);
  return path.join(getBrainDir(), cleanId, '.system_generated', 'logs', 'transcript.jsonl');
}

function readTranscriptStatSig(transcriptPath) {
  try {
    if (!transcriptPath || !fs.existsSync(transcriptPath)) return '';
    const st = fs.statSync(transcriptPath);
    return `${Math.floor(st.mtimeMs)}:${st.size}`;
  } catch {
    return '';
  }
}

function countTranscriptUserTurns(transcriptPath, workspaceRoots = []) {
  try {
    if (!transcriptPath || !fs.existsSync(transcriptPath)) return 0;
    const msgs = parseAntigravityTranscript(fs.readFileSync(transcriptPath, 'utf8'), workspaceRoots);
    return buildNodesFromMessages(msgs, workspaceRoots).length;
  } catch {
    return 0;
  }
}

function clearPendingEvidence(session) {
  session.pendingEvidence = { touchedFiles: [], commands: [], subagents: [] };
}

function readTranscriptTurns(convId, roots) {
  const transcriptPath = getTranscriptPath(convId);
  if (!fs.existsSync(transcriptPath)) return [];
  const msgs = parseAntigravityTranscript(fs.readFileSync(transcriptPath, 'utf8'), roots);
  return buildNodesFromMessages(msgs, roots);
}

export function recordTurnNode(input = {}) {
  const convId = requireConversationId(input.conversationId);
  const session = loadSession(convId);
  const roots = session.workspace ? [session.workspace] : [];
  const transcriptPath = getTranscriptPath(convId);
  const sig = readTranscriptStatSig(transcriptPath);
  const turnCount = sig ? countTranscriptUserTurns(transcriptPath, roots) : 0;

  // Race guard: if live polling already materialized the active turn as a transcript node,
  // upgrade that node in place instead of appending a duplicate node.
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
      lastTurn.question = String(input.question || '').trim().slice(0, 80);
    }
    if (input.conclusion !== undefined) {
      lastTurn.conclusion = String(input.conclusion || '').trim().slice(0, 220);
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
    lastTurn.source = 'mcp';
    clearPendingEvidence(session);
  } else {
    const node = appendTurnNode(session, input, roots);
    node.source = 'mcp';
  }

  if (sig) {
    const branchSig = computeBranchSig(convId, getBrainDir(), session.nodes);
    session.transcriptSyncSig = `${sig}|${branchSig}`;
    session.syncedTurnCount = Math.max(session.syncedTurnCount || 0, turnCount);
  }
  session.clearedTranscriptSig = '';
  session.hasUnrefinedTurns = false;
  saveSession(session);
  return buildOutlinePayload(session);
}

export function regroupOutlineNodes(conversationId, mappings = []) {
  const convId = requireConversationId(conversationId);
  const session = loadSession(convId);
  applyRegroupMappings(session, mappings);
  saveSession(session);
  return buildOutlinePayload(session);
}

export function clearOutlineSession(conversationId) {
  const convId = requireConversationId(conversationId);
  const session = loadSession(convId);
  resetSessionOutline(session);
  const sig = readTranscriptStatSig(getTranscriptPath(convId));
  const branchSig = computeBranchSig(convId, getBrainDir(), []);
  session.clearedTranscriptSig = sig;
  session.transcriptSyncSig = `${sig}|${branchSig}`;
  session.syncedTurnCount = 0;
  session.hasUnrefinedTurns = false;
  saveSession(session);
  return buildOutlinePayload(session);
}

export function updateNodeFlags(conversationId, id, patch = {}) {
  const convId = requireConversationId(conversationId);
  const session = loadSession(convId);
  if (!updateNodeFlagsInSession(session, id, patch)) return buildOutlinePayload(session);
  saveSession(session);
  return buildOutlinePayload(session);
}

export function readAntigravityTranscriptMessages(conversationId, workspaceRoots = []) {
  const transcriptPath = getTranscriptPath(conversationId);
  try {
    if (!fs.existsSync(transcriptPath)) return [];
    return parseAntigravityTranscript(fs.readFileSync(transcriptPath, 'utf8'), workspaceRoots);
  } catch {
    return [];
  }
}

export function syncSessionFromTranscript(conversationId, { force = false } = {}) {
  const convId = requireConversationId(conversationId);
  const session = loadSession(convId);
  const brainDir = getBrainDir();
  const transcriptPath = getTranscriptPath(convId);
  const sig = readTranscriptStatSig(transcriptPath);
  const branchSig = computeBranchSig(convId, brainDir, session.nodes);
  const combinedSig = `${sig}|${branchSig}`;

  if (!sig && !branchSig) return session;

  if (!force) {
    if (session.transcriptSyncSig === combinedSig) return session;
    if (sig && session.clearedTranscriptSig === sig) return session;
  }

  const roots = session.workspace ? [session.workspace] : [];
  let builtTurns = [];
  if (sig) {
    try {
      const messages = parseAntigravityTranscript(fs.readFileSync(transcriptPath, 'utf8'), roots);
      builtTurns = buildNodesFromMessages(messages, roots);
    } catch {
      return session;
    }
  }

  if (builtTurns.length === 0) {
    session.transcriptSyncSig = combinedSig;
    if (force || fs.existsSync(getSessionPath(convId))) {
      clearPendingEvidence(session);
      saveSession(session);
    }
    return session;
  }

  const hasCurated =
    Boolean(session.refined) || (session.nodes || []).some((n) => n && n.source === 'mcp');

  if (force || !hasCurated || (session.nodes || []).length === 0) {
    for (const n of builtTurns) {
      n.source = 'transcript';
    }
    const withBranches = attachBranchNodes(builtTurns, { conversationId: convId, brainDir });
    applyGeneratedOutline(session, withBranches, false);
    clearPendingEvidence(session);
    session.clearedTranscriptSig = '';
    session.hasUnrefinedTurns = false;
    session.syncedTurnCount = builtTurns.length;
    session.transcriptSyncSig = `${sig}|${computeBranchSig(convId, brainDir, session.nodes)}`;
    saveSession(session);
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
  }

  // Always refresh live branch nodes (subagents & swarm workers) onto curated tree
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
  const merged = mergeBranchesIntoCuratedNodes(session.nodes, builtTurns, {
    conversationId: convId,
    brainDir
  });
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
  session.transcriptSyncSig = `${sig}|${computeBranchSig(convId, brainDir, session.nodes)}`;
  saveSession(session);
  return session;
}

export function backfillOutline(conversationId, explicitMessages = null) {
  const convId = requireConversationId(conversationId);
  if (!Array.isArray(explicitMessages)) {
    const session = syncSessionFromTranscript(convId, { force: true });
    return buildOutlinePayload(session);
  }
  const session = loadSession(convId);
  const roots = session.workspace ? [session.workspace] : [];
  const nodes = buildNodesFromMessages(explicitMessages, roots);
  if (nodes.length > 0) {
    for (const n of nodes) n.source = 'transcript';
    const withBranches = attachBranchNodes(nodes, { conversationId: convId, brainDir: getBrainDir() });
    applyGeneratedOutline(session, withBranches, false);
    clearPendingEvidence(session);
    session.clearedTranscriptSig = '';
    session.hasUnrefinedTurns = false;
    session.syncedTurnCount = nodes.length;
    saveSession(session);
  }
  return buildOutlinePayload(session);
}

export function refineOutline(conversationId, topics, opts = {}) {
  const nodes = buildNodesFromTopics(topics);
  if (nodes.length === 0) {
    throw new Error('outline refine: topics must be a non-empty array');
  }
  const convId = requireConversationId(conversationId);
  const session = loadSession(convId);
  const brainDir = getBrainDir();
  const roots = session.workspace ? [session.workspace] : [];

  const transcriptPath = getTranscriptPath(convId);
  const sig = readTranscriptStatSig(transcriptPath);
  const builtTurns = sig ? readTranscriptTurns(convId, roots) : [];
  applyGeneratedOutline(session, nodes, true, {
    transcriptTurns: builtTurns,
    sessionTitle: opts && opts.sessionTitle
  });

  if (sig) {
    session.nodes = mergeBranchesIntoCuratedNodes(session.nodes, builtTurns, {
      conversationId: convId,
      brainDir
    });
    session.nextSeq = session.nodes.length + 1;
    session.syncedTurnCount = builtTurns.length;
    session.transcriptSyncSig = `${sig}|${computeBranchSig(convId, brainDir, session.nodes)}`;
  }
  clearPendingEvidence(session);
  session.clearedTranscriptSig = '';
  session.hasUnrefinedTurns = false;
  saveSession(session);
  return buildOutlinePayload(session);
}

export function buildOutlinePayload(session, lens = 'all', { includeMarkdown = true } = {}) {
  const nodes = attachResolvedStatuses(session.nodes || [], {
    refined: Boolean(session.refined)
  });
  const payload = {
    conversationId: session.conversationId,
    title: session.title || '会话认知目录',
    workspace: session.workspace || '',
    updatedAt: session.updatedAt,
    refined: Boolean(session.refined),
    hasUnrefinedTurns: Boolean(session.hasUnrefinedTurns),
    swarmParent: readSwarmParent(session.conversationId, getBrainDir()),
    resumeBanner: computeResumeBanner(nodes, { refined: Boolean(session.refined) }),
    stats: buildOutlineStats(nodes),
    nodes
  };
  if (includeMarkdown) {
    payload.markdown = toMarkdown({ ...session, nodes }, lens);
  }
  return payload;
}
