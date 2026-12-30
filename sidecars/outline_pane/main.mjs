import fs from 'node:fs';
import { createHash } from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLruCache } from '../../lib/fs-utils.mjs';
import { PANEL_CORE_ASSETS, createPanelHtmlAssembler } from '../../lib/panel-assembler.mjs';
import { createUpdateChecker, handleUpdateAction } from '../../lib/update-checker.mjs';
import { buildGlobalBoardViewModel, buildGlobalScopeKey, globalBoardToMarkdown } from '../../lib/global-board-core.mjs';
import { createAgyGlobalDiscovery, GLOBAL_BOARD_TITLES_FILE, readGlobalBoardTitle, resolveGitRepoRoot, writeGlobalBoardTitle } from '../../lib/global-discovery.mjs';
import { clearCachedGlobalSynthesis, createGlobalSynthesisCoordinator, readCachedGlobalSynthesis } from '../../lib/global-synthesis.mjs';
import { handleBoardExportAction } from '../../lib/board-export-io.mjs';
import {
  backfillOutline,
  buildOutlinePayload,
  clearOutlineSession,
  getStoreDir,
  loadSession,
  loadSessionReadOnly,
  refineOutline,
  regroupOutlineNodes,
  renameNodeTitle,
  renameSessionTitle,
  requireConversationId,
  syncSessionFromTranscript,
  updateNodeFlags
} from '../../agy/agy-store.mjs';
import { getBrainDir } from '../../agy/agy-store.mjs';
import { readAgySplitLayout } from '../../agy/agy-split-layout.mjs';
import { readSwarmParent } from '../../agy/agy-branches.mjs';
import {
  controlAutoRefine,
  disposeAgyRefineWorker,
  getRefineProgress,
  prewarmAgyRefineWorker,
  refineSessionWithLightweightModel,
  synthesizeGlobalSessionsWithModel
} from '../../agy/agy-refine-llm.mjs';

export const VERSION = '1.14.0';
export const updateChecker = createUpdateChecker({
  platform: 'agy',
  currentVersion: VERSION,
  getStoreDir
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const readAssembledHtml = createPanelHtmlAssembler({ repoRoot: REPO_ROOT });

export function readIndexHtml(opts = {}) {
  const html = readAssembledHtml();
  if (opts && opts.surface === 'sidebar-board') {
    return html.replace(
      '<script src="/preload.js"></script>',
      () => '<script src="/preload.js"></script>\n  <script>window.__OUTLINE_SIDECAR_SURFACE__ = \'sidebar-board\';</script>'
    );
  }
  return html;
}

function resolveConvOrError(input, fallbackConvId = '') {
  try {
    return {
      convId: requireConversationId((input && input.conversationId) || fallbackConvId)
    };
  } catch {
    return {
      error: { status: 400, body: { ok: false, error: 'A conversationId is required.' } }
    };
  }
}

export function handleHealth() {
  return { ok: true, plugin: 'outline-sidebar', sidecar: 'outline_pane', version: VERSION };
}

let cachedGlobalDiscover = null;
let cachedGlobalDirs = '';
const GLOBAL_SIG_BUCKET_MS = 5 * 60 * 1000;
const globalPayloadCache = createLruCache(16);
const globalSynthCoordinator = createGlobalSynthesisCoordinator();

function statFileSigSafe(filePath) {
  try {
    const st = fs.statSync(filePath);
    return `${st.ino}:${Math.floor(st.mtimeMs)}:${st.size}`;
  } catch {
    return '';
  }
}

function getAgyGlobalDiscover() {
  const storeDir = getStoreDir();
  const brainDir = getBrainDir();
  const sig = `${storeDir}|${brainDir}`;
  if (!cachedGlobalDiscover || cachedGlobalDirs !== sig) {
    cachedGlobalDirs = sig;
    globalPayloadCache.clear();
    cachedGlobalDiscover = createAgyGlobalDiscovery({
      storeDir,
      brainDir,
      loadSession: loadSessionReadOnly,
      syncSession: syncSessionFromTranscript,
      readSwarmParent
    });
  }
  return cachedGlobalDiscover;
}

function resolveGlobalScope(data, fallbackConvId) {
  const rawConvId = data.conversationId || fallbackConvId || '';
  let currentSessionId = '';
  try {
    currentSessionId = requireConversationId(rawConvId);
  } catch {
    currentSessionId = '';
  }
  const sidebar = data.surface === 'sidebar-board' && !rawConvId;
  const layout = readAgySplitLayout(currentSessionId, sidebar);
  const split = data.scope === 'split' || (data.preferSplit === '1' && Boolean(layout));
  if (split && !layout?.ids.length) return null;
  const sessionIds = split ? layout.ids : [];
  if (split) currentSessionId = layout.focusedId;
  let currentWorkspace = typeof data.workspace === 'string' ? data.workspace.trim() : '';
  if (!split && !currentWorkspace && currentSessionId) {
    try {
      currentWorkspace = loadSessionReadOnly(currentSessionId).workspace || '';
    } catch {
      currentWorkspace = '';
    }
  }
  const currentWorkspaceRoot = !split && currentWorkspace ? resolveGitRepoRoot(currentWorkspace) : '';
  const scope = split ? 'split' : data.scope === 'all' ? 'all' : 'workspace';
  const timeWindow = data.timeWindow === '7d' ? '7d' : 'today';
  const scopeKey = buildGlobalScopeKey({ scope, timeWindow, currentWorkspaceRoot, sessionIds });
  return { currentSessionId, currentWorkspaceRoot, scope, timeWindow, sessionIds, scopeKey, splitAvailable: Boolean(layout?.ids.length) };
}

function missingSplit() {
  return { status: 400, body: { ok: false, splitUnavailable: true, error: 'No unambiguous split view.' } };
}

export function handleGlobalOutlineGet(query = {}, fallbackConvId = '') {
  const q = query && typeof query === 'object' ? query : {};
  const resolved = resolveGlobalScope(q, fallbackConvId);
  if (!resolved) return missingSplit();
  const { currentSessionId, scope, sessionIds, scopeKey, splitAvailable } = resolved;
  const split = scope === 'split';
  const filter = q.filter === 'attention' ? 'attention' : 'all';
  const includeChores = q.includeChores === true || q.includeChores === '1' || q.includeChores === 'true';
  const lang = q.lang === 'en' ? 'en' : 'zh';
  const storeDir = getStoreDir();
  const { sessions, partialSync, discoverSig } = getAgyGlobalDiscover()({
    priorityIds: split ? sessionIds : currentSessionId ? [currentSessionId] : [],
    onlyPriority: split,
    forceSync: q.forceSync === true || q.forceSync === '1' || q.forceSync === 'true'
  });
  const synSig = statFileSigSafe(path.join(storeDir, 'global-synthesis.json'));
  const titlesSig = statFileSigSafe(path.join(storeDir, GLOBAL_BOARD_TITLES_FILE));
  const timeBucket = Math.floor(Date.now() / GLOBAL_SIG_BUCKET_MS);
  const globalSig = createHash('sha256').update(JSON.stringify([
    discoverSig, synSig, titlesSig, scopeKey, currentSessionId, filter, lang,
    includeChores, splitAvailable, sessionIds
  ])).digest('hex') + '|tb:' + timeBucket;
  if (q.sinceSig === globalSig) {
    return { status: 200, body: { ok: true, unchanged: true, globalSig } };
  }
  let value = globalPayloadCache.get(globalSig);
  if (!value) {
    const synthesis = readCachedGlobalSynthesis(storeDir, scopeKey);
    const board = buildGlobalBoardViewModel(sessions, {
      ...resolved, filter, includeChores, partialSync, synthesis
    });
    board.splitAvailable = splitAvailable;
    if (split) board.splitFocusId = currentSessionId;
    value = {
      host: 'agy',
      board,
      markdown: globalBoardToMarkdown(board, lang),
      partialSync,
      hasSynthesis: !board.isFallback,
      canSynthesize: !split || !partialSync,
      customBoardTitle: readGlobalBoardTitle(storeDir, scopeKey),
      globalSig,
      updatedAt: Date.now()
    };
    globalPayloadCache.set(globalSig, value);
  }
  return { status: 200, body: { ok: true, value } };
}

export async function handleGlobalAction(body = {}, fallbackConvId = '') {
  const data = body && typeof body === 'object' ? body : {};
  const action = String(data.action || '');
  const storeDir = getStoreDir();
  if (action === 'clear_synthesis') {
    const resolved = resolveGlobalScope(data, fallbackConvId);
    if (!resolved) return missingSplit();
    const { scopeKey } = resolved;
    if (resolved.scope === 'split' && data.scopeKey && data.scopeKey !== scopeKey) {
      return { status: 409, body: { ok: false, error: 'Split view changed.' } };
    }
    clearCachedGlobalSynthesis(storeDir, scopeKey);
    globalPayloadCache.clear();
    return handleGlobalOutlineGet(data, fallbackConvId);
  }
  if (action === 'synthesize') {
    try {
      const cur = handleGlobalOutlineGet({ ...data, sinceSig: '', filter: 'all', forceSync: true }, fallbackConvId);
      if (!cur.body.ok) return cur;
      const vm = cur.body.value.board;
      const resolvedScopeKey = vm.scopeKey;
      if (vm.splitFocusId && data.scopeKey && data.scopeKey !== resolvedScopeKey) {
        return { status: 409, body: { ok: false, error: 'Split view changed.' } };
      }
      await globalSynthCoordinator.runScoped(resolvedScopeKey, () =>
        synthesizeGlobalSessionsWithModel(vm, { storeDir, scopeKey: resolvedScopeKey }).then((res) => {
          globalPayloadCache.clear();
          return res;
        })
      );
      return handleGlobalOutlineGet(data, fallbackConvId);
    } catch (err) {
      return { status: 400, body: { ok: false, error: String((err && err.message) || err) } };
    }
  }
  return { status: 400, body: { ok: false, error: `Unknown global action: ${action}` } };
}

export function handleOutlineGet(query, fallbackConvId = '') {
  const { convId, error } = resolveConvOrError(query, fallbackConvId);
  if (error) return error;
  const lens = (query && query.lens) || 'all';
  const wantsSync =
    query && (query.sync === '1' || query.sync === 'true' || query.sync === true);
  const session = wantsSync ? syncSessionFromTranscript(convId) : loadSessionReadOnly(convId);
  const since = query && Number(query.since);
  const splitAvailable = query?.checkSplit === '1' && Boolean(readAgySplitLayout(convId)?.ids.length);
  const updateInfo = updateChecker.getUpdateInfo();
  const dismissedUpdate = updateInfo ? null : updateChecker.getUpdateInfo({ includeDismissed: true });
  const refineProgress = getRefineProgress(convId);
  if (
    canPrewarmStandby &&
    !prewarmScheduled &&
    session &&
    Array.isArray(session.nodes) &&
    session.nodes.length >= 2 &&
    (!session.refined || session.hasUnrefinedTurns)
  ) {
    prewarmScheduled = true;
    const t = setTimeout(() => {
      try {
        prewarmAgyRefineWorker();
      } catch {
        // Best-effort zero-token standby warm-up
      }
    }, 1500);
    if (typeof t.unref === 'function') t.unref();
  }
  if (Number.isFinite(since) && since > 0 && since === session.updatedAt) {
    return {
      status: 200,
      body: {
        ok: true,
        unchanged: true,
        splitAvailable,
        updatedAt: session.updatedAt,
        ...(updateInfo ? { updateInfo } : {}),
        ...(dismissedUpdate ? { dismissedUpdate } : {}),
        ...(refineProgress ? { refineProgress } : {})
      }
    };
  }
  return {
    status: 200,
    body: {
      ok: true,
      splitAvailable,
      ...(refineProgress ? { refineProgress } : {}),
      value: {
        ...buildOutlinePayload(session, lens, { includeMarkdown: false }),
        updateInfo,
        ...(dismissedUpdate ? { dismissedUpdate } : {})
      }
    }
  };
}

export function handleOutlineAction(body, fallbackConvId = '') {
  const data = body && typeof body === 'object' ? body : {};
  const action = String(data.action || '');

  const updateRes = handleUpdateAction(updateChecker, action, data);
  if (updateRes) return updateRes;

  const exportRes = handleBoardExportAction(data);
  if (exportRes) return exportRes;

  if (action === 'rename' && data.target === 'global_board') {
    const scopeKey = String(data.scopeKey || '').trim() || 'default';
    const title = writeGlobalBoardTitle(getStoreDir(), scopeKey, data.title);
    globalPayloadCache.clear();
    return { status: 200, body: { ok: true, value: { scopeKey, title } } };
  }

  const targetHint = action === 'rename' && data.targetSessionId ? data.targetSessionId : data.conversationId;
  const { convId, error } = resolveConvOrError({ ...data, conversationId: targetHint }, fallbackConvId);
  if (error) return error;

  try {
    if (action === 'rename') {
      const nodeId = typeof data.nodeId === 'string' && data.nodeId ? data.nodeId : (typeof data.id === 'string' ? data.id : '');
      const payload = nodeId
        ? renameNodeTitle(convId, nodeId, data.title)
        : renameSessionTitle(convId, data.title);
      globalPayloadCache.clear();
      return { status: 200, body: { ok: true, value: payload } };
    }
    if (action === 'auto_refine_control') {
      return { status: 200, body: { ok: true, active: controlAutoRefine(convId, data.auto?.id, data.cancel) } };
    }
    if (action === 'backfill') {
      const payload = backfillOutline(convId);
      return { status: 200, body: { ok: true, value: payload } };
    }
    if (action === 'mark') {
      if (!data.id || typeof data.id !== 'string') {
        return { status: 400, body: { ok: false, error: 'Marking requires a node id.' } };
      }
      const payload = updateNodeFlags(convId, data.id, data);
      return { status: 200, body: { ok: true, value: payload } };
    }
    if (action === 'regroup') {
      const mappings = Array.isArray(data.mappings) ? data.mappings : [];
      const payload = regroupOutlineNodes(convId, mappings);
      return { status: 200, body: { ok: true, value: payload } };
    }
    if (action === 'clear') {
      disposeAgyRefineWorker(convId);
      const payload = clearOutlineSession(convId);
      return { status: 200, body: { ok: true, value: payload } };
    }
    if (action === 'refine_apply') {
      const opts = {};
      if (typeof data.sessionTitle === 'string' && data.sessionTitle.trim()) {
        opts.sessionTitle = data.sessionTitle.trim();
      }
      if (Object.prototype.hasOwnProperty.call(data, 'flow')) {
        opts.flow = data.flow;
      }
      const payload = refineOutline(convId, data.topics, opts);
      return { status: 200, body: { ok: true, value: payload } };
    }
    if (action === 'refine') {
      return refineSessionWithLightweightModel(convId, { forceFull: Boolean(data.forceFull), auto: data.auto })
        .then((payload) => ({ status: 200, body: { ok: true, value: payload } }))
        .catch((err) => ({
          status: 500,
          body: { ok: false, error: String((err && err.message) || err) }
        }));
    }
    return { status: 400, body: { ok: false, error: `Unknown action: ${action}` } };
  } catch (err) {
    return { status: 400, body: { ok: false, error: String((err && err.message) || err) } };
  }
}

function toSidecarResponse(ResponseCtor, result) {
  return new ResponseCtor(JSON.stringify(result.body), {
    status: result.status,
    contentType: 'application/json; charset=utf-8',
    headers: { 'Cache-Control': 'no-store' }
  });
}

function startCodeChangeWatcher() {
  const watchedFiles = Array.from(
    new Set([
      ...PANEL_CORE_ASSETS.map((rel) => path.join(REPO_ROOT, rel)),
      path.join(__dirname, 'main.mjs'),
      path.join(REPO_ROOT, 'agy/agy-session-io.mjs'),
      path.join(REPO_ROOT, 'agy/agy-store.mjs'),
      path.join(REPO_ROOT, 'agy/agy-split-layout.mjs'),
      path.join(REPO_ROOT, 'agy/agy-branches.mjs'),
      path.join(REPO_ROOT, 'agy/agy-worker-pool.mjs'),
      path.join(REPO_ROOT, 'agy/agy-refine-llm.mjs'),
      path.join(REPO_ROOT, 'lib/fs-utils.mjs'),
      path.join(REPO_ROOT, 'lib/evidence.mjs'),
      path.join(REPO_ROOT, 'lib/status.mjs'),
      path.join(REPO_ROOT, 'lib/harness-signals.mjs'),
      path.join(REPO_ROOT, 'lib/board-core.mjs'),
      path.join(REPO_ROOT, 'lib/board-export-io.mjs'),
      path.join(REPO_ROOT, 'lib/ruler.mjs'),
      path.join(REPO_ROOT, 'lib/turn-builder.mjs'),
      path.join(REPO_ROOT, 'lib/parsers/agy-transcript.mjs'),
      path.join(REPO_ROOT, 'lib/transcript-parser.mjs'),
      path.join(REPO_ROOT, 'lib/branch-utils.mjs'),
      path.join(REPO_ROOT, 'lib/refine-core.mjs'),
      path.join(REPO_ROOT, 'lib/refine-runner.mjs'),
      path.join(REPO_ROOT, 'lib/outline-core.mjs'),
      path.join(REPO_ROOT, 'lib/session-store.mjs'),
      path.join(REPO_ROOT, 'lib/global-board-core.mjs'),
      path.join(REPO_ROOT, 'lib/global-discovery.mjs'),
      path.join(REPO_ROOT, 'lib/global-synthesis.mjs'),
      path.join(REPO_ROOT, 'lib/extraction-signals.mjs'),
      path.join(REPO_ROOT, 'lib/panel-assembler.mjs'),
      path.join(REPO_ROOT, 'lib/update-checker.mjs')
    ])
  );
  const readSig = () =>
    watchedFiles
      .map((p) => {
        try {
          const st = fs.statSync(p);
          return `${Math.floor(st.mtimeMs)}:${st.size}`;
        } catch {
          return 'missing';
        }
      })
      .join('|');
  const bootSig = readSig();
  const timer = setInterval(() => {
    const curSig = readSig();
    if (curSig !== bootSig && !curSig.includes('missing')) {
      const settled = watchedFiles.every((p) => {
        try {
          return Date.now() - fs.statSync(p).mtimeMs >= 250;
        } catch {
          return false;
        }
      });
      if (settled) process.exit(0);
    }
  }, 3000);
  if (typeof timer.unref === 'function') timer.unref();
}

const isNoListen = process.env.OUTLINE_SIDECAR_NO_LISTEN === '1';
const isSidecarRuntime = Boolean(process.env.ANTIGRAVITY_SIDECAR_WEB_PORT);
const isStandalone = process.argv.includes('--standalone');
const canPrewarmStandby =
  !isNoListen && (isSidecarRuntime || isStandalone) && process.env.OUTLINE_AGY_PREWARM !== '0';
let prewarmScheduled = false;

if (!isNoListen && isSidecarRuntime) {
  startCodeChangeWatcher();
  const { SidecarApp, Response } = await import('sidecar_sdk');
  const app = new SidecarApp();

  app.page(
    '/',
    () =>
      new Response(readIndexHtml(), {
        contentType: 'text/html; charset=utf-8',
        headers: { 'Cache-Control': 'no-store' }
      })
  );
  app.page(
    '/board',
    () =>
      new Response(readIndexHtml({ surface: 'sidebar-board' }), {
        contentType: 'text/html; charset=utf-8',
        headers: { 'Cache-Control': 'no-store' }
      })
  );
  app.api('/api/health', () => handleHealth(), 'GET');
  app.api(
    '/api/outline',
    (data) => toSidecarResponse(Response, handleOutlineGet(data, app.config?.conversationId || '')),
    'GET'
  );
  app.api(
    '/api/global-outline',
    (data) => toSidecarResponse(Response, handleGlobalOutlineGet(data, app.config?.conversationId || '')),
    'GET'
  );
  app.api(
    '/api/global-action',
    async (data) => toSidecarResponse(Response, await handleGlobalAction(data, app.config?.conversationId || '')),
    'POST'
  );
  app.api(
    '/api/action',
    async (data) => toSidecarResponse(Response, await handleOutlineAction(data, app.config?.conversationId || '')),
    'POST'
  );

  await app.run();
} else if (!isNoListen && isStandalone) {
  const portArgIdx = process.argv.indexOf('--port');
  const port = portArgIdx >= 0 ? Number(process.argv[portArgIdx + 1]) || 0 : 0;
  const server = http.createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    if (url.pathname === '/' || url.pathname === '/index.html') {
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store'
      });
      res.end(readIndexHtml());
      return;
    }
    if (url.pathname === '/board' || url.pathname === '/board/') {
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store'
      });
      res.end(readIndexHtml({ surface: 'sidebar-board' }));
      return;
    }
    if (url.pathname === '/preload.js') {
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
      res.end('/* standalone noop preload */');
      return;
    }
    if (url.pathname === '/api/health') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(handleHealth()));
      return;
    }
    if (url.pathname === '/api/outline' && req.method === 'GET') {
      const q = Object.fromEntries(url.searchParams.entries());
      const out = handleOutlineGet(q);
      res.writeHead(out.status, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(out.body));
      return;
    }
    if (url.pathname === '/api/global-outline' && req.method === 'GET') {
      const q = Object.fromEntries(url.searchParams.entries());
      const out = handleGlobalOutlineGet(q);
      res.writeHead(out.status, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(out.body));
      return;
    }
    if (url.pathname === '/api/global-action' && req.method === 'POST') {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', async () => {
        let body = {};
        try {
          const raw = Buffer.concat(chunks).toString('utf8').trim();
          body = raw ? JSON.parse(raw) : {};
        } catch {
          body = {};
        }
        const out = await handleGlobalAction(body);
        res.writeHead(out.status, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(out.body));
      });
      return;
    }
    if (url.pathname === '/api/action' && req.method === 'POST') {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', async () => {
        let body = {};
        try {
          const raw = Buffer.concat(chunks).toString('utf8').trim();
          body = raw ? JSON.parse(raw) : {};
        } catch {
          body = {};
        }
        const out = await handleOutlineAction(body);
        res.writeHead(out.status, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(out.body));
      });
      return;
    }
    res.writeHead(404);
    res.end('Not found');
  });
  server.listen(port, '127.0.0.1', () => {
    const addr = server.address();
    console.log(`[outline_pane standalone] listening on 127.0.0.1:${addr.port}`);
  });
}
