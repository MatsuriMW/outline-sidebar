// Zero-import pure layout & camera geometry engine (inlined into webviews as window.__OUTLINE_BOARD_LAYOUT__).

export const ZOOM_MIN = 0.25;
export const ZOOM_MAX = 2.5;
export const CARD_W = 248;
export const BLOCK_W = 280;

const BLOCK_PAD_X = 16;
const BLOCK_PAD_TOP = 54;
const BLOCK_PAD_BOTTOM = 16;
const CARD_GAP_Y = 14;
const LABELED_CARD_GAP_Y = 30;
const BLOCK_GAP_Y = 36;
const BLOCK_GAP_X = 68;
const SPATIAL_COLS = 3;
const SPATIAL_MAX_COLS = 6;
const LANE_OFFSET_BASE = 24;
const LANE_STEP = 28;
const OUTER_PAD = 24;
const SPATIAL_BREAKPOINT_W = 560;
const COLLAPSED_BLOCK_H_BASE = 66;
const COLLAPSED_BLOCK_H_SUMMARY = 84;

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

/**
 * Fit layout.contentBounds tightly into viewport minus safe HUD insets without double-padding
 * or clipping Row 1 on overflowing/global boards.
 */
export function fitBoardCamera(layout, viewportW, viewportH, opts = {}) {
  const vw = Math.max(1, Number(viewportW) || 1);
  const vh = Math.max(1, Number(viewportH) || 1);
  if (!layout) return { x: 0, y: 0, zoom: 1 };
  const insets = opts && opts.insets && typeof opts.insets === 'object' ? opts.insets : {};
  const safeTop = Number.isFinite(Number(insets.top)) ? Math.max(0, Number(insets.top)) : (vw > 780 ? 52 : vw > 420 ? 80 : 72);
  const safeBot = Number.isFinite(Number(insets.bottom)) ? Math.max(0, Number(insets.bottom)) : (vw > 420 ? 58 : 48);
  const safeLeft = Number.isFinite(Number(insets.left)) ? Math.max(0, Number(insets.left)) : (vw > 420 ? 16 : 12);
  const safeRight = Number.isFinite(Number(insets.right)) ? Math.max(0, Number(insets.right)) : (vw > 420 ? 16 : 12);
  const availW = Math.max(1, vw - safeLeft - safeRight);
  const availH = Math.max(1, vh - safeTop - safeBot);

  const cb = layout.contentBounds && Number(layout.contentBounds.width) > 0 && Number(layout.contentBounds.height) > 0
    ? layout.contentBounds
    : { x: 0, y: 0, width: Math.max(1, Number(layout.width) || 1), height: Math.max(1, Number(layout.height) || 1) };
  const cx0 = Number(cb.x) || 0;
  const cy0 = Number(cb.y) || 0;
  const cw = Math.max(1, Number(cb.width) || 1);
  const ch = Math.max(1, Number(cb.height) || 1);
  const isGlobal = Boolean(opts && opts.isGlobal);

  if (layout.mode === 'vertical') {
    const minZ = clamp(Number.isFinite(Number(opts.minZoom)) ? Number(opts.minZoom) : 0.68, ZOOM_MIN, ZOOM_MAX);
    const maxZ = clamp(Number.isFinite(Number(opts.maxZoom)) ? Number(opts.maxZoom) : 1.22, minZ, ZOOM_MAX);
    const zoom = clamp(availW / cw, minZ, maxZ);
    const scaledW = cw * zoom;
    const scaledH = ch * zoom;
    const x = safeLeft + (availW - scaledW) / 2 - cx0 * zoom;
    let y;
    if (scaledH <= availH) {
      y = safeTop + (availH - scaledH) / 2 - cy0 * zoom;
    } else if (isGlobal || !layout.activeBlockRect) {
      y = safeTop - cy0 * zoom;
    } else {
      const targetTop = Math.max(cy0, (Number(layout.activeBlockRect.y) || 0) - 10);
      const minY = safeTop + availH - (cy0 + ch) * zoom;
      const maxY = safeTop - cy0 * zoom;
      y = clamp(safeTop - targetTop * zoom, minY, maxY);
    }
    return { x, y, zoom };
  }

  const baseMinZ = clamp(Number.isFinite(Number(opts.minZoom)) ? Number(opts.minZoom) : 0.45, ZOOM_MIN, ZOOM_MAX);
  const isNarrowTall = cw <= BLOCK_W * 2 + BLOCK_GAP_X && availW / cw >= 1.15 && availH / ch < 0.62;
  const minZ = isNarrowTall ? Math.max(baseMinZ, 0.72) : baseMinZ;
  const maxZ = clamp(Number.isFinite(Number(opts.maxZoom)) ? Number(opts.maxZoom) : 1.25, minZ, ZOOM_MAX);
  const zoom = clamp(Math.min(availW / cw, availH / ch), minZ, maxZ);
  const scaledW = cw * zoom;
  const scaledH = ch * zoom;
  const x = scaledW <= availW
    ? safeLeft + (availW - scaledW) / 2 - cx0 * zoom
    : safeLeft - cx0 * zoom;
  let y;
  if (scaledH <= availH) {
    y = safeTop + (availH - scaledH) / 2 - cy0 * zoom;
  } else if (isGlobal || !layout.activeBlockRect) {
    y = safeTop - cy0 * zoom;
  } else {
    const ab = layout.activeBlockRect;
    const abCenterY = (Number(ab.y) || 0) + (Number(ab.h) || 0) / 2;
    const minY = safeTop + availH - (cy0 + ch) * zoom;
    const maxY = safeTop - cy0 * zoom;
    y = clamp(safeTop + availH / 2 - abCenterY * zoom, minY, maxY);
  }
  return { x, y, zoom };
}

/**
 * Constrain the camera so part of the board always remains reachable inside the viewport
 * (Heptabase-style bounded freedom — prevents losing the graph in blank dot-grid space).
 */
export function clampCamera(cam, bounds, viewportW, viewportH, opts = {}) {
  const zoom = clamp(Number(cam && cam.zoom) || 1, ZOOM_MIN, ZOOM_MAX);
  const cx = Number(cam && cam.x) || 0;
  const cy = Number(cam && cam.y) || 0;
  const vw = Number(viewportW) || 0;
  const vh = Number(viewportH) || 0;
  if (vw < 40 || vh < 40 || !bounds) {
    return { x: cx, y: cy, zoom };
  }
  const sw = Math.max(1, Number(bounds.width) || 1) * zoom;
  const sh = Math.max(1, Number(bounds.height) || 1) * zoom;
  const keepX = clamp(Math.round(vw * 0.28), 72, 160);
  const keepY = clamp(Math.round(vh * 0.28), 72, 160);
  const overSlack = Number.isFinite(Number(opts.overSlack)) ? Number(opts.overSlack) : 60;

  const loX = keepX - sw;
  const hiX = vw - keepX;
  const x = loX <= hiX ? clamp(cx, loX, hiX) : clamp(cx, (vw - sw) / 2 - overSlack, (vw - sw) / 2 + overSlack);

  const loY = keepY - sh;
  const hiY = vh - keepY;
  const y = loY <= hiY ? clamp(cy, loY, hiY) : clamp(cy, (vh - sh) / 2 - overSlack, (vh - sh) / 2 + overSlack);

  return { x, y, zoom };
}

/**
 * Smoothly frame any world rect centered inside the viewport within [minZoom, maxZoom].
 */
export function focusRect(rect, viewportW, viewportH, opts = {}) {
  const vw = Math.max(1, Number(viewportW) || 1);
  const vh = Math.max(1, Number(viewportH) || 1);
  if (!rect) return { x: 0, y: 0, zoom: 1 };
  const pad = Number.isFinite(Number(opts.pad)) ? Number(opts.pad) : 28;
  const minZ = clamp(Number.isFinite(Number(opts.minZoom)) ? Number(opts.minZoom) : 0.55, ZOOM_MIN, ZOOM_MAX);
  const maxZ = clamp(Number.isFinite(Number(opts.maxZoom)) ? Number(opts.maxZoom) : 1.0, minZ, ZOOM_MAX);
  const rw = Math.max(1, Number(rect.w) || 1);
  const rh = Math.max(1, Number(rect.h) || 1);
  const fitZ = Math.min(Math.max(1, vw - pad * 2) / rw, Math.max(1, vh - pad * 2) / rh);
  const zoom = clamp(
    opts.preferZoom ? Math.max(Number(opts.preferZoom), Math.min(fitZ, maxZ)) : fitZ,
    minZ,
    maxZ
  );
  return {
    x: vw / 2 - ((Number(rect.x) || 0) + rw / 2) * zoom,
    y: vh / 2 - ((Number(rect.y) || 0) + rh / 2) * zoom,
    zoom
  };
}

/**
 * Classify zoom level into semantic LOD tiers for Heptabase-style progressive detail disclosure.
 */
export function getZoomTier(zoom) {
  const z = Number(zoom) || 1;
  return z < 0.68 ? 'overview' : z < 0.88 ? 'mid' : z >= 1.32 ? 'closeup' : 'detail';
}

export const SEMANTIC_ZOOM_STEPS = ['macro', 'overview', 'mid', 'detail', 'closeup'];
export const SEMANTIC_ZOOM_BOUNDS = [0.48, 0.68, 0.88, 1.32];

/**
 * Resolve the 5-tier semantic zoom index (0..4) with optional hysteresis to prevent jitter clicks.
 */
export function getSemanticZoomStep(zoom, prevStep = -1, hysteresis = 0.015) {
  const z = Number(zoom) || 1;
  if (!Number.isInteger(prevStep) || prevStep < 0 || prevStep >= SEMANTIC_ZOOM_STEPS.length) {
    if (z < SEMANTIC_ZOOM_BOUNDS[0]) return 0;
    if (z < SEMANTIC_ZOOM_BOUNDS[1]) return 1;
    if (z < SEMANTIC_ZOOM_BOUNDS[2]) return 2;
    if (z < SEMANTIC_ZOOM_BOUNDS[3]) return 3;
    return 4;
  }
  let cur = prevStep;
  const h = Math.max(0, Number(hysteresis) || 0);
  while (cur < SEMANTIC_ZOOM_STEPS.length - 1 && z >= SEMANTIC_ZOOM_BOUNDS[cur] + h) {
    cur += 1;
  }
  while (cur > 0 && z < SEMANTIC_ZOOM_BOUNDS[cur - 1] - h) {
    cur -= 1;
  }
  return cur;
}

/**
 * Hit-test whether a world coordinate lies inside any phase block or step card
 * (the "board" content surface vs. the blank dot-grid background outside it).
 */
export function isPointOnBoardContent(layout, worldX, worldY) {
  if (!layout || !Number.isFinite(worldX) || !Number.isFinite(worldY)) return false;
  const blocks = Array.isArray(layout.blocks) ? layout.blocks : [];
  for (let i = 0; i < blocks.length; i += 1) {
    const b = blocks[i];
    if (b && worldX >= b.x && worldX <= b.x + b.w && worldY >= b.y && worldY <= b.y + b.h) {
      return true;
    }
  }
  const cards = Array.isArray(layout.cards) ? layout.cards : [];
  for (let i = 0; i < cards.length; i += 1) {
    const c = cards[i];
    if (c && worldX >= c.x && worldX <= c.x + c.w && worldY >= c.y && worldY <= c.y + c.h) {
      return true;
    }
  }
  const pills = Array.isArray(layout.foldPills) ? layout.foldPills : [];
  for (let i = 0; i < pills.length; i += 1) {
    const p = pills[i];
    if (p && worldX >= p.x && worldX <= p.x + p.w && worldY >= p.y && worldY <= p.y + p.h) {
      return true;
    }
  }
  const clusters = Array.isArray(layout.branchClusters) ? layout.branchClusters : [];
  for (let i = 0; i < clusters.length; i += 1) {
    const cl = clusters[i];
    if (cl && worldX >= cl.x && worldX <= cl.x + cl.w && worldY >= cl.y && worldY <= cl.y + cl.h) {
      return true;
    }
  }
  const out = layout.outcomeRect;
  if (out && worldX >= out.x && worldX <= out.x + out.w && worldY >= out.y && worldY <= out.y + out.h) {
    return true;
  }
  return false;
}

/**
 * Detect whether the host window is fullscreen or near-fullscreen (vs. split-screen).
 * Deliberately ignores MCP displayMode hints because some hosts report 'fullscreen'
 * for a panel slot even when the desktop window itself is split-screen.
 */
export function isHostFullscreenLike(metrics) {
  if (!metrics || typeof metrics !== 'object') return false;
  if (metrics.fullscreenElement || metrics.mediaFullscreen) return true;
  const screenW = Number(metrics.screenAvailWidth || metrics.screenWidth) || 0;
  const screenH = Number(metrics.screenAvailHeight || metrics.screenHeight) || 0;
  const winW = Number(metrics.outerWidth || metrics.innerWidth) || 0;
  const winH = Number(metrics.outerHeight || metrics.innerHeight) || 0;
  if (screenW < 800 || winW <= 0) return false;
  if (winW / screenW < 0.85) return false;
  if (screenH >= 500 && winH > 0 && winH / screenH < 0.8) return false;
  return true;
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

function estimateDetourLabelWidth(label) {
  const units = estimateVisualUnits(String(label || '').trim());
  if (units <= 0) return 0;
  return clamp(Math.ceil(units * 6.2 + 16), 44, 114);
}

export function getDistinctBlockGoal(blk) {
  if (!blk || typeof blk !== 'object') return '';
  const goal = String(blk.goal || '').replace(/\s+/g, ' ').trim();
  if (!goal) return '';
  const norm = (s) => String(s || '').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '');
  const ng = norm(goal);
  if (!ng) return '';
  const nt = norm(blk.title || '');
  if (!nt) return goal;
  if (ng === nt) return '';
  if (nt.length >= 8 && (ng.startsWith(nt) || nt.startsWith(ng))) return '';
  return goal;
}

function estimateBlockPadTop(blk, isGlobal) {
  const title = String((blk && blk.title) || '').trim();
  const hasSummary = Boolean(blk && blk.summary);
  if (isGlobal) {
    const wsText = String((blk && (blk.workspaceName || blk.summary)) || '').trim();
    const detailLines = Math.max(1, estimateWrappedLines(title, 24, 6));
    const wsDetailLines = wsText ? estimateWrappedLines(wsText, 22, 3) : 0;
    const subbarDetailH = wsText ? Math.max(24, 6 + wsDetailLines * 15) : 24;
    const distinctGoal = getDistinctBlockGoal(blk);
    const goalDetailH = distinctGoal ? 6 + estimateWrappedLines(`◎ ${distinctGoal}`, 24, 8) * 16 + 4 : 0;
    const detailPad = 12 + detailLines * 19 + subbarDetailH + goalDetailH + 6;
    const macroLines = Math.max(1, estimateWrappedLines(title, 20, 6));
    const wsMacroLines = wsText ? estimateWrappedLines(wsText, 24, 3) : 0;
    const macroPad = 14 + macroLines * 25 + (wsText ? 8 + wsMacroLines * 19 : 0);
    return Math.max(BLOCK_PAD_TOP, detailPad, macroPad);
  }
  const detailLines = Math.max(1, estimateWrappedLines(title, 15, 6));
  const detailPad = 14 + detailLines * 18 + (hasSummary ? 18 : 6);
  const macroLines = Math.max(1, estimateWrappedLines(title, 20, 6));
  const macroPad = 14 + macroLines * 25;
  return Math.max(BLOCK_PAD_TOP, detailPad, macroPad);
}

/**
 * Deterministic fixed-width card height estimator so HTML cards and SVG edge anchors match pixel-for-pixel.
 */
export function estimateCardHeight(card, opts = {}) {
  if (!card || typeof card !== 'object') return 62;
  const isMiniBranch = Boolean(opts.miniBranch && card.isBranch);
  const compactRoutine = Boolean(
    opts.compactRoutine &&
      card.salience === 'routine' &&
      !card.why &&
      !card.isStale &&
      !(Array.isArray(card.openItems) && card.openItems.length > 0)
  );
  const detailUnits = isMiniBranch ? 22 : 25;
  const midUnits = isMiniBranch ? 19 : 21;
  const macroUnits = isMiniBranch ? 16 : 18;
  const titleLinesDetail = Math.max(1, estimateWrappedLines(card.title, detailUnits, 10));
  const titleLinesMid = Math.max(1, estimateWrappedLines(card.title, midUnits, 10));
  const titleLinesMacro = Math.max(1, estimateWrappedLines(card.title, macroUnits, 10));
  const macroTitleH = 14 + titleLinesMacro * 24;
  if (compactRoutine) {
    const compactDetailH = 12 + 16 + titleLinesDetail * 16 + (card.conclusion ? 18 : 0) + 4;
    return Math.max(48, Math.round(Math.max(compactDetailH, macroTitleH)));
  }
  if (isMiniBranch) {
    const miniDetailH = 12 + 16 + titleLinesDetail * 16 + (card.conclusion ? 18 : 0) + 4;
    return Math.max(50, Math.round(Math.max(miniDetailH, macroTitleH)));
  }
  const padV = 16;
  const headH = 18;
  const titleH = titleLinesDetail * 18;
  const concLines = card.conclusion ? estimateWrappedLines(card.conclusion, 34, 2) : 0;
  const concH = concLines > 0 ? 3 + concLines * 16 : 0;
  const firstDc = Array.isArray(card.decisionChoices)
    ? card.decisionChoices.find((dc) => dc && dc.chosen)
    : null;
  const dcChosenLines = firstDc ? Math.min(4, Math.max(1, estimateWrappedLines(`✓ ${firstDc.chosen}`, 25, 4))) : 0;
  const dcRejText = firstDc && Array.isArray(firstDc.rejected) && firstDc.rejected[0] ? String(firstDc.rejected[0]).trim() : '';
  const dcRejLines = dcRejText ? Math.min(3, Math.max(1, estimateWrappedLines(`✕ ${dcRejText}`, 25, 3))) : 0;
  const dcH = firstDc ? 8 + dcChosenLines * 16 + (dcRejLines > 0 ? 4 + dcRejLines * 16 : 0) + 8 : 0;
  const showCue = Boolean(card.why && !(firstDc && card.whyIsAutoDecision));
  const cueH = showCue ? 22 : 0;
  const hasFooter =
    Boolean(card.isBranch) ||
    Boolean(card.verifiedByCommand) ||
    Boolean(card.isStale) ||
    (Array.isArray(card.openItems) && card.openItems.length > 0) ||
    (Array.isArray(card.touchedFiles) && card.touchedFiles.length > 0);
  const footerH = hasFooter ? 19 : 0;
  const detailH = padV + headH + titleH + concH + dcH + cueH + footerH + 4;
  const midH = 14 + headH + titleLinesMid * 20 + (card.conclusion ? 20 : 0) + (dcH > 0 ? dcH + 4 : 0) + 4;
  const overviewDcH = firstDc ? 18 + (dcChosenLines > 1 ? 14 : 0) : 0;
  return Math.max(64, Math.round(Math.max(detailH, midH, macroTitleH + overviewDcH)));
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

function pickDirectionalAnchors(fromRect, toRect) {
  const aMap = sideAnchors(fromRect);
  const bMap = sideAnchors(toRect);
  if (toRect.x >= fromRect.x + fromRect.w - 10) {
    const a = aMap.right;
    const b = bMap.left;
    return { from: a, to: b, dist: Math.hypot(b.x - a.x, b.y - a.y), fromSide: 'right', toSide: 'left' };
  }
  if (fromRect.x >= toRect.x + toRect.w - 10) {
    const a = aMap.left;
    const b = bMap.right;
    return { from: a, to: b, dist: Math.hypot(b.x - a.x, b.y - a.y), fromSide: 'left', toSide: 'right' };
  }
  return pickNearestAnchors(fromRect, toRect);
}

function pointHitsAnyCard(x, y, rects, padX = 48, padY = 12) {
  if (!Array.isArray(rects) || rects.length === 0) return false;
  for (let i = 0; i < rects.length; i += 1) {
    const r = rects[i];
    if (!r) continue;
    if (x + padX >= r.x && x - padX <= r.x + r.w && y + padY >= r.y && y - padY <= r.y + r.h) {
      return true;
    }
  }
  return false;
}

function routeSpatialEdge(fromRect, toRect, allCardRects = []) {
  const pair = pickDirectionalAnchors(fromRect, toRect);
  const { from, to, dist } = pair;
  const handle = clamp(dist * 0.42, 26, 110);
  const p0 = { x: from.x, y: from.y };
  const p1 = { x: from.x + from.nx * handle, y: from.y + from.ny * handle };
  const p2 = { x: to.x + to.nx * handle, y: to.y + to.ny * handle };
  const p3 = { x: to.x, y: to.y };
  const path = `M${p0.x.toFixed(1)} ${p0.y.toFixed(1)}C${p1.x.toFixed(1)} ${p1.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)} ${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`;
  const tCandidates = [0.5, 0.34, 0.66, 0.24, 0.76];
  let bestMid = cubicPoint(p0, p1, p2, p3, 0.5);
  for (const t of tCandidates) {
    const cand = cubicPoint(p0, p1, p2, p3, t);
    if (!pointHitsAnyCard(cand.x, cand.y, allCardRects)) {
      bestMid = cand;
      break;
    }
  }
  const arrowPath = buildArrowHeadPath(p3.x, p3.y, -to.nx, -to.ny, 7);
  return {
    path,
    arrowPath,
    labelPos: { x: Math.round(bestMid.x), y: Math.round(bestMid.y) },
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

function routeVerticalDetourEdge(fromRect, toRect, laneIdx, blockRight, laneOpts = null) {
  const base = laneOpts && Number.isFinite(Number(laneOpts.base)) ? Number(laneOpts.base) : LANE_OFFSET_BASE;
  const step = laneOpts && Number.isFinite(Number(laneOpts.step)) ? Number(laneOpts.step) : LANE_STEP;
  const laneX = blockRight + base + laneIdx * step;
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
    labelPos: { x: Math.round(laneX + 6), y: Math.round((y1 + y2) / 2) },
    lane: laneIdx
  };
}

function toIdSet(val) {
  if (!val) return new Set();
  if (val instanceof Set) return val;
  if (Array.isArray(val)) return new Set(val.filter(Boolean).map(String));
  return new Set();
}

function isBranchUrgent(card) {
  const st = String((card && card.effectiveStatus) || '').toUpperCase();
  return st === 'DOING' || st === 'ERRORED' || st === 'NEEDOK';
}

function estimateOutcomeHeight(outcome, outW = BLOCK_W) {
  if (!outcome) return 0;
  const availW = Math.max(180, (Number(outW) || BLOCK_W) - 24);
  const itemUnits = Math.max(16, Math.floor((availW - 20) / 9.5));
  let h = 44; // Header + padding
  if (outcome.goal) {
    h += 22 + Math.max(1, estimateWrappedLines(outcome.goal, itemUnits, 4)) * 21 + 6;
  }
  if (Array.isArray(outcome.decisions) && outcome.decisions.length > 0) {
    h += 22;
    for (const d of outcome.decisions.slice(0, 6)) {
      const text = (d && (d.title || d.text)) || '';
      h += Math.max(1, estimateWrappedLines(text, itemUnits, 5)) * 21 + 4;
    }
  }
  const refs = Array.isArray(outcome.deliverableRefs) ? outcome.deliverableRefs.slice(0, 6) : [];
  const arts = Array.isArray(outcome.artifacts) ? outcome.artifacts.slice(0, 4) : [];
  const files = Array.isArray(outcome.files) ? outcome.files.slice(0, 6) : [];
  const totalFiles = Number(outcome.totalFilesCount) || files.length;
  const hasMore = totalFiles > 6;
  const hasDeliv = refs.length > 0 || arts.length > 0 || files.length > 0;
  if (hasDeliv) {
    const chipWidths = [
      ...refs.map(() => 56),
      ...arts.map(() => 126),
      ...files.map(() => 96),
      ...(hasMore ? [34] : [])
    ];
    let rows = 1;
    let rowW = 0;
    for (let i = 0; i < chipWidths.length; i += 1) {
      const cw = Math.min(chipWidths[i], availW);
      if (rowW === 0) {
        rowW = cw;
      } else if (rowW + 4 + cw <= availW) {
        rowW += 4 + cw;
      } else {
        rows += 1;
        rowW = cw;
      }
    }
    h += 22 + rows * 22;
  }
  if (Array.isArray(outcome.openItems) && outcome.openItems.length > 0) {
    h += 22;
    for (const oi of outcome.openItems.slice(0, 4)) {
      const text = (oi && (oi.text || oi.title)) || '';
      h += Math.max(1, estimateWrappedLines(text, itemUnits, 5)) * 20 + 4;
    }
  }
  return Math.max(88, Math.round(h + 12));
}

function buildBlockItems(blk, cardById, detailMode, expandedClusters, forceExpandIds) {
  const ids = (blk.stepIds || []).filter((id) => cardById[id]);
  const mainCards = [];
  const branchesByParent = new Map();
  const blockMainIds = new Set();

  for (const id of ids) {
    const c = cardById[id];
    if (!c.isBranch) {
      mainCards.push(c);
      blockMainIds.add(c.id);
    }
  }

  const orphanBranches = [];
  for (const id of ids) {
    const c = cardById[id];
    if (!c.isBranch) continue;
    if (c.parentId && blockMainIds.has(c.parentId)) {
      if (!branchesByParent.has(c.parentId)) branchesByParent.set(c.parentId, []);
      branchesByParent.get(c.parentId).push(c);
    } else {
      orphanBranches.push(c);
    }
  }

  const items = [];
  const isSpineMode = detailMode === 'spine';
  const hiddenToPillId = new Map();
  const dockedBranchIds = new Set();

  let routineRun = [];
  const flushRoutineRun = () => {
    if (routineRun.length === 0) return;
    const pillId = `fold-${blk.id}-${routineRun[0].id}`;
    if (isSpineMode && !expandedClusters.has(pillId)) {
      const hiddenIds = routineRun.map((r) => r.id);
      for (const hid of hiddenIds) hiddenToPillId.set(hid, pillId);
      items.push({
        itemKind: 'fold-pill',
        id: pillId,
        blockId: blk.id,
        hiddenCardIds: hiddenIds,
        count: hiddenIds.length,
        titles: routineRun.slice(0, 3).map((r) => r.title),
        h: 28
      });
    } else {
      for (const r of routineRun) {
        items.push({
          itemKind: 'card',
          card: r,
          isCompact: true,
          h: estimateCardHeight(r, { compactRoutine: true })
        });
        const brs = branchesByParent.get(r.id) || [];
        if (brs.length > 0) appendBranchDock(r.id, brs);
      }
    }
    routineRun = [];
  };

  const appendBranchDock = (parentId, brs) => {
    const clusterId = `br-${parentId}`;
    const hasUrgent = brs.some(isBranchUrgent);
    const hasForceMatch = brs.some((b) => forceExpandIds.has(b.id));
    const expanded = expandedClusters.has(clusterId) || hasUrgent || hasForceMatch;
    for (const b of brs) dockedBranchIds.add(b.id);
    if (!expanded) {
      items.push({
        itemKind: 'branch-cluster',
        id: clusterId,
        parentNodeId: parentId,
        blockId: blk.id,
        branches: brs,
        count: brs.length,
        activeCount: brs.filter((b) => b.effectiveStatus === 'DOING').length,
        errorCount: brs.filter((b) => b.effectiveStatus === 'ERRORED' || b.effectiveStatus === 'NEEDOK').length,
        doneCount: brs.filter((b) => b.effectiveStatus === 'DONE').length,
        expanded: false,
        h: 30
      });
    } else {
      items.push({
        itemKind: 'branch-cluster',
        id: clusterId,
        parentNodeId: parentId,
        blockId: blk.id,
        branches: brs,
        count: brs.length,
        activeCount: brs.filter((b) => b.effectiveStatus === 'DOING').length,
        errorCount: brs.filter((b) => b.effectiveStatus === 'ERRORED' || b.effectiveStatus === 'NEEDOK').length,
        doneCount: brs.filter((b) => b.effectiveStatus === 'DONE').length,
        expanded: true,
        h: 22
      });
      for (const b of brs) {
        items.push({
          itemKind: 'branch-card',
          parentNodeId: parentId,
          clusterId,
          card: b,
          h: estimateCardHeight(b, { miniBranch: true })
        });
      }
    }
  };

  for (const m of mainCards) {
    const brs = branchesByParent.get(m.id) || [];
    const hasImportantBranch = brs.some((b) => isBranchUrgent(b) || forceExpandIds.has(b.id));
    const isFoldableRoutine =
      isSpineMode &&
      m.salience === 'routine' &&
      !forceExpandIds.has(m.id) &&
      !hasImportantBranch;
    if (isFoldableRoutine) {
      routineRun.push(m);
      continue;
    }
    flushRoutineRun();
    const compact = m.salience === 'routine';
    items.push({
      itemKind: 'card',
      card: m,
      isCompact: compact,
      h: estimateCardHeight(m, { compactRoutine: compact })
    });
    if (brs.length > 0) appendBranchDock(m.id, brs);
  }
  flushRoutineRun();

  for (const ob of orphanBranches) {
    items.push({
      itemKind: 'card',
      card: ob,
      isCompact: false,
      h: estimateCardHeight(ob)
    });
  }

  return { items, hiddenToPillId, dockedBranchIds };
}

function itemCardIds(item) {
  if (!item) return [];
  if (item.itemKind === 'fold-pill') return item.hiddenCardIds || [];
  if (item.itemKind === 'card' && item.card && item.card.id) return [item.card.id];
  return [];
}

function hasLabeledLinkBetweenItems(a, b, labeledEdgePairs) {
  if (!labeledEdgePairs || labeledEdgePairs.size === 0) return false;
  const idsA = itemCardIds(a);
  const idsB = itemCardIds(b);
  for (let i = 0; i < idsA.length; i += 1) {
    for (let j = 0; j < idsB.length; j += 1) {
      if (labeledEdgePairs.has(`${idsA[i]}->${idsB[j]}`)) return true;
    }
  }
  return false;
}

/**
 * Compute pixel-locked block & card rects plus SVG edge paths for `vertical` or `spatial` layout.
 * Supports Heptabase collapsible Sections (`collapsedBlockIds`), `'spine' | 'full'` detail mode,
 * dynamic labeled edge clearance, per-block right-gutter skip-edge routing, branch clusters, and Outcome card.
 */
export function computeBoardLayout(boardVm, opts = {}) {
  const vw = Number(opts && opts.viewportW) || 380;
  const vh = Number(opts && opts.viewportH) || 0;
  const isGlobal = Boolean(boardVm && boardVm.boardKind === 'global');
  const requested = opts && opts.mode;
  const mode =
    requested === 'vertical' || requested === 'spatial'
      ? requested
      : vw >= SPATIAL_BREAKPOINT_W
        ? 'spatial'
        : 'vertical';
  const detailMode = opts && opts.detailMode === 'spine' ? 'spine' : 'full';
  const expandedClusters = toIdSet(opts && opts.expandedClusters);
  const collapsedBlockIds = toIdSet(opts && opts.collapsedBlockIds);
  const forceExpandIds = toIdSet(opts && opts.forceExpandCardIds);
  const includeOutcome = Boolean(opts && opts.includeOutcome);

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
      detailMode,
      cols: 1,
      width: BLOCK_W + OUTER_PAD * 2,
      height: 160,
      contentBounds: { x: OUTER_PAD, y: OUTER_PAD, width: BLOCK_W, height: 112 },
      blocks: [],
      blockMap: {},
      cards: [],
      cardMap: {},
      edges: [],
      foldPills: [],
      branchClusters: [],
      outcomeRect: null,
      activeBlockId: null,
      activeBlockRect: null,
      activeCardId: null,
      activeCardRect: null
    };
  }

  const labeledEdgePairs = new Set();
  for (const e of vmEdges) {
    if (e && e.isSemantic && e.label && e.fromNodeId && e.toNodeId) {
      labeledEdgePairs.add(`${e.fromNodeId}->${e.toNodeId}`);
      labeledEdgePairs.add(`${e.toNodeId}->${e.fromNodeId}`);
    }
  }

  const layoutBlocks = [];
  const blockRectMap = {};
  const layoutCards = [];
  const foldPills = [];
  const branchClusters = [];
  const cardMap = {};
  const pillMap = {};
  const hiddenToPillId = new Map();
  const hiddenToCollapsedBlockId = new Map();
  const dockedBranchIds = new Set();
  const blockItemOrder = {};
  const mainOrderIds = [];
  const mainOrderIndex = {};

  const blockPlans = vmBlocks.map((blk) => {
    const padTop = estimateBlockPadTop(blk, isGlobal);
    const hasForcedMatch = (blk.stepIds || []).some((sid) => forceExpandIds.has(sid));
    const isCollapsed = collapsedBlockIds.has(blk.id) && !hasForcedMatch;
    if (isCollapsed) {
      for (const sid of blk.stepIds || []) hiddenToCollapsedBlockId.set(sid, blk.id);
      return {
        blk,
        isCollapsed: true,
        padTop,
        items: [],
        gapAfter: [],
        height: Math.max(blk.summary ? COLLAPSED_BLOCK_H_SUMMARY : COLLAPSED_BLOCK_H_BASE, padTop + 26)
      };
    }
    const plan = buildBlockItems(blk, cardById, detailMode, expandedClusters, forceExpandIds);
    for (const [hid, pid] of plan.hiddenToPillId.entries()) hiddenToPillId.set(hid, pid);
    for (const bid of plan.dockedBranchIds) dockedBranchIds.add(bid);
    let innerH = 0;
    const gapAfter = [];
    for (let i = 0; i < plan.items.length; i += 1) {
      innerH += plan.items[i].h;
      if (i < plan.items.length - 1) {
        const cur = plan.items[i];
        const next = plan.items[i + 1];
        const isDockTight =
          next.itemKind === 'branch-cluster' ||
          (cur.itemKind === 'branch-cluster' && next.itemKind === 'branch-card') ||
          (cur.itemKind === 'branch-card' && next.itemKind === 'branch-card');
        const nextCompacted = next.itemKind === 'card' && next.card && next.card.afterCompaction;
        const baseGap = isDockTight
          ? 6
          : hasLabeledLinkBetweenItems(cur, next, labeledEdgePairs)
            ? LABELED_CARD_GAP_Y
            : CARD_GAP_Y;
        const gap = nextCompacted ? Math.max(baseGap, 30) : baseGap;
        gapAfter.push(gap);
        innerH += gap;
      } else {
        gapAfter.push(0);
      }
    }
    return {
      blk,
      isCollapsed: false,
      padTop,
      items: plan.items,
      gapAfter,
      height: padTop + Math.max(40, innerH) + BLOCK_PAD_BOTTOM
    };
  });

  const compactionDividers = [];
  const placeBlockItems = (bp, bx, by, blockIdx = 0) => {
    const blkRect = {
      ...bp.blk,
      isCollapsed: Boolean(bp.isCollapsed),
      x: bx,
      y: by,
      w: BLOCK_W,
      h: bp.height
    };
    layoutBlocks.push(blkRect);
    blockRectMap[blkRect.id] = blkRect;
    blockItemOrder[blkRect.id] = [];
    if (bp.isCollapsed) {
      mainOrderIndex[blkRect.id] = mainOrderIds.length;
      mainOrderIds.push(blkRect.id);
      return;
    }

    let curY = by + bp.padTop;
    const baseCardX = bx + BLOCK_PAD_X;
    for (let i = 0; i < bp.items.length; i += 1) {
      const it = bp.items[i];
      if (it.itemKind === 'fold-pill') {
        const pill = {
          id: it.id,
          kind: 'fold-pill',
          blockId: it.blockId,
          hiddenCardIds: it.hiddenCardIds,
          count: it.count,
          titles: it.titles,
          x: baseCardX,
          y: curY,
          w: CARD_W,
          h: it.h
        };
        foldPills.push(pill);
        pillMap[pill.id] = pill;
        blockItemOrder[blkRect.id].push(pill.id);
        mainOrderIndex[pill.id] = mainOrderIds.length;
        mainOrderIds.push(pill.id);
      } else if (it.itemKind === 'branch-cluster') {
        const pRect = cardMap[it.parentNodeId];
        const cx = baseCardX + 14;
        const cw = CARD_W - 14;
        const connectorPath = pRect
          ? `M${(baseCardX + 6).toFixed(1)} ${(pRect.y + pRect.h).toFixed(1)}L${(baseCardX + 6).toFixed(1)} ${(curY + it.h / 2).toFixed(1)}L${cx.toFixed(1)} ${(curY + it.h / 2).toFixed(1)}`
          : '';
        branchClusters.push({
          id: it.id,
          kind: 'branch-cluster',
          parentNodeId: it.parentNodeId,
          blockId: it.blockId,
          branches: it.branches,
          count: it.count,
          activeCount: it.activeCount,
          errorCount: it.errorCount,
          doneCount: it.doneCount,
          expanded: it.expanded,
          x: cx,
          y: curY,
          w: cw,
          h: it.h,
          connectorPath
        });
      } else if (it.itemKind === 'branch-card') {
        const cx = baseCardX + 14;
        const cw = CARD_W - 14;
        const rect = {
          ...it.card,
          isMiniBranch: true,
          x: cx,
          y: curY,
          w: cw,
          h: it.h,
          connectorPath: `M${(baseCardX + 6).toFixed(1)} ${(curY - 8).toFixed(1)}L${(baseCardX + 6).toFixed(1)} ${(curY + it.h / 2).toFixed(1)}L${cx.toFixed(1)} ${(curY + it.h / 2).toFixed(1)}`
        };
        layoutCards.push(rect);
        cardMap[it.card.id] = rect;
      } else {
        if (it.card && it.card.afterCompaction) {
          if (i === 0 && blockIdx > 0) {
            compactionDividers.push({
              id: `cpd-${it.card.id}`,
              blockId: blkRect.id,
              compactionIndex: Number(it.card.compactionIndex) || 1,
              x: baseCardX,
              y: by - 14,
              w: CARD_W
            });
          } else if (i > 0) {
            compactionDividers.push({
              id: `cpd-${it.card.id}`,
              blockId: blkRect.id,
              compactionIndex: Number(it.card.compactionIndex) || 1,
              x: baseCardX,
              y: curY - 15,
              w: CARD_W
            });
          }
        }
        const rect = {
          ...it.card,
          isCompact: Boolean(it.isCompact),
          x: baseCardX,
          y: curY,
          w: CARD_W,
          h: it.h
        };
        layoutCards.push(rect);
        cardMap[it.card.id] = rect;
        if (!it.card.isBranch) {
          blockItemOrder[blkRect.id].push(it.card.id);
          mainOrderIndex[it.card.id] = mainOrderIds.length;
          mainOrderIds.push(it.card.id);
        }
      }
      curY += it.h + (bp.gapAfter[i] || 0);
    }
  };

  let maxRight = OUTER_PAD + BLOCK_W;
  let maxBottom = OUTER_PAD;
  let chosenCols = 1;
  let chosenOutcomeRect = null;

  if (mode === 'vertical') {
    let curY = OUTER_PAD;
    for (let bi = 0; bi < blockPlans.length; bi += 1) {
      const bp = blockPlans[bi];
      placeBlockItems(bp, OUTER_PAD, curY, bi);
      curY += bp.height + BLOCK_GAP_Y;
      maxRight = Math.max(maxRight, OUTER_PAD + BLOCK_W);
      maxBottom = Math.max(maxBottom, curY - BLOCK_GAP_Y);
    }
    if (includeOutcome && boardVm && boardVm.outcome) {
      const outH = estimateOutcomeHeight(boardVm.outcome, BLOCK_W);
      chosenOutcomeRect = {
        x: OUTER_PAD,
        y: maxBottom + BLOCK_GAP_Y,
        w: BLOCK_W,
        h: outH
      };
      maxRight = Math.max(maxRight, chosenOutcomeRect.x + chosenOutcomeRect.w);
      maxBottom = Math.max(maxBottom, chosenOutcomeRect.y + chosenOutcomeRect.h);
    }
  } else {
    // Precompute block lookup and item order once for candidate column scoring
    const blockOfCard = new Map();
    const orderByBlock = {};
    for (const bp of blockPlans) {
      for (const sid of bp.blk.stepIds || []) blockOfCard.set(sid, bp.blk.id);
      if (bp.isCollapsed) {
        orderByBlock[bp.blk.id] = [];
        continue;
      }
      const ord = [];
      for (const it of bp.items) {
        if (it.itemKind === 'fold-pill') ord.push({ id: it.id, ids: it.hiddenCardIds || [] });
        else if (it.itemKind === 'card' && it.card && !it.card.isBranch) ord.push({ id: it.card.id, ids: [it.card.id] });
      }
      orderByBlock[bp.blk.id] = ord;
    }

    const planSpatialGrid = (cols) => {
      const colY = new Array(cols).fill(OUTER_PAD);
      const colCount = new Array(cols).fill(0);
      const assignments = [];
      for (let idx = 0; idx < blockPlans.length; idx += 1) {
        const bp = blockPlans[idx];
        let col;
        if (isGlobal && idx >= cols) {
          col = 0;
          for (let c = 1; c < cols; c += 1) {
            if (colY[c] < colY[col]) col = c;
          }
        } else {
          col = idx % cols;
        }
        const by = colCount[col] > 0 ? colY[col] + BLOCK_GAP_Y : colY[col];
        assignments.push({ bp, col, by, idx });
        colY[col] = by + bp.height;
        colCount[col] += 1;
      }

      const colSkipEdges = new Array(cols).fill(0);
      const colSkipLabeled = new Array(cols).fill(false);
      for (const a of assignments) {
        if (a.bp.isCollapsed) continue;
        const ord = orderByBlock[a.bp.blk.id] || [];
        const posOf = (nid) => ord.findIndex((entry) => entry.ids.includes(nid));
        for (const e of vmEdges) {
          if (blockOfCard.get(e.fromNodeId) !== a.bp.blk.id || blockOfCard.get(e.toNodeId) !== a.bp.blk.id) continue;
          if (e.type === 'branches_to' && dockedBranchIds.has(e.toNodeId)) continue;
          const fi = posOf(e.fromNodeId);
          const ti = posOf(e.toNodeId);
          if (fi >= 0 && ti >= 0 && fi !== ti && ti !== fi + 1) {
            colSkipEdges[a.col] += 1;
            if (e.isSemantic && e.label) colSkipLabeled[a.col] = true;
          }
        }
      }

      const colX = new Array(cols).fill(OUTER_PAD);
      for (let col = 1; col < cols; col += 1) {
        const prevSkips = colSkipEdges[col - 1];
        const gap = prevSkips > 0
          ? Math.max(BLOCK_GAP_X, (colSkipLabeled[col - 1] ? 148 : 56) + Math.min(prevSkips - 1, 3) * 16)
          : BLOCK_GAP_X;
        colX[col] = colX[col - 1] + BLOCK_W + gap;
      }

      const blocksRight = colX[cols - 1] + BLOCK_W;
      const lastColSkips = colSkipEdges[cols - 1];
      const trailingGutter = lastColSkips > 0
        ? (colSkipLabeled[cols - 1] ? 120 : 56) + Math.min(lastColSkips - 1, 3) * 16
        : 0;
      const baseW = (blocksRight - OUTER_PAD) + trailingGutter;
      const baseH = Math.max(...colY, OUTER_PAD + 66) - OUTER_PAD;

      const outcomeCands = [];
      if (includeOutcome && boardVm && boardVm.outcome) {
        // Break ties right-to-left with 8px tolerance so balanced rows place Outcome under the rightmost column.
        let shortCol = cols - 1;
        for (let c = cols - 2; c >= 0; c -= 1) {
          if (colY[c] < colY[shortCol] - 8) shortCol = c;
        }
        const colOutY = colCount[shortCol] > 0 ? colY[shortCol] + BLOCK_GAP_Y : colY[shortCol];
        const colOutH = estimateOutcomeHeight(boardVm.outcome, BLOCK_W);
        outcomeCands.push({
          rect: { x: colX[shortCol], y: colOutY, w: BLOCK_W, h: colOutH },
          cw: baseW,
          ch: Math.max(baseH, colOutY + colOutH - OUTER_PAD)
        });

        if (blockPlans.length <= cols && cols < SPATIAL_MAX_COLS) {
          const rightGap = lastColSkips > 0
            ? Math.max(BLOCK_GAP_X, (colSkipLabeled[cols - 1] ? 148 : 56) + Math.min(lastColSkips - 1, 3) * 16)
            : BLOCK_GAP_X;
          const sideX = blocksRight + rightGap;
          const sideH = estimateOutcomeHeight(boardVm.outcome, BLOCK_W);
          outcomeCands.push({
            rect: { x: sideX, y: OUTER_PAD, w: BLOCK_W, h: sideH },
            cw: Math.max(baseW, sideX + BLOCK_W - OUTER_PAD),
            ch: Math.max(baseH, sideH)
          });
        }

        const spanW = Math.min(Math.max(BLOCK_W, blocksRight - OUTER_PAD), BLOCK_W * 3 + BLOCK_GAP_X * 2);
        const botY = OUTER_PAD + baseH + BLOCK_GAP_Y;
        const botH = estimateOutcomeHeight(boardVm.outcome, spanW);
        outcomeCands.push({
          rect: { x: OUTER_PAD, y: botY, w: spanW, h: botH },
          cw: Math.max(baseW, spanW),
          ch: baseH + BLOCK_GAP_Y + botH
        });
      }

      return { cols, assignments, colX, baseW, baseH, outcomeCands };
    };

    let selectedPlan = null;
    let selectedOutcome = null;

    if (vh > 40) {
      const estSafeTop = vw > 780 ? 54 : vw > 420 ? 80 : 72;
      const estSafeBot = vw > 420 ? 58 : 48;
      const estSafeX = vw > 420 ? 16 : 12;
      const availW = Math.max(200, vw - estSafeX * 2);
      const availH = Math.max(160, vh - estSafeTop - estSafeBot);
      const minCols = blockPlans.length >= 2 ? 2 : 1;
      const maxCols = Math.min(
        blockPlans.length,
        Math.max(SPATIAL_COLS, Math.min(SPATIAL_MAX_COLS, Math.floor((availW + BLOCK_GAP_X) / (BLOCK_W * 0.55))))
      );
      let bestScore = -Infinity;
      for (let cols = minCols; cols <= Math.max(minCols, maxCols); cols += 1) {
        const plan = planSpatialGrid(cols);
        const cands = plan.outcomeCands.length > 0
          ? plan.outcomeCands
          : [{ rect: null, cw: plan.baseW, ch: plan.baseH }];
        for (const cand of cands) {
          const rawZ = Math.min(availW / Math.max(1, cand.cw), availH / Math.max(1, cand.ch));
          const z = clamp(rawZ, 0.45, 1.25);
          const covW = Math.min(1, (cand.cw * z) / availW);
          const covH = Math.min(1, (cand.ch * z) / availH);
          const areaFill = covW * covH;
          const overflow = Math.max(1, (cand.cw * z) / availW) * Math.max(1, (cand.ch * z) / availH);
          const lodBonus = z >= 0.68 ? 0.06 : 0;
          const score = z * 0.65 + areaFill * 0.45 + lodBonus - (overflow - 1) * 0.6;
          if (score > bestScore) {
            bestScore = score;
            selectedPlan = plan;
            selectedOutcome = cand.rect;
          }
        }
      }
    } else {
      const legacyCols = Math.min(SPATIAL_COLS, Math.max(1, blockPlans.length));
      selectedPlan = planSpatialGrid(legacyCols);
      if (selectedPlan.outcomeCands.length > 0) {
        const colCand = selectedPlan.outcomeCands[0];
        const botCand = selectedPlan.outcomeCands[selectedPlan.outcomeCands.length - 1];
        selectedOutcome = colCand.ch <= selectedPlan.baseH ? colCand.rect : botCand.rect;
      }
    }

    chosenCols = selectedPlan.cols;
    for (const a of selectedPlan.assignments) {
      const bx = selectedPlan.colX[a.col];
      placeBlockItems(a.bp, bx, a.by, a.idx);
      maxRight = Math.max(maxRight, bx + BLOCK_W);
      maxBottom = Math.max(maxBottom, a.by + a.bp.height);
    }
    if (selectedOutcome) {
      chosenOutcomeRect = selectedOutcome;
      maxRight = Math.max(maxRight, chosenOutcomeRect.x + chosenOutcomeRect.w);
      maxBottom = Math.max(maxBottom, chosenOutcomeRect.y + chosenOutcomeRect.h);
    }
  }

  const resolveEdgeRect = (nodeId) => {
    if (cardMap[nodeId]) return { id: nodeId, rect: cardMap[nodeId], blockId: cardMap[nodeId].blockId };
    const pid = hiddenToPillId.get(nodeId);
    if (pid && pillMap[pid]) return { id: pid, rect: pillMap[pid], blockId: pillMap[pid].blockId };
    const cbid = hiddenToCollapsedBlockId.get(nodeId);
    if (cbid && blockRectMap[cbid]) return { id: cbid, rect: blockRectMap[cbid], blockId: cbid };
    return null;
  };

  // Deduplicate mapped edge pairs while letting semantic/labeled edges overwrite plain backbone edges
  const dedupedEdges = new Map();
  for (const e of vmEdges) {
    if (e.type === 'branches_to' && dockedBranchIds.has(e.toNodeId)) continue;
    const fromHit = resolveEdgeRect(e.fromNodeId);
    const toHit = resolveEdgeRect(e.toNodeId);
    if (!fromHit || !toHit || fromHit.id === toHit.id) continue;
    const pairKey = `${fromHit.id}->${toHit.id}`;
    const prev = dedupedEdges.get(pairKey);
    if (!prev) {
      dedupedEdges.set(pairKey, { e, fromHit, toHit });
    } else if ((e.isSemantic && !prev.e.isSemantic) || (e.isSemantic && e.label && !prev.e.label)) {
      dedupedEdges.set(pairKey, { e, fromHit, toHit });
    }
  }

  const laneIntervals = [];
  const blockLaneIntervals = {};
  const blockRight = OUTER_PAD + BLOCK_W;
  let maxLaneX = maxRight;
  const layoutEdges = [];
  const spatialObstacles = mode === 'spatial' ? [...layoutCards, ...foldPills, ...branchClusters] : [];

  for (const { e, fromHit, toHit } of dedupedEdges.values()) {
    const fromRect = fromHit.rect;
    const toRect = toHit.rect;
    let routed;
    const sameBlock = Boolean(fromHit.blockId && fromHit.blockId === toHit.blockId);
    if (sameBlock) {
      const order = blockItemOrder[fromHit.blockId] || [];
      const fIdx = order.indexOf(fromHit.id);
      const tIdx = order.indexOf(toHit.id);
      const isDirectInBlock = fIdx >= 0 && tIdx === fIdx + 1 && toRect.y >= fromRect.y + fromRect.h;
      if (isDirectInBlock) {
        routed = routeVerticalDirectEdge(fromRect, toRect);
      } else if (mode === 'vertical') {
        const laneIdx = allocateDetourLane(
          laneIntervals,
          fromRect.y + fromRect.h / 2,
          toRect.y + toRect.h / 2
        );
        routed = routeVerticalDetourEdge(fromRect, toRect, laneIdx, blockRight);
        maxLaneX = Math.max(maxLaneX, blockRight + LANE_OFFSET_BASE + laneIdx * LANE_STEP + 18);
      } else {
        const bid = fromHit.blockId;
        if (!blockLaneIntervals[bid]) blockLaneIntervals[bid] = [];
        const blkRect = blockRectMap[bid];
        const laneIdx = allocateDetourLane(
          blockLaneIntervals[bid],
          fromRect.y + fromRect.h / 2,
          toRect.y + toRect.h / 2
        );
        const laneOpts = { base: 20, step: 16 };
        const rightEdge = blkRect ? blkRect.x + blkRect.w : Math.max(fromRect.x + fromRect.w, toRect.x + toRect.w);
        routed = routeVerticalDetourEdge(fromRect, toRect, laneIdx, rightEdge, laneOpts);
        maxLaneX = Math.max(maxLaneX, rightEdge + laneOpts.base + laneIdx * laneOpts.step + 18);
      }
    } else if (mode === 'vertical') {
      const fromIdx = mainOrderIndex[fromHit.id];
      const toIdx = mainOrderIndex[toHit.id];
      const isDirectSpineForward =
        Number.isInteger(fromIdx) &&
        Number.isInteger(toIdx) &&
        toIdx === fromIdx + 1 &&
        toRect.y >= fromRect.y + fromRect.h;
      if (isDirectSpineForward) {
        routed = routeVerticalDirectEdge(fromRect, toRect);
      } else {
        const laneIdx = allocateDetourLane(
          laneIntervals,
          fromRect.y + fromRect.h / 2,
          toRect.y + toRect.h / 2
        );
        routed = routeVerticalDetourEdge(fromRect, toRect, laneIdx, blockRight);
        maxLaneX = Math.max(maxLaneX, blockRight + LANE_OFFSET_BASE + laneIdx * LANE_STEP + 18);
      }
    } else {
      routed = routeSpatialEdge(fromRect, toRect, spatialObstacles);
    }

    if (routed && routed.lane >= 0 && e.isSemantic && e.label) {
      maxLaneX = Math.max(maxLaneX, routed.labelPos.x + estimateDetourLabelWidth(e.label) + 6);
    }

    layoutEdges.push({
      ...e,
      fromNodeId: fromHit.id,
      toNodeId: toHit.id,
      ...routed
    });
  }

  const outcomeRect = chosenOutcomeRect;

  let cbMinX = Infinity;
  let cbMinY = Infinity;
  let cbMaxX = -Infinity;
  let cbMaxY = -Infinity;
  for (const b of layoutBlocks) {
    if (b.x < cbMinX) cbMinX = b.x;
    if (b.y < cbMinY) cbMinY = b.y;
    if (b.x + b.w > cbMaxX) cbMaxX = b.x + b.w;
    if (b.y + b.h > cbMaxY) cbMaxY = b.y + b.h;
  }
  if (outcomeRect) {
    if (outcomeRect.x < cbMinX) cbMinX = outcomeRect.x;
    if (outcomeRect.y < cbMinY) cbMinY = outcomeRect.y;
    if (outcomeRect.x + outcomeRect.w > cbMaxX) cbMaxX = outcomeRect.x + outcomeRect.w;
    if (outcomeRect.y + outcomeRect.h > cbMaxY) cbMaxY = outcomeRect.y + outcomeRect.h;
  }
  for (const le of layoutEdges) {
    if (le.lane >= 0 && le.labelPos) {
      const edgeX = le.isSemantic && le.label
        ? le.labelPos.x + estimateDetourLabelWidth(le.label) + 6
        : le.labelPos.x + 12;
      if (edgeX > cbMaxX) cbMaxX = edgeX;
    }
  }
  const contentBounds = Number.isFinite(cbMinX)
    ? {
        x: Math.floor(cbMinX),
        y: Math.floor(cbMinY),
        width: Math.max(1, Math.ceil(cbMaxX - cbMinX)),
        height: Math.max(1, Math.ceil(cbMaxY - cbMinY))
      }
    : { x: OUTER_PAD, y: OUTER_PAD, width: BLOCK_W, height: 112 };

  const activeBlockId = (boardVm && boardVm.activeBlockId) || (layoutBlocks.length > 0 ? layoutBlocks[layoutBlocks.length - 1].id : null);
  const activeBlockRect = layoutBlocks.find((b) => b.id === activeBlockId) || layoutBlocks[layoutBlocks.length - 1] || null;
  const activeCardId = (boardVm && boardVm.activeCardId) || null;
  const activeCardRect = activeCardId && cardMap[activeCardId] ? cardMap[activeCardId] : null;

  return {
    mode,
    detailMode,
    cols: chosenCols,
    width: Math.ceil(Math.max(maxRight, maxLaneX) + OUTER_PAD),
    height: Math.ceil(maxBottom + OUTER_PAD),
    contentBounds,
    blocks: layoutBlocks,
    blockMap: blockRectMap,
    cards: layoutCards,
    cardMap,
    edges: layoutEdges,
    foldPills,
    branchClusters,
    compactionDividers,
    outcomeRect,
    activeBlockId,
    activeBlockRect,
    activeCardId,
    activeCardRect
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

function getExportLabels(zh) {
  const shared =
    typeof globalThis !== 'undefined' &&
    globalThis.__OUTLINE_I18N__ &&
    typeof globalThis.__OUTLINE_I18N__.createI18n === 'function'
      ? globalThis.__OUTLINE_I18N__.createI18n(zh ? 'zh' : 'en')
      : null;
  if (shared) {
    return {
      mermaidEmpty: shared.mdMermaidEmpty,
      stageDefault: shared.boardStageDefault,
      stageFallback: shared.boardStageFallback,
      phaseLabel: shared.phaseLabel,
      keySteps: shared.mdKeySteps,
      supersededTag: shared.mdSupersededTag,
      whyShort: shared.boardWhyShort,
      files: shared.mdFiles,
      openItems: shared.mdOpenItems,
      outcomeTitle: shared.mdOutcomeTitle,
      keyPivots: shared.mdKeyPivots,
      finalDecisions: shared.mdFinalDecisions,
      deliverables: shared.mdDeliverables,
      refs: shared.mdRefs,
      modifiedFiles: shared.mdModifiedFiles,
      verification: shared.mdVerification,
      stale: shared.stale,
      openSection: shared.mdOpenSection
    };
  }
  const fallbackZh = { explore: '探索', hypothesize: '假设', pivot: '转向', build: '实现', verify: '验证', decide: '定论' };
  const fallbackEn = { explore: 'Explore', hypothesize: 'Hypothesize', pivot: 'Pivot', build: 'Build', verify: 'Verify', decide: 'Decide' };
  return {
    mermaidEmpty: zh ? '暂无思维链节点' : 'No thought-chain nodes yet',
    stageDefault: zh ? '阶段' : 'Stage',
    stageFallback: (n) => (zh ? `阶段 ${n}` : `Stage ${n}`),
    phaseLabel: (key) => (zh ? fallbackZh[String(key || '')] : fallbackEn[String(key || '')]) || String(key || ''),
    keySteps: zh ? '关键推进' : 'Key Steps',
    supersededTag: zh ? '[已转向]' : '[Revised]',
    whyShort: zh ? '理由' : 'Why',
    files: zh ? '涉及文件' : 'Files',
    openItems: zh ? '待办 / 未决' : 'Open Items',
    outcomeTitle: zh ? '会话成果总账' : 'Session Outcome',
    keyPivots: zh ? '关键转向' : 'Key Pivots',
    finalDecisions: zh ? '最终定论' : 'Final Decisions',
    deliverables: zh ? '实质产出' : 'Deliverables',
    refs: zh ? '关联交付' : 'Refs',
    modifiedFiles: (n) => (zh ? `改动文件 (${n})` : `Modified files (${n})`),
    verification: zh ? '验证状态' : 'Verification',
    stale: zh ? '待复验' : 'stale',
    openSection: zh ? '未尽事项' : 'Open Items'
  };
}

function resolveBlockTitle(blk, idx, exp) {
  const raw = blk && blk.title ? String(blk.title).trim() : '';
  if (raw) return raw;
  const n = blk && blk.fallbackStageIndex > 0 ? blk.fallbackStageIndex : idx > 0 ? idx : 0;
  return n > 0 ? exp.stageFallback(n) : exp.stageDefault;
}

/**
 * Export a read-only board view model to valid Mermaid flowchart syntax.
 */
export function boardToMermaid(boardVm, lang = 'zh') {
  const zh = lang !== 'en';
  const exp = getExportLabels(zh);
  if (!boardVm || !Array.isArray(boardVm.cards) || boardVm.cards.length === 0) {
    return `flowchart TD\n  empty["${exp.mermaidEmpty}"]`;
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
    const baseTitle = resolveBlockTitle(blk, bIdx + 1, exp);
    const subLabel = escapeMermaidLabel(blk.turnRange ? `${baseTitle} ${blk.turnRange}` : baseTitle);
    lines.push(`  subgraph B${bIdx + 1}["${subLabel || exp.stageFallback(bIdx + 1)}"]`);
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

/**
 * Format a single phase block into a concise Markdown handoff card for PRs, notes, or follow-up threads.
 */
export function blockToHandoffMarkdown(boardVm, blockId, lang = 'zh') {
  const zh = lang !== 'en';
  const exp = getExportLabels(zh);
  const blocks = (boardVm && Array.isArray(boardVm.blocks) && boardVm.blocks) || [];
  const cards = (boardVm && Array.isArray(boardVm.cards) && boardVm.cards) || [];
  const blkIdx = blocks.findIndex((b) => b && b.id === blockId);
  const blk = blkIdx >= 0 ? blocks[blkIdx] : null;
  if (!blk) return '';
  const cardById = new Map(cards.map((c) => [c.id, c]));
  const stepCards = (blk.stepIds || []).map((id) => cardById.get(id)).filter(Boolean);
  const phaseLbl = blk.phase ? exp.phaseLabel(blk.phase) : '';
  const blockTitle = resolveBlockTitle(blk, blkIdx + 1, exp);

  const lines = [];
  lines.push(`## ${phaseLbl ? `[${phaseLbl}] ` : ''}${blockTitle}${blk.turnRange ? ` (${blk.turnRange})` : ''}`);
  if (blk.summary) lines.push('', blk.summary);

  const keySteps = stepCards.filter((c) => !c.isBranch);
  if (keySteps.length > 0) {
    lines.push('', `### ${exp.keySteps}`);
    for (const c of keySteps) {
      const prefix = c.turn > 0 ? `#${c.turn} ` : '';
      const statusMark = c.isSuperseded ? ` ${exp.supersededTag}` : c.verifiedByCommand && !c.isStale ? ' [✓]' : '';
      const body = c.conclusion ? ` — ${c.conclusion}` : '';
      lines.push(`- **${prefix}${c.title}**${statusMark}${body}`);
      if (c.why) lines.push(`  - ${exp.whyShort}: ${c.why}`);
    }
  }

  const fileSet = new Set();
  const openSet = new Set();
  for (const c of stepCards) {
    for (const f of c.touchedFiles || []) fileSet.add(f);
    for (const o of c.openItems || []) openSet.add(o);
  }
  if (fileSet.size > 0) {
    lines.push('', `### ${exp.files}`, Array.from(fileSet).slice(0, 12).map((f) => `- \`${f}\``).join('\n'));
  }
  if (openSet.size > 0) {
    lines.push('', `### ${exp.openItems}`, Array.from(openSet).slice(0, 6).map((o) => `- [ ] ${o}`).join('\n'));
  }
  return lines.join('\n').trim();
}

/**
 * Format the entire session's Thought-Chain Outcome Ledger into Markdown.
 */
export function sessionOutcomeToMarkdown(boardVm, sessionTitle = '', lang = 'zh') {
  const zh = lang !== 'en';
  const exp = getExportLabels(zh);
  const title = String(sessionTitle || exp.outcomeTitle).trim();
  const outcome = boardVm && boardVm.outcome;
  const lines = [`# ${title}`];
  const goalText = String((boardVm && boardVm.goal) || (outcome && outcome.goal) || '').trim();
  if (goalText) lines.push('', `## ${zh ? '核心目标' : 'Original Goal'}`, '', goalText);
  if (boardVm && boardVm.summary) lines.push('', boardVm.summary);

  if (boardVm && Array.isArray(boardVm.pivots) && boardVm.pivots.length > 0) {
    lines.push('', `## ${exp.keyPivots}`);
    for (const p of boardVm.pivots) {
      const arrow = p.from && p.to ? `${p.from} → ${p.to}` : p.to || p.from;
      lines.push(`- **${arrow}**${p.reason ? ` — ${p.reason}` : ''}`);
    }
  }

  if (outcome && Array.isArray(outcome.decisions) && outcome.decisions.length > 0) {
    lines.push('', `## ${exp.finalDecisions}`);
    for (const d of outcome.decisions) {
      lines.push(`- **${d.turn > 0 ? `#${d.turn} ` : ''}${d.title}**${d.conclusion ? ` — ${d.conclusion}` : ''}`);
    }
  }

  if (outcome && (outcome.deliverableRefs.length > 0 || outcome.artifacts.length > 0 || outcome.files.length > 0)) {
    lines.push('', `## ${exp.deliverables}`);
    if (outcome.deliverableRefs.length > 0) {
      lines.push(`- ${exp.refs}: ${outcome.deliverableRefs.join(', ')}`);
    }
    for (const a of outcome.artifacts || []) {
      lines.push(`- [${a.kind}] ${a.label}${a.path ? ` (\`${a.path}\`)` : ''}`);
    }
    if (outcome.files.length > 0) {
      lines.push(`- ${exp.modifiedFiles(outcome.totalFilesCount)}: ${outcome.files.map((f) => `\`${f}\``).join(', ')}`);
    }
    if (outcome.verifiedCount > 0 || outcome.staleCount > 0) {
      lines.push(`- ${exp.verification}: ${outcome.verifiedCount} ✓${outcome.staleCount > 0 ? ` · ${outcome.staleCount} ${exp.stale}` : ''}`);
    }
  }

  if (outcome && Array.isArray(outcome.openItems) && outcome.openItems.length > 0) {
    lines.push('', `## ${exp.openSection}`);
    for (const o of outcome.openItems) {
      lines.push(`- [ ] ${o.turn > 0 ? `#${o.turn} ` : ''}${o.text}`);
    }
  }

  return lines.join('\n').trim();
}

function classifyCardTone(card) {
  if (!card || typeof card !== 'object') return 'neutral';
  const st = String(card.effectiveStatus || card.status || '').toUpperCase();
  if (card.isStale || st === 'ERRORED' || st === 'NEEDOK' || st === 'TOREVIEW') return 'attention';
  if (st === 'DOING') return 'active';
  if (st === 'DONE' || (card.verifiedByCommand && !card.isStale)) return 'ok';
  if (card.stepKind === 'pivot') return 'pivot';
  return 'neutral';
}

/**
 * Compute full upstream & downstream lineage graph from `targetId` (cycle-safe BFS).
 * Used to keep resting edges quiet and illuminate the complete origin-to-outcome path on selection/hover.
 */
export function computeLineageGraph(edges, targetId) {
  const tid = targetId ? String(targetId) : '';
  const upstreamNodes = new Set();
  const downstreamNodes = new Set();
  const lineageNodes = new Set();
  const upstreamEdgeIds = new Set();
  const downstreamEdgeIds = new Set();
  const activeEdgeIds = new Set();
  if (!tid || !Array.isArray(edges) || edges.length === 0) {
    return { targetId: tid, upstreamNodes, downstreamNodes, lineageNodes, upstreamEdgeIds, downstreamEdgeIds, activeEdgeIds };
  }

  const incoming = new Map();
  const outgoing = new Map();
  for (let i = 0; i < edges.length; i += 1) {
    const e = edges[i];
    if (!e || !e.fromNodeId || !e.toNodeId) continue;
    if (!outgoing.has(e.fromNodeId)) outgoing.set(e.fromNodeId, []);
    outgoing.get(e.fromNodeId).push(e);
    if (!incoming.has(e.toNodeId)) incoming.set(e.toNodeId, []);
    incoming.get(e.toNodeId).push(e);
  }

  lineageNodes.add(tid);

  const upVisited = new Set([tid]);
  const upQueue = [tid];
  while (upQueue.length > 0) {
    const cur = upQueue.shift();
    const list = incoming.get(cur) || [];
    for (let i = 0; i < list.length; i += 1) {
      const e = list[i];
      if (e.id) {
        upstreamEdgeIds.add(e.id);
        activeEdgeIds.add(e.id);
      }
      const prev = e.fromNodeId;
      if (!upVisited.has(prev)) {
        upVisited.add(prev);
        upstreamNodes.add(prev);
        lineageNodes.add(prev);
        upQueue.push(prev);
      }
    }
  }

  const downVisited = new Set([tid]);
  const downQueue = [tid];
  while (downQueue.length > 0) {
    const cur = downQueue.shift();
    const list = outgoing.get(cur) || [];
    for (let i = 0; i < list.length; i += 1) {
      const e = list[i];
      if (e.id) {
        downstreamEdgeIds.add(e.id);
        activeEdgeIds.add(e.id);
      }
      const next = e.toNodeId;
      if (!downVisited.has(next)) {
        downVisited.add(next);
        downstreamNodes.add(next);
        lineageNodes.add(next);
        downQueue.push(next);
      }
    }
  }

  return { targetId: tid, upstreamNodes, downstreamNodes, lineageNodes, upstreamEdgeIds, downstreamEdgeIds, activeEdgeIds };
}

/**
 * Build ordered navigable tick items matching visual block order for the bottom filmstrip scrubber.
 */
export function buildScrubberTicks(layout, boardVm) {
  const vmCards = boardVm && Array.isArray(boardVm.cards) ? boardVm.cards : [];
  const vmCardById = new Map();
  for (let i = 0; i < vmCards.length; i += 1) {
    if (vmCards[i] && vmCards[i].id) vmCardById.set(vmCards[i].id, vmCards[i]);
  }
  const layBlocks = layout && Array.isArray(layout.blocks) ? layout.blocks : [];
  const layCards = layout && Array.isArray(layout.cards) ? layout.cards : [];
  const ordered = [];
  const seen = new Set();

  for (let i = 0; i < layBlocks.length; i += 1) {
    const blk = layBlocks[i];
    if (!blk) continue;
    if (!blk.isCollapsed) {
      const inBlock = layCards.filter((c) => c && c.blockId === blk.id);
      const primary = inBlock.filter((c) => !c.isMiniBranch);
      const picked = (primary.length > 0 ? primary : inBlock)
        .slice()
        .sort((a, b) => (a.y - b.y) || (a.x - b.x));
      for (let j = 0; j < picked.length; j += 1) {
        const c = picked[j];
        if (!seen.has(c.id)) {
          seen.add(c.id);
          ordered.push({ card: c, block: blk });
        }
      }
    } else {
      const stepCards = (blk.stepIds || []).map((id) => vmCardById.get(id)).filter(Boolean);
      const lead =
        stepCards.find((c) => classifyCardTone(c) === 'attention') ||
        stepCards.find((c) => classifyCardTone(c) === 'active') ||
        stepCards[0];
      if (lead && !seen.has(lead.id)) {
        seen.add(lead.id);
        ordered.push({ card: lead, block: blk });
      }
    }
  }

  if (ordered.length === 0 && layCards.length > 0) {
    const sorted = layCards.slice().sort((a, b) => (a.y - b.y) || (a.x - b.x));
    for (let i = 0; i < sorted.length; i += 1) {
      const c = sorted[i];
      if (!seen.has(c.id)) {
        seen.add(c.id);
        ordered.push({ card: c, block: layBlocks.find((b) => b && b.id === c.blockId) || null });
      }
    }
  }

  return ordered.map(({ card, block }, index) => ({
    index,
    cardId: String(card.id),
    blockId: String((block && block.id) || card.blockId || ''),
    blockTitle: String((block && block.title) || ''),
    blockColorKey: String((block && block.colorKey) || 'gray'),
    turn: Number(card.turn) || 0,
    title: String(card.title || ''),
    conclusion: String(card.conclusion || ''),
    why: String(card.why || ''),
    effectiveStatus: String(card.effectiveStatus || card.status || 'TODO').toUpperCase(),
    stepKind: String(card.stepKind || ''),
    isGoal: card.stepKind === 'goal',
    stepColorKey: String(card.stepColorKey || 'gray'),
    isStale: Boolean(card.isStale),
    verifiedByCommand: Boolean(card.verifiedByCommand),
    touchedFilesCount: Array.isArray(card.touchedFiles) ? card.touchedFiles.length : 0,
    openItemsCount: Array.isArray(card.openItems) ? card.openItems.length : 0,
    isBranch: Boolean(card.isBranch),
    sourceSessionId: String(card.sourceSessionId || ''),
    sourceSessionTitle: String(card.sourceSessionTitle || ''),
    tone: classifyCardTone(card)
  }));
}

/**
 * Build normalized visual-thumbnail groups for the top breadcrumb switcher popover.
 */
export function buildSwitcherGroups(layout, boardVm) {
  const vmCards = boardVm && Array.isArray(boardVm.cards) ? boardVm.cards : [];
  const vmCardById = new Map();
  for (let i = 0; i < vmCards.length; i += 1) {
    if (vmCards[i] && vmCards[i].id) vmCardById.set(vmCards[i].id, vmCards[i]);
  }
  const vmBlocks = boardVm && Array.isArray(boardVm.blocks) ? boardVm.blocks : [];
  const vmBlockById = new Map();
  for (let i = 0; i < vmBlocks.length; i += 1) {
    if (vmBlocks[i] && vmBlocks[i].id) vmBlockById.set(vmBlocks[i].id, vmBlocks[i]);
  }
  const vmPivots = boardVm && Array.isArray(boardVm.pivots) ? boardVm.pivots : [];
  const pivotNodeIds = new Set();
  const pivotSessionIds = new Set();
  for (let i = 0; i < vmPivots.length; i += 1) {
    const p = vmPivots[i];
    if (!p || typeof p !== 'object') continue;
    if (p.nodeId) pivotNodeIds.add(String(p.nodeId));
    if (p.sessionId) pivotSessionIds.add(String(p.sessionId));
  }
  for (let i = 0; i < vmBlocks.length; i += 1) {
    const fps = vmBlocks[i] && Array.isArray(vmBlocks[i].flowPivots) ? vmBlocks[i].flowPivots : [];
    for (let j = 0; j < fps.length; j += 1) {
      if (fps[j] && fps[j].nodeId) pivotNodeIds.add(String(fps[j].nodeId));
    }
  }
  const layBlocks = layout && Array.isArray(layout.blocks) ? layout.blocks : [];
  const layCards = layout && Array.isArray(layout.cards) ? layout.cards : [];

  const groups = layBlocks.map((blk, index) => {
    const vmBlk = vmBlockById.get(blk.id) || blk;
    const stepCards = Array.isArray(blk.stepIds) && blk.stepIds.length > 0
      ? blk.stepIds.map((id) => vmCardById.get(id)).filter(Boolean)
      : layCards.filter((c) => c && c.blockId === blk.id);

    let doneCount = 0;
    let attentionCount = 0;
    let activeCount = 0;
    let openCount = 0;
    for (let i = 0; i < stepCards.length; i += 1) {
      const tone = classifyCardTone(stepCards[i]);
      if (tone === 'attention') attentionCount += 1;
      else if (tone === 'active') activeCount += 1;
      else if (tone === 'ok') doneCount += 1;
      else openCount += 1;
    }

    const rawTR = String(blk.turnRange || vmBlk.turnRange || '').trim();
    let turnDepth = Math.max(1, stepCards.length);
    let depthLabel = stepCards.length > 0 ? `${stepCards.length}t` : '';
    const mTurns = rawTR.match(/^(\d+)\s*t$/i);
    const mRange = rawTR.match(/^#(\d+)\s*[–-]\s*#?(\d+)$/);
    const mSingle = rawTR.match(/^#(\d+)$/);
    if (mTurns) {
      turnDepth = Math.max(1, Number(mTurns[1]));
      depthLabel = `${turnDepth}t`;
    } else if (mRange) {
      const lo = Number(mRange[1]);
      const hi = Number(mRange[2]);
      turnDepth = Math.max(stepCards.length, hi - lo + 1, 1);
      depthLabel = lo === hi ? `#${lo}` : `#${lo}–${hi}`;
    } else if (mSingle) {
      turnDepth = Math.max(stepCards.length, 1);
      depthLabel = `#${mSingle[1]}`;
    }

    const flowPivotIds = new Set();
    const blkFps = Array.isArray(vmBlk.flowPivots) ? vmBlk.flowPivots : [];
    for (let i = 0; i < blkFps.length; i += 1) {
      if (blkFps[i] && blkFps[i].nodeId) flowPivotIds.add(String(blkFps[i].nodeId));
    }
    const hasExplicitPivotCard = stepCards.some(
      (c) => c && (c.stepKind === 'pivot' || pivotNodeIds.has(String(c.id)) || flowPivotIds.has(String(c.id)))
    );
    const needsFallbackPivot =
      !hasExplicitPivotCard &&
      ((blk.sourceSessionId && pivotSessionIds.has(String(blk.sourceSessionId))) || flowPivotIds.size > 0);
    const fallbackPivotCard = needsFallbackPivot
      ? stepCards.find((c) => c && c.why) || stepCards[stepCards.length - 1] || null
      : null;

    const rawBeats = stepCards.map((c) => {
      const tone = classifyCardTone(c);
      const cid = String(c.id || '');
      const isPivot = c.stepKind === 'pivot' || pivotNodeIds.has(cid) || flowPivotIds.has(cid) || c === fallbackPivotCard;
      const isBlocker = tone === 'attention' || c.stepKind === 'blocker';
      const isGoal = c.stepKind === 'goal';
      const isDecision =
        c.stepKind === 'decision' ||
        (Array.isArray(c.decisionChoices) && c.decisionChoices.some((dc) => dc && dc.chosen));
      const isQuestion = c.stepKind === 'question' || c.stepKind === 'hypothesis' || (Boolean(c.question) && !c.conclusion);
      const kind = isBlocker ? 'blocker' : isPivot ? 'pivot' : isGoal ? 'goal' : isDecision ? 'decision' : isQuestion ? 'question' : 'dot';
      const branch = Boolean(c.isBranch || (Array.isArray(c.subagents) && c.subagents.length > 0));
      return {
        cardId: cid,
        turn: Number(c.turn) || 0,
        title: String(c.title || '').trim().slice(0, 64),
        kind,
        tone,
        branch
      };
    });

    let sampledBeats = rawBeats;
    if (rawBeats.length > 7) {
      const score = (b) => {
        if (b.kind === 'goal') return 5;
        if (b.kind === 'pivot') return 4;
        if (b.kind === 'blocker') return 3;
        if (b.kind === 'decision') return 2;
        if (b.branch) return 2;
        if (b.tone === 'active') return 1;
        return 0;
      };
      const midIdx = [];
      for (let i = 1; i < rawBeats.length - 1; i += 1) midIdx.push(i);
      midIdx.sort((a, b) => score(rawBeats[b]) - score(rawBeats[a]) || a - b);
      const picked = [0, ...midIdx.slice(0, 5), rawBeats.length - 1].sort((a, b) => a - b);
      sampledBeats = picked.map((i) => rawBeats[i]);
    }

    let baseY = 0.56;
    let pivotSeen = 0;
    const beats = sampledBeats.length > 0
      ? sampledBeats.map((b, bIdx) => {
          let y = baseY;
          if (b.kind === 'goal') {
            y = bIdx === 0 ? 0.36 : 0.26;
          } else if (b.kind === 'pivot') {
            pivotSeen += 1;
            y = pivotSeen % 2 === 1 ? 0.26 : 0.44;
            baseY = pivotSeen % 2 === 1 ? 0.34 : 0.48;
          } else if (b.kind === 'blocker') {
            y = Math.min(0.7, baseY + 0.14);
          }
          return {
            cardId: b.cardId,
            turn: b.turn,
            title: b.title,
            kind: b.kind,
            tone: b.tone,
            y: Math.round(y * 100) / 100,
            branch: b.branch
          };
        })
      : [{ cardId: '', turn: 0, title: '', kind: 'dot', tone: 'neutral', y: 0.52, branch: false }];

    const hasPivotBeat = beats.some((b) => b.kind === 'pivot');
    const statusTone = attentionCount > 0
      ? 'attention'
      : activeCount > 0 || Boolean(vmBlk.hasDoing) || vmBlk.bucket === 'active'
        ? 'active'
        : (hasPivotBeat && doneCount < stepCards.length) || blk.phase === 'pivot'
          ? 'pivot'
          : doneCount > 0 && (doneCount >= stepCards.length || vmBlk.bucket === 'settled')
            ? 'ok'
            : 'neutral';

    let miniRects = [];
    if (!blk.isCollapsed) {
      const visible = layCards.filter((c) => c && c.blockId === blk.id).slice(0, 10);
      const bw = Math.max(1, Number(blk.w) || BLOCK_W);
      const bh = Math.max(1, Number(blk.h) || 120);
      miniRects = visible.map((c) => ({
        x: clamp((Number(c.x) - Number(blk.x)) / bw, 0.04, 0.92),
        y: clamp((Number(c.y) - Number(blk.y)) / bh, 0.06, 0.9),
        w: clamp((Number(c.w) || 60) / bw, 0.16, 0.92),
        h: clamp((Number(c.h) || 24) / bh, 0.08, 0.42),
        tone: classifyCardTone(c)
      }));
    } else {
      const sample = stepCards.slice(0, 4);
      const n = Math.max(1, sample.length);
      const slotH = Math.min(0.18, 0.72 / n);
      const gap = n > 1 ? Math.min(0.06, (0.76 - slotH * n) / (n - 1)) : 0;
      const startY = Math.max(0.12, (1 - (slotH * n + gap * (n - 1))) / 2);
      miniRects = (sample.length > 0 ? sample : [{}]).map((c, j) => ({
        x: 0.08,
        y: clamp(startY + j * (slotH + gap), 0.08, 0.86),
        w: 0.84,
        h: clamp(slotH, 0.1, 0.24),
        tone: classifyCardTone(c)
      }));
    }

    const goalCard = stepCards.find((c) => c && c.stepKind === 'goal') || null;
    const groupGoal = String(vmBlk.goal || (goalCard && goalCard.title) || '').trim();
    const groupGoalCardId = String(vmBlk.goalCardId || (goalCard && goalCard.id) || '');

    return {
      blockId: String(blk.id),
      index,
      title: String(blk.title || ''),
      goal: groupGoal,
      goalCardId: groupGoalCardId,
      phase: String(blk.phase || ''),
      colorKey: String(blk.colorKey || 'gray'),
      isActive: Boolean(blk.isActive),
      isCollapsed: Boolean(blk.isCollapsed),
      sourceSessionId: String(blk.sourceSessionId || ''),
      workspaceName: String(blk.workspaceName || vmBlk.workspaceName || blk.summary || '').trim(),
      summary: String(blk.summary || ''),
      turnRange: String(blk.turnRange || ''),
      cardCount: stepCards.length,
      doneCount,
      attentionCount,
      activeCount,
      openCount,
      turnDepth,
      depthRatio: 1,
      depthLabel,
      statusTone,
      beats,
      miniRects
    };
  });

  const maxTurnDepth = Math.max(1, ...groups.map((g) => g.turnDepth));
  for (let i = 0; i < groups.length; i += 1) {
    groups[i].depthRatio = Math.round(clamp(groups[i].turnDepth / maxTurnDepth, 0.14, 1) * 1000) / 1000;
  }
  return groups;
}
