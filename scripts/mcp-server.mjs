#!/usr/bin/env node
import {
  buildOutlinePayload,
  clearOutlineSession,
  loadSession,
  recordTurnNode,
  refineOutline,
  regroupOutlineNodes,
  requireConversationId,
  toMarkdown
} from './store.mjs';

const CONV_ID_DESC =
  'Exact Conversation ID from <user_information> (required to isolate per-conversation outlines).';

const LEVEL2_TOPIC_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    sourceTurns: { type: 'array', items: { type: 'integer' } },
    status: { type: 'string', description: 'Optional todoseq task status (e.g. TODO, DOING, TOREVIEW, WAITING, NEEDOK, DONE, ERRORED, PAUSED, DELEGATED).' },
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
    status: { type: 'string', description: 'Optional todoseq task status (e.g. TODO, DOING, TOREVIEW, WAITING, NEEDOK, DONE, ERRORED, PAUSED, DELEGATED).' },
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
    status: { type: 'string', description: 'Optional todoseq task status (e.g. TODO, DOING, TOREVIEW, WAITING, NEEDOK, DONE, ERRORED, PAUSED, DELEGATED).' },
    question: { type: 'string' },
    conclusion: { type: 'string' },
    openItems: { type: 'array', items: { type: 'string' } },
    children: { type: 'array', items: LEVEL1_TOPIC_SCHEMA }
  },
  required: ['title']
};

function resolveScopedConvId(args) {
  try {
    return requireConversationId((args && args.conversationId) || process.env.ANTIGRAVITY_CONVERSATION_ID);
  } catch {
    throw new Error(
      'conversationId is required (pass Conversation ID from <user_information>) to avoid cross-conversation leakage.'
    );
  }
}

const TOOLS = [
  {
    name: 'outline_record_turn',
    description:
      'Record a turn node in the persistent 3-level Outline Sidebar cognitive map. Each root block is ONE task: start a new root (parentId: null) whenever this turn belongs to a different task than the root\'s, and never attach an unrelated task under an existing root. Use the topic root ID only for later turns continuing that same task. Max 3 levels.',
    inputSchema: {
      type: 'object',
      properties: {
        title: {
          type: 'string',
          description: 'Short title (<= 24 chars). For a new root use a task/goal noun phrase; for a turn inside a task use a verb-first phrase of what it accomplished.'
        },
        parentId: {
          type: 'string',
          description:
            'Omit (or pass empty string) to start a new top-level topic; pass a topic root ID (e.g. "t1") for sibling turns on the same topic; pass a child turn ID only for direct sub-problems (capped at 3 levels).'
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
        status: {
          type: 'string',
          description: 'Optional todoseq task status (e.g. TODO, TODOFORAI, DOING, TOREVIEW, NEEDOK, ERRORED, HITLIMIT, QUEUED, DELEGATED, PAUSED, WAITING, SUSPENDED, DONE, FAILED, CANCELLED).'
        },
        openItems: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional short list of unresolved decisions or open questions (informational only).'
        },
        conversationId: {
          type: 'string',
          description: CONV_ID_DESC
        }
      },
      required: ['title', 'conversationId']
    }
  },
  {
    name: 'outline_get',
    description:
      'Return the current 3-level topic hierarchy and Markdown outline for a single conversation.',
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
          description: CONV_ID_DESC
        }
      },
      required: ['conversationId']
    }
  },
  {
    name: 'outline_export',
    description: 'Export a single conversation cognitive outline as clean Logseq-style indented Markdown.',
    inputSchema: {
      type: 'object',
      properties: {
        lens: {
          type: 'string',
          enum: ['all', 'conclusions', 'open'],
          description: 'Lens to export ("all", "conclusions", or "open").'
        },
        conversationId: {
          type: 'string',
          description: CONV_ID_DESC
        }
      },
      required: ['conversationId']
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
              parentId: {
                type: 'string',
                description: 'Omit or pass empty string to promote node to a top-level root.'
              }
            },
            required: ['id']
          }
        },
        conversationId: {
          type: 'string',
          description: CONV_ID_DESC
        }
      },
      required: ['mappings', 'conversationId']
    }
  },
  {
    name: 'outline_refine_apply',
    description:
      'Replace the current conversation outline with a refined 3-level topic tree ({ topics: [{ title, question?, conclusion?, openItems?, children? }] }), preserving pinned/importance marks.',
    inputSchema: {
      type: 'object',
      properties: {
        conversationId: {
          type: 'string',
          description: CONV_ID_DESC
        },
        topics: {
          type: 'array',
          description: 'Top-level topic objects, nested up to 3 levels total.',
          items: TOPIC_ITEM_SCHEMA
        }
      },
      required: ['topics', 'conversationId']
    }
  },
  {
    name: 'outline_clear',
    description: 'Clear an outline only after the user confirms.',
    inputSchema: {
      type: 'object',
      properties: {
        conversationId: {
          type: 'string',
          description: CONV_ID_DESC
        },
        confirm: {
          type: 'boolean',
          description: 'Must be true to confirm clearing the outline.'
        }
      },
      required: ['conversationId', 'confirm']
    }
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
          tools: { listChanged: false }
        },
        serverInfo: {
          name: 'outline-sidebar',
          version: '1.3.1'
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

  if (method === 'tools/call') {
    const toolName = params && params.name;
    const args = (params && params.arguments) || {};

    try {
      if (toolName === 'outline_record_turn') {
        const convId = resolveScopedConvId(args);
        const payload = recordTurnNode({ ...args, conversationId: convId });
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
        const convId = resolveScopedConvId(args);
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
        const convId = resolveScopedConvId(args);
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
        const convId = resolveScopedConvId(args);
        const payload = regroupOutlineNodes(convId, args.mappings || []);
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

      if (toolName === 'outline_refine_apply') {
        const convId = resolveScopedConvId(args);
        const payload = refineOutline(convId, args.topics);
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
        const convId = resolveScopedConvId(args);
        if (args.confirm !== true) {
          throw new Error('Clearing requires confirm: true.');
        }
        const payload = clearOutlineSession(convId);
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
