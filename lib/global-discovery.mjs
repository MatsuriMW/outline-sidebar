// Unified single-host parallel session discovery, git worktree normalization,
// statSig summary cache, and per-poll hard budget guards.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { buildGlobalBoardViewModel, buildGlobalScopeKey, globalBoardToMarkdown } from './global-board-core.mjs';
import { GLOBAL_SYNTHESIS_FILE, readCachedGlobalSynthesis } from './global-synthesis.mjs';
import path from 'node:path';
import { createLruCache, normalizeRelPath, readJsonSafe, writeJsonAtomic } from './fs-utils.mjs';

export const MAX_SYNC_PER_POLL = 6;
export const SYNC_BUDGET_MS = 120;
export const GLOBAL_BOARD_TITLES_FILE = 'global-board-titles.json';
const MAX_GLOBAL_BOARD_TITLES = 32;

const repoRootCache = createLruCache(64);
const persistedSummaryCache = createLruCache(128);

function toPosixClean(p) {
  return String(p || '').replace(/\\/g, '/').replace(/\/+$/, '');
}

const INTERNAL_SYNTHETIC_TITLE_RE =
  /^(?:You are an outline organizer|Return ONLY (?:valid )?JSON|Organize conversation turns into a 3-level topic|Analyze parallel coding sessions from the same host|Synthesize how the user(?:'s)? judgment evolved|只回复[:：]\s*OK\b)/i;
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
  return /You are an outline organizer|Return ONLY (?:valid )?JSON|Organize conversation turns into a 3-level topic|Analyze parallel coding sessions from the same host|Synthesize how the user(?:'s)? judgment evolved|只回复[:：]\s*OK/i.test(head);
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

  const flowGoal = session.flow && typeof session.flow.goal === 'string'
    ? session.flow.goal.replace(/\s+/g, ' ').trim().slice(0, 100)
    : '';
  const flowSummary = session.flow && typeof session.flow.summary === 'string'
    ? session.flow.summary.replace(/\s+/g, ' ').trim().slice(0, 200)
    : '';
  const flowPivots = Array.isArray(session.flow && session.flow.pivots)
    ? session.flow.pivots
        .filter((p) => p && typeof p === 'object' && (p.from || p.to || p.reason))
        .slice(0, 6)
        .map((p) => ({
          nodeId: String(p.nodeId || '').trim(),
          from: String(p.from || '').replace(/\s+/g, ' ').trim().slice(0, 60),
          to: String(p.to || '').replace(/\s+/g, ' ').trim().slice(0, 60),
          reason: String(p.reason || '').replace(/\s+/g, ' ').trim().slice(0, 120)
        }))
    : [];

  const activityAt = Number(opts.activityAt) || 0;
  return {
    id,
    title: String(session.title || '').replace(/`/g, '').trim() || id.slice(0, 12),
    isTitleManual: Boolean(session.isTitleManual),
    workspace,
    repoRoot,
    updatedAt: activityAt > 0 ? activityAt : maxNodeTs > 0 ? maxNodeTs : Number(session.updatedAt) || 0,
    parentSessionId: String(opts.parentSessionId || session.parentSessionId || '').trim(),
    childSessionIds,
    turnCount,
    hasUnreadWakeup,
    touchedFiles: Array.from(touchedSet),
    flowGoal,
    flowSummary,
    flowPivots,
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
  getPostSyncSig,
  maxSyncPerPoll = MAX_SYNC_PER_POLL,
  budgetMs = SYNC_BUDGET_MS,
  cacheMax = 96,
  nowFn = () => Date.now()
} = {}) {
  const cache = createLruCache(cacheMax);

  return function discover(runtimeOpts = {}) {
    const startMs = nowFn();
    const forceSync = Boolean(runtimeOpts && runtimeOpts.forceSync);
    const effectiveMaxSync = forceSync ? Math.max(maxSyncPerPoll, 16) : maxSyncPerPoll;
    const effectiveBudgetMs = forceSync ? Math.max(budgetMs, 1500) : budgetMs;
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
    const sigParts = [];
    let syncedCount = 0;
    let partialSync = false;

    for (const cand of candidates) {
      if (!cand || !cand.id) continue;
      let sig = String(cand.sig || '');
      const cached = cache.get(cand.id);
      if (cached && sig && cached.sig === sig) {
        sigParts.push(`${cand.id}:${sig}`);
        if (cached.summary) sessions.push(cached.summary);
        continue;
      }

      const elapsed = nowFn() - startMs;
      const canSync =
        typeof syncCandidate === 'function' &&
        syncedCount < effectiveMaxSync &&
        elapsed < effectiveBudgetMs;
      if (typeof syncCandidate === 'function' && !canSync) {
        partialSync = true;
        sigParts.push(`${cand.id}:${sig}`);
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
        summary = syncCandidate(cand, runtimeOpts);
        if (typeof getPostSyncSig === 'function') {
          const nextSig = String(getPostSyncSig(cand) || '');
          if (nextSig) sig = nextSig;
        }
      } else if (typeof readSessionSummary === 'function') {
        summary = readSessionSummary(cand);
      }
      sigParts.push(`${cand.id}:${sig}`);
      if (summary && !isInternalSyntheticSession(summary)) {
        cache.set(cand.id, { sig, summary });
        sessions.push(summary);
      } else if (summary) {
        cache.set(cand.id, { sig, summary: null });
      }
    }

    const discoverSig = `${sigParts.join(',')}|p:${partialSync ? 1 : 0}`;
    return { sessions, partialSync, syncedCount, discoverSig };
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
  filterSession = null,
  excludeSubagentOrigin = false
} = {}) {
  const dir = storeDir ? path.join(storeDir, 'sessions') : '';
  if (!dir || !fs.existsSync(dir)) return { sessions: [], partialSync: false, discoverSig: '' };
  let files = [];
  try {
    files = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith('.json'))
      .map((f) => {
        const full = path.join(dir, f);
        const st = statMtimeSize(full);
        return st ? { full, mtimeMs: st.mtimeMs, sig: st.sig } : null;
      })
      .filter(Boolean)
      .sort((a, b) => b.mtimeMs - a.mtimeMs)
      .slice(0, maxSessions);
  } catch {
    return { sessions: [], partialSync: false, discoverSig: '' };
  }
  const sessions = [];
  const sigParts = [];
  const useCache = typeof filterSession !== 'function';
  for (const f of files) {
    sigParts.push(`${f.full}:${f.sig}`);
    if (useCache) {
      const cacheKey = `${f.full}|${f.sig}|${idField}`;
      const hit = persistedSummaryCache.get(cacheKey);
      if (hit !== undefined) {
        if (hit.synthetic) continue;
        if (excludeSubagentOrigin && hit.origin === 'subagent') continue;
        if (hit.summary) sessions.push(hit.summary);
        continue;
      }
      const raw = readJsonSafe(f.full, null);
      if (!raw || typeof raw !== 'object') {
        persistedSummaryCache.set(cacheKey, { synthetic: true, origin: '', summary: null });
        continue;
      }
      const synthetic = isInternalSyntheticSession(raw);
      const origin = typeof raw.origin === 'string' ? raw.origin : '';
      const summary = synthetic ? null : buildGlobalSessionSummary(raw, { idField });
      persistedSummaryCache.set(cacheKey, { synthetic, origin, summary });
      if (synthetic) continue;
      if (excludeSubagentOrigin && origin === 'subagent') continue;
      if (summary) sessions.push(summary);
      continue;
    }
    const raw = readJsonSafe(f.full, null);
    if (!raw || typeof raw !== 'object') continue;
    if (isInternalSyntheticSession(raw)) continue;
    if (excludeSubagentOrigin && raw.origin === 'subagent') continue;
    if (!filterSession(raw)) continue;
    const summary = buildGlobalSessionSummary(raw, { idField });
    if (summary) sessions.push(summary);
  }
  return { sessions, partialSync: false, discoverSig: sigParts.join(',') };
}

const globalPayloadCache = createLruCache(16);
let globalCacheGeneration = 0;

export function getGlobalCacheGeneration() {
  return globalCacheGeneration;
}

export function clearPersistedGlobalCache() {
  globalCacheGeneration += 1;
  globalPayloadCache.clear();
  persistedSummaryCache.clear();
}

export function readGlobalBoardTitle(storeDir, scopeKey) {
  const cleanKey = String(scopeKey || '').trim() || 'default';
  if (!storeDir) return '';
  const data = readJsonSafe(path.join(storeDir, GLOBAL_BOARD_TITLES_FILE), null);
  const val = data && data.byScope && typeof data.byScope === 'object' ? data.byScope[cleanKey] : '';
  return typeof val === 'string' ? val.replace(/`/g, '').replace(/\s+/g, ' ').trim().slice(0, 60) : '';
}

export function writeGlobalBoardTitle(storeDir, scopeKey, rawTitle) {
  const cleanKey = String(scopeKey || '').trim() || 'default';
  if (!storeDir) return '';
  const filePath = path.join(storeDir, GLOBAL_BOARD_TITLES_FILE);
  const prev = readJsonSafe(filePath, { version: 1, byScope: {} });
  const byScope = prev && prev.byScope && typeof prev.byScope === 'object' ? { ...prev.byScope } : {};
  const cleanTitle = String(rawTitle || '').replace(/`/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (cleanTitle) {
    delete byScope[cleanKey];
    byScope[cleanKey] = cleanTitle;
    const keys = Object.keys(byScope);
    if (keys.length > MAX_GLOBAL_BOARD_TITLES) {
      for (const old of keys.slice(0, keys.length - MAX_GLOBAL_BOARD_TITLES)) {
        delete byScope[old];
      }
    }
  } else {
    delete byScope[cleanKey];
  }
  writeJsonAtomic(filePath, { version: 1, byScope });
  clearPersistedGlobalCache();
  return cleanTitle;
}

export function readPersistedGlobalOutline({ host, storeDir, currentSessionId, workspace, query }) {
  const q = query && typeof query === 'object' ? query : {};
  const currentWorkspaceRoot = workspace ? resolveGitRepoRoot(workspace) : '';
  const scope = q.scope === 'all' ? 'all' : 'workspace';
  const timeWindow = q.timeWindow === '7d' ? '7d' : 'today';
  const filter = q.filter === 'attention' ? 'attention' : 'all';
  const includeChores = q.includeChores === true || q.includeChores === '1' || q.includeChores === 'true';
  const lang = q.lang === 'en' ? 'en' : 'zh';
  const { sessions, partialSync, discoverSig } = discoverPersistedHostSessions({
    storeDir, idField: host === 'dsh' ? 'sessionId' : 'conversationId', excludeSubagentOrigin: host === 'dsh'
  });
  const scopeKey = buildGlobalScopeKey({ scope, timeWindow, currentWorkspaceRoot });
  const synSigObj = storeDir ? statMtimeSize(path.join(storeDir, GLOBAL_SYNTHESIS_FILE)) : null;
  const synSig = synSigObj ? synSigObj.sig : '';
  const titlesSigObj = storeDir ? statMtimeSize(path.join(storeDir, GLOBAL_BOARD_TITLES_FILE)) : null;
  const titlesSig = titlesSigObj ? titlesSigObj.sig : '';
  const timeBucket = Math.floor(Date.now() / 300000);
  // Avoid echoing session paths through the webview or exceeding URL length limits.
  const globalSig = createHash('sha256').update(JSON.stringify([
    host, storeDir, discoverSig, synSig, titlesSig, timeBucket, currentSessionId, currentWorkspaceRoot, scope, timeWindow, filter, lang, includeChores ? 1 : 0
  ])).digest('hex');
  if (q.sinceSig === globalSig) return { ok: true, unchanged: true, globalSig };
  const cached = globalPayloadCache.get(globalSig);
  if (cached) return cached;
  const synthesis = readCachedGlobalSynthesis(storeDir, scopeKey);
  const board = buildGlobalBoardViewModel(sessions, {
    currentSessionId, currentWorkspaceRoot, scope, timeWindow, filter, includeChores, partialSync, synthesis
  });
  const customBoardTitle = readGlobalBoardTitle(storeDir, board.scopeKey);
  const response = { ok: true, value: {
    host, board, markdown: globalBoardToMarkdown(board, lang), partialSync,
    hasSynthesis: !board.isFallback, canSynthesize: true, customBoardTitle, globalSig, updatedAt: Date.now()
  } };
  globalPayloadCache.set(globalSig, response);
  return response;
}

export function buildHostGlobalOutlineResponse({
  host,
  storeDir,
  discover,
  currentSessionId = '',
  workspace = '',
  query = {},
  payloadCache = null,
  discoverRuntimeOpts = {}
} = {}) {
  const q = query && typeof query === 'object' ? query : {};
  const currentWorkspaceRoot = workspace ? resolveGitRepoRoot(workspace) : '';
  const scope = q.scope === 'all' ? 'all' : 'workspace';
  const timeWindow = q.timeWindow === '7d' ? '7d' : 'today';
  const filter = q.filter === 'attention' ? 'attention' : 'all';
  const includeChores = q.includeChores === true || q.includeChores === '1' || q.includeChores === 'true';
  const forceSync = q.forceSync === true || q.forceSync === '1' || q.forceSync === 'true';
  const lang = q.lang === 'en' ? 'en' : 'zh';
  const { sessions, partialSync, discoverSig } = discover({
    priorityIds: currentSessionId ? [currentSessionId] : [],
    forceSync,
    ...discoverRuntimeOpts
  });
  const scopeKey = buildGlobalScopeKey({ scope, timeWindow, currentWorkspaceRoot });
  const synSigObj = storeDir ? statMtimeSize(path.join(storeDir, GLOBAL_SYNTHESIS_FILE)) : null;
  const synSig = synSigObj ? synSigObj.sig : '';
  const titlesSigObj = storeDir ? statMtimeSize(path.join(storeDir, GLOBAL_BOARD_TITLES_FILE)) : null;
  const titlesSig = titlesSigObj ? titlesSigObj.sig : '';
  const timeBucket = Math.floor(Date.now() / 300000);
  const globalSig = createHash('sha256').update(JSON.stringify([
    host, storeDir, globalCacheGeneration, discoverSig, synSig, titlesSig, timeBucket, currentSessionId, currentWorkspaceRoot, scope, timeWindow, filter, lang, includeChores ? 1 : 0
  ])).digest('hex');
  if (typeof q.sinceSig === 'string' && q.sinceSig && q.sinceSig === globalSig) {
    return { ok: true, unchanged: true, globalSig };
  }
  const cache = payloadCache || globalPayloadCache;
  const cached = cache.get(globalSig);
  if (cached) return cached;
  const synthesis = readCachedGlobalSynthesis(storeDir, scopeKey);
  const board = buildGlobalBoardViewModel(sessions, {
    currentSessionId,
    currentWorkspaceRoot,
    scope,
    timeWindow,
    filter,
    includeChores,
    partialSync,
    synthesis
  });
  const customBoardTitle = readGlobalBoardTitle(storeDir, board.scopeKey);
  const response = {
    ok: true,
    value: {
      host,
      board,
      markdown: globalBoardToMarkdown(board, lang),
      partialSync,
      hasSynthesis: !board.isFallback,
      canSynthesize: true,
      customBoardTitle,
      globalSig,
      updatedAt: Date.now()
    }
  };
  cache.set(globalSig, response);
  return response;
}

function createPersistedAndLiveGlobalDiscovery({
  storeDir,
  idField = 'conversationId',
  excludeSubagentOrigin = false,
  getLiveEntries,
  loadSession,
  syncSession,
  maxSessions = 24,
  maxSyncPerPoll = MAX_SYNC_PER_POLL,
  budgetMs = SYNC_BUDGET_MS
} = {}) {
  const syntheticSessionCache = createLruCache(256);
  const syntheticTranscriptCache = createLruCache(512);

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
            byId.set(id, {
              id,
              mtimeMs: st.mtimeMs,
              sSig: st.sig,
              sFull: full,
              tSig: '',
              tFull: '',
              hasLiveSource: false,
              liveSession: null
            });
          }
        } catch {
          // Non-fatal
        }
      }
      const liveEntries = typeof getLiveEntries === 'function' ? (getLiveEntries(runtimeOpts) || []) : [];
      for (const entry of liveEntries) {
        if (!entry || !entry.id) continue;
        const id = String(entry.id).trim();
        if (!id) continue;
        const prev = byId.get(id);
        const liveMtime = Number(entry.mtimeMs) || 0;
        const nextMtime = liveMtime > 0 ? liveMtime : (prev ? prev.mtimeMs : 0);
        byId.set(id, {
          id,
          mtimeMs: nextMtime,
          sSig: prev ? prev.sSig : '',
          sFull: prev ? prev.sFull : (sessionsDir ? path.join(sessionsDir, `${id}.json`) : ''),
          tSig: String(entry.tSig || ''),
          tFull: String(entry.tFull || ''),
          hasLiveSource: true,
          liveSession: entry.liveSession || null
        });
      }
      const sorted = Array.from(byId.values()).sort((a, b) => {
        const ap = prioritySet.has(a.id) ? 0 : 1;
        const bp = prioritySet.has(b.id) ? 0 : 1;
        if (ap !== bp) return ap - bp;
        return b.mtimeMs - a.mtimeMs;
      });
      const selected = [];
      for (const entry of sorted) {
        if (selected.length >= maxSessions) break;
        if (!prioritySet.has(entry.id)) {
          if (entry.tFull) {
            const tKey = `${entry.tFull}|${entry.tSig}`;
            let isSynT = syntheticTranscriptCache.get(tKey);
            if (isSynT === undefined) {
              isSynT = isInternalSyntheticTranscript(entry.tFull);
              syntheticTranscriptCache.set(tKey, isSynT);
            }
            if (isSynT) continue;
          }
          if (entry.sFull && fs.existsSync(entry.sFull)) {
            const sKey = `${entry.sFull}|${entry.sSig}`;
            let isSynS = syntheticSessionCache.get(sKey);
            if (isSynS === undefined) {
              const raw = readJsonSafe(entry.sFull, null);
              isSynS = Boolean(
                raw &&
                (isInternalSyntheticSession(raw) || (excludeSubagentOrigin && raw.origin === 'subagent'))
              );
              syntheticSessionCache.set(sKey, isSynS);
            }
            if (isSynS) continue;
          }
        }
        selected.push({
          id: entry.id,
          mtimeMs: entry.mtimeMs,
          sFull: entry.sFull || (sessionsDir ? path.join(sessionsDir, `${entry.id}.json`) : ''),
          tSig: entry.tSig,
          sig: `${entry.sSig ? `s:${entry.sSig}` : ''}${entry.tSig ? `|t:${entry.tSig}` : ''}`,
          hasLiveSource: entry.hasLiveSource,
          liveSession: entry.liveSession
        });
      }
      return selected;
    },
    getPostSyncSig(cand) {
      const sSt = cand && cand.sFull ? statMtimeSize(cand.sFull) : null;
      const sSig = sSt ? sSt.sig : '';
      const tSig = (cand && cand.tSig) || '';
      return `${sSig ? `s:${sSig}` : ''}${tSig ? `|t:${tSig}` : ''}`;
    },
    readSessionSummary(cand) {
      if (typeof loadSession !== 'function') return null;
      try {
        const s = loadSession(cand.id);
        return s ? buildGlobalSessionSummary(s, { idField, activityAt: cand.mtimeMs }) : null;
      } catch {
        return null;
      }
    },
    syncCandidate(cand, runtimeOpts) {
      try {
        const s = cand.hasLiveSource && typeof syncSession === 'function'
          ? syncSession(cand.id, cand.liveSession, runtimeOpts)
          : typeof loadSession === 'function'
            ? loadSession(cand.id)
            : null;
        return s ? buildGlobalSessionSummary(s, { idField, activityAt: cand.mtimeMs }) : null;
      } catch {
        return null;
      }
    }
  });
}

export function createCodexGlobalDiscovery({
  storeDir,
  listThreads,
  loadSession,
  syncSession,
  maxSessions = 24,
  maxSyncPerPoll = MAX_SYNC_PER_POLL,
  budgetMs = SYNC_BUDGET_MS
} = {}) {
  return createPersistedAndLiveGlobalDiscovery({
    storeDir,
    idField: 'conversationId',
    maxSessions,
    maxSyncPerPoll,
    budgetMs,
    getLiveEntries() {
      if (typeof listThreads !== 'function') return [];
      try {
        return (listThreads(maxSessions) || []).map((t) => {
          const rPath = typeof t.rolloutPath === 'string' ? t.rolloutPath : '';
          const rSt = rPath ? statMtimeSize(rPath) : null;
          const mtimeMs = Number(t.updatedAtMs) || (rSt ? rSt.mtimeMs : 0);
          return {
            id: t.id,
            mtimeMs,
            tSig: `${mtimeMs}:${rSt ? rSt.sig : ''}`,
            tFull: rPath,
            liveSession: t
          };
        });
      } catch {
        return [];
      }
    },
    loadSession,
    syncSession: typeof syncSession === 'function' ? (id) => syncSession(id) : undefined
  });
}

export function createWorkBuddyGlobalDiscovery({
  storeDir,
  listSessions,
  loadSession,
  syncSession,
  maxSessions = 24,
  maxSyncPerPoll = MAX_SYNC_PER_POLL,
  budgetMs = SYNC_BUDGET_MS
} = {}) {
  return createPersistedAndLiveGlobalDiscovery({
    storeDir,
    idField: 'conversationId',
    maxSessions,
    maxSyncPerPoll,
    budgetMs,
    getLiveEntries() {
      if (typeof listSessions !== 'function') return [];
      try {
        return (listSessions(maxSessions) || []).map((s) => {
          const mtimeMs = Number(s.updatedAt) || 0;
          const fPath = typeof s.filePath === 'string' ? s.filePath : '';
          const fSt = fPath ? statMtimeSize(fPath) : null;
          return {
            id: s.id,
            mtimeMs,
            tSig: `${mtimeMs}:${fSt ? fSt.sig : ''}`,
            tFull: fPath,
            liveSession: s
          };
        });
      } catch {
        return [];
      }
    },
    loadSession,
    syncSession: typeof syncSession === 'function' ? (id) => syncSession(id) : undefined
  });
}

export function createDshGlobalDiscovery({
  storeDir,
  listLiveSessions,
  loadSession,
  syncSession,
  maxSessions = 24,
  maxSyncPerPoll = MAX_SYNC_PER_POLL,
  budgetMs = SYNC_BUDGET_MS
} = {}) {
  return createPersistedAndLiveGlobalDiscovery({
    storeDir,
    idField: 'sessionId',
    excludeSubagentOrigin: true,
    maxSessions,
    maxSyncPerPoll,
    budgetMs,
    getLiveEntries(runtimeOpts = {}) {
      const provided = Array.isArray(runtimeOpts && runtimeOpts.liveSessions)
        ? runtimeOpts.liveSessions
        : typeof listLiveSessions === 'function'
          ? (listLiveSessions() || [])
          : [];
      const entries = [];
      for (const item of provided) {
        if (!item || !item.id || !item.dshSession) continue;
        const ds = item.dshSession;
        if (ds.header && ds.header.origin === 'subagent') continue;
        const seqPart = Number.isFinite(ds.seq) ? `seq:${ds.seq}` : '';
        const actPart = typeof ds.activity === 'string' ? ds.activity : '';
        const mtimeMs = Number(item.updatedAt || ds.updatedAt || (ds.header && ds.header.updatedAt) || 0);
        const rawTitle = String(item.title || ds.title || (ds.header && ds.header.title) || '');
        const rawWs = String(item.cwd || ds.cwd || (ds.header && ds.header.cwd) || '');
        if (isInternalSyntheticSession({ title: rawTitle, workspace: rawWs })) continue;
        entries.push({
          id: String(item.id),
          mtimeMs,
          tSig: `${seqPart}:${actPart}:${mtimeMs}`,
          tFull: '',
          liveSession: ds
        });
      }
      return entries;
    },
    loadSession,
    syncSession: typeof syncSession === 'function'
      ? (id, liveSession, runtimeOpts) => syncSession(id, liveSession, runtimeOpts)
      : undefined
  });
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
  const syntheticSessionCache = createLruCache(256);
  const syntheticTranscriptCache = createLruCache(512);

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
      if (!runtimeOpts.onlyPriority && sessionsDir && fs.existsSync(sessionsDir)) {
        try {
          for (const f of fs.readdirSync(sessionsDir)) {
            if (!f.endsWith('.json')) continue;
            const id = f.slice(0, -5);
            const full = path.join(sessionsDir, f);
            const st = statMtimeSize(full);
            if (!st) continue;
            byId.set(id, { id, mtimeMs: st.mtimeMs, sSig: st.sig, sFull: full, tSig: '', tFull: '', hasTranscript: false });
          }
        } catch {
          // Non-fatal
        }
      }
      if (!runtimeOpts.onlyPriority && brainDir && fs.existsSync(brainDir)) {
        try {
          for (const ent of fs.readdirSync(brainDir, { withFileTypes: true })) {
            if (!ent.isDirectory() || ent.name.startsWith('.')) continue;
            const tPath = path.join(brainDir, ent.name, '.system_generated', 'logs', 'transcript.jsonl');
            const st = statMtimeSize(tPath);
            if (!st) continue;
            const prev = byId.get(ent.name);
            byId.set(ent.name, {
              id: ent.name,
              mtimeMs: st.mtimeMs,
              sSig: prev ? prev.sSig : '',
              sFull: prev ? prev.sFull : '',
              tSig: st.sig,
              tFull: tPath,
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
            sSig: sSt ? sSt.sig : '',
            sFull: sSt ? sFile : '',
            tSig: tSt ? tSt.sig : '',
            tFull: tSt ? tFile : '',
            hasTranscript: Boolean(tSt)
          });
        }
      }
      const sorted = Array.from(byId.values()).sort((a, b) => {
        const ap = prioritySet.has(a.id) ? 0 : 1;
        const bp = prioritySet.has(b.id) ? 0 : 1;
        if (ap !== bp) return ap - bp;
        return b.mtimeMs - a.mtimeMs;
      });

      const selected = [];
      for (const entry of sorted) {
        if (!runtimeOpts.onlyPriority && selected.length >= maxSessions) break;
        if (!prioritySet.has(entry.id)) {
          if (entry.tFull) {
            const tKey = `${entry.tFull}|${entry.tSig}`;
            let isSynT = syntheticTranscriptCache.get(tKey);
            if (isSynT === undefined) {
              isSynT = isInternalSyntheticTranscript(entry.tFull);
              syntheticTranscriptCache.set(tKey, isSynT);
            }
            if (isSynT) continue;
          }
          if (entry.sFull) {
            const sKey = `${entry.sFull}|${entry.sSig}`;
            let isSynS = syntheticSessionCache.get(sKey);
            if (isSynS === undefined) {
              const raw = readJsonSafe(entry.sFull, null);
              isSynS = Boolean(raw && isInternalSyntheticSession(raw));
              syntheticSessionCache.set(sKey, isSynS);
            }
            if (isSynS) continue;
          }
          if (typeof readSwarmParent === 'function') {
            try {
              if (readSwarmParent(entry.id, brainDir)) continue;
            } catch {
              // Keep candidate on non-fatal probe error
            }
          }
        }
        selected.push({
          id: entry.id,
          mtimeMs: entry.mtimeMs,
          sFull: entry.sFull || (sessionsDir ? path.join(sessionsDir, `${entry.id}.json`) : ''),
          tSig: entry.tSig || '',
          sig: `${entry.sSig ? `s:${entry.sSig}` : ''}${entry.tSig ? `|t:${entry.tSig}` : ''}`,
          hasTranscript: entry.hasTranscript
        });
      }
      return selected;
    },
    getPostSyncSig(cand) {
      const sSt = cand && cand.sFull ? statMtimeSize(cand.sFull) : null;
      const sSig = sSt ? sSt.sig : '';
      const tSig = (cand && cand.tSig) || '';
      return `${sSig ? `s:${sSig}` : ''}${tSig ? `|t:${tSig}` : ''}`;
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
