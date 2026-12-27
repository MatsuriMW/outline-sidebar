# Outline Sidebar

简体中文 | [English](README.en.md)

[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-3b82f6.svg)](LICENSE)

Outline Sidebar 是一个运行在 AI 编程客户端右侧栏的大纲与 **Heptabase 式有界思维链白板**插件：它一方面帮你**看清自己到底干了些什么**（改动文件、敲定方案、验证状态与成果总账），另一方面把冗长对话里的**骨干与思维链提取出来**（探索、假设、关键转折、取舍理由与最终定论），整理成最多 3 层的结构目录、单会话 **Heptabase 式区块白板** 与同宿主并行会话的**全局泳道白板**（全屏窗口打开时默认直接进入白板，分屏保持目录），配合底部刻度尺跟踪进度。

当前维护四个客户端版本：**Google Antigravity（`v1.9.2`）**、**OpenAI Codex Desktop（`v1.6.2`）**、**WorkBuddy Desktop（`v1.5.2`）** 和 **DeepSeek Harness（`v1.12.2`）**。

## 目录

- [支持哪些客户端](#支持哪些客户端)
- [为什么做这个插件](#为什么做这个插件)
- [界面与功能](#界面与功能)
- [快速安装](#快速安装)
  - [一键复制让 AI 帮你装](#一键复制让-ai-帮你装)
  - [Google Antigravity](#google-antigravity)
  - [OpenAI Codex Desktop](#openai-codex-desktop)
  - [WorkBuddy Desktop](#workbuddy-desktop)
  - [DeepSeek Harness](#deepseek-harness)
- [怎么使用](#怎么使用)
  - [在哪里打开](#在哪里打开)
  - [面板功能入口速查](#面板功能入口速查)
  - [常用操作](#常用操作)
  - [斜杠命令](#斜杠命令)
- [各客户端差异](#各客户端差异)
- [隐私与安全](#隐私与安全)
- [旧版归档（Claude Code）](#旧版归档claude-code)
- [许可证](#许可证)

## 支持哪些客户端

| 客户端 | 当前版本 | 特点 | 跳转 |
|---|---|---|---|
| **Google Antigravity** | `v1.9.2` | 按会话独立的右侧大纲、左侧导航栏全屏白板（`/board`）与跨会话钻入、自适应 2–6 列排版与五档语义缩放、面包屑缩略图切换器 / 胶片刻度尺 / 蓝紫血缘高亮、流式 Refine 进度条、三档信息密度、子代理分支树 | [安装](#google-antigravity) |
| **OpenAI Codex Desktop** | `v1.6.2` | 与 Antigravity 一致的侧栏界面与只读思维链白板（全屏默认白板、自适应 2–6 列排版、五档语义缩放、面包屑缩略图切换器 / 胶片刻度尺 / 蓝紫血缘高亮）、流式 Refine 进度条、支持手动绑定当前会话、子代理分支树、双击复制片段配合查找定位 | [安装](#openai-codex-desktop) |
| **WorkBuddy Desktop** | `v1.5.2` | 原生右侧面板标签页与只读思维链白板（全屏默认白板、自适应 2–6 列排版、五档语义缩放、面包屑缩略图切换器 / 胶片刻度尺 / 蓝紫血缘高亮）、流式 Refine 进度条、自动绑定当前会话、点击引用插入输入框引用标签、过滤无关系统文本 | [安装](#workbuddy-desktop) |
| **DeepSeek Harness** | `v1.12.2` | 原生右侧栏标签页、完整只读思维链白板（全屏自动展开右侧栏并以白板打开，支持自适应 2–6 列排版、五档语义缩放、面包屑缩略图切换器 / 胶片刻度尺 / 蓝紫血缘高亮）、流式 Refine 进度条、三档信息密度、双击直接滚动到原消息并高亮、一键导出当前视图 | [安装](#deepseek-harness) |

原 **Claude Code** 版本（`v0.15.0`）已停止维护，说明与截图归档在文末。

## 为什么做这个插件

Outline Sidebar 的目标有两个：**第一，知道自己都干了些什么**（消解 vibe coding 中攒下的认知债务，留存成果总账）；**第二，把对话里的骨干和思维链提炼出来**（把长对话里的探索、假设、关键转折、取舍理由与定论抽离成清晰骨架，同时减少多任务切换时的注意力耗损）。

在日常和 AI 协作写代码时，通常有两个实际问题：

1. **推进时顾不上停下来细看**：为了保持连贯、尽快推进进度，人很少在每一步都停下来把所有技术细节看完，通常是先做完任务，事后再回头搞明白。
2. **事后翻聊天记录很难抓到脉络**：任务做完后，想回顾这一轮改了什么、定了什么方案、为什么从方案 A 转向方案 B、还有哪些细节没弄清楚，靠在一长串线性对话里往上翻非常累。

Outline Sidebar 在右侧栏维护一份随对话同步更新的结构大纲与只读思维链白板，把这两类作用分开处理：

- **知道自己都干了些什么（消解认知债务 / 成果总账）**：侧栏把长对话梳理成最多 3 层的结构目录，并保留用户的提问轮次不被合并或省略；切到 **问答** 分类可以集中查看所有问题与回答，用右下角的 **三档密度滑块** 按需要展开改动文件、命令结果和原始对话；白板底部的 **本场成果总账** 卡汇总最终定论、去重改动文件、方案/产物、`PR #N` 引用、验证状态与未尽事项，支持一键复制总账。
- **提取对话的骨干与思维链（脉络提炼 / 切换回魂）**：切到 **白板** 后，**骨干 | 全部** 分层视图会折叠连续常规执行步，突出目标、提问、假设、转向、定论与阻塞等主干节点，用同语言 `why` 理由标注每次转向并弱化旧节点（**已转向**），同时将子代理侧挂收纳而不打断主干因果流；每个阶段块支持一键 **复制阶段交接卡**，也可导出 Mermaid 流程图。开发与切换任务时，配合底部的 **注意力刻度尺** 和顶部摘要栏，不用往上翻就能接上进度。

## 界面与功能

> 以下截图主要来自 **Google Antigravity**、**OpenAI Codex Desktop** 与 **WorkBuddy Desktop** 共用的右侧栏界面；**DeepSeek Harness** 提供对应的布局与操作。

### 只读思维链白板（`目录 | 白板`）

在全部四个现役客户端（**Google Antigravity**、**OpenAI Codex Desktop**、**WorkBuddy Desktop** 与 **DeepSeek Harness**）中，点击右侧栏顶栏的 **白板**（或聚焦面板按 **`B`**）即可切换至轻量只读思维链白板。**窗口全屏或近满屏时打开会话，会自动默认以白板打开**（**DeepSeek Harness** 还会自动展开右侧栏），分屏状态下保持默认打开目录：

<p align="center">
  <img src="docs/components/board-live-spine-outcome.webp" alt="实拍：多列空间网格思维链白板，展示骨干与全部切换、子代理簇折叠、已转向节点、本场成果总账与底部检验条" width="560" />
</p>

<p align="center">
  <img src="docs/components/board-live-semantic-links.webp" alt="实拍：只读思维链白板的阶段块、跨块语义连线、顶部关键转向条与底部只读检验条" width="340" />
  &nbsp;&nbsp;
  <img src="docs/components/board-live-subagents-flow.webp" alt="实拍：只读思维链白板中的子代理分支、绕行连线、推理线索与缩放控制条" width="340" />
</p>

- **Heptabase 式有界白板与五档渐进语义缩放**：一等公民阶段板块（点击标题居中聚焦、支持折叠成紧凑摘要卡与 **聚焦当前** 一键收起历史阶段）、**五档渐进语义缩放**（`macro < 0.48` / `overview < 0.68` / `mid < 0.88` / `detail < 1.32` / `closeup >= 1.32`：缩小总览时隐藏正文摘要与次要元信息并放大标题保持宏观可读性，而非缩成不可读小字；拉近后逐级释放状态、结论、改动文件与命令细节，特写档进一步展开原因线索、未决事项与文件筹码）、受约束画布边界（自由拖拽缩放但不迷失在空白点阵中）、同块跨步边缘绕行轨道与 **静息血缘高亮**（静息态弱化连线，选中或悬停节点时高亮蓝色上游与紫色下游全链路，卡片层穿透点击不拦截块头）。
- **悬浮面包屑切换器、快捷定位与底部胶片刻度尺**：顶部居中暗色磨砂面包屑药丸 + `80×48` SVG 缩略图分组切换器（支持键盘 `Enter` / `Space` 激活，快速跳转任意阶段块；`[` / `]` 切换阶段）；右上角紧凑定位条提供 **当前任务**（`G` / `C` 一键定位并脉冲高亮）、**待处理**（`A` / `!` 循环定位阻塞、出错或待复验项）、**转向**（`P`）与 **成果**（`O`）（窄屏自动换行防遮挡）；底部提供可横滚的 **胶片刻度尺**（`212px` 实时预览卡、`< / >` 与 `← / →` 步进定位）及 **向上展开的缩放菜单**（缩放预设、`骨干 | 全部`、纵横切换、`适应画布` `0` / `F` 与 **复制 Mermaid**）。
- **中英纯净分层多语言**：顶栏 `中`/`EN` 支持自动跟随对话语种与一键锁定（自动 / 锁中 / 锁英）。
- **Refine 前直接可用**：扁平长会话会按上下文压缩点、30 分钟时间间隔或每 6 轮自动分块成虚线草图块，不额外消耗模型额度。
- **Refine 后语义连线与转折**：一次 **Refine** 同时更新 3 层目录和思维链图谱，展示阶段块（探索 / 假设 / 转向 / 实现 / 验证 / 定论）、非平凡语义连线（转向 / 修订 / 阻塞 / 解决等）、同语言蒸馏的因果 `why` 理由（被 `pivots_to` / `revises` 覆盖的旧节点自动标 **已转向**）与顶部可折叠的 **关键转向** 胶囊条；**已精排会话新增轮次后默认增量 Refine**（保留既有阶段骨架，**⇧点击强制全量重排**）。整理过程中顶栏常驻**流式进度条**（实时显示阶段、耗时与已生成的主题胶囊，白板同步预览新阶段块），完成后提示条提供一键 **看白板**。
- **骨干分层与子代理侧挂**：顶栏支持 **`骨干 | 全部`** 切换（含常规步骤或子代理时默认聚焦 **骨干**），把连续常规执行步收成 `+N 执行步` 折叠胶囊（搜索命中自动展开），并把子代理/Swarm 作为侧挂折叠簇（含评测/审查/调研/协作角色徽标，已完成分支不再误标红 `阻塞`），不打断主干因果流。
- **本场成果总账与阶段交接卡**：画布底部附带 **本场成果总账** 卡（汇聚最终定论、去重改动文件、方案/产物、`PR #N` 引用、已验证/待复验计数与未尽事项），顶栏 **成果** 按钮一键定位，支持 **复制总账**；每个阶段块头部也提供一键 **复制阶段交接卡**，方便直接带进新会话续接。
- **更顺手的画布交互**：
  - **悬停在白板上**（阶段块或步骤卡片区域）上下滚动：**以指针为中心放大 / 缩小**（`⌘/Ctrl + 滚轮` 在任意位置也可缩放）。
  - **悬停在白板之外的点阵空白处**上下滚动：**平移画布**。
  - **抓住白板或白板之外的任意位置拖拽**：均支持自由拖拽平移（移动 `< 4px` 仍判定为点击 / 双击卡片，互不干扰）。
- **更精准的思维链提取管线**：四端统一使用分级推理信号打分（自动跳过高熵密文块与客套追问、保留首/中/尾决策转向）、命令先失败后恢复标记（敏感信息自动脱敏）、防重复证据计数、子代理发现回流、长会话分块跨段锚点与白板上下文压缩分割线。
- **自适应排版与双向定位**：窄栏（`< 560px`）自动走纵向流与右侧绕行轨道，宽栏（`>= 560px`）依据视口宽高比自动求解 **2–6 列** 空间网格，同列紧凑堆叠并保持首行顶对齐，成果总账卡自动在三候选位置零重叠落位（见下图）；首屏结合实测 HUD 安全留白自动适应画布（窄高视口保底可读缩放），窗口尺寸变化时自动重新适应且尊重用户手动缩放与平移。底部向上展开的缩放菜单支持缩放预设、`骨干 | 全部` 切换、`适应画布`（`0` / `F`）、纵横切换与 **复制 Mermaid**。搜索与四分类筛选在白板上以聚光灯高亮并保留完整因果连线；单击卡片高亮上下游并弹出底部只读检验条（含结论、转向理由 / `thinking` 推理线索、单向引用与看目录原文），双击卡片切回目录并展开密度 3（DeepSeek Harness 直接跳回原消息）。

<p align="center">
  <img src="docs/components/thought-chain-board.webp" alt="Outline Sidebar 宽栏多列空间网格白板视图：阶段块、关键转向条、语义连线与缩放控制" width="760" />
</p>

### 全局思维链（`目录 | 白板 | 全局`）

切换顶栏第三个标签 **全局**，即可复用同一套 **Heptabase 式有界区块白板引擎**，在同一张画布上总览**当前宿主**的并行顶层会话（**1 个区块 = 1 条并行顶层会话**，严格同宿主隔离，自动过滤已挂在父会话下的子代理/Swarm worker 与后台 Refine 临时会话，避免重复与噪声）：

<p align="center">
  <img src="docs/components/global-thought-chain.webp" alt="实拍：全局思维链泳道白板，展示工作区与时间筛选、4 桶优先级排序、跨会话文件冲突与 PR 引用接力连线" width="780" />
</p>

- **连线颜色图例**：**红色实线（`冲突`）** = 同仓库两条并行会话改到了相同文件（未同时收口或改动间隔 ≤ 2 小时；同对会话多文件聚合成 1 条连线，如 `main.mjs +30`） · **蓝色虚线** = 同仓库错峰文件接力 · **琥珀虚线** = 同仓库共同引用 `PR #N` 或会话 ID 的交接关联 · **紫色实线** = 父子派生血缘。
- **4 桶优先级排序**：自动按 **待我介入**（阻塞/报错/待复验/未读唤醒） → **活跃中**（进行中或 15 分钟内活跃） → **有未决** → **已收口** 排布，跨工作树自动归一化到同一主仓库。
- **零模型成本硬证据连线**：自动识别并高亮跨会话**同文件冲突**（红色实线 + `冲突` 徽标）、**文件接力**、**父子派生**与 **`PR #N` 引用接力**（琥珀虚线），并汇总生成全局态势总账。
- **紧凑筛选与一键接回**：支持切换 `当前工作区 / 全部工作区`、`今日 / 近 7 天`、`全部 / 待我介入 / 有冲突`、**聚焦当前会话**、**复制全局态势 Markdown**；复用同一套自适应 2–6 列排版、五档渐进语义缩放、面包屑缩略图切换器与底部胶片刻度尺。Antigravity 下还支持用户显式点击 **串联脉络** 补全语义关联、卡片双击直跳原对话及跨会话单向「引用到当前对话」（不自动发送）。
- **Antigravity 左侧导航栏全屏白板（`Outline Board` / `/board`）**：可直接从左侧导航栏全屏打开全局思维链白板，点击任意会话卡片钻入单会话白板并一键返回全局视图，在宿主切会话或窗口重新聚焦时严格保持全局态边界。

### 顶栏版本更新按钮与浮层

顶栏最右侧新增常驻 **版本更新** 图标按钮（已最新为中性细线，发现新版本带低饱和赭石提示点，忽略横幅后仍保留淡角标）。点击即可弹出紧凑更新浮层，查看版本差异与最多 3 条纯文本更新要点，并支持 **重新检查**（10 秒防刷冷却）、打开 **发布说明**、**忽略此版本** 或一键 **填入升级指令**（单向填入输入框并复制剪贴板，绝不自动发送）。

<p align="center">
  <img src="docs/components/update-check-popover.webp" alt="实拍：顶栏版本更新图标按钮与紧凑更新浮层，包含版本差、更新要点与填入升级指令按钮" width="400" />
</p>

### 整理长对话结构（Refine）

**面板可见时自动增量整理，会使用模型额度。** 打开已结束的会话不会立即发起整理。绑定的会话完成新回复后，面板将新增轮次和已有话题摘要交给当前客户端的精排模型。工具执行、进度播报和等待确认不会触发整理。隐藏、关闭面板或切换会话会取消自动任务。失败后保留现有大纲，可点击 Refine 手动重试。WorkBuddy 自动整理失败时不会向对话发送请求。

点击右上角红框标出的第二个按钮 **Refine**，会在后台重新归纳长对话里的话题层级和任务状态（最多 3 层），并更新顶部会话标题，不往主对话发消息。底层采用稀疏输出、紧凑结构与长会话并发分段编排（支持预热常驻进程池），大幅缩短实际耗时；整理期间顶栏会显示**实时流式进度条**（阶段状态、已耗时、已生成阶段数与主题胶囊），在白板模式下可实时预览已完成的阶段块；完成后原有置顶项、改动文件、命令记录和子代理分支都会保留。包含实质性提问的轮次权重更高，不会被合并或隐藏。适合任务告一段落、回头梳理时使用。

<p align="center">
  <img src="docs/components/refine-semantic-topology.webp" alt="Outline Sidebar 右上角 Refine 按钮，用于在后台重新梳理长对话的话题层级和任务状态" width="380" />
</p>

### 问答分类：集中回看提问与回答

点击顶栏第二个 **问答** 分类，可以集中查看当前会话里你提出的所有问题和对应答案，方便事后逐条补齐理解。即使右下角停在默认的密度 1，问答分类也会直接展开每条回答，不折叠隐藏任何提问。

<p align="center">
  <img src="docs/components/qa-knowledge-debt-view.webp" alt="Outline Sidebar 问答分类：集中展示当前会话中的提问与展开的回答" width="420" />
</p>

### 顶部摘要栏、提醒与筛选

顶部固定显示当前话题、最新结论和待确认或报错项（子代理阻塞也会提到顶部）。下方提供 **全览 / 问答 / 结论 / 待定** 四个筛选分类、`/` 搜索和按文件筛选。

<p align="center">
  <img src="docs/components/resume-and-lenses.webp" alt="顶部摘要栏、子代理阻塞提醒、文件改动过期提示、顶栏按钮、筛选分类与文件筛选条" width="820" />
</p>

### 最多 3 层话题树与自动折叠

对话按话题归成最多 3 层，用 `▸` / `▾` / `•` 控制展开和折叠。同一层超过 5 轮时会自动折叠较早的轮次，置顶和标了重要度的条目保持按时间显示；发生上下文压缩前的旧话题会折叠并标注条数（`+N · ★`）。

<p align="center">
  <img src="docs/components/topic-tree-folding.webp" alt="最多 3 层话题树、压缩前话题折叠保留置顶项、时间分隔线与超过 5 轮自动折叠" width="490" />
</p>

### 右下角三档信息密度

点击或拖动右下角滑块，可以在三个密度等级之间切换：

- **密度 1（默认）**：只展开进行中的条目，减少编码时的干扰。
- **密度 2**：显示摘要，适合快速过一遍前面做过的事。
- **密度 3**：显示完整细节，展开改动文件、命令结果、方案或产物卡片和原始对话，适合回溯核对。

<p align="center">
  <img src="docs/components/density-slider-modes.webp" alt="右下角三档信息密度对比：密度 1 仅展开进行中、密度 2 摘要、密度 3 完整细节" width="840" />
</p>

### 8 种任务状态与行内操作栏

每行开头的图标反映当前运行状态（进行中、已暂停、出错、待确认、待复核等）。点击图标弹出状态选择器（支持恢复「自动」），`Shift+Click` 可快捷切换。点击 `…` 或右键会在当前行下方展开行内操作栏（状态 / 置顶 / 重要度 `0–3` / 引用 / 折叠），不会遮挡底部刻度尺。「引用」只把内容填进输入框或上下文，不会自动发送。

<p align="center">
  <img src="docs/components/status-and-actionbar.webp" alt="8 种任务状态选择器与行内操作栏（置顶、重要度星级、单向引用）" width="820" />
</p>

### 文件改动过期提示与原文详情

侧栏直接记录每轮改动的文件和命令结果，不额外消耗模型额度。如果后面的轮次改了旧结论依赖的文件，旧条目会标出 `待复验`（如 `⚠ ←#14`），点击可跳去查看改动轮次，测试重跑通过后提示自动清除。切到密度 3 后会显示方案和产物卡片（点「打开」即可在客户端打开）、命令记录和可展开的原始对话。

<p align="center">
  <img src="docs/components/evidence-stale-artifacts.webp" alt="文件改动过期提示、方案与产物卡片、命令记录与展开的原始对话详情" width="510" />
</p>

### 子代理与多任务分支

子代理和并行分支会折叠挂在发起轮次下方（子会话顶部有「返回主会话 ↗」入口），标出隔离工作区标记 `⎇`、所用模型简称和运行时长。后台分支有新回复时亮起 `● 新回报`；多个分支同时改到同一个文件时会提示 `同改此文件`，点击可直接打开对应子会话。

<p align="center">
  <img src="docs/components/swarm-worktree-wakeup.webp" alt="子代理分支树、主会话返回栏、隔离工作区标记、新回报提示与同改此文件提示" width="510" />
</p>

### 底部注意力刻度尺与上下文用量

底部 **注意力刻度尺** 把整场会话按时间排成一排色块，支持横向滚动和悬停预览。点击某一格只会逐层展开对应的那一条，不会收缩或打乱其他条目。发生过上下文压缩时会显示压缩分隔标记，点开可汇总引用压缩前的置顶项；右侧显示上下文用量（压缩前显示实际 `k` token，压缩后显示估算 `%`）。浅色与深色主题跟随客户端自动切换。

<p align="center">
  <img src="docs/components/attention-ruler-zipper.webp" alt="底部注意力刻度尺浅色主题（压缩分隔标记与估算用量 87%）和深色主题（悬停预览与实际 token 计数 64k）对比" width="640" />
</p>

### WorkBuddy Desktop 实拍与入口

在 **WorkBuddy Desktop** 中，Outline 以原生右侧面板标签页运行，打开时自动绑定当前会话；点击「引用」会直接往输入框插入原生引用标签（如 `[目录 TCP RST / #2 RST 是什么]`），不会自动发送消息。

<p align="center">
  <img src="docs/components/workbuddy-panel-overview.webp" alt="WorkBuddy Desktop 实拍：右侧原生 Outline 标签页与左下角输入框引用标签" width="820" />
</p>

## 快速安装

### 一键复制让 AI 帮你装

复制下面这段话，直接粘贴到你正在用的 Antigravity、Codex Desktop、WorkBuddy Desktop 或 DeepSeek Harness 对话框即可。AI 会先确认客户端并检查环境，再自动完成安装。

```text
请帮我安装 Outline Sidebar 插件（仓库：https://github.com/MatsuriMW/outline-sidebar ，最新发布：https://github.com/MatsuriMW/outline-sidebar/releases/latest ）。

请按以下步骤操作：
1. 先识别你当前运行的客户端（Google Antigravity / OpenAI Codex Desktop / WorkBuddy Desktop / DeepSeek Harness）；如果无法确定，或者想确认是否同时装多个客户端，先问我一次再继续。
2. 检查环境前置条件（Antigravity / WorkBuddy 需 Node.js 18+，Codex Desktop 需 Node.js 22+，DeepSeek Harness Web 需 Node.js 20+）。修改任何已有配置前先做好备份，不要删除或覆盖我已有的其他插件与数据。
3. 按对应客户端执行安装：
   - Google Antigravity：从 latest Release 下载 outline-sidebar-antigravity-*.zip（或 clone 仓库），解压后运行 agy plugin validate --strict ./outline-sidebar && agy plugin install ./outline-sidebar，再用 agy plugin list 确认已启用。
   - OpenAI Codex Desktop：clone 仓库到本地目录后运行 npm run sync:codex（会自动备份现有 Codex 配置并注册本地插件）。装完后问我是否需要开启自动绑定当前会话的辅助钩子（npm run sync:codex -- --install-hooks），并提醒我重启一次 Codex Desktop。
   - WorkBuddy Desktop：clone 仓库到本地目录后运行 npm run sync:workbuddy（会自动备份现有 WorkBuddy 配置、注册本地插件市场并安装启用 outline-sidebar；如装的是国际版可加 -- --target workbuddy-ai）。完成后提醒我重启一次 WorkBuddy Desktop，并告诉我在任意对话里说「打开右侧 Outline 面板」、点对话内 Outline 卡片，或在右上角「打开右侧面板 → 新标签页 → 产物」里勾选 Outline。
   - DeepSeek Harness：桌面端从 latest Release 下载 dsh-plugin-outline-sidebar-*.tgz，引导我在「插件 → 添加插件」中填入 file:/<绝对路径>/dsh-plugin-outline-sidebar-*.tgz（如需更新已有配置，先备份再改）并提醒我重启桌面端；Web 端 clone 仓库后运行 dsh plugin --profile web add link:./outline-sidebar。
4. 完成后告诉我安装结果、版本号，以及怎么打开右侧栏 Outline。
```

**手动下载安装包：**

- **Google Antigravity（`v1.9.2`）**：[`outline-sidebar-antigravity-v1.9.2.zip`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.9.2.zip)
- **OpenAI Codex Desktop（`v1.6.2`）**：[`outline-sidebar-codex-v1.6.2.zip`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-codex-v1.6.2.zip)
- **WorkBuddy Desktop（`v1.5.2`）**：[`outline-sidebar-workbuddy-v1.5.2.zip`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-workbuddy-v1.5.2.zip)
- **DeepSeek Harness（`v1.12.2`）**：[`dsh-plugin-outline-sidebar-1.12.2.tgz`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/dsh-plugin-outline-sidebar-1.12.2.tgz)
- [全部版本与校验文件（SHA-256）](https://github.com/MatsuriMW/outline-sidebar/releases/tag/v1.9.2)

### Google Antigravity

要求：**Node.js 18+** 与 `agy` 命令行工具。[如何打开 →](#open-antigravity)

```bash
curl -fLO https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-antigravity-v1.9.2.zip
unzip -o outline-sidebar-antigravity-v1.9.2.zip
agy plugin validate --strict ./outline-sidebar && agy plugin install ./outline-sidebar
```

<details>
<summary>从 Git 源码安装</summary>

```bash
git clone https://github.com/MatsuriMW/outline-sidebar.git
agy plugin validate ./outline-sidebar && agy plugin install ./outline-sidebar
```

</details>

### OpenAI Codex Desktop

要求：**Node.js 22+** 与 `codex` 命令行工具。安装脚本会先备份现有 Codex 配置。[如何打开 →](#open-codex)

```bash
git clone https://github.com/MatsuriMW/outline-sidebar.git
cd outline-sidebar && npm run sync:codex
```

装完后若此前已打开 Codex Desktop，请重启一次。

<details>
<summary>可选：独立压缩包与自动绑定当前会话</summary>

- 独立压缩包：[`outline-sidebar-codex-v1.6.2.zip`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-codex-v1.6.2.zip)（解压至 `~/.codex/local-marketplaces/outline-sidebar/plugins/outline-sidebar`）。
- 开启 `/outline` 自动绑定当前会话的辅助钩子（首次安装后请在 Codex 设置的 Hooks 页面批准一次）：

```bash
npm run sync:codex -- --install-hooks
```

</details>

### WorkBuddy Desktop

要求：**Node.js 18+**。[如何打开 →](#open-workbuddy)

**方式一：复制下面这段话发给 WorkBuddy，让它帮你装**

```text
请帮我安装 Outline Sidebar 插件的 WorkBuddy 版（仓库：https://github.com/MatsuriMW/outline-sidebar ）。
请按以下步骤操作：
1. 检查本机 Node.js（需 18+），在合适的本地目录 clone 仓库（如已有则 git pull 更新）。
2. 进入仓库根目录运行 `npm run sync:workbuddy`（会自动备份现有 WorkBuddy 配置、注册本地插件市场并安装启用 outline-sidebar）。
3. 不要删除或覆盖我已有的其他插件与数据。
4. 完成后告诉我安装结果、版本号，并提醒我重启一次 WorkBuddy Desktop；重启后告诉我如何打开右侧 Outline 面板（例如说「打开右侧 Outline 面板」、点对话内的 Outline 卡片，或在右上角「打开右侧面板 → 新标签页 → 产物」里勾选 Outline）。
```

**方式二：在终端运行两条命令**

```bash
git clone https://github.com/MatsuriMW/outline-sidebar.git
cd outline-sidebar && npm run sync:workbuddy
```

安装完成后重启一次 **WorkBuddy Desktop**。

<details>
<summary>可选：独立压缩包、国际版与直连模式</summary>

- 独立压缩包：[`outline-sidebar-workbuddy-v1.5.2.zip`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/outline-sidebar-workbuddy-v1.5.2.zip)（解压至 `~/.workbuddy/local-marketplaces/outline-sidebar/plugins/outline-sidebar`）。
- 国际版 WorkBuddy AI：`npm run sync:workbuddy -- --target workbuddy-ai`
- 同时安装国内版与国际版：`npm run sync:workbuddy -- --target all`
- 直连模式（不走本地插件市场）：`npm run sync:workbuddy -- --mcp-direct`

</details>

### DeepSeek Harness

- **桌面端**：下载 [`dsh-plugin-outline-sidebar-1.12.2.tgz`](https://github.com/MatsuriMW/outline-sidebar/releases/latest/download/dsh-plugin-outline-sidebar-1.12.2.tgz)，在「插件 → 添加插件」中填入 `file:/绝对路径/dsh-plugin-outline-sidebar-1.12.2.tgz`，启用后重启桌面端。[如何打开 →](#open-dsh)

<details>
<summary>Web 端安装</summary>

要求 **Node.js 20+**（推荐 22.19+）：

```bash
git clone https://github.com/MatsuriMW/outline-sidebar.git
dsh plugin --profile web add link:./outline-sidebar
dsh web
```

</details>

## 怎么使用

### 在哪里打开

<a id="open-antigravity"></a>
#### Google Antigravity

- 新对话首次回复末尾会自动给出打开右侧栏的链接；也可以随时输入 `/outline` 打开。
- 打开右侧栏后，可在 **扩展插件 → Outline** 中进入；建议右键标签页选择 **固定标签页（Pin Tab）** 常驻，避免切换文件时标签页被顶掉。
- 需要跨会话全局视角时，可直接从左侧导航栏打开 **Outline Board**（`/board`）全屏全局白板，支持点击会话钻入单会话白板并一键返回。

<p align="center">
  <img src="docs/components/entry-antigravity.webp" alt="Google Antigravity 中打开 Outline 的入口：右侧栏扩展插件菜单中的 Outline，以及标签页右键固定标签页" width="520" />
</p>

<a id="open-codex"></a>
#### OpenAI Codex Desktop

- 在右侧面板点击 `+` 打开新标签页，在「打开」列表中选择 **Outline**，或在对话里输入 `/outline`。
- 如果入口未自动关联当前会话，可在面板顶部的会话选择列表中手动绑定（安装时加 `--install-hooks` 可开启自动绑定）。

<p align="center">
  <img src="docs/components/entry-codex.webp" alt="OpenAI Codex Desktop 中打开 Outline 的入口：右侧面板新标签页打开列表中的 Outline 与会话认知目录标签页" width="580" />
</p>

<a id="open-workbuddy"></a>
#### WorkBuddy Desktop

- 在任意对话中输入「打开右侧 Outline 面板」（或 `/outline`），再点击对话内的 **Outline** 卡片；或在右上角「打开右侧面板 → 新标签页 → 产物」里勾选 **Outline**。
- 面板打开后自动绑定当前会话，点击顶部标题可手动切换。

<p align="center">
  <img src="docs/components/entry-workbuddy.webp" alt="WorkBuddy Desktop 中打开 Outline 的入口：对话内卡片与右侧面板新标签页产物列表中的 Outline 勾选框" width="580" />
</p>

<a id="open-dsh"></a>
#### DeepSeek Harness

- 点击对话顶栏的「打开/收起会话目录」图标，或在右侧栏切换到 **目录** 标签页，也可以在对话中输入 `/outline`（同时输出当前大纲文本）。
- 窗口全屏或近满屏时打开会话会自动展开右侧栏并默认进入白板视图。

<p align="center">
  <img src="docs/components/entry-dsh.webp" alt="DeepSeek Harness 中打开 Outline 的入口：对话顶栏会话目录开关与右侧栏目录标签页" width="580" />
</p>

### 面板功能入口速查

<p align="center">
  <img src="docs/components/panel-controls-map.webp" alt="Outline Sidebar 面板功能入口编号标注图：三视图切换、顶栏 6 枚图标按钮、3 秒回魂卡、四分类筛选与搜索、轮次卡片行内操作、注意力刻度尺与三档密度滑块" width="760" />
</p>

| 区域 | 入口位置 | 作用 |
|---|---|---|
| **顶部栏** | `目录 \| 白板 \| 全局`（序号 `1`） | 在 3 层结构目录、单会话 **Heptabase 式区块白板** 与同宿主并行 **全局** 白板间切换（`B` 快捷键切换目录/白板） |
| **顶部栏** | 左侧会话标题（Codex / WorkBuddy） | 点击可手动切换或绑定当前会话 |
| **顶部栏** | 右侧 6 枚图标（序号 `2`） | 依次为：`中/EN` 语言切换 · 刷新同步 · **Refine**（后台整理与图谱精排，⇧点击强制全量） · 复制当前视图 Markdown · 全部展开/折叠 · **版本更新**（查看版本差、更新要点、10s 冷却重新检查与单向填入升级指令） |
| **目录视图** | 顶部 3 秒回魂卡（序号 `3`） | 置顶展示当前话题、最新定论、待确认/报错锚点与子代理阻塞提醒 |
| **目录视图** | 四分类透镜 + `/` 搜索（序号 `4`） | 切换 **全览 / 问答 / 结论 / 待定**，右侧按关键字即时检索 |
| **目录视图** | 轮次行首图标 & `…` / 右键（序号 `5`） | 行首切换 8 种状态（`Shift+Click` 快切）；`…` 或右键展开行内操作栏（状态 / 置顶 / 重要度 `0–3` / 单向引用 / 折叠） |
| **单会话白板** | 居中面包屑、定位条与底部胶片刻度尺 | 顶部居中暗色磨砂面包屑 + `80×48` 缩略图切换器（`[` / `]` 切换阶段）；右上角定位 **当前任务**（`G` / `C`）、**待处理**（`A` / `!`）、**转向**（`P`）、**成果**（`O`）；底部胶片刻度尺（`< / >`、`← / →` 步进与预览卡）与向上展开的缩放菜单（缩放预设、`骨干 \| 全部`、纵横切换、`适应画布` `0` / `F`、**复制 Mermaid**） |
| **全局白板** | 全局筛选栏 & 会话块右上角 `↗` | 切换 `当前工作区 / 全部工作区`、`今日 / 近 7 天`、`全部 / 待我介入 / 有冲突`；支持 **聚焦当前会话**、**串联脉络**（AGY 显式触发）、复制全局态势 Markdown、双击/点 `↗` 跳回对应对话与跨会话单向引用 |
| **底部栏** | 注意力刻度尺（序号 `6`） | 按轮次排布并含压缩拉链标记（点击可汇总引用压缩前置顶项）；单击某格只逐层展开对应条目 |
| **底部栏** | 右下角滑块 & 用量条（序号 `7`） | 在密度 1（仅进行中）/ 2（摘要）/ 3（完整细节）间切换，并显示上下文 token / `%` 用量 |

### 常用操作

| 操作 | 效果 |
|---|---|
| **点击行首状态图标** / **`Shift+Click`** | 弹出 8 状态选择器（含恢复「自动」） / 在「待办 → 进行中 → 已完成」间快捷切换 |
| **单击标题行** | 折叠或展开子项与摘要（折叠后的父节点在右侧显示条数） |
| **双击标题行** | **DeepSeek Harness**：直接滚动聊天区到对应消息并高亮。**Antigravity / Codex / WorkBuddy**：展开该轮完整详情并复制定位文本片段，切到对话区按 `Ctrl+F`（macOS 为 `Cmd+F`）粘贴即可定位；双击子代理分支直接打开子会话 |
| **点击标题下的文件行** | 展开改动文件与命令记录；点击具体文件可在客户端或系统中打开 |
| **点击 `…` 或右键卡片** | 在当前行下方展开行内操作栏（状态 / 置顶 / 重要度 `0–3` / 引用 / 折叠）；「引用」只填进输入框或上下文，不会自动发送 |
| **顶栏图标按钮** | 刷新同步 · 后台整理（**Refine**） · 复制当前视图 Markdown · 全部展开或折叠 · **版本更新检查/浮层** |
| **右下角密度滑块** | 在密度 1（仅进行中）/ 密度 2（摘要）/ 密度 3（完整细节）间切换 |
| **底部注意力刻度尺** | 默认定位在最右侧最新一轮，竖滚轮可横向滚动；点击某一格只会逐层展开对应的那一条 |
| **顶栏 `目录 \| 白板 \| 全局` 切换**（全四端） | 在 3 层结构目录、单会话思维链白板与同宿主并行会话 **全局** 泳道白板间切换（也可按 `B` 在目录/白板间快切）。全屏打开时默认进入白板 |
| **键盘快捷键**（全四端） | `/` 搜索、`B` 切换目录/白板、`0`/`F` 适应白板画布、`←/→` 白板胶片刻度尺步进卡片、`[/]` 切换阶段、`G/C` 当前任务、`A/!` 待处理、`P` 关键转向、`O` 成果、`Esc` 关闭菜单/浮层/检验条、`↑/↓` 上下移动、`Enter` 展开或折叠（已适配中文输入法） |

### 斜杠命令

- `/outline`：打开当前会话的右侧栏（DeepSeek Harness 上同时输出 Markdown 文本）。
- `/outline global` 打开全局白板。面板左侧保留会话导航，点击可定位到对应区块。窄屏以编号显示，悬停可读标题和关键进展。普通面板切回目录后仍可用，点击 ‹ 收起。Antigravity 也可从客户端左栏打开独立白板。
- `/outline export [路径]`：按当前筛选（全览 / 问答 / 结论 / 待定）导出为 Markdown。
- `/outline regroup`：按话题重新归类父子层级（最多 3 层）。
- `/outline clear`：清空当前会话的大纲目录。

## 各客户端差异

| 对比项 | Google Antigravity | OpenAI Codex Desktop | WorkBuddy Desktop | DeepSeek Harness |
|---|---|---|---|---|
| 打开方式 | 首次回复链接 / `/outline` / 左侧栏 `Outline Board`（`/board`） | 右侧面板 / `/outline` | 对话内卡片 / 右侧新标签页 / 「打开右侧 Outline 面板」 | 右侧栏 / `/outline` |
| 会话绑定 | 自动绑定当前会话 | 手动选择或安装辅助钩子后自动绑定 | 自动绑定当前会话，点击标题可切换 | 自动绑定当前会话 |
| 双击定位原文 | 展开详情并复制片段，配合 `Ctrl+F`（`Cmd+F`）查找 | 展开详情并复制片段，配合 `Ctrl+F`（`Cmd+F`）查找 | 展开详情并复制片段，配合 `Ctrl+F`（`Cmd+F`）查找 | 直接滚动聊天区到原消息并高亮 |
| 引用方式 | 写入剪贴板或上下文，不自动发送 | 写入剪贴板或上下文，不自动发送 | 插入原生输入框引用标签，不自动发送 | 写入输入框草稿和剪贴板，不自动发送 |
| Refine 整理 | 后台流式静默整理（进度条 + 实时预览 + 语义图谱） | 后台流式静默整理（进度条 + 实时预览 + 语义图谱） | 优先后台流式静默整理（进度条 + 实时预览）；CLI 未登录时自动改为对话内整理 | 使用当前会话模型流式整理（进度条 + 实时预览 + 语义图谱） |
| 只读思维链白板 | 支持（全屏默认白板 / `B`，自适应 2–6 列、五档语义缩放、缩略图切换器、胶片刻度尺、血缘高亮） | 支持（全屏默认白板 / `B`，自适应 2–6 列、五档语义缩放、缩略图切换器、胶片刻度尺、血缘高亮） | 支持（全屏默认白板 / `B`，自适应 2–6 列、五档语义缩放、缩略图切换器、胶片刻度尺、血缘高亮） | 支持（全屏自动展开右侧栏并以白板打开 / `B`，自适应 2–6 列、五档语义缩放、缩略图切换器、胶片刻度尺、血缘高亮） |
| 全局思维链（同宿主） | 完整支持（硬证据冲突边 + 显式串联 + 直跳对话 + 左侧栏全屏 `/board` 钻入返回） | 支持（硬证据冲突边 + 筛选 + 复制总账） | 支持（硬证据冲突边 + 筛选 + 复制总账） | 支持（硬证据冲突边 + 筛选 + 复制总账） |
| 显式版本更新浮层 | 支持（顶栏图标 + 更新要点 + 单向填入指令） | 支持（顶栏图标 + 更新要点 + 单向填入指令） | 支持（顶栏图标 + 更新要点 + 单向填入指令） | 支持（顶栏图标 + 更新要点 + 单向填入指令） |

## 隐私与安全

- 大纲按会话单独保存在本机，最多保留最近 100 个会话。全局视图在本机汇总同一客户端的会话，每 6 秒检查更新。自动精排只处理当前绑定的会话。在 Antigravity 中点击「串联脉络」才会把多个会话的目标、关键转向及理由、最新结论、待定项和文件线索交给模型。
- **不读取登录凭证**：不读取、提取或转发账号令牌、密码或其他内部凭证。
- **不替你自动发消息**：「引用」只把所选条目放进输入框草稿或上下文，由你自己决定是否发送。
- **可选的后台版本检查**：后台每 12 小时检查一次对应客户端是否有新版本，只读取公开发布信息，不上传任何对话或个人数据；发现新版本时会在顶部显示可关闭的提示条。设置环境变量 `OUTLINE_UPDATE_CHECK=0` 可以关闭。

## 旧版归档（Claude Code）

**Claude Code** 版本（`v0.15.0`）已停止维护，不再开发新功能。历史安装命令保留如下：

```text
/plugin install outline-sidebar --marketplace MatsuriMW/outline-sidebar
```

![Claude Code 桌面版五个代表视图一览：需要我做的、问题与结论、我让它做的、它已做的、技术信息](docs/views-showcase.png)

*上图为 Claude Code 桌面版实拍的 5 个代表视图；现役四个客户端在此基础上收敛为更轻量的 3 层结构大纲。*

## 许可证

代码采用 **AGPL-3.0**（`AGPL-3.0-only`）许可证，见 [LICENSE](LICENSE) 与 [NOTICE](NOTICE)。图标来源与对应许可证见 [fonts/LICENSES.md](fonts/LICENSES.md)。
