import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  STORE_KEEP,
  normalizeRelPath,
  pruneSessionsDir,
  readJsonSafe,
  sanitizeId,
  writeJsonAtomic
} from '../lib/fs-utils.mjs';
import {
  clearReverifiedStaleness,
  flagStaleNodesForFile,
  upsertCommandEvidence
} from '../lib/evidence.mjs';

const INVALID_CONV_IDS = new Set(['', 'auto', 'current', 'default']);
const SESSION_CACHE_MAX = 16;
const sessionCache = new Map(); // filePath -> { sig, session }

/**
 * Resolves an isolated, plugin-owned data directory.
 * Never touches internal Antigravity auth/credential directories.
 */
export function getStoreDir() {
  const dir =
    process.env.OUTLINE_SIDEBAR_DATA_DIR ||
    path.join(os.homedir(), '.gemini', 'plugin-data', 'outline-sidebar');
  fs.mkdirSync(path.join(dir, 'sessions'), { recursive: true });
  return dir;
}

export function getSessionPath(conversationId) {
  return path.join(getStoreDir(), 'sessions', `${sanitizeId(conversationId)}.json`);
}

export function requireConversationId(rawId) {
  const trimmed = String(rawId || '').trim();
  if (INVALID_CONV_IDS.has(trimmed.toLowerCase())) {
    throw new Error('A conversationId is required.');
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
  if (sessionCache.has(filePath)) {
    sessionCache.delete(filePath);
  } else if (sessionCache.size >= SESSION_CACHE_MAX) {
    const oldestKey = sessionCache.keys().next().value;
    if (oldestKey !== undefined) sessionCache.delete(oldestKey);
  }
  sessionCache.set(filePath, { sig, session: structuredClone(session) });
}

export function loadSession(conversationId) {
  const cleanId = sanitizeId(conversationId);
  const filePath = getSessionPath(cleanId);
  const sig = statFileSig(filePath);
  if (!sig) {
    sessionCache.delete(filePath);
    return makeFallbackSession(cleanId);
  }
  const cached = sessionCache.get(filePath);
  if (cached && cached.sig === sig) {
    // Refresh LRU position
    sessionCache.delete(filePath);
    sessionCache.set(filePath, cached);
    return structuredClone(cached.session);
  }
  const loaded = readJsonSafe(filePath, makeFallbackSession(cleanId));
  cacheSet(filePath, sig, loaded);
  return loaded;
}

export function saveSession(session) {
  session.updatedAt = Date.now();
  const filePath = getSessionPath(session.conversationId);
  writeJsonAtomic(filePath, session);
  pruneSessionsDir(path.join(getStoreDir(), 'sessions'), STORE_KEEP);
  const sig = statFileSig(filePath);
  cacheSet(filePath, sig, session);
}

function snapshotStaleState(nodes) {
  if (!Array.isArray(nodes) || nodes.length === 0) return '';
  return nodes
    .map((n) => (n && n.isStale ? `1:${(n.staleFiles || []).join(',')}` : '0'))
    .join('|');
}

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
    if (!session.title) {
      const nextTitle = payload.lastUserInput.trim().split('\n')[0].slice(0, 48);
      if (nextTitle) {
        session.title = nextTitle;
        dirty = true;
      }
    }
  }

  if (payload.hookEventName === 'PostToolUse' && payload.toolCall) {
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
