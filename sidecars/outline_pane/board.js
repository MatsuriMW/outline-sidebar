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
      ICON_MINUS,
      ICON_PLUS,
      ICON_CHEVRON_DOWN,
      ICON_CHEVRON_RIGHT,
      onQuoteNode,
      onRevealInTree,
      onDoubleClickNode,
      onOpenFile,
      onOpenConversation,
      onCopyMermaid
    } = opts;

    let lastBoardVm = null;
    let lastLayout = null;
    let lastLang = 'zh';
    let lastMatchesFn = () => true;
    let lastFilterActive = false;
    let lastIsBound = false;
    let lastNodesLen = 0;
    let cam = { x: 24, y: 24, zoom: 1 };
    let hasFittedOnce = false;
    let layoutModeOverride = ''; // '' | 'vertical' | 'spatial'
    let selectedCardId = null;
    let pivotCollapsed = false;
    let lastConvKey = '';
    let panDrag = null;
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
        staleBadge: zh ? '待复验' : 'stale'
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
      const rect = lastLayout.cardMap[nodeId];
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

      if (!hasRealContent && lastBoardVm.isFallback) {
        dom.pivotStrip.innerHTML = `<div class="board-draft-hint">${escapeHtml(l.draftBadge)}</div>`;
        return;
      }

      const toggleIcon = pivotCollapsed ? ICON_CHEVRON_RIGHT : ICON_CHEVRON_DOWN;
      const chipsHtml = pivots
        .map((p) => {
          const arrowText = p.from && p.to ? `${p.from} → ${p.to}` : p.to || p.from || p.reason;
          const isAct = selectedCardId === p.nodeId;
          return `<button type="button" class="board-pivot-chip${isAct ? ' is-active' : ''}" data-pivot-node="${escapeHtml(p.nodeId)}" title="${escapeHtml(p.reason || arrowText)}">${escapeHtml(arrowText)}</button>`;
        })
        .join('');

      dom.pivotStrip.innerHTML = [
        `<button type="button" class="board-pivot-toggle" data-pivot-toggle="1" title="${escapeHtml(pivotCollapsed ? l.expand : l.collapse)}">${toggleIcon}<span>${escapeHtml(l.pivotsTitle)}${pivots.length > 0 ? ` (${pivots.length})` : ''}</span></button>`,
        pivotCollapsed
          ? (summary ? `<span class="board-pivot-summary is-single">${escapeHtml(summary)}</span>` : '')
          : `<div class="board-pivot-body">${summary ? `<span class="board-pivot-summary">${escapeHtml(summary)}</span>` : ''}${chipsHtml ? `<div class="board-pivot-chips">${chipsHtml}</div>` : ''}</div>`
      ].join('');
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

      const vp = getViewportSize();
      const effectiveViewportW = vp.w > 40 ? vp.w : (stageEl.clientWidth || window.innerWidth || 380);
      const prevMode = lastLayout ? lastLayout.mode : '';
      lastLayout = engine
        ? engine.computeBoardLayout(lastBoardVm, {
            mode: layoutModeOverride || 'auto',
            viewportW: effectiveViewportW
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

      // Spotlight match set
      const matchSet = new Set();
      if (lastFilterActive) {
        for (const c of lastLayout.cards) {
          if (lastMatchesFn(c)) matchSet.add(c.id);
        }
      }

      // Edges SVG (backbone first, semantic edges on top)
      const orderedEdges = [
        ...lastLayout.edges.filter((e) => !e.isSemantic),
        ...lastLayout.edges.filter((e) => e.isSemantic)
      ];
      dom.svg.innerHTML = orderedEdges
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
            `  </div>`,
            `  ${sumHtml}`,
            `</div>`
          ].join('');
        })
        .join('');

      // Step cards
      const stepLabels = l.zh ? STEP_LABEL_ZH : STEP_LABEL_EN;
      dom.cardsLayer.innerHTML = lastLayout.cards
        .map((c) => {
          const stMeta = getStatusMeta(c.effectiveStatus);
          const stepLbl = c.stepKind ? (stepLabels[c.stepKind] || '') : '';
          const isMatch = !lastFilterActive || matchSet.has(c.id);
          const cls = [
            'board-card',
            `is-c-${c.stepColorKey || 'gray'}`,
            c.isBranch ? 'is-branch' : '',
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
            c.isTailUnrefined ? `<span class="board-tail-tag">${escapeHtml(l.tailTag)}</span>` : '',
            c.pinned ? `<span class="board-mini-pin">${ICON_PIN_FILLED}</span>` : '',
            c.isStale ? `<span class="board-mini-stale" title="${escapeHtml(l.staleBadge)}">${ICON_STALE}</span>` : ''
          ].filter(Boolean).join('');
          const cueText = c.why || c.reasoningPreview || '';
          const cueCls = c.why ? 'is-why' : 'is-thinking';
          const footParts = [];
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
        if (e.metaKey || e.ctrlKey) {
          const rect = dom.viewport.getBoundingClientRect();
          const sx = e.clientX - rect.left;
          const sy = e.clientY - rect.top;
          const delta = Math.max(-120, Math.min(120, e.deltaY));
          const factor = Math.exp(-delta * 0.004);
          cam = engine.zoomedAt(cam, sx, sy, factor);
        } else {
          cam = engine.panned(cam, -e.deltaX, -e.deltaY);
        }
        applyTransform();
      }, { passive: false });

      dom.viewport.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        if (e.target && e.target.closest && e.target.closest('.board-card, .board-controls')) return;
        panDrag = {
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          lastX: e.clientX,
          lastY: e.clientY,
          moved: false
        };
        dom.viewport.classList.add('is-panning');
        try {
          if (typeof dom.viewport.setPointerCapture === 'function') {
            dom.viewport.setPointerCapture(e.pointerId);
          }
        } catch (_) {}
      });

      dom.viewport.addEventListener('pointermove', (e) => {
        if (!panDrag || e.pointerId !== panDrag.pointerId) return;
        const engine = getLayoutEngine();
        if (!engine) return;
        const dx = e.clientX - panDrag.lastX;
        const dy = e.clientY - panDrag.lastY;
        panDrag.lastX = e.clientX;
        panDrag.lastY = e.clientY;
        if (Math.hypot(e.clientX - panDrag.startX, e.clientY - panDrag.startY) >= 4) {
          panDrag.moved = true;
        }
        cam = engine.panned(cam, dx, dy);
        applyTransform();
      });

      const endPan = (e) => {
        if (!panDrag || (e && e.pointerId !== panDrag.pointerId)) return;
        const wasMoved = panDrag.moved;
        panDrag = null;
        dom.viewport.classList.remove('is-panning');
        if (!wasMoved && selectedCardId) {
          selectedCardId = null;
          renderSelectionState();
          renderInspector();
          renderPivotStrip();
        }
      };
      dom.viewport.addEventListener('pointerup', endPan);
      dom.viewport.addEventListener('pointercancel', endPan);

      stageEl.addEventListener('click', (e) => {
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
        }
        lastBoardVm = p.board || null;
        lastLang = p.lang || 'zh';
        lastMatchesFn = typeof p.matchesCard === 'function' ? p.matchesCard : () => true;
        lastFilterActive = Boolean(p.isFilterActive);
        lastIsBound = Boolean(p.isBound);
        lastNodesLen = Number(p.nodesCount) || 0;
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
