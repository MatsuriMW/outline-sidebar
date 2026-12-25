// Unified single-host parallel session discovery, git worktree normalization,
// statSig summary cache, and per-poll hard budget guards.
import fs from 'node:fs';
import path from 'node:path';
import { normalizeRelPath, readJsonSafe } from './fs-utils.mjs';

export const MAX_SYNC_PER_POLL = 6;
export const SYNC_BUDGET_MS = 120;

const repoRootCache = new Map();
const REPO_ROOT_CACHE_MAX = 64;

function toPosixClean(p) {
  return String(p || '').replace(/\\/g, '/').replace(/\/+$/, '');
}

/**
 * Resolve a workspace or git worktree directory back to its main repository root (POSIX `/`).
 */
export function resolveGitRepoRoot(workspacePath) {
  const start = toPosixClean(workspacePath);
  if (!start) return '';
  if (repoRootCache.has(start)) return repoRootCache.get(start);

  let resolved = start;
  let cur = path.resolve(String(workspacePath));
  for (let depth = 0; depth < 8; depth += 1) {
    const gitPath = path.join(cur, '.git');
    try {
      const st = fs.statSync(gitPath);
      if (st.isDirectory()) {
        resolved = toPosixClean(cur);
        break;
      }
      if (st.isFile()) {
        const content = fs.readFileSync(gitPath, 'utf8');
        const m = content.match(/^gitdir:\s*(.+)$/im);
        if (m && m[1]) {
          const gitDirAbs = toPosixClean(path.resolve(cur, m[1].trim()));
          const wtMatch = gitDirAbs.match(/^(.*)\/\.git\/worktrees\/[^/]+$/);
          if (wtMatch && wtMatch[1]) {
            resolved = toPosixClean(wtMatch[1]);
          } else if (gitDirAbs.endsWith('/.git')) {
            resolved = toPosixClean(gitDirAbs.slice(0, -5));
          } else {
            resolved = toPosixClean(cur);
          }
          break;
        }
      }
    } catch {
      // Continue walking up
    }
    const parent = path.dirname(cur);
    if (!parent || parent === cur) break;
    cur = parent;
  }

  if (repoRootCache.size >= REPO_ROOT_CACHE_MAX) {
    const firstKey = repoRootCache.keys().next().value;
    if (firstKey !== undefined) repoRootCache.delete(firstKey);
  }
  repoRootCache.set(start, resolved);
  return resolved;
}

export function normalizeRepoRelPath(filePath, workspacePath = '', repoRoot = '') {
  const raw = String(filePath || '').trim();
  if (!raw) return '';
  const roots = [repoRoot, workspacePath].filter(Boolean);
  const rel = normalizeRelPath(raw, roots[0] || '', roots);
  return String(rel || '').replace(/\\/g, '/').replace(/^\.\//, '').trim();
}

export function buildGlobalSessionSummary(session, opts = {}) {
  if (!session || typeof session !== 'object') return null;
  const idField = opts.idField || 'conversationId';
  const id = String(session[idField] || session.conversationId || session.sessionId || '').trim();
  if (!id) return null;
  const workspace = String(session.workspace || '').trim();
  const repoRoot = workspace ? resolveGitRepoRoot(workspace) : '';
  const nodes = Array.isArray(session.nodes) ? session.nodes : [];
  const touchedSet = new Set();
  const childSessionIds = [];
  let hasUnreadWakeup = false;
  let turnCount = 0;

  for (const n of nodes) {
    if (!n || typeof n !== 'object') continue;
    if (!n.isTopicGroup && !n.isSubStep && n.kind !== 'subagent' && n.kind !== 'swarm') {
      turnCount += 1;
    }
    if ((n.kind === 'subagent' || n.kind === 'swarm') && n.branchMeta) {
      const cid = String(n.branchMeta.conversationId || n.branchMeta.sessionId || '').trim();
      if (cid && !childSessionIds.includes(cid)) childSessionIds.push(cid);
      if (n.branchMeta.unreadWakeup) hasUnreadWakeup = true;
    }
    for (const f of n.touchedFiles || []) {
      const norm = normalizeRepoRelPath(f, workspace, repoRoot);
      if (norm) touchedSet.add(norm);
    }
  }

  return {
    id,
    title: String(session.title || '').trim() || id.slice(0, 12),
    workspace,
    repoRoot,
    updatedAt: Number(session.updatedAt) || 0,
    parentSessionId: String(opts.parentSessionId || session.parentSessionId || '').trim(),
    childSessionIds,
    turnCount,
    hasUnreadWakeup,
    touchedFiles: Array.from(touchedSet),
    nodes: nodes.map((n) => {
      if (!n || typeof n !== 'object' || !Array.isArray(n.touchedFiles) || n.touchedFiles.length === 0) return n;
      return {
        ...n,
        touchedFiles: n.touchedFiles.map((f) => normalizeRepoRelPath(f, workspace, repoRoot)).filter(Boolean)
      };
    })
  };
}

export function createGlobalSessionDiscovery({
  listCandidates,
  readSessionSummary,
  syncCandidate,
  maxSyncPerPoll = MAX_SYNC_PER_POLL,
  budgetMs = SYNC_BUDGET_MS,
  nowFn = () => Date.now()
} = {}) {
  const cache = new Map();

  return function discover() {
    const startMs = nowFn();
    const candidates = typeof listCandidates === 'function' ? (listCandidates() || []) : [];
    const sessions = [];
    let syncedCount = 0;
    let partialSync = false;

    for (const cand of candidates) {
      if (!cand || !cand.id) continue;
      const sig = String(cand.sig || '');
      const cached = cache.get(cand.id);
      if (cached && sig && cached.sig === sig && cached.summary) {
        sessions.push(cached.summary);
        continue;
      }

      const elapsed = nowFn() - startMs;
      const canSync =
        typeof syncCandidate === 'function' &&
        syncedCount < maxSyncPerPoll &&
        elapsed < budgetMs;
      if (typeof syncCandidate === 'function' && !canSync) {
        partialSync = true;
        if (cached && cached.summary) {
          sessions.push(cached.summary);
        } else if (typeof readSessionSummary === 'function') {
          const fallback = readSessionSummary(cand);
          if (fallback) sessions.push(fallback);
        }
        continue;
      }

      let summary = null;
      if (canSync) {
        syncedCount += 1;
        summary = syncCandidate(cand);
      } else if (typeof readSessionSummary === 'function') {
        summary = readSessionSummary(cand);
      }
      if (summary) {
        cache.set(cand.id, { sig, summary });
        sessions.push(summary);
      }
    }

    return { sessions, partialSync, syncedCount };
  };
}

function statMtimeSize(filePath) {
  try {
    const st = fs.statSync(filePath);
    return { mtimeMs: Math.floor(st.mtimeMs), sig: `${Math.floor(st.mtimeMs)}:${st.size}` };
  } catch {
    return null;
  }
}

export function discoverPersistedHostSessions({
  storeDir,
  idField = 'conversationId',
  maxSessions = 24,
  filterSession = null
} = {}) {
  const dir = storeDir ? path.join(storeDir, 'sessions') : '';
  if (!dir || !fs.existsSync(dir)) return { sessions: [], partialSync: false };
  let files = [];
  try {
    files = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith('.json'))
      .map((f) => {
        const full = path.join(dir, f);
        const st = statMtimeSize(full);
        return st ? { full, mtimeMs: st.mtimeMs } : null;
      })
      .filter(Boolean)
      .sort((a, b) => b.mtimeMs - a.mtimeMs)
      .slice(0, maxSessions);
  } catch {
    return { sessions: [], partialSync: false };
  }
  const sessions = [];
  for (const f of files) {
    const raw = readJsonSafe(f.full, null);
    if (!raw || typeof raw !== 'object') continue;
    if (typeof filterSession === 'function' && !filterSession(raw)) continue;
    const summary = buildGlobalSessionSummary(raw, { idField });
    if (summary) sessions.push(summary);
  }
  return { sessions, partialSync: false };
}

export function createAgyGlobalDiscovery({
  storeDir,
  brainDir,
  loadSession,
  syncSession,
  readSwarmParent,
  maxSessions = 24,
  maxSyncPerPoll = MAX_SYNC_PER_POLL,
  budgetMs = SYNC_BUDGET_MS
} = {}) {
  return createGlobalSessionDiscovery({
    maxSyncPerPoll,
    budgetMs,
    listCandidates() {
      const byId = new Map();
      const sessionsDir = storeDir ? path.join(storeDir, 'sessions') : '';
      if (sessionsDir && fs.existsSync(sessionsDir)) {
        try {
          for (const f of fs.readdirSync(sessionsDir)) {
            if (!f.endsWith('.json')) continue;
            const id = f.slice(0, -5);
            const st = statMtimeSize(path.join(sessionsDir, f));
            if (st) {
              byId.set(id, { id, mtimeMs: st.mtimeMs, sig: `s:${st.sig}`, hasTranscript: false });
            }
          }
        } catch {
          // Non-fatal
        }
      }
      if (brainDir && fs.existsSync(brainDir)) {
        try {
          for (const ent of fs.readdirSync(brainDir, { withFileTypes: true })) {
            if (!ent.isDirectory() || ent.name.startsWith('.')) continue;
            const tPath = path.join(brainDir, ent.name, '.system_generated', 'logs', 'transcript.jsonl');
            const st = statMtimeSize(tPath);
            if (!st) continue;
            const prev = byId.get(ent.name);
            byId.set(ent.name, {
              id: ent.name,
              mtimeMs: Math.max(prev ? prev.mtimeMs : 0, st.mtimeMs),
              sig: `${prev ? prev.sig : ''}|t:${st.sig}`,
              hasTranscript: true
            });
          }
        } catch {
          // Non-fatal
        }
      }
      const list = Array.from(byId.values())
        .sort((a, b) => b.mtimeMs - a.mtimeMs)
        .filter((cand) => {
          if (typeof readSwarmParent !== 'function') return true;
          try {
            return !readSwarmParent(cand.id, brainDir);
          } catch {
            return true;
          }
        });
      return list.slice(0, maxSessions);
    },
    readSessionSummary(cand) {
      if (typeof loadSession !== 'function') return null;
      try {
        const s = loadSession(cand.id);
        return buildGlobalSessionSummary(s, { idField: 'conversationId' });
      } catch {
        return null;
      }
    },
    syncCandidate(cand) {
      try {
        const s = cand.hasTranscript && typeof syncSession === 'function'
          ? syncSession(cand.id)
          : typeof loadSession === 'function'
            ? loadSession(cand.id)
            : null;
        return s ? buildGlobalSessionSummary(s, { idField: 'conversationId' }) : null;
      } catch {
        return null;
      }
    }
  });
}

export function discoverAgyGlobalSessions(opts = {}) {
  return createAgyGlobalDiscovery(opts)();
}
