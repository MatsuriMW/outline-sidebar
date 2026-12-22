# Outline Sidebar (中文 / English)

> 在 Google Antigravity 右侧栏显示当前会话的结构大纲（最多 3 层），用于消解 vibe coding 中的认知债务，以及减少多任务切换时的注意力耗损。
> A right-sidebar outline for Google Antigravity (capped at 3 levels) for clearing vibe-coding cognitive debt and reducing task-switching overhead.

[中文说明](#中文说明) · [English Documentation](#english-documentation)

---

## 中文说明

### 为什么做这个插件

做 Outline Sidebar 的目标有两个：用工程手段消解 vibe coding 中攒下的认知债务，以及提高多任务之间切换时的注意力效率、减少耗损。

- 一方面，为了保持开发连贯、赶紧推进进度（有时也是为了趁 prompt 缓存没过期继续跑），人很少在每一步都停下来把所有技术细节看完再继续，通常是做完任务再回头搞明白。
- 另一方面，任务做完之后，回头翻一长串线性对话去把认知债务逐条搞清楚，非常累。

插件在右侧栏把这两类场景分开处理：

- **回溯审视时**：先把长对话的语义拓扑梳理成最多 3 层的结构；对话变长后点右上角 **Refine** 在后台重新归类话题层级和任务状态，并提高用户提问部分的权重确保都能显现；再用顶部的 **问答** 分类集中查看用户提出的问题与答案（消解知识债务），配合右下角的 **三个密度等级**（密度 1 仅展开进行中 / 密度 2 摘要 / 密度 3 完整细节）按需展开改动文件、命令记录和原始对话。
- **开发与切换任务时**：用底部的 **注意力刻度尺** 跟踪当前进度、回看前面某一轮和来回切换任务（点击某一格只展开那一条）；顶部摘要栏固定显示当前话题、最新结论和待确认/报错项。
- **Antigravity 定位原文的方式**：宿主本身不支持插件直接跳转到对话里的某一行，因此双击普通条目会展开该轮详情并自动复制一段定位文本到剪贴板，切到对话区按 `Ctrl+F`（macOS 为 `Cmd+F`）粘贴即可定位。双击分支条目直接打开子会话。

### 主要功能

- **最多 3 层话题树与自动折叠**：同话题轮次并列挂在首块下，换话题另起顶层块，嵌套上限 **3 层**（`MAX_DEPTH = 2`）；同层超过 5 项时自动折叠较早轮次，置顶与标了重要度的节点保持显示。
- **顶部摘要栏与四项筛选**：固定显示当前话题、最新结论和待确认/报错项，点击可定位到对应条目；支持在 **全览 / 问答 / 结论 / 待定** 之间切换和 `/` 搜索。其中 **问答** 分类专门展示用户提出的问题与答案（默认密度 1 下也直接展开回答），用于梳理知识债务。
- **文件改动过期提示**：通过 `PostToolUse` 钩子记录每轮改动的文件和命令退出状态（不额外消耗模型 token）。如果后续轮次改了已验证结论依赖的文件，旧条目会标出 `待复验`，测试重跑通过后自动清除。
- **自动同步与子代理分支**：打开会话自动读取本地 `transcript.jsonl`（轮询间隔 `3s → 8s → 20s`，隐藏时暂停），默认密度 1 仅展开进行中项；`invoke_subagent` 与 Swarm worker（含二级帮手）折叠挂在发起轮次下，显示模型简称并支持打开子会话。
- **后台 Refine**：点击右上角 **Refine** 在后台调用本地轻量模型（`Gemini Hydrogen (Low)`），不往主对话发消息；通过 `sourceTurns` 保留置顶项、改动文件、命令记录、手动状态和分支关系。
- **8 种任务状态**：行首图标对应实际运行状态（`Doing`、`Paused`、`Errored`、`NeedOK?`、`ToReview` 等），点击可切换并支持恢复「自动」，`Shift+Click` 可快捷切换；不设强制验收关口，不自动代发消息。
- **单向引用与底部注意力刻度尺**：点 `…` 或右键在当前行下方展开操作栏（状态 / 置顶 / 重要度 `0–3` / 引用 / 折叠），「引用」不会自动发送；底部注意力刻度尺默认滚至最右最新一轮，支持滚轮横向滚动，点击某格只逐层展开那一条。
- **单会话隔离与本地沙箱**：绑定 `window.sidecar.conversationId`（不回退到全局最新会话），全部 MCP 工具要求传 `conversationId`；`sidecars/outline_pane/` 内联组装 `styles.css`/`icons.js`/`app.js`（`Cache-Control: no-store`），前端不含外部链接，不读取凭证。

### 下载与安装

需要本机已安装 **Node.js 18+** 与 Antigravity CLI (`agy`)。下载独立压缩包 [`outline-sidebar-antigravity-v1.4.3.zip`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.4.3.zip)（见 [GitHub Releases](https://github.com/MatsuriMW/outline-sidebar/releases/tag/v1.4.3)）：

```bash
curl -fLO https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.4.3.zip
unzip -o outline-sidebar-antigravity-v1.4.3.zip
agy plugin validate --strict ./outline-sidebar
agy plugin install ./outline-sidebar
agy plugin list
```

### 斜杠命令

- `/outline` — 在右侧栏（`aux_pane`）打开或刷新当前会话大纲（CLI 终端下输出缩进文本树）。
- `/outline export [文件路径]` — 将当前会话大纲和结论导出为 Markdown。
- `/outline regroup` — 按话题重新归拢现有轮次的父子层级（最多 3 层）。
- `/outline clear` — 清空当前会话的大纲记录。

### 合规与账号安全

本插件仅使用 Google Antigravity 官方公开的扩展接口：

1. **不读取凭证与存储隔离**：不读取、提取或代理 `~/.gemini/antigravity` 下的 OAuth 令牌或内部数据库；自动同步与分支发现只读取当前会话公开落盘的 `transcript.jsonl`、`.system_generated/swarm/` 和子会话尾部状态，后台 Refine 仅在手动点击 **Refine** 时通过本地 `agy` CLI 触发；大纲元数据仅保存在 `~/.gemini/plugin-data/outline-sidebar/`。
2. **被动本地钩子**：`hooks.json` 仅监听 `SessionStart`、`PostToolUse` 与被动 `Stop` 事件（仅记录真实 `terminationReason` / `fullyIdle` 以对齐运行态），经 `scripts/session-io.mjs` 处理标准 `stdin` 参数后返回 `{}`（退出码恒为 `0`），不联网、不在后台偷调模型、不强制续跑。
3. **本地 Sidecar 沙箱**：`sidecars/outline_pane/` 仅监听 `127.0.0.1`，写请求校验 `X-Sidecar-Token`，服务端内联组装 `styles.css`/`icons.js`/`app.js`（`Cache-Control: no-store`），前端不含外部 URL 或 CDN 脚本；后端每 12 小时仅通过 GitHub Releases API + `ETag` 检查一次新版本（不上传用户数据，设 `OUTLINE_UPDATE_CHECK=0` 可关闭）。

---

## English Documentation

### Why This Plugin Exists

Outline Sidebar has two goals: clearing cognitive debt accumulated during vibe coding with engineering tooling, and improving attention efficiency (reducing switching overhead) when moving between tasks.

- While actively coding, you stay in flow and keep moving forward (or work before prompt cache expires) instead of stopping at every step to read every detail, so understanding usually happens afterward.
- Going back through a long linear chat afterward to clear that cognitive debt is tiring.

The plugin splits those two workflows in the right sidebar:

- **Reviewing afterward**: it organizes the conversation's semantic topology into a tree capped at 3 levels. Click **Refine** in the top-right corner to re-cluster topic hierarchy and task statuses in the background, weighting user question turns higher so they stay visible. Use the **Q&A** tab at the top to review user questions and answers (clearing knowledge debt), and the **3 density levels** in the bottom-right corner (Density 1 active only / Density 2 summary / Density 3 full details) to expand edited files, command logs, and raw transcript as needed.
- **Live coding and task switching**: use the bottom **Attention Ruler** to track progress, check earlier turns, and switch between tasks (clicking a bar only expands that single item). The pinned summary bar at the top shows the active topic, latest conclusion, and pending confirmation/error alerts.
- **Locating original messages in Antigravity**: because Antigravity does not expose line-level chat jump to plugins, double-clicking a regular row expands its detail view and copies a text snippet to the clipboard; switch to the chat pane and press `Ctrl+F` (`Cmd+F` on macOS) to locate it. Double-clicking a branch opens its child conversation directly.

### Key Features

- **Bounded 3-Level Topic Tree and Automatic Folding**: Follow-up turns sit side-by-side under their topic root; new topics open a new root, capped at **3 levels** (`MAX_DEPTH = 2`). Sibling lists exceeding 5 items fold earlier turns automatically while pinned or starred items stay visible.
- **Pinned Summary Bar and Four Filter Tabs**: Keeps the active topic, latest conclusion, and pending confirmation/error items visible at the top, clickable to jump to the row; filter in place between **All / Q&A / Decisions / Open** plus `/` search. The **Q&A** tab lists user questions with their answers expanded even at Density 1 to help clear knowledge debt.
- **File Change Staleness Notice**: `PostToolUse` hooks record edited file paths and command exit status without extra model tokens. If a later turn modifies a file behind a verified conclusion, the older row shows a `stale` notice until verification re-passes.
- **Auto-Sync and Subagent Branches**: Reads the active conversation's local `transcript.jsonl` with backoff polling (`3s → 8s → 20s`, paused when hidden), opening at Density 1 by default (active items expanded only). `invoke_subagent` calls and Swarm workers (including nested helpers) fold under their launching turn with model short names and links to open the child conversation.
- **Background Refine**: Clicking **Refine** in the top-right corner calls the local lightweight model (`Gemini Hydrogen (Low)`) without posting to the main chat, preserving pins, edited files, command logs, manual statuses, and branch links via `sourceTurns`.
- **8 Task Statuses**: Leading icons match live run state (`Doing`, `Paused`, `Errored`, `NeedOK?`, `ToReview`, etc.). Click to open the picker (with an **Auto** reset), or `Shift+Click` to cycle quickly. No forced review gates and no auto-submitted messages.
- **One-Way Quote and Bottom Attention Ruler**: Click `…` or right-click to expand the inline action bar beneath the row (status / pin / importance `0–3` / quote / fold); **Quote** never sends automatically. The bottom Attention Ruler opens scrolled to the latest rightmost turn, scrolls horizontally with the wheel, and expands only the clicked item step by step.
- **Per-Conversation Isolation and Local Sandbox**: Bound to `window.sidecar.conversationId` (no global latest fallback), with all MCP tools requiring `conversationId`. `sidecars/outline_pane/` inlines `styles.css`/`icons.js`/`app.js` with `Cache-Control: no-store`, zero external URLs in UI, and zero credential access.

### Download & Installation

Requires **Node.js 18+** and the Antigravity CLI (`agy`). Download [`outline-sidebar-antigravity-v1.4.3.zip`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.4.3.zip) from [GitHub Releases](https://github.com/MatsuriMW/outline-sidebar/releases/tag/v1.4.3):

```bash
curl -fLO https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.4.3.zip
unzip -o outline-sidebar-antigravity-v1.4.3.zip
agy plugin validate --strict ./outline-sidebar
agy plugin install ./outline-sidebar
agy plugin list
```

### Slash Commands

- `/outline` — Open or refresh the Outline Sidebar tab (`aux_pane`) in Antigravity App (falls back to indented text in CLI).
- `/outline export [filepath]` — Export the topic hierarchy and conclusions to Markdown.
- `/outline regroup` — Re-cluster existing turns into top-level topics (up to 3 levels).
- `/outline clear` — Clear the outline for the active conversation.

### Compliance & Account Safety

Built strictly on Google Antigravity's official public extension interfaces:

1. **Zero Credential Access & Isolated Storage**: Never reads, scrapes, or proxies `antigravity-oauth-token` or internal databases under `~/.gemini/antigravity`. Auto-sync and branch discovery read only the active conversation's local `transcript.jsonl`, `.system_generated/swarm/`, and child transcript tails; background Refine runs only when you click **Refine** via the local `agy` CLI. Outline metadata lives only in `~/.gemini/plugin-data/outline-sidebar/`.
2. **Passive Local Hooks**: `hooks.json` uses only `SessionStart`, `PostToolUse`, and passive `Stop` handlers (recording `terminationReason` / `fullyIdle` to match live run state) via `scripts/session-io.mjs`, exiting `0` with `{}`—no network requests, no hidden background model calls, no forced continuation loops.
3. **Localhost Sidecar Sandbox**: `sidecars/outline_pane/` binds only to `127.0.0.1` via `sidecar_sdk`, authenticates mutations with `X-Sidecar-Token`, inlines `styles.css`/`icons.js`/`app.js` (`Cache-Control: no-store`), and contains no external URLs.
