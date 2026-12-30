// Pure HTML & inline-SVG renderer for Thought-Chain Board HUD, switcher, scrub card, zoom menu, and inspector.
window.__OUTLINE_BOARD_HUD__ = (function () {
  function getDrillBoardIcon(icons) {
    return (icons && icons.ICON_DRILL_BOARD) || (window.__OUTLINE_ICONS__ && window.__OUTLINE_ICONS__.ICON_DRILL_BOARD) || '';
  }

  function getHudModel() {
    return window.__OUTLINE_BOARD_HUD_MODEL__ || null;
  }

  function renderMiniThumbSvg(group, optsOrEsc) {
    const isFn = typeof optsOrEsc === 'function';
    const esc = isFn
      ? optsOrEsc
      : (optsOrEsc && typeof optsOrEsc.escapeHtml === 'function' ? optsOrEsc.escapeHtml : (s) => String(s || ''));
    const selectedCardId = !isFn && optsOrEsc && optsOrEsc.selectedCardId ? String(optsOrEsc.selectedCardId) : '';
    const fmtTurn = !isFn && optsOrEsc && typeof optsOrEsc.formatTurn === 'function'
      ? optsOrEsc.formatTurn
      : (t) => `#${t}`;
    const isZh = !isFn && optsOrEsc ? Boolean(optsOrEsc.isZh) : true;
    const model = getHudModel();
    if (!model || typeof model.buildTrajectorySparklineModel !== 'function') return '';
    const spark = model.buildTrajectorySparklineModel(group, { selectedCardId, formatTurn: fmtTurn, isZh });
    const polySvg = spark.polyPath
      ? `<path d="${spark.polyPath}" fill="none" stroke="rgba(244,243,238,0.24)" stroke-width="1.35" stroke-linejoin="round" stroke-linecap="round"/>`
      : '';
    const nodesSvg = spark.pts.map(({ beat: b, x, y, color: col, isSelected, tip, branchX, branchY }) => {
      let g = '';
      if (b.kind === 'goal') {
        g = `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.3" fill="rgba(106,194,198,0.22)" stroke="#6ac2c6" stroke-width="1.05"/>` +
          `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.75" fill="#d8f3f4"/>`;
      } else if (b.kind === 'question') {
        g = `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6" fill="#1e1e1c" stroke="${col}" stroke-width="1.35"/>`;
      } else if (b.kind === 'pivot') {
        const d = 3.5;
        g = `<polygon points="${x.toFixed(1)},${(y - d).toFixed(1)} ${(x + d).toFixed(1)},${y.toFixed(1)} ${x.toFixed(1)},${(y + d).toFixed(1)} ${(x - d).toFixed(1)},${y.toFixed(1)}" fill="#e2a86b"/>`;
      } else if (b.kind === 'decision') {
        g = `<rect x="${(x - 2.6).toFixed(1)}" y="${(y - 2.6).toFixed(1)}" width="5.2" height="5.2" rx="1.2" fill="${col}"/>`;
      } else if (b.kind === 'blocker') {
        g = `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.2" fill="rgba(220,130,126,0.24)" stroke="#dc827e" stroke-width="0.85"/>` +
          `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.9" fill="#dc827e"/>`;
      } else {
        g = `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.4" fill="${col}"/>`;
      }
      if (b.branch) {
        g += `<path d="M ${x.toFixed(1)} ${(y - 2.2).toFixed(1)} Q ${x.toFixed(1)} ${(branchY + 1.8).toFixed(1)}, ${branchX.toFixed(1)} ${branchY.toFixed(1)}" fill="none" stroke="#80a9d8" stroke-width="1.15" stroke-linecap="round"/>` +
          `<circle cx="${branchX.toFixed(1)}" cy="${branchY.toFixed(1)}" r="1.45" fill="#80a9d8"/>`;
      }
      if (!b.cardId) return g;
      return `<g class="board-sw-beat${isSelected ? ' is-selected' : ''}" data-board-beat-card="${esc(b.cardId)}" role="button" tabindex="0" aria-label="${esc(tip)}">` +
        `<title>${esc(tip)}</title>` +
        `<circle class="board-sw-beat-hit" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${spark.hitR.toFixed(1)}" fill="transparent"/>` +
        `<circle class="board-sw-beat-ring" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5.4"/>` +
        g +
        `</g>`;
    }).join('');
    const labelSvg = spark.depthLabel
      ? `<text x="74" y="39.5" text-anchor="end" fill="rgba(244,243,238,0.72)" font-size="10" font-family="var(--font-mono)" font-weight="600">${esc(spark.depthLabel)}</text>`
      : '';
    return `<svg class="board-switcher-svg" width="${spark.width}" height="${spark.height}" viewBox="0 0 ${spark.width} ${spark.height}" ${spark.hasInteractiveBeat ? 'role="group"' : 'aria-hidden="true"'}>` +
      polySvg +
      nodesSvg +
      `<rect x="6" y="42" width="68" height="2" rx="1" fill="rgba(255,255,255,0.08)"/>` +
      `<rect x="6" y="42" width="${spark.depthW}" height="2" rx="1" fill="${spark.barColor}" fill-opacity="0.88"/>` +
      labelSvg +
      `</svg>`;
  }

  function formatThumbTitle(group, isZh) {
    const model = getHudModel();
    return model && typeof model.formatTrajectoryThumbTitle === 'function'
      ? model.formatTrajectoryThumbTitle(group, isZh)
      : '';
  }

  function renderTopHudHtml({
    boardVm,
    layout,
    isGlobal,
    selectedCardId,
    lastFocusedBlockId,
    lastSessionTitle,
    lastDrillContext,
    sheetOpen,
    narrativeCollapsed = false,
    overviewListFilter = 'all',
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
    const isOpen = typeof sheetOpen === 'boolean'
      ? sheetOpen
      : Boolean(switcherOpen || (pivotsDrawerOpen === null ? Boolean(isGlobal && hasRealContent) : pivotsDrawerOpen));
    const overviewTitle = isGlobal && l.globalEvolutionTitle ? l.globalEvolutionTitle : l.pivotsTitle;
    const overviewChipLabel = isGlobal
      ? (l.overviewEvoShort || (l.zh ? '演进' : 'Evolution'))
      : l.pivotsTitle;
    const sectionLabel = isGlobal
      ? (l.overviewSessions || (l.zh ? '会话' : 'Sessions'))
      : (l.overviewStages || (l.zh ? '阶段' : 'Stages'));
    const hideSummaryLabel = l.overviewHideSummary || (l.zh ? '收起总述' : 'Hide summary');
    const showSummaryLabel = l.overviewShowSummary || (l.zh ? '展开总述' : 'Show summary');
    const allCountLabel = typeof l.overviewAllCount === 'function'
      ? l.overviewAllCount
      : (n) => (l.zh ? `全部 ${n}` : `All ${n}`);
    const pivotsOnlyLabel = typeof l.overviewPivotsOnly === 'function'
      ? l.overviewPivotsOnly
      : (n) => (l.zh ? `仅看转向 ${n}` : `Pivots ${n}`);
    const footStatsLabel = isGlobal
      ? (typeof l.overviewFootStats === 'function'
          ? l.overviewFootStats
          : (g, p) => (l.zh ? `${g} 个会话 · ${p} 处判断转向` : `${g} sessions · ${p} pivots`))
      : (typeof l.overviewStageFootStats === 'function'
          ? l.overviewStageFootStats
          : (g, p) => (l.zh ? `${g} 个阶段 · ${p} 处关键转向` : `${g} stages · ${p} pivots`));

    const goalIds = Array.isArray(boardVm.goalCardIds) ? boardVm.goalCardIds.filter(Boolean) : [];
    const quickBtns = [];
    if (goalIds.length > 0) {
      quickBtns.push(
        `<button type="button" class="board-hud-chip is-goal" data-board-cmd="focus-goal" title="${escapeHtml(l.locateGoalTip || (l.zh ? '定位用户提出的目标卡片' : 'Jump to user-stated goal card'))}">` +
          `<span aria-hidden="true">◎</span>` +
          `<span>${escapeHtml(l.locateGoal || (l.zh ? '目标' : 'Goal'))}</span>` +
          (goalIds.length > 1 ? `<span class="board-loc-cnt">${goalIds.length}</span>` : '') +
        `</button>`
      );
    }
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
        `<button type="button" class="board-hud-chip is-pivots${isOpen ? ' is-open' : ''}" data-pivot-toggle="1" title="${escapeHtml(isOpen ? l.collapse : l.expand)}" aria-expanded="${isOpen ? 'true' : 'false'}">` +
          `<span>${escapeHtml(overviewChipLabel)}${pivots.length > 0 ? ` · ${pivots.length}` : ''}</span>` +
        `</button>`
      );
    }
    if (hasOutcome) {
      quickBtns.push(
        `<button type="button" class="board-hud-chip is-outcome" data-board-cmd="focus-outcome">${escapeHtml(l.outcomeJump)}</button>`
      );
    }

    let draftHintHtml = '';
    if (!isOpen && !hasRealContent && isGlobal && canGlobalRefine && !isRefiningFlag && l.globalDraftBadge) {
      draftHintHtml = `<div class="board-draft-pill">${escapeHtml(l.globalDraftBadge)}</div>`;
    } else if (!isOpen && !hasRealContent && boardVm.isFallback && !isGlobal) {
      draftHintHtml = `<div class="board-draft-pill">${escapeHtml(isRefiningFlag ? l.draftRefiningBadge : l.draftBadge)}</div>`;
    }

    let sheetHtml = '';
    if (isOpen) {
      const groups = engine && typeof engine.buildSwitcherGroups === 'function'
        ? engine.buildSwitcherGroups(layout, boardVm)
        : [];
      const hudModel = getHudModel();
      const { pivotsByBlockId, unmappedPivots, groupsWithPivotsCount, effectiveFilter, visibleGroups } =
        hudModel && typeof hudModel.buildOverviewPivotIndex === 'function'
          ? hudModel.buildOverviewPivotIndex({
              groups,
              pivots,
              layout,
              boardVm,
              isGlobal,
              filter: overviewListFilter
            })
          : { pivotsByBlockId: new Map(), unmappedPivots: pivots, groupsWithPivotsCount: 0, effectiveFilter: 'all', visibleGroups: groups };

      const goalBannerText = String((boardVm && boardVm.goal) || '').trim();
      const goalBannerHtml = goalBannerText
        ? `<button type="button" class="board-ov-goal" data-pivot-node="${escapeHtml(boardVm.goalCardId || '')}">` +
            `<span class="board-ov-goal-label">◎ ${escapeHtml(isGlobal ? (l.globalGoalLabel || (l.zh ? '全局目标' : 'Overarching goal')) : (l.sessionGoalLabel || (l.zh ? '本场目标' : 'Session goal')))}</span>` +
            `<span class="board-ov-goal-text">${escapeHtml(goalBannerText)}</span>` +
          `</button>`
        : '';
      let upperHtml = '';
      if (hasRealContent) {
        const staleBadge = isGlobal && boardVm.synthesisStale && l.globalSynthesisStale
          ? `<span class="board-pivot-stale">${escapeHtml(l.globalSynthesisStale)}</span>`
          : '';
        const narrToggleBtn = summary
          ? `<button type="button" class="board-ov-ghost-btn" data-overview-narrative-toggle="1">${escapeHtml(narrativeCollapsed ? showSummaryLabel : hideSummaryLabel)}</button>`
          : '';
        const headHtml =
          `<div class="board-ov-head">` +
            `<span class="board-ov-title">${escapeHtml(overviewTitle)}</span>` +
            staleBadge +
            `<div class="board-ov-head-actions">` +
              narrToggleBtn +
              `<button type="button" class="board-pivot-close" data-pivot-toggle="1" aria-label="${escapeHtml(l.collapse)}">×</button>` +
            `</div>` +
          `</div>`;
        const narrHtml = summary && !narrativeCollapsed
          ? `<div class="board-ov-narrative-wrap"><p class="board-pivot-summary">${escapeHtml(summary)}</p></div>`
          : '';
        const unmappedHtml = unmappedPivots.length > 0 && !narrativeCollapsed
          ? `<div class="board-ov-unmapped">` +
              unmappedPivots.map((p) => {
                const arrowText = p.from && p.to ? `${p.from} → ${p.to}` : p.to || p.from || p.reason;
                const prefix = isGlobal && p.sessionTitle ? `${p.sessionTitle} · ` : '';
                const isAct = selectedCardId === p.nodeId;
                return `<button type="button" class="board-sw-inline-pivot${isAct ? ' is-active' : ''}" data-pivot-node="${escapeHtml(p.nodeId)}" title="${escapeHtml(p.reason || arrowText)}">↳ ${escapeHtml(prefix + arrowText)}</button>`;
              }).join('') +
            `</div>`
          : '';
        upperHtml = headHtml + goalBannerHtml + narrHtml + unmappedHtml;
      } else {
        upperHtml =
          `<div class="board-ov-subbar is-top">` +
            `<span class="board-ov-subbar-label">${escapeHtml(`${sectionLabel} · ${groups.length}`)}</span>` +
            `<button type="button" class="board-pivot-close" data-pivot-toggle="1" aria-label="${escapeHtml(l.collapse)}">×</button>` +
          `</div>` + goalBannerHtml;
      }

      const subbarHtml = hasRealContent && groups.length > 0
        ? `<div class="board-ov-subbar">` +
            `<span class="board-ov-subbar-label">${escapeHtml(`${sectionLabel} · ${groups.length}`)}</span>` +
            (groupsWithPivotsCount > 0 && groupsWithPivotsCount < groups.length
              ? `<div class="board-ov-filter-seg" role="tablist">` +
                  `<button type="button" role="tab" aria-selected="${effectiveFilter === 'all' ? 'true' : 'false'}" class="board-ov-filter-btn${effectiveFilter === 'all' ? ' is-active' : ''}" data-overview-filter="all">${escapeHtml(allCountLabel(groups.length))}</button>` +
                  `<button type="button" role="tab" aria-selected="${effectiveFilter === 'pivots' ? 'true' : 'false'}" class="board-ov-filter-btn${effectiveFilter === 'pivots' ? ' is-active' : ''}" data-overview-filter="pivots">${escapeHtml(pivotsOnlyLabel(groupsWithPivotsCount))}</button>` +
                `</div>`
              : '') +
          `</div>`
        : '';

      const activeId = boardVm.activeBlockId || (blocks[blocks.length - 1] && blocks[blocks.length - 1].id);
      const hasExpandedOther = blocks.some((b) => b.id !== activeId && !collapsedBlockIds.has(b.id));
      const rowsHtml = visibleGroups.map((g) => {
        const title = g.title || l.stageFallback(g.index + 1);
        const statParts = [l.cardCount(g.cardCount)];
        if (g.doneCount > 0) statParts.push(l.statusDoneCount(g.doneCount));
        if (g.attentionCount > 0) statParts.push(l.statusAttentionCount(g.attentionCount));
        if (g.activeCount > 0) statParts.push(l.statusActiveCount(g.activeCount));
        if (g.openCount > 0) statParts.push(l.statusOpenCount(g.openCount));
        const isCur = g.blockId === curBlkId;
        const distinctGoal = engine && typeof engine.getDistinctBlockGoal === 'function'
          ? engine.getDistinctBlockGoal(g)
          : '';
        const inlineGoalHtml = distinctGoal
          ? `<button type="button" class="board-sw-inline-goal" data-pivot-node="${escapeHtml(g.goalCardId || '')}" title="${escapeHtml(`${l.goalLabel || '目标'}: ${distinctGoal}`)}">◎ ${escapeHtml(distinctGoal)}</button>`
          : '';
        const rowPivots = pivotsByBlockId.get(g.blockId) || [];
        const inlinePivotsHtml = rowPivots.map((p) => {
          const arrowText = p.from && p.to ? `${p.from} → ${p.to}` : p.to || p.from || p.reason;
          const isAct = selectedCardId === p.nodeId;
          return `<button type="button" class="board-sw-inline-pivot${isAct ? ' is-active' : ''}" data-pivot-node="${escapeHtml(p.nodeId)}" title="${escapeHtml(p.reason || arrowText)}">↳ ${escapeHtml(arrowText)}</button>`;
        }).join('');
        const drillBtn = isGlobal && hasDrillCallback && g.sourceSessionId
          ? `<button type="button" class="board-sw-drill-btn" data-board-drill-session="${escapeHtml(g.sourceSessionId)}" title="${escapeHtml(l.drillSession)}" aria-label="${escapeHtml(l.drillSession)}">${getDrillBoardIcon(icons)}</button>`
          : '';
        const wsLabel = isGlobal ? String(g.workspaceName || g.summary || '').trim() : '';
        const subHtml = wsLabel
          ? `<span class="board-switcher-ws">${escapeHtml(wsLabel)}</span><span class="board-switcher-sub-sep" aria-hidden="true">·</span><span>${escapeHtml(statParts.join(' · '))}</span>`
          : escapeHtml(statParts.join(' · '));
        const thumbTip = formatThumbTitle(g, Boolean(l.zh));
        const thumbSvg = renderMiniThumbSvg(g, {
          escapeHtml,
          selectedCardId,
          formatTurn,
          isZh: Boolean(l.zh)
        });
        return [
          `<div class="board-switcher-row${isCur ? ' is-current' : ''}" data-board-focus-block="${escapeHtml(g.blockId)}" role="button" tabindex="0">`,
          `  <div class="board-switcher-thumb"${thumbTip ? ` title="${escapeHtml(thumbTip)}"` : ''}>${thumbSvg}</div>`,
          `  <div class="board-switcher-meta">`,
          `    <div class="board-switcher-title">${escapeHtml(title)}</div>`,
          `    <div class="board-switcher-sub">${subHtml}</div>`,
          inlineGoalHtml,
          inlinePivotsHtml,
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
      const footHint = pivots.length > 0
        ? `<span class="board-sw-foot-hint">${escapeHtml(footStatsLabel(groups.length, pivots.length))}</span>`
        : '';
      const hasFoot = footBtns.length > 0 || Boolean(footHint);
      sheetHtml = [
        `<div class="board-switcher-pop is-unified-sheet" data-board-switcher-pop role="dialog">`,
        upperHtml,
        subbarHtml,
        `  <div class="board-switcher-list">${rowsHtml}</div>`,
        hasFoot ? `  <div class="board-switcher-foot"><div class="board-sw-foot-actions">${footBtns.join('')}</div>${footHint}</div>` : '',
        `</div>`
      ].join('');
    }

    const commandBarHtml = [
      `<div class="board-hud-command-bar${isOpen ? ' is-open' : ''}">`,
      `  <button type="button" class="board-breadcrumb-pill${isOpen ? ' is-open' : ''}" data-board-switcher-toggle="1" title="${escapeHtml(l.switcherTip)}" aria-expanded="${isOpen ? 'true' : 'false'}">`,
      `    <span class="board-crumb-trail">${crumbParts.join('')}</span>`,
      `    <span class="board-crumb-caret">${isOpen ? (icons.ICON_CHEVRON_UP || icons.ICON_CHEVRON_DOWN) : icons.ICON_CHEVRON_DOWN}</span>`,
      `  </button>`,
      quickBtns.length > 0 ? `  <span class="board-hud-vdiv" aria-hidden="true"></span>` : '',
      quickBtns.length > 0 ? `  <div class="board-hud-chips">${quickBtns.join('')}</div>` : '',
      `</div>`
    ].join('');

    const topHtml = [
      commandBarHtml,
      sheetHtml,
      draftHintHtml
    ].join('');

    return { visible: true, topHtml, quickHtml: '', hasQuick: false };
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

  function renderZoomPopoverHtml({ zoom, effectiveDetail, canToggleDetail, zoomSoundEnabled = true, labels: l, icons, escapeHtml }) {
    const pct = `${Math.round(zoom * 100)}%`;
    const presets = [0.5, 0.75, 1, 1.5];
    const soundIcon = zoomSoundEnabled ? (icons.ICON_SOUND_ON || '') : (icons.ICON_SOUND_OFF || '');
    const soundLabel = zoomSoundEnabled ? (l.zoomSoundOn || (l.zh ? '缩放齿轮音 · 开' : 'Zoom click · On')) : (l.zoomSoundOff || (l.zh ? '缩放齿轮音 · 关' : 'Zoom click · Off'));
    const exportLabel = l.exportBoard || (l.zh ? '导出白板' : 'Export board');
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
      `  <button type="button" class="board-zp-item${zoomSoundEnabled ? ' is-active' : ''}" data-board-cmd="toggle-sound" aria-pressed="${zoomSoundEnabled ? 'true' : 'false'}" title="${escapeHtml(l.zoomSoundTip || soundLabel)}">${soundIcon}<span>${escapeHtml(soundLabel)}</span></button>`,
      `  <button type="button" class="board-zp-item" data-board-cmd="open-export">${icons.ICON_EXPORT || ''}<span>${escapeHtml(exportLabel)}</span></button>`,
      `  <button type="button" class="board-zp-item" data-board-cmd="copy-mermaid">${icons.ICON_MERMAID}<span>${escapeHtml(l.copyMermaid)}</span></button>`,
      `</div>`
    ].join('');
  }

  function renderInspectorHtml({ card, branchNode, isGlobal, lastRealConvId, hasDrillCallback, labels: l, icons, formatTurn, escapeHtml }) {
    const stMeta = icons.getStatusMeta(card.effectiveStatus);
    const stepLabel = card.stepKind ? l.stepLabel(card.stepKind) : '';
    const turnText = card.turn > 0 ? formatTurn(card.turn) : '';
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
    if (card.stepKind === 'goal' && card.goalPrompt && card.goalPrompt !== card.title) {
      metaRows.push(`<div class="board-insp-line is-goal"><span class="board-insp-key">${escapeHtml(l.goalRawLabel || (l.zh ? '目标原文' : 'Original goal'))}</span><span class="board-insp-val">${escapeHtml(card.goalPrompt)}</span></div>`);
    }
    if (card.isBranch) {
      const bm = card.branchMeta || {};
      const source = bm.addedBy && bm.addedBy !== 'coordinator' ? bm.addedBy + ' → ' + card.title : bm.agentPath;
      const context = [l.raw.statusLabel(card.effectiveStatus), source, bm.model, bm.workspace && '⎇ ' + bm.workspace,
        l.raw.formatRelTime(branchNode?.wakeupAt)].filter(Boolean).join(' · ');
      const rows = [
        [card.kind === 'swarm' ? 'Swarm' : l.raw.sub, context],
        [l.raw.branchBlocked, branchNode?.gateReason],
        [l.zh ? '回报' : 'Report', card.conclusion],
        [l.zh ? '任务' : 'Task', branchNode?.userPreview]
      ];
      for (const [key, value] of rows) {
        if (value) metaRows.push(`<div class="board-insp-line"><span class="board-insp-key">${escapeHtml(key)}</span><span class="board-insp-val">${escapeHtml(value)}</span></div>`);
      }
    } else if (card.conclusion) {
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
      acts.push(`<button type="button" class="board-insp-btn" data-board-drill-session="${escapeHtml(card.sourceSessionId)}" title="${escapeHtml(l.drillSession)}">${getDrillBoardIcon(icons)}<span>${escapeHtml(l.drillSession)}</span></button>`);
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

  function renderLeftRailHtml({
    boardVm,
    railState,
    layout,
    isGlobal,
    selectedCardId,
    lastFocusedBlockId,
    labels: l,
    icons,
    engine,
    formatTurn,
    escapeHtml
  }) {
    if (!boardVm || !layout) return '';
    const groups = engine && typeof engine.buildSwitcherGroups === 'function'
      ? engine.buildSwitcherGroups(layout, boardVm)
      : [];
    if (!groups.length) return '';
    const blocks = Array.isArray(boardVm.blocks) ? boardVm.blocks : [];
    const selCard = selectedCardId && layout && layout.cardMap ? layout.cardMap[selectedCardId] : null;
    const curBlkId = (selCard && selCard.blockId) || lastFocusedBlockId || boardVm.activeBlockId || (blocks[0] && blocks[0].id);
    const railTitle = l.railTitle || (l.zh ? '思维链' : 'Chains');
    const expandTip = l.railExpandTip || (l.zh ? '展开总览' : 'Expand overview');
    const toggleTip = escapeHtml(`${railState?.compact ? l.expand : l.collapse} ${railTitle}`);
    const dragTip = escapeHtml(l.zh ? '拖动思维链' : 'Drag chains');
    if (railState?.compact) {
      return `<button type="button" class="board-rail-launcher" data-board-rail-toggle aria-expanded="false" aria-label="${toggleTip}" title="${toggleTip} · ${dragTip}">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M2 13h5l3-9 4 16 3-10 2 3h3"/></svg>
      </button>`;
    }
    const itemsHtml = groups.map((g) => {
      const title = g.title || l.stageFallback(g.index + 1);
      const isCur = g.blockId === curBlkId;
      const wsLabel = isGlobal ? String(g.workspaceName || g.summary || '').trim() : '';
      const subParts = [l.cardCount(g.cardCount)];
      if (g.attentionCount > 0) subParts.push(l.statusAttentionCount(g.attentionCount));
      else if (g.activeCount > 0) subParts.push(l.statusActiveCount(g.activeCount));
      else if (g.doneCount > 0) subParts.push(l.statusDoneCount(g.doneCount));
      const thumbTip = formatThumbTitle(g, Boolean(l.zh));
      const thumbSvg = renderMiniThumbSvg(g, {
        escapeHtml,
        selectedCardId,
        formatTurn,
        isZh: Boolean(l.zh)
      });
      const distinctGoal = engine && typeof engine.getDistinctBlockGoal === 'function'
        ? engine.getDistinctBlockGoal(g)
        : '';
      const id = escapeHtml(g.blockId);
      const folded = railState?.folded.has(g.blockId);
      const focus = `data-board-focus-block="${id}" role="button" tabindex="0" aria-label="${escapeHtml(title)}"`;
      const bar = railState ? `<button type="button" class="board-rail-bar" data-board-rail-fold="${id}" aria-expanded="${!folded}" aria-label="${escapeHtml(title)}">
        <span>${escapeHtml(isGlobal ? (l.zh ? '会话' : 'Session') : (l.zh ? '阶段' : 'Stage'))} ${g.index + 1}</span>
        ${icons.ICON_CHEVRON_DOWN}
      </button>` : '';
      return [
        `<div class="board-rail-item${isCur ? ' is-current' : ''}" data-board-rail-item="${id}" ${railState ? '' : focus} data-rail-title="${escapeHtml(title)}" data-rail-ws="${escapeHtml(wsLabel)}" data-rail-goal="${escapeHtml(distinctGoal)}" data-rail-sub="${escapeHtml(subParts.join(' · '))}">`,
        bar,
        `  <div class="board-switcher-thumb" ${railState ? focus : ''}${folded ? ' hidden' : ''}${thumbTip ? ` title="${escapeHtml(thumbTip)}"` : ''}>${thumbSvg}</div>`,
        `</div>`
      ].join('');
    }).join('');

    return [
      `<div class="board-left-rail-head"${railState ? ` data-board-rail-handle title="${dragTip}"` : ''}>`,
      `  <span class="board-left-rail-title">${escapeHtml(railTitle)}</span>`,
      `  <div class="board-left-rail-acts">`,
      railState ? `<button type="button" class="board-left-rail-btn" data-board-rail-toggle aria-expanded="true" aria-label="${toggleTip}" title="${toggleTip}">${icons.ICON_MINUS}</button>` : '',
      `    <button type="button" class="board-left-rail-btn" data-board-rail-expand="1" title="${escapeHtml(expandTip)}" aria-label="${escapeHtml(expandTip)}">${icons.ICON_OVERVIEW_EXPAND || ''}</button>`,
      `  </div>`,
      `</div>`,
      `<div class="board-left-rail-list">${itemsHtml}</div>`,
      `<div class="board-rail-tooltip" data-board-rail-tooltip style="display:none;" role="tooltip"></div>`
    ].join('');
  }

  return {
    renderMiniThumbSvg,
    renderTopHudHtml,
    renderLeftRailHtml,
    renderScrubCardHtml,
    renderZoomPopoverHtml,
    renderInspectorHtml
  };
})();
