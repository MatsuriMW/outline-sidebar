export const COMPLETED_DENSITY1_STATUSES = ['DONE', 'YES', 'NO', 'SKIP', 'CANCELLED'];

const COMPLETED_DENSITY1_SET = new Set(COMPLETED_DENSITY1_STATUSES);

const DENSITY_BRANCH_STATUS_MAP = {
  running: 'DOING',
  working: 'DOING',
  waiting: 'WAITING',
  needok: 'NEEDOK',
  hitlimit: 'HITLIMIT',
  error: 'ERRORED',
  failed: 'ERRORED',
  killed: 'CANCELLED',
  cancelled: 'CANCELLED',
  canceled: 'CANCELLED',
  done: 'DONE',
  completed: 'DONE'
};

function defaultGetEffStatus(node) {
  if (!node || typeof node !== 'object') return 'TODO';
  if (node.isStatusManual && node.status) return String(node.status).toUpperCase();
  if (node.isStale) return 'TOREVIEW';
  if (node.branchMeta && node.branchMeta.status) {
    const mapped = DENSITY_BRANCH_STATUS_MAP[String(node.branchMeta.status).trim().toLowerCase()];
    if (mapped) return mapped;
  }
  return node.status ? String(node.status).toUpperCase() : 'TODO';
}

export function isCompletedAutoDensity1(effStatus) {
  return COMPLETED_DENSITY1_SET.has(String(effStatus || '').toUpperCase());
}

export function getTopicRootId(nodeId, byId) {
  let cur = byId && byId.get(nodeId);
  const guard = new Set();
  while (cur && cur.parentId && byId.has(cur.parentId) && !guard.has(cur.id)) {
    guard.add(cur.id);
    cur = byId.get(cur.parentId);
  }
  return cur ? cur.id : nodeId;
}

export function getAncestorIds(nodeId, byId) {
  const ids = new Set();
  let cur = byId && byId.get(nodeId);
  while (cur && cur.parentId && byId.has(cur.parentId)) {
    if (ids.has(cur.parentId)) break;
    ids.add(cur.parentId);
    cur = byId.get(cur.parentId);
  }
  return ids;
}

export function buildDensityIndexes(nodes = [], getEffStatus = defaultGetEffStatus) {
  const list = Array.isArray(nodes) ? nodes.filter(Boolean) : [];
  const byId = new Map();
  const childrenMap = new Map();

  for (const n of list) {
    byId.set(n.id, n);
    const pid = n.parentId || '__root__';
    if (!childrenMap.has(pid)) childrenMap.set(pid, []);
    childrenMap.get(pid).push(n);
  }

  let activeTurnNode = null;
  for (const n of list) {
    if (!n || n.isTopicGroup || n.kind === 'subagent' || n.kind === 'swarm') continue;
    if (!activeTurnNode || (Number(n.turn) || 0) >= (Number(activeTurnNode.turn) || 0)) {
      activeTurnNode = n;
    }
  }
  const activeTurnId = activeTurnNode ? activeTurnNode.id : null;
  const activeRootId = activeTurnId ? getTopicRootId(activeTurnId, byId) : null;

  const doingPathIds = new Set();
  const doingRootIds = new Set();
  for (const n of list) {
    if (getEffStatus(n) === 'DOING') {
      doingPathIds.add(n.id);
      doingRootIds.add(getTopicRootId(n.id, byId));
      for (const aid of getAncestorIds(n.id, byId)) {
        doingPathIds.add(aid);
      }
    }
  }

  return { byId, childrenMap, activeTurnId, activeRootId, doingPathIds, doingRootIds };
}

export function createDensityState(initialDetail = 1) {
  const d = initialDetail === 2 || initialDetail === 3 ? initialDetail : 1;
  return {
    detail: d,
    collapsedIds: new Set(),
    expandedMoreIds: new Set(),
    expandedEvidenceIds: new Set(),
    expandedRawIds: new Set(),
    nodeDensityOverrides: new Map()
  };
}

export function clearDescendantDensityOverrides(nodeId, overrides, indexes) {
  if (!overrides || !indexes || !indexes.childrenMap) return;
  const kids = indexes.childrenMap.get(nodeId) || [];
  for (const k of kids) {
    overrides.delete(k.id);
    clearDescendantDensityOverrides(k.id, overrides, indexes);
  }
}

export function getNodeEffectiveDensity(node, state, indexes, getEffStatus = defaultGetEffStatus) {
  if (!node) return 1;
  const overrides = state.nodeDensityOverrides;
  if (overrides && overrides.has(node.id)) return overrides.get(node.id);
  const effSt = getEffStatus(node);
  const rootId = indexes && indexes.byId ? getTopicRootId(node.id, indexes.byId) : node.id;

  if (node.parentId && overrides && overrides.has(node.parentId)) {
    const pOv = overrides.get(node.parentId);
    if (pOv >= 2) return pOv;
  }
  if (rootId !== node.id && overrides && overrides.has(rootId)) {
    const rOv = overrides.get(rootId);
    if (rOv >= 2) return rOv;
  }

  if (state.detail === 1) {
    if (isCompletedAutoDensity1(effSt)) return 1;
    if (indexes && indexes.doingRootIds && indexes.doingRootIds.size > 0) {
      if (indexes.doingRootIds.has(rootId) && !state.collapsedIds.has(rootId)) return 2;
      return 1;
    }
    if (
      indexes &&
      (node.id === indexes.activeTurnId ||
        (rootId === indexes.activeRootId && !state.collapsedIds.has(rootId)))
    ) {
      return 2;
    }
    return 1;
  }
  return state.detail === 3 ? 3 : 2;
}

export function applyAdaptiveStateForDensity1(
  nodes,
  state,
  indexes,
  getEffStatus = defaultGetEffStatus
) {
  const list = Array.isArray(nodes) ? nodes.filter(Boolean) : [];
  state.collapsedIds.clear();
  state.nodeDensityOverrides.clear();
  state.expandedRawIds.clear();
  state.expandedEvidenceIds.clear();
  const hasDoing = indexes.doingRootIds.size > 0;

  for (const n of list) {
    const kids = indexes.childrenMap.get(n.id) || [];
    if (kids.length > 0) {
      const stayOpen = hasDoing ? indexes.doingPathIds.has(n.id) : n.id === indexes.activeRootId;
      if (!stayOpen) state.collapsedIds.add(n.id);
    }
  }
  for (const n of list) {
    if (getEffStatus(n) === 'DOING') {
      state.collapsedIds.delete(n.id);
      for (const aid of getAncestorIds(n.id, indexes.byId)) {
        state.collapsedIds.delete(aid);
        state.expandedMoreIds.add(aid);
      }
    }
  }
}

export function applyGlobalDensityChange(
  nextLevel,
  nodes,
  state,
  indexes,
  getEffStatus = defaultGetEffStatus
) {
  const detail = nextLevel === 2 || nextLevel === 3 ? nextLevel : 1;
  state.detail = detail;
  state.nodeDensityOverrides.clear();
  if (detail === 1) {
    applyAdaptiveStateForDensity1(nodes, state, indexes, getEffStatus);
  } else {
    state.collapsedIds.clear();
  }
  return { detail, shouldResetScrollTop: detail === 1 };
}

/**
 * Scheme A (free multi-open): expanding one collapsed block never collapses others.
 * Expanding a parent sets its override to density 2; toggling a leaf flips 1 <-> 2.
 */
export function applyTitleToggle(nodeId, nodes, state, indexes, getEffStatus = defaultGetEffStatus) {
  const node = indexes && indexes.byId ? indexes.byId.get(nodeId) : null;
  if (!node) return '';
  const allKids = indexes.childrenMap.get(nodeId) || [];
  if (allKids.length > 0) {
    const willExpand = state.collapsedIds.has(nodeId);
    if (willExpand) {
      state.collapsedIds.delete(nodeId);
      clearDescendantDensityOverrides(nodeId, state.nodeDensityOverrides, indexes);
      state.nodeDensityOverrides.set(nodeId, 2);
      return 'expanded-d2';
    }
    state.collapsedIds.add(nodeId);
    state.nodeDensityOverrides.delete(nodeId);
    clearDescendantDensityOverrides(nodeId, state.nodeDensityOverrides, indexes);
    return 'collapsed';
  }
  const curD = getNodeEffectiveDensity(node, state, indexes, getEffStatus);
  if (curD <= 1) {
    state.nodeDensityOverrides.set(nodeId, 2);
    return 'leaf-d2';
  }
  state.nodeDensityOverrides.set(nodeId, 1);
  state.expandedEvidenceIds.delete(nodeId);
  state.expandedRawIds.delete(nodeId);
  return 'leaf-d1';
}

export function applyStatusChangeSideEffects(
  node,
  state,
  indexes,
  getEffStatus = defaultGetEffStatus
) {
  if (!node) return '';
  const effSt = getEffStatus(node);
  if (isCompletedAutoDensity1(effSt)) {
    state.nodeDensityOverrides.set(node.id, 1);
    state.expandedRawIds.delete(node.id);
    state.expandedEvidenceIds.delete(node.id);
    if (node.isTopicGroup) {
      clearDescendantDensityOverrides(node.id, state.nodeDensityOverrides, indexes);
      if (state.detail === 1 && !indexes.doingPathIds.has(node.id)) {
        state.collapsedIds.add(node.id);
      }
    }
    return 'completed-d1';
  }
  if (effSt === 'DOING') {
    for (const aid of getAncestorIds(node.id, indexes.byId)) {
      state.collapsedIds.delete(aid);
      state.expandedMoreIds.add(aid);
    }
    state.collapsedIds.delete(node.id);
    const targetD = state.detail === 3 ? 3 : 2;
    state.nodeDensityOverrides.set(node.id, targetD);
    return targetD === 3 ? 'doing-d3' : 'doing-d2';
  }
  if (state.nodeDensityOverrides.get(node.id) === 3) {
    state.nodeDensityOverrides.delete(node.id);
  }
  return '';
}

/**
 * Strictly expand-only progression triggered from Attention Ruler clicks:
 * ancestors unfold -> collapsed children unfold (D2) -> D2 -> expand >MAX_SHOWN -> D3 -> raw -> max.
 */
export function expandNodeFromRulerState(
  node,
  state,
  indexes,
  { maxShown = 5, getEffStatus = defaultGetEffStatus } = {}
) {
  if (!node) return 'max';
  const id = node.id;
  for (const aid of getAncestorIds(id, indexes.byId)) {
    state.collapsedIds.delete(aid);
    state.expandedMoreIds.add(aid);
  }
  const kids = indexes.childrenMap.get(id) || [];
  const curD = getNodeEffectiveDensity(node, state, indexes, getEffStatus);

  if (kids.length > 0 && state.collapsedIds.has(id)) {
    state.collapsedIds.delete(id);
    clearDescendantDensityOverrides(id, state.nodeDensityOverrides, indexes);
    state.nodeDensityOverrides.set(id, 2);
    return 'unfolded-d2';
  }
  if (!node.isTopicGroup && curD < 2) {
    state.nodeDensityOverrides.set(id, 2);
    return 'elevated-d2';
  }
  if (kids.length > maxShown && !state.expandedMoreIds.has(id)) {
    state.expandedMoreIds.add(id);
    return 'expanded-more';
  }
  if (!node.isTopicGroup && curD < 3) {
    state.nodeDensityOverrides.set(id, 3);
    return 'elevated-d3';
  }
  if (
    !state.expandedRawIds.has(id) &&
    !node.isTopicGroup &&
    (node.userPreview || node.replyPreview)
  ) {
    state.expandedRawIds.add(id);
    return 'expanded-raw';
  }
  return 'max';
}

export function applyDoubleClickElevate(
  node,
  state,
  indexes,
  getEffStatus = defaultGetEffStatus
) {
  if (!node) return '';
  const id = node.id;
  if (node.isTopicGroup) {
    state.collapsedIds.delete(id);
    clearDescendantDensityOverrides(id, state.nodeDensityOverrides, indexes);
    state.nodeDensityOverrides.set(id, 3);
    return 'topic-d3';
  }
  const curD = getNodeEffectiveDensity(node, state, indexes, getEffStatus);
  if (curD < 3) {
    state.nodeDensityOverrides.set(id, 3);
    return 'elevated-d3';
  }
  if ((node.userPreview || node.replyPreview) && !state.expandedRawIds.has(id)) {
    state.expandedRawIds.add(id);
    return 'expanded-raw';
  }
  state.expandedRawIds.delete(id);
  state.nodeDensityOverrides.set(id, 2);
  return 'reverted-d2';
}

export function densityToSliderPercent(level) {
  const n = Number(level);
  const clamped = Number.isFinite(n) ? Math.max(1, Math.min(3, Math.round(n))) : 1;
  return (clamped - 1) * 50;
}

export function sliderRatioToDensity(ratio) {
  const n = Number(ratio);
  if (!Number.isFinite(n)) return 1;
  const clamped = Math.max(0, Math.min(1, n));
  return Math.max(1, Math.min(3, Math.round(clamped * 2) + 1));
}

export function normalizeBranchFileConflictsMap(raw) {
  const out = new Map();
  if (!raw || typeof raw !== 'object') return out;
  if (Array.isArray(raw)) {
    for (const entry of raw) {
      if (
        entry &&
        typeof entry.file === 'string' &&
        entry.file &&
        Array.isArray(entry.nodes) &&
        entry.nodes.length >= 2
      ) {
        out.set(entry.file, entry.nodes);
      }
    }
    return out;
  }
  for (const [filePath, list] of Object.entries(raw)) {
    if (filePath && Array.isArray(list) && list.length >= 2) {
      out.set(filePath, list);
    }
  }
  return out;
}
