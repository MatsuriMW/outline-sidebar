window.__OUTLINE_RULER__ = (function () {
  function isSticky(node) {
    return Boolean(node && (node.isSticky || node.pinned || (node.importance || 0) > 0));
  }

  function isBranchKind(kind) {
    return kind === 'subagent' || kind === 'swarm';
  }

  function formatTokensK(tokens) {
    const n = Math.max(0, Math.round(Number(tokens) || 0));
    if (n >= 1000000) return `${(n / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
    if (n >= 1000) return `${Math.round(n / 1000)}k`;
    return String(n);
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
      else if (status === 'ERRORED' || n.isStale) tone = 'stale';
      else if (n.verifiedByCommand) tone = 'verified';
      else if (n.conclusion) tone = 'conc';
      const weightTier = isBranchKind(n.kind)
        ? (status === 'DOING' ? 'br-run' : (status === 'DONE' || status === 'CANCELLED') ? 'br-done' : 'br-wait')
        : (status === 'DOING' ? 'focus-hi' : (n.isStale ? 'focus' : 'done'));
      return {
        id: n.id,
        turn: Number(n.turn) || 0,
        title: String(n.title || ''),
        isTopicGroup: Boolean(n.isTopicGroup),
        kind: n.kind || 'turn',
        status,
        effectiveStatus: status,
        color: '',
        tone,
        weightTier,
        isMotion: status === 'DOING',
        pinned: Boolean(n.pinned),
        importance: Number(n.importance) || 0,
        isSticky: isSticky(n),
        isStale: Boolean(n.isStale),
        verifiedByCommand: Boolean(n.verifiedByCommand),
        hasFiles: Array.isArray(n.touchedFiles) && n.touchedFiles.length > 0,
        filesCount: Array.isArray(n.touchedFiles) ? n.touchedFiles.length : 0,
        cmdOk: Array.isArray(n.commands) ? n.commands.filter((c) => c && c.isOk).length : 0,
        cmdBad: Array.isArray(n.commands) ? n.commands.filter((c) => c && !c.isOk).length : 0,
        compacted: false,
        branchStatus: bmStatus,
        unreadWakeup: Boolean(n.unreadWakeup),
        wakeupSummary: String(n.wakeupSummary || ''),
        wakeupAt: Number(n.wakeupAt) || 0
      };
    });
  }

  function deriveFallbackEntries(items) {
    if (!Array.isArray(items) || items.length === 0) return [];
    const groupItems = [];
    let i = 0;
    while (i < items.length) {
      const it = items[i];
      if (!isBranchKind(it.kind)) {
        const branches = [];
        let j = i + 1;
        while (j < items.length && isBranchKind(items[j].kind)) {
          branches.push(items[j]);
          j += 1;
        }
        groupItems.push({ kind: 'unit', main: it, branches, compacted: Boolean(it.compacted) });
        i = j;
      } else {
        groupItems.push({ kind: 'unit', main: it, branches: [], compacted: Boolean(it.compacted) });
        i += 1;
      }
    }
    return [{ kind: 'group', rootId: '__fallback__', items: groupItems, isCompactedGroup: false }];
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
      metaEl,
      railEl,
      scrubEl,
      zipperPopoverEl,
      ctxMeterEl,
      ctxBarEl,
      ctxBarFillEl,
      ctxPctEl,
      densitySegEl,
      densityIconEl,
      scrollerEl,
      getStatusMeta,
      renderStatusSvg,
      formatTurn,
      escapeHtml,
      ICON_DENSITY_1,
      ICON_DENSITY_2,
      ICON_DENSITY_3,
      ICON_ZIPPER,
      ICON_QUOTE,
      ICON_PIN_FILLED,
      isUnreadWakeup,
      onSelectNode,
      onSetDensity,
      onQuoteZipper,
      ZIPPER_RULER_SVG
    } = opts || {};

    let bound = false;
    let railRaf = 0;
    let lastStructKey = '';
    let sparkCache = new Map();
    let itemMap = new Map();
    let compactionsList = [];
    let currentContextUsage = null;
    let currentLang = 'zh';
    let currentI18n = null;
    let openZipperId = null;
    let currentDetail = 1;
    let currentIsBound = false;
    let isDraggingDensity = false;
    let lastDensityEmitted = 0;

    function toSliderPercent(lvl) {
      const dm = window.__OUTLINE_DENSITY__;
      if (dm && typeof dm.densityToSliderPercent === 'function') {
        return dm.densityToSliderPercent(lvl);
      }
      const n = Number(lvl);
      return (Number.isFinite(n) ? Math.max(1, Math.min(3, Math.round(n))) - 1 : 0) * 50;
    }

    function ratioToDensity(ratio) {
      const dm = window.__OUTLINE_DENSITY__;
      if (dm && typeof dm.sliderRatioToDensity === 'function') {
        return dm.sliderRatioToDensity(ratio);
      }
      const n = Number(ratio);
      if (!Number.isFinite(n)) return 1;
      const clamped = Math.max(0, Math.min(1, n));
      return Math.max(1, Math.min(3, Math.round(clamped * 2) + 1));
    }

    function getDensityMeta(lvl) {
      const isZh = currentLang !== 'en';
      if (lvl === 1) return { title: isZh ? '密度 1 · 仅展开进行中' : 'Density 1 · Active only', hint: isZh ? '拖动或点击切换' : 'Drag or click' };
      if (lvl === 3) return { title: isZh ? '密度 3 · 近景全细节' : 'Density 3 · Full detail', hint: isZh ? '含证据与原始对话' : 'Evidence & raw log' };
      return { title: isZh ? '密度 2 · 中景摘要' : 'Density 2 · Summary', hint: isZh ? '含结论与产物摘要' : 'Conclusion & files' };
    }

    function applyDensitySliderVisual(ratio) {
      if (!densitySegEl) return;
      const dTrack = densitySegEl.querySelector('#rulerDensityTrack');
      const dFill = densitySegEl.querySelector('#rulerDensityFill');
      const clamped = Math.max(0, Math.min(1, Number(ratio) || 0));
      if (dTrack) dTrack.style.setProperty('--slider-ratio', String(clamped));
      if (dFill) dFill.style.width = `${Math.round(clamped * 1000) / 10}%`;
    }

    function showDensityScrub(lvl) {
      if (openZipperId || !scrubEl) return;
      const meta = getDensityMeta(lvl);
      scrubEl.innerHTML = `<span class="scrub-title">${escapeHtml(meta.title)}</span><span class="scrub-meta">${escapeHtml(meta.hint)}</span>`;
      scrubEl.classList.add('visible');
    }

    function getSparkSpec(item) {
      const effSt = item.effectiveStatus || item.status || 'TODO';
      const stMeta = getStatusMeta ? getStatusMeta(effSt) : { color: '#8a8f98' };
      const color = item.color || stMeta.color || '#8a8f98';
      const isBr = isBranchKind(item.kind);
      const cls = ['spark-cell'];

      if (isBr) {
        cls.push('is-branch');
        if (item.weightTier === 'br-run' || effSt === 'DOING') cls.push('h-br-run');
        else if (item.weightTier === 'br-wait') cls.push('h-br-wait');
        else cls.push('h-br-done');
      } else {
        const tier = item.weightTier || 'done';
        if (tier === 'done-minor') cls.push('s-done-minor');
        else if (tier === 'done-rich') cls.push('s-done-rich');
        else if (tier === 'focus-hi') cls.push('s-focus-hi');
        else if (tier === 'focus') cls.push('s-focus');
        else if (tier === 'open') cls.push('s-open');
        else cls.push('s-done');
      }

      if (item.isMotion || effSt === 'DOING') cls.push('is-doing-motion');
      if (item.compacted) cls.push('is-compacted');
      const isPinned = Boolean(item.pinned);
      const impLevel = Math.max(0, Math.min(3, Math.round(Number(item.importance) || 0)));
      if (isPinned) cls.push('is-pinned');
      if (impLevel > 0) {
        cls.push('is-imp');
        if (impLevel >= 2) cls.push('is-imp-hi');
      }
      const unread = typeof isUnreadWakeup === 'function' ? Boolean(isUnreadWakeup(item)) : Boolean(item.unreadWakeup);
      return {
        className: cls.join(' '),
        color,
        pinned: isPinned,
        unreadWakeup: unread,
        sig: `${cls.join(' ')}|${color}|${isPinned ? 1 : 0}|${unread ? 1 : 0}`
      };
    }

    function syncSparkPinMark(el, hasPin) {
      const existing = el.querySelector('.spark-pin-mark');
      if (hasPin && !existing && ICON_PIN_FILLED) {
        const mark = document.createElement('span');
        mark.className = 'spark-pin-mark';
        mark.setAttribute('aria-hidden', 'true');
        mark.innerHTML = ICON_PIN_FILLED;
        el.appendChild(mark);
      } else if (!hasPin && existing) {
        existing.remove();
      }
    }

    function syncSparkWakeupDot(el, hasDot) {
      const existing = el.querySelector('.spark-wakeup-dot');
      if (hasDot && !existing) {
        const dot = document.createElement('span');
        dot.className = 'spark-wakeup-dot';
        el.appendChild(dot);
      } else if (!hasDot && existing) {
        existing.remove();
      }
    }

    function createZipperButton(cpEntry) {
      const cp = cpEntry.compaction || cpEntry;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `spark-zipper${cpEntry.isLatest ? '' : ' is-older'}`;
      btn.setAttribute('data-zipper-id', cp.id);
      const label = currentLang === 'zh'
        ? `上下文压缩点 #${cp.index}，前 ${cp.compactedTurns} 轮已折叠`
        : `Compaction #${cp.index}, ${cp.compactedTurns} turns folded`;
      btn.setAttribute('aria-label', label);
      btn.innerHTML = ZIPPER_RULER_SVG || '';
      return btn;
    }

    function renderDensitySeg(detail, isBound) {
      const safeDetail = detail === 2 ? 2 : detail === 3 ? 3 : 1;
      currentDetail = safeDetail;
      currentIsBound = Boolean(isBound);
      if (densityIconEl) {
        densityIconEl.innerHTML = safeDetail === 1 ? (ICON_DENSITY_1 || '') : safeDetail === 2 ? (ICON_DENSITY_2 || '') : (ICON_DENSITY_3 || '');
        densityIconEl.disabled = !currentIsBound;
        const meta = getDensityMeta(safeDetail);
        densityIconEl.title = `${meta.title} · ${currentLang === 'zh' ? '点击循环切换' : 'Click to cycle'}`;
      }
      if (!densitySegEl) return;
      densitySegEl.classList.toggle('is-disabled', !currentIsBound);
      const dTrack = densitySegEl.querySelector('#rulerDensityTrack');
      if (dTrack) {
        dTrack.setAttribute('aria-valuenow', String(safeDetail));
        dTrack.setAttribute('aria-valuetext', getDensityMeta(safeDetail).title);
        dTrack.setAttribute('tabindex', currentIsBound ? '0' : '-1');
      }
      if (!isDraggingDensity) {
        const pct = toSliderPercent(safeDetail);
        applyDensitySliderVisual(pct / 100);
      }
      densitySegEl.querySelectorAll('[data-set-density]').forEach((btn) => {
        const lvl = Number(btn.getAttribute('data-set-density'));
        btn.classList.toggle('is-on', lvl === safeDetail);
        btn.disabled = !currentIsBound;
      });
    }

    function renderContextMeter(usage) {
      currentContextUsage = usage || null;
      if (!ctxMeterEl || !ctxPctEl) return;
      if (!usage || (!(usage.usedTokens > 0) && usage.pct === null)) {
        ctxMeterEl.style.display = 'none';
        return;
      }
      ctxMeterEl.style.display = 'inline-flex';
      const isTokensOnly = usage.mode === 'tokens-only' || usage.pct === null;
      if (isTokensOnly) {
        if (ctxBarEl) ctxBarEl.style.display = 'none';
        ctxPctEl.textContent = formatTokensK(usage.usedTokens);
        ctxMeterEl.classList.remove('is-ctx-warm', 'is-ctx-high');
      } else {
        const pct = Math.max(0, Math.min(100, Math.round(Number(usage.pct) || 0)));
        if (ctxBarEl) ctxBarEl.style.display = '';
        if (ctxBarFillEl) ctxBarFillEl.style.width = `${pct}%`;
        ctxPctEl.textContent = `${pct}%`;
        ctxMeterEl.classList.toggle('is-ctx-warm', pct >= 85 && pct < 90);
        ctxMeterEl.classList.toggle('is-ctx-high', pct >= 90);
      }
    }

    function renderZipperPopover() {
      if (!zipperPopoverEl) return;
      const cp = openZipperId ? compactionsList.find((c) => c.id === openZipperId) : null;
      if (!cp) {
        openZipperId = null;
        zipperPopoverEl.classList.remove('visible');
        return;
      }
      const q = cp.quote || {};
      const isZh = currentLang !== 'en';
      const infoText = isZh
        ? `压缩点 #${cp.index} · 前 ${cp.compactedTurns} 轮已折叠`
        : `Compaction #${cp.index} · ${cp.compactedTurns} turns folded`;
      const btnText = q.kind === 'pins' && q.count > 0
        ? (isZh ? `引用拉链前 ${q.count} 条 Pin 锚点` : `Quote ${q.count} pin${q.count > 1 ? 's' : ''}`)
        : (isZh ? '引用拉链前最近结论' : 'Quote latest conclusion');
      zipperPopoverEl.innerHTML = `
        <div class="zipper-pop-info">
          <span style="display:inline-flex;color:var(--text-secondary)">${ICON_ZIPPER || ''}</span>
          <span>${escapeHtml(infoText)}</span>
        </div>
        <div class="zipper-pop-actions">
          <button type="button" class="chip" data-zipper-quote="${escapeHtml(cp.id)}">${ICON_QUOTE || ''} ${escapeHtml(btnText)}</button>
          <button type="button" class="chip icon-chip" data-zipper-close="1" title="${isZh ? '关闭' : 'Close'}">×</button>
        </div>
      `;
      zipperPopoverEl.classList.add('visible');
    }

    function closeZipperPopover() {
      if (!openZipperId) return;
      openZipperId = null;
      if (zipperPopoverEl) zipperPopoverEl.classList.remove('visible');
    }

    function syncClasses({ highlightedId, linkedNodeIds } = {}) {
      if (!trackEl) return;
      const linked = linkedNodeIds || null;
      sparkCache.forEach((entry, id) => {
        entry.el.classList.toggle('is-active', highlightedId === id);
        entry.el.classList.toggle('is-file-linked', Boolean(linked && linked.has(id)));
      });
    }

    function updateViewportRail() {
      if (!railEl || !scrollerEl || !trackEl || railRaf) return;
      if (typeof requestAnimationFrame !== 'function') return;
      railRaf = requestAnimationFrame(() => {
        railRaf = 0;
        const sRect = scrollerEl.getBoundingClientRect();
        const visIds = [];
        scrollerEl.querySelectorAll('[data-card-node]').forEach((card) => {
          const r = card.getBoundingClientRect();
          if (r.bottom > sRect.top + 8 && r.top < sRect.bottom - 8) {
            visIds.push(card.getAttribute('data-card-node'));
          }
        });
        if (visIds.length === 0) {
          railEl.style.width = '0px';
          return;
        }
        const tRect = trackEl.getBoundingClientRect();
        let minLeft = Infinity;
        let maxRight = -Infinity;
        for (const id of visIds) {
          const cached = sparkCache.get(id);
          if (!cached) continue;
          const cRect = cached.el.getBoundingClientRect();
          const l = cRect.left - tRect.left;
          const r = cRect.right - tRect.left;
          if (l < minLeft) minLeft = l;
          if (r > maxRight) maxRight = r;
        }
        if (minLeft === Infinity) {
          railEl.style.width = '0px';
          return;
        }
        const clampedL = Math.max(0, minLeft);
        const clampedR = Math.min(tRect.width, maxRight);
        railEl.style.left = `${clampedL}px`;
        railEl.style.width = `${Math.max(10, clampedR - clampedL)}px`;
      });
    }

    function render({
      payload,
      nodes,
      highlightedId,
      linkedNodeIds,
      detail = 1,
      isBound = true,
      lang = 'zh',
      i18n,
      scrollToEnd,
      hasInitializedScroll
    }) {
      currentLang = lang;
      currentI18n = i18n;
      renderDensitySeg(detail, isBound);

      if (!trackEl) return { itemsCount: 0, scrolledToEnd: false };
      const rulerModel = payload && payload.ruler ? payload.ruler : null;
      const items = rulerModel && Array.isArray(rulerModel.items)
        ? rulerModel.items
        : deriveFallbackItems(nodes);
      const entries = rulerModel && Array.isArray(rulerModel.entries) && rulerModel.entries.length > 0
        ? rulerModel.entries
        : deriveFallbackEntries(items);
      compactionsList = rulerModel && Array.isArray(rulerModel.compactions) ? rulerModel.compactions : [];
      itemMap = new Map(items.map((it) => [it.id, it]));

      const prevSparkScroll = trackEl.scrollLeft;
      const cpSig = compactionsList.map((c) => `${c.id}@${c.afterTurn}`).join(',');
      const structKey = `${entries.map((entry) => {
        if (entry.kind === 'compaction') return `Z:${entry.compaction.id}`;
        const inner = (entry.items || []).map((it) => {
          if (it.kind === 'compaction') return `z:${it.compaction.id}`;
          return `${it.main.id}[${(it.branches || []).map((b) => b.id).join('+')}]`;
        }).join(',');
        return `${entry.rootId}${entry.isCompactedGroup ? '*' : ''}:${inner}`;
      }).join('|')}#${cpSig}`;

      if (structKey !== lastStructKey) {
        const frag = document.createDocumentFragment();
        const nextCache = new Map();
        for (const entry of entries) {
          if (entry.kind === 'compaction') {
            frag.appendChild(createZipperButton(entry));
            continue;
          }
          const gEl = document.createElement('div');
          gEl.className = `spark-topic-group${entry.isCompactedGroup ? ' is-compacted-group' : ''}`;
          for (const it of entry.items || []) {
            if (it.kind === 'compaction') {
              gEl.appendChild(createZipperButton(it));
              continue;
            }
            const cell = document.createElement('div');
            const spec = getSparkSpec(it.main);
            cell.setAttribute('data-spark-id', it.main.id);
            cell.className = spec.className;
            cell.style.setProperty('--spark-color', spec.color);
            syncSparkPinMark(cell, spec.pinned);
            syncSparkWakeupDot(cell, spec.unreadWakeup);
            nextCache.set(it.main.id, { el: cell, sig: spec.sig });

            if (Array.isArray(it.branches) && it.branches.length > 0) {
              const unitEl = document.createElement('div');
              unitEl.className = 'spark-turn-unit';
              unitEl.appendChild(cell);
              const clusterEl = document.createElement('div');
              clusterEl.className = 'spark-branch-cluster';
              for (const br of it.branches) {
                const brCell = document.createElement('div');
                const brSpec = getSparkSpec(br);
                brCell.setAttribute('data-spark-id', br.id);
                brCell.className = brSpec.className;
                brCell.style.setProperty('--spark-color', brSpec.color);
                syncSparkPinMark(brCell, brSpec.pinned);
                syncSparkWakeupDot(brCell, brSpec.unreadWakeup);
                clusterEl.appendChild(brCell);
                nextCache.set(br.id, { el: brCell, sig: brSpec.sig });
              }
              unitEl.appendChild(clusterEl);
              gEl.appendChild(unitEl);
            } else {
              gEl.appendChild(cell);
            }
          }
          frag.appendChild(gEl);
        }
        trackEl.replaceChildren(frag);
        sparkCache = nextCache;
        lastStructKey = structKey;
      } else {
        for (const item of items) {
          const cached = sparkCache.get(item.id);
          if (!cached) continue;
          const nextSpec = getSparkSpec(item);
          if (cached.sig !== nextSpec.sig) {
            cached.el.className = nextSpec.className;
            cached.el.style.setProperty('--spark-color', nextSpec.color);
            syncSparkPinMark(cached.el, nextSpec.pinned);
            syncSparkWakeupDot(cached.el, nextSpec.unreadWakeup);
            cached.sig = nextSpec.sig;
          }
        }
      }

      syncClasses({ highlightedId, linkedNodeIds });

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
          : list.filter((n) => !n.isTopicGroup && !isBranchKind(n.kind)).length || list.length;

      if (metaEl && i18n) metaEl.textContent = i18n.footerMeta(topicCnt, realTurnCnt);
      renderContextMeter(rulerModel ? rulerModel.contextUsage : null);
      renderZipperPopover();
      updateViewportRail();
      return { itemsCount: items.length, scrolledToEnd };
    }

    function scrollActiveIntoView(nodeId) {
      if (!trackEl || !nodeId) return;
      const cached = sparkCache.get(nodeId);
      const activeCell = (cached && cached.el) || trackEl.querySelector(`[data-spark-id="${nodeId}"]`);
      if (activeCell && activeCell.scrollIntoView) {
        activeCell.scrollIntoView({ inline: 'nearest', block: 'nearest' });
      }
      updateViewportRail();
    }

    function clearDockHover() {
      if (!trackEl) return;
      trackEl.classList.remove('is-zipper-hover');
      trackEl.querySelectorAll('.is-dock-hover, .is-dock-near').forEach((c) => {
        c.classList.remove('is-dock-hover', 'is-dock-near');
      });
      if (scrubEl) scrubEl.classList.remove('visible');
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
            updateViewportRail();
          }
        },
        { passive: false }
      );
      trackEl.addEventListener('scroll', updateViewportRail, { passive: true });
      if (scrollerEl) scrollerEl.addEventListener('scroll', updateViewportRail, { passive: true });
      window.addEventListener('resize', updateViewportRail);

      trackEl.addEventListener('click', (e) => {
        const zipEl = e.target && e.target.closest && e.target.closest('[data-zipper-id]');
        if (zipEl) {
          const zid = zipEl.getAttribute('data-zipper-id');
          openZipperId = openZipperId === zid ? null : zid;
          if (scrubEl) scrubEl.classList.remove('visible');
          renderZipperPopover();
          return;
        }
        const sparkEl = e.target && e.target.closest && e.target.closest('[data-spark-id]');
        if (!sparkEl) return;
        closeZipperPopover();
        const id = sparkEl.getAttribute('data-spark-id');
        if (id && typeof onSelectNode === 'function') {
          onSelectNode(id);
        }
      });

      trackEl.addEventListener('mouseover', (e) => {
        if (openZipperId || !scrubEl) return;
        const zip = e.target && e.target.closest && e.target.closest('[data-zipper-id]');
        if (zip) {
          trackEl.querySelectorAll('.is-dock-hover, .is-dock-near').forEach((c) => {
            c.classList.remove('is-dock-hover', 'is-dock-near');
          });
          trackEl.classList.add('is-zipper-hover');
          const cp = compactionsList.find((c) => c.id === zip.getAttribute('data-zipper-id'));
          if (cp) {
            const title = currentLang === 'zh'
              ? `上下文压缩点 #${cp.index} · 前 ${cp.compactedTurns} 轮已折叠进摘要`
              : `Compaction #${cp.index} · ${cp.compactedTurns} turns summarized`;
            const hint = currentLang === 'zh' ? '点击可汇总引用 Pin 锚点' : 'Click to quote pinned anchors';
            scrubEl.innerHTML = `<span style="color:var(--text-secondary);display:inline-flex">${ICON_ZIPPER || ''}</span><span class="scrub-title">${escapeHtml(title)}</span><span class="scrub-meta">${escapeHtml(hint)}</span>`;
            scrubEl.classList.add('visible');
          }
          return;
        }
        const cell = e.target && e.target.closest && e.target.closest('[data-spark-id]');
        if (!cell) return;
        trackEl.classList.remove('is-zipper-hover');
        const allCells = Array.from(trackEl.querySelectorAll('[data-spark-id]'));
        const idx = allCells.indexOf(cell);
        allCells.forEach((c, i) => {
          c.classList.toggle('is-dock-hover', i === idx);
          c.classList.toggle('is-dock-near', Math.abs(i - idx) === 1);
        });
        const item = itemMap.get(cell.getAttribute('data-spark-id'));
        if (item) {
          const effSt = item.effectiveStatus || item.status || 'TODO';
          const stMeta = getStatusMeta ? getStatusMeta(effSt) : { color: '#8a8f98', zhLabel: effSt, label: effSt };
          const stColor = item.color || stMeta.color || '#8a8f98';
          const stLabel = currentLang === 'zh' ? stMeta.zhLabel : stMeta.label;
          const unread = typeof isUnreadWakeup === 'function' ? isUnreadWakeup(item) : item.unreadWakeup;
          const cmdTotal = (item.cmdOk || 0) + (item.cmdBad || 0);
          const metaParts = [
            item.pinned ? (currentLang === 'zh' ? '已置顶' : 'pinned') : '',
            unread ? (currentLang === 'zh' ? '新回报' : 'new') : '',
            item.compacted ? (currentLang === 'zh' ? '已压缩' : 'compacted') : '',
            stLabel,
            item.filesCount > 0 ? (currentLang === 'zh' ? `${item.filesCount} 文件` : `${item.filesCount} files`) : '',
            cmdTotal > 0 ? `${item.cmdOk || 0}✓${item.cmdBad ? ` ${item.cmdBad}×` : ''}` : ''
          ].filter(Boolean).join(' · ');
          const prefix = item.isTopicGroup
            ? ''
            : isBranchKind(item.kind)
              ? '↳ '
              : `${formatTurn(item.turn)} `;
          const iconHtml = renderStatusSvg ? renderStatusSvg(effSt, false, 12) : '';
          const pinIconHtml = item.pinned && ICON_PIN_FILLED
            ? `<span style="color:var(--tone-warn);display:inline-flex">${ICON_PIN_FILLED}</span>`
            : '';
          scrubEl.innerHTML = `<span style="color:${stColor};display:inline-flex">${iconHtml}</span>${pinIconHtml}<span class="scrub-title">${escapeHtml(prefix + item.title)}</span><span class="scrub-meta">${escapeHtml(metaParts)}</span>`;
          scrubEl.classList.add('visible');
        }
      });

      trackEl.addEventListener('mouseleave', clearDockHover);

      if (ctxMeterEl) {
        ctxMeterEl.addEventListener('mouseenter', () => {
          if (openZipperId || !scrubEl || !currentContextUsage) return;
          const u = currentContextUsage;
          const isZh = currentLang !== 'en';
          let title = '';
          let hint = '';
          if (u.mode === 'tokens-only' || u.pct === null) {
            title = isZh
              ? `上下文已累计 ${formatTokensK(u.usedTokens)} tokens`
              : `Context used: ${formatTokensK(u.usedTokens)} tokens`;
            hint = isZh ? '窗口上限未知 · 首次压缩后启用估算' : 'Window cap unknown';
          } else {
            const pct = Math.max(0, Math.min(100, Math.round(Number(u.pct) || 0)));
            const modeLabel = u.mode === 'adaptive'
              ? (isZh ? '，压缩阈值估算' : ', adaptive est.')
              : '';
            const capStr = u.maxTokens > 0 ? ` / ${formatTokensK(u.maxTokens)}` : '';
            title = isZh
              ? `上下文窗口已用 ${pct}%（${formatTokensK(u.usedTokens)}${capStr}${modeLabel}）`
              : `Context window ${pct}% (${formatTokensK(u.usedTokens)}${capStr}${modeLabel})`;
            hint = pct >= 90
              ? (isZh ? '90%+ 即将触发压缩拉链' : '90%+ compaction imminent')
              : pct >= 85
                ? (isZh ? '85%+ 接近自动压缩，可先 Pin 关键结论' : '85%+ consider pinning key decisions')
                : (isZh ? '正常范围' : 'Normal');
          }
          scrubEl.innerHTML = `<span class="scrub-title">${escapeHtml(title)}</span><span class="scrub-meta">${escapeHtml(hint)}</span>`;
          scrubEl.classList.add('visible');
        });
        ctxMeterEl.addEventListener('mouseleave', () => {
          if (scrubEl) scrubEl.classList.remove('visible');
        });
      }

      if (zipperPopoverEl) {
        zipperPopoverEl.addEventListener('click', (e) => {
          const closeBtn = e.target && e.target.closest && e.target.closest('[data-zipper-close]');
          if (closeBtn) {
            closeZipperPopover();
            return;
          }
          const quoteBtn = e.target && e.target.closest && e.target.closest('[data-zipper-quote]');
          if (quoteBtn) {
            const zid = quoteBtn.getAttribute('data-zipper-quote');
            const cp = compactionsList.find((c) => c.id === zid);
            closeZipperPopover();
            if (cp && typeof onQuoteZipper === 'function') {
              onQuoteZipper(cp);
            }
          }
        });
      }

      if (densitySegEl) {
        const dTrack = densitySegEl.querySelector('#rulerDensityTrack');
        const dRail = densitySegEl.querySelector('#rulerDensityRail');

        const calcRatioFromEvent = (e) => {
          const target = dRail || dTrack;
          if (!target) return 0;
          const rect = target.getBoundingClientRect();
          if (!(rect.width > 0)) return 0;
          return Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        };

        densitySegEl.addEventListener('click', (e) => {
          const icoBtn = e.target && e.target.closest && e.target.closest('#rulerDensityIcon');
          if (icoBtn && !icoBtn.disabled) {
            const nextLvl = currentDetail === 1 ? 2 : currentDetail === 2 ? 3 : 1;
            if (typeof onSetDensity === 'function') onSetDensity(nextLvl);
            showDensityScrub(nextLvl);
            return;
          }
          const btn = e.target && e.target.closest && e.target.closest('[data-set-density]');
          if (!btn || btn.disabled) return;
          const lvl = Number(btn.getAttribute('data-set-density'));
          if ((lvl === 1 || lvl === 2 || lvl === 3) && typeof onSetDensity === 'function') {
            onSetDensity(lvl);
            showDensityScrub(lvl);
          }
        });

        densitySegEl.addEventListener('mouseenter', () => {
          showDensityScrub(currentDetail);
        });
        densitySegEl.addEventListener('mouseleave', () => {
          if (!isDraggingDensity && scrubEl) scrubEl.classList.remove('visible');
        });

        if (dTrack) {
          dTrack.addEventListener('pointerdown', (e) => {
            if (!currentIsBound || (e.button !== undefined && e.button !== 0)) return;
            e.preventDefault();
            try { dTrack.setPointerCapture(e.pointerId); } catch {}
            isDraggingDensity = true;
            lastDensityEmitted = currentDetail;
            dTrack.classList.add('is-dragging');
            const ratio = calcRatioFromEvent(e);
            applyDensitySliderVisual(ratio);
            const lvl = ratioToDensity(ratio);
            showDensityScrub(lvl);
            if (lvl !== lastDensityEmitted) {
              lastDensityEmitted = lvl;
              if (typeof onSetDensity === 'function') onSetDensity(lvl);
            }
          });

          dTrack.addEventListener('pointermove', (e) => {
            if (!isDraggingDensity) return;
            const ratio = calcRatioFromEvent(e);
            applyDensitySliderVisual(ratio);
            const lvl = ratioToDensity(ratio);
            showDensityScrub(lvl);
            if (lvl !== lastDensityEmitted) {
              lastDensityEmitted = lvl;
              if (typeof onSetDensity === 'function') onSetDensity(lvl);
            }
          });

          const endDrag = (e) => {
            if (!isDraggingDensity) return;
            isDraggingDensity = false;
            dTrack.classList.remove('is-dragging');
            try {
              if (e && e.pointerId !== undefined && dTrack.hasPointerCapture && dTrack.hasPointerCapture(e.pointerId)) {
                dTrack.releasePointerCapture(e.pointerId);
              }
            } catch {}
            applyDensitySliderVisual(toSliderPercent(currentDetail) / 100);
          };
          dTrack.addEventListener('pointerup', endDrag);
          dTrack.addEventListener('pointercancel', endDrag);

          dTrack.addEventListener('keydown', (e) => {
            if (!currentIsBound) return;
            let nextLvl = null;
            if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') nextLvl = Math.max(1, currentDetail - 1);
            else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') nextLvl = Math.min(3, currentDetail + 1);
            else if (e.key === 'Home') nextLvl = 1;
            else if (e.key === 'End') nextLvl = 3;
            if (nextLvl !== null) {
              e.preventDefault();
              if (nextLvl !== currentDetail && typeof onSetDensity === 'function') {
                onSetDensity(nextLvl);
              }
              showDensityScrub(nextLvl);
            }
          });
        }
      }

      document.addEventListener('mousedown', (e) => {
        if (!openZipperId) return;
        const target = e.target;
        if (target && target.closest && target.closest('.zipper-popover, [data-zipper-id]')) return;
        closeZipperPopover();
      });
    }

    return {
      render,
      syncClasses,
      updateViewportRail,
      scrollActiveIntoView,
      closeZipperPopover,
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
