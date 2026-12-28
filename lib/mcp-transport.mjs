import { EDGE_TYPES, PHASE_KEYS, STEP_KIND_KEYS } from './board-core.mjs';

const LEVEL2_TOPIC_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    sourceTurns: { type: 'array', items: { type: 'integer' } },
    status: {
      type: 'string',
      description: 'Optional task status (TODO, DOING, PAUSED, TOREVIEW, NEEDOK, ERRORED, DONE, CANCELLED).'
    },
    question: { type: 'string' },
    conclusion: { type: 'string' },
    openItems: { type: 'array', items: { type: 'string' } },
    stepKind: { type: 'string', enum: ['', ...STEP_KIND_KEYS] },
    why: { type: 'string' }
  },
  required: ['title']
};

const LEVEL1_TOPIC_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    sourceTurns: { type: 'array', items: { type: 'integer' } },
    status: {
      type: 'string',
      description: 'Optional task status (TODO, DOING, PAUSED, TOREVIEW, NEEDOK, ERRORED, DONE, CANCELLED).'
    },
    question: { type: 'string' },
    conclusion: { type: 'string' },
    openItems: { type: 'array', items: { type: 'string' } },
    stepKind: { type: 'string', enum: ['', ...STEP_KIND_KEYS] },
    why: { type: 'string' },
    children: { type: 'array', items: LEVEL2_TOPIC_SCHEMA }
  },
  required: ['title']
};

export const TOPIC_ITEM_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    sourceTurns: { type: 'array', items: { type: 'integer' } },
    status: {
      type: 'string',
      description: 'Optional task status (TODO, DOING, PAUSED, TOREVIEW, NEEDOK, ERRORED, DONE, CANCELLED).'
    },
    question: { type: 'string' },
    conclusion: { type: 'string' },
    openItems: { type: 'array', items: { type: 'string' } },
    phase: { type: 'string', enum: ['', ...PHASE_KEYS] },
    blockSummary: { type: 'string' },
    children: { type: 'array', items: LEVEL1_TOPIC_SCHEMA }
  },
  required: ['title']
};

const FLOW_PARAM_SCHEMA = {
  type: 'object',
  properties: {
    goal: { type: 'string' },
    summary: { type: 'string' },
    edges: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          fromTurn: { type: 'integer' },
          toTurn: { type: 'integer' },
          type: { type: 'string', enum: EDGE_TYPES },
          label: { type: 'string' }
        },
        required: ['fromTurn', 'toTurn', 'type']
      }
    },
    pivots: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          turn: { type: 'integer' },
          from: { type: 'string' },
          to: { type: 'string' },
          reason: { type: 'string' }
        },
        required: ['turn']
      }
    }
  }
};

/**
 * Build the 6 standard Outline Sidebar MCP tools with explicit 3-level scalar schemas
 * (compatible with Gemini tool compilers and Codex MCP Apps).
 */
export function buildCoreOutlineTools({
  idField = 'conversationId',
  idDescription = '',
  includeAnnotations = false
} = {}) {
  const ro = includeAnnotations ? { annotations: { readOnlyHint: true } } : {};
  return [
    {
      name: 'outline_record_turn',
      description:
        'Record a turn node in the persistent 3-level Outline Sidebar cognitive map. Each root block is ONE task: start a new root (parentId: null) whenever this turn belongs to a different task than the root\'s, and never attach an unrelated task under an existing root. Max 3 levels.',
      inputSchema: {
        type: 'object',
        properties: {
          title: {
            type: 'string',
            description: 'Short title (<= 24 chars).'
          },
          parentId: {
            type: 'string',
            description: 'Omit or empty string for a new top-level topic; pass a topic root ID for sibling turns on the same topic.'
          },
          kind: {
            type: 'string',
            enum: ['turn', 'subagent', 'fork'],
            description: 'Node category (defaults to "turn").'
          },
          question: { type: 'string' },
          conclusion: { type: 'string' },
          status: {
            type: 'string',
            description: 'Optional task status (TODO, DOING, PAUSED, TOREVIEW, NEEDOK, ERRORED, DONE, CANCELLED).'
          },
          openItems: { type: 'array', items: { type: 'string' } },
          [idField]: { type: 'string', description: idDescription }
        },
        required: ['title', idField]
      }
    },
    {
      name: 'outline_get',
      description: 'Return the current 3-level topic hierarchy and Markdown outline for a single session.',
      inputSchema: {
        type: 'object',
        properties: {
          lens: { type: 'string', enum: ['all', 'qa', 'conclusions', 'open'] },
          [idField]: { type: 'string', description: idDescription }
        },
        required: [idField]
      },
      ...ro
    },
    {
      name: 'outline_export',
      description: 'Export a single session cognitive outline as clean Logseq-style indented Markdown.',
      inputSchema: {
        type: 'object',
        properties: {
          lens: { type: 'string', enum: ['all', 'qa', 'conclusions', 'open'] },
          [idField]: { type: 'string', description: idDescription }
        },
        required: [idField]
      },
      ...ro
    },
    {
      name: 'outline_regroup',
      description: 'Re-parent existing outline nodes into cleaner 3-level topic roots (/outline regroup).',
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
          [idField]: { type: 'string', description: idDescription }
        },
        required: ['mappings', idField]
      }
    },
    {
      name: 'outline_refine_apply',
      description:
        'Replace the current session outline with a refined 3-level topic tree, preserving pinned/importance marks.',
      inputSchema: {
        type: 'object',
        properties: {
          [idField]: { type: 'string', description: idDescription },
          sessionTitle: {
            type: 'string',
            description: 'Optional concise overall title for the conversation (<= 20 chars, same language).'
          },
          topics: { type: 'array', items: TOPIC_ITEM_SCHEMA },
          flow: FLOW_PARAM_SCHEMA
        },
        required: ['topics', idField]
      }
    },
    {
      name: 'outline_clear',
      description: 'Clear an outline only after the user confirms (confirm: true).',
      inputSchema: {
        type: 'object',
        properties: {
          [idField]: { type: 'string', description: idDescription },
          confirm: { type: 'boolean', description: 'Must be true to confirm clearing the outline.' }
        },
        required: [idField, 'confirm']
      }
    }
  ];
}

/**
 * Shared JSON-RPC dispatcher for the 6 core outline tools.
 * Returns `null` when `toolName` is not one of the 6 core tools.
 */
export function dispatchCoreOutlineTool(id, toolName, args, ctx) {
  if (toolName === 'outline_record_turn') {
    const scopedId = ctx.resolveId(args);
    const payload = ctx.recordTurn(scopedId, args);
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
    const scopedId = ctx.resolveId(args);
    const session = ctx.loadSessionForGet(scopedId);
    const payload = ctx.buildPayload(session, args.lens || 'all');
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
    const scopedId = ctx.resolveId(args);
    const session = ctx.loadSessionForGet(scopedId);
    const md = ctx.toMarkdown(session, args.lens || 'all');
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
    const scopedId = ctx.resolveId(args);
    const payload = ctx.regroup(scopedId, args.mappings || []);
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
    const scopedId = ctx.resolveId(args);
    const opts = {};
    if (typeof args.sessionTitle === 'string' && args.sessionTitle.trim()) {
      opts.sessionTitle = args.sessionTitle.trim();
    }
    if (Object.prototype.hasOwnProperty.call(args, 'flow')) {
      opts.flow = args.flow;
    }
    const payload = ctx.refine(scopedId, args.topics, opts);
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
    const scopedId = ctx.resolveId(args);
    if (args.confirm !== true) {
      throw new Error('Clearing requires confirm: true.');
    }
    const payload = ctx.clear(scopedId);
    return {
      jsonrpc: '2.0',
      id,
      result: {
        content: [{ type: 'text', text: ctx.clearMessage || 'Outline cleared for current session.' }],
        structuredContent: payload,
        isError: false
      }
    };
  }

  return null;
}

/**
 * Dual-framing stdio JSON-RPC server (supports NDJSON & Content-Length + batch requests)
 * with clean EOF/SIGTERM/SIGINT shutdown so hosts never leak orphan Node processes.
 */
export function startStdioRpcServer(handleRequest) {
  let wireMode = null; // 'ndjson' | 'content-length'
  let buffer = Buffer.alloc(0);
  let inFlight = 0;
  let stdinEnded = false;
  let exitScheduled = false;

  function maybeExit() {
    if (!stdinEnded) return;
    if (inFlight === 0) {
      process.exit(0);
    }
    if (!exitScheduled) {
      exitScheduled = true;
      const timer = setTimeout(() => process.exit(0), 2000);
      if (timer && typeof timer.unref === 'function') timer.unref();
    }
  }

  function sendResponse(obj, onDone) {
    if (!obj) {
      if (onDone) onDone();
      return;
    }
    const json = JSON.stringify(obj);
    const payload =
      wireMode === 'content-length'
        ? `Content-Length: ${Buffer.byteLength(json, 'utf8')}\r\n\r\n${json}`
        : `${json}\n`;
    process.stdout.write(payload, () => {
      if (onDone) onDone();
    });
  }

  function finishOne(reply) {
    const done = () => {
      inFlight = Math.max(0, inFlight - 1);
      maybeExit();
    };
    if (reply) sendResponse(reply, done);
    else done();
  }

  function dispatchJson(rawJson) {
    let msg;
    inFlight += 1;
    try {
      msg = JSON.parse(rawJson);
    } catch (err) {
      finishOne({
        jsonrpc: '2.0',
        id: null,
        error: { code: -32700, message: `Parse error: ${err.message}` }
      });
      return;
    }

    if (Array.isArray(msg)) {
      Promise.all(msg.map((item) => handleRequest(item)))
        .then((replies) => {
          const filtered = replies.filter(Boolean);
          finishOne(filtered.length > 0 ? filtered : null);
        })
        .catch((err) => {
          finishOne({
            jsonrpc: '2.0',
            id: null,
            error: { code: -32603, message: String((err && err.message) || err) }
          });
        });
    } else {
      Promise.resolve(handleRequest(msg))
        .then((reply) => {
          finishOne(reply || null);
        })
        .catch((err) => {
          if (msg && msg.id !== undefined && msg.id !== null) {
            finishOne({
              jsonrpc: '2.0',
              id: msg.id,
              error: { code: -32603, message: String((err && err.message) || err) }
            });
          } else {
            finishOne(null);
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

  process.stdin.on('data', (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    processBuffer();
  });
  const onEnd = () => {
    stdinEnded = true;
    maybeExit();
  };
  process.stdin.on('end', onEnd);
  process.stdin.on('close', onEnd);
  process.on('SIGTERM', () => process.exit(0));
  process.on('SIGINT', () => process.exit(0));
}
