#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildOutlinePayload,
  clearOutlineSession,
  loadSession,
  recordTurnNode,
  regroupOutlineNodes,
  resolveActiveConversationId,
  toMarkdown
} from './store.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UI_URI = 'ui://outline-sidebar/panel.html';
const UI_HTML_PATH = path.join(__dirname, 'ui', 'panel.html');

const UI_TOOL_META = {
  ui: {
    resourceUri: UI_URI,
    visibility: ['model', 'app']
  },
  'com.google.antigravity/ui': {
    entrypoints: [
      {
        type: 'aux_pane',
        title: 'Outline'
      }
    ]
  }
};

const TOOLS = [
  {
    name: 'outline_record_turn',
    description:
      'Record or update a turn node in the persistent Outline Sidebar directory (aux_pane). Call once at the end of substantive turns to keep the 3-level topic cognitive map up to date.',
    inputSchema: {
      type: 'object',
      properties: {
        title: {
          type: 'string',
          description: 'Verb-first short title of what this turn accomplished or explored (<= 24 chars).'
        },
        parentId: {
          type: ['string', 'null'],
          description:
            'null to start a new top-level topic; topic root ID (e.g. "t1") for sibling turns on the same topic; child turn ID only for direct sub-problems (capped at 3 levels).'
        },
        kind: {
          type: 'string',
          enum: ['turn', 'subagent', 'fork'],
          description: 'Node category (defaults to "turn", or "subagent" when summarizing delegated subagent work).'
        },
        question: {
          type: 'string',
          description: 'Optional concise question ending with ? / ？ if the user asked an analytical question.'
        },
        conclusion: {
          type: 'string',
          description: 'Optional one-sentence settled decision, answer, or finding established in this turn.'
        },
        openItems: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional short list of unresolved decisions or open questions (informational only).'
        },
        conversationId: {
          type: 'string',
          description: 'Optional explicit conversation ID (auto-detected from active workspace session if omitted).'
        }
      },
      required: ['title']
    },
    _meta: UI_TOOL_META
  },
  {
    name: 'outline_get',
    description:
      'Open or refresh the Outline Sidebar cognitive map in the side panel (aux_pane) and return the current 3-level topic hierarchy.',
    inputSchema: {
      type: 'object',
      properties: {
        lens: {
          type: 'string',
          enum: ['all', 'conclusions', 'open'],
          description: 'Optional lens filter ("all", "conclusions", or "open").'
        },
        conversationId: {
          type: 'string',
          description: 'Optional conversation ID.'
        }
      }
    },
    _meta: UI_TOOL_META
  },
  {
    name: 'outline_export',
    description: 'Export the current session cognitive outline as clean Logseq-style indented Markdown.',
    inputSchema: {
      type: 'object',
      properties: {
        lens: {
          type: 'string',
          enum: ['all', 'conclusions', 'open'],
          description: 'Lens to export ("all", "conclusions", or "open").'
        },
        conversationId: {
          type: 'string'
        }
      }
    }
  },
  {
    name: 'outline_regroup',
    description: 'Re-parent existing outline nodes into cleaner 3-level topic roots (/outline regroup).',
    inputSchema: {
      type: 'object',
      properties: {
        mappings: {
          type: 'array',
          description: 'List of { id, parentId } re-parenting pairs.',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              parentId: { type: ['string', 'null'] }
            },
            required: ['id']
          }
        },
        conversationId: {
          type: 'string'
        }
      },
      required: ['mappings']
    },
    _meta: UI_TOOL_META
  },
  {
    name: 'outline_clear',
    description: 'Clear all outline nodes for the current conversation when explicitly requested by the user.',
    inputSchema: {
      type: 'object',
      properties: {
        conversationId: {
          type: 'string'
        }
      }
    },
    _meta: UI_TOOL_META
  }
];

function handleRpcRequest(msg) {
  const { id, method, params } = msg;

  if (method === 'initialize') {
    const clientVersion = (params && params.protocolVersion) || '2025-06-18';
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: clientVersion,
        capabilities: {
          tools: { listChanged: false },
          resources: { listChanged: false },
          extensions: {
            'io.modelcontextprotocol/ui': {}
          }
        },
        serverInfo: {
          name: 'outline-sidebar',
          version: '1.1.0'
        }
      }
    };
  }

  if (method === 'ping') {
    return { jsonrpc: '2.0', id, result: {} };
  }

  if (method === 'tools/list') {
    return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
  }

  if (method === 'resources/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        resources: [
          {
            uri: UI_URI,
            name: 'Outline Sidebar Panel',
            description: 'Lightweight 3-level topic directory and context resume view for Antigravity side panel.',
            mimeType: 'text/html;profile=mcp-app'
          }
        ]
      }
    };
  }

  if (method === 'resources/read') {
    const uri = params && params.uri;
    if (uri !== UI_URI) {
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32602, message: `Unknown resource URI: ${uri}` }
      };
    }
    const html = fs.readFileSync(UI_HTML_PATH, 'utf8');
    return {
      jsonrpc: '2.0',
      id,
      result: {
        contents: [
          {
            uri: UI_URI,
            mimeType: 'text/html;profile=mcp-app',
            text: html,
            _meta: {
              ui: {
                csp: {
                  connectDomains: [],
                  resourceDomains: []
                }
              }
            }
          }
        ]
      }
    };
  }

  if (method === 'tools/call') {
    const toolName = params && params.name;
    const args = (params && params.arguments) || {};

    try {
      if (toolName === 'outline_record_turn') {
        const payload = recordTurnNode(args);
        const latest = payload.nodes[payload.nodes.length - 1];
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: `Recorded [${latest.id}] ${latest.title} (${payload.stats.totalTurns} turns, ${payload.stats.topicsCount} topics).`
              }
            ],
            structuredContent: payload,
            isError: false
          }
        };
      }

      if (toolName === 'outline_get') {
        const convId = resolveActiveConversationId(args.conversationId, process.cwd());
        const session = loadSession(convId);
        const payload = buildOutlinePayload(session, args.lens || 'all');
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: payload.markdown }],
            structuredContent: payload,
            isError: false
          }
        };
      }

      if (toolName === 'outline_export') {
        const convId = resolveActiveConversationId(args.conversationId, process.cwd());
        const session = loadSession(convId);
        const md = toMarkdown(session, args.lens || 'all');
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: md }],
            isError: false
          }
        };
      }

      if (toolName === 'outline_regroup') {
        const payload = regroupOutlineNodes(args.conversationId, args.mappings || []);
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: payload.markdown }],
            structuredContent: payload,
            isError: false
          }
        };
      }

      if (toolName === 'outline_clear') {
        const payload = clearOutlineSession(args.conversationId);
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: 'Outline cleared for current conversation.' }],
            structuredContent: payload,
            isError: false
          }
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

  // Notifications (no id) require no response
  if (id === undefined || id === null) {
    return null;
  }

  return {
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${method}` }
  };
}

/**
 * Dual-framing stdio reader: transparently supports both MCP standard
 * newline-delimited JSON (NDJSON) and Content-Length header framing.
 */
let wireMode = null; // 'ndjson' | 'content-length'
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

function dispatchJson(rawJson) {
  try {
    const msg = JSON.parse(rawJson);
    if (Array.isArray(msg)) {
      const replies = msg.map(handleRpcRequest).filter(Boolean);
      if (replies.length > 0) sendResponse(replies);
    } else {
      const reply = handleRpcRequest(msg);
      if (reply) sendResponse(reply);
    }
  } catch (err) {
    sendResponse({
      jsonrpc: '2.0',
      id: null,
      error: { code: -32700, message: `Parse error: ${err.message}` }
    });
  }
}

process.stdin.on('data', (chunk) => {
  buffer = Buffer.concat([buffer, chunk]);
  processBuffer();
});
