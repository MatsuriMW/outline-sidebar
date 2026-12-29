// Pure HTML renderer for Outline Sidebar update popover/bar, resume banner, thread picker, and 3-level tree.
window.__OUTLINE_TREE_RENDERER__ = (function () {
  function renderUpdatePopoverHtml({ state, activeUp, dismissedUp, i18n, clientBuild, escapeHtml }) {
    if (!state.updatePopoverOpen) {
      return { visible: false, html: '' };
    }
    const candidate = activeUp || dismissedUp;
    let titleText = i18n.updateUpToDate(clientBuild);
    let titleCls = '';
    let subText = '';
    if (state.updateChecking) {
      titleText = i18n.updateChecking;
    } else if (candidate) {
      titleText = i18n.updateAvailable(candidate.latestVersion);
      titleCls = 'is-available';
      subText = i18n.updateVersionDiff(candidate.currentVersion || clientBuild, candidate.latestVersion);
    } else if (state.updateCheckStatus === 'error') {
      titleText = i18n.updateCheckFailed;
      titleCls = 'is-error';
    } else if (state.updateCheckStatus === 'disabled') {
      titleText = i18n.updateCheckDisabled;
    }
    const hlItems = candidate && Array.isArray(candidate.releaseHighlights) ? candidate.releaseHighlights.slice(0, 3) : [];
    const hlHtml = hlItems.length > 0
      ? `<div class="update-pop-highlights"><div class="update-pop-hl-title">${escapeHtml(i18n.updateHighlightsTitle)}</div><ul class="update-pop-hl-list">${hlItems.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}</ul></div>`
      : '';
    const recheckLabel = state.updateChecking
      ? i18n.updateChecking
      : (candidate || state.updateCheckStatus ? i18n.updateRecheckBtn : i18n.updateCheckBtn);
    const actionsHtml = candidate
      ? `<button type="button" class="update-pop-btn is-primary" data-update-copy="1">${escapeHtml(i18n.updateInsertPrompt)}</button><button type="button" class="update-pop-btn" data-update-open="1">${escapeHtml(i18n.updateNotesLabel)}</button><button type="button" class="update-pop-btn" data-update-recheck="1"${state.updateChecking ? ' disabled' : ''}>${escapeHtml(recheckLabel)}</button>${activeUp ? `<button type="button" class="update-pop-btn is-quiet" data-update-dismiss="1">${escapeHtml(i18n.updateDismiss)}</button>` : ''}`
      : `<button type="button" class="update-pop-btn" data-update-recheck="1"${state.updateChecking ? ' disabled' : ''}>${escapeHtml(recheckLabel)}</button><button type="button" class="update-pop-btn" data-update-open="1">${escapeHtml(i18n.updateNotesLabel)}</button>`;
    return {
      visible: true,
      html: `<div class="update-pop-head"><div class="update-pop-titles"><div class="update-pop-title ${titleCls}">${escapeHtml(titleText)}</div>${subText ? `<div class="update-pop-sub">${escapeHtml(subText)}</div>` : ''}</div><button type="button" class="update-pop-close" data-update-close="1" aria-label="${escapeHtml(i18n.close)}">×</button></div>${hlHtml}<div class="update-pop-actions">${actionsHtml}</div>`
    };
  }

  function renderUpdateBarHtml({ activeUp, i18n, clientBuild, escapeHtml }) {
    if (!activeUp) return { visible: false, html: '' };
    const label = i18n.updateAvailable(activeUp.latestVersion);
    const tip = i18n.updateTip(activeUp.currentVersion || clientBuild, activeUp.latestVersion);
    return {
      visible: true,
      html: `<span class="update-bar-left" title="${escapeHtml(tip)}"><span class="update-bar-dot" aria-hidden="true"></span><span>${escapeHtml(label)}</span></span><span class="update-bar-actions"><button type="button" class="update-bar-btn" data-update-copy="1" title="${escapeHtml(i18n.updateInsertPrompt)}">${escapeHtml(i18n.updateCopyPrompt)}</button><button type="button" class="update-bar-btn" data-update-open="1" title="${escapeHtml(i18n.updateNotes)}">${escapeHtml(i18n.updateNotes)}</button><button type="button" class="update-bar-btn is-close" data-update-dismiss="1" title="${escapeHtml(i18n.updateDismiss)}" aria-label="${escapeHtml(i18n.updateDismiss)}">×</button></span>`
    };
  }

  function renderResumeBannerHtml({ resumeBanner: rb, detail, i18n, icons, formatTurn, escapeHtml }) {
    const pinnedAnchors = rb && Array.isArray(rb.pinnedAnchors) ? rb.pinnedAnchors : [];
    if (!rb || (!rb.activeTopic && !rb.latestConclusion && !rb.openAnchor && pinnedAnchors.length === 0)) {
      return { visible: false, className: 'resume-card', html: '' };
    }
    const rows = [];
    const renderOpenRow = () => {
      if (!rb.openAnchor) return '';
      const kind = rb.openAnchor.kind;
      const isGate = kind === 'gate';
      const isStaleKind = kind === 'stale';
      const tagCls = isGate ? 'is-gate' : isStaleKind ? 'is-warn' : 'is-open';
      const tagTip = isGate ? i18n.gateTag : isStaleKind ? i18n.staleTag : i18n.openTag;
      const iconHtml = isGate
        ? icons.renderStatusSvg(rb.openAnchor.gateStatus || 'NEEDOK', false, 12)
        : isStaleKind
          ? icons.ICON_STALE
          : icons.ICON_OPEN;
      const extra = isGate && rb.openAnchor.extraGates > 0 ? ` (+${rb.openAnchor.extraGates})` : '';
      const prefix = rb.openAnchor.isBranch ? '' : `${formatTurn(rb.openAnchor.turn)}  `;
      return `<div class="resume-row" data-jump="${escapeHtml(rb.openAnchor.nodeId)}" title="${escapeHtml(tagTip)}">
        <span class="resume-tag ${tagCls}">${iconHtml}</span>
        <span class="resume-val">${prefix}${escapeHtml(rb.openAnchor.text)}${escapeHtml(extra)}</span>
      </div>`;
    };
    const renderPinnedRow = () => {
      if (pinnedAnchors.length === 0) return '';
      if (pinnedAnchors.length === 1) {
        const p = pinnedAnchors[0];
        const pPrefix = p.isTopicGroup ? '' : p.isBranch ? '↳ ' : `${formatTurn(p.turn)}  `;
        return `<button type="button" class="resume-row" data-jump="${escapeHtml(p.nodeId)}" title="${escapeHtml(i18n.pinnedTag)}">
          <span class="resume-tag is-pin">${icons.ICON_PIN_FILLED}</span>
          <span class="resume-val">${pPrefix}${escapeHtml(p.title || p.text)}</span>
        </button>`;
      }
      const pills = pinnedAnchors
        .map((p) => {
          const pText = p.title || p.text || '';
          const label = p.isTopicGroup ? pText : p.isBranch ? `↳ ${pText}` : `${formatTurn(p.turn)} ${pText}`;
          return `<button type="button" class="resume-pin-pill" data-jump="${escapeHtml(p.nodeId)}" title="${escapeHtml(p.text || p.title)}">${escapeHtml(label)}</button>`;
        })
        .join('');
      return `<div class="resume-row is-pins-row" title="${escapeHtml(i18n.pinnedTag)}">
        <span class="resume-tag is-pin">${icons.ICON_PIN_FILLED}</span>
        <div class="resume-pin-pills">${pills}</div>
      </div>`;
    };
    if (detail === 1) {
      if (rb.openAnchor && (rb.openAnchor.kind === 'gate' || rb.openAnchor.kind === 'stale')) {
        rows.push(renderOpenRow());
      } else if (rb.activeTopic) {
        const topicText = rb.activeTopic.isTopicGroup
          ? escapeHtml(rb.activeTopic.title)
          : `${formatTurn(rb.activeTopic.turn)}  ${escapeHtml(rb.activeTopic.title)}`;
        rows.push(
          `<div class="resume-row" data-jump="${escapeHtml(rb.activeTopic.nodeId)}" title="${escapeHtml(i18n.topicTag)}">
            <span class="resume-tag">${icons.ICON_TOPIC}</span>
            <span class="resume-val is-strong">${topicText}</span>
          </div>`
        );
      } else if (rb.latestConclusion) {
        rows.push(
          `<div class="resume-row" data-jump="${escapeHtml(rb.latestConclusion.nodeId)}" title="${escapeHtml(i18n.concTag)}">
            <span class="resume-tag">${icons.ICON_DECIDED}</span>
            <span class="resume-val">${escapeHtml(rb.latestConclusion.text)}</span>
          </div>`
        );
      }
      if (pinnedAnchors.length > 0) rows.push(renderPinnedRow());
    } else {
      if (rb.activeTopic) {
        const topicText = rb.activeTopic.isTopicGroup
          ? escapeHtml(rb.activeTopic.title)
          : `${formatTurn(rb.activeTopic.turn)}  ${escapeHtml(rb.activeTopic.title)}`;
        rows.push(
          `<div class="resume-row" data-jump="${escapeHtml(rb.activeTopic.nodeId)}" title="${escapeHtml(i18n.topicTag)}">
            <span class="resume-tag">${icons.ICON_TOPIC}</span>
            <span class="resume-val is-strong">${topicText}</span>
          </div>`
        );
      }
      if (rb.latestConclusion) {
        rows.push(
          `<div class="resume-row" data-jump="${escapeHtml(rb.latestConclusion.nodeId)}" title="${escapeHtml(i18n.concTag)}">
            <span class="resume-tag">${icons.ICON_DECIDED}</span>
            <span class="resume-val">${escapeHtml(rb.latestConclusion.text)}</span>
          </div>`
        );
      }
      if (rb.openAnchor) rows.push(renderOpenRow());
      if (pinnedAnchors.length > 0) rows.push(renderPinnedRow());
    }
    return {
      visible: true,
      className: `resume-card is-d${detail}`,
      html: rows.join('')
    };
  }

  function renderBranchTrackerHtml({ branches, counts, expanded, getEffectiveStatus, isUnreadWakeup, formatTurn, escapeHtml, i18n, icons }) {
    const stats = [
      [i18n.branchTracker, branches.length, ''],
      [i18n.branchBlocked, counts.blocked, 'is-gate'],
      [i18n.wakeupLabel, counts.unread, 'is-new'],
      [i18n.statusLabel('DOING'), counts.running, ''],
      [i18n.statusLabel('DONE'), counts.done, '']
    ].filter(([, count]) => count).map(([label, count, cls]) =>
      `<span class="${cls}">${escapeHtml(label)} ${count}</span>`).join('');
    const toggle = `<button type="button" class="resume-row branch-toggle" data-toggle-branches aria-expanded="${expanded}">
      <span class="resume-tag">${expanded ? icons.CHEVRON_DOWN : icons.CHEVRON_RIGHT}</span>
      <span class="branch-stats">${stats}</span></button>`;
    if (!expanded) return toggle;

    const entries = branches.map(node => {
      const status = getEffectiveStatus(node);
      const unread = isUnreadWakeup(node);
      const priority = status === 'NEEDOK' || status === 'ERRORED' ? 0 : unread ? 1 : status === 'DOING' ? 2 : 3;
      return { node, status, unread, priority };
    });
    entries.sort((a, b) => a.priority - b.priority || b.node.turn - a.node.turn);
    const rows = entries.map(({ node, status, unread }) => {
      const bm = node.branchMeta || {};
      const path = bm.agentPath || (bm.addedBy && bm.addedBy !== 'coordinator' ? bm.addedBy + ' → ' + node.title : '');
      const name = [formatTurn(node.turn), node.kind === 'swarm' ? 'Swarm' : '', node.title].filter(Boolean).join(' · ');
      const meta = [path, bm.model, bm.workspace && '⎇ ' + bm.workspace, i18n.formatRelTime(node.wakeupAt)].filter(Boolean).join(' · ');
      const report = node.gateReason || node.conclusion || node.userPreview;
      const open = bm.conversationId
        ? `<button type="button" class="open-conv-btn" data-open-conv="${escapeHtml(bm.conversationId)}" aria-label="${escapeHtml(i18n.openConvFull + ' ' + node.title)}" title="${escapeHtml(i18n.openConvFull)}">${icons.ICON_EXTERNAL}</button>`
        : '';
      return `<div class="branch-entry">
        <button type="button" class="branch-locate" data-jump="${escapeHtml(node.id)}">
          <span class="branch-heading">${icons.renderStatusSvg(status, false, 12)} ${escapeHtml(i18n.statusLabel(status))}
            ${unread ? `<span class="is-new">● ${escapeHtml(i18n.wakeupLabel)}</span>` : ''}
            <strong>${escapeHtml(name)}</strong></span>
          ${meta ? `<span class="branch-context">${escapeHtml(meta)}</span>` : ''}
          ${report ? `<span>${escapeHtml(report)}</span>` : ''}
        </button>${open}</div>`;
    });
    return toggle + `<div class="branch-list">${rows.join('')}</div>`;
  }

  function renderThreadPickerHtml({ state, i18n, icons, formatRelTime, escapeHtml }) {
    const itemsHtml = state.loadingThreads
      ? `<div class="thread-picker-empty">${escapeHtml(i18n.loadingThreads)}</div>`
      : state.availableThreads.length === 0
        ? `<div class="thread-picker-empty">${escapeHtml(i18n.pickThreadEmpty)}</div>`
        : state.availableThreads
            .map((th) => {
              const isCur = th.id === state.conversationId;
              const wsName = th.cwd ? String(th.cwd).split(/[\\/]/).filter(Boolean).pop() : '';
              const rel = formatRelTime(th.updatedAtMs, state.lang);
              const meta = [wsName, rel].filter(Boolean).join(' · ');
              return `<button class="thread-picker-item${isCur ? ' is-current' : ''}" data-bind-thread="${escapeHtml(th.id)}">
                <span class="thread-picker-name">${escapeHtml(th.title || th.id)}</span>
                ${meta ? `<span class="thread-picker-meta">${escapeHtml(meta)}</span>` : ''}
              </button>`;
            })
            .join('');
    return `<div class="thread-picker">
      <div class="thread-picker-head">
        <div class="thread-picker-title">${escapeHtml(i18n.pickThreadTitle)}</div>
        <button class="chip icon-chip" data-reload-threads="1" title="${escapeHtml(i18n.refresh)}" aria-label="${escapeHtml(i18n.refresh)}">${icons.ICON_REFRESH}</button>
      </div>
      <div class="thread-picker-hint">${escapeHtml(i18n.pickThreadHint)}</div>
      <div class="thread-picker-list">${itemsHtml}</div>
    </div>`;
  }

  function renderOutlineTreeHtml({ roots, state, indexes, i18n, icons, helpers }) {
    const {
      MAX_SHOWN,
      FIRE_MS,
      STATUS_GROUPS,
      STATUS_GROUP_META,
      getNodeEffectiveDensity,
      isCompletedAutoDensity1,
      getEffectiveStatus,
      isBranchNode,
      isNodeCompacted,
      isTopicFullyCompacted,
      stickyNode,
      isQuestionNode,
      isSurfacedNode,
      isUnreadWakeup,
      formatDurationShort,
      formatTimeGap,
      getNodeTimeRange,
      formatTurn,
      basename,
      getCmdCounts,
      getBranchSummary,
      escapeHtml,
      highlightText,
      matchesNode,
      subtreeHasMatch
    } = helpers;

    const visibleOrderIds = [];

    function renderNodeHtml(node, depth) {
      visibleOrderIds.push(node.id);
      const effDensity = getNodeEffectiveDensity(node, state, indexes, getEffectiveStatus);
      const isQaLens = state.lens === 'qa';
      const isQuestion = isQuestionNode(node);
      const showSummary = effDensity >= 2 || (isQaLens && isQuestion);
      const showFull = effDensity >= 3;
      const isBranch = isBranchNode(node);
      const bm = node.branchMeta || null;
      const allKids = (indexes.childrenMap.get(node.id) || []).filter(subtreeHasMatch);
      const hasKids = allKids.length > 0;
      const isCollapsed = isQaLens ? false : state.collapsedIds.has(node.id);
      const isRaw = state.expandedRawIds.has(node.id);
      const nodeStatus = getEffectiveStatus(node);
      const stInfo = icons.getStatusMeta(nodeStatus);
      const stLabel = state.lang === 'zh' ? stInfo.zhLabel : stInfo.label;
      const isFire = Boolean(node.statusAt && Date.now() - node.statusAt < FIRE_MS);
      const directMatch = matchesNode(node);
      const dimmedClass = !directMatch && (state.lens !== 'all' || state.query.trim() || state.fileFilter) ? 'dimmed' : '';
      const hiClass = state.highlightedId === node.id ? 'highlighted' : '';
      const branchClass = isBranch ? 'is-branch' : '';
      const nodeCompacted = node.isTopicGroup
        ? isTopicFullyCompacted(node, indexes)
        : isNodeCompacted(node);
      const isUrgent = nodeStatus === 'DOING' || (isBranch && bm && bm.status === 'running');
      const urgentCls = isUrgent ? (isBranch ? 'is-branch-running' : 'has-urgent-tint') : '';
      const minorDoneCls =
        !isBranch &&
        !icons.isOpenStatus(nodeStatus) &&
        !node.isStale &&
        !stickyNode(node) &&
        !isQuestion &&
        !(node.touchedFiles && node.touchedFiles.length) &&
        !(node.commands && node.commands.length) &&
        !(node.openItems && node.openItems.length) &&
        !hasKids
          ? 'is-minor-done'
          : '';
      const qaCardCls = isQuestion ? ' is-qa-card' : '';
      const densityCls = `density-${effDensity}${isCompletedAutoDensity1(nodeStatus) ? ' is-completed-card' : ''}${nodeCompacted ? ' is-compacted-card' : ''}${node.pinned ? ' is-pinned-card' : ''}${qaCardCls}`;
      const hasOpenKids = hasKids && !isCollapsed;

      const headingText = (isQaLens || state.lens === 'conclusions') && node.question ? node.question : node.title;
      const surfacedKidsCount = hasKids ? allKids.filter(isSurfacedNode).length : 0;
      const hiddenKidsCount = hasKids && isCollapsed ? allKids.length - surfacedKidsCount : 0;

      const badges = [];
      if (isQuestion && !isQaLens) {
        badges.push(`<span class="meta-mark mark-qa" title="${escapeHtml(i18n.qaTip)}">${escapeHtml(i18n.qaTag)}</span>`);
      }
      if (node.isTopicGroup && allKids.length > 0) {
        const doneCnt = allKids.filter((k) => !icons.isOpenStatus(getEffectiveStatus(k)) && !k.isStale).length;
        const openCnt = allKids.length - doneCnt;
        const hasSticky = allKids.some(isSurfacedNode);
        if (isCollapsed && hiddenKidsCount > 0) {
          const extra = openCnt ? ` · ${i18n.openShort(openCnt)}` : (hasSticky ? ' · ★' : '');
          badges.push(
            `<button class="mark-folded-count" data-fold-id="${escapeHtml(node.id)}" title="${escapeHtml(i18n.foldedCountTip(hiddenKidsCount))}">+${hiddenKidsCount}${extra}</button>`
          );
        } else {
          const allDone = doneCnt === allKids.length;
          badges.push(`<span class="meta-mark mark-progress${allDone ? ' is-done' : ''}">${doneCnt}/${allKids.length}</span>`);
        }
      } else if (hiddenKidsCount > 0) {
        const brSum = getBranchSummary(allKids);
        badges.push(
          `<button class="mark-folded-count" data-fold-id="${escapeHtml(node.id)}" title="${escapeHtml(i18n.foldedCountTip(hiddenKidsCount))}">${brSum || `+${hiddenKidsCount}`}</button>`
        );
      }

      const branchMetaParts = [];
      if (isBranch) {
        if (isUnreadWakeup(node)) {
          badges.push(showSummary
            ? `<span class="meta-mark mark-wakeup" title="${escapeHtml(node.wakeupSummary || i18n.wakeupTip)}"><span class="wakeup-dot-inline"></span>${escapeHtml(i18n.wakeupLabel)}</span>`
            : `<span class="meta-mark mark-wakeup" title="${escapeHtml(node.wakeupSummary || i18n.wakeupTip)}"><span class="wakeup-dot-inline"></span></span>`);
        }
        if (showSummary && bm) {
          if (bm.workspace) {
            const wsLabel = String(bm.workspace).replace(/^wt-/, '');
            branchMetaParts.push(`<span class="meta-mark mark-worktree" title="${escapeHtml(i18n.worktreeTip(bm.workspace))}">⎇ ${escapeHtml(wsLabel)}</span>`);
          }
          if (bm.model) branchMetaParts.push(`<span class="meta-mark mark-model">${escapeHtml(bm.model)}</span>`);
          if (bm.status === 'running' && bm.firstPostTime) {
            const dur = formatDurationShort(bm.firstPostTime);
            if (dur) branchMetaParts.push(`<span class="meta-mark mark-elapsed" title="${escapeHtml(i18n.elapsedTip)}">${escapeHtml(dur)}</span>`);
          }
        }
      } else if (showSummary) {
        if (!showFull && Array.isArray(node.openItems) && node.openItems.length > 0 && state.lens !== 'conclusions' && !isQaLens) {
          badges.push(`<span class="meta-mark meta-open-count" title="${escapeHtml(i18n.open)}">${escapeHtml(i18n.openCountLabel(node.openItems.length))}</span>`);
        }
        if (node.isStale) {
          const firstSf = (node.staleFiles || [])[0];
          const cause = firstSf ? indexes.staleCauseMap.get(`${node.id}::${firstSf}`) : null;
          if (cause) {
            badges.push(`<button class="mark-stale-btn" data-jump="${escapeHtml(cause.nodeId)}" title="${escapeHtml(i18n.staleCauseTip(cause.turn, firstSf))}">${icons.ICON_STALE}<span class="stale-ref">←#${cause.turn}</span></button>`);
          } else {
            badges.push(`<span class="mark-stale-btn" title="${escapeHtml(i18n.staleBadge)}">${icons.ICON_STALE}</span>`);
          }
        } else if (node.verifiedByCommand) {
          badges.push(`<span class="meta-mark mark-verified" title="${escapeHtml(i18n.verifiedTip)}">✓</span>`);
        }
      } else if (node.isStale) {
        badges.push(`<span class="mark-stale-btn" title="${escapeHtml(i18n.staleBadge)}">${icons.ICON_STALE}</span>`);
      }

      const openConvBtnHtml =
        isBranch && bm && bm.conversationId
          ? `<button class="open-conv-btn" data-open-conv="${escapeHtml(bm.conversationId)}" title="${escapeHtml(i18n.openConvFull)}" aria-label="${escapeHtml(i18n.openConvFull)}">${icons.ICON_EXTERNAL}</button>`
          : '';

      const pinMarkParts = [];
      if (node.importance > 0) {
        pinMarkParts.push(`<span class="meta-mark mark-imp" title="${escapeHtml(`${i18n.importance} ${node.importance}`)}">${'★'.repeat(node.importance)}</span>`);
      }
      if (node.pinned) {
        pinMarkParts.push(`<span class="meta-mark mark-pin is-pinned" title="${escapeHtml(i18n.pinnedTag)}">${icons.ICON_PIN_FILLED}</span>`);
      }
      const pinMarkHtml = pinMarkParts.join('');

      const hasFiles = Array.isArray(node.touchedFiles) && node.touchedFiles.length > 0;
      const hasArtifacts = Array.isArray(node.artifacts) && node.artifacts.length > 0;
      const cmdCounts = getCmdCounts(node);
      const hasEvidence = hasFiles || cmdCounts.total > 0 || hasArtifacts;
      const details = [];

      function buildEvidenceBoxHtml() {
        const evLines = [];
        for (const a of node.artifacts || []) {
          const kindLbl = a.kind === 'plan' ? i18n.planLabel : i18n.artifactLabel;
          evLines.push(
            `<div class="artifact-card"><span class="artifact-card-left"><span style="color:var(--text-secondary);display:inline-flex">${icons.ICON_PLAN}</span><span class="artifact-kind">${escapeHtml(kindLbl)}</span><span class="artifact-title" title="${escapeHtml(a.path)}">${escapeHtml(a.label || basename(a.path))}</span></span>${a.path ? `<button class="insp-turn-pill" data-open-file="${escapeHtml(a.path)}">${escapeHtml(i18n.openBtn)}</button>` : ''}</div>`
          );
        }
        for (const f of node.touchedFiles || []) {
          const isStaleFile = (node.staleFiles || []).includes(f);
          const cause = isStaleFile ? indexes.staleCauseMap.get(`${node.id}::${f}`) : null;
          const linkedCount = (indexes.fileToNodes.get(f) || []).length;
          const conflictList = indexes.branchFileConflicts.get(f) || [];
          const peers = conflictList.filter((x) => x.id !== node.id);
          const showTargets = isBranch ? peers : conflictList;
          const conflictHtml = conflictList.length >= 2 && showTargets.length > 0
            ? `<span class="conflict-note">⚡ ${escapeHtml(i18n.conflictLabel)}${showTargets.map((p) => `<button class="insp-turn-pill is-cause" data-jump="${escapeHtml(p.id)}">↳ ${escapeHtml(p.title)}</button>`).join('')}</span>`
            : '';
          const filterPill = linkedCount > 1
            ? `<button class="insp-turn-pill" data-file-filter="${escapeHtml(f)}" title="${escapeHtml(i18n.filterFileBtnTip(linkedCount))}">${escapeHtml(i18n.turnsCount(linkedCount))}</button>`
            : '';
          evLines.push(`<div class="ev-file-row">
            <button class="evidence-file-btn${isStaleFile ? ' is-stale-file' : ''}" data-open-file="${escapeHtml(f)}" data-file-hover="${escapeHtml(f)}" title="${escapeHtml(f)}">${isStaleFile ? '! ' : ''}${highlightText(f, state.query)}</button>
            ${filterPill}
            ${cause ? `<button class="stale-cause-pill" data-jump="${escapeHtml(cause.nodeId)}" title="${escapeHtml(i18n.staleCauseTip(cause.turn, f))}">${escapeHtml(i18n.staleCausePill(cause.turn))}</button>` : ''}
            ${conflictHtml}
          </div>`);
        }
        for (const c of node.commands || []) {
          evLines.push(`<div class="${c.isOk ? 'ev-cmd-ok' : 'ev-cmd-bad'}">${c.isOk ? '✓' : '×'} $ ${escapeHtml(c.command)}</div>`);
        }
        return `<div class="evidence-box">${evLines.join('')}</div>`;
      }

      if (showSummary) {
        if (isBranch && branchMetaParts.length > 0) {
          details.push(`<div class="sub-branch-meta">${branchMetaParts.join('<span style="opacity:.45">·</span>')}</div>`);
        }
        if (showFull && isNodeCompacted(node)) {
          details.push(`<div class="compacted-note">${icons.ICON_ZIPPER}<span>${escapeHtml(i18n.compactedNote)}</span></div>`);
        }
        if (node.question && node.question !== headingText && state.lens !== 'open') {
          details.push(`<div class="sub-block sub-question"><span class="qa-tag">${escapeHtml(i18n.qaTag)}</span><span>${highlightText(node.question, state.query)}</span></div>`);
        }
        if (isQaLens && isQuestion) {
          const ansText = node.conclusion || node.replyPreview || '';
          if (ansText) {
            const clampCls = showFull ? '' : ' is-clamped-4';
            details.push(`<div class="sub-block sub-answer${clampCls}"><span class="qa-tag">${escapeHtml(i18n.qaAnsTag)}</span><span>${highlightText(ansText, state.query)}</span></div>`);
          } else {
            details.push(`<div class="sub-block sub-answer is-empty"><span class="qa-tag">${escapeHtml(i18n.qaAnsTag)}</span><span>${escapeHtml(i18n.qaNoAnswer)}</span></div>`);
          }
        } else if (node.conclusion && state.lens !== 'open') {
          const clampCls = showFull ? '' : ' is-clamped-2';
          const staleCls = node.isStale ? ' stale-conc' : '';
          details.push(`<div class="sub-block sub-conclusion${staleCls}${clampCls}"><span>${highlightText(node.conclusion, state.query)}</span></div>`);
        }
        if (showFull && Array.isArray(node.openItems) && node.openItems.length > 0 && state.lens !== 'conclusions' && !isQaLens) {
          for (const item of node.openItems) {
            details.push(`<div class="sub-block"><span class="sub-open">${icons.OPEN_RING_SVG}<span>${highlightText(item, state.query)}</span></span></div>`);
          }
        }

        const hasRaw = Boolean(node.userPreview || node.replyPreview);
        if (!showFull) {
          const showEvInline = state.lens !== 'conclusions' && !isQaLens;
          const canElevate = !node.isTopicGroup && (hasEvidence || (node.openItems || []).length > 0 || hasRaw || Boolean(node.conclusion && node.conclusion.length > 56));
          if ((showEvInline && hasEvidence) || canElevate) {
            const firstArt = hasArtifacts ? node.artifacts[0] : null;
            const artKindLbl = firstArt && firstArt.kind === 'plan' ? i18n.planLabel : i18n.artifactLabel;
            const artPart = showEvInline && firstArt
              ? `<button class="meta-artifact-btn" data-open-file="${escapeHtml(firstArt.path || '')}" title="${escapeHtml(firstArt.path || firstArt.label)}">${icons.ICON_PLAN}<span>${escapeHtml(artKindLbl)} · ${escapeHtml(basename(firstArt.path || firstArt.label))}</span></button>`
              : '';
            const filePart = showEvInline && hasFiles
              ? `<button class="meta-file-btn" data-ev-toggle="${escapeHtml(node.id)}" data-file-hover="${escapeHtml(node.touchedFiles[0])}" title="${escapeHtml(node.touchedFiles[0])}">${icons.ICON_FILE}<span>${escapeHtml(basename(node.touchedFiles[0]))}${node.touchedFiles.length > 1 ? ` +${node.touchedFiles.length - 1}` : ''}</span></button>`
              : '';
            const cmdSegments = [];
            if (showEvInline) {
              if (cmdCounts.ok) cmdSegments.push(`<span class="ok"><span class="cmd-prefix">$</span>${cmdCounts.ok}✓</span>`);
              if (cmdCounts.bad) cmdSegments.push(`<span class="bad">${escapeHtml(i18n.cmdFailLabel(cmdCounts.bad))}</span>`);
            }
            const cmdPart = cmdSegments.length > 0
              ? `<span class="cmd-inline">${hasFiles || hasArtifacts ? '<span class="sep">·</span>' : ''}${cmdSegments.join('<span class="sep">·</span>')}</span>`
              : '';
            const sepArt = artPart && filePart ? '<span class="cmd-inline"><span class="sep">·</span></span>' : '';
            const elevateBtn = canElevate
              ? `<button class="d3-more-btn" data-elevate-d3="${escapeHtml(node.id)}" title="${escapeHtml(i18n.detail3)}">${escapeHtml(i18n.detailsMoreBtn)}</button>`
              : '';
            details.push(`<div class="sub-block sub-files">${artPart}${sepArt}${filePart}${cmdPart}${elevateBtn}</div>`);
          }
          if (showEvInline && hasEvidence && state.expandedEvidenceIds.has(node.id)) {
            details.push(buildEvidenceBoxHtml());
          }
        } else {
          if (state.lens !== 'conclusions' && hasEvidence) {
            details.push(buildEvidenceBoxHtml());
          }
          if (!node.isTopicGroup) {
            const rawBtn = hasRaw
              ? `<button class="d3-more-btn" style="margin-left:0" data-raw-toggle="${escapeHtml(node.id)}">${escapeHtml(isRaw ? i18n.rawCloseBtn : i18n.rawOpenBtn)}</button>`
              : '<span></span>';
            const quickActs = `<span style="display:inline-flex;align-items:center;gap:4px">
              <button class="chip icon-chip" data-ab-action="quote" data-ab-node="${escapeHtml(node.id)}" title="${escapeHtml(i18n.quote)}">${icons.ICON_QUOTE}</button>
              <button class="chip icon-chip${node.pinned ? ' on' : ''}" data-ab-action="pin" data-ab-node="${escapeHtml(node.id)}" title="${escapeHtml(node.pinned ? i18n.unpin : i18n.pin)}">${node.pinned ? icons.ICON_PIN_FILLED : icons.ICON_PIN}</button>
              ${isBranch && bm && bm.conversationId ? `<button class="chip" data-open-conv="${escapeHtml(bm.conversationId)}" title="${escapeHtml(i18n.openConvFull)}">${escapeHtml(i18n.openConvFull)}</button>` : ''}
            </span>`;
            details.push(`<div class="d3-footer">${rawBtn}${quickActs}</div>`);
          }
          if (isRaw && hasRaw) {
            const replyText = node.replyPreview || node.conclusion || '';
            const isLong = replyText.length > 140;
            const isLongOpen = state.longTextExpandedIds.has(node.id);
            const rawParts = [];
            if (node.userPreview) {
              rawParts.push(`<div><div class="drawer-label">${escapeHtml(i18n.drawerPrompt)}</div><div class="drawer-text">${escapeHtml(node.userPreview)}</div></div>`);
            }
            if (replyText) {
              rawParts.push(`<div><div class="drawer-label">${escapeHtml(i18n.drawerReply)}</div><div class="drawer-text is-reply${isLong && !isLongOpen ? ' is-long-collapsed' : ''}">${escapeHtml(replyText)}</div>${isLong ? `<button class="drawer-toggle-btn" data-long-toggle="${escapeHtml(node.id)}">${escapeHtml(isLongOpen ? i18n.longCollapseBtn : i18n.longExpandBtn)}</button>` : ''}</div>`);
            }
            details.push(`<div class="raw-convo-box">${rawParts.join('')}</div>`);
          }
        }
      }

      let kidsHtml = '';
      if (hasKids) {
        const stickyKids = allKids.filter(isSurfacedNode);
        const restKids = allKids.filter((k) => !isSurfacedNode(k));
        if (isCollapsed) {
          if (stickyKids.length > 0) {
            const isBranchGroup = stickyKids.every(isBranchNode);
            kidsHtml = `<div class="tree-children pinned-only${isBranchGroup ? ' is-branch-group' : ''}" data-parent-id="${escapeHtml(node.id)}">${stickyKids
              .map((k) => renderNodeHtml(k, depth + 1))
              .join('')}</div>`;
          }
        } else {
          const showAll = isQaLens || state.expandedMoreIds.has(node.id) || allKids.length <= MAX_SHOWN;
          const recentRestIds = new Set(restKids.slice(-MAX_SHOWN).map((k) => k.id));
          const visibleKids = showAll
            ? allKids
            : allKids.filter((k) => isSurfacedNode(k) || recentRestIds.has(k.id));
          const hiddenCount = !showAll ? allKids.length - visibleKids.length : 0;
          const isBranchGroup = visibleKids.length > 0 && visibleKids.every(isBranchNode);
          const moreBtn =
            hiddenCount > 0
              ? `<button class="more-siblings-btn" data-more-id="${escapeHtml(node.id)}">${i18n.expandMore(hiddenCount)}</button>`
              : !isQaLens && allKids.length > MAX_SHOWN && visibleKids.length === allKids.length
                ? `<button class="more-siblings-btn" data-less-id="${escapeHtml(node.id)}">${i18n.collapseMore}</button>`
                : '';
          let prevKidEnd = 0;
          const kidParts = [];
          for (const k of visibleKids) {
            if (!isBranchNode(k)) {
              const range = getNodeTimeRange(k, indexes);
              const gapLabel = prevKidEnd && range.startMs ? formatTimeGap(prevKidEnd, range.startMs) : '';
              if (gapLabel) kidParts.push(`<div class="time-divider"><span>${escapeHtml(gapLabel)}</span></div>`);
              if (range.endMs) prevKidEnd = range.endMs;
            }
            kidParts.push(renderNodeHtml(k, depth + 1));
          }
          kidsHtml = `<div class="tree-children${isBranchGroup ? ' is-branch-group' : ''}" data-parent-id="${escapeHtml(node.id)}">${moreBtn}${kidParts.join('')}</div>`;
        }
      }

      let statusPickerHtml = '';
      if (state.statusPickerNodeId === node.id) {
        const groups = Array.isArray(STATUS_GROUP_META) && STATUS_GROUP_META.length > 0
          ? STATUS_GROUP_META
          : (STATUS_GROUPS || []).map((keys) => ({ zh: '', en: '', keys }));
        const groupsHtml = groups
          .map((g) => {
            const gLabel = state.lang === 'zh' ? g.zh : g.en;
            const chips = (g.keys || [])
              .map((stKey) => {
                const meta = icons.getStatusMeta(stKey);
                const lbl = state.lang === 'zh' ? meta.zhLabel : meta.label;
                return `<button class="status-chip${nodeStatus === stKey ? ' on' : ''}" data-status-set="${stKey}" data-status-node="${escapeHtml(node.id)}" title="${escapeHtml(lbl)}"><span style="color:${meta.color};display:inline-flex">${icons.renderStatusSvg(stKey, false, 12)}</span><span>${escapeHtml(lbl)}</span></button>`;
              })
              .join('');
            return `${gLabel ? `<div class="status-group-label">${escapeHtml(gLabel)}</div>` : ''}<div class="status-picker-row">${chips}</div>`;
          })
          .join('');
        const autoBtn = node.isStatusManual
          ? `<button class="chip" data-status-set="" data-status-node="${escapeHtml(node.id)}">${escapeHtml(i18n.statusAuto)}</button>`
          : '';
        statusPickerHtml = `
          <div class="status-picker">
            <div class="status-picker-head">
              <span class="status-picker-title">${escapeHtml(i18n.statusPickerTitle)} · ${escapeHtml(stLabel)}</span>
              <span style="display:inline-flex;gap:4px">${autoBtn}<button class="chip icon-chip" data-status-close="1" aria-label="${escapeHtml(i18n.close)}">×</button></span>
            </div>
            ${groupsHtml}
          </div>
        `;
      }

      let actionBarHtml = '';
      if (state.menuNodeId === node.id) {
        const chip = (action, content, active, tip, extraAttr = '', isIcon = false) =>
          `<button class="chip${isIcon ? ' icon-chip' : ''}${active ? ' on' : ''}" data-ab-action="${action}" data-ab-node="${escapeHtml(node.id)}" title="${escapeHtml(tip)}" aria-label="${escapeHtml(tip)}" ${extraAttr}>${content}</button>`;
        const abHeading = node.isTopicGroup
          ? escapeHtml(node.title)
          : `${formatTurn(node.turn)} ${escapeHtml(node.title)}`;
        actionBarHtml = `
          <div class="inline-actionbar">
            <span class="ab-title">${abHeading}</span>
            ${chip('status', `<span style="color:${stInfo.color};display:inline-flex">${icons.renderStatusSvg(nodeStatus, false, 12)}</span>`, false, stLabel, '', true)}
            ${chip('pin', node.pinned ? icons.ICON_PIN_FILLED : icons.ICON_PIN, Boolean(node.pinned), node.pinned ? i18n.unpin : i18n.pin, '', true)}
            ${chip('imp', '0', (node.importance || 0) === 0, i18n.impNone, 'data-ab-val="0"')}
            ${chip('imp', '★', node.importance === 1, i18n.imp1, 'data-ab-val="1"')}
            ${chip('imp', '★★', node.importance === 2, i18n.imp2, 'data-ab-val="2"')}
            ${chip('imp', '★★★', node.importance === 3, i18n.imp3, 'data-ab-val="3"')}
            ${chip('quote', icons.ICON_QUOTE, false, i18n.quote, '', true)}
            ${hasKids ? chip('fold', isCollapsed ? icons.ICON_UNFOLD_ONE : icons.ICON_FOLD_ONE, false, isCollapsed ? i18n.unfoldSub : i18n.foldSub, '', true) : ''}
            ${chip('close', '×', false, 'Close', '', true)}
          </div>
        `;
      }

      const outlinerLeadHtml = hasKids
        ? `<button type="button" class="fold-toggle-btn" data-fold-toggle="${escapeHtml(node.id)}" title="${escapeHtml(isCollapsed ? i18n.unfoldSub : i18n.foldSub)}" aria-expanded="${isCollapsed ? 'false' : 'true'}">${isCollapsed ? icons.CHEVRON_RIGHT : icons.CHEVRON_DOWN}</button>`
        : '<span class="leaf-bullet" aria-hidden="true"></span>';

      const statusIconHtml = `<button class="status-icon-btn" data-status-trigger="${escapeHtml(node.id)}" style="color:${stInfo.color}" title="${escapeHtml(i18n.statusTip(stLabel))}" aria-label="${escapeHtml(stLabel)}">${icons.renderStatusSvg(nodeStatus, isFire, 14)}</button>`;
      const turnNumHtml = node.isTopicGroup
        ? ''
        : `<span class="turn-num${isBranch ? ' is-branch-glyph' : ''}">${isBranch ? '↳' : formatTurn(node.turn)}</span>`;
      const clampCls = !state.refined && depth === 0 && String(node.title || '').length > 26 ? 'is-clamped' : '';
      const headTitleCls = `${depth === 0 ? 'is-root' : ''} ${clampCls} ${nodeStatus === 'CANCELLED' ? 'is-cancelled' : ''}`.trim();

      const menuOpenCls = state.menuNodeId === node.id ? 'is-menu-open' : '';

      return `
        <div class="node-wrap${depth === 0 ? ' root-topic' : ''}${hasOpenKids ? ' has-open-kids' : ''}" data-node-id="${escapeHtml(node.id)}">
          <div class="node-card ${dimmedClass} ${hiClass} ${menuOpenCls} ${branchClass} ${urgentCls} ${minorDoneCls} ${densityCls}" data-card-node="${escapeHtml(node.id)}">
            <div class="node-head" data-title-row="${escapeHtml(node.id)}" title="${escapeHtml(isBranch && bm && bm.conversationId ? i18n.branchRowTip : i18n.titleRowTip)}">
              ${outlinerLeadHtml}
              ${statusIconHtml}
              ${turnNumHtml}
              <span class="node-title ${headTitleCls}">${highlightText(headingText, state.query)}</span>
              ${badges.length > 0 ? `<span class="badges-inline">${badges.join('')}</span>` : ''}
              ${openConvBtnHtml}
              ${pinMarkHtml}
              <button class="more-btn" data-more-menu="${escapeHtml(node.id)}" title="${escapeHtml(i18n.moreMenu)}">…</button>
            </div>
            ${statusPickerHtml}
            ${actionBarHtml}
            ${details.length > 0 ? `<div class="node-details">${details.join('')}</div>` : ''}
          </div>
          ${kidsHtml}
        </div>
      `;
    }

    let prevRootEnd = 0;
    const parts = [];
    for (const r of roots) {
      const range = getNodeTimeRange(r, indexes);
      const gapLabel = prevRootEnd && range.startMs ? formatTimeGap(prevRootEnd, range.startMs) : '';
      if (gapLabel) parts.push(`<div class="time-divider"><span>${escapeHtml(gapLabel)}</span></div>`);
      if (range.endMs) prevRootEnd = range.endMs;
      parts.push(renderNodeHtml(r, 0));
    }
    return { html: parts.join(''), visibleOrderIds };
  }

  return {
    renderUpdatePopoverHtml,
    renderUpdateBarHtml,
    renderResumeBannerHtml,
    renderBranchTrackerHtml,
    renderThreadPickerHtml,
    renderOutlineTreeHtml
  };
})();
