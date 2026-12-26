window.__OUTLINE_BOARD__ = (function () {
  const EDGE_DASH = new Set(['pivots_to', 'revises', 'branches_to', 'raises', 'file_handoff', 'ref_handoff', 'parallel_explore']);

  function getLayoutEngine() {
    return window.__OUTLINE_BOARD_LAYOUT__ || null;
  }

  function getI18nCore() {
    return window.__OUTLINE_I18N__ || null;
  }

  function createThoughtBoard(opts) {
    const {
      stageEl,
      escapeHtml,
      renderStatusSvg,
      getStatusMeta,
      formatTurn,
      ICON_PIN_FILLED,
      ICON_STALE,
      ICON_SUBAGENT,
      ICON_SWARM,
      ICON_QUOTE,
      ICON_FILE,
      ICON_EXTERNAL,
      ICON_FIT_VIEW,
      ICON_ORIENT_VERTICAL,
      ICON_ORIENT_HORIZONTAL,
      ICON_MERMAID,
      ICON_COPY,
      ICON_MINUS,
      ICON_PLUS,
      ICON_TARGET,
      ICON_CHEVRON_DOWN,
      ICON_CHEVRON_RIGHT,
      ICON_CHEVRON_LEFT,
      ICON_CHEVRON_UP,
      ICON_OVERVIEW_EXPAND,
      onQuoteNode,
      onRevealInTree,
      onDoubleClickNode,
      onOpenFile,
      onOpenConversation,
      onCopyMermaid,
      onCopyHandoff,
      onCopyOutcome,
      onDrillSession,
      onExitDrill
    } = opts;

    let lastBoardVm = null;
    let lastLayout = null;
    let lastRenderSig = '';
    let lastTicks = [];
    let lastLang = 'zh';
    let lastSessionTitle = '';
    let lastDrillContext = null;
    let lastMatchesFn = () => true;
    let lastFilterActive = false;
    let lastIsBound = false;
    let lastNodesLen = 0;
    let cam = { x: 24, y: 24, zoom: 1 };
    let hasFittedOnce = false;
    let userAdjustedCamera = false;
    let lastLayoutVp = { w: 0, h: 0 };
    let lastFitStructSig = '';
    let resizeRafId = 0;
    let layoutModeOverride = ''; // '' | 'vertical' | 'spatial'
    let detailModeOverride = ''; // '' | 'spine' | 'full'
    let expandedClusters = new Set();
    let collapsedBlockIds = new Set();
    let selectedCardId = null;
    let hoveredCardId = null;
    let focusedTickIdx = -1;
    let scrubHoverIdx = -1;
    let scrubDragging = false;
    let scrubPointerId = null;
    let switcherOpen = false;
    let zoomPopOpen = false;
    let lastFocusedBlockId = null;
    let pivotsDrawerOpen = null; // null => auto (closed on initial load; toggle on click)
    let attentionCycleIdx = 0;
    let pivotCycleIdx = 0;
    let camAnimTimer = null;
    let pulseTimer = null;
    let lastConvKey = '';
    let lastRealConvId = '';
    let panDrag = null;
    let suppressClickUntil = 0;
    let isRefiningFlag = false;
    let isStreamingPreviewFlag = false;
    let pendingAutoFit = false;
    let resizeObs = null;

    let dom = null;

    function labels() {
      const core = getI18nCore();
      const d =
        core && typeof core.createI18n === 'function'
          ? core.createI18n(lastLang)
          : {
              isZh: lastLang !== 'en',
              phaseLabel: (k) => String(k || ''),
              stepLabel: (k) => String(k || ''),
              branchRoleLabel: (k) => String(k || ''),
              openCountLabel: (n) => String(n),
              foldRoutine: (n) => `+${n}`,
              branchClusterCollapsed: (n) => String(n),
              branchClusterExpanded: (n) => String(n),
              boardStageFallback: (n) => String(n),
              boardCardCount: (n) => String(n),
              boardStatusDoneCount: (n) => String(n),
              boardStatusAttentionCount: (n) => String(n),
              boardStatusActiveCount: (n) => String(n),
              boardStatusOpenCount: (n) => String(n)
            };
      return {
        raw: d,
        zh: d.isZh,
        emptyUnbound: d.boardEmptyUnbound,
        emptyWait: d.boardEmptyWait,
        globalEmpty: d.globalEmpty || (d.isZh ? '当前筛选条件下暂无并行会话' : 'No parallel sessions match the current filters'),
        globalOpenSession: d.globalOpenSession || (d.isZh ? '跳转对话 ↗' : 'Open chat ↗'),
        globalQuoteToCurrent: d.globalQuoteToCurrent || (d.isZh ? '引用到当前对话' : 'Quote to current chat'),
        globalConflictBadge: d.globalConflictBadge || (d.isZh ? '冲突' : 'Conflict'),
        globalRoot: d.boardGlobalRoot || (d.isZh ? '全局白板' : 'Global Board'),
        backToGlobal: d.boardBackToGlobal || (d.isZh ? '返回全局' : 'All sessions'),
        drillSession: d.boardDrillSession || (d.isZh ? '进入白板' : 'Inspect board'),
        stepPrev: d.boardStepPrev || (d.isZh ? '上一张 (←)' : 'Previous card (←)'),
        stepNext: d.boardStepNext || (d.isZh ? '下一张 (→)' : 'Next card (→)'),
        cardCount: typeof d.boardCardCount === 'function' ? d.boardCardCount : (n) => `${n}`,
        switcherTip: d.boardSwitcherTip || (d.isZh ? '切换阶段或会话' : 'Switch stage or session'),
        zoomMenuTip: d.boardZoomMenuTip || (d.isZh ? '缩放与视图选项' : 'Zoom & view options'),
        statusDoneCount: typeof d.boardStatusDoneCount === 'function' ? d.boardStatusDoneCount : (n) => `${n}`,
        statusAttentionCount: typeof d.boardStatusAttentionCount === 'function' ? d.boardStatusAttentionCount : (n) => `${n}`,
        statusActiveCount: typeof d.boardStatusActiveCount === 'function' ? d.boardStatusActiveCount : (n) => `${n}`,
        statusOpenCount: typeof d.boardStatusOpenCount === 'function' ? d.boardStatusOpenCount : (n) => `${n}`,
        draftBadge: d.boardDraftHint,
        draftRefiningBadge: d.boardDraftRefiningHint,
        pivotsTitle: d.boardPivotsTitle,
        collapse: d.boardCollapse,
        expand: d.boardExpand,
        zoomOut: d.boardZoomOut,
        zoomIn: d.boardZoomIn,
        zoomReset: d.boardZoomReset,
        fit: d.boardFit,
        toHorizontal: d.boardToHorizontal,
        toVertical: d.boardToVertical,
        copyMermaid: d.boardCopyMermaid,
        whyLabel: d.boardWhyLabel,
        thinkingLabel: d.boardThinkingLabel,
        concLabel: d.boardConcLabel,
        quote: d.quote,
        reveal: d.boardReveal,
        openFile: d.boardOpenFile,
        openChat: d.boardOpenChat,
        close: d.close,
        openItems: d.openCountLabel,
        tailTag: d.boardTailTag,
        compactedTag: d.compactedTag,
        subBadge: d.sub,
        swarmBadge: d.swarm,
        verifiedTip: d.verifiedTip,
        staleBadge: d.stale,
        modeSpine: d.boardModeSpine,
        modeFull: d.boardModeFull,
        outcomeJump: d.boardOutcomeJump,
        outcomeTitle: d.boardOutcomeTitle,
        outcomeDecisions: d.boardOutcomeDecisions,
        outcomeDeliverables: d.boardOutcomeDeliverables,
        outcomeOpen: d.boardOutcomeOpen,
        copyStage: d.boardCopyStage,
        copyOutcome: d.boardCopyOutcome,
        supersededTag: d.boardSupersededTag,
        foldRoutine: d.foldRoutine,
        branchClusterCollapsed: d.branchClusterCollapsed,
        branchClusterExpanded: d.branchClusterExpanded,
        phaseLabel: d.phaseLabel,
        stepLabel: d.stepLabel,
        branchRoleLabel: d.branchRoleLabel,
        stageFallback: d.boardStageFallback,
        stageDefault: d.boardStageDefault,
        locateCurrent: d.boardLocateCurrent || (d.isZh ? '当前任务' : 'Current'),
        locateCurrentLive: d.boardLocateCurrentLive || (d.isZh ? '正在进行' : 'Active'),
        locateCurrentTip: d.boardLocateCurrentTip || '',
        locateAttention: d.boardLocateAttention || (d.isZh ? '待处理' : 'Attention'),
        locateAttentionTip: d.boardLocateAttentionTip || '',
        locateStageTip: d.boardLocateStageTip || '',
        stageActiveBadge: d.boardStageActiveBadge || (d.isZh ? '进行中' : 'Active'),
        stageCurrentBadge: d.boardStageCurrentBadge || (d.isZh ? '当前' : 'Current'),
        collapseOthers: d.boardCollapseOthers || (d.isZh ? '聚焦当前' : 'Focus active'),
        expandAllBlocks: d.boardExpandAllBlocks || (d.isZh ? '展开阶段' : 'Expand stages'),
        collapseBlock: d.boardCollapseBlock || (d.isZh ? '收起此阶段' : 'Collapse section'),
        expandBlock: d.boardExpandBlock || (d.isZh ? '展开此阶段' : 'Expand section'),
        collapsedSummary:
          typeof d.boardCollapsedSummary === 'function'
            ? d.boardCollapsedSummary
            : (steps) => `${steps}`
      };
    }

    function ensureDom() {
      if (dom || !stageEl) return dom;
      stageEl.innerHTML = [
        '<div class="board-nav-bar" data-board-pivot style="display:none;"></div>',
        '<div class="board-viewport" data-board-viewport>',
        '  <div class="board-world" data-board-world>',
        '    <svg class="board-edges-svg" data-board-svg></svg>',
        '    <div class="board-blocks-layer" data-board-blocks></div>',
        '    <div class="board-edge-labels-layer" data-board-edge-labels></div>',
        '    <div class="board-cards-layer" data-board-cards></div>',
        '  </div>',
        '  <div class="board-top-hud" data-board-top-hud style="display:none;"></div>',
        '  <div class="board-quick-hud" data-board-quick-hud style="display:none;"></div>',
        '  <div class="board-empty" data-board-empty style="display:none;"></div>',
        '  <div class="board-dock-wrap" data-board-controls style="display:none;">',
        '    <div class="board-scrub-card" data-board-scrub-card style="display:none;"></div>',
        '    <div class="board-zoom-pop" data-board-zoom-pop style="display:none;"></div>',
        '    <div class="board-dock" data-board-dock>',
        '      <button type="button" class="board-dock-btn" data-board-cmd="step-prev"></button>',
        '      <div class="board-tick-track" data-board-ticks role="slider" tabindex="0"></div>',
        '      <button type="button" class="board-dock-count" data-board-dock-count data-board-cmd="fit"></button>',
        '      <button type="button" class="board-dock-btn" data-board-cmd="step-next"></button>',
        '      <span class="board-dock-sep"></span>',
        '      <button type="button" class="board-dock-btn" data-board-cmd="toggle-mode"></button>',
        '      <button type="button" class="board-dock-btn" data-board-cmd="fit"></button>',
        '      <span class="board-dock-sep"></span>',
        '      <button type="button" class="board-dock-zoom-btn" data-board-zoom-toggle="1">',
        '        <span data-board-pct-val>100%</span>',
        '        <span class="board-dock-caret" data-board-zoom-caret></span>',
        '      </button>',
        '    </div>',
        '  </div>',
        '</div>',
        '<div class="board-inspector" data-board-inspector style="display:none;"></div>'
      ].join('');

      dom = {
        pivotStrip: stageEl.querySelector('[data-board-pivot]'),
        viewport: stageEl.querySelector('[data-board-viewport]'),
        world: stageEl.querySelector('[data-board-world]'),
        svg: stageEl.querySelector('[data-board-svg]'),
        blocksLayer: stageEl.querySelector('[data-board-blocks]'),
        edgeLabelsLayer: stageEl.querySelector('[data-board-edge-labels]'),
        cardsLayer: stageEl.querySelector('[data-board-cards]'),
        topHud: stageEl.querySelector('[data-board-top-hud]'),
        quickHud: stageEl.querySelector('[data-board-quick-hud]'),
        empty: stageEl.querySelector('[data-board-empty]'),
        controls: stageEl.querySelector('[data-board-controls]'),
        dock: stageEl.querySelector('[data-board-dock]'),
        ticksTrack: stageEl.querySelector('[data-board-ticks]'),
        scrubCard: stageEl.querySelector('[data-board-scrub-card]'),
        zoomPop: stageEl.querySelector('[data-board-zoom-pop]'),
        dockCountBtn: stageEl.querySelector('[data-board-dock-count]'),
        stepPrevBtn: stageEl.querySelector('[data-board-cmd="step-prev"]'),
        stepNextBtn: stageEl.querySelector('[data-board-cmd="step-next"]'),
        pctVal: stageEl.querySelector('[data-board-pct-val]'),
        zoomToggleBtn: stageEl.querySelector('[data-board-zoom-toggle="1"]'),
        zoomCaret: stageEl.querySelector('[data-board-zoom-caret]'),
        fitBtn: stageEl.querySelector('.board-dock > .board-dock-btn[data-board-cmd="fit"]'),
        modeBtn: stageEl.querySelector('[data-board-cmd="toggle-mode"]'),
        inspector: stageEl.querySelector('[data-board-inspector]')
      };

      bindEvents();
      return dom;
    }

    function stopCamAnimation() {
      if (camAnimTimer) {
        clearTimeout(camAnimTimer);
        camAnimTimer = null;
      }
      if (dom && dom.world) dom.world.classList.remove('is-cam-animating');
    }

    function applyZoomTierClass() {
      if (!dom || !dom.viewport) return;
      const engine = getLayoutEngine();
      const tier = engine && typeof engine.getZoomTier === 'function' ? engine.getZoomTier(cam.zoom) : 'detail';
      dom.viewport.classList.toggle('is-zoom-macro', cam.zoom < 0.48);
      dom.viewport.classList.toggle('is-zoom-overview', tier === 'overview');
      dom.viewport.classList.toggle('is-zoom-mid', tier === 'mid');
      dom.viewport.classList.toggle('is-zoom-detail', tier === 'detail');
    }

    function updateZoomReadout() {
      const pct = `${Math.round(cam.zoom * 100)}%`;
      if (dom && dom.pctVal) dom.pctVal.textContent = pct;
      if (dom && dom.zoomPop) {
        const popPct = dom.zoomPop.querySelector('[data-board-cmd="zoom-reset"]');
        if (popPct) popPct.textContent = pct;
        dom.zoomPop.querySelectorAll('[data-board-zoom-preset]').forEach((btn) => {
          const val = Number(btn.getAttribute('data-board-zoom-preset')) || 1;
          btn.classList.toggle('is-active', Math.abs(cam.zoom - val) < 0.04);
        });
      }
    }

    function applyTransform(optsTx = {}) {
      if (!dom) return;
      const engine = getLayoutEngine();
      if (optsTx.clamp !== false && engine && typeof engine.clampCamera === 'function' && lastLayout) {
        const { w, h } = getViewportSize();
        cam = engine.clampCamera(cam, { width: lastLayout.width, height: lastLayout.height }, w, h);
      }
      if (optsTx.animate) {
        dom.world.classList.add('is-cam-animating');
        if (camAnimTimer) clearTimeout(camAnimTimer);
        camAnimTimer = setTimeout(() => {
          camAnimTimer = null;
          if (dom && dom.world) dom.world.classList.remove('is-cam-animating');
        }, 340);
      }
      dom.world.style.transform = `translate3d(${cam.x.toFixed(1)}px, ${cam.y.toFixed(1)}px, 0) scale(${cam.zoom.toFixed(4)})`;
      const gridStep = Math.max(10, Math.round(20 * cam.zoom));
      dom.viewport.style.backgroundSize = `${gridStep}px ${gridStep}px`;
      dom.viewport.style.backgroundPosition = `${Math.round(cam.x)}px ${Math.round(cam.y)}px`;
      dom.viewport.style.setProperty('--board-zoom', cam.zoom.toFixed(4));
      updateZoomReadout();
      applyZoomTierClass();
    }

    function triggerPulse(blockId, cardId) {
      if (!dom) return;
      if (pulseTimer) {
        clearTimeout(pulseTimer);
        pulseTimer = null;
      }
      dom.blocksLayer.querySelectorAll('.is-locate-pulse').forEach((el) => el.classList.remove('is-locate-pulse'));
      dom.cardsLayer.querySelectorAll('.is-locate-pulse').forEach((el) => el.classList.remove('is-locate-pulse'));
      if (blockId) {
        const safeBid = typeof CSS !== 'undefined' && typeof CSS.escape === 'function' ? CSS.escape(blockId) : blockId;
        const blkEl = dom.blocksLayer.querySelector(`[data-board-block="${safeBid}"]`);
        if (blkEl) {
          void blkEl.offsetWidth;
          blkEl.classList.add('is-locate-pulse');
        }
      }
      if (cardId) {
        const safeCid = typeof CSS !== 'undefined' && typeof CSS.escape === 'function' ? CSS.escape(cardId) : cardId;
        const cardEl = dom.cardsLayer.querySelector(`[data-board-card="${safeCid}"]`);
        if (cardEl) {
          void cardEl.offsetWidth;
          cardEl.classList.add('is-locate-pulse');
        }
      }
      pulseTimer = setTimeout(() => {
        pulseTimer = null;
        if (!dom) return;
        dom.blocksLayer.querySelectorAll('.is-locate-pulse').forEach((el) => el.classList.remove('is-locate-pulse'));
        dom.cardsLayer.querySelectorAll('.is-locate-pulse').forEach((el) => el.classList.remove('is-locate-pulse'));
      }, 920);
    }

    function getViewportSize() {
      if (!dom || !dom.viewport) return { w: 0, h: 0 };
      return { w: dom.viewport.clientWidth || 0, h: dom.viewport.clientHeight || 0 };
    }

    function getEffectiveDetailMode() {
      if (detailModeOverride === 'spine' || detailModeOverride === 'full') return detailModeOverride;
      const stats = lastBoardVm && lastBoardVm.spineStats;
      if (stats && (stats.routineCount >= 2 || stats.branchCount >= 1)) return 'spine';
      return 'full';
    }

    function isGlobalBoard() {
      return Boolean(lastBoardVm && lastBoardVm.boardKind === 'global');
    }

    function closePopovers() {
      const had = Boolean(switcherOpen || zoomPopOpen || scrubHoverIdx >= 0);
      switcherOpen = false;
      zoomPopOpen = false;
      scrubHoverIdx = -1;
      if (had && dom) {
        renderPivotStrip();
        renderZoomPopover();
        renderScrubCard();
      }
      return had;
    }

    function hasPopoverOpen() {
      return Boolean(switcherOpen || zoomPopOpen);
    }

    function getHudSafeInsets(vw, vh) {
      const fallbackTop = vw > 780 ? 54 : vw > 420 ? 80 : 72;
      const fallbackBot = vw > 420 ? 58 : 48;
      const sidePad = vw > 420 ? 16 : 12;
      if (!dom || !dom.viewport || typeof dom.viewport.getBoundingClientRect !== 'function') {
        return { top: fallbackTop, bottom: fallbackBot, left: sidePad, right: sidePad };
      }
      const vpRect = dom.viewport.getBoundingClientRect();
      if (!vpRect || vpRect.width < 40 || vpRect.height < 40) {
        return { top: fallbackTop, bottom: fallbackBot, left: sidePad, right: sidePad };
      }
      let top = 0;
      const topSelectors = ['.board-breadcrumb-pill', '.board-draft-pill'];
      if (dom.topHud) {
        for (const sel of topSelectors) {
          const el = dom.topHud.querySelector(sel);
          if (!el || typeof el.getBoundingClientRect !== 'function') continue;
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0 && r.bottom > vpRect.top) {
            top = Math.max(top, Math.ceil(r.bottom - vpRect.top + 10));
          }
        }
      }
      if (dom.quickHud && dom.quickHud.style.display !== 'none' && typeof dom.quickHud.getBoundingClientRect === 'function') {
        const qr = dom.quickHud.getBoundingClientRect();
        if (qr.width > 0 && qr.height > 0 && qr.bottom > vpRect.top) {
          top = Math.max(top, Math.ceil(qr.bottom - vpRect.top + 10));
        }
      }
      let bottom = 0;
      if (dom.dock && dom.controls && dom.controls.style.display !== 'none' && typeof dom.dock.getBoundingClientRect === 'function') {
        const dr = dom.dock.getBoundingClientRect();
        if (dr.width > 0 && dr.height > 0 && dr.top < vpRect.bottom) {
          bottom = Math.max(bottom, Math.ceil(vpRect.bottom - dr.top + 10));
        }
      }
      const maxTop = Math.round(vh * 0.28);
      const maxBot = Math.round(vh * 0.22);
      return {
        top: Math.min(maxTop, top > 0 ? top : fallbackTop),
        bottom: Math.min(maxBot, bottom > 0 ? bottom : fallbackBot),
        left: sidePad,
        right: sidePad
      };
    }

    function computeLayoutStructSig(lay) {
      if (!lay) return '';
      const cb = lay.contentBounds || { width: lay.width, height: lay.height };
      return `${lay.mode}:${lay.cols || 1}:${(lay.blocks || []).length}:${(lay.cards || []).length}:${lay.outcomeRect ? 1 : 0}:${Math.round((Number(cb.width) || 0) / 24)}:${Math.round((Number(cb.height) || 0) / 24)}`;
    }

    function fitCamera(optsFit = {}) {
      const engine = getLayoutEngine();
      if (!engine || !lastLayout) return;
      const { w, h } = getViewportSize();
      if (w < 40 || h < 40) {
        pendingAutoFit = true;
        return;
      }
      if (!optsFit._fromRender && lastBoardVm && (Math.abs(w - lastLayoutVp.w) >= 12 || Math.abs(h - lastLayoutVp.h) >= 12)) {
        renderCanvas({
          forceFit: true,
          animateFit: Boolean(optsFit.animate),
          resetFocus: Boolean(optsFit.resetFocus)
        });
        return;
      }
      pendingAutoFit = false;
      if (optsFit.resetFocus) {
        userAdjustedCamera = false;
        focusedTickIdx = -1;
        selectedCardId = null;
        switcherOpen = false;
        zoomPopOpen = false;
      }
      const insets = getHudSafeInsets(w, h);
      if (typeof engine.fitBoardCamera === 'function') {
        cam = engine.fitBoardCamera(lastLayout, w, h, {
          insets,
          isGlobal: isGlobalBoard()
        });
      } else {
        const availH = Math.max(80, h - insets.top - insets.bottom);
        if (lastLayout.mode === 'vertical') {
          const focusY = lastLayout.activeBlockRect ? Math.max(0, lastLayout.activeBlockRect.y - 12) : 0;
          cam = engine.fitWidth(
            { width: lastLayout.width, height: lastLayout.height },
            w,
            { pad: 16, minZoom: 0.65, maxZoom: 1.0, focusY }
          );
          const scaledH = lastLayout.height * cam.zoom;
          if (scaledH <= availH) {
            cam.y = insets.top + (availH - scaledH) / 2;
          } else {
            const minY = h - insets.bottom - scaledH;
            if (cam.y < minY) cam.y = minY;
            if (cam.y > insets.top) cam.y = insets.top;
          }
        } else {
          const fitCam = engine.fitted(
            { width: lastLayout.width, height: lastLayout.height },
            w,
            availH,
            { pad: 24, minZoom: 0.45, maxZoom: 1.0 }
          );
          cam = { x: fitCam.x, y: insets.top + fitCam.y, zoom: fitCam.zoom };
        }
      }
      hasFittedOnce = true;
      lastFitStructSig = computeLayoutStructSig(lastLayout);
      applyTransform({ animate: Boolean(optsFit.animate) });
      if (optsFit.resetFocus) {
        renderSelectionState();
        renderInspector();
        renderPivotStrip();
        renderDock();
        renderZoomPopover();
      }
    }

    function syncFocusedTickFromCard(cardId) {
      if (!cardId || !lastTicks.length) {
        focusedTickIdx = -1;
        return;
      }
      const idx = lastTicks.findIndex((tk) => tk.cardId === cardId);
      focusedTickIdx = idx;
    }

    function focusCard(nodeId, optsFocus = {}) {
      if (!lastLayout || !lastLayout.cardMap) return;
      let rect = lastLayout.cardMap[nodeId];
      if (!rect) {
        const ownerBlk = (lastBoardVm && Array.isArray(lastBoardVm.blocks) ? lastBoardVm.blocks : []).find((b) =>
          (b.stepIds || []).includes(nodeId)
        );
        let changed = false;
        if (ownerBlk && collapsedBlockIds.has(ownerBlk.id)) {
          collapsedBlockIds.delete(ownerBlk.id);
          changed = true;
        }
        const hitPill = (lastLayout.foldPills || []).find((p) => (p.hiddenCardIds || []).includes(nodeId));
        const hitCluster = !hitPill
          ? (lastLayout.branchClusters || []).find((cl) => (cl.branches || []).some((b) => b.id === nodeId))
          : null;
        const hit = hitPill || hitCluster;
        if (hit && hit.id) {
          expandedClusters.add(hit.id);
          changed = true;
        }
        if (changed) {
          renderCanvas({ forceFit: false });
          rect = lastLayout && lastLayout.cardMap && lastLayout.cardMap[nodeId];
        }
      }
      if (!rect) return;
      const { w, h } = getViewportSize();
      if (w < 40 || h < 40) return;
      const targetZoom = optsFocus.fromScrubber
        ? Math.max(0.88, Math.min(1.15, w >= 720 ? 1.04 : 0.94))
        : Math.max(cam.zoom, Math.min(1.08, lastLayout.mode === 'vertical' ? 0.92 : w >= 720 ? 1.0 : 0.92));
      const cx = rect.x + rect.w / 2;
      const cy = rect.y + rect.h / 2;
      const centerY = h * 0.48;
      cam = {
        x: w / 2 - cx * targetZoom,
        y: centerY - cy * targetZoom,
        zoom: targetZoom
      };
      userAdjustedCamera = true;
      selectedCardId = nodeId;
      lastFocusedBlockId = rect.blockId || lastFocusedBlockId;
      syncFocusedTickFromCard(nodeId);
      switcherOpen = false;
      applyTransform({ animate: optsFocus.animate !== false });
      renderSelectionState();
      renderInspector();
      renderPivotStrip();
      renderDock();
      if (optsFocus.pulse !== false) triggerPulse(null, nodeId);
    }

    function stepCard(delta) {
      if (!lastTicks.length) return;
      const len = lastTicks.length;
      let nextIdx;
      if (focusedTickIdx < 0) {
        nextIdx = delta >= 0 ? 0 : len - 1;
      } else {
        nextIdx = (focusedTickIdx + delta + len) % len;
      }
      const tick = lastTicks[nextIdx];
      if (!tick) return;
      focusedTickIdx = nextIdx;
      focusCard(tick.cardId, { animate: true, pulse: true, fromScrubber: true });
    }

    function focusBlock(blockId, optsFocus = {}) {
      if (!lastBoardVm || !blockId) return;
      switcherOpen = false;
      if (optsFocus.expand !== false && collapsedBlockIds.has(blockId)) {
        collapsedBlockIds.delete(blockId);
        renderCanvas({ forceFit: false });
      }
      const blkRect = (lastLayout && lastLayout.blockMap && lastLayout.blockMap[blockId]) || null;
      if (!blkRect) return;
      const engine = getLayoutEngine();
      const { w, h } = getViewportSize();
      if (w < 40 || h < 40 || !engine) return;
      lastFocusedBlockId = blockId;
      const padTop = w >= 420 ? 64 : 52;
      const padBot = w >= 420 ? 68 : 56;
      const availH = Math.max(80, h - padTop - padBot);
      const nextCam =
        typeof engine.focusRect === 'function'
          ? engine.focusRect(blkRect, w, availH, { pad: 24, minZoom: 0.55, maxZoom: 1.0 })
          : { x: w / 2 - (blkRect.x + blkRect.w / 2) * cam.zoom, y: availH / 2 - (blkRect.y + blkRect.h / 2) * cam.zoom, zoom: cam.zoom };
      cam = { x: nextCam.x, y: padTop + nextCam.y, zoom: nextCam.zoom };
      userAdjustedCamera = true;
      applyTransform({ animate: optsFocus.animate !== false });
      renderPivotStrip();
      if (optsFocus.pulse !== false) triggerPulse(blockId, null);
    }

    function focusCurrent() {
      if (!lastBoardVm) return;
      const targetBlkId = lastBoardVm.activeBlockId || (lastLayout && lastLayout.activeBlockId);
      const targetCardId = lastBoardVm.activeCardId || (lastLayout && lastLayout.activeCardId);
      if (targetBlkId && collapsedBlockIds.has(targetBlkId)) {
        collapsedBlockIds.delete(targetBlkId);
        renderCanvas({ forceFit: false });
      }
      if (targetCardId && lastLayout && !lastLayout.cardMap[targetCardId]) {
        const hitPill = (lastLayout.foldPills || []).find((p) => (p.hiddenCardIds || []).includes(targetCardId));
        const hitCluster = !hitPill
          ? (lastLayout.branchClusters || []).find((cl) => (cl.branches || []).some((b) => b.id === targetCardId))
          : null;
        const hit = hitPill || hitCluster;
        if (hit && hit.id) {
          expandedClusters.add(hit.id);
          renderCanvas({ forceFit: false });
        }
      }
      const blkRect = targetBlkId && lastLayout && lastLayout.blockMap ? lastLayout.blockMap[targetBlkId] : null;
      const cardRect = targetCardId && lastLayout && lastLayout.cardMap ? lastLayout.cardMap[targetCardId] : null;
      const engine = getLayoutEngine();
      const { w, h } = getViewportSize();
      if (!engine || w < 40 || h < 40) return;
      const padTop = w >= 420 ? 64 : 52;
      const padBot = w >= 420 ? 68 : 56;
      const availH = Math.max(80, h - padTop - padBot);
      if (blkRect && blkRect.h <= availH * 1.15 && typeof engine.focusRect === 'function') {
        const nc = engine.focusRect(blkRect, w, availH, { pad: 24, minZoom: 0.58, maxZoom: 1.0 });
        cam = { x: nc.x, y: padTop + nc.y, zoom: nc.zoom };
      } else if (cardRect && typeof engine.focusRect === 'function') {
        const nc = engine.focusRect(cardRect, w, availH, { pad: 44, minZoom: 0.85, maxZoom: 1.0, preferZoom: 0.92 });
        cam = { x: nc.x, y: padTop + nc.y, zoom: nc.zoom };
      } else if (blkRect && typeof engine.focusRect === 'function') {
        const nc = engine.focusRect(blkRect, w, availH, { pad: 24, minZoom: 0.55, maxZoom: 1.0 });
        cam = { x: nc.x, y: padTop + nc.y, zoom: nc.zoom };
      }
      lastFocusedBlockId = targetBlkId || lastFocusedBlockId;
      userAdjustedCamera = true;
      applyTransform({ animate: true });
      renderPivotStrip();
      triggerPulse(targetBlkId, targetCardId);
    }

    function focusNextAttention() {
      const ids = (lastBoardVm && Array.isArray(lastBoardVm.attentionCardIds) && lastBoardVm.attentionCardIds) || [];
      if (ids.length === 0) return;
      const targetId = ids[attentionCycleIdx % ids.length];
      attentionCycleIdx = (attentionCycleIdx + 1) % ids.length;
      focusCard(targetId, { animate: true, pulse: true });
    }

    function focusNextPivot() {
      const pivots = (lastBoardVm && Array.isArray(lastBoardVm.pivots) && lastBoardVm.pivots) || [];
      if (pivots.length === 0) return;
      pivotsDrawerOpen = true;
      const target = pivots[pivotCycleIdx % pivots.length];
      pivotCycleIdx = (pivotCycleIdx + 1) % pivots.length;
      focusCard(target.nodeId, { animate: true, pulse: true });
    }

    function focusOutcome() {
      if (!lastLayout || !lastLayout.outcomeRect) return;
      const engine = getLayoutEngine();
      const { w, h } = getViewportSize();
      if (!engine || w < 40 || h < 40) return;
      const r = lastLayout.outcomeRect;
      cam =
        typeof engine.focusRect === 'function'
          ? engine.focusRect(r, w, h, { pad: 44, minZoom: 0.65, maxZoom: 1.0 })
          : { x: w / 2 - (r.x + r.w / 2), y: h / 2 - (r.y + r.h / 2), zoom: 1.0 };
      userAdjustedCamera = true;
      applyTransform({ animate: true });
    }

    function focusAdjacentBlock(delta) {
      const blocks = (lastBoardVm && Array.isArray(lastBoardVm.blocks) && lastBoardVm.blocks) || [];
      if (blocks.length === 0) return;
      const curId = lastFocusedBlockId || lastBoardVm.activeBlockId || blocks[0].id;
      const curIdx = Math.max(0, blocks.findIndex((b) => b.id === curId));
      const nextIdx = (curIdx + delta + blocks.length) % blocks.length;
      focusBlock(blocks[nextIdx].id, { expand: true, pulse: true });
    }

    function toggleCollapseOthers() {
      const blocks = (lastBoardVm && Array.isArray(lastBoardVm.blocks) && lastBoardVm.blocks) || [];
      if (blocks.length < 2) return;
      const activeId = lastBoardVm.activeBlockId || blocks[blocks.length - 1].id;
      const hasExpandedOther = blocks.some((b) => b.id !== activeId && !collapsedBlockIds.has(b.id));
      if (hasExpandedOther) {
        collapsedBlockIds = new Set(blocks.filter((b) => b.id !== activeId).map((b) => b.id));
        collapsedBlockIds.delete(activeId);
      } else {
        collapsedBlockIds.clear();
      }
      switcherOpen = false;
      userAdjustedCamera = false;
      renderCanvas({ forceFit: true });
    }

    function getLineageFor(targetId) {
      const empty = {
        upstreamNodes: new Set(),
        downstreamNodes: new Set(),
        lineageNodes: new Set(),
        upstreamEdgeIds: new Set(),
        downstreamEdgeIds: new Set(),
        activeEdgeIds: new Set()
      };
      if (!targetId || !lastLayout) return empty;
      const engine = getLayoutEngine();
      if (engine && typeof engine.computeLineageGraph === 'function') {
        return engine.computeLineageGraph(lastLayout.edges || [], targetId);
      }
      const neighbors = new Set([targetId]);
      const activeEdgeIds = new Set();
      for (const e of lastLayout.edges || []) {
        if (e.fromNodeId === targetId || e.toNodeId === targetId) {
          activeEdgeIds.add(e.id);
          neighbors.add(e.fromNodeId);
          neighbors.add(e.toNodeId);
        }
      }
      return {
        upstreamNodes: new Set(),
        downstreamNodes: new Set(),
        lineageNodes: neighbors,
        upstreamEdgeIds: activeEdgeIds,
        downstreamEdgeIds: new Set(),
        activeEdgeIds
      };
    }

    function renderSelectionState() {
      if (!dom || !lastLayout) return;
      const hasSel = Boolean(selectedCardId && lastLayout.cardMap[selectedCardId]);
      const hasHover = !hasSel && Boolean(hoveredCardId && lastLayout.cardMap[hoveredCardId]);
      const g = hasSel ? getLineageFor(selectedCardId) : hasHover ? getLineageFor(hoveredCardId) : null;

      dom.cardsLayer.querySelectorAll('[data-board-card]').forEach((el) => {
        const id = el.getAttribute('data-board-card');
        const isSel = hasSel && id === selectedCardId;
        const isUp = Boolean(g && g.upstreamNodes.has(id));
        const isDown = Boolean(g && g.downstreamNodes.has(id));
        const isLin = Boolean(g && g.lineageNodes.has(id));
        el.classList.toggle('is-selected', isSel);
        el.classList.toggle('is-neighbor', hasSel && isLin && !isSel);
        el.classList.toggle('is-lineage', hasSel && isLin && !isSel);
        el.classList.toggle('is-lineage-up', hasSel && isUp);
        el.classList.toggle('is-lineage-down', hasSel && isDown);
        el.classList.toggle('is-hover-lineage', hasHover && isLin && id !== hoveredCardId);
        el.classList.toggle('is-neighbor-dim', hasSel && !isLin);
      });

      dom.svg.querySelectorAll('[data-board-edge]').forEach((el) => {
        const eid = el.getAttribute('data-board-edge');
        const act = Boolean(g && g.activeEdgeIds.has(eid));
        const up = Boolean(g && g.upstreamEdgeIds.has(eid));
        const down = Boolean(g && g.downstreamEdgeIds.has(eid));
        el.classList.toggle('is-edge-active', hasSel && act);
        el.classList.toggle('is-lineage-up', hasSel && up);
        el.classList.toggle('is-lineage-down', hasSel && down && !up);
        el.classList.toggle('is-hover-lineage', hasHover && act);
        el.classList.toggle('is-neighbor-dim', hasSel && !act);
      });

      dom.edgeLabelsLayer.querySelectorAll('[data-board-edge-label]').forEach((lbl) => {
        const eid = lbl.getAttribute('data-board-edge-label');
        const act = Boolean(g && g.activeEdgeIds.has(eid));
        const up = Boolean(g && g.upstreamEdgeIds.has(eid));
        const down = Boolean(g && g.downstreamEdgeIds.has(eid));
        lbl.classList.toggle('is-edge-active', hasSel && act);
        lbl.classList.toggle('is-lineage-up', hasSel && up);
        lbl.classList.toggle('is-lineage-down', hasSel && down && !up);
        lbl.classList.toggle('is-hover-lineage', hasHover && act);
        lbl.classList.toggle('is-neighbor-dim', hasSel && !act);
      });
    }

    function renderMiniThumbSvg(group) {
      const rects = Array.isArray(group.miniRects) ? group.miniRects : [];
      const toneAccent = (tone) => {
        if (tone === 'attention') return '#dc827e';
        if (tone === 'active') return '#80a9d8';
        if (tone === 'ok') return '#7eb598';
        if (tone === 'pivot') return '#d49658';
        return '#8e8d87';
      };
      const cards = rects.map((r) => {
        const rx = Math.max(4, r.x * 72 + 4);
        const ry = Math.max(4, r.y * 40 + 4);
        const rw = Math.max(12, Math.min(72, r.w * 72));
        const rh = Math.max(6, Math.min(14, r.h * 40));
        const accent = toneAccent(r.tone);
        const lineW = Math.max(5, rw - 7).toFixed(1);
        const lineY = (ry + rh * 0.5).toFixed(1);
        return (
          `<rect x="${rx.toFixed(1)}" y="${ry.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}" rx="1.6" fill="var(--bg)" stroke="var(--border-strong)" stroke-width="0.6"/>` +
          `<rect x="${rx.toFixed(1)}" y="${ry.toFixed(1)}" width="2.2" height="${rh.toFixed(1)}" rx="1" fill="${accent}"/>` +
          `<line x1="${(rx + 4.2).toFixed(1)}" y1="${lineY}" x2="${(rx + 4.2 + Number(lineW) * 0.65).toFixed(1)}" y2="${lineY}" stroke="var(--text-muted)" stroke-width="0.9" stroke-opacity="0.55" stroke-linecap="round"/>`
        );
      }).join('');
      const borderColor = group.hasConflict
        ? 'rgba(220,130,126,0.85)'
        : group.isActive
          ? 'rgba(128,169,216,0.8)'
          : 'rgba(160,160,154,0.3)';
      return `<svg class="board-switcher-svg" width="80" height="48" viewBox="0 0 80 48" aria-hidden="true">` +
        `<rect x="0.75" y="0.75" width="78.5" height="46.5" rx="5.25" fill="var(--board-surface)" stroke="${borderColor}" stroke-width="1.1"/>` +
        cards +
        `</svg>`;
    }

    function renderPivotStrip() {
      if (!dom || !dom.topHud) return;
      if (dom.pivotStrip) {
        dom.pivotStrip.style.display = 'none';
        dom.pivotStrip.innerHTML = '';
      }
      if (!lastBoardVm) {
        dom.topHud.style.display = 'none';
        dom.topHud.innerHTML = '';
        if (dom.quickHud) {
          dom.quickHud.style.display = 'none';
          dom.quickHud.innerHTML = '';
        }
        return;
      }
      const l = labels();
      const isGlobal = isGlobalBoard();
      const pivots = Array.isArray(lastBoardVm.pivots) ? lastBoardVm.pivots : [];
      const blocks = Array.isArray(lastBoardVm.blocks) ? lastBoardVm.blocks : [];
      const attentionIds = Array.isArray(lastBoardVm.attentionCardIds) ? lastBoardVm.attentionCardIds : [];
      const summary = String(lastBoardVm.summary || '').trim();
      const hasRealContent = Boolean(summary || pivots.length > 0);
      if ((!isGlobal && (!lastIsBound || lastNodesLen === 0)) || (isGlobal && blocks.length === 0)) {
        dom.topHud.style.display = 'none';
        dom.topHud.innerHTML = '';
        if (dom.quickHud) {
          dom.quickHud.style.display = 'none';
          dom.quickHud.innerHTML = '';
        }
        return;
      }
      dom.topHud.style.display = 'flex';

      const selCard = selectedCardId && lastLayout && lastLayout.cardMap ? lastLayout.cardMap[selectedCardId] : null;
      const curBlkId = (selCard && selCard.blockId) || lastFocusedBlockId || lastBoardVm.activeBlockId || (blocks[0] && blocks[0].id);
      const curBlkIdx = Math.max(0, blocks.findIndex((b) => b.id === curBlkId));
      const curBlk = blocks[curBlkIdx] || null;
      const curBlkTitle = curBlk
        ? (curBlk.title || l.stageFallback(curBlk.fallbackStageIndex > 0 ? curBlk.fallbackStageIndex : curBlkIdx + 1))
        : '';

      const crumbParts = [];
      if (lastDrillContext && lastDrillContext.rootLabel) {
        crumbParts.push(
          `<span class="board-crumb-link" data-board-exit-drill="1" role="button" tabindex="0" title="${escapeHtml(l.backToGlobal)}">${escapeHtml(lastDrillContext.rootLabel)}</span>`
        );
        crumbParts.push('<span class="board-crumb-sep">/</span>');
        crumbParts.push(`<span class="board-crumb-seg">${escapeHtml(lastDrillContext.sessionTitle || lastSessionTitle || '')}</span>`);
      } else if (isGlobal) {
        crumbParts.push(`<span class="board-crumb-seg is-root">${escapeHtml(l.globalRoot)}</span>`);
        if (curBlkTitle) {
          crumbParts.push('<span class="board-crumb-sep">/</span>');
          crumbParts.push(`<span class="board-crumb-seg">${escapeHtml(curBlkTitle)}</span>`);
        }
      } else {
        const rootTitle = String(lastSessionTitle || '').trim() || (l.zh ? '当前会话' : 'Session');
        crumbParts.push(`<span class="board-crumb-seg is-root">${escapeHtml(rootTitle)}</span>`);
        if (curBlkTitle) {
          crumbParts.push('<span class="board-crumb-sep">/</span>');
          crumbParts.push(`<span class="board-crumb-seg">${escapeHtml(curBlkTitle)}</span>`);
        }
      }
      if (selCard) {
        const cTag = selCard.turn > 0 ? formatTurn(selCard.turn) : (selCard.title || '');
        crumbParts.push('<span class="board-crumb-sep">/</span>');
        crumbParts.push(`<span class="board-crumb-seg is-leaf">${escapeHtml(cTag)}</span>`);
      }

      const isLive = Boolean(lastBoardVm.hasRunningTask);
      const hasOutcome = Boolean(lastBoardVm && lastBoardVm.outcome);
      const isDrawerOpen = pivotsDrawerOpen === null ? false : pivotsDrawerOpen;

      const quickBtns = [];
      if (blocks.length > 0) {
        quickBtns.push(
          `<button type="button" class="board-hud-chip is-current${isLive ? ' is-live' : ''}" data-board-cmd="focus-current" title="${escapeHtml(l.locateCurrentTip)}">` +
            (isLive ? '<span class="board-live-dot"></span>' : (ICON_TARGET || '')) +
            `<span>${escapeHtml(isLive ? l.locateCurrentLive : l.locateCurrent)}</span>` +
          `</button>`
        );
      }
      if (attentionIds.length > 0) {
        quickBtns.push(
          `<button type="button" class="board-hud-chip is-attention" data-board-cmd="focus-attention" title="${escapeHtml(l.locateAttentionTip)}">` +
            `<span>${escapeHtml(l.locateAttention)}</span>` +
            `<span class="board-loc-cnt">${attentionIds.length}</span>` +
          `</button>`
        );
      }
      if (hasRealContent) {
        quickBtns.push(
          `<button type="button" class="board-hud-chip is-pivots${isDrawerOpen ? ' is-open' : ''}" data-pivot-toggle="1" title="${escapeHtml(isDrawerOpen ? l.collapse : l.expand)}">` +
            `${isDrawerOpen ? ICON_CHEVRON_DOWN : ICON_CHEVRON_RIGHT}` +
            `<span>${escapeHtml(l.pivotsTitle)}${pivots.length > 0 ? ` (${pivots.length})` : ''}</span>` +
          `</button>`
        );
      }
      if (hasOutcome) {
        quickBtns.push(
          `<button type="button" class="board-hud-chip is-outcome" data-board-cmd="focus-outcome">${escapeHtml(l.outcomeJump)}</button>`
        );
      }

      let draftHintHtml = '';
      if (!hasRealContent && lastBoardVm.isFallback && !isGlobal) {
        draftHintHtml = `<div class="board-draft-pill">${escapeHtml(isRefiningFlag ? l.draftRefiningBadge : l.draftBadge)}</div>`;
      }

      let switcherHtml = '';
      if (switcherOpen) {
        const engine = getLayoutEngine();
        const groups = engine && typeof engine.buildSwitcherGroups === 'function'
          ? engine.buildSwitcherGroups(lastLayout, lastBoardVm)
          : [];
        const activeId = lastBoardVm.activeBlockId || (blocks[blocks.length - 1] && blocks[blocks.length - 1].id);
        const hasExpandedOther = blocks.some((b) => b.id !== activeId && !collapsedBlockIds.has(b.id));
        const rowsHtml = groups.map((g) => {
          const title = g.title || l.stageFallback(g.index + 1);
          const statParts = [l.cardCount(g.cardCount)];
          if (g.doneCount > 0) statParts.push(l.statusDoneCount(g.doneCount));
          if (g.attentionCount > 0) statParts.push(l.statusAttentionCount(g.attentionCount));
          if (g.activeCount > 0) statParts.push(l.statusActiveCount(g.activeCount));
          if (g.openCount > 0) statParts.push(l.statusOpenCount(g.openCount));
          const isCur = g.blockId === curBlkId;
          const drillBtn = isGlobal && typeof onDrillSession === 'function' && g.sourceSessionId
            ? `<button type="button" class="board-sw-drill-btn" data-board-drill-session="${escapeHtml(g.sourceSessionId)}" title="${escapeHtml(l.drillSession)}">${escapeHtml(l.drillSession)}</button>`
            : '';
          return [
            `<div class="board-switcher-row${isCur ? ' is-current' : ''}${g.hasConflict ? ' is-conflict' : ''}" data-board-focus-block="${escapeHtml(g.blockId)}" role="button" tabindex="0">`,
            `  <div class="board-switcher-thumb">${renderMiniThumbSvg(g)}</div>`,
            `  <div class="board-switcher-meta">`,
            `    <div class="board-switcher-title">${escapeHtml(title)}${g.hasConflict ? ` <span class="board-conflict-tag">${escapeHtml(l.globalConflictBadge)}</span>` : ''}</div>`,
            `    <div class="board-switcher-sub">${escapeHtml(statParts.join(' · '))}</div>`,
            `  </div>`,
            drillBtn,
            `</div>`
          ].join('');
        }).join('');
        const footBtns = [];
        if (blocks.length >= 2) {
          footBtns.push(`<button type="button" class="board-sw-foot-btn" data-board-cmd="collapse-others">${escapeHtml(hasExpandedOther ? l.collapseOthers : l.expandAllBlocks)}</button>`);
        }
        if (lastDrillContext && typeof onExitDrill === 'function') {
          footBtns.push(`<button type="button" class="board-sw-foot-btn is-back" data-board-exit-drill="1">← ${escapeHtml(l.backToGlobal)}</button>`);
        }
        switcherHtml = [
          `<div class="board-switcher-pop" data-board-switcher-pop role="dialog">`,
          `  <div class="board-switcher-list">${rowsHtml}</div>`,
          footBtns.length > 0 ? `  <div class="board-switcher-foot">${footBtns.join('')}</div>` : '',
          `</div>`
        ].join('');
      }

      let drawerHtml = '';
      if (hasRealContent && isDrawerOpen && !switcherOpen) {
        const chipsHtml = pivots
          .map((p) => {
            const arrowText = p.from && p.to ? `${p.from} → ${p.to}` : p.to || p.from || p.reason;
            const isAct = selectedCardId === p.nodeId;
            return `<button type="button" class="board-pivot-chip${isAct ? ' is-active' : ''}" data-pivot-node="${escapeHtml(p.nodeId)}" title="${escapeHtml(p.reason || arrowText)}">${escapeHtml(arrowText)}</button>`;
          })
          .join('');
        drawerHtml = `<div class="board-pivot-float" data-board-pivot-float>${summary ? `<span class="board-pivot-summary">${escapeHtml(summary)}</span>` : ''}${chipsHtml ? `<div class="board-pivot-chips">${chipsHtml}</div>` : ''}</div>`;
      }

      dom.topHud.innerHTML = [
        `<button type="button" class="board-breadcrumb-pill${switcherOpen ? ' is-open' : ''}" data-board-switcher-toggle="1" title="${escapeHtml(l.switcherTip)}" aria-expanded="${switcherOpen ? 'true' : 'false'}">`,
        `  <span class="board-crumb-trail">${crumbParts.join('')}</span>`,
        `  <span class="board-crumb-caret">${switcherOpen ? (ICON_CHEVRON_UP || ICON_CHEVRON_DOWN) : ICON_CHEVRON_DOWN}</span>`,
        `</button>`,
        switcherHtml,
        drawerHtml,
        draftHintHtml
      ].join('');

      if (dom.quickHud) {
        if (quickBtns.length > 0) {
          dom.quickHud.style.display = 'flex';
          dom.quickHud.innerHTML = `<div class="board-hud-chips">${quickBtns.join('')}</div>`;
        } else {
          dom.quickHud.style.display = 'none';
          dom.quickHud.innerHTML = '';
        }
      }
    }

    function renderDock() {
      if (!dom || !dom.controls) return;
      const l = labels();
      const mode = (lastLayout && lastLayout.mode) || 'vertical';
      if (dom.stepPrevBtn) {
        dom.stepPrevBtn.innerHTML = ICON_CHEVRON_LEFT || '‹';
        dom.stepPrevBtn.title = l.stepPrev;
        dom.stepPrevBtn.setAttribute('aria-label', l.stepPrev);
        dom.stepPrevBtn.disabled = lastTicks.length === 0;
      }
      if (dom.stepNextBtn) {
        dom.stepNextBtn.innerHTML = ICON_CHEVRON_RIGHT || '›';
        dom.stepNextBtn.title = l.stepNext;
        dom.stepNextBtn.setAttribute('aria-label', l.stepNext);
        dom.stepNextBtn.disabled = lastTicks.length === 0;
      }
      if (dom.modeBtn) {
        dom.modeBtn.innerHTML = mode === 'vertical' ? ICON_ORIENT_HORIZONTAL : ICON_ORIENT_VERTICAL;
        dom.modeBtn.title = mode === 'vertical' ? l.toHorizontal : l.toVertical;
        dom.modeBtn.setAttribute('aria-label', dom.modeBtn.title);
      }
      if (dom.fitBtn) {
        dom.fitBtn.innerHTML = ICON_OVERVIEW_EXPAND || ICON_FIT_VIEW;
        dom.fitBtn.title = l.fit;
        dom.fitBtn.setAttribute('aria-label', l.fit);
      }
      if (dom.zoomToggleBtn) {
        dom.zoomToggleBtn.title = l.zoomMenuTip;
        dom.zoomToggleBtn.setAttribute('aria-expanded', zoomPopOpen ? 'true' : 'false');
        dom.zoomToggleBtn.classList.toggle('is-open', zoomPopOpen);
      }
      if (dom.zoomCaret) {
        dom.zoomCaret.innerHTML = zoomPopOpen ? ICON_CHEVRON_DOWN : (ICON_CHEVRON_UP || ICON_CHEVRON_DOWN);
      }
      if (dom.dockCountBtn) {
        dom.dockCountBtn.textContent =
          focusedTickIdx >= 0 && lastTicks.length > 0
            ? `${focusedTickIdx + 1}/${lastTicks.length}`
            : l.cardCount(lastTicks.length);
        dom.dockCountBtn.title = l.fit;
      }
      if (dom.ticksTrack) {
        dom.ticksTrack.setAttribute('aria-valuemin', '1');
        dom.ticksTrack.setAttribute('aria-valuemax', String(Math.max(1, lastTicks.length)));
        dom.ticksTrack.setAttribute('aria-valuenow', String(focusedTickIdx >= 0 ? focusedTickIdx + 1 : 1));
        dom.ticksTrack.innerHTML = lastTicks
          .map((tk, idx) => {
            const isAct = idx === focusedTickIdx;
            const isHov = idx === scrubHoverIdx;
            const cls = [
              'board-tick',
              `is-tone-${tk.tone || 'neutral'}`,
              isAct ? 'is-active' : '',
              isHov ? 'is-hover' : ''
            ].filter(Boolean).join(' ');
            const tip = `${tk.turn > 0 ? formatTurn(tk.turn) + ' ' : ''}${tk.title}`;
            return `<button type="button" class="${cls}" data-tick-idx="${idx}" data-tick-card="${escapeHtml(tk.cardId)}" title="${escapeHtml(tip)}" aria-label="${escapeHtml(tip)}"></button>`;
          })
          .join('');
        if (focusedTickIdx >= 0) {
          const actEl = dom.ticksTrack.querySelector(`[data-tick-idx="${focusedTickIdx}"]`);
          if (actEl && typeof actEl.scrollIntoView === 'function') {
            actEl.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          }
        }
      }
      updateZoomReadout();
    }

    function renderScrubCard() {
      if (!dom || !dom.scrubCard) return;
      if (scrubHoverIdx < 0 || scrubHoverIdx >= lastTicks.length || zoomPopOpen) {
        dom.scrubCard.style.display = 'none';
        dom.scrubCard.innerHTML = '';
        return;
      }
      const tk = lastTicks[scrubHoverIdx];
      const l = labels();
      const stMeta = getStatusMeta(tk.effectiveStatus);
      const stepLbl = tk.stepKind ? l.stepLabel(tk.stepKind) : '';
      const turnText = tk.isBranch ? '↳' : tk.turn > 0 ? formatTurn(tk.turn) : '';
      const bodyPreview = tk.conclusion || tk.why || '';
      const footLeft = `${turnText ? turnText + ' · ' : ''}${tk.blockTitle || tk.sourceSessionTitle || tk.title}`;
      const stText = l.zh ? (stMeta.zhLabel || stMeta.label) : stMeta.label;

      dom.scrubCard.style.display = 'flex';
      dom.scrubCard.innerHTML = [
        `<div class="board-scrub-body is-c-${escapeHtml(tk.stepColorKey || tk.blockColorKey || 'gray')}">`,
        `  <div class="board-scrub-head">`,
        `    <span style="color:${stMeta.color};display:inline-flex;flex-shrink:0">${renderStatusSvg(tk.effectiveStatus, false, 11)}</span>`,
        turnText ? `    <span class="board-scrub-turn">${escapeHtml(turnText)}</span>` : '',
        stepLbl ? `    <span class="board-step-chip is-c-${escapeHtml(tk.stepColorKey || 'gray')}">${escapeHtml(stepLbl)}</span>` : '',
        `  </div>`,
        `  <div class="board-scrub-title">${escapeHtml(tk.title)}</div>`,
        bodyPreview ? `  <div class="board-scrub-desc">${escapeHtml(bodyPreview)}</div>` : '',
        `</div>`,
        `<div class="board-scrub-foot">`,
        `  <span class="board-scrub-foot-l">${escapeHtml(footLeft)}</span>`,
        `  <span class="board-scrub-foot-st" style="color:${stMeta.color}">${escapeHtml(stText)}</span>`,
        `</div>`
      ].join('');

      // Align preview directly above hovered tick, clamped inside dock-wrap/viewport
      const tickEl = dom.ticksTrack && dom.ticksTrack.querySelector(`[data-tick-idx="${scrubHoverIdx}"]`);
      const wrapRect = dom.controls && dom.controls.getBoundingClientRect();
      const vpRect = dom.viewport && dom.viewport.getBoundingClientRect();
      if (tickEl && wrapRect && vpRect) {
        const tRect = tickEl.getBoundingClientRect();
        const cardW = 212;
        const centerRel = tRect.left + tRect.width / 2 - wrapRect.left;
        const minLeft = vpRect.left - wrapRect.left + 8;
        const maxLeft = vpRect.right - wrapRect.left - cardW - 8;
        const clampedLeft = Math.max(minLeft, Math.min(maxLeft, centerRel - cardW / 2));
        dom.scrubCard.style.left = `${Math.round(clampedLeft)}px`;
      }
    }

    function renderZoomPopover() {
      if (!dom || !dom.zoomPop) return;
      if (!zoomPopOpen) {
        dom.zoomPop.style.display = 'none';
        dom.zoomPop.innerHTML = '';
        return;
      }
      const l = labels();
      const effectiveDetail = getEffectiveDetailMode();
      const canToggleDetail = Boolean(
        lastBoardVm &&
          lastBoardVm.spineStats &&
          (lastBoardVm.spineStats.routineCount > 0 || lastBoardVm.spineStats.branchCount > 0)
      );
      const pct = `${Math.round(cam.zoom * 100)}%`;
      const presets = [0.5, 0.75, 1, 1.5];
      dom.zoomPop.style.display = 'flex';
      dom.zoomPop.innerHTML = [
        `<div class="board-zp-row">`,
        `  <button type="button" class="board-zp-btn" data-board-cmd="zoom-out" title="${escapeHtml(l.zoomOut)}">${ICON_MINUS}</button>`,
        `  <button type="button" class="board-zp-pct" data-board-cmd="zoom-reset" title="${escapeHtml(l.zoomReset)}">${pct}</button>`,
        `  <button type="button" class="board-zp-btn" data-board-cmd="zoom-in" title="${escapeHtml(l.zoomIn)}">${ICON_PLUS}</button>`,
        `</div>`,
        `<div class="board-zp-presets">`,
        presets.map((p) => `<button type="button" class="board-zp-preset${Math.abs(cam.zoom - p) < 0.04 ? ' is-active' : ''}" data-board-zoom-preset="${p}">${Math.round(p * 100)}%</button>`).join(''),
        `</div>`,
        canToggleDetail
          ? `<div class="board-zp-seg" role="tablist">` +
            `<button type="button" class="board-zp-seg-btn${effectiveDetail === 'spine' ? ' is-active' : ''}" data-board-detail="spine">${escapeHtml(l.modeSpine)}</button>` +
            `<button type="button" class="board-zp-seg-btn${effectiveDetail === 'full' ? ' is-active' : ''}" data-board-detail="full">${escapeHtml(l.modeFull)}</button>` +
            `</div>`
          : '',
        `<div class="board-zp-actions">`,
        `  <button type="button" class="board-zp-item" data-board-cmd="fit">${ICON_FIT_VIEW}<span>${escapeHtml(l.fit)}</span></button>`,
        `  <button type="button" class="board-zp-item" data-board-cmd="copy-mermaid">${ICON_MERMAID}<span>${escapeHtml(l.copyMermaid)}</span></button>`,
        `</div>`
      ].join('');
    }

    function renderControls() {
      renderDock();
      renderZoomPopover();
      renderScrubCard();
    }

    function renderInspector() {
      if (!dom) return;
      if (!selectedCardId || !lastLayout || !lastLayout.cardMap[selectedCardId]) {
        dom.inspector.style.display = 'none';
        dom.inspector.innerHTML = '';
        stageEl.classList.remove('has-inspector');
        return;
      }
      const card = lastLayout.cardMap[selectedCardId];
      const l = labels();
      const stMeta = getStatusMeta(card.effectiveStatus);
      const stepLabel = card.stepKind ? l.stepLabel(card.stepKind) : '';
      const turnText = card.isBranch ? '↳' : card.turn > 0 ? formatTurn(card.turn) : '';
      const files = Array.isArray(card.touchedFiles) ? card.touchedFiles : [];
      const firstFile = files[0] || '';
      const isGlobal = isGlobalBoard();
      const branchConvId = card.isBranch && card.branchMeta && card.branchMeta.conversationId
        ? String(card.branchMeta.conversationId)
        : '';
      const globalConvId = isGlobal && card.sourceSessionId ? String(card.sourceSessionId) : '';
      const targetConvId = branchConvId || globalConvId;
      const isOtherSession = Boolean(isGlobal && card.sourceSessionId && card.sourceSessionId !== lastRealConvId);

      const metaRows = [];
      if (isGlobal && card.sourceSessionTitle) {
        metaRows.push(`<div class="board-insp-line"><span class="board-insp-key">${escapeHtml(l.zh ? '会话' : 'Chat')}</span><span class="board-insp-val">${escapeHtml(card.sourceSessionTitle)}</span></div>`);
      }
      if (card.conclusion) {
        metaRows.push(`<div class="board-insp-line"><span class="board-insp-key">${escapeHtml(l.concLabel)}</span><span class="board-insp-val">${escapeHtml(card.conclusion)}</span></div>`);
      }
      if (card.why) {
        metaRows.push(`<div class="board-insp-line is-why"><span class="board-insp-key">${escapeHtml(l.whyLabel)}</span><span class="board-insp-val">${escapeHtml(card.why)}</span></div>`);
      } else if (card.reasoningPreview) {
        metaRows.push(`<div class="board-insp-line is-thinking"><span class="board-insp-key">${escapeHtml(l.thinkingLabel)}</span><span class="board-insp-val">${escapeHtml(card.reasoningPreview)}</span></div>`);
      }

      const acts = [
        `<button type="button" class="board-insp-btn" data-insp-cmd="quote">${ICON_QUOTE}<span>${escapeHtml(isGlobal ? l.globalQuoteToCurrent : l.quote)}</span></button>`
      ];
      if (isGlobal && typeof onDrillSession === 'function' && card.sourceSessionId) {
        acts.push(`<button type="button" class="board-insp-btn" data-board-drill-session="${escapeHtml(card.sourceSessionId)}"><span>${escapeHtml(l.drillSession)}</span></button>`);
      }
      if (!isOtherSession) {
        acts.push(`<button type="button" class="board-insp-btn" data-insp-cmd="reveal">${escapeHtml(l.reveal)}</button>`);
      }
      if (firstFile) {
        acts.push(`<button type="button" class="board-insp-btn" data-insp-cmd="open-file" data-insp-path="${escapeHtml(firstFile)}">${ICON_FILE}<span>${escapeHtml(l.openFile)}</span></button>`);
      }
      if (targetConvId) {
        acts.push(`<button type="button" class="board-insp-btn" data-insp-cmd="open-conv" data-insp-conv="${escapeHtml(targetConvId)}">${ICON_EXTERNAL}<span>${escapeHtml(isGlobal ? l.globalOpenSession : l.openChat)}</span></button>`);
      }

      dom.inspector.style.display = 'flex';
      stageEl.classList.add('has-inspector');
      dom.inspector.innerHTML = [
        `<div class="board-insp-head">`,
        `  <span class="board-insp-title-wrap">`,
        `    <span style="color:${stMeta.color};display:inline-flex;flex-shrink:0">${renderStatusSvg(card.effectiveStatus, false, 13)}</span>`,
        turnText ? `<span class="board-insp-turn">${escapeHtml(turnText)}</span>` : '',
        stepLabel ? `<span class="board-step-chip is-c-${escapeHtml(card.stepColorKey || 'gray')}">${escapeHtml(stepLabel)}</span>` : '',
        `    <span class="board-insp-title">${escapeHtml(card.title)}</span>`,
        `  </span>`,
        `  <button type="button" class="board-insp-close" data-insp-cmd="close" aria-label="${escapeHtml(l.close)}">×</button>`,
        `</div>`,
        metaRows.length > 0 ? `<div class="board-insp-body">${metaRows.join('')}</div>` : '',
        `<div class="board-insp-actions">${acts.join('')}</div>`
      ].join('');
    }

    function renderCanvas(optsRender = {}) {
      if (!ensureDom()) return;
      const engine = getLayoutEngine();
      const l = labels();
      const isGlobal = isGlobalBoard();
      const hasCards = Boolean(lastBoardVm && Array.isArray(lastBoardVm.cards) && lastBoardVm.cards.length > 0);

      if (!hasCards || (!isGlobal && (!lastIsBound || lastNodesLen === 0))) {
        dom.world.style.display = 'none';
        dom.controls.style.display = 'none';
        dom.topHud.style.display = 'none';
        if (dom.quickHud) dom.quickHud.style.display = 'none';
        dom.empty.style.display = 'flex';
        dom.empty.textContent = isGlobal ? l.globalEmpty : (!lastIsBound ? l.emptyUnbound : l.emptyWait);
        lastTicks = [];
        selectedCardId = null;
        focusedTickIdx = -1;
        renderInspector();
        return;
      }

      dom.world.style.display = 'block';
      dom.controls.style.display = 'flex';
      dom.empty.style.display = 'none';
      stageEl.classList.toggle('is-refining-board', Boolean(isRefiningFlag && !isStreamingPreviewFlag));

      const vp = getViewportSize();
      if (vp.w < 40 || vp.h < 40) {
        pendingAutoFit = true;
      }
      const effectiveViewportW = vp.w > 40 ? vp.w : (stageEl.clientWidth || window.innerWidth || 380);
      const effectiveViewportH = vp.h > 40 ? vp.h : (stageEl.clientHeight || window.innerHeight || 640);
      const prevMode = lastLayout ? lastLayout.mode : '';

      const matchSet = new Set();
      if (lastFilterActive) {
        for (const c of lastBoardVm.cards) {
          if (lastMatchesFn(c)) matchSet.add(c.id);
        }
      }

      const activeDetailMode = getEffectiveDetailMode();
      lastLayout = engine
        ? engine.computeBoardLayout(lastBoardVm, {
            mode: layoutModeOverride || 'auto',
            viewportW: effectiveViewportW,
            viewportH: effectiveViewportH,
            detailMode: activeDetailMode,
            expandedClusters,
            collapsedBlockIds,
            forceExpandCardIds: lastFilterActive ? matchSet : null,
            includeOutcome: true
          })
        : null;
      if (!lastLayout) return;
      lastLayoutVp = { w: effectiveViewportW, h: effectiveViewportH };

      lastTicks = engine && typeof engine.buildScrubberTicks === 'function'
        ? engine.buildScrubberTicks(lastLayout, lastBoardVm)
        : [];
      if (selectedCardId && !lastLayout.cardMap[selectedCardId]) {
        selectedCardId = null;
      }
      syncFocusedTickFromCard(selectedCardId);

      dom.world.style.width = `${lastLayout.width}px`;
      dom.world.style.height = `${lastLayout.height}px`;
      dom.svg.setAttribute('width', String(lastLayout.width));
      dom.svg.setAttribute('height', String(lastLayout.height));
      dom.svg.setAttribute('viewBox', `0 0 ${lastLayout.width} ${lastLayout.height}`);

      const orderedEdges = [
        ...lastLayout.edges.filter((e) => !e.isSemantic),
        ...lastLayout.edges.filter((e) => e.isSemantic)
      ];
      const connectorPaths = [
        ...(lastLayout.branchClusters || [])
          .filter((cl) => cl.connectorPath)
          .map((cl) => `<path class="board-branch-rail" d="${cl.connectorPath}" fill="none"/>`),
        ...lastLayout.cards
          .filter((c) => c.connectorPath)
          .map((c) => `<path class="board-branch-rail" d="${c.connectorPath}" fill="none"/>`)
      ].join('');
      dom.svg.innerHTML = connectorPaths + orderedEdges
        .map((e) => {
          const isDim = lastFilterActive && !matchSet.has(e.fromNodeId) && !matchSet.has(e.toNodeId);
          const cls = [
            'board-edge-group',
            `is-edge-${e.type}`,
            e.isSemantic ? 'is-semantic' : 'is-backbone',
            isDim ? 'is-board-dimmed' : ''
          ].filter(Boolean).join(' ');
          const dashAttr = EDGE_DASH.has(e.type) ? ' stroke-dasharray="5 3.5"' : '';
          return `<g class="${cls}" data-board-edge="${escapeHtml(e.id)}"><path class="board-edge-line" d="${e.path}"${dashAttr} fill="none"/><path class="board-edge-arrow" d="${e.arrowPath}"/></g>`;
        })
        .join('');

      dom.edgeLabelsLayer.innerHTML = orderedEdges
        .filter((e) => e.isSemantic && e.label)
        .map((e) => {
          const isDim = lastFilterActive && !matchSet.has(e.fromNodeId) && !matchSet.has(e.toNodeId);
          return `<span class="board-edge-label is-edge-${escapeHtml(e.type)}${e.lane >= 0 ? ' is-detour' : ''}${isDim ? ' is-board-dimmed' : ''}" data-board-edge-label="${escapeHtml(e.id)}" style="left:${e.labelPos.x}px;top:${e.labelPos.y}px;">${escapeHtml(e.label)}</span>`;
        })
        .join('');

      dom.blocksLayer.innerHTML = lastLayout.blocks
        .map((blk, blkIdx) => {
          const phaseLbl = blk.phase ? l.phaseLabel(blk.phase) : '';
          const stageNum = blk.fallbackStageIndex > 0 ? blk.fallbackStageIndex : blkIdx + 1;
          const idxBadge = String(blkIdx + 1).padStart(2, '0');
          const blkTitle = blk.title || l.stageFallback(stageNum);
          const isCol = Boolean(blk.isCollapsed);
          const blkCls = [
            'board-block',
            `is-c-${blk.colorKey || 'gray'}`,
            blk.isSynthetic ? 'is-synthetic' : '',
            blk.isActive ? 'is-active' : '',
            blk.hasConflict ? 'is-conflict' : '',
            isCol ? 'is-collapsed' : ''
          ].filter(Boolean).join(' ');
          const rangeHtml = blk.turnRange
            ? `<span class="board-block-range">${escapeHtml(blk.turnRange)}</span>`
            : '';
          const conflictPillHtml = blk.hasConflict
            ? `<span class="board-conflict-tag">${escapeHtml(l.globalConflictBadge)}</span>`
            : '';
          const drillBtnHtml = isGlobal && typeof onDrillSession === 'function' && blk.sourceSessionId
            ? `<button type="button" class="board-block-drill-btn" data-board-drill-session="${escapeHtml(blk.sourceSessionId)}" title="${escapeHtml(l.drillSession)}" aria-label="${escapeHtml(l.drillSession)}">${escapeHtml(l.drillSession)}</button>`
            : '';
          const openConvBtnHtml = isGlobal && blk.sourceSessionId
            ? `<button type="button" class="board-block-open-btn" data-board-open-conv="${escapeHtml(blk.sourceSessionId)}" title="${escapeHtml(l.globalOpenSession)}" aria-label="${escapeHtml(l.globalOpenSession)}">${ICON_EXTERNAL || '↗'}</button>`
            : '';
          const activePillHtml = blk.isActive
            ? `<span class="board-block-active-pill">${escapeHtml(blk.hasDoing ? l.stageActiveBadge : l.stageCurrentBadge)}</span>`
            : '';
          const foldBtnHtml =
            `<button type="button" class="board-block-fold-btn" data-board-fold-block="${escapeHtml(blk.id)}" title="${escapeHtml(isCol ? l.expandBlock : l.collapseBlock)}" aria-label="${escapeHtml(isCol ? l.expandBlock : l.collapseBlock)}">${isCol ? ICON_CHEVRON_RIGHT : ICON_CHEVRON_DOWN}</button>`;
          if (isCol) {
            const metaText = l.collapsedSummary(blk.cardCount || 0, blk.decisionCount || 0, blk.pivotCount || 0);
            return [
              `<div class="${blkCls}" data-board-block="${escapeHtml(blk.id)}" data-board-focus-block="${escapeHtml(blk.id)}" style="left:${blk.x}px;top:${blk.y}px;width:${blk.w}px;height:${blk.h}px;">`,
              `  <div class="board-block-head"${isGlobal && blk.sourceSessionId ? ` data-board-block-session="${escapeHtml(blk.sourceSessionId)}"` : ''}>`,
              !isGlobal ? `    <span class="board-block-idx">${idxBadge}</span>` : '',
              phaseLbl && !isGlobal ? `    <span class="board-phase-pill is-c-${escapeHtml(blk.colorKey || 'gray')}">${escapeHtml(phaseLbl)}</span>` : '',
              `    <span class="board-block-title" title="${escapeHtml(blkTitle)}">${escapeHtml(blkTitle)}</span>`,
              `    ${conflictPillHtml}`,
              `    ${activePillHtml}`,
              !isGlobal ? `    ${rangeHtml}` : '',
              `    ${drillBtnHtml}`,
              `    ${openConvBtnHtml}`,
              `    ${foldBtnHtml}`,
              `  </div>`,
              `  <div class="board-block-collapsed-meta">${escapeHtml(metaText)}${blk.summary ? ` · ${escapeHtml(blk.summary)}` : ''}</div>`,
              `</div>`
            ].join('');
          }
          const sumHtml = blk.summary
            ? `<div class="board-block-summary" title="${escapeHtml(blk.summary)}">${escapeHtml(blk.summary)}</div>`
            : '';
          return [
            `<div class="${blkCls}" data-board-block="${escapeHtml(blk.id)}" style="left:${blk.x}px;top:${blk.y}px;width:${blk.w}px;height:${blk.h}px;">`,
            `  <div class="board-block-head" data-board-focus-block="${escapeHtml(blk.id)}"${isGlobal && blk.sourceSessionId ? ` data-board-block-session="${escapeHtml(blk.sourceSessionId)}"` : ''} title="${escapeHtml(l.locateStageTip)}">`,
            !isGlobal ? `    <span class="board-block-idx">${idxBadge}</span>` : '',
            phaseLbl && !isGlobal ? `    <span class="board-phase-pill is-c-${escapeHtml(blk.colorKey || 'gray')}">${escapeHtml(phaseLbl)}</span>` : '',
            `    <span class="board-block-title" title="${escapeHtml(blkTitle)}">${escapeHtml(blkTitle)}</span>`,
            `    ${conflictPillHtml}`,
            `    ${activePillHtml}`,
            !isGlobal ? `    ${rangeHtml}` : '',
            `    ${drillBtnHtml}`,
            `    ${openConvBtnHtml}`,
            `    ${foldBtnHtml}`,
            !isGlobal ? `    <button type="button" class="board-block-copy-btn" data-board-copy-block="${escapeHtml(blk.id)}" title="${escapeHtml(l.copyStage)}" aria-label="${escapeHtml(l.copyStage)}">${ICON_COPY || ''}</button>` : '',
            `  </div>`,
            `  ${sumHtml}`,
            `</div>`
          ].join('');
        })
        .join('');

      const cardsHtml = lastLayout.cards
        .map((c) => {
          const stMeta = getStatusMeta(c.effectiveStatus);
          const roleLabel = c.isBranch
            ? (c.branchRoleKey
                ? l.branchRoleLabel(c.kind === 'swarm' && c.branchRoleKey === 'worker' ? 'swarm' : c.branchRoleKey)
                : (l.zh ? c.branchRoleZh : c.branchRoleEn))
            : '';
          const stepLbl = c.stepKind ? l.stepLabel(c.stepKind) : roleLabel;
          const isMatch = !lastFilterActive || matchSet.has(c.id);
          const cls = [
            'board-card',
            `is-c-${c.stepColorKey || 'gray'}`,
            c.isBranch ? 'is-branch' : '',
            c.isMiniBranch ? 'is-mini-branch' : '',
            c.salience === 'spine' ? 'is-spine-card' : '',
            c.isCompact ? 'is-compact-routine' : '',
            c.h < 78 ? 'is-short-card' : '',
            c.isSuperseded ? 'is-superseded' : '',
            c.isTailUnrefined ? 'is-tail' : '',
            c.isStale ? 'is-stale' : '',
            lastFilterActive ? (isMatch ? 'is-spotlit' : 'is-board-dimmed') : ''
          ].filter(Boolean).join(' ');
          const turnBadge = c.isBranch
            ? `<span class="board-card-turn is-branch">${c.kind === 'swarm' ? ICON_SWARM : ICON_SUBAGENT}</span>`
            : c.turn > 0
              ? `<span class="board-card-turn">${escapeHtml(formatTurn(c.turn))}</span>`
              : '';
          const rightIcons = [
            c.isSuperseded ? `<span class="board-superseded-tag">${escapeHtml(l.supersededTag)}</span>` : '',
            c.isTailUnrefined ? `<span class="board-tail-tag">${escapeHtml(l.tailTag)}</span>` : '',
            c.pinned ? `<span class="board-mini-pin">${ICON_PIN_FILLED}</span>` : '',
            c.isStale ? `<span class="board-mini-stale" title="${escapeHtml(l.staleBadge)}">${ICON_STALE}</span>` : ''
          ].filter(Boolean).join('');
          const cueText = !c.isCompact && !c.isMiniBranch ? (c.why || '') : '';
          const cueCls = 'is-why';
          const footParts = [];
          if (!c.isCompact && !c.isMiniBranch) {
            if (c.isBranch) {
              footParts.push(`<span>${escapeHtml(c.kind === 'swarm' ? l.swarmBadge : l.subBadge)}</span>`);
            }
            if (c.verifiedByCommand && !c.isStale) {
              footParts.push(`<span class="board-foot-ok" title="${escapeHtml(l.verifiedTip)}">✓</span>`);
            }
            if (c.touchedFiles && c.touchedFiles.length > 0) {
              footParts.push(`<span class="board-foot-file">${ICON_FILE}<span>${c.touchedFiles.length}</span></span>`);
            }
            if (c.openItems && c.openItems.length > 0) {
              footParts.push(`<span class="board-foot-open">${escapeHtml(l.openItems(c.openItems.length))}</span>`);
            }
          }

          return [
            `<div class="${cls}" data-board-card="${escapeHtml(c.id)}" style="left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px;--card-st-color:${stMeta.color};" tabindex="0" role="button">`,
            `  <div class="board-card-head">`,
            `    <span class="board-card-st" style="color:${stMeta.color}">${renderStatusSvg(c.effectiveStatus, false, 12)}</span>`,
            `    ${turnBadge}`,
            stepLbl ? `    <span class="board-step-chip is-c-${escapeHtml(c.stepColorKey || 'gray')}">${escapeHtml(stepLbl)}</span>` : '',
            `    <span class="board-card-head-spacer"></span>`,
            `    ${rightIcons}`,
            `  </div>`,
            `  <div class="board-card-title">${escapeHtml(c.title)}</div>`,
            c.conclusion ? `  <div class="board-card-conc">${escapeHtml(c.conclusion)}</div>` : '',
            cueText ? `  <div class="board-card-cue ${cueCls}">${escapeHtml(cueText)}</div>` : '',
            footParts.length > 0 ? `  <div class="board-card-foot">${footParts.join('')}</div>` : '',
            `</div>`
          ].join('');
        })
        .join('');

      const pillsHtml = (lastLayout.foldPills || [])
        .map((p) => {
          const preview = (p.titles || []).slice(0, 2).join(' / ');
          return `<button type="button" class="board-fold-pill" data-toggle-cluster="${escapeHtml(p.id)}" style="left:${p.x}px;top:${p.y}px;width:${p.w}px;height:${p.h}px;" title="${escapeHtml((p.titles || []).join(' · '))}">` +
            `<span class="board-fold-pill-cnt">${escapeHtml(l.foldRoutine(p.count))}</span>` +
            (preview ? `<span class="board-fold-pill-prev">${escapeHtml(preview)}</span>` : '') +
            `</button>`;
        })
        .join('');

      const clustersHtml = (lastLayout.branchClusters || [])
        .map((cl) => {
          const cls = `board-branch-cluster${cl.expanded ? ' is-expanded' : ''}${cl.errorCount > 0 ? ' is-warn' : ''}`;
          const text = cl.expanded
            ? l.branchClusterExpanded(cl.count)
            : l.branchClusterCollapsed(cl.count, cl.doneCount, cl.errorCount, cl.activeCount);
          return `<button type="button" class="${cls}" data-toggle-cluster="${escapeHtml(cl.id)}" style="left:${cl.x}px;top:${cl.y}px;width:${cl.w}px;height:${cl.h}px;">` +
            `<span class="board-branch-cluster-ico">${ICON_SUBAGENT}</span>` +
            `<span>${escapeHtml(text)}</span>` +
            `</button>`;
        })
        .join('');

      let outcomeHtml = '';
      if (lastLayout.outcomeRect && lastBoardVm.outcome) {
        const out = lastBoardVm.outcome;
        const r = lastLayout.outcomeRect;
        const badgeParts = [];
        if (out.verifiedCount > 0) badgeParts.push(`<span class="board-out-ok">${out.verifiedCount} ✓</span>`);
        if (out.staleCount > 0) badgeParts.push(`<span class="board-out-stale">${out.staleCount} ${escapeHtml(l.staleBadge)}</span>`);
        const decHtml = (out.decisions || []).length > 0
          ? `<div class="board-out-sec is-out-decisions"><div class="board-out-sec-t">${escapeHtml(l.outcomeDecisions)}</div>` +
            out.decisions.map((d) => `<button type="button" class="board-out-item" data-pivot-node="${escapeHtml(d.nodeId)}"><span class="board-out-turn">${d.turn > 0 ? escapeHtml(formatTurn(d.turn)) : '•'}</span><span class="board-out-text">${escapeHtml(d.title)}</span></button>`).join('') +
            `</div>`
          : '';
        const hasDeliv = (out.deliverableRefs || []).length > 0 || (out.artifacts || []).length > 0 || (out.files || []).length > 0;
        const delivHtml = hasDeliv
          ? `<div class="board-out-sec is-out-deliv"><div class="board-out-sec-t">${escapeHtml(l.outcomeDeliverables)}</div><div class="board-out-chips">` +
            (out.deliverableRefs || []).map((ref) => `<span class="board-out-ref">${escapeHtml(ref)}</span>`).join('') +
            (out.artifacts || []).map((a) => a.path ? `<button type="button" class="board-out-chip" data-insp-cmd="open-file" data-insp-path="${escapeHtml(a.path)}">${escapeHtml(a.label)}</button>` : `<span class="board-out-tag">${escapeHtml(a.label)}</span>`).join('') +
            (out.files || []).slice(0, 6).map((f) => `<button type="button" class="board-out-chip" data-insp-cmd="open-file" data-insp-path="${escapeHtml(f)}">${escapeHtml(String(f).split(/[\\/]/).pop())}</button>`).join('') +
            (out.totalFilesCount > 6 ? `<span class="board-out-more">+${out.totalFilesCount - 6}</span>` : '') +
            `</div></div>`
          : '';
        const openHtml = (out.openItems || []).length > 0
          ? `<div class="board-out-sec is-out-open"><div class="board-out-sec-t">${escapeHtml(l.outcomeOpen)}</div>` +
            out.openItems.slice(0, 4).map((o) => `<button type="button" class="board-out-item is-open" data-pivot-node="${escapeHtml(o.nodeId)}"><span class="board-out-turn">${o.turn > 0 ? escapeHtml(formatTurn(o.turn)) : '○'}</span><span class="board-out-text">${escapeHtml(o.text)}</span></button>`).join('') +
            `</div>`
          : '';
        outcomeHtml = `<div class="board-outcome-card" style="left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px;">` +
          `<div class="board-outcome-head"><span class="board-outcome-title">${escapeHtml(l.outcomeTitle)}</span>${badgeParts.join('')}<span style="flex:1"></span><button type="button" class="board-outcome-copy-btn" data-board-copy-outcome="1">${ICON_COPY || ''}<span>${escapeHtml(l.copyOutcome)}</span></button></div>` +
          decHtml + delivHtml + openHtml +
          `</div>`;
      }

      const compactionDivHtml = (lastLayout.compactionDividers || [])
        .map((cd) => `<div class="board-compaction-div" data-compaction-div="${escapeHtml(cd.id)}" style="left:${cd.x}px;top:${cd.y}px;width:${cd.w}px;"><span>${escapeHtml(l.compactedTag || 'compacted')} #${cd.compactionIndex || 1}</span></div>`)
        .join('');

      dom.cardsLayer.innerHTML = cardsHtml + pillsHtml + clustersHtml + compactionDivHtml + outcomeHtml;

      renderPivotStrip();
      renderControls();
      renderSelectionState();
      renderInspector();

      const nextStructSig = computeLayoutStructSig(lastLayout);
      const shouldAutoFit =
        optsRender.forceFit ||
        !hasFittedOnce ||
        pendingAutoFit ||
        (prevMode && prevMode !== lastLayout.mode) ||
        (!userAdjustedCamera && lastFitStructSig && nextStructSig !== lastFitStructSig);
      if (shouldAutoFit) {
        fitCamera({
          _fromRender: true,
          animate: Boolean(optsRender.animateFit),
          resetFocus: Boolean(optsRender.resetFocus)
        });
      } else {
        applyTransform();
      }
    }

    function pickTickIndexFromClientX(clientX) {
      if (!dom || !dom.ticksTrack || !lastTicks.length) return -1;
      const els = dom.ticksTrack.querySelectorAll('[data-tick-idx]');
      if (!els.length) return -1;
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < els.length; i += 1) {
        const r = els[i].getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const dist = Math.abs(clientX - cx);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = Number(els[i].getAttribute('data-tick-idx'));
        }
      }
      return Number.isFinite(bestIdx) ? bestIdx : -1;
    }

    function syncTickHoverClasses() {
      if (!dom || !dom.ticksTrack) return;
      dom.ticksTrack.querySelectorAll('[data-tick-idx]').forEach((el) => {
        const idx = Number(el.getAttribute('data-tick-idx'));
        el.classList.toggle('is-hover', idx === scrubHoverIdx);
        el.classList.toggle('is-active', idx === focusedTickIdx);
      });
    }

    function bindEvents() {
      dom.viewport.addEventListener('wheel', (e) => {
        if (e.target && e.target.closest && e.target.closest('.board-switcher-pop, .board-zoom-pop, .board-pivot-float')) {
          return;
        }
        const engine = getLayoutEngine();
        if (!engine || !lastLayout) return;
        stopCamAnimation();
        userAdjustedCamera = true;
        e.preventDefault();
        const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 120 : 1;
        const dx = (Number(e.deltaX) || 0) * scale;
        const dy = (Number(e.deltaY) || 0) * scale;
        const rect = dom.viewport.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        if (e.metaKey || e.ctrlKey) {
          const delta = Math.max(-120, Math.min(120, dy));
          const factor = Math.exp(-delta * 0.004);
          cam = engine.zoomedAt(cam, sx, sy, factor);
        } else {
          const worldPt = engine.boardPoint(cam, sx, sy);
          const onBoard =
            typeof engine.isPointOnBoardContent === 'function' &&
            engine.isPointOnBoardContent(lastLayout, worldPt.x, worldPt.y);
          if (onBoard) {
            if (Math.abs(dy) > 0) {
              const delta = Math.max(-120, Math.min(120, dy));
              const factor = Math.exp(-delta * 0.0035);
              cam = engine.zoomedAt(cam, sx, sy, factor);
            } else if (dx !== 0) {
              cam = engine.panned(cam, -dx, 0);
            }
          } else {
            cam = engine.panned(cam, -dx, -dy);
          }
        }
        applyTransform();
      }, { passive: false });

      dom.viewport.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        stopCamAnimation();
        if (e.target && e.target.closest && e.target.closest('.board-controls, .board-dock-wrap, .board-top-hud, .board-quick-hud, .board-block-copy-btn, .board-block-fold-btn, .board-block-drill-btn, .board-block-open-btn, .board-outcome-copy-btn')) return;
        const startedOnCard = Boolean(
          e.target && e.target.closest && e.target.closest('[data-board-card], .board-fold-pill, .board-branch-cluster, .board-out-chip, .board-out-item')
        );
        panDrag = {
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          lastX: e.clientX,
          lastY: e.clientY,
          moved: false,
          captured: false,
          startedOnCard
        };
      });

      dom.viewport.addEventListener('pointermove', (e) => {
        if (!panDrag || e.pointerId !== panDrag.pointerId) return;
        const engine = getLayoutEngine();
        if (!engine) return;
        if (!panDrag.moved) {
          if (Math.hypot(e.clientX - panDrag.startX, e.clientY - panDrag.startY) < 4) return;
          panDrag.moved = true;
          dom.viewport.classList.add('is-panning');
          try {
            if (typeof dom.viewport.setPointerCapture === 'function') {
              dom.viewport.setPointerCapture(e.pointerId);
              panDrag.captured = true;
            }
          } catch (_) {}
        }
        const dx = e.clientX - panDrag.lastX;
        const dy = e.clientY - panDrag.lastY;
        panDrag.lastX = e.clientX;
        panDrag.lastY = e.clientY;
        userAdjustedCamera = true;
        cam = engine.panned(cam, dx, dy);
        applyTransform();
      });

      const endPan = (e) => {
        if (!panDrag || (e && e.pointerId !== panDrag.pointerId)) return;
        const wasMoved = panDrag.moved;
        const startedOnCard = panDrag.startedOnCard;
        const wasCaptured = panDrag.captured;
        const pid = panDrag.pointerId;
        panDrag = null;
        dom.viewport.classList.remove('is-panning');
        if (wasCaptured) {
          try {
            if (typeof dom.viewport.releasePointerCapture === 'function') {
              dom.viewport.releasePointerCapture(pid);
            }
          } catch (_) {}
        }
        if (wasMoved) {
          suppressClickUntil = Date.now() + 250;
          return;
        }
        let dirty = false;
        if (switcherOpen || zoomPopOpen) {
          switcherOpen = false;
          zoomPopOpen = false;
          dirty = true;
        }
        if (!startedOnCard && selectedCardId) {
          selectedCardId = null;
          focusedTickIdx = -1;
          renderSelectionState();
          renderInspector();
          dirty = true;
        }
        if (dirty) {
          renderPivotStrip();
          renderDock();
          renderZoomPopover();
          renderScrubCard();
        }
      };
      dom.viewport.addEventListener('pointerup', endPan);
      dom.viewport.addEventListener('pointercancel', endPan);

      // Hover lineage preview when no card is selected
      dom.cardsLayer.addEventListener('mouseover', (e) => {
        if (selectedCardId) return;
        const cardEl = e.target && e.target.closest && e.target.closest('[data-board-card]');
        const nextHover = cardEl ? cardEl.getAttribute('data-board-card') : null;
        if (nextHover !== hoveredCardId) {
          hoveredCardId = nextHover;
          renderSelectionState();
        }
      });
      dom.cardsLayer.addEventListener('mouseleave', () => {
        if (!selectedCardId && hoveredCardId) {
          hoveredCardId = null;
          renderSelectionState();
        }
      });

      // Bottom filmstrip tick-scrubber hover & drag scrubbing
      dom.ticksTrack.addEventListener('pointermove', (e) => {
        if (!lastTicks.length) return;
        const idx = pickTickIndexFromClientX(e.clientX);
        if (idx >= 0 && idx !== scrubHoverIdx) {
          scrubHoverIdx = idx;
          syncTickHoverClasses();
          renderScrubCard();
        }
      });
      dom.ticksTrack.addEventListener('pointerleave', () => {
        if (scrubDragging) return;
        if (scrubHoverIdx >= 0) {
          scrubHoverIdx = -1;
          syncTickHoverClasses();
          renderScrubCard();
        }
      });
      dom.ticksTrack.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || !lastTicks.length) return;
        e.stopPropagation();
        scrubDragging = true;
        scrubPointerId = e.pointerId;
        zoomPopOpen = false;
        renderZoomPopover();
        try {
          if (typeof dom.ticksTrack.setPointerCapture === 'function') {
            dom.ticksTrack.setPointerCapture(e.pointerId);
          }
        } catch (_) {}
        const idx = pickTickIndexFromClientX(e.clientX);
        if (idx >= 0) {
          scrubHoverIdx = idx;
          syncTickHoverClasses();
          renderScrubCard();
        }
      });
      const endScrub = (e) => {
        if (!scrubDragging || (e && e.pointerId !== scrubPointerId)) return;
        const targetIdx = pickTickIndexFromClientX(e.clientX);
        const finalIdx = targetIdx >= 0 ? targetIdx : scrubHoverIdx;
        const pid = scrubPointerId;
        scrubDragging = false;
        scrubPointerId = null;
        try {
          if (typeof dom.ticksTrack.releasePointerCapture === 'function') {
            dom.ticksTrack.releasePointerCapture(pid);
          }
        } catch (_) {}
        scrubHoverIdx = -1;
        renderScrubCard();
        if (finalIdx >= 0 && finalIdx < lastTicks.length) {
          suppressClickUntil = Date.now() + 180;
          const tk = lastTicks[finalIdx];
          focusedTickIdx = finalIdx;
          focusCard(tk.cardId, { animate: true, pulse: true, fromScrubber: true });
        } else {
          syncTickHoverClasses();
        }
      };
      dom.ticksTrack.addEventListener('pointerup', endScrub);
      dom.ticksTrack.addEventListener('pointercancel', endScrub);

      stageEl.addEventListener('click', (e) => {
        if (Date.now() < suppressClickUntil) return;
        const exitDrillBtn = e.target.closest('[data-board-exit-drill]');
        if (exitDrillBtn) {
          e.stopPropagation();
          switcherOpen = false;
          if (typeof onExitDrill === 'function') onExitDrill();
          return;
        }
        const drillBtn = e.target.closest('[data-board-drill-session]');
        if (drillBtn) {
          e.stopPropagation();
          switcherOpen = false;
          if (typeof onDrillSession === 'function') {
            onDrillSession(drillBtn.getAttribute('data-board-drill-session'));
          }
          return;
        }
        const switcherToggle = e.target.closest('[data-board-switcher-toggle]');
        if (switcherToggle) {
          switcherOpen = !switcherOpen;
          if (switcherOpen) zoomPopOpen = false;
          renderPivotStrip();
          renderZoomPopover();
          renderScrubCard();
          return;
        }
        const zoomToggle = e.target.closest('[data-board-zoom-toggle]');
        if (zoomToggle) {
          zoomPopOpen = !zoomPopOpen;
          if (zoomPopOpen) {
            switcherOpen = false;
            scrubHoverIdx = -1;
          }
          renderPivotStrip();
          renderDock();
          renderZoomPopover();
          renderScrubCard();
          return;
        }
        const zoomPresetBtn = e.target.closest('[data-board-zoom-preset]');
        if (zoomPresetBtn) {
          const engine = getLayoutEngine();
          const targetZoom = Number(zoomPresetBtn.getAttribute('data-board-zoom-preset')) || 1;
          if (engine) {
            const { w, h } = getViewportSize();
            userAdjustedCamera = true;
            cam = engine.zoomedAt(cam, w / 2, h / 2, targetZoom / cam.zoom);
            applyTransform({ animate: true });
          }
          return;
        }
        const openConvBtn = e.target.closest('[data-board-open-conv]');
        if (openConvBtn) {
          if (onOpenConversation) onOpenConversation(openConvBtn.getAttribute('data-board-open-conv'));
          return;
        }
        const copyBlockBtn = e.target.closest('[data-board-copy-block]');
        if (copyBlockBtn) {
          const engine = getLayoutEngine();
          if (lastBoardVm && engine && typeof engine.blockToHandoffMarkdown === 'function' && onCopyHandoff) {
            onCopyHandoff(engine.blockToHandoffMarkdown(lastBoardVm, copyBlockBtn.getAttribute('data-board-copy-block'), lastLang));
          }
          return;
        }
        const foldBlockBtn = e.target.closest('[data-board-fold-block]');
        if (foldBlockBtn) {
          const bid = foldBlockBtn.getAttribute('data-board-fold-block');
          if (collapsedBlockIds.has(bid)) collapsedBlockIds.delete(bid);
          else collapsedBlockIds.add(bid);
          renderCanvas({ forceFit: false });
          return;
        }
        const focusBlockEl = e.target.closest('[data-board-focus-block]');
        if (focusBlockEl) {
          focusBlock(focusBlockEl.getAttribute('data-board-focus-block'), { expand: true, pulse: true });
          return;
        }
        const copyOutcomeBtn = e.target.closest('[data-board-copy-outcome]');
        if (copyOutcomeBtn) {
          const engine = getLayoutEngine();
          if (lastBoardVm && engine && typeof engine.sessionOutcomeToMarkdown === 'function' && onCopyOutcome) {
            onCopyOutcome(engine.sessionOutcomeToMarkdown(lastBoardVm, lastSessionTitle, lastLang));
          }
          return;
        }
        const detailBtn = e.target.closest('[data-board-detail]');
        if (detailBtn) {
          detailModeOverride = detailBtn.getAttribute('data-board-detail') === 'spine' ? 'spine' : 'full';
          zoomPopOpen = false;
          userAdjustedCamera = false;
          renderCanvas({ forceFit: true });
          return;
        }
        const clusterBtn = e.target.closest('[data-toggle-cluster]');
        if (clusterBtn) {
          const cid = clusterBtn.getAttribute('data-toggle-cluster');
          if (expandedClusters.has(cid)) expandedClusters.delete(cid);
          else expandedClusters.add(cid);
          renderCanvas({ forceFit: false });
          return;
        }
        const pivotToggle = e.target.closest('[data-pivot-toggle]');
        if (pivotToggle) {
          const curOpen = pivotsDrawerOpen === null ? false : pivotsDrawerOpen;
          pivotsDrawerOpen = !curOpen;
          if (pivotsDrawerOpen) switcherOpen = false;
          renderPivotStrip();
          return;
        }
        const pivotBtn = e.target.closest('[data-pivot-node]');
        if (pivotBtn) {
          focusCard(pivotBtn.getAttribute('data-pivot-node'), { animate: true, pulse: true });
          return;
        }
        const cmdBtn = e.target.closest('[data-board-cmd]');
        if (cmdBtn) {
          const cmd = cmdBtn.getAttribute('data-board-cmd');
          const engine = getLayoutEngine();
          if (cmd === 'zoom-out' && engine) {
            const { w, h } = getViewportSize();
            userAdjustedCamera = true;
            cam = engine.zoomedAt(cam, w / 2, h / 2, 0.84);
            applyTransform();
          } else if (cmd === 'zoom-in' && engine) {
            const { w, h } = getViewportSize();
            userAdjustedCamera = true;
            cam = engine.zoomedAt(cam, w / 2, h / 2, 1.19);
            applyTransform();
          } else if (cmd === 'zoom-reset') {
            if (engine) {
              const { w, h } = getViewportSize();
              userAdjustedCamera = true;
              cam = engine.zoomedAt(cam, w / 2, h / 2, 1 / cam.zoom);
              applyTransform({ animate: true });
            }
          } else if (cmd === 'step-prev') {
            stepCard(-1);
          } else if (cmd === 'step-next') {
            stepCard(1);
          } else if (cmd === 'fit') {
            fitCamera({ animate: true, resetFocus: true });
          } else if (cmd === 'focus-current') {
            focusCurrent();
          } else if (cmd === 'focus-attention') {
            focusNextAttention();
          } else if (cmd === 'collapse-others') {
            toggleCollapseOthers();
          } else if (cmd === 'focus-outcome') {
            focusOutcome();
          } else if (cmd === 'toggle-mode') {
            const cur = (lastLayout && lastLayout.mode) || 'vertical';
            layoutModeOverride = cur === 'vertical' ? 'spatial' : 'vertical';
            userAdjustedCamera = false;
            renderCanvas({ forceFit: true });
          } else if (cmd === 'copy-mermaid') {
            zoomPopOpen = false;
            renderZoomPopover();
            if (lastBoardVm && onCopyMermaid && engine && typeof engine.boardToMermaid === 'function') {
              onCopyMermaid(engine.boardToMermaid(lastBoardVm, lastLang));
            }
          }
          return;
        }
        const inspBtn = e.target.closest('[data-insp-cmd]');
        if (inspBtn) {
          const cmd = inspBtn.getAttribute('data-insp-cmd');
          if (cmd === 'close') {
            selectedCardId = null;
            focusedTickIdx = -1;
            renderSelectionState();
            renderInspector();
            renderPivotStrip();
            renderDock();
          } else if (cmd === 'quote' && selectedCardId && onQuoteNode) {
            onQuoteNode(selectedCardId);
          } else if (cmd === 'reveal' && selectedCardId && onRevealInTree) {
            onRevealInTree(selectedCardId);
          } else if (cmd === 'open-file' && onOpenFile) {
            onOpenFile(inspBtn.getAttribute('data-insp-path'));
          } else if (cmd === 'open-conv' && onOpenConversation) {
            onOpenConversation(inspBtn.getAttribute('data-insp-conv'));
          }
          return;
        }
        const cardEl = e.target.closest('[data-board-card]');
        if (cardEl) {
          const id = cardEl.getAttribute('data-board-card');
          selectedCardId = selectedCardId === id ? null : id;
          hoveredCardId = null;
          syncFocusedTickFromCard(selectedCardId);
          renderSelectionState();
          renderInspector();
          renderPivotStrip();
          renderDock();
        }
      });

      stageEl.addEventListener('dblclick', (e) => {
        const blkHead = e.target && e.target.closest && e.target.closest('[data-board-block-session]');
        if (blkHead && isGlobalBoard() && typeof onDrillSession === 'function') {
          e.preventDefault();
          e.stopPropagation();
          onDrillSession(blkHead.getAttribute('data-board-block-session'));
          return;
        }
        const cardEl = e.target && e.target.closest && e.target.closest('[data-board-card]');
        if (!cardEl) return;
        e.preventDefault();
        e.stopPropagation();
        const cid = cardEl.getAttribute('data-board-card');
        if (isGlobalBoard() && lastLayout && lastLayout.cardMap && lastLayout.cardMap[cid] && lastLayout.cardMap[cid].sourceSessionId) {
          const sid = lastLayout.cardMap[cid].sourceSessionId;
          if (typeof onDrillSession === 'function') {
            onDrillSession(sid);
          } else if (onOpenConversation) {
            onOpenConversation(sid);
          }
          return;
        }
        if (onDoubleClickNode) onDoubleClickNode(cid);
      });

      stageEl.addEventListener('keydown', (e) => {
        if (e.isComposing) return;
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const exitEl = e.target && e.target.closest && e.target.closest('[data-board-exit-drill]');
        if (exitEl && typeof onExitDrill === 'function') {
          e.preventDefault();
          e.stopPropagation();
          onExitDrill();
          return;
        }
        const rowEl = e.target && e.target.closest && e.target.closest('.board-switcher-row[data-board-focus-block]');
        if (rowEl) {
          e.preventDefault();
          focusBlock(rowEl.getAttribute('data-board-focus-block'), { expand: true, pulse: true });
          return;
        }
        const cardEl = e.target && e.target.closest && e.target.closest('[data-board-card]');
        if (!cardEl) return;
        e.preventDefault();
        const id = cardEl.getAttribute('data-board-card');
        selectedCardId = selectedCardId === id ? null : id;
        hoveredCardId = null;
        syncFocusedTickFromCard(selectedCardId);
        renderSelectionState();
        renderInspector();
        renderPivotStrip();
        renderDock();
      });

      if (typeof ResizeObserver === 'function') {
        resizeObs = new ResizeObserver(() => {
          if (resizeRafId) return;
          resizeRafId = requestAnimationFrame(() => {
            resizeRafId = 0;
            if (!stageEl || stageEl.style.display === 'none' || !lastBoardVm) return;
            const { w, h } = getViewportSize();
            if (w < 40 || h < 40) return;
            if (pendingAutoFit) {
              renderCanvas({ forceFit: true });
              return;
            }
            const crossedMode = Boolean(
              !layoutModeOverride && lastLayout && (w >= 560 ? 'spatial' : 'vertical') !== lastLayout.mode
            );
            const sizeChanged = Math.abs(w - lastLayoutVp.w) >= 12 || Math.abs(h - lastLayoutVp.h) >= 12;
            if (crossedMode || (!userAdjustedCamera && sizeChanged)) {
              renderCanvas({ forceFit: true });
            } else if (lastLayout) {
              applyTransform();
            }
          });
        });
        resizeObs.observe(dom.viewport);
      }
    }

    return {
      render(params) {
        const p = params || {};
        const isGlobalNext = Boolean(p.board && p.board.boardKind === 'global');
        lastRealConvId = String(p.conversationId || '');
        const convKey = isGlobalNext ? `__global__:${lastRealConvId}:${p.boardFilterKey || ''}` : lastRealConvId;
        if (convKey !== lastConvKey) {
          lastConvKey = convKey;
          lastRenderSig = '';
          hasFittedOnce = false;
          userAdjustedCamera = false;
          lastFitStructSig = '';
          lastLayoutVp = { w: 0, h: 0 };
          selectedCardId = null;
          hoveredCardId = null;
          focusedTickIdx = -1;
          scrubHoverIdx = -1;
          switcherOpen = false;
          zoomPopOpen = false;
          lastFocusedBlockId = null;
          layoutModeOverride = '';
          detailModeOverride = '';
          expandedClusters.clear();
          collapsedBlockIds.clear();
          pivotsDrawerOpen = null;
          attentionCycleIdx = 0;
          pivotCycleIdx = 0;
        }
        const nextDrillKey = p.drillContext
          ? `${p.drillContext.rootLabel || ''}|${p.drillContext.sessionTitle || ''}`
          : '';
        const nextFilterKey = typeof p.filterStateKey === 'string' ? p.filterStateKey : '';
        const nextIsBound = Boolean(p.isBound);
        const nextNodesLen = Number(p.nodesCount) || 0;
        const nextIsRefining = Boolean(p.isRefining);
        const nextIsStreaming = Boolean(p.isStreamingPreview);
        const nextLang = p.lang || 'zh';
        const nextSessionTitle = p.sessionTitle || '';
        const nextIsFilterActive = Boolean(p.isFilterActive);
        const nextBoardVm = p.board || null;
        const vpNow = getViewportSize();
        const vpStable =
          lastLayoutVp.w > 0 &&
          lastLayoutVp.h > 0 &&
          Math.abs(vpNow.w - lastLayoutVp.w) < 12 &&
          Math.abs(vpNow.h - lastLayoutVp.h) < 12;
        const nextRenderSig = `${convKey}\u0000${nextLang}\u0000${nextSessionTitle}\u0000${nextDrillKey}\u0000${nextIsFilterActive ? 1 : 0}\u0000${nextFilterKey}\u0000${nextIsBound ? 1 : 0}\u0000${nextNodesLen}\u0000${nextIsRefining ? 1 : 0}\u0000${nextIsStreaming ? 1 : 0}`;
        if (
          !p.forceFit &&
          !p.scheduleFit &&
          lastLayout &&
          lastBoardVm === nextBoardVm &&
          lastRenderSig === nextRenderSig &&
          vpStable
        ) {
          return;
        }
        lastBoardVm = nextBoardVm;
        lastLang = nextLang;
        lastSessionTitle = nextSessionTitle;
        lastDrillContext = p.drillContext || null;
        lastMatchesFn = typeof p.matchesCard === 'function' ? p.matchesCard : () => true;
        lastFilterActive = nextIsFilterActive;
        lastIsBound = nextIsBound;
        lastNodesLen = nextNodesLen;
        isRefiningFlag = nextIsRefining;
        isStreamingPreviewFlag = nextIsStreaming;
        lastRenderSig = nextRenderSig;
        renderCanvas({ forceFit: Boolean(p.forceFit) });
        if (p.scheduleFit) {
          requestAnimationFrame(() => fitCamera());
        }
      },
      fitView(optsFit) {
        fitCamera(optsFit);
      },
      closePopovers,
      hasPopoverOpen,
      closeInspector() {
        if (!selectedCardId) return false;
        selectedCardId = null;
        focusedTickIdx = -1;
        renderSelectionState();
        renderInspector();
        renderPivotStrip();
        renderDock();
        return true;
      },
      hasInspectorOpen() {
        return Boolean(selectedCardId);
      },
      focusNode(nodeId) {
        focusCard(nodeId, { animate: true, pulse: true });
      },
      stepCard,
      focusCurrent,
      focusNextPivot,
      focusNextAttention,
      focusOutcome,
      focusBlock,
      focusAdjacentBlock,
      getLayoutSnapshot() {
        return lastLayout;
      },
      getCamera() {
        return { ...cam };
      }
    };
  }

  return { createThoughtBoard };
})();
