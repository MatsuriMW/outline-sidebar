// Zero-import pure layout & camera geometry engine (inlined into webviews as window.__OUTLINE_BOARD_LAYOUT__).

export const ZOOM_MIN = 0.25;
export const ZOOM_MAX = 2.5;
export const CARD_W = 248;
export const BLOCK_W = 280;

const BLOCK_PAD_X = 16;
const BLOCK_PAD_TOP = 54;
const BLOCK_PAD_BOTTOM = 16;
const CARD_GAP_Y = 14;
const BLOCK_GAP_Y = 36;
const BLOCK_GAP_X = 56;
const SPATIAL_COLS = 3;
const LANE_OFFSET_BASE = 24;
const LANE_STEP = 28;
const OUTER_PAD = 24;
const SPATIAL_BREAKPOINT_W = 560;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function boardPoint(cam, screenX, screenY) {
  const zoom = clamp(Number(cam && cam.zoom) || 1, ZOOM_MIN, ZOOM_MAX);
  const cx = Number(cam && cam.x) || 0;
  const cy = Number(cam && cam.y) || 0;
  return {
    x: (screenX - cx) / zoom,
    y: (screenY - cy) / zoom
  };
}

export function zoomedAt(cam, screenX, screenY, factor) {
  const prevZoom = clamp(Number(cam && cam.zoom) || 1, ZOOM_MIN, ZOOM_MAX);
  const scale = Number(factor);
  if (!Number.isFinite(scale) || scale <= 0) {
    return { x: Number(cam && cam.x) || 0, y: Number(cam && cam.y) || 0, zoom: prevZoom };
  }
  const nextZoom = clamp(prevZoom * scale, ZOOM_MIN, ZOOM_MAX);
  const world = boardPoint({ x: Number(cam && cam.x) || 0, y: Number(cam && cam.y) || 0, zoom: prevZoom }, screenX, screenY);
  return {
    x: screenX - world.x * nextZoom,
    y: screenY - world.y * nextZoom,
    zoom: nextZoom
  };
}

export function panned(cam, dx, dy) {
  return {
    x: (Number(cam && cam.x) || 0) + (Number(dx) || 0),
    y: (Number(cam && cam.y) || 0) + (Number(dy) || 0),
    zoom: clamp(Number(cam && cam.zoom) || 1, ZOOM_MIN, ZOOM_MAX)
  };
}

export function fitted(bounds, viewportW, viewportH, opts = {}) {
  const bw = Math.max(1, Number(bounds && bounds.width) || 1);
  const bh = Math.max(1, Number(bounds && bounds.height) || 1);
  const vw = Math.max(1, Number(viewportW) || 1);
  const vh = Math.max(1, Number(viewportH) || 1);
  const pad = Number.isFinite(Number(opts.pad)) ? Number(opts.pad) : 28;
  const minZ = clamp(Number.isFinite(Number(opts.minZoom)) ? Number(opts.minZoom) : 0.45, ZOOM_MIN, ZOOM_MAX);
  const maxZ = clamp(Number.isFinite(Number(opts.maxZoom)) ? Number(opts.maxZoom) : 1.0, minZ, ZOOM_MAX);

  const availW = Math.max(1, vw - pad * 2);
  const availH = Math.max(1, vh - pad * 2);
  const zoom = clamp(Math.min(availW / bw, availH / bh), minZ, maxZ);
  return {
    x: (vw - bw * zoom) / 2,
    y: (vh - bh * zoom) / 2,
    zoom
  };
}

export function fitWidth(bounds, viewportW, opts = {}) {
  const bw = Math.max(1, Number(bounds && bounds.width) || 1);
  const vw = Math.max(1, Number(viewportW) || 1);
  const pad = Number.isFinite(Number(opts.pad)) ? Number(opts.pad) : 16;
  const minZ = clamp(Number.isFinite(Number(opts.minZoom)) ? Number(opts.minZoom) : 0.65, ZOOM_MIN, ZOOM_MAX);
  const maxZ = clamp(Number.isFinite(Number(opts.maxZoom)) ? Number(opts.maxZoom) : 1.0, minZ, ZOOM_MAX);
  const focusY = Number.isFinite(Number(opts.focusY)) ? Number(opts.focusY) : 0;

  const availW = Math.max(1, vw - pad * 2);
  const zoom = clamp(availW / bw, minZ, maxZ);
  const x = (vw - bw * zoom) / 2;
  const y = pad - focusY * zoom;
  return { x, y, zoom };
}

function estimateVisualUnits(text) {
  const s = String(text || '');
  let units = 0;
  for (let i = 0; i < s.length; i += 1) {
    const code = s.charCodeAt(i);
    units += code > 0x7f ? 1.85 : 1.0;
  }
  return units;
}

function estimateWrappedLines(text, maxUnitsPerLine, maxLines) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return 0;
  const lines = Math.ceil(estimateVisualUnits(clean) / maxUnitsPerLine);
  return Math.max(1, Math.min(maxLines, lines));
}

/**
 * Deterministic fixed-width card height estimator so HTML cards and SVG edge anchors match pixel-for-pixel.
 */
export function estimateCardHeight(card) {
  if (!card || typeof card !== 'object') return 62;
  const padV = 16;
  const headH = 18;
  const titleLines = Math.max(1, estimateWrappedLines(card.title, 28, 2));
  const titleH = titleLines * 16;
  const concLines = card.conclusion ? estimateWrappedLines(card.conclusion, 36, 2) : 0;
  const concH = concLines > 0 ? 3 + concLines * 14.5 : 0;
  const cueText = card.why || card.reasoningPreview || '';
  const cueH = cueText ? 20 : 0;
  const hasFooter =
    Boolean(card.isBranch) ||
    Boolean(card.verifiedByCommand) ||
    Boolean(card.isStale) ||
    (Array.isArray(card.openItems) && card.openItems.length > 0) ||
    (Array.isArray(card.touchedFiles) && card.touchedFiles.length > 0);
  const footerH = hasFooter ? 18 : 0;
  return Math.max(60, Math.round(padV + headH + titleH + concH + cueH + footerH + 3));
}

function buildArrowHeadPath(tipX, tipY, ux, uy, size = 7) {
  const px = -uy;
  const py = ux;
  const baseX = tipX - ux * size;
  const baseY = tipY - uy * size;
  const wing = size * 0.56;
  const lx = baseX + px * wing;
  const ly = baseY + py * wing;
  const rx = baseX - px * wing;
  const ry = baseY - py * wing;
  return `M${lx.toFixed(1)} ${ly.toFixed(1)}L${tipX.toFixed(1)} ${tipY.toFixed(1)}L${rx.toFixed(1)} ${ry.toFixed(1)}Z`;
}

function cubicPoint(p0, p1, p2, p3, t) {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return {
    x: mt2 * mt * p0.x + 3 * mt2 * t * p1.x + 3 * mt * t2 * p2.x + t2 * t * p3.x,
    y: mt2 * mt * p0.y + 3 * mt2 * t * p1.y + 3 * mt * t2 * p2.y + t2 * t * p3.y
  };
}

function sideAnchors(rect) {
  return {
    top: { x: rect.x + rect.w / 2, y: rect.y, nx: 0, ny: -1 },
    right: { x: rect.x + rect.w, y: rect.y + rect.h / 2, nx: 1, ny: 0 },
    bottom: { x: rect.x + rect.w / 2, y: rect.y + rect.h, nx: 0, ny: 1 },
    left: { x: rect.x, y: rect.y + rect.h / 2, nx: -1, ny: 0 }
  };
}

function pickNearestAnchors(fromRect, toRect) {
  const aMap = sideAnchors(fromRect);
  const bMap = sideAnchors(toRect);
  const sides = ['top', 'right', 'bottom', 'left'];
  let best = null;
  for (const sa of sides) {
    for (const sb of sides) {
      const a = aMap[sa];
      const b = bMap[sb];
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      if (!best || dist < best.dist) {
        best = { from: a, to: b, dist, fromSide: sa, toSide: sb };
      }
    }
  }
  return best;
}

function routeSpatialEdge(fromRect, toRect) {
  const pair = pickNearestAnchors(fromRect, toRect);
  const { from, to, dist } = pair;
  const handle = clamp(dist * 0.42, 26, 110);
  const p0 = { x: from.x, y: from.y };
  const p1 = { x: from.x + from.nx * handle, y: from.y + from.ny * handle };
  const p2 = { x: to.x + to.nx * handle, y: to.y + to.ny * handle };
  const p3 = { x: to.x, y: to.y };
  const path = `M${p0.x.toFixed(1)} ${p0.y.toFixed(1)}C${p1.x.toFixed(1)} ${p1.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)} ${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`;
  const mid = cubicPoint(p0, p1, p2, p3, 0.5);
  const arrowPath = buildArrowHeadPath(p3.x, p3.y, -to.nx, -to.ny, 7);
  return {
    path,
    arrowPath,
    labelPos: { x: Math.round(mid.x), y: Math.round(mid.y) },
    lane: -1
  };
}

function routeVerticalDirectEdge(fromRect, toRect) {
  const x = fromRect.x + fromRect.w / 2;
  const y1 = fromRect.y + fromRect.h;
  const y2 = toRect.y;
  const p0 = { x, y: y1 };
  const p3 = { x: toRect.x + toRect.w / 2, y: y2 };
  const dy = Math.max(8, (y2 - y1) * 0.5);
  const p1 = { x: p0.x, y: p0.y + dy };
  const p2 = { x: p3.x, y: p3.y - dy };
  const path =
    Math.abs(p0.x - p3.x) < 1
      ? `M${p0.x.toFixed(1)} ${p0.y.toFixed(1)}L${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`
      : `M${p0.x.toFixed(1)} ${p0.y.toFixed(1)}C${p1.x.toFixed(1)} ${p1.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)} ${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`;
  const mid = cubicPoint(p0, p1, p2, p3, 0.5);
  const arrowPath = buildArrowHeadPath(p3.x, p3.y, 0, 1, 6.5);
  return {
    path,
    arrowPath,
    labelPos: { x: Math.round(mid.x), y: Math.round(mid.y) },
    lane: -1
  };
}

function allocateDetourLane(laneIntervals, yStart, yEnd) {
  const lo = Math.min(yStart, yEnd) - 8;
  const hi = Math.max(yStart, yEnd) + 8;
  for (let i = 0; i < laneIntervals.length; i += 1) {
    const conflicts = laneIntervals[i].some(([a, b]) => lo <= b && hi >= a);
    if (!conflicts) {
      laneIntervals[i].push([lo, hi]);
      return i;
    }
  }
  laneIntervals.push([[lo, hi]]);
  return laneIntervals.length - 1;
}

function routeVerticalDetourEdge(fromRect, toRect, laneIdx, blockRight) {
  const laneX = blockRight + LANE_OFFSET_BASE + laneIdx * LANE_STEP;
  const x1 = fromRect.x + fromRect.w;
  const y1 = fromRect.y + fromRect.h / 2;
  const x2 = toRect.x + toRect.w;
  const y2 = toRect.y + toRect.h / 2;
  const r = Math.min(10, Math.abs(y2 - y1) / 2, (laneX - Math.max(x1, x2)) / 2);
  const dir = y2 >= y1 ? 1 : -1;
  const safeR = Math.max(0, r);
  const path =
    safeR > 1
      ? [
          `M${x1.toFixed(1)} ${y1.toFixed(1)}`,
          `L${(laneX - safeR).toFixed(1)} ${y1.toFixed(1)}`,
          `Q${laneX.toFixed(1)} ${y1.toFixed(1)} ${laneX.toFixed(1)} ${(y1 + dir * safeR).toFixed(1)}`,
          `L${laneX.toFixed(1)} ${(y2 - dir * safeR).toFixed(1)}`,
          `Q${laneX.toFixed(1)} ${y2.toFixed(1)} ${(laneX - safeR).toFixed(1)} ${y2.toFixed(1)}`,
          `L${x2.toFixed(1)} ${y2.toFixed(1)}`
        ].join(' ')
      : `M${x1.toFixed(1)} ${y1.toFixed(1)}L${laneX.toFixed(1)} ${y1.toFixed(1)}L${laneX.toFixed(1)} ${y2.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`;
  const arrowPath = buildArrowHeadPath(x2, y2, -1, 0, 6.5);
  return {
    path,
    arrowPath,
    labelPos: { x: Math.round(laneX), y: Math.round((y1 + y2) / 2) },
    lane: laneIdx
  };
}

/**
 * Compute pixel-locked block & card rects plus SVG edge paths for `vertical` or `spatial` layout.
 */
export function computeBoardLayout(boardVm, opts = {}) {
  const vw = Number(opts && opts.viewportW) || 380;
  const requested = opts && opts.mode;
  const mode =
    requested === 'vertical' || requested === 'spatial'
      ? requested
      : vw >= SPATIAL_BREAKPOINT_W
        ? 'spatial'
        : 'vertical';

  const vmBlocks = boardVm && Array.isArray(boardVm.blocks) ? boardVm.blocks : [];
  const vmCards = boardVm && Array.isArray(boardVm.cards) ? boardVm.cards : [];
  const vmEdges = boardVm && Array.isArray(boardVm.edges) ? boardVm.edges : [];
  const cardById = {};
  for (const c of vmCards) {
    if (c && c.id) cardById[c.id] = c;
  }

  if (vmBlocks.length === 0 || vmCards.length === 0) {
    return {
      mode,
      width: BLOCK_W + OUTER_PAD * 2,
      height: 160,
      blocks: [],
      cards: [],
      cardMap: {},
      edges: [],
      activeBlockId: null,
      activeBlockRect: null
    };
  }

  const layoutBlocks = [];
  const layoutCards = [];
  const cardMap = {};
  const cardOrderIndex = {};

  const computeBlockHeight = (blk) => {
    const ids = (blk.stepIds || []).filter((id) => cardById[id]);
    let innerH = 0;
    for (let i = 0; i < ids.length; i += 1) {
      innerH += estimateCardHeight(cardById[ids[i]]);
      if (i < ids.length - 1) innerH += CARD_GAP_Y;
    }
    return BLOCK_PAD_TOP + Math.max(40, innerH) + BLOCK_PAD_BOTTOM;
  };

  let maxRight = OUTER_PAD + BLOCK_W;
  let maxBottom = OUTER_PAD;

  if (mode === 'vertical') {
    let curY = OUTER_PAD;
    for (const blk of vmBlocks) {
      const ids = (blk.stepIds || []).filter((id) => cardById[id]);
      const bh = computeBlockHeight(blk);
      const bx = OUTER_PAD;
      const by = curY;
      layoutBlocks.push({
        ...blk,
        x: bx,
        y: by,
        w: BLOCK_W,
        h: bh
      });
      let cardY = by + BLOCK_PAD_TOP;
      for (const id of ids) {
        const c = cardById[id];
        const ch = estimateCardHeight(c);
        const rect = {
          ...c,
          x: bx + BLOCK_PAD_X,
          y: cardY,
          w: CARD_W,
          h: ch
        };
        layoutCards.push(rect);
        cardMap[id] = rect;
        cardOrderIndex[id] = layoutCards.length - 1;
        cardY += ch + CARD_GAP_Y;
      }
      curY += bh + BLOCK_GAP_Y;
      maxRight = Math.max(maxRight, bx + BLOCK_W);
      maxBottom = Math.max(maxBottom, by + bh);
    }
  } else {
    const cols = Math.min(SPATIAL_COLS, Math.max(1, vmBlocks.length));
    let rowY = OUTER_PAD;
    for (let i = 0; i < vmBlocks.length; i += cols) {
      const rowSlice = vmBlocks.slice(i, i + cols);
      const rowHeights = rowSlice.map(computeBlockHeight);
      const maxRowH = Math.max(...rowHeights, 100);
      for (let col = 0; col < rowSlice.length; col += 1) {
        const blk = rowSlice[col];
        const ids = (blk.stepIds || []).filter((id) => cardById[id]);
        const bx = OUTER_PAD + col * (BLOCK_W + BLOCK_GAP_X);
        const by = rowY;
        const bh = rowHeights[col];
        layoutBlocks.push({
          ...blk,
          x: bx,
          y: by,
          w: BLOCK_W,
          h: bh
        });
        let cardY = by + BLOCK_PAD_TOP;
        for (const id of ids) {
          const c = cardById[id];
          const ch = estimateCardHeight(c);
          const rect = {
            ...c,
            x: bx + BLOCK_PAD_X,
            y: cardY,
            w: CARD_W,
            h: ch
          };
          layoutCards.push(rect);
          cardMap[id] = rect;
          cardOrderIndex[id] = layoutCards.length - 1;
          cardY += ch + CARD_GAP_Y;
        }
        maxRight = Math.max(maxRight, bx + BLOCK_W);
        maxBottom = Math.max(maxBottom, by + bh);
      }
      rowY += maxRowH + BLOCK_GAP_Y + 18;
    }
  }

  const laneIntervals = [];
  const blockRight = OUTER_PAD + BLOCK_W;
  let maxLaneX = maxRight;
  const layoutEdges = [];

  for (const e of vmEdges) {
    const fromRect = cardMap[e.fromNodeId];
    const toRect = cardMap[e.toNodeId];
    if (!fromRect || !toRect || e.fromNodeId === e.toNodeId) continue;

    let routed;
    if (mode === 'vertical') {
      const fromIdx = cardOrderIndex[e.fromNodeId];
      const toIdx = cardOrderIndex[e.toNodeId];
      const isAdjacentForward = toIdx === fromIdx + 1 && toRect.y >= fromRect.y + fromRect.h;
      if (isAdjacentForward) {
        routed = routeVerticalDirectEdge(fromRect, toRect);
      } else {
        const laneIdx = allocateDetourLane(
          laneIntervals,
          fromRect.y + fromRect.h / 2,
          toRect.y + toRect.h / 2
        );
        routed = routeVerticalDetourEdge(fromRect, toRect, laneIdx, blockRight);
        maxLaneX = Math.max(maxLaneX, blockRight + LANE_OFFSET_BASE + laneIdx * LANE_STEP + 36);
      }
    } else {
      routed = routeSpatialEdge(fromRect, toRect);
    }

    layoutEdges.push({
      ...e,
      ...routed
    });
  }

  const activeBlockId = (boardVm && boardVm.activeBlockId) || (layoutBlocks.length > 0 ? layoutBlocks[layoutBlocks.length - 1].id : null);
  const activeBlockRect = layoutBlocks.find((b) => b.id === activeBlockId) || layoutBlocks[layoutBlocks.length - 1] || null;

  return {
    mode,
    width: Math.ceil(Math.max(maxRight, maxLaneX) + OUTER_PAD),
    height: Math.ceil(maxBottom + OUTER_PAD),
    blocks: layoutBlocks,
    cards: layoutCards,
    cardMap,
    edges: layoutEdges,
    activeBlockId,
    activeBlockRect
  };
}

function escapeMermaidLabel(text) {
  return String(text || '')
    .replace(/\r?\n/g, ' ')
    .replace(/"/g, "'")
    .replace(/[[\]{}()]/g, '')
    .trim()
    .slice(0, 60);
}

/**
 * Export a read-only board view model to valid Mermaid flowchart syntax.
 */
export function boardToMermaid(boardVm) {
  if (!boardVm || !Array.isArray(boardVm.cards) || boardVm.cards.length === 0) {
    return 'flowchart TD\n  empty["暂无思维链节点"]';
  }
  const lines = ['flowchart TD'];
  const idMap = new Map();
  const cardById = new Map();

  boardVm.cards.forEach((c, idx) => {
    const safeId = `N${idx + 1}`;
    idMap.set(c.id, safeId);
    cardById.set(c.id, c);
  });

  const blocks = Array.isArray(boardVm.blocks) ? boardVm.blocks : [];
  const placed = new Set();

  blocks.forEach((blk, bIdx) => {
    const stepCards = (blk.stepIds || []).map((id) => cardById.get(id)).filter(Boolean);
    if (stepCards.length === 0) return;
    const subLabel = escapeMermaidLabel(blk.turnRange ? `${blk.title} ${blk.turnRange}` : blk.title);
    lines.push(`  subgraph B${bIdx + 1}["${subLabel || `Stage ${bIdx + 1}`}"]`);
    for (const c of stepCards) {
      const mid = idMap.get(c.id);
      if (!mid) continue;
      placed.add(c.id);
      const prefix = c.isBranch ? '↳ ' : c.turn > 0 ? `#${c.turn} ` : '';
      const label = escapeMermaidLabel(`${prefix}${c.title}`);
      lines.push(`    ${mid}["${label}"]`);
    }
    lines.push('  end');
  });

  for (const c of boardVm.cards) {
    if (placed.has(c.id)) continue;
    const mid = idMap.get(c.id);
    const prefix = c.isBranch ? '↳ ' : c.turn > 0 ? `#${c.turn} ` : '';
    const label = escapeMermaidLabel(`${prefix}${c.title}`);
    lines.push(`  ${mid}["${label}"]`);
  }

  for (const e of boardVm.edges || []) {
    const from = idMap.get(e.fromNodeId);
    const to = idMap.get(e.toNodeId);
    if (!from || !to || from === to) continue;
    const cleanLabel = escapeMermaidLabel(e.label || '');
    const isDashed = e.type === 'pivots_to' || e.type === 'revises' || e.type === 'branches_to';
    if (isDashed) {
      lines.push(cleanLabel ? `  ${from} -. "${cleanLabel}" .-> ${to}` : `  ${from} -.-> ${to}`);
    } else {
      lines.push(cleanLabel ? `  ${from} -- "${cleanLabel}" --> ${to}` : `  ${from} --> ${to}`);
    }
  }

  return lines.join('\n');
}
