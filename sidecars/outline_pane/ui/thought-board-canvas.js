window.__OUTLINE_BOARD__ = (function () {
  const EDGE_DASH = new Set(['pivots_to', 'revises', 'branches_to', 'raises', 'ref_handoff', 'parallel_explore']);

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
      ICON_DRILL_BOARD,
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
      ICON_EDIT,
      ICON_EXPORT,
      ICON_SOUND_ON,
      ICON_SOUND_OFF,
      getBranchNode,
      isUnreadWakeup,
      markWakeupRead,
      onQuoteNode,
      onRevealInTree,
      onDoubleClickNode,
      onOpenFile,
      onOpenConversation,
      onCopyMermaid,
      onCopyHandoff,
      onCopyOutcome,
      onDrillSession,
      onExitDrill,
      onRenameBlock,
      onOpenExport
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
    const expandedClusters = new Set();
    const collapsedClusters = new Set();
    let collapsedBlockIds = new Set();
    const railState = opts.movableRail ? { compact: false, position: null, folded: new Set() } : null;
    let selectedCardId = null;
    let hoveredCardId = null;
    let focusedTickIdx = -1;
    let scrubHoverIdx = -1;
    let scrubDragging = false;
    let scrubPointerId = null;
    let overviewSheetOpen = false;
    let overviewNarrativeCollapsed = false;
    let overviewListFilter = 'all';
    let zoomPopOpen = false;
    let topHandleHovered = false;
    let topHovering = false;
    let topFocusWithin = false;
    let topHideTimer = null;
    let dockHandleHovered = false;
    let dockHovering = false;
    let dockFocusWithin = false;
    let dockHideTimer = null;
    let lastFocusedBlockId = null;
    let attentionCycleIdx = 0;
    let pivotCycleIdx = 0;
    let goalCycleIdx = 0;
    let camAnimTimer = null;
    let pulseTimer = null;
    let lastConvKey = '';
    let lastRealConvId = '';
    let panDrag = null;
    let suppressClickUntil = 0;
    let isRefiningFlag = false;
    let isStreamingPreviewFlag = false;
    let canGlobalRefineFlag = false;
    let pendingAutoFit = false;
    let resizeObs = null;
    let editingBlockId = '';
    let blockEditCommitted = false;

    const boardSoundMod = typeof window !== 'undefined' ? window.__OUTLINE_BOARD_SOUND__ : null;
    const boardSound =
      boardSoundMod && typeof boardSoundMod.createBoardZoomSoundController === 'function'
        ? boardSoundMod.createBoardZoomSoundController({
            storage: typeof localStorage !== 'undefined' ? localStorage : null
          })
        : null;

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
        globalEvolutionTitle: d.globalEvolutionTitle || (d.isZh ? '判断演进' : 'Judgment evolution'),
        globalSynthesisStale: d.globalSynthesisStale || (d.isZh ? '有新进展 · 可重排' : 'Updates available'),
        globalDraftBadge: d.globalDraftBadge || (d.isZh ? '点击「全局精排」提炼跨会话判断演进' : 'Click Refine global to synthesize cross-session judgment'),
        globalRoot: lastBoardVm?.splitFocusId ? d.globalScopeSplit : d.boardGlobalRoot || (d.isZh ? '全局白板' : 'Global Board'),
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
        overviewSessions: d.boardOverviewSessions || (d.isZh ? '会话' : 'Sessions'),
        overviewStages: d.boardOverviewStages || (d.isZh ? '阶段' : 'Stages'),
        overviewAllCount: typeof d.boardOverviewAllCount === 'function'
          ? d.boardOverviewAllCount
          : (n) => (d.isZh ? `全部 ${n}` : `All ${n}`),
        overviewPivotsOnly: typeof d.boardOverviewPivotsOnly === 'function'
          ? d.boardOverviewPivotsOnly
          : (n) => (d.isZh ? `仅看转向 ${n}` : `Pivots ${n}`),
        overviewHideSummary: d.boardOverviewHideSummary || (d.isZh ? '收起总述' : 'Hide summary'),
        overviewShowSummary: d.boardOverviewShowSummary || (d.isZh ? '展开总述' : 'Show summary'),
        overviewEvoShort: d.boardOverviewEvoShort || (d.isZh ? '演进' : 'Evolution'),
        overviewFootStats: typeof d.boardOverviewFootStats === 'function'
          ? d.boardOverviewFootStats
          : (g, p) => (d.isZh ? `${g} 个会话 · ${p} 处判断转向` : `${g} sessions · ${p} pivots`),
        overviewStageFootStats: typeof d.boardOverviewStageFootStats === 'function'
          ? d.boardOverviewStageFootStats
          : (g, p) => (d.isZh ? `${g} 个阶段 · ${p} 处关键转向` : `${g} stages · ${p} pivots`),
        railTitle: d.boardRailTitle || (d.isZh ? '思维链' : 'Chains'),
        railExpandTip: d.boardRailExpandTip || (d.isZh ? '展开总览' : 'Expand overview'),
        topRevealTip: d.boardTopRevealTip || (d.isZh ? '悬停或点击唤出顶部工具条' : 'Hover or click to show top toolbar'),
        dockRevealTip: d.boardDockRevealTip || (d.isZh ? '悬停或点击唤出底部工具条' : 'Hover or click to show toolbar'),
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
        goalLabel: d.boardGoalLabel || (d.isZh ? '目标' : 'Goal'),
        sessionGoalLabel: d.boardSessionGoalLabel || (d.isZh ? '本场目标' : 'Session goal'),
        globalGoalLabel: d.boardGlobalGoalLabel || (d.isZh ? '全局目标' : 'Overarching goal'),
        locateGoal: d.boardLocateGoal || (d.isZh ? '目标' : 'Goal'),
        locateGoalTip: d.boardLocateGoalTip || (d.isZh ? '定位用户提出的目标卡片' : 'Jump to user-stated goal card'),
        outcomeGoal: d.boardOutcomeGoal || (d.isZh ? '原始目标' : 'Original goal'),
        goalRawLabel: d.boardGoalRawLabel || (d.isZh ? '目标原文' : 'Original goal'),
        zoomSoundOn: d.boardZoomSoundOn || (d.isZh ? '缩放齿轮音 · 开' : 'Zoom click · On'),
        zoomSoundOff: d.boardZoomSoundOff || (d.isZh ? '缩放齿轮音 · 关' : 'Zoom click · Off'),
        zoomSoundTip: d.boardZoomSoundTip || (d.isZh ? '缩放跨越档位时播放轻微齿轮声' : 'Play subtle gear click across semantic zoom tiers'),
        exportBoard: d.exportBoard || (d.isZh ? '导出白板' : 'Export board'),
        renameTitleTip: d.renameTitleTip || (d.isZh ? '编辑标题' : 'Edit title'),
        renameBlockTip: d.renameBlockTip || (d.isZh ? '重命名阶段' : 'Rename section'),
        renameSessionTip: d.renameSessionTip || (d.isZh ? '重命名会话' : 'Rename session'),
        renameTitlePlaceholder: d.renameTitlePlaceholder || (d.isZh ? '输入标题，留空恢复自动' : 'Enter title, empty to reset'),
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
      '  <button type="button" class="board-top-handle" data-board-top-handle style="display:none;"><span class="board-top-handle-pill" aria-hidden="true"></span></button>',
      '  <div class="board-hud-bar" data-board-hud-bar>',
        '    <div class="board-top-hud" data-board-top-hud style="display:none;"></div>',
        '    <div class="board-quick-hud" data-board-quick-hud style="display:none;"></div>',
        '  </div>',
        '  <div class="board-left-rail" data-board-left-rail style="display:none;"></div>',
        '  <div class="board-empty" data-board-empty style="display:none;"></div>',
        '  <button type="button" class="board-dock-handle" data-board-dock-handle style="display:none;"><span class="board-dock-handle-pill" aria-hidden="true"></span></button>',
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
        hudBar: stageEl.querySelector('[data-board-hud-bar]'),
        topHandle: stageEl.querySelector('[data-board-top-handle]'),
        topHud: stageEl.querySelector('[data-board-top-hud]'),
        quickHud: stageEl.querySelector('[data-board-quick-hud]'),
        leftRail: stageEl.querySelector('[data-board-left-rail]'),
        empty: stageEl.querySelector('[data-board-empty]'),
        dockHandle: stageEl.querySelector('[data-board-dock-handle]'),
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
      dom.viewport.classList.toggle('is-zoom-closeup', tier === 'closeup');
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
      if (boardSound && engine && typeof engine.getSemanticZoomStep === 'function') {
        if (optsTx.userZoom) boardSound.onUserZoom(cam.zoom, engine.getSemanticZoomStep);
        else boardSound.syncStep(cam.zoom, engine.getSemanticZoomStep);
      }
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

    function getHudModel() {
      return window.__OUTLINE_BOARD_HUD_MODEL__ || null;
    }

    function syncDockVisibility(optsVis = {}) {
      if (!dom || !dom.controls) return;
      const model = getHudModel();
      const shouldShow = model && typeof model.computeDockRevealState === 'function'
        ? model.computeDockRevealState({
            handleHovered: dockHandleHovered,
            hoveringDock: dockHovering,
            focusWithin: dockFocusWithin,
            scrubDragging,
            zoomPopOpen
          })
        : Boolean(dockHandleHovered || dockHovering || dockFocusWithin || scrubDragging || zoomPopOpen);
      const delayMs = model && Number.isFinite(model.DOCK_HIDE_DELAY_MS) ? model.DOCK_HIDE_DELAY_MS : 280;
      if (dockHideTimer) {
        clearTimeout(dockHideTimer);
        dockHideTimer = null;
      }
      const apply = (show) => {
        if (!dom || !dom.controls) return;
        if (dom.controls.classList) dom.controls.classList.toggle('is-revealed', show);
        if (dom.dockHandle && dom.dockHandle.classList) dom.dockHandle.classList.toggle('is-faded', show);
      };
      if (shouldShow) {
        apply(true);
      } else if (optsVis.immediate) {
        apply(false);
      } else {
        dockHideTimer = setTimeout(() => {
          dockHideTimer = null;
          const stillShow = model && typeof model.computeDockRevealState === 'function'
            ? model.computeDockRevealState({
                handleHovered: dockHandleHovered,
                hoveringDock: dockHovering,
                focusWithin: dockFocusWithin,
                scrubDragging,
                zoomPopOpen
              })
            : Boolean(dockHandleHovered || dockHovering || dockFocusWithin || scrubDragging || zoomPopOpen);
          if (!stillShow) apply(false);
        }, delayMs);
      }
    }

    function isLeftRailVisible() {
      const isGlobal = isGlobalBoard();
      const hasContent = Boolean(lastBoardVm && Array.isArray(lastBoardVm.blocks) && lastBoardVm.blocks.length > 0 && lastLayout);
      return Boolean(!isOverviewSheetOpen() && hasContent && (isGlobal || (lastIsBound && lastNodesLen > 0)));
    }

    function syncTopHudVisibility(optsVis = {}) {
      if (!dom || !dom.hudBar) return;
      const model = getHudModel();
      const sheetOpen = isOverviewSheetOpen();
      const shouldShow = model && typeof model.computeTopHudRevealState === 'function'
        ? model.computeTopHudRevealState({
            handleHovered: topHandleHovered,
            hoveringTop: topHovering,
            focusWithin: topFocusWithin,
            overviewSheetOpen: sheetOpen
          })
        : Boolean(topHandleHovered || topHovering || topFocusWithin || sheetOpen);
      const delayMs = model && Number.isFinite(model.DOCK_HIDE_DELAY_MS) ? model.DOCK_HIDE_DELAY_MS : 280;
      if (topHideTimer) {
        clearTimeout(topHideTimer);
        topHideTimer = null;
      }
      const apply = (show) => {
        if (!dom || !dom.hudBar) return;
        if (dom.hudBar.classList) dom.hudBar.classList.toggle('is-revealed', show);
        if (dom.topHandle && dom.topHandle.classList) dom.topHandle.classList.toggle('is-faded', show);
        updateRailPosition();
      };
      if (shouldShow) {
        apply(true);
      } else if (optsVis.immediate) {
        apply(false);
      } else {
        topHideTimer = setTimeout(() => {
          topHideTimer = null;
          const stillShow = model && typeof model.computeTopHudRevealState === 'function'
            ? model.computeTopHudRevealState({
                handleHovered: topHandleHovered,
                hoveringTop: topHovering,
                focusWithin: topFocusWithin,
                overviewSheetOpen: isOverviewSheetOpen()
              })
            : Boolean(topHandleHovered || topHovering || topFocusWithin || isOverviewSheetOpen());
          if (!stillShow) apply(false);
        }, delayMs);
      }
    }

    function closePopovers() {
      const had = Boolean(isOverviewSheetOpen() || zoomPopOpen || scrubHoverIdx >= 0);
      overviewSheetOpen = false;
      zoomPopOpen = false;
      scrubHoverIdx = -1;
      if (had && dom) {
        renderPivotStrip();
        renderLeftRail();
        renderZoomPopover();
        renderScrubCard();
        syncTopHudVisibility();
        syncDockVisibility();
      }
      return had;
    }

    function isOverviewSheetOpen() {
      return Boolean(overviewSheetOpen);
    }

    function hasPopoverOpen() {
      return Boolean(isOverviewSheetOpen() || zoomPopOpen);
    }

    function getHudSafeInsets(vw, vh) {
      const fallbackTop = 22;
      const fallbackBot = 22;
      const sidePad = vw > 420 ? 16 : 12;
      const model = getHudModel();
      const railVisible = isLeftRailVisible() && !railState?.position;
      const computeLeft = (measuredRight) =>
        model && typeof model.computeLeftRailClearance === 'function'
          ? model.computeLeftRailClearance(vw, measuredRight)
          : Math.min(Math.round(vw * 0.42), measuredRight > 0 ? Math.ceil(measuredRight + 10) : 126);
      if (!dom || !dom.viewport || typeof dom.viewport.getBoundingClientRect !== 'function') {
        return { top: fallbackTop, bottom: fallbackBot, left: railVisible ? computeLeft(0) : sidePad, right: sidePad };
      }
      const vpRect = dom.viewport.getBoundingClientRect();
      if (!vpRect || vpRect.width < 40 || vpRect.height < 40) {
        return { top: fallbackTop, bottom: fallbackBot, left: railVisible ? computeLeft(0) : sidePad, right: sidePad };
      }
      let top = 0;
      const isTopRevealed = Boolean(dom.hudBar && dom.hudBar.classList && dom.hudBar.classList.contains('is-revealed'));
      if (isTopRevealed && dom.topHud) {
        for (const sel of ['.board-hud-command-bar', '.board-draft-pill']) {
          const el = dom.topHud.querySelector(sel);
          if (!el || typeof el.getBoundingClientRect !== 'function') continue;
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0 && r.bottom > vpRect.top) {
            top = Math.max(top, Math.ceil(r.bottom - vpRect.top + 10));
          }
        }
      }
      let bottom = 0;
      const isDockRevealed = Boolean(dom.controls && dom.controls.classList && dom.controls.classList.contains('is-revealed'));
      if (isDockRevealed && dom.dock && dom.controls && dom.controls.style.display !== 'none' && typeof dom.dock.getBoundingClientRect === 'function') {
        const dr = dom.dock.getBoundingClientRect();
        if (dr.width > 0 && dr.height > 0 && dr.top < vpRect.bottom) {
          bottom = Math.max(bottom, Math.ceil(vpRect.bottom - dr.top + 10));
        }
      }
      let left = sidePad;
      if (railVisible) {
        let measuredRight = 0;
        if (dom.leftRail && dom.leftRail.style.display !== 'none' && typeof dom.leftRail.getBoundingClientRect === 'function') {
          const rr = dom.leftRail.getBoundingClientRect();
          if (rr.width > 0 && rr.right > vpRect.left) measuredRight = rr.right - vpRect.left;
        }
        left = Math.max(sidePad, computeLeft(measuredRight));
      }
      const maxTop = Math.round(vh * (isGlobalBoard() ? 0.36 : 0.28));
      const maxBot = Math.round(vh * 0.22);
      return {
        top: Math.min(maxTop, top > 0 ? top : fallbackTop),
        bottom: Math.min(maxBot, bottom > 0 ? bottom : fallbackBot),
        left,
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
        overviewSheetOpen = false;
        zoomPopOpen = false;
        syncTopHudVisibility();
        syncDockVisibility();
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
        renderLeftRail();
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

    function revealFocusTarget(blockId, cardId) {
      // A folded block has no pills or branch clusters in the layout.
      if (blockId && collapsedBlockIds.delete(blockId)) renderCanvas({ forceFit: false });
      if (!cardId || !lastLayout || lastLayout.cardMap[cardId]) return;
      const hit = (lastLayout.foldPills || []).find((p) => (p.hiddenCardIds || []).includes(cardId))
        || (lastLayout.branchClusters || []).find((cl) => (cl.branches || []).some((b) => b.id === cardId));
      if (hit?.id) {
        collapsedClusters.delete(hit.id);
        expandedClusters.add(hit.id);
        renderCanvas({ forceFit: false });
      }
    }

    function focusCard(nodeId, optsFocus = {}) {
      if (!lastLayout || !lastLayout.cardMap) return;
      if (!lastLayout.cardMap[nodeId]) {
        const ownerBlk = lastBoardVm?.blocks?.find((b) => (b.stepIds || []).includes(nodeId));
        revealFocusTarget(ownerBlk?.id, nodeId);
      }
      const rect = lastLayout?.cardMap[nodeId];
      if (!rect) return;
      const { w, h } = getViewportSize();
      if (w < 40 || h < 40) return;
      const targetZoom = optsFocus.fromScrubber
        ? Math.max(0.88, Math.min(1.15, w >= 720 ? 1.04 : 0.94))
        : Math.max(cam.zoom, Math.min(1.08, lastLayout.mode === 'vertical' ? 0.92 : w >= 720 ? 1.0 : 0.92));
      const insets = getHudSafeInsets(w, h);
      const availW = Math.max(120, w - insets.left - insets.right);
      const cx = rect.x + rect.w / 2;
      const cy = rect.y + rect.h / 2;
      const centerX = insets.left + availW / 2;
      const centerY = h * 0.48;
      cam = {
        x: centerX - cx * targetZoom,
        y: centerY - cy * targetZoom,
        zoom: targetZoom
      };
      userAdjustedCamera = true;
      selectedCardId = nodeId;
      lastFocusedBlockId = rect.blockId || lastFocusedBlockId;
      syncFocusedTickFromCard(nodeId);
      overviewSheetOpen = false;
      applyTransform({ animate: optsFocus.animate !== false });
      renderSelectionState();
      renderInspector();
      renderPivotStrip();
      renderLeftRail();
      renderDock();
      syncTopHudVisibility();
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

    function selectActiveBlock(blockId) {
      if (!blockId || !lastBoardVm) return;
      const changedBlk = lastFocusedBlockId !== blockId;
      let clearedSel = false;
      lastFocusedBlockId = blockId;
      if (selectedCardId && (!lastLayout || !lastLayout.cardMap || !lastLayout.cardMap[selectedCardId] || lastLayout.cardMap[selectedCardId].blockId !== blockId)) {
        selectedCardId = null;
        focusedTickIdx = -1;
        clearedSel = true;
      }
      if (clearedSel) {
        renderSelectionState();
        renderInspector();
        renderDock();
      }
      if (changedBlk || clearedSel) {
        renderPivotStrip();
        renderLeftRail();
      }
    }

    function focusBlock(blockId, optsFocus = {}) {
      if (!lastBoardVm || !blockId) return;
      overviewSheetOpen = false;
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
      if (selectedCardId && (!lastLayout || !lastLayout.cardMap || !lastLayout.cardMap[selectedCardId] || lastLayout.cardMap[selectedCardId].blockId !== blockId)) {
        selectedCardId = null;
        focusedTickIdx = -1;
        renderSelectionState();
        renderInspector();
        renderDock();
      }
      const insets = getHudSafeInsets(w, h);
      const availW = Math.max(120, w - insets.left - insets.right);
      const availH = Math.max(80, h - insets.top - insets.bottom);
      const nextCam =
        typeof engine.focusRect === 'function'
          ? engine.focusRect(blkRect, availW, availH, { pad: 24, minZoom: 0.55, maxZoom: 1.0 })
          : { x: availW / 2 - (blkRect.x + blkRect.w / 2) * cam.zoom, y: availH / 2 - (blkRect.y + blkRect.h / 2) * cam.zoom, zoom: cam.zoom };
      cam = { x: insets.left + nextCam.x, y: insets.top + nextCam.y, zoom: nextCam.zoom };
      userAdjustedCamera = true;
      applyTransform({ animate: optsFocus.animate !== false });
      renderPivotStrip();
      renderLeftRail();
      syncTopHudVisibility();
      if (optsFocus.pulse !== false) triggerPulse(blockId, null);
    }

    function focusCurrent() {
      if (!lastBoardVm) return;
      const targetBlkId = lastBoardVm.activeBlockId || (lastLayout && lastLayout.activeBlockId);
      const targetCardId = lastBoardVm.activeCardId || (lastLayout && lastLayout.activeCardId);
      revealFocusTarget(targetBlkId, targetCardId);
      const blkRect = targetBlkId && lastLayout && lastLayout.blockMap ? lastLayout.blockMap[targetBlkId] : null;
      const cardRect = targetCardId && lastLayout && lastLayout.cardMap ? lastLayout.cardMap[targetCardId] : null;
      const engine = getLayoutEngine();
      const { w, h } = getViewportSize();
      if (!engine || w < 40 || h < 40) return;
      const insets = getHudSafeInsets(w, h);
      const availW = Math.max(120, w - insets.left - insets.right);
      const availH = Math.max(80, h - insets.top - insets.bottom);
      if (blkRect && blkRect.h <= availH * 1.15 && typeof engine.focusRect === 'function') {
        const nc = engine.focusRect(blkRect, availW, availH, { pad: 24, minZoom: 0.58, maxZoom: 1.0 });
        cam = { x: insets.left + nc.x, y: insets.top + nc.y, zoom: nc.zoom };
      } else if (cardRect && typeof engine.focusRect === 'function') {
        const nc = engine.focusRect(cardRect, availW, availH, { pad: 44, minZoom: 0.85, maxZoom: 1.0, preferZoom: 0.92 });
        cam = { x: insets.left + nc.x, y: insets.top + nc.y, zoom: nc.zoom };
      } else if (blkRect && typeof engine.focusRect === 'function') {
        const nc = engine.focusRect(blkRect, availW, availH, { pad: 24, minZoom: 0.55, maxZoom: 1.0 });
        cam = { x: insets.left + nc.x, y: insets.top + nc.y, zoom: nc.zoom };
      }
      lastFocusedBlockId = targetBlkId || lastFocusedBlockId;
      overviewSheetOpen = false;
      userAdjustedCamera = true;
      applyTransform({ animate: true });
      renderPivotStrip();
      renderLeftRail();
      syncTopHudVisibility();
      triggerPulse(targetBlkId, targetCardId);
    }

    function focusNextAttention() {
      const ids = (lastBoardVm && Array.isArray(lastBoardVm.attentionCardIds) && lastBoardVm.attentionCardIds) || [];
      if (ids.length === 0) return;
      const targetId = ids[attentionCycleIdx % ids.length];
      attentionCycleIdx = (attentionCycleIdx + 1) % ids.length;
      focusCard(targetId, { animate: true, pulse: true });
    }

    function focusNextGoal() {
      const ids = (lastBoardVm && Array.isArray(lastBoardVm.goalCardIds) && lastBoardVm.goalCardIds) || [];
      if (ids.length === 0) return;
      overviewSheetOpen = false;
      const targetId = ids[goalCycleIdx % ids.length];
      goalCycleIdx = (goalCycleIdx + 1) % ids.length;
      focusCard(targetId, { animate: true, pulse: true });
    }

    function focusNextPivot() {
      const pivots = (lastBoardVm && Array.isArray(lastBoardVm.pivots) && lastBoardVm.pivots) || [];
      if (pivots.length === 0) return;
      overviewSheetOpen = false;
      const target = pivots[pivotCycleIdx % pivots.length];
      pivotCycleIdx = (pivotCycleIdx + 1) % pivots.length;
      focusCard(target.nodeId, { animate: true, pulse: true });
    }

    function focusOutcome() {
      if (!lastLayout || !lastLayout.outcomeRect) return;
      const engine = getLayoutEngine();
      const { w, h } = getViewportSize();
      if (!engine || w < 40 || h < 40) return;
      overviewSheetOpen = false;
      const r = lastLayout.outcomeRect;
      const insets = getHudSafeInsets(w, h);
      const availW = Math.max(120, w - insets.left - insets.right);
      const availH = Math.max(80, h - insets.top - insets.bottom);
      if (typeof engine.focusRect === 'function') {
        const nc = engine.focusRect(r, availW, availH, { pad: 44, minZoom: 0.65, maxZoom: 1.0 });
        cam = { x: insets.left + nc.x, y: insets.top + nc.y, zoom: nc.zoom };
      } else {
        cam = { x: insets.left + availW / 2 - (r.x + r.w / 2), y: insets.top + availH / 2 - (r.y + r.h / 2), zoom: 1.0 };
      }
      userAdjustedCamera = true;
      applyTransform({ animate: true });
      renderPivotStrip();
      renderLeftRail();
      syncTopHudVisibility();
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
      overviewSheetOpen = false;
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
        return engine.computeLineageGraph(lastLayout.lineageEdges, targetId);
      }
      const neighbors = new Set([targetId]);
      const activeEdgeIds = new Set();
      for (const e of lastLayout.lineageEdges || []) {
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

    function getBoardHud() {
      return window.__OUTLINE_BOARD_HUD__ || null;
    }

    function getBoardRenderer() {
      return window.__OUTLINE_BOARD_RENDERER__ || null;
    }

    function getHudIcons() {
      return {
        ICON_CHEVRON_DOWN,
        ICON_CHEVRON_RIGHT,
        ICON_CHEVRON_UP,
        ICON_OVERVIEW_EXPAND,
        ICON_TARGET,
        ICON_MINUS,
        ICON_PLUS,
        ICON_FIT_VIEW,
        ICON_MERMAID,
        ICON_QUOTE,
        ICON_FILE,
        ICON_EXTERNAL,
        ICON_DRILL_BOARD: ICON_DRILL_BOARD || (window.__OUTLINE_ICONS__ && window.__OUTLINE_ICONS__.ICON_DRILL_BOARD) || '',
        ICON_EXPORT: ICON_EXPORT || (window.__OUTLINE_ICONS__ && window.__OUTLINE_ICONS__.ICON_EXPORT) || '',
        ICON_SOUND_ON: ICON_SOUND_ON || (window.__OUTLINE_ICONS__ && window.__OUTLINE_ICONS__.ICON_SOUND_ON) || '',
        ICON_SOUND_OFF: ICON_SOUND_OFF || (window.__OUTLINE_ICONS__ && window.__OUTLINE_ICONS__.ICON_SOUND_OFF) || '',
        getStatusMeta,
        renderStatusSvg
      };
    }

    function getCanvasIcons() {
      return {
        ...getHudIcons(),
        ICON_PIN_FILLED,
        ICON_STALE,
        ICON_SUBAGENT,
        ICON_SWARM,
        ICON_COPY,
        ICON_EDIT: ICON_EDIT || (window.__OUTLINE_ICONS__ && window.__OUTLINE_ICONS__.ICON_EDIT) || '',
        ICON_EXPORT: ICON_EXPORT || (window.__OUTLINE_ICONS__ && window.__OUTLINE_ICONS__.ICON_EXPORT) || '',
        ICON_SOUND_ON: ICON_SOUND_ON || (window.__OUTLINE_ICONS__ && window.__OUTLINE_ICONS__.ICON_SOUND_ON) || '',
        ICON_SOUND_OFF: ICON_SOUND_OFF || (window.__OUTLINE_ICONS__ && window.__OUTLINE_ICONS__.ICON_SOUND_OFF) || ''
      };
    }

    function updateRailPosition() {
      if (!dom || !dom.leftRail || !dom.viewport || dom.leftRail.style.display === 'none') return;
      const { w: vw, h: vh } = getViewportSize();
      if (railState?.position) {
        const rail = dom.leftRail;
        const { x, y } = railState.position;
        rail.style.left = Math.max(0, Math.min(vw - rail.offsetWidth, x)) + 'px';
        rail.style.top = Math.max(0, Math.min(vh - rail.offsetHeight, y)) + 'px';
        return;
      }
      const topRevealed = Boolean(dom.hudBar && dom.hudBar.classList && dom.hudBar.classList.contains('is-revealed'));
      const cmdEl = dom.topHud && dom.topHud.querySelector ? dom.topHud.querySelector('.board-hud-command-bar') : null;
      const cmdWidth = cmdEl && cmdEl.offsetWidth > 0 ? cmdEl.offsetWidth : 0;
      const cmdHeight = cmdEl && cmdEl.offsetHeight > 0 ? cmdEl.offsetHeight : 0;
      const model = getHudModel();
      const topPx = model && typeof model.computeLeftRailTopOffset === 'function'
        ? model.computeLeftRailTopOffset({ viewportW: vw, topHudRevealed: topRevealed, cmdWidth, cmdHeight })
        : (vw > 0 && vw <= 420 ? 8 : 12);
      if (dom.leftRail.style && typeof dom.leftRail.style.setProperty === 'function') {
        dom.leftRail.style.setProperty('--board-rail-top', `${topPx}px`);
      }
    }

    function renderLeftRail() {
      if (!dom || !dom.leftRail) return;
      if (!isLeftRailVisible()) {
        dom.leftRail.style.display = 'none';
        dom.leftRail.innerHTML = '';
        return;
      }
      const hud = getBoardHud();
      if (!hud || typeof hud.renderLeftRailHtml !== 'function') {
        dom.leftRail.style.display = 'none';
        dom.leftRail.innerHTML = '';
        return;
      }
      const html = hud.renderLeftRailHtml({
        railState,
        boardVm: lastBoardVm,
        layout: lastLayout,
        isGlobal: isGlobalBoard(),
        selectedCardId,
        lastFocusedBlockId,
        labels: labels(),
        icons: getHudIcons(),
        engine: getLayoutEngine(),
        formatTurn,
        escapeHtml
      });
      if (!html) {
        dom.leftRail.style.display = 'none';
        dom.leftRail.innerHTML = '';
        return;
      }
      dom.leftRail.style.display = 'flex';
      if (railState) dom.leftRail.classList.toggle('is-compact', railState.compact);
      dom.leftRail.innerHTML = html;
      updateRailPosition();
      const listEl = dom.leftRail.querySelector('.board-left-rail-list');
      const curEl = dom.leftRail.querySelector('.board-rail-item.is-current');
      if (listEl && curEl && typeof curEl.offsetTop === 'number') {
        const top = curEl.offsetTop;
        const bottom = top + (curEl.offsetHeight || 54);
        if (top < listEl.scrollTop) listEl.scrollTop = top;
        else if (bottom > listEl.scrollTop + listEl.clientHeight) listEl.scrollTop = bottom - listEl.clientHeight;
      }
    }

    function renderPivotStrip() {
      if (!dom || !dom.topHud) return;
      if (dom.pivotStrip) {
        dom.pivotStrip.style.display = 'none';
        dom.pivotStrip.innerHTML = '';
      }
      const hud = getBoardHud();
      if (!hud || typeof hud.renderTopHudHtml !== 'function') return;
      const out = hud.renderTopHudHtml({
        boardVm: lastBoardVm,
        layout: lastLayout,
        isGlobal: isGlobalBoard(),
        selectedCardId,
        lastFocusedBlockId,
        lastSessionTitle,
        lastDrillContext,
        sheetOpen: isOverviewSheetOpen(),
        narrativeCollapsed: overviewNarrativeCollapsed,
        overviewListFilter,
        collapsedBlockIds,
        isRefiningFlag,
        canGlobalRefine: canGlobalRefineFlag,
        hasDrillCallback: typeof onDrillSession === 'function',
        hasExitDrillCallback: typeof onExitDrill === 'function',
        lastIsBound,
        lastNodesLen,
        labels: labels(),
        icons: getHudIcons(),
        engine: getLayoutEngine(),
        formatTurn,
        escapeHtml
      });
      if (!out.visible) {
        dom.topHud.style.display = 'none';
        dom.topHud.innerHTML = '';
        if (dom.quickHud) {
          dom.quickHud.style.display = 'none';
          dom.quickHud.innerHTML = '';
        }
        return;
      }
      dom.topHud.style.display = 'flex';
      dom.topHud.innerHTML = out.topHtml;
      updateRailPosition();
      if (dom.quickHud) {
        if (out.hasQuick) {
          dom.quickHud.style.display = 'flex';
          dom.quickHud.innerHTML = out.quickHtml;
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
              tk.isGoal ? 'is-goal' : '',
              isAct ? 'is-active' : '',
              isHov ? 'is-hover' : ''
            ].filter(Boolean).join(' ');
            const tip = `${tk.turn > 0 ? formatTurn(tk.turn) + ' ' : ''}${tk.title}`;
            return `<button type="button" class="${cls}" data-tick-idx="${idx}" data-tick-card="${escapeHtml(tk.cardId)}" title="${escapeHtml(tip)}" aria-label="${escapeHtml(tip)}"></button>`;
          })
          .join('');
        if (focusedTickIdx >= 0) {
          const actEl = dom.ticksTrack.querySelector(`[data-tick-idx="${focusedTickIdx}"]`);
          if (actEl && typeof actEl.offsetLeft === 'number') {
            const left = actEl.offsetLeft;
            const right = left + (actEl.offsetWidth || 4);
            if (left < dom.ticksTrack.scrollLeft) dom.ticksTrack.scrollLeft = left;
            else if (right > dom.ticksTrack.scrollLeft + dom.ticksTrack.clientWidth) dom.ticksTrack.scrollLeft = right - dom.ticksTrack.clientWidth;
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
      const hud = getBoardHud();
      if (!hud || typeof hud.renderScrubCardHtml !== 'function') return;
      dom.scrubCard.style.display = 'flex';
      dom.scrubCard.innerHTML = hud.renderScrubCardHtml({
        tick: lastTicks[scrubHoverIdx],
        labels: labels(),
        icons: getHudIcons(),
        formatTurn,
        escapeHtml
      });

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
      const hud = getBoardHud();
      if (!hud || typeof hud.renderZoomPopoverHtml !== 'function') return;
      const canToggleDetail = Boolean(
        lastBoardVm &&
          lastBoardVm.spineStats &&
          (lastBoardVm.spineStats.routineCount > 0 || lastBoardVm.spineStats.branchCount > 0)
      );
      dom.zoomPop.style.display = 'flex';
      dom.zoomPop.innerHTML = hud.renderZoomPopoverHtml({
        zoom: cam.zoom,
        effectiveDetail: getEffectiveDetailMode(),
        canToggleDetail,
        zoomSoundEnabled: boardSound ? boardSound.isEnabled() : false,
        labels: labels(),
        icons: getHudIcons(),
        escapeHtml
      });
    }

    function renderControls() {
      renderDock();
      renderZoomPopover();
      renderScrubCard();
    }

    function refreshBranchReports() {
      if (!getBranchNode || !isUnreadWakeup || isGlobalBoard()) return;
      if (!lastLayout.branchClusters.length && !lastLayout.cards.some(c => c.isBranch)) return;
      const byId = new Map(lastLayout.branchClusters.map(c => [c.id, c]));
      const label = labels().raw.wakeupLabel;
      for (const el of dom.cardsLayer.querySelectorAll('[data-cluster-report]')) {
        const cluster = byId.get(el.dataset.clusterReport);
        const fresh = cluster.branches.filter(card => isUnreadWakeup(getBranchNode(card)));
        el.textContent = fresh.length ? `● ${fresh.length}` : '';
        el.title = label;
      }
      for (const el of dom.cardsLayer.querySelectorAll('[data-board-report]')) {
        el.textContent = isUnreadWakeup(getBranchNode(lastLayout.cardMap[el.dataset.boardReport])) ? `● ${label}` : '';
      }
    }

    function selectCard(id) {
      const card = lastLayout?.cardMap[id];
      if (card?.blockId) lastFocusedBlockId = card.blockId;
      selectedCardId = selectedCardId === id ? null : id;
      if (selectedCardId && getBranchNode?.(card) && markWakeupRead?.(id)) refreshBranchReports();
      hoveredCardId = null;
      syncFocusedTickFromCard(selectedCardId);
      renderSelectionState();
      renderInspector();
      renderPivotStrip();
      renderLeftRail();
      renderDock();
    }

    function renderInspector() {
      if (!dom) return;
      if (!selectedCardId || !lastLayout || !lastLayout.cardMap[selectedCardId]) {
        dom.inspector.style.display = 'none';
        dom.inspector.innerHTML = '';
        stageEl.classList.remove('has-inspector');
        return;
      }
      const hud = getBoardHud();
      if (!hud || typeof hud.renderInspectorHtml !== 'function') return;
      dom.inspector.style.display = 'flex';
      stageEl.classList.add('has-inspector');
      dom.inspector.innerHTML = hud.renderInspectorHtml({
        card: lastLayout.cardMap[selectedCardId],
        branchNode: getBranchNode?.(lastLayout.cardMap[selectedCardId]),
        isGlobal: isGlobalBoard(),
        lastRealConvId,
        hasDrillCallback: typeof onDrillSession === 'function',
        labels: labels(),
        icons: getHudIcons(),
        formatTurn,
        escapeHtml
      });
    }

    function renderCanvas(optsRender = {}) {
      if (!ensureDom()) return;
      const engine = getLayoutEngine();
      const l = labels();
      const isGlobal = isGlobalBoard();
      const hasCards = Boolean(lastBoardVm && Array.isArray(lastBoardVm.cards) && lastBoardVm.cards.length > 0);

      if (!hasCards || (!isGlobal && (!lastIsBound || lastNodesLen === 0))) {
        lastLayout = null;
        dom.world.style.display = 'none';
        dom.controls.style.display = 'none';
        if (dom.topHandle) dom.topHandle.style.display = 'none';
        if (dom.dockHandle) dom.dockHandle.style.display = 'none';
        if (dom.leftRail) {
          dom.leftRail.style.display = 'none';
          dom.leftRail.innerHTML = '';
        }
        dom.topHud.style.display = 'none';
        if (dom.quickHud) dom.quickHud.style.display = 'none';
        dom.empty.style.display = 'flex';
        const globalEmpty = lastBoardVm?.splitMemberIds?.length && !lastBoardVm.globalStats?.totalSessions
          ? l.raw.syncedEmpty : l.globalEmpty;
        dom.empty.textContent = lastBoardVm?.splitUnavailable ? l.raw.globalSplitUnavailable : isGlobal ? globalEmpty : (!lastIsBound ? l.emptyUnbound : l.emptyWait);
        lastTicks = [];
        selectedCardId = null;
        focusedTickIdx = -1;
        renderInspector();
        return;
      }

      dom.world.style.display = 'block';
      dom.controls.style.display = 'flex';
      if (dom.topHandle) {
        dom.topHandle.style.display = 'inline-flex';
        dom.topHandle.title = l.topRevealTip;
        dom.topHandle.setAttribute('aria-label', l.topRevealTip);
      }
      if (dom.dockHandle) {
        dom.dockHandle.style.display = 'inline-flex';
        dom.dockHandle.title = l.dockRevealTip;
        dom.dockHandle.setAttribute('aria-label', l.dockRevealTip);
      }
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
            collapsedClusters,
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

      const renderer = getBoardRenderer();
      if (renderer) {
        const canvasIcons = getCanvasIcons();
        const edgeOut = renderer.renderBoardEdgesSvg({
          layout: lastLayout,
          filterActive: lastFilterActive,
          matchSet,
          edgeDashSet: EDGE_DASH,
          escapeHtml
        });
        dom.svg.innerHTML = edgeOut.svgHtml;
        dom.edgeLabelsLayer.innerHTML = edgeOut.edgeLabelsHtml;
        dom.blocksLayer.innerHTML = renderer.renderBoardBlocksHtml({
          blocks: lastLayout.blocks,
          isGlobal,
          hasDrillCallback: typeof onDrillSession === 'function',
          editingBlockId,
          canRenameBlock: typeof onRenameBlock === 'function',
          labels: l,
          icons: canvasIcons,
          escapeHtml
        });
        if (editingBlockId) {
          const inp = dom.blocksLayer.querySelector('[data-board-block-input]');
          if (inp && typeof inp.focus === 'function') {
            inp.focus();
            if (typeof inp.select === 'function') inp.select();
          }
        }
        dom.cardsLayer.innerHTML = renderer.renderBoardCardsLayerHtml({
          layout: lastLayout,
          boardVm: lastBoardVm,
          filterActive: lastFilterActive,
          matchSet,
          labels: l,
          icons: canvasIcons,
          formatTurn,
          escapeHtml
        });
        refreshBranchReports();
      }

      renderPivotStrip();
      renderLeftRail();
      renderControls();
      renderSelectionState();
      renderInspector();
      syncTopHudVisibility({ immediate: !topHandleHovered && !topHovering && !topFocusWithin && !isOverviewSheetOpen() });
      syncDockVisibility({ immediate: !dockHandleHovered && !dockHovering && !dockFocusWithin && !scrubDragging && !zoomPopOpen });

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
        if (e.target && e.target.closest && e.target.closest('.board-switcher-pop, .board-zoom-pop, .board-left-rail')) {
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
          applyTransform({ userZoom: true });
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
              applyTransform({ userZoom: true });
            } else if (dx !== 0) {
              cam = engine.panned(cam, -dx, 0);
              applyTransform();
            }
          } else {
            cam = engine.panned(cam, -dx, -dy);
            applyTransform();
          }
        }
      }, { passive: false });

      dom.viewport.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        stopCamAnimation();
        if (e.target && e.target.closest && e.target.closest('.board-controls, .board-dock-wrap, .board-dock-handle, .board-top-handle, .board-left-rail, .board-top-hud, .board-quick-hud, .board-block-copy-btn, .board-block-fold-btn, .board-block-edit-btn, .board-block-title-input, .board-block-drill-btn, .board-session-branches, .board-block-open-btn, .board-block-goal, .board-outcome-copy-btn')) return;
        const startedOnCard = Boolean(
          e.target && e.target.closest && e.target.closest('[data-board-card], .board-fold-pill, .board-branch-cluster, .board-out-chip, .board-out-item')
        );
        const startedOnBlock = Boolean(e.target && e.target.closest && e.target.closest('[data-board-block]'));
        panDrag = {
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          lastX: e.clientX,
          lastY: e.clientY,
          moved: false,
          captured: false,
          startedOnCard,
          startedOnBlock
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
        const startedOnBlock = panDrag.startedOnBlock;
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
        if (isOverviewSheetOpen() || zoomPopOpen) {
          overviewSheetOpen = false;
          zoomPopOpen = false;
          dirty = true;
        }
        if (!startedOnCard && !startedOnBlock && selectedCardId) {
          selectedCardId = null;
          focusedTickIdx = -1;
          renderSelectionState();
          renderInspector();
          dirty = true;
        }
        if (dirty) {
          renderPivotStrip();
          renderLeftRail();
          renderDock();
          renderZoomPopover();
          renderScrubCard();
          syncTopHudVisibility();
          syncDockVisibility();
        }
      };
      dom.viewport.addEventListener('pointerup', endPan);
      dom.viewport.addEventListener('pointercancel', endPan);

      // Handle-only auto-hide cleanup: never wake on viewport edge proximity
      dom.viewport.addEventListener('pointermove', (e) => {
        if (panDrag && panDrag.moved) return;
        if (!topHandleHovered && !topHovering && !dockHandleHovered && !dockHovering) return;
        if (typeof dom.viewport.getBoundingClientRect !== 'function') return;
        const rect = dom.viewport.getBoundingClientRect();
        if (!rect || rect.height < 40) return;
        const model = getHudModel();
        const inZone = model && typeof model.isPointInHandleZone === 'function'
          ? model.isPointInHandleZone
          : () => false;
        const target = e.target && typeof e.target.closest === 'function' ? e.target : null;
        if (topHandleHovered || topHovering) {
          const inTop = Boolean((target && target.closest('.board-top-hud, .board-top-handle')) || inZone(rect, e.clientX, e.clientY, 'top'));
          if (!inTop) {
            topHandleHovered = false;
            topHovering = false;
            syncTopHudVisibility();
          }
        }
        if (dockHandleHovered || dockHovering) {
          const inDock = Boolean((target && target.closest('.board-dock-wrap, .board-dock-handle')) || inZone(rect, e.clientX, e.clientY, 'bottom'));
          if (!inDock) {
            dockHandleHovered = false;
            dockHovering = false;
            syncDockVisibility();
          }
        }
      });
      dom.viewport.addEventListener('pointerleave', () => {
        if (topHandleHovered || topHovering) {
          topHandleHovered = false;
          topHovering = false;
          syncTopHudVisibility();
        }
        if (dockHandleHovered || dockHovering) {
          dockHandleHovered = false;
          dockHovering = false;
          syncDockVisibility();
        }
      });
      if (dom.topHud) {
        dom.topHud.addEventListener('pointerenter', () => {
          topHovering = true;
          syncTopHudVisibility();
        });
        dom.topHud.addEventListener('pointerleave', () => {
          topHovering = false;
          syncTopHudVisibility();
        });
        dom.topHud.addEventListener('focusin', (e) => {
          let isVis = true;
          try {
            isVis = Boolean(e && e.target && typeof e.target.matches === 'function' && e.target.matches(':focus-visible'));
          } catch (_) {}
          if (isVis) {
            topFocusWithin = true;
            syncTopHudVisibility();
          }
        });
        dom.topHud.addEventListener('focusout', () => {
          setTimeout(() => {
            const act = document.activeElement;
            let isVis = false;
            try {
              isVis = Boolean(act && dom && dom.topHud && typeof dom.topHud.contains === 'function' && dom.topHud.contains(act) && typeof act.matches === 'function' && act.matches(':focus-visible'));
            } catch (_) {}
            topFocusWithin = isVis;
            syncTopHudVisibility();
          }, 0);
        });
      }
      if (dom.topHandle) {
        dom.topHandle.addEventListener('pointerenter', () => {
          topHandleHovered = true;
          syncTopHudVisibility();
        });
        dom.topHandle.addEventListener('focus', () => {
          topHandleHovered = true;
          syncTopHudVisibility();
        });
        dom.topHandle.addEventListener('blur', () => {
          topHandleHovered = false;
          syncTopHudVisibility();
        });
        dom.topHandle.addEventListener('click', (e) => {
          e.stopPropagation();
          topHandleHovered = true;
          syncTopHudVisibility();
        });
      }
      if (dom.controls) {
        dom.controls.addEventListener('pointerenter', () => {
          dockHovering = true;
          syncDockVisibility();
        });
        dom.controls.addEventListener('pointerleave', () => {
          dockHovering = false;
          syncDockVisibility();
        });
        dom.controls.addEventListener('focusin', (e) => {
          let isVis = true;
          try {
            isVis = Boolean(e && e.target && typeof e.target.matches === 'function' && e.target.matches(':focus-visible'));
          } catch (_) {}
          if (isVis) {
            dockFocusWithin = true;
            syncDockVisibility();
          }
        });
        dom.controls.addEventListener('focusout', () => {
          setTimeout(() => {
            const act = document.activeElement;
            let isVis = false;
            try {
              isVis = Boolean(act && dom && dom.controls && typeof dom.controls.contains === 'function' && dom.controls.contains(act) && typeof act.matches === 'function' && act.matches(':focus-visible'));
            } catch (_) {}
            dockFocusWithin = isVis;
            syncDockVisibility();
          }, 0);
        });
      }
      if (dom.dockHandle) {
        dom.dockHandle.addEventListener('pointerenter', () => {
          dockHandleHovered = true;
          syncDockVisibility();
        });
        dom.dockHandle.addEventListener('focus', () => {
          dockHandleHovered = true;
          syncDockVisibility();
        });
        dom.dockHandle.addEventListener('blur', () => {
          dockHandleHovered = false;
          syncDockVisibility();
        });
        dom.dockHandle.addEventListener('click', (e) => {
          e.stopPropagation();
          dockHandleHovered = true;
          syncDockVisibility();
        });
      }
      if (dom.leftRail) {
        const showRailTooltip = (target) => {
          const item = target && target.closest ? target.closest('[data-board-rail-item]') : null;
          const tip = dom.leftRail.querySelector('[data-board-rail-tooltip]');
          if (!item || !tip) return;
          const title = item.getAttribute('data-rail-title') || '';
          const ws = item.getAttribute('data-rail-ws') || '';
          const goal = item.getAttribute('data-rail-goal') || '';
          const sub = item.getAttribute('data-rail-sub') || '';
          tip.innerHTML = [
            `<div class="board-rail-tip-title">${escapeHtml(title)}</div>`,
            ws ? `<div class="board-rail-tip-ws">${escapeHtml(ws)}</div>` : '',
            goal ? `<div class="board-rail-tip-goal">◎ ${escapeHtml(goal)}</div>` : '',
            sub ? `<div class="board-rail-tip-sub">${escapeHtml(sub)}</div>` : ''
          ].join('');
          tip.style.display = 'flex';
          const railRect = dom.leftRail.getBoundingClientRect ? dom.leftRail.getBoundingClientRect() : null;
          const itemRect = item.getBoundingClientRect ? item.getBoundingClientRect() : null;
          if (railRect && itemRect && railRect.height > 0) {
            if (!railState?.position) {
              const centerY = itemRect.top + itemRect.height / 2 - railRect.top;
              const maxTop = Math.max(8, railRect.height - 46);
              tip.style.top = `${Math.round(Math.max(8, Math.min(maxTop, centerY - 20)))}px`;
              return;
            }
            const vp = dom.viewport.getBoundingClientRect();
            const leftSpace = railRect.left - vp.left;
            const rightSpace = vp.right - railRect.right;
            const flip = leftSpace > rightSpace;
            tip.style.left = flip ? 'auto' : 'calc(100% + 8px)';
            tip.style.right = flip ? 'calc(100% + 8px)' : 'auto';
            tip.style.maxWidth = Math.min(240, Math.max(0, Math.max(leftSpace, rightSpace) - 12)) + 'px';
            const y = Math.min(vp.bottom - tip.offsetHeight, itemRect.top + itemRect.height / 2 - tip.offsetHeight / 2);
            tip.style.top = Math.round(Math.max(vp.top, y) - railRect.top) + 'px';
          }
        };
        const hideRailTooltip = () => {
          const tip = dom.leftRail && dom.leftRail.querySelector('[data-board-rail-tooltip]');
          if (tip) tip.style.display = 'none';
        };
        if (railState) {
          const rail = dom.leftRail;
          let drag = null;
          rail.addEventListener('pointerdown', (e) => {
            if (!e.isPrimary || e.button !== 0) return;
            if (!railState.compact && (!e.target.closest('[data-board-rail-handle]') || e.target.closest('button'))) return;
            hideRailTooltip();
            drag = { id: e.pointerId, x: e.clientX, y: e.clientY, left: rail.offsetLeft, top: rail.offsetTop };
            (e.target.closest('button') || rail).setPointerCapture(e.pointerId);
          });
          rail.addEventListener('pointermove', (e) => {
            if (drag?.id !== e.pointerId) return;
            const dx = e.clientX - drag.x;
            const dy = e.clientY - drag.y;
            if (!drag.moved && Math.hypot(dx, dy) < 4) return;
            drag.moved = true;
            rail.classList.add('is-floating');
            railState.position = { x: drag.left + dx, y: drag.top + dy };
            updateRailPosition();
          });
          rail.addEventListener('lostpointercapture', (e) => {
            if (drag?.id !== e.pointerId) return;
            if (drag.moved) suppressClickUntil = Date.now() + 180;
            drag = null;
          });
          rail.addEventListener('click', (e) => {
            if (Date.now() < suppressClickUntil) return;
            if (e.target.closest('[data-board-rail-toggle]')) {
              e.stopPropagation();
              railState.compact = !railState.compact;
              renderLeftRail();
              rail.querySelector('[data-board-rail-toggle]')?.focus({ preventScroll: true });
              return;
            }
            const bar = e.target.closest('[data-board-rail-fold]');
            if (!bar) return;
            e.stopPropagation();
            hideRailTooltip();
            const id = bar.dataset.boardRailFold;
            const folded = !railState.folded.has(id);
            if (folded) railState.folded.add(id);
            else railState.folded.delete(id);
            bar.setAttribute('aria-expanded', String(!folded));
            bar.nextElementSibling.hidden = folded;
            updateRailPosition();
          });
        }
        dom.leftRail.addEventListener('mouseover', (e) => showRailTooltip(e.target));
        dom.leftRail.addEventListener('focusin', (e) => showRailTooltip(e.target));
        dom.leftRail.addEventListener('mouseleave', hideRailTooltip);
        dom.leftRail.addEventListener('focusout', () => {
          setTimeout(() => {
            if (!dom || !dom.leftRail || (typeof dom.leftRail.contains === 'function' && !dom.leftRail.contains(document.activeElement))) {
              hideRailTooltip();
            }
          }, 0);
        });
      }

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
        syncDockVisibility();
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
          overviewSheetOpen = false;
          syncTopHudVisibility();
          renderLeftRail();
          if (typeof onExitDrill === 'function') onExitDrill();
          return;
        }
        const drillBtn = e.target.closest('[data-board-drill-session]');
        if (drillBtn) {
          e.stopPropagation();
          overviewSheetOpen = false;
          syncTopHudVisibility();
          renderLeftRail();
          if (typeof onDrillSession === 'function') {
            onDrillSession(drillBtn.getAttribute('data-board-drill-session'), drillBtn.classList.contains('board-session-branches'));
          }
          return;
        }
        const railExpandBtn = e.target.closest('[data-board-rail-expand]');
        if (railExpandBtn) {
          e.stopPropagation();
          overviewSheetOpen = true;
          zoomPopOpen = false;
          renderLeftRail();
          renderPivotStrip();
          renderZoomPopover();
          renderScrubCard();
          syncTopHudVisibility();
          syncDockVisibility();
          return;
        }
        const narrativeToggle = e.target.closest('[data-overview-narrative-toggle]');
        if (narrativeToggle) {
          e.stopPropagation();
          overviewNarrativeCollapsed = !overviewNarrativeCollapsed;
          renderPivotStrip();
          return;
        }
        const filterBtn = e.target.closest('[data-overview-filter]');
        if (filterBtn) {
          e.stopPropagation();
          overviewListFilter = filterBtn.getAttribute('data-overview-filter') === 'pivots' ? 'pivots' : 'all';
          renderPivotStrip();
          return;
        }
        const inlinePivotBtn = e.target.closest('[data-pivot-node]');
        if (inlinePivotBtn) {
          e.stopPropagation();
          overviewSheetOpen = false;
          focusCard(inlinePivotBtn.getAttribute('data-pivot-node'), { animate: true, pulse: true });
          return;
        }
        const beatBtn = e.target.closest('[data-board-beat-card]');
        if (beatBtn) {
          e.stopPropagation();
          overviewSheetOpen = false;
          if (dom && dom.viewport) dom.viewport.scrollTop = 0;
          focusCard(beatBtn.getAttribute('data-board-beat-card'), { animate: true, pulse: true });
          syncTopHudVisibility();
          return;
        }
        const switcherToggle = e.target.closest('[data-board-switcher-toggle], [data-pivot-toggle]');
        if (switcherToggle) {
          const nextOpen = !isOverviewSheetOpen();
          overviewSheetOpen = nextOpen;
          if (nextOpen) {
            zoomPopOpen = false;
          }
          renderLeftRail();
          renderPivotStrip();
          renderZoomPopover();
          renderScrubCard();
          syncTopHudVisibility();
          syncDockVisibility();
          return;
        }
        const zoomToggle = e.target.closest('[data-board-zoom-toggle]');
        if (zoomToggle) {
          zoomPopOpen = !zoomPopOpen;
          if (zoomPopOpen) {
            overviewSheetOpen = false;
            scrubHoverIdx = -1;
          }
          renderPivotStrip();
          renderLeftRail();
          renderDock();
          renderZoomPopover();
          renderScrubCard();
          syncTopHudVisibility();
          syncDockVisibility();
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
            applyTransform({ animate: true, userZoom: true });
          }
          return;
        }
        const editBlockBtn = e.target.closest('[data-board-edit-block]');
        if (editBlockBtn) {
          e.stopPropagation();
          const bid = editBlockBtn.getAttribute('data-board-edit-block') || '';
          if (bid && typeof onRenameBlock === 'function') {
            editingBlockId = bid;
            blockEditCommitted = false;
            renderCanvas({ forceFit: false });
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
          syncDockVisibility();
          renderCanvas({ forceFit: true });
          return;
        }
        const clusterBtn = e.target.closest('[data-toggle-cluster]');
        if (clusterBtn) {
          const cid = clusterBtn.getAttribute('data-toggle-cluster');
          if (clusterBtn.getAttribute('aria-expanded') === 'true') {
            expandedClusters.delete(cid);
            collapsedClusters.add(cid);
          } else {
            collapsedClusters.delete(cid);
            expandedClusters.add(cid);
          }
          renderCanvas({ forceFit: false });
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
            applyTransform({ userZoom: true });
          } else if (cmd === 'zoom-in' && engine) {
            const { w, h } = getViewportSize();
            userAdjustedCamera = true;
            cam = engine.zoomedAt(cam, w / 2, h / 2, 1.19);
            applyTransform({ userZoom: true });
          } else if (cmd === 'zoom-reset') {
            if (engine) {
              const { w, h } = getViewportSize();
              userAdjustedCamera = true;
              cam = engine.zoomedAt(cam, w / 2, h / 2, 1 / cam.zoom);
              applyTransform({ animate: true, userZoom: true });
            }
          } else if (cmd === 'toggle-sound') {
            if (boardSound) {
              const next = boardSound.setEnabled(!boardSound.isEnabled());
              if (next && engine && typeof engine.getSemanticZoomStep === 'function') {
                boardSound.playGearClick(engine.getSemanticZoomStep(cam.zoom, -1), 1);
              }
            }
            renderZoomPopover();
            syncDockVisibility();
          } else if (cmd === 'open-export') {
            zoomPopOpen = false;
            renderZoomPopover();
            syncDockVisibility();
            if (typeof onOpenExport === 'function') onOpenExport();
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
          } else if (cmd === 'focus-goal') {
            focusNextGoal();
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
            syncDockVisibility();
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
            renderLeftRail();
            renderDock();
          } else if (cmd === 'quote' && selectedCardId && onQuoteNode) {
            onQuoteNode(selectedCardId);
          } else if (cmd === 'reveal' && selectedCardId && onRevealInTree) {
            onRevealInTree(selectedCardId);
          } else if (cmd === 'open-file' && onOpenFile) {
            e.stopPropagation();
            onOpenFile(inspBtn.getAttribute('data-insp-path'));
          } else if (cmd === 'open-conv' && onOpenConversation) {
            onOpenConversation(inspBtn.getAttribute('data-insp-conv'));
          }
          return;
        }
        const cardEl = e.target.closest('[data-board-card]');
        if (cardEl) {
          const id = cardEl.getAttribute('data-board-card');
          selectCard(id);
          return;
        }
        const blockEl = e.target.closest('[data-board-block]');
        if (blockEl) {
          selectActiveBlock(blockEl.getAttribute('data-board-block'));
        }
      });

      const finishBlockEdit = (commit, inputEl) => {
        if (!editingBlockId || blockEditCommitted) return;
        blockEditCommitted = true;
        const bid = editingBlockId;
        const nextTitle = inputEl ? String(inputEl.value || '') : '';
        const blk = lastLayout && Array.isArray(lastLayout.blocks) ? lastLayout.blocks.find((b) => b && b.id === bid) : null;
        editingBlockId = '';
        renderCanvas({ forceFit: false });
        if (commit && blk && typeof onRenameBlock === 'function') {
          onRenameBlock({
            blockId: blk.id,
            rootNodeId: blk.rootNodeId || '',
            sourceSessionId: blk.sourceSessionId || '',
            isGlobal: isGlobalBoard(),
            title: nextTitle,
            prevTitle: blk.title || ''
          });
        }
      };

      stageEl.addEventListener('focusout', (e) => {
        const inp = e.target && e.target.closest && e.target.closest('[data-board-block-input]');
        if (inp) finishBlockEdit(true, inp);
      });

      stageEl.addEventListener('dblclick', (e) => {
        const editTitle = e.target && e.target.closest && e.target.closest('[data-board-editable-block]');
        if (editTitle && !isGlobalBoard() && typeof onRenameBlock === 'function') {
          e.preventDefault();
          e.stopPropagation();
          editingBlockId = editTitle.getAttribute('data-board-editable-block') || '';
          blockEditCommitted = false;
          renderCanvas({ forceFit: false });
          return;
        }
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
        const blkInput = e.target && e.target.closest && e.target.closest('[data-board-block-input]');
        if (blkInput) {
          e.stopPropagation();
          if (e.key === 'Enter') {
            e.preventDefault();
            finishBlockEdit(true, blkInput);
          } else if (e.key === 'Escape') {
            e.preventDefault();
            finishBlockEdit(false, blkInput);
          }
          return;
        }
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const exitEl = e.target && e.target.closest && e.target.closest('[data-board-exit-drill]');
        if (exitEl && typeof onExitDrill === 'function') {
          e.preventDefault();
          e.stopPropagation();
          onExitDrill();
          return;
        }
        const beatKeyEl = e.target && e.target.closest && e.target.closest('[data-board-beat-card]');
        if (beatKeyEl) {
          e.preventDefault();
          e.stopPropagation();
          overviewSheetOpen = false;
          if (dom && dom.viewport) dom.viewport.scrollTop = 0;
          focusCard(beatKeyEl.getAttribute('data-board-beat-card'), { animate: true, pulse: true });
          syncTopHudVisibility();
          return;
        }
        const rowEl = e.target && e.target.closest && e.target.closest('.board-switcher-row[data-board-focus-block], .board-rail-item[data-board-focus-block], .board-switcher-thumb[data-board-focus-block]');
        if (rowEl) {
          if (e.target && e.target.closest && e.target.closest('button')) return;
          e.preventDefault();
          overviewSheetOpen = false;
          focusBlock(rowEl.getAttribute('data-board-focus-block'), { expand: true, pulse: true });
          return;
        }
        const cardEl = e.target && e.target.closest && e.target.closest('[data-board-card]');
        if (!cardEl) return;
        e.preventDefault();
        const id = cardEl.getAttribute('data-board-card');
        selectCard(id);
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
              updateRailPosition();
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
        const scopeChanged = convKey !== lastConvKey;
        if (scopeChanged) {
          lastConvKey = convKey;
          railState?.folded.clear();
          lastRenderSig = '';
          hasFittedOnce = false;
          userAdjustedCamera = false;
          lastFitStructSig = '';
          lastLayoutVp = { w: 0, h: 0 };
          selectedCardId = null;
          hoveredCardId = null;
          focusedTickIdx = -1;
          scrubHoverIdx = -1;
          overviewSheetOpen = false;
          overviewNarrativeCollapsed = false;
          overviewListFilter = 'all';
          zoomPopOpen = false;
          topHandleHovered = false;
          topHovering = false;
          topFocusWithin = false;
          if (topHideTimer) {
            clearTimeout(topHideTimer);
            topHideTimer = null;
          }
          dockHandleHovered = false;
          dockHovering = false;
          dockFocusWithin = false;
          if (dockHideTimer) {
            clearTimeout(dockHideTimer);
            dockHideTimer = null;
          }
          lastFocusedBlockId = null;
          layoutModeOverride = '';
          detailModeOverride = '';
          expandedClusters.clear();
          collapsedClusters.clear();
          collapsedBlockIds.clear();
          attentionCycleIdx = 0;
          pivotCycleIdx = 0;
          goalCycleIdx = 0;
          editingBlockId = '';
          blockEditCommitted = false;
          if (boardSound) boardSound.reset();
        }
        const nextDrillKey = p.drillContext
          ? `${p.drillContext.rootLabel || ''}|${p.drillContext.sessionTitle || ''}`
          : '';
        const nextFilterKey = typeof p.filterStateKey === 'string' ? p.filterStateKey : '';
        const nextIsBound = Boolean(p.isBound);
        const nextNodesLen = Number(p.nodesCount) || 0;
        const nextIsRefining = Boolean(p.isRefining);
        const nextCanGlobalRefine = Boolean(p.canGlobalRefine);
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
        const nextRenderSig = `${convKey}\u0000${nextLang}\u0000${nextSessionTitle}\u0000${nextDrillKey}\u0000${nextIsFilterActive ? 1 : 0}\u0000${nextFilterKey}\u0000${nextIsBound ? 1 : 0}\u0000${nextNodesLen}\u0000${nextIsRefining ? 1 : 0}\u0000${nextCanGlobalRefine ? 1 : 0}\u0000${nextIsStreaming ? 1 : 0}`;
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
        if (nextBoardVm?.splitFocusId && (nextBoardVm.summary || nextBoardVm.pivots?.length) &&
            (scopeChanged || (!lastBoardVm?.summary && !lastBoardVm?.pivots?.length))) {
          overviewSheetOpen = true;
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
        canGlobalRefineFlag = nextCanGlobalRefine;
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
        renderLeftRail();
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
      focusNextGoal,
      focusOutcome,
      focusBlock,
      focusAdjacentBlock,
      getLayoutSnapshot() {
        return lastLayout;
      },
      getCamera() {
        return { ...cam };
      },
      getExportContext() {
        return {
          layout: lastLayout,
          boardVm: lastBoardVm,
          sessionTitle: lastSessionTitle,
          lang: lastLang
        };
      }
    };
  }

  return { createThoughtBoard };
})();
