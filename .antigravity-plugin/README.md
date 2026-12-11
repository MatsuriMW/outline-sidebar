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
- **单向锚点引用（One-Way Quote to Composer）**：悬停任意目录项、结论或待定问题，点击 `引用` 即可将结构化路径锚点单向附着至对话上下文并复制到剪贴板，绝不自动替你发送消息。

### 安装与双端仓库共存

需要本机已安装 **Node.js 18+** 与 Antigravity CLI (`agy`)。由于插件清单位于 `.antigravity-plugin/plugin.json`，你可以将本插件文件直接放入 `MatsuriMW/outline-sidebar` 仓库根目录，与原有的 `.claude-plugin/` 原生并存、互不干扰：

```bash
# 1. 在独立插件目录中严格校验（零错误、零警告）：
agy plugin validate --strict ./outline-sidebar

#    若与 .claude-plugin/ 同仓共存，运行标准校验：
agy plugin validate ./outline-sidebar

# 2. 安装至本地环境（Antigravity App / CLI / IDE 自动同步）：
agy plugin install ./outline-sidebar

# 3. 查看启用状态：
agy plugin list
```

### 斜杠命令

- `/outline` — 在右侧栏（`aux_pane`）打开或刷新认知目录标签页（在 CLI 终端下自动退化为缩进文本树）。
- `/outline export [文件路径]` — 将当前会话目录与定论导出为结构化 Markdown。
- `/outline regroup` — 让 Agent 按话题重新归拢现有轮次的父子层级（依然遵循最多 3 层约束）。
- `/outline clear` — 清空当前会话的目录记录。

### 服务条款（ToS）合规与账号安全保证

本插件严格构建于 Google Antigravity 官方公开的第一方扩展接口之上：

1. **零凭证读取与存储隔离**：绝不读取、提取或代理 `~/.gemini/antigravity` 下的任何 OAuth 令牌或内部日志；大纲元数据仅保存在独立的 `~/.gemini/plugin-data/outline-sidebar/` 目录。
2. **纯被动本地钩子**：`hooks.json` 仅监听公开的 `SessionStart` 与 `PostToolUse` 事件，读取标准 `stdin` 参数后毫秒级返回 `{}`（退出码恒为 `0`），**零外网请求、无后台隐藏模型调用、不使用 `Stop` 钩子强制续跑循环**。
3. **零外链沙箱视图**：侧栏 HTML 声明空网络白名单（`connectDomains: []`, `resourceDomains: []`），不加载任何外部 CDN 资源，仅通过标准 SEP-1865 `postMessage` 与宿主通信。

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
- **One-Way Quote to Composer**: Hover any node, conclusion, or open item and click `Quote` to attach its structured path anchor via `ui/update-model-context` (and copy to clipboard) without auto-submitting a chat turn.

### Installation & Multi-Tool Coexistence

Requires **Node.js 18+** and the Antigravity CLI (`agy`). Because the manifest lives at `.antigravity-plugin/plugin.json`, it coexists cleanly alongside `.claude-plugin/` in the same `MatsuriMW/outline-sidebar` repository:

```bash
# 1. Validate standalone directory (strict mode, zero warnings):
agy plugin validate --strict ./outline-sidebar

#    Or validate inside a multi-tool repo alongside .claude-plugin/:
agy plugin validate ./outline-sidebar

# 2. Install locally (syncs across Antigravity App, CLI, and IDE):
agy plugin install ./outline-sidebar

# 3. Verify installation:
agy plugin list
```

### Slash Commands

- `/outline` — Open or refresh the persistent Outline Sidebar tab (`aux_pane`) in Antigravity App (falls back to clean indented Markdown in Antigravity CLI).
- `/outline export [filepath]` — Export the topic hierarchy and settled conclusions to Markdown.
- `/outline regroup` — Re-cluster existing turns into clean top-level topics (respecting the 3-level cap).
- `/outline clear` — Clear the outline for the active conversation.

### Terms of Service (ToS) Compliance & Account Safety

Built strictly within Google Antigravity's official first-party customization boundaries:

1. **Zero Credential Access & Isolated Storage**: Never reads, scrapes, or proxies `antigravity-oauth-token` or any internal file under `~/.gemini/antigravity`. Session outline metadata lives exclusively in `~/.gemini/plugin-data/outline-sidebar/`.
2. **Passive, Local-Only Hooks**: `hooks.json` uses only documented `SessionStart` and `PostToolUse` handlers reading standard `stdin` JSON and exiting `0` with `{}`—making **zero network calls, zero hidden background LLM calls, and zero forced `Stop` continuation loops**.
3. **Strict CSP Sandboxed UI**: `scripts/ui/panel.html` loads zero external scripts or fonts (`connectDomains: []`, `resourceDomains: []`) and communicates solely through standard SEP-1865 JSON-RPC `postMessage`.
