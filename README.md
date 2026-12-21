# Outline Sidebar

English | [简体中文](README.zh-CN.md)

> **Two Actively Maintained Native Editions in One Repository**: **DeepSeek Harness `dsh`** (native Cordis right-sidebar plugin `v1.5.2`) · **Google Antigravity** (lightweight read-only cognitive map `v1.2.1`). All active manifests and entrypoints live at orthogonal paths and coexist cleanly out of the box. *(The legacy **Claude Code** `v0.15.0` edition remains in the repository for reference and is no longer maintained.)*

| Client Platform | Version & Manifest | Maintenance & Mode | Highlights | Jump To |
|---|---|---|---|---|
| **DeepSeek Harness** (`dsh` Web / Desktop / TUI) | `v1.5.2` · `package.json` + `cordis.patch.yml` | **Active · Zero-Build Cordis Plugin** | Dockable Right Sidebar (`sidebar.right.pane.tab`), strict per-session HTTP isolation, B/C refresh & refine, pin/importance inline bar, enlarged Attention Ruler, direct `/outline` slash command | [DeepSeek Harness (`dsh`) Edition](#deepseek-harness-dsh-edition-native-cordis-plugin) |
| **Google Antigravity** (App / IDE / `agy`) | `v1.2.1` · `.antigravity-plugin/plugin.json` | **Active · Read-Only Cognitive Map** | Per-conversation Sidecar (`sidecars/outline_pane`), zero-latency auto-sync, Swarm/Subagent branches, silent Refine, Turn Detail Drawer, icon-first UI, [direct ZIP download](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.2.1.zip) | [Google Antigravity Edition](#google-antigravity-edition-read-only-cognitive-map) |
| **Claude Code** (CLI & Desktop) | `v0.15.0` · `.claude-plugin/plugin.json` | **Legacy / Unmaintained** *(historical reference only)* | 6 views, 20 task statuses, evidence review gate, sidebar verdicts sent back to Claude, macOS CJK IME switching | [Legacy Docs](#install) |

> **Quick Downloads (`v1.2.1`):**
> - **Google Antigravity (`v1.2.1` standalone ZIP):** [`outline-sidebar-antigravity-v1.2.1.zip`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.2.1.zip) — unzip and run `agy plugin install ./outline-sidebar` ([details](#installing-on-google-antigravity))
> - **DeepSeek Harness Desktop (`v1.5.2`):** [`dsh-plugin-outline-sidebar-1.5.2.tgz`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/dsh-plugin-outline-sidebar-1.5.2.tgz)
> - **All releases & SHA-256 checksums:** [GitHub Releases (`v1.2.1`)](https://github.com/MatsuriMW/outline-sidebar/releases/tag/v1.2.1)

- [Why I built this](#why-i-built-this)
- [What it is](#what-it-is)
- [More views](#more-views)
- [What it does in the harness](#what-it-does-in-the-harness)
- [Built for the terminal and CJK input methods](#built-for-the-terminal-and-cjk-input-methods)
- [Usage](#usage)
  - [Recommended: make view 1 your main screen](#recommended-make-view-1-your-main-screen)
  - [Commands](#commands)
  - [Views (number keys)](#views-number-keys)
  - [Replying and reviewing](#replying-and-reviewing)
  - [Moving and folding](#moving-and-folding)
  - [Other keys](#other-keys)
  - [Task statuses](#task-statuses)
- [Install](#install)
- [What it runs, sends, reads and writes](#what-it-runs-sends-reads-and-writes)
  - [Hooks it registers](#hooks-it-registers)
- [Google Antigravity Edition (Read-Only Cognitive Map)](#google-antigravity-edition-read-only-cognitive-map)
- [DeepSeek Harness (`dsh`) Edition (Native Cordis Plugin)](#deepseek-harness-dsh-edition-native-cordis-plugin)
- [License](#license)

## Why I built this

In the age of AI, the most precious thing a person has is whole, undivided attention.

Knowledge work has left the farming age for the age of automation: we now drive giant multi-row tractors. Most of the work goes to AI, and what is left for people is review: judging whether it got things right and where to go next. Human attention becomes the bottleneck, so guarding it becomes the key. Attention alone is not enough, though. You also need a good harness to help you review.

More precisely, what you need is **attention loaded with the problem**: holding the state of the whole problem in your head at once, knowing what counts as right, what has been tried and where things are most likely to break. That state takes twenty or thirty minutes to build and three seconds to destroy, and the cost of rebuilding it is not linear. What really gets shredded is this loaded state, not time.

A long Claude Code session is the easiest place to shred it. The conversation is a stream that only grows downward, with conclusions, decisions waiting on me, work I handed off, finished work and technical details all mixed together. To recover what we just decided or what is still waiting on me, I can only scroll up, and every scroll eats into that loaded state. Without good harness engineering, cognitive debt keeps piling up.

## What it is

A Claude Code mod that turns a session into a collapsible, Logseq-style outline sidebar. Each turn is a block; turns that keep working on the same topic sit side by side under that topic, and a new topic starts a new top-level block. The outline is at most 3 levels deep, so a long session never turns into a staircase of ever-deeper blocks. The AI drafts the hierarchy and you correct it by hand in the sidebar; when it gets messy, press `M` to have the AI regroup the whole outline by topic.

> **Use it in the terminal (the Claude Code CLI) or the Claude desktop app.** The terminal version has the fullest keyboard control; the `⇧` + letter keys exist only there. The desktop app works well with a mouse: click a row to fold its children, double-click it for details, ⇧-click to multi-select, and the ruler swells under the pointer. The screenshots below are from the desktop app. VS Code can open it but has not been tuned.

It is my take on harness engineering. Most harnesses work on the agent's side: what context it gets, which tools, how its output is verified. This mod works on the human side: how a person sees clearly what the agent did, and how that person's judgment gets back to the agent reliably.

![Outline Sidebar: "What I asked it to do" on the left, "What it has done" on the right with evidence under each item](docs/outline-sidebar.png)

> Left: view 3, *What I asked it to do*. Each request carries my original words, how many items got done, how many have evidence, and the conclusion. Right: view 4, *What it has done*. Every "done" item has its evidence underneath; items without evidence are marked yellow. Captured from a real session in the Claude desktop app (sorting out a Clash Verge proxy). The UI text is in Chinese for now.

## More views

Captured from the same session as above, in the desktop app's light theme; each image shows only the first screen.

View 1, *What I need to do*, the recommended main screen: blocks waiting for your review, questions for you and tasks handed to you form one queue, and each item gets its own status. A subtree in which everything is settled folds into one line.

![What I need to do](docs/me.png)

View 2, *Questions and conclusions*: each question I asked becomes the block title, phrased as a question, with its conclusion underneath; turns where I was not asking anything still show the conclusion they reached. All in outline order; blocks with neither are dimmed and kept only as context.

![Questions and conclusions](docs/conclusions.png)

View 6, *Technical info*: totals and review metrics for the whole session at the top (once for this session, once across all sessions), then each turn's usage, cache hit rate, duration, model and skills used, plus the tokens the outline spent summarizing. In the screenshot, "blocked" for this session shows "—" because no block in it has been reviewed yet.

![Technical info](docs/tech.png)

## What it does in the harness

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

## Built for the terminal and CJK input methods

It is tuned mainly for the **terminal** version of Claude Code: keyboard control, icon fonts and CJK layout are all adjusted for the terminal. The desktop app (the screenshots above) uses native buttons and SVG icons: blocks indent by level, a status icon sits in front of each title so titles line up, with the status name leading the line underneath, the current view is a filled button, the cursor row is shaded, the row under the pointer is lightly shaded, there are no arrows or bullets and the whole row is clickable (click to fold its children, double-click for details), and less common actions live in a "更多操作" dropdown. VS Code works too but has not been tuned.

In the terminal, keyboard shortcuts and Chinese input methods get in each other's way: letter keys like J/K, T and S are grabbed by the IME to compose characters, never reach the sidebar, and just pop up a candidate window. Almost every Chinese user has Pinyin or Squirrel (Rime) on, so a few things are handled specifically:

- **Clicking into the sidebar switches to English**: clicking anywhere in the sidebar (outline tree, view bar, toolbar) switches the input method to an English keyboard. The first key you type back in the prompt switches back to your original input method; that key only does the switching and is not typed into the prompt. It uses the macOS input source API and switches straight to the U.S. keyboard whether you were on the system Pinyin or a third-party IME like Squirrel (Rime)
- **Usable without switching**: arrow keys, Enter, Space, digits and ⌫ bypass the IME, and they alone are enough for every operation (moving, folding, changing status from the ⏎ menu, focusing, exporting)
- **CJK wraps by cell width**: CJK characters take two cells and can break between any two characters; English words are never split. Lines stay tidy even in a narrow sidebar
- **Icons from custom fonts**: status and field icons are packed into two fonts in the Unicode Supplementary Private Use Area-B, so they never compete with CJK fonts for code points; the icons are aligned to the text center and sit on the same baseline as the text after them
- **Out of the way of terminal shortcuts**: expanding to a depth uses ⇧1 / ⇧2 / ⇧3. Terminals like Tern and iTerm use ⌥ plus a digit to switch tabs by default, so those keys never reach Claude Code

## Usage

### Recommended: make view 1 your main screen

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

### Commands

- `/outline [view]`: open the outline pane, optionally at a given view. Views: me, conclusions, asks, done, all, tech
- `/outline export [view] [file]`: copy a view as Markdown; with `file`, save it as `outline-export.md` in the working directory instead
- `/agenda`: everything across all sessions that is waiting on me and not yet done

### Views (number keys)

| Key | View | What you see |
|---|---|---|
| `1` | What I need to do | **Recommended main screen.** Blocks waiting for your review, questions for you, tasks handed to you, things stuck and waiting for you; each item can change status on its own |
| `2` | Questions and conclusions | The questions I asked (phrased as questions) with their conclusions, plus the conclusion reached in each turn |
| `3` | What I asked it to do | Everything I asked for: my words, how many items got done, how many have evidence, how many results are verified, how many still wait on me, the conclusion. Look here first after an interruption |
| `4` | What it has done | Every "done" item with its evidence underneath |
| `5` | All | The whole outline |
| `6` | Technical info | Usage, cache hit rate, duration, model, skills, MCP, subagents; review metrics at the bottom |

The order of the number keys can be changed in the `views` field of `/config`. The view bar shows at most 5 entries: with more than 5 views it shows the first 4 and tucks the rest into "…"; click it to show them all, and it closes again once you pick one. When the view you are on is tucked away, its name shows on "…". Number keys still reach every view, so put the ones you use most in the first 4.

### Replying and reviewing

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

### Multi-select, search, bulk cleanup

| Key | What it does |
|---|---|
| `⇧↓` / `⇧↑` | Multi-select: extend a range down / up from the cursor row; the top of the tree says how many rows are selected. Any status key above (`D` `Y` `N` `-` `S` `B` `⇧R`…, or a status in the `⏎` menu) then changes every selected row; dimmed ancestors shown only for context are left out. Plain ↑↓, a click or switching views clears the selection |
| `⌘G` | Group: hang the selected blocks (or the cursor's block when nothing is selected) under a new block placed where the first one was. A title box then opens under the toolbar: type a title and press Enter, or press Enter on an empty box to have Haiku write one from those blocks' titles and conclusions. The new block is an ordinary block you can set a status on, fold and zoom into; it starts as Todo while anything under it is still open, Done otherwise. Grouping ignores the 3-level limit, and blocks it moves count as changed by hand, so `M` leaves them alone. It only arrives when your terminal passes ⌘ through (⌥G also works where Option acts as Meta); otherwise use the toolbar's "归组" button or the `⏎` menu |
| `⌘⇧G` | Ungroup: delete the group under the cursor and lift its blocks back to the group's level. The `⏎` menu also has "改组标题" (rename group) |
| `Q` or `/` | Search: a search box appears under the toolbar and filters as you type. Blocks whose title, your words, did, conclusion, questions or "needs me" items contain the text stay visible, ancestors kept as context, on top of the view filter. If clicking the tree switched you to the English keyboard, opening search switches back to your input method so you can type CJK. Submit an empty box to close it |

**Stale block prompt**: when 5 or more blocks are still open (blocks waiting for review excluded), 10 or more turns old, and you never changed their status by hand, a line appears under the toolbar: "全部 Done" marks them all Done, "不用" stops prompting for those blocks. The changes are carried to Claude with your next message like any other. Blocks waiting for review are left out because they need you to look at the evidence before Done.

In the terminal, Esc belongs to Claude Code and never reaches the sidebar, so plain ↑↓ is how you clear a selection. In the desktop app, ⇧-click a row to select from the cursor to that row; selected rows get a tinted background. The toolbar's "归组" button and the "More actions" menu's ungroup and rename entries work there; a plain click clears the selection.

### Moving and folding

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

### Other keys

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

### Task statuses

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

## Install

Run in Claude Code:

```
/plugin install outline-sidebar --marketplace MatsuriMW/outline-sidebar
```

Icons are drawn with the two fonts in `fonts/` (subsets of Phosphor and Lucide, in the Unicode Supplementary Private Use Area-B). In the terminal, install both fonts first and add them to your terminal font's fallback chain; the desktop app uses SVG directly and needs nothing. After the fonts are updated, reinstall them and restart the terminal for the change to take effect.

The icons are aligned to the text center of Maple Mono (`tools/align_icons.py`). If you use another terminal font and the icons sit too high or too low, change `CENTER` and `HEIGHT` at the top of the script and run it again.

After changing the code, run `/reload-plugins` in Claude Code.

## What it runs, sends, reads and writes

Everything you should know before installing is listed here, and all of it can be matched against the source:

- **Calls a model to summarize**: after each turn it asks Haiku (through your own Claude Code session, on your account and quota) to summarize the turn. What gets sent: your prompt for the turn (first 2,000 characters), Claude's answer (first 4,000 characters), the files edited this turn (names only), the commands run and their last output line, subtask conclusions, and the titles of the existing outline. `P` (refresh progress) and `R` (recap) make one call each; `M` (re-layout) makes one call that sends the title and conclusion (first 60 characters) of every turn; leaving a new group's title empty makes one call that sends the title and conclusion (first 60 characters) of each block in the group. The tokens spent are recorded separately in the technical info view as "the outline's own cost".
- **Sends messages for you**: 4 seconds after a review is not approved, or after you answer a question with Y / N, it submits a message to Claude in this session on the mod's behalf; statuses you changed in the sidebar are attached to your next message. These messages go only to Claude in this same session, and they contain only: the titles of the outline items you just answered or reviewed (titles the outline already shows you), the status you gave each one, a fixed instruction for that status (written in `VERDICT` and `PARALLEL` in `hooks/register.tsx`), and a list of the statuses you changed (`item: old status → new status`). No file contents, session ids, paths or anything from outside the outline go into them.
- **Runs a local program** (macOS only): it switches to the English keyboard when you click into the sidebar, and back to your original input method when you return to the prompt. This runs the system's own `/usr/bin/osascript` with a short JavaScript for Automation script, written as fixed text in `hooks/register.tsx`, that calls the macOS input source API; nothing is compiled and nothing is written to disk. The script is passed on standard input, with the ID of the input source to switch to written at its start as a JSON-escaped string, and no environment variables set. That ID is only ever one of two values: the fixed `com.apple.keylayout.US`, or the input source ID this same script printed a moment earlier (your original input method, to switch back to). Nothing from the conversation, the session or the outline is passed to any program. The script does not touch the network.
- **What it reads**: the tool calls in this session (file names, commands and whether they succeeded, the last output line), to attach evidence to "done" items. It never reads file contents and never acts on what a tool returned.
- **What it stores**: each session's outline, keyed by the session id (the id is only used as this storage key and to tell the current session apart in `/agenda`; it is never sent anywhere), in the local storage Claude Code gives plugins (`~/.claude/plugins/store/`), up to 100 sessions; `/agenda` and the cross-session metrics read from there.
- **What it writes**: one file only, `outline-export.md` in the working directory, and only when you run `/outline export [view] file`. The file name is fixed text in the call; it cannot be pointed at another path, so it never writes settings, start-up, build or instruction files. `X` copies to the clipboard.
- **What it runs**: exactly one command, written as fixed text in a single place in `hooks/register.tsx` (`switchInput`): `/usr/bin/osascript -l JavaScript`, which switches the input method; the script goes in on standard input and is the fixed text right there in the call, with only the input source ID at its start changing. It runs nothing else, and nothing taken from the network, a model reply or a tool call.
- **What it does not do**: it makes no network requests of its own (no `$.http`), sends no telemetry, reads no credentials or API keys, does not change Claude Code's permission settings, does not run slash commands for you and does not call tools itself. Every "token" in the code means a count of model usage tokens; `www.w3.org` is the namespace of the desktop app's SVG icons and is never requested.

### Hooks it registers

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

## Google Antigravity Edition (Read-Only Cognitive Map)

While the Claude Code edition implements a full bidirectional review and task-status harness, the **Google Antigravity** and **DeepSeek Harness** editions distill the exact same core philosophy—*protecting attention loaded with the problem*—into a **featherweight, zero-maintenance, read-only 3-level topic directory**.

There are no task statuses to maintain, no review gates to click through, and no auto-submitted messages. It grows automatically like a book's table of contents so you can **see the structural hierarchy of decisions at a glance** and **re-load your mental state within 3 seconds after an interruption**.

### Key Capabilities (Antigravity Edition)

- **Zero-Latency Auto-Sync & Auto-Open**: Hydrates automatically from the active conversation's local `transcript.jsonl` with adaptive polling (`3s → 8s → 20s`, paused when hidden), opens directly at `detail = 2` (Resume Card + settled decisions + clickable file chips), emits the one-time Turn-1 `[Outline](sidecar://outline-sidebar/outline_pane/)` link to open the pane, and supports native right-click **Pin Tab** when switching historical conversations.
- **Swarm & Subagent Collapsible Branch Tree**: Renders `invoke_subagent` calls and Swarm workers (including nested `added_by` helpers up to `MAX_DEPTH = 2`) as collapsible branch nodes right under their launching turn, showing model badges, live status (`running` / `waiting` / `done` / `error`), and 1-click jump via `window.sidecar.ui.toggleConversation`. Worker conversations show a coordinator breadcrumb at the top.
- **Turn Detail Drawer**: Click any node title to expand an in-pane drawer with the full prompt/brief, reply/conclusion, open items, clickable touched files (`toggleAuxPane` `fileView`), command verification proof, and quick Quote / Pin / Open buttons.
- **Silent Lightweight-Model Refine**: Clicking **Refine** runs a silent backend `agy` call (`Gemini Hydrogen (Low)`) that groups turns into a 3-level topic tree and updates the short `sessionTitle` **without polluting the main chat**. The `sourceTurns` mapping preserves touched files, commands, `✓` verification, drawer previews, pins/importance, and branch attachment even when titles are rewritten; synthetic topic headers never steal `#N` turn numbers.
- **Icon-First UI & Working-Memory Folding**: Language-neutral monochrome SVG controls (with localized tooltips), `#1`/`#2`/`#3` numbering, density cards (Brief / Decided / Full), bounded 3-level tree (`MAX_DEPTH = 2`), and working-memory folding (beyond 5 siblings) available at every density while keeping pinned/important nodes visible in chronological order.
- **Enlarged Attention Ruler (Default Latest Rightmost)**: Color blocks on the left (`20×44` px, taller for stale/pinned/active) with title & counts on the right. Automatically opens scrolled to the rightmost latest turn, supports vertical-wheel horizontal scrubbing, and toggles expansion/detail for **only that clicked item**.
- **Strict Per-Conversation Isolation & Zero-Build Modular Architecture**: Runs as an official Antigravity Sidecar bound to `window.sidecar.conversationId` (no global `latest` fallback across parallel conversations); all 6 MCP tools require `conversationId`. Built on zero-dependency ESM modules (`lib/{fs-utils,evidence,transcript-parser,outline-core}.mjs`, `scripts/session-io.mjs`, `sidecars/outline_pane/{index.html,styles.css,icons.js,app.js}` assembled inline with `Cache-Control: no-store`).
- **Zero-Token Passive Staleness Radar & Desaturated Palette**: Passively tracks `write_file`, `edit_file`, `run_command`, and `invoke_subagent` via `PostToolUse` hooks (no-op writes skipped), flagging verified turns `Stale` only when dependent files are edited later and clearing automatically when verification re-passes. 98% achromatic warm-graphite (`#171716`) and warm-paper (`#faf9f6`) themes synced with host appearance.

### Installing on Google Antigravity

Requires **Node.js 18+** and the Antigravity CLI (`agy`).

**Option 1: Download Standalone ZIP (Recommended)**

Download [`outline-sidebar-antigravity-v1.2.1.zip`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.2.1.zip) from [GitHub Releases](https://github.com/MatsuriMW/outline-sidebar/releases/tag/v1.2.1), or install from the terminal:

```bash
curl -fLO https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.2.1.zip
unzip -o outline-sidebar-antigravity-v1.2.1.zip
agy plugin validate --strict ./outline-sidebar
agy plugin install ./outline-sidebar
agy plugin list
```

*(You can also check the archive integrity against [`SHA256SUMS.txt`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/SHA256SUMS.txt).)*

**Option 2: Install from Git Clone**

Because Antigravity prioritizes `.antigravity-plugin/plugin.json` and ignores other-tool manifests, you can also install directly from a clone of this repository:

```bash
git clone https://github.com/MatsuriMW/outline-sidebar.git
agy plugin validate ./outline-sidebar
agy plugin install ./outline-sidebar
agy plugin list
```

Slash commands (backed by `skills/outline/SKILL.md` and `mcp_config.json`):
- `/outline` — Open or refresh the persistent Outline Sidebar tab (`aux_pane`) in Antigravity App (returns clean indented Markdown in Antigravity CLI)
- `/outline export [filepath]` — Export the topic hierarchy and settled decisions to Markdown
- `/outline regroup` — Re-cluster existing turns into cleaner top-level topics (respecting the 3-level cap)
- `/outline clear` — Clear the outline for the active conversation

### Antigravity Terms of Service (ToS) & Account Safety

- **Zero Credential Access & Isolated Storage**: Never reads, scrapes, or proxies `antigravity-oauth-token` or any internal database under `~/.gemini/antigravity`. Automatic sync and branch discovery read only the active conversation's local `transcript.jsonl` and `.system_generated/swarm/` files (plus tail status of linked child transcripts); silent Refine runs only when you explicitly click **Refine** via the local `agy` CLI. Session outline metadata lives exclusively in `~/.gemini/plugin-data/outline-sidebar/` (retaining up to 100 sessions).
- **Passive Local-Only Hooks**: Root `hooks.json` listens only to documented `SessionStart` and `PostToolUse` events on `stdin` via lightweight `scripts/session-io.mjs` and immediately exits `0` with `{}`—making **zero network requests, zero hidden background LLM calls, and zero forced `Stop` continuation loops**.
- **Strict Localhost Sidecar UI**: `sidecars/outline_pane/` binds strictly to `127.0.0.1` via `sidecar_sdk`, authenticates mutations with `X-Sidecar-Token`, assembles `styles.css`/`icons.js`/`app.js` inline into a single `Cache-Control: no-store` document, and contains zero external URLs.

## DeepSeek Harness (`dsh`) Edition (Native Cordis Plugin)

Built natively for **DeepSeek Harness (`dsh`)** ("everything is a plugin" on Cordis 4) under the unscoped package identity `dsh-plugin-outline-sidebar`. It shares `lib/outline-core.mjs` with the Antigravity edition and ships with **zero build step** and **zero external runtime dependencies**.

### Architecture on DeepSeek Harness (`dsh`)

- **Native Dockable Right-Sidebar Tab (`ctx.sidebarRightTabs` + `sidebar.right.pane.tab`)**: Registers the session-scoped `Outline` tab inside `dsh-client-ui-sidebar-right` (supporting push-rail docking, resizable splits, floating windows, and fullscreen), isolated inside a React `ErrorBoundary`.
- **ModuleLoader Client Contract**: `client.js` wraps its factory in `window.__ModuleLoader__.load({ id: "dsh-plugin-outline-sidebar", factory })` and requires only the guaranteed `react` platform seed—preventing combo-bundle resolution failures.
- **Zero-Token `tools/result` Observer**: Synchronously observes `write`, `edit`, `multi_edit`, `apply_patch`, `bash`, and `subagent` tool completions on the Host fiber, automatically flagging and clearing file-change staleness.
- **Direct Zero-Turn `/outline` Command (`ctx.commands.register`)**: Run `/outline`, `/outline conclusions`, `/outline open`, or `/outline clear` in DSH Web, Desktop, or `dsh-TUI` without creating a model message or spending tokens.
- **Soft-Injected HTTP Carrier (`/api/dsh-outline-sidebar/*`)**: Preserves the Cordis 4 `export const inject = ['tools']` plain string-array invariant while soft-resolving `commands` and `webServer` so Web, Desktop, TUI, and headless profiles all activate cleanly.

### Commands & tools (`dsh` edition)

**Cached on open**: switching back to a session renders from the local cache (no re-read within 5 minutes); older caches refresh silently once. Tiered detail and re-reads stay on the Refresh button.

**Sidebar “Refresh” (B + C + progressive details)**: with an empty pane, the first click runs B (`backfill`, filtering real human `source.kind === 'user'` turns and extracting semantic titles, questions, conclusions, and open items with zero LLM cost); the second click runs C (`refine`, calling the session's LLM route to organize turns into a 3-level topic tree while preserving pins/importance and keeping existing nodes intact on LLM errors); subsequent clicks step through **overview → conclusions → full details → reload**.

**Slash commands** (`ctx.commands.register`, zero-token, no model turn):

- `/outline` — show the current session outline
- `/outline conclusions` — decided turns only
- `/outline open` — open items only
- `/outline clear` — clear this session's outline (only when explicitly asked)

**Sidebar marks (`…` inline bar / right-click)**: click `…` or right-click any node to open an inline action bar directly beneath that row: pin/unpin, set importance (none / 1 low / 2 medium / 3 high — any level also pins), quote, or fold/unfold. Pinned and important nodes stay visible in chronological order when their parent is folded, when siblings collapse, and across B/C refreshes.

**Attention ruler**: the strip at the bottom of the sidebar, color blocks on the left and title/counts on the right; height and colour distinguish decided / open / stale / pinned turns. Clicking any color block expands or collapses **only that single entry**, leaving every other entry unchanged.

**Model tools**:

- `outline_record_turn` — record one node per substantive turn. **One root block = one task**: start a new root (`parentId: null`) when the task changes; only later turns of the same task hang under that root
- `outline_get` — read the outline (returns `#01`-style ids used by regroup)
- `outline_export` — export Logseq-style indented Markdown
- `outline_regroup` — re-parent nodes from a JSON array
- `outline_clear` — clear the session (only when explicitly asked)

**`outline_regroup`**: each `{id, parentId}` entry moves `id` under `parentId`; `parentId: null` promotes it to a top-level root.

```json
[{"id":"t12","parentId":"t14"},{"id":"t13","parentId":"t14"}]
```

**Session binding**: the host tools write to the visible chat session reported by the sidebar, falling back to the agent session only when no pane is mounted — so nodes no longer land in an invisible session after a resume.

### Installing on DeepSeek Harness (`dsh`)

**Desktop:** In **Plugins → Add plugin**, enter `file:/absolute/path/to/dsh-plugin-outline-sidebar-1.5.2.tgz`, install and enable it. In a session, open the right sidebar and select **Outline**.

**Web:** Requires Node.js 20+ (Node.js 22.19+ recommended by DeepSeek Harness):

```bash
git clone https://github.com/MatsuriMW/outline-sidebar.git

# Add to the web profile:
dsh plugin --profile web add link:./outline-sidebar

# Confirm composition:
dsh --profile web --dump-config | grep dsh-plugin-outline-sidebar

# Start DeepSeek Harness Web UI:
dsh web
```

> **Fast dev mounting with `--patch`**: Inside a `deepseek-harness` checkout, you can mount directly via `pnpm dsh web --patch /abs/path/to/outline-sidebar/cordis.patch.yml` (avoid running `dsh plugin add` on top of a manual user patch with the same ID to prevent `duplicate loader entry id`).

Run `npm run verify` (`node ./scripts/verify-all.mjs`) at the repository root to execute the full verification suite across Claude Code file integrity, Google Antigravity hooks/MCP/UI checks, and DeepSeek Harness Cordis/ModuleLoader checks.

## License

The code is under the MIT license, see [LICENSE](LICENSE). The icon fonts in `fonts/` and the icon paths in the code come from Phosphor Icons (MIT) and Lucide (ISC) and keep their own licenses, see [fonts/LICENSES.md](fonts/LICENSES.md).
