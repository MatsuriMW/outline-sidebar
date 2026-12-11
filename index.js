import {
  buildOutlinePayload,
  clearOutlineSession,
  loadSession,
  markActiveSession,
  observeDshToolResult,
  recordTurnNode,
  regroupOutlineNodes,
  resolveSessionId,
  toMarkdown
} from './lib/store.js';

export const name = 'dsh-plugin-outline-sidebar';

// IMPORTANT (Cordis 4 invariant): `inject` MUST be a plain string array.
// Optional services (`commands`, `webServer`) are soft-resolved via `ctx.inject` / `ctx.get`
// so fiber activation succeeds across Web, Desktop, TUI, and headless profiles.
export const inject = ['tools'];

function buildToolSpec(spec) {
  return {
    name: spec.name,
    description: spec.description,
    parameters: spec.parameters,
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: String(value ?? '') }]
    },
    execute: spec.execute
  };
}

async function resolveDefineTool() {
  try {
    const mod = await import('@deepseek-ai/dsh-tools');
    if (mod && typeof mod.defineTool === 'function') {
      return mod.defineTool;
    }
  } catch {
    // Fallback for unit-test / standalone Cordis environments without @deepseek-ai/dsh-tools installed
  }
  return (s) => s;
}

function readBodyJson(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8').trim();
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

export function apply(ctx) {
  // 1. Track active session creation
  ctx.on('session/created', (session) => {
    const sid = (session && (session.id || session.sessionId)) || 'default';
    markActiveSession(sid);
  });

  // 2. Zero-token passive evidence & file-change staleness tracking via `tools/result`
  ctx.on('tools/result', (exec, result) => {
    try {
      observeDshToolResult(exec, result);
    } catch {
      // Never disrupt host tool execution pipeline
    }
  });

  // 3. Register model-callable outline directory tools
  const toolSpecs = [
    buildToolSpec({
      name: 'outline_record_turn',
      description:
        'Record a turn node in the persistent 3-level Outline Sidebar cognitive map. Call once at the end of substantive turns (parentId: null for new topic, topic root ID for sibling turns on same topic, max 3 levels).',
      parameters: {
        title: {
          type: 'string',
          description: 'Verb-first short title of what this turn accomplished or explored (<= 24 chars).'
        },
        parentId: {
          type: 'string',
          description: 'Optional parent node ID (omit or empty string for a new top-level topic).'
        },
        kind: {
          type: 'string',
          description: 'Optional node kind: "turn", "subagent", or "fork".'
        },
        question: {
          type: 'string',
          description: 'Optional concise question ending with ? / ？ if this turn answered a question.'
        },
        conclusion: {
          type: 'string',
          description: 'Optional one-sentence settled decision or finding established in this turn.'
        },
        openItems: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional short list of unresolved decisions waiting on the user.'
        },
        sessionId: {
          type: 'string',
          description: 'Optional session ID.'
        }
      },
      async execute(args, toolCtx) {
        const sid = (args && args.sessionId) || (toolCtx && toolCtx.sessionId) || undefined;
        const payload = recordTurnNode({
          ...args,
          sessionId: sid,
          parentId: args && args.parentId ? args.parentId : null
        });
        const latest = payload.nodes[payload.nodes.length - 1];
        return `Recorded [${latest.id}] ${latest.title} (${payload.stats.totalTurns} turns, ${payload.stats.topicsCount} topics).`;
      }
    }),
    buildToolSpec({
      name: 'outline_get',
      description: 'Return the current session 3-level cognitive outline as indented Markdown.',
      parameters: {
        lens: {
          type: 'string',
          description: 'Optional lens filter: "all", "conclusions", or "open".'
        },
        sessionId: {
          type: 'string',
          description: 'Optional session ID.'
        }
      },
      async execute(args, toolCtx) {
        const sid = resolveSessionId((args && args.sessionId) || (toolCtx && toolCtx.sessionId));
        const session = loadSession(sid);
        return toMarkdown(session, (args && args.lens) || 'all');
      }
    }),
    buildToolSpec({
      name: 'outline_export',
      description: 'Export the current session cognitive outline as clean Logseq-style indented Markdown.',
      parameters: {
        lens: {
          type: 'string',
          description: 'Optional lens filter: "all", "conclusions", or "open".'
        },
        sessionId: {
          type: 'string',
          description: 'Optional session ID.'
        }
      },
      async execute(args, toolCtx) {
        const sid = resolveSessionId((args && args.sessionId) || (toolCtx && toolCtx.sessionId));
        const session = loadSession(sid);
        return toMarkdown(session, (args && args.lens) || 'all');
      }
    }),
    buildToolSpec({
      name: 'outline_regroup',
      description: 'Re-parent existing outline nodes into cleaner 3-level topic roots.',
      parameters: {
        mappingsJson: {
          type: 'string',
          description: 'JSON array string of [{ "id": "t2", "parentId": "t1" }] pairs.'
        },
        sessionId: {
          type: 'string',
          description: 'Optional session ID.'
        }
      },
      async execute(args, toolCtx) {
        let mappings = [];
        try {
          mappings = JSON.parse((args && args.mappingsJson) || '[]');
        } catch {}
        const sid = (args && args.sessionId) || (toolCtx && toolCtx.sessionId);
        const payload = regroupOutlineNodes(sid, Array.isArray(mappings) ? mappings : []);
        return payload.markdown;
      }
    }),
    buildToolSpec({
      name: 'outline_clear',
      description: 'Clear all outline nodes for the current session when explicitly requested.',
      parameters: {
        sessionId: {
          type: 'string',
          description: 'Optional session ID.'
        }
      },
      async execute(args, toolCtx) {
        const sid = (args && args.sessionId) || (toolCtx && toolCtx.sessionId);
        clearOutlineSession(sid);
        return 'Outline cleared for current session.';
      }
    })
  ];

  let disposed = false;
  const toolDisposers = [];
  ctx.effect(() => () => {
    disposed = true;
    while (toolDisposers.length) {
      const d = toolDisposers.pop();
      if (typeof d === 'function') {
        try { d(); } catch {}
      }
    }
  });

  void resolveDefineTool().then((defineTool) => {
    if (disposed) return;
    for (const spec of toolSpecs) {
      const disp = ctx.tools.register(defineTool(spec));
      if (typeof disp === 'function') toolDisposers.push(disp);
    }
  });

  // 4. Optional Direct Human Slash Command (`/outline [export|conclusions|open|clear]`)
  // Runs directly in DSH Web/Desktop/TUI without creating a model message or spending tokens.
  const mountCommands = (cmdService) => {
    if (!cmdService || typeof cmdService.register !== 'function') return;
    return cmdService.register({
      name: 'outline',
      description: 'View, filter, export, or clear the 3-level session cognitive outline',
      input: { hint: '[all | conclusions | open | clear]' },
      handler: ({ agent, rawInput }) => {
        const sub = String(rawInput || '').trim().toLowerCase();
        const sid = resolveSessionId(agent && (agent.sessionId || agent.id));
        if (sub === 'clear') {
          clearOutlineSession(sid);
          return { kind: 'success', text: 'Session outline cleared.' };
        }
        const lens = sub === 'conclusions' || sub === 'open' ? sub : 'all';
        const session = loadSession(sid);
        return { kind: 'success', text: toMarkdown(session, lens) };
      }
    });
  };

  if (typeof ctx.inject === 'function') {
    ctx.inject(['commands'], (subCtx) => {
      mountCommands(subCtx.commands);
    });
  } else {
    try {
      const cmdSvc = ctx.get && ctx.get('commands');
      if (cmdSvc) ctx.effect(() => mountCommands(cmdSvc));
    } catch {}
  }

  // 5. Optional Web/Desktop HTTP Carrier Route (`/api/dsh-outline-sidebar/*`)
  // Avoids fragile Typert line-number manifests while giving client.js instant JSON access.
  const ROUTE_PREFIX = '/api/dsh-outline-sidebar';
  const mountWebRoutes = (webServer) => {
    if (!webServer || typeof webServer.register !== 'function') return;
    return webServer.register({
      kind: 'prefix',
      path: ROUTE_PREFIX,
      handler: async (req, res) => {
        const url = new URL(req.url || '/', 'http://localhost');
        const subPath = url.pathname.slice(ROUTE_PREFIX.length) || '/';

        if (req.method === 'GET' && subPath === '/health') {
          sendJson(res, 200, { ok: true, plugin: name, version: '1.1.0' });
          return;
        }

        if (req.method === 'GET' && (subPath === '/outline' || subPath === '/')) {
          const requestedSid = url.searchParams.get('sessionId') || '';
          const lens = url.searchParams.get('lens') || 'all';
          let session = loadSession(resolveSessionId(requestedSid));
          // If requested session ID has no recorded nodes yet, gracefully check latest active session
          if (requestedSid && session.nodes.length === 0) {
            const fallbackSid = resolveSessionId('');
            const fallbackSession = loadSession(fallbackSid);
            if (fallbackSession.nodes.length > 0) {
              session = fallbackSession;
            }
          }
          sendJson(res, 200, { ok: true, value: buildOutlinePayload(session, lens) });
          return;
        }

        if (req.method === 'POST' && subPath === '/action') {
          const body = await readBodyJson(req);
          const action = body.action || '';
          if (action === 'record') {
            const payload = recordTurnNode(body);
            sendJson(res, 200, { ok: true, value: payload });
            return;
          }
          if (action === 'regroup') {
            const payload = regroupOutlineNodes(body.sessionId, body.mappings || []);
            sendJson(res, 200, { ok: true, value: payload });
            return;
          }
          if (action === 'clear') {
            const payload = clearOutlineSession(body.sessionId);
            sendJson(res, 200, { ok: true, value: payload });
            return;
          }
          sendJson(res, 400, { ok: false, error: `Unknown action: ${action}` });
          return;
        }

        sendJson(res, 404, { ok: false, error: 'Not found' });
      }
    });
  };

  if (typeof ctx.inject === 'function') {
    ctx.inject(['webServer'], (subCtx) => {
      subCtx.effect(() => mountWebRoutes(subCtx.webServer));
    });
  } else {
    try {
      const ws = ctx.get && ctx.get('webServer');
      if (ws) ctx.effect(() => mountWebRoutes(ws));
    } catch {}
  }
}

export default { name, inject, apply };
