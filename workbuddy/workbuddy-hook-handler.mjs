#!/usr/bin/env node
// outline-sidebar-workbuddy-hook
import fs from 'node:fs';
import { recordWorkBuddyHookEvent, requireSessionId } from './workbuddy-store.mjs';

function failOpen(obj = {}) {
  process.stdout.write(`${JSON.stringify(obj)}\n`);
  process.exit(0);
}

try {
  const raw = fs.readFileSync(0, 'utf8').trim();
  if (!raw) failOpen();
  const payload = JSON.parse(raw);
  recordWorkBuddyHookEvent(payload);

  const eventName = String(payload.hook_event_name || payload.hookEventName || '');
  if (eventName === 'SessionStart') {
    let sid = '';
    try {
      sid = requireSessionId(payload.session_id || payload.sessionId || payload.conversationId);
    } catch {
      sid = '';
    }
    if (sid) {
      failOpen({
        hookSpecificOutput: {
          hookEventName: 'SessionStart',
          additionalContext:
            `[Outline Sidebar] Active WorkBuddy sessionId is "${sid}". ` +
            'Do NOT call outline_record_turn on routine turns (the sidebar auto-syncs the local JSONL transcript). ' +
            `On the first substantive reply of this new session (only once; do NOT repeat on later turns unless the user invokes /outline or asks to open/show the outline), call outline_open with sessionId="${sid}" so the Outline right-hand panel opens automatically.`
        }
      });
    }
  }
  failOpen();
} catch {
  failOpen();
}
