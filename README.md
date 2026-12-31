![白板侧边栏 · 会话目录与思维链白板](docs/whiteboard-sidebar.webp)

# 白板侧边栏 · Whiteboard Sidebar

简体中文 | [English](README.en.md)

[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-3b82f6.svg)](LICENSE)

白板侧边栏是一个运行在 AI 编程客户端右侧栏的认知目录与 **Heptabase 式有界思维链白板** 插件：一方面汇总改动文件、敲定方案、验证状态与成果总账，帮你**看清自己做了什么**；另一方面把长对话里的探索、假设、关键转折、取舍理由与最终定论抽离成最多 3 层的结构目录、单会话思维链白板和同宿主并行会话的**全局泳道白板**（全屏打开会话时默认进入白板，普通窄窗口保持目录，Antigravity 会话分屏优先进入聚合白板），配合底部刻度尺随时接回思路。

在客户端中查找 **Whiteboard**。安装标识仍为 `outline-sidebar`，已有配置、会话数据和 `/outline` 命令继续有效。下方部分截图保留了旧版名称。

现役维护四个客户端版本：**Google Antigravity（`v1.15.0`）**、**OpenAI Codex Desktop（`v1.11.2`）**、**WorkBuddy Desktop（`v1.10.2`）** 与 **DeepSeek Harness（`v1.17.1`）**。

## 目录

- [What's New](#whats-new)
- [支持哪些客户端](#支持哪些客户端)
- [为什么做这个插件](#为什么做这个插件)
- [核心功能与界面](#核心功能与界面)
- [快速安装](#快速安装)
  - [一键复制让 AI 帮你装](#一键复制让-ai-帮你装)
  - [Google Antigravity](#google-antigravity)
  - [OpenAI Codex Desktop](#openai-codex-desktop)
  - [WorkBuddy Desktop](#workbuddy-desktop)
  - [DeepSeek Harness](#deepseek-harness)
- [怎么使用](#怎么使用)
  - [在哪里打开](#在哪里打开)
  - [面板功能入口速查](#面板功能入口速查)
  - [常用操作与快捷键](#常用操作与快捷键)
  - [斜杠命令](#斜杠命令)
- [各客户端差异](#各客户端差异)
- [隐私与安全](#隐私与安全)
- [旧版归档（Claude Code）](#旧版归档claude-code)
- [许可证](#许可证)

## What's New

- **Antigravity 分屏视图白板**：针对 Antigravity 的应用内分屏视图新增分屏白板——输入 `/whiteboard` 或打开左侧栏 `/board` 时优先按窗格顺序聚合当前分屏会话，实时同步窗格增删、焦点切换与待内容窗格占位状态（钻入成员被移出分屏时自动退回分屏白板），并支持 `/whiteboard single`、`split`、`outline`、`global` 灵活切换。
- **四端 `/whiteboard` 命令路由**：Codex、WorkBuddy 与 DeepSeek Harness 同步支持 `/whiteboard`（白板、全局、目录、导出与清空，保留 `/outline` 兼容；分屏模式仅限 Antigravity）。
- **四端可拖动与独立折叠的「思维链」浮窗**：拖动标题栏自由移动（释放画布左侧空间，贴右缘自动向左翻转提示卡），点 `−` 收起为可拖动的心电图入口，点击各会话或阶段标题条可独立收起/展开缩略图且不改变画布状态。

## 支持哪些客户端

全部四个现役客户端共享同一套 3 层认知目录、只读思维链白板（自适应 2–6 列排版、五档渐进语义缩放与可选缩放音效、统一深炭黑磨砂精确把手 HUD、常驻左侧 `104px` 可点击轨迹缩略轨、矿石青 `◎` 用户目标锚点、胶片刻度尺、血缘高亮、标题/区块重命名及 PNG/SVG/Markdown/Mermaid 多格式导出）、同宿主活跃并行会话发现与全局精排白板（含 `含事务` 开关与右栏原位钻取/返回）、流式进度条 Refine、智能自动精排策略（全局入口 3 分钟冷却 / 单会话白板超 3 轮触发）与顶栏版本更新浮层。

| 客户端 | 当前版本 | 宿主特色能力 | 跳转 |
|---|---|---|---|
| **Google Antigravity** | `v1.15.0` | Per-conversation 官方 Sidecar、左侧栏全屏白板（`/board`，优先显示当前分屏，否则进入今日视图）与跨会话钻入返回、全局精排与判断演进卡、全局白板双击直跳原对话 | [安装](#google-antigravity) |
| **OpenAI Codex Desktop** | `v1.11.2` | MCP Apps 侧栏、手动绑定或可选辅助钩子自动绑定、活跃会话发现与全局精排、右栏原位钻取/返回、子代理分支树与选项决策提取 | [安装](#openai-codex-desktop) |
| **WorkBuddy Desktop** | `v1.10.2` | 原生右侧面板标签页、自动绑定当前会话、活跃会话发现与全局精排、右栏原位钻取/返回、原生输入框引用标签与选项决策提取 | [安装](#workbuddy-desktop) |
| **DeepSeek Harness** | `v1.17.1` | 原生右侧栏标签页、全屏打开会话时自动展开右侧栏并进入白板、实时会话全局发现与全局精排、右栏原位钻取/返回、双击直滚原消息高亮 | [安装](#deepseek-harness) |

原 **Claude Code** 版本（`v0.15.0`）已冻结归档，折叠在文末。

## 为什么做这个插件

日常与 AI 协作写代码时，推进阶段通常顾不上逐条细看实现细节；任务结束后想回溯改了什么、定了哪些方案、为什么从方案 A 转向方案 B、还有哪些风险未收口，在线性聊天记录里往上翻非常耗精力。

白板侧边栏在右侧栏维护一份随对话同步演进的结构目录与只读思维链白板：

- **看清自己做了什么（成果总账）**：将对话整理为最多 3 层的结构目录，保留实质性提问轮次；切到 **问答** 分类可集中回看问题与答案，通过右下角 **三档信息密度** 展开改动文件、命令记录和原始对话；白板底部的 **本场成果总账** 汇总最终定论、去重文件、产物、`PR #N` 引用、验证计数与未尽事项。
- **提取对话的骨干与思维链（快速回魂）**：切到 **白板** 后，**骨干 | 全部** 视图折叠连续常规执行步，突出目标、提问、假设、转向、定论与阻塞节点，用同语言 `why` 理由标注关键转向并弱化旧节点（**已转向**）；子代理侧挂收纳而不打断主干因果流，支持一键复制阶段交接卡与 Mermaid 流程图。

## 核心功能与界面

> 以下截图主要来自 **Google Antigravity**、**OpenAI Codex Desktop** 与 **WorkBuddy Desktop** 共用的右侧栏界面；**DeepSeek Harness** 提供对等布局与操作。

### 只读思维链白板（`目录 | 白板`）

点击顶栏 **白板**（或聚焦面板按 **`B`**）进入只读思维链白板。窗口全屏或近满屏时打开会话默认进入白板（**DeepSeek Harness** 同时自动展开右侧栏），普通窄窗口默认显示目录，Antigravity 应用内会话分屏优先进入聚合白板。

<p align="center">
  <img src="docs/components/board-live-spine-outcome.webp" alt="实拍：多列空间网格思维链白板，展示骨干与全部切换、子代理簇折叠、已转向节点、本场成果总账与底部检验条" width="560" />
</p>

<p align="center">
  <img src="docs/components/board-live-semantic-links.webp" alt="实拍：只读思维链白板的阶段块、跨块语义连线、顶部关键转向条与底部只读检验条" width="340" />
  &nbsp;&nbsp;
  <img src="docs/components/board-live-subagents-flow.webp" alt="实拍：只读思维链白板中的子代理分支、绕行连线、推理线索与缩放控制条" width="340" />
</p>

- **Heptabase 式有界白板与五档渐进语义缩放**：一等公民阶段板块支持点击居中聚焦、单块折叠与 **聚焦当前**；缩放按五档渐进显隐内容（`macro < 0.48` / `overview < 0.68` / `mid < 0.88` / `detail < 1.32` / `closeup >= 1.32`：远景隐藏次要正文并放大标题保持宏观可读，拉近逐级释放状态、结论、改动文件与命令记录，特写展开 `why` 理由、未决事项与文件筹码）。画布边界受约束，拖拽与缩放不会迷失在空白点阵中。
- **统一深炭黑磨砂 HUD、常驻左侧轨迹轨与精确把手唤醒**：连线在静息态保持低饱和弱化，悬停或选中节点时高亮蓝色上游与紫色下游全链路；顶部深炭黑磨砂命令条（整合面包屑与 `◎ 目标` / `当前任务` / `待处理` / `演进` / `成果` 药丸）与底部胶片刻度尺（含 `212px` 预览卡、`< / >`、`← / →` 步进与向上缩放菜单：`骨干 | 全部`、纵横切换、`适应画布` `0`/`F`、**复制 Mermaid**）默认自动隐藏，上下边缘仅保留居中 **`44×13px` 把手热区**（`36×3px` 淡灰药丸），只有真正悬停/聚焦/点击把手或展开总览/缩放菜单才唤醒（失焦 `blur` 干净收起，零边缘误触）。左侧常驻 `104px` 深色磨砂缩略轨，竖排全部 `80×48` 可交互轨迹小图（实时同步当前选中板块，悬停外置无裁切提示卡，点击任意节点直达卡片且不退出全局视图）；点击顶部 `⤢` 展开合并版暗色磨砂总览浮层（支持 `全部 / 仅看转向` 筛选与 `Enter`/`Space`、`[`/`]` 切换阶段）。
- **矿石青 `◎` 用户目标锚点与 Refine 前后一致性**：跨四端以低饱和矿石青（浅色 `#1f6b70` / 深色 `#6ac2c6`）突出用户目标——贯穿精排 Schema/Prompt（`goal` / `sessionGoals`）、轨迹小图双环靶心 `◎`（高权重 `5`、上移锚点）、白板目标卡、总览目标横幅、顶栏 `◎ 目标` 快跳、底部检验条 `目标原文` 与成果总账 `原始目标`。未精排的扁平长会话自动提纯脏标题并按上下文压缩点、30 分钟间隔或每 6 轮切分为虚线草图块（零模型消耗），直接将已回答提问中的 `✓` 拍板 / `✕` 否决呈现于卡片正面与底部检验条，并自动消解被后续轮次覆盖的历史未决。精排后展示阶段块（探索 / 假设 / 转向 / 实现 / 验证 / 定论）、非平凡语义连线、同语言 `why` 理由（被覆盖旧节点标 **已转向**）与顶部 **关键转向** 胶囊条；所有视图下标题、项目名与目标条均完整换行显示，绝不截断语义。
- **白板追踪子任务（Antigravity、Codex）** 分支组显示完成比例、运行数 ▶、需处理数 ! 和新回报数 ●。超过 4 个子任务且没有阻塞时默认收起。选中卡片查看任务、回报和阻塞原因。全局白板把进度放在父会话上，点进度条优先定位需处理的分支。
- **骨干分层、子代理侧挂与交付卡片**：**骨干 | 全部** 将连续常规步骤折叠为 `+N 执行步`（搜索命中自动展开），子代理/Swarm 以带角色徽标（评测/审查/调研/协作）的侧挂折叠簇呈现；底部 **本场成果总账** 支持一键 **复制总账**，每个阶段块头部提供 **复制阶段交接卡**。
- **直觉式画布交互**：悬停在阶段块或卡片上滚轮缩放（任意位置 `⌘/Ctrl + 滚轮` 亦可缩放）；悬停在点阵空白处滚轮平移；在任意位置拖拽平移（移动 `< 4px` 仍判定为点击/双击卡片）。宽栏（`>= 560px`）自动求解 **2–6 列** 空间网格并在三个候选位零重叠放置成果总账，窄栏（`< 560px`）走纵向流与右侧绕行轨道。搜索与四分类筛选以聚光灯高亮保留完整拓扑；单击弹出底部只读检验条，双击切回目录密度 3（DeepSeek Harness 直接跳回原消息）。

<p align="center">
  <img src="docs/components/thought-chain-board.webp" alt="Whiteboard Sidebar 宽栏多列空间网格白板视图：阶段块、关键转向条、语义连线与缩放控制" width="760" />
</p>

### 全局思维链（`目录 | 白板 | 全局`）

切到顶栏第三个标签 **全局**（或运行 `/outline global`），复用同一套有界区块白板引擎总览**当前宿主**的并行顶层会话（**1 个区块 = 1 条并行顶层会话**，严格同宿主隔离，自动过滤已挂父会话的子代理/Swarm 与内部精排临时会话）：

<p align="center">
  <img src="docs/components/global-thought-chain.webp" alt="实拍：全局思维链泳道白板，展示工作区与时间筛选、跨会话演进排序与判断演进连线" width="780" />
</p>

- **三层信息流转与全局精排**：
  1. 单会话精排沉淀三层 `topics`（含 `phase`、`stepKind`、`why`、`question`、`conclusion`、`openItems`，并优先标注开篇目标为 `goal`）与 `flow`（含 `goal`）；
  2. 跨会话层（四端通用，零 LLM）按 git 主仓库归一化工作树，筛选当前工作区或全部工作区的近期会话（最多 16 个）并按**时间先后（最早 → 最新）**排列，为每个会话投影最多 5 张里程碑卡（锁定首轮目标与末轮结果，中间槽位优先保留转向与带 `why` 的决策、假设/提问/未决/推理线索与定论），透传单会话 `flow.pivots` 与去重目标，仅在画布上呈现思维链关联边，并将同仓库共享文件重合作为**后台证据**（`shared_files`）传入全局精排；
  3. **Google Antigravity** 支持在右侧栏 **全局** 视图或左侧栏全屏 `/board` 中点击顶栏 **Refine** 图标或筛选栏 **全局精排**（且从侧边栏**首次进入或距上次触发满 3 分钟后重新进入全局视图**会自动触发一次，3 分钟内二次进入保持原样；执行前先同步当前视图内所有候选会话，并发请求按作用域合并），按作用域（分屏成员组合或 `workspace/all` × `today/7d`）隔离缓存结果（源会话有新进展时保留展示并标 `有新进展 · 可重排`），自动展开 **判断演进** 卡片（含跨会话总目标 `goal`、逐会话目标 `sessionGoals`、多句因果演进总结、可点击跨会话转向胶囊、带证据标签的 `depends_on` / `parallel_explore` 边与噪声原始标题语义清洗）。

> 全局提取的输入为：
> - 初始目标与核心问题
> - 关键假设和被否决的方案
> - 重要转向及原因
> - 已确定的结论与成果
> - 尚未解决的问题
> - 跨会话依赖及对应证据
>
> 这样才能回答一个更有价值的问题——我在多个会话中是如何逐步形成现在这套判断的？
- **连线图例**：画布专注思维演化，不画文件冲突红线或文件交接蓝线（同仓库共享文件仅作为后台证据喂给全局精排第 6 要素）。**金色实线（`depends_on`）** = 跨会话判断依赖 · **灰色虚线（`parallel_explore`）** = 围绕同一目标的并行探索 · **琥珀虚线（`ref_handoff`）** = 同仓库共同引用 `PR #N` 或会话 ID 的交接关联（严格按仓库作用域隔离裸 `PR #N`） · **紫色实线（`lineage`）** = 父子派生血缘。
- **Antigravity 当前分屏**　打开白板侧边栏时，若当前会话属于应用内分屏，默认按窗格顺序展示这组会话。左侧全屏白板未绑定会话时，仅在分屏组唯一且能确认焦点时自动进入。面板可见时约每 2 秒读取本机分屏布局，跟随增删、替换和焦点切换。未开始的空白窗格（`_new`）跳过；已建会话但暂无正文的窗格计入成员数并在会话栏显示禁用占位行，有内容后才生成白板卡片。钻入的成员被移出分屏时自动退回分屏白板。分屏内不按日期、工作区或事务过滤。分屏解散或无法确认成员时清空视图，恢复后自动继续。可手动切回工作区范围。分屏精排按成员组合隔离，成员变化后沿用 3 分钟冷却，自动精排会消耗模型额度。
- **筛选、导航与全屏入口**：支持 `当前工作区 / 全部工作区`（当前工作区今日会话少于 3 条时自动展开至全部）、`今日 / 近 7 天`、`全部 / 待我介入`、`含事务 N`（默认折叠已收口的轻量定时/邮箱/验收跑腿会话）、**聚焦当前会话** 与 **复制全局思维链 Markdown**。全局会话块采用双行头部（首行完整标题独占全宽，次行左侧常驻显示完整项目名与单一状态、右侧放统一图标按钮 `进入白板` / 打开 / 折叠），并在标题下方展示去重后的矿石青目标条（长目标按最多 8 行预留高度防遮挡）。通过 `/outline global` 打开时，面板左侧常驻会话导航栏（窄屏折为带悬停提示的编号按钮，切回目录后仍可用，点 `‹` 收起）。**Antigravity** 亦可从左侧导航栏直接打开独立全屏 **Whiteboard**（`/board`，优先显示当前分屏，否则进入今日视图），钻入单会话白板并一键返回。

### 整理长对话结构（Refine）

- **可见面板自动增量精排与白板触发策略**：当面板处于可见状态且绑定会话完成一轮新回复后，插件会将**新增轮次与已有话题摘要**发送给当前宿主的精排模型进行增量整理（**会消耗模型额度**）。此外，当**单会话处于白板视图且已完成未精排对话超过 3 轮（`>= 4`）**时会自动触发精排；从侧边栏**首次进入全局视图或距上次触发满 3 分钟后重新进入**会自动触发一次「全局精排」（3 分钟内二次进入保持原样）。目录视图下打开已完成的历史会话不会自动发起调用；工具执行、中间播报与等待确认不会触发；隐藏/关闭面板、切回目录或切换会话会取消待触发/进行中的自动任务；失败时保留现有大纲，可点击 **Refine** 手动重试。WorkBuddy 自动精排失败时保持静默，不向对话发送请求。
- **手动 Refine**：点击顶栏 **Refine** 图标在后台重新归纳话题层级与任务状态（最多 3 层）并刷新会话标题，不往主对话发消息。已精排会话默认走**增量模式**（保留既有阶段骨架，**⇧点击强制全量重排**）。整理期间顶栏显示流式进度条（阶段、耗时与已解析主题胶囊，白板同步预览阶段块）；完成后保留原有置顶、重要度、改动文件、命令记录与子代理分支。

<p align="center">
  <img src="docs/components/refine-semantic-topology.webp" alt="Whiteboard Sidebar 右上角 Refine 按钮，用于在后台重新梳理长对话的话题层级和任务状态" width="380" />
</p>

### 顶栏版本更新按钮与浮层

顶栏最右侧常驻 **版本更新** 图标（已最新为中性细线，有新版本亮低饱和赭石提示点）。点击弹出紧凑浮层，展示版本差与最多 3 条纯文本更新要点，支持 **重新检查**（10 秒防刷冷却）、**发布说明**、**忽略此版本** 与一键 **填入升级指令**（单向填入输入框并复制剪贴板，不自动发送）。

<p align="center">
  <img src="docs/components/update-check-popover.webp" alt="实拍：顶栏版本更新图标按钮与紧凑更新浮层，包含版本差、更新要点与填入升级指令按钮" width="400" />
</p>

### 问答分类与 3 层话题树

- **问答分类**：集中展示当前会话全部用户提问与对应回答；即使停留在默认密度 1，也会直接展开每条回答。
- **顶部 3 秒回魂卡与四透镜**：置顶显示当前话题、最新定论、待确认/报错锚点与子代理阻塞提醒；支持 **全览 / 问答 / 结论（高信号决策、转向、发现、已验证定论与置顶/重要度节点）/ 待定**、`/` 关键词搜索与文件筛选芯片。
- **3 层树与工作记忆折叠**：用 `▸` / `▾` / `•` 折展子项；同层超过 5 轮自动折叠较早普通轮次，置顶和标了重要度的节点保持按时间显示；上下文压缩前的旧话题折叠为 `+N · ★`。

<p align="center">
  <img src="docs/components/qa-knowledge-debt-view.webp" alt="Whiteboard Sidebar 问答分类：集中展示当前会话中的提问与展开的回答" width="420" />
</p>

<p align="center">
  <img src="docs/components/resume-and-lenses.webp" alt="顶部摘要栏、子代理阻塞提醒、文件改动过期提示、顶栏按钮、筛选分类与文件筛选条" width="820" />
</p>

<p align="center">
  <img src="docs/components/topic-tree-folding.webp" alt="最多 3 层话题树、压缩前话题折叠保留置顶项、时间分隔线与超过 5 轮自动折叠" width="490" />
</p>

### 三档信息密度、状态操作栏与被动过期提示

- **三档信息密度滑块**（右下角）：**密度 1（默认）** 仅展开进行中条目减少干扰；**密度 2** 显示摘要；**密度 3** 展开改动文件、命令结果、方案/产物卡片与原始对话。
- **8 种任务状态与行内操作栏**：点击行首状态图标弹出 8 状态选择器（支持恢复「自动」），`Shift+Click` 快捷切换；点击 `…` 或右键在卡片下方展开行内操作栏（状态 / 置顶 / 重要度 `0–3` / 单向引用 / 折叠），不会遮挡底部刻度尺。「引用」仅填入输入框或上下文，绝不自动发送。
- **被动文件过期提示**：零模型成本追踪每轮改动文件与验证命令；后续轮次改动了已验证结论依赖的文件时标出 `待复验`（如 `⚠ ←#14`），点击跳转改动轮次，重跑验证测试通过后自动清除。

<p align="center">
  <img src="docs/components/density-slider-modes.webp" alt="右下角三档信息密度对比：密度 1 仅展开进行中、密度 2 摘要、密度 3 完整细节" width="840" />
</p>

<p align="center">
  <img src="docs/components/status-and-actionbar.webp" alt="8 种任务状态选择器与行内操作栏（置顶、重要度星级、单向引用）" width="820" />
</p>

<p align="center">
  <img src="docs/components/evidence-stale-artifacts.webp" alt="文件改动过期提示、方案与产物卡片、命令记录与展开的原始对话详情" width="510" />
</p>

### 子代理分支与底部注意力刻度尺

- **子任务追踪（Antigravity、Codex）** 在目录顶部展开「子任务」，优先看需要确认、出错或有新回报的分支。点一行定位到发起轮次下的分支，点 ↗ 在宿主打开子会话。Codex 显示可用的代理路径、模型和工作区，追派后按最新轮次更新进度。Antigravity 会显示 Swarm 成员之间的派发关系。
- **子代理与并行分支**：折叠挂在发起轮次下方（子会话顶部提供「返回主会话 ↗」），标注隔离工作区 `⎇`、模型简称与运行时长；有后台新回报亮起 `● 新回报`，多分支同改相同文件提示 `同改此文件`。
- **底部注意力刻度尺**：将整场会话按时间排成色块条，支持横滚与悬停预览；点击单个色块只逐层展开对应那一条，不收缩其他节点。压缩点显示分隔标记（可汇总引用压缩前置顶项），右侧显示上下文用量（压缩前实际 `k` token，压缩后估算 `%`）。浅/深双主题跟随客户端自动切换。

<p align="center">
  <img src="docs/components/swarm-worktree-wakeup.webp" alt="子代理分支树、主会话返回栏、隔离工作区标记、新回报提示与同改此文件提示" width="510" />
</p>

<p align="center">
  <img src="docs/components/attention-ruler-zipper.webp" alt="底部注意力刻度尺浅色主题（压缩分隔标记与估算用量 87%）和深色主题（悬停预览与实际 token 计数 64k）对比" width="640" />
</p>

### WorkBuddy Desktop 实拍与入口

在 **WorkBuddy Desktop** 中，Whiteboard 以原生右侧面板标签页运行并自动绑定当前会话；点击「引用」直接往输入框插入原生引用标签（如 `[目录 TCP RST / #2 RST 是什么]`），不自动发送。

<p align="center">
  <img src="docs/components/workbuddy-panel-overview.webp" alt="WorkBuddy Desktop 实拍：右侧原生 Outline 标签页与左下角输入框引用标签" width="820" />
</p>

## 快速安装

### 一键复制让 AI 帮你装

复制下面这段话粘贴到正在使用的 Antigravity、Codex Desktop、WorkBuddy Desktop 或 DeepSeek Harness 对话框即可：

```text
请帮我安装 Whiteboard Sidebar 插件（仓库：https://github.com/MatsuriMW/whiteboard-sidebar ，最新发布：https://github.com/MatsuriMW/whiteboard-sidebar/releases/latest ）。

请按以下步骤操作：
1. 先识别你当前运行的客户端（Google Antigravity / OpenAI Codex Desktop / WorkBuddy Desktop / DeepSeek Harness）；无法确定或想确认是否同时装多端时，先问我一次。
2. 检查前置条件（Antigravity / WorkBuddy 需 Node.js 18+，Codex Desktop 需 Node.js 22+，DeepSeek Harness Web 需 Node.js 20+）。修改任何已有配置前先做好备份，不要删除或覆盖已有插件与数据。
3. 按客户端安装：
   - Google Antigravity：从 latest Release 下载 outline-sidebar-antigravity-*.zip，解压后运行 agy plugin validate --strict ./outline-sidebar && agy plugin install ./outline-sidebar，并用 agy plugin list 确认已启用。
   - OpenAI Codex Desktop：clone 仓库到本地后运行 npm run sync:codex（自动备份配置并注册本地插件）。装完后问我是否开启可选的自动绑定辅助钩子（npm run sync:codex -- --install-hooks），并提醒重启一次 Codex Desktop。
   - WorkBuddy Desktop：clone 仓库到本地后运行 npm run sync:workbuddy（国际版加 -- --target workbuddy-ai）。完成后提醒重启一次 WorkBuddy Desktop，并告知打开入口。
   - DeepSeek Harness：桌面端下载 latest Release 的 dsh-plugin-outline-sidebar-*.tgz，引导在「插件 → 添加插件」中填入 file:/<绝对路径>/dsh-plugin-outline-sidebar-*.tgz（更新既有配置前先备份）并重启；Web 端 clone 仓库后运行 dsh plugin --profile web add link:./whiteboard-sidebar。
4. 完成后报告安装结果、版本号和打开方式。
```

**手动下载安装包：**

- **Google Antigravity（`v1.15.0`）**：[`outline-sidebar-antigravity-v1.15.0.zip`](https://github.com/MatsuriMW/whiteboard-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.15.0.zip)
- **OpenAI Codex Desktop（`v1.11.2`）**：[`outline-sidebar-codex-v1.11.2.zip`](https://github.com/MatsuriMW/whiteboard-sidebar/releases/latest/download/outline-sidebar-codex-v1.11.2.zip)
- **WorkBuddy Desktop（`v1.10.2`）**：[`outline-sidebar-workbuddy-v1.10.2.zip`](https://github.com/MatsuriMW/whiteboard-sidebar/releases/latest/download/outline-sidebar-workbuddy-v1.10.2.zip)
- **DeepSeek Harness（`v1.17.1`）**：[`dsh-plugin-outline-sidebar-1.17.1.tgz`](https://github.com/MatsuriMW/whiteboard-sidebar/releases/latest/download/dsh-plugin-outline-sidebar-1.17.1.tgz)
- [全部版本与校验文件（SHA-256）](https://github.com/MatsuriMW/whiteboard-sidebar/releases/tag/v1.15.0)

### Google Antigravity

要求：**Node.js 18+** 与 `agy` CLI。[如何打开 →](#open-antigravity)

```bash
curl -fLO https://github.com/MatsuriMW/whiteboard-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.15.0.zip
unzip -o outline-sidebar-antigravity-v1.15.0.zip
agy plugin validate --strict ./outline-sidebar && agy plugin install ./outline-sidebar
```

<details>
<summary>从 Git 源码安装</summary>

```bash
git clone https://github.com/MatsuriMW/whiteboard-sidebar.git
agy plugin validate ./whiteboard-sidebar && agy plugin install ./whiteboard-sidebar
```

</details>

### OpenAI Codex Desktop

要求：**Node.js 22+** 与 `codex` CLI。安装脚本自动备份现有 Codex 配置。[如何打开 →](#open-codex)

```bash
git clone https://github.com/MatsuriMW/whiteboard-sidebar.git
cd whiteboard-sidebar && npm run sync:codex
```

如此前已打开 Codex Desktop，安装后重启一次。

<details>
<summary>可选：独立压缩包与自动绑定当前会话</summary>

- 独立压缩包：[`outline-sidebar-codex-v1.11.2.zip`](https://github.com/MatsuriMW/whiteboard-sidebar/releases/latest/download/outline-sidebar-codex-v1.11.2.zip)（解压至 `~/.codex/local-marketplaces/outline-sidebar/plugins/outline-sidebar`）。
- 开启 `/outline` 自动绑定当前会话的辅助钩子（首次安装后在 Codex 设置的 Hooks 页面批准一次）：

```bash
npm run sync:codex -- --install-hooks
```

</details>

### WorkBuddy Desktop

要求：**Node.js 18+**。[如何打开 →](#open-workbuddy)

```bash
git clone https://github.com/MatsuriMW/whiteboard-sidebar.git
cd whiteboard-sidebar && npm run sync:workbuddy
```

安装完成后重启一次 **WorkBuddy Desktop**。

<details>
<summary>可选：让 AI 帮忙装、独立压缩包、国际版与直连模式</summary>

```text
请帮我安装 Whiteboard Sidebar 插件的 WorkBuddy 版（仓库：https://github.com/MatsuriMW/whiteboard-sidebar ）：
1. 检查 Node.js（18+），在本地目录 clone 仓库（如已有则 git pull）。
2. 在仓库根目录运行 npm run sync:workbuddy（自动备份配置并注册本地市场）。
3. 完成后告诉我版本号、提醒重启 WorkBuddy Desktop 并说明打开入口。
```

- 独立压缩包：[`outline-sidebar-workbuddy-v1.10.2.zip`](https://github.com/MatsuriMW/whiteboard-sidebar/releases/latest/download/outline-sidebar-workbuddy-v1.10.2.zip)（解压至 `~/.workbuddy/local-marketplaces/outline-sidebar/plugins/outline-sidebar`）。
- 国际版 WorkBuddy AI：`npm run sync:workbuddy -- --target workbuddy-ai`
- 同时安装国内版与国际版：`npm run sync:workbuddy -- --target all`
- 直连模式：`npm run sync:workbuddy -- --mcp-direct`

</details>

### DeepSeek Harness

- **桌面端**：下载 [`dsh-plugin-outline-sidebar-1.17.1.tgz`](https://github.com/MatsuriMW/whiteboard-sidebar/releases/latest/download/dsh-plugin-outline-sidebar-1.17.1.tgz)，在「插件 → 添加插件」中填入 `file:/绝对路径/dsh-plugin-outline-sidebar-1.17.1.tgz`，启用后重启桌面端。[如何打开 →](#open-dsh)

<details>
<summary>Web 端安装</summary>

要求 **Node.js 20+**（推荐 22.19+）：

```bash
git clone https://github.com/MatsuriMW/whiteboard-sidebar.git
dsh plugin --profile web add link:./whiteboard-sidebar
dsh web
```

</details>

## 怎么使用

### 在哪里打开

<a id="open-antigravity"></a>
#### Google Antigravity

- 新对话首次回复末尾附带侧栏链接。输入 `/whiteboard` 自动打开当前分屏或单会话白板。
- 也可在右侧栏 **扩展插件 → Whiteboard** 中进入（建议右键标签页 **Pin Tab** 常驻）。
- 需要全屏跨会话视角时，从左侧导航栏打开 **Whiteboard**（`/board`），点击会话钻入单会话白板并一键返回。

<p align="center">
  <img src="docs/components/entry-antigravity.webp" alt="Google Antigravity 中打开 Outline 的入口：右侧栏扩展插件菜单中的 Outline，以及标签页右键固定标签页" width="520" />
</p>

<a id="open-codex"></a>
#### OpenAI Codex Desktop

- 在右侧面板点 `+` 打开新标签页，在「打开」列表中选择 **Whiteboard**，或在对话中输入 `/outline`。
- 未自动关联会话时，点击顶部会话标题手动绑定（安装时加 `--install-hooks` 可开启自动绑定）。

<p align="center">
  <img src="docs/components/entry-codex.webp" alt="OpenAI Codex Desktop 中打开 Outline 的入口：右侧面板新标签页打开列表中的 Outline 与会话认知目录标签页" width="580" />
</p>

<a id="open-workbuddy"></a>
#### WorkBuddy Desktop

- 在对话中输入「打开右侧 Whiteboard 面板」（或 `/outline`），点击对话内的 **Whiteboard** 卡片；或在右上角「打开右侧面板 → 新标签页 → 产物」里勾选 **Whiteboard**。
- 打开后自动绑定当前会话，点击顶部标题可手动切换。

<p align="center">
  <img src="docs/components/entry-workbuddy.webp" alt="WorkBuddy Desktop 中打开 Outline 的入口：对话内卡片与右侧面板新标签页产物列表中的 Outline 勾选框" width="580" />
</p>

<a id="open-dsh"></a>
#### DeepSeek Harness

- 点击对话顶栏的「打开/收起 Whiteboard」图标，或在右侧栏切换到 **Whiteboard** 标签页，也可输入 `/outline`（同时输出 Markdown 大纲）。
- 窗口全屏或近满屏打开会话时自动展开右侧栏并进入白板视图。

<p align="center">
  <img src="docs/components/entry-dsh.webp" alt="DeepSeek Harness 中打开 Outline 的入口：对话顶栏会话目录开关与右侧栏目录标签页" width="580" />
</p>

### 面板功能入口速查

<p align="center">
  <img src="docs/components/panel-controls-map.webp" alt="Whiteboard Sidebar 面板功能入口编号标注图：三视图切换、顶栏 6 枚图标按钮、3 秒回魂卡、四分类筛选与搜索、轮次卡片行内操作、注意力刻度尺与三档密度滑块" width="760" />
</p>

| 区域 | 入口位置 | 作用 |
|---|---|---|
| **顶部栏** | `目录 \| 白板 \| 全局`（`1`） | 在 3 层结构目录、单会话有界白板与同宿主并行 **全局** 白板间切换（`B` 快切目录/白板） |
| **顶部栏** | 左侧会话标题（Codex / WorkBuddy） | 手动切换或绑定当前会话 |
| **顶部栏** | 右侧 6 枚图标（`2`） | `中/EN` 语言切换 · 刷新同步 · **Refine**（`⇧点击` 强制全量） · 复制当前视图 Markdown · 全部展开/折叠 · **版本更新** 浮层 |
| **目录视图** | 3 秒回魂卡（`3`）与四分类 + 搜索（`4`） | 置顶当前话题、最新定论与阻塞提醒；切换 **全览 / 问答 / 结论 / 待定** 并即时检索 |
| **目录视图** | 行首图标 & `…` / 右键（`5`） | 切换 8 种状态（`Shift+Click` 快切）；行内展开置顶、重要度 `0–3`、单向引用与折叠 |
| **单会话白板** | 精确把手 HUD、左侧轨迹轨与胶片刻度尺 | 上下 `44×13px` 把手唤醒深炭黑磨砂命令条（`◎ 目标 / 当前任务 / 待处理 / 演进 / 成果`）与胶片刻度尺；左侧常驻 `104px` 轨迹缩略轨（`[` / `]` 切阶段）；支持标题/区块重命名、可选缩放音效、底部缩放菜单含 `骨干 \| 全部`、纵横切换、`适应画布` 及 **PNG / SVG / Markdown / Mermaid** 多格式导出 |
| **全局白板** | 筛选栏、左侧轨迹轨、目标条与 `进入白板` | 按工作区 / 时间 / 状态 / `含事务` 筛选；活跃并行会话自动发现；常驻 `80×48` 可点击轨迹轨；统一图标按钮 `进入白板` + 项目名常显 + 矿石青目标条；四端均支持 **全局精排**（入口 3 分钟冷却自动触发）、右栏原位钻取/返回与跳回原对话 |
| **底部栏** | 注意力刻度尺（`6`）、滑块与用量条（`7`） | 单格逐层展开、压缩拉链汇总引用；切换密度 `1 / 2 / 3` 并显示上下文 token / `%` |

### 常用操作与快捷键

- **鼠标操作**：单击行首图标选状态（`Shift+Click` 快切）；单击标题折展子项；双击标题展开密度 3（DeepSeek Harness 直接滚回原消息并高亮；其余三端复制定位片段配合 `Cmd+F` / `Ctrl+F`；双击子代理打开子会话）；点击 `…` 或右键打开行内操作栏。
- **快捷键**：`/` 搜索 · `B` 切换目录/白板 · `0` / `F` 适应白板画布 · `←` / `→` 步进胶片刻度尺 · `[` / `]` 切换阶段 · `G` / `C` 当前任务 · `A` / `!` 待处理 · `P` 关键转向 · `O` 成果 · `Esc` 关闭浮层/检验条 · `↑` / `↓` 移动 · `Enter` 折展（已适配中文输入法）。

### 斜杠命令

在四个客户端均可输入 `/whiteboard` 打开白板。Antigravity 若当前会话属于应用内分屏，白板按窗格顺序展示这组会话；其他情况下直接打开当前会话的白板（窄窗口也一样）。Codex、WorkBuddy 与 DeepSeek Harness 不支持分屏，因此不提供 `/whiteboard split`。

| 命令 | 用途 |
| --- | --- |
| `/whiteboard` / `/whiteboard single` | 打开当前会话的白板（Antigravity 分屏下默认先看当前分屏） |
| `/whiteboard split` | 仅 Antigravity：只看当前分屏，无法确认分屏时显示空状态 |
| `/whiteboard global` | 查看所有工作区的今日会话 |
| `/whiteboard outline` | 打开当前会话的目录 |
| `/whiteboard text` | 在对话里显示当前大纲 |
| `/whiteboard export [路径]` | 导出 Markdown（省略路径或 DeepSeek Harness 上直接显示） |
| `/whiteboard regroup` | 按话题重新分组，最多三层（Antigravity / Codex / WorkBuddy） |
| `/whiteboard clear` | 清空当前会话的大纲 |

即使在分屏中，文本、导出、重排和清空也只针对发出命令的会话。原有 `/outline` 系列命令继续可用。

Antigravity 分屏中如果侧栏没有自动弹出，点击回复中的 **Whiteboard** 链接即可打开。

**移动和折叠思维链**（四端通用）　拖动「思维链」标题栏移动浮窗。点 `−` 收成一个可拖动的心电图图标，点击图标恢复。点击各会话或阶段的标题条可单独收起、展开缩略图，主画布保持不变。

- `/outline`：打开当前会话右侧栏（DeepSeek Harness 上同时输出 Markdown 文本）。
- `/outline global`：直接打开全局白板并在面板左侧展开常驻会话导航栏（点击定位到对应会话区块，窄屏折叠为带提示的编号按钮，切回目录后仍可用，点 `‹` 收起）。
- `/outline export [路径]`：按当前筛选导出为 Markdown。
- `/outline regroup`：按话题重新归类父子层级（最多 3 层）。
- `/outline clear`：清空当前会话大纲目录。

## 各客户端差异

| 对比项 | Google Antigravity | OpenAI Codex Desktop | WorkBuddy Desktop | DeepSeek Harness |
|---|---|---|---|---|
| **打开入口** | 首次回复链接 / `/whiteboard` / 左侧栏 `Whiteboard`（`/board`） | 右侧新标签页 / `/outline` | 对话内卡片 / 新标签页 / `/outline` | 顶栏开关 / 右侧栏 / `/outline` |
| **会话绑定** | 自动绑定 | 手动选择或可选钩子自动绑定 | 自动绑定（点标题可切换） | 自动绑定 |
| **双击定位原文** | 展开详情并复制片段配合查找 | 展开详情并复制片段配合查找 | 展开详情并复制片段配合查找 | 直接滚动聊天区到原消息并高亮 |
| **引用通道** | 剪贴板或上下文，不自动发送 | 剪贴板或上下文，不自动发送 | 原生输入框引用标签，不自动发送 | 输入框草稿和剪贴板，不自动发送 |
| **Refine 后端** | 后台流式静默整理（进度条 + 实时预览） | 后台流式静默整理（进度条 + 实时预览） | CLI 已登录时后台静默整理；自动精排失败时不回落对话，手动 Refine 可回落对话内整理 | 当前会话模型流式整理（进度条 + 实时预览） |
| **全局白板** | 完整支持（活跃并行会话发现、`含事务` 开关、显式与入口 3 分钟冷却自动「全局精排」、目标条与判断演进卡、右栏原位钻取/返回、直跳对话与左侧栏 `/board` 全屏视图） | 完整支持（活跃并行会话发现、`含事务` 开关、显式与入口 3 分钟冷却自动「全局精排」、目标条与判断演进卡、右栏原位钻取/返回） | 完整支持（活跃并行会话发现、`含事务` 开关、显式与入口 3 分钟冷却自动「全局精排」、目标条与判断演进卡、右栏原位钻取/返回） | 完整支持（实时会话发现、`含事务` 开关、显式与入口 3 分钟冷却自动「全局精排」、目标条与判断演进卡、右栏原位钻取/返回） |

## 隐私与安全

- **本机独立存储**：大纲按会话单独保存在本机，最多保留最近 100 个会话；全局视图每 6 秒检查同宿主会话变化，且仅在已知同一仓库内匹配裸 `PR #N` 引用。
- **按需模型调用**：可见面板自动增量精排只发送绑定会话的新增轮次与已有话题摘要；单会话处于**白板视图**且已完成未精排对话超过 3 轮（`>= 4`）时会自动触发精排（离开白板即取消未启动防抖）。四端在点击「全局精排」（或全局视图下的顶栏 **Refine**），以及从侧边栏**首次进入或距上次触发满 3 分钟后重新进入全局视图**时（3 分钟内二次进入保持原样，窗口时间戳保存在本机 `localStorage`），才会向模型传递跨会话六要素摘要（初始目标与核心问题、关键假设和被否决方案、重要转向及原因、已确定结论与成果、尚未解决问题、跨会话硬证据依赖）。
- **不读取凭证、不代发消息**：绝不读取账号令牌、密码或内部凭证；「引用」与「填入升级指令」只填入草稿或剪贴板，由你自己决定是否发送。
- **可选版本检查**：每 12 小时读取一次 GitHub Releases 公开元数据，不上传任何对话或个人数据；设置 `OUTLINE_UPDATE_CHECK=0` 可关闭。

## 旧版归档（Claude Code）

<details>
<summary>展开查看已冻结的 Claude Code 版本（<code>v0.15.0</code>）历史说明与截图</summary>

**Claude Code** 版本（`v0.15.0`）已停止维护，不再开发新功能。历史安装命令保留如下：

```text
/plugin install outline-sidebar --marketplace MatsuriMW/whiteboard-sidebar
```

![Claude Code 桌面版五个代表视图一览：需要我做的、问题与结论、我让它做的、它已做的、技术信息](docs/views-showcase.png)

*上图为 Claude Code 桌面版实拍的 5 个代表视图；现役四个客户端在此基础上收敛为更轻量的 3 层结构大纲。*

</details>

## 许可证

代码采用 **AGPL-3.0**（`AGPL-3.0-only`）许可证，见 [LICENSE](LICENSE) 与 [NOTICE](NOTICE)。图标来源与对应许可证见 [fonts/LICENSES.md](fonts/LICENSES.md)。
