# Outline Sidebar

在 Google Antigravity 右侧栏显示当前会话的结构大纲（最多 3 层），用于消解 vibe coding 中攒下的认知债务，以及减少多任务切换时的注意力耗损。

A right-sidebar outline for Google Antigravity (capped at 3 levels) for clearing vibe-coding cognitive debt and reducing task-switching overhead.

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

Outline Sidebar 在右侧栏把长对话整理成最多 3 层的结构目录，并把两类场景分开处理：

- **事后回溯**：点右上角 **Refine** 在后台重新梳理话题层级和任务状态（保留用户提问轮次不被合并或省略），切到 **问答** 分类集中查看问题与答案，再用右下角 **三档信息密度** 按需展开改动文件、命令记录和原始对话。
- **开发与切换任务**：用底部 **注意力刻度尺** 跟踪进度、回看前面某一轮和切换任务（点击某一格只展开那一条）；顶部摘要栏固定显示当前话题、最新结论和待确认或报错项。

### 主要功能

- **最多 3 层话题树与自动折叠**：同话题轮次并列归纳，同层超过 5 项自动折叠较早轮次，置顶和标了重要度的条目保持显示。
- **顶部摘要栏与四项筛选**：固定显示当前话题、最新结论和待确认或报错项；支持 **全览 / 问答 / 结论 / 待定** 四项筛选和 `/` 搜索。**问答** 分类在默认密度 1 下也会直接展开回答。
- **文件改动过期提示**：记录每轮改动的文件和命令结果，不额外消耗模型额度；后续轮次改动了旧结论依赖的文件时标出 `待复验`，测试重跑通过后自动清除。
- **三档信息密度**：密度 1（默认，仅展开进行中）/ 密度 2（摘要）/ 密度 3（完整细节，含文件改动、命令记录和原始对话）。
- **8 种任务状态与行内操作栏**：点击行首图标切换状态（支持恢复「自动」），`Shift+Click` 快捷切换；点 `…` 或右键在当前行下方展开操作栏（状态 / 置顶 / 重要度 `0–3` / 引用 / 折叠），「引用」不会自动发送。
- **只读思维链白板（`目录 | 白板` / `B`）**：Refine 前自动按压缩点/30 分钟/6 轮分块；Refine 后展示阶段块、语义连线与关键转向条，支持平移、指针中心缩放、`0`/`F` 适应画布、复制 Mermaid 与单击只读检验条（双击切回目录密度 3）。
- **子代理分支与底部注意力刻度尺**：子代理和并行分支折叠挂在发起轮次下，点击可打开子会话；底部注意力刻度尺支持横向滚动和悬停预览，点击某一格只逐层展开那一条。

### 下载与安装

要求：**Node.js 18+** 与 `agy` 命令行工具。下载独立安装包 [`outline-sidebar-antigravity-v1.5.0.zip`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.5.0.zip)（见 [GitHub Releases](https://github.com/MatsuriMW/outline-sidebar/releases/tag/v1.5.0)）：

```bash
curl -fLO https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.5.0.zip
unzip -o outline-sidebar-antigravity-v1.5.0.zip
agy plugin validate --strict ./outline-sidebar
agy plugin install ./outline-sidebar
agy plugin list
```

### 怎么使用

- **打开右侧栏**：新对话首次回复末尾会自动给出打开链接，也可随时输入 `/outline` 打开（建议右键标签页选择 **Pin Tab** 常驻）。
- **双击定位原文**：双击普通条目或话题标题会展开该轮详情并自动复制定位文本片段，切到对话区按 `Ctrl+F`（macOS 为 `Cmd+F`）粘贴即可定位；双击分支直接打开子会话。
- **斜杠命令**：
  - `/outline`：打开或刷新当前会话右侧栏。
  - `/outline export [文件路径]`：将当前大纲导出为 Markdown。
  - `/outline regroup`：按话题重新整理父子层级（最多 3 层）。
  - `/outline clear`：清空当前会话的大纲记录。

### 隐私与安全

- **数据只存在本机，按会话隔离**：每个会话的大纲独立保存在本机插件数据目录（最多保留最近 100 个会话），不跨会话混用。
- **不读取登录凭证**：不读取、提取或转发账号令牌、密码或其他内部凭证。
- **不替你自动发消息**：「引用」只填进输入框或上下文，由你自己决定是否发送。
- **可选的后台版本检查**：后台每 12 小时检查一次是否有新版本，不上传任何对话或用户数据；设置环境变量 `OUTLINE_UPDATE_CHECK=0` 可关闭。

---

## English Guide

### Why This Plugin Exists

- **You rarely stop to read every detail while moving fast**: to keep momentum, you usually finish the task first and review the details afterward.
- **Scrolling back through long chat history is tiring**: finding what changed, what was decided, and what still needs checking inside a linear chat stream takes effort.

Outline Sidebar keeps a live outline capped at 3 levels in the right sidebar and separates those two workflows:

- **Reviewing afterward**: click **Refine** in the top-right corner to reorganize topic hierarchy and task statuses in the background while keeping user question turns visible; switch to the **Q&A** tab to read questions alongside their answers, and use the **3 density levels** in the bottom-right corner to expand edited files, command logs, and raw conversation text when needed.
- **Live coding and task switching**: use the bottom **Attention Ruler** to track progress, check earlier turns, and switch between tasks (clicking a bar expands only that item). The pinned summary bar at the top keeps the active topic, latest conclusion, and open or error alerts visible.

### Key Features

- **Bounded 3-Level Topic Tree and Auto-Folding**: Related turns group under one topic; sibling lists past 5 items fold older turns automatically while pinned or starred items stay visible.
- **Pinned Summary Bar and Four Filter Tabs**: Shows the active topic, latest conclusion, and open or error alerts at the top, with **All / Q&A / Decisions / Open** tabs and `/` search. The **Q&A** tab expands answers directly even at default Density 1.
- **File-Change Staleness Notice**: Tracks edited files and command results without extra model tokens; later edits to files behind an earlier verified conclusion trigger a stale notice until re-verified.
- **3 Density Levels**: Density 1 (default, active only) / Density 2 (summary) / Density 3 (full details including files, command logs, and raw conversation text).
- **8 Task Statuses and Inline Action Bar**: Click the row status icon to pick a state (with **Auto** reset), or `Shift+Click` to cycle quickly; click `…` or right-click to expand the inline action bar (status / pin / importance `0–3` / quote / fold). **Quote** never auto-sends.
- **Read-Only Thought-Chain Board (`Outline | Board` / `B`)**: Auto-chunks flat sessions before Refine; displays phase blocks, semantic edges, and a collapsible pivot strip afterward, with pan/zoom, `0`/`F` fit view, Copy Mermaid, and a click inspector (double-click reveals in outline at Density 3).
- **Subagent Branches and Bottom Attention Ruler**: Subagents and parallel branches fold beneath their launching turn with direct links to child sessions; the bottom Attention Ruler supports horizontal scrolling and hover previews, expanding only the clicked item.

### Download and Install

Requires **Node.js 18+** and the `agy` CLI. Download [`outline-sidebar-antigravity-v1.5.0.zip`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.5.0.zip) from [GitHub Releases](https://github.com/MatsuriMW/outline-sidebar/releases/tag/v1.5.0):

```bash
curl -fLO https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.5.0.zip
unzip -o outline-sidebar-antigravity-v1.5.0.zip
agy plugin validate --strict ./outline-sidebar
agy plugin install ./outline-sidebar
agy plugin list
```

### How to Use

- **Open the panel**: the first reply in a new conversation includes a link to open the right panel, and `/outline` opens it anytime (right-click the tab and select **Pin Tab** to keep it visible).
- **Double-click lookup**: double-clicking a regular row or topic expands its details and copies a snippet to the clipboard so you can press `Ctrl+F` (`Cmd+F` on macOS) in the chat pane to locate it; double-clicking a branch opens the child session directly.
- **Slash commands**:
  - `/outline`: open or refresh the Outline panel for the current conversation.
  - `/outline export [filepath]`: export the current outline as Markdown.
  - `/outline regroup`: reorganize parent-child topic grouping (up to 3 levels).
  - `/outline clear`: clear the outline for the current conversation.

### Privacy and Safety

- **Local storage, isolated per session**: each conversation's outline is saved locally in the plugin data folder (up to the 100 most recent sessions) and never mixes across sessions.
- **No credential access**: never reads, extracts, or forwards account tokens, passwords, or internal credentials.
- **Never sends messages on your behalf**: **Quote** only fills the composer or context; you decide when to send.
- **Optional background update check**: checks GitHub Releases every 12 hours for newer versions without uploading conversation or user data; set `OUTLINE_UPDATE_CHECK=0` to disable it.
