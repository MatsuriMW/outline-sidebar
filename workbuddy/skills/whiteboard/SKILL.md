---
name: whiteboard
description: >-
  Open Whiteboard for the current WorkBuddy session (/whiteboard), choose board,
  global, or outline view, or run text, export, regroup, and clear.
---
# Whiteboard (`/whiteboard`)

Keep each WorkBuddy session's cognitive map strictly isolated per `sessionId` and bounded to 3 levels (`MAX_DEPTH = 2`). Do not call `outline_record_turn` on routine turns, and do not trigger Refine automatically for a view command.

| Command | Action |
| --- | --- |
| `/whiteboard`, `/whiteboard open`, `/whiteboard single` | Call `outline_open` with `{ "sessionId": "<sessionId>", "view": "board" }` (omit `sessionId` only if unavailable). |
| `/whiteboard global` | Call `outline_open` with `{ "sessionId": "<sessionId>", "view": "global", "scope": "all" }` (omit `sessionId` only if unavailable). |
| `/whiteboard outline` | Call `outline_open` with `{ "sessionId": "<sessionId>", "view": "outline" }` (omit `sessionId` only if unavailable). |

For these actions, always pass the exact `sessionId` for the current session:

- `/whiteboard text` — call `outline_get` with `{ "sessionId": "<sessionId>" }` and print the Markdown in chat.
- `/whiteboard export [path]` — call `outline_export` with `{ "sessionId": "<sessionId>", "lens": "all" | "qa" | "conclusions" | "open" }` (default `all`). Write to `[path]` if given, otherwise show in chat.
- `/whiteboard regroup` — inspect `outline_get` and apply a 3-level topic hierarchy via `outline_regroup`.
- `/whiteboard clear` — only when the user explicitly requests clearing, call `outline_clear` with `{ "sessionId": "<sessionId>", "confirm": true }`.
