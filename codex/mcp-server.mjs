#!/usr/bin/env node
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listRecentCodexThreads, readCodexHostLocale } from './codex-db.mjs';
import { refineCodexSessionWithLightweightModel } from './codex-refine-llm.mjs';
import {
  backfillCodexOutline,
  buildCodexOutlinePayload,
  clearCodexOutlineSession,
  getCodexStoreDir,
  loadCodexSession,
  recordCodexTurnNode,
  refineCodexOutline,
  regroupCodexOutlineNodes,
  requireThreadId,
  syncCodexSession,
  toMarkdown,
  updateCodexNodeFlags
} from './codex-store.mjs';

export const VERSION = '1.0.0';
export const PANEL_RESOURCE_URI = 'ui://outline-sidebar/panel-v1';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const SIDECAR_DIR = path.join(REPO_ROOT, 'sidecars', 'outline_pane');
const ASSET_PATHS = {
  html: path.join(SIDECAR_DIR, 'index.html'),
  styles: path.join(SIDECAR_DIR, 'styles.css'),
  icons: path.join(SIDECAR_DIR, 'icons.js'),
  app: path.join(SIDECAR_DIR, 'app.js'),
  shim: path.join(__dirname, 'mcp-app-shim.js')
};
const assetCache = { sig: '', html: '' };

const SAFE_TARGET_ID_RE = /^[a-zA-Z0-9_-]{8,96}$/;
const THREAD_ID_DESC =
  'Exact Codex threadId / session_id (required to isolate per-thread outlines).';

const LEVEL2_TOPIC_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    sourceTurns: { type: 'array', items: { type: 'integer' } },
    status: { type: 'string' },
    question: { type: 'string' },
    conclusion: { type: 'string' },
    openItems: { type: 'array', items: { type: 'string' } }
  },
  required: ['title']
};

const LEVEL1_TOPIC_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    sourceTurns: { type: 'array', items: { type: 'integer' } },
    status: { type: 'string' },
    question: { type: 'string' },
    conclusion: { type: 'string' },
    openItems: { type: 'array', items: { type: 'string' } },
    children: { type: 'array', items: LEVEL2_TOPIC_SCHEMA }
  },
  required: ['title']
};

const TOPIC_ITEM_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    sourceTurns: { type: 'array', items: { type: 'integer' } },
    status: { type: 'string' },
    question: { type: 'string' },
    conclusion: { type: 'string' },
    openItems: { type: 'array', items: { type: 'string' } },
    children: { type: 'array', items: LEVEL1_TOPIC_SCHEMA }
  },
  required: ['title']
};

export const TOOLS = [
  {
    name: 'outline_panel',
    title: 'Outline',
    description: 'Open the per-thread Outline Sidebar panel beside the active conversation.',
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
    title: 'Outline',
    description:
      'Open the Outline Sidebar panel bound to the exact Codex threadId. Use on /outline or once on the first substantive reply when threadId is provided by SessionStart.',
    inputSchema: {
      type: 'object',
      properties: {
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
    title: 'Outline Panel Get',
    description: 'App-only: fetch the outline payload for a bound Codex thread.',
    inputSchema: {
      type: 'object',
      properties: {
        threadId: { type: 'string' },
        lens: { type: 'string', enum: ['all', 'conclusions', 'open'] },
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
    title: 'Outline Panel Action',
    description: 'App-only: perform an outline mutation (backfill/mark/regroup/clear/refine/open_file/open_thread).',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string' },
        threadId: { type: 'string' },
        targetThreadId: { type: 'string' },
        path: { type: 'string' },
        id: { type: 'string' },
        pinned: { type: 'boolean' },
        importance: { type: 'integer' },
        status: { type: 'string' },
        mappings: { type: 'array' },
        topics: { type: 'array' }
      },
      required: ['action', 'threadId']
    },
    _meta: { ui: { visibility: ['app'] } }
  },
  {
    name: 'outline_panel_list_threads',
    title: 'Outline Panel List Threads',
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
    name: 'outline_record_turn',
    description:
      'Record a turn node in the persistent 3-level Outline Sidebar cognitive map for a specific Codex thread.',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Short title (<= 24 chars).' },
        parentId: { type: 'string', description: 'Omit or empty string for root topic; pass topic root ID for sibling turn.' },
        kind: { type: 'string', enum: ['turn', 'subagent', 'fork'] },
        question: { type: 'string' },
        conclusion: { type: 'string' },
        status: { type: 'string' },
        openItems: { type: 'array', items: { type: 'string' } },
        threadId: { type: 'string', description: THREAD_ID_DESC }
      },
      required: ['title', 'threadId']
    }
  },
  {
    name: 'outline_get',
    description: 'Return the current 3-level topic hierarchy and Markdown outline for a single Codex thread.',
    inputSchema: {
      type: 'object',
      properties: {
        lens: { type: 'string', enum: ['all', 'conclusions', 'open'] },
        threadId: { type: 'string', description: THREAD_ID_DESC }
      },
      required: ['threadId']
    },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'outline_export',
    description: 'Export a single Codex thread cognitive outline as clean Logseq-style indented Markdown.',
    inputSchema: {
      type: 'object',
      properties: {
        lens: { type: 'string', enum: ['all', 'conclusions', 'open'] },
        threadId: { type: 'string', description: THREAD_ID_DESC }
      },
      required: ['threadId']
    },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'outline_regroup',
    description: 'Re-parent existing outline nodes into cleaner 3-level topic roots.',
    inputSchema: {
      type: 'object',
      properties: {
        mappings: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              parentId: { type: 'string' }
            },
            required: ['id']
          }
        },
        threadId: { type: 'string', description: THREAD_ID_DESC }
      },
      required: ['mappings', 'threadId']
    }
  },
  {
    name: 'outline_refine_apply',
    description:
      'Replace the current thread outline with a refined 3-level topic tree, preserving pinned/importance marks.',
    inputSchema: {
      type: 'object',
      properties: {
        threadId: { type: 'string', description: THREAD_ID_DESC },
        topics: { type: 'array', items: TOPIC_ITEM_SCHEMA }
      },
      required: ['topics', 'threadId']
    }
  },
  {
    name: 'outline_clear',
    description: 'Clear an outline only after the user confirms (confirm: true).',
    inputSchema: {
      type: 'object',
      properties: {
        threadId: { type: 'string', description: THREAD_ID_DESC },
        confirm: { type: 'boolean', description: 'Must be true to confirm clearing the outline.' }
      },
      required: ['threadId', 'confirm']
    }
  }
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
  const icons = fs.readFileSync(ASSET_PATHS.icons, 'utf8');
  const app = fs.readFileSync(ASSET_PATHS.app, 'utf8');
  const shim = fs.readFileSync(ASSET_PATHS.shim, 'utf8');
  const assembled = tpl
    .replace('<script src="/preload.js"></script>', () => `<script>\n${shim}\n</script>`)
    .replace('/* __OUTLINE_STYLES__ */', () => styles)
    .replace('/* __OUTLINE_ICONS__ */', () => icons)
    .replace('/* __OUTLINE_APP__ */', () => app);
  assetCache.sig = sig;
  assetCache.html = assembled;
  return assembled;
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
            title: 'Outline Sidebar',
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
        const hostLocale = readCodexHostLocale();
        if (tid) {
          const session = syncCodexSession(tid);
          const outline = buildCodexOutlinePayload(session, 'all', { includeMarkdown: false });
          return {
            jsonrpc: '2.0',
            id,
            result: jsonToolResult(
              { ok: true, conversationId: tid, hostLocale, outline, threads: [] },
              `Outline panel ready for thread ${tid} (${outline.stats.totalTurns} turns).`
            )
          };
        }
        const threads = listRecentCodexThreads(20);
        return {
          jsonrpc: '2.0',
          id,
          result: jsonToolResult(
            { ok: true, conversationId: '', hostLocale, outline: null, threads },
            'Outline panel opened. Select a Codex thread inside the panel to bind it.'
          )
        };
      }

      if (toolName === 'outline_panel_list_threads') {
        const threads = listRecentCodexThreads(args.limit || 20);
        return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, threads }) };
      }

      if (toolName === 'outline_panel_get') {
        const tid = resolveRequiredThreadId(args, meta);
        const lens = args.lens || 'all';
        const wantsSync = args.sync === true || args.sync === '1' || args.sync === 'true';
        const session = wantsSync ? syncCodexSession(tid) : loadCodexSession(tid);
        const since = Number(args.since);
        if (Number.isFinite(since) && since > 0 && since === session.updatedAt) {
          return {
            jsonrpc: '2.0',
            id,
            result: jsonToolResult({ ok: true, unchanged: true, updatedAt: session.updatedAt })
          };
        }
        const value = buildCodexOutlinePayload(session, lens, { includeMarkdown: false });
        return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, value }) };
      }

      if (toolName === 'outline_panel_action') {
        const action = String(args.action || '');
        if (action === 'open_thread') {
          const targetId = String(args.targetThreadId || '').trim();
          if (!SAFE_TARGET_ID_RE.test(targetId)) {
            throw new Error('Invalid targetThreadId.');
          }
          execOpenSafe(`codex://threads/${targetId}`);
          return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, value: { opened: targetId } }) };
        }
        const tid = resolveRequiredThreadId(args, meta);
        if (action === 'open_file') {
          const fp = String(args.path || '').trim();
          if (!fp || !path.isAbsolute(fp) || !fs.existsSync(fp)) {
            throw new Error('File does not exist or path is not absolute.');
          }
          execOpenSafe(fp);
          return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, value: { opened: fp } }) };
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
          return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, value: clearCodexOutlineSession(tid) }) };
        }
        if (action === 'refine_apply') {
          return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, value: refineCodexOutline(tid, args.topics) }) };
        }
        if (action === 'refine') {
          const payload = await refineCodexSessionWithLightweightModel(tid);
          return { jsonrpc: '2.0', id, result: jsonToolResult({ ok: true, value: payload }) };
        }
        throw new Error(`Unknown action: ${action}`);
      }

      if (toolName === 'outline_record_turn') {
        const tid = resolveRequiredThreadId(args, meta);
        const payload = recordCodexTurnNode({ ...args, threadId: tid });
        const latest = payload.nodes[payload.nodes.length - 1];
        return {
          jsonrpc: '2.0',
          id,
          result: jsonToolResult(
            payload,
            `Recorded [${latest.id}] ${latest.title} (${payload.stats.totalTurns} turns, ${payload.stats.topicsCount} topics).`
          )
        };
      }

      if (toolName === 'outline_get') {
        const tid = resolveRequiredThreadId(args, meta);
        const session = syncCodexSession(tid);
        const payload = buildCodexOutlinePayload(session, args.lens || 'all');
        return { jsonrpc: '2.0', id, result: jsonToolResult(payload, payload.markdown) };
      }

      if (toolName === 'outline_export') {
        const tid = resolveRequiredThreadId(args, meta);
        const session = syncCodexSession(tid);
        const md = toMarkdown(session, args.lens || 'all');
        return {
          jsonrpc: '2.0',
          id,
          result: { content: [{ type: 'text', text: md }], isError: false }
        };
      }

      if (toolName === 'outline_regroup') {
        const tid = resolveRequiredThreadId(args, meta);
        const payload = regroupCodexOutlineNodes(tid, args.mappings || []);
        return { jsonrpc: '2.0', id, result: jsonToolResult(payload, payload.markdown) };
      }

      if (toolName === 'outline_refine_apply') {
        const tid = resolveRequiredThreadId(args, meta);
        const payload = refineCodexOutline(tid, args.topics);
        return { jsonrpc: '2.0', id, result: jsonToolResult(payload, payload.markdown) };
      }

      if (toolName === 'outline_clear') {
        const tid = resolveRequiredThreadId(args, meta);
        if (args.confirm !== true) throw new Error('Clearing requires confirm: true.');
        const payload = clearCodexOutlineSession(tid);
        return {
          jsonrpc: '2.0',
          id,
          result: jsonToolResult(payload, 'Outline cleared for current Codex thread.')
        };
      }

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

let wireMode = null;
let buffer = Buffer.alloc(0);

function sendResponse(obj) {
  if (!obj) return;
  const json = JSON.stringify(obj);
  if (wireMode === 'content-length') {
    const byteLen = Buffer.byteLength(json, 'utf8');
    process.stdout.write(`Content-Length: ${byteLen}\r\n\r\n${json}`);
  } else {
    process.stdout.write(`${json}\n`);
  }
}

function dispatchJson(rawJson) {
  let msg;
  try {
    msg = JSON.parse(rawJson);
  } catch (err) {
    sendResponse({
      jsonrpc: '2.0',
      id: null,
      error: { code: -32700, message: `Parse error: ${err.message}` }
    });
    return;
  }

  if (Array.isArray(msg)) {
    Promise.all(msg.map((item) => handleRpcRequest(item)))
      .then((replies) => {
        const filtered = replies.filter(Boolean);
        if (filtered.length > 0) sendResponse(filtered);
      })
      .catch((err) => {
        sendResponse({
          jsonrpc: '2.0',
          id: null,
          error: { code: -32603, message: String((err && err.message) || err) }
        });
      });
  } else {
    Promise.resolve(handleRpcRequest(msg))
      .then((reply) => {
        if (reply) sendResponse(reply);
      })
      .catch((err) => {
        if (msg && msg.id !== undefined && msg.id !== null) {
          sendResponse({
            jsonrpc: '2.0',
            id: msg.id,
            error: { code: -32603, message: String((err && err.message) || err) }
          });
        }
      });
  }
}

function processBuffer() {
  while (buffer.length > 0) {
    if (!wireMode) {
      const preview = buffer.subarray(0, Math.min(buffer.length, 32)).toString('utf8').trimStart();
      if (!preview) return;
      wireMode = /^Content-Length:/i.test(preview) ? 'content-length' : 'ndjson';
    }
    if (wireMode === 'content-length') {
      const sepIdx = buffer.indexOf('\r\n\r\n');
      const altSepIdx = sepIdx === -1 ? buffer.indexOf('\n\n') : -1;
      const headerEnd = sepIdx !== -1 ? sepIdx : altSepIdx;
      const sepLen = sepIdx !== -1 ? 4 : 2;
      if (headerEnd === -1) return;

      const headerStr = buffer.subarray(0, headerEnd).toString('utf8');
      const match = headerStr.match(/Content-Length:\s*(\d+)/i);
      if (!match) {
        buffer = buffer.subarray(headerEnd + sepLen);
        continue;
      }
      const len = parseInt(match[1], 10);
      const totalNeeded = headerEnd + sepLen + len;
      if (buffer.length < totalNeeded) return;

      const bodyStr = buffer.subarray(headerEnd + sepLen, totalNeeded).toString('utf8');
      buffer = buffer.subarray(totalNeeded);
      dispatchJson(bodyStr);
    } else {
      const nlIdx = buffer.indexOf('\n');
      if (nlIdx === -1) return;
      const line = buffer.subarray(0, nlIdx).toString('utf8').trim();
      buffer = buffer.subarray(nlIdx + 1);
      if (line) dispatchJson(line);
    }
  }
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
    if (url.pathname === '/api/outline' && req.method === 'GET') {
      const tid = url.searchParams.get('conversationId') || url.searchParams.get('threadId') || '';
      const lens = url.searchParams.get('lens') || 'all';
      try {
        const clean = requireThreadId(tid);
        const session = syncCodexSession(clean);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, value: buildCodexOutlinePayload(session, lens, { includeMarkdown: false }) }));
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
  process.stdin.on('data', (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    processBuffer();
  });
  process.stdin.on('end', () => process.exit(0));
  process.stdin.on('close', () => process.exit(0));
  process.on('SIGTERM', () => process.exit(0));
  process.on('SIGINT', () => process.exit(0));
}
