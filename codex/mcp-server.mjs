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
  createCodexGlobalDiscovery,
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
import { getCodexHome, listRecentCodexThreads, readCodexHostLocaleInfo } from './codex-db.mjs';
import {
  controlAutoRefine,
  getCodexRefineProgress,
  refineCodexSessionWithLightweightModel,
  synthesizeCodexGlobalSessions
} from './codex-refine-llm.mjs';
import {
  backfillCodexOutline,
  buildCodexOutlinePayload,
  clearCodexOutlineSession,
  getCodexStoreDir,
  loadCodexSession,
  loadCodexSessionReadOnly,
  recordCodexTurnNode,
  refineCodexOutline,
  regroupCodexOutlineNodes,
  renameCodexNodeTitle,
  renameCodexSessionTitle,
  requireThreadId,
  syncCodexSession,
  toMarkdown,
  updateCodexNodeFlags
} from './codex-store.mjs';

export const VERSION = '1.11.0';
export const PANEL_RESOURCE_URI = 'ui://outline-sidebar/panel-v1';
export const updateChecker = createUpdateChecker({
  platform: 'codex',
  currentVersion: VERSION,
  getStoreDir: getCodexStoreDir
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const readPanelHtml = createPanelHtmlAssembler({
  repoRoot: REPO_ROOT,
  shimPath: path.join(__dirname, 'mcp-app-shim.js')
});

const SAFE_TARGET_ID_RE = /^[a-zA-Z0-9_-]{8,96}$/;
const THREAD_ID_DESC =
  'Exact Codex threadId / session_id (required to isolate per-thread outlines).';

let cachedCodexGlobalDiscover = null;
let cachedCodexGlobalDirs = '';
const codexGlobalPayloadCache = createLruCache(16);
const codexGlobalSynthCoordinator = createGlobalSynthesisCoordinator();

function getCodexGlobalDiscover() {
  const storeDir = getCodexStoreDir();
  const codexHome = getCodexHome();
  const sig = `${storeDir}|${codexHome}`;
  if (!cachedCodexGlobalDiscover || cachedCodexGlobalDirs !== sig) {
    cachedCodexGlobalDirs = sig;
    codexGlobalPayloadCache.clear();
    cachedCodexGlobalDiscover = createCodexGlobalDiscovery({
      storeDir,
      listThreads: listRecentCodexThreads,
      loadSession: loadCodexSessionReadOnly,
      syncSession: syncCodexSession
    });
  }
  return cachedCodexGlobalDiscover;
}

function resolveCodexGlobalContext(args = {}, meta = null) {
  const curTid = resolveOptionalThreadId(args, meta);
  let ws = typeof args.workspace === 'string' ? args.workspace.trim() : '';
  if (!ws && curTid) {
    try {
      ws = loadCodexSessionReadOnly(curTid).workspace || '';
    } catch {}
  }
  return { curTid, ws };
}

function getCodexGlobalOutlinePayload(args = {}, meta = null) {
  const { curTid, ws } = resolveCodexGlobalContext(args, meta);
  return buildHostGlobalOutlineResponse({
    host: 'codex',
    storeDir: getCodexStoreDir(),
    discover: getCodexGlobalDiscover(),
    currentSessionId: curTid,
    workspace: ws,
    query: args,
    payloadCache: codexGlobalPayloadCache
  });
}

export const TOOLS = [
  {
    name: 'outline_panel',
    title: 'Whiteboard',
    description: 'Open the per-thread Whiteboard panel beside the active conversation.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false
    },
    annotations: { readOnlyHint: true },
    _meta: {
      ui: { resourceUri: PANEL_RESOURCE_URI, visibility: ['app'] },
      'openai/ui': { entrypoints: [{ type: 'thread' }] },
      'openai/iconStyle': 'monochrome'
    }
  },
  {
    name: 'outline_open',
    title: 'Whiteboard',
    description:
      'Open the Whiteboard panel bound to the exact Codex threadId. Use on /outline or once on the first substantive reply when threadId is provided by SessionStart.',
    inputSchema: {
      type: 'object',
      properties: {
        view: { type: 'string', enum: ['global'] },
        threadId: { type: 'string', description: THREAD_ID_DESC }
      }
    },
    annotations: { readOnlyHint: true },
    _meta: {
      ui: { resourceUri: PANEL_RESOURCE_URI },
      'openai/ui': { entrypoints: [] },
      'openai/iconStyle': 'monochrome'
    }
  },
  {
    name: 'outline_panel_get',
    title: 'Whiteboard Panel Get',
    description: 'App-only: fetch the outline payload for a bound Codex thread.',
    inputSchema: {
      type: 'object',
      properties: {
        threadId: { type: 'string' },
        lens: { type: 'string', enum: ['all', 'qa', 'conclusions', 'open'] },
        sync: { type: 'boolean' },
        since: { type: 'number' }
      },
      required: ['threadId']
    },
    annotations: { readOnlyHint: true },
    _meta: { ui: { visibility: ['app'] } }
  },
  {
    name: 'outline_panel_action',
    title: 'Whiteboard Panel Action',
    description: 'App-only: perform an outline mutation (backfill/mark/rename/regroup/clear/refine/export_board/open_file/open_thread/check_update/dismiss_update/open_release).',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string' },
        threadId: { type: 'string' },
        targetThreadId: { type: 'string' },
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
    name: 'outline_panel_list_threads',
    title: 'Whiteboard Panel List Threads',
    description: 'App-only: list recent non-archived Codex threads for explicit single-thread binding.',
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
    description: 'App-only: fetch the read-only global thought chain for Codex parallel threads.',
    inputSchema: {
      type: 'object',
      properties: {
        threadId: { type: 'string' },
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
    description: 'App-only: synthesize or clear cross-thread global thought chain evolution.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['synthesize', 'clear_synthesis'] },
        threadId: { type: 'string' },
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
    idField: 'threadId',
    idDescription: THREAD_ID_DESC,
    includeAnnotations: true
  })
];

function appendDebugProbe(entry) {
  if (process.env.OUTLINE_CODEX_DEBUG !== '1') return;
  try {
    const filePath = path.join(getCodexStoreDir(), 'debug-probe.log');
    fs.appendFileSync(filePath, `${JSON.stringify({ ts: Date.now(), ...entry })}\n`, 'utf8');
  } catch {
    // Non-fatal
  }
}

export function readAssembledPanelHtml() {
  return readPanelHtml();
}

function extractMetaThreadId(meta) {
  if (!meta || typeof meta !== 'object') return '';
  const keys = [
    'threadId',
    'thread_id',
    'conversationId',
    'conversation_id',
    'sessionId',
    'session_id',
    'openai/threadId',
    'openai/session'
  ];
  for (const k of keys) {
    const v = meta[k];
    if (typeof v === 'string' && v.trim()) {
      try {
        return requireThreadId(v);
      } catch {
        // Continue checking
      }
    }
  }
  return '';
}

function resolveOptionalThreadId(args, meta) {
  const raw =
    (args && (args.threadId || args.conversationId)) ||
    extractMetaThreadId(meta) ||
    process.env.CODEX_THREAD_ID ||
    '';
  if (!raw) return '';
  try {
    return requireThreadId(raw);
  } catch {
    return '';
  }
}

function resolveRequiredThreadId(args, meta) {
  const raw =
    (args && (args.threadId || args.conversationId)) ||
    extractMetaThreadId(meta) ||
    process.env.CODEX_THREAD_ID ||
    '';
  try {
    return requireThreadId(raw);
  } catch {
    throw new Error('A valid threadId is required to prevent cross-thread leakage.');
  }
}

function jsonToolResult(payload, textOverride) {
  return {
    content: [{ type: 'text', text: textOverride !== undefined ? textOverride : JSON.stringify(payload) }],
    structuredContent: payload,
    isError: false
  };
}

function execOpenSafe(target) {
  if (process.env.OUTLINE_CODEX_NO_LISTEN === '1') return;
  try {
    const child = execFile('open', [target], { timeout: 5000 }, () => {});
    if (child && typeof child.unref === 'function') child.unref();
  } catch {
    // Non-fatal
  }
}

export async function handleRpcRequest(msg) {
  const { id, method, params } = msg || {};

  if (method === 'initialize') {
    const clientVersion = (params && params.protocolVersion) || '2025-11-25';
    appendDebugProbe({
      method,
      paramKeys: params && typeof params === 'object' ? Object.keys(params) : [],
      hasCodexThreadEnv: Boolean(process.env.CODEX_THREAD_ID)
    });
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
              },
              'openai/ui': {
                preferredDisplayMode: 'fullscreen',
                availableDisplayModes: ['fullscreen', 'inline']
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
    appendDebugProbe({
      method,
      toolName,
      argKeys: Object.keys(args),
      metaKeys: meta && typeof meta === 'object' ? Object.keys(meta) : [],
      hasCodexThreadEnv: Boolean(process.env.CODEX_THREAD_ID)
    });

    try {
      if (toolName === 'outline_panel' || toolName === 'outline_open') {
        const tid = resolveOptionalThreadId(args, meta);
        const locInfo = readCodexHostLocaleInfo();
        const hostLocale = locInfo.locale;
        const hostLocaleExplicit = locInfo.explicit;
        const updateInfo = updateChecker.getUpdateInfo();
        const dismissedUpdate = updateInfo ? null : updateChecker.getUpdateInfo({ includeDismissed: true });
        if (tid) {
          const session = syncCodexSession(tid);
          const outline = {
            ...buildCodexOutlinePayload(session, 'all', { includeMarkdown: false }),
            updateInfo,
            ...(dismissedUpdate ? { dismissedUpdate } : {})
          };
          return {
            jsonrpc: '2.0',
            id,
            result: jsonToolResult(
              {
                ok: true,
                conversationId: tid,
                hostLocale,
                hostLocaleExplicit,
                ...(args.view === 'global' ? { view: 'global' } : {}),
                outline,
                threads: [],
                updateInfo,
                ...(dismissedUpdate ? { dismissedUpdate } : {})
              },
              `Whiteboard panel ready for thread ${tid} (${outline.stats.totalTurns} turns).`
            )
          };
        }
        const threads = listRecentCodexThreads(20);
        return {
          jsonrpc: '2.0',
          id,
          result: jsonToolResult(
            {
              ok: true,
              conversationId: '',
              ...(args.view === 'global' ? { view: 'global' } : {}),
              hostLocale,
              hostLocaleExplicit,
              outline: null,
              threads,
              updateInfo,
              ...(dismissedUpdate ? { dismissedUpdate } : {})
            },
            'Whiteboard panel opened. Select a Codex thread inside the panel to bind it.'
          )
        };
      }

      if (toolName === 'outline_panel_list_threads') {
        const threads = listRecentCodexThreads(args.limit || 20);
        return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, threads }) };
      }

      if (toolName === 'outline_panel_global_get') {
        return { jsonrpc: '2.0', id, result: jsonToolResult(getCodexGlobalOutlinePayload(args, meta)) };
      }

      if (toolName === 'outline_panel_global_action') {
        const action = String(args.action || '');
        const storeDir = getCodexStoreDir();
        if (action === 'clear_synthesis') {
          const { ws } = resolveCodexGlobalContext(args, meta);
          const scopeKey = buildGlobalScopeKey({
            scope: args.scope,
            timeWindow: args.timeWindow,
            currentWorkspaceRoot: ws ? resolveGitRepoRoot(ws) : ''
          });
          clearCachedGlobalSynthesis(storeDir, scopeKey);
          codexGlobalPayloadCache.clear();
          return { jsonrpc: '2.0', id, result: jsonToolResult(getCodexGlobalOutlinePayload(args, meta)) };
        }
        if (action === 'synthesize') {
          const cur = getCodexGlobalOutlinePayload({ ...args, filter: 'all', forceSync: true }, meta);
          const vm = cur && cur.value && cur.value.board;
          const resolvedScopeKey = String((vm && vm.scopeKey) || 'default');
          await codexGlobalSynthCoordinator.runScoped(resolvedScopeKey, () =>
            synthesizeCodexGlobalSessions(vm, { storeDir, scopeKey: resolvedScopeKey }).then((res) => {
              codexGlobalPayloadCache.clear();
              return res;
            })
          );
          return { jsonrpc: '2.0', id, result: jsonToolResult(getCodexGlobalOutlinePayload(args, meta)) };
        }
        throw new Error(`Unknown global action: ${action}`);
      }

      if (toolName === 'outline_panel_get') {
        const tid = resolveRequiredThreadId(args, meta);
        const lens = args.lens || 'all';
        const wantsSync = args.sync === true || args.sync === '1' || args.sync === 'true';
        const session = wantsSync ? syncCodexSession(tid) : loadCodexSessionReadOnly(tid);
        const since = Number(args.since);
        const updateInfo = updateChecker.getUpdateInfo();
        const dismissedUpdate = updateInfo ? null : updateChecker.getUpdateInfo({ includeDismissed: true });
        const refineProgress = getCodexRefineProgress(tid);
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
          ...buildCodexOutlinePayload(session, lens, { includeMarkdown: false }),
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
          const title = writeGlobalBoardTitle(getCodexStoreDir(), scopeKey, args.title);
          clearPersistedGlobalCache();
          codexGlobalPayloadCache.clear();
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
        if (action === 'open_thread') {
          const targetId = String(args.targetThreadId || '').trim();
          if (!SAFE_TARGET_ID_RE.test(targetId)) {
            throw new Error('Invalid targetThreadId.');
          }
          execOpenSafe(`codex://threads/${targetId}`);
          return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, value: { opened: targetId } }) };
        }
        const tid = action === 'rename' && args.targetSessionId
          ? resolveRequiredThreadId({ ...args, threadId: args.targetSessionId }, meta)
          : resolveRequiredThreadId(args, meta);
        if (action === 'rename') {
          const nodeId = typeof args.nodeId === 'string' && args.nodeId ? args.nodeId : (typeof args.id === 'string' ? args.id : '');
          const payload = nodeId
            ? renameCodexNodeTitle(tid, nodeId, args.title)
            : renameCodexSessionTitle(tid, args.title);
          clearPersistedGlobalCache();
          codexGlobalPayloadCache.clear();
          return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, value: payload }) };
        }
        if (action === 'backfill') {
          return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, value: backfillCodexOutline(tid) }) };
        }
        if (action === 'mark') {
          if (!args.id || typeof args.id !== 'string') throw new Error('Marking requires a node id.');
          return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, value: updateCodexNodeFlags(tid, args.id, args) }) };
        }
        if (action === 'regroup') {
          const mappings = Array.isArray(args.mappings) ? args.mappings : [];
          return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, value: regroupCodexOutlineNodes(tid, mappings) }) };
        }
        if (action === 'clear') {
          const cleared = clearCodexOutlineSession(tid);
          codexGlobalPayloadCache.clear();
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
          const applied = refineCodexOutline(tid, args.topics, opts);
          codexGlobalPayloadCache.clear();
          return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, value: applied }) };
        }
        if (action === 'auto_refine_control') {
          return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, active: controlAutoRefine(tid, args.auto?.id, args.cancel) }) };
        }
        if (action === 'refine') {
          const payload = await refineCodexSessionWithLightweightModel(tid, { forceFull: Boolean(args.forceFull), auto: args.auto });
          codexGlobalPayloadCache.clear();
          return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, value: payload }) };
        }
        throw new Error(`Unknown action: ${action}`);
      }

      const coreReply = dispatchCoreOutlineTool(id, toolName, args, {
        resolveId: (a) => resolveRequiredThreadId(a, meta),
        recordTurn: (tid, a) => recordCodexTurnNode({ ...a, threadId: tid }),
        loadSessionForGet: syncCodexSession,
        buildPayload: buildCodexOutlinePayload,
        toMarkdown,
        regroup: regroupCodexOutlineNodes,
        refine: refineCodexOutline,
        clear: clearCodexOutlineSession,
        clearMessage: 'Outline cleared for current Codex thread.'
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

const isNoListen = process.env.OUTLINE_CODEX_NO_LISTEN === '1';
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
    if (url.pathname === '/api/threads' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, value: listRecentCodexThreads(20) }));
      return;
    }
    if (url.pathname === '/api/global-outline' && req.method === 'GET') {
      const q = Object.fromEntries(url.searchParams.entries());
      handleRpcRequest({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'outline_panel_global_get', arguments: { ...q, threadId: q.conversationId || q.threadId || '' } }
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
          params: { name: 'outline_panel_global_action', arguments: { ...body, threadId: body.conversationId || body.threadId || '' } }
        });
        const payload = (rpc && rpc.result && rpc.result.structuredContent) || { ok: false, error: 'Failed' };
        res.writeHead(rpc && rpc.result && rpc.result.isError ? 400 : 200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(payload));
      });
      return;
    }
    if (url.pathname === '/api/outline' && req.method === 'GET') {
      const tid = url.searchParams.get('conversationId') || url.searchParams.get('threadId') || '';
      const lens = url.searchParams.get('lens') || 'all';
      try {
        const clean = requireThreadId(tid);
        const session = syncCodexSession(clean);
        const updateInfo = updateChecker.getUpdateInfo();
        const dismissedUpdate = updateInfo ? null : updateChecker.getUpdateInfo({ includeDismissed: true });
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            value: {
              ...buildCodexOutlinePayload(session, lens, { includeMarkdown: false }),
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
    console.log(`[codex outline standalone] listening on 127.0.0.1:${addr.port}`);
  });
} else if (!isNoListen) {
  startStdioRpcServer(handleRpcRequest);
}
