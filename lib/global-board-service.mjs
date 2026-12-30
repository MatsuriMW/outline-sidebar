import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createLruCache, readJsonSafe, writeJsonAtomic } from './fs-utils.mjs';
import { buildGlobalBoardViewModel, buildGlobalScopeKey, globalBoardToMarkdown } from './global-board-core.mjs';
import { resolveGitRepoRoot } from './global-discovery.mjs';
import {
  clearCachedGlobalSynthesis, createGlobalSynthesisCoordinator, GLOBAL_SYNTHESIS_FILE, readCachedGlobalSynthesis
} from './global-synthesis.mjs';

const GLOBAL_BOARD_TITLES_FILE = 'global-board-titles.json';
const MAX_GLOBAL_BOARD_TITLES = 32;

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
  return cleanTitle;
}

function fileSignature(storeDir, file) {
  if (!storeDir) return '';
  try {
    const st = fs.statSync(path.join(storeDir, file));
    return `${st.ino}:${st.mtimeMs}:${st.size}`;
  } catch {
    return '';
  }
}

function resolveScope({ query = {}, workspace = '', splitLayout }) {
  // Only the host can attest membership. Never take session IDs from a webview query.
  const split = query.scope === 'split';
  if (split && !splitLayout?.ids.length) return null;
  return {
    scope: split ? 'split' : query.scope === 'all' ? 'all' : 'workspace',
    currentWorkspaceRoot: !split && workspace ? resolveGitRepoRoot(workspace) : '',
    timeWindow: query.timeWindow === '7d' ? '7d' : 'today',
    sessionIds: split ? splitLayout.ids : []
  };
}

function missingSplit() {
  return { ok: false, splitUnavailable: true, error: 'No unambiguous split view.' };
}

export function createGlobalBoardService(host) {
  const cache = createLruCache(16);
  const coordinator = createGlobalSynthesisCoordinator();
  let generation = 0;

  function invalidate() {
    generation += 1;
    cache.clear();
  }

  function read(context) {
    const { storeDir, discover, currentSessionId = '', query: q = {}, discoverRuntimeOpts, splitLayout } = context;
    const scopeOptions = resolveScope(context);
    if (!scopeOptions) return missingSplit();
    const { scope, sessionIds } = scopeOptions;
    const split = scope === 'split';
    const splitAvailable = Boolean(splitLayout?.ids.length);
    const filter = q.filter === 'attention' ? 'attention' : 'all';
    const includeChores = q.includeChores === true || q.includeChores === '1' || q.includeChores === 'true';
    const forceSync = q.forceSync === true || q.forceSync === '1' || q.forceSync === 'true';
    const lang = q.lang === 'en' ? 'en' : 'zh';
    const { sessions, partialSync, discoverSig } = discover({
      ...discoverRuntimeOpts,
      priorityIds: split ? sessionIds : currentSessionId ? [currentSessionId] : [],
      onlyPriority: split,
      forceSync
    });
    const scopeKey = buildGlobalScopeKey(scopeOptions);
    // Pane order and focus affect presentation even when the synthesis scope is unchanged.
    const globalSig = createHash('sha256').update(JSON.stringify([
      host, storeDir, generation, discoverSig, partialSync, fileSignature(storeDir, GLOBAL_SYNTHESIS_FILE),
      fileSignature(storeDir, GLOBAL_BOARD_TITLES_FILE), scopeOptions, currentSessionId, filter, lang,
      includeChores, splitAvailable
    ])).digest('hex') + '|tb:' + Math.floor(Date.now() / 300000);
    if (q.sinceSig === globalSig) return { ok: true, unchanged: true, globalSig };
    const cached = cache.get(globalSig);
    if (cached) return cached;

    const board = buildGlobalBoardViewModel(sessions, {
      ...scopeOptions, currentSessionId, filter, includeChores, partialSync,
      synthesis: readCachedGlobalSynthesis(storeDir, scopeKey)
    });
    if (splitLayout !== undefined) board.splitAvailable = splitAvailable;
    if (split) {
      board.splitFocusId = currentSessionId;
      board.splitMemberIds = sessionIds;
    }
    const response = { ok: true, value: {
      host, board, markdown: globalBoardToMarkdown(board, lang), partialSync,
      hasSynthesis: !board.isFallback, canSynthesize: !split || !partialSync,
      customBoardTitle: readGlobalBoardTitle(storeDir, scopeKey), globalSig, updatedAt: Date.now()
    } };
    cache.set(globalSig, response);
    return response;
  }

  async function act(context) {
    const { query, storeDir, synthesize } = context;
    const readHost = context.read || (q => read({ ...context, query: q }));
    const { action } = query;
    if (action !== 'synthesize' && action !== 'clear_synthesis') {
      throw new Error(`Unknown global action: ${action}`);
    }
    // Conditional polling must never turn either side of a mutation into an empty response.
    const full = { ...query, sinceSig: '' };
    const scopeOptions = resolveScope(context);
    if (!scopeOptions) return missingSplit();
    const scopeKey = buildGlobalScopeKey(scopeOptions);
    if (scopeOptions.scope === 'split' && query.scopeKey && query.scopeKey !== scopeKey) {
      return { ok: false, conflict: true, error: 'Split view changed.' };
    }
    if (action === 'clear_synthesis') {
      clearCachedGlobalSynthesis(storeDir, scopeKey);
      invalidate();
    } else {
      const current = await readHost({ ...full, filter: 'all', forceSync: true });
      if (!current.ok) return current;
      const { board, canSynthesize } = current.value;
      if (board.scopeKey !== scopeKey) return { ok: false, conflict: true, error: 'Board scope changed.' };
      if (!canSynthesize) throw new Error('Split view is still syncing.');
      await coordinator.runScoped(JSON.stringify([storeDir, scopeKey]), async () => {
        await synthesize(board, { storeDir, scopeKey });
        invalidate();
      });
    }
    return readHost(full);
  }

  return { read, act, invalidate };
}
