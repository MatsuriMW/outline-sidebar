import { execFile } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { handleBoardExportAction } from './board-export-io.mjs';
import { writeGlobalBoardTitle } from './global-board-service.mjs';
import {
  buildCoreOutlineTools,
  dispatchCoreOutlineTool,
  startStdioRpcServer
} from './mcp-transport.mjs';
import { handleUpdateAction } from './update-checker.mjs';

export function createMcpAppServer(config) {
  const {
    version,
    panelResourceUri,
    readPanelHtml,
    updateChecker,
    globalBoard,
    idField,
    idDescription,
    metaKeys,
    envKeys,
    requireId,
    missingIdError,
    hostLabel,
    entityLabel,
    entitiesLabel,
    listToolName,
    listToolTitle,
    listToolDescription,
    listResultKey,
    standaloneListPath,
    standaloneLabel,
    noListenEnvVar,
    extraOpenTools = [],
    extraActionProps = {},
    actionDescription,
    resourceExtraMeta = null,
    includeIdInOpen = false,
    buildOpenMeta = null,
    openReadyText,
    openEmptyText,
    clearMessage,
    getStoreDir,
    getGlobalDiscover,
    readHostLocaleInfo,
    listRecent,
    loadSessionReadOnly,
    syncSession,
    buildOutlinePayload,
    backfillOutline,
    updateNodeFlags,
    renameNodeTitle,
    renameSessionTitle,
    recordTurnNode,
    regroupOutlineNodes,
    refineOutline,
    clearOutlineSession,
    toMarkdown,
    getRefineProgress,
    controlAutoRefine,
    refineWithModel,
    synthesizeGlobalSessions,
    extraPanelAction = null,
    onRefineError = null,
    onDebugProbe = null
  } = config;

  const openToolNames = new Set(extraOpenTools.map((t) => t.name));
  const TOOLS = [
    ...extraOpenTools,
    {
      name: 'outline_panel_get',
      title: 'Whiteboard Panel Get',
      description: `App-only: fetch the outline payload for a bound ${hostLabel} ${entityLabel}.`,
      inputSchema: {
        type: 'object',
        properties: {
          [idField]: { type: 'string' },
          lens: { type: 'string', enum: ['all', 'qa', 'conclusions', 'open'] },
          sync: { type: 'boolean' },
          since: { type: 'number' }
        },
        required: [idField]
      },
      annotations: { readOnlyHint: true },
      _meta: { ui: { visibility: ['app'] } }
    },
    {
      name: 'outline_panel_action',
      title: 'Whiteboard Panel Action',
      description: actionDescription,
      inputSchema: {
        type: 'object',
        properties: {
          action: { type: 'string' },
          [idField]: { type: 'string' },
          ...extraActionProps,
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
      name: listToolName,
      title: listToolTitle,
      description: listToolDescription,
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
      description: `App-only: fetch the read-only global thought chain for ${hostLabel} parallel ${entitiesLabel}.`,
      inputSchema: {
        type: 'object',
        properties: {
          [idField]: { type: 'string' },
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
      description: `App-only: synthesize or clear cross-${entityLabel} global thought chain evolution.`,
      inputSchema: {
        type: 'object',
        properties: {
          action: { type: 'string', enum: ['synthesize', 'clear_synthesis'] },
          [idField]: { type: 'string' },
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
      idField,
      idDescription,
      includeAnnotations: true
    })
  ];

  function extractMetaId(meta) {
    if (!meta || typeof meta !== 'object') return '';
    for (const k of metaKeys) {
      const v = meta[k];
      if (typeof v === 'string' && v.trim()) {
        try {
          return requireId(v);
        } catch {
          // Continue checking
        }
      }
    }
    return '';
  }

  function readEnvId() {
    for (const envKey of envKeys) {
      if (process.env[envKey]) return process.env[envKey];
    }
    return '';
  }

  function resolveOptionalId(args, meta) {
    const raw =
      (args && (args[idField] || args.conversationId)) ||
      extractMetaId(meta) ||
      readEnvId() ||
      '';
    if (!raw) return '';
    try {
      return requireId(raw);
    } catch {
      return '';
    }
  }

  function resolveRequiredId(args, meta) {
    const raw =
      (args && (args[idField] || args.conversationId)) ||
      extractMetaId(meta) ||
      readEnvId() ||
      '';
    try {
      return requireId(raw);
    } catch {
      throw new Error(missingIdError);
    }
  }

  function resolveGlobalContext(args = {}, meta = null) {
    const curId = resolveOptionalId(args, meta);
    let ws = typeof args.workspace === 'string' ? args.workspace.trim() : '';
    if (!ws && curId) {
      try {
        ws = loadSessionReadOnly(curId).workspace || '';
      } catch {}
    }
    return {
      storeDir: getStoreDir(),
      discover: getGlobalDiscover(),
      currentSessionId: curId,
      workspace: ws,
      query: args
    };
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
    if (process.env[noListenEnvVar] === '1') return;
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

  function probe(entry) {
    if (typeof onDebugProbe === 'function') onDebugProbe(entry);
  }

  async function handleRpcRequest(msg) {
    const { id, method, params } = msg || {};

    if (method === 'initialize') {
      const clientVersion = (params && params.protocolVersion) || '2025-11-25';
      probe({
        method,
        paramKeys: params && typeof params === 'object' ? Object.keys(params) : [],
        hasThreadEnv: Boolean(readEnvId())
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
            version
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
              uri: panelResourceUri,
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
      if (uri !== panelResourceUri) {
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
              uri: panelResourceUri,
              mimeType: 'text/html;profile=mcp-app',
              text: readPanelHtml(),
              _meta: {
                ui: {
                  prefersBorder: false,
                  permissions: { clipboardWrite: {} },
                  csp: { connectDomains: [], resourceDomains: [] }
                },
                ...(resourceExtraMeta || {})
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
      probe({
        method,
        toolName,
        argKeys: Object.keys(args),
        metaKeys: meta && typeof meta === 'object' ? Object.keys(meta) : [],
        hasThreadEnv: Boolean(readEnvId())
      });

      try {
        if (openToolNames.has(toolName)) {
          const targetId = resolveOptionalId(args, meta);
          const openView = args.view === 'board' || args.view === 'global' || args.view === 'outline' ? args.view : '';
          const openScope = openView === 'global' && (args.scope === 'all' || args.scope === 'workspace') ? args.scope : '';
          const locInfo = readHostLocaleInfo();
          const hostLocale = locInfo.locale;
          const hostLocaleExplicit = locInfo.explicit;
          const updateInfo = updateChecker.getUpdateInfo();
          const dismissedUpdate = updateInfo ? null : updateChecker.getUpdateInfo({ includeDismissed: true });
          const openMeta = typeof buildOpenMeta === 'function' ? buildOpenMeta(targetId) : undefined;
          if (targetId) {
            const session = syncSession(targetId);
            const outline = {
              ...buildOutlinePayload(session, 'all', { includeMarkdown: false }),
              updateInfo,
              ...(dismissedUpdate ? { dismissedUpdate } : {})
            };
            return {
              jsonrpc: '2.0',
              id,
              result: jsonToolResult(
                {
                  ok: true,
                  ...(includeIdInOpen ? { [idField]: targetId } : {}),
                  conversationId: targetId,
                  hostLocale,
                  hostLocaleExplicit,
                  ...(openView ? { view: openView } : {}),
                  ...(openScope ? { scope: openScope } : {}),
                  outline,
                  [listResultKey]: [],
                  updateInfo,
                  ...(dismissedUpdate ? { dismissedUpdate } : {})
                },
                openReadyText(targetId, outline.stats.totalTurns),
                openMeta
              )
            };
          }
          const recentItems = listRecent(20);
          return {
            jsonrpc: '2.0',
            id,
            result: jsonToolResult(
              {
                ok: true,
                ...(includeIdInOpen ? { [idField]: '' } : {}),
                conversationId: '',
                ...(openView ? { view: openView } : {}),
                ...(openScope ? { scope: openScope } : {}),
                hostLocale,
                hostLocaleExplicit,
                outline: null,
                [listResultKey]: recentItems,
                updateInfo,
                ...(dismissedUpdate ? { dismissedUpdate } : {})
              },
              openEmptyText,
              openMeta
            )
          };
        }

        if (toolName === listToolName) {
          const items = listRecent(args.limit || 20);
          return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, [listResultKey]: items }) };
        }

        if (toolName === 'outline_panel_global_get') {
          return { jsonrpc: '2.0', id, result: jsonToolResult(globalBoard.read(resolveGlobalContext(args, meta))) };
        }

        if (toolName === 'outline_panel_global_action') {
          const payload = await globalBoard.act({
            ...resolveGlobalContext(args, meta),
            synthesize: synthesizeGlobalSessions
          });
          return { jsonrpc: '2.0', id, result: jsonToolResult(payload) };
        }

        if (toolName === 'outline_panel_get') {
          const targetId = resolveRequiredId(args, meta);
          const lens = args.lens || 'all';
          const wantsSync = args.sync === true || args.sync === '1' || args.sync === 'true';
          const session = wantsSync ? syncSession(targetId) : loadSessionReadOnly(targetId);
          const since = Number(args.since);
          const updateInfo = updateChecker.getUpdateInfo();
          const dismissedUpdate = updateInfo ? null : updateChecker.getUpdateInfo({ includeDismissed: true });
          const refineProgress = getRefineProgress(targetId);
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
            ...buildOutlinePayload(session, lens, { includeMarkdown: false }),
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
            const title = writeGlobalBoardTitle(getStoreDir(), scopeKey, args.title);
            globalBoard.invalidate();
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
          if (typeof extraPanelAction === 'function') {
            const extraRes = await extraPanelAction(action, args, { execOpenSafe, jsonToolResult });
            if (extraRes) return { jsonrpc: '2.0', id, result: extraRes };
          }
          const targetId = action === 'rename' && args.targetSessionId
            ? resolveRequiredId({ ...args, [idField]: args.targetSessionId }, meta)
            : resolveRequiredId(args, meta);
          if (action === 'rename') {
            const nodeId = typeof args.nodeId === 'string' && args.nodeId ? args.nodeId : (typeof args.id === 'string' ? args.id : '');
            const payload = nodeId
              ? renameNodeTitle(targetId, nodeId, args.title)
              : renameSessionTitle(targetId, args.title);
            globalBoard.invalidate();
            return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, value: payload }) };
          }
          if (action === 'backfill') {
            return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, value: backfillOutline(targetId) }) };
          }
          if (action === 'mark') {
            if (!args.id || typeof args.id !== 'string') throw new Error('Marking requires a node id.');
            return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, value: updateNodeFlags(targetId, args.id, args) }) };
          }
          if (action === 'regroup') {
            const mappings = Array.isArray(args.mappings) ? args.mappings : [];
            return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, value: regroupOutlineNodes(targetId, mappings) }) };
          }
          if (action === 'clear') {
            const cleared = clearOutlineSession(targetId);
            globalBoard.invalidate();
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
            const applied = refineOutline(targetId, args.topics, opts);
            globalBoard.invalidate();
            return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, value: applied }) };
          }
          if (action === 'auto_refine_control') {
            return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, active: controlAutoRefine(targetId, args.auto?.id, args.cancel) }) };
          }
          if (action === 'refine') {
            try {
              const payload = await refineWithModel(targetId, { forceFull: Boolean(args.forceFull), auto: args.auto });
              globalBoard.invalidate();
              return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, value: payload }) };
            } catch (err) {
              if (typeof onRefineError === 'function') {
                const fallback = onRefineError(targetId, err, args);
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
          resolveId: (a) => resolveRequiredId(a, meta),
          recordTurn: (targetId, a) => recordTurnNode({ ...a, [idField]: targetId }),
          loadSessionForGet: syncSession,
          buildPayload: buildOutlinePayload,
          toMarkdown,
          regroup: regroupOutlineNodes,
          refine: refineOutline,
          clear: clearOutlineSession,
          clearMessage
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

  function startIfMain() {
    const isNoListen = process.env[noListenEnvVar] === '1';
    const isStandalone = process.argv.includes('--standalone');

    if (!isNoListen && isStandalone) {
      const portArgIdx = process.argv.indexOf('--port');
      const port = portArgIdx >= 0 ? Number(process.argv[portArgIdx + 1]) || 0 : 0;
      const server = http.createServer((req, res) => {
        const url = new URL(req.url || '/', 'http://127.0.0.1');
        if (url.pathname === '/' || url.pathname === '/index.html') {
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
          res.end(readPanelHtml());
          return;
        }
        if (url.pathname === standaloneListPath && req.method === 'GET') {
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: true, value: listRecent(20) }));
          return;
        }
        if (url.pathname === '/api/global-outline' && req.method === 'GET') {
          const q = Object.fromEntries(url.searchParams.entries());
          handleRpcRequest({
            jsonrpc: '2.0',
            id: 1,
            method: 'tools/call',
            params: { name: 'outline_panel_global_get', arguments: { ...q, [idField]: q.conversationId || q[idField] || '' } }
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
              params: { name: 'outline_panel_global_action', arguments: { ...body, [idField]: body.conversationId || body[idField] || '' } }
            });
            const payload = (rpc && rpc.result && rpc.result.structuredContent) || { ok: false, error: 'Failed' };
            res.writeHead(rpc && rpc.result && rpc.result.isError ? 400 : 200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify(payload));
          });
          return;
        }
        if (url.pathname === '/api/outline' && req.method === 'GET') {
          const rawId = url.searchParams.get('conversationId') || url.searchParams.get(idField) || '';
          const lens = url.searchParams.get('lens') || 'all';
          try {
            const clean = requireId(rawId);
            const session = syncSession(clean);
            const updateInfo = updateChecker.getUpdateInfo();
            const dismissedUpdate = updateInfo ? null : updateChecker.getUpdateInfo({ includeDismissed: true });
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
              JSON.stringify({
                ok: true,
                value: {
                  ...buildOutlinePayload(session, lens, { includeMarkdown: false }),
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
        console.log(`[${standaloneLabel}] listening on 127.0.0.1:${addr.port}`);
      });
    } else if (!isNoListen) {
      startStdioRpcServer(handleRpcRequest);
    }
  }

  return { TOOLS, handleRpcRequest, startIfMain };
}
