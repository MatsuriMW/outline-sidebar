window.__OUTLINE_RULER__ = (function () {
  function isSticky(node) {
    return Boolean(node && (node.isSticky || node.pinned || (node.importance || 0) > 0));
  }

  function deriveFallbackItems(nodes) {
    const list = Array.isArray(nodes) ? nodes.filter(Boolean) : [];
    const nonGroup = list.filter((n) => !n.isTopicGroup);
    const source = nonGroup.length > 0 ? nonGroup : list;
    return source.map((n) => {
      const status = n.status || 'TODO';
      const bmStatus = n.branchMeta && n.branchMeta.status ? String(n.branchMeta.status) : '';
      let tone = 'default';
      if (status === 'DOING' || bmStatus === 'running' || bmStatus === 'working') tone = 'running';
      else if (status === 'ERRORED' || status === 'FAILED' || status === 'HITLIMIT' || n.isStale) tone = 'stale';
      else if (n.verifiedByCommand) tone = 'verified';
      else if (n.conclusion) tone = 'conc';
      return {
        id: n.id,
        turn: Number(n.turn) || 0,
        title: String(n.title || ''),
        isTopicGroup: Boolean(n.isTopicGroup),
        kind: n.kind || 'turn',
        status,
        effectiveStatus: status,
        tone,
        pinned: Boolean(n.pinned),
        importance: Number(n.importance) || 0,
        isSticky: isSticky(n),
        isStale: Boolean(n.isStale),
        verifiedByCommand: Boolean(n.verifiedByCommand),
        compacted: false,
        branchStatus: bmStatus
      };
    });
  }

  function getRulerItems(payloadOrNodes) {
    if (
      payloadOrNodes &&
      !Array.isArray(payloadOrNodes) &&
      payloadOrNodes.ruler &&
      Array.isArray(payloadOrNodes.ruler.items)
    ) {
      return payloadOrNodes.ruler.items;
    }
    if (payloadOrNodes && !Array.isArray(payloadOrNodes) && Array.isArray(payloadOrNodes.nodes)) {
      return deriveFallbackItems(payloadOrNodes.nodes);
    }
    return deriveFallbackItems(payloadOrNodes);
  }

  function getRulerNodes(payloadOrNodes) {
    const list = Array.isArray(payloadOrNodes)
      ? payloadOrNodes
      : payloadOrNodes && Array.isArray(payloadOrNodes.nodes)
        ? payloadOrNodes.nodes
        : [];
    const nonGroup = list.filter((n) => n && !n.isTopicGroup);
    return nonGroup.length > 0 ? nonGroup : list;
  }

  function getLatestNodeId(payloadOrNodes) {
    if (
      payloadOrNodes &&
      !Array.isArray(payloadOrNodes) &&
      payloadOrNodes.ruler &&
      payloadOrNodes.ruler.latestNodeId
    ) {
      return payloadOrNodes.ruler.latestNodeId;
    }
    const items = getRulerItems(payloadOrNodes);
    return items.length > 0 ? items[items.length - 1].id : null;
  }

  function createAttentionRuler(opts) {
    const {
      trackEl,
      nameEl,
      metaEl,
      getStatusMeta,
      isOpenStatus,
      formatTurn,
      escapeHtml,
      onSelectNode
    } = opts || {};

    let bound = false;

    function resolveToneClass(item) {
      if (item.tone === 'running') return 'is-running';
      if (item.tone === 'stale') return 'is-stale';
      if (item.tone === 'open') return 'is-open';
      if (item.tone === 'default' && isOpenStatus && isOpenStatus(item.status || 'TODO')) return 'is-open';
      if (item.tone === 'verified') return 'is-verified';
      if (item.tone === 'conc') return 'is-conc';
      return '';
    }

    function render({ payload, nodes, highlightedId, lang, i18n, scrollToEnd, hasInitializedScroll }) {
      if (!trackEl) return { itemsCount: 0, scrolledToEnd: false };
      const rulerModel = payload && payload.ruler ? payload.ruler : null;
      const items = rulerModel && Array.isArray(rulerModel.items)
        ? rulerModel.items
        : deriveFallbackItems(nodes);
      const prevSparkScroll = trackEl.scrollLeft;

      trackEl.innerHTML = items
        .map((item) => {
          const cls = [];
          const toneCls = resolveToneClass(item);
          if (toneCls) cls.push(toneCls);
          if (isSticky(item)) cls.push('is-pin');
          if (highlightedId === item.id) cls.push('is-active');

          const st = item.status || 'TODO';
          const stMeta = getStatusMeta(st);
          const stLabel = lang === 'zh' ? stMeta.zhLabel : stMeta.label;
          const pinTip = isSticky(item) ? (item.importance ? ` · ★${item.importance}` : ' · pinned') : '';
          const branchTip = item.branchStatus ? ` · ${item.kind}:${item.branchStatus}` : '';
          const sparkTitle = item.isTopicGroup
            ? item.title
            : `${formatTurn(item.turn)} ${item.title}`;
          const clickTip = i18n && i18n.sparkClickTip ? ` · ${escapeHtml(i18n.sparkClickTip)}` : '';
          return `<div class="spark-cell ${cls.join(' ')}" data-spark-id="${escapeHtml(item.id)}" title="${escapeHtml(sparkTitle)} · ${escapeHtml(stLabel)}${escapeHtml(branchTip)}${escapeHtml(pinTip)}${clickTip}"></div>`;
        })
        .join('');

      let scrolledToEnd = false;
      if ((scrollToEnd || !hasInitializedScroll) && items.length > 0) {
        trackEl.scrollLeft = trackEl.scrollWidth;
        scrolledToEnd = true;
      } else {
        trackEl.scrollLeft = prevSparkScroll;
      }

      const list = Array.isArray(nodes) ? nodes : [];
      const topicCnt =
        rulerModel && rulerModel.stats && Number.isFinite(rulerModel.stats.topicsCount)
          ? rulerModel.stats.topicsCount
          : list.filter((n) => !n.parentId).length;
      const realTurnCnt =
        rulerModel && rulerModel.stats && Number.isFinite(rulerModel.stats.realTurnsCount)
          ? rulerModel.stats.realTurnsCount
          : list.filter((n) => !n.isTopicGroup && n.kind !== 'subagent' && n.kind !== 'swarm').length || list.length;

      if (nameEl) nameEl.textContent = i18n.rulerName;
      if (metaEl) metaEl.textContent = i18n.footerMeta(topicCnt, realTurnCnt);
      return { itemsCount: items.length, scrolledToEnd };
    }

    function scrollActiveIntoView(nodeId) {
      if (!trackEl || !nodeId) return;
      const activeCell = trackEl.querySelector(`[data-spark-id="${nodeId}"]`);
      if (activeCell && activeCell.scrollIntoView) {
        activeCell.scrollIntoView({ inline: 'nearest', block: 'nearest' });
      }
    }

    function bindEvents() {
      if (bound || !trackEl) return;
      bound = true;
      trackEl.addEventListener(
        'wheel',
        (e) => {
          if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
            e.preventDefault();
            trackEl.scrollLeft += e.deltaY;
          }
        },
        { passive: false }
      );
      trackEl.addEventListener('click', (e) => {
        const sparkEl = e.target && e.target.closest && e.target.closest('[data-spark-id]');
        if (!sparkEl) return;
        const id = sparkEl.getAttribute('data-spark-id');
        if (id && typeof onSelectNode === 'function') {
          onSelectNode(id);
        }
      });
    }

    return {
      render,
      scrollActiveIntoView,
      bindEvents
    };
  }

  return {
    getRulerItems,
    getRulerNodes,
    getLatestNodeId,
    createAttentionRuler
  };
})();
