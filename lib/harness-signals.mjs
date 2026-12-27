import { isNodeOpenItemsActive, isOpenStatus, normalizeStatus, resolveEffectiveStatus } from './status.mjs';

export const GATE_STATUSES = new Set(['NEEDOK', 'ERRORED']);

function isBranchNode(node) {
  return Boolean(node && (node.kind === 'subagent' || node.kind === 'swarm'));
}

function basenameOf(filePath) {
  return String(filePath || '').split(/[\\/]/).pop() || String(filePath || '');
}

/**
 * Normalize compaction cut events sorted chronologically by `afterTurn`, then `index`.
 * Deduplicates entries sharing the same `id`.
 */
export function normalizeCompactions(compactions = []) {
  if (!Array.isArray(compactions) || compactions.length === 0) return [];
  const seenIds = new Set();
  const out = [];
  for (let i = 0; i < compactions.length; i += 1) {
    const cp = compactions[i];
    if (!cp || typeof cp !== 'object') continue;
    const afterTurn = Math.floor(Number(cp.afterTurn));
    if (!Number.isFinite(afterTurn) || afterTurn <= 0) continue;
    const id = String(cp.id || `cp-${out.length + 1}`);
    if (seenIds.has(id)) continue;
    seenIds.add(id);
    const index = Number(cp.index) > 0 ? Math.floor(Number(cp.index)) : out.length + 1;
    const at = Number(cp.at) > 0 ? Number(cp.at) : 0;
    const compactedTurns =
      Number(cp.compactedTurns) > 0 ? Math.floor(Number(cp.compactedTurns)) : afterTurn;
    out.push({ id, index, afterTurn, at, compactedTurns });
  }
  out.sort((a, b) => a.afterTurn - b.afterTurn || a.index - b.index);
  return out;
}

export function getLatestCompactionTurn(compactions = []) {
  let maxTurn = 0;
  for (const cp of normalizeCompactions(compactions)) {
    if (cp.afterTurn > maxTurn) maxTurn = cp.afterTurn;
  }
  return maxTurn;
}

export function isNodeCompacted(node, compactions = []) {
  const latestTurn = getLatestCompactionTurn(compactions);
  return Boolean(
    node &&
      !node.isTopicGroup &&
      latestTurn > 0 &&
      Number(node.turn) > 0 &&
      Number(node.turn) <= latestTurn
  );
}

export function isTopicFullyCompacted(node, nodesOrChildrenMap, compactions = []) {
  if (!node || !node.isTopicGroup) return false;
  const latestTurn = getLatestCompactionTurn(compactions);
  if (latestTurn <= 0) return false;
  let kids = [];
  if (nodesOrChildrenMap instanceof Map) {
    kids = nodesOrChildrenMap.get(node.id) || [];
  } else if (Array.isArray(nodesOrChildrenMap)) {
    kids = nodesOrChildrenMap.filter((k) => k && k.parentId === node.id);
  }
  const realKids = kids.filter((k) => k && !isBranchNode(k));
  return realKids.length > 0 && realKids.every((k) => isNodeCompacted(k, compactions));
}

export function getPinsBeforeCompaction(nodes = [], compaction) {
  if (!compaction || !(Number(compaction.afterTurn) > 0)) return [];
  const cutoff = Number(compaction.afterTurn);
  return (Array.isArray(nodes) ? nodes : []).filter(
    (n) =>
      n &&
      !n.isTopicGroup &&
      (n.pinned || (Number(n.importance) || 0) > 0) &&
      Number(n.turn) > 0 &&
      Number(n.turn) <= cutoff
  );
}

/**
 * Build one-way structured reference text for pre-compaction pinned anchors
 * (or the latest conclusion prior to compaction when no pins exist).
 */
export function buildZipperQuoteText(nodes = [], compaction, { lang = 'zh' } = {}) {
  if (!compaction || !(Number(compaction.afterTurn) > 0)) {
    return { count: 0, kind: 'empty', turns: [], filesCount: 0, text: '' };
  }
  const list = Array.isArray(nodes) ? nodes : [];
  const cutoff = Number(compaction.afterTurn);
  const pins = getPinsBeforeCompaction(list, compaction);
  const isZh = lang !== 'en';

  if (pins.length > 0) {
    const fileSet = new Set();
    const lines = [];
    for (const n of pins) {
      const files = Array.isArray(n.touchedFiles) ? n.touchedFiles.filter(Boolean) : [];
      for (const f of files) fileSet.add(f);
      const conc = n.conclusion ? ` — ${n.conclusion}` : '';
      const fHint = files.length > 0 ? ` (${files.slice(0, 3).map(basenameOf).join(', ')})` : '';
      lines.push(`- [#${n.turn} ${n.title || ''}]${conc}${fHint}`.trimEnd());
    }
    const header = isZh
      ? `[目录 · 压缩点 #${compaction.index || 1} 前 ${pins.length} 条置顶锚点]`
      : `[Outline · ${pins.length} pinned anchor${pins.length > 1 ? 's' : ''} before compaction #${compaction.index || 1}]`;
    return {
      count: pins.length,
      kind: 'pins',
      turns: pins.map((n) => Number(n.turn) || 0).filter((t) => t > 0),
      filesCount: fileSet.size,
      text: `${header}\n${lines.join('\n')}`
    };
  }

  let latestConc = null;
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const n = list[i];
    if (
      n &&
      !n.isTopicGroup &&
      !isBranchNode(n) &&
      Number(n.turn) > 0 &&
      Number(n.turn) <= cutoff &&
      n.conclusion
    ) {
      latestConc = n;
      break;
    }
  }
  if (latestConc) {
    const files = Array.isArray(latestConc.touchedFiles) ? latestConc.touchedFiles.filter(Boolean) : [];
    const header = isZh
      ? `[目录 · 压缩点 #${compaction.index || 1} 前最近结论 #${latestConc.turn}]`
      : `[Outline · Latest conclusion #${latestConc.turn} before compaction #${compaction.index || 1}]`;
    const fHint = files.length > 0 ? ` (${files.slice(0, 3).map(basenameOf).join(', ')})` : '';
    return {
      count: 1,
      kind: 'conclusion',
      turns: [Number(latestConc.turn)],
      filesCount: files.length,
      text: `${header} ${latestConc.title || ''} — ${latestConc.conclusion}${fHint}`
    };
  }

  return { count: 0, kind: 'empty', turns: [], filesCount: 0, text: '' };
}

/** Normalize plan / deliverable artifacts attached to a node. */
export function normalizeArtifacts(raw = []) {
  if (!Array.isArray(raw) || raw.length === 0) return [];
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const kind = String(item.kind || '').trim().toLowerCase() === 'plan' ? 'plan' : 'artifact';
    const filePath = typeof item.path === 'string' ? item.path.trim() : '';
    const rawLabel = typeof item.label === 'string' ? item.label.trim().replace(/\s+/g, ' ') : '';
    const label = (rawLabel || (filePath ? basenameOf(filePath) : '')).slice(0, 80);
    if (!label && !filePath) continue;
    const dedupeKey = `${kind}:${filePath || label}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    out.push({ kind, label: label || basenameOf(filePath), path: filePath });
    if (out.length >= 8) break;
  }
  return out;
}

/**
 * Compute active cross-branch same-file conflicts (`CANCELLED` branches excluded).
 * Returns a plain object `{ [filePath]: Array<{ id, title, kind, status, workspace }> }`.
 */
export function computeBranchFileConflicts(nodes = []) {
  const byFile = new Map();
  for (const n of Array.isArray(nodes) ? nodes : []) {
    if (!isBranchNode(n)) continue;
    const effSt = resolveEffectiveStatus(n);
    if (effSt === 'CANCELLED') continue;
    const files = Array.isArray(n.touchedFiles) ? n.touchedFiles : [];
    const seenFiles = new Set();
    for (const f of files) {
      const key = typeof f === 'string' ? f.trim() : '';
      if (!key || seenFiles.has(key)) continue;
      seenFiles.add(key);
      if (!byFile.has(key)) byFile.set(key, []);
      byFile.get(key).push({
        id: n.id,
        title: String(n.title || ''),
        kind: n.kind,
        status: effSt,
        workspace: (n.branchMeta && typeof n.branchMeta.workspace === 'string' && n.branchMeta.workspace) || ''
      });
    }
  }
  const conflicts = {};
  for (const [filePath, list] of byFile.entries()) {
    const distinctIds = new Set(list.map((x) => x.id));
    if (distinctIds.size >= 2) {
      conflicts[filePath] = list;
    }
  }
  return conflicts;
}

export function normalizeWakeupMeta(node) {
  return {
    unreadWakeup: Boolean(node && node.unreadWakeup),
    wakeupSummary: String((node && node.wakeupSummary) || '').trim().slice(0, 220),
    wakeupAt: Number(node && node.wakeupAt) > 0 ? Number(node.wakeupAt) : 0
  };
}

/**
 * Compute the 3-second Resume Banner payload.
 * Open anchor priority:
 *   1. Blocking human-in-the-loop gates (branch gates bubble before main-thread gates)
 *   2. Stale command verification
 *   3. Ordinary open items (all turns when `refined === true`, else latest real turn only)
 */
export function computeResumeBanner(nodes = [], opts = {}) {
  const list = Array.isArray(nodes) ? nodes : [];
  if (list.length === 0) {
    return { activeTopic: null, latestConclusion: null, openAnchor: null, pinnedAnchors: [] };
  }
  const byId = new Map(list.filter(Boolean).map((n) => [n.id, n]));
  let root = list[list.length - 1];
  const seen = new Set();
  while (root && root.parentId && byId.has(root.parentId) && !seen.has(root.id)) {
    seen.add(root.id);
    root = byId.get(root.parentId);
  }

  let latestConclusion = null;
  for (let i = list.length - 1; i >= 0; i -= 1) {
    if (list[i] && list[i].conclusion) {
      latestConclusion = {
        nodeId: list[i].id,
        turn: list[i].turn,
        title: list[i].title,
        text: list[i].conclusion,
        isStale: Boolean(list[i].isStale)
      };
      break;
    }
  }

  let lastRealTurnIdx = -1;
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const n = list[i];
    if (n && !n.isTopicGroup && !isBranchNode(n)) {
      lastRealTurnIdx = i;
      break;
    }
  }

  const isRefined = Boolean(opts && opts.refined);
  const hasUnrefinedTurns = Boolean(opts && opts.hasUnrefinedTurns);
  let maxTurn = 0;
  for (const n of list) {
    if (n && !n.isTopicGroup && !isBranchNode(n)) {
      const t = Number(n.turn) || 0;
      if (t > maxTurn) maxTurn = t;
    }
  }
  let openAnchor = null;

  // Priority 1: Blocking human-in-the-loop gates (branch gates bubble before main-thread gates)
  const gates = [];
  for (let i = 0; i < list.length; i += 1) {
    const n = list[i];
    if (!n || n.isTopicGroup) continue;
    const effSt = resolveEffectiveStatus(n);
    if (!GATE_STATUSES.has(effSt)) continue;
    if (!isBranchNode(n)) {
      const explicitStatus = normalizeStatus(n.status);
      if (effSt === 'NEEDOK') {
        const isRealGate = Boolean(n.gateReason) || Boolean(n.isStatusManual);
        if (!isRealGate) continue;
      } else if (!isRefined) {
        const isExplicitGate =
          Boolean(n.gateReason) ||
          Boolean(n.isStatusManual) ||
          explicitStatus === 'ERRORED';
        if (!isExplicitGate) continue;
      }
    }
    gates.push({ node: n, effSt, isBranch: isBranchNode(n) });
  }
  if (gates.length > 0) {
    const branchGates = gates.filter((g) => g.isBranch);
    const picked =
      branchGates.length > 0
        ? branchGates[branchGates.length - 1]
        : gates[gates.length - 1];
    const pNode = picked.node;
    const rawReason =
      pNode.gateReason ||
      (Array.isArray(pNode.openItems) && pNode.openItems[0]) ||
      pNode.title ||
      '';
    const text = String(picked.isBranch ? `↳ ${pNode.title} · ${rawReason}` : rawReason).slice(0, 140);
    openAnchor = {
      nodeId: pNode.id,
      turn: pNode.turn,
      kind: 'gate',
      gateStatus: picked.effSt,
      extraGates: gates.length - 1,
      isBranch: picked.isBranch,
      branchTitle: picked.isBranch ? String(pNode.title || '') : '',
      text
    };
  }

  // Priority 2: Stale verification
  if (!openAnchor) {
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const n = list[i];
      if (n && n.isStale) {
        const staleFiles = Array.isArray(n.staleFiles) ? n.staleFiles : [];
        const basenames = staleFiles.map(basenameOf).filter(Boolean);
        const fileSummary =
          basenames.length > 2
            ? `${basenames.slice(0, 2).join(', ')} +${basenames.length - 2}`
            : basenames.join(', ');
        const rawText = fileSummary ? `${n.title} (${fileSummary})` : n.title;
        openAnchor = {
          nodeId: n.id,
          turn: n.turn,
          kind: 'stale',
          text: String(rawText || '').slice(0, 120)
        };
        break;
      }
    }
  }

  // Priority 3: Ordinary open items
  if (!openAnchor) {
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const n = list[i];
      if (
        n &&
        isNodeOpenItemsActive(n, {
          refined: isRefined,
          isLatest: i === lastRealTurnIdx,
          hasUnrefinedTurns,
          maxTurn
        })
      ) {
        openAnchor = {
          nodeId: n.id,
          turn: n.turn,
          kind: 'open',
          text: n.openItems[0]
        };
        break;
      }
    }
  }

  const pinnedAnchors = [];
  for (const n of list) {
    if (!n || !n.pinned) continue;
    pinnedAnchors.push({
      nodeId: n.id,
      turn: Number(n.turn) || 0,
      title: String(n.title || ''),
      text: String(n.conclusion || n.question || n.title || '').slice(0, 120),
      isTopicGroup: Boolean(n.isTopicGroup),
      isBranch: isBranchNode(n)
    });
  }

  return {
    activeTopic: root
      ? {
          nodeId: root.id,
          turn: root.turn,
          title: root.title,
          isTopicGroup: Boolean(root.isTopicGroup)
        }
      : null,
    latestConclusion,
    openAnchor,
    pinnedAnchors
  };
}

export { isOpenStatus };
