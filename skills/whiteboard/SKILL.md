---
name: whiteboard
description: >-
  Open Whiteboard for the current Antigravity split or conversation.
  Choose single, split, global, or outline, or run text, export, regroup, or clear.
---
# Whiteboard

For an exact view command, do **not** call any `outline_*` MCP tool or inspect the layout. Reply with only the corresponding link on a single line, including on the first turn. The right pane resolves the bound conversation and its split membership locally.

| Command | Reply |
| --- | --- |
| `/whiteboard` or `/whiteboard open` | [Whiteboard](sidecar://outline-sidebar/outline_pane/?view=auto) |
| `/whiteboard single` | [Whiteboard](sidecar://outline-sidebar/outline_pane/?view=single) |
| `/whiteboard split` | [Whiteboard](sidecar://outline-sidebar/outline_pane/?view=split) |
| `/whiteboard global` | [Whiteboard](sidecar://outline-sidebar/outline_pane/?view=global&scope=all) |
| `/whiteboard outline` | [Whiteboard](sidecar://outline-sidebar/outline_pane/?view=outline) |

For these actions, use only the current conversation, even in a split. Pass `conversationId` from `<user_information>` to every tool. If missing, stop and ask for the ID.

- `/whiteboard text` — print the Markdown from `outline_get` in chat.
- `/whiteboard export [path]` — call `outline_export` with the requested lens (default `all`). Write the Markdown to the specified path or show it in chat if no path was given.
- `/whiteboard regroup` — inspect `outline_get` and apply a three-level topic hierarchy via `outline_regroup`.
- `/whiteboard clear` — only on an explicit request to clear this conversation’s outline, call `outline_clear` with `confirm: true`.
