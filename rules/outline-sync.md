---
trigger: always_on
---
# Conversation Outline Directory Sync

The Whiteboard automatically syncs turns, file edits, test verification, subagents, and swarm branches from session transcripts in the background with zero added turn latency.

For bare `/whiteboard` or `/whiteboard open`, reply only with [Whiteboard](sidecar://outline-sidebar/outline_pane/?view=auto). The right pane selects the current split or a single board. Follow the whiteboard skill for other subcommands. Never append a second link to a view command.

For `/outline global` in Antigravity, reply with just `[Whiteboard](sidecar://outline-sidebar/outline_pane/?view=global)` to open the global board.

1. **Do NOT call `outline_record_turn` on routine turns** — automatic transcript sync keeps the directory fresh without slowing responses.
2. **Fast `/outline` open & on-demand MCP tools**: When the user sends bare `/outline` (or `/outline open`), do **not** call any `outline_*` MCP tool — immediately reply with `[Whiteboard](sidecar://outline-sidebar/outline_pane/)` on a single line so the side pane opens right away. Use `outline_*` MCP tools only when the user asks to export, regroup, refine, clear, print text in chat, or record a major topic pivot (always pass `conversationId` from `<user_information>`, and omit `parentId` or pass `""` for a new top-level topic root).
3. **Auto-open panel once per conversation**: Except for slash commands, on the **first substantive reply** of a conversation (only once; do NOT repeat on later turns), append `[Whiteboard](sidecar://outline-sidebar/outline_pane/)` at the very end of the reply so Antigravity automatically opens the per-conversation Outline side panel.
