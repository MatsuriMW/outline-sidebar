---
name: outline
description: >-
  Open the Outline Sidebar right-hand panel for the current WorkBuddy session (/outline),
  or export, regroup, refine, and clear the 3-level conversation cognitive map.
---
# Outline Sidebar Skill (`/outline`)

Keep each WorkBuddy session's cognitive map clean, strictly isolated per `sessionId`, and bounded to 3 levels (`MAX_DEPTH = 2`).

For `/outline global`, call `outline_open` with `view: "global"` and the current `sessionId`. Do not select another session or issue a Refine call.

1. **Auto-Open & Manual Open (`/outline`, `/outline open`, or explicit request)**:
   - On the first substantive reply of a brand-new session (only once; do NOT repeat on later turns), call `outline_open` with `{ "sessionId": "<sessionId>" }` (using the `sessionId` injected by `SessionStart`, or `{}` if unavailable) so the Outline right-hand panel opens automatically.
   - Whenever the user invokes `/outline`, `/outline open`, or asks to show the outline, call `outline_open` the same way (the right-hand panel auto-binds via `host/getWBCurrentSessionId`).
   - Do NOT call `outline_record_turn` on routine turns — the Outline panel automatically syncs WorkBuddy's local JSONL transcript, file edits, command verification, and artifacts in the background.
   - If the user explicitly asks to print the outline as text inside the chat (e.g., `/outline text`), call `outline_get` with `{ "sessionId": "<sessionId>" }`.
2. **Export (`/outline export`)**:
   - Call `outline_export` with `{ "sessionId": "<sessionId>", "lens": "all" | "qa" | "conclusions" | "open" }`.
3. **Regroup / Refine (`/outline regroup`, `/outline refine`, or Refine button)**:
   - Inspect existing nodes via `outline_get` and call `outline_regroup` with `{ "sessionId": "<sessionId>", "mappings": [...] }`.
   - When asked to refine the current session into a 3-level topic tree (or when receiving an `[Outline Refine]` request), call `outline_refine_apply` with `{ "sessionId": "<sessionId>", "sessionTitle": "<concise title>", "topics": [...] }` (preserving pins, importance, and manual statuses).
4. **Clear (`/outline clear`)**:
   - Only when the user explicitly requests clearing, call `outline_clear` with `{ "sessionId": "<sessionId>", "confirm": true }`.
