import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ensureDirSync } from '../lib/fs-utils.mjs';
import {
  MAX_DEPTH,
  buildNodesFromMessages,
  clearReverifiedStaleness,
  flagStaleNodesForFile,
  normalizeRelPath,
  toMarkdown,
  upsertCommandEvidence
} from '../lib/outline-core.mjs';
import {
  clearPendingEvidence,
  createSessionPersistence,
  createSyncedOutlineStore,
  snapshotStaleState
} from '../lib/session-store.mjs';
import {
  attachCodexBranchNodes,
  mergeCodexBranchesIntoCuratedNodes
} from './codex-branches.mjs';
import {
  getCodexThreadMeta,
  probeCodexThreadSync,
  readCodexHostLocaleInfo,
  readCodexParentThread,
  readCodexThreadBundle
} from './codex-db.mjs';

export function getCodexStoreDir() {
  const dir =
    process.env.OUTLINE_CODEX_DATA_DIR ||
    path.join(os.homedir(), '.codex', 'plugin-data', 'outline-sidebar');
  ensureDirSync(path.join(dir, 'sessions'));
  return dir;
}

const persistence = createSessionPersistence({
  getStoreDir: getCodexStoreDir,
  idField: 'conversationId',
  idErrorMessage: 'A threadId is required.'
});

export const getCodexSessionPath = persistence.getSessionPath;
export const requireThreadId = persistence.requireId;
export const loadCodexSession = persistence.loadSession;
export const loadCodexSessionReadOnly = persistence.loadSessionReadOnly;
export const saveCodexSession = persistence.saveSession;

function readTranscriptTurns(threadId, roots, meta = undefined) {
  const bundle = readCodexThreadBundle(threadId, roots, meta !== undefined ? { meta } : {});
  return {
    turns: bundle.messages.length > 0 ? buildNodesFromMessages(bundle.messages, roots) : [],
    compactions: bundle.compactions,
    contextUsage: bundle.contextUsage
  };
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

const syncedStore = createSyncedOutlineStore({
  persistence,
  probeSync(tid) {
    return probeCodexThreadSync(tid);
  },
  applyMetaToSession(session, probe, { phase }) {
    const meta = probe && probe.meta;
    if (phase === 'probe') {
      if (!session.workspace && meta && meta.cwd) {
        session.workspace = meta.cwd;
      }
    } else if (phase === 'full') {
      if (meta && meta.title && !session.isTitleManual && (!session.title || session.title.startsWith('Turn #'))) {
        session.title = meta.title.slice(0, 48);
      }
    }
  },
  readRootsForSync(tid, session, probe) {
    const fullMeta = getCodexThreadMeta(tid) || (probe && probe.meta);
    const metaRoots = fullMeta && Array.isArray(fullMeta.workspaceRoots) ? fullMeta.workspaceRoots : [];
    const roots = Array.from(new Set([session.workspace, ...metaRoots].filter(Boolean)));
    return { roots, meta: fullMeta };
  },
  readTranscriptTurns,
  attachBranches(builtTurns, tid, sessionArg) {
    const session = sessionArg || loadCodexSessionReadOnly(tid);
    return attachCodexBranchNodes(builtTurns, tid, { parentCwd: session.workspace || '' });
  },
  mergeCuratedBranches(nodes, builtTurns, tid, sessionArg) {
    const session = sessionArg || loadCodexSessionReadOnly(tid);
    return mergeCodexBranchesIntoCuratedNodes(nodes, builtTurns, tid, { parentCwd: session.workspace || '' });
  },
  getPayloadExtras(session) {
    const loc = readCodexHostLocaleInfo();
    return {
      hostLocale: loc.locale,
      hostLocaleExplicit: loc.explicit,
      swarmParent: readCodexParentThread(session.conversationId)
    };
  }
});

export const syncCodexSession = syncedStore.syncSession;
export const regroupCodexOutlineNodes = syncedStore.regroupOutlineNodes;
export const clearCodexOutlineSession = syncedStore.clearOutlineSession;
export const updateCodexNodeFlags = syncedStore.updateNodeFlags;
export const renameCodexSessionTitle = syncedStore.renameSessionTitle;
export const renameCodexNodeTitle = syncedStore.renameNodeTitle;
export const refineCodexOutline = syncedStore.refineOutline;
export const buildCodexOutlinePayload = syncedStore.buildOutlinePayload;

export function backfillCodexOutline(threadId) {
  const tid = requireThreadId(threadId);
  const session = syncCodexSession(tid, { force: true });
  return buildCodexOutlinePayload(session);
}

export function recordCodexTurnNode(input = {}) {
  return syncedStore.recordTurnNode(input.threadId || input.conversationId, input);
}

export { MAX_DEPTH, toMarkdown };
