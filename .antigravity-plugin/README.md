# Outline Sidebar (中文 / English)

> **把单向滚动的线性对话变成零维护成本的三层认知地图，保护「装着问题的注意力」。**
> **Turn linear agent chats into a zero-maintenance 3-level cognitive map to protect loaded working memory.**

[中文说明](#中文说明) · [English Documentation](#english-documentation)

---

## 中文说明

### 设计哲学：为什么是「只读认知目录」？

在 Agent 辅助编程时代，执行代码的瓶颈早已不在机器，而在人脑里**「装着问题的注意力」**——把整场架构上下文（什么试过、什么算对、哪里最可能出错）装进大脑需要二三十分钟，但在单向往下长的聊天流里往上翻找三次就碎了。

**Outline Sidebar（Antigravity 版）** 是面向人这一侧的轻量级可观测层（Human-side Harness）。它刻意不做繁重的侧栏任务状态机（无需在侧栏勾选审批、无需记忆复杂快捷键），而是像书本目录一样自动生长，专注解决两件事：**看清全局推演脉络**，以及**被打断后在 3 秒内接回思路**。

### 核心特性

- **三层有界话题树与工作记忆折叠**：同一话题的跟进轮次并列挂在话题首块之下，换话题则新起顶层块，嵌套上限严格锁在 **3 层**（`MAX_DEPTH = 2`）；同层超过 5 项时自动折起早期记录，契合人类工作记忆上限。
- **顶部 3 秒回魂卡（Context Resume Index）**：始终置顶锚定三行关键上下文——**当前话题**、**最新定论**、**待决/复验项**，点击任意一行直接平滑定位到对应轮次。
- **同一棵树上的三个透镜（Lenses）**：在**全览**、**结论**、**待定**之间原地切换，非匹配节点自动降暗保留路径上下文，切换视图不丢失空间感。
- **零 Token 被动过期雷达（Passive Staleness Radar）**：通过 `PostToolUse` 钩子静默记录每轮触碰的文件与命令退出状态。当后续轮次修改了某条历史定论所依赖的文件时，旧节点自动亮起低饱和赭石色 `待复验` 标记——只做安静预警，不设强制卡口。
- **零延迟自动同步与 Swarm / 子会话分支树**：打开会话即自动同步当前会话本地 `transcript.jsonl`（`3s → 8s → 20s` 自适应退避轮询，失焦暂停），默认 `detail = 2` 展开顶部 3 秒回魂卡；`invoke_subagent` 与 Swarm worker（含二级帮手）以折叠分支挂在发起轮次下，显示模型与状态并支持一键跳转子会话。
- **静默 Refine**：点击标题栏 **Refine**（层级树+星花）在后台静默调用本地轻量模型（`Gemini Hydrogen (Low)`），通过 `sourceTurns` 精确保留证据、固定/星标、手动状态与分支归属，不污染主对话。
- **8 种核心任务状态图标（无强制验收关口）**：每行行首直接显示低饱和 SVG 状态图标（`Doing` 持续旋转、刚切换 2.5s 内播一次性出场动效、`CANCELLED` 标题加删除线）；点击图标打开行内状态选择器（手动覆写时可一键重置「自动」），`Shift+Click` 快捷流转并持久化，**不做强制验收关口、不自动代发消息**。
- **标题行单击折展、双击抽屉定位与下方小字文件行**：去掉旧箭头与圆点，单击标题行折叠/展开（折叠后的父节点在右侧显示轻量 `+N` / `↳ N` 角标，点击即可展开），双击普通/大标题展开内嵌**轮次详情抽屉**（完整提问/回复、待决项、可点击 `toggleAuxPane` 打开的改动文件与命令证据）并复制首句定位片段（双击分支直达子会话）；展开状态下，相关文件以 `10px` 等宽小字行置于标题行下方，避免挤压标题换行。
- **图标化界面、工作记忆折叠与「注意力刻度尺」**：语义明确的单色内联 SVG 图标、`#1`/`#2`/`#3` 编号（合成话题根不占号）、任意密度下超 5 项折叠可展开；底部加高「注意力刻度尺」（`20×44` px）默认滚动至最右侧最新块并支持滚轮横向滑动。
- **严格单会话隔离与零外链沙箱**：绑定 `window.sidecar.conversationId`（无全局 `latest` 回退），全部 MCP 工具强要求 `conversationId`；`sidecars/outline_pane/` 按签名缓存单文档内联组装 `styles.css`/`icons.js`/`app.js`（`Cache-Control: no-store`），零外链、零凭证读取。

### 下载与安装

需要本机已安装 **Node.js 18+** 与 Antigravity CLI (`agy`)。直接下载独立压缩包 [`outline-sidebar-antigravity-v1.4.3.zip`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.4.3.zip)（见 [GitHub Releases](https://github.com/MatsuriMW/outline-sidebar/releases/tag/v1.4.3)）：

```bash
curl -fLO https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.4.3.zip
unzip -o outline-sidebar-antigravity-v1.4.3.zip
agy plugin validate --strict ./outline-sidebar
agy plugin install ./outline-sidebar
agy plugin list
```

### 斜杠命令

- `/outline` — 在右侧栏（`aux_pane`）打开或刷新认知目录标签页（在 CLI 终端下自动退化为缩进文本树）。
- `/outline export [文件路径]` — 将当前会话目录与定论导出为结构化 Markdown。
- `/outline regroup` — 让 Agent 按话题重新归拢现有轮次的父子层级（依然遵循最多 3 层约束）。
- `/outline clear` — 清空当前会话的目录记录。

### 服务条款（ToS）合规与账号安全保证

本插件严格构建于 Google Antigravity 官方公开的第一方扩展接口之上：

1. **零凭证读取与存储隔离**：绝不读取、提取或代理 `~/.gemini/antigravity` 下的任何 OAuth 令牌或内部数据库；自动同步与分支发现仅只读当前会话公开落盘的 `transcript.jsonl`、`.system_generated/swarm/` 与子会话尾部状态，静默 Refine 仅在用户显式点击「精细化」时通过本地 `agy` CLI 触发；大纲元数据仅保存在独立的 `~/.gemini/plugin-data/outline-sidebar/` 目录。
2. **纯被动本地钩子**：`hooks.json` 仅监听公开的 `SessionStart`、`PostToolUse` 与被动 `Stop` 事件（仅记录真实 `terminationReason` / `fullyIdle` 以对齐运行态），经轻量 `scripts/session-io.mjs` 处理标准 `stdin` 参数后毫秒级返回 `{}`（退出码恒为 `0`），**零外网请求、无后台隐藏模型调用、绝不强制续跑循环**。
3. **零外链本地 Sidecar 沙箱**：`sidecars/outline_pane/` 仅监听 `127.0.0.1`，写请求校验 `X-Sidecar-Token`，服务端单文档内联组装 `styles.css`/`icons.js`/`app.js`（`Cache-Control: no-store`），UI 不含任何外部 URL 或 CDN 脚本；后端每 12 小时仅通过 GitHub Releases API + `ETag` 静默检查一次新版本（不发送用户数据，设 `OUTLINE_UPDATE_CHECK=0` 可关闭）。

---

## English Documentation

### Design Philosophy: Why a Read-Only Cognitive Map?

In agentic software engineering, the bottleneck is no longer typing speed—it is **loaded working memory**. Assembling the full mental state of a problem takes 20–30 minutes, yet scrolling up and down a 1D linear chat stream shatters that focus in seconds.

**Outline Sidebar for Antigravity** acts as a lightweight **human-side observability harness**. Rather than turning the sidebar into a second task manager with heavy approval gates or dozens of keybindings, it grows organically like a book's table of contents—helping you **see the structural hierarchy of decisions** and **recover context within 3 seconds after an interruption**.

### Key Capabilities

- **Bounded 3-Level Topic Tree & Working-Memory Folding**: Follow-up turns on the same subject sit side-by-side under the topic's root block, while new subjects open a new top-level block, capped strictly at **3 levels** (`MAX_DEPTH = 2`). Sibling lists exceeding 5 turns fold older history automatically to respect working-memory limits.
- **3-Second Context Resume Index**: Pins three live anchors at the top of the panel—**Active Topic**, **Latest Decision**, and **Open / Stale Item**—each clickable to jump straight to that node.
- **Three Focused Lenses on One Skeleton**: Filter between **All**, **Conclusions**, and **Open** in place; non-matching ancestor nodes dim gracefully so you never lose structural context.
- **Zero-Token Passive Staleness Radar**: Passively records edited file paths and command exit status via `PostToolUse` hooks. If a later turn modifies a file that an earlier verified conclusion relied on, that node quietly lights up a muted ochre `Stale` badge without blocking your workflow.
- **Zero-Latency Auto-Sync & Swarm / Subagent Branches**: Automatically hydrates from the active conversation's local `transcript.jsonl` with adaptive polling (`3s → 8s → 20s`, paused when hidden) and opens at `detail = 2`; `invoke_subagent` calls and Swarm workers (including nested helpers) render as collapsible branch nodes with model badges, live status, and 1-click navigation via `toggleConversation`.
- **8 Core Task Status Icons (No Review Gates)**: Every row leads with 8 desaturated SVG status icons (`Doing` spins continuously, recent changes play a 2.5s entrance animation, `CANCELLED` strikes through titles). Click any status icon for an inline picker (with one-click **Auto** reset when overridden), or `Shift+Click` to cycle and persist—**no forced review gates and no auto-submitted messages**.
- **Click-to-Fold Rows, Double-Click Drawer & Below-Title File Row**: Replaces legacy chevrons and dots with full-row click-to-fold (collapsed parents show a lightweight `+N` / `↳ N` pill you can click to expand), double-click to open the in-pane **Turn Detail Drawer** (full prompt/reply, open items, clickable `toggleAuxPane` files, command proof) and copy a locate snippet (or jump straight to a branch conversation), and a subtle `10px` monospace related-files row directly beneath the title when expanded so titles stay readable.
- **Silent Refine, Working-Memory Folding & 注意力刻度尺**: Click **Refine** to run a silent backend lightweight-model call (`Gemini Hydrogen (Low)`) that preserves pins, manual statuses, evidence, and branches via `sourceTurns` without polluting the main chat; monochrome SVG icons, `#1`/`#2`/`#3` numbering (synthetic topic headers omit `#N`), sibling folding across all densities, and an enlarged **注意力刻度尺** (`20×44` px) defaulting scrolled to the rightmost latest block with wheel scrubbing.
- **Strict Per-Conversation Isolation & Zero-External-URL Sandbox**: Bound directly to `window.sidecar.conversationId` (no global `latest` fallback), with all MCP tools requiring `conversationId` and `sidecars/outline_pane/` assembling `styles.css`/`icons.js`/`app.js` inline with `Cache-Control: no-store`.

### Download & Installation

Requires **Node.js 18+** and the Antigravity CLI (`agy`). Download the standalone ZIP [`outline-sidebar-antigravity-v1.4.3.zip`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.4.3.zip) from [GitHub Releases](https://github.com/MatsuriMW/outline-sidebar/releases/tag/v1.4.3):

```bash
curl -fLO https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.4.3.zip
unzip -o outline-sidebar-antigravity-v1.4.3.zip
agy plugin validate --strict ./outline-sidebar
agy plugin install ./outline-sidebar
agy plugin list
```

### Slash Commands

- `/outline` — Open or refresh the persistent Outline Sidebar tab (`aux_pane`) in Antigravity App (falls back to clean indented Markdown in Antigravity CLI).
- `/outline export [filepath]` — Export the topic hierarchy and settled conclusions to Markdown.
- `/outline regroup` — Re-cluster existing turns into clean top-level topics (respecting the 3-level cap).
- `/outline clear` — Clear the outline for the active conversation.

### Terms of Service (ToS) Compliance & Account Safety

Built strictly within Google Antigravity's official first-party customization boundaries:

1. **Zero Credential Access & Isolated Storage**: Never reads, scrapes, or proxies `antigravity-oauth-token` or any internal database under `~/.gemini/antigravity`. Automatic sync and branch discovery read only the active conversation's local `transcript.jsonl`, `.system_generated/swarm/`, and child transcript tails; silent Refine runs only when you explicitly click **Refine** via the local `agy` CLI. Session outline metadata lives exclusively in `~/.gemini/plugin-data/outline-sidebar/`.
2. **Passive, Local-Only Hooks**: `hooks.json` uses only documented `SessionStart`, `PostToolUse`, and passive `Stop` handlers (recording `terminationReason` / `fullyIdle` to match live run state) via lightweight `scripts/session-io.mjs`, reading standard `stdin` JSON and exiting `0` with `{}`—making **zero network calls, zero hidden background LLM calls, and zero forced continuation loops**.
3. **Strict Localhost Sidecar UI**: `sidecars/outline_pane/` binds strictly to `127.0.0.1` via `sidecar_sdk`, authenticates mutations with `X-Sidecar-Token`, assembles `styles.css`/`icons.js`/`app.js` inline (`Cache-Control: no-store`), and contains zero external URLs.
