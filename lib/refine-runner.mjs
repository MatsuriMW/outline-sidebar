import {
  buildTransientRefinePreview,
  mergeChunkedRefineOutputs,
  mergeIncrementalRefineOutput
} from './outline-core.mjs';
import {
  buildIncrementalRefinePrompt,
  buildIncrementalRefineUserBody,
  buildRefinePrompt,
  buildRefineSystemInstructions,
  createRefineProgressTracker,
  extractIncrementalRefinePlan,
  extractPartialRefineProgress,
  parseRefinedPayloadJson,
  serializeSessionForRefine,
  splitTurnsForParallelRefine
} from './refine-core.mjs';

/**
 * Incremental NDJSON line splitter shared by CLI streaming runners.
 */
export function createNdjsonLineSplitter(onLine) {
  let lineBuf = '';
  return {
    feed(chunk) {
      if (chunk === null || chunk === undefined) return;
      lineBuf += typeof chunk === 'string' ? chunk : chunk.toString('utf8');
      let idx;
      while ((idx = lineBuf.indexOf('\n')) !== -1) {
        const line = lineBuf.slice(0, idx);
        lineBuf = lineBuf.slice(idx + 1);
        if (typeof onLine === 'function') onLine(line);
      }
    },
    flush() {
      if (lineBuf.trim() && typeof onLine === 'function') {
        const tail = lineBuf;
        lineBuf = '';
        onLine(tail);
      } else {
        lineBuf = '';
      }
    }
  };
}

/**
 * Detach stdio listeners and unref a child process so early-resolved CLI calls
 * stop parsing trailing output and never pin the Node event loop.
 */
export function detachChildProcess(child) {
  if (!child || typeof child !== 'object') return;
  for (const stream of [child.stdout, child.stderr]) {
    if (!stream || typeof stream !== 'object') continue;
    try {
      if (typeof stream.removeAllListeners === 'function') stream.removeAllListeners('data');
      if (typeof stream.resume === 'function') stream.resume();
      if (typeof stream.unref === 'function') stream.unref();
    } catch {
      // Best-effort cleanup
    }
  }
  try {
    if (typeof child.unref === 'function') child.unref();
  } catch {
    // Best-effort cleanup
  }
}

function validateAutoTurns(topics, { after, turn }) {
  const covered = new Set();
  function visit(nodes) {
    for (const node of nodes) {
      for (const n of Array.isArray(node?.sourceTurns) ? node.sourceTurns : []) {
        if (!Number.isInteger(n) || n <= after || n > turn) {
          throw new Error('Automatic Refine referenced a turn outside the new range.');
        }
        covered.add(n);
      }
      if (Array.isArray(node?.children)) visit(node.children);
    }
  }
  visit(topics);
  if (covered.size !== turn - after) throw new Error('Automatic Refine omitted a new turn.');
}

function countMainTurns(nodes) {
  if (!Array.isArray(nodes)) return 0;
  return nodes.filter((n) => n && !n.isTopicGroup && n.kind !== 'subagent' && n.kind !== 'swarm').length;
}

/**
 * Shared pure Refine orchestrator supporting single-pass, incremental tail,
 * and parallel chunked Map-Reduce execution across all 4 active hosts.
 */
export function createRefineOrchestrator({ progressTracker } = {}) {
  const inFlight = new Set();
  const automatic = new Map();

  function controlAuto(sessionId, id, cancel = false) {
    const run = automatic.get(sessionId);
    if (!run || run.id !== id || run.controller.signal.aborted) return false;
    clearTimeout(run.timer);
    if (cancel) run.controller.abort();
    else {
      // A destroyed webview cannot reliably send pagehide over MCP.
      run.timer = setTimeout(() => run.controller.abort(), 12000);
      run.timer.unref?.();
    }
    return true;
  }
  const tracker = progressTracker || createRefineProgressTracker();

  return {
    controlAuto,
    getProgress(sessionId) {
      return tracker.get(sessionId);
    },
    isRunning(sessionId) {
      return inFlight.has(String(sessionId || ''));
    },
    async run({
      sessionId,
      session,
      baseNodes,
      compactions = [],
      auto = null,
      forceFull = false,
      compactSchema = false,
      maxChars,
      executePrompt,
      applyResult
    }) {
      const key = String(sessionId || '');
      if (!key) throw new Error('A sessionId is required for Refine.');
      if (inFlight.has(key)) {
        throw new Error('Refinement is already running for this conversation.');
      }
      if (typeof executePrompt !== 'function') {
        throw new Error('Refine orchestrator requires executePrompt.');
      }
      if (auto) {
        const main = (baseNodes || []).filter((n) => n && !n.isTopicGroup && !['subagent', 'swarm'].includes(n.kind));
        if (typeof auto.id !== 'string' || !auto.id || !Number.isInteger(auto.after) || auto.after < 0 ||
            auto.after >= auto.turn || main.length !== auto.turn || !main.at(-1)?.finalReply ||
            session.completedTurn !== auto.turn || session.syncedTurnCount !== auto.turn ||
            (session.refined && !session.hasUnrefinedTurns) || forceFull) {
          throw new Error('No new completed turn for automatic Refine.');
        }
        automatic.set(key, { id: auto.id, controller: new AbortController() });
        controlAuto(key, auto.id);
      }
      const signal = automatic.get(key)?.controller.signal;
      inFlight.add(key);
      try {
        const list = Array.isArray(baseNodes) ? baseNodes : [];
        const plan = !forceFull ? extractIncrementalRefinePlan(session, list, auto?.after) : { isIncremental: false };
        if (auto?.after && (!plan.isIncremental || plan.maxRefinedTurn !== auto.after)) {
          throw new Error('Cannot safely freeze previous turns for automatic Refine.');
        }
        const chunkPlan = !plan.isIncremental
          ? splitTurnsForParallelRefine(list, { compactions })
          : null;
        const totalTurns = plan.isIncremental
          ? plan.newTurnsCount
          : countMainTurns(list);

        tracker.start(key, {
          totalTurns,
          incremental: plan.isIncremental,
          newTurnsCount: plan.isIncremental ? plan.newTurnsCount : 0
        });

        const promptOpts = { compactSchema: Boolean(compactSchema) };
        const systemPrompt = buildRefineSystemInstructions(promptOpts);
        const existingTitle = (session && session.title) || '';
        let finalPayload;

        if (plan.isIncremental) {
          const userBody = buildIncrementalRefineUserBody(plan);
          const prompt = buildIncrementalRefinePrompt(plan, promptOpts);
          tracker.setStage(key, 'analyzing');
          const buildPreview = ({ sessionTitle, topics }) => {
            const previewTopics = mergeIncrementalRefineOutput(
              plan,
              { topics, sessionTitle, flow: null },
              existingTitle
            ).topics;
            return buildTransientRefinePreview(list, previewTopics, sessionTitle || existingTitle);
          };
          const rawOutput = await executePrompt({
            mode: 'incremental',
            prompt,
            systemPrompt,
            userBody,
            plan,
            hooks: {
              signal,
              onStage: (stage) => tracker.setStage(key, stage),
              onDelta: (accText) => tracker.updateFromStream(key, accText, buildPreview),
              resetProgress: () => tracker.reset(key, 'analyzing')
            }
          });
          tracker.setStage(key, 'applying');
          const parsedDelta = parseRefinedPayloadJson(rawOutput);
          if (auto) validateAutoTurns(parsedDelta.topics, { after: plan.maxRefinedTurn, turn: auto.turn });
          finalPayload = mergeIncrementalRefineOutput(plan, parsedDelta, existingTitle);
        } else if (chunkPlan && chunkPlan.chunks.length > 1) {
          tracker.setStage(key, 'analyzing');
          const chunkStates = chunkPlan.chunks.map(() => ({
            parsedTopicsCount: 0,
            parsedTurnsCount: 0,
            completedTopics: [],
            topicTitles: [],
            sessionTitle: '',
            hasFlowStarted: false
          }));
          let lastCombinedTopicCount = 0;
          const syncChunkProgress = (chunkIdx, accText) => {
            const parsed = extractPartialRefineProgress(accText);
            chunkStates[chunkIdx] = parsed;
            const combinedTopics = [];
            const combinedTitles = [];
            let parsedTurnsCount = 0;
            let anyFlow = false;
            let liveTitle = existingTitle;
            for (const st of chunkStates) {
              if (!liveTitle && st.sessionTitle) liveTitle = st.sessionTitle;
              if (st.sessionTitle && liveTitle === existingTitle) liveTitle = st.sessionTitle;
              if (st.hasFlowStarted) anyFlow = true;
              parsedTurnsCount += st.parsedTurnsCount || 0;
              for (const t of st.completedTopics || []) combinedTopics.push(t);
              for (const ttl of st.topicTitles || []) {
                if (ttl && !combinedTitles.includes(ttl)) combinedTitles.push(ttl);
              }
            }
            const synthPreview =
              combinedTopics.length > lastCombinedTopicCount
                ? (() => {
                    lastCombinedTopicCount = combinedTopics.length;
                    return buildTransientRefinePreview(list, combinedTopics, liveTitle);
                  })()
                : null;
            const snapshotJson = JSON.stringify({
              sessionTitle: liveTitle,
              topics: combinedTopics
            });
            tracker.updateFromStream(
              key,
              snapshotJson,
              synthPreview ? () => synthPreview : undefined,
              {
                parsedTurnsCount,
                topicTitles: combinedTitles
              }
            );
            if (anyFlow) tracker.setStage(key, 'linking');
          };

          const rawOutputs = await Promise.all(
            chunkPlan.chunks.map((chunk, idx) => {
              const anchorPrefix =
                Array.isArray(chunk.priorAnchors) && chunk.priorAnchors.length > 0
                  ? `Read-only prior anchors (DO NOT create topic nodes for these earlier turns; reference ONLY for cross-segment flow.edges):\n${JSON.stringify(chunk.priorAnchors)}\n\n`
                  : '';
              const userBody = `${anchorPrefix}Conversation turns JSON (segment ${idx + 1}/${chunkPlan.chunks.length}, turns ${chunk.turnStart}..${chunk.turnEnd}; map ONLY these exact turn numbers):\n${chunk.serializedTurns}`;
              const prompt = `${systemPrompt}\n\n${userBody}`;
              return executePrompt({
                mode: 'chunk',
                chunkIndex: idx,
                totalChunks: chunkPlan.chunks.length,
                chunk,
                prompt,
                systemPrompt,
                userBody,
                hooks: {
                  signal,
                  onStage: (stage) => {
                    if (stage === 'analyzing') tracker.setStage(key, 'analyzing');
                  },
                  onDelta: (accText) => syncChunkProgress(idx, accText)
                }
              });
            })
          );
          tracker.setStage(key, 'applying');
          const parsedChunks = rawOutputs.map((raw) => parseRefinedPayloadJson(raw));
          finalPayload = mergeChunkedRefineOutputs(parsedChunks, existingTitle);
        } else {
          const serialized = serializeSessionForRefine(list, maxChars, { compactions });
          if (serialized === '[]') {
            throw new Error('No conversation turns available to refine.');
          }
          const userBody = `Conversation turns JSON:\n${serialized}`;
          const prompt = buildRefinePrompt(serialized, promptOpts);
          tracker.setStage(key, 'analyzing');
          const buildPreview = ({ sessionTitle, topics }) =>
            buildTransientRefinePreview(list, topics, sessionTitle || existingTitle);
          const rawOutput = await executePrompt({
            mode: 'single',
            prompt,
            systemPrompt,
            userBody,
            hooks: {
              signal,
              onStage: (stage) => tracker.setStage(key, stage),
              onDelta: (accText) => tracker.updateFromStream(key, accText, buildPreview),
              resetProgress: () => tracker.reset(key, 'analyzing')
            }
          });
          tracker.setStage(key, 'applying');
          finalPayload = parseRefinedPayloadJson(rawOutput);
        }

        signal?.throwIfAborted();
        if (auto && !plan.isIncremental) validateAutoTurns(finalPayload.topics, auto);
        if (typeof applyResult === 'function') {
          return await applyResult(finalPayload);
        }
        return finalPayload;
      } finally {
        clearTimeout(automatic.get(key)?.timer);
        automatic.delete(key);
        tracker.clear(key);
        inFlight.delete(key);
      }
    }
  };
}
