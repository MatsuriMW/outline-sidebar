window.__OUTLINE_BOARD__ = (function () {
  const EDGE_DASH = new Set(['pivots_to', 'revises', 'branches_to', 'raises']);

  const PHASE_LABEL_ZH = {
    explore: '探索',
    hypothesize: '假设',
    pivot: '转向',
    build: '实现',
    verify: '验证',
    decide: '定论'
  };
  const PHASE_LABEL_EN = {
    explore: 'Explore',
    hypothesize: 'Hypothesize',
    pivot: 'Pivot',
    build: 'Build',
    verify: 'Verify',
    decide: 'Decide'
  };

  const STEP_LABEL_ZH = {
    goal: '目标',
    question: '提问',
    hypothesis: '假设',
    finding: '发现',
    pivot: '转向',
    decision: '定论',
    action: '行动',
    blocker: '阻塞'
  };
  const STEP_LABEL_EN = {
    goal: 'Goal',
    question: 'Question',
    hypothesis: 'Hypothesis',
    finding: 'Finding',
    pivot: 'Pivot',
    decision: 'Decision',
    action: 'Action',
    blocker: 'Blocker'
  };

  function getLayoutEngine() {
    return window.__OUTLINE_BOARD_LAYOUT__ || null;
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
    let selectedCardId = null;
    let pivotCollapsed = false;
    let lastConvKey = '';
    let panDrag = null;
    let suppressClickUntil = 0;
    let isRefiningFlag = false;
    let isStreamingPreviewFlag = false;
    let pendingAutoFit = false;
    let resizeObs = null;

    let dom = null;

    function labels() {
      const zh = lastLang === 'zh';
      return {
        zh,
        emptyUnbound: zh ? '当前面板未绑定具体会话。' : 'No conversation bound to this pane.',
        emptyWait: zh ? '会话尚无轮次，发送消息并刷新后将自动生成思维链白板。' : 'No turns yet. Send a message and refresh to see the thought-chain board.',
        draftBadge: zh ? '启发式草图 · 点「精细化」生成语义连线与转折' : 'Draft graph · click Refine for semantic links & pivots',
        draftRefiningBadge: zh ? '正在流式整理思维链与语义连线…' : 'Streaming thought-chain blocks & semantic links…',
        pivotsTitle: zh ? '关键转向' : 'Pivots',
        collapse: zh ? '收起' : 'Hide',
        expand: zh ? '展开' : 'Show',
        zoomOut: zh ? '缩小' : 'Zoom out',
        zoomIn: zh ? '放大' : 'Zoom in',
        zoomReset: zh ? '重置缩放' : 'Reset zoom',
        fit: zh ? '适应画布 (F)' : 'Fit view (F)',
        toHorizontal: zh ? '切换横向网格' : 'Switch to spatial grid',
        toVertical: zh ? '切换纵向流' : 'Switch to vertical flow',
        copyMermaid: zh ? '复制 Mermaid' : 'Copy Mermaid',
        whyLabel: zh ? '转向理由' : 'Why',
        thinkingLabel: zh ? '推理线索' : 'Thinking cue',
        concLabel: zh ? '结论' : 'Conclusion',
        quote: zh ? '引用' : 'Quote',
        reveal: zh ? '看目录原文' : 'Reveal in outline',
        openFile: zh ? '打开文件' : 'Open file',
        openChat: zh ? '打开子会话 ↗' : 'Open chat ↗',
        close: zh ? '关闭' : 'Close',
        openItems: (n) => (zh ? `${n} 待定` : `${n} open`),
        tailTag: zh ? '未精排' : 'New',
        subBadge: zh ? '子会话' : 'subagent',
        swarmBadge: 'Swarm',
        verifiedTip: zh ? '已通过命令验证' : 'Verified',
        staleBadge: zh ? '待复验' : 'stale',
        modeSpine: zh ? '骨干' : 'Spine',
        modeFull: zh ? '全部' : 'All',
        outcomeJump: zh ? '成果' : 'Outcome',
        outcomeTitle: zh ? '本场成果总账' : 'Session Outcome',
        outcomeDecisions: zh ? '最终定论' : 'Decisions',
        outcomeDeliverables: zh ? '实质产出' : 'Deliverables',
        outcomeOpen: zh ? '未尽事项' : 'Open Items',
        copyStage: zh ? '复制阶段交接卡' : 'Copy stage handoff',
        copyOutcome: zh ? '复制总账' : 'Copy recap',
        supersededTag: zh ? '已转向' : 'Revised',
        foldRoutine: (n) => (zh ? `+${n} 执行步` : `+${n} routine`),
        branchClusterCollapsed: (n, ok, err, run) => {
          const parts = [zh ? `${n} 子任务` : `${n} subagents`];
          if (run > 0) parts.push(`${run}▶`);
          if (err > 0) parts.push(`${err}!`);
          if (ok > 0) parts.push(`${ok}✓`);
          return parts.join(' · ');
        },
        branchClusterExpanded: (n) => (zh ? `收起 ${n} 子任务` : `Hide ${n} subagents`)
      };
    }

    function ensureDom() {
      if (dom || !stageEl) return dom;
      stageEl.innerHTML = [
        '<div class="board-pivot-strip" data-board-pivot style="display:none;"></div>',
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

    function applyTransform() {
      if (!dom) return;
      dom.world.style.transform = `translate3d(${cam.x.toFixed(1)}px, ${cam.y.toFixed(1)}px, 0) scale(${cam.zoom.toFixed(4)})`;
      const gridStep = Math.max(10, Math.round(20 * cam.zoom));
      dom.viewport.style.backgroundSize = `${gridStep}px ${gridStep}px`;
      dom.viewport.style.backgroundPosition = `${Math.round(cam.x)}px ${Math.round(cam.y)}px`;
      if (dom.pctBtn) dom.pctBtn.textContent = `${Math.round(cam.zoom * 100)}%`;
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

    function focusCard(nodeId) {
      if (!lastLayout || !lastLayout.cardMap) return;
      let rect = lastLayout.cardMap[nodeId];
      if (!rect) {
        const hitPill = (lastLayout.foldPills || []).find((p) => (p.hiddenCardIds || []).includes(nodeId));
        const hitCluster = !hitPill
          ? (lastLayout.branchClusters || []).find((cl) => (cl.branches || []).some((b) => b.id === nodeId))
          : null;
        const hit = hitPill || hitCluster;
        if (hit && hit.id) {
          expandedClusters.add(hit.id);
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
      applyTransform();
      renderSelectionState();
      renderInspector();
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

    function renderPivotStrip() {
      if (!dom || !lastBoardVm) return;
      const l = labels();
      const pivots = Array.isArray(lastBoardVm.pivots) ? lastBoardVm.pivots : [];
      const summary = String(lastBoardVm.summary || '').trim();
      const hasRealContent = Boolean(summary || pivots.length > 0);
      if (!lastIsBound || lastNodesLen === 0) {
        dom.pivotStrip.style.display = 'none';
        dom.pivotStrip.innerHTML = '';
        return;
      }
      if (!hasRealContent && !lastBoardVm.isFallback) {
        dom.pivotStrip.style.display = 'none';
        dom.pivotStrip.innerHTML = '';
        return;
      }
      dom.pivotStrip.style.display = 'flex';
      dom.pivotStrip.classList.toggle('is-collapsed', pivotCollapsed);

      if (!hasRealContent && lastBoardVm.isFallback && !(lastBoardVm.spineStats && (lastBoardVm.spineStats.routineCount > 0 || lastBoardVm.spineStats.branchCount > 0)) && !lastBoardVm.outcome) {
        dom.pivotStrip.innerHTML = `<div class="board-draft-hint">${escapeHtml(isRefiningFlag ? l.draftRefiningBadge : l.draftBadge)}</div>`;
        return;
      }

      const toggleIcon = pivotCollapsed ? ICON_CHEVRON_RIGHT : ICON_CHEVRON_DOWN;
      const effectiveDetail = getEffectiveDetailMode();
      const canToggleDetail = Boolean(
        lastBoardVm &&
          lastBoardVm.spineStats &&
          (lastBoardVm.spineStats.routineCount > 0 || lastBoardVm.spineStats.branchCount > 0)
      );
      const hasOutcome = Boolean(lastBoardVm && lastBoardVm.outcome);
      const rightToolsHtml = [
        canToggleDetail
          ? `<div class="board-mode-toggle" role="tablist">` +
            `<button type="button" class="board-mode-btn${effectiveDetail === 'spine' ? ' is-active' : ''}" data-board-detail="spine">${escapeHtml(l.modeSpine)}</button>` +
            `<button type="button" class="board-mode-btn${effectiveDetail === 'full' ? ' is-active' : ''}" data-board-detail="full">${escapeHtml(l.modeFull)}</button>` +
            `</div>`
          : '',
        hasOutcome
          ? `<button type="button" class="board-outcome-jump" data-board-cmd="focus-outcome">${escapeHtml(l.outcomeJump)}</button>`
          : ''
      ].filter(Boolean).join('');

      const chipsHtml = pivots
        .map((p) => {
          const arrowText = p.from && p.to ? `${p.from} → ${p.to}` : p.to || p.from || p.reason;
          const isAct = selectedCardId === p.nodeId;
          return `<button type="button" class="board-pivot-chip${isAct ? ' is-active' : ''}" data-pivot-node="${escapeHtml(p.nodeId)}" title="${escapeHtml(p.reason || arrowText)}">${escapeHtml(arrowText)}</button>`;
        })
        .join('');

      dom.pivotStrip.innerHTML = [
        hasRealContent
          ? `<button type="button" class="board-pivot-toggle" data-pivot-toggle="1" title="${escapeHtml(pivotCollapsed ? l.expand : l.collapse)}">${toggleIcon}<span>${escapeHtml(l.pivotsTitle)}${pivots.length > 0 ? ` (${pivots.length})` : ''}</span></button>`
          : `<div class="board-draft-hint" style="flex:1;min-width:0;">${escapeHtml(isRefiningFlag ? l.draftRefiningBadge : l.draftBadge)}</div>`,
        hasRealContent
          ? (pivotCollapsed
              ? (summary ? `<span class="board-pivot-summary is-single" style="flex:1;min-width:0;">${escapeHtml(summary)}</span>` : '<span style="flex:1;"></span>')
              : `<div class="board-pivot-body">${summary ? `<span class="board-pivot-summary">${escapeHtml(summary)}</span>` : ''}${chipsHtml ? `<div class="board-pivot-chips">${chipsHtml}</div>` : ''}</div>`)
          : '',
        rightToolsHtml ? `<div class="board-pivot-tools">${rightToolsHtml}</div>` : ''
      ].join('');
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
      const stepLabels = l.zh ? STEP_LABEL_ZH : STEP_LABEL_EN;
      const stepLabel = card.stepKind ? (stepLabels[card.stepKind] || '') : '';
      const turnText = card.isBranch ? '↳' : card.turn > 0 ? formatTurn(card.turn) : '';
      const files = Array.isArray(card.touchedFiles) ? card.touchedFiles : [];
      const firstFile = files[0] || '';
      const branchConvId = card.isBranch && card.branchMeta && card.branchMeta.conversationId
        ? String(card.branchMeta.conversationId)
        : '';

      const metaRows = [];
      if (card.conclusion) {
        metaRows.push(`<div class="board-insp-line"><span class="board-insp-key">${escapeHtml(l.concLabel)}</span><span class="board-insp-val">${escapeHtml(card.conclusion)}</span></div>`);
      }
      if (card.why) {
        metaRows.push(`<div class="board-insp-line is-why"><span class="board-insp-key">${escapeHtml(l.whyLabel)}</span><span class="board-insp-val">${escapeHtml(card.why)}</span></div>`);
      }
      if (card.reasoningPreview) {
        metaRows.push(`<div class="board-insp-line is-thinking"><span class="board-insp-key">${escapeHtml(l.thinkingLabel)}</span><span class="board-insp-val">${escapeHtml(card.reasoningPreview)}</span></div>`);
      }

      const acts = [
        `<button type="button" class="board-insp-btn" data-insp-cmd="quote">${ICON_QUOTE}<span>${escapeHtml(l.quote)}</span></button>`,
        `<button type="button" class="board-insp-btn" data-insp-cmd="reveal">${escapeHtml(l.reveal)}</button>`
      ];
      if (firstFile) {
        acts.push(`<button type="button" class="board-insp-btn" data-insp-cmd="open-file" data-insp-path="${escapeHtml(firstFile)}">${ICON_FILE}<span>${escapeHtml(l.openFile)}</span></button>`);
      }
      if (branchConvId) {
        acts.push(`<button type="button" class="board-insp-btn" data-insp-cmd="open-conv" data-insp-conv="${escapeHtml(branchConvId)}">${ICON_EXTERNAL}<span>${escapeHtml(l.openChat)}</span></button>`);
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

      if (!lastIsBound || lastNodesLen === 0 || !lastBoardVm || !Array.isArray(lastBoardVm.cards) || lastBoardVm.cards.length === 0) {
        dom.world.style.display = 'none';
        dom.controls.style.display = 'none';
        dom.empty.style.display = 'flex';
        dom.empty.textContent = !lastIsBound ? l.emptyUnbound : l.emptyWait;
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
          return `<span class="board-edge-label is-edge-${escapeHtml(e.type)}${isDim ? ' is-board-dimmed' : ''}" data-board-edge-label="${escapeHtml(e.id)}" style="left:${e.labelPos.x}px;top:${e.labelPos.y}px;">${escapeHtml(e.label)}</span>`;
        })
        .join('');

      // Blocks
      const phaseLabels = l.zh ? PHASE_LABEL_ZH : PHASE_LABEL_EN;
      dom.blocksLayer.innerHTML = lastLayout.blocks
        .map((blk) => {
          const phaseLbl = blk.phase ? (phaseLabels[blk.phase] || '') : '';
          const blkCls = [
            'board-block',
            `is-c-${blk.colorKey || 'gray'}`,
            blk.isSynthetic ? 'is-synthetic' : '',
            blk.isActive ? 'is-active' : ''
          ].filter(Boolean).join(' ');
          const rangeHtml = blk.turnRange
            ? `<span class="board-block-range">${escapeHtml(blk.turnRange)}</span>`
            : '';
          const sumHtml = blk.summary
            ? `<div class="board-block-summary" title="${escapeHtml(blk.summary)}">${escapeHtml(blk.summary)}</div>`
            : '';
          return [
            `<div class="${blkCls}" style="left:${blk.x}px;top:${blk.y}px;width:${blk.w}px;height:${blk.h}px;">`,
            `  <div class="board-block-head">`,
            phaseLbl ? `    <span class="board-phase-pill is-c-${escapeHtml(blk.colorKey || 'gray')}">${escapeHtml(phaseLbl)}</span>` : '',
            `    <span class="board-block-title" title="${escapeHtml(blk.title)}">${escapeHtml(blk.title)}</span>`,
            `    ${rangeHtml}`,
            `    <button type="button" class="board-block-copy-btn" data-board-copy-block="${escapeHtml(blk.id)}" title="${escapeHtml(l.copyStage)}" aria-label="${escapeHtml(l.copyStage)}">${ICON_COPY || ''}</button>`,
            `  </div>`,
            `  ${sumHtml}`,
            `</div>`
          ].join('');
        })
        .join('');

      // Step cards + routine fold pills + branch cluster pills + outcome ledger card
      const stepLabels = l.zh ? STEP_LABEL_ZH : STEP_LABEL_EN;
      const cardsHtml = lastLayout.cards
        .map((c) => {
          const stMeta = getStatusMeta(c.effectiveStatus);
          const roleLabel = c.isBranch ? (l.zh ? c.branchRoleZh : c.branchRoleEn) : '';
          const stepLbl = c.stepKind ? (stepLabels[c.stepKind] || '') : roleLabel;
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
          const cueText = !c.isCompact && !c.isMiniBranch ? (c.why || c.reasoningPreview || '') : '';
          const cueCls = c.why ? 'is-why' : 'is-thinking';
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
            (out.artifacts || []).map((a) => `<button type="button" class="board-out-chip" data-insp-cmd="open-file" data-insp-path="${escapeHtml(a.path || a.label)}">${escapeHtml(a.label)}</button>`).join('') +
            (out.files || []).slice(0, 8).map((f) => `<button type="button" class="board-out-chip" data-insp-cmd="open-file" data-insp-path="${escapeHtml(f)}">${escapeHtml(String(f).split(/[\\/]/).pop())}</button>`).join('') +
            (out.totalFilesCount > 8 ? `<span class="board-out-more">+${out.totalFilesCount - 8}</span>` : '') +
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

      dom.cardsLayer.innerHTML = cardsHtml + pillsHtml + clustersHtml + outcomeHtml;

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
        if (e.target && e.target.closest && e.target.closest('.board-controls, .board-block-copy-btn, .board-outcome-copy-btn')) return;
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
        const copyBlockBtn = e.target.closest('[data-board-copy-block]');
        if (copyBlockBtn) {
          const engine = getLayoutEngine();
          if (lastBoardVm && engine && typeof engine.blockToHandoffMarkdown === 'function' && onCopyHandoff) {
            onCopyHandoff(engine.blockToHandoffMarkdown(lastBoardVm, copyBlockBtn.getAttribute('data-board-copy-block'), lastLang));
          }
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
          pivotCollapsed = !pivotCollapsed;
          renderPivotStrip();
          return;
        }
        const pivotBtn = e.target.closest('[data-pivot-node]');
        if (pivotBtn) {
          focusCard(pivotBtn.getAttribute('data-pivot-node'));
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
          } else if (cmd === 'focus-outcome' && lastLayout && lastLayout.outcomeRect) {
            const { w, h } = getViewportSize();
            const r = lastLayout.outcomeRect;
            const targetZoom = Math.max(0.75, Math.min(1.0, (w - 32) / Math.max(r.w, 1)));
            cam = {
              x: w / 2 - (r.x + r.w / 2) * targetZoom,
              y: h / 2 - (r.y + r.h / 2) * targetZoom,
              zoom: targetZoom
            };
            applyTransform();
          } else if (cmd === 'toggle-mode') {
            const cur = (lastLayout && lastLayout.mode) || 'vertical';
            layoutModeOverride = cur === 'vertical' ? 'spatial' : 'vertical';
            renderCanvas({ forceFit: true });
          } else if (cmd === 'copy-mermaid') {
            if (lastBoardVm && onCopyMermaid && engine && typeof engine.boardToMermaid === 'function') {
              onCopyMermaid(engine.boardToMermaid(lastBoardVm));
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
        if (onDoubleClickNode) onDoubleClickNode(cardEl.getAttribute('data-board-card'));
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
        const convKey = String(p.conversationId || '');
        if (convKey !== lastConvKey) {
          lastConvKey = convKey;
          hasFittedOnce = false;
          selectedCardId = null;
          layoutModeOverride = '';
          detailModeOverride = '';
          expandedClusters.clear();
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
        focusCard(nodeId);
      },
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
