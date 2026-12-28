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
import { parseAntigravityTranscriptFileWithSignals } from '../lib/parsers/agy-transcript.mjs';
import { clearPendingEvidence, createSyncedOutlineStore } from '../lib/session-store.mjs';
import {
  attachBranchNodes,
  computeBranchSig,
  mergeBranchesIntoCuratedNodes,
  readSwarmParent
} from './agy-branches.mjs';
import {
  getSessionPath,
  getStoreDir,
  loadSession,
  loadSessionReadOnly,
  isReadOnlySessionRef,
  recordHookEvent,
  requireConversationId,
  saveSession
} from './agy-session-io.mjs';

export {
  MAX_DEPTH,
  STORE_KEEP,
  clampParent,
  computeResumeBanner,
  getNodeDepth,
  getStoreDir,
  loadSession,
  loadSessionReadOnly,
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

function readTranscriptTurns(convId, roots, _meta = undefined, sessionArg = null) {
  try {
    const transcriptPath = getTranscriptPath(convId);
    const { messages, compactions, contextUsage, lastEntryAt } = parseAntigravityTranscriptFileWithSignals(
      transcriptPath,
      roots
    );
    if (!messages || messages.length === 0) {
      return { turns: [], compactions: compactions || [], contextUsage: contextUsage || null };
    }
    const turns = buildNodesFromMessages(messages, roots);
    const session = sessionArg || loadSessionReadOnly(convId);
    const stop = session && session.liveStopState;
    if (stop && turns.length > 0) {
      const stopAt = Number(stop.at) || 0;
      const tail = turns[turns.length - 1];
      const stopFresh = !lastEntryAt || lastEntryAt <= stopAt + 1500;
      let matchesTail = true;
      if (stop.lastUserInput && tail.userPreview) {
        const a = String(stop.lastUserInput).trim().replace(/\s+/g, ' ');
        const b = String(tail.userPreview).trim().replace(/\s+/g, ' ');
        const prefixA = a.slice(0, 24);
        const prefixB = b.slice(0, 24);
        matchesTail = Boolean((prefixA && b.startsWith(prefixA)) || (prefixB && a.startsWith(prefixB)));
      }
      if (stopFresh && matchesTail) {
        if (stop.status === 'PAUSED') {
          tail.status = 'PAUSED';
          delete tail.gateReason;
        } else if (stop.status === 'ERRORED') {
          tail.status = 'ERRORED';
          if (stop.gateReason) tail.gateReason = stop.gateReason;
        } else if (stop.status === 'DOING' && !tail.status) {
          tail.status = 'DOING';
        } else if (stop.status === 'DONE' && tail.status === 'DOING') {
          tail.status = (!tail.conclusion && !tail.replyPreview) ? 'DONE' : '';
        }
      }
    }
    return { turns, compactions, contextUsage };
  } catch {
    return { turns: [], compactions: [], contextUsage: null };
  }
}

export function readAntigravityTranscriptMessages(conversationId, workspaceRoots = []) {
  const transcriptPath = getTranscriptPath(conversationId);
  try {
    return parseAntigravityTranscriptFileWithSignals(transcriptPath, workspaceRoots).messages;
  } catch {
    return [];
  }
}

const syncedStore = createSyncedOutlineStore({
  persistence: {
    getSessionPath,
    requireId: requireConversationId,
    loadSession,
    loadSessionReadOnly,
    isReadOnlySessionRef,
    saveSession
  },
  probeSync(convId, session) {
    const sig = readTranscriptStatSig(getTranscriptPath(convId));
    const branchSig = computeBranchSig(convId, getBrainDir(), session.nodes);
    const stop = session && session.liveStopState;
    const extraSig = stop ? `stop:${stop.at || 0}:${stop.status || ''}` : '';
    const combinedSig = `${sig}|${branchSig}${extraSig ? `|${extraSig}` : ''}`;
    return { sig, branchSig, extraSig, combinedSig };
  },
  computeBranchSigAfterSave(convId, nodes) {
    return computeBranchSig(convId, getBrainDir(), nodes);
  },
  readRootsForSync(_convId, session) {
    return { roots: session.workspace ? [session.workspace] : [], meta: null };
  },
  readTranscriptTurns,
  attachBranches(builtTurns, convId, sessionArg) {
    const session = sessionArg || loadSessionReadOnly(convId);
    return attachBranchNodes(builtTurns, {
      conversationId: convId,
      brainDir: getBrainDir(),
      workspaceRoots: session.workspace ? [session.workspace] : []
    });
  },
  mergeCuratedBranches(nodes, builtTurns, convId, sessionArg) {
    const session = sessionArg || loadSessionReadOnly(convId);
    return mergeBranchesIntoCuratedNodes(nodes, builtTurns, {
      conversationId: convId,
      brainDir: getBrainDir(),
      workspaceRoots: session.workspace ? [session.workspace] : []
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
export const renameSessionTitle = syncedStore.renameSessionTitle;
export const renameNodeTitle = syncedStore.renameNodeTitle;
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
    const withBranches = attachBranchNodes(nodes, {
      conversationId: convId,
      brainDir: getBrainDir(),
      workspaceRoots: roots
    });
    applyGeneratedOutline(session, withBranches, false);
    clearPendingEvidence(session);
    session.clearedTranscriptSig = '';
    session.hasUnrefinedTurns = false;
    session.syncedTurnCount = nodes.length;
    saveSession(session);
  }
  return buildOutlinePayload(session);
}
