// Zero-import pure view-model & sparkline geometry helpers for the dark frosted Board HUD.
// Shared across AGY, Codex, WorkBuddy (wrapped as window.__OUTLINE_BOARD_HUD_MODEL__) and mirrored verbatim in dsh/dsh-client.js.

export const HUD_TONE_COLORS = {
  attention: '#dc827e',
  active: '#80a9d8',
  ok: '#7eb598',
  pivot: '#e2a86b',
  goal: '#6ac2c6',
  question: '#9fb3c8',
  neutral: 'rgba(244,243,238,0.56)'
};

export const HANDLE_HIT_WIDTH_PX = 44;
export const HANDLE_HIT_HEIGHT_PX = 13;
export const DOCK_HIDE_DELAY_MS = 280;
export const LEFT_RAIL_WIDTH_PX = 104;
export const LEFT_RAIL_OFFSET_PX = 12;

export function computeDockRevealState({
  handleHovered = false,
  hoveringDock = false,
  focusWithin = false,
  scrubDragging = false,
  zoomPopOpen = false
} = {}) {
  return Boolean(handleHovered || hoveringDock || focusWithin || scrubDragging || zoomPopOpen);
}

export function computeTopHudRevealState({
  handleHovered = false,
  hoveringTop = false,
  focusWithin = false,
  overviewSheetOpen = false
} = {}) {
  return Boolean(handleHovered || hoveringTop || focusWithin || overviewSheetOpen);
}

export function isPointInHandleZone(vpRect, clientX, clientY, edge = 'top') {
  if (!vpRect || !Number.isFinite(clientX) || !Number.isFinite(clientY)) return false;
  const centerX = vpRect.left + vpRect.width / 2;
  const halfW = HANDLE_HIT_WIDTH_PX / 2 + 4;
  if (Math.abs(clientX - centerX) > halfW) return false;
  const reachY = HANDLE_HIT_HEIGHT_PX + 4;
  if (edge === 'bottom') {
    return clientY <= vpRect.bottom && clientY >= vpRect.bottom - reachY;
  }
  return clientY >= vpRect.top && clientY <= vpRect.top + reachY;
}

export function computeLeftRailTopOffset({
  viewportW = 0,
  topHudRevealed = false,
  cmdWidth = 0,
  cmdHeight = 0
} = {}) {
  const vw = Math.max(0, Number(viewportW) || 0);
  const baseTop = vw > 0 && vw <= 420 ? 8 : 12;
  if (!topHudRevealed) return baseTop;
  const railLeft = vw > 0 && vw <= 420 ? 8 : 12;
  const effCmdW = cmdWidth > 0 ? cmdWidth : Math.min(680, Math.max(0, vw - baseTop * 2));
  const cmdLeftRel = vw > 0 ? (vw - effCmdW) / 2 : 0;
  if (cmdLeftRel >= railLeft + LEFT_RAIL_WIDTH_PX + 8) return baseTop;
  return baseTop + (cmdHeight > 0 ? Math.ceil(cmdHeight) : 40) + 8;
}

export function computeLeftRailClearance(viewportW, measuredRailRightPx = 0) {
  const vw = Math.max(0, Number(viewportW) || 0);
  const raw = measuredRailRightPx > 0
    ? Math.ceil(measuredRailRightPx + 10)
    : LEFT_RAIL_OFFSET_PX + LEFT_RAIL_WIDTH_PX + 10;
  return vw > 0 ? Math.min(Math.round(vw * 0.42), raw) : raw;
}

export function getHudToneColor(tone) {
  return HUD_TONE_COLORS[tone] || HUD_TONE_COLORS.neutral;
}

export function getHudBeatColor(beat) {
  if (!beat) return HUD_TONE_COLORS.neutral;
  if (beat.kind === 'pivot') return HUD_TONE_COLORS.pivot;
  if (beat.kind === 'blocker' || beat.tone === 'attention') return HUD_TONE_COLORS.attention;
  if (beat.kind === 'goal') return HUD_TONE_COLORS.goal;
  if (beat.tone === 'active') return HUD_TONE_COLORS.active;
  if (beat.tone === 'ok') return HUD_TONE_COLORS.ok;
  if (beat.kind === 'question') return HUD_TONE_COLORS.question;
  return HUD_TONE_COLORS.neutral;
}

export function getBeatKindLabel(kind, isZh) {
  if (kind === 'goal') return isZh ? '目标' : 'Goal';
  if (kind === 'pivot') return isZh ? '转向' : 'Pivot';
  if (kind === 'blocker') return isZh ? '阻塞' : 'Blocker';
  if (kind === 'decision') return isZh ? '定论' : 'Decision';
  if (kind === 'question') return isZh ? '提问' : 'Question';
  return isZh ? '推进' : 'Step';
}

export function buildTrajectorySparklineModel(group, opts = {}) {
  const g = group && typeof group === 'object' ? group : {};
  const selectedCardId = opts && opts.selectedCardId ? String(opts.selectedCardId) : '';
  const fmtTurn = opts && typeof opts.formatTurn === 'function' ? opts.formatTurn : (t) => `#${t}`;
  const isZh = opts && opts.isZh !== undefined ? Boolean(opts.isZh) : true;
  const rawBeats = Array.isArray(g.beats) && g.beats.length > 0
    ? g.beats
    : [{ cardId: '', turn: 0, title: '', kind: 'dot', tone: 'neutral', y: 0.52, branch: false }];
  const n = rawBeats.length;
  const hitR = n >= 6 ? 4.8 : 6.0;
  const hasInteractiveBeat = rawBeats.some((b) => Boolean(b && b.cardId));
  const left = 10;
  const right = 70;
  const top = 7;
  const plotH = 28;
  const pts = rawBeats.map((b, i) => {
    const x = n === 1 ? 40 : left + (i / (n - 1)) * (right - left);
    const y = top + (typeof b.y === 'number' ? b.y : 0.52) * plotH;
    const tip = b && b.cardId
      ? [b.turn > 0 ? fmtTurn(b.turn) : '', getBeatKindLabel(b.kind, isZh), b.title || ''].filter(Boolean).join(' · ')
      : '';
    return {
      beat: b,
      x,
      y,
      color: getHudBeatColor(b),
      isSelected: Boolean(selectedCardId && b && b.cardId && selectedCardId === b.cardId),
      tip,
      branchX: Math.min(75, x + 2.8),
      branchY: Math.max(3.5, y - 7.2)
    };
  });
  const polyPath = n > 1
    ? pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
    : '';
  return {
    width: 80,
    height: 48,
    hitR,
    hasInteractiveBeat,
    polyPath,
    pts,
    depthW: Math.max(8, Math.round((Number(g.depthRatio) || 0.3) * 68)),
    barColor: getHudToneColor(g.statusTone || 'neutral'),
    depthLabel: String(g.depthLabel || '').trim()
  };
}

export function formatTrajectoryThumbTitle(group, isZh) {
  const beats = group && Array.isArray(group.beats) ? group.beats : [];
  const pivotCount = beats.filter((b) => b && b.kind === 'pivot').length;
  const blockerCount = beats.filter((b) => b && b.kind === 'blocker').length;
  const hasBranch = beats.some((b) => b && b.branch);
  const parts = [];
  if (group && group.goal) {
    parts.push(`${isZh ? '目标' : 'Goal'}: ${String(group.goal).replace(/\s+/g, ' ').trim().slice(0, 48)}`);
  }
  if (group && group.depthLabel) parts.push(String(group.depthLabel));
  if (pivotCount > 0) parts.push(isZh ? `${pivotCount} 转向` : `${pivotCount} pivot${pivotCount > 1 ? 's' : ''}`);
  if (blockerCount > 0) parts.push(isZh ? `${blockerCount} 阻塞` : `${blockerCount} blocked`);
  if (hasBranch) parts.push(isZh ? '含子分支' : 'branch');
  return parts.join(' · ');
}

export function buildOverviewPivotIndex({
  groups = [],
  pivots = [],
  layout = null,
  boardVm = null,
  isGlobal = false,
  filter = 'all'
} = {}) {
  const cardBlockMap = new Map();
  if (layout && layout.cardMap) {
    for (const [cid, c] of Object.entries(layout.cardMap)) {
      if (c && c.blockId) cardBlockMap.set(cid, c.blockId);
    }
  }
  if (boardVm && Array.isArray(boardVm.cards)) {
    for (const c of boardVm.cards) {
      if (c && c.id && c.blockId && !cardBlockMap.has(c.id)) {
        cardBlockMap.set(c.id, c.blockId);
      }
    }
  }
  const pivotsByBlockId = new Map();
  const unmappedPivots = [];
  for (const p of Array.isArray(pivots) ? pivots : []) {
    if (!p) continue;
    let matched = null;
    if (isGlobal && p.sessionId) {
      matched = groups.find((g) => g.sourceSessionId && g.sourceSessionId === p.sessionId) || null;
    }
    if (!matched && p.nodeId) {
      const bid = cardBlockMap.get(p.nodeId);
      if (bid) matched = groups.find((g) => g.blockId === bid) || null;
    }
    if (matched) {
      let arr = pivotsByBlockId.get(matched.blockId);
      if (!arr) {
        arr = [];
        pivotsByBlockId.set(matched.blockId, arr);
      }
      arr.push(p);
    } else {
      unmappedPivots.push(p);
    }
  }
  let groupsWithPivotsCount = 0;
  for (const g of groups) {
    if ((pivotsByBlockId.get(g.blockId) || []).length > 0) groupsWithPivotsCount += 1;
  }
  const effectiveFilter = filter === 'pivots' && groupsWithPivotsCount > 0 ? 'pivots' : 'all';
  const visibleGroups = effectiveFilter === 'pivots'
    ? groups.filter((g) => (pivotsByBlockId.get(g.blockId) || []).length > 0)
    : groups;
  return { pivotsByBlockId, unmappedPivots, groupsWithPivotsCount, effectiveFilter, visibleGroups };
}
