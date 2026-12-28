// Pure shared thought-chain board model, thinking cue extractor & flow normalizer.
import { BRANCH_ROLE_LABELS, PHASE_LABELS, STEP_LABELS } from './browser/i18n-core.mjs';
import { extractScoredThinkingCues } from './extraction-signals.mjs';
import { isNodeOpenItemsActive } from './status.mjs';
import { clipTitleAtBoundary, formatDecisionChoicesWhy, isNeedsSubstantiveTitle } from './turn-builder.mjs';
export { boardToMermaid } from './browser/board-layout.mjs';

export const PHASE_KEYS = ['explore', 'hypothesize', 'pivot', 'build', 'verify', 'decide'];

export const PHASE_PALETTE = {
  explore: { colorKey: 'blue', labelZh: PHASE_LABELS.zh.explore, labelEn: PHASE_LABELS.en.explore },
  hypothesize: { colorKey: 'violet', labelZh: PHASE_LABELS.zh.hypothesize, labelEn: PHASE_LABELS.en.hypothesize },
  pivot: { colorKey: 'orange', labelZh: PHASE_LABELS.zh.pivot, labelEn: PHASE_LABELS.en.pivot },
  build: { colorKey: 'ink', labelZh: PHASE_LABELS.zh.build, labelEn: PHASE_LABELS.en.build },
  verify: { colorKey: 'green', labelZh: PHASE_LABELS.zh.verify, labelEn: PHASE_LABELS.en.verify },
  decide: { colorKey: 'yellow', labelZh: PHASE_LABELS.zh.decide, labelEn: PHASE_LABELS.en.decide },
  '': { colorKey: 'gray', labelZh: PHASE_LABELS.zh[''], labelEn: PHASE_LABELS.en[''] }
};

export const STEP_KIND_KEYS = [
  'goal',
  'question',
  'hypothesis',
  'finding',
  'pivot',
  'decision',
  'action',
  'blocker'
];

export const STEP_KIND_META = {
  goal: { colorKey: 'teal', labelZh: STEP_LABELS.zh.goal, labelEn: STEP_LABELS.en.goal },
  question: { colorKey: 'blue', labelZh: STEP_LABELS.zh.question, labelEn: STEP_LABELS.en.question },
  hypothesis: { colorKey: 'violet', labelZh: STEP_LABELS.zh.hypothesis, labelEn: STEP_LABELS.en.hypothesis },
  finding: { colorKey: 'green', labelZh: STEP_LABELS.zh.finding, labelEn: STEP_LABELS.en.finding },
  pivot: { colorKey: 'orange', labelZh: STEP_LABELS.zh.pivot, labelEn: STEP_LABELS.en.pivot },
  decision: { colorKey: 'yellow', labelZh: STEP_LABELS.zh.decision, labelEn: STEP_LABELS.en.decision },
  action: { colorKey: 'gray', labelZh: STEP_LABELS.zh.action, labelEn: STEP_LABELS.en.action },
  blocker: { colorKey: 'red', labelZh: STEP_LABELS.zh.blocker, labelEn: STEP_LABELS.en.blocker },
  '': { colorKey: 'gray', labelZh: STEP_LABELS.zh[''], labelEn: STEP_LABELS.en[''] }
};

export const EDGE_TYPES = [
  'leads_to',
  'pivots_to',
  'revises',
  'branches_to',
  'merges_into',
  'raises',
  'resolves',
  'blocks'
];

const PHASE_SET = new Set(PHASE_KEYS);
const STEP_KIND_SET = new Set(STEP_KIND_KEYS);
const EDGE_TYPE_SET = new Set(EDGE_TYPES);

const EDGE_PRIORITY = {
  pivots_to: 8,
  revises: 7,
  blocks: 6,
  raises: 5,
  resolves: 4,
  merges_into: 3,
  branches_to: 2,
  leads_to: 1
};

export const MAX_SEMANTIC_EDGES = 28;
export const MAX_PIVOTS = 6;
export const UNREFINED_CHUNK_MAX = 6;
const TIME_GAP_MS = 30 * 60 * 1000;
const MAX_THINKING_CUES = 2;

function isBranchKind(node) {
  return Boolean(node && (node.kind === 'subagent' || node.kind === 'swarm'));
}

export function normalizePhase(raw) {
  const s = String(raw || '').trim().toLowerCase();
  return PHASE_SET.has(s) ? s : '';
}

export function normalizeStepKind(raw) {
  const s = String(raw || '').trim().toLowerCase();
  return STEP_KIND_SET.has(s) ? s : '';
}

/**
 * Extract up to 2 high-signal pivot/decision sentences from reasoning/thinking blocks.
 * Delegates to scored three-window cue extraction that skips cipher blobs.
 */
export function extractThinkingCue(thinkingBlocks, maxChars = 260) {
  return extractScoredThinkingCues(thinkingBlocks, { maxCues: MAX_THINKING_CUES, maxChars });
}

function buildTurnToNodeIdMap(nodes) {
  const map = new Map();
  for (const n of nodes) {
    if (!n || typeof n.id !== 'string' || !n.id || n.isTopicGroup || isBranchKind(n)) continue;
    if (Array.isArray(n.sourceTurns) && n.sourceTurns.length > 0) {
      for (const rawT of n.sourceTurns) {
        const tNum = Math.floor(Number(rawT));
        if (Number.isFinite(tNum) && tNum > 0 && !map.has(tNum)) {
          map.set(tNum, n.id);
        }
      }
    }
    const turnNum = Math.floor(Number(n.turn));
    if (Number.isFinite(turnNum) && turnNum > 0 && !map.has(turnNum)) {
      map.set(turnNum, n.id);
    }
  }
  return map;
}

/**
 * Normalize an LLM or persisted `flow` object against the session's real nodes.
 * Maps 1-based turns via `sourceTurns`, drops self-loops (e.g. merged turns) & dangling edges,
 * deduplicates pairs by semantic priority, and caps at 28 edges and 6 pivots.
 */
export function normalizeFlowGraph(rawFlow, nodes = []) {
  if (!rawFlow || typeof rawFlow !== 'object' || Array.isArray(rawFlow)) return null;
  const list = Array.isArray(nodes) ? nodes.filter((n) => n && typeof n === 'object' && typeof n.id === 'string' && n.id) : [];
  if (list.length === 0) return null;

  const validCardIds = new Set(list.filter((n) => !n.isTopicGroup).map((n) => n.id));
  const turnToId = buildTurnToNodeIdMap(list);

  const resolveEndpoint = (turnVal, idVal) => {
    const tNum = Math.floor(Number(turnVal));
    if (Number.isFinite(tNum) && tNum > 0) {
      const mapped = turnToId.get(tNum);
      if (mapped && validCardIds.has(mapped)) return mapped;
      return '';
    }
    if (typeof idVal === 'string' && validCardIds.has(idVal)) return idVal;
    return '';
  };

  const goal = typeof rawFlow.goal === 'string'
    ? rawFlow.goal.replace(/\s+/g, ' ').trim().slice(0, 100)
    : '';
  const summary = typeof rawFlow.summary === 'string'
    ? rawFlow.summary.replace(/\s+/g, ' ').trim().slice(0, 160)
    : '';

  const edgeByPair = new Map();
  for (const rawEdge of Array.isArray(rawFlow.edges) ? rawFlow.edges : []) {
    if (!rawEdge || typeof rawEdge !== 'object') continue;
    const type = String(rawEdge.type || '').trim();
    if (!EDGE_TYPE_SET.has(type)) continue;
    const fromNodeId = resolveEndpoint(rawEdge.fromTurn, rawEdge.fromNodeId);
    const toNodeId = resolveEndpoint(rawEdge.toTurn, rawEdge.toNodeId);
    if (!fromNodeId || !toNodeId || fromNodeId === toNodeId) continue;

    const label = typeof rawEdge.label === 'string'
      ? rawEdge.label.replace(/\s+/g, ' ').trim().slice(0, 40)
      : '';
    const pairKey = `${fromNodeId}->${toNodeId}`;
    const existing = edgeByPair.get(pairKey);
    if (!existing) {
      edgeByPair.set(pairKey, { fromNodeId, toNodeId, type, label });
    } else {
      const curPri = EDGE_PRIORITY[type] || 0;
      const oldPri = EDGE_PRIORITY[existing.type] || 0;
      if (curPri > oldPri || (curPri === oldPri && label && !existing.label)) {
        edgeByPair.set(pairKey, { fromNodeId, toNodeId, type, label: label || existing.label });
      }
    }
  }

  const edges = Array.from(edgeByPair.values())
    .sort((a, b) => (EDGE_PRIORITY[b.type] || 0) - (EDGE_PRIORITY[a.type] || 0))
    .slice(0, MAX_SEMANTIC_EDGES);

  const pivots = [];
  const seenPivots = new Set();
  for (const rawPivot of Array.isArray(rawFlow.pivots) ? rawFlow.pivots : []) {
    if (!rawPivot || typeof rawPivot !== 'object') continue;
    const nodeId = resolveEndpoint(rawPivot.turn, rawPivot.nodeId);
    if (!nodeId) continue;
    const from = typeof rawPivot.from === 'string' ? rawPivot.from.replace(/\s+/g, ' ').trim().slice(0, 40) : '';
    const to = typeof rawPivot.to === 'string' ? rawPivot.to.replace(/\s+/g, ' ').trim().slice(0, 40) : '';
    const reason = typeof rawPivot.reason === 'string' ? rawPivot.reason.replace(/\s+/g, ' ').trim().slice(0, 100) : '';
    if (!from && !to && !reason) continue;
    const key = `${nodeId}|${from}|${to}`;
    if (seenPivots.has(key)) continue;
    seenPivots.add(key);
    pivots.push({ nodeId, from, to, reason });
    if (pivots.length >= MAX_PIVOTS) break;
  }

  if (!goal && !summary && edges.length === 0 && pivots.length === 0) return null;
  return { goal, summary, edges, pivots };
}

function inferBranchRole(node) {
  const hay = `${(node && node.title) || ''} ${(node && node.branchMeta && node.branchMeta.role) || ''}`;
  if (/(?:eval|test|verify|bench|qa|check|评测|测试|验证|基准)/i.test(hay)) {
    return { roleKey: 'verify', zh: BRANCH_ROLE_LABELS.zh.verify, en: BRANCH_ROLE_LABELS.en.verify };
  }
  if (/(?:review|audit|lint|审查|评审|复核)/i.test(hay)) {
    return { roleKey: 'review', zh: BRANCH_ROLE_LABELS.zh.review, en: BRANCH_ROLE_LABELS.en.review };
  }
  if (/(?:research|explore|search|investigat|调研|探索|检索|排查)/i.test(hay)) {
    return { roleKey: 'explore', zh: BRANCH_ROLE_LABELS.zh.explore, en: BRANCH_ROLE_LABELS.en.explore };
  }
  return node && node.kind === 'swarm'
    ? { roleKey: 'worker', zh: BRANCH_ROLE_LABELS.zh.swarm, en: BRANCH_ROLE_LABELS.en.swarm }
    : { roleKey: 'worker', zh: BRANCH_ROLE_LABELS.zh.worker, en: BRANCH_ROLE_LABELS.en.worker };
}

function branchStatusColorKey(effStatus) {
  if (effStatus === 'ERRORED' || effStatus === 'NEEDOK') return 'red';
  if (effStatus === 'DOING') return 'blue';
  if (effStatus === 'DONE') return 'green';
  return 'gray';
}

const EXPLICIT_GOAL_INTENT_RE =
  /(?:我想|我要|我需要|希望能|目标是|目的是|帮我(?:把|做|写|改|实现|设计|排查|修复|搭建|整理|优化|规划|加|建)|请(?:帮我)?(?:把|做|写|改|实现|设计|排查|修复|搭建|整理|优化|规划)|能(?:不能|否)?把.{2,40}(?:做成|改成|变成|统一|合并|提取|加上|放到|做|实现)|能不能(?:让|给|把|帮|做|改|加|实现|识别|支持)|麻烦(?:把|帮|不要|让)|另外(?:帮我|你看能不能|把|再)|\bi\s+(?:want|need|would\s+like)\s+to\b|\bmy\s+goal\s+is\b|\bgoal\s*:|\bplease\s+(?:build|create|implement|add|fix|refactor|design|update|make|help\s+me)\b|\bcan\s+you\s+(?:build|create|implement|add|fix|refactor|design|update|make|turn|unify|merge|extract|support)\b|\blet(?:'s|s)\s+(?:build|create|implement|add|fix|refactor|design|update|make)\b)/i;

const PURE_EXPLANATION_Q_RE =
  /(?:^(?:为什么|为何|解释一下|讲一下|说明一下|什么(?:是|原因|意思|区别)|怎么(?:回事|工作|运作|触发|判断)|why\b|how\s+(?:does|do|is|are)\b|what(?:'s|\s+is|\s+are|\s+does)\b|which\s+(?:one|is|are)\b|(?:when|where)\s+(?:does|do|is)\b|can\s+you\s+explain\b))/i;

export function isLikelyUserGoalNode(node, { isFirstSubstantive = false, existingGoalCount = 0, totalSubstantive = 1 } = {}) {
  if (!node || node.isTopicGroup || isBranchKind(node) || node.isWaitingStub) return false;
  const rawText = String(node.userPreview || node.title || '').replace(/\s+/g, ' ').trim();
  if (rawText.length < 4 || isNeedsSubstantiveTitle(rawText)) return false;
  if (isFirstSubstantive) {
    return !PURE_EXPLANATION_Q_RE.test(rawText);
  }
  const cap = Math.max(2, Math.min(4, Math.ceil(Math.max(1, totalSubstantive) / 4)));
  return (
    existingGoalCount < cap &&
    rawText.length >= 14 &&
    EXPLICIT_GOAL_INTENT_RE.test(rawText) &&
    !PURE_EXPLANATION_Q_RE.test(rawText)
  );
}

export function resolveSessionGoal(cards = [], normFlow = null) {
  const list = Array.isArray(cards) ? cards : [];
  const mainCards = list.filter((c) => c && !c.isBranch && !c.isTopicGroup);
  const goalCardIds = mainCards.filter((c) => c.stepKind === 'goal').map((c) => c.id);
  const firstGoalCard = goalCardIds.length > 0 ? mainCards.find((c) => c.id === goalCardIds[0]) : null;
  const firstSubstantiveMainCard =
    mainCards.find((c) => c.title && !isNeedsSubstantiveTitle(c.title)) || mainCards[0] || null;
  const flowGoal = normFlow && typeof normFlow.goal === 'string' ? normFlow.goal.trim() : '';
  const goal =
    flowGoal ||
    (firstGoalCard && (firstGoalCard.title || firstGoalCard.question)) ||
    (firstSubstantiveMainCard && firstSubstantiveMainCard.title) ||
    '';
  const goalCardId = goalCardIds[0] || (firstSubstantiveMainCard && firstSubstantiveMainCard.id) || '';
  return {
    goal: String(goal || '').trim(),
    goalCardId,
    goalCardIds: goalCardIds.length > 0 ? goalCardIds : (goalCardId ? [goalCardId] : [])
  };
}

function inferStepKindFallback(node, goalCtx = {}) {
  const explicit = normalizeStepKind(node && node.stepKind);
  if (explicit) return explicit;
  if (!node) return '';
  const eff = String(node.effectiveStatus || node.status || '').toUpperCase();
  if (isBranchKind(node)) {
    // Completed or waiting subagents must not be mislabeled as blockers or main-chain decisions.
    if (eff === 'ERRORED' || eff === 'NEEDOK') return 'blocker';
    return '';
  }
  if (eff === 'ERRORED' || eff === 'NEEDOK') return 'blocker';
  if (Array.isArray(node.decisionChoices) && node.decisionChoices.length > 0) return 'decision';
  if (isLikelyUserGoalNode(node, goalCtx)) return 'goal';
  if (node.question) return 'question';
  if (node.verifiedByCommand) return 'finding';
  if (Array.isArray(node.touchedFiles) && node.touchedFiles.length > 0) return 'action';
  if (node.conclusion && eff === 'DONE') return 'decision';
  return '';
}

function inferPhaseFallback(cards) {
  if (!Array.isArray(cards) || cards.length === 0) return '';
  if (cards.some((c) => c.stepKind === 'blocker' || c.stepKind === 'pivot')) return 'pivot';
  if (cards.some((c) => c.verifiedByCommand)) return 'verify';
  if (cards.some((c) => c.touchedFiles && c.touchedFiles.length > 0)) return 'build';
  if (cards.some((c) => c.question)) return 'explore';
  if (cards.some((c) => c.conclusion)) return 'decide';
  return '';
}

function toBoardCard(node, blockId, { refined = false, hasUnrefinedTurns = false, isLatestMain = false, maxTurn = 0, goalCtx = {} } = {}) {
  const isBranch = isBranchKind(node);
  const effStatus = String(node.effectiveStatus || node.status || 'TODO').toUpperCase();
  const stepKind = inferStepKindFallback(node, goalCtx);
  const stepMeta = STEP_KIND_META[stepKind] || STEP_KIND_META[''];
  const branchRole = isBranch ? inferBranchRole(node) : null;
  const stepColorKey = isBranch ? branchStatusColorKey(effStatus) : stepMeta.colorKey || 'gray';
  const isTailUnrefined = Boolean(
    refined &&
      !isBranch &&
      !node.isTopicGroup &&
      node.source === 'transcript' &&
      (!Array.isArray(node.sourceTurns) || node.sourceTurns.length === 0)
  );
    const activeOpenItems = isNodeOpenItemsActive(node, {
      refined,
      isLatest: isLatestMain,
      hasUnrefinedTurns,
      maxTurn
    }) && Array.isArray(node.openItems) ? node.openItems.slice(0, 6) : [];
    const decisionChoices = Array.isArray(node.decisionChoices) ? node.decisionChoices.slice(0, 4) : [];
    const explicitWhy = typeof node.why === 'string' ? node.why.trim().slice(0, 80) : '';
    const autoWhy = formatDecisionChoicesWhy(decisionChoices, 80);
    return {
    id: node.id,
    turn: Number(node.turn) || 0,
    parentId: node.parentId || null,
    blockId,
    kind: node.kind || 'turn',
    isBranch,
    isTopicGroup: Boolean(node.isTopicGroup),
    isTailUnrefined,
    title: String(node.title || '').trim(),
    question: String(node.question || '').trim(),
    conclusion: String(node.conclusion || '').trim(),
    status: String(node.status || '').trim(),
    effectiveStatus: effStatus,
    isStatusManual: Boolean(node.isStatusManual),
    isStale: Boolean(node.isStale),
    staleFiles: Array.isArray(node.staleFiles) ? node.staleFiles.slice(0, 6) : [],
    verifiedByCommand: Boolean(node.verifiedByCommand),
    recoveredFromError: Boolean(node.recoveredFromError),
    milestonesCount: Array.isArray(node.milestones) ? node.milestones.length : 0,
    pinned: Boolean(node.pinned),
    importance: Math.max(0, Math.min(3, Math.round(Number(node.importance) || 0))),
    openItems: activeOpenItems,
    touchedFiles: Array.isArray(node.touchedFiles) ? node.touchedFiles.slice(0, 12) : [],
    artifacts: Array.isArray(node.artifacts) ? node.artifacts.slice(0, 4) : [],
    branchMeta: node.branchMeta ? { ...node.branchMeta } : null,
    branchRoleKey: branchRole ? branchRole.roleKey : '',
    branchRoleZh: branchRole ? branchRole.zh : '',
    branchRoleEn: branchRole ? branchRole.en : '',
    stepKind,
    stepColorKey,
    goalPrompt: stepKind === 'goal' ? String(node.userPreview || '').replace(/\s+/g, ' ').trim().slice(0, 200) : '',
    decisionChoices,
    why: explicitWhy || autoWhy,
    whyIsAutoDecision: Boolean(autoWhy && (!explicitWhy || explicitWhy === autoWhy)),
    reasoningPreview: typeof node.reasoningPreview === 'string' ? node.reasoningPreview.trim().slice(0, 260) : '',
    sourceTurns: Array.isArray(node.sourceTurns) ? node.sourceTurns.slice() : [],
    isSuperseded: false,
    supersededBy: '',
    salience: isBranch ? 'branch' : 'spine'
  };
}

const DELIVERABLE_REF_RE = /\bPR\s*#\d+\b/gi;
const SPINE_STEP_KINDS = new Set(['goal', 'question', 'hypothesis', 'pivot', 'decision', 'blocker']);
const SPINE_STATUSES = new Set(['ERRORED', 'NEEDOK', 'DOING', 'TOREVIEW']);

function buildBoardOutcomeSummary(nodes = [], cards = [], pivots = [], goalInfo = null) {
  if (!Array.isArray(cards) || cards.length === 0) return null;
  const pivotTargetIds = new Set((pivots || []).map((p) => p && p.nodeId).filter(Boolean));
  const mainCards = cards.filter((c) => !c.isBranch && !c.isTopicGroup);
  let decisionCards = mainCards.filter(
    (c) => (c.stepKind === 'decision' || c.stepKind === 'pivot' || (pivotTargetIds.has(c.id) && c.conclusion)) && !c.isSuperseded
  );
  if (decisionCards.length === 0) {
    decisionCards = mainCards.filter((c) => c.conclusion && c.effectiveStatus === 'DONE' && !c.isSuperseded).slice(-4);
  }
  const decisions = decisionCards.slice(-6).map((c) => ({
    nodeId: c.id,
    turn: c.turn,
    title: c.title,
    conclusion: c.conclusion,
    stepKind: c.stepKind || 'decision'
  }));

  const fileSet = new Set();
  const pathArtifacts = [];
  const noteArtifacts = [];
  const artifactKeys = new Set();
  const deliverableRefs = [];
  const refKeys = new Set();
  const openItems = [];
  let verifiedCount = 0;
  let staleCount = 0;

  for (const c of cards) {
    if (c.verifiedByCommand && !c.isStale) verifiedCount += 1;
    if (c.isStale) staleCount += 1;
    for (const f of c.touchedFiles || []) {
      const clean = String(f || '').trim();
      if (clean) fileSet.add(clean);
    }
    for (const a of c.artifacts || []) {
      if (!a || typeof a !== 'object') continue;
      const artPath = String(a.path || '').trim();
      const artLabel = String(a.label || artPath || '').trim();
      if (!artLabel && !artPath) continue;
      const key = `${a.kind || ''}:${artPath || artLabel}`;
      if (!artifactKeys.has(key)) {
        artifactKeys.add(key);
        const item = {
          kind: a.kind || 'artifact',
          label: artLabel,
          path: artPath,
          nodeId: c.id
        };
        if (artPath) {
          if (pathArtifacts.length < 4) pathArtifacts.push(item);
        } else if (noteArtifacts.length < 1) {
          noteArtifacts.push(item);
        }
      }
    }
    const textHay = `${c.title || ''} ${c.conclusion || ''}`;
    DELIVERABLE_REF_RE.lastIndex = 0;
    let m;
    while ((m = DELIVERABLE_REF_RE.exec(textHay))) {
      const ref = m[0].replace(/\s+/g, ' ').toUpperCase();
      if (!refKeys.has(ref) && deliverableRefs.length < 6) {
        refKeys.add(ref);
        deliverableRefs.push(ref);
      }
    }
    if (!c.isSuperseded) {
      for (const rawOpen of c.openItems || []) {
        const text = String(rawOpen || '').trim();
        if (text && openItems.length < 6) {
          openItems.push({ nodeId: c.id, turn: c.turn, text });
        }
      }
    }
  }

  for (const n of nodes || []) {
    if (!n || n.isTopicGroup) continue;
    for (const f of n.touchedFiles || []) {
      const clean = String(f || '').trim();
      if (clean) fileSet.add(clean);
    }
  }

  const artifactList = pathArtifacts.length > 0 ? pathArtifacts : noteArtifacts;
  const allFiles = Array.from(fileSet);
  const hasContent =
    decisions.length > 0 ||
    allFiles.length > 0 ||
    artifactList.length > 0 ||
    openItems.length > 0 ||
    deliverableRefs.length > 0 ||
    verifiedCount > 0 ||
    staleCount > 0;
  if (!hasContent) return null;

  return {
    goal: goalInfo && goalInfo.goal ? String(goalInfo.goal).trim() : '',
    goalCardId: goalInfo && goalInfo.goalCardId ? String(goalInfo.goalCardId) : '',
    decisions,
    files: allFiles.slice(0, 12),
    totalFilesCount: allFiles.length,
    artifacts: artifactList,
    verifiedCount,
    staleCount,
    openItems,
    deliverableRefs
  };
}

function formatTurnRange(cards) {
  const turns = cards
    .filter((c) => !c.isBranch && !c.isTopicGroup && c.turn > 0)
    .map((c) => c.turn)
    .sort((a, b) => a - b);
  if (turns.length === 0) return '';
  const lo = turns[0];
  const hi = turns[turns.length - 1];
  return lo === hi ? `#${lo}` : `#${lo}–#${hi}`;
}

/**
 * Derive a read-only board view model from session nodes and optional normalized `flow`.
 * Single source of truth: blocks reuse L0 roots (or auto-chunk flat unrefined sessions),
 * cards reuse real L1/L2/branch nodes, and default `leads_to`/`branches_to` edges are suppressed
 * wherever an explicit semantic edge already links the pair.
 */
export function deriveBoardViewModel(nodes = [], flow = null, opts = {}) {
  const list = Array.isArray(nodes) ? nodes.filter((n) => n && typeof n === 'object' && typeof n.id === 'string' && n.id) : [];
  if (list.length === 0) {
    return {
      isFallback: true,
      goal: '',
      goalCardId: '',
      goalCardIds: [],
      summary: '',
      blocks: [],
      cards: [],
      edges: [],
      pivots: [],
      activeBlockId: null
    };
  }

  const refined = Boolean(opts && opts.refined);
  const hasUnrefinedTurns = Boolean(opts && opts.hasUnrefinedTurns);
  let lastMainNodeId = '';
  let maxMainTurn = 0;
  for (const n of list) {
    if (n && !n.isTopicGroup && !isBranchKind(n)) {
      lastMainNodeId = n.id;
      const t = Number(n.turn) || 0;
      if (t > maxMainTurn) maxMainTurn = t;
    }
  }
  const compactions = Array.isArray(opts && opts.compactions) ? opts.compactions : [];
  const compactionEntries = compactions
    .map((cp, idx) => ({
      afterTurn: Math.floor(Number(cp && cp.afterTurn)),
      index: Number(cp && cp.index) > 0 ? Number(cp.index) : idx + 1
    }))
    .filter((cp) => Number.isFinite(cp.afterTurn) && cp.afterTurn > 0)
    .sort((a, b) => a.afterTurn - b.afterTurn);
  const compactionTurns = compactionEntries.map((cp) => cp.afterTurn);

  const byId = new Map(list.map((n) => [n.id, n]));
  const childrenMap = new Map();
  for (const n of list) {
    const pid = n.parentId && byId.has(n.parentId) && n.parentId !== n.id ? n.parentId : '__root__';
    if (!childrenMap.has(pid)) childrenMap.set(pid, []);
    childrenMap.get(pid).push(n);
  }

  const isFlatState =
    !list.some((n) => n.isTopicGroup) &&
    !list.some((n) => !isBranchKind(n) && n.parentId && byId.has(n.parentId));

  const blocks = [];
  const cards = [];
  const cardIdSet = new Set();

  const substantiveMainNodes = list.filter((n) => {
    if (!n || n.isTopicGroup || isBranchKind(n) || n.isWaitingStub) return false;
    const rawText = String(n.userPreview || n.title || '').replace(/\s+/g, ' ').trim();
    return rawText.length >= 4 && !isNeedsSubstantiveTitle(rawText);
  });
  const firstSubstantiveId = substantiveMainNodes.length > 0 ? substantiveMainNodes[0].id : '';
  const totalSubstantive = Math.max(1, substantiveMainNodes.length);
  let goalCount = 0;

  const pushCard = (node, blockId) => {
    if (!node || cardIdSet.has(node.id)) return null;
    const card = toBoardCard(node, blockId, {
      refined,
      hasUnrefinedTurns,
      isLatestMain: node.id === lastMainNodeId,
      maxTurn: maxMainTurn,
      goalCtx: {
        isFirstSubstantive: node.id === firstSubstantiveId,
        existingGoalCount: goalCount,
        totalSubstantive
      }
    });
    if (card.stepKind === 'goal') goalCount += 1;
    cardIdSet.add(card.id);
    cards.push(card);
    return card;
  };

  if (isFlatState) {
    const mainTurns = (childrenMap.get('__root__') || []).filter((n) => !isBranchKind(n));
    const orphanBranches = (childrenMap.get('__root__') || []).filter((n) => isBranchKind(n));
    const chunks = [];
    let curChunk = [];

    for (let i = 0; i < mainTurns.length; i += 1) {
      const tn = mainTurns[i];
      if (curChunk.length > 0) {
        const prev = curChunk[curChunk.length - 1];
        const prevTurn = Number(prev.turn) || 0;
        const curTurn = Number(tn.turn) || 0;
        const hitCompaction = compactionTurns.some((ct) => prevTurn <= ct && curTurn > ct);
        const prevTs = Number(prev.createdAt) || 0;
        const curTs = Number(tn.createdAt) || 0;
        const hitTimeGap = prevTs > 0 && curTs > 0 && curTs - prevTs >= TIME_GAP_MS;
        const hitMax = curChunk.length >= UNREFINED_CHUNK_MAX;
        if (hitCompaction || hitTimeGap || hitMax) {
          chunks.push(curChunk);
          curChunk = [];
        }
      }
      curChunk.push(tn);
    }
    if (curChunk.length > 0) chunks.push(curChunk);
    if (orphanBranches.length > 0) {
      if (chunks.length > 0) chunks[chunks.length - 1].push(...orphanBranches);
      else chunks.push(orphanBranches);
    }

    chunks.forEach((chunkNodes, idx) => {
      const blockId = `chunk-${idx + 1}`;
      const blockCards = [];
      for (const tn of chunkNodes) {
        const c = pushCard(tn, blockId);
        if (c) blockCards.push(c);
        for (const kid of childrenMap.get(tn.id) || []) {
          if (isBranchKind(kid)) {
            const bc = pushCard(kid, blockId);
            if (bc) blockCards.push(bc);
          }
        }
      }
      const firstTitle = chunkNodes[0] && chunkNodes[0].title ? clipTitleAtBoundary(chunkNodes[0].title, 36) : '';
      const phase = inferPhaseFallback(blockCards);
      const pal = PHASE_PALETTE[phase] || PHASE_PALETTE[''];
      blocks.push({
        id: blockId,
        rootNodeId: null,
        title: firstTitle || '',
        fallbackStageIndex: firstTitle ? 0 : idx + 1,
        phase,
        colorKey: pal.colorKey,
        summary: '',
        turnRange: formatTurnRange(blockCards),
        isSynthetic: true,
        isActive: false,
        stepIds: blockCards.map((c) => c.id)
      });
    });
  } else {
    const roots = childrenMap.get('__root__') || [];
    const collectSubtree = (node, out, seen) => {
      if (!node || seen.has(node.id)) return;
      seen.add(node.id);
      if (!node.isTopicGroup) out.push(node);
      for (const kid of childrenMap.get(node.id) || []) {
        collectSubtree(kid, out, seen);
      }
    };

    for (const root of roots) {
      const rawMembers = [];
      const seen = new Set();
      collectSubtree(root, rawMembers, seen);
      if (rawMembers.length === 0 && root.isTopicGroup) continue;

      const blockId = `blk-${root.id}`;
      const blockCards = [];
      for (const m of rawMembers) {
        const c = pushCard(m, blockId);
        if (c) blockCards.push(c);
      }
      const explicitPhase = normalizePhase(root.phase);
      const phase = explicitPhase || inferPhaseFallback(blockCards);
      const pal = PHASE_PALETTE[phase] || PHASE_PALETTE[''];
      blocks.push({
        id: blockId,
        rootNodeId: root.id,
        title: String(root.title || '').trim(),
        isTitleManual: Boolean(root.isTitleManual),
        fallbackStageIndex: 0,
        phase,
        colorKey: pal.colorKey,
        summary: typeof root.blockSummary === 'string' ? root.blockSummary.trim().slice(0, 60) : '',
        turnRange: formatTurnRange(blockCards),
        isSynthetic: false,
        isActive: false,
        stepIds: blockCards.map((c) => c.id)
      });
    }
  }

  // Mark active block & card: latest DOING card, otherwise last non-branch card in active block
  let activeBlockId = null;
  let activeCardId = null;
  let hasRunningTask = false;
  for (let i = cards.length - 1; i >= 0; i -= 1) {
    if (cards[i].effectiveStatus === 'DOING') {
      activeBlockId = cards[i].blockId;
      activeCardId = cards[i].id;
      hasRunningTask = true;
      break;
    }
  }
  if (!activeBlockId && blocks.length > 0) {
    activeBlockId = blocks[blocks.length - 1].id;
  }
  if (!activeCardId && activeBlockId) {
    for (let i = cards.length - 1; i >= 0; i -= 1) {
      if (cards[i].blockId === activeBlockId && !cards[i].isBranch) {
        activeCardId = cards[i].id;
        break;
      }
    }
    if (!activeCardId) {
      for (let i = cards.length - 1; i >= 0; i -= 1) {
        if (cards[i].blockId === activeBlockId) {
          activeCardId = cards[i].id;
          break;
        }
      }
    }
  }
  for (const blk of blocks) {
    blk.isActive = blk.id === activeBlockId;
  }

  const normFlow = normalizeFlowGraph(flow, list);
  const edges = [];
  const edgePairs = new Set();

  if (normFlow && normFlow.edges.length > 0) {
    for (const e of normFlow.edges) {
      if (!cardIdSet.has(e.fromNodeId) || !cardIdSet.has(e.toNodeId) || e.fromNodeId === e.toNodeId) continue;
      const pairKey = `${e.fromNodeId}->${e.toNodeId}`;
      if (edgePairs.has(pairKey)) continue;
      edgePairs.add(pairKey);
      edges.push({
        id: `e-${edges.length + 1}`,
        fromNodeId: e.fromNodeId,
        toNodeId: e.toNodeId,
        type: e.type,
        label: e.label || '',
        isSemantic: true
      });
    }
  }

  // Deterministic sequential backbone edges (`leads_to`), suppressed if an explicit semantic edge exists
  const mainCards = cards.filter((c) => !c.isBranch);
  for (let i = 1; i < mainCards.length; i += 1) {
    const prev = mainCards[i - 1];
    const cur = mainCards[i];
    if (compactionEntries.length > 0 && prev.turn > 0 && cur.turn > prev.turn) {
      const crossed = compactionEntries.filter((cp) => prev.turn <= cp.afterTurn && cur.turn > cp.afterTurn);
      if (crossed.length > 0) {
        cur.afterCompaction = true;
        cur.compactionIndex = crossed[crossed.length - 1].index;
      }
    }
    const pairKey = `${prev.id}->${cur.id}`;
    if (edgePairs.has(pairKey)) continue;
    edgePairs.add(pairKey);
    edges.push({
      id: `e-${edges.length + 1}`,
      fromNodeId: prev.id,
      toNodeId: cur.id,
      type: 'leads_to',
      label: '',
      isSemantic: false
    });
  }

  // Deterministic branch edges (`branches_to`) from parent card to subagent/swarm card
  for (const c of cards) {
    if (!c.isBranch || !c.parentId || !cardIdSet.has(c.parentId) || c.parentId === c.id) continue;
    const pairKey = `${c.parentId}->${c.id}`;
    if (edgePairs.has(pairKey)) continue;
    edgePairs.add(pairKey);
    edges.push({
      id: `e-${edges.length + 1}`,
      fromNodeId: c.parentId,
      toNodeId: c.id,
      type: 'branches_to',
      label: '',
      isSemantic: false
    });
  }

  const pivots = normFlow ? normFlow.pivots.filter((p) => cardIdSet.has(p.nodeId)) : [];
  const summary = (normFlow && normFlow.summary) || '';
  const isFallback = !normFlow || (normFlow.edges.length === 0 && normFlow.pivots.length === 0);

  // Mark superseded source nodes (pivots_to / revises) and compute spine vs routine salience
  const semanticNodeIds = new Set();
  const supersededByMap = new Map();
  for (const e of edges) {
    if (!e.isSemantic) continue;
    semanticNodeIds.add(e.fromNodeId);
    semanticNodeIds.add(e.toNodeId);
    if ((e.type === 'pivots_to' || e.type === 'revises') && !supersededByMap.has(e.fromNodeId)) {
      supersededByMap.set(e.fromNodeId, e.toNodeId);
    }
  }
  for (const p of pivots) {
    semanticNodeIds.add(p.nodeId);
  }

  let spineCount = 0;
  let routineCount = 0;
  let branchCount = 0;
  const firstMainId = mainCards.length > 0 ? mainCards[0].id : '';
  const lastMainId = mainCards.length > 0 ? mainCards[mainCards.length - 1].id : '';

  for (const c of cards) {
    if (c.isBranch) {
      c.salience = 'branch';
      branchCount += 1;
      continue;
    }
    if (supersededByMap.has(c.id)) {
      c.isSuperseded = true;
      c.supersededBy = supersededByMap.get(c.id);
    }
    const isSpine =
      c.id === firstMainId ||
      c.id === lastMainId ||
      SPINE_STEP_KINDS.has(c.stepKind) ||
      SPINE_STATUSES.has(c.effectiveStatus) ||
      c.isStale ||
      c.pinned ||
      (c.importance || 0) > 0 ||
      semanticNodeIds.has(c.id) ||
      Boolean(c.why) ||
      (Array.isArray(c.openItems) && c.openItems.length > 0) ||
      (c.milestonesCount || 0) >= 2 ||
      Boolean(c.recoveredFromError && c.verifiedByCommand) ||
      c.isTailUnrefined ||
      c.isSuperseded;
    c.salience = isSpine ? 'spine' : 'routine';
    if (isSpine) spineCount += 1;
    else routineCount += 1;
  }

  const spineStats = {
    mainCount: mainCards.length,
    spineCount,
    routineCount,
    branchCount
  };

  // Prioritized attention card IDs: urgent blockers -> stale/review -> open items
  const attentionHigh = [];
  const attentionMid = [];
  const attentionLow = [];
  const attentionSeen = new Set();
  for (const c of cards) {
    if (attentionSeen.has(c.id) || c.isSuperseded) continue;
    if (c.effectiveStatus === 'ERRORED' || c.effectiveStatus === 'NEEDOK') {
      attentionSeen.add(c.id);
      attentionHigh.push(c.id);
    } else if (c.isStale || c.effectiveStatus === 'TOREVIEW') {
      attentionSeen.add(c.id);
      attentionMid.push(c.id);
    } else if (Array.isArray(c.openItems) && c.openItems.length > 0) {
      attentionSeen.add(c.id);
      attentionLow.push(c.id);
    }
  }
  const attentionCardIds = [...attentionHigh, ...attentionMid, ...attentionLow];
  const attentionSet = new Set(attentionCardIds);
  const cardByIdMap = new Map(cards.map((c) => [c.id, c]));
  const pivotIdSet = new Set(pivots.map((p) => p.nodeId));
  for (const blk of blocks) {
    let cardCount = 0;
    let decisionCount = 0;
    let pivotCount = 0;
    let attentionCount = 0;
    let hasDoing = false;
    let firstGoalCard = null;
    for (const sid of blk.stepIds || []) {
      const c = cardByIdMap.get(sid);
      if (!c) continue;
      if (!c.isBranch) cardCount += 1;
      if (!firstGoalCard && !c.isBranch && c.stepKind === 'goal') firstGoalCard = c;
      if (!c.isBranch && !c.isSuperseded && (c.stepKind === 'decision' || c.stepKind === 'pivot' || (pivotIdSet.has(sid) && c.conclusion))) decisionCount += 1;
      if (pivotIdSet.has(sid)) pivotCount += 1;
      if (attentionSet.has(sid)) attentionCount += 1;
      if (c.effectiveStatus === 'DOING') hasDoing = true;
    }
    blk.cardCount = cardCount;
    blk.decisionCount = decisionCount;
    blk.pivotCount = pivotCount;
    blk.attentionCount = attentionCount;
    blk.hasDoing = hasDoing;
    blk.goal = firstGoalCard ? firstGoalCard.title : '';
    blk.goalCardId = firstGoalCard ? firstGoalCard.id : '';
  }

  const goalInfo = resolveSessionGoal(cards, normFlow);
  const outcome = buildBoardOutcomeSummary(list, cards, pivots, goalInfo);

  return {
    isFallback,
    goal: goalInfo.goal,
    goalCardId: goalInfo.goalCardId,
    goalCardIds: goalInfo.goalCardIds,
    summary,
    blocks,
    cards,
    edges,
    pivots,
    activeBlockId,
    activeCardId,
    hasRunningTask,
    attentionCardIds,
    spineStats,
    outcome
  };
}
