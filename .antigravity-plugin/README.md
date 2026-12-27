# Outline Sidebar

在 Google Antigravity 右侧栏显示当前会话的结构大纲与只读思维链白板（最多 3 层）：一方面帮你**知道自己都干了些什么**（改动文件、敲定方案、验证状态与成果总账），另一方面把冗长对话里的**骨干与思维链提取出来**（探索、假设、转向、取舍理由与最终定论）。

A right-sidebar outline and read-only Thought-Chain Board for Google Antigravity (capped at 3 levels): built both to **show what you actually did** (edited files, decisions, verification status, and outcome ledger) and to **extract the conversation's spine and thought chain** (exploration, hypotheses, pivots, trade-off `why` cues, and conclusions).

## 目录 / Contents

- [中文说明](#中文说明)
  - [为什么做这个插件](#为什么做这个插件)
  - [主要功能](#主要功能)
  - [下载与安装](#下载与安装)
  - [怎么使用](#怎么使用)
  - [隐私与安全](#隐私与安全)
- [English Guide](#english-guide)
  - [Why This Plugin Exists](#why-this-plugin-exists)
  - [Key Features](#key-features)
  - [Download and Install](#download-and-install)
  - [How to Use](#how-to-use)
  - [Privacy and Safety](#privacy-and-safety)

---

## 中文说明

### 为什么做这个插件

- **推进时顾不上停下来细看**：为了保持连贯、尽快完成任务，通常先往前推进，事后再回头理解细节。
- **事后翻聊天记录很耗精力**：任务做完后，在一长串线性对话里往上找改动、方案和待确认项非常累。

Outline Sidebar 在右侧栏把长对话整理成最多 3 层的结构目录与只读思维链白板，同时服务两件事：

- **知道自己都干了些什么（回溯与总账）**：点右上角 **Refine** 在后台重新梳理话题层级和任务状态（保留用户提问轮次），切到 **问答** 分类集中查看问题与答案，用右下角 **三档信息密度** 展开改动文件、命令记录和原始对话，在白板底部 **本场成果总账** 查看最终定论、去重文件、`PR #N` 与未尽事项。
- **提取对话的骨干与思维链（脉络与切换）**：切到 **白板** 后，**骨干 | 全部** 折叠常规执行步，突出假设、转向、定论与阻塞节点，标出同语言 `why` 理由并弱化 **已转向** 旧节点；子代理侧挂收纳不打断主干，支持一键复制阶段交接卡与 Mermaid 流程图。配合底部 **注意力刻度尺** 和顶部摘要栏，切回会话不用往上翻。

### 主要功能

- **最多 3 层话题树与自动折叠**：同话题轮次并列归纳，同层超过 5 项自动折叠较早轮次，置顶和标了重要度的条目保持显示。
- **顶部摘要栏与四项筛选**：固定显示当前话题、最新结论和待确认或报错项；支持 **全览 / 问答 / 结论 / 待定** 四项筛选和 `/` 搜索。**问答** 分类在默认密度 1 下也会直接展开回答。
- **文件改动过期提示**：记录每轮改动的文件和命令结果，不额外消耗模型额度；后续轮次改动了旧结论依赖的文件时标出 `待复验`，测试重跑通过后自动清除。
- **三档信息密度**：密度 1（默认，仅展开进行中）/ 密度 2（摘要）/ 密度 3（完整细节，含文件改动、命令记录和原始对话）。
- **8 种任务状态与行内操作栏**：点击行首图标切换状态（支持恢复「自动」），`Shift+Click` 快捷切换；点 `…` 或右键在当前行下方展开操作栏（状态 / 置顶 / 重要度 `0–3` / 引用 / 折叠），「引用」不会自动发送。
- **只读思维链白板（`目录 | 白板` / `B`）**：窗口全屏打开时默认直接进入白板，分屏保持目录。支持依据视口宽高比自适应 **2–6 列** 排版与 HUD 安全留白首屏适应、**四档渐进语义缩放**（`macro < 0.48` / `overview < 0.68` / `mid < 0.88` / `detail >= 0.88`：总览态隐藏次要文本并放大标题，拉近逐级展开细节）、悬浮居中面包屑与 `80×48` 缩略图切换器、底部胶片刻度尺（`< / >`、`← / →` 步进与预览卡）+ 向上展开的缩放菜单，以及静息蓝紫血缘高亮（悬停/选中高亮上游蓝色与下游紫色全链路）。Refine 前自动按压缩点/30 分钟/6 轮分块；Refine 时顶栏常驻流式进度条并实时预览新阶段块（已精排新增轮次默认**增量 Refine**，`⇧点击`强制全量重排）；完成后展示阶段块、语义连线、同语言 `why` 因果理由（旧节点标 **已转向**）与关键转向条。支持 **`骨干 | 全部`** 分层折叠、子代理侧挂折叠簇、文末 **本场成果总账** 卡与一键复制阶段交接卡 / 总账；悬停在阶段块/卡片上滚动缩放，悬停空白处滚动平移，从任意处拖拽平移；支持 `0`/`F` 适应画布、复制 Mermaid 与单击只读检验条（双击切回目录密度 3）。
- **全局思维链与左侧栏全屏白板（`Outline Board` / `/board`）**：汇总同宿主并行顶层会话（自动过滤子代理与后台 Refine 临时会话），以硬证据识别同文件冲突（红实线）、文件接力（蓝虚线）、`PR #N` 引用接力（琥珀虚线）与父子派生（紫实线），支持工作区/时间/状态筛选、显式点击 **串联脉络** 补全语义关联、双击直跳原对话与跨会话单向引用。从 Antigravity 左侧导航栏可直接打开全屏 `/board` 白板，支持钻入单会话白板并一键返回。
- **顶栏版本更新按钮与浮层**：顶栏最右侧常驻版本更新图标，点击查看版本差与更新要点，支持重新检查（10 秒防刷冷却）、打开发布说明、忽略此版本或单向填入升级指令（绝不自动发送）。
- **子代理分支与底部注意力刻度尺**：子代理和并行分支折叠挂在发起轮次下，点击可打开子会话；底部注意力刻度尺支持横向滚动和悬停预览，点击某一格只逐层展开那一条。

### 下载与安装

要求：**Node.js 18+** 与 `agy` 命令行工具。下载独立安装包 [`outline-sidebar-antigravity-v1.9.2.zip`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.9.2.zip)（见 [GitHub Releases](https://github.com/MatsuriMW/outline-sidebar/releases/tag/v1.9.2)）：

```bash
curl -fLO https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.9.2.zip
unzip -o outline-sidebar-antigravity-v1.9.2.zip
agy plugin validate --strict ./outline-sidebar
agy plugin install ./outline-sidebar
agy plugin list
```

### 怎么使用

- **打开右侧栏**：新对话首次回复末尾会自动给出打开链接，也可随时输入 `/outline` 打开（建议右键标签页选择 **Pin Tab** 常驻）。
- **打开左侧栏全屏白板**：在 Antigravity 左侧导航栏打开 **Outline Board**（`/board`），总览多条并行会话并支持点击钻入单会话白板后一键返回。
- **双击定位原文**：双击普通条目或话题标题会展开该轮详情并自动复制定位文本片段，切到对话区按 `Ctrl+F`（macOS 为 `Cmd+F`）粘贴即可定位；双击分支直接打开子会话。
- **斜杠命令**：
  - `/outline`：打开或刷新当前会话右侧栏。
  - `/outline global` 打开全局白板，左侧按会话显示关键进展。点击即可定位。
  - `/outline export [文件路径]`：将当前大纲导出为 Markdown。
  - `/outline regroup`：按话题重新整理父子层级（最多 3 层）。
  - `/outline clear`：清空当前会话的大纲记录。

### 隐私与安全

- 本地大纲按会话保存。面板可见时，绑定会话每轮完成后自动调用模型增量精排，消耗模型额度。隐藏或关闭面板会取消自动精排。全局视图仅在点击「串联脉络」后向模型提供跨会话摘要。
- **不读取登录凭证**：不读取、提取或转发账号令牌、密码或其他内部凭证。
- **不替你自动发消息**：「引用」只填进输入框或上下文，由你自己决定是否发送。
- **可选的后台版本检查**：后台每 12 小时检查一次是否有新版本，不上传任何对话或用户数据；设置环境变量 `OUTLINE_UPDATE_CHECK=0` 可关闭。

---

## English Guide

### Why This Plugin Exists

- **You rarely stop to read every detail while moving fast**: to keep momentum, you usually finish the task first and review the details afterward.
- **Scrolling back through long chat history is tiring**: finding what changed, what was decided, and what still needs checking inside a linear chat stream takes effort.

Outline Sidebar keeps a live outline (capped at 3 levels) and read-only Thought-Chain Board in the right sidebar to serve both goals:

- **Knowing what you did (review & outcome ledger)**: click **Refine** in the top-right corner to reorganize topic hierarchy and task statuses while keeping user question turns visible; switch to **Q&A** to read questions with their answers, use the **3 density levels** to expand files, command logs, and raw text, and inspect the bottom **Session Outcome** card for final decisions, deduplicated files, `PR #N` refs, and open items.
- **Extracting the spine & thought chain (causal clarity & resume)**: in **Board** view, **`Spine | All`** folds routine steps to highlight hypotheses, pivots, decisions, and blockers with same-language `why` cues and **Revised** dimming for superseded nodes; subagents dock cleanly on the side, with one-click stage handoff cards and Mermaid export. The bottom **Attention Ruler** and pinned top summary bar help you resume without scrolling up.

### Key Features

- **Bounded 3-Level Topic Tree and Auto-Folding**: Related turns group under one topic; sibling lists past 5 items fold older turns automatically while pinned or starred items stay visible.
- **Pinned Summary Bar and Four Filter Tabs**: Shows the active topic, latest conclusion, and open or error alerts at the top, with **All / Q&A / Decisions / Open** tabs and `/` search. The **Q&A** tab expands answers directly even at default Density 1.
- **File-Change Staleness Notice**: Tracks edited files and command results without extra model tokens; later edits to files behind an earlier verified conclusion trigger a stale notice until re-verified.
- **3 Density Levels**: Density 1 (default, active only) / Density 2 (summary) / Density 3 (full details including files, command logs, and raw conversation text).
- **8 Task Statuses and Inline Action Bar**: Click the row status icon to pick a state (with **Auto** reset), or `Shift+Click` to cycle quickly; click `…` or right-click to expand the inline action bar (status / pin / importance `0–3` / quote / fold). **Quote** never auto-sends.
- **Read-Only Thought-Chain Board (`Outline | Board` / `B`)**: Opens directly in Board view when the window is fullscreen (keeps Outline when split-screen). Features adaptive **2–6 column** layout based on viewport aspect ratio with HUD-aware initial auto-fit, **4-tier progressive semantic zoom** (`macro < 0.48` / `overview < 0.68` / `mid < 0.88` / `detail >= 0.88`: hiding secondary text and enlarging titles at low zoom, revealing full evidence closer up), a centered breadcrumb pill with `80×48` SVG thumbnail switcher, a bottom filmstrip tick scrubber (`< / >`, `← / →` stepping & preview card) plus upward zoom menu, and resting blue/purple lineage highlight. Auto-chunks flat sessions before Refine; shows a live streaming progress bar & block preview during Refine (defaults to **incremental Refine** for new tail turns; `Shift+Click` forces full rebuild); displays phase blocks, semantic edges, causal `why` cues (superseded nodes marked **Revised**), and a pivot strip afterward. Includes **`Spine | All`** folding, collapsible side-attached subagent clusters, a bottom **Session Outcome** ledger card, and one-click stage handoff / recap copy. Scroll on blocks/cards to zoom, scroll outside to pan, drag from anywhere to pan, `0`/`F` fit view, Copy Mermaid, and click inspector (double-click reveals in outline at Density 3).
- **Global Thought Chain & Left-Sidebar Fullscreen Board (`Outline Board` / `/board`)**: Maps parallel top-level sessions inside the same host (excluding subagents and internal Refine helpers) with hard-evidence links for same-file conflicts (solid red), file handoffs (dashed blue), `PR #N` handoffs (dashed amber), and parent-child lineage (solid violet). Supports workspace/time/status filters, explicit on-demand **Link threads** synthesis, double-click chat jump, and one-way cross-session quote. Open **Outline Board** (`/board`) from the left sidebar for a fullscreen multi-session canvas with drill-in and return to individual session boards.
- **Header Update Button & Popover**: A persistent far-right update icon shows version diff and release highlights, with 10 s cooldown recheck, release-notes link, dismiss, and one-way upgrade prompt insert (never auto-sends).
- **Subagent Branches and Bottom Attention Ruler**: Subagents and parallel branches fold beneath their launching turn with direct links to child sessions; the bottom Attention Ruler supports horizontal scrolling and hover previews, expanding only the clicked item.

### Download and Install

Requires **Node.js 18+** and the `agy` CLI. Download [`outline-sidebar-antigravity-v1.9.2.zip`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.9.2.zip) from [GitHub Releases](https://github.com/MatsuriMW/outline-sidebar/releases/tag/v1.9.2):

```bash
curl -fLO https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.9.2.zip
unzip -o outline-sidebar-antigravity-v1.9.2.zip
agy plugin validate --strict ./outline-sidebar
agy plugin install ./outline-sidebar
agy plugin list
```

### How to Use

- **Open the panel**: the first reply in a new conversation includes a link to open the right panel, and `/outline` opens it anytime (right-click the tab and select **Pin Tab** to keep it visible).
- **Open the fullscreen Board**: launch **Outline Board** (`/board`) from Antigravity's left sidebar for a multi-session global whiteboard with drill-in/return to individual session boards.
- **Double-click lookup**: double-clicking a regular row or topic expands its details and copies a snippet to the clipboard so you can press `Ctrl+F` (`Cmd+F` on macOS) in the chat pane to locate it; double-clicking a branch opens the child session directly.
- **Slash commands**:
  - `/outline`: open or refresh the Outline panel for the current conversation.
  - `/outline global` opens the global board with a persistent list of sessions and milestones on the left.
  - `/outline export [filepath]`: export the current outline as Markdown.
  - `/outline regroup`: reorganize parent-child topic grouping (up to 3 levels).
  - `/outline clear`: clear the outline for the current conversation.

### Privacy and Safety

- Outlines are stored locally per session. Each new completed reply in the bound conversation triggers incremental Refine while the panel is visible and uses model quota. Hiding or closing the panel cancels automatic jobs. Cross-session summaries reach the model only when you click **Link threads**.
- **No credential access**: never reads, extracts, or forwards account tokens, passwords, or internal credentials.
- **Never sends messages on your behalf**: **Quote** only fills the composer or context; you decide when to send.
- **Optional background update check**: checks GitHub Releases every 12 hours for newer versions without uploading conversation or user data; set `OUTLINE_UPDATE_CHECK=0` to disable it.
