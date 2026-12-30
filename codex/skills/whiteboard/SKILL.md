---
name: whiteboard
description: >-
  Open Whiteboard for the current Codex thread (/whiteboard), choose board,
  global, or outline view, or run text, export, regroup, and clear.
---
# Whiteboard (`/whiteboard`)

Keep each Codex thread's cognitive map strictly isolated per `threadId` and bounded to 3 levels (`MAX_DEPTH = 2`). Do not call `outline_record_turn` on routine turns, and do not trigger Refine automatically for a view command.

| Command | Action |
| --- | --- |
| `/whiteboard`, `/whiteboard open`, `/whiteboard single` | Call `outline_open` with `{ "threadId": "<threadId>", "view": "board" }` (omit `threadId` only if unavailable). |
| `/whiteboard global` | Call `outline_open` with `{ "threadId": "<threadId>", "view": "global", "scope": "all" }` (omit `threadId` only if unavailable). |
| `/whiteboard outline` | Call `outline_open` with `{ "threadId": "<threadId>", "view": "outline" }` (omit `threadId` only if unavailable). |

For these actions, always pass the exact `threadId` for the current thread:

- `/whiteboard text` — call `outline_get` with `{ "threadId": "<threadId>" }` and print the Markdown in chat.
- `/whiteboard export [path]` — call `outline_export` with `{ "threadId": "<threadId>", "lens": "all" | "qa" | "conclusions" | "open" }` (default `all`). Write to `[path]` if given, otherwise show in chat.
- `/whiteboard regroup` — inspect `outline_get` and apply a 3-level topic hierarchy via `outline_regroup`.
- `/whiteboard clear` — only when the user explicitly requests clearing, call `outline_clear` with `{ "threadId": "<threadId>", "confirm": true }`.
