# Outline Sidebar

简体中文 | [English](README.en.md)

[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-3b82f6.svg)](LICENSE)

> **同一仓库现役维护三端 Agent 侧边栏**：**Google Antigravity（`agy` `v1.4.2`）** · **OpenAI Codex Desktop（`codex` `v1.1.2`）** · **DeepSeek Harness（`dsh` `v1.8.2`）**。各端清单与钩子路径完全正交、开箱共存。*（原 **Claude Code** `v0.15.0` 版已停止维护，界面截图与完整文档归档于文末。）*

> **懒人安装（推荐）：** 直接跳到 [**一键复制 AI 安装提示词**](#30-一键复制让你的-ai-帮我装推荐)，粘贴给你正在用的 Antigravity / Codex / DeepSeek Harness，让 Agent 自动识别客户端并装好。

| 客户端平台 | 版本与入口清单 | 维护状态 | 定位亮点 | 跳转 |
|---|---|---|---|---|
| **Google Antigravity**（App / IDE / `agy`） | `v1.4.2` · `.antigravity-plugin/plugin.json` | **现役维护** | 官方 Sidecar 会话隔离、可拖动三档显微镜滑块、6 项 Harness 信号（压缩拉链 / 自适应水位 / Gate 冒泡 / 产物卡片 / Worktree 冲突 / 未读微点）、Swarm/子会话分支树、静默 Refine | [安装](#31-google-antigravityagy-v142) · [架构](#google-antigravityagy-v142) |
| **OpenAI Codex Desktop**（`codex`） | `v1.1.2` · `codex/.codex-plugin/plugin.json` + `codex/.mcp.json` | **现役维护** | MCP Apps `type: "thread"` 侧栏、零构建复用 AGY 前端、只读 `node:sqlite`/rollout 同步、精确上下文水位与压缩拉链、单会话选择器、静默 `codex exec --ephemeral` 精排 | [安装](#32-openai-codex-desktopcodex-v112) · [架构](#openai-codex-desktopcodex-v112) |
| **DeepSeek Harness**（`dsh` Web / Desktop / TUI） | `v1.8.2` · `package.json` + `cordis.patch.yml` | **现役维护** | 零构建 Cordis 原生右侧栏、可拖动三档显微镜滑块与大纲折展、6 项 Harness 信号（含精确水位与审批 Gate）、双击跳原文闪框、6 工具与 `/outline` | [安装](#33-deepseek-harnessdsh-v182) · [架构](#deepseek-harnessdsh-v182) |
| **Claude Code**（CLI & Desktop） | `v0.15.0` · `.claude-plugin/plugin.json` | **已停止维护 / 归档** | 6 大视图、证据验收关口、4 秒状态回传、终端中文输入法自动切换 | [Claude Code 归档](#claude-code-版已停止维护--历史归档) |

## 目录

- [1. 这个插件能解决什么问题？](#1-这个插件能解决什么问题)
  - [核心功能组件一览](#核心功能组件一览)
- [2. 怎么使用它？](#2-怎么使用它)
- [3. 安装说明](#3-安装说明)
- [平台专属特性与架构](#平台专属特性与架构)
  - [Google Antigravity（agy v1.4.2）](#google-antigravityagy-v142)
  - [OpenAI Codex Desktop（codex v1.1.2）](#openai-codex-desktopcodex-v112)
  - [DeepSeek Harness（dsh v1.8.2）](#deepseek-harnessdsh-v182)
- [本地开发与四端验证](#本地开发与四端验证)
- [Claude Code 版（已停止维护 / 历史归档）](#claude-code-版已停止维护--历史归档)
- [许可证](#许可证)

## 1. 这个插件能解决什么问题？

AI 时代，最珍贵的是人类完整的、不被切分的注意力（undivided attention）。

人在知识领域已经从农耕时代进入了自动化时代，坐上了大型连排拖拉机。活儿大多交给 AI 去干，人要做的是 review：判断它做得对不对、接下来往哪儿走。这时候人的注意力成了瓶颈，守住自己的注意力就成了关键。光有注意力还不够，还要有好的 harness 来帮你 review。

更严格地说，需要的是**装着问题的注意力**：脑子里同时持有整个问题的状态，知道什么算对、什么已经试过、哪里最可能出错。这个状态建起来要二三十分钟，毁掉只要三秒，重来的成本也不成线性关系。真正被切碎的是这种装载状态，并非时间。

和 AI 编程助手的一场长会话，就是最容易把这种状态切碎的地方。对话是一条只往下长的流，结论、要我拍板的事、交代出去的活、已经做完的事、技术细节全搅在一起。想找回刚才定了什么、还有什么在等我，只能往上翻，每翻一次都在消耗那份装载状态。没有好的 harness engineering，认知债务就会越积越重。

**Outline Sidebar** 在你每个会话的右侧常驻一份零维护成本的三层认知目录，共享同一套零依赖纯核心（`lib/outline-core.mjs` + `lib/status.mjs`），把长对话实时拆解为可扫视的结构脉络：

- **三层有界话题树 & 工作记忆折叠**：同话题轮次并列挂在首块下，换话题另起顶层块，嵌套严格上限 **3 层**（`MAX_DEPTH = 2`）；同层超 5 项自动折叠早期记录，固定/重要节点按时间序常显。
- **顶部 3 秒回魂卡 + 原地三透镜**：置顶锚定「当前话题 / 最新定论 / 待决或复验」，切走再回来 3 秒接回思路；在「全览 / 结论 / 待定」间原地过滤与搜索（未命中祖先降暗保留结构）。
- **8 种核心任务状态图标**：每行行首直接显示低饱和 SVG 状态图标（`Doing` 持续旋转、刚切换 2.5s 播一次性出场动效、`CANCELLED` 标题删除线），对齐客户端真实运行态（思考/工具执行中、中断暂停、出错、待确认/审批、依赖过期待复验、已完成），支持手动切换与「自动」重置；**无强制验收关口、不自动代发消息**。
- **零 Token 被动文件过期雷达**：静默记录文件改动与命令退出状态；已验证定论依赖的文件后续被改时亮起低饱和赭石色 `待复验`，测试重跑通过自动清除。
- **多代理分支 & 注意力刻度尺**：Subagent / Swarm 分支折叠挂在发起轮次下并可一键直达子会话；底部加高「注意力刻度尺」点击任意色块只对**那一条**单向逐层展开（绝不收缩），暖纸（`#faf9f6`）/ 暖石墨（`#171716`）双主题跟随宿主。

### 核心功能组件一览

> **三端同源**：以下组件实拍自 **Google Antigravity（`agy` `v1.4.2`）** 与 **OpenAI Codex Desktop（`codex` `v1.1.2`）** 共享的同一套零构建前端，**DeepSeek Harness（`dsh` `v1.8.2`）** 视觉与交互已全面对齐。

#### 一键 Refine · 重塑长对话任务状态的语义拓扑

点击右上角红框标出的第二个按钮 **Refine**，**能够重新归纳并准确归位长对话中任务的状态的语义拓扑**：后台静默把线性散落的长对话重新聚类为有界 3 层话题树、校准各任务节点状态与归属、同步更新顶部总标题，同时通过 `sourceTurns` 无损保留已置顶锚点、改动文件、命令验证证据与分支关系，**零污染主对话**。

<p align="center">
  <img src="docs/components/refine-semantic-topology.webp" alt="Outline Sidebar 实拍示例：右上角红框标出第二个 Refine 按钮，能够重新归纳并准确归位长对话中任务的状态的语义拓扑" width="380" />
</p>

#### 1. 顶部 3 秒回魂卡 · Gate 冒泡与三透镜筛选

切回长会话时不用往上翻：置顶回魂卡锚定「当前话题 / 最新定论 / 阻塞门或过期预警」，支线 `NEEDOK` / `ERRORED` 会主动冒泡提醒；配合原地三透镜（全览 / 结论 / 待定）、搜索框 `/` 与跨轮文件筛选条，快速缩小排查范围。

<p align="center">
  <img src="docs/components/resume-and-lenses.webp" alt="顶部 3 秒回魂卡、支线阻塞门冒泡、文件过期预警、顶栏 4 图标、三透镜与跨轮文件筛选条" width="820" />
</p>

#### 2. 三层有界话题树 · 柔化大纲折展与工作记忆折叠

对话按话题自动聚类为最多 3 层（`MAX_DEPTH = 2`），用柔和无边框 `▸` / `▾` / `•` 指示层级；已压缩话题带拉链标记与 `+N · ★` 折叠计数，**置顶（Pin）节点按时间序常显**；同层超过 5 轮自动折进「展开更早 N 轮同话题记录」，避免信息过载。

<p align="center">
  <img src="docs/components/topic-tree-folding.webp" alt="三层有界话题树、压缩话题折叠保留 Pin 子项、时间分隔线与工作记忆折叠" width="490" />
</p>

#### 3. 可拖动三档显微镜滑块（密度 1 / 2 / 3）

右下角滑块可点击或拖动，在「密度 1 · 仅展开进行中」「密度 2 · 中景摘要」「密度 3 · 近景全细节」三档间瞬时切换；默认打开密度 1 减少阅读噪音，需要核对证据或原始对话时拉到密度 3 即可。

<p align="center">
  <img src="docs/components/density-slider-modes.webp" alt="三档显微镜滑块对比：密度 1 仅展开进行中、密度 2 中景摘要、密度 3 近景全细节" width="840" />
</p>

#### 4. 8 种核心任务状态内联选择器 & 行内动作条

点击任意行首状态图标弹出分组状态选择器（`执行中` / `待我处理` / `已了结`，支持一键「自动」重置），`Shift+Click` 快捷流转；点击 `…` 或右键直接在节点下方展开行内动作条（状态 / 置顶 / 重要度 `0–3` / 单向引用 / 折叠），**不遮挡底部刻度尺，也不自动代发消息**。

<p align="center">
  <img src="docs/components/status-and-actionbar.webp" alt="任务状态内联选择器与行内动作条（置顶、重要度星级、单向引用）" width="820" />
</p>

#### 5. 被动文件过期雷达 · 方案产物卡与证据/原文抽屉

零 Token 记录每轮改动的文件与命令退出状态：后续轮次修改了已验证定论依赖的文件时，自动亮起低饱和赭石色 `⚠ ←#14` 过期标记并支持一键跳转溯源；密度 3 内嵌方案/产物卡片（`打开` 直达宿主）、通过/失败命令证据以及可展开的原始对话抽屉。

<p align="center">
  <img src="docs/components/evidence-stale-artifacts.webp" alt="被动文件过期雷达、方案与产物卡片、命令证据与展开的原始对话抽屉" width="510" />
</p>

#### 6. Swarm / 子代理分支 · Worktree 隔离、冲突检测与异步回报

子代理与 Swarm worker 折叠挂在发起轮次下（worker 侧顶部提供「返回主会话 ↗」栏），清晰标注 `⎇` 隔离 Worktree、模型简称与运行时长；后台回报亮起 `● 新回报` 微点，多分支并行改动同一文件时高亮提示 `⚡ 同改此文件` 冲突并支持直达子会话。

<p align="center">
  <img src="docs/components/swarm-worktree-wakeup.webp" alt="Swarm 子代理分支树、主会话返回栏、Worktree 隔离、异步新回报与同改此文件冲突检测" width="510" />
</p>

#### 7. 注意力刻度尺 · 压缩拉链、上下文水位与明暗双主题

整场会话浓缩成底部可横向滚动的一排色块，点击任意色块只对**那一条**单向逐层展开（绝不收缩）；支持原生上下文压缩拉链（点击浮层可一键汇总引用拉链前 Pin 锚点）、悬停预览与自适应上下文水位（压缩前显真实 `k` token，压缩后显估算 `%`），暖纸浅色 / 暖石墨深色自动跟随宿主。

<p align="center">
  <img src="docs/components/attention-ruler-zipper.webp" alt="注意力刻度尺暖纸浅色（压缩拉链浮层与自适应水位 87%）与暖石墨深色（悬停预览与精确 token 计数 64k）对比" width="640" />
</p>

## 2. 怎么使用它？

### 打开侧栏

- **Google Antigravity（`agy`）**：新对话首轮回复末尾会自动附一次 `[Outline](sidecar://outline-sidebar/outline_pane/)` 滑出右侧栏，也可输入 `/outline` 随时打开（建议右键 **Pin Tab** 常驻）。
- **OpenAI Codex Desktop（`codex`）**：在右侧面板打开 **Outline** 标签页（或在对话中输入 `/outline`）；若静态入口未自动携带当前 `threadId`，点击弹窗内的会话列表绑定当前线程（严格单会话隔离，绝不串台）。
- **DeepSeek Harness（`dsh`）**：在右侧栏打开 **Outline** 标签页，或输入 `/outline`（零 Token 直接返回当前视图 Markdown）。

### 日常交互速查（三端统一）

| 操作 | 效果 |
|---|---|
| **点击行首状态图标** / **`Shift+Click`** | 弹出 8 状态内联选择器（含「自动」重置） / 按 `Todo → Doing → Done → Todo` 快捷流转并持久化 |
| **单击标题行** / **双击标题行** | 折展子项或叶子摘要（折叠父节点显 `+N` / `↳ N`） / 查看原文详情抽屉（分支直达子会话；DSH 端优先滚动聊天区并触发 1.6s 高亮闪框） |
| **点击标题下小字文件行** | 展开改动文件与命令证据；点击具体文件可在宿主侧栏打开（AGY `toggleAuxPane` / Codex `openai/files/open` / DSH `openResource`） |
| **点击 `…` 或右键卡片** | 在节点下方展开行内动作条（状态 / 置顶 / 重要度 0–3 / 引用 / 折叠）；「引用」只写入上下文或草稿，**绝不自动发送** |
| **顶栏 4 个图标** | 刷新同步 · 静默 **Refine**（重新归纳并准确归位长对话中任务的状态的语义拓扑） · 复制当前视图 Markdown · 全部折展（三档显示密度改由右下角「显微镜滑块」拖动/点击切换） |
| **底部注意力刻度尺** | 默认滚至最右最新块，竖滚轮横向滚动；点击色块仅对**那一条**单向逐层展开（子节点 → 摘要 → 早期同级 → 证据 → 抽屉） |
| **键盘快捷键**（AGY & Codex） | `/` 聚焦搜索、`Esc` 关菜单或清搜索、`↑/↓` 沿可见节点移动、`Enter` 折展高亮节点（带 IME 防误触） |

### 统一斜杠命令

- `/outline`：打开/唤起当前会话右侧栏（DSH 端同步输出 Markdown 文本）。
- `/outline export [路径]`：按当前筛选导出 Markdown（支持 `all` / `conclusions` / `open`）。
- `/outline regroup`：按话题重新整理父子归属（仍受 3 层上限钳制）。
- `/outline clear`：清空当前会话目录（AGY / Codex 工具要求 `confirm: true`）。

## 3. 安装说明

### 3.0 一键复制，让你的 AI 帮我装（推荐）

点击下方代码块右上角的 **复制按钮**，直接粘贴到你的 Antigravity / Codex Desktop / DeepSeek Harness 对话框即可——Agent 会自动判断当前客户端并完成安装与校验。

```text
请帮我安装 Outline Sidebar 插件（仓库：https://github.com/MatsuriMW/outline-sidebar ，最新发布：https://github.com/MatsuriMW/outline-sidebar/releases/latest ）。

请严格按以下步骤操作：
1. 先识别你当前运行的客户端（Google Antigravity / OpenAI Codex Desktop / DeepSeek Harness）；如果无法确定，或者你想确认是否同时装多个客户端，先问我一次再继续。
2. 检查环境前置条件（Antigravity 需 Node.js 18+，Codex Desktop 需 Node.js 22+，DeepSeek Harness Web 需 Node.js 20+）。修改任何已有配置前先做好备份，不要删除或覆盖我已有的其他插件与数据。
3. 按对应客户端执行最简安装：
   - Google Antigravity：从 latest Release 下载 outline-sidebar-antigravity-*.zip（或 clone 仓库），解压后运行 agy plugin validate --strict ./outline-sidebar && agy plugin install ./outline-sidebar，再用 agy plugin list 确认已启用。
   - OpenAI Codex Desktop：clone 仓库到本地目录后运行 npm run sync:codex（会自动备份 ~/.codex/{config.toml,hooks.json} 并注册本地插件）。装完后问我是否需要额外运行 npm run sync:codex -- --install-hooks 来开启 /outline 自动绑定当前线程，并提醒我：如果之前装过旧版，请重启一次 Codex Desktop。
   - DeepSeek Harness：桌面端请从 latest Release 下载 dsh-plugin-outline-sidebar-*.tgz，引导我在「插件 → 添加插件」中填入 file:/<绝对路径>/dsh-plugin-outline-sidebar-*.tgz（如需更新已有 ~/.dsh/profiles/desktop/package.json，先备份再改）并提醒我重启桌面端以重载后端；Web 端请 clone 仓库后运行 dsh plugin --profile web add link:./outline-sidebar。
4. 完成后告诉我安装结果、实际版本号，以及怎么打开右侧栏 Outline（例如发送 /outline 或在右侧栏打开 Outline）。
```

> **手动下载：** **Antigravity（`v1.4.2` ZIP）** [`outline-sidebar-antigravity-v1.4.2.zip`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.4.2.zip) · **Codex Desktop（`v1.1.2` ZIP）** [`outline-sidebar-codex-v1.1.2.zip`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-codex-v1.1.2.zip) · **DeepSeek Harness（`v1.8.2` TGZ）** [`dsh-plugin-outline-sidebar-1.8.2.tgz`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/dsh-plugin-outline-sidebar-1.8.2.tgz) · [全部版本与 SHA-256](https://github.com/MatsuriMW/outline-sidebar/releases/tag/v1.4.2)

### 3.1 Google Antigravity（`agy` `v1.4.2`）

需 **Node.js 18+** 与 `agy` CLI（下载后解压校验并安装）：

```bash
curl -fLO https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.4.2.zip
unzip -o outline-sidebar-antigravity-v1.4.2.zip
agy plugin validate --strict ./outline-sidebar && agy plugin install ./outline-sidebar
```

<details>
<summary>从 Git 源码安装</summary>

Antigravity 会优先读取 `.antigravity-plugin/plugin.json` 并自动忽略其他工具清单：

```bash
git clone https://github.com/MatsuriMW/outline-sidebar.git
agy plugin validate ./outline-sidebar && agy plugin install ./outline-sidebar
```

</details>

### 3.2 OpenAI Codex Desktop（`codex` `v1.1.2`）

需 **Node.js 22+** 与 `codex` CLI。一键同步安装（自动备份 `~/.codex/{config.toml,hooks.json}`）：

```bash
git clone https://github.com/MatsuriMW/outline-sidebar.git
cd outline-sidebar && npm run sync:codex
```

<details>
<summary>可选：独立压缩包与 /outline 自动绑定钩子</summary>

- 独立压缩包：[`outline-sidebar-codex-v1.1.2.zip`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-codex-v1.1.2.zip)（解压至 `~/.codex/local-marketplaces/outline-sidebar/plugins/outline-sidebar`）。
- 可选写入 `~/.codex/hooks.json` 的 `SessionStart` 钩子，让 `/outline` 自动绑定当前 `threadId`（首次安装后请在 Codex Settings > Hooks 批准一次）：

```bash
npm run sync:codex -- --install-hooks
```

</details>

### 3.3 DeepSeek Harness（`dsh` `v1.8.2`）

- **桌面端（Desktop）**：下载 [`dsh-plugin-outline-sidebar-1.8.2.tgz`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/dsh-plugin-outline-sidebar-1.8.2.tgz)，在「插件 → 添加插件」填入 `file:/绝对路径/dsh-plugin-outline-sidebar-1.8.2.tgz`，安装启用后重启桌面端即可在右侧栏打开 **Outline**。

<details>
<summary>Web 端与源码联调挂载</summary>

Web 端（需 Node.js 20+，推荐 22.19+）：

```bash
git clone https://github.com/MatsuriMW/outline-sidebar.git
dsh plugin --profile web add link:./outline-sidebar
dsh web
```

开发期快速挂载可用 `pnpm dsh web --patch /abs/path/to/outline-sidebar/cordis.patch.yml`（避免与 `dsh plugin add` 重复写入同 ID）。

</details>

## 平台专属特性与架构

### Google Antigravity（`agy` `v1.4.2`）

运行在官方 Sidecar（`sidecars/outline_pane/`）中的会话隔离认知目录，绑定 `window.sidecar.conversationId`（绝不回退到全局 `latest` 会话）。

- **零延迟自动同步与自动弹出**：打开会话即从本地 `transcript.jsonl` 自动水合目录，自适应退避轮询（`3s → 8s → 20s`，失焦暂停），默认密度 1 仅展开进行中块（支持右下角可拖动/点击三档显微镜滑块）；首轮回复附 `[Outline](sidecar://outline-sidebar/outline_pane/)` 自动打开面板。
- **Swarm 与子会话折叠分支树**：`invoke_subagent` 与 Swarm worker（含二级帮手）以折叠分支挂在发起轮次下，显示模型简称，支持一键 `toggleConversation` 直达子会话；worker 会话顶部显示主会话返回栏。
- **轮次详情抽屉（Turn Detail Drawer）**：双击普通轮次或合成大标题展开内嵌详情抽屉（完整提问/回复、待决项、可点击 `toggleAuxPane` 打开的文件与命令证据）并复制首句定位片段（双击分支直达子会话）。
- **后端静默轻量模型 Refine**：点击「精细化」在后台静默调用本地 `agy` CLI（`Gemini Hydrogen (Low)`），聚类为 3 层话题树并更新短标题，**零污染主对话**；通过 `sourceTurns` 精确保留证据、固定、手动状态与分支归属。
- **6 项 Agent Harness 信号与可拖动三档显微镜滑块**：统一集成 `lib/harness-signals.mjs` 与 `lib/density-model.mjs`——支持原生 `CHECKPOINT` 压缩拉链与 Pin 汇总引用浮层、自适应上下文水位（压缩前仅展示真实 token 数，压缩后按阈值估算 `%`）、人机阻塞门冒泡（`ask_question` / `RequestFeedback` / `ERROR_MESSAGE`）、方案/交付产物卡片、Worktree 隔离与 `同改此文件` 冲突检测、异步唤醒未读微点，以及右下角可拖动/点击的三档显微镜滑块与柔和暖灰无边框大纲 `▸`/`▾`/`•` 折展（密度 3 合入原始对话区）。
- **合规与账号安全**：绝不读取或代理 `antigravity-oauth-token` 与内部数据库；数据仅保存在 `~/.gemini/plugin-data/outline-sidebar/`（保留最近 100 会话）；`hooks.json` 仅监听 `SessionStart` 与 `PostToolUse` 并以 `{}` 退出码 `0` 返回；Sidecar 仅监听 `127.0.0.1`、校验 `X-Sidecar-Token`、UI 零外链。
- **静默升级提醒（三端通用）**：后端每 12 小时通过 GitHub Releases API + `ETag` 后台检查一次各自平台独立版本号（不阻塞面板、不发送用户数据、钩子依然零外网）；发现新版时在顶部显示可忽略细条，支持一键复制 AI 升级指令或跳转发布页；设环境变量 `OUTLINE_UPDATE_CHECK=0` 可完全关闭。

### OpenAI Codex Desktop（`codex` `v1.1.2`）

面向 **Codex Desktop** 的原生 MCP Apps 右侧栏插件（`codex/`），通过轻量垫片 `codex/mcp-app-shim.js` **零构建复用** `sidecars/outline_pane/*` 同一套前端界面，实现与 AGY 像素级一致的交互体验。

- **MCP Apps `type: "thread"` 侧栏 + 严格单会话隔离**：提供 UI 资源 `ui://outline-sidebar/panel-v1` 与静态入口 `outline_panel`；未携带 `threadId` 时主动弹出最近线程选择器供手动绑定，**严禁回退到全局 `latest` 会话**；标题栏可随时点击切换绑定线程。
- **只读 `node:sqlite` + rollout 双源同步**：通过 Node 内置 `node:sqlite`（`DatabaseSync` `readOnly: true`）只读 `~/.codex/{state_5.sqlite,thread_history_1.sqlite}`（缺失时回落 `sessions/**/rollout-*.jsonl`），使用 JSON1 投影剔除大体积命令输出/diff，降低 IO 与内存开销。
- **原生状态映射与子代理分支**：解析 `thread_turns` 状态（`inProgress→DOING`、`interrupted→PAUSED`、`failed→ERRORED`）与 `collabAgentToolCall` / `thread_spawn_edges`，将子代理挂载至对应发起轮次，支持 `codex://threads/<id>` 一键跳转及 `openai/files/open` 打开文件。
- **静默 `codex exec --ephemeral` 精排**：点击「精细化」在后台静默运行只读 ephemeral `codex exec`（`gpt-6-luna`，`--output-schema` 严格校验 JSON），零落盘、零污染主对话、失败零破坏。
- **可选用户级钩子与 11 个 MCP 工具**：由于 Codex 已移除 `plugin_hooks`，通过 `npm run sync:codex -- --install-hooks` 可选追加 `~/.codex/hooks.json` 的 `SessionStart` 钩子（保留已有其他钩子不动）注入 `session_id`；暴露 `outline_panel` / `outline_open`、3 个 app-only 数据工具及 6 个模型工具。
- **本地隔离与隐私**：数据仅保存在 `~/.codex/plugin-data/outline-sidebar/`（保留最近 100 会话），零外链、零凭证读取。

### DeepSeek Harness（`dsh` `v1.8.2`）

面向 **DeepSeek Harness（`dsh`）**（Cordis 4）开发的原生右侧栏扩展（包名 `dsh-plugin-outline-sidebar`），**零构建步骤、零外部运行时依赖**，全面对齐 AGY `v1.4.2` 与 Codex `v1.1.2` 视觉交互体验。

- **原生右侧停靠栏与 ModuleLoader 契约**：通过 `ctx.sidebarRightTabs` + `sidebar.right.pane.tab` 注册按会话隔离的 `Outline` 标签页（支持分栏/调宽/浮窗/全屏，外包 React `ErrorBoundary`）；`client.js` 仅请求平台保证的 `react` seed。
- **自动同步 + 退避轮询 + 本地缓存**：挂载即自动同步 `GET /outline?sync=1`（默认密度 1 仅展开进行中块），结合事件驱动即时刷新与 `3s → 8s → 20s` `since` 退避轮询，叠加 5 分钟 `localStorage` 缓存实现秒开首帧。
- **对齐 AGY 的柔化无边框视觉、可拖动三档显微镜滑块与证据内嵌**：右下角提供可拖动/点击的三档显微镜滑块一键切换密度 1/2/3（默认密度 1 仅展开进行中块；密度 3 内嵌展开完整证据框与原始对话区），移除旧顶部密度按钮；监听 `tools/result` 自动追踪文件改动过期、测试复验、方案产物、Worktree 并行 `同改此文件` 冲突与后台未读唤醒微点。
- **无损 `sourceTurns` 精细化 & 零破坏保护**：调用当前会话模型执行 3 层话题聚类（单轮裁切与 `48000` 字符窗口保护），失败或空输出绝不清空既有目录；成功时按 `sourceTurns` 精确保留证据、固定、重要度与手动状态。
- **双击跳原文闪框 & 单向 Lexical 引用**：双击标题行直接在聊天区滚动定位原文并触发 1.6s 赭石色高亮闪框（未命中时回退抽屉/复制片段）；「引用」优先调用 DSH `0.3.x` Lexical 草稿 API（降级 `contenteditable` / `<textarea>`）并复制剪贴板，绝不自动发送。
- **6 个模型工具与直达 `/outline`**：`outline_record_turn`、`outline_get`、`outline_export`、`outline_regroup`、`outline_refine_apply`、`outline_clear`（均兼容 DSH `0.3.0-rc.3+` 显式 `additionalProperties` Schema 校验），以及零 Token 同步返回的 `/outline` 命令。

<details>
<summary>查看 <code>outline_regroup</code> JSON 示例</summary>

```json
[{"id":"t12","parentId":"t14"},{"id":"t13","parentId":"t14"}]
```

`parentId: null` 可将挂错的子块提为顶格母块。

</details>

## 本地开发与四端验证

| 目录 / 文件 | 职责 |
|---|---|
| `lib/{fs-utils,evidence,status,turn-builder,parsers/*,transcript-parser,branch-utils,refine-core,outline-core,session-store,mcp-transport}.mjs` | 共享零依赖纯核心（树上限、过期雷达、8 状态模型、多端解析、分支工具、精排 Schema、会话存储与 MCP 传输） |
| `sidecars/outline_pane/` · `scripts/` · `.antigravity-plugin/` | Google Antigravity（`agy`）Sidecar 面板（Codex 同享前端）、MCP 与被动钩子 |
| `codex/` | OpenAI Codex Desktop（`codex`）MCP Apps 垫片、只读 SQLite 同步、子代理发现与静默精排 |
| `index.js` · `client.js` · `lib/dsh-sync.mjs` · `lib/store.js` · `locale/` | DeepSeek Harness（`dsh`）Host 服务、自动同步、React 右侧栏与本地化 |
| `.claude-plugin/` · `hooks/` · `fonts/` · `tools/` · `tests/` | Claude Code 遗留归档（只读保留） |

在仓库根目录常用验证与同步命令：

```bash
npm run verify       # 四端一体化校验（Part A–D，含 8 状态、单会话隔离、Schema 与 MCP Apps）
npm run sync:agy     # 同步 Antigravity 运行态
npm run sync:codex   # 同步 Codex Desktop 本地 marketplace 与插件缓存
```

## Claude Code 版（已停止维护 / 历史归档）

> **维护说明**：Claude Code 版（`v0.15.0`）已冻结归档、停止维护，不再开发新功能。相比现役轻量化的 AGY / Codex / DSH 版，它包含完整的**双向验收关口、停手 4 秒自动回传消息与 macOS 终端中文输入法自动切换**。

**安装命令（历史留存）：**

```text
/plugin install outline-sidebar --marketplace MatsuriMW/outline-sidebar
```

![Claude Code 桌面版五大视图一览：需要我做的、问题与结论、我让它做的、它已做的、技术信息](docs/views-showcase.png)

*上图自左至右为 Claude Code 桌面版实拍的 5 个代表视图（1 需要我做的 · 2 问题与结论 · 3 我让它做的 · 4 它已做的 · 6 技术信息）；现役 AGY / Codex / DSH 版在此视觉语言上进一步收敛为更轻量的三层认知目录。*

<details>
<summary>展开：Harness 机制、终端与中文输入法优化</summary>

### 它在 harness 里做什么

它在 harness 里实际承担两个角色：

1. **可观测性**：结论、要我拍板的事、交代出去的活、它做完的事，分开显示。不用在一条流里往上翻。这直接对着人的瓶颈：review 时的注意力。
2. **结构化的反馈回路**：在侧栏改的状态会变成结构化信息，在你发下一条消息时传回给 Claude。比如把「确认仓库是否公开」标成 Done，Claude 收到的是一条明确的状态变更，用不着再读一段话去猜。人的判断用固定格式回到 Agent 的上下文，这是比较硬的 harness 设计，比在聊天里说一句可靠。

围绕这两个角色，又加了几样东西，让 review 看的是证据而不只是 AI 写的摘要，让验收的结论能推动下一步：

- **「做了」挂证据**：每一轮里改了哪些文件、跑了哪些命令、命令成没成、输出的最后一行，都直接从工具调用里记下来，不经过模型。总结时，模型把每条「做了」分成动作（改了、加了、建了什么）和结果（说某件事现在成立：测试通过、页面能打开、已经上线），再从这些记录里挑出能证明它的那几条。动作挑不出记录就标「无证据」；结果必须挂一条跑成功的命令，光改文件不算，挂不上就标「未验证」。命令没报错只说明动作做完了，不说明结论成立。
- **结果会过期**：验证过的结果记下它依赖的文件（同一轮里、验证命令之前改过的那些）。后面哪一轮又改了其中任何一个，它就标成「待复验」，之前那次验证不再算数。这一步只比对文件名，不经过模型；同一轮里没改文件就验证的（比如只查了线上页面），判断不了过没过期，不标。
- **验收关口**：状态是 ToReview 的块，要改成 Done，得先展开详情看过证据。没看过就按 S，这一下只会替你展开证据、不改状态，看完再按一次才算通过。通过时会告诉 Claude「用户看过证据后验收」，哪几条动作没有证据、哪几条结果没验证或要复验，也一并说出来。
- **验收没通过，Claude 接着回应**：⇧ 加首字母直接标成对应的状态，B 在它们之间从轻到重循环。待验收的块被标成这些状态，或者在 ⏎ 菜单里打回 Doing，停手 4 秒后（留时间换到想要的状态）mod 会替你发一条消息，按最终状态告诉 Claude 怎么接：

  | 键 | 状态 | Claude 怎么接 |
  |---|---|---|
  | ⇧R | Rework（要改） | 方向对、细节要改：先复述要改哪几处，你确认了再动手，改完再交给你验收 |
  | ⇧U | Unclear?（没看懂） | 先不改代码，拿这一轮的改动和命令结果解释清楚：做了什么、为什么、怎么验证的 |
  | ⇧F | Failed | 对照改动和命令结果找原因：原因清楚就返工，改完再交给你验收；拿不准就先追问你 |
  | ⇧S | Suspended | 不再动它，记下做到哪、还差什么，方便以后接上 |
  | ⇧C | Cancelled | 停下；已经改了文件就列出来，问你要不要撤回 |
  | ⏎ 菜单 | Doing（打回） | 说清还差什么，接着做完 |

  4 秒内改回 Done 就不发。Claude 问你的问题（「要我接着加吗？」这类）也一样：在「需要我做的」里按 Y 或 N，停手 4 秒后作为回答发过去，它照着接着做；交给你自己做的事（「重开终端看效果」这类）答 Y / N 不单独发，等你下一条消息一起带过去。Errored 和 Hit Limit! 不在这里：它们是 Agent 那边报给你的，不用你告诉它。一轮因 API 出错结束，mod 直接标成 Errored；出错时的回答里提到用量上限（rate limit、usage limit、额度这类字），就标成 Hit Limit!。这一步看的是字，引擎在这里不给错误种类。

  一次打回好几件时，消息里还会让 Claude 把互不相干、不改同一批文件的几件交给子代理并行做，碰同一批文件的按顺序来；子代理在大纲里显示成那一轮下面的子块。
- **按条自动了结**：你在后面的消息里说「重开过了」「就这么定」，总结时会把对应的那一条「需要我做的」直接标 Done；Claude 说它替你办了、或者判断不用你做了的，只改成 ToReview，等你看一眼，不让 AI 自己说了算。按条判断，一块里只了结了一条，就只改那一条。自动改的前面带「[自动]」，你一改状态就消失。
- **指标**：6 号视图「技术信息」底部，按本次会话和所有会话各算一遍：动作有记录（「做了」里的动作有工具记录的比例）、结果有验证（「做了」里的结果有跑成功的命令验证的比例）、待复验的结果条数、验收拦下率（验收时没让通过的比例）、返工率（标了 Done 又被重新打开的比例）、手动纠正过层级的块数。用来看这套 harness 到底有没有拦下东西、AI 说的结果有多少真的验证过。

被打断以后，最快把注意力装回来的办法是看 3 号视图「我让它做的」：我当时原话怎么说的、它做成了几件、有几件有证据、结果验证了几条、有几条待复验、还有几件在等我、结论是什么，一屏扫完。

它不管的也写清楚：它不约束 Agent，护栏、权限、测试这些控制层不归它管；它主要看单场会话，跨会话只有 `/agenda` 汇总还没办完的事。

### 为终端和中文输入法做的优化

主要优化的是 Claude Code 的**终端版**：键盘操作、图标字体、中文排版都是照终端调的。桌面版用原生按钮和 SVG 图标（上面的截图就是桌面版）：按层级缩进，状态图标在标题前面、标题对齐，状态名放在标题下面一行打头；当前视图是实心按钮；光标所在行有底色，鼠标停住的那一行底色浅一些；不画箭头和圆点，整行都能点，单击折起子块，双击看详情；不常用的操作收在「更多操作」下拉框里。VS Code 里也能用，没专门调过。

终端里，键盘快捷键碰上中文输入法很麻烦：J/K、T、S 这些字母键会先被输入法拿去组字，到不了侧栏，按下去只会弹出候选框。国内用户基本都开着拼音或鼠须管，所以这里专门处理了几件事：

- **点进侧栏自动切英文**：点侧栏任何地方（大纲树、视图栏、工具栏）都会把输入法切到英文键盘；回到对话框敲第一个键时切回你原来的输入法，这个键只用来切换，不会打进对话框。用的是 macOS 的输入源接口，不管原来开的是系统拼音还是鼠须管（Rime）这类第三方输入法，都是直接切到 U.S. 键盘
- **不切也能用**：方向键、回车、空格、数字、⌫ 不经过输入法，只用这几个键也能做完所有操作（移动、折叠、⏎ 菜单里改状态、聚焦、导出）
- **中文按格子宽度折行**：中文占两格，可以在任何字之间断开；英文单词不拆。窄侧栏里也不会把一行字挤乱
- **图标用自制字体**：状态和字段图标打包成两个字体，放在 Unicode 补充私用区 B，不和中文字体抢码位；图标按文字中心对齐过，和后面的字在同一条水平线上
- **避开终端自己的快捷键**：展开层级用 ⇧1 / ⇧2 / ⇧3。Tern、iTerm 这类终端默认拿 ⌥ 加数字切标签页，按键到不了 Claude Code

</details>

<details>
<summary>展开：完整用法、6 大视图、快捷键、折展与 20 状态表</summary>

### 用法

#### 推荐用法：以 1 号视图为主界面

平时把侧栏停在 **1 号视图「需要我做的」**（按 `1`，或者 `/outline me` 直接打开到这里）。

人在这套协作里的瓶颈是 review 的注意力，1 号视图就是所有在等你的事排成的一个队列：
- Claude 做完、等你验收的块（ToReview）；
- 它问你的问题，比如「要我接着加吗？」；
- 交给你自己去做的事，比如「重开终端看效果」；
- 它卡住了要你处理的（Errored、NeedOK?、Waiting）。

你不用读整条对话流，盯着这个队列，一条一条清掉就行。下面「回复与验收」那一组按键，都是照这个视图设计的。

一次典型的来回：

1. Claude 做完一轮，1 号视图里冒出新的待验收块，和几条要你回答或去做的事。
2. **待验收的块**：按空格（桌面版双击这一行）展开，看「做了」下面挂的证据。行，就按 `D` 或 `Y` 通过；不行，按 `⇧R` 要改、`⇧U` 没看懂、`⇧F` 没做成（也可以按 `B` 从轻到重换）。停手 4 秒后，mod 替你发消息，Claude 接着返工、解释或追问。
3. **问你的问题**：按 `Y` 或 `N`，停手 4 秒后作为回答发过去，Claude 照着接着做。
4. **交给你做的事**：做完按 `D`（或 `Y`）。不单独发，等你下一条消息时一起告诉 Claude。
5. 清完了，队列就空了。了结的事会自动折起来，不用你手动收拾。想看还没了结的全貌，按 `O` 切到「去掉 Done」这一档；被打断后回来，先看 3 号视图「我让它做的」，把当时在干什么装回脑子里。

#### 命令

- `/outline [视图]`：打开大纲面板，可以直接打开到某个视图。视图有 me、conclusions、asks、done、all、tech
- `/outline export [视图] [file]`：把视图复制成 Markdown；带 `file` 就改成存到工作目录的 `outline-export.md`
- `/agenda`：所有会话里需要我做、还没办完的事

#### 视图（数字键）

| 键 | 视图 | 看什么 |
|---|---|---|
| `1` | 需要我做的 | **推荐的主界面**。等你验收的块、问你的问题、交给你做的事、卡住要你处理的；每一条可以单独改状态 |
| `2` | 问题与结论 | 我问过的问题（写成问句）和它的结论，以及每一轮定下来的结论 |
| `3` | 我让它做的 | 我交代的每件事：原话、做成几件、有几件有证据、结果验证了几条、还有几件等我、结论。被打断后回来先看这里 |
| `4` | 它已做的 | 每条「做了」和挂在下面的证据 |
| `5` | 全部 | 整棵大纲 |
| `6` | 技术信息 | 用量、缓存命中率、耗时、模型、技能、MCP、子代理；底部是验收指标 |

数字键的顺序可以在 `/config` 的 `views` 字段里改。视图栏最多摆 5 个：视图多于 5 个时只摆前 4 个，其余收进「…」，点它全摆出来，挑了一个就收起；正看着的视图收在里面时，它的名字露在「…」上。数字键照样切得到每个视图，常用的排在前 4 个就行。

#### 回复与验收

先点一下大纲树，键盘就交给侧栏了。这一组在 1 号视图里最常用。

| 键 | 作用 |
|---|---|
| 空格 | 展开 / 收起详情，看「做了」下面的证据（桌面版双击这一行）。待验收的块展开过，就算看过证据了 |
| `D` | Done：做完了 / 验收通过。待验收的块要先看过证据，没看过时第一下只替你展开 |
| `Y` | Yes：回答「是」。在待验收的块上就是验收通过，和 `D` 一样 |
| `N` | No：回答「否」 |
| `A` | 回复：光标这一行还没了结（待验收的块、问你的问题、交给你做的事……），工具栏下面露出回复框，写好回车，连同回的是哪一件一起发给 Claude；空着回车就是不回了。已经了结的不弹框。点树时切成英文键盘的，会切回原来的输入法，好打中文。回车菜单里也有「回复」 |
| `-` | Skip：跳过这件事，不做也不用 Claude 管。不发消息，算已了结（桌面版走回车菜单） |
| `⇧R` | Rework：方向对、细节要改。Claude 先复述要改哪几处，你确认了再动手 |
| `⇧U` | Unclear?：没看懂它做了什么。Claude 先不改代码，拿证据解释清楚 |
| `⇧F` | Failed：没做成。Claude 对照证据找原因返工，拿不准就追问你 |
| `⇧S` | Suspended：先搁置。Claude 不再动它，记下做到哪了 |
| `⇧C` | Cancelled：不做了。改过的文件列出来，问你要不要撤回 |
| `B` | 在上面五个之间从轻到重循环：Rework → Unclear? → Failed → Suspended → Cancelled |
| `S` | 正常流转：Todo → Doing → Done → Todo。在待验收的块上按就是通过；要打回接着做，在 `⏎` 菜单里选 Doing |

哪些会马上发给 Claude：
- **马上发**（停手 4 秒后，留时间换到想要的状态）：待验收的块标成不通过或打回 Doing；问你的问题答了 Yes / No。一次打回好几件时，还会让 Claude 把互不相干的交给子代理并行做。
- **等下一条消息一起带过去**：Done、验收通过、交给你做的事答了 Y / N。不为一句「好」单独跑一轮。

`⇧` 加字母只在终端的树里能用（桌面版的按钮不分大小写），桌面版用「更多操作」里的「负面状态」。

#### 多选、搜索、一键收尾

| 键 | 作用 |
|---|---|
| `⇧↓` / `⇧↑` | 多选：从光标所在行往下 / 往上拉出一段，树顶上写着选了几行。这时按上面任何改状态的键（`D` `Y` `N` `-` `S` `B` `⇧R`…，或 `⏎` 菜单里选状态），选中的每一行一起改；只当上下文露出来的灰色祖先不算。不按 `⇧` 直接 ↑↓、点一下、换视图，选区就没了 |
| `⌘G` | 归组：选中的块（没多选就是光标这一块）挂到一个新块下面，新块落在第一块的位置。接着工具栏下面露出标题框：自己写好回车，或者空着回车让 Haiku 照这几块的标题和结论起一个。新块是个普通块，能改状态、折叠、聚焦；有没了结的块时是 Todo，都了结了是 Done。归组不受 3 层的限制，挪过的块算手动改过层级，`M` 不再动。终端把 ⌘ 报给程序时才收得到（⌥G 在 Option 当 Meta 的终端里也行）；收不到就点工具栏的「归组」或 `⏎` 菜单 |
| `⌘⇧G` | 解散组：光标所在的组删掉，组下面的块提回组那一层。`⏎` 菜单里还有「改组标题」 |
| `Q` 或 `/` | 搜索：工具栏下面露出搜索框，边打边过滤。标题、原话、做了、结论、问题、「需要我做」里含这个词的块露出来，祖先留着当上下文，和视图过滤叠在一起。点树时切成英文键盘的，打开搜索时会切回原来的输入法，好打中文。清空后回车收起 |

**长期没动的提示**：还开着的块（待验收的除外）隔了 10 轮以上、你也没手动改过它的状态，这样的块攒到 5 块，工具栏下面会出一行提示，「全部 Done」一键标完，「不用」就不再为这几块提示。一起改的状态照样在下一条消息里告诉 Claude。待验收的不算进来，因为它们要你看过证据才能 Done。

终端里 Esc 是 Claude Code 自己的键，到不了侧栏，所以取消多选靠直接 ↑↓。桌面版按着 `⇧` 点一行，从光标拉到这一行多选，选中的行带底色；工具栏的「归组」、「更多操作」里的「解散组」「改组标题」都能用，不按 `⇧` 点一行就取消。

#### 移动与折叠

**自动折叠**：一棵子树里的事都了结了（Done、Cancelled，或者答过 Yes / No），就自动折成一行，只留最上面那块的标题，让还没了结的事露在前面。
- 光标在这棵子树里的时候不折；光标离开后**等 3 秒**再折，给你个缓冲，这期间回来就不折。所以刚把最后一件标成 Done，眼前的东西不会突然消失。
- 用 `→` 或 `E` 手动打开过的块，不再自动折；`O` 切到「全部展开」、`⇧1/2/3` 指定层数时，也按你的指令来。
- 只在「需要我做的」「我让它做的」「全部」这三个看当前进度的视图里生效。「问题与结论」「它已做的」「技术信息」本来就是看做完的事，不折；导出也不受影响。

**折成「…」**：大纲上半截连着 3 块以上整棵都了结的顶层块，整串折成一行「▸ … 已了结 N 块（→ 展开）」。最新那块总留着；光标所在、手动打开过的块会把这一串断开。光标停在这一行按 `→`、空格、⏎ 里的「详情」，或者点一下，就展开，光标落在这一串的第一块；展开过的这次会话里不再折回去。视图和上面的自动折叠一样，搜索、聚焦时不折，`O` 切到「全部展开」也会展开。

**一层最多 5 个**：人一次盯得住的块大约 5 个，所以同一层（顶层的话题，一块下面的子块和「需要我做」的条目）超过 5 个时，只留最新的 4 个，前面的折进一行「▸ … 还有 N 项（→ 展开）」；折进去的里面有在等你的，会写成「还有 N 项，k 件等你」。光标所在的、正在跑的那块照留。展开的办法和上面一样，展开过的这一层，这次会话里整层摆出来。一块下面的「做了」也一样，超过 5 条只摆前 4 条和「另有 N 条」，展开详情看全部。想一次看全：`O` 切到「全部展开」，或者搜索，都不折；导出也不受影响。

**桌面版点整行**：桌面版不画箭头和圆点，整行（图标、标题、字段）都能点。单击有子块的块，折起子块，再单击展开；双击打开详情，再双击收起。终端照旧用 `←` / `→` 折叠、空格看详情。

**刻度尺**：分隔线下面、大纲上面那一排小竖条，整场会话一轮一格，从左到右按先后排。颜色跟那一轮的状态走；高低看要不要你管：了结的最矮，还开着的高一点，在等你的更高，光标所在那一轮顶满。所以大纲再长，一眼也看得出会话有多长、等你的事堆在哪、你现在在哪一段。点一格，光标就跳到那一轮；它在当前视图里看不到（被视图过滤、搜索、聚焦、折叠、「去掉 Done」藏起来了），会把这些清掉，还看不到就换到「全部」。刻度尺永远只占一行，右边总留一截空：轮数少时每格放宽（最多 3 列），轮数多了一轮一列，再多就几轮并一格，挑最要紧的那轮代表。正在跑的那一轮跑完时，它那一格闪两下就停，告诉你轮到你了。桌面版鼠标扫过时，那一格连同左右邻居像 Dock 一样鼓起来，下面一行显示那一轮的标题；终端只画一排，不跟着鼠标动。

**打开视图时光标在哪**：光标默认停在最新一行，也就是正在做的事。光标在最新一行时，打开大纲或者切到别的视图，光标落在那个视图的最新一行，并且放在窗口中间（下面空出半屏，留给接下来的进展）；一按方向键或滚轮就照常滚动。你自己把光标挪到别处以后再切视图，保留切走时的样子：那一块在新视图里有，光标就还在它上面。

| 键 | 作用 |
|---|---|
| `J` / `K` | 光标下移 / 上移（↓ / ↑ 也行） |
| 滚轮 | 大纲比面板长时，一格翻 3 行。滚过以后窗口停在翻到的地方，光标一动再拉回光标所在的块。窗口按行截，「↑ n 行」「↓ n 行」是上下还有几行 |
| `T` | 在子块上按：折起它的母块，光标跳到母块；再按继续往上折一层。顶层块上按：开合它自己的子块 |
| `E` | 和 T 反过来：展开光标所在块的子块，光标跳到第一个子块；再按继续往下一层 |
| `←` / `→` | 折叠 / 展开光标所在块的子块（`Ctrl+↑` / `Ctrl+↓` 也行） |
| `⇧1` `⇧2` `⇧3` | 整棵大纲展开到第 1 / 2 / 3 层，更深的折起来（没被终端占用的话，⌥1 / ⌥2 / ⌥3 也行） |
| `O` | 层级循环：只看顶层 → 全部标题 → 全部展开 → 去掉 Done。「去掉 Done」把已了结的都藏起来（Done、Cancelled、Skip，以及答过 Yes / No 的），块和「需要我做」的条目都算；藏起来的块下面还有没了结的子块时，它变暗留着当上下文 |
| `Z` | 聚焦：只看光标所在的这一块和它的子块；再按退出 |
| `L` / `H` | 缩进 / 反缩进：把这一块挂到上一块下面，或者提回上一层（⌥→ / ⌥← 也行）。手动改过的层级，AI 不会再动 |
| `M` | 重新排版：把整份大纲交给模型按话题重新分组，同一话题接着做的几轮并列，最多 3 层；手动改过层级的块不动。排完到你发下一条消息之前，再按 `M` 撤销 |

#### 其他

| 键 | 作用 |
|---|---|
| `P` | 刷新进度：正在跑的一轮，让模型写一句做到哪了 |
| `R` | 回顾：用大纲生成一段这场会话的回顾 |
| `G` | 跳到原文：对话滚到光标这一行的出处。块跳到你那条消息；「需要我做」的一条跳到那一轮 Claude 的回答，看不懂它要你做什么时回去看上下文 |
| `]` / `[` | 按大纲层级翻原文：光标挪到下一个 / 上一个同级的块，对话跟着跳过去；这一层走完就到上一层的下一块。先 `⇧1` 只留顶层，就能一个话题一个话题地翻完整场长对话 |
| `X` | 导出：把当前视图复制成 Markdown |
| `I` | 图例：显示所有状态和字段图标的意思 |
| `⏎` | 弹出菜单，里面有改状态、聚焦、导出等全部操作，只用方向键和回车就能做完 |
| `⌘/` 或 `Ctrl+/` | 和 S 一样切状态 |

- 键盘分两层：先在视图栏用数字或 ←→ 选视图，⏎ 进入后光标只在这个视图的行里走，⌫ 回视图栏；在树里直接按数字也能换视图
- 进树只能用鼠标点一下（Claude Code 不让按键把键盘交给自绘区域）。Esc 是 Claude Code 自己的，会把键盘整个还给面板，要再点一下树才回来
- 点击只挪光标、不改状态；改状态都用键盘

#### 任务状态

一共 20 个，照 Obsidian 插件 todoseq 的那一套关键词、颜色和图标，另加了几个只给人用的。按 `I` 能在面板里看到每个图标。

按「这件事现在在谁手里」分成四组。每一个状态都可以在 `⏎` 菜单里直接选；你手动改过状态的块，Claude 之后总结时不会再覆盖。

**Claude 那边，在做或者排着**

| 状态 | 意思 | 谁来标 | 之后会怎样 |
|---|---|---|---|
| Todo | 定下要做、还没开始 | 总结的模型；你按 `S` 循环到这里 | 按 `S` 变成 Doing |
| Todo4AI | 留给 AI 之后去做的事 | 总结的模型 | — |
| Doing | 还没做完，下一轮接着做。正在跑的那一轮也是它，图标会转 | 总结的模型；mod 在一轮开始时标 | 按 `S` 变成 Done。待验收的块在 `⏎` 菜单里选 Doing，是打回接着做，会交给 Claude |
| Queued | 排上队了，到点自己接着跑 | 总结的模型 | — |
| Delegated | 交给子代理或别的 Agent 在跑 | 总结的模型 | — |
| Paused | 停在半路，被打断了，之后再接着做 | 总结的模型；一轮被你中断时 mod 兜底标 | — |

**在等你（会出现在 1 号视图「需要我做的」）**

| 状态 | 意思 | 谁来标 | 之后会怎样 |
|---|---|---|---|
| ToReview | 做完了，等你验收 | 总结的模型；Claude 说替你办了的「需要我做」也会自动改成它，带「[自动]」 | 按 `D`、`Y` 或 `S` 通过，要先展开看过证据；不通过就标下面「你的判断」里那几个 |
| NeedOK? | 停在等你批准、确认或选择上 | 总结的模型 | 按 `Y` / `N` 回答，马上发给 Claude |
| Waiting | 在等你或外部的东西 | 总结的模型 | 里面的「需要我做」都了结了（你手动标完最后一条，或者后来的对话按你说的了结），块自动变 Done |
| Errored | 出错停下了，要你处理 | mod：一轮因 API 出错结束就标，不等模型判断 | 你处理完，按 `S` 或 `D` 改掉 |

**Agent 那边卡住了**

| 状态 | 意思 | 谁来标 | 之后会怎样 |
|---|---|---|---|
| Hit Limit! | 撞上额度或用量上限，等重置 | mod：一轮因 API 出错结束、回答里提到用量上限时标（看的是字，引擎不给错误种类） | 等额度恢复后接着做 |

**你的判断（验收、回答、跳过）**

| 状态 | 意思 | 怎么标 | 之后会怎样 |
|---|---|---|---|
| Rework | 方向对、细节要改 | `⇧R`，或 `B` 循环 | 只给人用。停手 4 秒后交给 Claude：先复述要改哪几处，你确认了再动手 |
| Unclear? | 没看懂它做了什么 | `⇧U`，或 `B` 循环 | 只给人用。交给 Claude：先别改代码，拿证据解释清楚 |
| Yes | 回答「是」，同意 | `Y` | 只给人用。问你的问题马上发给 Claude 照着做；交给你做的事等下一条消息再带过去。在待验收的块上按 `Y` 等于通过，变成 Done |
| No | 回答「否」，不同意 | `N` | 只给人用。同上；Claude 会别照原来的打算做，不清楚就先问你 |
| Skip | 跳过，不做也不用 Claude 管 | `-` | 只给人用。不发消息，算已了结 |

**结束了**

| 状态 | 意思 | 谁来标 | 之后会怎样 |
|---|---|---|---|
| Done | 做完了 | 总结的模型；你按 `D` 或 `S`；你在消息里说做完了的「需要我做」会自动标，带「[自动]」 | 已了结 |
| Failed | 做了但没成功 | 总结的模型；你按 `⇧F` 或 `B` | 待验收的块标成它，会交给 Claude 返工或追问。不算已了结，不会被藏起来，因为还要返工 |
| Suspended | 先搁置，暂时不做 | 总结的模型；你按 `⇧S` 或 `B` | 待验收的块标成它，会交给 Claude：不再动它，记下做到哪了 |
| Cancelled | 放弃了，不做了 | 总结的模型；你按 `⇧C` 或 `B` | 已了结。待验收的块标成它，会交给 Claude 停下，改过的文件问你要不要撤回 |

**几条通用规则**

- **已了结**：Done、Cancelled、Skip、Yes、No 这五个。整棵都是这些的子树会自动折叠；`O` 切到「去掉 Done」时会被藏起来。
- **会马上发给 Claude 的**（停手 4 秒后）：待验收的块被标成 Rework、Unclear?、Failed、Suspended、Cancelled，或者打回 Doing；问你的问题答了 Yes / No。一次打回好几件，还会让 Claude 用子代理并行处理。
- **等你下一条消息再一起带过去的**：其余所有手动改动，包括 Done、验收通过、Skip、交给你做的事答了 Yes / No。都是结构化的「某某：A → B」，附带每个状态的含义。
- **只给人用的**：Rework、Unclear?、Yes、No、Skip。总结的模型不会挑这几个。
- **Agent 报给人的**：Errored、Hit Limit!。由 mod 在一轮出错结束时自动标，不用你告诉它。
- **「[自动]」**：后来的对话了结了等你的事，自动改的条目和块前面带这个记号；你一改状态，记号就消失。

</details>

<details>
<summary>展开：字体安装、隐私与权限说明、注册的钩子</summary>

图标靠 `fonts/` 里的两个字体显示（Phosphor 和 Lucide 的子集，放在 Unicode 补充私用区 B）。终端里要先安装这两个字体，再把它们加进终端字体的回退链；桌面版直接用 SVG，不需要装。字体更新后要重新安装、重开终端才会生效。

图标按 Maple Mono 的文字中心对齐过（`tools/align_icons.py`）。换了别的终端字体、觉得图标偏上或偏下，改脚本开头的 `CENTER` 和 `HEIGHT` 再跑一遍就行。

改了代码后，在 Claude Code 里运行 `/reload-plugins` 生效。

### 它会运行、发送、读写什么

装之前你应该知道的，全部列在这里，源码里也都能对上：

- **调用模型总结**：每一轮结束后，用 Haiku（走你自己这个 Claude Code 会话的账号和额度）总结这一轮。发过去的是：你这一轮的原话（前 2000 字）、Claude 的回答（前 4000 字）、这一轮改了哪些文件（只有文件名）、跑了哪些命令和输出的最后一行、子任务的结论，以及现有大纲的标题。按 `P` 刷新进度、按 `R` 生成回顾时也会各调一次；按 `M` 重新排版时调一次，发过去的是每一轮的标题和结论（前 60 字）；归组时标题空着回车，调一次起组标题，发过去的是组下面每一块的标题和结论（前 60 字）。花掉的 token 在技术信息视图里单独记成「大纲自己的开销」。
- **替你发消息**：验收不通过、或者按 Y / N 回答问题之后，停手 4 秒，会以 mod 的名义在这个会话里给 Claude 发一条消息；你在侧栏改过的状态，会附在你下一条消息后面带给 Claude。这些消息只发给同一个会话里的 Claude，内容只有：你刚回答或验收的那几条大纲的标题（侧栏本来就显示给你看的）、你给每条定的状态、这个状态对应的一段固定说明（写在 `hooks/register.tsx` 的 `VERDICT` 和 `PARALLEL` 里），以及你改过的状态清单（`哪一条：原状态 → 新状态`）。不放文件内容、会话 id、路径，也不放大纲以外的任何东西。
- **运行本机程序**（只在 macOS）：点进侧栏时切到英文键盘，回到对话框时切回原来的输入法。用的是系统自带的 `/usr/bin/osascript`，跑一小段 JavaScript for Automation 脚本，脚本在 `hooks/register.tsx` 里写成固定文本，只调用 macOS 的输入源接口；不编译，也不往磁盘写东西。脚本从标准输入传给它，要切到的输入法 ID 用 JSON 转义成字符串写在脚本开头，不设环境变量。这个 ID 只会是两种值：写死的 `com.apple.keylayout.US`，或者这段脚本自己刚才输出的输入法 ID（你原来的输入法，用来切回去）。对话、会话和大纲里的任何内容都不会传给任何程序。脚本不联网。
- **读的东西**：这个会话里的工具调用（文件名、命令和成没成、输出的最后一行），用来给「做了」挂证据；不读文件内容。
- **存的东西**：每个会话的大纲按会话 id 存在 Claude Code 给插件的本地存储里（`~/.claude/plugins/store/`），最多留 100 个会话，`/agenda` 和跨会话的指标读的就是这些。会话 id 只用来当存储的键、在 `/agenda` 里认出当前会话，不发到任何地方。
- **写的东西**：只写一个文件：工作目录下的 `outline-export.md`，而且只在你运行 `/outline export [视图] file` 时写。文件名在调用里写死，不能指到别的路径，所以不会写设置、启动脚本、构建文件或给 AI 的说明文件。按 `X` 是复制到剪贴板。
- **运行的程序**：只有一条命令，在 `hooks/register.tsx` 里只出现在一处（`switchInput`），写成固定文本：`/usr/bin/osascript -l JavaScript`，用来切输入法，脚本从标准输入传，就是调用里写死的那段文字，只有开头的输入法 ID 会变。不运行别的命令，也不运行从网上、模型回答或工具调用里拿到的任何东西。
- **不做的事**：不自己联网，不上报任何数据，不读任何凭证或 API key，不改 Claude Code 的权限设置，不替你执行斜杠命令，不自己调用工具。代码里出现的「token」都是指模型用量的 token 数；`www.w3.org` 是桌面版 SVG 图标的命名空间，不发请求。

#### 挂了哪些钩子

| 钩子 | 做什么 |
|---|---|
| `session.start` | 注册 `/outline`、`/agenda` 两个命令，从本地存档恢复这个会话的大纲，打开侧栏 |
| `classic.SessionStart`、`classic.UserPromptSubmit` | 只读里面的会话名字（`session_title`），画在大纲最上面当标题，然后用 `return next(e)` 原样放行：不拦、不改、不替它作答，也不做任何权限决定 |
| `command.run`（`outline`、`agenda`） | 回答这两个命令：打开面板、导出大纲、汇总待办 |
| `command.run`（`btw`） | `/btw` 照常执行，答完以后在大纲里记一块；不改命令本身 |
| `turn.start`、`turn.complete` | 一轮开始时建一个「进行中」的块，结束时记用量并调 Haiku 总结 |
| `tool.call` | 记下这一轮改了哪些文件、跑了哪些命令和成没成，给「做了」挂证据；工具调用照常放行，不拦、不改 |
| `prompt.submit` | 你发消息时，把侧栏里改过的状态作为附加上下文带给 Claude；消息正文不改 |
| `prompt.edit` | 从侧栏回到对话框时，第一个键用来把输入法切回去 |
| `session.append` | 记下每一轮你那条消息和最后那条回答的 id（给「跳到原文」用）和 Claude 这一轮写出的文字（给总结和进度用），接住 Claude Code 自带的回顾显示在侧栏顶上；对话记录本身不改 |
| `ui.render`（`Pane`）、`ui.message`、`ui.scroll` | 画侧栏和 Agenda 面板，接收大纲树里的按键、点击和滚轮 |

</details>

## 许可证

代码采用 **AGPL-3.0**（`AGPL-3.0-only`）许可证，见 [LICENSE](LICENSE) 与 [NOTICE](NOTICE)。`fonts/` 里的图标字体和代码里的图标路径取自 Phosphor Icons（MIT）和 Lucide（ISC），保留各自的许可证，见 [fonts/LICENSES.md](fonts/LICENSES.md)。
