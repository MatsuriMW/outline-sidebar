# Outline Sidebar

[简体中文](README.md) | English

[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-3b82f6.svg)](LICENSE)

> **Three Actively Maintained Native Editions in One Repository**: **Google Antigravity (`agy` `v1.4.2`)** · **OpenAI Codex Desktop (`codex` `v1.1.2`)** · **DeepSeek Harness (`dsh` `v1.8.2`)**. Manifests and hooks live at orthogonal paths and coexist cleanly out of the box. *(The legacy **Claude Code** `v0.15.0` edition is archived with its screenshot at the bottom of this README.)*

> **Easy Install (Recommended):** Jump straight to [**One-Click Copy AI Install Prompt**](#30-one-click-copy-let-your-ai-install-it-recommended), paste it into Antigravity / Codex / DeepSeek Harness, and let your agent detect the client and set it up.

| Client Platform | Version & Manifest | Status | Highlights | Jump To |
|---|---|---|---|---|
| **Google Antigravity** (App / IDE / `agy`) | `v1.4.2` · `.antigravity-plugin/plugin.json` | **Active** | Official Sidecar isolation, draggable 3-stop microscope slider, 6 Harness signals (compaction zippers / adaptive meter / Gate bubbling / artifacts / Worktree conflicts / unread dots), Swarm/Subagent branches, silent Refine | [Install](#31-google-antigravity-agy-v142) · [Architecture](#google-antigravity-agy-v142) |
| **OpenAI Codex Desktop** (`codex`) | `v1.1.2` · `codex/.codex-plugin/plugin.json` + `codex/.mcp.json` | **Active** | MCP Apps `type: "thread"` sidebar, zero-build reuse of AGY UI, read-only `node:sqlite`/rollout sync, exact context meter & compaction zippers, thread picker, silent `codex exec --ephemeral` refine | [Install](#32-openai-codex-desktop-codex-v112) · [Architecture](#openai-codex-desktop-codex-v112) |
| **DeepSeek Harness** (`dsh` Web / Desktop / TUI) | `v1.8.2` · `package.json` + `cordis.patch.yml` | **Active** | Zero-build Cordis right sidebar, draggable 3-stop microscope slider & outliner folding, 6 Harness signals (exact context meter & approval Gates), double-click chat jump & flash, 6 tools & `/outline` | [Install](#33-deepseek-harness-dsh-v182) · [Architecture](#deepseek-harness-dsh-v182) |
| **Claude Code** (CLI & Desktop) | `v0.15.0` · `.claude-plugin/plugin.json` | **Legacy / Archived** | 6 views, evidence review gate, 4s auto-feedback loop, macOS CJK IME switching | [Claude Code Archive](#claude-code-edition-legacy--unmaintained) |

## Contents

- [1. What Problem Does This Solve?](#1-what-problem-does-this-solve)
  - [Core UI Components](#core-ui-components)
- [2. How to Use It](#2-how-to-use-it)
- [3. Installation](#3-installation)
- [Platform-Specific Features & Architecture](#platform-specific-features--architecture)
  - [Google Antigravity (`agy` `v1.4.2`)](#google-antigravity-agy-v142)
  - [OpenAI Codex Desktop (`codex` `v1.1.2`)](#openai-codex-desktop-codex-v112)
  - [DeepSeek Harness (`dsh` `v1.8.2`)](#deepseek-harness-dsh-v182)
- [Development & Verification](#development--verification)
- [Claude Code Edition (Legacy / Unmaintained)](#claude-code-edition-legacy--unmaintained)
- [License](#license)

## 1. What Problem Does This Solve?

In the age of AI, the most precious thing a person has is whole, undivided attention.

Knowledge work has left the farming age for the age of automation: we now drive giant multi-row tractors. Most of the work goes to AI, and what is left for people is review: judging whether it got things right and where to go next. Human attention becomes the bottleneck, so guarding it becomes the key. Attention alone is not enough, though. You also need a good harness to help you review.

More precisely, what you need is **attention loaded with the problem**: holding the state of the whole problem in your head at once, knowing what counts as right, what has been tried and where things are most likely to break. That state takes twenty or thirty minutes to build and three seconds to destroy, and the cost of rebuilding it is not linear. What really gets shredded is this loaded state, not time.

A long AI coding session is the easiest place to shred it. The conversation is a stream that only grows downward, with conclusions, decisions waiting on me, work I handed off, finished work and technical details all mixed together. To recover what we just decided or what is still waiting on me, I can only scroll up, and every scroll eats into that loaded state. Without good harness engineering, cognitive debt keeps piling up.

**Outline Sidebar** keeps a zero-maintenance 3-level cognitive map pinned beside every conversation, sharing a zero-dependency core (`lib/outline-core.mjs` + `lib/status.mjs`) across all three active platforms:

- **Bounded 3-Level Topic Tree & Working-Memory Folding**: Follow-up turns sit side-by-side under the topic's root block; new topics open a new root (capped at **3 levels**, `MAX_DEPTH = 2`). Sibling lists beyond 5 fold older items while pinned/important nodes stay visible chronologically.
- **3-Second Context Resume Card & Three Lenses**: Pins Active Topic, Latest Decision, and Open / Stale anchors at the top so you regain context in seconds; switch in place between **All / Decisions / Open** plus search (non-matching ancestors dim gracefully).
- **8 Core Task Status Icons**: Every row leads with a desaturated SVG status icon (`Doing` spins continuously, recent updates play a 2.5s entrance animation, `CANCELLED` strikes through titles) aligned with live client run state (running/tool call, interrupted, errored, approval/input gate, stale verification, done), with an inline picker and **Auto** reset—**no forced review gates and no auto-submitted messages**.
- **Zero-Token Passive File Staleness Radar**: Tracks edited files and command exit statuses silently; verified decisions turn muted ochre `Stale` when dependent files change later and clear automatically once verification re-passes.
- **Multi-Agent Branches & 注意力刻度尺**: Subagent / Swarm branches fold neatly under their launching turn with 1-click chat jump; the enlarged bottom **注意力刻度尺** expands **only the clicked item** progressively (never collapses). 98% achromatic warm-paper (`#faf9f6`) / warm-graphite (`#171716`) themes follow the host app.

### Core UI Components

> **Shared Across 3 Active Editions**: These component captures come from the zero-build frontend shared by **Google Antigravity (`agy` `v1.4.2`)** and **OpenAI Codex Desktop (`codex` `v1.1.2`)**, with **DeepSeek Harness (`dsh` `v1.8.2`)** aligned to the same visuals and interactions.

#### One-Click Refine · Semantic Topology for Long Conversations

Click the red-boxed second button **Refine** in the top-right corner to **re-induce and accurately restore the semantic topology of tasks and their statuses across long conversations**. It silently clusters long linear turns into a bounded 3-level topic tree, aligns task node statuses and nesting, and updates the session title while preserving pinned anchors, touched files, command proofs, and branch relationships via `sourceTurns`—with **zero pollution of the main chat**.

<p align="center">
  <img src="docs/components/refine-semantic-topology.webp" alt="Outline Sidebar screenshot with the top-right Refine button highlighted in red: re-induces and restores the semantic topology of tasks and statuses in long conversations" width="380" />
</p>

#### 1. 3-Second Resume Banner · Gate Bubbling & Three Lenses

Stop scrolling up to regain context: the pinned resume banner anchors your Active Topic, Latest Decision, and active Gate or Stale alert, bubbling blocking subagent gates (`NEEDOK` / `ERRORED`) to the top. Pair it with in-place lenses (**All / Decisions / Open**), `/` search, and cross-turn file filter chips.

<p align="center">
  <img src="docs/components/resume-and-lenses.webp" alt="3-second resume banner, branch Gate bubbling, stale verification alert, 4 header icons, three lenses, and cross-turn file filter bar" width="820" />
</p>

#### 2. Bounded 3-Level Topic Tree · Soft Outliner & Working-Memory Folding

Conversations cluster into at most 3 levels (`MAX_DEPTH = 2`) with quiet, borderless `▸` / `▾` / `•` outliner cues. Compacted topics carry a zipper marker and `+N · ★` folded count while **pinned nodes remain visible chronologically**; sibling lists past 5 fold older turns under an expandable pill.

<p align="center">
  <img src="docs/components/topic-tree-folding.webp" alt="Bounded 3-level topic tree, compacted topic with pinned child visible, time divider, and working-memory folding" width="490" />
</p>

#### 3. Draggable 3-Stop Microscope Slider (Density 1 / 2 / 3)

Click or drag the bottom-right slider to switch instantaneously between **Density 1 (Active only)**, **Density 2 (Summary)**, and **Density 3 (Full detail)**. Sessions open at Density 1 to stay quiet and expand to Density 3 whenever you need full evidence or raw turns.

<p align="center">
  <img src="docs/components/density-slider-modes.webp" alt="Three-stop microscope slider comparison: Density 1 active only, Density 2 summary, Density 3 full detail" width="840" />
</p>

#### 4. 8-Status Inline Picker & Inline Action Bar

Click any leading status icon to open the grouped 8-status picker (**Active / Needs Me / Settled**, plus one-click **Auto** reset), or `Shift+Click` to cycle quickly. Click `…` or right-click to expand the inline action bar directly beneath the row (status / pin / importance `0–3` / one-way quote / fold) **without covering the bottom ruler or auto-sending messages**.

<p align="center">
  <img src="docs/components/status-and-actionbar.webp" alt="Task status inline picker and inline action bar with pin, importance stars, and one-way quote" width="820" />
</p>

#### 5. Passive File Staleness Radar · Artifact Cards & Evidence/Raw Drawer

Zero-token tracking logs edited files and command exit codes per turn: if a later turn modifies a file behind a verified decision, a muted ochre `⚠ ←#14` badge flags it with a jump link back to the editing turn. Density 3 embeds plan/artifact cards (one-click **Open** in the host), passing/failing command proofs, and an expandable raw conversation drawer.

<p align="center">
  <img src="docs/components/evidence-stale-artifacts.webp" alt="Passive file staleness radar, plan and artifact cards, command evidence, and expanded raw conversation drawer" width="510" />
</p>

#### 6. Swarm / Subagent Branches · Worktrees, Conflict Detection & Wakeup Dots

Subagents and Swarm workers fold neatly under their launching turn (worker panes display a coordinator return bar at the top) with `⎇` worktree tags, model badges, and elapsed timers. Background replies surface an unread dot, and parallel edits to the same file highlight a `Concurrent edit` conflict pill with 1-click jump.

<p align="center">
  <img src="docs/components/swarm-worktree-wakeup.webp" alt="Swarm and subagent branch tree, coordinator return bar, worktree isolation, unread wakeup dot, and concurrent file-edit conflict detection" width="510" />
</p>

#### 7. 注意力刻度尺 · Compaction Zippers, Context Meter & Light/Dark Themes

The entire session condenses into a horizontally scrollable bar strip where clicking any bar **progressively expands only that item** (never collapses). Supports native compaction zippers (click to quote pre-compaction pinned anchors), hover scrub previews, and an adaptive context meter (exact `k` tokens before compaction, estimated `%` after), adapting seamlessly between Warm Paper light and Warm Graphite dark themes.

<p align="center">
  <img src="docs/components/attention-ruler-zipper.webp" alt="Attention Ruler comparing Warm Paper light theme (compaction zipper popover and adaptive 87% meter) and Warm Graphite dark theme (hover scrub preview and 64k exact token readout)" width="640" />
</p>

## 2. How to Use It

### Opening the Sidebar

- **Google Antigravity (`agy`)**: Turn 1 emits a one-time `[Outline](sidecar://outline-sidebar/outline_pane/)` link that slides open the right pane; invoke `/outline` anytime (right-click **Pin Tab** to keep it visible).
- **OpenAI Codex Desktop (`codex`)**: Open the **Outline** tab in the right pane (or invoke `/outline`). If the static entry doesn't receive a `threadId`, pick the thread from the built-in single-thread selector (zero `latest` fallback).
- **DeepSeek Harness (`dsh`)**: Open the **Outline** tab in the right sidebar, or invoke `/outline` (returns Markdown synchronously with zero model turns).

### Daily Interactions (Unified Across All 3 Active Editions)

| Action | Result |
|---|---|
| **Click status icon** / **`Shift+Click`** | Open 8-status inline picker (with **Auto** reset) / cycle `Todo → Doing → Done → Todo` |
| **Click title row** / **Double-click** | Fold/expand children (`+N` / `↳ N` pill when folded) or leaf summary / open **Turn Detail Drawer** (branches jump to chat; DSH scrolls chat with a 1.6s flash) |
| **Click below-title file row** | Expand touched files & command proof; click a file to open it in the host (`toggleAuxPane` / `openai/files/open` / `openResource`) |
| **Click `…` or right-click card** | Inline action bar (status / pin / importance 0–3 / quote / fold); Quote only prefills context/draft and **never auto-sends** |
| **Header 4 icons** | Refresh · Silent **Refine** (re-induces and restores the semantic topology of tasks and statuses) · Copy Markdown · Fold / Expand all (the 3-stop display density slider lives in the bottom-right ruler bar) |
| **Bottom 注意力刻度尺** | Opens scrolled to latest rightmost turn; wheel scrolls horizontally; click **expand-only** reveals more of that item (kids → summary → earlier siblings → evidence → drawer) |
| **Keyboard** (AGY & Codex) | `/` search, `Esc` close/clear, `↑/↓` move along visible nodes, `Enter` fold highlighted node (IME-safe) |

### Unified Slash Commands

- `/outline`: Open/summon the right-hand panel (on DSH, also returns Markdown synchronously).
- `/outline export [filepath]`: Export Markdown filtered by `all` / `conclusions` / `open`.
- `/outline regroup`: Reorganize parent-child topic grouping (bounded to 3 levels).
- `/outline clear`: Clear the current session's outline (`confirm: true` required on AGY / Codex MCP tools).

## 3. Installation

### 3.0 One-Click Copy: Let Your AI Install It (Recommended)

Click the **Copy button** at the top-right corner of the box below and paste it straight into your Antigravity / Codex Desktop / DeepSeek Harness chat—your agent will detect the client, install the plugin, and verify it for you.

```text
Please install the Outline Sidebar plugin for me (repo: https://github.com/MatsuriMW/outline-sidebar , latest release: https://github.com/MatsuriMW/outline-sidebar/releases/latest ).

Follow these steps:
1. Detect which client you are running in (Google Antigravity / OpenAI Codex Desktop / DeepSeek Harness). If you are unsure or want to know whether to install for multiple clients, ask me once first.
2. Check prerequisites (Node.js 18+ for Antigravity, Node.js 22+ for Codex Desktop, Node.js 20+ for DeepSeek Harness Web). Back up any existing user config before editing it, and never delete or overwrite my other plugins or data.
3. Run the minimal install path for the detected client:
   - Google Antigravity: download outline-sidebar-antigravity-*.zip from the latest release (or clone the repo), unzip it, run `agy plugin validate --strict ./outline-sidebar && agy plugin install ./outline-sidebar`, and verify with `agy plugin list`.
   - OpenAI Codex Desktop: clone the repo locally and run `npm run sync:codex` (automatically backs up ~/.codex/{config.toml,hooks.json} and registers the local plugin). Ask whether I also want `npm run sync:codex -- --install-hooks` for `/outline` thread auto-binding, and remind me to restart Codex Desktop if an older version was already running.
   - DeepSeek Harness: for Desktop, download the latest dsh-plugin-outline-sidebar-*.tgz and guide me to add `file:/<absolute-path>/dsh-plugin-outline-sidebar-*.tgz` under Plugins -> Add plugin (if updating an existing ~/.dsh/profiles/desktop/package.json, back it up first), then remind me to restart Desktop so the backend reloads; for Web, clone the repo and run `dsh plugin --profile web add link:./outline-sidebar`.
4. Confirm the installed version and tell me how to open the Outline sidebar (send `/outline` or open Outline from the right sidebar).
```

> **Manual Downloads:** **Antigravity (`v1.4.2` ZIP)** [`outline-sidebar-antigravity-v1.4.2.zip`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.4.2.zip) · **Codex Desktop (`v1.1.2` ZIP)** [`outline-sidebar-codex-v1.1.2.zip`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-codex-v1.1.2.zip) · **DeepSeek Harness (`v1.8.2` TGZ)** [`dsh-plugin-outline-sidebar-1.8.2.tgz`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/dsh-plugin-outline-sidebar-1.8.2.tgz) · [All releases & SHA-256](https://github.com/MatsuriMW/outline-sidebar/releases/tag/v1.4.2)

### 3.1 Google Antigravity (`agy` `v1.4.2`)

Requires **Node.js 18+** and the `agy` CLI:

```bash
curl -fLO https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.4.2.zip
unzip -o outline-sidebar-antigravity-v1.4.2.zip
agy plugin validate --strict ./outline-sidebar && agy plugin install ./outline-sidebar
```

<details>
<summary>Install from Git Clone</summary>

Antigravity prioritizes `.antigravity-plugin/plugin.json` and ignores other-tool manifests:

```bash
git clone https://github.com/MatsuriMW/outline-sidebar.git
agy plugin validate ./outline-sidebar && agy plugin install ./outline-sidebar
```

</details>

### 3.2 OpenAI Codex Desktop (`codex` `v1.1.2`)

Requires **Node.js 22+** and the `codex` CLI. Sync & install in one step (backs up `~/.codex/{config.toml,hooks.json}` first):

```bash
git clone https://github.com/MatsuriMW/outline-sidebar.git
cd outline-sidebar && npm run sync:codex
```

<details>
<summary>Optional: Standalone ZIP & /outline auto-binding hook</summary>

- Standalone ZIP: [`outline-sidebar-codex-v1.1.2.zip`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-codex-v1.1.2.zip) (unzip into `~/.codex/local-marketplaces/outline-sidebar/plugins/outline-sidebar`).
- Optional `SessionStart` hook in `~/.codex/hooks.json` so `/outline` auto-binds the active `threadId` (approve once in Codex Settings > Hooks):

```bash
npm run sync:codex -- --install-hooks
```

</details>

### 3.3 DeepSeek Harness (`dsh` `v1.8.2`)

- **Desktop**: Download [`dsh-plugin-outline-sidebar-1.8.2.tgz`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/dsh-plugin-outline-sidebar-1.8.2.tgz), open **Plugins → Add plugin**, enter `file:/absolute/path/to/dsh-plugin-outline-sidebar-1.8.2.tgz`, enable it, and restart Desktop to open **Outline** in the right sidebar.

<details>
<summary>Web Edition & Dev Mounting</summary>

Web edition (Node.js 20+, 22.19+ recommended):

```bash
git clone https://github.com/MatsuriMW/outline-sidebar.git
dsh plugin --profile web add link:./outline-sidebar
dsh web
```

For fast local dev mounting, use `pnpm dsh web --patch /abs/path/to/outline-sidebar/cordis.patch.yml` (avoid stacking `dsh plugin add` with the same ID).

</details>

## Platform-Specific Features & Architecture

### Google Antigravity (`agy` `v1.4.2`)

An official per-conversation Sidecar (`sidecars/outline_pane/`) bound directly to `window.sidecar.conversationId` (no global `latest` fallback across parallel conversations).

- **Zero-Latency Auto-Sync & Auto-Open**: Hydrates from the active conversation's local `transcript.jsonl` with adaptive polling (`3s → 8s → 20s`, paused when hidden), opens at Density 1 with only the active block expanded (plus a draggable/clickable 3-stop microscope slider), emits a one-time Turn-1 `[Outline](sidecar://outline-sidebar/outline_pane/)` link.
- **Swarm & Subagent Collapsible Branch Tree**: Renders `invoke_subagent` calls and Swarm workers (including nested `added_by` helpers) beneath their launching turn with model badges and 1-click `toggleConversation` jump; worker panes show a coordinator breadcrumb at the top.
- **Turn Detail Drawer**: Double-click any turn or topic header to expand an in-pane drawer (full prompt/reply, open items, clickable `toggleAuxPane` files, command proof) and copy a locate snippet; double-click a branch to open its child conversation.
- **Silent Lightweight-Model Refine**: Clicking **Refine** runs a silent backend `agy` call (`Gemini Hydrogen (Low)`) to cluster turns into a 3-level topic tree and update `sessionTitle` **without polluting the main chat**; `sourceTurns` preserves evidence, pins, manual statuses, and branch attachment.
- **6 Agent Harness Signals & Draggable 3-Stop Microscope Slider**: Shares `lib/harness-signals.mjs` and `lib/density-model.mjs` across all three platforms—native `CHECKPOINT` compaction zippers with Pin quote popover, adaptive context meter (exact tokens before first compaction, threshold-estimated `%` after), human-in-the-loop Gate bubbling (`ask_question` / `RequestFeedback` / `ERROR_MESSAGE`), plan/artifact cards, Worktree isolation & `Concurrent edit` conflict detection, unread background wakeup dots, a draggable/clickable bottom-right 3-stop microscope slider, and softened borderless outliner `▸`/`▾`/`•` folding (Density 3 folds in the inline raw conversation drawer).
- **Compliance & Account Safety**: Never reads or proxies `antigravity-oauth-token` or internal databases; metadata lives in `~/.gemini/plugin-data/outline-sidebar/` (up to 100 sessions); `hooks.json` listens only to `SessionStart` and `PostToolUse` exiting `0` with `{}`; localhost-only Sidecar with `X-Sidecar-Token` and zero external URLs in UI.
- **Silent Update Notifier (All 3 Active Editions)**: The backend checks GitHub Releases API with `ETag` every 12 hours in the background for each platform's own version (non-blocking, zero user data sent, hooks remain strictly offline). When a newer version exists, a dismissible bar offers a one-click AI upgrade prompt or release link. Set `OUTLINE_UPDATE_CHECK=0` to disable completely.

### OpenAI Codex Desktop (`codex` `v1.1.2`)

A native MCP Apps right-sidebar plugin for **Codex Desktop** (`codex/`). A lightweight `codex/mcp-app-shim.js` shim **reuses `sidecars/outline_pane/*` with zero build step** for pixel-identical UI parity with Antigravity.

- **MCP Apps `type: "thread"` Panel & Strict Thread Isolation**: Serves UI resource `ui://outline-sidebar/panel-v1` and static entrypoint `outline_panel`. When no `threadId` is supplied, shows an explicit recent-thread picker instead of ever falling back to a global `latest` thread.
- **Read-Only `node:sqlite` + Rollout Dual Sync**: Uses Node's built-in `node:sqlite` (`DatabaseSync` `readOnly: true`) on `~/.codex/{state_5.sqlite,thread_history_1.sqlite}` (falling back to `sessions/**/rollout-*.jsonl`), projecting out heavy command outputs/diffs via JSON1.
- **Native Turn Status & Subagent Discovery**: Maps `thread_turns` statuses (`inProgress→DOING`, `interrupted→PAUSED`, `failed→ERRORED`) and attaches `collabAgentToolCall` / `thread_spawn_edges` subagents under their launching turn with `codex://threads/<id>` jump and `openai/files/open` support.
- **Silent `codex exec --ephemeral` Refine**: Clicking **Refine** runs a read-only ephemeral `codex exec` call (`gpt-6-luna` with strict `--output-schema`)—no persisted thread pollution, zero damage on error.
- **Optional User-Level Hook & 11 MCP Tools**: Because Codex removed `plugin_hooks`, `npm run sync:codex -- --install-hooks` optionally adds a `SessionStart` hook to `~/.codex/hooks.json` (preserving existing hooks) to inject `session_id`; exposes `outline_panel`, `outline_open`, 3 app-only data tools, and 6 model tools.
- **Local Isolation & Privacy**: Metadata lives exclusively in `~/.codex/plugin-data/outline-sidebar/` (up to 100 threads), zero external URLs, zero credential access.

### DeepSeek Harness (`dsh` `v1.8.2`)

Native right-sidebar extension for **DeepSeek Harness (`dsh`)** on Cordis 4 (`dsh-plugin-outline-sidebar`), shipping with **zero build step**, **zero external runtime dependencies**, and full visual parity with AGY `v1.4.2` and Codex `v1.1.2`.

- **Native Dockable Right-Sidebar Tab & ModuleLoader Contract**: Registers a session-scoped `Outline` tab via `ctx.sidebarRightTabs` + `sidebar.right.pane.tab` (docking, resizing, floating, fullscreen, wrapped in a React `ErrorBoundary`); `client.js` requires only the guaranteed `react` seed.
- **Auto-Sync, Backoff Polling & Local Cache**: Auto-syncs on mount (`GET /outline?sync=1`, default Density 1 expanding only the active block), combines event-driven updates with `3s → 8s → 20s` `since` backoff polling, and keeps a 5-minute `localStorage` cache for instant first paint.
- **Softened Borderless Visuals, Draggable 3-Stop Microscope Slider & Inline Evidence**: Bottom-right draggable/clickable 3-stop microscope slider jumps directly to Density 1/2/3 (default Density 1 expands only the active/DOING block; Density 3 embeds the full evidence box and inline raw conversation drawer), retiring the old header density toggle; observes `tools/result` for staleness radar, re-verification, deliverables/plans, Worktree `Concurrent edit` conflicts, and unread background wakeup dots.
- **Lossless `sourceTurns` Refine & Safe Failure**: Clusters into 3-level topics via the session model (`48000`-char window guard), never wiping existing nodes on error/empty output, and preserves evidence, pins, importance, and manual statuses via `sourceTurns`.
- **Double-Click Chat Jump & One-Way Lexical Quote**: Double-clicking any row scrolls to the matching chat message with a 1.6s ochre flash (falling back to drawer/snippet); Quote writes via the DSH `0.3.x` Lexical composer draft API (falling back to `contenteditable`/`<textarea>`) and clipboard without auto-sending.
- **6 Model Tools & Direct `/outline`**: `outline_record_turn`, `outline_get`, `outline_export`, `outline_regroup`, `outline_refine_apply`, and `outline_clear` (all compatible with DSH `0.3.0-rc.3+` explicit `additionalProperties` schema checks), plus synchronous zero-turn `/outline`.

<details>
<summary>View <code>outline_regroup</code> JSON Example</summary>

```json
[{"id":"t12","parentId":"t14"},{"id":"t13","parentId":"t14"}]
```

Pass `parentId: null` to promote a mis-nested child back to a top-level root.

</details>

## Development & Verification

| Directory / Files | Role |
|---|---|
| `lib/{fs-utils,evidence,status,turn-builder,parsers/*,transcript-parser,branch-utils,refine-core,outline-core,session-store,mcp-transport}.mjs` | Shared zero-dependency core (3-level tree, staleness radar, 8-status model, parsers, branch utils, refine schema, session store & MCP transport) |
| `sidecars/outline_pane/` · `scripts/` · `.antigravity-plugin/` | Google Antigravity (`agy`) Sidecar (shared frontend with Codex), MCP server & passive hooks |
| `codex/` | OpenAI Codex Desktop (`codex`) MCP Apps shim, read-only SQLite sync, subagent discovery & silent refine |
| `index.js` · `client.js` · `lib/dsh-sync.mjs` · `lib/store.js` · `locale/` | DeepSeek Harness (`dsh`) Host service, auto-sync, React right sidebar & locales |
| `.claude-plugin/` · `hooks/` · `fonts/` · `tools/` · `tests/` | Legacy Claude Code archive (read-only) |

Common verification and sync commands at the repository root:

```bash
npm run verify       # Unified 4-platform verification suite (Parts A–D)
npm run sync:agy     # Sync Antigravity runtime install
npm run sync:codex   # Sync Codex Desktop local marketplace & plugin cache
```

## Claude Code Edition (Legacy / Unmaintained)

> **Maintenance Status**: The **Claude Code** edition (`v0.15.0`) is frozen and no longer actively maintained. Unlike the streamlined AGY / Codex / DSH editions, it implements a full **evidence review gate, 4-second auto-feedback loop, and macOS terminal CJK IME switching**.

**Install command (historical reference):**

```text
/plugin install outline-sidebar --marketplace MatsuriMW/outline-sidebar
```

![Claude Code desktop five-view showcase: What I need to do, Questions and conclusions, What I asked, What it has done, and Technical info](docs/views-showcase.png)

*Left to right: five Claude Code desktop views from a real session (1 Needs Me · 2 Questions & Conclusions · 3 What I Asked · 4 What It Has Done · 6 Technical Info). The actively maintained AGY / Codex / DSH editions distill this design language into a lighter 3-level cognitive map.*

<details>
<summary>Expand: Harness Mechanics, Terminal & CJK IME Optimizations</summary>

### What it does in the harness

In the harness it plays two roles:

1. **Observability**: conclusions, decisions waiting on me, work handed out and work it finished are shown apart, so there is no scrolling up through one stream. This goes straight at the human bottleneck: attention during review.
2. **A structured feedback loop**: statuses you change in the sidebar become structured information that reaches Claude with your next message. Mark "check whether the repo is public" as Done, and Claude receives an explicit status change instead of a paragraph it has to interpret. Human judgment returns to the agent's context in a fixed format, which is a harder piece of harness design than a sentence in the chat.

Around these two roles there are a few more pieces, so that review looks at evidence rather than an AI-written summary, and so that a review verdict drives the next step:

- **Evidence under every "done"**: the files edited in each turn, the commands run, whether they succeeded and their last output line are recorded straight from the tool calls, without going through a model. When summarizing, the model sorts each "done" item into an action (edited, added, created something) or a result (a claim that something now holds: tests pass, the page loads, it is live), then picks the records that prove it from that list. An action with no record is marked "no evidence". A result needs a command that ran successfully; an edit alone does not count, and without one it is marked "unverified". A command that did not fail only shows the action happened, not that the conclusion holds.
- **Results go stale**: a verified result remembers the files it depends on (those edited in the same turn before the verifying command). If a later turn edits any of them, it is marked "recheck": the earlier verification no longer counts. This only compares file names, without a model; a result verified in a turn that edited nothing (say, checking a live page) cannot be judged stale and is left alone.
- **A review gate**: to change a ToReview block to Done you must first expand its details and look at the evidence. Press S before you have looked, and it only expands the evidence for you without changing the status; press again after looking to approve. On approval Claude is told "the user approved after looking at the evidence", along with which actions had no evidence and which results were unverified or need rechecking.
- **When review fails, Claude responds**: ⇧ plus the first letter sets a status directly, and B cycles through them from mild to severe. When a block waiting for review gets one of these statuses, or is sent back to Doing from the ⏎ menu, the mod sends a message for you 4 seconds after you stop (time to switch to the status you actually want), telling Claude how to continue based on the final status:

  | Key | Status | How Claude continues |
  |---|---|---|
  | ⇧R | Rework | Right direction, details need changes: it first restates what to change, starts once you confirm, then hands it back for review |
  | ⇧U | Unclear? | It does not touch code yet; it explains, from this turn's edits and command results, what it did, why and how it checked |
  | ⇧F | Failed | It looks for the cause in the edits and command results: if the cause is clear it reworks and hands it back for review; if not, it asks you first |
  | ⇧S | Suspended | It leaves it alone and notes how far it got and what is missing, so it can be picked up later |
  | ⇧C | Cancelled | It stops; if it already edited files it lists them and asks whether to revert |
  | ⏎ menu | Doing (sent back) | It says what is still missing and finishes the job |

  Change it back to Done within 4 seconds and nothing is sent. Questions Claude asks you ("shall I go on and add it?") work the same way: press Y or N in *What I need to do*, and 4 seconds after you stop it goes out as your answer and Claude acts on it. For tasks handed to you ("restart the terminal to see the effect"), Y / N is not sent on its own but rides along with your next message. Errored and Hit Limit! are not in this list: the agent side reports them to you, so you never have to tell it. When a turn ends on an API error the mod marks it Errored; if the reply at that point mentions a usage limit (rate limit, usage limit, quota and similar words), it is marked Hit Limit!. This step reads the words, because the engine does not report an error type here.

  When you send back several items at once, the message also asks Claude to hand independent ones that do not touch the same files to subagents in parallel, and to do the ones sharing files in order. Subagents show up in the outline as child blocks of that turn.
- **Items settle themselves one by one**: if you say in a later message "restarted it" or "go with that", the summary marks the matching *What I need to do* item Done. If Claude says it did the task for you, or decides you no longer need to, the item only becomes ToReview and waits for you to glance at it; the AI does not get the final word. This is judged per item: if only one item in a block was settled, only that one changes. Automatic changes carry a "[自动]" (auto) mark that disappears as soon as you change the status.
- **Metrics**: at the bottom of view 6, *Technical info*, computed once for this session and once across all sessions: actions recorded (share of actions with a tool record), results verified (share of results backed by a successful command), the number of results that need rechecking, review block rate (share of reviews you did not approve), rework rate (share of Done items reopened later) and the number of blocks whose hierarchy you corrected by hand. They show whether this harness actually catches anything, and how many of the results the AI claims were actually verified.

After an interruption, the fastest way to load your attention back is view 3, *What I asked it to do*: what I said back then, how many items it finished, how many have evidence, how many results are verified or need rechecking, how many are still waiting on me and what the conclusion was, all on one screen.

What it does not do: it does not constrain the agent. Guardrails, permissions, tests and the rest of the control layer are not its job. It mostly looks at a single session; across sessions there is only `/agenda`, which collects what is still open.

### Built for the terminal and CJK input methods

It is tuned mainly for the **terminal** version of Claude Code: keyboard control, icon fonts and CJK layout are all adjusted for the terminal. The desktop app (the screenshots above) uses native buttons and SVG icons: blocks indent by level, a status icon sits in front of each title so titles line up, with the status name leading the line underneath, the current view is a filled button, the cursor row is shaded, the row under the pointer is lightly shaded, there are no arrows or bullets and the whole row is clickable (click to fold its children, double-click for details), and less common actions live in a "更多操作" dropdown. VS Code works too but has not been tuned.

In the terminal, keyboard shortcuts and Chinese input methods get in each other's way: letter keys like J/K, T and S are grabbed by the IME to compose characters, never reach the sidebar, and just pop up a candidate window. Almost every Chinese user has Pinyin or Squirrel (Rime) on, so a few things are handled specifically:

- **Clicking into the sidebar switches to English**: clicking anywhere in the sidebar (outline tree, view bar, toolbar) switches the input method to an English keyboard. The first key you type back in the prompt switches back to your original input method; that key only does the switching and is not typed into the prompt. It uses the macOS input source API and switches straight to the U.S. keyboard whether you were on the system Pinyin or a third-party IME like Squirrel (Rime)
- **Usable without switching**: arrow keys, Enter, Space, digits and ⌫ bypass the IME, and they alone are enough for every operation (moving, folding, changing status from the ⏎ menu, focusing, exporting)
- **CJK wraps by cell width**: CJK characters take two cells and can break between any two characters; English words are never split. Lines stay tidy even in a narrow sidebar
- **Icons from custom fonts**: status and field icons are packed into two fonts in the Unicode Supplementary Private Use Area-B, so they never compete with CJK fonts for code points; the icons are aligned to the text center and sit on the same baseline as the text after them
- **Out of the way of terminal shortcuts**: expanding to a depth uses ⇧1 / ⇧2 / ⇧3. Terminals like Tern and iTerm use ⌥ plus a digit to switch tabs by default, so those keys never reach Claude Code

</details>

<details>
<summary>Expand: Full Usage Guide, 6 Views, Keybindings, Folding & 20-Status Tables</summary>

### Usage

#### Recommended: make view 1 your main screen

Keep the sidebar on **view 1, *What I need to do*** (press `1`, or open it there directly with `/outline me`).

In this collaboration the human bottleneck is attention during review, and view 1 is everything waiting on you, lined up as one queue:
- blocks Claude finished that wait for your review (ToReview);
- questions it asks you, such as "shall I go on and add it?";
- tasks handed to you, such as "restart the terminal to see the effect";
- things where it got stuck and needs you (Errored, NeedOK?, Waiting).

You do not need to read the whole conversation stream. Watch this queue and clear it item by item. The *Replying and reviewing* keys below are designed around this view.

A typical round trip:

1. Claude finishes a turn; view 1 shows a new block waiting for review and a few things for you to answer or do.
2. **Blocks waiting for review**: press Space (in the desktop app, double-click the row) to expand and look at the evidence under "done". If it is good, press `D` or `Y` to approve; if not, press `⇧R` for rework, `⇧U` if it is unclear, `⇧F` if it failed (or press `B` to step from mild to severe). 4 seconds after you stop, the mod sends a message for you, and Claude reworks, explains or asks.
3. **Questions for you**: press `Y` or `N`; 4 seconds after you stop it goes out as your answer and Claude acts on it.
4. **Tasks handed to you**: press `D` (or `Y`) when done. Nothing is sent on its own; Claude hears about it with your next message.
5. Once cleared, the queue is empty. Settled items fold away on their own, with no tidying needed. To see everything still open, press `O` to reach the "hide Done" step. Coming back after an interruption, look at view 3, *What I asked it to do*, first to load what you were doing back into your head.

#### Commands

- `/outline [view]`: open the outline pane, optionally at a given view. Views: me, conclusions, asks, done, all, tech
- `/outline export [view] [file]`: copy a view as Markdown; with `file`, save it as `outline-export.md` in the working directory instead
- `/agenda`: everything across all sessions that is waiting on me and not yet done

#### Views (number keys)

| Key | View | What you see |
|---|---|---|
| `1` | What I need to do | **Recommended main screen.** Blocks waiting for your review, questions for you, tasks handed to you, things stuck and waiting for you; each item can change status on its own |
| `2` | Questions and conclusions | The questions I asked (phrased as questions) with their conclusions, plus the conclusion reached in each turn |
| `3` | What I asked it to do | Everything I asked for: my words, how many items got done, how many have evidence, how many results are verified, how many still wait on me, the conclusion. Look here first after an interruption |
| `4` | What it has done | Every "done" item with its evidence underneath |
| `5` | All | The whole outline |
| `6` | Technical info | Usage, cache hit rate, duration, model, skills, MCP, subagents; review metrics at the bottom |

The order of the number keys can be changed in the `views` field of `/config`. The view bar shows at most 5 entries: with more than 5 views it shows the first 4 and tucks the rest into "…"; click it to show them all, and it closes again once you pick one. When the view you are on is tucked away, its name shows on "…". Number keys still reach every view, so put the ones you use most in the first 4.

#### Replying and reviewing

Click the outline tree once and the keyboard goes to the sidebar. These keys are used most in view 1.

| Key | Action |
|---|---|
| Space | Expand / collapse details to see the evidence under "done" (in the desktop app, double-click the row). Expanding a block waiting for review counts as having looked at its evidence |
| `D` | Done: finished / review approved. A block waiting for review must have its evidence looked at first; if not, the first press only expands it for you |
| `Y` | Yes: answer "yes". On a block waiting for review it approves, same as `D` |
| `N` | No: answer "no" |
| `A` | Reply: if the cursor row is still open (a block waiting for review, a question to you, a task handed to you…), a reply box appears under the toolbar; type and press Enter to send it to Claude together with which item it answers. Enter on an empty box closes it without sending. Settled rows get no box. If clicking the tree switched you to the English keyboard, it switches back to your input method so you can type Chinese. Also in the Enter menu as "回复" |
| `-` | Skip: skip it, neither you nor Claude does it. No message is sent; it counts as settled (in the desktop app use the Enter menu) |
| `⇧R` | Rework: right direction, details need changes. Claude restates what to change first and starts once you confirm |
| `⇧U` | Unclear?: you did not follow what it did. Claude does not touch code yet and explains with the evidence |
| `⇧F` | Failed: it did not work. Claude looks for the cause in the evidence and reworks, or asks you if unsure |
| `⇧S` | Suspended: put it aside. Claude leaves it alone and notes how far it got |
| `⇧C` | Cancelled: drop it. Edited files are listed and Claude asks whether to revert |
| `B` | Cycle through the five above from mild to severe: Rework → Unclear? → Failed → Suspended → Cancelled |
| `S` | Normal flow: Todo → Doing → Done → Todo. On a block waiting for review it approves; to send one back to keep working, pick Doing in the `⏎` menu |

What goes to Claude right away:
- **Sent right away** (4 seconds after you stop, time to switch to the status you want): a block waiting for review marked as not approved or sent back to Doing; a question to you answered Yes / No. When you send back several items at once, Claude is also asked to hand independent ones to subagents in parallel.
- **Carried with your next message**: Done, review approval, Y / N on tasks handed to you. No extra turn for a single "OK".

`⇧` plus a letter only works in the terminal tree (desktop buttons do not tell case apart); in the desktop app use "负面状态" in the "更多操作" dropdown.

#### Multi-select, search, bulk cleanup

| Key | What it does |
|---|---|
| `⇧↓` / `⇧↑` | Multi-select: extend a range down / up from the cursor row; the top of the tree says how many rows are selected. Any status key above (`D` `Y` `N` `-` `S` `B` `⇧R`…, or a status in the `⏎` menu) then changes every selected row; dimmed ancestors shown only for context are left out. Plain ↑↓, a click or switching views clears the selection |
| `⌘G` | Group: hang the selected blocks (or the cursor's block when nothing is selected) under a new block placed where the first one was. A title box then opens under the toolbar: type a title and press Enter, or press Enter on an empty box to have Haiku write one from those blocks' titles and conclusions. The new block is an ordinary block you can set a status on, fold and zoom into; it starts as Todo while anything under it is still open, Done otherwise. Grouping ignores the 3-level limit, and blocks it moves count as changed by hand, so `M` leaves them alone. It only arrives when your terminal passes ⌘ through (⌥G also works where Option acts as Meta); otherwise use the toolbar's "归组" button or the `⏎` menu |
| `⌘⇧G` | Ungroup: delete the group under the cursor and lift its blocks back to the group's level. The `⏎` menu also has "改组标题" (rename group) |
| `Q` or `/` | Search: a search box appears under the toolbar and filters as you type. Blocks whose title, your words, did, conclusion, questions or "needs me" items contain the text stay visible, ancestors kept as context, on top of the view filter. If clicking the tree switched you to the English keyboard, opening search switches back to your input method so you can type CJK. Submit an empty box to close it |

**Stale block prompt**: when 5 or more blocks are still open (blocks waiting for review excluded), 10 or more turns old, and you never changed their status by hand, a line appears under the toolbar: "全部 Done" marks them all Done, "不用" stops prompting for those blocks. The changes are carried to Claude with your next message like any other. Blocks waiting for review are left out because they need you to look at the evidence before Done.

In the terminal, Esc belongs to Claude Code and never reaches the sidebar, so plain ↑↓ is how you clear a selection. In the desktop app, ⇧-click a row to select from the cursor to that row; selected rows get a tinted background. The toolbar's "归组" button and the "More actions" menu's ungroup and rename entries work there; a plain click clears the selection.

#### Moving and folding

**Auto-fold**: when everything in a subtree is settled (Done, Cancelled, or answered Yes / No), it folds into one line showing only the top block's title, so what is still open stays in front.
- It does not fold while the cursor is inside the subtree; after the cursor leaves it **waits 3 seconds** before folding, and coming back within that window cancels it. So right after you mark the last item Done, nothing vanishes in front of you.
- Blocks you opened by hand with `→` or `E` are not auto-folded again; when `O` is on "expand all" or `⇧1/2/3` sets a depth, your instruction wins.
- It only applies in the three views that track current progress: *What I need to do*, *What I asked it to do* and *All*. *Questions and conclusions*, *What it has done* and *Technical info* are about finished work anyway and never fold; exports are not affected.

**Folding into "…"**: in the upper part of the outline, a run of 3 or more consecutive top-level blocks whose whole subtrees are settled folds into one line, "▸ … N settled blocks (→ to expand)". The newest block always stays visible, and the block under the cursor or one you opened by hand breaks the run. With the cursor on that line, press `→`, Space, or *Details* in the ⏎ menu, or click it, to expand it; the cursor lands on the first block of the run, and an expanded run stays expanded for the rest of the session. It follows the same views as auto-fold above, does not apply while searching or zoomed, and `O` on "expand all" expands it too.

**At most 5 per level**: a person can keep track of about 5 chunks at once, so when one level (top-level topics, or the child blocks and *What I need to do* items under a block) has more than 5, only the newest 4 stay and the earlier ones fold into one line, "▸ … N more (→ to expand)"; if some of them are waiting on you, it reads "N more, k waiting on you". The block under the cursor and the one still running always stay. Expand it the same way as above; a level you expanded stays fully shown for the rest of the session. The "done" list under a block works the same way: past 5, it shows the first 4 and "N more"; open the details to see them all. To see everything at once, switch `O` to "expand all" or search: neither folds. Export is not affected.

**Clicking a row in the desktop app**: the desktop app draws no arrows or bullets; the whole row (icon, title, fields) is clickable. Click a block that has children to fold them, and click again to expand them; double-click to open its details, and double-click again to close them. In the terminal, use `←` / `→` to fold and Space for details as before.

**The ruler**: the row of small bars below the divider and above the outline has one bar per turn of the whole session, oldest on the left. Its color follows that turn's status; its height says whether you are needed: settled turns are lowest, open ones a bit taller, ones waiting on you taller still, and the turn under the cursor is full height. However long the outline gets, you can see at a glance how long the session is, where the items waiting on you pile up and where you are now. Click a bar and the cursor jumps to that turn; if the current view hides it (view filter, search, zoom, folding, "hide Done"), those are cleared, and if it is still hidden the view switches to *All*. The ruler always stays on one row and always leaves some room on the right: with few turns each bar widens (up to 3 columns), with more turns each takes one column, and beyond that several turns share one bar, represented by the most urgent of them. When the running turn finishes, its bar blinks twice and stops, to tell you it is your turn. In the desktop app, the bar under the pointer and its neighbors swell like the Dock, and the line below shows that turn's title; the terminal draws a single row that does not follow the pointer.

**Where the cursor is when you open a view**: by default the cursor sits on the newest row, which is what Claude is working on. While it is there, opening the outline or switching to another view puts the cursor on that view's newest row and centers it in the window (leaving the lower half empty for what comes next); the first arrow key or scroll wheel turn goes back to normal scrolling. Once you have moved the cursor somewhere else yourself, switching views keeps things as you left them: if that block is in the new view, the cursor stays on it.

| Key | Action |
|---|---|
| `J` / `K` | Move the cursor down / up (↓ / ↑ also work) |
| Scroll wheel | When the outline is taller than the pane, one notch scrolls 3 lines. After scrolling the window stays where you scrolled; moving the cursor pulls it back to the cursor's block. The window is cut by lines; "↑ n lines" and "↓ n lines" tell how many lines lie above and below |
| `T` | On a child block: fold its parent and jump the cursor to it; press again to fold one more level up. On a top-level block: open or close its own children |
| `E` | The reverse of T: expand the children of the cursor's block and jump to the first child; press again to go one level deeper |
| `←` / `→` | Fold / expand the children of the cursor's block (`Ctrl+↑` / `Ctrl+↓` also work) |
| `⇧1` `⇧2` `⇧3` | Expand the whole outline to depth 1 / 2 / 3 and fold anything deeper (⌥1 / ⌥2 / ⌥3 also work if your terminal does not take them) |
| `O` | Cycle levels: top level only → all titles → expand all → hide Done. "Hide Done" hides everything settled (Done, Cancelled, Skip, and anything answered Yes / No), for both blocks and *What I need to do* items; a hidden block that still has open children is dimmed and kept as context |
| `Z` | Focus: show only the cursor's block and its children; press again to leave |
| `L` / `H` | Indent / outdent: hang this block under the previous one, or lift it back a level (⌥→ / ⌥← also work). The AI never touches a hierarchy you changed by hand |
| `M` | Re-layout: hand the whole outline to the model to regroup by topic, with turns on the same topic side by side and at most 3 levels; blocks whose hierarchy you changed by hand stay put. Until you send your next message, press `M` again to undo |

#### Other keys

| Key | Action |
|---|---|
| `P` | Refresh progress: for the turn that is running, have the model write one line on how far it got |
| `R` | Recap: generate a recap of this session from the outline |
| `G` | Jump to the source: scroll the chat to where the cursor row came from. A block jumps to your message; a "needs me" item jumps to Claude's answer in that turn, for when you need the context to understand what it is asking |
| `]` / `[` | Walk the chat by outline level: move the cursor to the next / previous block at the same level and scroll the chat there; at the end of a level it goes on to the next block one level up. Press `⇧1` first to keep only top-level topics and page through a long session topic by topic |
| `X` | Export: copy the current view as Markdown |
| `I` | Legend: show what every status and field icon means |
| `⏎` | Open the menu with every action (change status, focus, export and more), usable with just the arrow keys and Enter |
| `⌘/` or `Ctrl+/` | Change status, same as S |

- The keyboard has two layers: pick a view in the view bar with digits or ←→, press ⏎ to enter and the cursor moves only through that view's rows, ⌫ returns to the view bar; digits in the tree switch views directly too
- You can only enter the tree with a mouse click (Claude Code does not let a key hand the keyboard to a custom-drawn area). Esc belongs to Claude Code and returns the keyboard to the whole pane; click the tree again to come back
- Clicking only moves the cursor and never changes status; status changes are keyboard-only

#### Task statuses

There are 20, following the keywords, colors and icons of the Obsidian plugin todoseq, plus a few that only humans use. Press `I` to see every icon in the pane.

They are grouped by "whose hands this is in right now". Every status can be picked directly from the `⏎` menu; once you change a block's status by hand, Claude's later summaries do not overwrite it.

**On Claude's side, in progress or queued**

| Status | Meaning | Who sets it | What happens next |
|---|---|---|---|
| Todo | Decided, not started yet | The summarizing model; you, by cycling with `S` | `S` turns it into Doing |
| Todo4AI | Left for the AI to do later | The summarizing model | — |
| Doing | Not finished, continues next turn. The turn that is running is also Doing, with a spinning icon | The summarizing model; the mod at the start of a turn | `S` turns it into Done. Picking Doing in the `⏎` menu on a block waiting for review sends it back to Claude to keep working |
| Queued | In the queue, will resume on schedule | The summarizing model | — |
| Delegated | Running in a subagent or another agent | The summarizing model | — |
| Paused | Stopped halfway, interrupted, to be resumed later | The summarizing model; the mod as a fallback when you interrupt a turn | — |

**Waiting on you (shows up in view 1, *What I need to do*)**

| Status | Meaning | Who sets it | What happens next |
|---|---|---|---|
| ToReview | Finished, waiting for your review | The summarizing model; *What I need to do* items Claude says it did for you also become this automatically, marked "[自动]" | `D`, `Y` or `S` approves, after you have looked at the evidence; if not approved, use the statuses under *Your judgment* below |
| NeedOK? | Stopped, waiting for your approval, confirmation or choice | The summarizing model | Answer with `Y` / `N`, sent to Claude right away |
| Waiting | Waiting on you or on something external | The summarizing model | Once every *What I need to do* item inside is settled (you mark the last one by hand, or later conversation settles it as you said), the block turns Done on its own |
| Errored | Stopped on an error, needs you | The mod: set as soon as a turn ends on an API error, without waiting for the model | After you deal with it, change it with `S` or `D` |

**Stuck on the agent's side**

| Status | Meaning | Who sets it | What happens next |
|---|---|---|---|
| Hit Limit! | Hit a quota or usage limit, waiting for the reset | The mod: set when a turn ends on an API error and the reply mentions a usage limit (it reads the words; the engine gives no error type) | Continue once the quota is back |

**Your judgment (review, answers, skip)**

| Status | Meaning | How to set it | What happens next |
|---|---|---|---|
| Rework | Right direction, details need changes | `⇧R`, or cycle with `B` | Human-only. 4 seconds after you stop it goes to Claude, which first restates what to change and starts once you confirm |
| Unclear? | You did not follow what it did | `⇧U`, or cycle with `B` | Human-only. Goes to Claude: do not touch code yet, explain with the evidence |
| Yes | Answer "yes", agree | `Y` | Human-only. A question to you is sent to Claude right away and it acts on it; a task handed to you rides along with your next message. `Y` on a block waiting for review approves it and makes it Done |
| No | Answer "no", disagree | `N` | Human-only. Same as above; Claude will not go ahead with what it planned and asks you if unclear |
| Skip | Skip it, neither you nor Claude does it | `-` | Human-only. No message is sent; it counts as settled |

**Finished**

| Status | Meaning | Who sets it | What happens next |
|---|---|---|---|
| Done | Finished | The summarizing model; you, with `D` or `S`; *What I need to do* items you said in a message you finished are set automatically, marked "[自动]" | Settled |
| Failed | Tried, did not succeed | The summarizing model; you, with `⇧F` or `B` | On a block waiting for review it goes to Claude for rework or questions. Not settled and never hidden, since it still needs rework |
| Suspended | Put aside for now | The summarizing model; you, with `⇧S` or `B` | On a block waiting for review it goes to Claude: leave it alone and note how far it got |
| Cancelled | Dropped | The summarizing model; you, with `⇧C` or `B` | Settled. On a block waiting for review it goes to Claude to stop, and it asks whether to revert edited files |

**General rules**

- **Settled**: Done, Cancelled, Skip, Yes and No. A subtree made only of these folds automatically, and is hidden when `O` is on "hide Done".
- **Sent to Claude right away** (4 seconds after you stop): a block waiting for review marked Rework, Unclear?, Failed, Suspended or Cancelled, or sent back to Doing; a question to you answered Yes / No. When you send back several at once, Claude is also asked to handle them with subagents in parallel.
- **Carried with your next message**: every other manual change, including Done, review approval, Skip and Y / N on tasks handed to you. Each is a structured "item: A → B" with the meaning of each status attached.
- **Human-only**: Rework, Unclear?, Yes, No and Skip. The summarizing model never picks these.
- **Reported by the agent to you**: Errored and Hit Limit!. The mod sets them when a turn ends on an error, so you never have to tell it.
- **"[自动]"**: when later conversation settles something that was waiting on you, the changed items and blocks carry this mark; it disappears as soon as you change the status.

</details>

<details>
<summary>Expand: Fonts, Privacy & Security Disclosure, and Registered Hooks</summary>

Icons are drawn with the two fonts in `fonts/` (subsets of Phosphor and Lucide, in the Unicode Supplementary Private Use Area-B). In the terminal, install both fonts first and add them to your terminal font's fallback chain; the desktop app uses SVG directly and needs nothing. After the fonts are updated, reinstall them and restart the terminal for the change to take effect.

The icons are aligned to the text center of Maple Mono (`tools/align_icons.py`). If you use another terminal font and the icons sit too high or too low, change `CENTER` and `HEIGHT` at the top of the script and run it again.

After changing the code, run `/reload-plugins` in Claude Code.

### What it runs, sends, reads and writes

Everything you should know before installing is listed here, and all of it can be matched against the source:

- **Calls a model to summarize**: after each turn it asks Haiku (through your own Claude Code session, on your account and quota) to summarize the turn. What gets sent: your prompt for the turn (first 2,000 characters), Claude's answer (first 4,000 characters), the files edited this turn (names only), the commands run and their last output line, subtask conclusions, and the titles of the existing outline. `P` (refresh progress) and `R` (recap) make one call each; `M` (re-layout) makes one call that sends the title and conclusion (first 60 characters) of every turn; leaving a new group's title empty makes one call that sends the title and conclusion (first 60 characters) of each block in the group. The tokens spent are recorded separately in the technical info view as "the outline's own cost".
- **Sends messages for you**: 4 seconds after a review is not approved, or after you answer a question with Y / N, it submits a message to Claude in this session on the mod's behalf; statuses you changed in the sidebar are attached to your next message. These messages go only to Claude in this same session, and they contain only: the titles of the outline items you just answered or reviewed (titles the outline already shows you), the status you gave each one, a fixed instruction for that status (written in `VERDICT` and `PARALLEL` in `hooks/register.tsx`), and a list of the statuses you changed (`item: old status → new status`). No file contents, session ids, paths or anything from outside the outline go into them.
- **Runs a local program** (macOS only): it switches to the English keyboard when you click into the sidebar, and back to your original input method when you return to the prompt. This runs the system's own `/usr/bin/osascript` with a short JavaScript for Automation script, written as fixed text in `hooks/register.tsx`, that calls the macOS input source API; nothing is compiled and nothing is written to disk. The script is passed on standard input, with the ID of the input source to switch to written at its start as a JSON-escaped string, and no environment variables set. That ID is only ever one of two values: the fixed `com.apple.keylayout.US`, or the input source ID this same script printed a moment earlier (your original input method, to switch back to). Nothing from the conversation, the session or the outline is passed to any program. The script does not touch the network.
- **What it reads**: the tool calls in this session (file names, commands and whether they succeeded, the last output line), to attach evidence to "done" items. It never reads file contents and never acts on what a tool returned.
- **What it stores**: each session's outline, keyed by the session id (the id is only used as this storage key and to tell the current session apart in `/agenda`; it is never sent anywhere), in the local storage Claude Code gives plugins (`~/.claude/plugins/store/`), up to 100 sessions; `/agenda` and the cross-session metrics read from there.
- **What it writes**: one file only, `outline-export.md` in the working directory, and only when you run `/outline export [view] file`. The file name is fixed text in the call; it cannot be pointed at another path, so it never writes settings, start-up, build or instruction files. `X` copies to the clipboard.
- **What it runs**: exactly one command, written as fixed text in a single place in `hooks/register.tsx` (`switchInput`): `/usr/bin/osascript -l JavaScript`, which switches the input method; the script goes in on standard input and is the fixed text right there in the call, with only the input source ID at its start changing. It runs nothing else, and nothing taken from the network, a model reply or a tool call.
- **What it does not do**: it makes no network requests of its own (no `$.http`), sends no telemetry, reads no credentials or API keys, does not change Claude Code's permission settings, does not run slash commands for you and does not call tools itself. Every "token" in the code means a count of model usage tokens; `www.w3.org` is the namespace of the desktop app's SVG icons and is never requested.

#### Hooks it registers

| Hook | What it does |
|---|---|
| `session.start` | Registers the `/outline` and `/agenda` commands, restores this session's outline from local storage and opens the sidebar |
| `classic.SessionStart`, `classic.UserPromptSubmit` | Reads only the session name (`session_title`) and draws it as the title at the top of the outline, then passes the event on unchanged with `return next(e)`: it never blocks, edits or answers it, and makes no permission decision |
| `command.run` (`outline`, `agenda`) | Answers these two commands: opens the pane, exports the outline, collects open items |
| `command.run` (`btw`) | `/btw` runs as usual; after it answers, a block is recorded in the outline. The command itself is not changed |
| `turn.start`, `turn.complete` | Creates an "in progress" block when a turn starts; when it ends, records usage and asks Haiku to summarize |
| `tool.call` | Records which files this turn edited and which commands ran and whether they succeeded, as evidence for "done". Every call goes through unchanged: it never blocks, rewrites or adds a call |
| `prompt.submit` | When you send a message, attaches the statuses you changed in the sidebar as extra context for Claude; the message text is not changed |
| `prompt.edit` | When you return from the sidebar to the prompt, the first key switches the input method back |
| `session.append` | Records the ids of your message and of the last answer in each turn (for Jump to source) and the text Claude wrote this turn (for summaries and progress), and shows Claude Code's own recap at the top of the sidebar; the transcript itself is not changed |
| `ui.render` (`Pane`), `ui.message`, `ui.scroll` | Draws the sidebar and the Agenda pane, and receives keys, clicks and scrolling in the outline tree |

</details>

## License

The code is licensed under **AGPL-3.0** (`AGPL-3.0-only`), see [LICENSE](LICENSE) and [NOTICE](NOTICE). The icon fonts in `fonts/` and the icon paths in the code come from Phosphor Icons (MIT) and Lucide (ISC) and keep their own licenses, see [fonts/LICENSES.md](fonts/LICENSES.md).
