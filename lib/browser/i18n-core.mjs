// Zero-import shared i18n Single Source of Truth for all 4 hosts.
// Stratified into: (1) locale resolution, (2) domain glossaries,
// (3) canonical UI message catalog, and (4) formatter / translator helpers.

// ---------------------------------------------------------------------------
// 1. Locale Resolution Layer
// ---------------------------------------------------------------------------

export const SUPPORTED_LOCALES = ['zh', 'en'];
export const LANG_PREF_MODES = ['auto', 'zh', 'en'];
export const LANG_STORAGE_KEY = 'outline-sidebar:lang-pref';

const PLACEHOLDER_TITLES = new Set([
  '会话认知目录',
  '会话目录',
  'Session Outline',
  'Outline',
  'Whiteboard'
]);

const CJK_RE = /[\u3400-\u9fff]/g;
const LATIN_RE = /[A-Za-z]/g;

export function normalizeLocale(raw) {
  if (typeof raw !== 'string') return '';
  const s = raw.trim();
  if (!s) return '';
  if (/^zh/i.test(s)) return 'zh';
  if (/^en/i.test(s)) return 'en';
  return '';
}

export function normalizeLangPref(raw) {
  if (typeof raw !== 'string') return 'auto';
  const s = raw.trim().toLowerCase();
  if (s === 'zh' || s === 'en' || s === 'auto') return s;
  return 'auto';
}

function stripCodeAndPaths(text) {
  return String(text || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/(?:\/[A-Za-z0-9._-]+){2,}/g, ' ')
    .replace(/[A-Za-z]:\\[^\s]+/g, ' ')
    .replace(/\b[A-Za-z0-9._-]+\.(?:mjs|cjs|js|ts|tsx|jsx|json|md|py|rs|go|swift|css|html|yml|yaml|toml|sql|sh)\b/gi, ' ');
}

export function detectContentLocale(nodes, title = '') {
  const parts = [];
  const cleanTitle = String(title || '').trim();
  if (cleanTitle && !PLACEHOLDER_TITLES.has(cleanTitle)) {
    parts.push(cleanTitle);
  }
  const list = Array.isArray(nodes) ? nodes : [];
  let sampled = 0;
  let totalLen = parts.join(' ').length;
  for (let i = 0; i < list.length && sampled < 24 && totalLen < 3000; i += 1) {
    const n = list[i];
    if (!n || n.isTopicGroup) continue;
    sampled += 1;
    for (const field of [n.title, n.question, n.conclusion, n.userPreview]) {
      if (typeof field === 'string' && field.trim()) {
        const piece = field.trim();
        parts.push(piece);
        totalLen += piece.length;
        if (totalLen >= 3000) break;
      }
    }
  }
  if (parts.length === 0) return '';
  const cleaned = stripCodeAndPaths(parts.join(' ').slice(0, 3000));
  const cjk = (cleaned.match(CJK_RE) || []).length;
  const latin = (cleaned.match(LATIN_RE) || []).length;
  if (cjk >= 4 || (cjk >= 2 && cjk / Math.max(1, cjk + latin) >= 0.15)) {
    return 'zh';
  }
  if (latin >= 12 && cjk < 2) {
    return 'en';
  }
  return '';
}

export function resolveUiLocale({
  pref = 'auto',
  hostLocale = '',
  hostExplicit = false,
  contentLocale = '',
  systemLocale = ''
} = {}) {
  const normPref = normalizeLangPref(pref);
  if (normPref === 'zh' || normPref === 'en') return normPref;
  const normHost = normalizeLocale(hostLocale);
  // Why: explicit Chinese host config wins even over English code-heavy chats;
  // an explicit English OS/host config still lets a Chinese conversation render in pure Chinese.
  if (hostExplicit && normHost === 'zh') return 'zh';
  const normContent = normalizeLocale(contentLocale);
  if (normContent) return normContent;
  if (normHost) return normHost;
  const normSys = normalizeLocale(systemLocale);
  if (normSys) return normSys;
  return 'zh';
}

export function nextLangPref(currentPref, resolvedLang, autoFallbackLang) {
  const cur = normalizeLangPref(currentPref);
  const autoRes = normalizeLocale(autoFallbackLang) || normalizeLocale(resolvedLang) || 'zh';
  const opp = autoRes === 'zh' ? 'en' : 'zh';
  if (cur === 'auto') return opp;
  if (cur === opp) return autoRes;
  return 'auto';
}

// ---------------------------------------------------------------------------
// 2. Structured Domain Glossaries Layer
// ---------------------------------------------------------------------------

export const PHASE_LABELS = {
  zh: {
    explore: '探索',
    hypothesize: '假设',
    pivot: '转向',
    build: '实现',
    verify: '验证',
    decide: '定论',
    '': '阶段'
  },
  en: {
    explore: 'Explore',
    hypothesize: 'Hypothesize',
    pivot: 'Pivot',
    build: 'Build',
    verify: 'Verify',
    decide: 'Decide',
    '': 'Stage'
  }
};

export const STEP_LABELS = {
  zh: {
    goal: '目标',
    question: '提问',
    hypothesis: '假设',
    finding: '发现',
    pivot: '转向',
    decision: '定论',
    action: '行动',
    blocker: '阻塞',
    '': ''
  },
  en: {
    goal: 'Goal',
    question: 'Question',
    hypothesis: 'Hypothesis',
    finding: 'Finding',
    pivot: 'Pivot',
    decision: 'Decision',
    action: 'Action',
    blocker: 'Blocker',
    '': ''
  }
};

export const BRANCH_ROLE_LABELS = {
  zh: {
    verify: '评测',
    review: '审查',
    explore: '调研',
    swarm: '协作',
    worker: '子任务'
  },
  en: {
    verify: 'Verify',
    review: 'Review',
    explore: 'Research',
    swarm: 'Swarm',
    worker: 'Subagent'
  }
};

export const STATUS_LABELS = {
  zh: {
    TODO: '待办',
    DOING: '进行中',
    PAUSED: '暂停',
    TOREVIEW: '待验收',
    NEEDOK: '等批准',
    ERRORED: '出错',
    DONE: '已完成',
    CANCELLED: '已取消'
  },
  en: {
    TODO: 'Todo',
    DOING: 'Doing',
    PAUSED: 'Paused',
    TOREVIEW: 'To Review',
    NEEDOK: 'Needs OK',
    ERRORED: 'Errored',
    DONE: 'Done',
    CANCELLED: 'Cancelled'
  }
};

export const STATUS_GROUP_LABELS = {
  zh: {
    active: '执行中',
    attention: '待我处理',
    done: '已了结'
  },
  en: {
    active: 'Active',
    attention: 'Needs attention',
    done: 'Completed'
  }
};

// ---------------------------------------------------------------------------
// 3. Canonical UI Message Catalog Layer
// ---------------------------------------------------------------------------

export const UI_MESSAGES = {
  zh: {
    title: 'Whiteboard',
    description: '通过三层会话目录和只读白板查看任务、关键决定、文件改动与验证状态。',
    tabTitle: 'Whiteboard',
    guideTitle: 'Whiteboard',
    guideDescription: '查看当前会话的三层话题结构、敲定结论与待复验项',
    toggleShortcut: '打开/收起 Whiteboard',
    noActiveSession: '当前无打开会话',
    sparkClickTip: '点击展开此条',
    blockedTag: '阻塞',
    gateTag: '阻塞',
    defaultTitle: '会话认知目录',
    viewModeLabel: '视图模式',
    fold: '收起',
    unfold: '展开',
    all: '全览',
    qa: '问答',
    qaTip: '用户提问与答案（梳理知识债务）',
    qaTag: '问',
    qaAnsTag: '答',
    qaEmpty: '当前会话暂无用户提问记录',
    qaNoAnswer: '暂无整理好的回答（双击查看原文）',
    conc: '结论',
    open: '待定',
    search: '筛选目录… ( / )',
    clearFileFilter: '清除文件筛选',
    topic: '话题',
    decided: '定论',
    pending: '待决',
    staleTag: '复验',
    sub: '子会话',
    swarm: '协作',
    stale: '待复验',
    verifiedTip: '已通过命令验证',
    quote: '引用',
    concKind: '结论',
    openKind: '待定',
    prefix: '目录',
    quotedMsg: '已预填至输入框并复制锚点',
    toastQuoted: '已引用至对话上下文并复制锚点',
    copyMd: '复制 Markdown',
    copiedMd: '已复制当前视图 Markdown',
    refresh: '刷新',
    densityLabel: '显示密度',
    densityTip: '切换显示密度（概览 / 结论 / 全细节）',
    densityCycleTip: '点击循环切换密度',
    density1Hint: '拖动或点击切换',
    density2Hint: '含结论与产物摘要',
    density3Hint: '含证据与原始对话',
    densityStop1: '密度 1',
    densityStop2: '密度 2',
    densityStop3: '密度 3',
    refine: '精细化',
    refining: '整理中…',
    refineDone: '目录与白板已整理完成',
    refineDoneBoardAction: '看白板',
    refineSent: '正在整理为 3 层目录…',
    refineFail: '整理失败，已保留原目录',
    refineStagePreparing: '正在读取对话与推理线索…',
    refineStageAnalyzing: '模型正在分析话题结构…',
    refineStageStreaming: '正在生成阶段与卡片…',
    refineStageLinking: '正在梳理语义连线与转折…',
    refineStageApplying: '正在合并标记与证据…',
    refineStreamIncPrefix: '增量 ',
    refineStreamBuilt: '已整理 {topics} 个阶段',
    refineStreamTurnsSuffix: ' · {done}/{total} 轮',
    refineStreamIncStart: '正在增量整理新增 {n} 轮…',
    viewTree: '目录',
    viewBoard: '白板',
    viewBoardTip: '思维链白板 (B)',
    viewTreeTip: '认知目录 (B)',
    toastMermaidCopied: '已复制 Mermaid 流程图代码',
    boardEmptyUnbound: '当前面板未绑定具体会话。',
    boardDraftHint: '启发式草图 · 点「精细化」生成语义连线与转折',
    boardDraftRefiningHint: '正在流式整理思维链与语义连线…',
    boardEmptyWait: '会话尚无轮次，发送消息并刷新后将自动生成思维链白板。',
    boardPivotsTitle: '关键转向',
    boardCollapse: '收起',
    boardExpand: '展开',
    boardZoomOut: '缩小',
    boardZoomIn: '放大',
    boardZoomReset: '重置缩放',
    boardFit: '适应画布 (F)',
    boardToHorizontal: '切换横向网格',
    boardToVertical: '切换纵向流',
    boardCopyMermaid: '复制 Mermaid',
    boardWhyLabel: '转向理由',
    boardWhyShort: '理由',
    boardThinkingLabel: '推理线索',
    boardConcLabel: '结论',
    boardReveal: '看目录原文',
    boardOpenFile: '打开文件',
    boardOpenChat: '打开子会话 ↗',
    boardTailTag: '未精排',
    boardModeSpine: '骨干',
    boardModeFull: '全部',
    boardOutcomeJump: '成果',
    boardOutcomeTitle: '本场成果总账',
    boardOutcomeDecisions: '最终定论',
    boardOutcomeDeliverables: '实质产出',
    boardOutcomeOpen: '未尽事项',
    boardCopyStage: '复制阶段交接卡',
    boardCopyOutcome: '复制总账',
    toastStageCopied: '已复制该阶段思维交接卡',
    toastOutcomeCopied: '已复制本场成果总账',
    boardSupersededTag: '已转向',
    boardStageDefault: '阶段',
    boardStageFallback: '阶段 {n}',
    boardLocateCurrent: '当前任务',
    boardLocateCurrentLive: '正在进行',
    boardLocateCurrentTip: '一键定位当前正在做的任务块',
    boardLocateAttention: '待处理',
    boardLocateAttentionTip: '定位下一个阻塞、出错或待复验卡片',
    boardLocateStageTip: '点击定位并居中该阶段块',
    boardStageActiveBadge: '进行中',
    boardStageCurrentBadge: '当前',
    boardCollapseOthers: '聚焦当前',
    boardExpandAllBlocks: '展开阶段',
    boardCollapseBlock: '收起此阶段',
    boardExpandBlock: '展开此阶段',
    boardCollapsedMeta: '{steps} 步',
    boardCollapsedDecisions: '{n} 定论',
    boardCollapsedPivots: '{n} 转向',
    boardFoldRoutine: '+{n} 执行步',
    boardSubagentsLabel: '{n} 子任务',
    boardSubagentsCollapse: '收起 {n} 子任务',
    autoRefineTip: '可见时每轮结束自动增量精排，使用模型额度',
    refineIncrementalTip: '增量整理新增轮次（⇧点击强制全量重排）',
    openConv: '打开 ↗',
    openConvFull: '打开会话 ↗',
    backToParent: '返回主会话 ↗',
    copiedConvId: '已复制子会话 ID',
    openedFile: '已在侧栏打开 {name}',
    copiedFile: '已复制文件路径',
    drawerPrompt: '提问 / 简报',
    drawerReply: '结论 / 回复',
    drawerFiles: '改动文件',
    drawerCmds: '命令证据',
    pin: '置顶',
    unpin: '取消置顶',
    pinnedTag: '置顶',
    pinnedShort: '已置顶',
    importance: '重要度',
    impNone: '无',
    imp1: '1 · 低',
    imp2: '2 · 中',
    imp3: '3 · 高',
    rulerName: '注意力刻度尺',
    moreMenu: '更多（置顶 / 重要度 / 引用 / 折叠）',
    synced: '已同步 · {n} 轮',
    syncedEmpty: '暂无可同步对话记录',
    detail1: '密度 1 · 仅展开进行中',
    detail2: '密度 2 · 中景摘要',
    detail3: '密度 3 · 近景全细节',
    unbound: '当前面板未绑定具体会话，请在单个对话右侧栏打开目录面板。',
    empty: '发送首条消息后会自动同步本会话目录；也可点「刷新」立即读取。',
    noMatch: '当前过滤条件下无匹配目录项',
    more: '··· 展开更早 {n} 轮同话题记录',
    less: '− 收起早期记录',
    footer: '{t} 话题 / {r} 轮',
    titleRowTip: '单击折展（1↔2）· 双击跳转到对话原文',
    titleRowTipDensity3: '单击折展（1↔2）· 双击切至密度 3',
    branchRowTip: '单击折叠/展开 · 双击打开子会话',
    statusTip: '{label} · 点击切换状态 · ⇧点击快捷流转',
    statusAuto: '自动',
    statusPickerTitle: '切换状态',
    foldedCountTip: '已折叠 {n} 项，点击展开',
    jumpedChat: '已跳转到对话原文位置',
    jumpFallbackCopied: '已展开原文详情并复制定位片段（⌘F 定位）',
    drawerCopied: '已展开原文并复制定位片段（对话区 ⌘F 粘贴定位）',
    drawerOpened: '已展开至密度 3',
    noOriginalText: '该条目暂无原文片段',
    failed: '操作失败，请重试',
    openCountLabel: '{n} 待定',
    openShort: '{n}待',
    cmdFailLabel: '{n} 失败',
    detailsMoreBtn: '细节 ▾',
    rawOpenBtn: '查看原始对话 ▾',
    rawCloseBtn: '收起原始对话 ▴',
    longExpandBtn: '＋ 展开全文',
    longCollapseBtn: '− 收起全文',
    compactedTag: '已压缩',
    compactedBadgeTip: '位于上次上下文压缩前',
    compactedNote: '已压缩 · 位于上次上下文压缩前，如需模型参考请点「引用」',
    branchTracker: '子任务',
    branchBlocked: '需处理',
    wakeupLabel: '新回报',
    wakeupTip: '后台分支刚异步回报，点击查看后清除',
    planLabel: '方案',
    artifactLabel: '产物',
    openBtn: '打开',
    conflictLabel: '同改此文件：',
    worktreeTip: '隔离工作区：{ws}（尚未并回主目录）',
    elapsedTip: '已运行时长',
    staleCauseTip: '因 #{turn} 修改 {file} 过期，点击跳转溯源',
    staleCausePill: '← #{turn} 改动',
    filterFilePrefix: '筛选文件：',
    filterFileBtnTip: '点击筛选所有触碰此文件的 {n} 轮',
    turnsCount: '{n}轮',
    filesCount: '{n} 文件',
    toastZipperQuoted: '已汇总引用压缩点前锚点（未自动发送）',
    toastZipperEmpty: '压缩点前暂无可引用的置顶项或结论',
    statusGroupActive: '执行中',
    statusGroupAttention: '待我处理',
    statusGroupDone: '已了结',
    zipperInfo: '压缩点 #{index} · 前 {turns} 轮已折叠',
    zipperAria: '上下文压缩点 #{index}，前 {turns} 轮已折叠',
    zipperHoverTitle: '上下文压缩点 #{index} · 前 {turns} 轮已折叠进摘要',
    zipperHoverHint: '点击可汇总引用置顶锚点',
    zipperQuotePins: '引用压缩点前 {n} 条置顶锚点',
    zipperQuoteConc: '引用压缩点前最近结论',
    ctxTokensOnly: '上下文已累计 {used} 词元',
    ctxUnknownCap: '窗口上限未知 · 首次压缩后启用估算',
    ctxAdaptiveSuffix: '，压缩阈值估算',
    ctxUsedExact: '上下文窗口已用 {pct}%（{used}{cap}）',
    ctxHintNormal: '正常范围',
    ctxHintWarm: '85%+ 接近自动压缩，可先置顶关键结论',
    ctxHintHigh: '90%+ 即将触发上下文压缩',
    pickThreadTitle: '选择当前 {host} 会话',
    pickThreadHint: '点击下方会话绑定到本右侧面板（严格单会话隔离，绝不串台）',
    pickThreadEmpty: '暂无最近 {host} 会话，发送消息后点刷新。',
    switchThreadTip: '切换绑定的 {host} 会话',
    loadingThreads: '正在读取会话列表…',
    updateAvailable: '有新版本 v{v}',
    updateTip: '当前 v{cur} → 最新 v{next}',
    updateCopyPrompt: '升级指令',
    updateNotes: '详情 ↗',
    updateDismiss: '忽略此版本',
    updatePromptCopied: '已复制升级指令，粘贴给对话即可升级',
    updateOpened: '已打开更新发布页',
    updateBtnTip: '检查更新（当前 v{v}）',
    updateBtnNewTip: '有新版本 v{v} · 点击查看',
    updateBtnDismissedTip: '有新版本 v{v}（已忽略横幅）· 点击查看',
    updateCheckBtn: '检查更新',
    updateRecheckBtn: '重新检查',
    updateChecking: '正在检查…',
    updateUpToDate: '已是最新 v{v}',
    updateCheckFailed: '检查失败，请稍后重试',
    updateCheckDisabled: '已禁用自动检查',
    updateNotesLabel: '发布说明',
    updateInsertPrompt: '填入升级指令',
    updatePromptInserted: '已填入输入框并复制升级指令',
    updateVersionDiff: '当前 v{cur} → 最新 v{next}',
    updateHighlightsTitle: '更新要点',
    viewGlobal: '全局',
    viewGlobalTip: '全局思维链（当前宿主并行会话）',
    globalScopeSplit: '当前分屏',
    globalSplitUnavailable: '暂未识别到当前分屏。分屏恢复后会自动更新。',
    globalScopeWorkspace: '当前工作区',
    globalScopeAll: '全部工作区',
    globalTimeToday: '今日',
    globalTime7d: '近 7 天',
    globalFilterAll: '全部',
    globalFilterAttention: '待我介入',
    globalChoresToggle: '含事务',
    globalAutoExpandedAll: '当前工作区会话较少，已自动切至全部工作区',
    globalFocusCurrent: '聚焦当前会话',
    globalCopyMd: '复制全局思维链 Markdown',
    globalCopiedMd: '已复制全局思维链 Markdown',
    globalEmpty: '当前筛选条件下暂无并行会话',
    globalOpenSession: '跳转对话 ↗',
    globalQuoteToCurrent: '引用到当前对话',
    globalPartialSync: '部分同步',
    globalSessionsCount: '{n} 会话',
    globalSynthesizeBtn: '全局精排',
    globalSynthesizing: '精排中…',
    globalSynthesized: '已更新全局思维链',
    globalEvolutionTitle: '判断演进',
    globalSynthesisStale: '有新进展 · 可重排',
    globalDraftBadge: '点击「全局精排」提炼跨会话判断演进',
    globalRefineProgress: '全局精排 · 正在提炼跨会话判断演进与依赖…',
    globalRefineTip: '全局精排：提炼跨会话判断演进、关键转向与依赖关系',
    boardSidebarTitle: 'Whiteboard',
    boardGlobalRoot: '全局白板',
    boardBackToGlobal: '返回全局',
    boardDrillSession: '进入白板',
    boardStepPrev: '上一张 (←)',
    boardStepNext: '下一张 (→)',
    boardCardCount: '{n} 张',
    boardSwitcherTip: '切换阶段或会话',
    boardZoomMenuTip: '缩放与视图选项',
    boardStatusDoneCount: '已完成 {n}',
    boardStatusAttentionCount: '待处理 {n}',
    boardStatusActiveCount: '进行中 {n}',
    boardStatusOpenCount: '待定 {n}',
    boardOverviewSessions: '会话',
    boardOverviewStages: '阶段',
    boardOverviewAllCount: '全部 {n}',
    boardOverviewPivotsOnly: '仅看转向 {n}',
    boardOverviewHideSummary: '收起总述',
    boardOverviewShowSummary: '展开总述',
    boardOverviewEvoShort: '演进',
    boardOverviewFootStats: '{groups} 个会话 · {pivots} 处判断转向',
    boardOverviewStageFootStats: '{groups} 个阶段 · {pivots} 处关键转向',
    boardRailTitle: '思维链',
    boardRailExpandTip: '展开总览',
    boardTopRevealTip: '悬停或点击唤出顶部工具条',
    boardDockRevealTip: '悬停或点击唤出底部工具条',
    boardGoalLabel: '目标',
    boardSessionGoalLabel: '本场目标',
    boardGlobalGoalLabel: '全局目标',
    boardLocateGoal: '目标',
    boardLocateGoalTip: '定位用户提出的目标卡片',
    boardOutcomeGoal: '原始目标',
    boardGoalRawLabel: '目标原文',
    boardZoomSoundOn: '缩放齿轮音 · 开',
    boardZoomSoundOff: '缩放齿轮音 · 关',
    boardZoomSoundTip: '缩放跨越档位时播放轻微齿轮声',
    renameTitleTip: '编辑标题',
    renameBlockTip: '重命名阶段',
    renameSessionTip: '重命名会话',
    renameTitlePlaceholder: '输入标题，留空恢复自动',
    toastTitleSaved: '已更新标题',
    toastTitleReset: '已恢复自动标题',
    exportBoard: '导出白板',
    exportBoardTitle: '导出白板',
    exportPng: '高清长图 PNG',
    exportSvg: '矢量图 SVG',
    exportMd: '白板文档 Markdown',
    exportMmd: 'Mermaid 流程图',
    exportCopyShort: '复制',
    exportSaveShort: '保存',
    toastExportSaved: '已导出 {name}',
    toastExportPngCopied: '已复制白板 PNG 图片',
    toastExportPngCopyUnsupported: '当前宿主不支持复制图片，已改为保存文件',
    toastExportMdCopied: '已复制完整白板 Markdown',
    toastExportFailed: '导出失败',
    langBtnLabel: '中',
    langAutoTip: '界面语言：自动（当前中文）· 点击切换',
    langLockedTip: '界面语言：已锁定中文 · 点击切换',
    relJustNow: '刚刚',
    relMinAgo: '{n}分钟前',
    relHrAgo: '{n}小时前',
    relDayAgo: '{n}天前',
    gapMin: '{n} 分钟后',
    gapHr: '{n} 小时后',
    gapDay: '{n} 天后',
    mdEmpty: '> 暂无记录节点。',
    mdMermaidEmpty: '暂无思维链节点',
    mdKeySteps: '关键推进',
    mdSupersededTag: '[已转向]',
    mdFiles: '涉及文件',
    mdOpenItems: '待办 / 未决',
    mdOutcomeTitle: '会话成果总账',
    mdKeyPivots: '关键转向',
    mdFinalDecisions: '最终定论',
    mdDeliverables: '实质产出',
    mdRefs: '关联交付',
    mdModifiedFiles: '改动文件 ({n})',
    mdVerification: '验证状态',
    mdOpenSection: '未尽事项',
    workerFallback: '协作成员',
    close: '关闭'
  },
  en: {
    title: 'Whiteboard',
    description: 'Review tasks, decisions, file changes and verification status in a three-level outline and a read-only whiteboard.',
    tabTitle: 'Whiteboard',
    guideTitle: 'Whiteboard',
    guideDescription: 'Inspect the 3-level topic directory, settled decisions, and stale verifications',
    toggleShortcut: 'Toggle Whiteboard',
    noActiveSession: 'No active session',
    sparkClickTip: 'Click to expand',
    blockedTag: 'Blocked',
    gateTag: 'GATE',
    defaultTitle: 'Session Outline',
    viewModeLabel: 'View mode',
    fold: 'Collapse',
    unfold: 'Expand',
    all: 'All',
    qa: 'Q&A',
    qaTip: 'User questions & answers (clear knowledge debt)',
    qaTag: 'Q',
    qaAnsTag: 'A',
    qaEmpty: 'No user questions recorded in this session yet',
    qaNoAnswer: 'No summarized answer yet (double-click for raw reply)',
    conc: 'Decisions',
    open: 'Open',
    search: 'Filter… ( / )',
    clearFileFilter: 'Clear file filter',
    topic: 'TOPIC',
    decided: 'DECIDED',
    pending: 'OPEN',
    staleTag: 'STALE',
    sub: 'subagent',
    swarm: 'Swarm',
    stale: 'stale',
    verifiedTip: 'Verified by command',
    quote: 'Quote',
    concKind: 'Decision',
    openKind: 'Open',
    prefix: 'Outline',
    quotedMsg: 'Prefilled composer & copied anchor',
    toastQuoted: 'Attached to model context & copied anchor',
    copyMd: 'Copy Markdown',
    copiedMd: 'Copied current view Markdown',
    refresh: 'Refresh',
    densityLabel: 'Display density',
    densityTip: 'Cycle display density (Brief / Decided / Full)',
    densityCycleTip: 'Click to cycle density',
    density1Hint: 'Drag or click',
    density2Hint: 'Conclusion & files',
    density3Hint: 'Evidence & raw log',
    densityStop1: 'Density 1',
    densityStop2: 'Density 2',
    densityStop3: 'Density 3',
    refine: 'Refine',
    refining: 'Refining…',
    refineDone: 'Outline & board refined',
    refineDoneBoardAction: 'View board',
    refineSent: 'Refining into 3 levels…',
    refineFail: 'Refinement failed; existing outline preserved',
    refineStagePreparing: 'Preparing turns & reasoning cues…',
    refineStageAnalyzing: 'Model analyzing topic structure…',
    refineStageStreaming: 'Streaming stages & cards…',
    refineStageLinking: 'Mapping semantic links & pivots…',
    refineStageApplying: 'Applying flags & evidence…',
    refineStreamIncPrefix: 'Incremental · ',
    refineStreamBuilt: 'Built {topics} stages',
    refineStreamTurnsSuffix: ' · {done}/{total} turns',
    refineStreamIncStart: 'Incrementally refining {n} new turns…',
    viewTree: 'Outline',
    viewBoard: 'Board',
    viewBoardTip: 'Thought-chain board (B)',
    viewTreeTip: 'Outline directory (B)',
    toastMermaidCopied: 'Copied Mermaid flowchart',
    boardEmptyUnbound: 'No conversation bound to this pane.',
    boardDraftHint: 'Draft graph · click Refine for semantic links & pivots',
    boardDraftRefiningHint: 'Streaming thought-chain blocks & semantic links…',
    boardEmptyWait: 'No turns yet. Send a message and refresh to see the thought-chain board.',
    boardPivotsTitle: 'Pivots',
    boardCollapse: 'Hide',
    boardExpand: 'Show',
    boardZoomOut: 'Zoom out',
    boardZoomIn: 'Zoom in',
    boardZoomReset: 'Reset zoom',
    boardFit: 'Fit view (F)',
    boardToHorizontal: 'Switch to spatial grid',
    boardToVertical: 'Switch to vertical flow',
    boardCopyMermaid: 'Copy Mermaid',
    boardWhyLabel: 'Why',
    boardWhyShort: 'Why',
    boardThinkingLabel: 'Thinking cue',
    boardConcLabel: 'Conclusion',
    boardReveal: 'Reveal in outline',
    boardOpenFile: 'Open file',
    boardOpenChat: 'Open chat ↗',
    boardTailTag: 'New',
    boardModeSpine: 'Spine',
    boardModeFull: 'All',
    boardOutcomeJump: 'Outcome',
    boardOutcomeTitle: 'Session Outcome',
    boardOutcomeDecisions: 'Decisions',
    boardOutcomeDeliverables: 'Deliverables',
    boardOutcomeOpen: 'Open Items',
    boardCopyStage: 'Copy stage handoff',
    boardCopyOutcome: 'Copy recap',
    toastStageCopied: 'Copied stage handoff card',
    toastOutcomeCopied: 'Copied session outcome recap',
    boardSupersededTag: 'Revised',
    boardStageDefault: 'Stage',
    boardStageFallback: 'Stage {n}',
    boardLocateCurrent: 'Current',
    boardLocateCurrentLive: 'Active',
    boardLocateCurrentTip: 'Jump to current active task block (G)',
    boardLocateAttention: 'Attention',
    boardLocateAttentionTip: 'Cycle blocked, errored, or stale cards (!)',
    boardLocateStageTip: 'Focus and center this stage section',
    boardStageActiveBadge: 'Active',
    boardStageCurrentBadge: 'Current',
    boardCollapseOthers: 'Focus active',
    boardExpandAllBlocks: 'Expand stages',
    boardCollapseBlock: 'Collapse section',
    boardExpandBlock: 'Expand section',
    boardCollapsedMeta: '{steps} steps',
    boardCollapsedDecisions: '{n} decided',
    boardCollapsedPivots: '{n} pivots',
    boardFoldRoutine: '+{n} routine',
    boardSubagentsLabel: '{n} subagents',
    boardSubagentsCollapse: 'Hide {n} subagents',
    autoRefineTip: 'Auto-refines new replies while visible. Uses model quota.',
    refineIncrementalTip: 'Incrementally organize new turns (Shift+Click for full rebuild)',
    openConv: 'Open ↗',
    openConvFull: 'Open chat ↗',
    backToParent: 'Parent chat ↗',
    copiedConvId: 'Copied sub-session ID',
    openedFile: 'Opened {name} in side pane',
    copiedFile: 'Copied file path',
    drawerPrompt: 'Prompt / Brief',
    drawerReply: 'Conclusion / Reply',
    drawerFiles: 'Files',
    drawerCmds: 'Commands',
    pin: 'Pin',
    unpin: 'Unpin',
    pinnedTag: 'PINNED',
    pinnedShort: 'pinned',
    importance: 'Importance',
    impNone: 'None',
    imp1: '1 · Low',
    imp2: '2 · Medium',
    imp3: '3 · High',
    rulerName: 'Attention Ruler',
    moreMenu: 'More: pin / importance / quote / fold',
    synced: 'Synced · {n} turns',
    syncedEmpty: 'No transcript turns found yet',
    detail1: 'Density 1 · Active only',
    detail2: 'Density 2 · Summary',
    detail3: 'Density 3 · Full detail',
    unbound: 'No conversation bound to this pane. Open Whiteboard inside a specific conversation.',
    empty: 'Whiteboard syncs automatically once this session has turns, or click Refresh.',
    noMatch: 'No matching outline entries',
    more: '··· Show {n} earlier sibling turns',
    less: '− Hide earlier turns',
    footer: '{t} topics / {r} turns',
    titleRowTip: 'Click: toggle (1↔2) · Double-click: jump to original message',
    titleRowTipDensity3: 'Click: toggle (1↔2) · Double-click: density 3',
    branchRowTip: 'Click: fold/unfold · Double-click: open sub-session',
    statusTip: '{label} · Click to set status · Shift+Click to cycle',
    statusAuto: 'Auto',
    statusPickerTitle: 'Set status',
    foldedCountTip: '{n} collapsed — click to expand',
    jumpedChat: 'Jumped to original message',
    jumpFallbackCopied: 'Opened turn details & copied snippet for Find',
    drawerCopied: 'Opened detail & copied snippet (Cmd/Ctrl+F in chat)',
    drawerOpened: 'Expanded to density 3',
    noOriginalText: 'No original text snippet available',
    failed: 'Action failed, retry',
    openCountLabel: '{n} open',
    openShort: '{n}',
    cmdFailLabel: '{n} failed',
    detailsMoreBtn: 'Details ▾',
    rawOpenBtn: 'Raw transcript ▾',
    rawCloseBtn: 'Hide transcript ▴',
    longExpandBtn: '+ Show more',
    longCollapseBtn: '− Show less',
    compactedTag: 'compacted',
    compactedBadgeTip: 'Prior to last context compaction',
    compactedNote: 'Compacted · Before last compaction; click Quote to re-reference',
    branchTracker: 'Agents',
    branchBlocked: 'Needs attention',
    wakeupLabel: 'New reply',
    wakeupTip: 'Background branch reported back; click to mark read',
    planLabel: 'Plan',
    artifactLabel: 'Artifact',
    openBtn: 'Open',
    conflictLabel: 'Concurrent edit: ',
    worktreeTip: 'Isolated worktree: {ws}',
    elapsedTip: 'Elapsed time',
    staleCauseTip: 'Invalidated by #{turn} modifying {file}',
    staleCausePill: '← #{turn} edit',
    filterFilePrefix: 'File: ',
    filterFileBtnTip: 'Filter all {n} turns touching this file',
    turnsCount: '{n}t',
    filesCount: '{n} files',
    toastZipperQuoted: 'Quoted pre-compaction anchors (not sent)',
    toastZipperEmpty: 'No pinned anchors or conclusions before compaction',
    statusGroupActive: 'Active',
    statusGroupAttention: 'Needs attention',
    statusGroupDone: 'Completed',
    zipperInfo: 'Compaction #{index} · {turns} turns folded',
    zipperAria: 'Compaction #{index}, {turns} turns folded',
    zipperHoverTitle: 'Compaction #{index} · {turns} turns summarized',
    zipperHoverHint: 'Click to quote pinned anchors',
    zipperQuotePins: 'Quote {n} pinned anchors',
    zipperQuoteConc: 'Quote latest conclusion',
    ctxTokensOnly: 'Context used: {used} tokens',
    ctxUnknownCap: 'Window cap unknown',
    ctxAdaptiveSuffix: ', adaptive est.',
    ctxUsedExact: 'Context window {pct}% ({used}{cap})',
    ctxHintNormal: 'Normal',
    ctxHintWarm: '85%+ consider pinning key decisions',
    ctxHintHigh: '90%+ compaction imminent',
    pickThreadTitle: 'Bind {host} Thread',
    pickThreadHint: 'Click a thread below to bind this panel (strict single-thread isolation).',
    pickThreadEmpty: 'No recent {host} threads found yet.',
    switchThreadTip: 'Switch bound {host} thread',
    loadingThreads: 'Loading threads…',
    updateAvailable: 'Update v{v}',
    updateTip: 'Current v{cur} → Latest v{next}',
    updateCopyPrompt: 'Upgrade',
    updateNotes: 'Notes ↗',
    updateDismiss: 'Dismiss',
    updatePromptCopied: 'Copied upgrade prompt — paste into chat',
    updateOpened: 'Opened release page',
    updateBtnTip: 'Check for updates (v{v})',
    updateBtnNewTip: 'Update v{v} available · Click to view',
    updateBtnDismissedTip: 'Update v{v} (banner dismissed) · Click to view',
    updateCheckBtn: 'Check for updates',
    updateRecheckBtn: 'Recheck',
    updateChecking: 'Checking…',
    updateUpToDate: 'Up to date (v{v})',
    updateCheckFailed: 'Update check failed, try again later',
    updateCheckDisabled: 'Update checks are disabled',
    updateNotesLabel: 'Release notes',
    updateInsertPrompt: 'Insert upgrade prompt',
    updatePromptInserted: 'Inserted upgrade prompt into composer & copied',
    updateVersionDiff: 'Current v{cur} → Latest v{next}',
    updateHighlightsTitle: 'Highlights',
    viewGlobal: 'Global',
    viewGlobalTip: 'Global thought chain (parallel sessions)',
    globalScopeSplit: 'Current split',
    globalSplitUnavailable: 'No split detected. The board will update when the split returns.',
    globalScopeWorkspace: 'Workspace',
    globalScopeAll: 'All workspaces',
    globalTimeToday: 'Today',
    globalTime7d: 'Last 7d',
    globalFilterAll: 'All',
    globalFilterAttention: 'Needs me',
    globalChoresToggle: 'Chores',
    globalAutoExpandedAll: 'Few workspace sessions — showing all workspaces',
    globalFocusCurrent: 'Focus current',
    globalCopyMd: 'Copy global thought-chain Markdown',
    globalCopiedMd: 'Copied global thought-chain Markdown',
    globalEmpty: 'No parallel sessions match filters',
    globalOpenSession: 'Jump to chat ↗',
    globalQuoteToCurrent: 'Quote to current chat',
    globalPartialSync: 'Partial sync',
    globalSessionsCount: '{n} sessions',
    globalSynthesizeBtn: 'Refine global',
    globalSynthesizing: 'Refining…',
    globalSynthesized: 'Global thought chain updated',
    globalEvolutionTitle: 'Judgment evolution',
    globalSynthesisStale: 'Updates available',
    globalDraftBadge: 'Click Refine global to synthesize cross-session judgment',
    globalRefineProgress: 'Refining global thought chain…',
    globalRefineTip: 'Refine global: synthesize cross-session judgment evolution, pivots, and dependencies',
    boardSidebarTitle: 'Whiteboard',
    boardGlobalRoot: 'Global Board',
    boardBackToGlobal: 'All sessions',
    boardDrillSession: 'Inspect board',
    boardStepPrev: 'Previous card (←)',
    boardStepNext: 'Next card (→)',
    boardCardCount: '{n} cards',
    boardSwitcherTip: 'Switch stage or session',
    boardZoomMenuTip: 'Zoom & view options',
    boardStatusDoneCount: '{n} done',
    boardStatusAttentionCount: '{n} attention',
    boardStatusActiveCount: '{n} active',
    boardStatusOpenCount: '{n} open',
    boardOverviewSessions: 'Sessions',
    boardOverviewStages: 'Stages',
    boardOverviewAllCount: 'All {n}',
    boardOverviewPivotsOnly: 'Pivots {n}',
    boardOverviewHideSummary: 'Hide summary',
    boardOverviewShowSummary: 'Show summary',
    boardOverviewEvoShort: 'Evolution',
    boardOverviewFootStats: '{groups} sessions · {pivots} pivots',
    boardOverviewStageFootStats: '{groups} stages · {pivots} pivots',
    boardRailTitle: 'Chains',
    boardRailExpandTip: 'Expand overview',
    boardTopRevealTip: 'Hover or click to show top toolbar',
    boardDockRevealTip: 'Hover or click to show toolbar',
    boardGoalLabel: 'Goal',
    boardSessionGoalLabel: 'Session goal',
    boardGlobalGoalLabel: 'Overarching goal',
    boardLocateGoal: 'Goal',
    boardLocateGoalTip: 'Jump to user-stated goal card',
    boardOutcomeGoal: 'Original goal',
    boardGoalRawLabel: 'Original goal',
    boardZoomSoundOn: 'Zoom click · On',
    boardZoomSoundOff: 'Zoom click · Off',
    boardZoomSoundTip: 'Play subtle gear click across semantic zoom tiers',
    renameTitleTip: 'Edit title',
    renameBlockTip: 'Rename section',
    renameSessionTip: 'Rename session',
    renameTitlePlaceholder: 'Enter title, empty to reset',
    toastTitleSaved: 'Title updated',
    toastTitleReset: 'Restored auto title',
    exportBoard: 'Export board',
    exportBoardTitle: 'Export board',
    exportPng: 'High-res PNG',
    exportSvg: 'Vector SVG',
    exportMd: 'Board Markdown',
    exportMmd: 'Mermaid diagram',
    exportCopyShort: 'Copy',
    exportSaveShort: 'Save',
    toastExportSaved: 'Exported {name}',
    toastExportPngCopied: 'Copied board PNG image',
    toastExportPngCopyUnsupported: 'Image clipboard unavailable; saved file instead',
    toastExportMdCopied: 'Copied full board Markdown',
    toastExportFailed: 'Export failed',
    langBtnLabel: 'EN',
    langAutoTip: 'Language: Auto (English) · Click to switch',
    langLockedTip: 'Language: English (locked) · Click to switch',
    relJustNow: 'just now',
    relMinAgo: '{n}m',
    relHrAgo: '{n}h',
    relDayAgo: '{n}d',
    gapMin: '+{n}m',
    gapHr: '+{n}h',
    gapDay: '+{n}d',
    mdEmpty: '> No outline entries yet.',
    mdMermaidEmpty: 'No thought-chain nodes yet',
    mdKeySteps: 'Key Steps',
    mdSupersededTag: '[Revised]',
    mdFiles: 'Files',
    mdOpenItems: 'Open Items',
    mdOutcomeTitle: 'Session Outcome',
    mdKeyPivots: 'Key Pivots',
    mdFinalDecisions: 'Final Decisions',
    mdDeliverables: 'Deliverables',
    mdRefs: 'Refs',
    mdModifiedFiles: 'Modified files ({n})',
    mdVerification: 'Verification',
    mdOpenSection: 'Open Items',
    workerFallback: 'worker',
    close: 'Close'
  }
};

// ---------------------------------------------------------------------------
// 4. Formatter & Translator Layer
// ---------------------------------------------------------------------------

export function bindNumberUnit(text) {
  return String(text || '').replace(/(\d)\s+(?=[\u3400-\u9fffA-Za-z])/g, '$1\u00A0');
}

export function formatTpl(tpl, vars) {
  return String(tpl || '').replace(/\{(\w+)\}/g, (m, k) =>
    vars && vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : m
  );
}

export function createI18n(lang = 'zh', overrides = null) {
  const code = normalizeLocale(lang) || 'zh';
  const base = UI_MESSAGES[code];
  const dict = overrides && typeof overrides === 'object' ? { ...base, ...overrides } : base;
  const phaseMap = PHASE_LABELS[code];
  const stepMap = STEP_LABELS[code];
  const roleMap = BRANCH_ROLE_LABELS[code];
  const statusMap = STATUS_LABELS[code];
  const statusGroupMap = STATUS_GROUP_LABELS[code];
  const t = (key, vars) => {
    const raw = dict[key] !== undefined ? dict[key] : '';
    return vars ? formatTpl(raw, vars) : raw;
  };

  return {
    ...dict,
    lang: code,
    isZh: code === 'zh',
    t,
    phaseLabel: (key) => phaseMap[String(key || '')] || '',
    stepLabel: (key) => stepMap[String(key || '')] || '',
    branchRoleLabel: (key) => roleMap[String(key || '')] || roleMap.worker,
    statusLabel: (key) => statusMap[String(key || '').toUpperCase()] || String(key || ''),
    statusGroupLabel: (key) => statusGroupMap[String(key || '')] || '',
    synced: (n) => (Number(n) > 0 ? bindNumberUnit(formatTpl(dict.synced, { n })) : dict.syncedEmpty),
    openedFile: (name) => formatTpl(dict.openedFile, { name }),
    expandMore: (n) => bindNumberUnit(formatTpl(dict.more, { n })),
    footer: (topics, turns) => bindNumberUnit(formatTpl(dict.footer, { t: topics, r: turns })),
    statusTip: (label) => formatTpl(dict.statusTip, { label }),
    foldedCountTip: (n) => bindNumberUnit(formatTpl(dict.foldedCountTip, { n })),
    openCountLabel: (n) => bindNumberUnit(formatTpl(dict.openCountLabel, { n })),
    openShort: (n) => bindNumberUnit(formatTpl(dict.openShort, { n })),
    cmdFailLabel: (n) => bindNumberUnit(formatTpl(dict.cmdFailLabel, { n })),
    worktreeTip: (ws) => formatTpl(dict.worktreeTip, { ws }),
    staleCauseTip: (turn, file) => formatTpl(dict.staleCauseTip, { turn, file }),
    staleCausePill: (turn) => formatTpl(dict.staleCausePill, { turn }),
    filterFileBtnTip: (n) => bindNumberUnit(formatTpl(dict.filterFileBtnTip, { n })),
    turnsCount: (n) => bindNumberUnit(formatTpl(dict.turnsCount, { n })),
    filesCount: (n) => bindNumberUnit(formatTpl(dict.filesCount, { n })),
    zipperInfo: (index, turns) => bindNumberUnit(formatTpl(dict.zipperInfo, { index, turns })),
    zipperAria: (index, turns) => bindNumberUnit(formatTpl(dict.zipperAria, { index, turns })),
    zipperHoverTitle: (index, turns) => bindNumberUnit(formatTpl(dict.zipperHoverTitle, { index, turns })),
    zipperQuotePins: (n) => bindNumberUnit(formatTpl(dict.zipperQuotePins, { n })),
    ctxTokensOnly: (used) => bindNumberUnit(formatTpl(dict.ctxTokensOnly, { used })),
    ctxUsedExact: (pct, used, cap) => formatTpl(dict.ctxUsedExact, { pct, used, cap }),
    updateAvailable: (v) => formatTpl(dict.updateAvailable, { v }),
    updateTip: (cur, next) => formatTpl(dict.updateTip, { cur, next }),
    updateBtnTip: (v) => formatTpl(dict.updateBtnTip, { v }),
    updateBtnNewTip: (v) => formatTpl(dict.updateBtnNewTip, { v }),
    updateBtnDismissedTip: (v) => formatTpl(dict.updateBtnDismissedTip, { v }),
    updateUpToDate: (v) => formatTpl(dict.updateUpToDate, { v }),
    updateVersionDiff: (cur, next) => formatTpl(dict.updateVersionDiff, { cur, next }),
    globalSessionsCount: (n) => bindNumberUnit(formatTpl(dict.globalSessionsCount, { n })),
    boardCardCount: (n) => bindNumberUnit(formatTpl(dict.boardCardCount, { n })),
    boardStatusDoneCount: (n) => bindNumberUnit(formatTpl(dict.boardStatusDoneCount, { n })),
    boardStatusAttentionCount: (n) => bindNumberUnit(formatTpl(dict.boardStatusAttentionCount, { n })),
    boardStatusActiveCount: (n) => bindNumberUnit(formatTpl(dict.boardStatusActiveCount, { n })),
    boardStatusOpenCount: (n) => bindNumberUnit(formatTpl(dict.boardStatusOpenCount, { n })),
    boardOverviewAllCount: (n) => bindNumberUnit(formatTpl(dict.boardOverviewAllCount, { n })),
    boardOverviewPivotsOnly: (n) => bindNumberUnit(formatTpl(dict.boardOverviewPivotsOnly, { n })),
    boardOverviewFootStats: (groups, pivots) => bindNumberUnit(formatTpl(dict.boardOverviewFootStats, { groups, pivots })),
    boardOverviewStageFootStats: (groups, pivots) => bindNumberUnit(formatTpl(dict.boardOverviewStageFootStats, { groups, pivots })),
    foldRoutine: (n) => bindNumberUnit(formatTpl(dict.boardFoldRoutine, { n })),
    branchClusterCollapsed: (n, ok, err, run) => {
      const parts = [bindNumberUnit(formatTpl(dict.boardSubagentsLabel, { n }))];
      if (run > 0) parts.push(`${run}▶`);
      if (err > 0) parts.push(`${err}!`);
      if (ok > 0) parts.push(`${ok}✓`);
      return parts.join(' · ');
    },
    branchClusterExpanded: (n) => bindNumberUnit(formatTpl(dict.boardSubagentsCollapse, { n })),
    boardStageFallback: (n) => formatTpl(dict.boardStageFallback, { n }),
    boardCollapsedSummary: (steps, decisions, pivots) => {
      const parts = [];
      if (steps > 0) parts.push(bindNumberUnit(formatTpl(dict.boardCollapsedMeta, { steps })));
      if (decisions > 0) parts.push(bindNumberUnit(formatTpl(dict.boardCollapsedDecisions, { n: decisions })));
      if (pivots > 0) parts.push(bindNumberUnit(formatTpl(dict.boardCollapsedPivots, { n: pivots })));
      return parts.join(' · ');
    },
    mdModifiedFiles: (n) => formatTpl(dict.mdModifiedFiles, { n }),
    toastExportSaved: (name) => formatTpl(dict.toastExportSaved, { name }),
    formatRelTime: (tsMs, nowMs = Date.now()) => {
      const ts = Number(tsMs) || 0;
      if (ts <= 0) return '';
      const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
      if (diffSec < 60) return dict.relJustNow;
      const diffMin = Math.floor(diffSec / 60);
      if (diffMin < 60) return formatTpl(dict.relMinAgo, { n: diffMin });
      const diffHr = Math.floor(diffMin / 60);
      if (diffHr < 24) return formatTpl(dict.relHrAgo, { n: diffHr });
      const diffDay = Math.floor(diffHr / 24);
      return formatTpl(dict.relDayAgo, { n: diffDay });
    },
    formatTimeGap: (prevMs, curMs) => {
      const p = Number(prevMs) || 0;
      const c = Number(curMs) || 0;
      if (!p || !c || c - p < 30 * 60 * 1000) return '';
      const mins = Math.round((c - p) / 60000);
      if (mins < 60) return bindNumberUnit(formatTpl(dict.gapMin, { n: mins }));
      const hrs = Math.floor(mins / 60);
      if (hrs < 24) return bindNumberUnit(formatTpl(dict.gapHr, { n: hrs }));
      const days = Math.floor(hrs / 24);
      return bindNumberUnit(formatTpl(dict.gapDay, { n: days }));
    },
    refineStreamTopics: (parsedTopics, parsedTurns, total, incremental) => {
      const prefix = incremental ? dict.refineStreamIncPrefix : '';
      const main = formatTpl(dict.refineStreamBuilt, { topics: parsedTopics });
      const suffix =
        total > 0
          ? formatTpl(dict.refineStreamTurnsSuffix, {
              done: Math.min(parsedTurns, total),
              total
            })
          : '';
      return `${prefix}${main}${suffix}`;
    },
    refineStreamIncStart: (n) => formatTpl(dict.refineStreamIncStart, { n }),
    pickThreadTitle: (host) => formatTpl(dict.pickThreadTitle, { host }),
    pickThreadEmpty: (host) => formatTpl(dict.pickThreadEmpty, { host }),
    switchThreadTip: (host) => formatTpl(dict.switchThreadTip, { host }),
    langSwitchTip: (pref) =>
      normalizeLangPref(pref) === 'auto' ? dict.langAutoTip : dict.langLockedTip
  };
}
