---
name: outline
description: >-
  Maintain, open, refresh, regroup, or export the 3-level Outline Sidebar topic cognitive map.
  Use at the end of substantive turns to record topic structure (outline_record_turn), or when
  the user invokes /outline, asks to view the session directory, export settled conclusions to
  Markdown, or re-cluster outline topics.
---
# Outline Sidebar Skill (`/outline`)

Keep the session cognitive map clean, zero-maintenance, and bounded to 3 levels (`MAX_DEPTH = 2`):

1. **Record substantive turns (`outline_record_turn`)**:
   - **New top-level topic (`parentId: null` or omitted)**: Start a new root block when switching subjects or high-level goals.
   - **Same-topic sibling (`parentId: "<topic-root-id>"`)**: Hang follow-up turns continuing the same subject side-by-side under that topic's opening root block rather than nesting turn-inside-turn.
   - **Sub-problem / Subagent (`parentId: "<child-id>"`, `kind: "subagent"`)**: Hang under a Level-1 turn only for a concrete sub-problem or delegated subagent branch.
   - Keep `title` verb-first (`<= 24` chars), phrase analytical questions concisely in `question`, capture settled findings in one sentence in `conclusion`, and list unresolved user choices in `openItems`.
2. **Open or refresh (`/outline` or `/outline open`)**:
   - Call `outline_get` to mount or refresh the Outline Sidebar tab and return the current 3-level hierarchy.
3. **Export to Markdown (`/outline export [optional-filepath]`)**:
   - Call `outline_export` (filtering by `lens: "all"`, `"conclusions"`, or `"open"` if requested). If a target file path was requested, write the Markdown there; otherwise present it directly.
4. **Re-cluster hierarchy (`/outline regroup`)**:
   - Inspect existing nodes via `outline_get` and apply cleaner 3-level topic parent mappings via `outline_regroup`.
5. **Reset (`/outline clear`)**:
   - Call `outline_clear` only when the user explicitly asks to clear or reset the current session's outline.
