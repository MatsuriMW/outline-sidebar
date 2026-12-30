// Pure HTML & inline-SVG renderer for Thought-Chain Board canvas layers (edges, blocks, cards, pills, clusters, outcome).
// Zero DOM access so canvas markup can be tested directly in Node VM contexts alongside thought-board-hud.js.
window.__OUTLINE_BOARD_RENDERER__ = (function () {

  function renderBoardEdgesSvg({ layout, filterActive, matchSet, edgeDashSet, escapeHtml }) {
    const orderedEdges = [
      ...layout.edges.filter((e) => !e.isSemantic),
      ...layout.edges.filter((e) => e.isSemantic)
    ];
    const connectorPaths = [
      ...(layout.branchClusters || [])
        .filter((cl) => cl.connectorPath)
        .map((cl) => `<path class="board-branch-rail" d="${cl.connectorPath}" fill="none"/>`),
      ...layout.cards
        .filter((c) => c.connectorPath)
        .map((c) => `<path class="board-branch-rail" d="${c.connectorPath}" fill="none"/>`)
    ].join('');
    const svgHtml = connectorPaths + orderedEdges
      .map((e) => {
        const isDim = filterActive && !matchSet.has(e.fromNodeId) && !matchSet.has(e.toNodeId);
        const cls = [
          'board-edge-group',
          `is-edge-${e.type}`,
          e.isSemantic ? 'is-semantic' : 'is-backbone',
          isDim ? 'is-board-dimmed' : ''
        ].filter(Boolean).join(' ');
        const dashAttr = edgeDashSet && edgeDashSet.has(e.type) ? ' stroke-dasharray="5 3.5"' : '';
        return `<g class="${cls}" data-board-edge="${escapeHtml(e.id)}"><path class="board-edge-line" d="${e.path}"${dashAttr} fill="none"/><path class="board-edge-arrow" d="${e.arrowPath}"/></g>`;
      })
      .join('');
    const edgeLabelsHtml = orderedEdges
      .filter((e) => e.isSemantic && e.label)
      .map((e) => {
        const isDim = filterActive && !matchSet.has(e.fromNodeId) && !matchSet.has(e.toNodeId);
        return `<span class="board-edge-label is-edge-${escapeHtml(e.type)}${e.lane >= 0 ? ' is-detour' : ''}${isDim ? ' is-board-dimmed' : ''}" data-board-edge-label="${escapeHtml(e.id)}" style="left:${e.labelPos.x}px;top:${e.labelPos.y}px;">${escapeHtml(e.label)}</span>`;
      })
      .join('');
    return { svgHtml, edgeLabelsHtml };
  }

  function branchProgress(stats, labels, escapeHtml) {
    const { count, doneCount, errorCount, activeCount } = stats;
    const text = labels.branchClusterCollapsed(count, doneCount, errorCount, activeCount);
    return `<span class="board-branch-progress" style="--done:${Math.round(100 * doneCount / count)}%">${escapeHtml(text)}</span>`;
  }

  function renderBoardBlocksHtml({ blocks, isGlobal, hasDrillCallback, editingBlockId = '', canRenameBlock = false, labels: l, icons, escapeHtml }) {
    const drillBoardIcon = (icons && icons.ICON_DRILL_BOARD) || (window.__OUTLINE_ICONS__ && window.__OUTLINE_ICONS__.ICON_DRILL_BOARD) || '';
    const extIcon = (icons && icons.ICON_EXTERNAL) || '↗';
    const chevRight = (icons && icons.ICON_CHEVRON_RIGHT) || '';
    const chevDown = (icons && icons.ICON_CHEVRON_DOWN) || '';
    const copyIcon = (icons && icons.ICON_COPY) || '';
    const editIcon = (icons && icons.ICON_EDIT) || (window.__OUTLINE_ICONS__ && window.__OUTLINE_ICONS__.ICON_EDIT) || '';
    return (blocks || [])
      .map((blk, blkIdx) => {
        const phaseLbl = blk.phase ? l.phaseLabel(blk.phase) : '';
        const stageNum = blk.fallbackStageIndex > 0 ? blk.fallbackStageIndex : blkIdx + 1;
        const idxBadge = String(blkIdx + 1).padStart(2, '0');
        const blkTitle = blk.title || l.stageFallback(stageNum);
        const isCol = Boolean(blk.isCollapsed);
        const isEditable = Boolean(canRenameBlock && (isGlobal ? blk.sourceSessionId : blk.rootNodeId));
        const isEditing = Boolean(isEditable && editingBlockId === blk.id);
        const titleElHtml = isEditing
          ? `<input type="text" class="board-block-title-input" data-board-block-input="${escapeHtml(blk.id)}" value="${escapeHtml(blkTitle)}" maxlength="60" placeholder="${escapeHtml(l.renameTitlePlaceholder || '')}" aria-label="${escapeHtml(isGlobal ? (l.renameSessionTip || l.renameTitleTip || '') : (l.renameBlockTip || l.renameTitleTip || ''))}" />`
          : `<span class="board-block-title"${isEditable && !isGlobal ? ` data-board-editable-block="${escapeHtml(blk.id)}"` : ''} title="${escapeHtml(blkTitle)}">${escapeHtml(blkTitle)}</span>`;
        const editBtnHtml = isEditable && !isEditing
          ? `<button type="button" class="board-block-edit-btn" data-board-edit-block="${escapeHtml(blk.id)}" title="${escapeHtml(isGlobal ? (l.renameSessionTip || '') : (l.renameBlockTip || ''))}" aria-label="${escapeHtml(isGlobal ? (l.renameSessionTip || '') : (l.renameBlockTip || ''))}">${editIcon}</button>`
          : '';
        const blkCls = [
          'board-block',
          `is-c-${blk.colorKey || 'gray'}`,
          blk.isSynthetic ? 'is-synthetic' : '',
          blk.isActive ? 'is-active' : '',
          isCol ? 'is-collapsed' : ''
        ].filter(Boolean).join(' ');
        const rangeHtml = blk.turnRange
          ? `<span class="board-block-range">${escapeHtml(blk.turnRange)}</span>`
          : '';
        const drillBtnHtml = isGlobal && hasDrillCallback && blk.sourceSessionId
          ? `<button type="button" class="board-block-drill-btn" data-board-drill-session="${escapeHtml(blk.sourceSessionId)}" title="${escapeHtml(l.drillSession)}" aria-label="${escapeHtml(l.drillSession)}">${drillBoardIcon}</button>`
          : '';
        const openConvBtnHtml = isGlobal && blk.sourceSessionId
          ? `<button type="button" class="board-block-open-btn" data-board-open-conv="${escapeHtml(blk.sourceSessionId)}" title="${escapeHtml(l.globalOpenSession)}" aria-label="${escapeHtml(l.globalOpenSession)}">${extIcon}</button>`
          : '';
        const activePillHtml = blk.isActive
          ? `<span class="board-block-active-pill">${escapeHtml(blk.hasDoing ? l.stageActiveBadge : l.stageCurrentBadge)}</span>`
          : '';
        const globalStatusText = isGlobal
          ? (blk.bucket === 'active' || blk.hasDoing
              ? l.stageActiveBadge
              : blk.isActive
                ? l.stageCurrentBadge
                : (l.zh ? (blk.statusLabelZh || '') : (blk.statusLabelEn || '')))
          : '';
        const globalWsText = isGlobal ? String(blk.workspaceName || blk.summary || '').trim() : '';
        const layoutEng = window.__OUTLINE_BOARD_LAYOUT__ || null;
        const distinctGoal = isGlobal && !isCol
          ? (layoutEng && typeof layoutEng.getDistinctBlockGoal === 'function'
              ? layoutEng.getDistinctBlockGoal(blk)
              : '')
          : '';
        const goalStripHtml = distinctGoal
          ? `<button type="button" class="board-block-goal" data-pivot-node="${escapeHtml(blk.goalCardId || '')}" title="${escapeHtml(`${l.goalLabel || '目标'}: ${distinctGoal}`)}"><span class="board-block-goal-glyph" aria-hidden="true">◎</span><span class="board-block-goal-text">${escapeHtml(distinctGoal)}</span></button>`
          : '';
        const foldBtnHtml =
          `<button type="button" class="board-block-fold-btn" data-board-fold-block="${escapeHtml(blk.id)}" title="${escapeHtml(isCol ? l.expandBlock : l.collapseBlock)}" aria-label="${escapeHtml(isCol ? l.expandBlock : l.collapseBlock)}">${isCol ? chevRight : chevDown}</button>`;
        if (isGlobal) {
          const globalStatusHtml = globalStatusText
            ? `<span class="board-block-status-pill${blk.isActive ? ' is-active' : ''}">${escapeHtml(globalStatusText)}</span>`
            : '';
          const globalWsHtml = globalWsText
            ? `<span class="board-block-ws" title="${escapeHtml(globalWsText)}">${escapeHtml(globalWsText)}</span>`
            : '';
          const branchStrip = blk.branchStats?.count && hasDrillCallback && blk.sourceSessionId
            ? `<button type="button" class="board-session-branches${blk.branchStats.errorCount ? ' is-warn' : ''}" data-board-drill-session="${escapeHtml(blk.sourceSessionId)}" title="${escapeHtml(l.drillSession)}">${icons.ICON_SUBAGENT || ''}${branchProgress(blk.branchStats, l, escapeHtml)}${drillBoardIcon}</button>`
            : '';
          const globalSubbarHtml = [
            `<div class="board-block-subbar">`,
            `  ${globalWsHtml}`,
            `  ${globalStatusHtml}`,
            `  <span class="board-block-sub-spacer"></span>`,
            `  ${editBtnHtml}`,
            `  ${branchStrip ? '' : drillBtnHtml}`,
            `  ${openConvBtnHtml}`,
            `  ${foldBtnHtml}`,
            `</div>`,
            branchStrip
          ].join('');
          if (isCol) {
            const metaText = l.collapsedSummary(blk.cardCount || 0, blk.decisionCount || 0, blk.pivotCount || 0);
            return [
              `<div class="${blkCls}" data-board-block="${escapeHtml(blk.id)}" data-board-focus-block="${escapeHtml(blk.id)}" style="left:${blk.x}px;top:${blk.y}px;width:${blk.w}px;height:${blk.h}px;">`,
              `  <div class="board-block-head is-global-head"${blk.sourceSessionId ? ` data-board-block-session="${escapeHtml(blk.sourceSessionId)}"` : ''}>`,
              `    ${titleElHtml}`,
              `  </div>`,
              `  ${globalSubbarHtml}`,
              `  <div class="board-block-collapsed-meta">${escapeHtml(metaText)}</div>`,
              `</div>`
            ].join('');
          }
          return [
            `<div class="${blkCls}" data-board-block="${escapeHtml(blk.id)}" style="left:${blk.x}px;top:${blk.y}px;width:${blk.w}px;height:${blk.h}px;">`,
            `  <div class="board-block-head is-global-head" data-board-focus-block="${escapeHtml(blk.id)}"${blk.sourceSessionId ? ` data-board-block-session="${escapeHtml(blk.sourceSessionId)}"` : ''} title="${escapeHtml(l.locateStageTip)}">`,
            `    ${titleElHtml}`,
            `  </div>`,
            `  ${globalSubbarHtml}`,
            goalStripHtml ? `  ${goalStripHtml}` : '',
            `</div>`
          ].join('');
        }
        if (isCol) {
          const metaText = l.collapsedSummary(blk.cardCount || 0, blk.decisionCount || 0, blk.pivotCount || 0);
          return [
            `<div class="${blkCls}" data-board-block="${escapeHtml(blk.id)}" data-board-focus-block="${escapeHtml(blk.id)}" style="left:${blk.x}px;top:${blk.y}px;width:${blk.w}px;height:${blk.h}px;">`,
            `  <div class="board-block-head">`,
            `    <span class="board-block-idx">${idxBadge}</span>`,
            phaseLbl ? `    <span class="board-phase-pill is-c-${escapeHtml(blk.colorKey || 'gray')}">${escapeHtml(phaseLbl)}</span>` : '',
            `    ${titleElHtml}`,
            `    ${activePillHtml}`,
            `    ${rangeHtml}`,
            `    ${editBtnHtml}`,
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
          `    ${titleElHtml}`,
          `    ${activePillHtml}`,
          `    ${rangeHtml}`,
          `    ${editBtnHtml}`,
          `    ${foldBtnHtml}`,
          `    <button type="button" class="board-block-copy-btn" data-board-copy-block="${escapeHtml(blk.id)}" title="${escapeHtml(l.copyStage)}" aria-label="${escapeHtml(l.copyStage)}">${copyIcon}</button>`,
          `  </div>`,
          `  ${sumHtml}`,
          `</div>`
        ].join('');
      })
      .join('');
  }

  function renderBoardCardsLayerHtml({ layout, boardVm, filterActive, matchSet, labels: l, icons, formatTurn, escapeHtml }) {
    const cardsHtml = (layout.cards || [])
      .map((c) => {
        const stMeta = icons.getStatusMeta(c.effectiveStatus);
        const roleLabel = c.isBranch
          ? (c.branchRoleKey
              ? l.branchRoleLabel(c.kind === 'swarm' && c.branchRoleKey === 'worker' ? 'swarm' : c.branchRoleKey)
              : (l.zh ? c.branchRoleZh : c.branchRoleEn))
          : '';
        const stepLbl = c.stepKind ? l.stepLabel(c.stepKind) : roleLabel;
        const isMatch = !filterActive || matchSet.has(c.id);
        const isGoalCard = c.stepKind === 'goal';
        const stepChipText = isGoalCard && stepLbl ? `◎ ${stepLbl}` : stepLbl;
        const cls = [
          'board-card',
          `is-c-${c.stepColorKey || 'gray'}`,
          isGoalCard ? 'is-goal-card' : '',
          c.isBranch ? 'is-branch' : '',
          c.isMiniBranch ? 'is-mini-branch' : '',
          c.salience === 'spine' ? 'is-spine-card' : '',
          c.isCompact ? 'is-compact-routine' : '',
          c.h < 78 ? 'is-short-card' : '',
          c.isSuperseded ? 'is-superseded' : '',
          c.isTailUnrefined ? 'is-tail' : '',
          c.isStale ? 'is-stale' : '',
          filterActive ? (isMatch ? 'is-spotlit' : 'is-board-dimmed') : ''
        ].filter(Boolean).join(' ');
        const turnBadge = c.isBranch
          ? `<span class="board-card-turn is-branch">${c.kind === 'swarm' ? (icons.ICON_SWARM || '') : (icons.ICON_SUBAGENT || '')}</span>`
          : c.turn > 0
            ? `<span class="board-card-turn">${escapeHtml(formatTurn(c.turn))}</span>`
            : '';
        const rightIcons = [
          c.isBranch ? `<span class="board-report" data-board-report="${escapeHtml(c.id)}"></span>` : '',
          c.isSuperseded ? `<span class="board-superseded-tag">${escapeHtml(l.supersededTag)}</span>` : '',
          c.isTailUnrefined ? `<span class="board-tail-tag">${escapeHtml(l.tailTag)}</span>` : '',
          c.pinned ? `<span class="board-mini-pin">${icons.ICON_PIN_FILLED || ''}</span>` : '',
          c.isStale ? `<span class="board-mini-stale" title="${escapeHtml(l.staleBadge)}">${icons.ICON_STALE || ''}</span>` : ''
        ].filter(Boolean).join('');
        const firstDc = !c.isCompact && !c.isMiniBranch && Array.isArray(c.decisionChoices)
          ? c.decisionChoices.find((dc) => dc && dc.chosen)
          : null;
        const dcRejText = firstDc && Array.isArray(firstDc.rejected) && firstDc.rejected[0] ? String(firstDc.rejected[0]).trim() : '';
        const decisionHtml = firstDc
          ? `  <div class="board-card-decision">` +
            `<div class="board-card-dc-row is-chosen"><span class="board-card-dc-mark">✓</span><span>${escapeHtml(firstDc.chosen)}</span></div>` +
            (dcRejText ? `<div class="board-card-dc-row is-rejected"><span class="board-card-dc-mark">✕</span><span>${escapeHtml(dcRejText)}</span></div>` : '') +
            `</div>`
          : '';
        const cueText = !c.isCompact && !c.isMiniBranch && !(firstDc && c.whyIsAutoDecision) ? (c.why || '') : '';
        const footParts = [];
        if (!c.isCompact && !c.isMiniBranch) {
          if (c.isBranch) {
            footParts.push(`<span>${escapeHtml(c.kind === 'swarm' ? l.swarmBadge : l.subBadge)}</span>`);
          }
          if (c.verifiedByCommand && !c.isStale) {
            footParts.push(`<span class="board-foot-ok" title="${escapeHtml(l.verifiedTip)}">✓</span>`);
          }
          if (c.touchedFiles && c.touchedFiles.length > 0) {
            footParts.push(`<span class="board-foot-file">${icons.ICON_FILE || ''}<span>${c.touchedFiles.length}</span></span>`);
          }
          if (c.openItems && c.openItems.length > 0) {
            footParts.push(`<span class="board-foot-open">${escapeHtml(l.openItems(c.openItems.length))}</span>`);
          }
        }
        const closeupParts = [];
        if (c.reasoningPreview && c.reasoningPreview !== c.why) {
          closeupParts.push(`<div class="board-closeup-reason">${escapeHtml(c.reasoningPreview)}</div>`);
        }
        if (Array.isArray(c.openItems) && c.openItems.length > 0) {
          for (const oi of c.openItems.slice(0, 2)) {
            closeupParts.push(`<div class="board-closeup-open"><span class="board-closeup-open-dot"></span><span class="board-closeup-open-text">${escapeHtml(oi)}</span></div>`);
          }
        }
        if (Array.isArray(c.touchedFiles) && c.touchedFiles.length > 0) {
          const fChips = c.touchedFiles.slice(0, 2).map((fp) => {
            const bn = String(fp).split(/[\\/]/).pop() || String(fp);
            return `<button type="button" class="board-closeup-file" data-insp-cmd="open-file" data-insp-path="${escapeHtml(fp)}" title="${escapeHtml(fp)}">${icons.ICON_FILE || ''}<span>${escapeHtml(bn)}</span></button>`;
          }).join('');
          const moreBadge = c.touchedFiles.length > 2
            ? `<span class="board-closeup-more">+${c.touchedFiles.length - 2}</span>`
            : '';
          closeupParts.push(`<div class="board-closeup-files">${fChips}${moreBadge}</div>`);
        }
        const closeupHtml = closeupParts.length > 0 ? `  <div class="board-card-closeup">${closeupParts.join('')}</div>` : '';

        return [
          `<div class="${cls}" data-board-card="${escapeHtml(c.id)}" style="left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px;--card-st-color:${stMeta.color};" tabindex="0" role="button">`,
          `  <div class="board-card-head">`,
          `    <span class="board-card-st" style="color:${stMeta.color}">${icons.renderStatusSvg(c.effectiveStatus, false, 12)}</span>`,
          `    ${turnBadge}`,
          stepChipText ? `    <span class="board-step-chip is-c-${escapeHtml(c.stepColorKey || 'gray')}">${escapeHtml(stepChipText)}</span>` : '',
          `    <span class="board-card-head-spacer"></span>`,
          `    ${rightIcons}`,
          `  </div>`,
          `  <div class="board-card-title">${escapeHtml(c.title)}</div>`,
          c.conclusion ? `  <div class="board-card-conc">${escapeHtml(c.conclusion)}</div>` : '',
          decisionHtml,
          cueText ? `  <div class="board-card-cue is-why">${escapeHtml(cueText)}</div>` : '',
          closeupHtml,
          footParts.length > 0 ? `  <div class="board-card-foot">${footParts.join('')}</div>` : '',
          `</div>`
        ].join('');
      })
      .join('');

    const pillsHtml = (layout.foldPills || [])
      .map((p) => {
        const preview = (p.titles || []).slice(0, 2).join(' / ');
        return `<button type="button" class="board-fold-pill" data-toggle-cluster="${escapeHtml(p.id)}" style="left:${p.x}px;top:${p.y}px;width:${p.w}px;height:${p.h}px;" title="${escapeHtml((p.titles || []).join(' · '))}">` +
          `<span class="board-fold-pill-cnt">${escapeHtml(l.foldRoutine(p.count))}</span>` +
          (preview ? `<span class="board-fold-pill-prev">${escapeHtml(preview)}</span>` : '') +
          `</button>`;
      })
      .join('');

    const clustersHtml = (layout.branchClusters || [])
      .map((cl) => {
        const cls = `board-branch-cluster${cl.expanded ? ' is-expanded' : ''}${cl.errorCount > 0 ? ' is-warn' : ''}`;
        const tip = cl.expanded ? l.branchClusterExpanded(cl.count) : l.branchClusterCollapsed(cl.count, cl.doneCount, cl.errorCount, cl.activeCount);
        return `<button type="button" class="${cls}" aria-expanded="${cl.expanded}" title="${escapeHtml(tip)}" data-toggle-cluster="${escapeHtml(cl.id)}" style="left:${cl.x}px;top:${cl.y}px;width:${cl.w}px;height:${cl.h}px;">` +
          `<span class="board-branch-cluster-ico">${icons.ICON_SUBAGENT || ''}</span>` +
          branchProgress(cl, l, escapeHtml) +
          `<span class="board-report" data-cluster-report="${escapeHtml(cl.id)}"></span>` +
          `<span aria-hidden="true">${cl.expanded ? '▾' : '▸'}</span></button>`;
      })
      .join('');

    let outcomeHtml = '';
    if (layout.outcomeRect && boardVm && boardVm.outcome) {
      const out = boardVm.outcome;
      const r = layout.outcomeRect;
      const badgeParts = [];
      if (out.verifiedCount > 0) badgeParts.push(`<span class="board-out-ok">${out.verifiedCount} ✓</span>`);
      if (out.staleCount > 0) badgeParts.push(`<span class="board-out-stale">${out.staleCount} ${escapeHtml(l.staleBadge)}</span>`);
      const goalHtml = out.goal
        ? `<div class="board-out-sec is-out-goal"><div class="board-out-sec-t">${escapeHtml(l.outcomeGoal || (l.zh ? '原始目标' : 'Original goal'))}</div>` +
          `<button type="button" class="board-out-item is-goal" data-pivot-node="${escapeHtml(out.goalCardId || '')}"><span class="board-out-turn" aria-hidden="true">◎</span><span class="board-out-text">${escapeHtml(out.goal)}</span></button>` +
          `</div>`
        : '';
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
        `<div class="board-outcome-head"><span class="board-outcome-title">${escapeHtml(l.outcomeTitle)}</span>${badgeParts.join('')}<span style="flex:1"></span><button type="button" class="board-outcome-copy-btn" data-board-copy-outcome="1">${icons.ICON_COPY || ''}<span>${escapeHtml(l.copyOutcome)}</span></button></div>` +
        goalHtml + decHtml + delivHtml + openHtml +
        `</div>`;
    }

    const compactionDivHtml = (layout.compactionDividers || [])
      .map((cd) => `<div class="board-compaction-div" data-compaction-div="${escapeHtml(cd.id)}" style="left:${cd.x}px;top:${cd.y}px;width:${cd.w}px;"><span>${escapeHtml(l.compactedTag || 'compacted')} #${cd.compactionIndex || 1}</span></div>`)
      .join('');

    return cardsHtml + pillsHtml + clustersHtml + compactionDivHtml + outcomeHtml;
  }

  return {
    renderBoardEdgesSvg,
    renderBoardBlocksHtml,
    renderBoardCardsLayerHtml
  };
})();
