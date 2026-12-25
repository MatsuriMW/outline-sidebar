#!/usr/bin/env node
import { recordHookEvent } from './agy-session-io.mjs';

/**
 * Official Antigravity Lifecycle Hook Handler (SessionStart & PostToolUse).
 *
 * Compliance guarantees:
 * - Reads ONLY the standard JSON payload piped on stdin by Antigravity.
 * - Makes ZERO network calls, ZERO LLM invocations, and NEVER accesses auth tokens.
 * - Fails open (exits 0 with `{}`) so it never interrupts or blocks the user's session.
 */
async function main() {
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (raw) {
    try {
      const payload = JSON.parse(raw);
      recordHookEvent(payload);
    } catch {
      // Fail open on malformed JSON
    }
  }
  process.stdout.write('{}\n');
}

main().catch(() => {
  process.stdout.write('{}\n');
  process.exit(0);
});
