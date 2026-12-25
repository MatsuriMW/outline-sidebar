import { spawn } from 'node:child_process';
import os from 'node:os';
import { createNdjsonLineSplitter, detachChildProcess } from '../lib/refine-runner.mjs';

const DEFAULT_IDLE_TTL_MS = 8 * 60 * 1000;
const DEFAULT_MAX_BOUND_WORKERS = 2;
const DEFAULT_MAX_TURNS_PER_WORKER = 6;
const DEFAULT_TIMEOUT_MS = 90000;
const DEFAULT_DRAIN_TIMEOUT_MS = 10000;

/**
 * Per-conversation warm `agy --input-format stream-json --output-format stream-json` worker pool.
 *
 * Security & cost invariants:
 * - Zero hidden LLM calls: `prewarmStandby` spawns at most one idle process sitting at `init`
 *   with ZERO stdin written until the user explicitly clicks Refine.
 * - Strict single-session isolation: once a standby worker serves a turn for `conversationId`,
 *   it is bound exclusively to that `conversationId` and is never reused for another conversation.
 */
export function createAgyWorkerPool({
  resolveBin,
  parseChunk,
  parsePayload,
  spawnFn = spawn,
  idleTtlMs = DEFAULT_IDLE_TTL_MS,
  maxBoundWorkers = DEFAULT_MAX_BOUND_WORKERS,
  maxTurnsPerWorker = DEFAULT_MAX_TURNS_PER_WORKER,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  drainTimeoutMs = DEFAULT_DRAIN_TIMEOUT_MS
} = {}) {
  let standby = null; // { model, proc, splitter, idleTimer, closed, onLineRef }
  const boundWorkers = new Map(); // conversationId -> worker entry
  let exitHookRegistered = false;

  function clearIdleTimer(worker) {
    if (worker && worker.idleTimer) {
      clearTimeout(worker.idleTimer);
      worker.idleTimer = null;
    }
  }

  function clearDrainTimer(worker) {
    if (worker && worker.drainTimer) {
      clearTimeout(worker.drainTimer);
      worker.drainTimer = null;
    }
  }

  function clearTimers(worker) {
    clearIdleTimer(worker);
    clearDrainTimer(worker);
  }

  function killWorker(worker) {
    if (!worker || worker.disposed) return;
    worker.disposed = true;
    worker.closed = true;
    clearTimers(worker);
    try {
      if (worker.proc && worker.proc.stdin && !worker.proc.stdin.destroyed) {
        worker.proc.stdin.end();
      }
    } catch {
      // Best effort
    }
    try {
      detachChildProcess(worker.proc);
      if (worker.proc && typeof worker.proc.kill === 'function') {
        worker.proc.kill('SIGTERM');
      }
    } catch {
      // Best effort
    }
  }

  function ensureExitHook() {
    if (exitHookRegistered || typeof process === 'undefined' || typeof process.once !== 'function') return;
    exitHookRegistered = true;
    process.once('exit', () => {
      disposeAll();
    });
  }

  function setWorkerRef(worker, active) {
    const proc = worker && worker.proc;
    if (!proc) return;
    const method = active ? 'ref' : 'unref';
    try {
      if (typeof proc[method] === 'function') proc[method]();
    } catch {
      // Ignore
    }
    for (const stream of [proc.stdin, proc.stdout, proc.stderr]) {
      try {
        if (stream && typeof stream[method] === 'function') stream[method]();
      } catch {
        // Ignore
      }
    }
  }

  function spawnWorker(model) {
    const bin = resolveBin();
    const args = [
      '--disable-slash-commands',
      '--model',
      model,
      '--input-format',
      'stream-json',
      '--output-format',
      'stream-json'
    ];
    const isJsScript = /\.(?:mjs|js|cjs)$/i.test(bin);
    const cmd = isJsScript ? process.execPath : bin;
    const cmdArgs = isJsScript ? [bin, ...args] : args;
    const proc = spawnFn(cmd, cmdArgs, {
      cwd: os.tmpdir(),
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env },
      windowsHide: true
    });

    const worker = {
      model,
      proc,
      splitter: null,
      idleTimer: null,
      drainTimer: null,
      stderr: '',
      turns: 0,
      busy: false,
      closed: false,
      disposed: false,
      sawInit: false,
      conversationId: '',
      lastUsedAt: Date.now(),
      onLineRef: null,
      onErrorRef: null,
      onCloseRef: null
    };

    worker.splitter = createNdjsonLineSplitter((line) => {
      const parsed = parseChunk(line);
      if (parsed && parsed.kind === 'init') worker.sawInit = true;
      if (typeof worker.onLineRef === 'function') worker.onLineRef(line, parsed);
    });

    if (proc && proc.stdin && typeof proc.stdin.on === 'function') {
      proc.stdin.on('error', () => {
        // Swallow EPIPE when child exits before consuming stdin; close/error handlers reject cleanly.
      });
    }
    if (proc && proc.stdout && typeof proc.stdout.on === 'function') {
      proc.stdout.on('data', (chunk) => {
        if (!worker.disposed) worker.splitter.feed(chunk);
      });
    }
    if (proc && proc.stderr && typeof proc.stderr.on === 'function') {
      proc.stderr.on('data', (chunk) => {
        if (worker.stderr.length < 16 * 1024) {
          worker.stderr += typeof chunk === 'string' ? chunk : chunk.toString('utf8');
        }
      });
    }
    if (proc && typeof proc.on === 'function') {
      proc.on('error', (err) => {
        worker.closed = true;
        clearTimers(worker);
        if (worker.conversationId && boundWorkers.get(worker.conversationId) === worker) {
          boundWorkers.delete(worker.conversationId);
        }
        if (standby === worker) standby = null;
        if (typeof worker.onErrorRef === 'function') worker.onErrorRef(err);
      });
      proc.on('close', (code) => {
        worker.closed = true;
        clearTimers(worker);
        if (worker.conversationId && boundWorkers.get(worker.conversationId) === worker) {
          boundWorkers.delete(worker.conversationId);
        }
        if (standby === worker) standby = null;
        if (typeof worker.onCloseRef === 'function') worker.onCloseRef(code);
      });
    }

    // Start unref'd while sitting idle/standby so it never pins the event loop;
    // `runTurn` re-refs the worker for the duration of an active request.
    setWorkerRef(worker, false);
    ensureExitHook();
    return worker;
  }

  function scheduleIdleDispose(worker, onExpire) {
    clearIdleTimer(worker);
    if (!Number.isFinite(idleTtlMs) || idleTtlMs <= 0) return;
    worker.idleTimer = setTimeout(() => {
      if (worker.busy || worker.disposed) return;
      onExpire();
      killWorker(worker);
    }, idleTtlMs);
    if (worker.idleTimer && typeof worker.idleTimer.unref === 'function') {
      worker.idleTimer.unref();
    }
  }

  function evictExcessBoundWorkers() {
    while (boundWorkers.size > maxBoundWorkers) {
      let oldestId = '';
      let oldestAt = Infinity;
      for (const [cid, w] of boundWorkers.entries()) {
        if (w.busy) continue;
        if (w.lastUsedAt < oldestAt) {
          oldestAt = w.lastUsedAt;
          oldestId = cid;
        }
      }
      if (!oldestId) break;
      const victim = boundWorkers.get(oldestId);
      boundWorkers.delete(oldestId);
      killWorker(victim);
    }
  }

  function prewarmStandby(model) {
    if (!model) return false;
    if (standby && !standby.closed && !standby.disposed && standby.model === model) {
      return false;
    }
    if (standby) {
      killWorker(standby);
      standby = null;
    }
    const worker = spawnWorker(model);
    standby = worker;
    scheduleIdleDispose(worker, () => {
      if (standby === worker) standby = null;
    });
    return true;
  }

  function acquireWorker(conversationId, model) {
    const existing = boundWorkers.get(conversationId);
    if (existing) {
      if (
        !existing.closed &&
        !existing.disposed &&
        !existing.busy &&
        existing.model === model &&
        existing.turns < maxTurnsPerWorker
      ) {
        clearIdleTimer(existing);
        return existing;
      }
      boundWorkers.delete(conversationId);
      killWorker(existing);
    }

    if (standby && !standby.closed && !standby.disposed && standby.model === model) {
      const claimed = standby;
      standby = null;
      clearIdleTimer(claimed);
      claimed.conversationId = conversationId;
      boundWorkers.set(conversationId, claimed);
      evictExcessBoundWorkers();
      return claimed;
    }

    const fresh = spawnWorker(model);
    fresh.conversationId = conversationId;
    boundWorkers.set(conversationId, fresh);
    evictExcessBoundWorkers();
    return fresh;
  }

  async function runTurn(conversationId, prompt, model, hooks = {}) {
    const key = String(conversationId || '');
    if (!key) throw new Error('A conversationId is required for warm AGY worker.');
    const worker = acquireWorker(key, model);
    worker.busy = true;
    worker.lastUsedAt = Date.now();
    worker.stderr = '';
    setWorkerRef(worker, true);

    return new Promise((resolve, reject) => {
      let streamText = '';
      let finalResult = '';
      let finalStatus = '';
      let finalError = '';
      let settled = false;
      let drainAfterEarlyDone = false;

      const clearHandlers = () => {
        worker.onLineRef = null;
        worker.onErrorRef = null;
        worker.onCloseRef = null;
      };

      const finishError = (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        clearHandlers();
        worker.busy = false;
        if (boundWorkers.get(key) === worker) boundWorkers.delete(key);
        killWorker(worker);
        reject(err instanceof Error ? err : new Error(String(err || 'Warm AGY worker failed').slice(0, 240)));
      };

      const finishSuccess = (outputText, { keepAlive = true } = {}) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        worker.turns += 1;
        worker.lastUsedAt = Date.now();
        if (!keepAlive || worker.turns >= maxTurnsPerWorker || worker.closed || worker.disposed) {
          clearHandlers();
          worker.busy = false;
          if (boundWorkers.get(key) === worker) boundWorkers.delete(key);
          killWorker(worker);
        } else {
          // Wait quietly for trailing result event before unlocking worker for the next turn.
          worker.onErrorRef = () => {
            clearHandlers();
            worker.busy = false;
            if (boundWorkers.get(key) === worker) boundWorkers.delete(key);
          };
          worker.onCloseRef = () => {
            clearHandlers();
            worker.busy = false;
            if (boundWorkers.get(key) === worker) boundWorkers.delete(key);
          };
          if (!drainAfterEarlyDone) {
            clearHandlers();
            worker.busy = false;
            setWorkerRef(worker, false);
            scheduleIdleDispose(worker, () => {
              if (boundWorkers.get(key) === worker) boundWorkers.delete(key);
            });
          } else {
            setWorkerRef(worker, false);
            clearDrainTimer(worker);
            if (Number.isFinite(drainTimeoutMs) && drainTimeoutMs > 0) {
              worker.drainTimer = setTimeout(() => {
                worker.drainTimer = null;
                if (worker.disposed) return;
                clearHandlers();
                worker.busy = false;
                if (boundWorkers.get(key) === worker) boundWorkers.delete(key);
                killWorker(worker);
              }, drainTimeoutMs);
              if (worker.drainTimer && typeof worker.drainTimer.unref === 'function') {
                worker.drainTimer.unref();
              }
            }
            worker.onLineRef = (_line, parsed) => {
              if (parsed && parsed.kind === 'result') {
                clearDrainTimer(worker);
                clearHandlers();
                worker.busy = false;
                scheduleIdleDispose(worker, () => {
                  if (boundWorkers.get(key) === worker) boundWorkers.delete(key);
                });
              }
            };
          }
        }
        resolve(outputText);
      };

      const timer = setTimeout(() => {
        finishError(new Error('Warm AGY refine timed out.'));
      }, timeoutMs);

      worker.onLineRef = (_line, parsed) => {
        if (!parsed) return;
        if (parsed.kind === 'init') {
          if (typeof hooks.onStage === 'function') hooks.onStage('analyzing');
        } else if (parsed.kind === 'delta') {
          if (parsed.text) {
            streamText += parsed.text;
            if (typeof hooks.onDelta === 'function') hooks.onDelta(streamText);
          }
          if (parsed.done && !settled && streamText.trim()) {
            try {
              parsePayload(streamText);
              drainAfterEarlyDone = true;
              finishSuccess(streamText, { keepAlive: true });
            } catch {
              // Wait for terminal result event
            }
          }
        } else if (parsed.kind === 'result') {
          finalStatus = parsed.status || '';
          if (parsed.rawResult) finalResult = parsed.rawResult;
          if (parsed.error) finalError = parsed.error;
          if (finalStatus && finalStatus !== 'SUCCESS' && !finalResult) {
            finishError(new Error(String(finalError || `Refine model status: ${finalStatus}`).slice(0, 240)));
            return;
          }
          const out = finalResult || streamText;
          if (!out.trim()) {
            finishError(new Error('Warm AGY worker returned empty output.'));
            return;
          }
          finishSuccess(out, { keepAlive: true });
        }
      };

      worker.onErrorRef = (err) => {
        finishError(new Error(String((worker.stderr || (err && err.message) || err)).trim().slice(0, 240)));
      };

      worker.onCloseRef = (code) => {
        if (settled) return;
        finishError(new Error(String(worker.stderr || `agy stream-json closed (${code})`).trim().slice(0, 240)));
      };

      try {
        const msg = JSON.stringify({ event: 'user', message: { content: prompt } });
        worker.proc.stdin.write(`${msg}\n`, 'utf8');
      } catch (err) {
        finishError(err);
      }
    });
  }

  function disposeWorker(conversationId) {
    const key = String(conversationId || '');
    const w = boundWorkers.get(key);
    if (!w) return false;
    boundWorkers.delete(key);
    killWorker(w);
    return true;
  }

  function disposeAll() {
    if (standby) {
      const s = standby;
      standby = null;
      killWorker(s);
    }
    for (const [, w] of boundWorkers.entries()) {
      killWorker(w);
    }
    boundWorkers.clear();
  }

  function getStats() {
    return {
      hasStandby: Boolean(standby && !standby.closed && !standby.disposed),
      standbyModel: standby ? standby.model : '',
      boundIds: Array.from(boundWorkers.keys()),
      boundCount: boundWorkers.size
    };
  }

  return { prewarmStandby, runTurn, disposeWorker, disposeAll, getStats };
}
