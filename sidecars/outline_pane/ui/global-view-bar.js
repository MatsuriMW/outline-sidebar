// Pure HTML renderer for Global Board navigation rail and top filter / drilled-session bar.
window.__OUTLINE_GLOBAL_VIEW_BAR__ = (function () {
  function renderSessionRailHtml({ blocks, conversationId, isSidebarBoard, i18n, escapeHtml, label = i18n.boardGlobalRoot }) {
    const list = Array.isArray(blocks) ? blocks : [];
    if (!list.length) return '';
    const close = i18n.close;
    const backBtn = isSidebarBoard
      ? ''
      : '<button type="button" title="' + escapeHtml(close) + '" aria-label="' + escapeHtml(close) + '"><b>‹</b><span>' + escapeHtml(label) + '</span></button>';
    return backBtn + list.map((b, index) => {
      if (!b.id) {
        return '<button type="button" disabled aria-current="' + (b.sourceSessionId === conversationId) +
          '" title="' + escapeHtml(i18n.syncedEmpty) + '"><b>' + (index + 1) + '</b><span>' +
          escapeHtml(i18n.syncedEmpty) + '</span></button>';
      }
      const title = escapeHtml(b.title + ' · ' + b.keyPoint);
      return '<button type="button" data-block="' + escapeHtml(b.id) + '" data-bucket="' + escapeHtml(b.bucket) +
        '" aria-current="' + (b.sourceSessionId === conversationId) + '" aria-label="' + title + '" title="' + title +
        '"><b>' + String(index + 1) + '</b><span>' + escapeHtml(b.title) + '<small>' +
        escapeHtml(b.keyPoint) + '</small></span></button>';
    }).join('');
  }

  function renderGlobalFilterBarHtml({ state, isSidebarBoard: _isSidebarBoard, i18n, icons, escapeHtml }) {
    if (state.drilledSessionId && (state.viewMode === 'board' || state.viewMode === 'tree')) {
      return {
        visible: true,
        html: [
          `<button type="button" class="global-action-btn" data-g-cmd="exit-drill">← ${escapeHtml(i18n.boardBackToGlobal)}</button>`,
          `<span class="global-stat-badge" style="overflow:hidden;text-overflow:ellipsis;max-width:48vw;">${escapeHtml(state.title || state.drilledSessionId.slice(0, 12))}</span>`,
          `<span style="flex:1;min-width:2px;"></span>`,
          `<button type="button" class="global-action-btn" data-g-cmd="open-drilled">${(icons && icons.ICON_EXTERNAL) || ''}<span>${escapeHtml(i18n.globalOpenSession)}</span></button>`
        ].join('')
      };
    }
    if (state.viewMode !== 'global') {
      return { visible: false, html: '' };
    }
    const split = state.globalScope === 'split';
    const st = (state.globalBoard && state.globalBoard.globalStats) || {};
    const count = state.globalBoard?.splitMemberIds?.length ?? st.totalSessions ?? 0;
    const countText = typeof i18n.globalSessionsCount === 'function' ? i18n.globalSessionsCount(count) : String(count);
    const canSynthesizeHost = state.globalCanSynthesize !== undefined
      ? Boolean(state.globalCanSynthesize)
      : Boolean(state.globalHost);
    const canSynthesize = canSynthesizeHost && (st.totalSessions || 0) >= 2;
    return {
      visible: true,
      html: [
        `<div class="global-filter-group">`,
        split || state.globalBoard?.splitAvailable
          ? `  <button type="button" class="global-pill-btn${split ? ' active' : ''}" data-g-scope="split">${escapeHtml(i18n.globalScopeSplit)}</button>`
          : '',
        `  <button type="button" class="global-pill-btn${state.globalScope === 'workspace' ? ' active' : ''}" data-g-scope="workspace">${escapeHtml(i18n.globalScopeWorkspace)}</button>`,
        `  <button type="button" class="global-pill-btn${state.globalScope === 'all' ? ' active' : ''}" data-g-scope="all">${escapeHtml(i18n.globalScopeAll)}</button>`,
        `</div>`,
        split ? '' : `<div class="global-filter-group">
          <button type="button" class="global-pill-btn${state.globalTimeWindow === 'today' ? ' active' : ''}" data-g-time="today">${escapeHtml(i18n.globalTimeToday)}</button>
          <button type="button" class="global-pill-btn${state.globalTimeWindow === '7d' ? ' active' : ''}" data-g-time="7d">${escapeHtml(i18n.globalTime7d)}</button>
        </div>`,
        `<div class="global-filter-group">`,
        `  <button type="button" class="global-pill-btn${state.globalFilter === 'all' ? ' active' : ''}" data-g-filter="all">${escapeHtml(i18n.globalFilterAll)}</button>`,
        `  <button type="button" class="global-pill-btn is-warn${state.globalFilter === 'attention' ? ' active' : ''}" data-g-filter="attention">${escapeHtml(i18n.globalFilterAttention)}${st.attentionCount ? ` ${st.attentionCount}` : ''}</button>`,
        `</div>`,
        !split && st.choreCount > 0 && state.globalFilter === 'all'
          ? `<button type="button" class="global-pill-btn${state.globalIncludeChores ? ' active' : ''}" data-g-chores="1">${escapeHtml(i18n.globalChoresToggle)} ${st.choreCount}</button>`
          : '',
        `<span class="global-stat-badge">${escapeHtml(countText)}</span>`,
        state.globalPartialSync ? `<span class="global-partial-badge">${escapeHtml(i18n.globalPartialSync)}</span>` : '',
        `<span style="flex:1;min-width:2px;"></span>`,
        (split ? state.globalBoard?.splitFocusId : state.conversationId) ? `<button type="button" class="global-action-btn" data-g-cmd="focus-current" title="${escapeHtml(i18n.globalFocusCurrent)}">${(icons && icons.ICON_TARGET) || ''}<span>${escapeHtml(i18n.globalFocusCurrent)}</span></button>` : '',
        canSynthesize ? `<button type="button" class="global-action-btn" data-g-cmd="synthesize"${state.globalSynthesizing ? ' disabled' : ''}>${(icons && icons.ICON_REFINE) || ''}<span>${escapeHtml(state.globalSynthesizing ? i18n.globalSynthesizing : i18n.globalSynthesizeBtn)}</span></button>` : '',
        state.globalBoard?.splitUnavailable ? '' : `<button type="button" class="global-action-btn" data-g-cmd="copy-md" title="${escapeHtml(i18n.globalCopyMd)}">${(icons && icons.ICON_COPY) || ''}</button>`
      ].join('')
    };
  }

  return {
    renderSessionRailHtml,
    renderGlobalFilterBarHtml
  };
})();
