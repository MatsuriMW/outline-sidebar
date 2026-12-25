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
      onQuoteNode,
      onRevealInTree,
      onDoubleClickNode,
      onOpenFile,
      onOpenConversation,
      onCopyMermaid,
      onCopyHandoff,
      onCopyOutcome
    } = opts;

    let lastBoardVm = null;
    let lastLayout = null;
    let lastLang = 'zh';
    let lastSessionTitle = '';
    let lastMatchesFn = () => true;
    let lastFilterActive = false;
    let lastIsBound = false;
    let lastNodesLen = 0;
    let cam = { x: 24, y: 24, zoom: 1 };
    let hasFittedOnce = false;
    let layoutModeOverride = ''; // '' | 'vertical' | 'spatial'
    let detailModeOverride = ''; // '' | 'spine' | 'full'
    let expandedClusters = new Set();
    let collapsedBlockIds = new Set();
    let selectedCardId = null;
    let lastFocusedBlockId = null;
    let pivotsDrawerOpen = null; // null => auto (open when pivots.length > 0)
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
              boardStageFallback: (n) => String(n)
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
        '  <div class="board-empty" data-board-empty style="display:none;"></div>',
        '  <div class="board-controls" data-board-controls>',
        '    <button type="button" class="board-ctrl-btn" data-board-cmd="zoom-out"></button>',
        '    <button type="button" class="board-ctrl-pct" data-board-cmd="zoom-reset">100%</button>',
        '    <button type="button" class="board-ctrl-btn" data-board-cmd="zoom-in"></button>',
        '    <span class="board-ctrl-sep"></span>',
        '    <button type="button" class="board-ctrl-btn" data-board-cmd="fit"></button>',
        '    <button type="button" class="board-ctrl-btn" data-board-cmd="toggle-mode"></button>',
        '    <button type="button" class="board-ctrl-btn" data-board-cmd="copy-mermaid"></button>',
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
        empty: stageEl.querySelector('[data-board-empty]'),
        controls: stageEl.querySelector('[data-board-controls]'),
        pctBtn: stageEl.querySelector('[data-board-cmd="zoom-reset"]'),
        zoomOutBtn: stageEl.querySelector('[data-board-cmd="zoom-out"]'),
        zoomInBtn: stageEl.querySelector('[data-board-cmd="zoom-in"]'),
        fitBtn: stageEl.querySelector('[data-board-cmd="fit"]'),
        modeBtn: stageEl.querySelector('[data-board-cmd="toggle-mode"]'),
        mermaidBtn: stageEl.querySelector('[data-board-cmd="copy-mermaid"]'),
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
      dom.viewport.classList.toggle('is-zoom-overview', tier === 'overview');
      dom.viewport.classList.toggle('is-zoom-mid', tier === 'mid');
      dom.viewport.classList.toggle('is-zoom-detail', tier === 'detail');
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
        }, 240);
      }
      dom.world.style.transform = `translate3d(${cam.x.toFixed(1)}px, ${cam.y.toFixed(1)}px, 0) scale(${cam.zoom.toFixed(4)})`;
      const gridStep = Math.max(10, Math.round(20 * cam.zoom));
      dom.viewport.style.backgroundSize = `${gridStep}px ${gridStep}px`;
      dom.viewport.style.backgroundPosition = `${Math.round(cam.x)}px ${Math.round(cam.y)}px`;
      if (dom.pctBtn) dom.pctBtn.textContent = `${Math.round(cam.zoom * 100)}%`;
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

    function fitCamera() {
      const engine = getLayoutEngine();
      if (!engine || !lastLayout) return;
      const { w, h } = getViewportSize();
      if (w < 40 || h < 40) {
        pendingAutoFit = true;
        return;
      }
      pendingAutoFit = false;
      if (lastLayout.mode === 'vertical') {
        const focusY = lastLayout.activeBlockRect ? Math.max(0, lastLayout.activeBlockRect.y - 12) : 0;
        cam = engine.fitWidth(
          { width: lastLayout.width, height: lastLayout.height },
          w,
          { pad: 16, minZoom: 0.65, maxZoom: 1.0, focusY }
        );
        // Clamp so bottom isn't overscrolled past viewport when content is short
        const scaledH = lastLayout.height * cam.zoom;
        if (scaledH + 32 <= h) {
          cam.y = Math.max(16, (h - scaledH) / 2);
        } else {
          const minY = h - scaledH - 28;
          if (cam.y < minY) cam.y = minY;
          if (cam.y > 20) cam.y = 20;
        }
      } else {
        cam = engine.fitted(
          { width: lastLayout.width, height: lastLayout.height },
          w,
          h,
          { pad: 28, minZoom: 0.45, maxZoom: 1.0 }
        );
      }
      hasFittedOnce = true;
      applyTransform();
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
      const targetZoom = Math.max(cam.zoom, Math.min(1.0, lastLayout.mode === 'vertical' ? 0.92 : 0.9));
      const cx = rect.x + rect.w / 2;
      const cy = rect.y + rect.h / 2;
      cam = {
        x: w / 2 - cx * targetZoom,
        y: h / 2 - cy * targetZoom,
        zoom: targetZoom
      };
      selectedCardId = nodeId;
      lastFocusedBlockId = rect.blockId || lastFocusedBlockId;
      applyTransform({ animate: optsFocus.animate !== false });
      renderSelectionState();
      renderInspector();
      if (optsFocus.pulse !== false) triggerPulse(null, nodeId);
    }

    function focusBlock(blockId, optsFocus = {}) {
      if (!lastBoardVm || !blockId) return;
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
      cam =
        typeof engine.focusRect === 'function'
          ? engine.focusRect(blkRect, w, h, { pad: 24, minZoom: 0.55, maxZoom: 1.0 })
          : { x: w / 2 - (blkRect.x + blkRect.w / 2) * cam.zoom, y: h / 2 - (blkRect.y + blkRect.h / 2) * cam.zoom, zoom: cam.zoom };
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
      if (blkRect && blkRect.h <= h * 1.15 && typeof engine.focusRect === 'function') {
        cam = engine.focusRect(blkRect, w, h, { pad: 24, minZoom: 0.58, maxZoom: 1.0 });
      } else if (cardRect && typeof engine.focusRect === 'function') {
        cam = engine.focusRect(cardRect, w, h, { pad: 44, minZoom: 0.85, maxZoom: 1.0, preferZoom: 0.92 });
      } else if (blkRect && typeof engine.focusRect === 'function') {
        cam = engine.focusRect(blkRect, w, h, { pad: 24, minZoom: 0.55, maxZoom: 1.0 });
      }
      lastFocusedBlockId = targetBlkId || lastFocusedBlockId;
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
      renderPivotStrip();
    }

    function focusNextPivot() {
      const pivots = (lastBoardVm && Array.isArray(lastBoardVm.pivots) && lastBoardVm.pivots) || [];
      if (pivots.length === 0) return;
      pivotsDrawerOpen = true;
      const target = pivots[pivotCycleIdx % pivots.length];
      pivotCycleIdx = (pivotCycleIdx + 1) % pivots.length;
      focusCard(target.nodeId, { animate: true, pulse: true });
      renderPivotStrip();
    }

    function focusOutcome() {
      if (!lastLayout || !lastLayout.outcomeRect) return;
      const engine = getLayoutEngine();
      const { w, h } = getViewportSize();
      if (!engine || w < 40 || h < 40) return;
      const r = lastLayout.outcomeRect;
      cam =
        typeof engine.focusRect === 'function'
          ? engine.focusRect(r, w, h, { pad: 24, minZoom: 0.65, maxZoom: 1.0 })
          : { x: w / 2 - (r.x + r.w / 2), y: h / 2 - (r.y + r.h / 2), zoom: 1.0 };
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
      renderCanvas({ forceFit: true });
    }

    function getNeighborGraph() {
      const neighbors = new Set();
      const activeEdgeIds = new Set();
      if (!selectedCardId || !lastLayout) return { neighbors, activeEdgeIds };
      neighbors.add(selectedCardId);
      for (const e of lastLayout.edges || []) {
        if (e.fromNodeId === selectedCardId || e.toNodeId === selectedCardId) {
          activeEdgeIds.add(e.id);
          neighbors.add(e.fromNodeId);
          neighbors.add(e.toNodeId);
        }
      }
      return { neighbors, activeEdgeIds };
    }

    function renderSelectionState() {
      if (!dom || !lastLayout) return;
      const { neighbors, activeEdgeIds } = getNeighborGraph();
      const hasSel = Boolean(selectedCardId && lastLayout.cardMap[selectedCardId]);

      dom.cardsLayer.querySelectorAll('[data-board-card]').forEach((el) => {
        const id = el.getAttribute('data-board-card');
        const isSel = hasSel && id === selectedCardId;
        const isNb = hasSel && id !== selectedCardId && neighbors.has(id);
        el.classList.toggle('is-selected', isSel);
        el.classList.toggle('is-neighbor', isNb);
        el.classList.toggle('is-neighbor-dim', hasSel && !neighbors.has(id));
      });

      dom.svg.querySelectorAll('[data-board-edge]').forEach((g) => {
        const eid = g.getAttribute('data-board-edge');
        const act = hasSel && activeEdgeIds.has(eid);
        g.classList.toggle('is-edge-active', act);
        g.classList.toggle('is-neighbor-dim', hasSel && !act);
      });

      dom.edgeLabelsLayer.querySelectorAll('[data-board-edge-label]').forEach((lbl) => {
        const eid = lbl.getAttribute('data-board-edge-label');
        const act = hasSel && activeEdgeIds.has(eid);
        lbl.classList.toggle('is-edge-active', act);
        lbl.classList.toggle('is-neighbor-dim', hasSel && !act);
      });
    }

    function isGlobalBoard() {
      return Boolean(lastBoardVm && lastBoardVm.boardKind === 'global');
    }

    function renderPivotStrip() {
      if (!dom || !lastBoardVm) return;
      const l = labels();
      const isGlobal = isGlobalBoard();
      const pivots = Array.isArray(lastBoardVm.pivots) ? lastBoardVm.pivots : [];
      const blocks = Array.isArray(lastBoardVm.blocks) ? lastBoardVm.blocks : [];
      const attentionIds = Array.isArray(lastBoardVm.attentionCardIds) ? lastBoardVm.attentionCardIds : [];
      const summary = String(lastBoardVm.summary || '').trim();
      const hasRealContent = Boolean(summary || pivots.length > 0);
      if (!isGlobal && (!lastIsBound || lastNodesLen === 0)) {
        dom.pivotStrip.style.display = 'none';
        dom.pivotStrip.innerHTML = '';
        return;
      }
      if (isGlobal && blocks.length === 0) {
        dom.pivotStrip.style.display = 'none';
        dom.pivotStrip.innerHTML = '';
        return;
      }
      dom.pivotStrip.style.display = 'flex';

      const effectiveDetail = getEffectiveDetailMode();
      const canToggleDetail = Boolean(
        lastBoardVm &&
          lastBoardVm.spineStats &&
          (lastBoardVm.spineStats.routineCount > 0 || lastBoardVm.spineStats.branchCount > 0)
      );
      const hasOutcome = Boolean(lastBoardVm && lastBoardVm.outcome);
      const isDrawerOpen = pivotsDrawerOpen === null ? pivots.length > 0 : pivotsDrawerOpen;
      const isLive = Boolean(lastBoardVm.hasRunningTask);

      const locateBtns = [];
      if (blocks.length > 0) {
        locateBtns.push(
          `<button type="button" class="board-loc-btn is-current${isLive ? ' is-live' : ''}" data-board-cmd="focus-current" title="${escapeHtml(l.locateCurrentTip)}">` +
            (isLive ? '<span class="board-live-dot"></span>' : (ICON_TARGET || '')) +
            `<span>${escapeHtml(isLive ? l.locateCurrentLive : l.locateCurrent)}</span>` +
          `</button>`
        );
      }
      if (attentionIds.length > 0) {
        locateBtns.push(
          `<button type="button" class="board-loc-btn is-attention" data-board-cmd="focus-attention" title="${escapeHtml(l.locateAttentionTip)}">` +
            `<span>${escapeHtml(l.locateAttention)}</span>` +
            `<span class="board-loc-cnt">${attentionIds.length}</span>` +
          `</button>`
        );
      }
      if (hasRealContent) {
        locateBtns.push(
          `<button type="button" class="board-loc-btn is-pivots${isDrawerOpen ? ' is-open' : ''}" data-pivot-toggle="1" title="${escapeHtml(isDrawerOpen ? l.collapse : l.expand)}">` +
            `${isDrawerOpen ? ICON_CHEVRON_DOWN : ICON_CHEVRON_RIGHT}` +
            `<span>${escapeHtml(l.pivotsTitle)}${pivots.length > 0 ? ` (${pivots.length})` : ''}</span>` +
          `</button>`
        );
      }
      if (hasOutcome) {
        locateBtns.push(
          `<button type="button" class="board-loc-btn is-outcome" data-board-cmd="focus-outcome">${escapeHtml(l.outcomeJump)}</button>`
        );
      }

      const rightToolsHtml = canToggleDetail
        ? `<div class="board-mode-toggle" role="tablist">` +
          `<button type="button" class="board-mode-btn${effectiveDetail === 'spine' ? ' is-active' : ''}" data-board-detail="spine">${escapeHtml(l.modeSpine)}</button>` +
          `<button type="button" class="board-mode-btn${effectiveDetail === 'full' ? ' is-active' : ''}" data-board-detail="full">${escapeHtml(l.modeFull)}</button>` +
          `</div>`
        : '';

      const locateRowHtml =
        `<div class="board-locate-row">${locateBtns.join('')}<span style="flex:1;min-width:4px;"></span>${rightToolsHtml}</div>`;

      let stageRowHtml = '';
      if (blocks.length >= 2) {
        const activeId = lastBoardVm.activeBlockId || blocks[blocks.length - 1].id;
        const blkLayMap = (lastLayout && lastLayout.blockMap) || {};
        const hasExpandedOther = blocks.some((b) => b.id !== activeId && !collapsedBlockIds.has(b.id));
        const pillsHtml = blocks
          .map((blk, idx) => {
            const stageNum = blk.fallbackStageIndex > 0 ? blk.fallbackStageIndex : idx + 1;
            const title = blk.title || l.stageFallback(stageNum);
            const isAct = blk.id === activeId;
            const isCol = blkLayMap[blk.id] ? Boolean(blkLayMap[blk.id].isCollapsed) : collapsedBlockIds.has(blk.id);
            return (
              `<button type="button" class="board-stage-pill is-c-${escapeHtml(blk.colorKey || 'gray')}${isAct ? ' is-active' : ''}${isCol ? ' is-collapsed' : ''}" data-board-focus-block="${escapeHtml(blk.id)}" title="${escapeHtml(l.locateStageTip + ' · ' + title)}">` +
                `<span class="board-stage-dot"></span>` +
                `<span class="board-stage-pill-txt">${idx + 1}. ${escapeHtml(title)}</span>` +
              `</button>`
            );
          })
          .join('');
        const focusToggleHtml = blocks.length >= 3
          ? `<button type="button" class="board-focus-toggle" data-board-cmd="collapse-others">${escapeHtml(hasExpandedOther ? l.collapseOthers : l.expandAllBlocks)}</button>`
          : '';
        stageRowHtml = `<div class="board-stage-row"><div class="board-stage-rail">${pillsHtml}</div>${focusToggleHtml}</div>`;
      }

      let drawerHtml = '';
      if (!hasRealContent && lastBoardVm.isFallback && !isGlobal) {
        drawerHtml = `<div class="board-draft-hint">${escapeHtml(isRefiningFlag ? l.draftRefiningBadge : l.draftBadge)}</div>`;
      } else if (hasRealContent && isDrawerOpen) {
        const chipsHtml = pivots
          .map((p) => {
            const arrowText = p.from && p.to ? `${p.from} → ${p.to}` : p.to || p.from || p.reason;
            const isAct = selectedCardId === p.nodeId;
            return `<button type="button" class="board-pivot-chip${isAct ? ' is-active' : ''}" data-pivot-node="${escapeHtml(p.nodeId)}" title="${escapeHtml(p.reason || arrowText)}">${escapeHtml(arrowText)}</button>`;
          })
          .join('');
        drawerHtml = `<div class="board-pivot-drawer">${summary ? `<span class="board-pivot-summary">${escapeHtml(summary)}</span>` : ''}${chipsHtml ? `<div class="board-pivot-chips">${chipsHtml}</div>` : ''}</div>`;
      }

      dom.pivotStrip.innerHTML = locateRowHtml + stageRowHtml + drawerHtml;
    }

    function getEffectiveDetailMode() {
      if (detailModeOverride === 'spine' || detailModeOverride === 'full') return detailModeOverride;
      const stats = lastBoardVm && lastBoardVm.spineStats;
      if (stats && (stats.routineCount >= 2 || stats.branchCount >= 1)) return 'spine';
      return 'full';
    }

    function renderControls() {
      if (!dom) return;
      const l = labels();
      const mode = (lastLayout && lastLayout.mode) || 'vertical';
      dom.zoomOutBtn.innerHTML = ICON_MINUS;
      dom.zoomOutBtn.title = l.zoomOut;
      dom.zoomOutBtn.setAttribute('aria-label', l.zoomOut);
      dom.zoomInBtn.innerHTML = ICON_PLUS;
      dom.zoomInBtn.title = l.zoomIn;
      dom.zoomInBtn.setAttribute('aria-label', l.zoomIn);
      dom.pctBtn.title = l.zoomReset;
      dom.fitBtn.innerHTML = ICON_FIT_VIEW;
      dom.fitBtn.title = l.fit;
      dom.fitBtn.setAttribute('aria-label', l.fit);
      dom.modeBtn.innerHTML = mode === 'vertical' ? ICON_ORIENT_HORIZONTAL : ICON_ORIENT_VERTICAL;
      dom.modeBtn.title = mode === 'vertical' ? l.toHorizontal : l.toVertical;
      dom.modeBtn.setAttribute('aria-label', dom.modeBtn.title);
      dom.mermaidBtn.innerHTML = ICON_MERMAID;
      dom.mermaidBtn.title = l.copyMermaid;
      dom.mermaidBtn.setAttribute('aria-label', l.copyMermaid);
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
        dom.empty.style.display = 'flex';
        dom.empty.textContent = isGlobal ? l.globalEmpty : (!lastIsBound ? l.emptyUnbound : l.emptyWait);
        renderPivotStrip();
        selectedCardId = null;
        renderInspector();
        return;
      }

      dom.world.style.display = 'block';
      dom.controls.style.display = 'inline-flex';
      dom.empty.style.display = 'none';
      stageEl.classList.toggle('is-refining-board', Boolean(isRefiningFlag && !isStreamingPreviewFlag));

      const vp = getViewportSize();
      const effectiveViewportW = vp.w > 40 ? vp.w : (stageEl.clientWidth || window.innerWidth || 380);
      const prevMode = lastLayout ? lastLayout.mode : '';

      // Spotlight match set (precomputed so matching cards auto-unfold in spine mode)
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
            detailMode: activeDetailMode,
            expandedClusters,
            collapsedBlockIds,
            forceExpandCardIds: lastFilterActive ? matchSet : null,
            includeOutcome: true
          })
        : null;
      if (!lastLayout) return;

      if (selectedCardId && !lastLayout.cardMap[selectedCardId]) {
        selectedCardId = null;
      }

      dom.world.style.width = `${lastLayout.width}px`;
      dom.world.style.height = `${lastLayout.height}px`;
      dom.svg.setAttribute('width', String(lastLayout.width));
      dom.svg.setAttribute('height', String(lastLayout.height));
      dom.svg.setAttribute('viewBox', `0 0 ${lastLayout.width} ${lastLayout.height}`);

      // Edges SVG (backbone first, semantic edges on top, plus branch dock elbow connectors)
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

      // Edge midpoint pills (only semantic edges with non-empty labels)
      dom.edgeLabelsLayer.innerHTML = orderedEdges
        .filter((e) => e.isSemantic && e.label)
        .map((e) => {
          const isDim = lastFilterActive && !matchSet.has(e.fromNodeId) && !matchSet.has(e.toNodeId);
          return `<span class="board-edge-label is-edge-${escapeHtml(e.type)}${e.lane >= 0 ? ' is-detour' : ''}${isDim ? ' is-board-dimmed' : ''}" data-board-edge-label="${escapeHtml(e.id)}" style="left:${e.labelPos.x}px;top:${e.labelPos.y}px;">${escapeHtml(e.label)}</span>`;
        })
        .join('');

      // Blocks (Heptabase first-class collapsible Sections)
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
              `  <div class="board-block-head">`,
              `    <span class="board-block-idx">${idxBadge}</span>`,
              phaseLbl ? `    <span class="board-phase-pill is-c-${escapeHtml(blk.colorKey || 'gray')}">${escapeHtml(phaseLbl)}</span>` : '',
              `    <span class="board-block-title" title="${escapeHtml(blkTitle)}">${escapeHtml(blkTitle)}</span>`,
              `    ${conflictPillHtml}`,
              `    ${activePillHtml}`,
              `    ${rangeHtml}`,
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
            `  <div class="board-block-head" data-board-focus-block="${escapeHtml(blk.id)}" title="${escapeHtml(l.locateStageTip)}">`,
            `    <span class="board-block-idx">${idxBadge}</span>`,
            phaseLbl ? `    <span class="board-phase-pill is-c-${escapeHtml(blk.colorKey || 'gray')}">${escapeHtml(phaseLbl)}</span>` : '',
            `    <span class="board-block-title" title="${escapeHtml(blkTitle)}">${escapeHtml(blkTitle)}</span>`,
            `    ${conflictPillHtml}`,
            `    ${activePillHtml}`,
            `    ${rangeHtml}`,
            `    ${openConvBtnHtml}`,
            `    ${foldBtnHtml}`,
            `    <button type="button" class="board-block-copy-btn" data-board-copy-block="${escapeHtml(blk.id)}" title="${escapeHtml(l.copyStage)}" aria-label="${escapeHtml(l.copyStage)}">${ICON_COPY || ''}</button>`,
            `  </div>`,
            `  ${sumHtml}`,
            `</div>`
          ].join('');
        })
        .join('');

      // Step cards + routine fold pills + branch cluster pills + outcome ledger card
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
            `<div class="${cls}" data-board-card="${escapeHtml(c.id)}" style="left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px;" tabindex="0" role="button">`,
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
          ? `<div class="board-out-sec"><div class="board-out-sec-t">${escapeHtml(l.outcomeDecisions)}</div>` +
            out.decisions.map((d) => `<button type="button" class="board-out-item" data-pivot-node="${escapeHtml(d.nodeId)}"><span class="board-out-turn">${d.turn > 0 ? escapeHtml(formatTurn(d.turn)) : '•'}</span><span class="board-out-text">${escapeHtml(d.title)}</span></button>`).join('') +
            `</div>`
          : '';
        const hasDeliv = (out.deliverableRefs || []).length > 0 || (out.artifacts || []).length > 0 || (out.files || []).length > 0;
        const delivHtml = hasDeliv
          ? `<div class="board-out-sec"><div class="board-out-sec-t">${escapeHtml(l.outcomeDeliverables)}</div><div class="board-out-chips">` +
            (out.deliverableRefs || []).map((ref) => `<span class="board-out-ref">${escapeHtml(ref)}</span>`).join('') +
            (out.artifacts || []).map((a) => a.path ? `<button type="button" class="board-out-chip" data-insp-cmd="open-file" data-insp-path="${escapeHtml(a.path)}">${escapeHtml(a.label)}</button>` : `<span class="board-out-tag">${escapeHtml(a.label)}</span>`).join('') +
            (out.files || []).slice(0, 6).map((f) => `<button type="button" class="board-out-chip" data-insp-cmd="open-file" data-insp-path="${escapeHtml(f)}">${escapeHtml(String(f).split(/[\\/]/).pop())}</button>`).join('') +
            (out.totalFilesCount > 6 ? `<span class="board-out-more">+${out.totalFilesCount - 6}</span>` : '') +
            `</div></div>`
          : '';
        const openHtml = (out.openItems || []).length > 0
          ? `<div class="board-out-sec"><div class="board-out-sec-t">${escapeHtml(l.outcomeOpen)}</div>` +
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

      if (optsRender.forceFit || !hasFittedOnce || pendingAutoFit || (prevMode && prevMode !== lastLayout.mode)) {
        fitCamera();
      } else {
        applyTransform();
      }
    }

    function bindEvents() {
      dom.viewport.addEventListener('wheel', (e) => {
        const engine = getLayoutEngine();
        if (!engine || !lastLayout) return;
        stopCamAnimation();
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
        if (e.target && e.target.closest && e.target.closest('.board-controls, .board-block-copy-btn, .board-block-fold-btn, .board-outcome-copy-btn')) return;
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
        if (!startedOnCard && selectedCardId) {
          selectedCardId = null;
          renderSelectionState();
          renderInspector();
          renderPivotStrip();
        }
      };
      dom.viewport.addEventListener('pointerup', endPan);
      dom.viewport.addEventListener('pointercancel', endPan);

      stageEl.addEventListener('click', (e) => {
        if (Date.now() < suppressClickUntil) return;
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
          const pivots = (lastBoardVm && Array.isArray(lastBoardVm.pivots) && lastBoardVm.pivots) || [];
          const curOpen = pivotsDrawerOpen === null ? pivots.length > 0 : pivotsDrawerOpen;
          pivotsDrawerOpen = !curOpen;
          renderPivotStrip();
          return;
        }
        const pivotBtn = e.target.closest('[data-pivot-node]');
        if (pivotBtn) {
          focusCard(pivotBtn.getAttribute('data-pivot-node'), { animate: true, pulse: true });
          renderPivotStrip();
          return;
        }
        const cmdBtn = e.target.closest('[data-board-cmd]');
        if (cmdBtn) {
          const cmd = cmdBtn.getAttribute('data-board-cmd');
          const engine = getLayoutEngine();
          if (cmd === 'zoom-out' && engine) {
            const { w, h } = getViewportSize();
            cam = engine.zoomedAt(cam, w / 2, h / 2, 0.84);
            applyTransform();
          } else if (cmd === 'zoom-in' && engine) {
            const { w, h } = getViewportSize();
            cam = engine.zoomedAt(cam, w / 2, h / 2, 1.19);
            applyTransform();
          } else if (cmd === 'zoom-reset') {
            if (engine) {
              const { w, h } = getViewportSize();
              cam = engine.zoomedAt(cam, w / 2, h / 2, 1 / cam.zoom);
              applyTransform();
            }
          } else if (cmd === 'fit') {
            fitCamera();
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
            renderCanvas({ forceFit: true });
          } else if (cmd === 'copy-mermaid') {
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
            renderSelectionState();
            renderInspector();
            renderPivotStrip();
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
          renderSelectionState();
          renderInspector();
          renderPivotStrip();
        }
      });

      stageEl.addEventListener('dblclick', (e) => {
        const cardEl = e.target && e.target.closest && e.target.closest('[data-board-card]');
        if (!cardEl) return;
        e.preventDefault();
        e.stopPropagation();
        const cid = cardEl.getAttribute('data-board-card');
        if (isGlobalBoard() && lastLayout && lastLayout.cardMap && lastLayout.cardMap[cid] && lastLayout.cardMap[cid].sourceSessionId) {
          if (onOpenConversation) onOpenConversation(lastLayout.cardMap[cid].sourceSessionId);
          return;
        }
        if (onDoubleClickNode) onDoubleClickNode(cid);
      });

      stageEl.addEventListener('keydown', (e) => {
        if (e.isComposing) return;
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const cardEl = e.target && e.target.closest && e.target.closest('[data-board-card]');
        if (!cardEl) return;
        e.preventDefault();
        const id = cardEl.getAttribute('data-board-card');
        selectedCardId = selectedCardId === id ? null : id;
        renderSelectionState();
        renderInspector();
        renderPivotStrip();
      });

      if (typeof ResizeObserver === 'function') {
        resizeObs = new ResizeObserver(() => {
          if (!stageEl || stageEl.style.display === 'none' || !lastBoardVm) return;
          if (pendingAutoFit) {
            fitCamera();
            return;
          }
          if (!layoutModeOverride && lastLayout) {
            const { w } = getViewportSize();
            const wanted = w >= 560 ? 'spatial' : 'vertical';
            if (w >= 40 && wanted !== lastLayout.mode) {
              renderCanvas({ forceFit: true });
            }
          }
        });
        resizeObs.observe(dom.viewport);
      }
    }

    return {
      render(params) {
        const p = params || {};
        const isGlobalNext = Boolean(p.board && p.board.boardKind === 'global');
        lastRealConvId = String(p.conversationId || '');
        const convKey = isGlobalNext ? `__global__:${lastRealConvId}` : lastRealConvId;
        if (convKey !== lastConvKey) {
          lastConvKey = convKey;
          hasFittedOnce = false;
          selectedCardId = null;
          lastFocusedBlockId = null;
          layoutModeOverride = '';
          detailModeOverride = '';
          expandedClusters.clear();
          collapsedBlockIds.clear();
          pivotsDrawerOpen = null;
          attentionCycleIdx = 0;
          pivotCycleIdx = 0;
        }
        lastBoardVm = p.board || null;
        lastLang = p.lang || 'zh';
        lastSessionTitle = p.sessionTitle || '';
        lastMatchesFn = typeof p.matchesCard === 'function' ? p.matchesCard : () => true;
        lastFilterActive = Boolean(p.isFilterActive);
        lastIsBound = Boolean(p.isBound);
        lastNodesLen = Number(p.nodesCount) || 0;
        isRefiningFlag = Boolean(p.isRefining);
        isStreamingPreviewFlag = Boolean(p.isStreamingPreview);
        renderCanvas({ forceFit: Boolean(p.forceFit) });
        if (p.scheduleFit) {
          requestAnimationFrame(() => fitCamera());
        }
      },
      fitView() {
        fitCamera();
      },
      closeInspector() {
        if (!selectedCardId) return false;
        selectedCardId = null;
        renderSelectionState();
        renderInspector();
        renderPivotStrip();
        return true;
      },
      hasInspectorOpen() {
        return Boolean(selectedCardId);
      },
      focusNode(nodeId) {
        focusCard(nodeId, { animate: true, pulse: true });
      },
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
