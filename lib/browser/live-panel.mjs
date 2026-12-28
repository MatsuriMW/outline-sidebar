export function createLivePanel({ visible, busy, refine, control }) {
  let session = '';
  let after = null;
  let run = null;
  let pending = null;
  let timer;
  let heartbeat;

  function stop() {
    clearTimeout(timer);
    clearInterval(heartbeat);
    if (run) control(session, run, true);
    session = '';
    after = pending = run = null;
  }

  async function start() {
    if (!visible()) return stop();
    if (!pending || run) return;
    if (busy()) {
      timer = setTimeout(start, 500);
      return;
    }
    const ticket = pending;
    pending = null;
    run = ticket;
    after = ticket.turn;
    heartbeat = setInterval(() => {
      if (visible()) control(session, ticket, false);
      else stop();
    }, 3000);
    try {
      await refine(ticket);
    } finally {
      if (run === ticket) {
        clearInterval(heartbeat);
        run = null;
        if (pending) timer = setTimeout(start, 500);
      }
    }
  }

  function observe(id, live, opts) {
    if (!id || !visible()) return stop();
    if (!live || !Number.isInteger(live.turn)) return;
    const allowExisting = Boolean(opts && opts.allowExisting);
    if (session !== id || live.turn < after) stop();
    session = id;
    if (run && live.turn > run.turn) {
      clearInterval(heartbeat);
      control(session, run, true);
      after = run.after;
      run = null;
    }
    // Only turns completed while this panel was visible may start a model call unless explicitly allowed.
    if (after === null) {
      after = allowExisting && live.complete && live.pending
        ? 0
        : Math.max(0, live.turn - (live.complete ? 0 : 1));
    } else if (allowExisting && live.complete && live.pending && !run && after > 0) {
      after = 0;
    }
    if (!live.pending && live.complete) after = live.turn;
    if (!live.complete || live.turn <= after || !live.pending) {
      clearTimeout(timer);
      pending = null;
      return;
    }
    if (pending?.turn === live.turn && pending?.after === after) return;
    clearTimeout(timer);
    pending = { turn: live.turn, after, id: Date.now().toString(36) + Math.random().toString(36).slice(2) };
    timer = setTimeout(start, 600);
  }

  function cancelPending() {
    clearTimeout(timer);
    if (pending && !run && after === 0) after = pending.turn;
    pending = null;
  }

  return { observe, stop, cancelPending, bound: (id) => id === session && after !== null };
}
