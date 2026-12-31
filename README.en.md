![Whiteboard Sidebar showing a workspace plan and a handoff between two agents](docs/whiteboard-sidebar.en.webp)

# Whiteboard Sidebar

[简体中文](README.md) | English

[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-3b82f6.svg)](LICENSE)

Whiteboard Sidebar turns long AI coding conversations into a **three-level outline** and a **read-only board**. Find the decision behind a change, see which files changed, and check what still needs attention. Use the **Global** board to follow several sessions in the same coding client.

In **Codex** and **Antigravity**, expand **Agents** to see who is working, who needs input, and which tasks have new replies. Select a subagent or Swarm worker to trace the assignment back to the turn that launched it.

Look for **Whiteboard** in your client. The plugin ID `outline-sidebar`, saved sessions, and `/outline` commands stay the same. Some screenshots show the previous name.

Available for **Google Antigravity (`v1.16.0`)**, **OpenAI Codex Desktop (`v1.12.0`)**, **WorkBuddy Desktop (`v1.11.0`)**, and **DeepSeek Harness (`v1.18.0`)**.

## Contents

- [What's New](#whats-new)
- [Supported Clients](#supported-clients)
- [Why This Plugin Exists](#why-this-plugin-exists)
- [Core Features and Screenshots](#core-features-and-screenshots)
- [Quick Install](#quick-install)
  - [One-Click Copy AI Install Prompt](#one-click-copy-ai-install-prompt)
  - [Google Antigravity](#google-antigravity)
  - [OpenAI Codex Desktop](#openai-codex-desktop)
  - [WorkBuddy Desktop](#workbuddy-desktop)
  - [DeepSeek Harness](#deepseek-harness)
- [How to Use](#how-to-use)
  - [Opening the Panel](#opening-the-panel)
  - [Panel Controls Map](#panel-controls-map)
  - [Common Actions and Shortcuts](#common-actions-and-shortcuts)
  - [Slash Commands](#slash-commands)
- [Client Differences](#client-differences)
- [Privacy and Safety](#privacy-and-safety)
- [Legacy Archive (Claude Code)](#legacy-archive-claude-code)
- [License](#license)

## What's New

- **Antigravity split-view whiteboard**: Added a dedicated split-view whiteboard for Antigravity in-app splits—running `/whiteboard` or opening the left-sidebar `/board` defaults to aggregating the current split in pane order, tracks pane additions/removals, focus changes, and pending empty-pane placeholders in real time (returning to the split board if a drilled member leaves), and supports `/whiteboard single`, `split`, `outline`, and `global`.
- **`/whiteboard` command routing across all four hosts**: Codex, WorkBuddy, and DeepSeek Harness now support `/whiteboard` for board, global, outline, export, and clear while keeping `/outline` compatible (split view remains Antigravity-only).
- **Movable, collapsible, and independently foldable Chains floating rail (all four hosts)**: Drag the header to reposition (freeing left canvas space and flipping hover tooltips left near the right edge), click `−` to collapse into a draggable pulse launcher, and toggle individual session/stage previews without altering the canvas.

## Supported Clients

All four active clients share the same 3-level cognitive outline, read-only Thought-Chain Board (adaptive 2–6 column layout, 5-tier progressive semantic zoom with optional zoom sound, unified dark frosted handle-only HUD, persistent `104px` left sparkline rail, mineral teal `◎` user goal anchors, filmstrip tick scrubber, lineage highlight, title/block rename, and PNG/SVG/Markdown/Mermaid multi-format export), same-host active parallel session discovery and Global Refine board (with `Chores` toggle and right-pane in-place drill-in/return), streaming Refine progress bar, smart board auto-refine rules (3-min global entry cooldown / >3-turn single-session board trigger), and header update popover.

| Client | Version | Host-Specific Capabilities | Jump |
|---|---|---|---|
| **Google Antigravity** | `v1.16.0` | Per-conversation official Sidecar, left-sidebar fullscreen Board (`/board`, Current split when available, otherwise Today) with drill-in/return, Global Refine & Judgment evolution card, global-board double-click direct chat jump | [Install](#google-antigravity) |
| **OpenAI Codex Desktop** | `v1.12.0` | MCP Apps sidebar, manual or optional hook-based automatic session binding, active session discovery & Global Refine, right-pane drill-in/return, subagent branch tree & choice-decision extraction | [Install](#openai-codex-desktop) |
| **WorkBuddy Desktop** | `v1.11.0` | Native right-panel tab, automatic active-session binding, active session discovery & Global Refine, right-pane drill-in/return, native composer quote pills & choice-decision extraction | [Install](#workbuddy-desktop) |
| **DeepSeek Harness** | `v1.18.0` | Native right-sidebar tab, auto-expands right sidebar into Board view when fullscreen, live session global discovery & Global Refine, right-pane drill-in/return, double-click scroll & highlight in chat | [Install](#deepseek-harness) |

The legacy **Claude Code** edition (`v0.15.0`) is archived in a collapsed section at the bottom of this page.

## Why This Plugin Exists

While moving fast with AI coding agents, you rarely stop to inspect every implementation detail in real time. Afterward, scrolling through a long linear chat history to reconstruct what changed, which decisions stuck, why the plan pivoted from A to B, and what remains unresolved takes significant effort.

Whiteboard Sidebar maintains a live structured outline and read-only Thought-Chain Board in the right sidebar:

- **Know what you did (outcome ledger)**: groups conversations into a tree capped at 3 levels while preserving substantive user questions. Use the **Q&A** tab to read questions alongside their answers, adjust **3 density levels** to inspect edited files, command logs, and raw text, and check the **Session Outcome** card for final decisions, deduplicated files, artifacts, `PR #N` refs, verification counts, and open items.
- **Resume a long conversation.** The board helps you retrace a decision by extracting the spine and thought chain of the conversation. Choose **Spine** to fold routine steps and see goals, turning points, decisions, and blockers. Choose **All** to bring the details back. Subagent tasks sit alongside the main thread. You can copy a stage handoff or export the flow as Mermaid.

## Core Features and Screenshots

> Most screenshots below show the shared right-sidebar interface used by **Google Antigravity**, **OpenAI Codex Desktop**, and **WorkBuddy Desktop**; **DeepSeek Harness** provides the matching layout and controls.

### Read-Only Thought-Chain Board (`Outline | Board`)

Antigravity conversation splits open in **Current split**. Other sessions open in **Outline** by default in narrow windows and in **Board** when the window is full screen or nearly full screen. DeepSeek Harness also expands the right sidebar in full screen. To open the read-only board at any time, click **Board** in the header or press **B** while the panel has focus.

<p align="center">
  <img src="docs/components/board-live-spine-outcome.webp" alt="Live screenshot: multi-column spatial Thought-Chain Board with Spine/All folding, subagent cluster, Revised pivot node, Session Outcome ledger, and bottom inspector" width="560" />
</p>

<p align="center">
  <img src="docs/components/board-live-semantic-links.webp" alt="Live screenshot: Thought-Chain Board showing phase blocks, cross-block semantic edge label, pivot strip, and bottom read-only inspector" width="340" />
  &nbsp;&nbsp;
  <img src="docs/components/board-live-subagents-flow.webp" alt="Live screenshot: Thought-Chain Board showing subagent branches, detour edge lanes, thinking cues, and zoom controls" width="340" />
</p>

- **Heptabase-style bounded whiteboard & 5-tier progressive semantic zoom**: first-class phase sections support click-to-center, individual collapse, and **Focus active**; zoom progressively reveals detail across 5 tiers (`macro < 0.48` / `overview < 0.68` / `mid < 0.88` / `detail < 1.32` / `closeup >= 1.32`: hiding secondary body copy while enlarging titles at macro scale, gradually exposing status, conclusions, edited files, and commands closer up, and revealing `why` cues, open items, and file chips in closeup). Bounded panning keeps you from losing the graph in empty space.
- **Unified dark frosted HUD, persistent left sparkline rail & tight handle-only reveal**: edges stay muted at rest; selecting or hovering a node highlights blue upstream and purple downstream chains. The dark frosted top command bar (breadcrumb + `◎ Goal` / **Current** / **Attention** / **Evolution** / **Outcome** pills) and bottom filmstrip scrubber (`212px` preview card, `< / >`, `← / →`, and upward zoom menu bundling presets, **`Spine | All`**, vertical/spatial switching, fit-to-view `0`/`F`, and **Copy Mermaid**) auto-hide by default to centered **`44×13px` handle-only triggers** (`36×3px` pill). There is zero viewport-edge accidental reveal—only hovering/focusing/clicking the handles or opening the Overview Sheet / zoom menu wakes the bars, with clean `blur` collapse. A persistent `104px` left frosted rail renders interactive `80×48` sparklines synced live to the active section (unclipped hover tooltips; clicking any beat jumps straight to its card without exiting Global view); clicking `⤢` opens the unified dark frosted Overview Sheet (**All / Pivots only**, `Enter`/`Space`, `[`/`]` stage stepping).
- **Mineral teal `◎` user goal anchors & pre/post-Refine parity**: user goals are highlighted consistently in mineral teal (`#1f6b70` light / `#6ac2c6` dark) across refine schemas/prompts (`goal` / `sessionGoals`), sparkline double-ring bullseyes `◎` (weight `5`, elevated anchor), board goal cards, Overview Goal Banner, header `◎ Goal` quick-jump, inspector **Raw goal**, and Session Outcome **Original goal**. Flat threads purify noisy titles automatically and auto-chunk into dashed draft blocks at compaction points, 30-minute gaps, or every 6 turns with zero LLM cost, surfacing `✓` chosen / `✕` rejected decisions directly on card faces and clearing superseded historical open items. After Refine, phase blocks, semantic edges, same-language `why` cues (**Revised** dimming for superseded nodes), and a collapsible **Pivots** strip appear; titles, project names, and goal strips wrap in full across every view with zero truncation.
- **Board agent tracking (Antigravity and Codex)** — Branch groups show completion progress, running tasks ▶, blockers ! and new replies ●. Groups with more than four agents start collapsed unless a task is blocked. Selecting a card highlights the chain of assignments and shows the task, latest reply, and any blocker. On the global board, select the parent session’s progress bar to jump to the highest-priority branch.
- **Spine folding, side-attached subagents & handoff cards**: **`Spine | All`** folds consecutive routine steps into `+N routine` pills (auto-expanding on search hits) and tucks subagent/Swarm branches into collapsible side clusters with role badges (`Verify` / `Review` / `Research` / `Swarm`). Copy the full **Session Outcome** ledger or any block's **stage handoff card** in one click.
- **Intuitive canvas navigation**: scroll over blocks/cards to zoom at pointer (`⌘/Ctrl + wheel` zooms anywhere); scroll over blank dot-grid space to pan; drag from anywhere to pan (`< 4px` still registers click / double-click). Wide panes (`>= 560px`) solve an adaptive **2–6 column** spatial grid placing the Session Outcome card across 3 zero-overlap candidate slots; narrow panes (`< 560px`) switch to vertical flow with right-gutter detour lanes. Search and filter tabs spotlight matching nodes without breaking edges; click opens the bottom read-only inspector, double-click reveals in Outline at Density 3 (or scrolls directly to chat in DeepSeek Harness).

<p align="center">
  <img src="docs/components/thought-chain-board.webp" alt="Whiteboard Sidebar wide multi-column spatial grid Thought-Chain Board showing semantic phase blocks, pivot strip, and labeled Bezier edges" width="760" />
</p>

### Global Thought Chain (`Outline | Board | Global`)

Switch to **Global** (or run `/outline global`) to reuse the same bounded section whiteboard engine across parallel top-level sessions inside the **same host client** (**1 section = 1 parallel top-level session**, strictly single-host; subagent/Swarm workers attached to a parent and internal Refine helpers are filtered out):

<p align="center">
  <img src="docs/components/global-thought-chain.webp" alt="Live screenshot: Global Thought-Chain board showing workspace and time filters, chronological session ordering, and cross-session judgment evolution links" width="780" />
</p>

- **3-layer processing pipeline & Global Refine**:
  1. Single-session Refine extracts 3-level `topics` (`phase`, `stepKind`, `why`, `question`, `conclusion`, `openItems`, prioritizing the opening user goal as `goal`) and `flow` (including `goal`);
  2. Cross-session discovery (all 4 hosts, zero LLM) normalizes git worktrees to their main repo root, selects up to 16 recent sessions ordered **chronologically (earliest → latest)**, projects up to 5 milestone cards per session (locking first goal and latest outcome while prioritizing pivots/decisions with `why`, hypotheses/questions/open items/reasoning cues, and settled findings), forwards single-session `flow.pivots` and deduplicated goals, draws only thought-chain links on the canvas, and keeps same-repo shared files strictly as **background evidence** (`shared_files`) for Global Refine;
  3. On **Google Antigravity**, clicking the top-bar **Refine** icon or filter-bar **Refine global** (and automatically when **entering Global view from the sidebar for the first time or after the 3-minute fixed cooldown**; re-entering within 3 minutes stays as-is, with concurrent requests coalesced per scope) syncs all candidate sessions in scope, stores scope-isolated results (by split membership or `workspace/all` × `today/7d`, staying visible with an **Updates available** badge as sessions continue), and auto-expands the **Judgment evolution** card with an overarching `goal`, per-session `sessionGoals`, a multi-sentence causal narrative, clickable cross-session pivot chips, evidence-backed `depends_on` / `parallel_explore` edges, and cleaned semantic titles.

> Global extraction takes these six inputs:
> - Initial goal and core question
> - Key hypotheses and rejected options
> - Important pivots and why they happened
> - Settled conclusions and verified outcomes
> - Unresolved open items
> - Cross-session dependencies and supporting evidence
>
> That lets the board answer a more valuable question: *how did my current judgment gradually form across multiple sessions?*
- **Edge legend**: The canvas stays pure thought-chain (no red file-conflict lines or blue file-handoff lines; same-repo shared files feed input #6 in the background). **Gold solid (`depends_on`)** = judgment dependency across sessions · **Gray dashed (`parallel_explore`)** = distinct explorations toward the same goal · **Amber dashed (`ref_handoff`)** = shared `PR #N` or session-ID reference handoff (bare `PR #N` matches only within a known repository) · **Violet solid (`lineage`)** = parent-child lineage.
- **Antigravity Current split** opens by default for a conversation in an in-app split. Without a bound conversation, the fullscreen board requires a single group with a known focused pane. While visible, the board checks the local layout about every two seconds. It follows additions, removals, replacements and focus changes in pane order across dates and workspaces, including chores. Unstarted blank panes (`_new`) stay hidden; assigned panes without content turns yet are counted and shown as disabled rows in the session rail without fabricating canvas cards until content arrives. Removing a drilled member returns to the split board. If the group closes or becomes ambiguous, the board clears until it can identify the group again. You can switch to a workspace scope manually. Global Refine caches results by membership. Automatic refinement after membership changes uses model quota and respects the three-minute cooldown.
- **Filters, rail & fullscreen entry**: filter by `This workspace / All workspaces` (auto-expanding to all workspaces when fewer than 3 sessions match today), `Today / Last 7d`, `All / Needs me`, `Chores N` (folding settled lightweight timer/email/QA chores by default), click **Focus current**, or **Copy global thought-chain Markdown**. Global session blocks use a two-row header (full-width unwrapped title on top; full visible project name and single status on the left, unified **Open board** icon button / open / fold actions on the right) plus a deduplicated mineral teal goal strip beneath the header (reserving up to 8 wrapped lines). Opening via `/outline global` displays a persistent session rail on the left inside the panel (numbered tooltips on narrow panes, kept when switching back to Outline, collapsible via `‹`). **Antigravity** also provides a fullscreen left-sidebar **Whiteboard** (`/board`, Current split when available, otherwise Today) with drill-in/return to single-session boards.

### Reorganizing Long Threads (Refine)

- **Automatic Refine & board entry rules**: when the panel is visible and the bound session finishes a new reply, the panel sends new turns and brief topic summaries to the host's Refine model (**uses model quota**). In addition, **single-session Board view auto-refines completed unrefined sessions with more than 3 turns (`>= 4`)**, and **entering Global view from the sidebar auto-triggers Global Refine unless entered again within 3 minutes** (cooldown persists across remounts). Opening completed history in Outline tree view never triggers a call; tool calls, progress updates, and confirmation prompts do not trigger; hiding/closing the panel, switching back to Outline, or changing sessions cancels pending/in-flight automatic jobs. Failures preserve the existing outline for manual retry. Automatic jobs never use WorkBuddy's in-chat fallback.
- **Manual Refine**: click **Refine** in the top bar to reorganize topic hierarchy and statuses (up to 3 levels) and refresh the session title without posting to chat. Already-refined threads default to **incremental mode** (freezing prior curated stages; **Shift+Click** forces full rebuild). A streaming progress bar tracks live stage, elapsed time, and incoming topic chips (with live Board previews) while preserving pins, importance, files, commands, and subagent branches.

<p align="center">
  <img src="docs/components/refine-semantic-topology.webp" alt="Whiteboard Sidebar top-right Refine button for reorganizing topic hierarchy and task statuses in long conversations" width="380" />
</p>

### Header Update Button & Popover

A persistent **version / update** icon button sits at the far right of the header (neutral outline when current, subtle ochre dot when an update is available). Click to inspect the version diff and up to 3 plain-text highlights, with **Recheck** (10 s cooldown), **Release notes**, **Dismiss**, and one-way **Insert upgrade prompt** (never auto-sends).

<p align="center">
  <img src="docs/components/update-check-popover.webp" alt="Live screenshot: header update icon button and compact popover showing version diff, highlights, and insert-upgrade-prompt action" width="400" />
</p>

### Q&A Tab and 3-Level Topic Tree

- **Q&A tab**: lists every user question alongside its expanded answer even at default Density 1.
- **3-second resume banner & 4 filter tabs**: pins the active topic, latest conclusion, pending/error anchors, and subagent blockers; switch **All / Q&A / Decisions (high-signal decisions, pivots, findings, verified conclusions, and pinned/important nodes) / Open**, search with `/`, or filter by file chip.
- **Bounded 3-level tree & working-memory folding**: toggle nodes with `▸` / `▾` / `•`; sibling lists past 5 turns fold older routine items while keeping pinned and starred nodes visible in chronological order; pre-compaction topics collapse with `+N · ★`.

<p align="center">
  <img src="docs/components/qa-knowledge-debt-view.webp" alt="Whiteboard Sidebar Q&A tab showing user questions and expanded answers" width="420" />
</p>

<p align="center">
  <img src="docs/components/resume-and-lenses.webp" alt="Pinned summary bar, subagent blocker alert, file-change staleness alert, header buttons, filter tabs, and file filter bar" width="820" />
</p>

<p align="center">
  <img src="docs/components/topic-tree-folding.webp" alt="Bounded 3-level topic tree, compacted topic retaining pinned items, time divider, and automatic folding past 5 siblings" width="490" />
</p>

### 3 Density Levels, Status Actions, and Staleness Radar

- **3 density levels** (bottom-right slider): **Density 1 (default)** expands only active items; **Density 2** shows summaries; **Density 3** reveals edited files, command logs, plan/artifact cards, and raw conversation text.
- **8 task statuses & inline action bar**: click a row's status icon to pick a state (with **Auto** reset) or `Shift+Click` to cycle; click `…` or right-click to open inline actions directly beneath the row (status / pin / importance `0–3` / one-way quote / fold) without covering the ruler. **Quote** never auto-sends.
- **Zero-LLM staleness radar**: records edited files and test results automatically; later edits to files behind an earlier verified conclusion mark it stale (`⚠ ←#14`) until passing tests clear it.

<p align="center">
  <img src="docs/components/density-slider-modes.webp" alt="Comparison of the 3 density levels: Density 1 active only, Density 2 summary, Density 3 full details" width="840" />
</p>

<p align="center">
  <img src="docs/components/status-and-actionbar.webp" alt="8-status picker and inline action bar with pin, importance stars, and one-way quote" width="820" />
</p>

<p align="center">
  <img src="docs/components/evidence-stale-artifacts.webp" alt="File-change staleness notice, plan and artifact cards, command logs, and expanded raw conversation details" width="510" />
</p>

### Subagent Branches and Bottom Attention Ruler

- **Agent tracking (Antigravity and Codex)** — Expand **Agents** at the top of the outline to see requests for approval, errors, and new replies first. Select a row to locate the branch under its launching turn, or use ↗ to open the child conversation in the host. Codex shows the agent path, model, and workspace when available and tracks the latest turn on follow-up assignments. Antigravity shows which Swarm worker delegated a task.
- **Subagents & parallel branches**: fold beneath their launching turn (child panes link back to the coordinator) with isolated worktree marker `⎇`, model short name, elapsed time, `● New reply` dot, and shared-edit conflict links.
- **Bottom Attention Ruler**: plots turns horizontally with scroll and hover previews; clicking one block expands only that item step by step without collapsing others. Compaction dividers let you quote pre-compaction pinned items, and the right meter shows exact `k` tokens (pre-compaction) or estimated `%` (post-compaction). Light/dark themes follow the host automatically.

<p align="center">
  <img src="docs/components/swarm-worktree-wakeup.webp" alt="Subagent branch tree, return-to-main bar, isolated worktree marker, unread reply dot, and concurrent edit notice" width="510" />
</p>

<p align="center">
  <img src="docs/components/attention-ruler-zipper.webp" alt="Bottom Attention Ruler in light theme (compaction divider and estimated 87% usage) and dark theme (hover preview and 64k exact token count)" width="640" />
</p>

### WorkBuddy Desktop Showcase and Entry Points

In **WorkBuddy Desktop**, Whiteboard runs as a native right-panel tab that auto-binds the active session. Clicking **Quote** inserts a native inline pill (such as `[目录 TCP RST / #2 RST 是什么]`) directly into the composer without auto-sending.

<p align="center">
  <img src="docs/components/workbuddy-panel-overview.webp" alt="WorkBuddy Desktop live screenshot showing the native right-panel Outline tab and a native composer quote pill" width="820" />
</p>

## Quick Install

### One-Click Copy AI Install Prompt

Paste this prompt directly into Antigravity, Codex Desktop, WorkBuddy Desktop, or DeepSeek Harness:

```text
Please install the Whiteboard Sidebar plugin for me (repo: https://github.com/MatsuriMW/whiteboard-sidebar , latest release: https://github.com/MatsuriMW/whiteboard-sidebar/releases/latest ).

Follow these steps:
1. Detect which client you are running in (Google Antigravity / OpenAI Codex Desktop / WorkBuddy Desktop / DeepSeek Harness); ask once if unsure or if installing multiple clients.
2. Check prerequisites (Node.js 18+ for Antigravity / WorkBuddy, Node.js 22+ for Codex Desktop, Node.js 20+ for DeepSeek Harness Web). Back up existing configs before modifying them; never delete or overwrite other plugins or data.
3. Install for the detected client:
   - Google Antigravity: download outline-sidebar-antigravity-*.zip from the latest release, unzip, run `agy plugin validate --strict ./outline-sidebar && agy plugin install ./outline-sidebar`, and confirm via `agy plugin list`.
   - OpenAI Codex Desktop: clone the repo locally and run `npm run sync:codex` (backs up config and registers local plugin). Ask whether to enable the optional auto-binding hook (`npm run sync:codex -- --install-hooks`), and remind me to restart Codex Desktop once.
   - WorkBuddy Desktop: clone the repo locally and run `npm run sync:workbuddy` (add `-- --target workbuddy-ai` for international edition). Remind me to restart WorkBuddy Desktop once and tell me how to open the panel.
   - DeepSeek Harness: for Desktop, download dsh-plugin-outline-sidebar-*.tgz and guide me to add `file:/<absolute-path>/dsh-plugin-outline-sidebar-*.tgz` under Plugins -> Add plugin (back up existing config first) and restart; for Web, clone the repo and run `dsh plugin --profile web add link:./whiteboard-sidebar`.
4. Confirm the installed version and how to open the Whiteboard panel.
```

**Manual downloads:**

- **Google Antigravity (`v1.16.0`)**: [`outline-sidebar-antigravity-v1.16.0.zip`](https://github.com/MatsuriMW/whiteboard-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.16.0.zip)
- **OpenAI Codex Desktop (`v1.12.0`)**: [`outline-sidebar-codex-v1.12.0.zip`](https://github.com/MatsuriMW/whiteboard-sidebar/releases/latest/download/outline-sidebar-codex-v1.12.0.zip)
- **WorkBuddy Desktop (`v1.11.0`)**: [`outline-sidebar-workbuddy-v1.11.0.zip`](https://github.com/MatsuriMW/whiteboard-sidebar/releases/latest/download/outline-sidebar-workbuddy-v1.11.0.zip)
- **DeepSeek Harness (`v1.18.0`)**: [`dsh-plugin-outline-sidebar-1.18.0.tgz`](https://github.com/MatsuriMW/whiteboard-sidebar/releases/latest/download/dsh-plugin-outline-sidebar-1.18.0.tgz)
- [All releases and checksums (SHA-256)](https://github.com/MatsuriMW/whiteboard-sidebar/releases/tag/v1.16.0)

### Google Antigravity

Requires **Node.js 18+** and the `agy` CLI. [How to open →](#open-antigravity)

```bash
curl -fLO https://github.com/MatsuriMW/whiteboard-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.16.0.zip
unzip -o outline-sidebar-antigravity-v1.16.0.zip
agy plugin validate --strict ./outline-sidebar && agy plugin install ./outline-sidebar
```

<details>
<summary>Install from Git source</summary>

```bash
git clone https://github.com/MatsuriMW/whiteboard-sidebar.git
agy plugin validate ./whiteboard-sidebar && agy plugin install ./whiteboard-sidebar
```

</details>

### OpenAI Codex Desktop

Requires **Node.js 22+** and the `codex` CLI. The install script backs up your existing Codex config first. [How to open →](#open-codex)

```bash
git clone https://github.com/MatsuriMW/whiteboard-sidebar.git
cd whiteboard-sidebar && npm run sync:codex
```

Restart **Codex Desktop** once if it was already open.

<details>
<summary>Optional: standalone ZIP and automatic session binding</summary>

- Standalone ZIP: [`outline-sidebar-codex-v1.12.0.zip`](https://github.com/MatsuriMW/whiteboard-sidebar/releases/latest/download/outline-sidebar-codex-v1.12.0.zip) (extract to `~/.codex/local-marketplaces/outline-sidebar/plugins/outline-sidebar`).
- Enable the optional helper hook so `/outline` auto-binds the active session (approve once under Codex Settings → Hooks):

```bash
npm run sync:codex -- --install-hooks
```

</details>

### WorkBuddy Desktop

Requires **Node.js 18+**. [How to open →](#open-workbuddy)

```bash
git clone https://github.com/MatsuriMW/whiteboard-sidebar.git
cd whiteboard-sidebar && npm run sync:workbuddy
```

Restart **WorkBuddy Desktop** once after installation.

<details>
<summary>Optional: AI install prompt, standalone ZIP, international edition, and direct mode</summary>

```text
Please install the WorkBuddy edition of Whiteboard Sidebar (https://github.com/MatsuriMW/whiteboard-sidebar):
1. Check Node.js (18+) and clone the repo locally (or run `git pull` if present).
2. Run `npm run sync:workbuddy` from the repo root (backs up existing config and registers the local marketplace).
3. Report the installed version, remind me to restart WorkBuddy Desktop once, and explain how to open the panel.
```

- Standalone ZIP: [`outline-sidebar-workbuddy-v1.11.0.zip`](https://github.com/MatsuriMW/whiteboard-sidebar/releases/latest/download/outline-sidebar-workbuddy-v1.11.0.zip) (extract to `~/.workbuddy/local-marketplaces/outline-sidebar/plugins/outline-sidebar`).
- International edition (WorkBuddy AI): `npm run sync:workbuddy -- --target workbuddy-ai`
- Both editions at once: `npm run sync:workbuddy -- --target all`
- Direct registration: `npm run sync:workbuddy -- --mcp-direct`

</details>

### DeepSeek Harness

- **Desktop**: download [`dsh-plugin-outline-sidebar-1.18.0.tgz`](https://github.com/MatsuriMW/whiteboard-sidebar/releases/latest/download/dsh-plugin-outline-sidebar-1.18.0.tgz), go to **Plugins → Add plugin**, enter `file:/absolute/path/to/dsh-plugin-outline-sidebar-1.18.0.tgz`, enable it, and restart Desktop. [How to open →](#open-dsh)

<details>
<summary>Web edition install</summary>

Requires **Node.js 20+** (22.19+ recommended):

```bash
git clone https://github.com/MatsuriMW/whiteboard-sidebar.git
dsh plugin --profile web add link:./whiteboard-sidebar
dsh web
```

</details>

## How to Use

### Opening the Panel

<a id="open-antigravity"></a>
#### Google Antigravity

- The first reply includes a panel link. Run `/whiteboard` to open the current split or single conversation board.
- Also available under **Extensions → Whiteboard** in the right panel (right-click the tab → **Pin Tab** to keep it visible).
- For a fullscreen cross-session canvas, open **Whiteboard** (`/board`) from Antigravity's left sidebar with drill-in/return to single-session boards.

<p align="center">
  <img src="docs/components/entry-antigravity.webp" alt="Google Antigravity entry points: Outline under Extensions in the right pane, and Pin Tab in the tab context menu" width="520" />
</p>

<a id="open-codex"></a>
#### OpenAI Codex Desktop

- Click `+` in the right panel to open a new tab and choose **Whiteboard** under **Open**, or run `/outline` in chat.
- If unbound, click the header title to pick a session (or install with `--install-hooks` for automatic binding).

<p align="center">
  <img src="docs/components/entry-codex.webp" alt="OpenAI Codex Desktop entry points: Outline in the right-panel New Tab grid and the active Outline tab" width="580" />
</p>

<a id="open-workbuddy"></a>
#### WorkBuddy Desktop

- Say `"Open the Whiteboard panel on the right"` (or `/outline`), click the in-chat **Whiteboard** card, or check **Whiteboard** under **Artifacts** in the right-panel New Tab page.
- Automatically binds the active session; click the top title to switch manually.

<p align="center">
  <img src="docs/components/entry-workbuddy.webp" alt="WorkBuddy Desktop entry points: the in-chat Outline card and the Outline checkbox under Artifacts in the right-panel New Tab page" width="580" />
</p>

<a id="open-dsh"></a>
#### DeepSeek Harness

- Click the Whiteboard toggle button in the chat header, switch to the **Whiteboard** tab in the right sidebar, or run `/outline` (also prints Markdown).
- Fullscreen sessions auto-expand the right sidebar directly into Board view.

<p align="center">
  <img src="docs/components/entry-dsh.webp" alt="DeepSeek Harness entry points: the chat-header outline toggle icon and the right-sidebar Outline tab" width="580" />
</p>

### Panel Controls Map

<p align="center">
  <img src="docs/components/panel-controls-map.webp" alt="Numbered control map of Whiteboard Sidebar showing view switcher, 6 header icon buttons, 3-second resume banner, filter tabs and search, inline row actions, attention ruler, and 3-level density slider" width="760" />
</p>

| Area | Control | What It Does |
|---|---|---|
| **Top bar** | `Outline \| Board \| Global` (`1`) | Switch between the 3-level outline, single-session bounded board, and same-host parallel **Global** board (`B` toggles Outline/Board) |
| **Top bar** | Session title (Codex / WorkBuddy) | Manually bind or switch the active session |
| **Top bar** | 6 right-hand icons (`2`) | `中/EN` toggle · Refresh · **Refine** (`Shift+Click` forces full rebuild) · Copy Markdown · Fold / Expand all · **Update** popover |
| **Outline view** | Resume banner (`3`) & filter tabs + search (`4`) | Pin active topic, latest conclusion, and blockers; switch **All / Q&A / Decisions / Open** and search live |
| **Outline view** | Status icon & `…` / right-click (`5`) | Pick 8 statuses (`Shift+Click` cycles); inline actions for pin, importance `0–3`, one-way quote, and fold |
| **Board view** | Handle-only HUD, left sparkline rail & filmstrip scrubber | Centered `44×13px` handles wake the dark frosted command bar (`◎ Goal / Current / Attention / Evolution / Outcome`) and filmstrip scrubber; persistent `104px` left sparkline rail (`[` / `]` stages); title/block rename, optional zoom sound, zoom menu bundling `Spine \| All`, vertical/spatial, fit, and **PNG / SVG / Markdown / Mermaid** export |
| **Global view** | Filter bar, left sparkline rail, goal strips & **Open board** | Filter workspace / time / status / `Chores`; active parallel session discovery; persistent `80×48` clickable sparkline rail; unified **Open board** icon button + always-visible project name + mineral teal goal strips; **Refine global** (all 4 hosts, 3-min entry cooldown auto-refine), in-place drill-in/return & jump to source chat |
| **Bottom bar** | Attention Ruler (`6`), density slider & meter (`7`) | Step-expand a single clicked item, compaction zipper quote; switch Density `1 / 2 / 3` and inspect token / `%` usage |

### Common Actions and Shortcuts

- **Mouse**: click status icon to pick state (`Shift+Click` cycles); click title row to fold/expand; double-click row to expand Density 3 (DeepSeek Harness scrolls & highlights the message; other clients copy a snippet for `Cmd+F` / `Ctrl+F`; double-clicking a branch opens the child session); click `…` or right-click for inline actions.
- **Keyboard**: `/` search · `B` toggle Outline/Board · `0` / `F` fit Board view · `←` / `→` step filmstrip cards · `[` / `]` step stages · `G` / `C` Current · `A` / `!` Attention · `P` Pivots · `O` Outcome · `Esc` close menu/popover/inspector · `↑` / `↓` move · `Enter` toggle fold (IME-safe).

### Slash Commands

Run `/whiteboard` on all four hosts to open Whiteboard. In Antigravity, if the current conversation belongs to a split, the board shows that group in pane order; otherwise it opens the current conversation’s board even in a narrow window. Codex, WorkBuddy, and DeepSeek Harness do not support split view, so `/whiteboard split` is Antigravity-only.

| Command | Action |
| --- | --- |
| `/whiteboard` / `/whiteboard single` | Open the current conversation’s board (Antigravity defaults to Current split when grouped) |
| `/whiteboard split` | Antigravity only: show only the current split, or an empty view if the group cannot be identified |
| `/whiteboard global` | Show today’s sessions across all workspaces |
| `/whiteboard outline` | Open the current conversation’s outline |
| `/whiteboard text` | Print the outline in chat |
| `/whiteboard export [path]` | Export Markdown to a file (or display in chat when no path is given / on DeepSeek Harness) |
| `/whiteboard regroup` | Group topics up to three levels deep (Antigravity / Codex / WorkBuddy) |
| `/whiteboard clear` | Clear the current conversation’s outline |

Text, export, regroup and clear apply only to the conversation where you ran the command, even in a split. Existing `/outline` commands still work.

If the pane stays closed in Antigravity split view, click **Whiteboard** in the reply.

**Move or collapse Chains** (all four hosts) by dragging the header or clicking `−`. You can drag the small pulse icon too. Click it to restore the panel. Click any session or stage header to hide or show its preview without changing the canvas.

- `/outline`: open the right-hand Whiteboard panel (also prints Markdown on DeepSeek Harness).
- `/outline global`: open the Global board with the persistent left session navigation rail inside the panel (select a session to focus its block; numbered tooltips on narrow panes; stays available after switching back to Outline; collapse with `‹`).
- `/outline export [filepath]`: export the current filtered view as Markdown.
- `/outline regroup`: reorganize parent-child topic grouping (up to 3 levels).
- `/outline clear`: clear the outline for the current session.

## Client Differences

| Feature | Google Antigravity | OpenAI Codex Desktop | WorkBuddy Desktop | DeepSeek Harness |
|---|---|---|---|---|
| **How to open** | First-reply link / `/whiteboard` / left-sidebar `Whiteboard` (`/board`) | New Tab grid / `/outline` | In-chat card / New Tab / `/outline` | Header toggle / right sidebar / `/outline` |
| **Session binding** | Automatic | Manual picker or optional hook | Automatic (click title to switch) | Automatic |
| **Double-click jump** | Expand details + copy snippet for find | Expand details + copy snippet for find | Expand details + copy snippet for find | Scroll chat directly to message with highlight |
| **Quote behavior** | Clipboard or context, no auto-send | Clipboard or context, no auto-send | Native composer quote pill, no auto-send | Composer draft & clipboard, no auto-send |
| **Refine backend** | Background streaming (progress bar + live preview) | Background streaming (progress bar + live preview) | Background streaming when CLI is signed in; auto-refine never falls back to chat, manual Refine offers in-chat fallback | Current session model streaming (progress bar + live preview) |
| **Global board** | Full (active parallel session discovery, `Chores` toggle, explicit & 3-min cooldown **Refine global**, goal strips & **Judgment evolution** card, right-pane drill-in/return, chat jump & fullscreen `/board`) | Full (active parallel session discovery, `Chores` toggle, explicit & 3-min cooldown **Refine global**, goal strips & **Judgment evolution** card, right-pane drill-in/return) | Full (active parallel session discovery, `Chores` toggle, explicit & 3-min cooldown **Refine global**, goal strips & **Judgment evolution** card, right-pane drill-in/return) | Full (live session discovery, `Chores` toggle, explicit & 3-min cooldown **Refine global**, goal strips & **Judgment evolution** card, right-pane drill-in/return) |

## Privacy and Safety

- **Local per-session storage**: stores up to 100 outlines locally, one per session. Global discovery polls every 6 seconds within the same host and matches bare `PR #N` refs only within a known repository.
- **Scoped model calls**: automatic incremental Refine processes only new turns and brief topic summaries from the bound session. In **single-session Board view**, completed unrefined sessions with more than 3 turns (`>= 4`) auto-refine (leaving Board cancels any pending debounce timer). Across all four active clients, the six-input cross-session summary (initial goals & questions, hypotheses & rejected options, pivots & reasons, settled conclusions & outcomes, open items, and hard-evidence dependencies) reaches the model only when you click **Refine global** (or the header **Refine** button in Global view) or when entering Global view from the sidebar outside the persistent 3-minute fixed `localStorage` cooldown window.
- **No credential access, never auto-sends**: never reads account tokens, passwords, or internal credentials. **Quote** and **Insert upgrade prompt** only populate drafts or the clipboard—you decide when to send.
- **Optional update check**: checks public GitHub Releases metadata every 12 hours without uploading conversation or personal data. Set `OUTLINE_UPDATE_CHECK=0` to disable.

## Legacy Archive (Claude Code)

<details>
<summary>Expand legacy archived Claude Code edition (<code>v0.15.0</code>) notes and screenshot</summary>

The **Claude Code** edition (`v0.15.0`) is no longer maintained and receives no new features. Historical install command:

```text
/plugin install outline-sidebar --marketplace MatsuriMW/whiteboard-sidebar
```

![Five representative views from Claude Code desktop: What I need to do, Questions and conclusions, What I asked, What it has done, and Technical info](docs/views-showcase.png)

*Five views captured from the legacy Claude Code desktop edition; the four active editions distill this design into a lighter 3-level outline.*

</details>

## License

Code is licensed under **AGPL-3.0** (`AGPL-3.0-only`); see [LICENSE](LICENSE) and [NOTICE](NOTICE). Icon attributions and licenses are listed in [fonts/LICENSES.md](fonts/LICENSES.md).
