import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ensureDirSync, normalizeRelPath } from '../lib/fs-utils.mjs';
import {
  clearReverifiedStaleness,
  flagStaleNodesForFile,
  upsertCommandEvidence
} from '../lib/evidence.mjs';
import { createSessionPersistence, snapshotStaleState } from '../lib/session-store.mjs';
import { isNeedsSubstantiveTitle } from '../lib/turn-builder.mjs';

/**
 * Resolves an isolated, plugin-owned data directory.
 * Never touches internal Antigravity auth/credential directories.
 */
export function getStoreDir() {
  const dir =
    process.env.OUTLINE_SIDEBAR_DATA_DIR ||
    path.join(os.homedir(), '.gemini', 'plugin-data', 'outline-sidebar');
  ensureDirSync(path.join(dir, 'sessions'));
  return dir;
}

const persistence = createSessionPersistence({
  getStoreDir,
  idField: 'conversationId',
  idErrorMessage: 'A conversationId is required.'
});

export const getSessionPath = persistence.getSessionPath;
export const requireConversationId = persistence.requireId;
export const loadSession = persistence.loadSession;
export const loadSessionReadOnly = persistence.loadSessionReadOnly;
export const isReadOnlySessionRef = persistence.isReadOnlySessionRef;
export const saveSession = persistence.saveSession;

export function recordHookEvent(payload) {
  if (!payload || typeof payload !== 'object') return;
  let convId;
  try {
    convId = requireConversationId(payload.conversationId);
  } catch {
    return;
  }
  const cwd = payload.cwd || '';
  const wsPaths = Array.isArray(payload.workspacePaths) ? payload.workspacePaths : [];

  const session = loadSession(convId);
  if (!session.pendingEvidence) {
    session.pendingEvidence = { touchedFiles: [], commands: [], subagents: [] };
  }
  let dirty = false;

  const nextWorkspace = wsPaths[0] || cwd;
  if (!session.workspace && nextWorkspace) {
    session.workspace = nextWorkspace;
    dirty = true;
  }
  if (payload.lastUserInput && typeof payload.lastUserInput === 'string') {
    const clippedInput = payload.lastUserInput.slice(0, 240);
    if (session.lastUserInput !== clippedInput) {
      session.lastUserInput = clippedInput;
      dirty = true;
    }
    if (!session.title && !session.isTitleManual) {
      const nextTitle = payload.lastUserInput.replace(/`/g, '').trim().split('\n')[0].slice(0, 48);
      if (nextTitle && !isNeedsSubstantiveTitle(nextTitle)) {
        session.title = nextTitle;
        dirty = true;
      }
    }
  }

  if (payload.hookEventName === 'SessionStart') {
    if (session.liveStopState) {
      session.liveStopState = null;
      dirty = true;
    }
  } else if (payload.hookEventName === 'Stop') {
    const terminationReason = String(payload.terminationReason || '').trim().toUpperCase();
    const fullyIdle = payload.fullyIdle !== false;
    let status = 'DONE';
    let gateReason = '';
    if (terminationReason === 'USER_CANCELED') {
      status = 'PAUSED';
    } else if (
      terminationReason === 'ERROR' ||
      terminationReason === 'MAX_INVOCATIONS' ||
      terminationReason === 'MAX_FORCED_INVOCATIONS' ||
      terminationReason === 'MAX_TOKEN_BUDGET_EXCEEDED' ||
      terminationReason === 'TERMINAL_CUSTOM_HOOK'
    ) {
      status = 'ERRORED';
      const rawErr =
        payload.error && typeof payload.error === 'object'
          ? (payload.error.message || payload.error.code || terminationReason)
          : (payload.error || terminationReason);
      gateReason = String(rawErr).split(/\r?\n/)[0].trim().slice(0, 120);
    } else if (!fullyIdle) {
      status = 'DOING';
    }
    session.liveStopState = {
      terminationReason,
      fullyIdle,
      status,
      gateReason,
      lastUserInput: String(payload.lastUserInput || '').trim().replace(/\s+/g, ' ').slice(0, 120),
      at: Date.now()
    };
    dirty = true;
  } else if (payload.hookEventName === 'PostToolUse' && payload.toolCall) {
    if (session.liveStopState) {
      session.liveStopState = null;
      dirty = true;
    }
    const toolName = String(payload.toolCall.name || '');
    const args = payload.toolCall.args || {};
    const isOk = !payload.error;

    if (toolName === 'write_file' || toolName === 'edit_file') {
      const rel = normalizeRelPath(args.Path || args.path || '', cwd, wsPaths);
      if (rel) {
        if (!session.pendingEvidence.touchedFiles.includes(rel)) {
          session.pendingEvidence.touchedFiles.push(rel);
          dirty = true;
        }
        if (isOk) {
          const before = snapshotStaleState(session.nodes);
          flagStaleNodesForFile(session.nodes, rel);
          if (snapshotStaleState(session.nodes) !== before) {
            dirty = true;
          }
        }
      }
    } else if (toolName === 'run_command') {
      const prevCmds = session.pendingEvidence.commands.map((c) => `${c.command}:${c.isOk ? 1 : 0}:${c.verified ? 1 : 0}`).join('|');
      const entry = upsertCommandEvidence(
        session.pendingEvidence.commands,
        args.CommandLine || args.command || '',
        isOk
      );
      const nextCmds = session.pendingEvidence.commands.map((c) => `${c.command}:${c.isOk ? 1 : 0}:${c.verified ? 1 : 0}`).join('|');
      if (nextCmds !== prevCmds) {
        dirty = true;
      }
      if (entry && isOk) {
        const before = snapshotStaleState(session.nodes);
        clearReverifiedStaleness(session.nodes, [entry]);
        if (snapshotStaleState(session.nodes) !== before) {
          dirty = true;
        }
      }
    } else if (toolName === 'invoke_subagent') {
      const subs = Array.isArray(args.Subagents) ? args.Subagents : [];
      for (const s of subs) {
        const role = String(s.Role || s.TypeName || 'Subagent').slice(0, 40);
        if (role && !session.pendingEvidence.subagents.includes(role)) {
          session.pendingEvidence.subagents.push(role);
          dirty = true;
        }
      }
    }
  }

  if (dirty) {
    saveSession(session);
  }
}
