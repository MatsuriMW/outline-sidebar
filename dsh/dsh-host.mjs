import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import {
  applyDshActivityToTail,
  backfillOutline,
  buildOutlinePayload,
  clearOutlineSession,
  getStoreDir,
  loadSession,
  loadSessionReadOnly,
  markActiveSession,
  markVisibleSession,
  observeDshToolResult,
  recordTurnNode,
  refineOutline,
  regroupOutlineNodes,
  renameNodeTitle,
  renameSessionTitle,
  resolveSessionId,
  syncSessionFromDsh,
  toMarkdown,
  updateNodeFlags,
  visibleSessionId
} from './dsh-store.mjs';
import { createUpdateChecker, handleUpdateAction } from '../lib/update-checker.mjs';
import { createDshGlobalDiscovery } from '../lib/global-discovery.mjs';
import { createGlobalBoardService, writeGlobalBoardTitle } from '../lib/global-board-service.mjs';
import { synthesizeGlobalSessions } from '../lib/global-synthesis.mjs';
import { handleBoardExportAction } from '../lib/board-export-io.mjs';
import { MODEL_STATUSES, buildNodesFromMessages, sanitizeId } from '../lib/outline-core.mjs';
import {
  BRANCH_ROLE_LABELS,
  PHASE_LABELS,
  STATUS_GROUP_LABELS,
  STATUS_LABELS,
  STEP_LABELS,
  UI_MESSAGES
} from '../lib/browser/i18n-core.mjs';
import {
  attachDshBranches,
  computeDshSyncSig,
  parseDshMessages
} from './dsh-sync.mjs';
import { createRefineOrchestrator } from '../lib/refine-runner.mjs';
import { completedTranscriptTurn } from '../lib/session-store.mjs';

export const name = 'dsh-plugin-outline-sidebar';

const PKG = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const updateChecker = createUpdateChecker({
  platform: 'dsh',
  currentVersion: PKG.version,
  getStoreDir
});

function loadLocaleJson(relPath) {
  try {
    const parsed = JSON.parse(readFileSync(new URL(relPath, import.meta.url), 'utf8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

const LOCALES = {
  zh: loadLocaleJson('../locale/zh.json'),
  en: loadLocaleJson('../locale/en.json')
};

// 工具落库/读取的会话解析：显式参数 > 侧栏上报的可见聊天会话 > toolCtx 的 agent 会话。
const sidFor = (args, toolCtx) =>
  (args && args.sessionId) || visibleSessionId() || (toolCtx && toolCtx.sessionId) || undefined;

// IMPORTANT (Cordis 4 invariant): `inject` MUST be a plain string array.
// Optional services (`commands`, `webServer`, `sessions`, `llm`, `subagents`, `workingDirectory`)
// are soft-resolved via `ctx.inject` / `ctx.get` so fiber activation succeeds across Web, Desktop, TUI, and headless.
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

function getOptionalSvc(ctx, key) {
  try {
    if (ctx && typeof ctx.get === 'function') {
      const val = ctx.get(key);
      if (val !== undefined) return val;
    }
    return ctx ? ctx[key] : undefined;
  } catch {
    return undefined;
  }
}

function resolveDshCwd(ctx, dshSession) {
  if (!dshSession) return '';
  try {
    const wdSvc = getOptionalSvc(ctx, 'workingDirectory');
    const live = wdSvc && typeof wdSvc.get === 'function' ? wdSvc.get(dshSession) : '';
    if (typeof live === 'string' && live) return live;
  } catch {}
  if (dshSession.header && typeof dshSession.header.cwd === 'string' && dshSession.header.cwd) {
    return dshSession.header.cwd;
  }
  if (typeof dshSession.cwd === 'string' && dshSession.cwd) return dshSession.cwd;
  return '';
}

async function listDshDescendants(ctx, sid) {
  try {
    const subagents = getOptionalSvc(ctx, 'subagents');
    if (subagents && typeof subagents.listDescendants === 'function') {
      const list = await subagents.listDescendants(sid);
      return Array.isArray(list) ? list : [];
    }
  } catch {}
  return [];
}

function readDshAgentTeam(ctx, dshSession) {
  if (!dshSession) return null;
  try {
    const projSvc = getOptionalSvc(ctx, 'sessionProjections');
    if (projSvc && typeof projSvc.snapshot === 'function') {
      const snap = projSvc.snapshot(dshSession, ['agentTeam']);
      return (snap && snap.values && snap.values.agentTeam) || null;
    }
    if (projSvc && typeof projSvc.getProjections === 'function') {
      const snap = projSvc.getProjections(dshSession, ['agentTeam']);
      return (snap && snap.values && snap.values.agentTeam) || null;
    }
  } catch {}
  return null;
}

function resolveParentSession(dshSession) {
  if (
    dshSession &&
    dshSession.header &&
    dshSession.header.origin === 'subagent' &&
    typeof dshSession.header.parentSession === 'string' &&
    dshSession.header.parentSession
  ) {
    return {
      sessionId: dshSession.header.parentSession,
      label: String(dshSession.header.label || '')
    };
  }
  return null;
}

function buildFreshTurns(dshSession, cwd) {
  if (!dshSession || typeof dshSession.deriveMessages !== 'function') return [];
  const roots = cwd ? [cwd] : [];
  const messages = dshSession.deriveMessages();
  const events = typeof dshSession.snapshotEvents === 'function' ? dshSession.snapshotEvents() : [];
  const parsed = parseDshMessages(messages, roots, events);
  return applyDshActivityToTail(buildNodesFromMessages(parsed, roots), dshSession);
}

// ---------------------------------------------------------------------------
// Conversation-derived outline generation.
// B (backfill): quick flat nodes + tool evidence + branches, no LLM.
// C (refine): lossless LLM-generated 3-level topic tree (`sourceTurns` + `sessionTitle`).
// ---------------------------------------------------------------------------

const REFINE_MAX_CHARS = 48000;
const REFINE_MAX_TOKENS = 5000;
const REFINE_TIMEOUT_MS = 120000;
const refineOrchestrator = createRefineOrchestrator();

function reduceThinkingControls(controls) {
  if (!controls || typeof controls !== 'object') return controls;
  const next = { ...controls };
  if ('thinking' in next) {
    if (typeof next.thinking === 'boolean') next.thinking = false;
    else if (next.thinking && typeof next.thinking === 'object') {
      next.thinking = { ...next.thinking, type: 'disabled' };
    }
  }
  if ('reasoningEffort' in next) next.reasoningEffort = 'low';
  if ('effort' in next) next.effort = 'low';
  if (next.reasoning && typeof next.reasoning === 'object' && 'effort' in next.reasoning) {
    next.reasoning = { ...next.reasoning, effort: 'low' };
  }
  return next;
}

async function refineWithLlm(llm, dshSession, { systemPrompt, userBody }, hooks = {}, { purpose = 'outline-refine' } = {}) {
  const rc = typeof dshSession.requestContext === 'function' ? dshSession.requestContext() : undefined;
  const overrideModel = (process.env.OUTLINE_DSH_REFINE_MODEL || '').trim();
  const targetModel = overrideModel || (rc && rc.model) || '';
  if (!rc || !rc.provider || !targetModel) {
    throw new Error('outline refine: session has no model route (requestContext missing)');
  }
  if (typeof hooks.onStage === 'function') hooks.onStage('analyzing');
  const controller = new AbortController();
  const cancel = () => controller.abort();
  hooks.signal?.addEventListener('abort', cancel, { once: true });
  const timer = setTimeout(() => controller.abort(), REFINE_TIMEOUT_MS);
  try {
    const call = await llm.prepareCall(
      { provider: rc.provider, model: targetModel, maxTokens: REFINE_MAX_TOKENS },
      controller.signal,
      reduceThinkingControls
    );
    // 不 import @deepseek-ai/dsh-llm（用户插件解析不到 DSH 内置包），手工构造消息与组装文本。
    const userMessage = {
      id: randomUUID(),
      role: 'user',
      content: [{ type: 'text', text: userBody }],
      source: { kind: 'dsh-outline-sidebar' }
    };
    const texts = new Map();
    let streamFailure = null;
    for await (const chunk of call.stream({
      ...call.config,
      messages: [userMessage],
      system: systemPrompt,
      sessionId: dshSession.id,
      purpose,
      signal: controller.signal
    })) {
      if (chunk && chunk.type === 'text-delta' && typeof chunk.text === 'string') {
        const key = typeof chunk.index === 'number' ? chunk.index : 0;
        texts.set(key, (texts.get(key) || '') + chunk.text);
        if (typeof hooks.onDelta === 'function') {
          const acc = [...texts.entries()]
            .sort((a, b) => a[0] - b[0])
            .map(([, t]) => t)
            .join('');
          hooks.onDelta(acc);
        }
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
    return [...texts.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([, t]) => t)
      .join('');
  } finally {
    hooks.signal?.removeEventListener('abort', cancel);
    clearTimeout(timer);
  }
}

export function apply(ctx) {
  const commandListeners = new Map();
  const syncTimers = new Map();

  const clearSyncTimer = (rawId) => {
    const entry = syncTimers.get(rawId);
    if (!entry) return;
    clearTimeout(entry.timer);
    syncTimers.delete(rawId);
  };

  const closeCommandSession = (rawId) => {
    clearSyncTimer(rawId);
    const listeners = commandListeners.get(rawId);
    if (!listeners) return;
    for (const client of [...listeners]) {
      try { client.end(); } catch {}
    }
    commandListeners.delete(rawId);
  };

  const pushCommandView = (rawId, view) => {
    const listeners = commandListeners.get(rawId);
    if (!listeners) return;
    for (const client of [...listeners]) {
      if (client.writableEnded || client.destroyed) {
        listeners.delete(client);
        continue;
      }
      try {
        client.write('data: ' + view + '\n\n');
      } catch {
        listeners.delete(client);
      }
    }
    if (!listeners.size) {
      commandListeners.delete(rawId);
      clearSyncTimer(rawId);
    }
  };

  const scheduleSyncPush = (rawId, seqVal) => {
    const sid = typeof rawId === 'string' ? rawId.trim() : '';
    if (!sid || !commandListeners.has(sid)) return;
    const nextSeq = Number.isFinite(seqVal) ? seqVal : Date.now();
    const prev = syncTimers.get(sid);
    if (prev && prev.timer) clearTimeout(prev.timer);
    const entry = { timer: null, seq: nextSeq };
    entry.timer = setTimeout(() => {
      const cur = syncTimers.get(sid);
      if (cur === entry) syncTimers.delete(sid);
      pushCommandView(sid, `sync:${entry.seq}`);
    }, 250);
    if (entry.timer && typeof entry.timer.unref === 'function') entry.timer.unref();
    syncTimers.set(sid, entry);
  };

  if (typeof ctx.effect === 'function') {
    ctx.effect(() => () => {
      for (const entry of syncTimers.values()) {
        clearTimeout(entry.timer);
      }
      syncTimers.clear();
      for (const set of commandListeners.values()) {
        for (const client of set) {
          try { client.end(); } catch {}
        }
      }
      commandListeners.clear();
    });
  }

  // 1. Track active session creation (must never throw/veto session publication)
  ctx.on('session/created', (session) => {
    try {
      const sid = (session && (session.id || session.sessionId)) || 'default';
      markActiveSession(sid);
    } catch {}
  });

  // 2. Zero-token passive evidence & file-change staleness tracking via `tools/result`
  ctx.on('tools/result', (exec, result) => {
    try {
      observeDshToolResult(exec, result);
      const rawSid = exec && (exec.sessionId || exec.conversationId || exec.agentId);
      scheduleSyncPush(rawSid, Date.now());
    } catch {
      // Never disrupt host tool execution pipeline
    }
  });

  ctx.on('session/event', (session, event) => {
    try {
      const sid = session && (session.id || session.sessionId);
      const seq = (event && event.seq) ?? (session && session.seq) ?? Date.now();
      scheduleSyncPush(sid, seq);
    } catch {}
  });

  ctx.on('session/disposed', (session) => {
    try {
      const sid = session && (session.id || session.sessionId);
      if (sid) closeCommandSession(String(sid).trim());
    } catch {}
  });

  // 3. Register model-callable outline directory tools (6 tools, full parity with AGY)
  const toolSpecs = [
    buildToolSpec({
      name: 'outline_record_turn',
      description:
        'Record a turn node in the persistent 3-level Whiteboard cognitive map. Each root block is ONE task: start a new root (parentId: null) whenever this turn belongs to a different task than the root\'s, and never attach an unrelated task under an existing root. Use the topic root ID only for later turns continuing that same task. Max 3 levels.',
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
        const sessionsSvc = getOptionalSvc(ctx, 'sessions');
        const dshSession = sessionsSvc && typeof sessionsSvc.get === 'function' ? sessionsSvc.get(sid) : undefined;
        let turnCount = 0;
        if (dshSession) {
          try {
            turnCount = buildFreshTurns(dshSession, resolveDshCwd(ctx, dshSession)).length;
          } catch {}
        }
        const payload = recordTurnNode({
          ...args,
          sessionId: sid,
          parentId: args && args.parentId ? args.parentId : null,
          _turnCount: turnCount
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
          description: 'Optional lens filter: "all", "qa", "conclusions", or "open".'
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
          description: 'Optional lens filter: "all", "qa", "conclusions", or "open".'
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
      name: 'outline_refine_apply',
      description:
        'Apply a refined 3-level topic tree onto the current session outline while preserving pins, importance, manual statuses, tool evidence, and subagent branches.',
      parameters: {
        topics: {
          type: 'array',
          items: { type: 'object', additionalProperties: true },
          description: 'Non-empty array of root topic objects ({ title, sourceTurns?, status?, question?, conclusion?, openItems?, phase?, blockSummary?, stepKind?, why?, children? }).'
        },
        sessionTitle: {
          type: 'string',
          description: 'Optional short overall session title (<= 20 chars).'
        },
        flow: {
          type: 'object',
          additionalProperties: true,
          description: 'Optional compact semantic thought-chain flow ({ summary?, edges?, pivots? }).'
        },
        sessionId: {
          type: 'string',
          description: 'Optional session ID.'
        }
      },
      async execute(args, toolCtx) {
        const topics = args && Array.isArray(args.topics) ? args.topics : [];
        if (topics.length === 0) {
          throw new Error('outline_refine_apply: topics must be a non-empty array');
        }
        const sid = sidFor(args, toolCtx);
        const sessionsSvc = getOptionalSvc(ctx, 'sessions');
        const dshSession = sessionsSvc && typeof sessionsSvc.get === 'function' ? sessionsSvc.get(sid) : undefined;
        const cwd = resolveDshCwd(ctx, dshSession);
        const descendants = await listDshDescendants(ctx, sid);
        const agentTeam = readDshAgentTeam(ctx, dshSession);
        const transcriptTurns = dshSession ? buildFreshTurns(dshSession, cwd) : [];
        const parentEvents =
          dshSession && typeof dshSession.snapshotEvents === 'function' ? dshSession.snapshotEvents() : [];
        const syncSig = computeDshSyncSig(dshSession, descendants, agentTeam);
        const payload = refineOutline(sid, topics, {
          cwd,
          sessionTitle: (args && args.sessionTitle) || '',
          flow: args && Object.prototype.hasOwnProperty.call(args, 'flow') ? args.flow : null,
          transcriptTurns,
          descendants,
          sessionsService: sessionsSvc,
          agentTeam,
          parentEvents,
          syncSig
        });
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
        const sessionsSvc = getOptionalSvc(ctx, 'sessions');
        const dshSession = sessionsSvc && typeof sessionsSvc.get === 'function' ? sessionsSvc.get(sid) : undefined;
        const descendants = await listDshDescendants(ctx, sid);
        const agentTeam = readDshAgentTeam(ctx, dshSession);
        clearOutlineSession(sid, { syncSig: computeDshSyncSig(dshSession, descendants, agentTeam) });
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

  // 4. Optional Direct Human Slash Command (`/outline [export|qa|conclusions|open|clear]`)
  // Runs directly in DSH Web/Desktop/TUI without creating a model message or spending tokens.
  const mountCommands = (cmdService) => {
    if (!cmdService || typeof cmdService.register !== 'function') return;
    const resolveLens = (word) => (word === 'qa' || word === 'conclusions' || word === 'open' ? word : 'all');
    const disposers = [
      cmdService.register({
        name: 'outline',
        description: 'View, filter, export, or clear the 3-level session cognitive outline',
        input: { hint: '[global | all | qa | conclusions | open | clear]' },
        handler: ({ agent, rawInput }) => {
          const sub = String(rawInput || '').trim().toLowerCase();
          const rawId = requireDshSessionId(agent && (agent.sessionId || agent.id));
          if (!rawId) return { kind: 'error', text: 'A sessionId is required.' };
          const sid = resolveSessionId(rawId);
          if (!sub || sub === 'global') {
            pushCommandView(rawId, sub || 'tree');
            if (sub) return { kind: 'success', text: 'Outline · Global' };
          }
          if (sub === 'clear') {
            clearOutlineSession(sid);
            globalBoard.invalidate();
            return { kind: 'success', text: 'Session outline cleared.' };
          }
          return { kind: 'success', text: toMarkdown(loadSession(sid), resolveLens(sub)) };
        }
      }),
      cmdService.register({
        name: 'whiteboard',
        description: 'Open Whiteboard (board, global, outline), export Markdown, or clear the session outline',
        input: { hint: '[single | global | outline | text | export | qa | conclusions | open | clear]' },
        handler: ({ agent, rawInput }) => {
          const parts = String(rawInput || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
          const cmd = parts[0] || '';
          const arg = parts[1] || '';
          const rawId = requireDshSessionId(agent && (agent.sessionId || agent.id));
          if (!rawId) return { kind: 'error', text: 'A sessionId is required.' };
          const sid = resolveSessionId(rawId);
          if (!cmd || cmd === 'open' || cmd === 'single') {
            pushCommandView(rawId, 'board');
            return { kind: 'success', text: 'Whiteboard' };
          }
          if (cmd === 'global') {
            pushCommandView(rawId, 'global:all');
            return { kind: 'success', text: 'Whiteboard · Global' };
          }
          if (cmd === 'outline') {
            pushCommandView(rawId, 'tree');
            return { kind: 'success', text: 'Whiteboard · Outline' };
          }
          if (cmd === 'split') {
            return { kind: 'error', text: 'Split view is not supported in DeepSeek Harness. Use /whiteboard or /whiteboard global.' };
          }
          if (cmd === 'regroup') {
            return { kind: 'error', text: 'Topic regrouping via /whiteboard regroup is not supported in DeepSeek Harness. Use Refine in the Whiteboard panel.' };
          }
          if (cmd === 'clear') {
            clearOutlineSession(sid);
            globalBoard.invalidate();
            return { kind: 'success', text: 'Session outline cleared.' };
          }
          const lens = cmd === 'export' ? resolveLens(arg) : resolveLens(cmd);
          return { kind: 'success', text: toMarkdown(loadSession(sid), lens) };
        }
      })
    ];
    return () => {
      for (const d of disposers) {
        if (typeof d === 'function') d();
      }
    };
  };

  if (typeof ctx.inject === 'function') {
    ctx.inject(['commands'], (subCtx) => {
      if (typeof subCtx.effect === 'function') subCtx.effect(() => mountCommands(subCtx.commands));
      else mountCommands(subCtx.commands);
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
  let cachedDshGlobalDiscover = null;
  let cachedDshGlobalStoreDir = '';
  const globalBoard = createGlobalBoardService('dsh');

  const normalizeLiveSessionEntry = (rawItem, fallbackId = '', sessionsSvc = null) => {
    if (!rawItem) return null;
    if (typeof rawItem === 'string') {
      const ds = sessionsSvc && typeof sessionsSvc.get === 'function' ? sessionsSvc.get(rawItem) : null;
      return ds ? { id: String(rawItem), dshSession: ds } : null;
    }
    if (typeof rawItem !== 'object') return null;
    const ds = typeof rawItem.deriveMessages === 'function'
      ? rawItem
      : rawItem.session && typeof rawItem.session.deriveMessages === 'function'
        ? rawItem.session
        : rawItem.id && sessionsSvc && typeof sessionsSvc.get === 'function'
          ? sessionsSvc.get(rawItem.id)
          : null;
    const id = String(rawItem.id || rawItem.sessionId || (ds && (ds.id || ds.sessionId)) || fallbackId || '').trim();
    if (!id || !ds) return null;
    if (ds.header && (ds.header.origin === 'subagent' || ds.header.origin === 'side')) return null;
    return {
      id,
      dshSession: ds,
      cwd: resolveDshCwd(ctx, ds) || String(rawItem.cwd || ''),
      title: String(rawItem.title || ds.title || (ds.header && ds.header.title) || ''),
      updatedAt: Number(rawItem.updatedAt || ds.updatedAt || (ds.header && ds.header.updatedAt) || 0)
    };
  };

  const listLiveDshSessions = (sessionsSvc) => {
    if (!sessionsSvc || typeof sessionsSvc !== 'object') return [];
    const out = [];
    const seen = new Set();
    const push = (entry) => {
      if (!entry || seen.has(entry.id)) return;
      seen.add(entry.id);
      out.push(entry);
    };
    const scanIterable = (iterable) => {
      if (!iterable) return;
      if (iterable instanceof Map) {
        for (const [k, v] of iterable.entries()) {
          push(normalizeLiveSessionEntry(v, typeof k === 'string' ? k : '', sessionsSvc));
        }
        return;
      }
      if (typeof iterable[Symbol.iterator] === 'function') {
        for (const item of iterable) {
          if (Array.isArray(item) && item.length === 2) {
            push(normalizeLiveSessionEntry(item[1], typeof item[0] === 'string' ? item[0] : '', sessionsSvc));
          } else {
            push(normalizeLiveSessionEntry(item, '', sessionsSvc));
          }
        }
      }
    };
    try {
      if (typeof sessionsSvc.list === 'function') {
        scanIterable(sessionsSvc.list());
      } else if (typeof sessionsSvc.all === 'function') {
        scanIterable(sessionsSvc.all());
      } else if (typeof sessionsSvc.values === 'function') {
        scanIterable(sessionsSvc.values());
      } else if (sessionsSvc.list && typeof sessionsSvc.list.getSnapshot === 'function') {
        const snap = sessionsSvc.list.getSnapshot();
        if (snap && snap.byId && typeof snap.byId === 'object') {
          for (const [k, v] of Object.entries(snap.byId)) {
            push(normalizeLiveSessionEntry(v, k, sessionsSvc));
          }
        }
      } else if (typeof sessionsSvc[Symbol.iterator] === 'function') {
        scanIterable(sessionsSvc);
      }
    } catch {
      // Soft-probe only; ignore host API variations
    }
    return out;
  };

  const resolveDshSessionForLlm = (sessionsSvc, preferredSid) => {
    const hasRoute = (ds) => {
      if (!ds || typeof ds.requestContext !== 'function') return false;
      try {
        const rc = ds.requestContext();
        const overrideModel = (process.env.OUTLINE_DSH_REFINE_MODEL || '').trim();
        return Boolean(rc && rc.provider && (overrideModel || rc.model));
      } catch {
        return false;
      }
    };
    if (preferredSid && sessionsSvc && typeof sessionsSvc.get === 'function') {
      const pref = sessionsSvc.get(preferredSid);
      if (hasRoute(pref)) return pref;
    }
    for (const item of listLiveDshSessions(sessionsSvc)) {
      if (item && hasRoute(item.dshSession)) return item.dshSession;
    }
    return null;
  };

  const prepareLiveDshGlobalExtras = async (sessionsSvc, liveSessions, { priorityIds = [], forceSync = false } = {}) => {
    const extrasById = new Map();
    if (!Array.isArray(liveSessions) || liveSessions.length === 0) return extrasById;
    const prioritySet = new Set((Array.isArray(priorityIds) ? priorityIds : []).map((id) => String(id || '').trim()).filter(Boolean));
    const ordered = [
      ...liveSessions.filter((s) => s && prioritySet.has(s.id)),
      ...liveSessions.filter((s) => s && !prioritySet.has(s.id)).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    ];
    const cap = forceSync ? 16 : 6;
    const toFetch = [];
    for (const item of ordered) {
      if (toFetch.length >= cap) break;
      if (!item || !item.id || !item.dshSession) continue;
      let needsSync = true;
      try {
        const ro = loadSessionReadOnly(item.id);
        const seqPart = Number.isFinite(item.dshSession.seq) ? `seq:${item.dshSession.seq}` : '';
        if (seqPart && ro && ro.transcriptSyncSig && ro.transcriptSyncSig.includes(seqPart)) {
          needsSync = false;
        }
      } catch {
        needsSync = true;
      }
      if (needsSync || forceSync) toFetch.push(item);
    }
    await Promise.all(
      toFetch.map(async (item) => {
        try {
          const descendants = await listDshDescendants(ctx, item.id);
          const agentTeam = readDshAgentTeam(ctx, item.dshSession);
          extrasById.set(item.id, { descendants, agentTeam, cwd: item.cwd || resolveDshCwd(ctx, item.dshSession) });
        } catch {
          // Non-fatal; fallback preserves existing branches
        }
      })
    );
    return extrasById;
  };

  const discoverColdDshSessions = async (storeDir, liveSessions, { forceSync = false } = {}) => {
    const persistenceSvc = getOptionalSvc(ctx, 'sessionPersistence');
    if (!persistenceSvc || typeof persistenceSvc.list !== 'function') return [];
    let rawList;
    try {
      rawList = await persistenceSvc.list();
    } catch {
      return [];
    }
    if (!Array.isArray(rawList) || rawList.length === 0) return [];
    const liveIds = new Set((Array.isArray(liveSessions) ? liveSessions : []).map((s) => s && s.id).filter(Boolean));
    const filtered = [];
    for (const entry of rawList) {
      if (!entry || typeof entry !== 'object') continue;
      if (entry.formatStatus === 'migration-required') continue;
      const header = entry.header && typeof entry.header === 'object' ? entry.header : null;
      const id = header && header.id ? String(header.id).trim() : '';
      if (!id || liveIds.has(id)) continue;
      if (header.origin === 'subagent' || header.origin === 'side') continue;
      filtered.push({
        id,
        cwd: typeof header.cwd === 'string' ? header.cwd : '',
        createdAt: Number(header.createdAt) || 0
      });
    }
    filtered.sort((a, b) => b.createdAt - a.createdAt);
    const cap = forceSync ? 16 : 8;
    const limited = filtered.slice(0, cap);
    const out = [];
    for (const item of limited) {
      const persistedPath = storeDir ? path.join(storeDir, 'sessions', `${sanitizeId(item.id)}.json`) : '';
      if (persistedPath && existsSync(persistedPath)) continue;
      const cwdClean = item.cwd ? item.cwd.replace(/\\/g, '/').replace(/\/+$/, '') : '';
      const title = (cwdClean ? path.basename(cwdClean) : '') || item.id.slice(0, 12);
      out.push({
        id: item.id,
        updatedAt: item.createdAt,
        coldSession: {
          sessionId: item.id,
          title,
          workspace: item.cwd,
          updatedAt: item.createdAt,
          source: 'cold',
          nodes: [
            {
              id: `cold:${item.id}`,
              turn: 1,
              parentId: null,
              kind: 'turn',
              title,
              createdAt: item.createdAt,
              source: 'cold',
              status: 'DONE',
              touchedFiles: [],
              commands: [],
              subagents: [],
              openItems: []
            }
          ]
        }
      });
    }
    return out;
  };

  const getDshGlobalDiscover = (storeDir) => {
    if (!cachedDshGlobalDiscover || cachedDshGlobalStoreDir !== storeDir) {
      cachedDshGlobalStoreDir = storeDir;
      globalBoard.invalidate();
      cachedDshGlobalDiscover = createDshGlobalDiscovery({
        storeDir,
        loadSession: loadSessionReadOnly,
        syncSession(id, dshSession, runtimeOpts = {}) {
          if (dshSession && dshSession.source === 'cold') return dshSession;
          const extrasById = runtimeOpts && runtimeOpts.extrasById instanceof Map ? runtimeOpts.extrasById : null;
          const sessionsService = runtimeOpts && runtimeOpts.sessionsSvc ? runtimeOpts.sessionsSvc : null;
          const extra = extrasById ? extrasById.get(id) : null;
          if (!extra) {
            return syncSessionFromDsh(id, {
              dshSession,
              cwd: resolveDshCwd(ctx, dshSession),
              sessionsService,
              preserveExistingBranches: true
            });
          }
          return syncSessionFromDsh(id, {
            dshSession,
            cwd: extra.cwd || resolveDshCwd(ctx, dshSession),
            descendants: extra.descendants,
            sessionsService,
            agentTeam: extra.agentTeam
          });
        }
      });
    }
    return cachedDshGlobalDiscover;
  };

  const getDshGlobalOutlineResponse = async (sessionsSvc, curSid, curWs, queryObj = {}) => {
    const storeDir = getStoreDir();
    const liveSessions = listLiveDshSessions(sessionsSvc);
    const forceSync = queryObj.forceSync === true || queryObj.forceSync === '1' || queryObj.forceSync === 'true';
    const coldSessions = await discoverColdDshSessions(storeDir, liveSessions, { forceSync });
    const extrasById = await prepareLiveDshGlobalExtras(sessionsSvc, liveSessions, {
      priorityIds: curSid ? [curSid] : [],
      forceSync
    });
    return globalBoard.read({
      storeDir,
      discover: getDshGlobalDiscover(storeDir),
      currentSessionId: curSid,
      workspace: curWs,
      query: queryObj,
      discoverRuntimeOpts: {
        liveSessions: coldSessions.length > 0 ? [...liveSessions, ...coldSessions] : liveSessions,
        sessionsSvc,
        extrasById
      }
    });
  };

  const mountWebRoutes = (webServer, sessions, llm) => {
    if (!webServer || typeof webServer.register !== 'function') return;
    return webServer.register({
      kind: 'prefix',
      path: ROUTE_PREFIX,
      handler: async (req, res) => {
        const url = new URL(req.url || '/', 'http://localhost');
        const subPath = url.pathname.slice(ROUTE_PREFIX.length) || '/';

        if (req.method === 'GET' && subPath === '/commands') {
          const id = requireDshSessionId(url.searchParams.get('sessionId'));
          if (!id) return sendJson(res, 400, { ok: false, error: 'A sessionId is required.' });
          res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
          res.write(': connected\n\n');
          if (!commandListeners.has(id)) commandListeners.set(id, new Set());
          const listeners = commandListeners.get(id);
          listeners.add(res);
          res.once('close', () => {
            listeners.delete(res);
            if (!listeners.size) {
              commandListeners.delete(id);
              clearSyncTimer(id);
            }
          });
          return;
        }

        if (req.method === 'GET' && subPath === '/health') {
          sendJson(res, 200, { ok: true, plugin: name, version: PKG.version });
          return;
        }

        if (req.method === 'GET' && subPath === '/locale') {
          sendJson(res, 200, {
            ok: true,
            value: {
              zh: { ...UI_MESSAGES.zh, ...LOCALES.zh },
              en: { ...UI_MESSAGES.en, ...LOCALES.en },
              domains: {
                phase: PHASE_LABELS,
                step: STEP_LABELS,
                branchRole: BRANCH_ROLE_LABELS,
                status: STATUS_LABELS,
                statusGroup: STATUS_GROUP_LABELS
              }
            }
          });
          return;
        }

        const globalGet = req.method === 'GET' && subPath === '/global-outline';
        if (globalGet || (req.method === 'POST' && subPath === '/global-action')) {
          const query = globalGet ? Object.fromEntries(url.searchParams) : await readBodyJson(req);
          const sessionsSvc = sessions || getOptionalSvc(ctx, 'sessions');
          const curSid = requireDshSessionId(query.sessionId || query.conversationId);
          let curWs = typeof query.workspace === 'string' ? query.workspace.trim() : '';
          if (!curWs && curSid) {
            try {
              const dshSess = sessionsSvc?.get?.(curSid);
              curWs = resolveDshCwd(ctx, dshSess) || loadSessionReadOnly(curSid).workspace || '';
            } catch {}
          }
          const read = q => getDshGlobalOutlineResponse(sessionsSvc, curSid, curWs, q);
          if (globalGet) {
            const payload = await read(query);
            sendJson(res, payload.ok ? 200 : 400, payload);
            return;
          }
          try {
            let synthesize;
            if (query.action === 'synthesize') {
              const llmSvc = llm || getOptionalSvc(ctx, 'llm');
              if (typeof llmSvc?.prepareCall !== 'function') throw new Error('global synthesize: LLM service unavailable');
              const routeSession = resolveDshSessionForLlm(sessionsSvc, curSid);
              if (!routeSession) throw new Error('global synthesize: no live session with model route');
              synthesize = (board, opts) => synthesizeGlobalSessions(board, {
                ...opts,
                arrayMaps: true,
                runModel: ({ systemPrompt, userBody }) =>
                  refineWithLlm(llmSvc, routeSession, { systemPrompt, userBody }, {}, { purpose: 'outline-global-refine' })
              });
            }
            const payload = await globalBoard.act({ query, storeDir: getStoreDir(), workspace: curWs, read, synthesize });
            sendJson(res, payload.ok ? 200 : 400, payload);
          } catch (err) {
            sendJson(res, 400, { ok: false, error: String(err?.message || err) });
          }
          return;
        }

        if (req.method === 'GET' && (subPath === '/outline' || subPath === '/')) {
          const sessionId = requireDshSessionId(url.searchParams.get('sessionId'));
          if (!sessionId) {
            sendJson(res, 400, { ok: false, error: 'A sessionId is required.' });
            return;
          }
          const lens = url.searchParams.get('lens') || 'all';
          const syncParam = url.searchParams.get('sync');
          const wantsSync = syncParam === '1' || syncParam === 'true';
          const sessionsSvc = sessions || getOptionalSvc(ctx, 'sessions');
          const dshSession =
            sessionsSvc && typeof sessionsSvc.get === 'function' ? sessionsSvc.get(sessionId) : undefined;
          let session;
          if (wantsSync && dshSession) {
            const cwd = resolveDshCwd(ctx, dshSession);
            const descendants = await listDshDescendants(ctx, sessionId);
            const agentTeam = readDshAgentTeam(ctx, dshSession);
            session = syncSessionFromDsh(sessionId, {
              dshSession,
              cwd,
              descendants,
              sessionsService: sessionsSvc,
              agentTeam
            });
          } else {
            session = loadSessionReadOnly(sessionId);
          }
          const since = Number(url.searchParams.get('since'));
          const updateInfo = updateChecker.getUpdateInfo();
          const dismissedUpdate = updateInfo ? null : updateChecker.getUpdateInfo({ includeDismissed: true });
          const refineProgress = refineOrchestrator.getProgress(sessionId);
          if (Number.isFinite(since) && since > 0 && since === session.updatedAt) {
            sendJson(res, 200, {
              ok: true,
              unchanged: true,
              updatedAt: session.updatedAt,
              ...(updateInfo ? { updateInfo } : {}),
              ...(dismissedUpdate ? { dismissedUpdate } : {}),
              ...(refineProgress ? { refineProgress } : {})
            });
            return;
          }
          const parentSession = resolveParentSession(dshSession);
          sendJson(res, 200, {
            ok: true,
            ...(refineProgress ? { refineProgress } : {}),
            value: {
              ...buildOutlinePayload(session, lens, {
                includeMarkdown: !wantsSync,
                parentSession
              }),
              updateInfo,
              ...(dismissedUpdate ? { dismissedUpdate } : {})
            }
          });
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
          const upRes = await handleUpdateAction(updateChecker, action, body);
          if (upRes) {
            sendJson(res, upRes.status, upRes.body);
            return;
          }
          const expRes = handleBoardExportAction(body);
          if (expRes) {
            sendJson(res, expRes.status, expRes.body);
            return;
          }
          if (action === 'rename' && body.target === 'global_board') {
            const scopeKey = String(body.scopeKey || '').trim() || 'default';
            const title = writeGlobalBoardTitle(getStoreDir(), scopeKey, body.title);
            globalBoard.invalidate();
            sendJson(res, 200, { ok: true, value: { scopeKey, title } });
            return;
          }
          const sid = requireDshSessionId(action === 'rename' && body.targetSessionId ? body.targetSessionId : body.sessionId);
          if (!sid) {
            sendJson(res, 400, { ok: false, error: 'A sessionId is required.' });
            return;
          }
          const sessionsSvc = sessions || getOptionalSvc(ctx, 'sessions');
          const llmSvc = llm || getOptionalSvc(ctx, 'llm');
          const dshSession =
            sessionsSvc && typeof sessionsSvc.get === 'function' ? sessionsSvc.get(sid) : undefined;
          const parentSession = resolveParentSession(dshSession);

          if (action === 'rename') {
            const nodeId = typeof body.nodeId === 'string' && body.nodeId ? body.nodeId : (typeof body.id === 'string' ? body.id : '');
            const payload = nodeId
              ? renameNodeTitle(sid, nodeId, body.title)
              : renameSessionTitle(sid, body.title);
            globalBoard.invalidate();
            sendJson(res, 200, { ok: true, value: { ...payload, parentSession } });
            return;
          }

          if (action === 'mark') {
            if (!body.id || typeof body.id !== 'string' || !body.id.trim()) {
              sendJson(res, 400, { ok: false, error: 'Marking requires a node id.' });
              return;
            }
            const payload = updateNodeFlags(sid, body.id, body);
            sendJson(res, 200, { ok: true, value: { ...payload, parentSession } });
            return;
          }
          if (action === 'record') {
            const payload = recordTurnNode({ ...body, sessionId: sid });
            sendJson(res, 200, { ok: true, value: { ...payload, parentSession } });
            return;
          }
          if (action === 'regroup') {
            const payload = regroupOutlineNodes(sid, body.mappings || []);
            sendJson(res, 200, { ok: true, value: { ...payload, parentSession } });
            return;
          }
          if (action === 'clear') {
            const descendants = await listDshDescendants(ctx, sid);
            const agentTeam = readDshAgentTeam(ctx, dshSession);
            const syncSig = computeDshSyncSig(dshSession, descendants, agentTeam);
            const payload = clearOutlineSession(sid, { syncSig });
            globalBoard.invalidate();
            sendJson(res, 200, { ok: true, value: { ...payload, parentSession } });
            return;
          }
          if (action === 'backfill') {
            // B: quick flat nodes + tool evidence + subagent branches (no LLM).
            const cwd = resolveDshCwd(ctx, dshSession);
            const descendants = await listDshDescendants(ctx, sid);
            const agentTeam = readDshAgentTeam(ctx, dshSession);
            const messages =
              dshSession && typeof dshSession.deriveMessages === 'function'
                ? dshSession.deriveMessages()
                : [];
            const events =
              dshSession && typeof dshSession.snapshotEvents === 'function'
                ? dshSession.snapshotEvents()
                : [];
            const syncSig = computeDshSyncSig(dshSession, descendants, agentTeam);
            const payload = backfillOutline(sid, messages, {
              cwd,
              events,
              descendants,
              sessionsService: sessionsSvc,
              agentTeam,
              syncSig
            });
            sendJson(res, 200, { ok: true, value: { ...payload, parentSession } });
            return;
          }
          if (action === 'refine_apply') {
            if (!Array.isArray(body.topics) || body.topics.length === 0) {
              sendJson(res, 400, { ok: false, error: 'refine_apply: topics must be a non-empty array' });
              return;
            }
            try {
              const cwd = resolveDshCwd(ctx, dshSession);
              const descendants = await listDshDescendants(ctx, sid);
              const agentTeam = readDshAgentTeam(ctx, dshSession);
              const transcriptTurns = dshSession ? buildFreshTurns(dshSession, cwd) : [];
              const parentEvents =
                dshSession && typeof dshSession.snapshotEvents === 'function' ? dshSession.snapshotEvents() : [];
              const syncSig = computeDshSyncSig(dshSession, descendants, agentTeam);
              const payload = refineOutline(sid, body.topics, {
                cwd,
                sessionTitle: typeof body.sessionTitle === 'string' ? body.sessionTitle : '',
                flow: Object.prototype.hasOwnProperty.call(body, 'flow') ? body.flow : null,
                transcriptTurns,
                descendants,
                sessionsService: sessionsSvc,
                agentTeam,
                parentEvents,
                syncSig
              });
              globalBoard.invalidate();
              sendJson(res, 200, { ok: true, value: { ...payload, parentSession } });
            } catch (err) {
              sendJson(res, 400, { ok: false, error: String((err && err.message) || err) });
            }
            return;
          }
          if (action === 'auto_refine_control') {
            sendJson(res, 200, { ok: true, active: refineOrchestrator.controlAuto(sid, body.auto?.id, body.cancel) });
            return;
          }
          if (action === 'refine') {
            // C: lossless LLM-generated 3-level topic tree from the conversation history.
            if (!dshSession || typeof dshSession.deriveMessages !== 'function') {
              sendJson(res, 400, { ok: false, error: 'refine: conversation session not found' });
              return;
            }
            if (!llmSvc || typeof llmSvc.prepareCall !== 'function') {
              sendJson(res, 400, { ok: false, error: 'refine: LLM service unavailable' });
              return;
            }
            try {
              const cwd = resolveDshCwd(ctx, dshSession);
              const parentEvents =
                typeof dshSession.snapshotEvents === 'function' ? dshSession.snapshotEvents() : [];
              const descendants = await listDshDescendants(ctx, sid);
              const agentTeam = readDshAgentTeam(ctx, dshSession);
              const freshTurns = buildFreshTurns(dshSession, cwd);
              const existing = loadSession(sid);
              const inputNodes =
                freshTurns.length > 0
                  ? attachDshBranches(freshTurns, {
                      sessionId: sid,
                      descendants,
                      sessionsService: sessionsSvc,
                      agentTeam,
                      parentCwd: cwd,
                      parentEvents
                    })
                  : existing.nodes || [];
              const forceFull = Boolean(body.forceFull);
              const payload = await refineOrchestrator.run({
                sessionId: sid,
                session: existing,
                baseNodes: inputNodes,
                compactions: existing.compactions || [],
                forceFull,
                auto: body.auto,
                compactSchema: true,
                maxChars: REFINE_MAX_CHARS,
                executePrompt: ({ systemPrompt, userBody, hooks }) =>
                  refineWithLlm(llmSvc, dshSession, { systemPrompt, userBody }, hooks),
                applyResult: ({ topics, sessionTitle, flow }) => {
                  const latestTurns = buildFreshTurns(dshSession, cwd);
                  if (body.auto && (completedTranscriptTurn(latestTurns) !== body.auto.turn || !loadSession(sid).nodes.length)) {
                    throw new Error('Conversation changed during automatic Refine.');
                  }
                  const syncSig = computeDshSyncSig(dshSession, descendants, agentTeam);
                  return refineOutline(sid, topics, {
                    cwd,
                    sessionTitle,
                    flow,
                    transcriptTurns: latestTurns,
                    descendants,
                    sessionsService: sessionsSvc,
                    agentTeam,
                    parentEvents,
                    syncSig
                  });
                }
              });
              globalBoard.invalidate();
              sendJson(res, 200, { ok: true, value: { ...payload, parentSession } });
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
