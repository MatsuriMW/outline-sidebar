---
name: outline
description: >-
  Open the Outline Sidebar right-hand panel for the current Codex thread (/outline),
  or export, regroup, refine, and clear the 3-level conversation cognitive map.
---
# Outline Sidebar Skill (`/outline`)

Keep each Codex thread's cognitive map clean, strictly isolated per `threadId`, and bounded to 3 levels (`MAX_DEPTH = 2`).

For `/outline global`, call `outline_open` with `view: "global"` and the current `threadId`. Do not select another session or issue a Refine call.

1. **Opening the Panel (`/outline`, `/outline open`, or explicit request)**:
   - If the `SessionStart` hook injected an active `threadId` in context, call `outline_open` with `{ "threadId": "<threadId>" }` when the user invokes `/outline` or asks to open/show the outline (the right-hand `Outline` tab shortcut already auto-binds without extra tool calls).
   - Do NOT call `outline_record_turn` on routine turns — the Outline panel automatically syncs Codex's SQLite/rollout history, file changes, command verification, and subagent branches in the background.
   - If the user explicitly asks to print the outline as text inside the chat (e.g., `/outline text`), call `outline_get` with `{ "threadId": "<threadId>" }`.
2. **Export (`/outline export`)**:
   - Call `outline_export` with `{ "threadId": "<threadId>", "lens": "all" | "qa" | "conclusions" | "open" }`.
3. **Regroup / Refine (`/outline regroup` or Refine button)**:
   - Inspect existing nodes via `outline_get` and call `outline_regroup` with `{ "threadId": "<threadId>", "mappings": [...] }`.
   - When asked to refine the current thread into a 3-level topic tree, call `outline_refine_apply` with `{ "threadId": "<threadId>", "topics": [...] }` (preserving pins, importance, and manual statuses).
4. **Clear (`/outline clear`)**:
   - Only when the user explicitly requests clearing, call `outline_clear` with `{ "threadId": "<threadId>", "confirm": true }`.
