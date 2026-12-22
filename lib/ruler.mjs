import { STATUS_INFO, isOpenStatus, normalizeStatus, resolveEffectiveStatus } from './status.mjs';
import { isUserQuestionNode } from './turn-builder.mjs';
import {
  buildZipperQuoteText,
  getLatestCompactionTurn,
  isNodeCompacted,
  normalizeCompactions,
  normalizeWakeupMeta
} from './harness-signals.mjs';

const FOCUS_STATUSES = new Set([
  'DOING',
  'TOREVIEW',
  'NEEDOK',
  'ERRORED'
]);

function isBranchNode(node) {
  return Boolean(node && (node.kind === 'subagent' || node.kind === 'swarm'));
}

function getTopicRootId(nodeId, byId) {
  let cur = byId.get(nodeId);
  const guard = new Set();
  while (cur && cur.parentId && byId.has(cur.parentId) && !guard.has(cur.id)) {
    guard.add(cur.id);
    cur = byId.get(cur.parentId);
  }
  return cur ? cur.id : nodeId;
}

function getCmdCounts(node) {
  let ok = 0;
  let bad = 0;
  for (const c of Array.isArray(node && node.commands) ? node.commands : []) {
    if (c && c.isOk) ok += 1;
    else bad += 1;
  }
  return { ok, bad };
}

/** Return the nodes represented as bars on the Attention Ruler (excludes synthetic topic headers unless all nodes are headers). */
export function getRulerNodes(nodes = []) {
  const list = Array.isArray(nodes) ? nodes.filter(Boolean) : [];
  const nonGroup = list.filter((n) => !n.isTopicGroup);
  return nonGroup.length > 0 ? nonGroup : list;
}

/** Resolve the effective status for a ruler item (manual status > stale > live branch status > node status). */
export function getEffectiveRulerStatus(node) {
  return resolveEffectiveStatus(node);
}

/** Compute both current CSS tone (parity with existing UI) and future weight tier / motion metadata. */
export function computeRulerItemTone(node, effectiveStatus, { hasChildren = false } = {}) {
  const effSt = normalizeStatus(effectiveStatus, 'TODO');
  const branchStatus = node && node.branchMeta && node.branchMeta.status
    ? String(node.branchMeta.status).trim().toLowerCase()
    : '';
  const isBranch = isBranchNode(node);
  const isSticky = Boolean(node && (node.pinned || (node.importance || 0) > 0));
  const hasQuestion = isUserQuestionNode(node);
  const filesCount = Array.isArray(node && node.touchedFiles) ? node.touchedFiles.length : 0;
  const cmdsCount = Array.isArray(node && node.commands) ? node.commands.length : 0;
  const openCount = Array.isArray(node && node.openItems) ? node.openItems.length : 0;

  let tone = 'default';
  if (effSt === 'DOING' || branchStatus === 'running' || branchStatus === 'working') {
    tone = 'running';
  } else if ((node && node.isStale) || effSt === 'ERRORED') {
    tone = 'stale';
  } else if (isOpenStatus(effSt)) {
    tone = 'open';
  } else if (node && node.verifiedByCommand) {
    tone = 'verified';
  } else if (node && node.conclusion) {
    tone = 'conc';
  }

  let weightTier = 'done';
  if (isBranch) {
    if (effSt === 'DOING') weightTier = 'br-run';
    else if (isOpenStatus(effSt)) weightTier = 'br-wait';
    else weightTier = 'br-done';
  } else if (!isOpenStatus(effSt) && !(node && node.isStale)) {
    const isMinorDone =
      effSt === 'DONE' &&
      !isSticky &&
      !hasQuestion &&
      filesCount === 0 &&
      cmdsCount === 0 &&
      openCount === 0 &&
      !hasChildren;
    if (isMinorDone) weightTier = 'done-minor';
    else if (filesCount > 0 || (node && node.verifiedByCommand) || isSticky || hasQuestion) weightTier = 'done-rich';
    else weightTier = 'done';
  } else if (FOCUS_STATUSES.has(effSt) || (node && node.isStale)) {
    if ((node && (node.pinned || (node.importance || 0) >= 2)) || effSt === 'DOING') {
      weightTier = 'focus-hi';
    } else {
      weightTier = 'focus';
    }
  } else {
    weightTier = 'open';
  }

  return {
    tone,
    weightTier,
    isMotion: effSt === 'DOING'
  };
}

/** Normalize context window usage for Scheme A meter (`normal` <85%, `warm` 85-89%, `high` >=90%). */
export function normalizeContextUsage(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const usedTokens = Math.max(0, Math.round(Number(raw.usedTokens) || 0));
  const maxTokens = Math.max(0, Math.round(Number(raw.maxTokens) || 0));
  const rawMode = String(raw.mode || '').trim();
  const mode =
    rawMode === 'exact' || rawMode === 'adaptive' || rawMode === 'tokens-only'
      ? rawMode
      : maxTokens > 0
        ? 'exact'
        : 'tokens-only';

  let pct = null;
  if (raw.pct !== null && raw.pct !== undefined && Number.isFinite(Number(raw.pct))) {
    pct = Math.max(0, Math.min(100, Math.round(Number(raw.pct))));
  } else if (maxTokens > 0) {
    pct = Math.max(0, Math.min(100, Math.round((usedTokens / maxTokens) * 100)));
  }

  const level = pct === null ? 'normal' : pct >= 90 ? 'high' : pct >= 85 ? 'warm' : 'normal';
  return { usedTokens, maxTokens, pct, mode, level };
}

/**
 * Build the unified platform-agnostic Attention Ruler view model shared by AGY, Codex Desktop, and DSH.
 * Keeps transient UI state (highlightedId, lang, hover) out of the payload so `since`/`unchanged` caching stays intact.
 */
export function buildRulerModel(nodes = [], opts = {}) {
  const list = Array.isArray(nodes) ? nodes.filter(Boolean) : [];
  const byId = new Map();
  const childrenCount = new Map();
  for (const n of list) {
    byId.set(n.id, n);
    if (n.parentId) {
      childrenCount.set(n.parentId, (childrenCount.get(n.parentId) || 0) + 1);
    }
  }

  const compactions = normalizeCompactions(opts && opts.compactions).map((cp) => {
    const qZh = buildZipperQuoteText(list, cp, { lang: 'zh' });
    const qEn = buildZipperQuoteText(list, cp, { lang: 'en' });
    return {
      ...cp,
      quote: {
        kind: qZh.kind,
        count: qZh.count,
        turns: qZh.turns,
        filesCount: qZh.filesCount,
        zh: qZh.text,
        en: qEn.text
      }
    };
  });
  const latestCompactionTurn = getLatestCompactionTurn(compactions);
  const cpByTurn = new Map();
  for (const cp of compactions) {
    if (!cpByTurn.has(cp.afterTurn)) cpByTurn.set(cp.afterTurn, []);
    cpByTurn.get(cp.afterTurn).push(cp);
  }

  const sparkNodes = getRulerNodes(list);
  const items = sparkNodes.map((n) => {
    const status = normalizeStatus(n.status, 'TODO');
    const effectiveStatus = getEffectiveRulerStatus(n);
    const stInfo = STATUS_INFO[effectiveStatus] || STATUS_INFO.TODO;
    const { tone, weightTier, isMotion } = computeRulerItemTone(n, effectiveStatus, {
      hasChildren: (childrenCount.get(n.id) || 0) > 0
    });
    const { ok: cmdOk, bad: cmdBad } = getCmdCounts(n);
    const filesCount = Array.isArray(n.touchedFiles) ? n.touchedFiles.length : 0;
    const artifactsCount = Array.isArray(n.artifacts) ? n.artifacts.length : 0;
    const branchStatus = n.branchMeta && n.branchMeta.status ? String(n.branchMeta.status) : '';
    const branchModel = n.branchMeta && n.branchMeta.model ? String(n.branchMeta.model) : '';
    const turnNum = Number(n.turn) || 0;
    const compacted = isNodeCompacted(n, compactions);
    const importance = Math.max(0, Math.min(3, Math.round(Number(n.importance) || 0)));
    const pinned = Boolean(n.pinned);
    const wakeup = normalizeWakeupMeta(n);
    const gateReason = typeof n.gateReason === 'string' ? n.gateReason.trim().slice(0, 140) : '';

    return {
      id: n.id,
      turn: turnNum,
      title: String(n.title || ''),
      isTopicGroup: Boolean(n.isTopicGroup),
      kind: n.kind || 'turn',
      status,
      effectiveStatus,
      color: stInfo.color,
      tone,
      weightTier,
      isMotion,
      pinned,
      importance,
      hasQuestion: isUserQuestionNode(n),
      isSticky: pinned || importance > 0,
      isStale: Boolean(n.isStale),
      verifiedByCommand: Boolean(n.verifiedByCommand),
      hasFiles: filesCount > 0,
      filesCount,
      artifactsCount,
      cmdOk,
      cmdBad,
      compacted,
      branchStatus,
      branchModel,
      unreadWakeup: wakeup.unreadWakeup,
      wakeupSummary: wakeup.wakeupSummary,
      wakeupAt: wakeup.wakeupAt,
      gateReason
    };
  });

  const itemById = new Map(items.map((it) => [it.id, it]));
  const rawGroups = [];
  const groupMap = new Map();
  for (const n of sparkNodes) {
    const rootId = getTopicRootId(n.id, byId);
    if (!groupMap.has(rootId)) {
      const g = { rootId, nodes: [] };
      groupMap.set(rootId, g);
      rawGroups.push(g);
    }
    groupMap.get(rootId).nodes.push(n);
  }

  const entries = [];
  for (const g of rawGroups) {
    const gNodes = g.nodes;
    const consumed = new Set();
    const units = [];

    for (let i = 0; i < gNodes.length; i += 1) {
      const n = gNodes[i];
      if (consumed.has(n.id)) continue;
      const mainItem = itemById.get(n.id);
      if (!isBranchNode(n)) {
        const branches = [];
        for (let j = i + 1; j < gNodes.length; j += 1) {
          const cand = gNodes[j];
          if (isBranchNode(cand) && (cand.parentId === n.id || !byId.has(cand.parentId))) {
            branches.push(itemById.get(cand.id));
            consumed.add(cand.id);
          } else if (!isBranchNode(cand)) {
            break;
          }
        }
        units.push({
          kind: 'unit',
          main: mainItem,
          branches,
          compacted: mainItem.compacted
        });
      } else {
        units.push({
          kind: 'unit',
          main: mainItem,
          branches: [],
          compacted: mainItem.compacted
        });
      }
    }

    const groupItems = [];
    const trailingCompactions = [];
    for (let uIdx = 0; uIdx < units.length; uIdx += 1) {
      const unit = units[uIdx];
      groupItems.push(unit);
      const t = !isBranchNode(unit.main) ? Number(unit.main.turn) || 0 : 0;
      const cps = t > 0 ? cpByTurn.get(t) : null;
      if (cps && cps.length > 0) {
        const isLastUnit = uIdx === units.length - 1;
        for (const cp of cps) {
          const cpEntry = {
            kind: 'compaction',
            compaction: cp,
            isLatest: cp.afterTurn === latestCompactionTurn
          };
          if (isLastUnit) trailingCompactions.push(cpEntry);
          else groupItems.push(cpEntry);
        }
      }
    }

    entries.push({
      kind: 'group',
      rootId: g.rootId,
      items: groupItems,
      isCompactedGroup: units.length > 0 && units.every((u) => u.compacted)
    });
    for (const cpEntry of trailingCompactions) {
      entries.push(cpEntry);
    }
  }

  return {
    entries,
    items,
    latestNodeId: items.length > 0 ? items[items.length - 1].id : null,
    stats: {
      totalItems: items.length,
      topicsCount: list.filter((n) => !n.parentId).length,
      realTurnsCount:
        list.filter((n) => !n.isTopicGroup && !isBranchNode(n)).length || list.length,
      compactedCount: items.filter((it) => it.compacted).length,
      unreadWakeupCount: items.filter((it) => it.unreadWakeup).length,
      pinnedCount: items.filter((it) => it.pinned).length
    },
    compactions,
    contextUsage: normalizeContextUsage(opts && opts.contextUsage)
  };
}
