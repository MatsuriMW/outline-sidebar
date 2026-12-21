import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import {
  backfillOutline,
  buildOutlinePayload,
  clearOutlineSession,
  loadSession,
  markActiveSession,
  markVisibleSession,
  observeDshToolResult,
  recordTurnNode,
  refineOutline,
  regroupOutlineNodes,
  resolveSessionId,
  toMarkdown,
  updateNodeFlags,
  visibleSessionId
} from './lib/store.js';
import { MODEL_STATUSES, groupConversationTurns } from './lib/outline-core.mjs';

export const name = 'dsh-plugin-outline-sidebar';

const PKG = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

// 工具落库/读取的会话解析：显式参数 > 侧栏上报的可见聊天会话 > toolCtx 的 agent 会话。
const sidFor = (args, toolCtx) => (args && args.sessionId) || visibleSessionId() || (toolCtx && toolCtx.sessionId) || undefined;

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

// ---------------------------------------------------------------------------
// Conversation-derived outline generation.
// B (backfill): quick flat nodes from derived messages, no LLM.
// C (refine): LLM-generated 3-level topic tree.
// ---------------------------------------------------------------------------

const REFINE_MAX_TOKENS = 4000;
const REFINE_TIMEOUT_MS = 120000;

const REFINE_SYSTEM_PROMPT = [
  'Build a concise 3-level topic outline from an AI coding-session transcript.',
  'Group turns into topics; each topic may contain turns; each turn may contain sub-problems. Max 3 levels total.',
  `Give every node a short title in the conversation language. When a turn states one, add "question", "conclusion", optional "status" (one of: ${MODEL_STATUSES.join(', ')}), and optional "openItems" (array of unresolved decisions).`,
  'Return ONLY a single JSON object, with no Markdown fences and no commentary, in this exact shape:',
  '{"topics":[{"title":"...","children":[{"title":"...","status":"DONE","question":"...","conclusion":"...","openItems":[],"children":[]}]}]}'
].join('\n');

const REFINE_MAX_CHARS = 48000;

function serializeConversation(messages) {
  const turns = groupConversationTurns(messages).map((t) => ({
    user: String(t.user || '').slice(0, 800),
    assistant: String(t.assistant[t.assistant.length - 1] || '').slice(0, 1200)
  }));
  if (turns.length === 0) return [];
  let serialized = JSON.stringify(turns);
  if (serialized.length <= REFINE_MAX_CHARS || turns.length <= 2) return turns;
  // Keep earliest turn(s) and most recent turns when transcript is very long.
  const head = [turns[0]];
  const tail = [];
  for (let i = turns.length - 1; i >= 1; i -= 1) {
    const candidate = [...head, ...tail];
    candidate.splice(1, 0, turns[i]);
    if (JSON.stringify(candidate).length > REFINE_MAX_CHARS) break;
    tail.unshift(turns[i]);
  }
  return [...head, ...tail];
}

function parseTopicsFromText(text) {
  if (!text) return [];
  let payload = String(text).trim();
  const fenced = payload.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) payload = fenced[1].trim();
  const start = payload.indexOf('{');
  const end = payload.lastIndexOf('}');
  if (start !== -1 && end > start) payload = payload.slice(start, end + 1);
  const parsed = JSON.parse(payload);
  return Array.isArray(parsed && parsed.topics) ? parsed.topics : [];
}

async function refineWithLlm(llm, session, messages) {
  const rc = typeof session.requestContext === 'function' ? session.requestContext() : undefined;
  if (!rc || !rc.provider || !rc.model) {
    throw new Error('outline refine: session has no model route (requestContext missing)');
  }
  const turns = serializeConversation(messages);
  if (turns.length === 0) {
    throw new Error('outline refine: no user turns in session');
  }
  const framed = JSON.stringify(turns);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REFINE_TIMEOUT_MS);
  try {
    const call = await llm.prepareCall(
      { provider: rc.provider, model: rc.model, maxTokens: REFINE_MAX_TOKENS },
      controller.signal,
      (controls) => ({ ...controls })
    );
    // 不 import @deepseek-ai/dsh-llm（用户插件解析不到 DSH 内置包），手工构造消息与组装文本。
    const userMessage = {
      id: randomUUID(),
      role: 'user',
      content: [{ type: 'text', text: framed }],
      source: { kind: 'dsh-outline-sidebar' }
    };
    const texts = new Map();
    let streamFailure = null;
    for await (const chunk of call.stream({
      ...call.config,
      messages: [userMessage],
      system: REFINE_SYSTEM_PROMPT,
      sessionId: session.id,
      purpose: 'outline-refine',
      signal: controller.signal
    })) {
      if (chunk && chunk.type === 'text-delta' && typeof chunk.text === 'string') {
        const key = typeof chunk.index === 'number' ? chunk.index : 0;
        texts.set(key, (texts.get(key) || '') + chunk.text);
      } else if (
        chunk &&
        chunk.type === 'finish' &&
        chunk.reason &&
        (chunk.reason.kind === 'error' || chunk.reason.kind === 'aborted')
      ) {
        streamFailure =
          (chunk.reason.failure && chunk.reason.failure.message) ||
          `outline refine: LLM request ${chunk.reason.kind}`;
      }
    }
    if (streamFailure) {
      throw new Error(streamFailure);
    }
    const text = [...texts.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([, t]) => t)
      .join('');
    let topics;
    try {
      topics = parseTopicsFromText(text);
    } catch {
      throw new Error('outline refine: invalid JSON from model');
    }
    if (!topics.length) {
      throw new Error('outline refine: model returned empty topics');
    }
    return topics;
  } finally {
    clearTimeout(timer);
  }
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
        'Record a turn node in the persistent 3-level Outline Sidebar cognitive map. Each root block is ONE task: start a new root (parentId: null) whenever this turn belongs to a different task than the root\'s, and never attach an unrelated task under an existing root. Use the topic root ID only for later turns continuing that same task. Max 3 levels.',
      parameters: {
        title: {
          type: 'string',
          description: 'Short title (<= 24 chars). For a new root use a task/goal noun phrase; for a turn inside a task use a verb-first phrase of what it accomplished.'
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
        status: {
          type: 'string',
          description: `Optional task status (${MODEL_STATUSES.join(', ')}).`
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
        const sid = sidFor(args, toolCtx);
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
        const sid = resolveSessionId(sidFor(args, toolCtx));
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
        const sid = resolveSessionId(sidFor(args, toolCtx));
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
        const sid = sidFor(args, toolCtx);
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
        const sid = sidFor(args, toolCtx);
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
  const requireDshSessionId = (raw) => {
    const sid = String(raw || '').trim();
    if (!sid || sid === 'auto' || sid === 'current' || sid === 'default') return '';
    return sid;
  };
  const mountWebRoutes = (webServer, sessions, llm) => {
    if (!webServer || typeof webServer.register !== 'function') return;
    return webServer.register({
      kind: 'prefix',
      path: ROUTE_PREFIX,
      handler: async (req, res) => {
        const url = new URL(req.url || '/', 'http://localhost');
        const subPath = url.pathname.slice(ROUTE_PREFIX.length) || '/';

        if (req.method === 'GET' && subPath === '/health') {
          sendJson(res, 200, { ok: true, plugin: name, version: PKG.version });
          return;
        }

        if (req.method === 'GET' && (subPath === '/outline' || subPath === '/')) {
          const sessionId = requireDshSessionId(url.searchParams.get('sessionId'));
          if (!sessionId) {
            sendJson(res, 400, { ok: false, error: 'A sessionId is required.' });
            return;
          }
          const lens = url.searchParams.get('lens') || 'all';
          const session = loadSession(sessionId);
          sendJson(res, 200, { ok: true, value: buildOutlinePayload(session, lens) });
          return;
        }

        if (req.method === 'POST' && subPath === '/action') {
          const body = await readBodyJson(req);
          const action = body.action || '';
          if (action === 'seen') {
            const seenSid = requireDshSessionId(body.sessionId);
            if (seenSid) markVisibleSession(seenSid);
            sendJson(res, 200, { ok: true, value: { visible: seenSid } });
            return;
          }
          const sid = requireDshSessionId(body.sessionId);
          if (!sid) {
            sendJson(res, 400, { ok: false, error: 'A sessionId is required.' });
            return;
          }
          if (action === 'mark') {
            const payload = updateNodeFlags(sid, body.id, body);
            sendJson(res, 200, { ok: true, value: payload });
            return;
          }
          if (action === 'record') {
            const payload = recordTurnNode({ ...body, sessionId: sid });
            sendJson(res, 200, { ok: true, value: payload });
            return;
          }
          if (action === 'regroup') {
            const payload = regroupOutlineNodes(sid, body.mappings || []);
            sendJson(res, 200, { ok: true, value: payload });
            return;
          }
          if (action === 'clear') {
            const payload = clearOutlineSession(sid);
            sendJson(res, 200, { ok: true, value: payload });
            return;
          }
          if (action === 'backfill') {
            // B: quick flat nodes from the DSH conversation history (no LLM).
            const dshSession = sessions && sessions.get ? sessions.get(sid) : undefined;
            const messages = dshSession && typeof dshSession.deriveMessages === 'function'
              ? dshSession.deriveMessages()
              : [];
            const payload = backfillOutline(sid, messages);
            sendJson(res, 200, { ok: true, value: payload });
            return;
          }
          if (action === 'refine') {
            // C: LLM-generated 3-level topic tree from the conversation history.
            const dshSession = sessions && sessions.get ? sessions.get(sid) : undefined;
            if (!dshSession || typeof dshSession.deriveMessages !== 'function') {
              sendJson(res, 400, { ok: false, error: 'refine: conversation session not found' });
              return;
            }
            if (!llm || typeof llm.prepareCall !== 'function') {
              sendJson(res, 400, { ok: false, error: 'refine: LLM service unavailable' });
              return;
            }
            try {
              const topics = await refineWithLlm(llm, dshSession, dshSession.deriveMessages());
              const payload = refineOutline(sid, topics);
              sendJson(res, 200, { ok: true, value: payload });
            } catch (err) {
              sendJson(res, 500, { ok: false, error: String((err && err.message) || err) });
            }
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
    ctx.inject(['webServer', 'sessions', 'llm'], (subCtx) => {
      subCtx.effect(() => mountWebRoutes(subCtx.webServer, subCtx.sessions, subCtx.llm));
    });
  } else {
    try {
      const ws = ctx.get && ctx.get('webServer');
      const sessionsSvc = ctx.get && ctx.get('sessions');
      const llmSvc = ctx.get && ctx.get('llm');
      if (ws) ctx.effect(() => mountWebRoutes(ws, sessionsSvc, llmSvc));
    } catch {}
  }
}

export default { name, inject, apply };
