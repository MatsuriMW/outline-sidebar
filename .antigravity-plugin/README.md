# 白板侧边栏 · Whiteboard Sidebar

在 Google Antigravity 右侧栏显示当前会话的结构大纲与只读思维链白板（最多 3 层）：一方面汇总改动文件、敲定方案、验证状态与成果总账，帮你**看清自己做了什么**；另一方面抽离对话中的探索、假设、关键转折、取舍理由与最终定论，让你随时接回思路。

A right-sidebar outline and read-only Thought-Chain Board for Google Antigravity (capped at 3 levels): built to **show what you actually did** (edited files, decisions, verification status, and outcome ledger) and to **extract the conversation's spine and thought chain** (exploration, hypotheses, pivots, trade-off `why` cues, and conclusions).

## 目录 / Contents

- [中文说明](#中文说明)
  - [最新更新（What's New）](#最新更新whats-new)
  - [为什么做这个插件](#为什么做这个插件)
  - [主要功能](#主要功能)
  - [下载与安装](#下载与安装)
  - [怎么使用](#怎么使用)
  - [隐私与安全](#隐私与安全)
- [English Guide](#english-guide)
  - [What's New](#whats-new)
  - [Why This Plugin Exists](#why-this-plugin-exists)
  - [Key Features](#key-features)
  - [Download and Install](#download-and-install)
  - [How to Use](#how-to-use)
  - [Privacy and Safety](#privacy-and-safety)

---

## 中文说明

### 最新更新（What's New）

- **Antigravity 分屏视图白板**：针对应用内分屏视图新增分屏白板——输入 `/whiteboard` 或打开左侧栏 `/board` 时优先按窗格顺序聚合当前分屏会话，实时跟随窗格增删、焦点切换与待内容占位行，支持 `/whiteboard single` / `split` / `outline` / `global` 切换。
- **可拖动与独立折叠的「思维链」浮窗**：支持拖动标题栏移动、点 `−` 收为可拖动的心电图入口，以及单独收起或展开各会话/阶段缩略图。

### 为什么做这个插件

推进开发时通常顾不上逐条细看实现细节；任务完成后想回顾改动、方案取舍和未决问题，靠翻长聊天记录非常耗精力。白板侧边栏在右侧栏把长对话整理成最多 3 层的结构目录与只读思维链白板：

- **看清自己做了什么（成果总账）**：通过 **问答** 分类集中回看问题与答案，用右下角 **三档信息密度** 展开改动文件、命令记录与原始对话，在白板底部的 **本场成果总账** 查看最终定论、去重文件、`PR #N` 引用与未尽事项。
- **提取骨干与思维链（快速回魂）**：切到 **白板** 后，**骨干 | 全部** 折叠连续常规执行步，突出假设、转向、定论与阻塞节点，标出同语言 `why` 理由并弱化 **已转向** 旧节点；子代理侧挂收纳，支持一键复制阶段交接卡与 Mermaid 流程图。

### 主要功能

- **最多 3 层话题树与自动折叠**：同话题轮次并列归纳，同层超过 5 项自动折叠较早普通轮次，置顶和标了重要度的条目保持按时间显示。
- **顶部摘要栏与四项筛选**：固定显示当前话题、最新结论与待确认/报错项；支持 **全览 / 问答 / 结论 / 待定** 四项筛选与 `/` 搜索，**问答** 分类在默认密度 1 下直接展开回答。
- **被动文件过期提示**：零模型成本记录每轮改动文件与验证命令；后续轮次改动旧结论依赖的文件时标出 `待复验`，验证测试通过后自动清除。
- **三档信息密度与行内操作栏**：密度 1（默认，仅展开进行中）/ 2（摘要）/ 3（完整细节）。行首图标切换 8 种任务状态（支持恢复「自动」，`Shift+Click` 快切）；点 `…` 或右键在卡片下方展开操作栏（状态 / 置顶 / 重要度 `0–3` / 单向引用 / 折叠），「引用」绝不自动发送。
- **只读思维链白板（`目录 | 白板` / `B`）**：全屏打开会话默认进入白板，普通窄窗口保持目录，Antigravity 会话分屏优先进入聚合白板。支持自适应 **2–6 列** 排版与 HUD 安全留白首屏适应、**五档渐进语义缩放**（`macro < 0.48` / `overview < 0.68` / `mid < 0.88` / `detail < 1.32` / `closeup >= 1.32`：远景隐藏次要正文并放大标题，拉近逐级释放状态、结论、改动文件与命令，特写展开 `why` 理由、未决事项与文件筹码）、统一深炭黑磨砂顶部命令条与底部胶片刻度尺（默认静息为居中 `44×13px` 细小把手触发区，仅悬停/聚焦/点击把手才唤醒，零边缘误触）、常驻左侧 `104px` 缩略轨（`80×48` 可点击轨迹小图，实时同步选中板块）、矿石青 `◎` 用户目标锚点（跨精排/小图/白板卡/总览横幅突出展示），以及静息蓝紫血缘高亮。Refine 前自动按压缩点 / 30 分钟 / 6 轮分块；Refine 时顶栏显示流式进度条并实时预览阶段块（已精排新增轮次默认**增量模式**，`⇧点击`强制全量重排）；**单会话处于白板视图且已完成未精排对话超过 3 轮（`>= 4`）时自动触发精排**。悬停阶段块/卡片滚动缩放，悬停空白处滚动平移，任意处拖拽平移；支持 `0` / `F` 适应画布、复制 Mermaid 与单击只读检验条（双击切回目录密度 3）。
- **Antigravity 当前分屏**　打开白板侧边栏时，若当前会话属于应用内分屏，默认按窗格顺序展示这组会话。左侧全屏白板未绑定会话时，仅在分屏组唯一且能确认焦点时自动进入。面板可见时约每 2 秒读取本机分屏布局，跟随增删、替换和焦点切换。未开始的空白窗格（`_new`）跳过；已建会话但暂无正文的窗格计入成员数并在会话栏显示禁用占位行，有内容后才生成白板卡片。钻入的成员被移出分屏时自动退回分屏白板。分屏内不按日期、工作区或事务过滤。分屏解散或无法确认成员时清空视图，恢复后自动继续。可手动切回工作区范围。分屏精排按成员组合隔离，成员变化后沿用 3 分钟冷却，自动精排会消耗模型额度。
- **全局思维链、全局精排与左侧栏全屏白板（`Whiteboard` / `/board`）**：按 git 主仓库归一化工作树，汇总同宿主并行顶层会话（自动过滤子代理与内部 Refine 临时会话），按时间先后（最早 → 最新）排列为纯思维链白板。画布仅绘制思维链连线：`depends_on`（金实线）、`parallel_explore`（灰虚线）、同仓库 `PR #N` 与会话 ID `ref_handoff`（琥珀虚线）及父子派生 `lineage`（紫实线），同仓库共享文件仅作为后台证据传入全局精排。默认折叠已收口的轻量跑腿事务（顶栏提供 `含事务 N` 一键切换），当前工作区今日会话少于 3 条时自动展开至全部，全局块采用完整标题独占首行的双行头排布并展示去重后的矿石青目标条。在右侧栏 **全局** 与全屏 `/board`（优先显示当前分屏，否则进入今日视图）中均可直接点击顶栏 **Refine** 或筛选栏 **全局精排**（按分屏成员组合或 `workspace/all` × `today/7d` 作用域隔离缓存，有新进展标 `有新进展 · 可重排`）；**从侧边栏首次进入或距上次精排满 3 分钟后重新进入全局视图时自动触发全局精排（3 分钟内二次进入保持原样）**；自动展开 **判断演进** 卡片并清洗噪声原始标题；支持双击直跳原对话及跨会话单向引用。

> 全局提取的输入为：
> - 初始目标与核心问题
> - 关键假设和被否决的方案
> - 重要转向及原因
> - 已确定的结论与成果
> - 尚未解决的问题
> - 跨会话依赖及对应证据
>
> 这样才能回答一个更有价值的问题——我在多个会话中是如何逐步形成现在这套判断的？
- **顶栏版本更新按钮与浮层**：常驻顶栏最右侧，点击查看版本差与更新要点，支持重新检查（10 秒冷却）、发布说明、忽略此版本或单向填入升级指令（不自动发送）。
- 展开目录顶部的 **子任务** 可查看分支状态、最新回报和 Swarm 派发关系。点一行定位分支，点 ↗ 打开子会话。
- **子代理分支与底部注意力刻度尺**：子代理与并行分支折叠挂在发起轮次下，点击可打开子会话；底部注意力刻度尺支持横向滚动与悬停预览，点击单个色块仅逐层展开对应那一条。

### 下载与安装

要求：**Node.js 18+** 与 `agy` CLI。下载独立安装包 [`outline-sidebar-antigravity-v1.16.0.zip`](https://github.com/MatsuriMW/whiteboard-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.16.0.zip)（见 [GitHub Releases](https://github.com/MatsuriMW/whiteboard-sidebar/releases/tag/v1.16.0)）：

```bash
curl -fLO https://github.com/MatsuriMW/whiteboard-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.16.0.zip
unzip -o outline-sidebar-antigravity-v1.16.0.zip
agy plugin validate --strict ./outline-sidebar
agy plugin install ./outline-sidebar
agy plugin list
```

### 怎么使用

在 Antigravity 输入 `/whiteboard` 打开右侧栏。当前会话属于应用内分屏时，白板按窗格顺序展示这组会话。否则直接打开当前会话的白板，窄窗口也一样。

| 命令 | 用途 |
| --- | --- |
| `/whiteboard single` | 只看当前会话的白板 |
| `/whiteboard split` | 只看当前分屏，无法确认分屏时显示空状态 |
| `/whiteboard global` | 查看所有工作区的今日会话 |
| `/whiteboard outline` | 打开当前会话的目录 |
| `/whiteboard text` | 在对话里显示当前大纲 |
| `/whiteboard export [路径]` | 导出 Markdown，省略路径时直接显示 |
| `/whiteboard regroup` | 按话题重新分组，最多三层 |
| `/whiteboard clear` | 清空当前会话的大纲 |

即使在分屏中，文本、导出、重排和清空也只针对发出命令的会话。原有 `/outline` 系列命令继续可用。

分屏中如果侧栏没有自动弹出，点击回复中的 **Whiteboard** 链接即可打开。

**移动和折叠思维链**　拖动「思维链」标题栏移动浮窗。点 `−` 收成一个可拖动的心电图图标，点击图标恢复。点击各会话或阶段的标题条可单独收起、展开缩略图，主画布保持不变。

- 新对话首次回复附带打开链接。右键标签页选择 **Pin Tab** 可常驻。也可从左侧导航栏打开全屏 **Whiteboard**（`/board`）。
- **双击定位原文**：双击普通条目或话题标题展开详情并复制定位片段，切到对话区按 `Ctrl+F`（macOS 为 `Cmd+F`）粘贴定位；双击分支直接打开子会话。

### 隐私与安全

- **本机存储与自动精排策略**：大纲按会话保存在本机。当面板可见且绑定会话完成新回复时，自动将新增轮次与已有话题摘要交给精排模型进行增量整理（会消耗模型额度）；此外，单会话处于**白板视图**且已完成未精排对话超过 3 轮（`>= 4`）时会自动触发精排（离开白板即取消未启动防抖）。目录视图下打开已完成历史会话不会自动触发，隐藏/关闭面板或切换会话立即取消。全局视图在点击「全局精排」（或全局视图顶栏 **Refine**）以及从侧边栏**首次进入或距上次触发满 3 分钟后重新进入**时（3 分钟内二次进入保持原样，窗口时间戳存于本机 `localStorage`），向模型传递跨会话六要素摘要。
- **不读取凭证、不代发消息**：绝不读取账号令牌、密码或内部凭证；「引用」只填入输入框或上下文，由你自己决定是否发送。
- **可选版本检查**：每 12 小时读取一次公开发布元数据，不上传对话或用户数据；设置 `OUTLINE_UPDATE_CHECK=0` 可关闭。

---

## English Guide

### What's New

- **Antigravity split-view whiteboard**: Added a split-view whiteboard for in-app splits—`/whiteboard` and the fullscreen `/board` default to aggregating the current split in pane order with live pane add/remove, focus tracking, and pending empty-pane placeholders, plus `/whiteboard single`, `split`, `outline`, and `global`.
- **Movable, collapsible, and independently foldable Chains rail**: Drag the header to reposition, click `−` to collapse to a draggable pulse icon, and fold or expand individual session/stage previews without altering the canvas.

### Why This Plugin Exists

While moving fast with AI agents, you rarely stop to read every implementation detail in real time; reviewing changes, trade-offs, and open items inside a linear chat stream afterward takes effort. Whiteboard Sidebar maintains a live 3-level outline and read-only Thought-Chain Board in the right sidebar:

- **Know what you did (outcome ledger)**: use **Q&A** to read questions with their answers, expand files, command logs, and raw text via **3 density levels**, and check the **Session Outcome** card for final decisions, deduplicated files, `PR #N` refs, and open items.
- **Extract the spine & thought chain (fast resume)**: in **Board** view, **`Spine | All`** folds routine steps to highlight hypotheses, pivots, decisions, and blockers with same-language `why` cues and **Revised** dimming; subagents dock on the side, with one-click stage handoff cards and Mermaid export.

### Key Features

- **Bounded 3-Level Topic Tree & Auto-Folding**: Related turns group under one topic; sibling lists past 5 items fold older routine turns while pinned and starred items stay visible in chronological order.
- **Pinned Summary Bar & Four Filter Tabs**: Keeps active topic, latest conclusion, and open/error alerts visible at the top, with **All / Q&A / Decisions / Open** tabs and `/` search. **Q&A** expands answers directly at default Density 1.
- **Zero-LLM Staleness Radar**: Tracks edited files and verification commands automatically; later edits to files behind an earlier verified conclusion raise a stale notice until passing tests clear it.
- **3 Density Levels & Inline Action Bar**: Density 1 (default, active only) / 2 (summary) / 3 (full details). Click row icons to pick 8 statuses (with **Auto** reset, `Shift+Click` to cycle); click `…` or right-click for inline actions (status / pin / importance `0–3` / one-way quote / fold). **Quote** never auto-sends.
- **Read-Only Thought-Chain Board (`Outline | Board` / `B`)**: Opens directly in Board view when fullscreen (uses Current split for grouped conversations and Outline in other narrow windows). Features adaptive **2–6 column** layout with HUD-aware initial auto-fit, **5-tier progressive semantic zoom** (`macro < 0.48` / `overview < 0.68` / `mid < 0.88` / `detail < 1.32` / `closeup >= 1.32`: hiding secondary text and enlarging titles at low zoom, progressively revealing status, conclusions, files, and commands closer up, and expanding `why` cues, open items, and file chips in closeup), unified dark frosted top command bar and bottom filmstrip scrubber (auto-hidden to centered **`44×13px` handle-only triggers**, zero viewport-edge accidental reveal, clean `blur` collapse), a persistent `104px` left frosted rail (`80×48` clickable sparklines synced live to the active section), mineral teal `◎` user goal anchors (across refine, sparklines, board cards, Overview Goal Banner, header quick-jump, and Session Outcome), and resting blue/purple lineage highlight. Auto-chunks flat sessions before Refine; shows a streaming progress bar & live block preview during Refine (defaults to **incremental mode** for new tail turns; `Shift+Click` forces full rebuild); **single-session Board view auto-refines completed unrefined sessions with more than 3 turns (`>= 4`)**. Scroll on blocks/cards to zoom, scroll blank space to pan, drag anywhere to pan, `0` / `F` fit view, Copy Mermaid, and click inspector (double-click reveals in Outline at Density 3).
- **Antigravity Current split** opens by default for a conversation in an in-app split. Without a bound conversation, the fullscreen board requires a single group with a known focused pane. While visible, the board checks the local layout about every two seconds. It follows additions, removals, replacements and focus changes in pane order across dates and workspaces, including chores. Unstarted blank panes (`_new`) stay hidden; assigned panes without content turns yet are counted and shown as a disabled row in the session rail without fabricating canvas cards until content arrives. Removing a drilled member returns to the split board. If the group closes or becomes ambiguous, the board clears until it can identify the group again. You can switch to a workspace scope manually. Global Refine caches results by membership. Automatic refinement after membership changes uses model quota and respects the three-minute cooldown.
- **Global Thought Chain, Global Refine & Fullscreen Board (`Whiteboard` / `/board`)**: Normalizes git worktrees back to their main repo root and maps up to 16 parallel top-level sessions inside the same host (filtering subagents and internal Refine helpers) **chronologically (earliest → latest)** as a pure thought-chain board. Canvas edges show only thought-chain links: `depends_on` (gold solid), `parallel_explore` (gray dashed), repo-scoped `PR #N` & session-ID `ref_handoff` (amber dashed), and parent-child `lineage` (violet solid); same-repo shared files stay strictly as background evidence for Global Refine. Settles chores under `Chores N`, auto-expands to all workspaces when fewer than 3 sessions match today, and renders two-row headers (full unwrapped title on top, always-visible project name + unified **Open board** icon button below) plus deduplicated mineral teal goal strips. Click the header **Refine** button or filter-bar **Refine global** (in both right-pane **Global** and fullscreen `/board`, Current split when available, otherwise Today)—and **entering Global view from the sidebar auto-triggers Global Refine unless re-entered within the 3-minute fixed cooldown**—to synthesize scope-isolated results (by split membership or `workspace/all` × `today/7d`, marked **Updates available** as sessions progress), auto-expanding the **Judgment evolution** card and cleaning noisy raw titles. Supports double-click chat jump and one-way cross-session quote.

> Global extraction takes these six inputs:
> - Initial goal and core question
> - Key hypotheses and rejected options
> - Important pivots and why they happened
> - Settled conclusions and verified outcomes
> - Unresolved open items
> - Cross-session dependencies and supporting evidence
>
> That lets the board answer a more valuable question: *how did my current judgment gradually form across multiple sessions?*
- **Header Update Button & Popover**: Persistent far-right update icon displaying version diff and release highlights, with 10 s cooldown recheck, release notes, dismiss, and one-way upgrade prompt insert (never auto-sends).
- Expand **Agents** at the top of the outline to see branch status, the latest reports, and Swarm delegation. Select a row to locate its branch or use ↗ to open the child conversation.
- **Subagent Branches & Bottom Attention Ruler**: Subagents fold beneath their launching turn with direct links to child sessions; the bottom Attention Ruler supports horizontal scrolling and hover previews, expanding only the clicked item.

### Download and Install

Requires **Node.js 18+** and the `agy` CLI. Download [`outline-sidebar-antigravity-v1.16.0.zip`](https://github.com/MatsuriMW/whiteboard-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.16.0.zip) from [GitHub Releases](https://github.com/MatsuriMW/whiteboard-sidebar/releases/tag/v1.16.0):

```bash
curl -fLO https://github.com/MatsuriMW/whiteboard-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.16.0.zip
unzip -o outline-sidebar-antigravity-v1.16.0.zip
agy plugin validate --strict ./outline-sidebar
agy plugin install ./outline-sidebar
agy plugin list
```

### How to Use

Run `/whiteboard` in Antigravity to open the right pane. If the current conversation belongs to a split, the board shows that group in pane order. Otherwise it opens the current conversation’s board, even in a narrow window.

| Command | Action |
| --- | --- |
| `/whiteboard single` | Show only the current conversation’s board |
| `/whiteboard split` | Show only the current split, or an empty view if the group cannot be identified |
| `/whiteboard global` | Show today’s sessions across all workspaces |
| `/whiteboard outline` | Open the current conversation’s outline |
| `/whiteboard text` | Print the outline in chat |
| `/whiteboard export [path]` | Export Markdown to a file or display it in chat if no path is given |
| `/whiteboard regroup` | Group topics up to three levels deep |
| `/whiteboard clear` | Clear the current conversation’s outline |

Text, export, regroup and clear apply only to the conversation where you ran the command, even in a split. Existing `/outline` commands still work.

If the pane stays closed in split view, click **Whiteboard** in the reply.

**Move or collapse Chains** by dragging the header or clicking `−`. You can drag the small pulse icon too. Click it to restore the panel. Click any session or stage header to hide or show its preview without changing the canvas.

- The first reply includes a link to the panel. Right-click its tab and choose **Pin Tab** to keep it open. The left sidebar opens the fullscreen **Whiteboard** (`/board`).
- **Double-click lookup**: double-clicking a regular row or topic expands details and copies a snippet for `Ctrl+F` (`Cmd+F` on macOS) in chat; double-clicking a branch opens the child session directly.

### Privacy and Safety

- **Local storage & auto-refine policy**: outlines are stored locally per session. While the panel is visible, each newly completed reply in the bound session sends new turns and brief topic summaries to the Refine model (uses model quota). In addition, **single-session Board view auto-refines completed unrefined sessions with more than 3 turns (`>= 4`)** (leaving Board cancels any pending debounce timer). Opening completed history in Outline tree view never triggers a call, and hiding/closing the panel or switching sessions cancels in-flight jobs. Cross-session summaries reach the model when you click **Refine global** (or the header **Refine** button in Global view) or when entering Global view from the sidebar outside the persistent 3-minute fixed `localStorage` cooldown window.
- **No credential access, never auto-sends**: never reads account tokens, passwords, or internal credentials. **Quote** only fills the composer or context—you decide when to send.
- **Optional update check**: checks public GitHub Releases metadata every 12 hours without uploading conversation or user data; set `OUTLINE_UPDATE_CHECK=0` to disable.
