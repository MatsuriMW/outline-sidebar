export const GLOBAL_AUTO_REFINE_COOLDOWN_MS = 3 * 60 * 1000;
export const SINGLE_BOARD_AUTO_REFINE_MIN_TURNS = 4;
export const GLOBAL_AUTO_REFINE_STORAGE_KEY = 'outline-board-auto-refine:global-entry-at';

export function shouldAutoRefineSingleBoard({ viewMode, liveTurn, minTurns = SINGLE_BOARD_AUTO_REFINE_MIN_TURNS } = {}) {
  return Boolean(
    viewMode === 'board' &&
    liveTurn &&
    typeof liveTurn === 'object' &&
    Number.isInteger(liveTurn.turn) &&
    liveTurn.turn >= minTurns &&
    liveTurn.complete === true &&
    liveTurn.pending === true
  );
}

export function createBoardAutoRefineController({
  storage = null,
  storageKey = GLOBAL_AUTO_REFINE_STORAGE_KEY,
  now = () => Date.now(),
  cooldownMs = GLOBAL_AUTO_REFINE_COOLDOWN_MS,
  minTurns = SINGLE_BOARD_AUTO_REFINE_MIN_TURNS
} = {}) {
  let lastGlobalRefineAt = 0;
  const attemptedSingleTurns = new Map();

  function readStoredTimestamp() {
    if (!storage || typeof storage.getItem !== 'function') return 0;
    try {
      const raw = Number(storage.getItem(storageKey));
      return Number.isFinite(raw) && raw > 0 ? raw : 0;
    } catch {
      return 0;
    }
  }

  function writeStoredTimestamp(ts) {
    if (!storage || typeof storage.setItem !== 'function') return;
    try {
      storage.setItem(storageKey, String(ts));
    } catch {
      // Sandboxed webviews may block storage; keep in-memory timestamp.
    }
  }

  function getLastGlobalRefineAt() {
    const stored = readStoredTimestamp();
    if (stored > lastGlobalRefineAt) lastGlobalRefineAt = stored;
    return lastGlobalRefineAt;
  }

  function getGlobalCooldownRemainingMs(currentTime = now()) {
    const lastAt = getLastGlobalRefineAt();
    if (lastAt <= 0) return 0;
    const elapsed = currentTime - lastAt;
    if (elapsed < 0) return 0;
    return Math.max(0, cooldownMs - elapsed);
  }

  function recordGlobalRefine(currentTime = now()) {
    if (!Number.isFinite(currentTime) || currentTime <= 0) return;
    lastGlobalRefineAt = currentTime;
    writeStoredTimestamp(currentTime);
  }

  function consumeGlobalEntryAutoRefine({ canSynthesize = false, isSynthesizing = false, currentTime = now() } = {}) {
    if (!canSynthesize || isSynthesizing) {
      return { shouldRefine: false, reason: 'ineligible', remainingMs: 0 };
    }
    const remainingMs = getGlobalCooldownRemainingMs(currentTime);
    if (remainingMs > 0) {
      return { shouldRefine: false, reason: 'cooldown', remainingMs };
    }
    recordGlobalRefine(currentTime);
    return { shouldRefine: true, reason: 'entry', remainingMs: 0 };
  }

  function evaluateSingleBoard({
    sessionId = '',
    viewMode = 'tree',
    visible = false,
    refining = false,
    liveTurn = null
  } = {}) {
    if (!sessionId || !visible || refining) {
      return { shouldRefine: false, reason: 'inactive' };
    }
    if (liveTurn && Number.isInteger(liveTurn.turn)) {
      const prev = attemptedSingleTurns.get(sessionId) || 0;
      if (liveTurn.turn < prev) attemptedSingleTurns.delete(sessionId);
    }
    if (!shouldAutoRefineSingleBoard({ viewMode, liveTurn, minTurns })) {
      return { shouldRefine: false, reason: 'threshold' };
    }
    if ((attemptedSingleTurns.get(sessionId) || 0) >= liveTurn.turn) {
      return { shouldRefine: false, reason: 'already-attempted' };
    }
    return { shouldRefine: true, reason: 'threshold', turn: liveTurn.turn };
  }

  function markSingleBoardAttempted(sessionId, turn) {
    if (!sessionId || !Number.isInteger(turn) || turn <= 0) return;
    const prev = attemptedSingleTurns.get(sessionId) || 0;
    if (turn > prev) attemptedSingleTurns.set(sessionId, turn);
  }

  function resetSession(sessionId) {
    if (sessionId) attemptedSingleTurns.delete(sessionId);
  }

  return {
    getLastGlobalRefineAt,
    getGlobalCooldownRemainingMs,
    recordGlobalRefine,
    consumeGlobalEntryAutoRefine,
    evaluateSingleBoard,
    markSingleBoardAttempted,
    resetSession
  };
}
