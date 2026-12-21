import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  MAX_DEPTH,
  STORE_KEEP,
  applyGeneratedOutline,
  buildNodesFromMessages,
  clampParent,
  computeResumeBanner,
  getNodeDepth,
  normalizeRelPath,
  parseAntigravityTranscript,
  toMarkdown
} from '../lib/outline-core.mjs';
import { clearPendingEvidence, createSyncedOutlineStore } from '../lib/session-store.mjs';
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

function readTranscriptTurns(convId, roots) {
  try {
    const transcriptPath = getTranscriptPath(convId);
    if (!fs.existsSync(transcriptPath)) return [];
    const msgs = parseAntigravityTranscript(fs.readFileSync(transcriptPath, 'utf8'), roots);
    return buildNodesFromMessages(msgs, roots);
  } catch {
    return [];
  }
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

const syncedStore = createSyncedOutlineStore({
  persistence: {
    getSessionPath,
    requireId: requireConversationId,
    loadSession,
    saveSession
  },
  probeSync(convId, session) {
    const sig = readTranscriptStatSig(getTranscriptPath(convId));
    const branchSig = computeBranchSig(convId, getBrainDir(), session.nodes);
    return { sig, branchSig, combinedSig: `${sig}|${branchSig}` };
  },
  computeBranchSigAfterSave(convId, nodes) {
    return computeBranchSig(convId, getBrainDir(), nodes);
  },
  readRootsForSync(_convId, session) {
    return { roots: session.workspace ? [session.workspace] : [], meta: null };
  },
  readTranscriptTurns,
  attachBranches(builtTurns, convId) {
    return attachBranchNodes(builtTurns, { conversationId: convId, brainDir: getBrainDir() });
  },
  mergeCuratedBranches(nodes, builtTurns, convId) {
    return mergeBranchesIntoCuratedNodes(nodes, builtTurns, {
      conversationId: convId,
      brainDir: getBrainDir()
    });
  },
  getPayloadExtras(session) {
    return { swarmParent: readSwarmParent(session.conversationId, getBrainDir()) };
  }
});

export function recordTurnNode(input = {}) {
  return syncedStore.recordTurnNode(input.conversationId, input);
}

export const regroupOutlineNodes = syncedStore.regroupOutlineNodes;
export const clearOutlineSession = syncedStore.clearOutlineSession;
export const updateNodeFlags = syncedStore.updateNodeFlags;
export const syncSessionFromTranscript = syncedStore.syncSession;
export const refineOutline = syncedStore.refineOutline;
export const buildOutlinePayload = syncedStore.buildOutlinePayload;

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
