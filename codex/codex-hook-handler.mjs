#!/usr/bin/env node
// outline-sidebar-codex-hook
import fs from 'node:fs';
import { recordCodexHookEvent, requireThreadId } from './codex-store.mjs';

function failOpen(obj = {}) {
  process.stdout.write(`${JSON.stringify(obj)}\n`);
  process.exit(0);
}

try {
  const raw = fs.readFileSync(0, 'utf8').trim();
  if (!raw) failOpen();
  const payload = JSON.parse(raw);
  recordCodexHookEvent(payload);

  const eventName = String(payload.hook_event_name || payload.hookEventName || '');
  if (eventName === 'SessionStart') {
    let tid = '';
    try {
      tid = requireThreadId(payload.session_id || payload.thread_id || payload.conversationId);
    } catch {
      tid = '';
    }
    if (tid) {
      failOpen({
        hookSpecificOutput: {
          hookEventName: 'SessionStart',
          additionalContext:
            `[Outline Sidebar] Active Codex threadId is "${tid}". ` +
            'Do NOT call outline_record_turn on routine turns (the sidebar auto-syncs SQLite/rollout). ' +
            `Only when the user invokes /outline or asks to open/show the outline, call outline_open with threadId="${tid}".`
        }
      });
    }
  }
  failOpen();
} catch {
  failOpen();
}
