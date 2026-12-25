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

const INTERNAL_SYNTHETIC_TITLE_RE =
  /^(?:You are an outline organizer|Return ONLY (?:valid )?JSON|只回复[:：]\s*OK\b)/i;
const TEMP_WORKER_WS_RE =
  /(?:^|\/)(?:private\/)?var\/folders\/[^/]+\/[^/]+\/T\/?$|^(?:\/private)?\/tmp\/?$/i;

export function isInternalSyntheticSession(obj = {}) {
  if (!obj || typeof obj !== 'object') return false;
  const title = String(obj.title || obj.lastUserInput || '').trim();
  if (INTERNAL_SYNTHETIC_TITLE_RE.test(title)) return true;
  const ws = String(obj.workspace || obj.repoRoot || '').replace(/\\/g, '/').trim();
  if (ws && TEMP_WORKER_WS_RE.test(ws)) return true;
  return false;
}

function readTranscriptHeadText(filePath, maxBytes = 1024) {
  let fd = -1;
  try {
    fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(maxBytes);
    const n = fs.readSync(fd, buf, 0, maxBytes, 0);
    return n > 0 ? buf.subarray(0, n).toString('utf8') : '';
  } catch {
    return '';
  } finally {
    if (fd >= 0) {
      try { fs.closeSync(fd); } catch {}
    }
  }
}

function isInternalSyntheticTranscript(filePath) {
  const head = readTranscriptHeadText(filePath, 1536);
  if (!head) return false;
  return /You are an outline organizer|Return ONLY (?:valid )?JSON|只回复[:：]\s*OK/i.test(head);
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
  const nodes = Array.isArray(session.nodes) ? session.nodes : [];
  let repoRoot = workspace ? resolveGitRepoRoot(workspace) : '';
  if (!repoRoot) {
    for (const n of nodes) {
      if (!n || typeof n !== 'object') continue;
      for (const f of n.touchedFiles || []) {
        const s = String(f || '').trim();
        if ((s.startsWith('/') || /^[A-Za-z]:[\\/]/.test(s)) && fs.existsSync(s)) {
          const inferred = resolveGitRepoRoot(path.dirname(s));
          if (inferred) {
            repoRoot = inferred;
            break;
          }
        }
      }
      if (repoRoot) break;
    }
  }
  const touchedSet = new Set();
  const childSessionIds = [];
  let hasUnreadWakeup = false;
  let turnCount = 0;
  let maxNodeTs = 0;

  for (const n of nodes) {
    if (!n || typeof n !== 'object') continue;
    const nTs = Number(n.createdAt) || 0;
    if (nTs > maxNodeTs) maxNodeTs = nTs;
    for (const cmd of Array.isArray(n.commands) ? n.commands : []) {
      const cTs = Number(cmd && cmd.at) || 0;
      if (cTs > maxNodeTs) maxNodeTs = cTs;
    }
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

  const activityAt = Number(opts.activityAt) || 0;
  return {
    id,
    title: String(session.title || '').replace(/`/g, '').trim() || id.slice(0, 12),
    workspace,
    repoRoot,
    updatedAt: activityAt > 0 ? activityAt : maxNodeTs > 0 ? maxNodeTs : Number(session.updatedAt) || 0,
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

  return function discover(runtimeOpts = {}) {
    const startMs = nowFn();
    const rawCandidates = typeof listCandidates === 'function' ? (listCandidates(runtimeOpts) || []) : [];
    const priorityIds = Array.isArray(runtimeOpts && runtimeOpts.priorityIds)
      ? runtimeOpts.priorityIds.map((id) => String(id || '').trim()).filter(Boolean)
      : [];
    const prioritySet = new Set(priorityIds);
    const candidates =
      prioritySet.size > 0
        ? [
            ...rawCandidates.filter((c) => c && prioritySet.has(c.id)),
            ...rawCandidates.filter((c) => c && !prioritySet.has(c.id))
          ]
        : rawCandidates;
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
          if (fallback && !isInternalSyntheticSession(fallback)) sessions.push(fallback);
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
      if (summary && !isInternalSyntheticSession(summary)) {
        cache.set(cand.id, { sig, summary });
        sessions.push(summary);
      } else if (summary) {
        cache.set(cand.id, { sig, summary: null });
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
    if (isInternalSyntheticSession(raw)) continue;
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
    listCandidates(runtimeOpts = {}) {
      const priorityIds = Array.isArray(runtimeOpts && runtimeOpts.priorityIds)
        ? runtimeOpts.priorityIds.map((id) => String(id || '').trim()).filter(Boolean)
        : [];
      const prioritySet = new Set(priorityIds);
      const byId = new Map();
      const sessionsDir = storeDir ? path.join(storeDir, 'sessions') : '';
      if (sessionsDir && fs.existsSync(sessionsDir)) {
        try {
          for (const f of fs.readdirSync(sessionsDir)) {
            if (!f.endsWith('.json')) continue;
            const id = f.slice(0, -5);
            const full = path.join(sessionsDir, f);
            const st = statMtimeSize(full);
            if (!st) continue;
            if (!prioritySet.has(id)) {
              const raw = readJsonSafe(full, null);
              if (raw && isInternalSyntheticSession(raw)) continue;
            }
            byId.set(id, { id, mtimeMs: st.mtimeMs, sig: `s:${st.sig}`, hasTranscript: false });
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
            if (!prioritySet.has(ent.name) && isInternalSyntheticTranscript(tPath)) continue;
            const prev = byId.get(ent.name);
            byId.set(ent.name, {
              id: ent.name,
              mtimeMs: st.mtimeMs,
              sig: `${prev ? prev.sig : ''}|t:${st.sig}`,
              hasTranscript: true
            });
          }
        } catch {
          // Non-fatal
        }
      }
      for (const pid of priorityIds) {
        if (byId.has(pid)) continue;
        const sFile = sessionsDir ? path.join(sessionsDir, `${pid}.json`) : '';
        const tFile = brainDir ? path.join(brainDir, pid, '.system_generated', 'logs', 'transcript.jsonl') : '';
        const sSt = sFile ? statMtimeSize(sFile) : null;
        const tSt = tFile ? statMtimeSize(tFile) : null;
        if (sSt || tSt) {
          byId.set(pid, {
            id: pid,
            mtimeMs: tSt ? tSt.mtimeMs : sSt.mtimeMs,
            sig: `${sSt ? `s:${sSt.sig}` : ''}${tSt ? `|t:${tSt.sig}` : ''}`,
            hasTranscript: Boolean(tSt)
          });
        }
      }
      const list = Array.from(byId.values())
        .sort((a, b) => {
          const ap = prioritySet.has(a.id) ? 0 : 1;
          const bp = prioritySet.has(b.id) ? 0 : 1;
          if (ap !== bp) return ap - bp;
          return b.mtimeMs - a.mtimeMs;
        })
        .filter((cand) => {
          if (prioritySet.has(cand.id)) return true;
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
        return buildGlobalSessionSummary(s, {
          idField: 'conversationId',
          activityAt: cand.hasTranscript ? cand.mtimeMs : 0
        });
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
        return s
          ? buildGlobalSessionSummary(s, {
              idField: 'conversationId',
              activityAt: cand.hasTranscript ? cand.mtimeMs : 0
            })
          : null;
      } catch {
        return null;
      }
    }
  });
}

export function discoverAgyGlobalSessions(opts = {}) {
  return createAgyGlobalDiscovery(opts)();
}
