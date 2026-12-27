// Isomorphic global thought-chain ViewModel builder (strictly single-host parallel sessions).
// Reuses BoardViewModel shape (`boardKind: 'global'`) so board-layout.mjs, board.js, and <ThoughtBoard>
// stay the single layout & rendering engine with zero duplicated canvas code.
import { resolveEffectiveStatus } from './status.mjs';
import { normalizeStepKind } from './board-core.mjs';

// Kept strictly separate from single-session `EDGE_TYPES` so REFINE_OUTPUT_JSON_SCHEMA is untouched.
export const GLOBAL_EDGE_TYPES = [
  'file_conflict',
  'file_handoff',
  'lineage',
  'ref_handoff',
  'depends_on',
  'parallel_explore'
];

export const GLOBAL_BUCKET_ORDER = ['attention', 'active', 'open', 'settled'];

const GLOBAL_BUCKET_RANK = {
  attention: 0,
  active: 1,
  open: 2,
  settled: 3
};

const BUCKET_META = {
  attention: { phase: 'pivot', colorKey: 'orange', zh: '待我介入', en: 'Needs me' },
  active: { phase: 'build', colorKey: 'blue', zh: '活跃中', en: 'Active' },
  open: { phase: 'decide', colorKey: 'yellow', zh: '有未决', en: 'Open' },
  settled: { phase: 'verify', colorKey: 'green', zh: '已收口', en: 'Settled' }
};

const ATTENTION_STATUSES = new Set(['NEEDOK', 'ERRORED', 'TOREVIEW']);
const ACTIVE_WINDOW_MS = 15 * 60 * 1000;
const CONFLICT_WINDOW_MS = 2 * 60 * 60 * 1000;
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

function getEffectiveSt(node) {
  return String(resolveEffectiveStatus(node) || node.effectiveStatus || node.status || 'TODO').toUpperCase();
}

export function classifySessionBucket(session, nowMs = Date.now()) {
  if (!session || typeof session !== 'object') return 'settled';
  if (session.hasUnreadWakeup) return 'attention';
  const nodes = Array.isArray(session.nodes) ? session.nodes : [];
  let hasDoing = false;
  let hasOpen = false;
  for (const n of nodes) {
    if (!n || n.isTopicGroup) continue;
    const eff = getEffectiveSt(n);
    if (ATTENTION_STATUSES.has(eff) || n.isStale) return 'attention';
    if (eff === 'DOING') hasDoing = true;
    if (eff === 'PAUSED' || (Array.isArray(n.openItems) && n.openItems.length > 0)) {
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

function inferGlobalStepKind(node, effStatus) {
  const explicit = normalizeStepKind(node && node.stepKind);
  if (explicit) return explicit;
  if (ATTENTION_STATUSES.has(effStatus) || (node && node.isStale)) return 'blocker';
  if (node && node.question) return 'question';
  if (node && node.verifiedByCommand) return 'finding';
  if (node && Array.isArray(node.touchedFiles) && node.touchedFiles.length > 0) return 'action';
  if (node && node.conclusion && effStatus === 'DONE') return 'decision';
  return '';
}

function stepColorFor(stepKind, effStatus, isStale) {
  if (isStale || ATTENTION_STATUSES.has(effStatus)) return 'orange';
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

  const pickedIdx = new Set();
  const addIdx = (i) => {
    if (i >= 0 && i < sorted.length && pickedIdx.size < cap) pickedIdx.add(i);
  };

  // Always preserve goal (first) and latest state (last)
  addIdx(0);
  addIdx(sorted.length - 1);

  // Routine verified commands should not crowd out the decisions they verify.
  const groups = [
    (n, st, kind) => ATTENTION_STATUSES.has(st) || n.isStale || kind === 'blocker' || st === 'DOING',
    (n, st, kind) => kind === 'pivot' || (kind === 'decision' && n.why),
    (n, st, kind) => kind === 'decision' || kind === 'finding' || n.pinned || n.importance > 0,
    (n, st, kind) => kind === 'hypothesis' || n.question || n.openItems?.length,
    (n) => n.verifiedByCommand
  ];
  const ranked = sorted.slice(1, -1).reverse().map(({ n, eff }, i) => {
    const kind = normalizeStepKind(n.stepKind);
    const group = groups.findIndex((match) => match(n, eff, kind));
    return { index: sorted.length - i - 2, priority: group < 0 ? groups.length : group };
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

  return Array.from(pickedIdx)
    .sort((a, b) => a - b)
    .map((i) => {
      const { n, turn, eff } = sorted[i];
      const stepKind = inferGlobalStepKind(n, eff);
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
        openItems: Array.isArray(n.openItems) ? n.openItems.slice(0, 4) : [],
        touchedFiles: Array.isArray(n.touchedFiles) ? n.touchedFiles.slice(0, 8) : [],
        artifacts: Array.isArray(n.artifacts) ? n.artifacts.slice(0, 3) : [],
        branchMeta: null,
        branchRoleKey: '',
        branchRoleZh: '',
        branchRoleEn: '',
        stepKind,
        stepColorKey: stepColorFor(stepKind, eff, Boolean(n.isStale)),
        why: typeof n.why === 'string' ? n.why.trim().slice(0, 80) : '',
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

function buildGlobalOutcome(blocks, cards, edges, partialSync) {
  const decisions = [];
  const openItems = [];
  const conflictFiles = new Set();
  const sharedFiles = new Set();
  let verifiedCount = 0;
  let staleCount = 0;

  for (const e of edges) {
    if (e.type === 'file_conflict' && e.label) conflictFiles.add(e.label);
    if (e.type === 'file_handoff' && e.label) sharedFiles.add(e.label);
  }
  for (const c of cards) {
    if (c.verifiedByCommand && !c.isStale) verifiedCount += 1;
    if (c.isStale) staleCount += 1;
    if ((c.stepKind === 'decision' || c.stepKind === 'pivot') && c.conclusion && decisions.length < 6) {
      decisions.push({ nodeId: c.id, turn: c.turn, title: `${c.sourceSessionTitle}: ${c.title}`.slice(0, 64) });
    }
    for (const oi of c.openItems || []) {
      const text = String(oi || '').trim();
      if (text && openItems.length < 6) {
        openItems.push({ nodeId: c.id, turn: c.turn, text: `${c.sourceSessionTitle}: ${text}`.slice(0, 80) });
      }
    }
  }
  const allFiles = Array.from(new Set([...conflictFiles, ...sharedFiles]));
  if (blocks.length === 0) return null;
  return {
    decisions,
    files: allFiles.slice(0, 12),
    totalFilesCount: allFiles.length,
    artifacts: [],
    verifiedCount,
    staleCount,
    openItems,
    deliverableRefs: [],
    partialSync: Boolean(partialSync)
  };
}

export function buildGlobalBoardViewModel(sessions = [], opts = {}) {
  const list = Array.isArray(sessions)
    ? sessions.filter((s) => s && typeof s === 'object' && String(s.id || '').trim())
    : [];
  const currentSessionId = String(opts.currentSessionId || '').trim();
  const currentWorkspaceRoot = normRoot(opts.currentWorkspaceRoot || '');
  const scope = opts.scope === 'all' ? 'all' : 'workspace';
  const timeWindow = opts.timeWindow === '7d' ? '7d' : 'today';
  const filter = opts.filter === 'attention' || opts.filter === 'conflicts' ? opts.filter : 'all';
  const nowMs = Number.isFinite(Number(opts.nowMs)) ? Number(opts.nowMs) : Date.now();
  const partialSync = Boolean(opts.partialSync);

  const emptyStats = {
    totalSessions: 0,
    attentionCount: 0,
    activeCount: 0,
    conflictCount: 0,
    openCount: 0,
    settledCount: 0,
    partialSync
  };
  if (list.length === 0) {
    return {
      boardKind: 'global',
      isFallback: true,
      summary: '',
      blocks: [],
      cards: [],
      edges: [],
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

  // 4. Classify into 4 buckets and sort deterministically
  const enriched = scopeFiltered.map((s) => {
    const bucket = classifySessionBucket(s, nowMs);
    return { session: s, bucket };
  });
  enriched.sort((a, b) => {
    const ra = GLOBAL_BUCKET_RANK[a.bucket] ?? 9;
    const rb = GLOBAL_BUCKET_RANK[b.bucket] ?? 9;
    if (ra !== rb) return ra - rb;
    const aCur = currentSessionId && a.session.id === currentSessionId ? 0 : 1;
    const bCur = currentSessionId && b.session.id === currentSessionId ? 0 : 1;
    if (aCur !== bCur) return aCur - bCur;
    return (Number(b.session.updatedAt) || 0) - (Number(a.session.updatedAt) || 0);
  });

  const capped = enriched.slice(0, MAX_GLOBAL_SESSIONS);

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
    const block = {
      id: blockId,
      rootNodeId: null,
      sourceSessionId: session.id,
      title: String(session.title || '').replace(/`/g, '').trim() || session.id.slice(0, 12),
      fallbackStageIndex: 0,
      phase: bMeta.phase,
      colorKey: bMeta.colorKey,
      summary: wsName ? `${wsName} · ${bMeta.zh}` : bMeta.zh,
      turnRange: `${turnCount}t`,
      isSynthetic: false,
      isActive: (currentSessionId && session.id === currentSessionId) || bucket === 'active',
      hasDoing: bucket === 'active',
      hasConflict: false,
      bucket,
      updatedAt: Number(session.updatedAt) || 0,
      keyPoint: mCards.slice().reverse().find((c) => c.why)?.why ||
        mCards.at(-1).conclusion || mCards.at(-1).title,
      stepIds: mCards.map((c) => c.id),
      cardCount: mCards.length,
      decisionCount: mCards.filter((c) => c.stepKind === 'decision' || c.stepKind === 'pivot').length,
      pivotCount: mCards.filter((c) => c.stepKind === 'pivot').length,
      attentionCount: mCards.filter((c) => ATTENTION_STATUSES.has(c.effectiveStatus) || c.isStale).length
    };
    blocks.push(block);
    sessionCardsMap.set(session.id, { session, bucket, block, cards: mCards });
    for (const c of mCards) {
      cards.push(c);
      cardById.set(c.id, c);
    }
  }

  // 6. Hard-evidence cross-session semantic edges (zero LLM)
  const crossEdges = [];
  const edgePairKeys = new Set();
  const conflictSessionIds = new Set();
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

  const conflictPairs = new Map();
  const handoffPairs = new Map();
  for (const [, owners] of fileOwners.entries()) {
    if (owners.length < 2) continue;
    owners.sort((a, b) => (Number(a.entry.session.updatedAt) || 0) - (Number(b.entry.session.updatedAt) || 0));
    const earlier = owners[0];
    const later = owners[owners.length - 1];
    if (earlier.entry.session.id === later.entry.session.id) continue;
    const pairKey = `${earlier.entry.session.id}->${later.entry.session.id}`;
    const dt = Math.abs((Number(later.entry.session.updatedAt) || 0) - (Number(earlier.entry.session.updatedAt) || 0));
    const bothOpen = earlier.entry.bucket !== 'settled' && later.entry.bucket !== 'settled';
    const targetMap = (bothOpen || dt <= CONFLICT_WINDOW_MS) ? conflictPairs : handoffPairs;
    if (!targetMap.has(pairKey)) {
      targetMap.set(pairKey, { earlier, later, files: [] });
    }
    const rec = targetMap.get(pairKey);
    if (!rec.files.includes(earlier.file)) rec.files.push(earlier.file);
  }

  const formatAggLabel = (files) => {
    const first = basenameOf(files[0] || '');
    return files.length > 1 ? `${first} +${files.length - 1}` : first;
  };
  for (const [, rec] of conflictPairs.entries()) {
    addCrossEdge(rec.earlier.cardId, rec.later.cardId, 'file_conflict', formatAggLabel(rec.files));
    rec.earlier.entry.block.hasConflict = true;
    rec.later.entry.block.hasConflict = true;
    conflictSessionIds.add(rec.earlier.entry.session.id);
    conflictSessionIds.add(rec.later.entry.session.id);
  }
  for (const [pairKey, rec] of handoffPairs.entries()) {
    if (conflictPairs.has(pairKey)) continue;
    addCrossEdge(rec.earlier.cardId, rec.later.cardId, 'file_handoff', formatAggLabel(rec.files));
  }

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
      }
    }
  }
  for (const bEntry of sessionCardsMap.values()) {
    const bText = (bEntry.session.nodes || []).map((n) => `${n.userPreview || ''} ${n.title || ''}`).join(' ');
    for (const aEntry of sessionCardsMap.values()) {
      if (aEntry.session.id === bEntry.session.id) continue;
      if (aEntry.session.id.length >= 10 && bText.includes(aEntry.session.id)) {
        addCrossEdge(
          aEntry.cards[aEntry.cards.length - 1].id,
          bEntry.cards[0].id,
          'ref_handoff',
          aEntry.session.title.slice(0, 14)
        );
      }
    }
  }

  // A cached summary may name other workspaces or describe superseded decisions.
  const synthesis = Array.isArray(opts.synthesis?.sources) && opts.synthesis.sources.length >= 2 &&
    opts.synthesis.sources.every((source) => Array.isArray(source) && sessionCardsMap.has(source[0]) &&
      sessionCardsMap.get(source[0]).block.updatedAt === source[1]) ? opts.synthesis : null;
  // Optional user-triggered AI synthesis edges
  if (synthesis && Array.isArray(synthesis.edges)) {
    for (const raw of synthesis.edges) {
      if (!raw || typeof raw !== 'object') continue;
      if (raw.type !== 'depends_on' && raw.type !== 'parallel_explore') continue;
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

  // 7. Compute globalStats BEFORE sub-filter so counts stay informative
  const globalStats = {
    totalSessions: blocks.length,
    attentionCount: blocks.filter((b) => b.bucket === 'attention').length,
    activeCount: blocks.filter((b) => b.bucket === 'active').length,
    conflictCount: conflictSessionIds.size,
    openCount: blocks.filter((b) => b.bucket === 'open').length,
    settledCount: blocks.filter((b) => b.bucket === 'settled').length,
    partialSync
  };

  // 8. Apply attention / conflicts sub-filter
  let finalBlocks = blocks;
  if (filter === 'attention') {
    finalBlocks = blocks.filter((b) => b.bucket === 'attention');
  } else if (filter === 'conflicts') {
    finalBlocks = blocks.filter((b) => b.hasConflict);
  }
  const keepBlockIds = new Set(finalBlocks.map((b) => b.id));
  const finalCards = cards.filter((c) => keepBlockIds.has(c.blockId));
  const keepCardIds = new Set(finalCards.map((c) => c.id));
  const finalCrossEdges = crossEdges.filter((e) => keepCardIds.has(e.fromNodeId) && keepCardIds.has(e.toNodeId));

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
      ? finalBlocks[0].id
      : null;
  const activeCardId =
    finalCards.find((c) => c.blockId === activeBlockId)?.id ||
    (finalCards.length > 0 ? finalCards[finalCards.length - 1].id : null);

  return {
    boardKind: 'global',
    isFallback: !synthesis,
    summary: (filter === 'all' && synthesis && typeof synthesis.summary === 'string' && synthesis.summary.trim()) || '',
    blocks: finalBlocks,
    cards: finalCards,
    edges,
    pivots: [],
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
    outcome: buildGlobalOutcome(finalBlocks, finalCards, finalCrossEdges, partialSync),
    globalStats
  };
}

export function globalBoardToMarkdown(globalVm, lang = 'zh') {
  const isZh = lang !== 'en';
  if (!globalVm || !Array.isArray(globalVm.blocks) || globalVm.blocks.length === 0) {
    return isZh ? '# 全局态势\n\n> 暂无匹配的并行会话。' : '# Global Situation\n\n> No matching parallel sessions.';
  }
  const st = globalVm.globalStats || {};
  const lines = [
    isZh ? '# 全局态势' : '# Global Situation',
    '',
    isZh
      ? `- 会话数：${st.totalSessions || globalVm.blocks.length} · 待我介入：${st.attentionCount || 0} · 活跃：${st.activeCount || 0} · 冲突：${st.conflictCount || 0}`
      : `- Sessions: ${st.totalSessions || globalVm.blocks.length} · Attention: ${st.attentionCount || 0} · Active: ${st.activeCount || 0} · Conflicts: ${st.conflictCount || 0}`
  ];
  if (globalVm.summary) {
    lines.push('', `> ${globalVm.summary}`);
  }
  const cardById = new Map((globalVm.cards || []).map((c) => [c.id, c]));
  for (const b of GLOBAL_BUCKET_ORDER) {
    const group = globalVm.blocks.filter((blk) => blk.bucket === b);
    if (group.length === 0) continue;
    const bMeta = BUCKET_META[b];
    lines.push('', `## ${isZh ? bMeta.zh : bMeta.en}`);
    for (const blk of group) {
      const conflictTag = blk.hasConflict ? (isZh ? ' [冲突]' : ' [Conflict]') : '';
      lines.push(`- **${blk.title}** (${blk.turnRange})${conflictTag}`);
      for (const sid of blk.stepIds || []) {
        const c = cardById.get(sid);
        if (!c) continue;
        lines.push(`  - #${c.turn} ${c.title}${c.conclusion ? ` — ${c.conclusion}` : ''}`);
        if (c.why) lines.push('    - ' + (isZh ? '依据' : 'Why') + ' · ' + c.why);
        if (c.openItems?.length) lines.push('    - ' + (isZh ? '待定' : 'Open') + ' · ' + c.openItems.join(' · '));
      }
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
