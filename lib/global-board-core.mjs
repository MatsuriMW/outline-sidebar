// Isomorphic global thought-chain ViewModel builder (strictly single-host parallel sessions).
// Reuses BoardViewModel shape (`boardKind: 'global'`) so board-layout.mjs, board.js, and <ThoughtBoard>
// stay the single layout & rendering engine with zero duplicated canvas code.
import { summarizeBranches } from './browser/board-layout.mjs';
import { isNodeOpenItemsActive, resolveEffectiveStatus } from './status.mjs';
import { isLikelyUserGoalNode, normalizeStepKind } from './board-core.mjs';
import { formatDecisionChoicesWhy, isNeedsSubstantiveTitle } from './turn-builder.mjs';

const FILE_SHARING_EDGE_ZH_PREFIX_RE =
  /^(?:共享|共用|同改|修改同(?:一)?文件)/;
const FILE_SHARING_EDGE_EN_RE =
  /^(?:shared\s+files?|same\s+files?|overlapping\s+files?)\b/i;

export function isFileSharingEdgeLabel(label) {
  const s = String(label || '').replace(/\s+/g, ' ').trim();
  if (!s) return false;
  if (FILE_SHARING_EDGE_EN_RE.test(s)) return true;
  if (/^修改同(?:一)?文件/.test(s)) return true;
  if (FILE_SHARING_EDGE_ZH_PREFIX_RE.test(s) && /(?:\.[a-z0-9]{1,8}|\+\d+|文件|配置)/i.test(s)) return true;
  return false;
}

// Kept strictly separate from single-session `EDGE_TYPES` so REFINE_OUTPUT_JSON_SCHEMA is untouched.
export const GLOBAL_EDGE_TYPES = [
  'lineage',
  'ref_handoff',
  'depends_on',
  'parallel_explore'
];

export const GLOBAL_BUCKET_ORDER = ['attention', 'active', 'open', 'settled'];

const BUCKET_META = {
  attention: { phase: 'pivot', colorKey: 'orange', zh: '待我介入', en: 'Needs me' },
  active: { phase: 'build', colorKey: 'blue', zh: '活跃中', en: 'Active' },
  open: { phase: 'decide', colorKey: 'yellow', zh: '有未决', en: 'Open' },
  settled: { phase: 'verify', colorKey: 'green', zh: '已收口', en: 'Settled' }
};

const ATTENTION_STATUSES = new Set(['NEEDOK', 'ERRORED', 'TOREVIEW']);
const ACTIVE_WINDOW_MS = 15 * 60 * 1000;
const TODAY_WINDOW_MS = 24 * 60 * 60 * 1000;
const WEEK_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_GLOBAL_SESSIONS = 16;
const MAX_GLOBAL_EDGES = 24;
const PR_REF_RE = /\bPR\s*#(\d+)\b/gi;

function isBranchOrMetaNode(n) {
  return Boolean(!n || n.isTopicGroup || n.isSubStep || n.kind === 'subagent' || n.kind === 'swarm');
}

function basenameOf(p) {
  return String(p || '').split(/[\\/]/).pop() || String(p || '');
}

function normRoot(p) {
  return String(p || '').replace(/\\/g, '/').replace(/\/+$/, '');
}

export function buildGlobalScopeKey({ scope = 'workspace', timeWindow = 'today', currentWorkspaceRoot = '', sessionIds = [] } = {}) {
  if (scope === 'split') return 'split:' + [...new Set(sessionIds)].sort().join('+');
  const s = scope === 'all' ? 'all' : 'workspace';
  const tw = timeWindow === '7d' ? '7d' : 'today';
  const root = s === 'workspace' ? normRoot(currentWorkspaceRoot) : '*';
  return `${s}:${tw}:${root}`;
}

function getEffectiveSt(node) {
  return String(resolveEffectiveStatus(node) || node.effectiveStatus || node.status || 'TODO').toUpperCase();
}

export function classifySessionBucket(session, nowMs = Date.now()) {
  if (!session || typeof session !== 'object') return 'settled';
  if (session.hasUnreadWakeup) return 'attention';
  const nodes = Array.isArray(session.nodes) ? session.nodes : [];
  const refined = Boolean(session.refined);
  const hasUnrefinedTurns = Boolean(session.hasUnrefinedTurns);
  let lastMainId = '';
  let maxTurn = 0;
  for (const n of nodes) {
    if (n && !n.isTopicGroup && n.kind !== 'subagent' && n.kind !== 'swarm') {
      lastMainId = n.id;
      const t = Number(n.turn) || 0;
      if (t > maxTurn) maxTurn = t;
    }
  }
  let hasDoing = false;
  let hasOpen = false;
  for (const n of nodes) {
    if (!n || n.isTopicGroup) continue;
    const eff = getEffectiveSt(n);
    if (ATTENTION_STATUSES.has(eff) || n.isStale) return 'attention';
    if (eff === 'DOING') hasDoing = true;
    if (
      eff === 'PAUSED' ||
      isNodeOpenItemsActive(n, { refined, isLatest: n.id === lastMainId, hasUnrefinedTurns, maxTurn })
    ) {
      hasOpen = true;
    }
  }
  const updatedAt = Number(session.updatedAt) || 0;
  if (hasDoing || (updatedAt > 0 && nowMs - updatedAt <= ACTIVE_WINDOW_MS)) {
    return 'active';
  }
  if (hasOpen) return 'open';
  return 'settled';
}

function inferGlobalStepKind(node, effStatus, goalCtx = {}) {
  const explicit = normalizeStepKind(node && node.stepKind);
  if (explicit) return explicit;
  if (ATTENTION_STATUSES.has(effStatus) || (node && node.isStale)) return 'blocker';
  if (node && Array.isArray(node.decisionChoices) && node.decisionChoices.length > 0) return 'decision';
  if (isLikelyUserGoalNode(node, goalCtx)) return 'goal';
  if (node && node.question) return 'question';
  if (node && node.verifiedByCommand) return 'finding';
  if (node && node.conclusion && effStatus === 'DONE') return 'decision';
  if (node && Array.isArray(node.touchedFiles) && node.touchedFiles.length > 0) return 'action';
  return '';
}

function stepColorFor(stepKind, effStatus, isStale) {
  if (isStale || ATTENTION_STATUSES.has(effStatus)) return 'orange';
  if (stepKind === 'goal') return 'teal';
  if (effStatus === 'DOING') return 'blue';
  if (stepKind === 'decision') return 'yellow';
  if (stepKind === 'finding' || effStatus === 'DONE') return 'green';
  if (stepKind === 'question') return 'blue';
  if (stepKind === 'pivot') return 'orange';
  return 'gray';
}

export function projectSessionMilestones(session, maxCards = 5) {
  const cap = Math.max(1, Math.min(5, Math.floor(Number(maxCards) || 5)));
  const nodes = Array.isArray(session && session.nodes) ? session.nodes : [];
  let candidates = nodes.filter((n) => !isBranchOrMetaNode(n));
  if (candidates.length === 0) {
    candidates = nodes.filter((n) => n && !n.isTopicGroup);
  }
  if (candidates.length === 0) return [];

  const sorted = candidates
    .map((n, idx) => ({ n, idx, turn: Number(n.turn) || idx + 1, eff: getEffectiveSt(n) }))
    .sort((a, b) => a.turn - b.turn || a.idx - b.idx);

  const substantiveItems = sorted.filter(({ n }) => {
    if (!n || n.isWaitingStub) return false;
    const rawText = String(n.userPreview || n.title || '').replace(/\s+/g, ' ').trim();
    return rawText.length >= 4 && !isNeedsSubstantiveTitle(rawText);
  });
  const firstSubstantiveId = substantiveItems.length > 0 ? substantiveItems[0].n.id : '';
  const totalSubstantive = Math.max(1, substantiveItems.length);
  let inferredGoalCount = 0;
  const stepKindByIdx = sorted.map(({ n, eff }) => {
    const kind = inferGlobalStepKind(n, eff, {
      isFirstSubstantive: n.id === firstSubstantiveId,
      existingGoalCount: inferredGoalCount,
      totalSubstantive
    });
    if (kind === 'goal') inferredGoalCount += 1;
    return kind;
  });

  const pickedIdx = new Set();
  const addIdx = (i) => {
    if (i >= 0 && i < sorted.length && pickedIdx.size < cap) pickedIdx.add(i);
  };

  // Always preserve goal (first) and latest state (last)
  addIdx(0);
  addIdx(sorted.length - 1);

  // Prioritize thought-chain milestones (goals, pivots, decisions/choices, hypotheses) and demote waiting-only stubs.
  const groups = [
    (n, st, kind) => kind === 'goal' || kind === 'pivot' || (kind === 'decision' && n.why) || Boolean(n.decisionChoices && n.decisionChoices.length > 0),
    (n, st, kind) => kind === 'hypothesis' || n.question || n.openItems?.length || Boolean(n.reasoningPreview) || ATTENTION_STATUSES.has(st) || kind === 'blocker',
    (n, st, kind) => kind === 'decision' || kind === 'finding' || n.pinned || n.importance > 0,
    (n, st) => st === 'DOING' || n.isStale,
    (n) => n.verifiedByCommand
  ];
  const ranked = sorted.slice(1, -1).reverse().map(({ n, eff }, i) => {
    const origIdx = sorted.length - i - 2;
    const kind = stepKindByIdx[origIdx] || normalizeStepKind(n.stepKind);
    const group = n.isWaitingStub ? groups.length + 1 : groups.findIndex((match) => match(n, eff, kind));
    return { index: origIdx, priority: group < 0 ? groups.length : group };
  }).sort((a, b) => a.priority - b.priority);
  const seenPriorities = new Set();
  for (const item of ranked) {
    if (item.priority > 2 || seenPriorities.has(item.priority)) continue;
    seenPriorities.add(item.priority);
    addIdx(item.index);
  }
  for (const item of ranked) addIdx(item.index);

  const sid = String(session.id || session.conversationId || session.sessionId || '');
  const sTitle = String(session.title || '').trim() || sid.slice(0, 12);
  const blockId = `gblk:${sid}`;
  const refined = Boolean(session.refined);
  const hasUnrefinedTurns = Boolean(session.hasUnrefinedTurns);
  const lastSorted = sorted[sorted.length - 1];
  const lastSortedId = lastSorted && lastSorted.n ? lastSorted.n.id : '';
  const maxTurn = sorted.reduce((acc, item) => Math.max(acc, Number(item.turn) || 0), 0);

  return Array.from(pickedIdx)
    .sort((a, b) => a - b)
    .map((i) => {
      const { n, turn, eff } = sorted[i];
      const stepKind = stepKindByIdx[i] || inferGlobalStepKind(n, eff);
      const activeOpen = isNodeOpenItemsActive(n, {
        refined,
        isLatest: Boolean(n && n.id === lastSortedId),
        hasUnrefinedTurns,
        maxTurn
      }) && Array.isArray(n.openItems) ? n.openItems.slice(0, 4) : [];
      return {
        id: `g:${sid}:${n.id}`,
        turn,
        parentId: null,
        blockId,
        kind: n.kind || 'turn',
        isBranch: false,
        isTopicGroup: false,
        isTailUnrefined: false,
        title: String(n.title || '').trim() || `#${turn}`,
        question: String(n.question || '').trim(),
        conclusion: String(n.conclusion || '').trim(),
        status: String(n.status || '').trim(),
        effectiveStatus: eff,
        isStatusManual: Boolean(n.isStatusManual),
        isStale: Boolean(n.isStale),
        staleFiles: Array.isArray(n.staleFiles) ? n.staleFiles.slice(0, 6) : [],
        verifiedByCommand: Boolean(n.verifiedByCommand),
        pinned: Boolean(n.pinned),
        importance: Math.max(0, Math.min(3, Math.round(Number(n.importance) || 0))),
        openItems: activeOpen,
        touchedFiles: Array.isArray(n.touchedFiles) ? n.touchedFiles.slice(0, 8) : [],
        artifacts: Array.isArray(n.artifacts) ? n.artifacts.slice(0, 3) : [],
        branchMeta: null,
        branchRoleKey: '',
        branchRoleZh: '',
        branchRoleEn: '',
        stepKind,
        stepColorKey: stepColorFor(stepKind, eff, Boolean(n.isStale)),
        goalPrompt: stepKind === 'goal' ? String(n.userPreview || '').replace(/\s+/g, ' ').trim().slice(0, 200) : '',
        decisionChoices: Array.isArray(n.decisionChoices) ? n.decisionChoices.slice(0, 4) : [],
        why: (typeof n.why === 'string' && n.why.trim().slice(0, 80)) || formatDecisionChoicesWhy(n.decisionChoices, 80),
        whyIsAutoDecision: (() => {
          const explicitWhy = typeof n.why === 'string' ? n.why.trim().slice(0, 80) : '';
          const autoWhy = formatDecisionChoicesWhy(n.decisionChoices, 80);
          return Boolean(autoWhy && (!explicitWhy || explicitWhy === autoWhy));
        })(),
        reasoningPreview: typeof n.reasoningPreview === 'string' ? n.reasoningPreview.trim().slice(0, 200) : '',
        sourceTurns: Array.isArray(n.sourceTurns) ? n.sourceTurns.slice() : [turn],
        sourceSessionId: sid,
        sourceSessionTitle: sTitle,
        sourceNodeId: n.id,
        isSuperseded: false,
        supersededBy: '',
        salience: 'spine'
      };
    });
}

function collectSessionRefs(session) {
  const refs = new Set();
  for (const n of session.nodes || []) {
    if (!n) continue;
    const text = `${n.title || ''} ${n.conclusion || ''} ${n.userPreview || ''}`;
    PR_REF_RE.lastIndex = 0;
    let m;
    while ((m = PR_REF_RE.exec(text)) !== null) {
      refs.add('PR #' + m[1]);
    }
  }
  return refs;
}

function buildGlobalOutcome(blocks, cards, _edges, partialSync, goalInfo = null) {
  const decisions = [];
  const openItems = [];
  let verifiedCount = 0;
  let staleCount = 0;

  for (const c of cards) {
    if (c.verifiedByCommand && !c.isStale) verifiedCount += 1;
    if (c.isStale) staleCount += 1;
    if ((c.stepKind === 'decision' || c.stepKind === 'pivot') && c.conclusion && decisions.length < 6) {
      decisions.push({ nodeId: c.id, turn: c.turn, title: `${c.sourceSessionTitle}: ${c.title}`.slice(0, 96) });
    }
    for (const oi of c.openItems || []) {
      const text = String(oi || '').trim();
      if (text && openItems.length < 6) {
        openItems.push({ nodeId: c.id, turn: c.turn, text: `${c.sourceSessionTitle}: ${text}`.slice(0, 80) });
      }
    }
  }
  if (blocks.length === 0) return null;
  return {
    goal: goalInfo && goalInfo.goal ? String(goalInfo.goal).trim() : '',
    goalCardId: goalInfo && goalInfo.goalCardId ? String(goalInfo.goalCardId) : '',
    decisions,
    files: [],
    totalFilesCount: 0,
    artifacts: [],
    verifiedCount,
    staleCount,
    openItems,
    deliverableRefs: [],
    partialSync: Boolean(partialSync)
  };
}

const UTILITY_CHORE_TITLE_RE =
  /(?:定时任务|小时后|分钟后|提醒|邮箱|邮件|gmail|spam|垃圾邮件|侧栏验收|\bqa-)/i;

export function isUtilityChoreSession(session, block, cards = [], linkedSessionIds = new Set(), currentSessionId = '') {
  if (!session || !block) return false;
  const sid = String(session.id || '');
  if (!sid || (currentSessionId && sid === currentSessionId)) return false;
  if (block.bucket !== 'settled') return false;
  if (linkedSessionIds && linkedSessionIds.has(sid)) return false;
  if ((Number(block.pivotCount) || 0) > 0) return false;
  if (Array.isArray(cards) && cards.some((c) => c && (c.pinned || (Array.isArray(c.decisionChoices) && c.decisionChoices.length > 0)))) {
    return false;
  }
  const turnCount = Number(session.turnCount) || cards.length;
  if (turnCount > 2 || cards.length > 2) return false;
  if (collectSessionRefs(session).size > 0) return false;
  const firstCardTitle = (cards[0] && cards[0].title) || '';
  return Boolean(
    UTILITY_CHORE_TITLE_RE.test(block.title || '') ||
    UTILITY_CHORE_TITLE_RE.test(block.rawTitle || '') ||
    UTILITY_CHORE_TITLE_RE.test(firstCardTitle)
  );
}

function selectRecentSessions(list, { currentSessionId, currentWorkspaceRoot, scope, timeWindow, nowMs }) {
  // 1. Deduplicate child subagent/swarm sessions (unless explicitly parented outside list)
  const childIds = new Set();
  for (const s of list) {
    if (Array.isArray(s.childSessionIds)) {
      for (const cid of s.childSessionIds) {
        if (cid) childIds.add(String(cid));
      }
    }
    if (s.parentSessionId && list.some((p) => p.id === s.parentSessionId)) {
      childIds.add(s.id);
    }
  }
  const topSessions = list.filter((s) => !childIds.has(s.id));

  // 2. Time window filter (always preserve currentSessionId)
  const windowMs = timeWindow === '7d' ? WEEK_WINDOW_MS : TODAY_WINDOW_MS;
  const timeFiltered = topSessions.filter((s) => {
    if (currentSessionId && s.id === currentSessionId) return true;
    const upd = Number(s.updatedAt) || 0;
    return upd <= 0 || nowMs - upd <= windowMs;
  });

  // 3. Workspace scope filter (normalize repoRoot || workspace; fallback to all if none have workspace metadata)
  const anyHasWorkspace = timeFiltered.some((s) => Boolean(normRoot(s.repoRoot || s.workspace)));
  const scopeFiltered =
    scope === 'workspace' && currentWorkspaceRoot && anyHasWorkspace
      ? timeFiltered.filter((s) => {
          if (currentSessionId && s.id === currentSessionId) return true;
          const r = normRoot(s.repoRoot || s.workspace);
          return Boolean(r && r === currentWorkspaceRoot);
        })
      : timeFiltered;

  // 4. Select up to MAX_GLOBAL_SESSIONS (current + newest), then sort chronologically (earliest -> latest)
  scopeFiltered.sort((a, b) => {
    const aCur = currentSessionId && a.id === currentSessionId ? 0 : 1;
    const bCur = currentSessionId && b.id === currentSessionId ? 0 : 1;
    if (aCur !== bCur) return aCur - bCur;
    const dt = (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0);
    if (dt !== 0) return dt;
    return String(a.id).localeCompare(String(b.id));
  });

  return scopeFiltered.slice(0, MAX_GLOBAL_SESSIONS).sort((a, b) => {
    const dt = (Number(a.updatedAt) || 0) - (Number(b.updatedAt) || 0);
    if (dt !== 0) return dt;
    return String(a.id).localeCompare(String(b.id));
  });
}

export function buildGlobalBoardViewModel(sessions = [], opts = {}) {
  const list = Array.isArray(sessions)
    ? sessions.filter((s) => s && typeof s === 'object' && String(s.id || '').trim())
    : [];
  const currentSessionId = String(opts.currentSessionId || '').trim();
  const currentWorkspaceRoot = normRoot(opts.currentWorkspaceRoot || '');
  const scope = opts.scope === 'split' ? 'split' : opts.scope === 'all' ? 'all' : 'workspace';
  const sessionIds = Array.isArray(opts.sessionIds) ? opts.sessionIds : [];
  const scopeKey = buildGlobalScopeKey({ scope, timeWindow: opts.timeWindow, currentWorkspaceRoot, sessionIds });
  const timeWindow = opts.timeWindow === '7d' ? '7d' : 'today';
  const filter = opts.filter === 'attention' ? 'attention' : 'all';
  const nowMs = Number.isFinite(Number(opts.nowMs)) ? Number(opts.nowMs) : Date.now();
  const partialSync = Boolean(opts.partialSync);

  const emptyStats = {
    totalSessions: 0,
    attentionCount: 0,
    activeCount: 0,
    openCount: 0,
    settledCount: 0,
    partialSync
  };
  if (list.length === 0) {
    return {
      boardKind: 'global',
      scopeKey,
      isFallback: true,
      goal: '',
      goalCardId: '',
      goalCardIds: [],
      summary: '',
      blocks: [],
      cards: [],
      edges: [],
      evidenceLinks: [],
      pivots: [],
      activeBlockId: null,
      activeCardId: null,
      hasRunningTask: false,
      attentionCardIds: [],
      spineStats: { mainCount: 0, spineCount: 0, routineCount: 0, branchCount: 0 },
      outcome: null,
      globalStats: emptyStats
    };
  }

  const selected = scope === 'split'
    ? [...new Set(sessionIds)].map(id => list.find(s => s.id === id)).filter(Boolean)
    : selectRecentSessions(list, { currentSessionId, currentWorkspaceRoot, scope, timeWindow, nowMs });
  const capped = selected.map(session => ({ session, bucket: classifySessionBucket(session, nowMs) }));

  // 5. Build cards & blocks for candidate sessions
  const cards = [];
  const blocks = [];
  const sessionCardsMap = new Map();
  const cardById = new Map();

  for (const { session, bucket } of capped) {
    const mCards = projectSessionMilestones(session, 5);
    if (mCards.length === 0) continue;
    const blockId = `gblk:${session.id}`;
    const bMeta = BUCKET_META[bucket] || BUCKET_META.settled;
    const wsName = basenameOf(normRoot(session.repoRoot || session.workspace));
    const turnCount = Number(session.turnCount) || mCards.length;
    const rawTitle = String(session.title || '').replace(/`/g, '').trim() || session.id.slice(0, 12);
    const cardIdSet = new Set(mCards.map((c) => c.id));
    const lastCardId = mCards[mCards.length - 1].id;
    const flowPivots = Array.isArray(session.flowPivots)
      ? session.flowPivots
          .filter((p) => p && typeof p === 'object' && (p.from || p.to || p.reason))
          .slice(0, 6)
          .map((p) => {
            const mappedId = p.nodeId ? `g:${session.id}:${p.nodeId}` : '';
            return {
              sessionId: session.id,
              sessionTitle: rawTitle,
              nodeId: cardIdSet.has(mappedId) ? mappedId : lastCardId,
              from: String(p.from || '').trim().slice(0, 60),
              to: String(p.to || '').trim().slice(0, 60),
              reason: String(p.reason || '').trim().slice(0, 120)
            };
          })
      : [];
    const goalCard = mCards.find((c) => c.stepKind === 'goal') || mCards[0] || null;
    const flowGoal = typeof session.flowGoal === 'string' ? session.flowGoal.replace(/\s+/g, ' ').trim().slice(0, 100) : '';
    const branches = (session.nodes || []).filter(n => n && (n.kind === 'subagent' || n.kind === 'swarm'));
    const block = {
      id: blockId,
      ...(branches.length ? { branchStats: summarizeBranches(branches, getEffectiveSt) } : {}),
      rootNodeId: null,
      sourceSessionId: session.id,
      title: rawTitle,
      rawTitle,
      isTitleManual: Boolean(session.isTitleManual),
      fallbackStageIndex: 0,
      phase: bMeta.phase,
      colorKey: bMeta.colorKey,
      workspaceName: wsName,
      statusLabelZh: bMeta.zh,
      statusLabelEn: bMeta.en,
      summary: wsName,
      flowGoal,
      goal: flowGoal || (goalCard ? goalCard.title : ''),
      goalCardId: goalCard ? goalCard.id : '',
      flowSummary: typeof session.flowSummary === 'string' ? session.flowSummary.trim().slice(0, 200) : '',
      flowPivots,
      turnRange: `${turnCount}t`,
      isSynthetic: false,
      isActive: (currentSessionId && session.id === currentSessionId) || bucket === 'active',
      hasDoing: bucket === 'active',
      bucket,
      updatedAt: Number(session.updatedAt) || 0,
      keyPoint: flowPivots.at(-1)?.reason ||
        mCards.slice().reverse().find((c) => c.why)?.why ||
        mCards.at(-1).conclusion || mCards.at(-1).title,
      stepIds: mCards.map((c) => c.id),
      cardCount: mCards.length,
      decisionCount: mCards.filter((c) => c.stepKind === 'decision' || c.stepKind === 'pivot').length,
      pivotCount: Math.max(mCards.filter((c) => c.stepKind === 'pivot').length, flowPivots.length),
      attentionCount: mCards.filter((c) => ATTENTION_STATUSES.has(c.effectiveStatus) || c.isStale).length
    };
    blocks.push(block);
    sessionCardsMap.set(session.id, { session, bucket, block, cards: mCards });
    for (const c of mCards) {
      cards.push(c);
      cardById.set(c.id, c);
    }
  }

  // 6. Cross-session thought-chain edges (visible) & background evidence links (for Global Refine input #6)
  const crossEdges = [];
  const edgePairKeys = new Set();
  const backgroundEvidenceLinks = [];
  const evidenceKeys = new Set();
  const addEvidenceLink = (fromSessionId, toSessionId, type, evidence) => {
    if (!fromSessionId || !toSessionId || fromSessionId === toSessionId) return;
    const ev = String(evidence || '').slice(0, 40);
    const key = `${fromSessionId}->${toSessionId}:${type}:${ev}`;
    if (evidenceKeys.has(key)) return;
    evidenceKeys.add(key);
    backgroundEvidenceLinks.push({ fromSessionId, toSessionId, type, evidence: ev });
  };
  const addCrossEdge = (fromId, toId, type, label) => {
    if (!fromId || !toId || fromId === toId || !cardById.has(fromId) || !cardById.has(toId)) return;
    if (crossEdges.length >= MAX_GLOBAL_EDGES) return;
    const key = `${fromId}->${toId}:${type}`;
    if (edgePairKeys.has(key)) return;
    edgePairKeys.add(key);
    crossEdges.push({
      id: `ge-${crossEdges.length + 1}`,
      fromNodeId: fromId,
      toNodeId: toId,
      type,
      label: String(label || '').slice(0, 40),
      isSemantic: true
    });
  };

  const fileOwners = new Map();
  const refOwners = new Map();
  for (const entry of sessionCardsMap.values()) {
    const s = entry.session;
    const repoKey = normRoot(s.repoRoot || s.workspace);
    const filesSet = new Set(Array.isArray(s.touchedFiles) ? s.touchedFiles : []);
    for (const n of Array.isArray(s.nodes) ? s.nodes : []) {
      for (const nf of Array.isArray(n && n.touchedFiles) ? n.touchedFiles : []) {
        if (nf) filesSet.add(nf);
      }
    }
    const files = Array.from(filesSet);
    const lastCard = entry.cards[entry.cards.length - 1];
    for (const rawF of files) {
      const f = String(rawF || '').replace(/\\/g, '/').replace(/^\.\//, '').trim();
      if (!f) continue;
      const isAbs = f.startsWith('/') || /^[A-Za-z]:\//.test(f);
      const ownerKey = isAbs ? f : `${repoKey}::${f}`;
      const touchingCard = entry.cards.find((c) => (c.touchedFiles || []).includes(f)) || lastCard;
      if (!fileOwners.has(ownerKey)) fileOwners.set(ownerKey, []);
      fileOwners.get(ownerKey).push({ entry, cardId: touchingCard.id, file: f });
    }
    // Bare PR numbers only have meaning within a known repository.
    if (!repoKey) continue;
    for (const ref of collectSessionRefs(s)) {
      const key = JSON.stringify([repoKey, ref]);
      if (!refOwners.has(key)) refOwners.set(key, { ref, owners: [] });
      refOwners.get(key).owners.push({ entry, cardId: lastCard.id });
    }
  }

  // Shared-file overlaps stay strictly in background evidenceLinks for Global Refine (never canvas edges).
  const sharedFilePairs = new Map();
  for (const [, owners] of fileOwners.entries()) {
    if (owners.length < 2) continue;
    owners.sort((a, b) => (Number(a.entry.session.updatedAt) || 0) - (Number(b.entry.session.updatedAt) || 0));
    const earlier = owners[0];
    const later = owners[owners.length - 1];
    if (earlier.entry.session.id === later.entry.session.id) continue;
    const pairKey = `${earlier.entry.session.id}->${later.entry.session.id}`;
    if (!sharedFilePairs.has(pairKey)) {
      sharedFilePairs.set(pairKey, { earlier, later, files: [] });
    }
    const rec = sharedFilePairs.get(pairKey);
    if (!rec.files.includes(earlier.file)) rec.files.push(earlier.file);
  }

  // Collect high-signal lineage & ref_handoff links before shared_files so the 16-item cap never crowds them out.
  // Lineage edges (for any visible parent-child pair)
  for (const entry of sessionCardsMap.values()) {
    const pid = entry.session.parentSessionId;
    if (!pid || !sessionCardsMap.has(pid)) continue;
    const parentEntry = sessionCardsMap.get(pid);
    addCrossEdge(
      parentEntry.cards[parentEntry.cards.length - 1].id,
      entry.cards[0].id,
      'lineage',
      'sub'
    );
    addEvidenceLink(pid, entry.session.id, 'lineage', 'sub');
  }

  // Deliverable / session-ID ref handoff edges
  for (const { ref, owners } of refOwners.values()) {
    if (owners.length < 2) continue;
    owners.sort((a, b) => (Number(a.entry.session.updatedAt) || 0) - (Number(b.entry.session.updatedAt) || 0));
    for (let i = 0; i < owners.length - 1; i += 1) {
      const a = owners[i];
      const b = owners[i + 1];
      if (a.entry.session.id !== b.entry.session.id) {
        addCrossEdge(a.cardId, b.cardId, 'ref_handoff', ref);
        addEvidenceLink(a.entry.session.id, b.entry.session.id, 'ref_handoff', ref);
      }
    }
  }
  for (const bEntry of sessionCardsMap.values()) {
    const bText = (bEntry.session.nodes || []).map((n) => `${n.userPreview || ''} ${n.title || ''}`).join(' ');
    for (const aEntry of sessionCardsMap.values()) {
      if (aEntry.session.id === bEntry.session.id) continue;
      if (aEntry.session.id.length >= 10 && bText.includes(aEntry.session.id)) {
        const label = aEntry.session.title.slice(0, 14);
        addCrossEdge(
          aEntry.cards[aEntry.cards.length - 1].id,
          bEntry.cards[0].id,
          'ref_handoff',
          label
        );
        addEvidenceLink(aEntry.session.id, bEntry.session.id, 'ref_handoff', label);
      }
    }
  }

  const formatAggLabel = (files) => {
    const first = basenameOf(files[0] || '');
    return files.length > 1 ? `${first} +${files.length - 1}` : first;
  };
  for (const [, rec] of sharedFilePairs.entries()) {
    addEvidenceLink(rec.earlier.entry.session.id, rec.later.entry.session.id, 'shared_files', formatAggLabel(rec.files));
  }

  // Keep valid scope-matched synthesis visible while marking it stale after new session updates.
  const rawSyn = opts.synthesis && typeof opts.synthesis === 'object' ? opts.synthesis : null;
  const scopeOk = !rawSyn || (scope !== 'split' && !rawSyn.scopeKey) || rawSyn.scopeKey === scopeKey;
  const sourcesValid = Boolean(
    rawSyn &&
    scopeOk &&
    Array.isArray(rawSyn.sources) &&
    rawSyn.sources.length >= 2 &&
    rawSyn.sources.every((source) => Array.isArray(source) && sessionCardsMap.has(source[0]))
  );
  const synthesis = sourcesValid ? rawSyn : null;
  const sourceIdSet = synthesis ? new Set(synthesis.sources.map((s) => s[0])) : null;
  const synthesisStale = Boolean(
    synthesis && (
      synthesis.sources.some((source) => sessionCardsMap.get(source[0]).block.updatedAt !== source[1]) ||
      Array.from(sessionCardsMap.keys()).some((sid) => !sourceIdSet.has(sid))
    )
  );
  // Apply optional cleaned semantic titles without discarding rawTitle.
  if (synthesis && synthesis.sessionTitles && typeof synthesis.sessionTitles === 'object') {
    for (const [sid, rawTitle] of Object.entries(synthesis.sessionTitles)) {
      const entry = sessionCardsMap.get(sid);
      const clean = typeof rawTitle === 'string' ? rawTitle.replace(/\s+/g, ' ').trim().slice(0, 28) : '';
      if (!entry || !clean || entry.block.isTitleManual) continue;
      entry.block.title = clean;
      for (const c of entry.cards) {
        c.sourceSessionTitle = clean;
      }
    }
  }
  // Apply optional synthesized per-session user goals.
  if (synthesis && synthesis.sessionGoals && typeof synthesis.sessionGoals === 'object') {
    for (const [sid, rawGoal] of Object.entries(synthesis.sessionGoals)) {
      const entry = sessionCardsMap.get(sid);
      const clean = typeof rawGoal === 'string' ? rawGoal.replace(/\s+/g, ' ').trim().slice(0, 64) : '';
      if (!entry || !clean) continue;
      entry.block.goal = clean;
    }
  }
  // Optional user-triggered AI synthesis edges (reject file-overlap labels that smuggle file edges back onto canvas)
  if (synthesis && Array.isArray(synthesis.edges)) {
    for (const raw of synthesis.edges) {
      if (!raw || typeof raw !== 'object') continue;
      if (raw.type !== 'depends_on' && raw.type !== 'parallel_explore') continue;
      if (isFileSharingEdgeLabel(raw.label)) continue;
      const fromE = sessionCardsMap.get(String(raw.fromSessionId || ''));
      const toE = sessionCardsMap.get(String(raw.toSessionId || ''));
      if (!fromE || !toE || fromE === toE) continue;
      addCrossEdge(
        fromE.cards[fromE.cards.length - 1].id,
        toE.cards[0].id,
        raw.type,
        raw.label || ''
      );
    }
  }

  // Build global pivots: synthesized pivots first, then baseline single-session flow pivots for uncovered sessions only.
  const globalPivots = [];
  const seenPivotKeys = new Set();
  const synthesizedPivotSessionIds = new Set();
  const pushPivot = (p) => {
    if (!p || globalPivots.length >= 8) return;
    const from = String(p.from || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    const to = String(p.to || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    const reason = String(p.reason || '').replace(/\s+/g, ' ').trim().slice(0, 120);
    if (!from && !to && !reason) return;
    const key = `${p.sessionId || ''}|${from}|${to}`.toLowerCase();
    if (seenPivotKeys.has(key)) return;
    seenPivotKeys.add(key);
    globalPivots.push({
      sessionId: p.sessionId || '',
      sessionTitle: p.sessionTitle || '',
      nodeId: p.nodeId || '',
      from,
      to,
      reason
    });
  };
  if (synthesis && Array.isArray(synthesis.pivots)) {
    for (const rawP of synthesis.pivots) {
      if (!rawP || typeof rawP !== 'object') continue;
      const sid = String(rawP.sessionId || '').trim();
      const entry = sessionCardsMap.get(sid);
      if (!entry) continue;
      const pivotCard = entry.cards.find((c) => c.stepKind === 'pivot' || c.why) || entry.cards[entry.cards.length - 1];
      synthesizedPivotSessionIds.add(sid);
      pushPivot({
        sessionId: sid,
        sessionTitle: entry.block.title,
        nodeId: pivotCard.id,
        from: rawP.from,
        to: rawP.to,
        reason: rawP.reason
      });
    }
  }
  for (const entry of sessionCardsMap.values()) {
    if (synthesizedPivotSessionIds.has(entry.block.sourceSessionId)) continue;
    for (const fp of entry.block.flowPivots || []) {
      pushPivot({ ...fp, sessionTitle: entry.block.title });
    }
  }

  // 7. Classify lightweight utility chores & compute globalStats BEFORE sub-filter
  const includeChores = scope === 'split' || Boolean(opts.includeChores);
  const linkedSessionIds = new Set();
  for (const e of crossEdges) {
    const fc = cardById.get(e.fromNodeId);
    const tc = cardById.get(e.toNodeId);
    if (fc && fc.sourceSessionId) linkedSessionIds.add(fc.sourceSessionId);
    if (tc && tc.sourceSessionId) linkedSessionIds.add(tc.sourceSessionId);
  }
  const choreBlocks = [];
  const mainBlocks = [];
  for (const blk of blocks) {
    const entry = sessionCardsMap.get(blk.sourceSessionId);
    const isChore = Boolean(
      entry && isUtilityChoreSession(entry.session, blk, entry.cards, linkedSessionIds, currentSessionId)
    );
    blk.isChore = isChore;
    if (isChore) choreBlocks.push(blk);
    else mainBlocks.push(blk);
  }
  const globalStats = {
    totalSessions: blocks.length,
    mainCount: mainBlocks.length,
    choreCount: choreBlocks.length,
    attentionCount: blocks.filter((b) => b.bucket === 'attention').length,
    activeCount: blocks.filter((b) => b.bucket === 'active').length,
    openCount: blocks.filter((b) => b.bucket === 'open').length,
    settledCount: blocks.filter((b) => b.bucket === 'settled').length,
    partialSync
  };

  // 8. Apply attention sub-filter & default chore folding
  let finalBlocks = blocks;
  if (filter === 'attention') {
    finalBlocks = blocks.filter((b) => b.bucket === 'attention');
  } else if (!includeChores && choreBlocks.length > 0 && mainBlocks.length >= 2) {
    finalBlocks = mainBlocks;
  }
  const keepBlockIds = new Set(finalBlocks.map((b) => b.id));
  const keepSessionIds = new Set(finalBlocks.map((b) => b.sourceSessionId));
  const finalCards = cards.filter((c) => keepBlockIds.has(c.blockId));
  const keepCardIds = new Set(finalCards.map((c) => c.id));
  const finalCrossEdges = crossEdges.filter((e) => keepCardIds.has(e.fromNodeId) && keepCardIds.has(e.toNodeId));
  const finalEvidenceLinks = backgroundEvidenceLinks
    .filter((l) => keepSessionIds.has(l.fromSessionId) && keepSessionIds.has(l.toSessionId))
    .slice(0, 16);

  // Intra-block sequential edges
  const edges = [...finalCrossEdges];
  for (const blk of finalBlocks) {
    for (let i = 1; i < blk.stepIds.length; i += 1) {
      edges.push({
        id: `gl-${edges.length + 1}`,
        fromNodeId: blk.stepIds[i - 1],
        toNodeId: blk.stepIds[i],
        type: 'leads_to',
        label: '',
        isSemantic: false
      });
    }
  }

  const attentionCardIds = finalCards
    .filter((c) => ATTENTION_STATUSES.has(c.effectiveStatus) || c.isStale)
    .map((c) => c.id);
  const currentBlock = currentSessionId
    ? finalBlocks.find((b) => b.sourceSessionId === currentSessionId)
    : null;
  const activeBlockId = currentBlock
    ? currentBlock.id
    : finalBlocks.length > 0
      ? finalBlocks[finalBlocks.length - 1].id
      : null;
  const activeBlockCards = finalCards.filter((c) => c.blockId === activeBlockId);
  const activeCardId =
    (activeBlockCards.length > 0 ? activeBlockCards[activeBlockCards.length - 1].id : null) ||
    (finalCards.length > 0 ? finalCards[finalCards.length - 1].id : null);

  const visiblePivots = globalPivots.filter((p) => !p.nodeId || keepCardIds.has(p.nodeId));
  const explicitGoalCardIds = finalCards.filter((c) => c.stepKind === 'goal').map((c) => c.id);
  const goalCardIds = explicitGoalCardIds.length > 0
    ? explicitGoalCardIds
    : finalBlocks.map((b) => b.goalCardId).filter(Boolean);
  const boardGoal =
    (filter === 'all' && synthesis && typeof synthesis.goal === 'string' && synthesis.goal.trim().slice(0, 120)) ||
    (scope !== 'split' && currentBlock && currentBlock.goal) ||
    (finalBlocks.length === 1 ? finalBlocks[0].goal : '') ||
    '';
  const goalCardId = (currentBlock && currentBlock.goalCardId) || goalCardIds[0] || '';

  return {
    boardKind: 'global',
    isFallback: !synthesis,
    goal: boardGoal,
    goalCardId,
    goalCardIds,
    scopeKey,
    synthesisStale,
    summary: (filter === 'all' && synthesis && typeof synthesis.summary === 'string' && synthesis.summary.trim().slice(0, 420)) || '',
    blocks: finalBlocks,
    cards: finalCards,
    edges,
    evidenceLinks: finalEvidenceLinks,
    pivots: visiblePivots,
    activeBlockId,
    activeCardId,
    hasRunningTask: globalStats.activeCount > 0,
    attentionCardIds,
    spineStats: {
      mainCount: finalCards.length,
      spineCount: finalCards.length,
      routineCount: 0,
      branchCount: 0
    },
    outcome: buildGlobalOutcome(finalBlocks, finalCards, finalCrossEdges, partialSync, { goal: boardGoal, goalCardId }),
    choreSessions: choreBlocks.map((b) => ({
      id: b.sourceSessionId,
      title: b.title,
      bucket: b.bucket,
      turnRange: b.turnRange
    })),
    globalStats
  };
}

/**
 * Build the structured 6-input payload for cross-session Global Refine:
 * 1) goal & questions, 2) hypotheses & rejected options, 3) pivots & reasons,
 * 4) conclusions & outcomes, 5) open items, 6) Layer 2 hard-evidence dependency links.
 */
export function buildGlobalSynthesisInput(globalVm, maxChars = 24000) {
  const blocks = Array.isArray(globalVm && globalVm.blocks) ? globalVm.blocks : [];
  const cards = Array.isArray(globalVm && globalVm.cards) ? globalVm.cards : [];
  const edges = Array.isArray(globalVm && globalVm.edges) ? globalVm.edges : [];
  const cardById = new Map(cards.map((c) => [c.id, c]));

  const chrono = blocks.slice().sort((a, b) => (Number(a.updatedAt) || 0) - (Number(b.updatedAt) || 0));
  const sessions = [];
  for (let i = 0; i < chrono.length; i += 1) {
    const b = chrono[i];
    const steps = (b.stepIds || []).map((id) => cardById.get(id)).filter(Boolean);
    const first = steps[0];
    const latest = steps.at(-1);
    const flowPivots = Array.isArray(b.flowPivots) ? b.flowPivots : [];

    const goal = String(b.flowGoal || b.flowSummary || b.goal || (first && (first.question || first.title)) || b.title || '').slice(0, 120);
    const userGoals = steps.filter((c) => c.stepKind === 'goal').map((c) => String(c.title || '').slice(0, 64)).slice(0, 3);
    const questions = [...new Set(steps.map((c) => String(c.question || '').trim()).filter(Boolean))]
      .slice(0, 2)
      .map((q) => q.slice(0, 80));

    const hypothesesAndRejected = [];
    for (const fp of flowPivots) {
      if (fp && fp.from) hypothesesAndRejected.push(`rejected: ${fp.from}`.slice(0, 80));
    }
    for (const c of steps) {
      for (const dc of Array.isArray(c.decisionChoices) ? c.decisionChoices : []) {
        for (const r of Array.isArray(dc && dc.rejected) ? dc.rejected : []) {
          if (r) hypothesesAndRejected.push(`rejected: ${r}`.slice(0, 90));
        }
      }
    }
    for (const c of steps) {
      if (c.stepKind === 'hypothesis') {
        hypothesesAndRejected.push(`hyp: ${c.title}${c.why ? ` (${c.why})` : ''}`.slice(0, 90));
      } else if (c.reasoningPreview) {
        hypothesesAndRejected.push(`cue: ${c.reasoningPreview}`.slice(0, 110));
      }
    }

    const pivots = [];
    for (const fp of flowPivots) {
      pivots.push([fp.from || '', fp.to || '', fp.reason || '']);
    }
    for (const c of steps) {
      if (c.stepKind === 'pivot' || (c.why && !flowPivots.some((fp) => fp.reason && fp.reason === c.why))) {
        pivots.push([c.turn, String(c.title || '').slice(0, 42), String(c.why || '').slice(0, 80)]);
      }
    }

    const conclusions = [];
    const latestText = String((latest && (latest.conclusion || latest.title)) || '').trim();
    if (latestText) conclusions.push(latestText.slice(0, 110));
    for (const c of steps) {
      for (const dc of Array.isArray(c.decisionChoices) ? c.decisionChoices : []) {
        if (dc && dc.chosen) {
          const line = `chosen: ${dc.chosen}`.slice(0, 100);
          if (!conclusions.includes(line)) conclusions.push(line);
        }
      }
      if ((c.stepKind === 'decision' || c.stepKind === 'finding') && c.conclusion) {
        const line = `${c.title}: ${c.conclusion}`.slice(0, 96);
        if (!conclusions.includes(line)) conclusions.push(line);
      }
    }
    const verifiedCount = steps.filter((c) => c.verifiedByCommand && !c.isStale).length;

    const open = [...new Set([
      ...steps.flatMap((c) => c.openItems || []).map((s) => String(s || '').trim()),
      ...steps.filter((c) => ATTENTION_STATUSES.has(c.effectiveStatus) || c.isStale)
        .map((c) => `[${c.effectiveStatus}] ${c.title}`)
    ].filter(Boolean))].slice(-4).map((s) => s.slice(0, 64));

    const files = [...new Set(steps.flatMap((c) => c.touchedFiles || []))].slice(0, 6).map((s) => String(s).slice(-80));

    sessions.push({
      order: i + 1,
      sessionId: b.sourceSessionId,
      title: String(b.rawTitle || b.title || '').slice(0, 60),
      bucket: b.bucket,
      goal,
      userGoals,
      questions,
      hypothesesAndRejected: [...new Set(hypothesesAndRejected)].slice(0, 4),
      pivots: pivots.slice(0, 4),
      conclusions: conclusions.slice(0, 3),
      verifiedCount,
      open,
      files
    });
  }

  const evidenceLinks = [];
  const seenLinks = new Set();
  for (const rawLink of Array.isArray(globalVm && globalVm.evidenceLinks) ? globalVm.evidenceLinks : []) {
    if (!rawLink || typeof rawLink !== 'object') continue;
    const fromSessionId = String(rawLink.fromSessionId || '').trim();
    const toSessionId = String(rawLink.toSessionId || '').trim();
    const type = String(rawLink.type || '').trim();
    if (!fromSessionId || !toSessionId || fromSessionId === toSessionId || !type) continue;
    const evidence = String(rawLink.evidence || '').slice(0, 40);
    const key = `${fromSessionId}->${toSessionId}:${type}:${evidence}`;
    if (seenLinks.has(key)) continue;
    seenLinks.add(key);
    evidenceLinks.push({ fromSessionId, toSessionId, type, evidence });
    if (evidenceLinks.length >= 16) break;
  }
  for (const e of edges) {
    if (evidenceLinks.length >= 16) break;
    if (!e || !e.isSemantic) continue;
    if (e.type !== 'ref_handoff' && e.type !== 'lineage') continue;
    const fromC = cardById.get(e.fromNodeId);
    const toC = cardById.get(e.toNodeId);
    if (!fromC || !toC || !fromC.sourceSessionId || !toC.sourceSessionId || fromC.sourceSessionId === toC.sourceSessionId) continue;
    const evidence = String(e.label || '').slice(0, 40);
    const key = `${fromC.sourceSessionId}->${toC.sourceSessionId}:${e.type}:${evidence}`;
    if (seenLinks.has(key)) continue;
    seenLinks.add(key);
    evidenceLinks.push({
      fromSessionId: fromC.sourceSessionId,
      toSessionId: toC.sourceSessionId,
      type: e.type,
      evidence
    });
  }

  // Enforce JSON character budget by dropping oldest non-attention sessions first when oversized.
  let kept = sessions.slice();
  const buildPayload = () => {
    const validIds = new Set(kept.map((s) => s.sessionId));
    return {
      sessions: kept,
      evidenceLinks: evidenceLinks.filter((l) => validIds.has(l.fromSessionId) && validIds.has(l.toSessionId))
    };
  };
  let payload = buildPayload();
  while (kept.length > 2 && JSON.stringify(payload).length > maxChars) {
    const dropIdx = kept.findIndex((s) => s.bucket === 'settled');
    kept.splice(dropIdx !== -1 ? dropIdx : 0, 1);
    payload = buildPayload();
  }
  return payload;
}

export function globalBoardToMarkdown(globalVm, lang = 'zh') {
  const isZh = lang !== 'en';
  if (!globalVm || !Array.isArray(globalVm.blocks) || globalVm.blocks.length === 0) {
    return isZh ? '# 全局思维链\n\n> 暂无匹配的并行会话。' : '# Global Thought Chain\n\n> No matching parallel sessions.';
  }
  const st = globalVm.globalStats || {};
  const lines = [
    isZh ? '# 全局思维链' : '# Global Thought Chain',
    '',
    isZh
      ? `- 会话数：${st.totalSessions || globalVm.blocks.length} · 待我介入：${st.attentionCount || 0} · 活跃：${st.activeCount || 0}`
      : `- Sessions: ${st.totalSessions || globalVm.blocks.length} · Attention: ${st.attentionCount || 0} · Active: ${st.activeCount || 0}`
  ];
  if (globalVm.goal) {
    lines.push('', isZh ? '## 核心目标' : '## Overarching Goal', '', globalVm.goal);
  }
  if (globalVm.summary) {
    lines.push('', isZh ? '## 判断演进' : '## Judgment Evolution', '', globalVm.summary);
  }
  if (Array.isArray(globalVm.pivots) && globalVm.pivots.length > 0) {
    lines.push('', isZh ? '## 关键转向与被否决方案' : '## Key Pivots & Rejected Options');
    for (const p of globalVm.pivots) {
      const arrow = p.from && p.to ? `${p.from} → ${p.to}` : p.to || p.from || '';
      const prefix = p.sessionTitle ? `**${p.sessionTitle}**：` : '';
      lines.push(`- ${prefix}${arrow}${p.reason ? `（${p.reason}）` : ''}`);
    }
  }
  const cardById = new Map((globalVm.cards || []).map((c) => [c.id, c]));
  lines.push('', isZh ? '## 会话脉络' : '## Session Timeline');
  for (const blk of globalVm.blocks) {
    const bMeta = BUCKET_META[blk.bucket];
    const stateTag = blk.bucket !== 'settled' && bMeta ? ` [${isZh ? bMeta.zh : bMeta.en}]` : '';
    lines.push(`- **${blk.title}** (${blk.turnRange})${stateTag}`);
    if (blk.goal && blk.goal.trim() && blk.goal.trim() !== blk.title.trim()) {
      lines.push(`  - ${isZh ? '目标' : 'Goal'} · ${blk.goal.trim()}`);
    }
    for (const sid of blk.stepIds || []) {
      const c = cardById.get(sid);
      if (!c) continue;
      lines.push(`  - #${c.turn} ${c.title}${c.conclusion ? ` — ${c.conclusion}` : ''}`);
      if (c.why) lines.push('    - ' + (isZh ? '依据' : 'Why') + ' · ' + c.why);
      if (c.openItems?.length) lines.push('    - ' + (isZh ? '待定' : 'Open') + ' · ' + c.openItems.join(' · '));
    }
  }
  const cross = (globalVm.edges || []).filter((e) => e.isSemantic);
  if (cross.length > 0) {
    lines.push('', isZh ? '## 跨会话关联' : '## Cross-Session Links');
    for (const e of cross) {
      const fromC = cardById.get(e.fromNodeId);
      const toC = cardById.get(e.toNodeId);
      if (!fromC || !toC) continue;
      lines.push(`- ${fromC.sourceSessionTitle} → ${toC.sourceSessionTitle} (${e.type}${e.label ? `: ${e.label}` : ''})`);
    }
  }
  return lines.join('\n');
}
