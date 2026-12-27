# Outline Sidebar

[简体中文](README.md) | English

[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-3b82f6.svg)](LICENSE)

Outline Sidebar is a right-sidebar outline and **Heptabase-style bounded Thought-Chain Board** plugin for AI coding clients. It serves two complementary purposes: **knowing what you actually did** (edited files, settled decisions, verification status, and a Session Outcome ledger) and **extracting the conversation's spine and thought chain** (distilling exploration, hypotheses, pivots, trade-off `why` cues, and conclusions out of long threads into a 3-level tree, a single-session **Heptabase-style section whiteboard**, and a same-host **Global swimlane board** that opens directly in Board view when fullscreen), paired with a bottom Attention Ruler.

Four active editions are maintained: **Google Antigravity (`v1.9.2`)**, **OpenAI Codex Desktop (`v1.6.2`)**, **WorkBuddy Desktop (`v1.5.2`)**, and **DeepSeek Harness (`v1.12.2`)**.

## Contents

- [Supported Clients](#supported-clients)
- [Why This Plugin Exists](#why-this-plugin-exists)
- [Features and Screenshots](#features-and-screenshots)
- [Quick Install](#quick-install)
  - [One-Click Copy AI Install Prompt](#one-click-copy-ai-install-prompt)
  - [Google Antigravity](#google-antigravity)
  - [OpenAI Codex Desktop](#openai-codex-desktop)
  - [WorkBuddy Desktop](#workbuddy-desktop)
  - [DeepSeek Harness](#deepseek-harness)
- [How to Use](#how-to-use)
  - [Opening the Panel](#opening-the-panel)
  - [Panel Controls Map](#panel-controls-map)
  - [Common Actions](#common-actions)
  - [Slash Commands](#slash-commands)
- [Client Differences](#client-differences)
- [Privacy and Safety](#privacy-and-safety)
- [Legacy Archive (Claude Code)](#legacy-archive-claude-code)
- [License](#license)

## Supported Clients

| Client | Version | Highlights | Jump |
|---|---|---|---|
| **Google Antigravity** | `v1.9.2` | Per-session outline, left-sidebar fullscreen Board (`/board`) with cross-session drill-in, adaptive 2–6 column layout & 5-tier semantic zoom, breadcrumb thumbnail switcher / filmstrip tick scrubber / lineage highlight, streaming Refine progress bar, 3 density levels, subagent branch tree | [Install](#google-antigravity) |
| **OpenAI Codex Desktop** | `v1.6.2` | Same sidebar UI and read-only Thought-Chain Board (auto-Board when fullscreen, adaptive 2–6 column layout, 5-tier semantic zoom, breadcrumb thumbnail switcher / filmstrip scrubber / lineage highlight), streaming Refine progress bar, manual thread binding, subagent branch tree, double-click copy snippet for find lookup | [Install](#openai-codex-desktop) |
| **WorkBuddy Desktop** | `v1.5.2` | Native right-panel tab with read-only Thought-Chain Board (auto-Board when fullscreen, adaptive 2–6 column layout, 5-tier semantic zoom, breadcrumb thumbnail switcher / filmstrip scrubber / lineage highlight), streaming Refine progress bar, automatic session binding, native composer quote pills, noise-free transcript filtering | [Install](#workbuddy-desktop) |
| **DeepSeek Harness** | `v1.12.2` | Native right-sidebar tab, full read-only Thought-Chain Board (auto-opens sidebar in Board view when fullscreen, adaptive 2–6 column layout, 5-tier semantic zoom, breadcrumb thumbnail switcher / filmstrip scrubber / lineage highlight), streaming Refine progress bar, 3 density levels, double-click scroll & highlight in chat, one-click view export | [Install](#deepseek-harness) |

The legacy **Claude Code** edition (`v0.15.0`) is no longer maintained and is archived at the bottom of this page.

## Why This Plugin Exists

Outline Sidebar has two core goals: **first, knowing what you actually did** (clearing cognitive debt accumulated during vibe coding and keeping a Session Outcome ledger); **second, extracting the spine and thought chain of a conversation** (pulling exploration, hypotheses, pivots, trade-off reasoning, and final conclusions out of a noisy linear chat while reducing task-switching overhead).

Two practical problems show up in everyday AI-assisted coding:

1. **You rarely stop to read every detail while moving fast**: to keep momentum and finish the task, you usually push forward first and go back to understand the details afterward.
2. **Scrolling back through long chat history hides the plot**: once a task is done, tracking down what changed, which decisions stuck, why the approach pivoted from A to B, and what still needs review inside a linear chat stream takes significant effort.

Outline Sidebar keeps a live, structured outline and read-only Thought-Chain Board in the right sidebar to serve both goals:

- **Knowing what you did (clearing cognitive debt / outcome ledger)**: the sidebar groups long conversations into a tree capped at 3 levels while preserving user question turns. Switch to **Q&A** to read every question alongside its answer, use the **3 density levels** to expand edited files, command logs, and raw conversation text, and check the bottom **Session Outcome** card for final decisions, deduplicated files, artifacts, `PR #N` refs, verification counts, and open items (with one-click recap copy).
- **Extracting the spine & thought chain (causal clarity / fast resume)**: in **Board** view, the **`Spine | All`** toggle folds consecutive routine steps to spotlight goals, questions, hypotheses, pivots, decisions, and blockers—annotating pivots with same-language `why` cues, dimming superseded nodes (**Revised**), and docking subagents on the side without breaking the main causal chain. Each phase block exports a one-click **stage handoff card** or **Mermaid** flowchart. During live work, the bottom **Attention Ruler** and pinned top summary bar let you resume without scrolling up.

## Features and Screenshots

> Most screenshots below show the shared right-sidebar interface used by **Google Antigravity**, **OpenAI Codex Desktop**, and **WorkBuddy Desktop**; **DeepSeek Harness** provides the matching layout and controls.

### Read-Only Thought-Chain Board (`Outline | Board`)

In all four active clients (**Google Antigravity**, **OpenAI Codex Desktop**, **WorkBuddy Desktop**, and **DeepSeek Harness**), click **Board** in the top header (or press **`B`** when the panel is focused) to switch to the lightweight, read-only Thought-Chain Board. **When the host window is fullscreen (rather than split-screen), opening a session defaults directly to Board view** (and **DeepSeek Harness** also auto-expands the right sidebar); split-screen keeps **Outline** as the default:

<p align="center">
  <img src="docs/components/board-live-spine-outcome.webp" alt="Live screenshot: multi-column spatial Thought-Chain Board with Spine/All folding, subagent cluster, Revised pivot node, Session Outcome ledger, and bottom inspector" width="560" />
</p>

<p align="center">
  <img src="docs/components/board-live-semantic-links.webp" alt="Live screenshot: Thought-Chain Board showing phase blocks, cross-block semantic edge label, pivot strip, and bottom read-only inspector" width="340" />
  &nbsp;&nbsp;
  <img src="docs/components/board-live-subagents-flow.webp" alt="Live screenshot: Thought-Chain Board showing subagent branches, detour edge lanes, thinking cues, and zoom controls" width="340" />
</p>

- **Heptabase-style bounded whiteboard & 5-tier semantic zoom**: first-class phase sections (click headers to center, collapse sections into compact summary cards, or click **Focus active** to fold earlier stages), **5-tier progressive semantic zoom** (`macro < 0.48` / `overview < 0.68` / `mid < 0.88` / `detail < 1.32` / `closeup >= 1.32`: low zoom hides body text and secondary metadata while enlarging card titles instead of shrinking unreadable text; zooming in progressively reveals status, conclusions, edited files, and command details, and closeup expands reasoning cues, open items, and file chips), bounded camera panning (never get lost in empty dot-grid space), per-block right-gutter detour lanes, and **resting lineage highlight** (edges stay muted at rest; selecting or hovering a node highlights blue upstream and purple downstream chains while click-through card layers keep block headers clickable).
- **Floating breadcrumb switcher, quick-locate & filmstrip scrubber**: a centered dark frosted breadcrumb pill paired with an `80×48` SVG thumbnail group switcher (`Enter` / `Space` to activate, `[` / `]` to step stages); top-right compact locate pills jump to **Current** (`G` / `C`, pulsing the active task block), **Attention** (`A` / `!`, cycling blocked / errored / stale cards), **Pivots** (`P`), and **Outcome** (`O`) (wrapping cleanly on narrow panes); a bottom horizontally scrollable **filmstrip tick scrubber** (`212px` live preview card, `< / >` and `← / →` stepping) plus an **upward zoom menu** (zoom presets, **`Spine | All`**, vertical/spatial switch, fit-to-view `0` / `F`, and **Copy Mermaid**).
- **Pure stratified bilingual UI**: top-bar `中`/`EN` toggle follows conversation locale automatically with one-click lock (`Auto / ZH / EN`).
- **Works before Refine**: flat long threads auto-group into dashed draft phase blocks at context compaction points, 30-minute gaps, or every 6 turns with zero extra model tokens.
- **Semantic edges, pivots, and incremental Refine**: a single **Refine** pass updates both the 3-level outline and the thought-chain graph—phase blocks (explore / hypothesis / pivot / implement / verify / blocked), pivot strip, semantic edges, causal `why` cues distilled in the conversation's language (nodes superseded by `pivots_to` / `revises` are marked **Revised**). When new turns arrive after a Refine pass, clicking **Refine** runs in **incremental mode** by default (freezing prior curated stages; **Shift+Click** forces a full rebuild). While running, a persistent **streaming progress bar** displays live stage, elapsed time, and incoming topic chips (with live Board block previews).
- **Spine vs. All & side-attached subagents**: toggle **`Spine | All`** (defaults to **Spine** when routine steps or subagents exist) to fold consecutive routine steps into `+N routine` pills (auto-expanded when matched by search) and tuck subagent/Swarm branches into collapsible side-attached clusters with role badges (`Verify` / `Review` / `Research` / `Swarm`), keeping completed subagents from being mislabeled as red `Blocker`s.
- **Session Outcome ledger & stage handoff cards**: a bottom **Session Outcome** card aggregates final decisions, deduplicated edited files, artifacts, `PR #N` refs, verified/stale counts, and open items (jump straight to it via the **Outcome** button, with one-click **Copy recap**); each phase block header also offers a one-click **Copy stage handoff** button for carrying context into a new thread.
- **Intuitive wheel & drag navigation**:
  - **Hover over the board** (phase blocks or step cards) + vertical scroll: **zoom at pointer** (`⌘/Ctrl + wheel` also zooms anywhere).
  - **Hover outside the board** (dot-grid blank canvas) + scroll: **pan the canvas**.
  - **Drag from anywhere** (on blocks/cards or blank space): **free 2D pan** (movements `< 4px` still register as normal click / double-click on cards).
- **Upgraded thought-chain extraction pipeline**: all four clients share scored reasoning-cue extraction (skipping high-entropy cipher blobs and polite-offer noise while sampling head/middle/tail decisions), error-recovery tracking with secret redaction, anti-double-counting evidence attribution, subagent finding roll-ups, parallel-chunk cross-segment anchors, and compaction divider lines on the board.
- **Adaptive layout and inspection**: narrow columns (`< 560px`) use vertical flow with right-side detour lanes; wide columns (`>= 560px`) solve an **adaptive 2–6 column** spatial grid based on viewport aspect ratio, stacking each column tightly with an aligned first row and placing the Session Outcome ledger across 3 zero-overlap candidate slots (below). Initial fit respects measured HUD safe insets (with a readable floor on narrow-tall viewports) and refits on resize while preserving manual zoom and pan. The upward bottom zoom menu covers zoom presets, `Spine | All`, vertical/spatial switching, `0` / `F` fit-to-view, and **Copy Mermaid**. Filter and `/` search spotlight matching nodes while keeping causal links; clicking a card highlights direct neighbors and opens a bottom read-only inspector (one-way quote / open file / reveal in outline / open child session), and double-clicking reveals it at Density 3 (or jumps to chat in DeepSeek Harness).

<p align="center">
  <img src="docs/components/thought-chain-board.webp" alt="Outline Sidebar wide multi-column spatial grid Thought-Chain Board showing semantic phase blocks, pivot strip, and labeled Bezier edges" width="760" />
</p>

### Global Thought Chain (`Outline | Board | Global`)

Switch to the third header tab (**Global**) to reuse the same **Heptabase-style bounded section whiteboard engine** for an overview of parallel top-level sessions inside the **same host client** (**1 section = 1 parallel top-level session**, strictly single-host; subagent/Swarm workers attached to a parent session and internal Refine helper sessions are automatically filtered out):

<p align="center">
  <img src="docs/components/global-thought-chain.webp" alt="Live screenshot: Global Thought-Chain swimlane board showing workspace and time filters, 4-bucket sorting, cross-session file conflict and PR handoff links" width="780" />
</p>

- **Cross-session edge legend**: **Solid red (`Conflict`)** = same-repo parallel sessions editing the same file(s) (both open or within 2 h; multi-file pairs aggregate into one edge such as `main.mjs +30`) · **Dashed blue** = same-repo staggered file handoff · **Dashed amber** = shared `PR #N` or session-ID reference handoff · **Solid violet** = parent-child lineage.
- **4-bucket priority sorting**: groups sessions automatically into **Needs me** (blocked / errored / stale / unread wakeup) → **Active** (running or updated within 15 min) → **Open** → **Settled**, normalizing git worktrees back to their main repository root.
- **Zero-LLM hard-evidence links**: detects and highlights cross-session **same-file conflicts** (solid red line + `Conflict` badge), **file handoffs**, **parent-child lineage**, and **`PR #N` ref handoffs** (dashed amber line), with a rolled-up global situation ledger.
- **Compact filters & quick jump**: filter by `This workspace / All workspaces`, `Today / Last 7d`, `All / Needs me / Conflicts`, jump to **Focus current**, or **Copy global Markdown**—sharing the same adaptive 2–6 column layout, 5-tier progressive semantic zoom, breadcrumb thumbnail switcher, and bottom filmstrip tick scrubber. On Antigravity, clicking **Link threads** runs an explicit on-demand synthesis pass, double-clicking jumps straight to that chat, and quoting sends a one-way reference into the current composer without auto-sending.
- **Antigravity left-sidebar fullscreen Board (`Outline Board` / `/board`)**: open the Global Thought-Chain Board fullscreen directly from Antigravity's left sidebar, drill into any session's single-session board, and return cleanly to the global overview—keeping global scope isolated even across host session switches and focus changes.

### Header Update Button & Popover

A persistent **version / update** icon button sits at the far right of the header (neutral outline when up to date, subtle ochre dot when an update is available, faint badge even after dismissing the top banner). Click to open a compact popover showing the version diff and up to 3 plain-text highlights, with **Recheck** (10 s cooldown), **Release notes**, **Dismiss**, and one-click **Insert upgrade prompt** (one-way composer insert + clipboard fallback, never auto-sends).

<p align="center">
  <img src="docs/components/update-check-popover.webp" alt="Live screenshot: header update icon button and compact popover showing version diff, highlights, and insert-upgrade-prompt action" width="400" />
</p>

### Reorganizing Long Threads (Refine)

**Automatic Refine uses model quota while the panel is visible.** Opening completed history does not start a model call. When a new reply finishes in the bound session, the panel sends new turns and brief topic summaries to the host’s Refine model. Hiding or closing the panel or switching sessions cancels the automatic job. On failure, the existing outline stays intact. Click Refine to retry. Automatic jobs never use WorkBuddy’s in-chat fallback.

Click the red-boxed second button (**Refine**) in the top-right corner to reorganize topic hierarchy and task statuses (up to 3 levels) in the background and update the session title without posting to the main chat. Under the hood, sparse output, compact schema, parallel Map-Reduce chunking, and a prewarmed standby worker pool significantly reduce actual latency; while running, a live **streaming progress bar** tracks stage, elapsed time, and parsed topic chips (streaming completed blocks onto the Board in real time). Turns containing substantive user questions carry higher weight so they are not merged or hidden; existing pins, edited files, command records, and subagent branches are preserved. Use it when wrapping up a task to review what happened.

<p align="center">
  <img src="docs/components/refine-semantic-topology.webp" alt="Outline Sidebar top-right Refine button for reorganizing topic hierarchy and task statuses in long conversations" width="380" />
</p>

### Q&A Tab: Reviewing Questions and Answers

Switch to the second tab (**Q&A**) to review every question you asked together with its answer in one place. Even when the bottom-right slider remains at default Density 1, the Q&A tab expands each answer directly without folding questions away.

<p align="center">
  <img src="docs/components/qa-knowledge-debt-view.webp" alt="Outline Sidebar Q&A tab showing user questions and expanded answers" width="420" />
</p>

### Pinned Summary Bar, Alerts, and Filters

The top summary bar keeps the active topic, latest conclusion, and pending confirmation or error items visible (including blockers reported by subagents). Directly below are four filter tabs (**All / Q&A / Decisions / Open**), `/` search, and file filter chips.

<p align="center">
  <img src="docs/components/resume-and-lenses.webp" alt="Pinned summary bar, subagent blocker alert, file-change staleness alert, header buttons, filter tabs, and file filter bar" width="820" />
</p>

### Bounded 3-Level Topic Tree and Auto-Folding

Conversations group into at most 3 levels with `▸` / `▾` / `•` toggles. When a sibling list grows past 5 turns, older turns fold automatically while pinned or starred items stay visible in order. Topics from before context compaction fold with a count marker (`+N · ★`).

<p align="center">
  <img src="docs/components/topic-tree-folding.webp" alt="Bounded 3-level topic tree, compacted topic retaining pinned items, time divider, and automatic folding past 5 siblings" width="490" />
</p>

### Bottom-Right 3 Density Levels

Click or drag the slider in the bottom-right corner to switch between three density levels:

- **Density 1 (default)**: expands only active items to keep noise low while coding.
- **Density 2**: shows summaries for a quick scan of earlier turns.
- **Density 3**: shows full details—edited files, command results, plan or artifact cards, and raw conversation text—for closer review.

<p align="center">
  <img src="docs/components/density-slider-modes.webp" alt="Comparison of the 3 density levels: Density 1 active only, Density 2 summary, Density 3 full details" width="840" />
</p>

### 8 Task Statuses and Inline Action Bar

Each row opens with an icon reflecting its state (doing, paused, errored, needs confirmation, waiting for review, etc.). Click the icon to open the status picker (including an **Auto** reset), or `Shift+Click` to cycle quickly. Click `…` or right-click a row to open the inline action bar directly beneath it (status / pin / importance `0–3` / quote / fold) without covering the bottom ruler. **Quote** only inserts text into the composer or context and never sends automatically.

<p align="center">
  <img src="docs/components/status-and-actionbar.webp" alt="8-status picker and inline action bar with pin, importance stars, and one-way quote" width="820" />
</p>

### File-Change Staleness Notice and Detail View

The sidebar records edited files and command results directly without spending extra model tokens. If a later turn modifies a file that an earlier conclusion depended on, the older item shows a stale notice (such as `⚠ ←#14`) linking to the editing turn; re-running passing tests clears it. Density 3 embeds plan and artifact cards (click **Open** to view in the client), command logs, and expandable raw conversation text.

<p align="center">
  <img src="docs/components/evidence-stale-artifacts.webp" alt="File-change staleness notice, plan and artifact cards, command logs, and expanded raw conversation details" width="510" />
</p>

### Subagent and Parallel Branches

Subagents and parallel branches fold beneath their launching turn (child panes display a coordinator return link at the top), showing the isolated worktree marker `⎇`, model short name, and elapsed time. Background replies light up a `● New reply` dot; concurrent edits to the same file flag a shared-edit notice with a direct link to the child session.

<p align="center">
  <img src="docs/components/swarm-worktree-wakeup.webp" alt="Subagent branch tree, return-to-main bar, isolated worktree marker, unread reply dot, and concurrent edit notice" width="510" />
</p>

### Bottom Attention Ruler and Context Usage

The bottom **Attention Ruler** renders the entire session as a horizontal strip of turn blocks with horizontal scrolling and hover previews. Clicking a block expands only that item step by step without collapsing others. When context compaction occurs, a compaction divider marker appears so you can quote pinned items from before compaction; the right side displays context usage (exact `k` tokens before compaction, estimated `%` afterward). Light and dark themes follow the host client automatically.

<p align="center">
  <img src="docs/components/attention-ruler-zipper.webp" alt="Bottom Attention Ruler in light theme (compaction divider and estimated 87% usage) and dark theme (hover preview and 64k exact token count)" width="640" />
</p>

### WorkBuddy Desktop Showcase and Entry Points

In **WorkBuddy Desktop**, Outline runs as a native right-panel tab and automatically binds the active session. Clicking **Quote** inserts a native inline pill (such as `[目录 TCP RST / #2 RST 是什么]`) directly into the composer without auto-sending.

<p align="center">
  <img src="docs/components/workbuddy-panel-overview.webp" alt="WorkBuddy Desktop live screenshot showing the native right-panel Outline tab and a native composer quote pill" width="820" />
</p>

## Quick Install

### One-Click Copy AI Install Prompt

Copy the prompt below and paste it directly into Antigravity, Codex Desktop, WorkBuddy Desktop, or DeepSeek Harness. Your AI agent will confirm the client, check prerequisites, and complete the installation.

```text
Please install the Outline Sidebar plugin for me (repo: https://github.com/MatsuriMW/outline-sidebar , latest release: https://github.com/MatsuriMW/outline-sidebar/releases/latest ).

Follow these steps:
1. Detect which client you are running in (Google Antigravity / OpenAI Codex Desktop / WorkBuddy Desktop / DeepSeek Harness). If unsure or wondering whether to install for multiple clients, ask me once first.
2. Check prerequisites (Node.js 18+ for Antigravity / WorkBuddy, Node.js 22+ for Codex Desktop, Node.js 20+ for DeepSeek Harness Web). Back up any existing config before editing it, and never delete or overwrite my other plugins or data.
3. Run the install steps for the detected client:
   - Google Antigravity: download outline-sidebar-antigravity-*.zip from the latest release (or clone the repo), unzip it, run `agy plugin validate --strict ./outline-sidebar && agy plugin install ./outline-sidebar`, and verify with `agy plugin list`.
   - OpenAI Codex Desktop: clone the repo locally and run `npm run sync:codex` (backs up existing Codex config and registers the local plugin). Ask whether I also want the optional auto-binding helper hook (`npm run sync:codex -- --install-hooks`), and remind me to restart Codex Desktop once.
   - WorkBuddy Desktop: clone the repo locally and run `npm run sync:workbuddy` (backs up existing WorkBuddy config, registers the local marketplace, and enables outline-sidebar; add `-- --target workbuddy-ai` for the international edition). Remind me to restart WorkBuddy Desktop once, then tell me how to open the Outline panel (say "Open the Outline panel on the right", click the in-chat Outline card, or check Outline under Artifacts in the right-panel New Tab page).
   - DeepSeek Harness: for Desktop, download the latest dsh-plugin-outline-sidebar-*.tgz and guide me to add `file:/<absolute-path>/dsh-plugin-outline-sidebar-*.tgz` under Plugins -> Add plugin (back up any existing config before updating) and remind me to restart Desktop; for Web, clone the repo and run `dsh plugin --profile web add link:./outline-sidebar`.
4. Confirm the installed version and tell me how to open the Outline panel.
```

**Manual downloads:**

- **Google Antigravity (`v1.9.2`)**: [`outline-sidebar-antigravity-v1.9.2.zip`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.9.2.zip)
- **OpenAI Codex Desktop (`v1.6.2`)**: [`outline-sidebar-codex-v1.6.2.zip`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-codex-v1.6.2.zip)
- **WorkBuddy Desktop (`v1.5.2`)**: [`outline-sidebar-workbuddy-v1.5.2.zip`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-workbuddy-v1.5.2.zip)
- **DeepSeek Harness (`v1.12.2`)**: [`dsh-plugin-outline-sidebar-1.12.2.tgz`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/dsh-plugin-outline-sidebar-1.12.2.tgz)
- [All releases and checksums (SHA-256)](https://github.com/MatsuriMW/outline-sidebar/releases/tag/v1.9.2)

### Google Antigravity

Requires **Node.js 18+** and the `agy` CLI. [How to open →](#open-antigravity)

```bash
curl -fLO https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.9.2.zip
unzip -o outline-sidebar-antigravity-v1.9.2.zip
agy plugin validate --strict ./outline-sidebar && agy plugin install ./outline-sidebar
```

<details>
<summary>Install from Git source</summary>

```bash
git clone https://github.com/MatsuriMW/outline-sidebar.git
agy plugin validate ./outline-sidebar && agy plugin install ./outline-sidebar
```

</details>

### OpenAI Codex Desktop

Requires **Node.js 22+** and the `codex` CLI. The install script backs up your existing Codex config first. [How to open →](#open-codex)

```bash
git clone https://github.com/MatsuriMW/outline-sidebar.git
cd outline-sidebar && npm run sync:codex
```

Restart **Codex Desktop** once if an older version was already open.

<details>
<summary>Optional: standalone ZIP and automatic session binding</summary>

- Standalone ZIP: [`outline-sidebar-codex-v1.6.2.zip`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-codex-v1.6.2.zip) (extract to `~/.codex/local-marketplaces/outline-sidebar/plugins/outline-sidebar`).
- Enable the optional helper hook so `/outline` automatically binds the active session (approve once under Codex Settings → Hooks):

```bash
npm run sync:codex -- --install-hooks
```

</details>

### WorkBuddy Desktop

Requires **Node.js 18+**. [How to open →](#open-workbuddy)

**Option 1: copy and paste this prompt into WorkBuddy**

```text
Please install the WorkBuddy edition of Outline Sidebar for me (repo: https://github.com/MatsuriMW/outline-sidebar ).
Follow these steps:
1. Check Node.js (18+) and clone the repo locally (or run `git pull` if it already exists).
2. From the repo root, run `npm run sync:workbuddy` (backs up existing WorkBuddy config, registers the local marketplace, and enables outline-sidebar).
3. Do not delete or overwrite my existing plugins or data.
4. Confirm the installed version, remind me to restart WorkBuddy Desktop once, and tell me how to open the right-hand Outline panel (say "Open the Outline panel on the right", click the in-chat Outline card, or check Outline under Artifacts in the right-panel New Tab page).
```

**Option 2: run two commands in your terminal**

```bash
git clone https://github.com/MatsuriMW/outline-sidebar.git
cd outline-sidebar && npm run sync:workbuddy
```

Restart **WorkBuddy Desktop** once after installation.

<details>
<summary>Optional: standalone ZIP, international edition, and direct mode</summary>

- Standalone ZIP: [`outline-sidebar-workbuddy-v1.5.2.zip`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-workbuddy-v1.5.2.zip) (extract to `~/.workbuddy/local-marketplaces/outline-sidebar/plugins/outline-sidebar`).
- International edition (WorkBuddy AI): `npm run sync:workbuddy -- --target workbuddy-ai`
- Both editions at once: `npm run sync:workbuddy -- --target all`
- Direct registration (without local marketplace): `npm run sync:workbuddy -- --mcp-direct`

</details>

### DeepSeek Harness

- **Desktop**: download [`dsh-plugin-outline-sidebar-1.12.2.tgz`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/dsh-plugin-outline-sidebar-1.12.2.tgz), go to **Plugins → Add plugin**, enter `file:/absolute/path/to/dsh-plugin-outline-sidebar-1.12.2.tgz`, enable it, and restart Desktop. [How to open →](#open-dsh)

<details>
<summary>Web edition install</summary>

Requires **Node.js 20+** (22.19+ recommended):

```bash
git clone https://github.com/MatsuriMW/outline-sidebar.git
dsh plugin --profile web add link:./outline-sidebar
dsh web
```

</details>

## How to Use

### Opening the Panel

<a id="open-antigravity"></a>
#### Google Antigravity

- The first reply in a new conversation includes a link to open the right panel, and `/outline` opens it anytime.
- You can also open it via **Extensions → Outline** in the right panel. Right-click the tab and choose **Pin Tab** to keep it visible while switching files.
- For a cross-session overview, open **Outline Board** (`/board`) directly from Antigravity's left sidebar as a fullscreen global whiteboard with drill-in/return to individual session boards.

<p align="center">
  <img src="docs/components/entry-antigravity.webp" alt="Google Antigravity entry points: Outline under Extensions in the right pane, and Pin Tab in the tab context menu" width="520" />
</p>

<a id="open-codex"></a>
#### OpenAI Codex Desktop

- Click `+` in the right panel to open a new tab and select **Outline** under **Open**, or run `/outline` in chat.
- If the panel is not yet linked to the current session, pick it from the popup list (pass `--install-hooks` during install to enable automatic session binding).

<p align="center">
  <img src="docs/components/entry-codex.webp" alt="OpenAI Codex Desktop entry points: Outline in the right-panel New Tab grid and the active Outline tab" width="580" />
</p>

<a id="open-workbuddy"></a>
#### WorkBuddy Desktop

- Say `"Open the Outline panel on the right"` (or `/outline`), click the in-chat **Outline** card, or check **Outline** under **Artifacts** in the right-panel New Tab page.
- The panel automatically binds the active session; click the top title to switch sessions manually.

<p align="center">
  <img src="docs/components/entry-workbuddy.webp" alt="WorkBuddy Desktop entry points: the in-chat Outline card and the Outline checkbox under Artifacts in the right-panel New Tab page" width="580" />
</p>

<a id="open-dsh"></a>
#### DeepSeek Harness

- Click the Outline toggle button in the chat header, switch to the **Outline** tab in the right sidebar, or run `/outline` (also outputs the outline as Markdown).
- Opening a session while the window is fullscreen auto-expands the right sidebar directly into Board view.

<p align="center">
  <img src="docs/components/entry-dsh.webp" alt="DeepSeek Harness entry points: the chat-header outline toggle icon and the right-sidebar Outline tab" width="580" />
</p>

### Panel Controls Map

<p align="center">
  <img src="docs/components/panel-controls-map.webp" alt="Numbered control map of Outline Sidebar showing view switcher, 6 header icon buttons, 3-second resume banner, filter tabs and search, inline row actions, attention ruler, and 3-level density slider" width="760" />
</p>

| Area | Control | What It Does |
|---|---|---|
| **Top bar** | `Outline \| Board \| Global` (`1`) | Switch between the 3-level outline, single-session **Heptabase-style section whiteboard**, and same-host parallel **Global** board (`B` toggles Outline/Board) |
| **Top bar** | Session title (Codex / WorkBuddy) | Click to manually bind or switch the active session |
| **Top bar** | 6 right-hand icon buttons (`2`) | Left to right: `中/EN` language toggle · Refresh · **Refine** (background organize & graph, Shift+Click forces full rebuild) · Copy Markdown · Fold / Expand all · **Update** button & popover (version diff, highlights, 10 s cooldown recheck, one-way insert upgrade prompt) |
| **Outline view** | 3-second resume banner (`3`) | Pins the active topic, latest conclusion, pending/errored anchors, and subagent blockers |
| **Outline view** | 4 filter tabs + `/` search (`4`) | Switch **All / Q&A / Decisions / Open** and filter live by keyword |
| **Outline view** | Row status icon & `…` / right-click (`5`) | Click icon to set 8 statuses (`Shift+Click` cycles); `…` or right-click opens inline actions (status / pin / importance `0–3` / one-way quote / fold) |
| **Board view** | Centered breadcrumb, locate bar & bottom filmstrip scrubber | Centered dark frosted breadcrumb + `80×48` thumbnail switcher (`[` / `]` to step stages); top-right locate pills for **Current** (`G` / `C`), **Attention** (`A` / `!`), **Pivots** (`P`), and **Outcome** (`O`); bottom filmstrip tick scrubber (`< / >`, `← / →` stepping & preview card) plus upward zoom menu (presets, **`Spine \| All`**, vertical/spatial switch, fit `0` / `F`, **Copy Mermaid**) |
| **Global view** | Filter bar & block `↗` button | Filter `This workspace / All workspaces`, `Today / Last 7d`, `All / Needs me / Conflicts`; **Focus current**, **Link threads** (explicit on AGY), Copy global Markdown, double-click / `↗` to open session, one-way cross-session quote |
| **Bottom bar** | Attention Ruler (`6`) | Horizontal turn blocks with compaction zipper marker (click to quote pre-compaction pinned items); clicking a bar expands only that item |
| **Bottom bar** | Density slider & context meter (`7`) | Switch Density 1 (active only) / 2 (summary) / 3 (full details), plus exact token / `%` context usage |

### Common Actions

| Action | Result |
|---|---|
| **Click status icon** / **`Shift+Click`** | Open the 8-status picker (with **Auto** reset) / cycle `Todo → Doing → Done` |
| **Click title row** | Fold or expand children and summaries (collapsed parents show the hidden count) |
| **Double-click title row** | **DeepSeek Harness**: scroll chat directly to the matching message and highlight it. **Antigravity / Codex / WorkBuddy**: expand full turn details and copy a text snippet so you can press `Ctrl+F` (`Cmd+F` on macOS) in chat to locate it; double-clicking a branch opens the child session |
| **Click file row under title** | Expand edited files and command logs; click a file to open it in the client or OS |
| **Click `…` or right-click row** | Expand the inline action bar beneath the row (status / pin / importance `0–3` / quote / fold); **Quote** only inserts into the composer or context and never auto-sends |
| **Header icon buttons** | Refresh · Background **Refine** · Copy current view as Markdown · Fold / Expand all · **Update check / popover** |
| **Bottom-right density slider** | Switch between Density 1 (active only) / Density 2 (summary) / Density 3 (full details) |
| **Bottom Attention Ruler** | Opens at the rightmost latest turn; vertical scroll moves horizontally; clicking a bar expands only that item step by step |
| **Header `Outline \| Board \| Global` toggle** (all 4 clients) | Switch between the 3-level outline, single-session Thought-Chain Board, and same-host parallel **Global** swimlane board (`B` toggles Outline/Board). Fullscreen opens directly in Board view |
| **Keyboard** (all 4 clients) | `/` search, `B` toggle Outline/Board, `0`/`F` fit board view, `←/→` step filmstrip cards on Board, `[/]` step stages, `G/C` Current, `A/!` Attention, `P` Pivots, `O` Outcome, `Esc` close menu, popover, or inspector, `↑/↓` move, `Enter` toggle fold (IME-safe) |

### Slash Commands

- `/outline`: open the right-hand Outline panel (also prints Markdown on DeepSeek Harness).
- `/outline global` opens the global board with session navigation on the left inside the panel. Select a session to focus its block. Narrow panels show numbered buttons with tooltips. Navigation stays available when you switch back to the outline. Select ‹ to hide it.
- `/outline export [filepath]`: export the current filtered view (`All / Q&A / Decisions / Open`) as Markdown.
- `/outline regroup`: reorganize parent-child topic grouping (up to 3 levels).
- `/outline clear`: clear the outline for the current session.

## Client Differences

| Feature | Google Antigravity | OpenAI Codex Desktop | WorkBuddy Desktop | DeepSeek Harness |
|---|---|---|---|---|
| How to open | First-reply link / `/outline` / left-sidebar `Outline Board` (`/board`) | Right panel / `/outline` | In-chat card / New Tab / `"Open the Outline panel on the right"` | Right sidebar / `/outline` |
| Session binding | Automatic | Manual picker or automatic with optional helper hook | Automatic; click header to switch | Automatic |
| Double-click jump | Expand details + copy snippet for `Ctrl+F` (`Cmd+F`) | Expand details + copy snippet for `Ctrl+F` (`Cmd+F`) | Expand details + copy snippet for `Ctrl+F` (`Cmd+F`) | Scroll chat directly to message with highlight |
| Quote behavior | Clipboard or context, no auto-send | Clipboard or context, no auto-send | Native composer quote pill, no auto-send | Composer draft and clipboard, no auto-send |
| Refine | Silent streaming in background (progress bar + live preview + semantic graph) | Silent streaming in background (progress bar + live preview + semantic graph) | Silent streaming when local CLI is signed in; falls back to in-chat Refine otherwise | Uses the current session model with live streaming progress bar & preview |
| Read-only Thought-Chain Board | Supported (auto-Board when fullscreen / `B`; adaptive 2–6 cols, 5-tier semantic zoom, thumbnail switcher, filmstrip scrubber, lineage highlight) | Supported (auto-Board when fullscreen / `B`; adaptive 2–6 cols, 5-tier semantic zoom, thumbnail switcher, filmstrip scrubber, lineage highlight) | Supported (auto-Board when fullscreen / `B`; adaptive 2–6 cols, 5-tier semantic zoom, thumbnail switcher, filmstrip scrubber, lineage highlight) | Supported (auto-opens sidebar in Board view when fullscreen / `B`; adaptive 2–6 cols, 5-tier semantic zoom, thumbnail switcher, filmstrip scrubber, lineage highlight) |
| Global Thought Chain (same host) | Full (conflict links + explicit synthesis + chat jump + left-sidebar fullscreen `/board` drill-in) | Supported (conflict links + filters + ledger copy) | Supported (conflict links + filters + ledger copy) | Supported (conflict links + filters + ledger copy) |
| Explicit update button & popover | Supported (header icon + highlights + one-way insert) | Supported (header icon + highlights + one-way insert) | Supported (header icon + highlights + one-way insert) | Supported (header icon + highlights + one-way insert) |

## Privacy and Safety

- The plugin stores up to 100 outlines locally, one per session. The global board checks for changes every six seconds and matches bare PR numbers only within a known repository. Automatic Refine processes the bound session. In Antigravity, clicking **Link threads** sends goals, milestones, trade-offs, outcomes, open items and file references from multiple sessions to the model.
- **No credential access**: never reads, extracts, or forwards account tokens, passwords, or internal credentials.
- **Never sends messages on your behalf**: **Quote** only places the selected item into your composer draft or context; you decide when to send.
- **Optional background update check**: checks GitHub Releases every 12 hours for newer versions of your installed client edition. Only public release info is fetched and no conversation or user data is uploaded. A dismissible banner appears when an update is available; set `OUTLINE_UPDATE_CHECK=0` to disable it.

## Legacy Archive (Claude Code)

The **Claude Code** edition (`v0.15.0`) is no longer maintained and receives no new features. The historical install command is kept for reference:

```text
/plugin install outline-sidebar --marketplace MatsuriMW/outline-sidebar
```

![Five representative views from Claude Code desktop: What I need to do, Questions and conclusions, What I asked, What it has done, and Technical info](docs/views-showcase.png)

*Five views captured from the legacy Claude Code desktop edition; the four active editions distill this design into a lighter 3-level outline.*

## License

Code is licensed under **AGPL-3.0** (`AGPL-3.0-only`); see [LICENSE](LICENSE) and [NOTICE](NOTICE). Icon attributions and licenses are listed in [fonts/LICENSES.md](fonts/LICENSES.md).
