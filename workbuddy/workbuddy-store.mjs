import fs from 'node:fs';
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
  getPrimaryWorkBuddyHome,
  probeWorkBuddySessionSync,
  readWorkBuddyHostLocaleInfo,
  readWorkBuddySessionBundle
} from './workbuddy-db.mjs';

export function getWorkBuddyStoreDir() {
  const dir =
    process.env.OUTLINE_WORKBUDDY_DATA_DIR ||
    process.env.CODEBUDDY_PLUGIN_DATA ||
    path.join(getPrimaryWorkBuddyHome(), 'plugin-data', 'outline-sidebar');
  ensureDirSync(path.join(dir, 'sessions'));
  return dir;
}

const persistence = createSessionPersistence({
  getStoreDir: getWorkBuddyStoreDir,
  idField: 'conversationId',
  idErrorMessage: 'A sessionId is required.'
});

export const getWorkBuddySessionPath = persistence.getSessionPath;
export const requireSessionId = persistence.requireId;
export const loadWorkBuddySession = persistence.loadSession;
export const loadWorkBuddySessionReadOnly = persistence.loadSessionReadOnly;
export const saveWorkBuddySession = persistence.saveSession;

function readTranscriptTurns(sessionId, roots) {
  const bundle = readWorkBuddySessionBundle(sessionId, roots);
  return {
    turns: bundle.messages.length > 0 ? buildNodesFromMessages(bundle.messages, roots) : [],
    compactions: bundle.compactions,
    contextUsage: bundle.contextUsage,
    aiTitle: bundle.aiTitle || '',
    cwd: bundle.cwd || ''
  };
}

export function recordWorkBuddyHookEvent(payload) {
  if (!payload || typeof payload !== 'object') return;
  const rawId = payload.session_id || payload.sessionId || payload.conversationId;
  let sessionId;
  try {
    sessionId = requireSessionId(rawId);
  } catch {
    return;
  }

  const session = loadWorkBuddySession(sessionId);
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
    const input =
      payload.tool_input && typeof payload.tool_input === 'object'
        ? payload.tool_input
        : (payload.toolCall && payload.toolCall.args) || {};
    const respObj = payload.tool_response && typeof payload.tool_response === 'object' ? payload.tool_response : null;
    const respText = typeof payload.tool_response === 'string'
      ? payload.tool_response
      : JSON.stringify(payload.tool_response || '');
    const hasExitFail =
      (respObj && typeof respObj.exitCode === 'number' && respObj.exitCode !== 0) ||
      (respObj && (respObj.is_error || respObj.isError)) ||
      /exit(?:ed with)?\s+code\s*(?::|=)?\s*(?:[1-9]\d*|-\d+)/i.test(respText);
    const isOk = !payload.error && !hasExitFail;

    if (/^(?:Edit|Write|MultiEdit|NotebookEdit|write_file|edit_file|apply_patch)$/i.test(toolName)) {
      const candidatePath = input.file_path || input.path || input.notebook_path || input.Path || '';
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
    } else if (/^(?:Bash|Shell|RunCommand|bash|shell|exec|run_command)$/i.test(toolName)) {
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

  if (dirty) saveWorkBuddySession(session);
}

const syncedStore = createSyncedOutlineStore({
  persistence,
  probeSync(sid) {
    return probeWorkBuddySessionSync(sid);
  },
  applyMetaToSession(session, probe, { phase }) {
    const meta = probe && probe.meta;
    if (phase === 'probe') {
      if (!session.workspace && meta && meta.cwd) {
        session.workspace = meta.cwd;
      }
      if (!session.title && !session.isTitleManual && meta && meta.title) {
        session.title = meta.title.slice(0, 48);
      }
    } else if (phase === 'full') {
      if (meta && meta.title && !session.refined && !session.isTitleManual && (!session.title || session.title.startsWith('Turn #'))) {
        session.title = meta.title.slice(0, 48);
      }
    }
  },
  readRootsForSync(_sid, session, probe) {
    const metaCwd = probe && probe.meta && probe.meta.cwd ? probe.meta.cwd : '';
    const roots = Array.from(new Set([session.workspace, metaCwd].filter(Boolean)));
    return { roots };
  },
  readTranscriptTurns,
  attachBranches(builtTurns) {
    return builtTurns;
  },
  mergeCuratedBranches(nodes) {
    return nodes;
  },
  getPayloadExtras() {
    const loc = readWorkBuddyHostLocaleInfo();
    return {
      hostLocale: loc.locale,
      hostLocaleExplicit: loc.explicit,
      swarmParent: null
    };
  }
});

export const syncWorkBuddySession = syncedStore.syncSession;
export const regroupWorkBuddyOutlineNodes = syncedStore.regroupOutlineNodes;
export const clearWorkBuddyOutlineSession = syncedStore.clearOutlineSession;
export const updateWorkBuddyNodeFlags = syncedStore.updateNodeFlags;
export const renameWorkBuddySessionTitle = syncedStore.renameSessionTitle;
export const renameWorkBuddyNodeTitle = syncedStore.renameNodeTitle;
export const refineWorkBuddyOutline = syncedStore.refineOutline;
export const buildWorkBuddyOutlinePayload = syncedStore.buildOutlinePayload;

export function backfillWorkBuddyOutline(sessionId) {
  const sid = requireSessionId(sessionId);
  const session = syncWorkBuddySession(sid, { force: true });
  return buildWorkBuddyOutlinePayload(session);
}

export function recordWorkBuddyTurnNode(input = {}) {
  return syncedStore.recordTurnNode(input.sessionId || input.conversationId, input);
}

export { MAX_DEPTH, toMarkdown };
