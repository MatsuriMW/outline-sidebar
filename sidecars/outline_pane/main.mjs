import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { wrapZeroImportEsmAsGlobal } from '../../lib/fs-utils.mjs';
import { createUpdateChecker, openValidatedReleaseUrl } from '../../lib/update-checker.mjs';
import {
  backfillOutline,
  buildOutlinePayload,
  clearOutlineSession,
  getStoreDir,
  loadSession,
  refineOutline,
  regroupOutlineNodes,
  requireConversationId,
  syncSessionFromTranscript,
  updateNodeFlags
} from '../../scripts/store.mjs';
import {
  disposeAgyRefineWorker,
  getRefineProgress,
  prewarmAgyRefineWorker,
  refineSessionWithLightweightModel
} from '../../scripts/refine-llm.mjs';

export const VERSION = '1.6.0';
export const updateChecker = createUpdateChecker({
  platform: 'agy',
  currentVersion: VERSION,
  getStoreDir
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const INDEX_HTML_PATH = path.join(__dirname, 'index.html');
const ASSET_PATHS = {
  html: INDEX_HTML_PATH,
  styles: path.join(__dirname, 'styles.css'),
  i18n: path.resolve(__dirname, '../../lib/i18n-core.mjs'),
  icons: path.join(__dirname, 'icons.js'),
  density: path.resolve(__dirname, '../../lib/density-model.mjs'),
  boardLayout: path.resolve(__dirname, '../../lib/board-layout.mjs'),
  ruler: path.join(__dirname, 'ruler.js'),
  board: path.join(__dirname, 'board.js'),
  app: path.join(__dirname, 'app.js')
};
const assetCache = { sig: '', html: '' };

export function readIndexHtml() {
  const sig = Object.values(ASSET_PATHS)
    .map((p) => {
      try {
        const st = fs.statSync(p);
        return `${Math.floor(st.mtimeMs)}:${st.size}`;
      } catch {
        return 'missing';
      }
    })
    .join('|');
  if (assetCache.html && assetCache.sig === sig) {
    return assetCache.html;
  }
  const tpl = fs.readFileSync(ASSET_PATHS.html, 'utf8');
  const styles = fs.readFileSync(ASSET_PATHS.styles, 'utf8');
  const i18n = wrapZeroImportEsmAsGlobal(
    fs.readFileSync(ASSET_PATHS.i18n, 'utf8'),
    '__OUTLINE_I18N__'
  );
  const icons = fs.readFileSync(ASSET_PATHS.icons, 'utf8');
  const density = wrapZeroImportEsmAsGlobal(
    fs.readFileSync(ASSET_PATHS.density, 'utf8'),
    '__OUTLINE_DENSITY__'
  );
  const boardLayout = wrapZeroImportEsmAsGlobal(
    fs.readFileSync(ASSET_PATHS.boardLayout, 'utf8'),
    '__OUTLINE_BOARD_LAYOUT__'
  );
  const ruler = fs.readFileSync(ASSET_PATHS.ruler, 'utf8');
  const board = fs.readFileSync(ASSET_PATHS.board, 'utf8');
  const app = fs.readFileSync(ASSET_PATHS.app, 'utf8');
  const assembled = tpl
    .replace('/* __OUTLINE_STYLES__ */', () => styles)
    .replace('/* __OUTLINE_I18N__ */', () => i18n)
    .replace('/* __OUTLINE_ICONS__ */', () => icons)
    .replace('/* __OUTLINE_DENSITY__ */', () => density)
    .replace('/* __OUTLINE_BOARD_LAYOUT__ */', () => boardLayout)
    .replace('/* __OUTLINE_RULER__ */', () => ruler)
    .replace('/* __OUTLINE_BOARD__ */', () => board)
    .replace('/* __OUTLINE_APP__ */', () => app);
  assetCache.sig = sig;
  assetCache.html = assembled;
  return assembled;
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

export function handleOutlineGet(query, fallbackConvId = '') {
  const { convId, error } = resolveConvOrError(query, fallbackConvId);
  if (error) return error;
  const lens = (query && query.lens) || 'all';
  const wantsSync =
    query && (query.sync === '1' || query.sync === 'true' || query.sync === true);
  const session = wantsSync ? syncSessionFromTranscript(convId) : loadSession(convId);
  const since = query && Number(query.since);
  const updateInfo = updateChecker.getUpdateInfo();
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
        updatedAt: session.updatedAt,
        ...(updateInfo ? { updateInfo } : {}),
        ...(refineProgress ? { refineProgress } : {})
      }
    };
  }
  return {
    status: 200,
    body: {
      ok: true,
      ...(refineProgress ? { refineProgress } : {}),
      value: {
        ...buildOutlinePayload(session, lens, { includeMarkdown: false }),
        updateInfo
      }
    }
  };
}

export function handleOutlineAction(body, fallbackConvId = '') {
  const { convId, error } = resolveConvOrError(body, fallbackConvId);
  if (error) return error;

  const data = body && typeof body === 'object' ? body : {};
  const action = String(data.action || '');

  try {
    if (action === 'dismiss_update') {
      updateChecker.dismissVersion(data.version || '');
      return {
        status: 200,
        body: { ok: true, value: { dismissed: true, updateInfo: updateChecker.getUpdateInfo() } }
      };
    }
    if (action === 'open_release') {
      const targetUrl =
        data.url ||
        (updateChecker.getUpdateInfo() && updateChecker.getUpdateInfo().releaseUrl) ||
        '';
      openValidatedReleaseUrl(targetUrl);
      return { status: 200, body: { ok: true, value: { opened: true } } };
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
      return refineSessionWithLightweightModel(convId, { forceFull: Boolean(data.forceFull) })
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
  const watchedFiles = [
    path.join(__dirname, 'main.mjs'),
    path.resolve(__dirname, '../../scripts/session-io.mjs'),
    path.resolve(__dirname, '../../scripts/store.mjs'),
    path.resolve(__dirname, '../../scripts/branches.mjs'),
    path.resolve(__dirname, '../../scripts/agy-worker-pool.mjs'),
    path.resolve(__dirname, '../../scripts/refine-llm.mjs'),
    path.resolve(__dirname, '../../lib/fs-utils.mjs'),
    path.resolve(__dirname, '../../lib/evidence.mjs'),
    path.resolve(__dirname, '../../lib/status.mjs'),
    path.resolve(__dirname, '../../lib/i18n-core.mjs'),
    path.resolve(__dirname, '../../lib/harness-signals.mjs'),
    path.resolve(__dirname, '../../lib/density-model.mjs'),
    path.resolve(__dirname, '../../lib/board-core.mjs'),
    path.resolve(__dirname, '../../lib/board-layout.mjs'),
    path.resolve(__dirname, '../../lib/ruler.mjs'),
    path.resolve(__dirname, '../../lib/turn-builder.mjs'),
    path.resolve(__dirname, '../../lib/parsers/agy-transcript.mjs'),
    path.resolve(__dirname, '../../lib/transcript-parser.mjs'),
    path.resolve(__dirname, '../../lib/branch-utils.mjs'),
    path.resolve(__dirname, '../../lib/refine-core.mjs'),
    path.resolve(__dirname, '../../lib/refine-runner.mjs'),
    path.resolve(__dirname, '../../lib/outline-core.mjs'),
    path.resolve(__dirname, '../../lib/session-store.mjs'),
    path.resolve(__dirname, '../../lib/update-checker.mjs')
  ];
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
  app.api('/api/health', () => handleHealth(), 'GET');
  app.api(
    '/api/outline',
    (data) => toSidecarResponse(Response, handleOutlineGet(data, app.config?.conversationId || '')),
    'GET'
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
