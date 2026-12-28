// Zero-import procedural Web Audio gear-click controller for 5-tier semantic board zoom.
// Shared across AGY, Codex, WorkBuddy (wrapped as window.__OUTLINE_BOARD_SOUND__) and mirrored verbatim in dsh/dsh-client.js.

export const ZOOM_SOUND_STORAGE_KEY = 'outline-sidebar:board-zoom-sound';
export const ZOOM_SOUND_COOLDOWN_MS = 65;

export function createBoardZoomSoundController({
  storage = null,
  audioContextFactory = null,
  nowFn = () => Date.now()
} = {}) {
  let enabled = true;
  if (storage && typeof storage.getItem === 'function') {
    try {
      const raw = storage.getItem(ZOOM_SOUND_STORAGE_KEY);
      if (raw === '0' || raw === 'false') enabled = false;
    } catch (_) {}
  }

  let lastStep = -1;
  let lastPlayedAt = 0;
  let audioCtx = null;
  let noiseBuffer = null;

  function resolveAudioContext() {
    if (audioCtx) return audioCtx;
    let ctx = null;
    if (typeof audioContextFactory === 'function') {
      try {
        ctx = audioContextFactory();
      } catch (_) {
        ctx = null;
      }
    } else if (typeof window !== 'undefined') {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (typeof Ctor === 'function') {
        try {
          ctx = new Ctor();
        } catch (_) {
          ctx = null;
        }
      }
    }
    if (!ctx) return null;
    audioCtx = ctx;
    return audioCtx;
  }

  function ensureNoiseBuffer(ctx) {
    if (noiseBuffer) return noiseBuffer;
    if (typeof ctx.createBuffer !== 'function') return null;
    const sr = Number(ctx.sampleRate) || 44100;
    const len = Math.max(64, Math.round(sr * 0.024));
    const buf = ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      const env = Math.exp((-i / len) * 6.5);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    noiseBuffer = buf;
    return noiseBuffer;
  }

  function playGearClick(stepIndex = 2, direction = 1) {
    const ctx = resolveAudioContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      try {
        const res = ctx.resume();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch (_) {}
    }
    try {
      const t = Number(ctx.currentTime) || 0;
      const idx = Math.max(0, Math.min(4, Math.round(Number(stepIndex) || 0)));
      const up = direction >= 0;

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.85, t);
      master.connect(ctx.destination);

      const buf = ensureNoiseBuffer(ctx);
      if (buf && typeof ctx.createBufferSource === 'function' && typeof ctx.createBiquadFilter === 'function') {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.setValueAtTime(5.5, t);
        filter.frequency.setValueAtTime(up ? 2550 + idx * 165 : 2150 + idx * 130, t);
        const clickGain = ctx.createGain();
        clickGain.gain.setValueAtTime(0.0001, t);
        clickGain.gain.linearRampToValueAtTime(0.075, t + 0.0015);
        clickGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.019);
        src.connect(filter);
        filter.connect(clickGain);
        clickGain.connect(master);
        src.start(t);
        src.stop(t + 0.026);
      }

      if (typeof ctx.createOscillator === 'function') {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        const startFreq = up ? 340 + idx * 32 : 290 + idx * 24;
        const endFreq = up ? 210 + idx * 18 : 155 + idx * 14;
        osc.frequency.setValueAtTime(startFreq, t);
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + 0.02);
        const bodyGain = ctx.createGain();
        bodyGain.gain.setValueAtTime(0.0001, t);
        bodyGain.gain.linearRampToValueAtTime(0.032, t + 0.0015);
        bodyGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.022);
        osc.connect(bodyGain);
        bodyGain.connect(master);
        osc.start(t);
        osc.stop(t + 0.026);
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  function isEnabled() {
    return enabled;
  }

  function setEnabled(next) {
    enabled = Boolean(next);
    if (storage && typeof storage.setItem === 'function') {
      try {
        storage.setItem(ZOOM_SOUND_STORAGE_KEY, enabled ? '1' : '0');
      } catch (_) {}
    }
    return enabled;
  }

  function syncStep(zoom, getStepFn) {
    if (typeof getStepFn !== 'function') return lastStep;
    lastStep = getStepFn(zoom, -1);
    return lastStep;
  }

  function reset() {
    lastStep = -1;
  }

  function onUserZoom(zoom, getStepFn) {
    if (typeof getStepFn !== 'function') return false;
    const nextStep = getStepFn(zoom, lastStep);
    if (lastStep < 0) {
      lastStep = nextStep;
      return false;
    }
    if (nextStep === lastStep) return false;
    const dir = nextStep > lastStep ? 1 : -1;
    lastStep = nextStep;
    if (!enabled) return false;
    const now = nowFn();
    if (now - lastPlayedAt < ZOOM_SOUND_COOLDOWN_MS) return false;
    lastPlayedAt = now;
    return playGearClick(nextStep, dir);
  }

  function dispose() {
    if (audioCtx && typeof audioCtx.close === 'function') {
      try {
        const res = audioCtx.close();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch (_) {}
    }
    audioCtx = null;
    noiseBuffer = null;
  }

  return {
    isEnabled,
    setEnabled,
    syncStep,
    reset,
    playGearClick,
    onUserZoom,
    dispose
  };
}
