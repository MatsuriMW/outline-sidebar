import { normalizeStatus } from './status.mjs';

/** Insert `node` immediately after `parentId`'s contiguous subtree (or append if root / missing). */
export function insertNodeAfterSubtree(nodes, parentId, node) {
  const insertIdx = parentId ? nodes.findIndex((n) => n && n.id === parentId) : -1;
  if (insertIdx === -1) {
    nodes.push(node);
    return;
  }
  const subtree = new Set([parentId]);
  let endIdx = insertIdx + 1;
  while (endIdx < nodes.length && nodes[endIdx] && subtree.has(nodes[endIdx].parentId)) {
    subtree.add(nodes[endIdx].id);
    endIdx += 1;
  }
  nodes.splice(endIdx, 0, node);
}

/** Strip transient branch lookup fields and assign sequential turn numbers (branches inherit parent turn). */
export function renumberWithInheritedBranchTurns(nodes) {
  let realTurn = 0;
  const turnById = new Map();
  return (Array.isArray(nodes) ? nodes : []).map((n) => {
    if ('_tmpSwarmAdds' in n) delete n._tmpSwarmAdds;
    if ('_subagentCalls' in n) delete n._subagentCalls;
    if ('_swarmAdds' in n) delete n._swarmAdds;
    if (n.kind === 'subagent' || n.kind === 'swarm') {
      const parentTurn = n.parentId ? turnById.get(n.parentId) : 0;
      return { ...n, turn: parentTurn || realTurn || 1 };
    }
    realTurn += 1;
    turnById.set(n.id, realTurn);
    return { ...n, turn: realTurn };
  });
}

/** Build lookup maps over curated non-branch nodes for re-attaching live subagent/swarm branches. */
export function indexCuratedNodesBySourceTurn(baseNodes) {
  const list = Array.isArray(baseNodes) ? baseNodes : [];
  const baseById = new Map();
  const baseIdBySourceTurn = new Map();
  const baseIdByKey = new Map();
  for (const n of list) {
    baseById.set(n.id, n);
    if (Array.isArray(n.sourceTurns)) {
      for (const st of n.sourceTurns) {
        if (Number.isFinite(st) && st > 0 && !baseIdBySourceTurn.has(st)) {
          baseIdBySourceTurn.set(st, n.id);
        }
      }
    }
    if (!n.isTopicGroup && Number.isFinite(n.turn) && n.turn > 0 && !baseIdBySourceTurn.has(n.turn)) {
      baseIdBySourceTurn.set(n.turn, n.id);
    }
    const k = String(n.title || '').trim().toLowerCase().slice(0, 20);
    if (k && !baseIdByKey.has(k)) baseIdByKey.set(k, n.id);
  }
  const fallbackParentId = list.length > 0 ? list[list.length - 1].id : null;
  const maxSeq = list.reduce((m, n) => {
    const num = Number(String(n.id || '').replace(/^t/, ''));
    return Number.isFinite(num) && num > m ? num : m;
  }, list.length);
  return { baseById, baseIdBySourceTurn, baseIdByKey, fallbackParentId, maxSeq };
}

/** Capture manual user marks (pin / importance / manual status) on existing branch nodes. */
export function captureBranchFlags(nodes) {
  const prevBranchFlags = new Map();
  for (const n of Array.isArray(nodes) ? nodes : []) {
    if (!n || (n.kind !== 'subagent' && n.kind !== 'swarm')) continue;
    const bKey =
      (n.branchMeta && (n.branchMeta.taskId || n.branchMeta.sessionId || n.branchMeta.conversationId)) ||
      `${n.kind}:${n.title}`;
    if (bKey && !prevBranchFlags.has(bKey)) {
      prevBranchFlags.set(bKey, {
        pinned: Boolean(n.pinned),
        importance: Math.max(0, Math.min(3, Number(n.importance) || 0)),
        status: n.isStatusManual ? normalizeStatus(n.status) : '',
        isStatusManual: Boolean(n.isStatusManual && normalizeStatus(n.status)),
        statusAt: Number(n.statusAt) || 0
      });
    }
  }
  return prevBranchFlags;
}

/** Restore previously captured manual marks onto freshly merged branch nodes. */
export function restoreBranchFlags(nodes, prevBranchFlags) {
  if (!prevBranchFlags || prevBranchFlags.size === 0) return;
  for (const n of Array.isArray(nodes) ? nodes : []) {
    if (!n || (n.kind !== 'subagent' && n.kind !== 'swarm')) continue;
    const bKey =
      (n.branchMeta && (n.branchMeta.taskId || n.branchMeta.sessionId || n.branchMeta.conversationId)) ||
      `${n.kind}:${n.title}`;
    const pf = bKey ? prevBranchFlags.get(bKey) : null;
    if (pf) {
      if (pf.pinned) n.pinned = true;
      if (pf.importance > (n.importance || 0)) n.importance = pf.importance;
      if (pf.isStatusManual && pf.status) {
        n.status = pf.status;
        n.isStatusManual = true;
        n.statusAt = pf.statusAt;
      }
    }
  }
}

/** Compact JSON signature covering visible branch state for change detection. */
export function computeBranchVisualSig(nodes) {
  return JSON.stringify(
    (Array.isArray(nodes) ? nodes : [])
      .filter((n) => n && (n.kind === 'subagent' || n.kind === 'swarm'))
      .map((n) => [n.kind, n.title, n.branchMeta && n.branchMeta.status, n.conclusion])
  );
}
