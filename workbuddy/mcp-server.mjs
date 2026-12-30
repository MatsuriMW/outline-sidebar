#!/usr/bin/env node
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLruCache } from '../lib/fs-utils.mjs';
import { createPanelHtmlAssembler } from '../lib/panel-assembler.mjs';
import { createUpdateChecker, handleUpdateAction } from '../lib/update-checker.mjs';
import { buildGlobalScopeKey } from '../lib/global-board-core.mjs';
import {
  buildHostGlobalOutlineResponse,
  clearPersistedGlobalCache,
  createWorkBuddyGlobalDiscovery,
  resolveGitRepoRoot,
  writeGlobalBoardTitle
} from '../lib/global-discovery.mjs';
import {
  clearCachedGlobalSynthesis,
  createGlobalSynthesisCoordinator
} from '../lib/global-synthesis.mjs';
import { handleBoardExportAction } from '../lib/board-export-io.mjs';
import {
  buildCoreOutlineTools,
  dispatchCoreOutlineTool,
  startStdioRpcServer
} from '../lib/mcp-transport.mjs';
import { getWorkBuddyHomes, listRecentWorkBuddySessions, readWorkBuddyHostLocaleInfo } from './workbuddy-db.mjs';
import {
  buildWorkBuddyInChatRefineFallback,
  controlAutoRefine,
  getWorkBuddyRefineProgress,
  refineWorkBuddySessionWithModel,
  synthesizeWorkBuddyGlobalSessions
} from './workbuddy-refine-llm.mjs';
import {
  backfillWorkBuddyOutline,
  buildWorkBuddyOutlinePayload,
  clearWorkBuddyOutlineSession,
  getWorkBuddyStoreDir,
  loadWorkBuddySession,
  loadWorkBuddySessionReadOnly,
  recordWorkBuddyTurnNode,
  refineWorkBuddyOutline,
  regroupWorkBuddyOutlineNodes,
  renameWorkBuddyNodeTitle,
  renameWorkBuddySessionTitle,
  requireSessionId,
  syncWorkBuddySession,
  toMarkdown,
  updateWorkBuddyNodeFlags
} from './workbuddy-store.mjs';

export const VERSION = '1.10.0';
export const PANEL_RESOURCE_URI = 'ui://outline-sidebar/workbuddy-panel-v1';
export const updateChecker = createUpdateChecker({
  platform: 'workbuddy',
  currentVersion: VERSION,
  getStoreDir: getWorkBuddyStoreDir
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const readPanelHtml = createPanelHtmlAssembler({
  repoRoot: REPO_ROOT,
  shimPath: path.join(__dirname, 'mcp-app-shim.js')
});

const SESSION_ID_DESC =
  'Exact WorkBuddy sessionId (required to isolate per-session outlines).';

let cachedWbGlobalDiscover = null;
let cachedWbGlobalDirs = '';
const wbGlobalPayloadCache = createLruCache(16);
const wbGlobalSynthCoordinator = createGlobalSynthesisCoordinator();

function getWbGlobalDiscover() {
  const storeDir = getWorkBuddyStoreDir();
  const homesSig = getWorkBuddyHomes().join(',');
  const sig = `${storeDir}|${homesSig}`;
  if (!cachedWbGlobalDiscover || cachedWbGlobalDirs !== sig) {
    cachedWbGlobalDirs = sig;
    wbGlobalPayloadCache.clear();
    cachedWbGlobalDiscover = createWorkBuddyGlobalDiscovery({
      storeDir,
      listSessions: listRecentWorkBuddySessions,
      loadSession: loadWorkBuddySessionReadOnly,
      syncSession: syncWorkBuddySession
    });
  }
  return cachedWbGlobalDiscover;
}

function resolveWbGlobalContext(args = {}, meta = null) {
  const curSid = resolveOptionalSessionId(args, meta);
  let ws = typeof args.workspace === 'string' ? args.workspace.trim() : '';
  if (!ws && curSid) {
    try {
      ws = loadWorkBuddySessionReadOnly(curSid).workspace || '';
    } catch {}
  }
  return { curSid, ws };
}

function getWbGlobalOutlinePayload(args = {}, meta = null) {
  const { curSid, ws } = resolveWbGlobalContext(args, meta);
  return buildHostGlobalOutlineResponse({
    host: 'workbuddy',
    storeDir: getWorkBuddyStoreDir(),
    discover: getWbGlobalDiscover(),
    currentSessionId: curSid,
    workspace: ws,
    query: args,
    payloadCache: wbGlobalPayloadCache
  });
}

export const TOOLS = [
  {
    name: 'outline_open',
    title: 'Whiteboard',
    description:
      'Open the Whiteboard right-hand panel for the active WorkBuddy session. Pass sessionId if known from SessionStart, otherwise omit.',
    inputSchema: {
      type: 'object',
      properties: {
        view: { type: 'string', enum: ['global'] },
        sessionId: { type: 'string', description: SESSION_ID_DESC }
      }
    },
    annotations: { readOnlyHint: true },
    _meta: {
      ui: { resourceUri: PANEL_RESOURCE_URI },
      workbuddy: { ui: { launchSurface: 'panel' } }
    }
  },
  {
    name: 'outline_panel_get',
    title: 'Whiteboard Panel Get',
    description: 'App-only: fetch the outline payload for a bound WorkBuddy session.',
    inputSchema: {
      type: 'object',
      properties: {
        sessionId: { type: 'string' },
        lens: { type: 'string', enum: ['all', 'qa', 'conclusions', 'open'] },
        sync: { type: 'boolean' },
        since: { type: 'number' }
      },
      required: ['sessionId']
    },
    annotations: { readOnlyHint: true },
    _meta: { ui: { visibility: ['app'] } }
  },
  {
    name: 'outline_panel_action',
    title: 'Whiteboard Panel Action',
    description: 'App-only: perform an outline mutation (backfill/mark/rename/regroup/clear/refine/export_board/open_file/check_update/dismiss_update/open_release).',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string' },
        sessionId: { type: 'string' },
        targetSessionId: { type: 'string' },
        target: { type: 'string' },
        nodeId: { type: 'string' },
        title: { type: 'string' },
        scopeKey: { type: 'string' },
        format: { type: 'string' },
        filename: { type: 'string' },
        content: { type: 'string' },
        encoding: { type: 'string' },
        path: { type: 'string' },
        id: { type: 'string' },
        pinned: { type: 'boolean' },
        importance: { type: 'integer' },
        status: { type: 'string' },
        mappings: { type: 'array' },
        sessionTitle: { type: 'string' },
        topics: { type: 'array' },
        flow: { type: 'object' },
        auto: { type: 'object', properties: { id: { type: 'string' }, turn: { type: 'integer' }, after: { type: 'integer' } } },
        cancel: { type: 'boolean' },
        forceFull: { type: 'boolean' },
        force: { type: 'boolean' },
        version: { type: 'string' },
        url: { type: 'string' }
      },
      required: ['action']
    },
    _meta: { ui: { visibility: ['app'] } }
  },
  {
    name: 'outline_panel_list_sessions',
    title: 'Whiteboard Panel List Sessions',
    description: 'App-only: list recent WorkBuddy sessions for explicit single-session binding.',
    inputSchema: {
      type: 'object',
      properties: {
        limit: { type: 'integer' }
      }
    },
    annotations: { readOnlyHint: true },
    _meta: { ui: { visibility: ['app'] } }
  },
  {
    name: 'outline_panel_global_get',
    title: 'Whiteboard Panel Global Get',
    description: 'App-only: fetch the read-only global thought chain for WorkBuddy parallel sessions.',
    inputSchema: {
      type: 'object',
      properties: {
        sessionId: { type: 'string' },
        workspace: { type: 'string' },
        sinceSig: { type: 'string' },
        scope: { type: 'string', enum: ['workspace', 'all'] },
        timeWindow: { type: 'string', enum: ['today', '7d'] },
        filter: { type: 'string', enum: ['all', 'attention'] },
        includeChores: { type: 'boolean' },
        forceSync: { type: 'boolean' },
        lang: { type: 'string', enum: ['zh', 'en'] }
      }
    },
    annotations: { readOnlyHint: true },
    _meta: { ui: { visibility: ['app'] } }
  },
  {
    name: 'outline_panel_global_action',
    title: 'Whiteboard Panel Global Action',
    description: 'App-only: synthesize or clear cross-session global thought chain evolution.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['synthesize', 'clear_synthesis'] },
        sessionId: { type: 'string' },
        workspace: { type: 'string' },
        scope: { type: 'string', enum: ['workspace', 'all'] },
        timeWindow: { type: 'string', enum: ['today', '7d'] },
        filter: { type: 'string', enum: ['all', 'attention'] },
        includeChores: { type: 'boolean' },
        lang: { type: 'string', enum: ['zh', 'en'] },
        auto: { type: 'boolean' }
      },
      required: ['action']
    },
    _meta: { ui: { visibility: ['app'] } }
  },
  ...buildCoreOutlineTools({
    idField: 'sessionId',
    idDescription: SESSION_ID_DESC,
    includeAnnotations: true
  })
];

export function readAssembledPanelHtml() {
  return readPanelHtml();
}

function extractMetaSessionId(meta) {
  if (!meta || typeof meta !== 'object') return '';
  const keys = ['sessionId', 'session_id', 'conversationId', 'conversation_id', 'wbSessionId'];
  for (const k of keys) {
    const v = meta[k];
    if (typeof v === 'string' && v.trim()) {
      try {
        return requireSessionId(v);
      } catch {
        // Continue checking
      }
    }
  }
  return '';
}

function resolveOptionalSessionId(args, meta) {
  const raw =
    (args && (args.sessionId || args.conversationId)) ||
    extractMetaSessionId(meta) ||
    process.env.WORKBUDDY_SESSION_ID ||
    process.env.CODEBUDDY_SESSION_ID ||
    '';
  if (!raw) return '';
  try {
    return requireSessionId(raw);
  } catch {
    return '';
  }
}

function resolveRequiredSessionId(args, meta) {
  const raw =
    (args && (args.sessionId || args.conversationId)) ||
    extractMetaSessionId(meta) ||
    process.env.WORKBUDDY_SESSION_ID ||
    process.env.CODEBUDDY_SESSION_ID ||
    '';
  try {
    return requireSessionId(raw);
  } catch {
    throw new Error('A valid sessionId is required to prevent cross-session leakage.');
  }
}

function jsonToolResult(payload, textOverride, extraMeta = undefined) {
  const out = {
    content: [{ type: 'text', text: textOverride !== undefined ? textOverride : JSON.stringify(payload) }],
    structuredContent: payload,
    isError: false
  };
  if (extraMeta && typeof extraMeta === 'object') {
    out._meta = extraMeta;
  }
  return out;
}

function execOpenSafe(target) {
  if (process.env.OUTLINE_WORKBUDDY_NO_LISTEN === '1') return;
  try {
    let child;
    if (process.platform === 'darwin') {
      child = execFile('open', [target], { timeout: 5000 }, () => {});
    } else if (process.platform === 'win32') {
      child = execFile('cmd', ['/c', 'start', '', target], { timeout: 5000, windowsHide: true }, () => {});
    } else {
      child = execFile('xdg-open', [target], { timeout: 5000 }, () => {});
    }
    if (child && typeof child.unref === 'function') child.unref();
  } catch {
    // Non-fatal
  }
}

export async function handleRpcRequest(msg) {
  const { id, method, params } = msg || {};

  if (method === 'initialize') {
    const clientVersion = (params && params.protocolVersion) || '2025-11-25';
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: clientVersion,
        capabilities: {
          tools: { listChanged: false },
          resources: { subscribe: false, listChanged: false }
        },
        serverInfo: {
          name: 'outline-sidebar',
          version: VERSION
        }
      }
    };
  }

  if (method === 'ping') {
    return { jsonrpc: '2.0', id, result: {} };
  }

  if (method === 'resources/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        resources: [
          {
            uri: PANEL_RESOURCE_URI,
            name: 'outline-panel',
            title: 'Whiteboard',
            mimeType: 'text/html;profile=mcp-app'
          }
        ]
      }
    };
  }

  if (method === 'resources/read') {
    const uri = params && params.uri;
    if (uri !== PANEL_RESOURCE_URI) {
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32002, message: `Resource not found: ${uri}` }
      };
    }
    return {
      jsonrpc: '2.0',
      id,
      result: {
        contents: [
          {
            uri: PANEL_RESOURCE_URI,
            mimeType: 'text/html;profile=mcp-app',
            text: readAssembledPanelHtml(),
            _meta: {
              ui: {
                prefersBorder: false,
                permissions: { clipboardWrite: {} },
                csp: { connectDomains: [], resourceDomains: [] }
              }
            }
          }
        ]
      }
    };
  }

  if (method === 'tools/list') {
    return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
  }

  if (method === 'tools/call') {
    const toolName = params && params.name;
    const args = (params && params.arguments) || {};
    const meta = (params && params._meta) || null;

    try {
      if (toolName === 'outline_open') {
        const sid = resolveOptionalSessionId(args, meta);
        const locInfo = readWorkBuddyHostLocaleInfo();
        const hostLocale = locInfo.locale;
        const hostLocaleExplicit = locInfo.explicit;
        const updateInfo = updateChecker.getUpdateInfo();
        const dismissedUpdate = updateInfo ? null : updateChecker.getUpdateInfo({ includeDismissed: true });
        const artifactMeta = {
          'workbuddy.ai/artifact': {
            stableId: sid ? `outline-${sid}` : 'outline-panel',
            title: 'Whiteboard'
          }
        };
        if (sid) {
          const session = syncWorkBuddySession(sid);
          const outline = {
            ...buildWorkBuddyOutlinePayload(session, 'all', { includeMarkdown: false }),
            updateInfo,
            ...(dismissedUpdate ? { dismissedUpdate } : {})
          };
          return {
            jsonrpc: '2.0',
            id,
            result: jsonToolResult(
              {
                ok: true,
                sessionId: sid,
                conversationId: sid,
                hostLocale,
                hostLocaleExplicit,
                ...(args.view === 'global' ? { view: 'global' } : {}),
                outline,
                sessions: [],
                updateInfo,
                ...(dismissedUpdate ? { dismissedUpdate } : {})
              },
              `Whiteboard panel ready for session ${sid} (${outline.stats.totalTurns} turns).`,
              artifactMeta
            )
          };
        }
        const sessions = listRecentWorkBuddySessions(20);
        return {
          jsonrpc: '2.0',
          id,
          result: jsonToolResult(
            {
              ok: true,
              sessionId: '',
              conversationId: '',
              ...(args.view === 'global' ? { view: 'global' } : {}),
              hostLocale,
              hostLocaleExplicit,
              outline: null,
              sessions,
              updateInfo,
              ...(dismissedUpdate ? { dismissedUpdate } : {})
            },
            'Whiteboard panel opened.',
            artifactMeta
          )
        };
      }

      if (toolName === 'outline_panel_list_sessions') {
        const sessions = listRecentWorkBuddySessions(args.limit || 20);
        return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, sessions }) };
      }

      if (toolName === 'outline_panel_global_get') {
        return { jsonrpc: '2.0', id, result: jsonToolResult(getWbGlobalOutlinePayload(args, meta)) };
      }

      if (toolName === 'outline_panel_global_action') {
        const action = String(args.action || '');
        const storeDir = getWorkBuddyStoreDir();
        if (action === 'clear_synthesis') {
          const { ws } = resolveWbGlobalContext(args, meta);
          const scopeKey = buildGlobalScopeKey({
            scope: args.scope,
            timeWindow: args.timeWindow,
            currentWorkspaceRoot: ws ? resolveGitRepoRoot(ws) : ''
          });
          clearCachedGlobalSynthesis(storeDir, scopeKey);
          wbGlobalPayloadCache.clear();
          return { jsonrpc: '2.0', id, result: jsonToolResult(getWbGlobalOutlinePayload(args, meta)) };
        }
        if (action === 'synthesize') {
          const cur = getWbGlobalOutlinePayload({ ...args, filter: 'all', forceSync: true }, meta);
          const vm = cur && cur.value && cur.value.board;
          const resolvedScopeKey = String((vm && vm.scopeKey) || 'default');
          await wbGlobalSynthCoordinator.runScoped(resolvedScopeKey, () =>
            synthesizeWorkBuddyGlobalSessions(vm, { storeDir, scopeKey: resolvedScopeKey }).then((res) => {
              wbGlobalPayloadCache.clear();
              return res;
            })
          );
          return { jsonrpc: '2.0', id, result: jsonToolResult(getWbGlobalOutlinePayload(args, meta)) };
        }
        throw new Error(`Unknown global action: ${action}`);
      }

      if (toolName === 'outline_panel_get') {
        const sid = resolveRequiredSessionId(args, meta);
        const lens = args.lens || 'all';
        const wantsSync = args.sync === true || args.sync === '1' || args.sync === 'true';
        const session = wantsSync ? syncWorkBuddySession(sid) : loadWorkBuddySessionReadOnly(sid);
        const since = Number(args.since);
        const updateInfo = updateChecker.getUpdateInfo();
        const dismissedUpdate = updateInfo ? null : updateChecker.getUpdateInfo({ includeDismissed: true });
        const refineProgress = getWorkBuddyRefineProgress(sid);
        if (Number.isFinite(since) && since > 0 && since === session.updatedAt) {
          return {
            jsonrpc: '2.0',
            id,
            result: jsonToolResult({
              ok: true,
              unchanged: true,
              updatedAt: session.updatedAt,
              ...(updateInfo ? { updateInfo } : {}),
              ...(dismissedUpdate ? { dismissedUpdate } : {}),
              ...(refineProgress ? { refineProgress } : {})
            })
          };
        }
        const value = {
          ...buildWorkBuddyOutlinePayload(session, lens, { includeMarkdown: false }),
          updateInfo,
          ...(dismissedUpdate ? { dismissedUpdate } : {})
        };
        return {
          jsonrpc: '2.0',
          id,
          result: jsonToolResult({
            ok: true,
            ...(refineProgress ? { refineProgress } : {}),
            value
          })
        };
      }

      if (toolName === 'outline_panel_action') {
        const action = String(args.action || '');
        const upRes = await handleUpdateAction(updateChecker, action, args);
        if (upRes) {
          if (upRes.status >= 400) {
            throw new Error((upRes.body && upRes.body.error) || 'Update action failed');
          }
          return { jsonrpc: '2.0', id, result: jsonToolResult(upRes.body) };
        }
        const expRes = handleBoardExportAction(args);
        if (expRes) {
          if (expRes.status >= 400) {
            throw new Error((expRes.body && expRes.body.error) || 'Export action failed');
          }
          return { jsonrpc: '2.0', id, result: jsonToolResult(expRes.body) };
        }
        if (action === 'rename' && args.target === 'global_board') {
          const scopeKey = String(args.scopeKey || '').trim() || 'default';
          const title = writeGlobalBoardTitle(getWorkBuddyStoreDir(), scopeKey, args.title);
          clearPersistedGlobalCache();
          wbGlobalPayloadCache.clear();
          return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, value: { scopeKey, title } }) };
        }
        if (action === 'open_file') {
          const fp = String(args.path || '').trim();
          if (!fp || !path.isAbsolute(fp) || !fs.existsSync(fp)) {
            throw new Error('File does not exist or path is not absolute.');
          }
          execOpenSafe(fp);
          return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, value: { opened: fp } }) };
        }
        const sid = action === 'rename' && args.targetSessionId
          ? resolveRequiredSessionId({ ...args, sessionId: args.targetSessionId }, meta)
          : resolveRequiredSessionId(args, meta);
        if (action === 'rename') {
          const nodeId = typeof args.nodeId === 'string' && args.nodeId ? args.nodeId : (typeof args.id === 'string' ? args.id : '');
          const payload = nodeId
            ? renameWorkBuddyNodeTitle(sid, nodeId, args.title)
            : renameWorkBuddySessionTitle(sid, args.title);
          clearPersistedGlobalCache();
          wbGlobalPayloadCache.clear();
          return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, value: payload }) };
        }
        if (action === 'backfill') {
          return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, value: backfillWorkBuddyOutline(sid) }) };
        }
        if (action === 'mark') {
          if (!args.id || typeof args.id !== 'string') throw new Error('Marking requires a node id.');
          return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, value: updateWorkBuddyNodeFlags(sid, args.id, args) }) };
        }
        if (action === 'regroup') {
          const mappings = Array.isArray(args.mappings) ? args.mappings : [];
          return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, value: regroupWorkBuddyOutlineNodes(sid, mappings) }) };
        }
        if (action === 'clear') {
          const cleared = clearWorkBuddyOutlineSession(sid);
          wbGlobalPayloadCache.clear();
          return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, value: cleared }) };
        }
        if (action === 'refine_apply') {
          const opts = {};
          if (typeof args.sessionTitle === 'string' && args.sessionTitle.trim()) {
            opts.sessionTitle = args.sessionTitle.trim();
          }
          if (Object.prototype.hasOwnProperty.call(args, 'flow')) {
            opts.flow = args.flow;
          }
          const applied = refineWorkBuddyOutline(sid, args.topics, opts);
          wbGlobalPayloadCache.clear();
          return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, value: applied }) };
        }
        if (action === 'auto_refine_control') {
          return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, active: controlAutoRefine(sid, args.auto?.id, args.cancel) }) };
        }
        if (action === 'refine') {
          try {
            const payload = await refineWorkBuddySessionWithModel(sid, { forceFull: Boolean(args.forceFull), auto: args.auto });
            wbGlobalPayloadCache.clear();
            return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, value: payload }) };
          } catch (err) {
            const msg = String((err && err.message) || err || '');
            if (!args.auto && !/No conversation turns|already running/i.test(msg)) {
              const fallback = buildWorkBuddyInChatRefineFallback(sid, msg);
              if (fallback) {
                return { jsonrpc: '2.0', id, result: jsonToolResult(fallback) };
              }
            }
            throw err;
          }
        }
        throw new Error(`Unknown action: ${action}`);
      }

      const coreReply = dispatchCoreOutlineTool(id, toolName, args, {
        resolveId: (a) => resolveRequiredSessionId(a, meta),
        recordTurn: (sid, a) => recordWorkBuddyTurnNode({ ...a, sessionId: sid }),
        loadSessionForGet: syncWorkBuddySession,
        buildPayload: buildWorkBuddyOutlinePayload,
        toMarkdown,
        regroup: regroupWorkBuddyOutlineNodes,
        refine: refineWorkBuddyOutline,
        clear: clearWorkBuddyOutlineSession,
        clearMessage: 'Outline cleared for current WorkBuddy session.'
      });
      if (coreReply) return coreReply;

      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Unknown tool: ${toolName}` }
      };
    } catch (err) {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: `Outline tool error: ${err.message}` }],
          isError: true
        }
      };
    }
  }

  if (id === undefined || id === null) return null;
  return {
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${method}` }
  };
}

const isNoListen = process.env.OUTLINE_WORKBUDDY_NO_LISTEN === '1';
const isStandalone = process.argv.includes('--standalone');

if (!isNoListen && isStandalone) {
  const portArgIdx = process.argv.indexOf('--port');
  const port = portArgIdx >= 0 ? Number(process.argv[portArgIdx + 1]) || 0 : 0;
  const server = http.createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    if (url.pathname === '/' || url.pathname === '/index.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(readAssembledPanelHtml());
      return;
    }
    if (url.pathname === '/api/sessions' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, value: listRecentWorkBuddySessions(20) }));
      return;
    }
    if (url.pathname === '/api/global-outline' && req.method === 'GET') {
      const q = Object.fromEntries(url.searchParams.entries());
      handleRpcRequest({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'outline_panel_global_get', arguments: { ...q, sessionId: q.conversationId || q.sessionId || '' } }
      }).then((rpc) => {
        const payload = (rpc && rpc.result && rpc.result.structuredContent) || { ok: false, error: 'Failed' };
        res.writeHead(rpc && rpc.result && rpc.result.isError ? 400 : 200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(payload));
      });
      return;
    }
    if (url.pathname === '/api/global-action' && req.method === 'POST') {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', async () => {
        let body = {};
        try {
          body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
        } catch {
          body = {};
        }
        const rpc = await handleRpcRequest({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: { name: 'outline_panel_global_action', arguments: { ...body, sessionId: body.conversationId || body.sessionId || '' } }
        });
        const payload = (rpc && rpc.result && rpc.result.structuredContent) || { ok: false, error: 'Failed' };
        res.writeHead(rpc && rpc.result && rpc.result.isError ? 400 : 200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(payload));
      });
      return;
    }
    if (url.pathname === '/api/outline' && req.method === 'GET') {
      const sid = url.searchParams.get('conversationId') || url.searchParams.get('sessionId') || '';
      const lens = url.searchParams.get('lens') || 'all';
      try {
        const clean = requireSessionId(sid);
        const session = syncWorkBuddySession(clean);
        const updateInfo = updateChecker.getUpdateInfo();
        const dismissedUpdate = updateInfo ? null : updateChecker.getUpdateInfo({ includeDismissed: true });
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            value: {
              ...buildWorkBuddyOutlinePayload(session, lens, { includeMarkdown: false }),
              updateInfo,
              ...(dismissedUpdate ? { dismissedUpdate } : {})
            }
          })
        );
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      }
      return;
    }
    if (url.pathname === '/api/action' && req.method === 'POST') {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', async () => {
        let body = {};
        try {
          body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
        } catch {
          body = {};
        }
        const rpc = await handleRpcRequest({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: { name: 'outline_panel_action', arguments: body }
        });
        const payload = (rpc && rpc.result && rpc.result.structuredContent) || { ok: false, error: 'Failed' };
        res.writeHead(rpc && rpc.result && rpc.result.isError ? 400 : 200, {
          'Content-Type': 'application/json; charset=utf-8'
        });
        res.end(JSON.stringify(payload));
      });
      return;
    }
    res.writeHead(404);
    res.end('Not found');
  });
  server.listen(port, '127.0.0.1', () => {
    const addr = server.address();
    console.log(`[workbuddy outline standalone] listening on 127.0.0.1:${addr.port}`);
  });
} else if (!isNoListen) {
  startStdioRpcServer(handleRpcRequest);
}
