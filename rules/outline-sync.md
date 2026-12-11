---
trigger: always_on
---
# Conversation Outline Directory Sync

Maintain the user's lightweight cognitive map in the Outline Sidebar (`outline_record_turn`) at the end of substantive turns (skip trivial one-word acknowledgments):

1. **Hierarchy rule (max 3 levels)**:
   - Start a **new top-level topic** (`parentId: null`) when the user switches subjects or starts a distinct goal.
   - Hang follow-up turns continuing the **same topic as siblings** under that topic's opening root block (`parentId: "<topic-root-id>"`), rather than chaining turn-inside-turn infinitely.
   - Hang a turn under a specific child turn (`parentId: "<child-id>"`) **only** when drilling into a concrete sub-problem raised by that child turn, or recording a delegated `subagent` branch.
2. **Concise node fields**:
   - `title`: Verb-first summary in the user's language (max 24 chars, e.g., `"重构鉴权流为 PKCE"` or `"排查登录重定向循环"`).
   - `question`: If the user asked an analytical or conceptual question, phrase it as a concise question ending with `?` / `？` (max 36 chars); otherwise omit.
   - `conclusion`: One crisp sentence stating what was decided, proven, or answered in this turn; omit if exploratory with no conclusion yet.
   - `openItems`: Array of short unresolved choices, caveats, or next decision points waiting on the user (if any); keep purely informational—never treat them as blocking gates.
3. Call `outline_record_turn` once right before delivering your final answer so the side panel directory updates live in place.
