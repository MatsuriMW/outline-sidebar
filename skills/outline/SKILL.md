---
name: outline
description: >-
  Open the Outline Sidebar pane instantly (/outline), or export, regroup, and clear
  the 3-level conversation cognitive map (/outline export | regroup | clear).
---
# Outline Sidebar Skill (`/outline`)

Keep the session cognitive map clean, zero-maintenance, and bounded to 3 levels (`MAX_DEPTH = 2`):

For `/outline global` in Antigravity, reply with just `[Outline](sidecar://outline-sidebar/outline_pane/?view=global)` to open the global board.

1. **Fast Open (`/outline` or `/outline open`)**:
   - In Antigravity, when the user invokes bare `/outline` or `/outline open` (with no subcommand or extra question), **do NOT call any `outline_*` MCP tool** — the sidecar auto-syncs transcripts in the background. Immediately reply with a single line containing `[Outline](sidecar://outline-sidebar/outline_pane/)` so the per-conversation side panel opens right away.
   - Only call `outline_get` (passing `conversationId` from `<user_information>`) when the user explicitly asks to print the outline text in chat (e.g., `/outline text` or CLI mode without a side pane).
2. **Zero-latency default & on-demand recording (`outline_record_turn`)**:
   - In Antigravity, Outline auto-syncs turns, files, test verification, subagents, and swarm branches directly from transcripts — do NOT call `outline_record_turn` on routine turns. Use it only when explicitly requested or when marking a major topic milestone.
   - **One root block = one task.** Start a new top-level block (omit `parentId` or pass `""`) whenever this turn belongs to a different task than the root's, not the same goal.
   - **Boundary test**: look at the root block's title. If a reader could not predict that this turn belongs under it, it is a new task — give it its own root. Never park a newly started task under an old root just because the conversation has not restarted. Example: first working on "Agent Deck release", later switching to "Outline Sidebar" — the first Outline turn must be a new root, not a child of the release root.
   - **Returning to an earlier task** is not a new task: hang the turn under that task's existing root, don't open a duplicate root.
   - **Same-task sibling (`parentId: "<topic-root-id>"`)**: Only later turns continuing that same task hang side-by-side under its root block; never nest turn-inside-turn.
   - **Sub-problem / Subagent (`parentId: "<child-id>"`, `kind: "subagent"`)**: Hang under a Level-1 turn only for a concrete sub-problem or delegated subagent branch — never use this level to dodge opening a new root.
   - **Titles carry two different jobs.** A root title names the task or goal (noun phrase, e.g. "Outline Sidebar refresh & topology") and must be understandable in the sidebar's overview mode, which shows titles only. A child title names what that turn did (verb-first, `<= 24` chars). Phrase analytical questions concisely in `question`, put the task goal or outcome in a root's `conclusion`, the turn's settled finding in a child's `conclusion`, and unresolved user choices in `openItems`.
3. **Export to Markdown (`/outline export [optional-filepath]`)**:
   - Call `outline_export` (with `conversationId` in Antigravity, filtering by `lens: "all"`, `"qa"`, `"conclusions"`, or `"open"` if requested). If a target file path was requested, write the Markdown there; otherwise present it directly.
4. **Re-cluster or refine hierarchy (`/outline regroup` or Refine button)**:
   - Inspect existing nodes via `outline_get` and apply cleaner 3-level topic parent mappings via `outline_regroup` (passing `conversationId` in Antigravity).
   - In Antigravity, when asked to refine the current outline into a 3-level topic tree (or triggered by the `Refine` button), call `outline_refine_apply` with `{ conversationId, topics: [{ title, question?, conclusion?, openItems?, children? }] }` (preserving existing pins/importance).
5. **Reset (`/outline clear`)**:
   - Call `outline_clear` only when the user explicitly asks to clear or reset the current session's outline. In Antigravity, pass `conversationId` from `<user_information>` with `confirm: true`.
