---
trigger: always_on
---
# Conversation Outline Directory Sync

The Outline Sidebar automatically syncs turns, file edits, test verification, subagents, and swarm branches from session transcripts in the background with zero added turn latency.

1. **Do NOT call `outline_record_turn` on routine turns** — automatic transcript sync keeps the directory fresh without slowing responses.
2. **Use `outline_*` MCP tools only on demand** (when the user invokes `/outline`, asks to record a major topic pivot, regroup, refine, export, or clear). Always pass `conversationId` from `<user_information>` on every `outline_*` call, and omit `parentId` (or pass `""`) when creating a new top-level topic root.
3. **Auto-open panel once per conversation**: On the **first substantive reply** of a conversation (only once; do NOT repeat on later turns), append `[Outline](sidecar://outline-sidebar/outline_pane/)` at the very end of the reply so Antigravity automatically opens the per-conversation Outline side panel.
