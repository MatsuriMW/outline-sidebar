// Pure HTML & inline-SVG renderer for Thought-Chain Board HUD, switcher, scrub card, zoom menu, and inspector.
window.__OUTLINE_BOARD_HUD__ = (function () {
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
    const borderColor = group.isActive
      ? 'rgba(128,169,216,0.8)'
      : 'rgba(160,160,154,0.3)';
    return `<svg class="board-switcher-svg" width="80" height="48" viewBox="0 0 80 48" aria-hidden="true">` +
      `<rect x="0.75" y="0.75" width="78.5" height="46.5" rx="5.25" fill="var(--board-surface)" stroke="${borderColor}" stroke-width="1.1"/>` +
      cards +
      `</svg>`;
  }

  function renderTopHudHtml({
    boardVm,
    layout,
    isGlobal,
    selectedCardId,
    lastFocusedBlockId,
    lastSessionTitle,
    lastDrillContext,
    pivotsDrawerOpen,
    switcherOpen,
    collapsedBlockIds,
    isRefiningFlag,
    canGlobalRefine,
    hasDrillCallback,
    hasExitDrillCallback,
    lastIsBound,
    lastNodesLen,
    labels: l,
    icons,
    engine,
    formatTurn,
    escapeHtml
  }) {
    if (!boardVm) {
      return { visible: false, topHtml: '', quickHtml: '', hasQuick: false };
    }
    const pivots = Array.isArray(boardVm.pivots) ? boardVm.pivots : [];
    const blocks = Array.isArray(boardVm.blocks) ? boardVm.blocks : [];
    const attentionIds = Array.isArray(boardVm.attentionCardIds) ? boardVm.attentionCardIds : [];
    const summary = String(boardVm.summary || '').trim();
    const hasRealContent = Boolean(summary || pivots.length > 0);
    if ((!isGlobal && (!lastIsBound || lastNodesLen === 0)) || (isGlobal && blocks.length === 0)) {
      return { visible: false, topHtml: '', quickHtml: '', hasQuick: false };
    }

    const selCard = selectedCardId && layout && layout.cardMap ? layout.cardMap[selectedCardId] : null;
    const curBlkId = (selCard && selCard.blockId) || lastFocusedBlockId || boardVm.activeBlockId || (blocks[0] && blocks[0].id);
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

    const isLive = Boolean(boardVm.hasRunningTask);
    const hasOutcome = Boolean(boardVm && boardVm.outcome);
    const isDrawerOpen = pivotsDrawerOpen === null ? Boolean(isGlobal && hasRealContent) : pivotsDrawerOpen;
    const pivotsChipLabel = isGlobal && l.globalEvolutionTitle ? l.globalEvolutionTitle : l.pivotsTitle;

    const quickBtns = [];
    if (blocks.length > 0) {
      quickBtns.push(
        `<button type="button" class="board-hud-chip is-current${isLive ? ' is-live' : ''}" data-board-cmd="focus-current" title="${escapeHtml(l.locateCurrentTip)}">` +
          (isLive ? '<span class="board-live-dot"></span>' : (icons.ICON_TARGET || '')) +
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
          `${isDrawerOpen ? icons.ICON_CHEVRON_DOWN : icons.ICON_CHEVRON_RIGHT}` +
          `<span>${escapeHtml(pivotsChipLabel)}${pivots.length > 0 ? ` (${pivots.length})` : ''}</span>` +
        `</button>`
      );
    }
    if (hasOutcome) {
      quickBtns.push(
        `<button type="button" class="board-hud-chip is-outcome" data-board-cmd="focus-outcome">${escapeHtml(l.outcomeJump)}</button>`
      );
    }

    let draftHintHtml = '';
    if (!hasRealContent && isGlobal && canGlobalRefine && !isRefiningFlag && l.globalDraftBadge) {
      draftHintHtml = `<div class="board-draft-pill">${escapeHtml(l.globalDraftBadge)}</div>`;
    } else if (!hasRealContent && boardVm.isFallback && !isGlobal) {
      draftHintHtml = `<div class="board-draft-pill">${escapeHtml(isRefiningFlag ? l.draftRefiningBadge : l.draftBadge)}</div>`;
    }

    let switcherHtml = '';
    if (switcherOpen) {
      const groups = engine && typeof engine.buildSwitcherGroups === 'function'
        ? engine.buildSwitcherGroups(layout, boardVm)
        : [];
      const activeId = boardVm.activeBlockId || (blocks[blocks.length - 1] && blocks[blocks.length - 1].id);
      const hasExpandedOther = blocks.some((b) => b.id !== activeId && !collapsedBlockIds.has(b.id));
      const rowsHtml = groups.map((g) => {
        const title = g.title || l.stageFallback(g.index + 1);
        const statParts = [l.cardCount(g.cardCount)];
        if (g.doneCount > 0) statParts.push(l.statusDoneCount(g.doneCount));
        if (g.attentionCount > 0) statParts.push(l.statusAttentionCount(g.attentionCount));
        if (g.activeCount > 0) statParts.push(l.statusActiveCount(g.activeCount));
        if (g.openCount > 0) statParts.push(l.statusOpenCount(g.openCount));
        const isCur = g.blockId === curBlkId;
        const drillBtn = isGlobal && hasDrillCallback && g.sourceSessionId
          ? `<button type="button" class="board-sw-drill-btn" data-board-drill-session="${escapeHtml(g.sourceSessionId)}" title="${escapeHtml(l.drillSession)}">${escapeHtml(l.drillSession)}</button>`
          : '';
        return [
          `<div class="board-switcher-row${isCur ? ' is-current' : ''}" data-board-focus-block="${escapeHtml(g.blockId)}" role="button" tabindex="0">`,
          `  <div class="board-switcher-thumb">${renderMiniThumbSvg(g)}</div>`,
          `  <div class="board-switcher-meta">`,
          `    <div class="board-switcher-title">${escapeHtml(title)}</div>`,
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
      if (lastDrillContext && hasExitDrillCallback) {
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
          const prefix = isGlobal && p.sessionTitle ? `${p.sessionTitle} · ` : '';
          const isAct = selectedCardId === p.nodeId;
          return `<button type="button" class="board-pivot-chip${isAct ? ' is-active' : ''}" data-pivot-node="${escapeHtml(p.nodeId)}" title="${escapeHtml(p.reason || arrowText)}">${escapeHtml(prefix + arrowText)}</button>`;
        })
        .join('');
      const headHtml = isGlobal
        ? `<div class="board-pivot-head"><span class="board-pivot-title">${escapeHtml(pivotsChipLabel)}</span>${boardVm.synthesisStale && l.globalSynthesisStale ? `<span class="board-pivot-stale">${escapeHtml(l.globalSynthesisStale)}</span>` : ''}<button type="button" class="board-pivot-close" data-pivot-toggle="1" aria-label="${escapeHtml(l.collapse)}">×</button></div>`
        : '';
      drawerHtml = `<div class="board-pivot-float${isGlobal ? ' is-global-evo' : ''}" data-board-pivot-float>${headHtml}${summary ? `<span class="board-pivot-summary">${escapeHtml(summary)}</span>` : ''}${chipsHtml ? `<div class="board-pivot-chips">${chipsHtml}</div>` : ''}</div>`;
    }

    const topHtml = [
      `<button type="button" class="board-breadcrumb-pill${switcherOpen ? ' is-open' : ''}" data-board-switcher-toggle="1" title="${escapeHtml(l.switcherTip)}" aria-expanded="${switcherOpen ? 'true' : 'false'}">`,
      `  <span class="board-crumb-trail">${crumbParts.join('')}</span>`,
      `  <span class="board-crumb-caret">${switcherOpen ? (icons.ICON_CHEVRON_UP || icons.ICON_CHEVRON_DOWN) : icons.ICON_CHEVRON_DOWN}</span>`,
      `</button>`,
      switcherHtml,
      drawerHtml,
      draftHintHtml
    ].join('');

    const hasQuick = quickBtns.length > 0;
    const quickHtml = hasQuick ? `<div class="board-hud-chips">${quickBtns.join('')}</div>` : '';
    return { visible: true, topHtml, quickHtml, hasQuick };
  }

  function renderScrubCardHtml({ tick: tk, labels: l, icons, formatTurn, escapeHtml }) {
    const stMeta = icons.getStatusMeta(tk.effectiveStatus);
    const stepLbl = tk.stepKind ? l.stepLabel(tk.stepKind) : '';
    const turnText = tk.isBranch ? '↳' : tk.turn > 0 ? formatTurn(tk.turn) : '';
    const bodyPreview = tk.conclusion || tk.why || '';
    const footLeft = `${turnText ? turnText + ' · ' : ''}${tk.blockTitle || tk.sourceSessionTitle || tk.title}`;
    const stText = l.zh ? (stMeta.zhLabel || stMeta.label) : stMeta.label;
    return [
      `<div class="board-scrub-body is-c-${escapeHtml(tk.stepColorKey || tk.blockColorKey || 'gray')}">`,
      `  <div class="board-scrub-head">`,
      `    <span style="color:${stMeta.color};display:inline-flex;flex-shrink:0">${icons.renderStatusSvg(tk.effectiveStatus, false, 11)}</span>`,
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
  }

  function renderZoomPopoverHtml({ zoom, effectiveDetail, canToggleDetail, labels: l, icons, escapeHtml }) {
    const pct = `${Math.round(zoom * 100)}%`;
    const presets = [0.5, 0.75, 1, 1.5];
    return [
      `<div class="board-zp-row">`,
      `  <button type="button" class="board-zp-btn" data-board-cmd="zoom-out" title="${escapeHtml(l.zoomOut)}">${icons.ICON_MINUS}</button>`,
      `  <button type="button" class="board-zp-pct" data-board-cmd="zoom-reset" title="${escapeHtml(l.zoomReset)}">${pct}</button>`,
      `  <button type="button" class="board-zp-btn" data-board-cmd="zoom-in" title="${escapeHtml(l.zoomIn)}">${icons.ICON_PLUS}</button>`,
      `</div>`,
      `<div class="board-zp-presets">`,
      presets.map((p) => `<button type="button" class="board-zp-preset${Math.abs(zoom - p) < 0.04 ? ' is-active' : ''}" data-board-zoom-preset="${p}">${Math.round(p * 100)}%</button>`).join(''),
      `</div>`,
      canToggleDetail
        ? `<div class="board-zp-seg" role="tablist">` +
          `<button type="button" class="board-zp-seg-btn${effectiveDetail === 'spine' ? ' is-active' : ''}" data-board-detail="spine">${escapeHtml(l.modeSpine)}</button>` +
          `<button type="button" class="board-zp-seg-btn${effectiveDetail === 'full' ? ' is-active' : ''}" data-board-detail="full">${escapeHtml(l.modeFull)}</button>` +
          `</div>`
        : '',
      `<div class="board-zp-actions">`,
      `  <button type="button" class="board-zp-item" data-board-cmd="fit">${icons.ICON_FIT_VIEW}<span>${escapeHtml(l.fit)}</span></button>`,
      `  <button type="button" class="board-zp-item" data-board-cmd="copy-mermaid">${icons.ICON_MERMAID}<span>${escapeHtml(l.copyMermaid)}</span></button>`,
      `</div>`
    ].join('');
  }

  function renderInspectorHtml({ card, isGlobal, lastRealConvId, hasDrillCallback, labels: l, icons, formatTurn, escapeHtml }) {
    const stMeta = icons.getStatusMeta(card.effectiveStatus);
    const stepLabel = card.stepKind ? l.stepLabel(card.stepKind) : '';
    const turnText = card.isBranch ? '↳' : card.turn > 0 ? formatTurn(card.turn) : '';
    const files = Array.isArray(card.touchedFiles) ? card.touchedFiles : [];
    const firstFile = files[0] || '';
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
    const hasDecisionChoices = Array.isArray(card.decisionChoices) && card.decisionChoices.some((dc) => dc && dc.chosen);
    if (hasDecisionChoices) {
      for (const dc of card.decisionChoices.slice(0, 2)) {
        if (!dc || !dc.chosen) continue;
        metaRows.push(`<div class="board-insp-line"><span class="board-insp-key">${escapeHtml(l.zh ? '拍板' : 'Chosen')}</span><span class="board-insp-val">${escapeHtml(dc.chosen)}</span></div>`);
        if (Array.isArray(dc.rejected) && dc.rejected.length > 0) {
          metaRows.push(`<div class="board-insp-line is-why"><span class="board-insp-key">${escapeHtml(l.zh ? '否决' : 'Rejected')}</span><span class="board-insp-val">${escapeHtml(dc.rejected.join(' / '))}</span></div>`);
        }
      }
    }
    if (card.why) {
      if (!(hasDecisionChoices && card.whyIsAutoDecision)) {
        metaRows.push(`<div class="board-insp-line is-why"><span class="board-insp-key">${escapeHtml(l.whyLabel)}</span><span class="board-insp-val">${escapeHtml(card.why)}</span></div>`);
      }
    } else if (card.reasoningPreview) {
      metaRows.push(`<div class="board-insp-line is-thinking"><span class="board-insp-key">${escapeHtml(l.thinkingLabel)}</span><span class="board-insp-val">${escapeHtml(card.reasoningPreview)}</span></div>`);
    }

    const acts = [
      `<button type="button" class="board-insp-btn" data-insp-cmd="quote">${icons.ICON_QUOTE}<span>${escapeHtml(isGlobal ? l.globalQuoteToCurrent : l.quote)}</span></button>`
    ];
    if (isGlobal && hasDrillCallback && card.sourceSessionId) {
      acts.push(`<button type="button" class="board-insp-btn" data-board-drill-session="${escapeHtml(card.sourceSessionId)}"><span>${escapeHtml(l.drillSession)}</span></button>`);
    }
    if (!isOtherSession) {
      acts.push(`<button type="button" class="board-insp-btn" data-insp-cmd="reveal">${escapeHtml(l.reveal)}</button>`);
    }
    if (firstFile) {
      acts.push(`<button type="button" class="board-insp-btn" data-insp-cmd="open-file" data-insp-path="${escapeHtml(firstFile)}">${icons.ICON_FILE}<span>${escapeHtml(l.openFile)}</span></button>`);
    }
    if (targetConvId) {
      acts.push(`<button type="button" class="board-insp-btn" data-insp-cmd="open-conv" data-insp-conv="${escapeHtml(targetConvId)}">${icons.ICON_EXTERNAL}<span>${escapeHtml(isGlobal ? l.globalOpenSession : l.openChat)}</span></button>`);
    }

    return [
      `<div class="board-insp-head">`,
      `  <span class="board-insp-title-wrap">`,
      `    <span style="color:${stMeta.color};display:inline-flex;flex-shrink:0">${icons.renderStatusSvg(card.effectiveStatus, false, 13)}</span>`,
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

  return {
    renderMiniThumbSvg,
    renderTopHudHtml,
    renderScrubCardHtml,
    renderZoomPopoverHtml,
    renderInspectorHtml
  };
})();
