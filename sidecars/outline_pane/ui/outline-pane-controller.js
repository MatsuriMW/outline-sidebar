    (function () {
      const { outlinePluginVersion: CLIENT_BUILD = '1.15.0' } = window.sidecar || {};
      const MAX_SHOWN = 5;
      const TIME_GAP_MS = 30 * 60 * 1000;
      const {
        CHEVRON_DOWN,
        CHEVRON_RIGHT,
        ICON_CHEVRON_LEFT,
        ICON_CHEVRON_UP,
        ICON_OVERVIEW_EXPAND,
        OPEN_RING_SVG,
        ICON_REFRESH,
        ICON_UPDATE,
        ICON_DENSITY_1,
        ICON_DENSITY_2,
        ICON_DENSITY_3,
        ICON_REFINE,
        ICON_MD,
        ICON_FOLD_ALL,
        ICON_UNFOLD_ALL,
        ICON_TOPIC,
        ICON_DECIDED,
        ICON_OPEN,
        ICON_QA,
        ICON_STALE,
        ICON_LENS_ALL,
        ICON_SWARM,
        ICON_SUBAGENT,
        ICON_EXTERNAL,
        ICON_DRILL_BOARD,
        ICON_PIN,
        ICON_PIN_FILLED,
        ICON_QUOTE,
        ICON_FOLD_ONE,
        ICON_UNFOLD_ONE,
        ICON_FILE,
        ICON_ZIPPER,
        ICON_PLAN,
        ICON_FIT_VIEW,
        ICON_ORIENT_VERTICAL,
        ICON_ORIENT_HORIZONTAL,
        ICON_MERMAID,
        ICON_COPY,
        ICON_MINUS,
        ICON_PLUS,
        ICON_TARGET,
        ICON_EDIT,
        ICON_EXPORT,
        ICON_SOUND_ON,
        ICON_SOUND_OFF,
        ZIPPER_RULER_SVG,
        FIRE_MS,
        STATUS_GROUPS,
        STATUS_GROUP_META,
        normalizeClientStatus,
        getStatusMeta,
        isOpenStatus,
        nextStatus,
        renderStatusSvg
      } = window.__OUTLINE_ICONS__ || {};
      const {
        createAttentionRuler,
        getRulerNodes,
        getLatestNodeId
      } = window.__OUTLINE_RULER__ || {};
      const {
        buildDensityIndexes,
        createDensityState,
        getNodeEffectiveDensity,
        applyAdaptiveStateForDensity1,
        applyGlobalDensityChange,
        applyTitleToggle,
        applyStatusChangeSideEffects,
        expandNodeFromRulerState,
        applyDoubleClickElevate,
        isCompletedAutoDensity1,
        getAncestorIds,
        getTopicRootId,
        normalizeBranchFileConflictsMap
      } = window.__OUTLINE_DENSITY__ || {};

      const {
        createThoughtBoard
      } = window.__OUTLINE_BOARD__ || {};
      const {
        apiFetch,
        fileUriToPath,
        copyFallback,
        installHostThemeSync,
        lruMapSet,
        createClientOutlineCache,
        createHostActions
      } = window.__OUTLINE_HOST_BRIDGE__ || {};
      const {
        renderSessionRailHtml,
        renderGlobalFilterBarHtml
      } = window.__OUTLINE_GLOBAL_VIEW_BAR__ || {};
      const {
        renderUpdatePopoverHtml,
        renderUpdateBarHtml,
        renderResumeBannerHtml,
        renderBranchTrackerHtml,
        renderThreadPickerHtml,
        renderOutlineTreeHtml
      } = window.__OUTLINE_TREE_RENDERER__ || {};

      const HOST_LABEL =
        (window.sidecar && typeof window.sidecar.hostLabel === 'string' && window.sidecar.hostLabel.trim()) ||
        'Codex';

      const {
        LANG_STORAGE_KEY,
        normalizeLocale,
        normalizeLangPref,
        detectContentLocale,
        resolveUiLocale,
        nextLangPref,
        createI18n
      } = window.__OUTLINE_I18N__ || {};

      function loadLangPref() {
        try {
          if (typeof localStorage !== 'undefined') {
            return normalizeLangPref(localStorage.getItem(LANG_STORAGE_KEY) || 'auto');
          }
        } catch (_) {}
        return 'auto';
      }

      function saveLangPref(pref) {
        try {
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem(LANG_STORAGE_KEY, normalizeLangPref(pref));
          }
        } catch (_) {}
      }

      const appI18nCache = new Map();
      function buildAppI18n(lang) {
        const key = lang === 'en' ? 'en' : 'zh';
        if (appI18nCache.has(key)) return appI18nCache.get(key);
        const core = createI18n(key);
        const built = {
          ...core,
          foldSub: core.fold,
          unfoldSub: core.unfold,
          topicTag: core.topic,
          concTag: core.decided,
          openTag: core.pending,
          subBadge: core.sub,
          swarmBadge: core.swarm,
          staleBadge: core.stale,
          backToCoordinator: core.backToParent,
          anchorPrefix: core.prefix,
          toastMdCopied: core.copiedMd,
          refineCopied: core.refineFail,
          emptyWait: core.empty,
          emptyFilter: core.noMatch,
          collapseMore: core.less,
          footerMeta: core.footer,
          titleRowTip: core.titleRowTipDensity3,
          pickThreadTitle: core.pickThreadTitle(HOST_LABEL),
          pickThreadEmpty: core.pickThreadEmpty(HOST_LABEL),
          switchThreadTip: core.switchThreadTip(HOST_LABEL)
        };
        appI18nCache.set(key, built);
        return built;
      }

      const BRANCH_STATUS_MAP = {
        running: 'DOING',
        working: 'DOING',
        waiting: 'PAUSED',
        needok: 'NEEDOK',
        hitlimit: 'ERRORED',
        error: 'ERRORED',
        failed: 'ERRORED',
        killed: 'CANCELLED',
        cancelled: 'CANCELLED',
        canceled: 'CANCELLED',
        done: 'DONE',
        completed: 'DONE'
      };

      function getEffectiveStatus(node) {
        if (!node || typeof node !== 'object') return 'TODO';
        const norm = (v) => (typeof normalizeClientStatus === 'function' ? normalizeClientStatus(v) : String(v || '').toUpperCase());
        if (node.effectiveStatus) return norm(node.effectiveStatus) || 'TODO';
        if (node.isStatusManual && node.status) return norm(node.status) || 'TODO';
        if (node.isStale) return 'TOREVIEW';
        if (node.branchMeta && node.branchMeta.status) {
          const mapped = BRANCH_STATUS_MAP[String(node.branchMeta.status).trim().toLowerCase()];
          if (mapped) return mapped;
        }
        return node.status ? (norm(node.status) || 'TODO') : 'TODO';
      }

      const rawSearch =
        (typeof window.__ANTIGRAVITY_SIDECAR_SEARCH__ === 'string' &&
          window.__ANTIGRAVITY_SIDECAR_SEARCH__) ||
        location.search;
      const searchParams = new URLSearchParams(rawSearch);
      const IS_SIDEBAR_BOARD =
        window.__OUTLINE_SIDECAR_SURFACE__ === 'sidebar-board' ||
        (typeof location !== 'undefined' && (location.pathname === '/board' || location.pathname === '/board/')) ||
        searchParams.get('surface') === 'sidebar-board';
      const requestedView = IS_SIDEBAR_BOARD || isCodexHostWithPicker() ? '' : searchParams.get('view');
      const hasFixedView = IS_SIDEBAR_BOARD || requestedView === 'single' || requestedView === 'outline';

      function getCurrentConvId() {
        return (
          (window.sidecar && typeof window.sidecar.conversationId === 'string' && window.sidecar.conversationId.trim()) ||
          (searchParams.get('conversationId') || '').trim()
        );
      }

      const initialHostLocale = normalizeLocale(
        (window.sidecar && typeof window.sidecar.locale === 'string' && window.sidecar.locale) || ''
      );
      const systemLocale = normalizeLocale(
        typeof navigator !== 'undefined' ? navigator.language || '' : ''
      );
      const initialLangPref = loadLangPref();
      const defaultLang = resolveUiLocale({
        pref: initialLangPref,
        hostLocale: initialHostLocale,
        hostExplicit: false,
        contentLocale: '',
        systemLocale
      });

      function recomputeUiLang() {
        const contentLocale = detectContentLocale(state.nodes, state.title);
        const next = resolveUiLocale({
          pref: state.langPref,
          hostLocale: state.hostLocale,
          hostExplicit: state.hostLocaleExplicit,
          contentLocale,
          systemLocale
        });
        if (next === state.lang) return false;
        state.lang = next;
        return true;
      }

      function applyHostLocale(raw, explicit = undefined) {
        let changed = false;
        if (typeof raw === 'string' && raw.trim()) {
          const norm = normalizeLocale(raw);
          if (norm && norm !== state.hostLocale) {
            state.hostLocale = norm;
            changed = true;
          }
        }
        if (typeof explicit === 'boolean' && explicit !== state.hostLocaleExplicit) {
          state.hostLocaleExplicit = explicit;
          changed = true;
        }
        const langChanged = recomputeUiLang();
        return langChanged || changed;
      }

      function applyStaticI18n(i18n) {
        if (typeof document === 'undefined') return;
        document.documentElement.lang = i18n.isZh ? 'zh-CN' : 'en';
        document.title = i18n.title;
        const setAria = (id, label) => {
          const el = document.getElementById(id);
          if (el && label) el.setAttribute('aria-label', label);
        };
        setAria('viewToggle', i18n.viewModeLabel);
        setAria('refreshBtn', i18n.refresh);
        setAria('refineBtn', state.refining ? i18n.refining : i18n.refine);
        setAria('copyMdQuickBtn', i18n.copyMd);
        setAria('foldAllBtn', state.foldAllChildren ? i18n.unfoldSub : i18n.foldSub);
        setAria('lensAllBtn', i18n.all);
        setAria('lensQaBtn', i18n.qa);
        setAria('lensConcBtn', i18n.conc);
        setAria('lensOpenBtn', i18n.open);
        setAria('clearFileFilterBtn', i18n.clearFileFilter);
        setAria('searchInput', i18n.search);
        setAria('rulerDensitySeg', i18n.densityLabel);
        setAria('rulerDensityIcon', i18n.densityTip);
        setAria('rulerDensityTrack', i18n.densityLabel);
        document.querySelectorAll('[data-set-density]').forEach((btn) => {
          const lvl = btn.getAttribute('data-set-density');
          if (lvl === '1') btn.setAttribute('aria-label', i18n.densityStop1);
          else if (lvl === '2') btn.setAttribute('aria-label', i18n.densityStop2);
          else if (lvl === '3') btn.setAttribute('aria-label', i18n.densityStop3);
        });
        const langBtn = document.getElementById('langToggleBtn');
        if (langBtn) {
          const tip = i18n.langSwitchTip(state.langPref);
          langBtn.textContent = i18n.langBtnLabel;
          langBtn.title = tip;
          langBtn.setAttribute('aria-label', tip);
          langBtn.classList.toggle('is-locked', state.langPref !== 'auto');
        }
      }

      const readWakeupMemory = new Map();
      function getWakeupStorageKey(convId) {
        return `outline-wakeup-read:${convId}`;
      }
      function loadReadWakeupMap(convId) {
        if (!convId) return new Map();
        if (readWakeupMemory.has(convId)) return readWakeupMemory.get(convId);
        const map = new Map();
        try {
          if (typeof localStorage !== 'undefined') {
            const raw = localStorage.getItem(getWakeupStorageKey(convId));
            if (raw) {
              const obj = JSON.parse(raw);
              if (obj && typeof obj === 'object') {
                for (const [k, v] of Object.entries(obj)) {
                  const ts = Number(v);
                  if (Number.isFinite(ts) && ts > 0) map.set(k, ts);
                }
              }
            }
          }
        } catch (_) {}
        readWakeupMemory.set(convId, map);
        return map;
      }
      function persistReadWakeupMap(convId, map) {
        if (!convId) return;
        readWakeupMemory.set(convId, map);
        try {
          if (typeof localStorage !== 'undefined') {
            const obj = {};
            for (const [k, v] of map.entries()) obj[k] = v;
            localStorage.setItem(getWakeupStorageKey(convId), JSON.stringify(obj));
          }
        } catch (_) {}
      }
      function wakeupKey(item) {
        const node = item.branchMeta ? item : computeDerivedIndexes(state.nodes).byId.get(item.id);
        const cid = node?.branchMeta?.conversationId;
        return cid ? `branch:${cid}` : item.id;
      }
      function isUnreadWakeup(nodeOrItem) {
        if (!nodeOrItem || !nodeOrItem.unreadWakeup) return false;
        const readAt = state.readWakeupMap.get(wakeupKey(nodeOrItem)) || 0;
        const wakeupAt = Number(nodeOrItem.wakeupAt) || 0;
        if (readAt <= 0) return true;
        return wakeupAt > 0 && wakeupAt > readAt;
      }
      function markWakeupRead(nodeId) {
        const node = state.nodes.find((n) => n.id === nodeId);
        if (!node || !node.unreadWakeup) return false;
        if (!isUnreadWakeup(node)) return false;
        const stamp = Number(node.wakeupAt) || Date.now();
        state.readWakeupMap.set(wakeupKey(node), stamp);
        persistReadWakeupMap(state.conversationId, state.readWakeupMap);
        return true;
      }

      function detectDefaultViewMode() {
        if (requestedView === 'auto' || requestedView === 'single') return 'board';
        if (requestedView === 'outline') return 'tree';
        try {
          const eng = window.__OUTLINE_BOARD_LAYOUT__;
          if (!eng || typeof eng.isHostFullscreenLike !== 'function') return 'tree';
          const isFull = eng.isHostFullscreenLike({
            outerWidth: window.outerWidth,
            outerHeight: window.outerHeight,
            innerWidth: window.innerWidth,
            innerHeight: window.innerHeight,
            screenWidth: window.screen && window.screen.width,
            screenAvailWidth: window.screen && window.screen.availWidth,
            screenHeight: window.screen && window.screen.height,
            screenAvailHeight: window.screen && window.screen.availHeight,
            fullscreenElement: Boolean(document.fullscreenElement),
            mediaFullscreen: Boolean(
              window.matchMedia && window.matchMedia('(display-mode: fullscreen)').matches
            )
          });
          return isFull ? 'board' : 'tree';
        } catch (_) {
          return 'tree';
        }
      }

      const dInit = createDensityState(1);
      const initialConvId = getCurrentConvId();

      let state = {
        lang: defaultLang,
        langPref: initialLangPref,
        hostLocale: initialHostLocale,
        hostLocaleExplicit: false,
        title: '',
        workspace: '',
        hostWorkspaceRoot: '',
        conversationId: initialConvId,
        updatedAt: 0,
        nodes: [],
        ruler: null,
        flow: null,
        board: null,
        lastLiveTurn: null,
        viewMode: IS_SIDEBAR_BOARD ? 'global' : detectDefaultViewMode(),
        userChoseViewMode: hasFixedView,
        drilledSessionId: '',
        pendingBranchSession: '',
        homeConversationId: '',
        compactions: [],
        contextUsage: null,
        branchFileConflicts: {},
        refined: false,
        hasUnrefinedTurns: false,
        swarmParent: null,
        resumeBanner: null,
        branchTrackerOpen: false,
        stats: { totalTurns: 0, topicsCount: 0, conclusionsCount: 0, staleCount: 0, openItemsCount: 0, branchesCount: 0 },
        lens: 'all',
        query: '',
        fileFilter: '',
        hoveredFile: '',
        hoveredNodeId: null,
        detail: dInit.detail,
        busy: false,
        refining: false,
        refineStartedAt: 0,
        refineProgress: null,
        menuNodeId: null,
        statusPickerNodeId: null,
        collapsedIds: dInit.collapsedIds,
        expandedMoreIds: dInit.expandedMoreIds,
        expandedEvidenceIds: dInit.expandedEvidenceIds,
        expandedRawIds: dInit.expandedRawIds,
        nodeDensityOverrides: dInit.nodeDensityOverrides,
        longTextExpandedIds: new Set(),
        readWakeupMap: loadReadWakeupMap(initialConvId),
        highlightedId: null,
        hasInitializedScroll: false,
        hasAppliedAdaptiveInit: false,
        userSelectedNode: false,
        _scrollRulerToEnd: false,
        _resetTreeScrollTop: false,
        foldAllChildren: false,
        visibleOrderIds: [],
        availableThreads: [],
        loadingThreads: false,
        showThreadPicker: false,
        updateInfo: null,
        dismissedUpdateInfo: null,
        dismissedUpdateVersion: '',
        updatePopoverOpen: false,
        updateChecking: false,
        updateCheckStatus: '',
        updateCheckedAt: 0,
        exportPopoverOpen: false,
        exportingFormat: '',
        editingTitle: false,
        globalCustomTitle: '',
        globalScope: IS_SIDEBAR_BOARD ? 'all' : 'workspace',
        globalTimeWindow: 'today',
        globalFilter: 'all',
        globalIncludeChores: false,
        userChoseGlobalScope: false,
        autoExpandedGlobalScope: false,
        railOpen: IS_SIDEBAR_BOARD,
        globalBoard: null,
        globalMarkdown: '',
        globalLoading: false,
        globalSynthesizing: false,
        globalSynthStartedAt: 0,
        globalSynthTimer: null,
        globalPartialSync: false,
        globalHasSynthesis: false,
        globalCanSynthesize: false,
        globalHost: ''
      };

      function getLatestCompactionTurn() {
        let max = 0;
        for (const cp of state.compactions || []) {
          const t = Number(cp && cp.afterTurn) || 0;
          if (t > max) max = t;
        }
        return max;
      }
      function isNodeCompacted(node) {
        const latest = getLatestCompactionTurn();
        return Boolean(node && !node.isTopicGroup && latest > 0 && Number(node.turn) > 0 && Number(node.turn) <= latest);
      }
      function isTopicFullyCompacted(node, indexes) {
        if (!node || !node.isTopicGroup) return false;
        const latest = getLatestCompactionTurn();
        if (latest <= 0) return false;
        const kids = (indexes.childrenMap.get(node.id) || []).filter((k) => k && !isBranchNode(k));
        return kids.length > 0 && kids.every((k) => isNodeCompacted(k));
      }
      function isBranchNode(node) {
        return Boolean(node && (node.kind === 'subagent' || node.kind === 'swarm'));
      }
      function isCodexHostWithPicker() {
        return Boolean(window.sidecar && typeof window.sidecar.listThreads === 'function');
      }

      function formatRelTime(tsMs, lang) {
        return createI18n(lang || state.lang).formatRelTime(tsMs);
      }

      function formatDurationShort(startMs) {
        const ms = Number(startMs) || 0;
        if (ms <= 0) return '';
        const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
        if (diffSec < 60) return `${diffSec}s`;
        const min = Math.floor(diffSec / 60);
        if (min < 60) return `${min}m`;
        const hr = Math.floor(min / 60);
        return `${hr}h${min % 60 ? `${min % 60}m` : ''}`;
      }

      function formatTimeGap(prevMs, curMs) {
        return createI18n(state.lang).formatTimeGap(prevMs, curMs);
      }

      function getNodeTimeRange(node, indexes) {
        if (!node) return { startMs: 0, endMs: 0 };
        const ts = Number(node.createdAt || node.updatedAt || 0);
        if (ts > 0) return { startMs: ts, endMs: ts };
        const kids = indexes.childrenMap.get(node.id) || [];
        let startMs = 0;
        let endMs = 0;
        for (const k of kids) {
          if (isBranchNode(k)) continue;
          const kt = Number(k.createdAt || k.updatedAt || 0);
          if (kt > 0) {
            if (!startMs || kt < startMs) startMs = kt;
            if (!endMs || kt > endMs) endMs = kt;
          }
        }
        return { startMs, endMs };
      }

      const CLIENT_CACHE_PREFIX = 'ol-pane-cache:';
      const CLIENT_CACHE_MAX = 20;
      const CLIENT_CACHE_MAX_BYTES = 160 * 1024;
      const {
        pruneClientOutlineStorage,
        readClientOutlineCache,
        writeClientOutlineCache
      } = createClientOutlineCache({
        prefix: CLIENT_CACHE_PREFIX,
        maxEntries: CLIENT_CACHE_MAX,
        maxBytes: CLIENT_CACHE_MAX_BYTES
      });
      const {
        openFileInHost,
        openConversationInHost,
        quoteTextToComposer
      } = createHostActions({
        getWorkspaceRoot: () => state.workspace || state.hostWorkspaceRoot || '',
        getConversationId: () => state.conversationId || '',
        getI18n: t,
        getConversationTitle: () => state.title || '',
        showToast,
        basename
      });
      const globalBoardCache = new Map();
      let panelIntersecting = typeof IntersectionObserver !== 'function';
      const panelVisible = () => panelIntersecting && document.visibilityState === 'visible';
      const boardAutoRefine = window.__OUTLINE_BOARD_AUTO_REFINE__.createBoardAutoRefineController({
        storage: typeof localStorage !== 'undefined' ? localStorage : null
      });
      const livePanel = window.__OUTLINE_LIVE_PANEL__.createLivePanel({
        visible: panelVisible,
        busy: () => state.busy || state.refining,
        refine: (auto) => {
          if (state.conversationId && auto && Number.isInteger(auto.turn)) {
            boardAutoRefine.markSingleBoardAttempted(state.conversationId, auto.turn);
          }
          return handleRefineClick(false, auto);
        },
        control: (conversationId, auto, cancel) => {
          void apiFetch('/api/action', {
            method: 'POST', keepalive: cancel, headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'auto_refine_control', conversationId, auto, cancel })
          }).catch(() => {});
        }
      });
      let pendingGlobalAutoRefineOnEntry = false;
      let wasHiddenInGlobalBoard = false;

      function observeLiveAndBoardAutoRefine(convId, liveTurn) {
        if (!convId || !liveTurn) return;
        const decision = boardAutoRefine.evaluateSingleBoard({
          sessionId: convId,
          viewMode: state.viewMode,
          visible: panelVisible(),
          refining: state.refining,
          liveTurn
        });
        livePanel.observe(convId, liveTurn, decision.shouldRefine ? { allowExisting: true } : undefined);
      }

      function getGlobalCacheKey() {
        return `${state.userChoseGlobalScope ? 1 : 0}:${state.globalScope}:${state.globalTimeWindow}:${state.globalFilter}:${state.globalIncludeChores ? 1 : 0}:${state.lang}:${state.conversationId || ''}:${state.workspace || state.hostWorkspaceRoot || ''}`;
      }

      // Invariant: state.nodes is always replaced as a fresh array reference on updates, never mutated in place.
      const derivedIndexCache = { nodesRef: null, conflictsRef: null, result: null };
      let staticIconsInitialized = false;
      let lastFoldIconState = null;

      function computeDerivedIndexes(nodes) {
        if (
          derivedIndexCache.result &&
          derivedIndexCache.nodesRef === nodes &&
          derivedIndexCache.conflictsRef === state.branchFileConflicts
        ) {
          return derivedIndexCache.result;
        }
        const densityIdx = buildDensityIndexes(nodes, getEffectiveStatus);
        const fileToNodes = new Map();
        const staleCauseMap = new Map();
        let nonGroupCount = 0;
        let qaCount = 0;
        let concCount = 0;
        let openOrStaleCount = 0;

        const openCtx = computeActiveOpenCtx(nodes);
        const hasActiveOpenItems = (n) => isOpenItemsActiveLocal(n, openCtx);

        for (const n of nodes) {
          if (!n || n.isTopicGroup) continue;
          nonGroupCount += 1;
          if (isQuestionNode(n)) qaCount += 1;
          if (isKeyConclusionNode(n)) concCount += 1;
          const effSt = getEffectiveStatus(n);
          if (
            n.isStale ||
            (n.isStatusManual
              ? isOpenStatus(effSt)
              : isOpenStatus(effSt) || hasActiveOpenItems(n))
          ) {
            openOrStaleCount += 1;
          }
          for (const f of n.touchedFiles || []) {
            if (!fileToNodes.has(f)) fileToNodes.set(f, []);
            fileToNodes.get(f).push(n);
          }
        }
        if (nonGroupCount === 0 && nodes.length > 0) {
          for (const n of nodes) {
            if (!n) continue;
            if (isQuestionNode(n)) qaCount += 1;
            if (isKeyConclusionNode(n)) concCount += 1;
            const effSt = getEffectiveStatus(n);
            if (
              n.isStale ||
              (n.isStatusManual
                ? isOpenStatus(effSt)
                : isOpenStatus(effSt) || hasActiveOpenItems(n))
            ) {
              openOrStaleCount += 1;
            }
          }
        }

        for (const n of nodes) {
          if (!n || !n.isStale) continue;
          for (const sf of n.staleFiles || []) {
            const owners = fileToNodes.get(sf) || [];
            let cause = null;
            for (const o of owners) {
              if (o.id === n.id) continue;
              if ((Number(o.turn) || 0) > (Number(n.turn) || 0)) {
                if (!cause || (Number(o.turn) || 0) < (Number(cause.turn) || 0)) {
                  cause = { nodeId: o.id, turn: o.turn };
                }
              }
            }
            if (cause) staleCauseMap.set(`${n.id}::${sf}`, cause);
          }
        }

        const branchFileConflicts =
          typeof normalizeBranchFileConflictsMap === 'function'
            ? normalizeBranchFileConflictsMap(state.branchFileConflicts)
            : new Map();

        const counts = {
          countableCount: nonGroupCount > 0 ? nonGroupCount : nodes.length,
          qaCount,
          concCount,
          openOrStaleCount
        };
        const result = { ...densityIdx, fileToNodes, staleCauseMap, branchFileConflicts, counts };
        derivedIndexCache.nodesRef = nodes;
        derivedIndexCache.conflictsRef = state.branchFileConflicts;
        derivedIndexCache.result = result;
        return result;
      }

      function applyBoundConversationId(nextConvId, initialPayload, opts = {}) {
        const cleanId = String(nextConvId || '').trim();
        if (!cleanId) return;
        const preserveGlobalBoard = Boolean(opts && opts.preserveGlobalBoard);
        const nextViewMode = opts.nextViewMode || (state.globalScope === 'split' && state.viewMode === 'global' ? 'global' : '');
        const changed = cleanId !== state.conversationId;
        state.conversationId = cleanId;
        state.showThreadPicker = false;
        if (changed) {
          livePanel.stop();
          if (!IS_SIDEBAR_BOARD && !preserveGlobalBoard) {
            state.globalBoard = null;
            state.globalMarkdown = '';
            state.globalHasSynthesis = false;
            state.globalCanSynthesize = false;
          }
          if (!preserveGlobalBoard) {
            state.railOpen = IS_SIDEBAR_BOARD;
          }
          state.title = '';
          state.workspace = '';
          state.updatedAt = 0;
          state.nodes = [];
          state.ruler = null;
          state.flow = null;
          state.board = null;
          state.lastLiveTurn = null;
          state.viewMode = IS_SIDEBAR_BOARD
            ? (state.drilledSessionId === cleanId ? 'board' : 'global')
            : (nextViewMode || detectDefaultViewMode());
          state.userChoseViewMode = hasFixedView || Boolean(nextViewMode);
          stopRefineMonitors();
          state.refining = false;
          state.refineStartedAt = 0;
          state.refineProgress = null;
          state.compactions = [];
          state.contextUsage = null;
          state.branchFileConflicts = {};
          state.refined = false;
          state.hasUnrefinedTurns = false;
          state.swarmParent = null;
          state.resumeBanner = null;
          state.branchTrackerOpen = false;
          state.detail = 1;
          state.fileFilter = '';
          state.hoveredFile = '';
          state.hoveredNodeId = null;
          state.collapsedIds.clear();
          state.expandedMoreIds.clear();
          state.expandedEvidenceIds.clear();
          state.expandedRawIds.clear();
          state.nodeDensityOverrides.clear();
          state.longTextExpandedIds.clear();
          state.readWakeupMap = loadReadWakeupMap(cleanId);
          state.highlightedId = null;
          state.hasInitializedScroll = false;
          state.hasAppliedAdaptiveInit = false;
          state.userSelectedNode = false;
          state.menuNodeId = null;
          state.statusPickerNodeId = null;
        }
        if (IS_SIDEBAR_BOARD && state.viewMode === 'global') {
          state.drilledSessionId = '';
          stopLivePoll();
          render();
          if (panelVisible()) void enterGlobalView({ triggerAutoRefine: true });
          else wasHiddenInGlobalBoard = true;
          return;
        }
        if (changed && state.viewMode === 'global' && !preserveGlobalBoard) {
          state.railOpen = true;
          void enterGlobalView();
        }
        loadBoundOutline(initialPayload);
      }

      function loadBoundOutline(initialPayload) {
        // MCP hosts replay the original tool result on reopen, even after more turns have finished.
        const cached = initialPayload && Array.isArray(initialPayload.nodes)
          ? initialPayload
          : readClientOutlineCache(state.conversationId);
        if (cached) ingestPayload(cached, { fromCache: true });
        void fetchOutline(Boolean(cached));
        startLivePoll();
      }

      async function loadAvailableThreads() {
        if (!isCodexHostWithPicker()) return;
        state.loadingThreads = true;
        render();
        try {
          const list = await window.sidecar.listThreads();
          state.availableThreads = Array.isArray(list) ? list : [];
        } catch (err) {
          showToast((err && err.message) || t().failed);
        } finally {
          state.loadingThreads = false;
          render();
        }
      }

      let pendingHostBindView = null;
      function applyPendingBindView() {
        const req = pendingHostBindView;
        if (!req) return false;
        if (req.view !== 'global' && !state.conversationId) return false;
        pendingHostBindView = null;
        if (req.view === 'global') {
          let scopeChanged = false;
          if (req.scope === 'all' || req.scope === 'workspace') {
            scopeChanged = state.globalScope !== req.scope;
            state.globalScope = req.scope;
            state.userChoseGlobalScope = true;
          }
          if (state.viewMode === 'global' && !state.drilledSessionId && scopeChanged) {
            pendingGlobalAutoRefineOnEntry = false;
            applyGlobalSnapshot({});
            render();
            void fetchGlobalOutline();
          } else {
            setViewMode('global');
          }
        } else if (req.view === 'board') {
          setViewMode('board');
        } else if (req.view === 'outline') {
          setViewMode('tree');
        }
        return true;
      }
      window.addEventListener('outline-host-bind', (e) => {
        const detail = (e && e.detail) || {};
        if (detail.view === 'board' || detail.view === 'global' || detail.view === 'outline') {
          pendingHostBindView = { view: detail.view, scope: detail.scope || '' };
        }
        applyHostLocale(detail.locale, detail.localeExplicit);
        if (detail.initialPayload) {
          applyHostLocale(detail.initialPayload.hostLocale, detail.initialPayload.hostLocaleExplicit);
        }
        if (Array.isArray(detail.threads)) {
          state.availableThreads = detail.threads;
        }
        if (Object.prototype.hasOwnProperty.call(detail, 'updateInfo') || Object.prototype.hasOwnProperty.call(detail, 'dismissedUpdate')) {
          syncUpdateStateFromResponse(detail);
        }
        const nextId = typeof detail.conversationId === 'string' ? detail.conversationId.trim() : '';
        if (nextId && (nextId !== state.conversationId || (detail.initialPayload && Array.isArray(detail.initialPayload.nodes)))) {
          applyBoundConversationId(nextId, detail.initialPayload);
          applyPendingBindView();
          return;
        }
        if (applyPendingBindView()) {
          return;
        }
        if (!state.conversationId && isCodexHostWithPicker() && !Array.isArray(detail.threads)) {
          void loadAvailableThreads();
          return;
        }
        render();
      });

      function handleQuoteZipper(cp) {
        const i18n = t();
        if (!cp) return;
        const q = cp.quote || {};
        const text = state.lang === 'zh' ? (q.zh || q.en || '') : (q.en || q.zh || '');
        if (!text) {
          showToast(i18n.toastZipperEmpty);
          return;
        }
        quoteTextToComposer(text, `compaction-${cp.id}`, `Compaction #${cp.index}`);
        showToast(i18n.toastZipperQuoted);
      }

      function handleSetDensity(level) {
        if (!state.conversationId) return;
        clearPendingTitleClick();
        const indexes = computeDerivedIndexes(state.nodes);
        const res = applyGlobalDensityChange(level, state.nodes, state, indexes, getEffectiveStatus);
        if (res.shouldResetScrollTop) state._resetTreeScrollTop = true;
        render();
        const i18n = t();
        showToast(level === 1 ? i18n.detail1 : level === 2 ? i18n.detail2 : i18n.detail3);
      }

      const thoughtBoard = typeof createThoughtBoard === 'function'
        ? createThoughtBoard({
            stageEl: document.getElementById('boardStage'),
            movableRail: true,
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
            ICON_CHEVRON_DOWN: CHEVRON_DOWN,
            ICON_CHEVRON_RIGHT: CHEVRON_RIGHT,
            ICON_CHEVRON_LEFT,
            ICON_CHEVRON_UP,
            ICON_OVERVIEW_EXPAND,
            ICON_EDIT,
            ICON_EXPORT,
            ICON_SOUND_ON,
            ICON_SOUND_OFF,
            onDrillSession: enterDrilledSession,
            onExitDrill: () => exitDrilledSession(),
            onRenameBlock: (info) => { void handleRenameBlock(info); },
            onOpenExport: () => {
              state.exportPopoverOpen = true;
              state.updatePopoverOpen = false;
              render();
            },
            getBranchNode: (card) => {
              if (!card?.isBranch || state.viewMode !== 'board') return null;
              const node = computeDerivedIndexes(state.nodes).byId.get(card.id);
              return isBranchNode(node) && node.branchMeta?.conversationId === card.branchMeta?.conversationId ? node : null;
            },
            isUnreadWakeup,
            markWakeupRead,
            onQuoteNode: (nodeId) => {
              const i18n = t();
              if (state.viewMode === 'global' && state.globalBoard && Array.isArray(state.globalBoard.cards)) {
                const gc = state.globalBoard.cards.find((c) => c.id === nodeId);
                if (!gc) return;
                const prefix = gc.sourceSessionTitle ? `[${gc.sourceSessionTitle}] ` : '';
                const text = `${prefix}${gc.turn > 0 ? `#${gc.turn} ` : ''}${gc.title || ''}${gc.conclusion ? ` — ${gc.conclusion}` : ''}`;
                quoteTextToComposer(text, `global-${gc.sourceSessionId || 'session'}-${gc.turn || 0}`, gc.title || text);
                showToast(i18n.toastQuoted);
                return;
              }
              const node = state.nodes.find((n) => n.id === nodeId);
              if (!node) return;
              const detailLabel = node.why ? t().boardWhyShort : '';
              quoteToComposer(node, detailLabel, node.why || '');
              showToast(i18n.toastQuoted);
            },
            onRevealInTree: (nodeId) => {
              setViewMode('tree', { skipRender: true });
              jumpToNode(nodeId);
            },
            onDoubleClickNode: (nodeId) => {
              setViewMode('tree', { skipRender: true });
              handleTitleRowDoubleClick(nodeId);
            },
            onOpenFile: (relPath) => openFileInHost(relPath),
            onOpenConversation: (convId) => openConversationInHost(convId),
            onCopyMermaid: (mermaidText) => {
              copyFallback(mermaidText);
              showToast(t().toastMermaidCopied);
            },
            onCopyHandoff: (md) => {
              if (!md) return;
              copyFallback(md);
              showToast(t().toastStageCopied);
            },
            onCopyOutcome: (md) => {
              if (!md) return;
              copyFallback(md);
              showToast(t().toastOutcomeCopied);
            }
          })
        : null;

      const rail = document.getElementById('sessionRail');
      let lastRailHtml = '';
      function renderSessionRail() {
        const board = state.globalBoard;
        const visible = board?.blocks || [];
        const blocks = board?.splitMemberIds && state.globalFilter !== 'attention'
          ? board.splitMemberIds.map(sourceSessionId => visible.find(b => b.sourceSessionId === sourceSessionId) || { sourceSessionId })
          : visible;
        rail.hidden = !state.railOpen || !blocks.length;
        if (rail.hidden) {
          if (lastRailHtml) rail.innerHTML = lastRailHtml = '';
          return;
        }
        const label = state.globalScope === 'split' ? t().globalScopeSplit : t().boardGlobalRoot;
        rail.setAttribute('aria-label', label);
        const html = renderSessionRailHtml({
          blocks, label,
          conversationId: state.globalBoard?.splitFocusId || state.conversationId,
          isSidebarBoard: IS_SIDEBAR_BOARD,
          i18n: t(),
          escapeHtml
        });
        if (lastRailHtml !== html) rail.innerHTML = lastRailHtml = html;
      }
      rail.addEventListener('click', (event) => {
        const button = event.target.closest('button');
        if (!button) return;
        const id = button.dataset.block;
        if (!id) {
          state.railOpen = false;
          renderSessionRail();
          return;
        }
        if (state.drilledSessionId) exitDrilledSession();
        else if (state.viewMode !== 'global') setViewMode('global');
        requestAnimationFrame(() => thoughtBoard?.focusBlock(id, { expand: true, pulse: true }));
      });

      function enterGlobalView({ triggerAutoRefine = true } = {}) {
        if (triggerAutoRefine) pendingGlobalAutoRefineOnEntry = true;
        return fetchGlobalOutline(false);
      }

      function maybeAutoRefineGlobalEntry() {
        if (state.viewMode !== 'global' || !panelVisible()) return false;
        const totalSessions =
          (state.globalBoard && state.globalBoard.globalStats && state.globalBoard.globalStats.totalSessions) || 0;
        const canSynthesize = Boolean(state.globalCanSynthesize) && totalSessions >= 2;
        const decision = boardAutoRefine.consumeGlobalEntryAutoRefine({
          canSynthesize,
          isSynthesizing: state.globalSynthesizing
        });
        if (!decision.shouldRefine) {
          if (state.globalScope === 'split' && !state.globalHasSynthesis && canSynthesize &&
              (decision.reason === 'cooldown' || state.globalSynthesizing)) pendingGlobalAutoRefineOnEntry = true;
          return false;
        }
        void handleGlobalSynthesize({ auto: true });
        return true;
      }

      function applyGlobalSnapshot(value) {
        state.globalBoard = value.board || null;
        state.globalMarkdown = value.markdown || '';
        state.globalPartialSync = Boolean(value.partialSync);
        state.globalHasSynthesis = Boolean(value.hasSynthesis);
        state.globalCanSynthesize = Boolean(value.canSynthesize ?? value.host);
        state.globalCustomTitle = value.customBoardTitle || '';
        state.globalHost = value.host || '';
      }

      function clearSplitBoard() {
        globalBoardCache.delete(getGlobalCacheKey());
        applyGlobalSnapshot({ board: { boardKind: 'global', splitUnavailable: true, blocks: [], cards: [] } });
      }

      async function fetchGlobalOutline(quiet = false) {
        if (state.globalLoading) return;
        let gKey = getGlobalCacheKey();
        const cachedSnap = globalBoardCache.get(gKey);
        if (!quiet && cachedSnap?.board && state.globalScope !== 'split') {
          applyGlobalSnapshot(cachedSnap);
          if (state.viewMode === 'global') render();
        }
        const restoredSig = cachedSnap?.board === state.globalBoard && cachedSnap?.globalSig;
        state.globalLoading = true;
        let didAutoExpand = false;
        let fetchOk = false;
        if (!quiet) renderGlobalFilterBar();
        try {
          const qs = new URLSearchParams({
            scope: state.globalScope,
            timeWindow: state.globalTimeWindow,
            filter: state.globalFilter,
            lang: state.lang
          });
          if (!state.userChoseGlobalScope && state.globalScope !== 'split') qs.set('preferSplit', '1');
          if (IS_SIDEBAR_BOARD) qs.set('surface', 'sidebar-board');
          if (state.globalIncludeChores) qs.set('includeChores', '1');
          const binding = state.drilledSessionId && state.globalScope === 'split'
            ? state.homeConversationId : state.conversationId;
          if (binding) qs.set('conversationId', binding);
          const ws = state.workspace || state.hostWorkspaceRoot || '';
          if (ws) qs.set('workspace', ws);
          if (restoredSig) qs.set('sinceSig', restoredSig);
          const res = await apiFetch(`/api/global-outline?${qs.toString()}`);
          const data = await res.json();
          if (gKey !== getGlobalCacheKey()) return;
          if (data && data.ok && data.unchanged) {
            fetchOk = true;
            return;
          }
          if (data && data.ok && data.value) {
            fetchOk = true;
            const val = data.value;
            if (val.board?.splitFocusId) {
              const previousCount = state.globalBoard?.globalStats?.totalSessions || 0;
              if (val.board.scopeKey !== state.globalBoard?.scopeKey || state.globalPartialSync ||
                  (previousCount < 2 && val.board.globalStats?.totalSessions >= 2)) {
                pendingGlobalAutoRefineOnEntry = true;
              }
              state.globalScope = 'split';
              gKey = getGlobalCacheKey();
            }
            const totalSess = (val.board && val.board.globalStats && val.board.globalStats.totalSessions) || 0;
            if (
              !state.userChoseGlobalScope &&
              !state.autoExpandedGlobalScope &&
              state.globalScope === 'workspace' &&
              state.viewMode === 'global' &&
              totalSess < 3
            ) {
              state.autoExpandedGlobalScope = true;
              state.globalScope = 'all';
              state.globalLoading = false;
              didAutoExpand = true;
              showToast(t().globalAutoExpandedAll);
              void fetchGlobalOutline();
              return;
            }
            applyGlobalSnapshot(val);
            lruMapSet(globalBoardCache, gKey, val, 8);
          } else if (state.globalScope === 'split' || data?.splitUnavailable) {
            state.globalScope = 'split';
            gKey = getGlobalCacheKey();
            clearSplitBoard();
          }
        } catch (err) {
          if (gKey === getGlobalCacheKey() && state.globalScope === 'split') clearSplitBoard();
          if (!quiet) showToast((err && err.message) || t().failed);
        } finally {
          state.globalLoading = false;
          if (didAutoExpand) return;
          if (gKey !== getGlobalCacheKey() && state.viewMode === 'global') {
            void fetchGlobalOutline();
            return;
          }
          if (state.drilledSessionId && state.globalScope === 'split' && gKey === getGlobalCacheKey() &&
              (state.globalBoard?.splitUnavailable || (state.globalBoard?.splitMemberIds &&
                !state.globalBoard.splitMemberIds.includes(state.drilledSessionId)))) {
            exitDrilledSession();
            return;
          }
          if (pendingGlobalAutoRefineOnEntry && gKey === getGlobalCacheKey()) {
            if (!fetchOk || state.viewMode !== 'global') {
              pendingGlobalAutoRefineOnEntry = false;
            } else if (panelVisible()) {
              pendingGlobalAutoRefineOnEntry = false;
              maybeAutoRefineGlobalEntry();
            }
          }
          if (state.viewMode === 'global') render();
          else renderSessionRail();
        }
      }

      async function handleGlobalSynthesize({ auto = false } = {}) {
        if (state.globalSynthesizing || !state.globalCanSynthesize) return;
        if (!auto) boardAutoRefine.recordGlobalRefine();
        state.globalSynthesizing = true;
        state.globalSynthStartedAt = Date.now();
        if (state.globalSynthTimer) clearInterval(state.globalSynthTimer);
        state.globalSynthTimer = setInterval(() => {
          const tEl = document.querySelector('#refineProgressBar [data-refine-elapsed="1"]');
          if (tEl && state.globalSynthStartedAt) {
            tEl.textContent = `${Math.max(0, (Date.now() - state.globalSynthStartedAt) / 1000).toFixed(1)}s`;
          }
        }, 1000);
        render();
        try {
          const gKey = getGlobalCacheKey();
          const res = await apiFetch('/api/global-action', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'synthesize',
              ...(auto ? { auto: true } : {}),
              conversationId: state.conversationId || '',
              workspace: state.workspace || state.hostWorkspaceRoot || '',
              scope: state.globalScope,
              ...(IS_SIDEBAR_BOARD ? { surface: 'sidebar-board' } : {}),
              ...(state.globalScope === 'split' ? { scopeKey: state.globalBoard?.scopeKey } : {}),
              timeWindow: state.globalTimeWindow,
              filter: state.globalFilter,
              includeChores: state.globalIncludeChores,
              lang: state.lang
            })
          });
          const data = await res.json();
          if (gKey !== getGlobalCacheKey()) return;
          if (data && data.ok && data.value) {
            globalBoardCache.clear();
            if (state.globalScope !== 'split') {
              applyGlobalSnapshot(data.value);
              lruMapSet(globalBoardCache, gKey, data.value, 8);
            }
            if (!auto) showToast(t().globalSynthesized);
          } else if (!auto || panelVisible()) {
            showToast((data && data.error) || t().failed);
          }
        } catch (err) {
          if (!auto || panelVisible()) showToast((err && err.message) || t().failed);
        } finally {
          if (state.globalSynthTimer) {
            clearInterval(state.globalSynthTimer);
            state.globalSynthTimer = null;
          }
          state.globalSynthesizing = false;
          state.globalSynthStartedAt = 0;
          if (state.globalScope === 'split' && state.viewMode === 'global') void fetchGlobalOutline(true);
          if (state.viewMode === 'global') render();
        }
      }

      function enterDrilledSession(sessionId, focusBranch = false) {
        const cleanId = String(sessionId || '').trim();
        if (!cleanId) return;
        if (!IS_SIDEBAR_BOARD && !state.drilledSessionId) {
          state.homeConversationId = state.conversationId || '';
        }
        state.drilledSessionId = cleanId;
        state.pendingBranchSession = focusBranch ? cleanId : '';
        state.viewMode = 'board';
        state.userChoseViewMode = true;
        if (cleanId !== state.conversationId) {
          applyBoundConversationId(cleanId, null, { preserveGlobalBoard: true, nextViewMode: 'board' });
        } else {
          render();
        }
        if (thoughtBoard && !focusBranch) {
          requestAnimationFrame(() => thoughtBoard.fitView({ resetFocus: true }));
        }
      }

      function exitDrilledSession() {
        state.pendingBranchSession = '';
        if (!IS_SIDEBAR_BOARD) {
          const homeId = state.homeConversationId || '';
          state.drilledSessionId = '';
          state.homeConversationId = '';
          state.viewMode = 'global';
          state.userChoseViewMode = true;
          if (homeId && homeId !== state.conversationId) {
            applyBoundConversationId(homeId, null, { preserveGlobalBoard: true, nextViewMode: 'global' });
          } else {
            render();
          }
          void fetchGlobalOutline(true);
          if (thoughtBoard) {
            requestAnimationFrame(() => thoughtBoard.fitView({ resetFocus: true }));
          }
          return;
        }
        livePanel.stop();
        stopLivePoll();
        stopRefineMonitors();
        state.drilledSessionId = '';
        state.conversationId = '';
        state.title = '';
        state.nodes = [];
        state.board = null;
        state.ruler = null;
        state.flow = null;
        state.lastLiveTurn = null;
        state.refining = false;
        state.refineProgress = null;
        state.viewMode = 'global';
        state.userChoseViewMode = true;
        if (!state.globalBoard && state.globalScope !== 'split') {
          const cached = globalBoardCache.get(getGlobalCacheKey());
          if (cached?.board) applyGlobalSnapshot(cached);
        }
        render();
        void fetchGlobalOutline();
        if (thoughtBoard) {
          requestAnimationFrame(() => thoughtBoard.fitView({ resetFocus: true }));
        }
      }

      function renderGlobalFilterBar() {
        const el = document.getElementById('globalFilterBar');
        if (!el) return;
        const out = renderGlobalFilterBarHtml({
          state,
          isSidebarBoard: IS_SIDEBAR_BOARD,
          i18n: t(),
          icons: { ICON_EXTERNAL, ICON_TARGET, ICON_REFINE, ICON_COPY },
          escapeHtml
        });
        if (!out.visible) {
          el.style.display = 'none';
          return;
        }
        el.style.display = 'flex';
        el.innerHTML = out.html;
      }

      function setViewMode(nextMode, { skipRender = false, userAction = true, autoRefineOnEntry = true } = {}) {
        const mode = nextMode === 'global' ? 'global' : nextMode === 'board' ? 'board' : 'tree';
        if (state.drilledSessionId && userAction) {
          if (mode === 'global') {
            exitDrilledSession();
            return;
          }
          if (!IS_SIDEBAR_BOARD) {
            const homeId = state.homeConversationId || '';
            state.drilledSessionId = '';
            state.homeConversationId = '';
            if (homeId && homeId !== state.conversationId) {
              applyBoundConversationId(homeId, null, { preserveGlobalBoard: true, nextViewMode: mode });
              return;
            }
          }
        }
        const prevMode = state.viewMode;
        if (userAction) state.userChoseViewMode = true;
        if (mode === 'global') {
          state.railOpen = true;
          renderSessionRail();
        }
        if (mode === state.viewMode && !skipRender) return;
        state.viewMode = mode;
        state.menuNodeId = null;
        state.statusPickerNodeId = null;
        if (mode === 'board' || mode === 'global') {
          attentionRuler.closeZipperPopover();
        } else {
          state.exportPopoverOpen = false;
        }
        state.editingTitle = false;
        if (mode === 'global') {
          void enterGlobalView({ triggerAutoRefine: Boolean(autoRefineOnEntry && (prevMode !== 'global' || skipRender)) });
        } else {
          pendingGlobalAutoRefineOnEntry = false;
          if (mode === 'board' && state.conversationId && state.lastLiveTurn) {
            observeLiveAndBoardAutoRefine(state.conversationId, state.lastLiveTurn);
          }
        }
        if (prevMode === 'board' && mode !== 'board') {
          livePanel.cancelPending();
        }
        if (!skipRender) render();
        if ((mode === 'board' || mode === 'global') && thoughtBoard && !skipRender) {
          requestAnimationFrame(() => thoughtBoard.fitView());
        }
      }

      const attentionRuler = createAttentionRuler({
        trackEl: document.getElementById('sparkTrack'),
        metaEl: document.getElementById('rulerMeta'),
        railEl: document.getElementById('viewportRail'),
        scrubEl: document.getElementById('scrubPreview'),
        zipperPopoverEl: document.getElementById('zipperPopover'),
        ctxMeterEl: document.getElementById('ctxMeter'),
        ctxBarEl: document.getElementById('ctxBar'),
        ctxBarFillEl: document.getElementById('ctxBarFill'),
        ctxPctEl: document.getElementById('ctxPct'),
        densitySegEl: document.getElementById('rulerDensitySeg'),
        densityIconEl: document.getElementById('rulerDensityIcon'),
        scrollerEl: document.getElementById('treeContainer'),
        getStatusMeta,
        renderStatusSvg,
        isOpenStatus,
        formatTurn,
        escapeHtml,
        ICON_DENSITY_1,
        ICON_DENSITY_2,
        ICON_DENSITY_3,
        ICON_ZIPPER,
        ICON_QUOTE,
        ICON_PIN_FILLED,
        ZIPPER_RULER_SVG,
        isUnreadWakeup,
        onSetDensity: handleSetDensity,
        onQuoteZipper: handleQuoteZipper,
        onSelectNode: (id) => {
          const node = state.nodes.find((n) => n.id === id);
          if (!node) return;
          markWakeupRead(id);
          expandNodeFromRuler(node);
          const latestId = getLatestNodeId({ ruler: state.ruler, nodes: state.nodes });
          state.highlightedId = id;
          state.userSelectedNode = Boolean(latestId && id !== latestId);
          render();
          const dom = document.querySelector(`[data-node-id="${id}"]`);
          if (dom && dom.scrollIntoView) dom.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          attentionRuler.scrollActiveIntoView(id);
          showToast(node.isTopicGroup ? node.title : `${formatTurn(node.turn)} ${node.title}`);
        }
      });
      attentionRuler.bindEvents();

      function t() { return buildAppI18n(state.lang); }
      function formatTurn(n) { return `#${n}`; }
      function stickyNode(node) { return Boolean(node && (node.pinned || (node.importance || 0) > 0)); }
      function isQuestionNode(node) { return Boolean(node && !node.isTopicGroup && String(node.question || '').trim()); }
      function isKeyConclusionNode(node) {
        if (!node || node.isTopicGroup) return false;
        if (node.pinned || (Number(node.importance) || 0) > 0) return true;
        if (Array.isArray(node.decisionChoices) && node.decisionChoices.length > 0) return true;
        const sk = String(node.stepKind || '').trim().toLowerCase();
        if (sk === 'decision' || sk === 'pivot' || sk === 'finding') return true;
        if (typeof node.why === 'string' && node.why.trim()) return true;
        return Boolean(node.conclusion && node.verifiedByCommand);
      }
      function isSurfacedNode(node) { return stickyNode(node) || isQuestionNode(node); }
      function basename(p) { return String(p || '').split(/[\\/]/).pop() || String(p || ''); }

      function getCmdCounts(node) {
        let ok = 0;
        let bad = 0;
        for (const c of (node && node.commands) || []) {
          if (c && c.isOk) ok += 1;
          else bad += 1;
        }
        return { ok, bad, total: ok + bad };
      }

      function getBranchSummary(kids) {
        const brs = (kids || []).filter(isBranchNode);
        if (!brs.length) return '';
        const counts = branchCounts(brs);
        const other = kids.length - brs.length;
        return [other ? `+${other}` : '', `↳ ${brs.length}`, counts.blocked && `${counts.blocked}!`,
          counts.running && `${counts.running}▶`, counts.unread && `${counts.unread}●`].filter(Boolean).join(' ');
      }

      function rankBranches(branches) {
        const entries = branches.map(node => {
          const status = getEffectiveStatus(node);
          const unread = isUnreadWakeup(node);
          const priority = status === 'NEEDOK' || status === 'ERRORED' ? 0 : unread ? 1 : status === 'DOING' ? 2 : 3;
          return { node, status, unread, priority };
        });
        entries.sort((a, b) => a.priority - b.priority || b.node.turn - a.node.turn);
        return entries;
      }

      function branchCounts(branches) {
        const stats = window.__OUTLINE_BOARD_LAYOUT__.summarizeBranches(branches, getEffectiveStatus);
        return { count: stats.count, running: stats.activeCount, blocked: stats.errorCount, done: stats.doneCount, unread: branches.filter(isUnreadWakeup).length };
      }

      function escapeHtml(str) {
        return String(str || '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
      }

      function highlightText(text, query) {
        const safe = escapeHtml(text);
        const q = String(query || '').trim();
        if (!q) return safe;
        const escapedQ = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        try {
          return safe.replace(new RegExp(`(${escapedQ})`, 'gi'), '<mark class="ol-match">$1</mark>');
        } catch {
          return safe;
        }
      }

      async function apiGetOutline({ sync = true, useSince = false } = {}) {
        if (!state.conversationId) return null;
        const qs = new URLSearchParams({
          conversationId: state.conversationId,
          lens: state.lens
        });
        if (sync) qs.set('sync', '1');
        if (!state.userChoseViewMode && state.viewMode !== 'global') qs.set('checkSplit', '1');
        const requestedId = state.conversationId;
        if (useSince && livePanel.bound(requestedId) && state.updatedAt > 0) qs.set('since', String(state.updatedAt));
        const res = await apiFetch(`/api/outline?${qs.toString()}`, { method: 'GET' });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
          throw new Error(json.error || `HTTP ${res.status}`);
        }
        if (requestedId !== state.conversationId) return null;
        if (json.splitAvailable && !state.userChoseViewMode && state.viewMode !== 'global') {
          state.globalScope = 'split';
          setViewMode('global', { userAction: false });
        }
        if (Object.prototype.hasOwnProperty.call(json, 'refineProgress')) {
          handleRefineProgressUpdate(json.refineProgress || null);
        }
        if (json.unchanged) {
          idlePollStreak += 1;
          if (syncUpdateStateFromResponse(json)) {
            render();
          }
          return null;
        }
        idlePollStreak = 0;
        ingestPayload(json.value);
        return json.value;
      }

      async function apiPostAction(action, extra = {}) {
        if (!state.conversationId) return null;
        const requestedId = state.conversationId;
        const res = await apiFetch('/api/action', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action,
            conversationId: state.conversationId,
            ...extra
          })
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
          throw new Error(json.error || `HTTP ${res.status}`);
        }
        if (requestedId !== state.conversationId) return null;
        idlePollStreak = 0;
        ingestPayload(json.value);
        return json.value;
      }

      installHostThemeSync();

      async function fetchOutline(silent = false, { useSince = false } = {}) {
        if (!state.conversationId) {
          render();
          return;
        }
        if (!silent) {
          state.busy = true;
          render();
        }
        try {
          await apiGetOutline({ sync: true, useSince });
        } catch (err) {
          if (!silent) showToast((err && err.message) || t().failed);
        } finally {
          if (!silent) {
            state.busy = false;
            render();
          }
        }
      }

      async function handleRefreshClick() {
        if (state.viewMode === 'global') {
          if (state.globalLoading) return;
          void fetchGlobalOutline();
          return;
        }
        if (!state.conversationId || state.busy) return;
        clearPendingTitleClick();
        const i18n = t();
        state.busy = true;
        state.userSelectedNode = false;
        state._scrollRulerToEnd = true;
        render();
        try {
          const payload =
            !state.refined || state.nodes.length === 0
              ? await apiPostAction('backfill')
              : await apiGetOutline({ sync: true, useSince: false });
          const count = payload && Array.isArray(payload.nodes) ? payload.nodes.length : state.nodes.length;
          showToast(i18n.synced(count));
        } catch (err) {
          showToast((err && err.message) || i18n.failed);
        } finally {
          state.busy = false;
          render();
        }
      }

      let livePollTimer = null;
      let idlePollStreak = 0;
      function nextPollDelayMs() {
        if (requestedView === 'auto' && !state.userChoseViewMode && state.viewMode !== 'global') return 2000;
        if (idlePollStreak >= 15) return 20000;
        if (idlePollStreak >= 5) return 8000;
        return 3000;
      }
      function stopLivePoll() {
        if (livePollTimer) {
          clearTimeout(livePollTimer);
          livePollTimer = null;
        }
      }
      function scheduleNextPoll() {
        stopLivePoll();
        if (!state.conversationId || !panelVisible()) return;
        livePollTimer = setTimeout(async () => {
          livePollTimer = null;
          if (!state.conversationId || !panelVisible()) return;
          if (!state.busy && !state.refining) {
            await fetchOutline(true, { useSince: true });
          }
          scheduleNextPoll();
        }, nextPollDelayMs());
      }
      function startLivePoll() {
        idlePollStreak = 0;
        scheduleNextPoll();
      }

      let refineTickTimer = null;
      let refinePollTimer = null;
      function stopRefineMonitors() {
        if (refineTickTimer) {
          clearInterval(refineTickTimer);
          refineTickTimer = null;
        }
        if (refinePollTimer) {
          clearTimeout(refinePollTimer);
          refinePollTimer = null;
        }
      }
      function formatRefineElapsed() {
        if (!state.refineStartedAt) return '0.0s';
        return `${Math.max(0, (Date.now() - state.refineStartedAt) / 1000).toFixed(1)}s`;
      }
      function renderRefineProgressBar() {
        const el = document.getElementById('refineProgressBar');
        if (!el) return;
        if (state.viewMode === 'global' && state.globalSynthesizing) {
          const i18n = t();
          const elapsed = state.globalSynthStartedAt
            ? `${Math.max(0, (Date.now() - state.globalSynthStartedAt) / 1000).toFixed(1)}s`
            : '0.0s';
          el.style.display = 'flex';
          el.innerHTML = [
            '<div class="refine-progress-head">',
            `  <span class="refine-progress-stage"><span class="refine-progress-dot" aria-hidden="true"></span><span>${escapeHtml(i18n.globalRefineProgress)}</span></span>`,
            `  <span class="refine-progress-time" data-refine-elapsed="1">${escapeHtml(elapsed)}</span>`,
            '</div>',
            '<div class="refine-progress-track"><div class="refine-progress-fill is-indeterminate"></div></div>'
          ].join('');
          return;
        }
        if (!state.refining) {
          el.style.display = 'none';
          el.innerHTML = '';
          return;
        }
        const i18n = t();
        const prog = state.refineProgress || {};
        const stageMap = {
          preparing: i18n.refineStagePreparing,
          analyzing: i18n.refineStageAnalyzing,
          streaming: i18n.refineStageStreaming,
          linking: i18n.refineStageLinking,
          applying: i18n.refineStageApplying
        };
        let stageText = stageMap[prog.stage] || i18n.refineStageAnalyzing;
        const total = Number(prog.totalTurns) || 0;
        const parsedTurns = Number(prog.parsedTurnsCount) || 0;
        const parsedTopics = Number(prog.parsedTopicsCount) || 0;
        if (prog.stage === 'streaming' && parsedTopics > 0) {
          stageText = i18n.refineStreamTopics(parsedTopics, parsedTurns, total, Boolean(prog.incremental));
        } else if (prog.incremental && (prog.stage === 'preparing' || prog.stage === 'analyzing')) {
          stageText = i18n.refineStreamIncStart(prog.newTurnsCount || total);
        }
        const pct = prog.stage === 'applying'
          ? 96
          : prog.stage === 'linking'
            ? 84
            : total > 0 && parsedTurns > 0
              ? Math.max(12, Math.min(80, Math.round((parsedTurns / total) * 80)))
              : 0;
        const fillCls = pct > 0 ? 'refine-progress-fill' : 'refine-progress-fill is-indeterminate';
        const fillStyle = pct > 0 ? `width:${pct}%` : '';
        const chips = Array.isArray(prog.topicTitles)
          ? prog.topicTitles.slice(0, 6).map((title) => `<span class="refine-progress-chip">${escapeHtml(title)}</span>`).join('')
          : '';
        el.style.display = 'flex';
        el.innerHTML = [
          '<div class="refine-progress-head">',
          `  <span class="refine-progress-stage"><span class="refine-progress-dot" aria-hidden="true"></span><span>${escapeHtml(stageText)}</span></span>`,
          `  <span class="refine-progress-time" data-refine-elapsed="1">${escapeHtml(formatRefineElapsed())}</span>`,
          '</div>',
          `<div class="refine-progress-track"><div class="${fillCls}" style="${fillStyle}"></div></div>`,
          chips ? `<div class="refine-progress-chips">${chips}</div>` : ''
        ].join('');
      }
      function handleRefineProgressUpdate(nextProg) {
        if (!state.refining || !nextProg || !nextProg.active) return;
        const prevTopics = (state.refineProgress && state.refineProgress.parsedTopicsCount) || 0;
        const prevTitle = (state.refineProgress && state.refineProgress.sessionTitle) || '';
        const prevStage = (state.refineProgress && state.refineProgress.stage) || '';
        const prevPreview = (state.refineProgress && state.refineProgress.previewPayload) || null;
        state.refineProgress = nextProg;
        renderRefineProgressBar();
        const shouldRefreshBoard =
          nextProg.previewPayload &&
          (nextProg.previewPayload !== prevPreview || nextProg.parsedTopicsCount > prevTopics);
        const titleEl = document.getElementById('sessionTitle');
        if (titleEl && (nextProg.sessionTitle || (nextProg.previewPayload && nextProg.previewPayload.title))) {
          const liveTitle = (nextProg.previewPayload && nextProg.previewPayload.title) || nextProg.sessionTitle;
          if (liveTitle !== prevTitle) titleEl.textContent = liveTitle;
        }
        if (state.viewMode === 'board' && thoughtBoard && (shouldRefreshBoard || nextProg.stage !== prevStage)) {
          const previewBoard = nextProg.previewPayload && nextProg.previewPayload.board;
          if (previewBoard) {
            thoughtBoard.render({
              board: previewBoard,
              conversationId: state.conversationId,
              sessionTitle: (nextProg.previewPayload && nextProg.previewPayload.title) || nextProg.sessionTitle || state.title || t().defaultTitle,
              lang: state.lang,
              isBound: Boolean(state.conversationId),
              nodesCount: state.nodes.length,
              isFilterActive: Boolean(state.lens !== 'all' || state.query.trim() || state.fileFilter),
              matchesCard: matchesNode,
              isRefining: true,
              isStreamingPreview: true
            });
          }
        }
      }
      function startRefineMonitors() {
        stopRefineMonitors();
        refineTickTimer = setInterval(() => {
          if (!state.refining) {
            stopRefineMonitors();
            return;
          }
          const tEl = document.querySelector('[data-refine-elapsed]');
          if (tEl) tEl.textContent = formatRefineElapsed();
        }, 200);
        const schedulePoll = () => {
          if (!state.refining || !state.conversationId) return;
          refinePollTimer = setTimeout(async () => {
            refinePollTimer = null;
            if (!state.refining || !state.conversationId) return;
            try {
              await apiGetOutline({ sync: false, useSince: true });
            } catch (_) {}
            schedulePoll();
          }, 450);
        };
        schedulePoll();
      }

      async function handleRefineClick(forceFull = false, auto = null) {
        if (!state.conversationId || state.refining || state.busy) return;
        const reqConvId = state.conversationId;
        clearPendingTitleClick();
        const i18n = t();
        state.refining = true;
        state.refineStartedAt = Date.now();
        state.refineProgress = {
          active: true,
          stage: 'preparing',
          incremental: Boolean(!forceFull && state.refined && state.hasUnrefinedTurns),
          totalTurns: (state.stats && state.stats.totalTurns) || state.nodes.length,
          parsedTopicsCount: 0,
          parsedTurnsCount: 0,
          sessionTitle: '',
          topicTitles: [],
          previewPayload: null
        };
        state.userSelectedNode = false;
        state._scrollRulerToEnd = true;
        render();
        startRefineMonitors();
        try {
          await apiPostAction('refine', auto ? { auto } : forceFull ? { forceFull: true } : {});
          if (state.conversationId !== reqConvId) return;
          if (state.railOpen || state.viewMode === 'global') void fetchGlobalOutline(true);
          if (state.detail === 1) {
            const indexes = computeDerivedIndexes(state.nodes);
            applyAdaptiveStateForDensity1(state.nodes, state, indexes, getEffectiveStatus);
          } else {
            state.nodeDensityOverrides.clear();
          }
          if (auto) return;
          showToast(i18n.refineDone, {
            actionLabel: i18n.refineDoneBoardAction,
            durationMs: 4200,
            onAction: () => setViewMode('board')
          });
        } catch (err) {
          if (state.conversationId !== reqConvId) return;
          const isAborted = /abort/i.test(String((err && err.message) || err || ''));
          if (!auto || (panelVisible() && !isAborted)) showToast((err && err.message) || i18n.refineCopied);
        } finally {
          if (state.conversationId === reqConvId) {
            stopRefineMonitors();
            state.refining = false;
            state.refineStartedAt = 0;
            state.refineProgress = null;
            render();
          }
        }
      }

      async function markNode(id, patch) {
        if (!state.conversationId) return;
        try {
          const payload = await apiPostAction('mark', { id, ...patch });
          if (patch && Object.prototype.hasOwnProperty.call(patch, 'status')) {
            const updatedNode = ((payload && payload.nodes) || state.nodes).find((n) => n.id === id);
            if (updatedNode) {
              const indexes = computeDerivedIndexes(state.nodes);
              applyStatusChangeSideEffects(updatedNode, state, indexes, getEffectiveStatus);
              render();
            }
          }
        } catch (err) {
          showToast((err && err.message) || t().failed);
        }
      }

      function showToast(text, opts = null) {
        const el = document.getElementById('toast');
        el.innerHTML = '';
        const span = document.createElement('span');
        span.textContent = text;
        el.appendChild(span);
        let durationMs = 1800;
        const hasAction = Boolean(
          opts && typeof opts === 'object' && opts.actionLabel && typeof opts.onAction === 'function'
        );
        el.classList.toggle('has-action', hasAction);
        if (hasAction) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'toast-action-btn';
          btn.textContent = opts.actionLabel;
          btn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            el.classList.remove('visible');
            clearTimeout(showToast._timer);
            opts.onAction();
          });
          el.appendChild(btn);
          durationMs = Number(opts.durationMs) || 4000;
        }
        el.classList.add('visible');
        clearTimeout(showToast._timer);
        showToast._timer = setTimeout(() => el.classList.remove('visible'), durationMs);
      }

      function getEffectiveBoardTitle(i18n) {
        if (state.viewMode === 'global') {
          return String(state.globalCustomTitle || (state.globalScope === 'split' ? i18n.globalScopeSplit : IS_SIDEBAR_BOARD ? i18n.boardSidebarTitle : i18n.boardGlobalRoot)).trim();
        }
        return String(state.title || i18n.defaultTitle).replace(/`/g, '').trim();
      }

      async function handleRenameTitle(rawTitle) {
        const i18n = t();
        const isGlobal = state.viewMode === 'global';
        const clean = String(rawTitle || '').replace(/`/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);
        state.editingTitle = false;
        if (isGlobal) {
          const scopeKey = (state.globalBoard && state.globalBoard.scopeKey) || `${state.globalScope}:${state.globalTimeWindow}:*`;
          if ((state.globalScope === 'split' && !state.globalBoard?.scopeKey) || clean === state.globalCustomTitle) {
            render();
            return;
          }
          state.globalCustomTitle = clean;
          render();
          try {
            const res = await apiFetch('/api/action', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'rename',
                target: 'global_board',
                scopeKey,
                title: clean
              })
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || !json.ok) throw new Error((json && json.error) || i18n.failed);
            globalBoardCache.clear();
            showToast(clean ? i18n.toastTitleSaved : i18n.toastTitleReset);
          } catch (err) {
            showToast((err && err.message) || i18n.failed);
            void fetchGlobalOutline(true);
          }
          return;
        }
        if (!state.conversationId) {
          render();
          return;
        }
        if (clean && clean === state.title) {
          render();
          return;
        }
        try {
          await apiPostAction('rename', { title: clean });
          globalBoardCache.clear();
          showToast(clean ? i18n.toastTitleSaved : i18n.toastTitleReset);
        } catch (err) {
          showToast((err && err.message) || i18n.failed);
          render();
        }
      }

      async function handleRenameBlock(info) {
        if (!info) return;
        const i18n = t();
        const clean = String(info.title || '').replace(/`/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);
        if (clean && clean === String(info.prevTitle || '').trim()) return;
        try {
          if (info.isGlobal && info.sourceSessionId) {
            const res = await apiFetch('/api/action', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'rename',
                targetSessionId: info.sourceSessionId,
                conversationId: info.sourceSessionId,
                title: clean
              })
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || !json.ok) throw new Error((json && json.error) || i18n.failed);
            globalBoardCache.clear();
            showToast(clean ? i18n.toastTitleSaved : i18n.toastTitleReset);
            await fetchGlobalOutline(true);
          } else if (info.rootNodeId && state.conversationId) {
            await apiPostAction('rename', { nodeId: info.rootNodeId, title: clean });
            showToast(clean ? i18n.toastTitleSaved : i18n.toastTitleReset);
          }
        } catch (err) {
          showToast((err && err.message) || i18n.failed);
        }
      }

      function renderExportPopoverHtml(i18n) {
        const busyFmt = state.exportingFormat;
        const dis = busyFmt ? ' disabled' : '';
        return [
          `<div class="export-pop-head">`,
          `  <span class="export-pop-title">${escapeHtml(i18n.exportBoardTitle)}</span>`,
          `  <button type="button" class="update-pop-close" data-export-close="1" aria-label="${escapeHtml(i18n.close)}">×</button>`,
          `</div>`,
          `<div class="export-pop-row">`,
          `  <span class="export-pop-label">${escapeHtml(i18n.exportPng)}</span>`,
          `  <button type="button" class="export-pop-btn" data-export-fmt="png" data-export-mode="copy"${dis}>${escapeHtml(i18n.exportCopyShort)}</button>`,
          `  <button type="button" class="export-pop-btn is-primary" data-export-fmt="png" data-export-mode="save"${dis}>${escapeHtml(i18n.exportSaveShort)}</button>`,
          `</div>`,
          `<div class="export-pop-row">`,
          `  <span class="export-pop-label">${escapeHtml(i18n.exportSvg)}</span>`,
          `  <button type="button" class="export-pop-btn is-primary" data-export-fmt="svg" data-export-mode="save"${dis}>${escapeHtml(i18n.exportSaveShort)}</button>`,
          `</div>`,
          `<div class="export-pop-row">`,
          `  <span class="export-pop-label">${escapeHtml(i18n.exportMd)}</span>`,
          `  <button type="button" class="export-pop-btn" data-export-fmt="md" data-export-mode="copy"${dis}>${escapeHtml(i18n.exportCopyShort)}</button>`,
          `  <button type="button" class="export-pop-btn is-primary" data-export-fmt="md" data-export-mode="save"${dis}>${escapeHtml(i18n.exportSaveShort)}</button>`,
          `</div>`,
          `<div class="export-pop-row">`,
          `  <span class="export-pop-label">${escapeHtml(i18n.exportMmd)}</span>`,
          `  <button type="button" class="export-pop-btn" data-export-fmt="mmd" data-export-mode="copy"${dis}>${escapeHtml(i18n.exportCopyShort)}</button>`,
          `  <button type="button" class="export-pop-btn" data-export-fmt="mmd" data-export-mode="save"${dis}>${escapeHtml(i18n.exportSaveShort)}</button>`,
          `</div>`
        ].join('');
      }

      function triggerBrowserDownload(filename, content, format) {
        try {
          let blob;
          if (format === 'png') {
            const bin = atob(content);
            const arr = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i += 1) arr[i] = bin.charCodeAt(i);
            blob = new Blob([arr], { type: 'image/png' });
          } else {
            const mime = format === 'svg' ? 'image/svg+xml;charset=utf-8' : 'text/plain;charset=utf-8';
            blob = new Blob([content], { type: mime });
          }
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          return true;
        } catch (_) {
          return false;
        }
      }

      async function saveBoardExportFile({ filename, format, content, encoding, toastMessage }) {
        const i18n = t();
        try {
          const res = await apiFetch('/api/action', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'export_board',
              conversationId: state.conversationId || '',
              filename,
              format,
              content,
              encoding
            })
          });
          const json = await res.json().catch(() => ({}));
          if (res.ok && json.ok && json.value) {
            showToast(toastMessage || i18n.toastExportSaved(json.value.filename || filename), {
              actionLabel: i18n.openBtn,
              durationMs: 4200,
              onAction: () => openFileInHost(json.value.path)
            });
            return true;
          }
        } catch (_) {}
        if (triggerBrowserDownload(filename, content, format)) {
          showToast(toastMessage || i18n.toastExportSaved(filename));
          return true;
        }
        return false;
      }

      function detectExportTheme() {
        const explicit = document.documentElement && document.documentElement.getAttribute('data-theme');
        if (explicit === 'dark' || explicit === 'light') return explicit;
        try {
          if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
        } catch (_) {}
        return 'light';
      }

      async function handleBoardExport(format, mode = 'save') {
        const i18n = t();
        const exporter = window.__OUTLINE_BOARD_EXPORT__;
        const layoutEng = window.__OUTLINE_BOARD_LAYOUT__;
        const ctx = thoughtBoard && typeof thoughtBoard.getExportContext === 'function' ? thoughtBoard.getExportContext() : null;
        if (!exporter || !ctx || !ctx.boardVm) {
          showToast(i18n.toastExportFailed);
          return;
        }
        const boardTitle = getEffectiveBoardTitle(i18n);
        const mermaidText = layoutEng && typeof layoutEng.boardToMermaid === 'function'
          ? layoutEng.boardToMermaid(ctx.boardVm, state.lang)
          : '';
        state.exportingFormat = format;
        render();
        try {
          if (format === 'mmd') {
            if (mode === 'copy') {
              copyFallback(mermaidText);
              showToast(i18n.toastMermaidCopied);
            } else {
              const fn = exporter.buildExportFilename(boardTitle, 'mmd');
              await saveBoardExportFile({ filename: fn, format: 'mmd', content: mermaidText, encoding: 'utf8' });
            }
          } else if (format === 'md') {
            const md = exporter.boardToFullMarkdown(ctx.boardVm, {
              title: boardTitle,
              lang: state.lang,
              mermaidText,
              globalMarkdown: state.globalMarkdown || '',
              phaseLabel: i18n.phaseLabel
            });
            if (mode === 'copy') {
              copyFallback(md);
              showToast(i18n.toastExportMdCopied);
            } else {
              const fn = exporter.buildExportFilename(boardTitle, 'md');
              await saveBoardExportFile({ filename: fn, format: 'md', content: md, encoding: 'utf8' });
            }
          } else if ((format === 'svg' || format === 'png') && ctx.layout) {
            const rendered = exporter.renderBoardToSvg(ctx.layout, ctx.boardVm, {
              title: boardTitle,
              lang: state.lang,
              theme: detectExportTheme(),
              formatTurn,
              phaseLabel: i18n.phaseLabel,
              stepLabel: i18n.stepLabel
            });
            if (format === 'svg') {
              const fn = exporter.buildExportFilename(boardTitle, 'svg');
              await saveBoardExportFile({ filename: fn, format: 'svg', content: rendered.svg, encoding: 'utf8' });
            } else {
              const png = await exporter.svgToPngData(rendered.svg, rendered.width, rendered.height, { scale: 2 });
              if (mode === 'copy') {
                let copied = false;
                try {
                  if (png.blob && typeof ClipboardItem === 'function' && navigator.clipboard && typeof navigator.clipboard.write === 'function') {
                    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png.blob })]);
                    copied = true;
                  }
                } catch (_) {
                  copied = false;
                }
                if (copied) {
                  showToast(i18n.toastExportPngCopied);
                } else {
                  const fn = exporter.buildExportFilename(boardTitle, 'png');
                  await saveBoardExportFile({
                    filename: fn,
                    format: 'png',
                    content: png.base64,
                    encoding: 'base64',
                    toastMessage: i18n.toastExportPngCopyUnsupported
                  });
                }
              } else {
                const fn = exporter.buildExportFilename(boardTitle, 'png');
                await saveBoardExportFile({ filename: fn, format: 'png', content: png.base64, encoding: 'base64' });
              }
            }
          } else {
            showToast(i18n.toastExportFailed);
          }
          state.exportPopoverOpen = false;
        } catch (err) {
          showToast((err && err.message) || i18n.toastExportFailed);
        } finally {
          state.exportingFormat = '';
          render();
        }
      }

      function buildLocalMarkdown() {
        const i18n = t();
        const childrenMap = new Map();
        for (const n of state.nodes) {
          const k = n.parentId || '__root__';
          if (!childrenMap.has(k)) childrenMap.set(k, []);
          childrenMap.get(k).push(n);
        }
        const mdOpenCtx = computeActiveOpenCtx(state.nodes);
        function subtreeHas(node) {
          if (matchesNode(node, mdOpenCtx)) return true;
          return (childrenMap.get(node.id) || []).some(subtreeHas);
        }
        const lines = [`# ${state.title || i18n.defaultTitle}`, ''];
        function walk(node, depth) {
          if (!subtreeHas(node)) return;
          const ind = '  '.repeat(depth);
          const flags = [];
          const isBranch = isBranchNode(node);
          if (node.kind === 'subagent') flags.push(`[${i18n.subBadge}]`);
          if (node.kind === 'swarm') flags.push(`[${i18n.swarmBadge.toLowerCase()}]`);
          if (node.isStale) flags.push(`[${i18n.staleBadge}]`);
          else if (node.verifiedByCommand) flags.push('[✓]');
          const label = node.isTopicGroup
            ? node.title
            : isBranch
              ? `↳ ${node.title}`
              : `[${formatTurn(node.turn)}] ${state.lens === 'qa' && node.question ? node.question : node.title}`;
          lines.push(`${ind}- **${label}** ${flags.join(' ')}`.trimEnd());
          if (state.lens === 'qa') {
            const answerText = node.conclusion || node.replyPreview || '';
            if (isQuestionNode(node) && answerText) lines.push(`${ind}  - ${i18n.qaAnsTag}: ${answerText}`);
          } else {
            if (node.question) lines.push(`${ind}  - ${i18n.qaTag}: ${node.question}`);
            if (node.conclusion) lines.push(`${ind}  - ${i18n.concKind}: ${node.conclusion}`);
            for (const item of node.openItems || []) {
              lines.push(`${ind}  - ${i18n.openKind}: ${item}`);
            }
          }
          for (const child of childrenMap.get(node.id) || []) walk(child, depth + 1);
        }
        for (const r of childrenMap.get('__root__') || []) walk(r, 0);
        return lines.join('\n');
      }

      function quoteToComposer(node, detailLabel, detailText) {
        const byId = new Map(state.nodes.map((n) => [n.id, n]));
        const trail = [];
        let cur = node;
        const guard = new Set();
        while (cur && !guard.has(cur.id)) {
          guard.add(cur.id);
          trail.unshift(cur.isTopicGroup ? cur.title : `${formatTurn(cur.turn)} ${cur.title}`);
          cur = cur.parentId ? byId.get(cur.parentId) : null;
        }
        const i18n = t();
        const anchor = detailText
          ? `[${i18n.anchorPrefix} ${trail.join(' / ')} — ${detailLabel}: ${detailText}]`
          : `[${i18n.anchorPrefix} ${trail.join(' / ')}]`;
        quoteTextToComposer(anchor, node.id, `${formatTurn(node.turn)} ${node.title}`);
        showToast(i18n.toastQuoted);
      }

      function syncUpdateStateFromResponse(obj) {
        if (!obj || typeof obj !== 'object') return false;
        let changed = false;
        if (Object.prototype.hasOwnProperty.call(obj, 'updateInfo')) {
          const nextUp = obj.updateInfo || null;
          const prevVer = (state.updateInfo && state.updateInfo.latestVersion) || '';
          const nextVer =
            nextUp && nextUp.latestVersion && nextUp.latestVersion !== state.dismissedUpdateVersion
              ? nextUp.latestVersion
              : '';
          if (prevVer !== nextVer || (nextVer && JSON.stringify(state.updateInfo.releaseHighlights || []) !== JSON.stringify(nextUp.releaseHighlights || []))) {
            state.updateInfo = nextVer ? nextUp : null;
            changed = true;
          }
          if (nextVer && state.dismissedUpdateInfo && state.dismissedUpdateInfo.latestVersion === nextVer) {
            state.dismissedUpdateInfo = null;
            changed = true;
          }
        }
        if (Object.prototype.hasOwnProperty.call(obj, 'dismissedUpdate')) {
          const nextDis = obj.dismissedUpdate || null;
          const prevDisVer = (state.dismissedUpdateInfo && state.dismissedUpdateInfo.latestVersion) || '';
          const nextDisVer = nextDis && nextDis.latestVersion ? nextDis.latestVersion : '';
          if (prevDisVer !== nextDisVer) {
            state.dismissedUpdateInfo = nextDisVer ? nextDis : null;
            changed = true;
          }
        }
        return changed;
      }

      function getActiveOrDismissedUpdate() {
        if (state.updateInfo && state.updateInfo.latestVersion && state.updateInfo.latestVersion !== state.dismissedUpdateVersion) {
          return state.updateInfo;
        }
        if (state.dismissedUpdateInfo && state.dismissedUpdateInfo.latestVersion) {
          return state.dismissedUpdateInfo;
        }
        return null;
      }

      function insertUpgradePrompt(up) {
        if (!up) return;
        const i18n = t();
        const promptText = state.lang === 'zh'
          ? (up.upgradePromptZh || up.upgradePromptEn || '')
          : (up.upgradePromptEn || up.upgradePromptZh || '');
        if (!promptText) return;
        const canInsert = Boolean(window.sidecar && window.sidecar.ui && typeof window.sidecar.ui.addArtifactComment === 'function');
        quoteTextToComposer(promptText, 'upgrade', i18n.updateAvailable(up.latestVersion || ''));
        showToast(canInsert ? i18n.updatePromptInserted : i18n.updatePromptCopied);
      }

      async function handleCheckUpdate() {
        if (state.updateChecking) return;
        const i18n = t();
        state.updateChecking = true;
        state.updateCheckStatus = '';
        render();
        try {
          const res = await apiFetch('/api/action', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'check_update',
              conversationId: state.conversationId || '',
              force: true,
              ignoreDismissed: true
            })
          });
          const json = await res.json().catch(() => ({}));
          if (!res.ok || !json.ok || !json.value) {
            state.updateCheckStatus = 'error';
            showToast(i18n.updateCheckFailed);
            return;
          }
          const result = json.value;
          state.updateCheckStatus = result.status || 'up_to_date';
          state.updateCheckedAt = Number(result.checkedAt) || Date.now();
          if (result.status === 'available' && result.updateInfo && result.updateInfo.latestVersion) {
            if (result.updateInfo.dismissed || result.updateInfo.latestVersion === state.dismissedUpdateVersion) {
              state.dismissedUpdateInfo = { ...result.updateInfo, dismissed: true };
              state.updateInfo = null;
            } else {
              state.updateInfo = result.updateInfo;
              state.dismissedUpdateInfo = null;
            }
            showToast(i18n.updateAvailable(result.updateInfo.latestVersion));
          } else if (result.status === 'up_to_date') {
            state.updateInfo = null;
            state.dismissedUpdateInfo = null;
            showToast(i18n.updateUpToDate(result.currentVersion || CLIENT_BUILD));
          } else if (result.status === 'disabled') {
            showToast(i18n.updateCheckDisabled);
          } else if (result.status === 'error') {
            showToast(i18n.updateCheckFailed);
          }
        } catch (_) {
          state.updateCheckStatus = 'error';
          showToast(i18n.updateCheckFailed);
        } finally {
          state.updateChecking = false;
          render();
        }
      }

      function ingestPayload(payload, { fromCache = false } = {}) {
        if (!payload || typeof payload !== 'object') return;
        if (payload.conversationId && state.conversationId && payload.conversationId !== state.conversationId) {
          return;
        }
        if (!fromCache) {
          state.lastLiveTurn = payload.liveTurn || null;
          observeLiveAndBoardAutoRefine(state.conversationId, state.lastLiveTurn);
        }
        const localeChanged = applyHostLocale(payload.hostLocale, payload.hostLocaleExplicit);
        const updateChanged = syncUpdateStateFromResponse(payload);
        if (Array.isArray(payload.nodes)) {
          const prevStatusMap = new Map(state.nodes.map((n) => [n.id, getEffectiveStatus(n)]));
          const prevSparkCount = getRulerNodes({ ruler: state.ruler, nodes: state.nodes }).length;
          state.title = payload.title || '';
          if (payload.workspace) state.workspace = payload.workspace;
          state.updatedAt = payload.updatedAt || state.updatedAt;
          state.nodes = payload.nodes;
          state.ruler = payload.ruler || null;
          state.flow = payload.flow || null;
          state.board = payload.board || null;
          state.compactions = Array.isArray(payload.compactions) ? payload.compactions : [];
          state.contextUsage = payload.contextUsage || (state.ruler && state.ruler.contextUsage) || null;
          state.branchFileConflicts =
            payload.branchFileConflicts && typeof payload.branchFileConflicts === 'object'
              ? payload.branchFileConflicts
              : {};
          state.refined = Boolean(payload.refined);
          state.hasUnrefinedTurns = Boolean(payload.hasUnrefinedTurns);
          state.swarmParent = payload.swarmParent || null;
          state.resumeBanner = payload.resumeBanner || null;
          state.stats = payload.stats || state.stats;
          if (!fromCache && state.conversationId) {
            writeClientOutlineCache(state.conversationId, payload);
          }
          recomputeUiLang();

          const indexes = computeDerivedIndexes(state.nodes);
          if (!state.hasAppliedAdaptiveInit && state.nodes.length > 0) {
            if (state.detail === 1) {
              applyAdaptiveStateForDensity1(state.nodes, state, indexes, getEffectiveStatus);
              state._resetTreeScrollTop = true;
            }
            state.hasAppliedAdaptiveInit = true;
          } else if (prevStatusMap.size > 0) {
            for (const n of state.nodes) {
              const prevSt = prevStatusMap.get(n.id);
              const nextSt = getEffectiveStatus(n);
              if (prevSt && prevSt !== nextSt) {
                applyStatusChangeSideEffects(n, state, indexes, getEffectiveStatus);
              }
            }
          }

          const nextSpark = getRulerNodes(payload);
          const latestId = getLatestNodeId(payload);
          const stillExists = nextSpark.some((n) => n.id === state.highlightedId);
          if (
            latestId &&
            (!state.hasInitializedScroll ||
              !state.highlightedId ||
              !stillExists ||
              (!state.userSelectedNode && nextSpark.length > prevSparkCount))
          ) {
            state.highlightedId = latestId;
            state._scrollRulerToEnd = true;
          }
          render();
        } else if (localeChanged || updateChanged) {
          render();
        }
      }

      const TITLE_CLICK_DELAY_MS = 250;
      let titleClickTimer = null;
      let titleClickPendingId = null;

      function clearPendingTitleClick() {
        if (titleClickTimer) {
          clearTimeout(titleClickTimer);
          titleClickTimer = null;
        }
        titleClickPendingId = null;
      }

      function resolveSourceTargetNode(node) {
        if (!node || !node.isTopicGroup) return node;
        const byParent = new Map();
        for (const n of state.nodes) {
          const pid = n.parentId || '__root__';
          if (!byParent.has(pid)) byParent.set(pid, []);
          byParent.get(pid).push(n);
        }
        const queue = [...(byParent.get(node.id) || [])];
        const visited = new Set([node.id]);
        let firstChild = null;
        let firstRealTurn = null;
        while (queue.length > 0) {
          const cur = queue.shift();
          if (!cur || visited.has(cur.id)) continue;
          visited.add(cur.id);
          if (!firstChild) firstChild = cur;
          const isRealTurn = !cur.isTopicGroup && !isBranchNode(cur);
          if (isRealTurn) {
            if (cur.userPreview || cur.replyPreview || cur.conclusion) return cur;
            if (!firstRealTurn) firstRealTurn = cur;
          }
          for (const ch of byParent.get(cur.id) || []) queue.push(ch);
        }
        return firstRealTurn || firstChild || node;
      }

      function extractLocateSnippet(node) {
        if (!node) return '';
        const candidates = [
          node.userPreview,
          node.question,
          node.replyPreview,
          node.conclusion,
          node.title
        ];
        for (const raw of candidates) {
          const parts = String(raw || '').split(/\r?\n+/);
          for (const part of parts) {
            const clean = part.replace(/…+$/g, '').trim();
            if (clean.length >= 2) return clean.slice(0, 40).trim();
          }
        }
        return String(node.title || '').trim().slice(0, 40);
      }

      function toggleTitleRowFold(id) {
        const node = state.nodes.find((n) => n.id === id);
        if (!node) return;
        markWakeupRead(id);
        const indexes = computeDerivedIndexes(state.nodes);
        applyTitleToggle(id, state.nodes, state, indexes, getEffectiveStatus);
        const latestId = getLatestNodeId({ ruler: state.ruler, nodes: state.nodes });
        state.highlightedId = id;
        state.userSelectedNode = Boolean(latestId && id !== latestId);
        render();
      }

      function expandNodeFromRuler(node) {
        if (!node) return;
        const indexes = computeDerivedIndexes(state.nodes);
        return expandNodeFromRulerState(node, state, indexes, {
          maxShown: MAX_SHOWN,
          getEffStatus: getEffectiveStatus
        });
      }

      function handleTitleRowDoubleClick(id) {
        const node = state.nodes.find((n) => n.id === id);
        if (!node) return;
        markWakeupRead(id);
        const latestId = getLatestNodeId({ ruler: state.ruler, nodes: state.nodes });
        if (isBranchNode(node) && node.branchMeta && node.branchMeta.conversationId) {
          state.highlightedId = id;
          state.userSelectedNode = Boolean(latestId && id !== latestId);
          render();
          openConversationInHost(node.branchMeta.conversationId);
          return;
        }
        const target = resolveSourceTargetNode(node);
        const indexes = computeDerivedIndexes(state.nodes);
        for (const aid of getAncestorIds(target.id, indexes.byId)) {
          state.collapsedIds.delete(aid);
          state.expandedMoreIds.add(aid);
        }
        applyDoubleClickElevate(target, state, indexes, getEffectiveStatus);
        state.highlightedId = target.id;
        state.userSelectedNode = Boolean(latestId && target.id !== latestId);
        render();
        const dom = document.querySelector(`[data-node-id="${target.id}"]`);
        if (dom && dom.scrollIntoView) dom.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        attentionRuler.scrollActiveIntoView(target.id);
        const i18n = t();
        const snippet = extractLocateSnippet(target);
        if (snippet) {
          copyFallback(snippet);
          showToast(i18n.drawerCopied);
        } else {
          showToast(target.userPreview || target.replyPreview ? i18n.drawerOpened : i18n.noOriginalText);
        }
      }

      function jumpToNode(nodeId) {
        if (!nodeId) return;
        markWakeupRead(nodeId);
        const indexes = computeDerivedIndexes(state.nodes);
        const target = indexes.byId.get(nodeId);
        if (target && !matchesNode(target)) {
          state.lens = 'all';
          state.fileFilter = '';
          state.query = '';
          const searchEl = document.getElementById('searchInput');
          if (searchEl && searchEl.value) searchEl.value = '';
        }
        for (const aid of getAncestorIds(nodeId, indexes.byId)) {
          state.collapsedIds.delete(aid);
          state.expandedMoreIds.add(aid);
        }
        state.highlightedId = nodeId;
        const latestId = getLatestNodeId({ ruler: state.ruler, nodes: state.nodes });
        state.userSelectedNode = Boolean(latestId && nodeId !== latestId);
        render();
        const dom = document.querySelector(`[data-node-id="${nodeId}"]`);
        if (dom && dom.scrollIntoView) dom.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        attentionRuler.scrollActiveIntoView(nodeId);
      }

      function computeActiveOpenCtx(allNodes) {
        let maxMainTurn = 0;
        let lastMainNodeId = '';
        for (const x of allNodes || []) {
          if (x && !x.isTopicGroup && !isBranchNode(x)) {
            lastMainNodeId = x.id;
            const t = Number(x.turn) || 0;
            if (t > maxMainTurn) maxMainTurn = t;
          }
        }
        return { lastMainNodeId, maxMainTurn };
      }

      function isOpenItemsActiveLocal(n, openCtx) {
        if (!n || !Array.isArray(n.openItems) || n.openItems.length === 0) return false;
        if (n.isStatusManual) return isOpenStatus(getEffectiveStatus(n));
        if (n.id === openCtx.lastMainNodeId) return true;
        if (!state.refined) return false;
        if (state.hasUnrefinedTurns && openCtx.maxMainTurn > 0 && Number(n.turn) > 0 && Number(n.turn) < openCtx.maxMainTurn) return false;
        return true;
      }

      function matchesNode(node, openCtx) {
        if (state.fileFilter) {
          if (!(node.touchedFiles || []).includes(state.fileFilter)) return false;
        }
        const q = state.query.trim().toLowerCase();
        if (q) {
          const hay = [
            node.title,
            node.question,
            node.conclusion,
            ...(node.openItems || []),
            ...(node.touchedFiles || [])
          ].join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (state.lens === 'qa') return isQuestionNode(node);
        if (state.lens === 'conclusions') return isKeyConclusionNode(node);
        if (state.lens === 'open') {
          if (node.isStale) return true;
          const effSt = getEffectiveStatus(node);
          if (node.isStatusManual) return isOpenStatus(effSt);
          const ctx = openCtx || computeActiveOpenCtx(state.nodes);
          return Boolean(isOpenStatus(effSt) || isOpenItemsActiveLocal(node, ctx));
        }
        return true;
      }

      function getActiveLinkedNodeIds(indexes) {
        const f = state.hoveredFile || state.fileFilter;
        if (!f) return null;
        const list = indexes.fileToNodes.get(f) || [];
        return list.length > 0 ? new Set(list.map((n) => n.id)) : null;
      }

      function syncInteractiveClasses(indexes) {
        const linkedIds = getActiveLinkedNodeIds(indexes);
        const activePathAncestors = state.hoveredNodeId
          ? getAncestorIds(state.hoveredNodeId, indexes.byId)
          : null;
        let pathColor = '';
        if (state.hoveredNodeId) {
          const hNode = indexes.byId.get(state.hoveredNodeId);
          if (hNode) {
            const stMeta = getStatusMeta(getEffectiveStatus(hNode));
            pathColor = (stMeta && stMeta.color) || '';
          }
        }
        document.querySelectorAll('[data-card-node]').forEach((card) => {
          const nid = card.getAttribute('data-card-node');
          card.classList.toggle('is-file-linked', Boolean(linkedIds && linkedIds.has(nid)));
        });
        document.querySelectorAll('.tree-children[data-parent-id]').forEach((el) => {
          const pid = el.getAttribute('data-parent-id');
          const active = Boolean(activePathAncestors && (pid === state.hoveredNodeId || activePathAncestors.has(pid)));
          el.classList.toggle('is-active-path', active);
          if (active && pathColor) el.style.setProperty('--path-color', pathColor);
          else el.style.removeProperty('--path-color');
        });
        attentionRuler.syncClasses({
          highlightedId: state.highlightedId,
          linkedNodeIds: linkedIds
        });
      }

      function render() {
        renderSessionRail();
        const i18n = t();
        applyStaticI18n(i18n);
        const isBound = Boolean(state.conversationId);
        const isGlobal = state.viewMode === 'global';
        const isBoard = state.viewMode === 'board' || isGlobal;
        const shellEl = document.querySelector('.app-shell');
        if (shellEl) {
          shellEl.classList.toggle('is-board-view', isBoard);
          shellEl.classList.toggle('is-global-view', isGlobal);
          shellEl.classList.toggle('is-sidebar-board', IS_SIDEBAR_BOARD);
        }
        const viewTreeBtn = document.getElementById('viewTreeBtn');
        const viewBoardBtn = document.getElementById('viewBoardBtn');
        const viewGlobalBtn = document.getElementById('viewGlobalBtn');
        if (viewTreeBtn) {
          viewTreeBtn.textContent = i18n.viewTree;
          viewTreeBtn.title = i18n.viewTreeTip;
          viewTreeBtn.classList.toggle('active', state.viewMode === 'tree');
          viewTreeBtn.setAttribute('aria-selected', state.viewMode === 'tree' ? 'true' : 'false');
        }
        if (viewBoardBtn) {
          viewBoardBtn.textContent = i18n.viewBoard;
          viewBoardBtn.title = i18n.viewBoardTip;
          viewBoardBtn.classList.toggle('active', state.viewMode === 'board');
          viewBoardBtn.setAttribute('aria-selected', state.viewMode === 'board' ? 'true' : 'false');
        }
        if (viewGlobalBtn) {
          viewGlobalBtn.textContent = i18n.viewGlobal;
          viewGlobalBtn.title = i18n.viewGlobalTip;
          viewGlobalBtn.classList.toggle('active', isGlobal);
          viewGlobalBtn.setAttribute('aria-selected', isGlobal ? 'true' : 'false');
        }
        renderGlobalFilterBar();
        const boardStageEl = document.getElementById('boardStage');
        if (boardStageEl) boardStageEl.style.display = isBoard ? 'flex' : 'none';
        const canPickThread = isCodexHostWithPicker();
        const titleEl = document.getElementById('sessionTitle');
        const editTitleBtn = document.getElementById('editTitleBtn');
        const livePreviewTitle =
          state.refining && state.refineProgress
            ? (state.refineProgress.previewPayload && state.refineProgress.previewPayload.title) ||
              state.refineProgress.sessionTitle ||
              ''
            : '';
        const displayTitle = isGlobal
          ? getEffectiveBoardTitle(i18n)
          : String(livePreviewTitle || state.title || i18n.defaultTitle).replace(/`/g, '');
        const canEditHeaderTitle = Boolean(isGlobal || isBound);
        if (state.editingTitle && canEditHeaderTitle) {
          const curInp = titleEl.querySelector('#sessionTitleInput');
          if (!curInp) {
            titleEl.innerHTML = `<input type="text" id="sessionTitleInput" class="session-title-input" maxlength="60" placeholder="${escapeHtml(i18n.renameTitlePlaceholder)}" aria-label="${escapeHtml(i18n.renameTitleTip)}" />`;
            const inp = titleEl.querySelector('#sessionTitleInput');
            if (inp) {
              inp.value = isGlobal ? (state.globalCustomTitle || '') : (state.title || '');
              let committed = false;
              const done = (save) => {
                if (committed) return;
                committed = true;
                if (save) void handleRenameTitle(inp.value);
                else {
                  state.editingTitle = false;
                  render();
                }
              };
              inp.addEventListener('keydown', (ev) => {
                if (ev.isComposing) return;
                ev.stopPropagation();
                if (ev.key === 'Enter') {
                  ev.preventDefault();
                  done(true);
                } else if (ev.key === 'Escape') {
                  ev.preventDefault();
                  done(false);
                }
              });
              inp.addEventListener('blur', () => done(true));
              inp.focus();
              if (typeof inp.select === 'function') inp.select();
            }
          }
        } else {
          titleEl.textContent = displayTitle;
        }
        if (editTitleBtn) {
          editTitleBtn.style.display = canEditHeaderTitle && !state.editingTitle ? 'inline-flex' : 'none';
          editTitleBtn.title = i18n.renameTitleTip;
          editTitleBtn.setAttribute('aria-label', i18n.renameTitleTip);
        }
        renderRefineProgressBar();
        if (canPickThread && isBound) {
          titleEl.style.cursor = 'pointer';
          titleEl.title = i18n.switchThreadTip;
        } else {
          titleEl.style.cursor = '';
          titleEl.title = '';
        }
        const mdEl = document.getElementById('copyMdQuickBtn');
        const refreshEl = document.getElementById('refreshBtn');
        const upBtnEl = document.getElementById('updateCheckBtn');
        if (!staticIconsInitialized) {
          mdEl.innerHTML = isBoard ? ICON_EXPORT : ICON_MD;
          if (editTitleBtn) editTitleBtn.innerHTML = ICON_EDIT;
          refreshEl.innerHTML = ICON_REFRESH;
          document.getElementById('lblAll').innerHTML = ICON_LENS_ALL;
          const lblQaEl = document.getElementById('lblQa');
          if (lblQaEl) lblQaEl.innerHTML = ICON_QA;
          document.getElementById('lblConc').innerHTML = ICON_DECIDED;
          document.getElementById('lblOpen').innerHTML = ICON_OPEN;
          if (upBtnEl) upBtnEl.innerHTML = ICON_UPDATE;
          const refineBtnInit = document.getElementById('refineBtn');
          if (refineBtnInit) refineBtnInit.innerHTML = ICON_REFINE;
          staticIconsInitialized = true;
        }
        mdEl.innerHTML = isBoard ? ICON_EXPORT : ICON_MD;
        mdEl.title = isBoard ? i18n.exportBoard : i18n.copyMd;
        mdEl.setAttribute('aria-label', mdEl.title);
        mdEl.setAttribute('aria-expanded', isBoard && state.exportPopoverOpen ? 'true' : 'false');
        const foldEl = document.getElementById('foldAllBtn');
        if (lastFoldIconState !== state.foldAllChildren) {
          foldEl.innerHTML = state.foldAllChildren ? ICON_UNFOLD_ALL : ICON_FOLD_ALL;
          lastFoldIconState = state.foldAllChildren;
        }
        foldEl.title = state.foldAllChildren ? i18n.unfoldSub : i18n.foldSub;
        refreshEl.title = i18n.refresh;
        refreshEl.disabled = IS_SIDEBAR_BOARD && isGlobal ? false : !isBound;
        refreshEl.classList.toggle('is-busy', state.busy || (IS_SIDEBAR_BOARD && isGlobal && state.globalLoading));
        const refineEl = document.getElementById('refineBtn');
        const globalSt = (state.globalBoard && state.globalBoard.globalStats) || {};
        const canGlobalRefine = isGlobal && Boolean(state.globalCanSynthesize) && (globalSt.totalSessions || 0) >= 2;
        if (isGlobal && canGlobalRefine) {
          refineEl.style.display = '';
          refineEl.title = state.globalSynthesizing ? i18n.globalSynthesizing : i18n.globalRefineTip;
          refineEl.setAttribute('aria-label', refineEl.title);
          refineEl.disabled = state.globalSynthesizing;
          refineEl.classList.toggle('is-refining', state.globalSynthesizing);
          refineEl.classList.toggle('is-accent', !state.globalHasSynthesis || Boolean(state.globalBoard && state.globalBoard.synthesisStale));
        } else if (!isGlobal && isBound && state.nodes.length > 0) {
          refineEl.style.display = '';
          refineEl.title = state.refining
            ? i18n.refining
            : state.refined && state.hasUnrefinedTurns
              ? i18n.refineIncrementalTip
              : i18n.refine;
          refineEl.title += ' · ' + i18n.autoRefineTip;
          refineEl.setAttribute('aria-label', refineEl.title);
          refineEl.disabled = state.busy || state.refining;
          refineEl.classList.toggle('is-refining', state.refining);
          refineEl.classList.toggle('is-accent', !state.refined || state.hasUnrefinedTurns);
        } else {
          refineEl.style.display = 'none';
        }
        document.getElementById('lensAllBtn').title = i18n.all;
        const lensQaBtn = document.getElementById('lensQaBtn');
        if (lensQaBtn) lensQaBtn.title = i18n.qaTip;
        document.getElementById('lensConcBtn').title = i18n.conc;
        document.getElementById('lensOpenBtn').title = i18n.open;
        document.getElementById('searchInput').setAttribute('placeholder', '/');
        document.getElementById('searchInput').title = i18n.search;

        const nodes = state.nodes || [];
        const indexes = computeDerivedIndexes(nodes);

        const ffBar = document.getElementById('fileFilterBar');
        const ffText = document.getElementById('fileFilterText');
        if (ffBar && ffText) {
          if (state.fileFilter) {
            const cnt = (indexes.fileToNodes.get(state.fileFilter) || []).length;
            ffText.textContent = `${i18n.filterFilePrefix}${state.fileFilter} (${cnt})`;
            ffBar.classList.add('visible');
          } else {
            ffBar.classList.remove('visible');
          }
        }

        const counts = indexes.counts || { countableCount: nodes.length, qaCount: 0, concCount: 0, openOrStaleCount: 0 };
        document.getElementById('cntAll').textContent = String(counts.countableCount);
        const cntQaEl = document.getElementById('cntQa');
        if (cntQaEl) cntQaEl.textContent = String(counts.qaCount);
        document.getElementById('cntConc').textContent = String(counts.concCount);
        document.getElementById('cntOpen').textContent = String(counts.openOrStaleCount);

        const activeUp =
          state.updateInfo && state.updateInfo.latestVersion && state.updateInfo.latestVersion !== state.dismissedUpdateVersion
            ? state.updateInfo
            : null;
        const dismissedUp = !activeUp && state.dismissedUpdateInfo && state.dismissedUpdateInfo.latestVersion
          ? state.dismissedUpdateInfo
          : null;
        if (upBtnEl) {
          upBtnEl.classList.toggle('has-update', Boolean(activeUp));
          upBtnEl.classList.toggle('has-dismissed-update', Boolean(dismissedUp));
          upBtnEl.classList.toggle('is-checking', state.updateChecking);
          upBtnEl.setAttribute('aria-expanded', state.updatePopoverOpen ? 'true' : 'false');
          const upBtnTip = activeUp
            ? i18n.updateBtnNewTip(activeUp.latestVersion)
            : dismissedUp
              ? i18n.updateBtnDismissedTip(dismissedUp.latestVersion)
              : i18n.updateBtnTip(CLIENT_BUILD);
          upBtnEl.title = upBtnTip;
          upBtnEl.setAttribute('aria-label', upBtnTip);
        }

        const upPopEl = document.getElementById('updatePopover');
        if (upPopEl && typeof renderUpdatePopoverHtml === 'function') {
          const pop = renderUpdatePopoverHtml({ state, activeUp, dismissedUp, i18n, clientBuild: CLIENT_BUILD, escapeHtml });
          upPopEl.style.display = pop.visible ? 'flex' : 'none';
          upPopEl.innerHTML = pop.html;
        }

        const expPopEl = document.getElementById('exportPopover');
        if (expPopEl) {
          if (isBoard && state.exportPopoverOpen) {
            expPopEl.style.display = 'flex';
            expPopEl.innerHTML = renderExportPopoverHtml(i18n);
          } else {
            expPopEl.style.display = 'none';
            expPopEl.innerHTML = '';
          }
        }

        const upBar = document.getElementById('updateBar');
        if (upBar && typeof renderUpdateBarHtml === 'function') {
          const bar = renderUpdateBarHtml({ activeUp, i18n, clientBuild: CLIENT_BUILD, escapeHtml });
          upBar.style.display = bar.visible ? 'flex' : 'none';
          upBar.innerHTML = bar.html;
        }

        const spBar = document.getElementById('swarmParentBar');
        if (state.swarmParent && state.swarmParent.coordinatorId) {
          spBar.style.display = 'flex';
          spBar.innerHTML = `<span style="display:inline-flex;align-items:center;gap:5px;">${ICON_SWARM}<span>${escapeHtml(state.swarmParent.memberName || i18n.workerFallback)}</span></span><button class="open-conv-btn" style="opacity:1;" data-open-conv="${escapeHtml(state.swarmParent.coordinatorId)}" title="${escapeHtml(i18n.backToCoordinator)}" aria-label="${escapeHtml(i18n.backToCoordinator)}">${ICON_EXTERNAL}</button>`;
        } else {
          spBar.style.display = 'none';
        }

        if (isBoard) {
          state._treeDomStale = true;
        } else {
          state._treeDomStale = false;
          const treeIcons = {
            CHEVRON_DOWN,
            CHEVRON_RIGHT,
            OPEN_RING_SVG,
            ICON_REFRESH,
            ICON_TOPIC,
            ICON_DECIDED,
            ICON_OPEN,
            ICON_STALE,
            ICON_EXTERNAL,
            ICON_PIN,
            ICON_PIN_FILLED,
            ICON_QUOTE,
            ICON_FOLD_ONE,
            ICON_UNFOLD_ONE,
            ICON_FILE,
            ICON_ZIPPER,
            ICON_PLAN,
            getStatusMeta,
            isOpenStatus,
            renderStatusSvg
          };
          const bannerEl = document.getElementById('resumeBanner');
          if (bannerEl && typeof renderResumeBannerHtml === 'function') {
            const rbOut = renderResumeBannerHtml({
              resumeBanner: state.resumeBanner,
              detail: state.detail,
              i18n,
              icons: treeIcons,
              formatTurn,
              escapeHtml
            });
            const branches = state.showThreadPicker ? [] : state.nodes.filter(isBranchNode);
            const tracker = branches.length ? renderBranchTrackerHtml({
              entries: state.branchTrackerOpen ? rankBranches(branches) : [],
              counts: branchCounts(branches), expanded: state.branchTrackerOpen,
              formatTurn, escapeHtml, i18n, icons: treeIcons
            }) : '';
            const scrollTop = bannerEl.querySelector('.branch-list')?.scrollTop || 0;
            bannerEl.style.display = rbOut.visible || tracker ? 'flex' : 'none';
            bannerEl.className = rbOut.className;
            bannerEl.innerHTML = rbOut.html + tracker;
            const list = bannerEl.querySelector('.branch-list');
            if (list) list.scrollTop = scrollTop;
          }

          const treeOpenCtx = computeActiveOpenCtx(state.nodes);
          function subtreeHasMatch(node) {
            if (matchesNode(node, treeOpenCtx)) return true;
            return (indexes.childrenMap.get(node.id) || []).some(subtreeHasMatch);
          }

          state.visibleOrderIds = [];
          const container = document.getElementById('treeContainer');
          if ((!isBound || state.showThreadPicker) && canPickThread) {
            container.innerHTML = typeof renderThreadPickerHtml === 'function'
              ? renderThreadPickerHtml({ state, i18n, icons: treeIcons, formatRelTime, escapeHtml })
              : '';
          } else if (!isBound) {
            container.innerHTML = `<div class="empty-state">${i18n.unbound}</div>`;
          } else if (nodes.length === 0) {
            container.innerHTML = `<div class="empty-state">${i18n.emptyWait}</div>`;
          } else {
            const roots = (indexes.childrenMap.get('__root__') || []).filter(subtreeHasMatch);
            if (roots.length === 0) {
              const isEmptyQa = state.lens === 'qa' && !state.query.trim() && !state.fileFilter;
              container.innerHTML = `<div class="empty-state">${isEmptyQa ? i18n.qaEmpty : i18n.emptyFilter}</div>`;
            } else if (typeof renderOutlineTreeHtml === 'function') {
              const treeOut = renderOutlineTreeHtml({
                roots,
                state,
                indexes,
                i18n,
                icons: treeIcons,
                helpers: {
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
                }
              });
              state.visibleOrderIds = treeOut.visibleOrderIds;
              container.innerHTML = treeOut.html;
            }
          }

        if (state._resetTreeScrollTop) {
          container.scrollTop = 0;
          state._resetTreeScrollTop = false;
        }

        const linkedIds = getActiveLinkedNodeIds(indexes);
        const rulerResult = attentionRuler.render({
          payload: { ruler: state.ruler, nodes },
          nodes,
          highlightedId: state.highlightedId,
          linkedNodeIds: linkedIds,
          detail: state.detail,
          isBound,
          lang: state.lang,
          i18n,
          scrollToEnd: state._scrollRulerToEnd,
          hasInitializedScroll: state.hasInitializedScroll
        });
        if (rulerResult.scrolledToEnd) {
          if (!state.hasInitializedScroll) {
            state.hasInitializedScroll = true;
          }
          state._scrollRulerToEnd = false;
        }
        syncInteractiveClasses(indexes);
        attentionRuler.updateViewportRail();
        }

        const filterStateKey = `${state.lens}|${state.query}|${state.fileFilter}`;
        if (isGlobal && thoughtBoard) {
          state.pendingBranchSession = '';
          thoughtBoard.render({
            board: state.globalBoard,
            conversationId: state.conversationId,
            boardFilterKey: `${state.globalBoard?.scopeKey || state.globalScope}:${state.globalTimeWindow}:${state.globalFilter}`,
            sessionTitle: getEffectiveBoardTitle(i18n),
            lang: state.lang,
            isBound: true,
            nodesCount: state.globalBoard && Array.isArray(state.globalBoard.cards) ? state.globalBoard.cards.length : 0,
            isFilterActive: false,
            filterStateKey: '',
            matchesCard: () => true,
            isRefining: state.globalSynthesizing,
            canGlobalRefine: Boolean(state.globalCanSynthesize) && ((state.globalBoard && state.globalBoard.globalStats && state.globalBoard.globalStats.totalSessions) || 0) >= 2,
            isStreamingPreview: false,
            drillContext: null
          });
        } else if (isBoard && thoughtBoard) {
          const previewBoard =
            state.refining && state.refineProgress && state.refineProgress.previewPayload
              ? state.refineProgress.previewPayload.board
              : null;
          thoughtBoard.render({
            board: previewBoard || state.board,
            conversationId: state.conversationId,
            sessionTitle: livePreviewTitle || state.title || i18n.defaultTitle,
            lang: state.lang,
            isBound,
            nodesCount: nodes.length,
            isFilterActive: Boolean(state.lens !== 'all' || state.query.trim() || state.fileFilter),
            filterStateKey,
            matchesCard: matchesNode,
            isRefining: state.refining,
            isStreamingPreview: Boolean(previewBoard),
            drillContext:
              state.drilledSessionId
                ? {
                    rootLabel: i18n.boardGlobalRoot,
                    sessionTitle: livePreviewTitle || state.title || state.drilledSessionId.slice(0, 12)
                  }
                : null
          });
          if (!previewBoard && state.board && state.pendingBranchSession &&
              state.pendingBranchSession === state.drilledSessionId && state.pendingBranchSession === state.conversationId) {
            const first = rankBranches(state.nodes.filter(isBranchNode))[0];
            if (first) {
              state.pendingBranchSession = '';
              thoughtBoard.focusNode(first.node.id);
            }
          }
        }
      }

      document.addEventListener('keydown', (e) => {
        if (e.isComposing) return;
        const activeEl = document.activeElement;
        const activeTag = activeEl && activeEl.tagName;
        if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT' || (activeEl && activeEl.isContentEditable)) {
          if (e.key === 'Escape') {
            state.query = '';
            document.getElementById('searchInput').value = '';
            document.activeElement.blur();
            render();
          }
          return;
        }
        if (e.key === 'Escape' && (state.exportPopoverOpen || state.updatePopoverOpen || state.menuNodeId || state.statusPickerNodeId || state.fileFilter || ((state.viewMode === 'board' || state.viewMode === 'global') && thoughtBoard && (thoughtBoard.hasPopoverOpen() || thoughtBoard.hasInspectorOpen())))) {
          if (state.exportPopoverOpen) {
            state.exportPopoverOpen = false;
            render();
            return;
          }
          if (state.updatePopoverOpen) {
            state.updatePopoverOpen = false;
            render();
            return;
          }
          if ((state.viewMode === 'board' || state.viewMode === 'global') && thoughtBoard && thoughtBoard.closePopovers()) {
            return;
          }
          if ((state.viewMode === 'board' || state.viewMode === 'global') && thoughtBoard && thoughtBoard.closeInspector()) {
            return;
          }
          state.menuNodeId = null;
          state.statusPickerNodeId = null;
          attentionRuler.closeZipperPopover();
          render();
          return;
        }
        if (e.key === '/') {
          e.preventDefault();
          document.getElementById('searchInput').focus();
          return;
        }
        if ((e.key === 'b' || e.key === 'B') && !e.metaKey && !e.ctrlKey && !e.altKey) {
          e.preventDefault();
          if (state.drilledSessionId && state.viewMode === 'board') {
            exitDrilledSession();
          } else if (!IS_SIDEBAR_BOARD) {
            setViewMode(state.viewMode === 'board' ? 'tree' : 'board');
          }
          return;
        }
        if (state.viewMode === 'board' || state.viewMode === 'global') {
          if (!e.metaKey && !e.ctrlKey && !e.altKey) {
            if (e.key === 'ArrowLeft') {
              e.preventDefault();
              if (thoughtBoard && typeof thoughtBoard.stepCard === 'function') thoughtBoard.stepCard(-1);
            } else if (e.key === 'ArrowRight') {
              e.preventDefault();
              if (thoughtBoard && typeof thoughtBoard.stepCard === 'function') thoughtBoard.stepCard(1);
            } else if (e.key === '0' || e.key === 'f' || e.key === 'F') {
              e.preventDefault();
              if (thoughtBoard) thoughtBoard.fitView({ animate: true, resetFocus: true });
            } else if (e.key === 'g' || e.key === 'G' || e.key === 'c' || e.key === 'C') {
              e.preventDefault();
              if (thoughtBoard && typeof thoughtBoard.focusCurrent === 'function') thoughtBoard.focusCurrent();
            } else if (e.key === 'p' || e.key === 'P') {
              e.preventDefault();
              if (thoughtBoard && typeof thoughtBoard.focusNextPivot === 'function') thoughtBoard.focusNextPivot();
            } else if (e.key === 'a' || e.key === 'A' || e.key === '!') {
              e.preventDefault();
              if (thoughtBoard && typeof thoughtBoard.focusNextAttention === 'function') thoughtBoard.focusNextAttention();
            } else if (e.key === 'o' || e.key === 'O') {
              e.preventDefault();
              if (thoughtBoard && typeof thoughtBoard.focusOutcome === 'function') thoughtBoard.focusOutcome();
            } else if (e.key === '[') {
              e.preventDefault();
              if (thoughtBoard && typeof thoughtBoard.focusAdjacentBlock === 'function') thoughtBoard.focusAdjacentBlock(-1);
            } else if (e.key === ']') {
              e.preventDefault();
              if (thoughtBoard && typeof thoughtBoard.focusAdjacentBlock === 'function') thoughtBoard.focusAdjacentBlock(1);
            }
          }
          return;
        }
        const order = state.visibleOrderIds;
        if (!order.length) return;
        const curIdx = order.indexOf(state.highlightedId);
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          jumpToNode(order[Math.min(order.length - 1, curIdx + 1)]);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          jumpToNode(order[Math.max(0, curIdx <= 0 ? 0 : curIdx - 1)]);
        } else if (e.key === 'Enter' && state.highlightedId) {
          clearPendingTitleClick();
          toggleTitleRowFold(state.highlightedId);
        }
      });

      document.addEventListener('mousedown', (e) => {
        if (!state.exportPopoverOpen && !state.menuNodeId && !state.statusPickerNodeId && !state.updatePopoverOpen) return;
        let changed = false;
        if (state.exportPopoverOpen && !(e.target && e.target.closest && e.target.closest('.export-popover, #copyMdQuickBtn'))) {
          state.exportPopoverOpen = false;
          changed = true;
        }
        if (state.updatePopoverOpen && !(e.target && e.target.closest && e.target.closest('.update-popover, #updateCheckBtn'))) {
          state.updatePopoverOpen = false;
          changed = true;
        }
        if (state.menuNodeId && !(e.target && e.target.closest && e.target.closest('.inline-actionbar, .more-btn'))) {
          state.menuNodeId = null;
          changed = true;
        }
        if (state.statusPickerNodeId && !(e.target && e.target.closest && e.target.closest('.status-picker, .status-icon-btn'))) {
          state.statusPickerNodeId = null;
          changed = true;
        }
        if (changed) render();
      });

      document.addEventListener('contextmenu', (e) => {
        const card = e.target && e.target.closest && e.target.closest('[data-card-node]');
        if (!card) return;
        e.preventDefault();
        e.stopPropagation();
        state.statusPickerNodeId = null;
        state.menuNodeId = card.getAttribute('data-card-node');
        render();
      });

      const treeContainerEl = document.getElementById('treeContainer');
      if (treeContainerEl) {
        treeContainerEl.addEventListener('mouseover', (e) => {
          const fEl = e.target && e.target.closest && e.target.closest('[data-file-hover]');
          const nextFile = fEl ? fEl.getAttribute('data-file-hover') : '';
          const card = e.target && e.target.closest && e.target.closest('[data-card-node]');
          const nextNode = card ? card.getAttribute('data-card-node') : null;
          if (nextFile !== state.hoveredFile || nextNode !== state.hoveredNodeId) {
            state.hoveredFile = nextFile;
            state.hoveredNodeId = nextNode;
            syncInteractiveClasses(computeDerivedIndexes(state.nodes));
          }
        });
        treeContainerEl.addEventListener('mouseleave', () => {
          if (state.hoveredFile || state.hoveredNodeId) {
            state.hoveredFile = '';
            state.hoveredNodeId = null;
            syncInteractiveClasses(computeDerivedIndexes(state.nodes));
          }
        });
      }

      document.addEventListener('click', (e) => {
        const expCloseEl = e.target.closest('[data-export-close]');
        if (expCloseEl) {
          state.exportPopoverOpen = false;
          render();
          return;
        }
        const expFmtEl = e.target.closest('[data-export-fmt]');
        if (expFmtEl) {
          const fmt = expFmtEl.getAttribute('data-export-fmt');
          const mode = expFmtEl.getAttribute('data-export-mode') || 'save';
          void handleBoardExport(fmt, mode);
          return;
        }
        const upCloseEl = e.target.closest('[data-update-close]');
        if (upCloseEl) {
          state.updatePopoverOpen = false;
          render();
          return;
        }
        const upRecheckEl = e.target.closest('[data-update-recheck]');
        if (upRecheckEl) {
          void handleCheckUpdate();
          return;
        }
        const upCopyEl = e.target.closest('[data-update-copy]');
        if (upCopyEl) {
          insertUpgradePrompt(getActiveOrDismissedUpdate());
          return;
        }
        const upOpenEl = e.target.closest('[data-update-open]');
        if (upOpenEl) {
          const up = getActiveOrDismissedUpdate();
          const releaseUrl = (up && up.releaseUrl) || '';
          if (window.sidecar && window.sidecar.ui && typeof window.sidecar.ui.openRelease === 'function') {
            void window.sidecar.ui.openRelease(releaseUrl);
          } else {
            void apiFetch('/api/action', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'open_release', conversationId: state.conversationId || '', url: releaseUrl })
            }).catch(() => {});
          }
          showToast(t().updateOpened);
          return;
        }
        const upDismissEl = e.target.closest('[data-update-dismiss]');
        if (upDismissEl) {
          const up = state.updateInfo;
          const ver = (up && up.latestVersion) || '';
          if (ver) {
            state.dismissedUpdateVersion = ver;
            state.dismissedUpdateInfo = { ...up, dismissed: true };
            state.updateInfo = null;
            render();
            void apiFetch('/api/action', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'dismiss_update', conversationId: state.conversationId || '', version: ver })
            }).catch(() => {});
          }
          return;
        }
        const bindThreadEl = e.target.closest('[data-bind-thread]');
        if (bindThreadEl) {
          const tid = bindThreadEl.getAttribute('data-bind-thread');
          if (tid) {
            if (window.sidecar && typeof window.sidecar.bindConversationId === 'function') {
              window.sidecar.bindConversationId(tid);
            } else {
              applyBoundConversationId(tid);
            }
          }
          return;
        }
        const reloadThreadsEl = e.target.closest('[data-reload-threads]');
        if (reloadThreadsEl) {
          void loadAvailableThreads();
          return;
        }
        const clearFileEl = e.target.closest('#clearFileFilterBtn');
        if (clearFileEl) {
          state.fileFilter = '';
          render();
          return;
        }
        const fileFilterEl = e.target.closest('[data-file-filter]');
        if (fileFilterEl) {
          const fp = fileFilterEl.getAttribute('data-file-filter');
          state.fileFilter = state.fileFilter === fp ? '' : fp;
          render();
          return;
        }
        const foldToggleEl = e.target.closest('[data-fold-toggle]');
        if (foldToggleEl) {
          clearPendingTitleClick();
          toggleTitleRowFold(foldToggleEl.getAttribute('data-fold-toggle'));
          return;
        }
        const elevateEl = e.target.closest('[data-elevate-d3]');
        if (elevateEl) {
          clearPendingTitleClick();
          const id = elevateEl.getAttribute('data-elevate-d3');
          markWakeupRead(id);
          state.nodeDensityOverrides.set(id, 3);
          state.highlightedId = id;
          render();
          return;
        }
        const rawToggleEl = e.target.closest('[data-raw-toggle]');
        if (rawToggleEl) {
          const id = rawToggleEl.getAttribute('data-raw-toggle');
          if (state.expandedRawIds.has(id)) state.expandedRawIds.delete(id);
          else state.expandedRawIds.add(id);
          render();
          return;
        }
        const longToggleEl = e.target.closest('[data-long-toggle]');
        if (longToggleEl) {
          const id = longToggleEl.getAttribute('data-long-toggle');
          if (state.longTextExpandedIds.has(id)) state.longTextExpandedIds.delete(id);
          else state.longTextExpandedIds.add(id);
          render();
          return;
        }
        const statusCloseEl = e.target.closest('[data-status-close]');
        if (statusCloseEl) {
          state.statusPickerNodeId = null;
          render();
          return;
        }
        const statusSetEl = e.target.closest('[data-status-set]');
        if (statusSetEl) {
          clearPendingTitleClick();
          const stVal = statusSetEl.getAttribute('data-status-set');
          const id = statusSetEl.getAttribute('data-status-node');
          state.statusPickerNodeId = null;
          void markNode(id, { status: stVal });
          render();
          return;
        }
        const statusTriggerEl = e.target.closest('[data-status-trigger]');
        if (statusTriggerEl) {
          clearPendingTitleClick();
          const id = statusTriggerEl.getAttribute('data-status-trigger');
          const node = state.nodes.find((n) => n.id === id);
          if (e.shiftKey && node) {
            state.statusPickerNodeId = null;
            void markNode(id, { status: nextStatus(node.status || 'TODO') });
          } else {
            state.menuNodeId = null;
            state.statusPickerNodeId = state.statusPickerNodeId === id ? null : id;
          }
          render();
          return;
        }
        const abEl = e.target.closest('[data-ab-action]');
        if (abEl) {
          const action = abEl.getAttribute('data-ab-action');
          const id = abEl.getAttribute('data-ab-node');
          const node = state.nodes.find((n) => n.id === id);
          state.menuNodeId = null;
          if (node) {
            if (action === 'status') {
              state.statusPickerNodeId = id;
            } else if (action === 'pin') {
              void markNode(id, { pinned: !node.pinned });
            } else if (action === 'imp') {
              const val = Number(abEl.getAttribute('data-ab-val') || 0);
              void markNode(id, { importance: val });
            } else if (action === 'quote') {
              quoteToComposer(node, '', '');
            } else if (action === 'fold') {
              toggleTitleRowFold(id);
              return;
            }
          }
          render();
          return;
        }
        const moreMenuEl = e.target.closest('[data-more-menu]');
        if (moreMenuEl) {
          const id = moreMenuEl.getAttribute('data-more-menu');
          state.statusPickerNodeId = null;
          state.menuNodeId = state.menuNodeId === id ? null : id;
          render();
          return;
        }
        if (e.target.closest('[data-toggle-branches]')) {
          state.branchTrackerOpen = !state.branchTrackerOpen;
          render();
          document.querySelector('[data-toggle-branches]')?.focus({ preventScroll: true });
          return;
        }
        const openConvEl = e.target.closest('[data-open-conv]');
        if (openConvEl) {
          const cid = openConvEl.getAttribute('data-open-conv');
          const child = state.nodes.find(n => n.branchMeta?.conversationId === cid);
          if (child && markWakeupRead(child.id)) render();
          openConversationInHost(cid);
          return;
        }
        const openFileEl = e.target.closest('[data-open-file]');
        if (openFileEl) {
          openFileInHost(openFileEl.getAttribute('data-open-file'));
          return;
        }
        const jumpEl = e.target.closest('[data-jump]');
        if (jumpEl && !e.target.closest('[data-ev-toggle]') && !e.target.closest('[data-more-menu]') && !e.target.closest('[data-open-conv]')) {
          state.branchTrackerOpen = false;
          jumpToNode(jumpEl.getAttribute('data-jump'));
          return;
        }
        const foldEl = e.target.closest('[data-fold-id]');
        if (foldEl) {
          clearPendingTitleClick();
          toggleTitleRowFold(foldEl.getAttribute('data-fold-id'));
          return;
        }
        const moreEl = e.target.closest('[data-more-id]');
        if (moreEl) {
          state.expandedMoreIds.add(moreEl.getAttribute('data-more-id'));
          render();
          return;
        }
        const lessEl = e.target.closest('[data-less-id]');
        if (lessEl) {
          state.expandedMoreIds.delete(lessEl.getAttribute('data-less-id'));
          render();
          return;
        }
        const evEl = e.target.closest('[data-ev-toggle]');
        if (evEl) {
          const id = evEl.getAttribute('data-ev-toggle');
          if (state.expandedEvidenceIds.has(id)) state.expandedEvidenceIds.delete(id);
          else state.expandedEvidenceIds.add(id);
          render();
          return;
        }
        const titleRowEl = e.target.closest('[data-title-row]');
        if (
          titleRowEl &&
          !e.target.closest('[data-fold-toggle], [data-status-trigger], .status-picker, [data-fold-id], [data-ev-toggle], [data-more-menu], [data-open-conv]')
        ) {
          const targetId = titleRowEl.getAttribute('data-title-row');
          if (e.detail >= 2) {
            clearPendingTitleClick();
            return;
          }
          if (e.detail === 0) {
            clearPendingTitleClick();
            toggleTitleRowFold(targetId);
            return;
          }
          const prevId = titleClickPendingId;
          clearPendingTitleClick();
          if (prevId && prevId !== targetId) {
            toggleTitleRowFold(prevId);
          }
          titleClickPendingId = targetId;
          titleClickTimer = setTimeout(() => {
            titleClickTimer = null;
            titleClickPendingId = null;
            toggleTitleRowFold(targetId);
          }, TITLE_CLICK_DELAY_MS);
          return;
        }
        const lensBtn = e.target.closest('[data-lens]');
        if (lensBtn) {
          state.lens = lensBtn.getAttribute('data-lens');
          document.querySelectorAll('.lens-btn').forEach((b) => {
            b.classList.toggle('active', b.getAttribute('data-lens') === state.lens);
          });
          render();
          return;
        }
        const gScopeEl = e.target.closest('[data-g-scope]');
        if (gScopeEl) {
          const next = gScopeEl.getAttribute('data-g-scope');
          state.userChoseGlobalScope = true;
          if (next && next !== state.globalScope) {
            state.globalScope = next;
            pendingGlobalAutoRefineOnEntry = false;
            applyGlobalSnapshot({});
            render();
            void fetchGlobalOutline();
          }
          return;
        }
        const gChoresEl = e.target.closest('[data-g-chores]');
        if (gChoresEl) {
          state.globalIncludeChores = !state.globalIncludeChores;
          void fetchGlobalOutline();
          renderGlobalFilterBar();
          return;
        }
        const gTimeEl = e.target.closest('[data-g-time]');
        if (gTimeEl) {
          const next = gTimeEl.getAttribute('data-g-time');
          if (next && next !== state.globalTimeWindow) {
            state.globalTimeWindow = next;
            void fetchGlobalOutline();
            renderGlobalFilterBar();
          }
          return;
        }
        const gFilterEl = e.target.closest('[data-g-filter]');
        if (gFilterEl) {
          const next = gFilterEl.getAttribute('data-g-filter');
          if (next && next !== state.globalFilter) {
            state.globalFilter = next;
            void fetchGlobalOutline();
            renderGlobalFilterBar();
          }
          return;
        }
        const gCmdEl = e.target.closest('[data-g-cmd]');
        if (gCmdEl) {
          const cmd = gCmdEl.getAttribute('data-g-cmd');
          const currentId = state.globalBoard?.splitFocusId || state.conversationId;
          if (cmd === 'focus-current' && thoughtBoard && currentId) {
            thoughtBoard.focusBlock(`gblk:${currentId}`);
          } else if (cmd === 'copy-md') {
            if (state.globalMarkdown) {
              copyFallback(state.globalMarkdown);
              showToast(t().globalCopiedMd);
            }
          } else if (cmd === 'synthesize') {
            void handleGlobalSynthesize();
          } else if (cmd === 'exit-drill') {
            exitDrilledSession();
          } else if (cmd === 'open-drilled' && state.drilledSessionId) {
            openConversationInHost(state.drilledSessionId);
          }
          return;
        }
        const viewBtn = e.target.closest('[data-view]');
        if (viewBtn) {
          setViewMode(viewBtn.getAttribute('data-view'));
        }
      });

      document.addEventListener('dblclick', (e) => {
        const titleRowEl = e.target && e.target.closest && e.target.closest('[data-title-row]');
        if (
          !titleRowEl ||
          e.target.closest('[data-fold-toggle], [data-status-trigger], .status-picker, [data-fold-id], [data-ev-toggle], [data-more-menu], [data-open-conv]')
        ) {
          return;
        }
        e.preventDefault();
        clearPendingTitleClick();
        handleTitleRowDoubleClick(titleRowEl.getAttribute('data-title-row'));
      });

      let searchDebounceTimer = null;
      document.getElementById('searchInput').addEventListener('input', (e) => {
        const val = e.target.value || '';
        clearTimeout(searchDebounceTimer);
        if (!val) {
          state.query = '';
          render();
          return;
        }
        searchDebounceTimer = setTimeout(() => {
          state.query = val;
          render();
        }, 100);
      });

      document.getElementById('langToggleBtn').addEventListener('click', () => {
        const autoLang = resolveUiLocale({
          pref: 'auto',
          hostLocale: state.hostLocale,
          hostExplicit: state.hostLocaleExplicit,
          contentLocale: detectContentLocale(state.nodes, state.title),
          systemLocale
        });
        state.langPref = nextLangPref(state.langPref, state.lang, autoLang);
        saveLangPref(state.langPref);
        recomputeUiLang();
        render();
      });

      document.getElementById('copyMdQuickBtn').addEventListener('click', () => {
        if (state.viewMode === 'board' || state.viewMode === 'global') {
          state.exportPopoverOpen = !state.exportPopoverOpen;
          if (state.exportPopoverOpen) state.updatePopoverOpen = false;
          render();
          return;
        }
        copyFallback(buildLocalMarkdown());
        showToast(t().toastMdCopied);
      });

      const editTitleBtnEl = document.getElementById('editTitleBtn');
      if (editTitleBtnEl) {
        editTitleBtnEl.addEventListener('click', (e) => {
          e.stopPropagation();
          if (state.viewMode === 'global' || state.conversationId) {
            state.editingTitle = true;
            render();
          }
        });
      }

      document.getElementById('foldAllBtn').addEventListener('click', () => {
        clearPendingTitleClick();
        state.foldAllChildren = !state.foldAllChildren;
        if (state.foldAllChildren) {
          for (const n of state.nodes) {
            if (!n.parentId) state.collapsedIds.add(n.id);
          }
        } else {
          state.collapsedIds.clear();
        }
        render();
      });

      const updateCheckBtnEl = document.getElementById('updateCheckBtn');
      if (updateCheckBtnEl) {
        updateCheckBtnEl.addEventListener('click', () => {
          state.updatePopoverOpen = !state.updatePopoverOpen;
          if (state.updatePopoverOpen) state.exportPopoverOpen = false;
          render();
        });
      }

      document.getElementById('refreshBtn').addEventListener('click', () => { void handleRefreshClick(); });
      document.getElementById('refineBtn').addEventListener('click', (e) => {
        if (state.viewMode === 'global') void handleGlobalSynthesize();
        else void handleRefineClick(Boolean(e && e.shiftKey));
      });
      document.getElementById('sessionTitle').addEventListener('click', () => {
        if (state.editingTitle) return;
        if (!isCodexHostWithPicker() || !state.conversationId) return;
        state.showThreadPicker = !state.showThreadPicker;
        if (state.showThreadPicker) void loadAvailableThreads();
        else render();
      });
      document.getElementById('sessionTitle').addEventListener('dblclick', () => {
        if (state.editingTitle) return;
        if (!isCodexHostWithPicker() && (state.viewMode === 'global' || state.conversationId)) {
          state.editingTitle = true;
          render();
        }
      });

      setTimeout(function pollGlobalBoard() {
        setTimeout(pollGlobalBoard, state.globalScope === 'split' || (requestedView === 'auto' && !state.userChoseViewMode && !state.userChoseGlobalScope) ? 2000 : 6000);
        if (!panelVisible()) return;
        if (state.drilledSessionId) {
          if (state.globalScope === 'split') void fetchGlobalOutline(true);
          return;
        }
        if (state.globalScope === 'split') {
          const boundId = window.sidecar?.conversationId?.trim();
          if (!IS_SIDEBAR_BOARD && boundId && boundId !== state.conversationId) {
            applyBoundConversationId(boundId);
            return;
          }
        }
        if ((!state.globalSynthesizing || state.globalScope === 'split') &&
            (state.railOpen || state.viewMode === 'global')) void fetchGlobalOutline(true);
      }, 2000);

      let lastFocusSyncAt = 0;
      const FOCUS_SYNC_COOLDOWN_MS = 1500;
      window.addEventListener('focus', () => {
        const now = Date.now();
        if ((IS_SIDEBAR_BOARD || state.globalScope === 'split') && state.viewMode === 'global') {
          if (now - lastFocusSyncAt < FOCUS_SYNC_COOLDOWN_MS) return;
          lastFocusSyncAt = now;
          void fetchGlobalOutline();
          return;
        }
        if (!state.conversationId) return;
        if (now - lastFocusSyncAt < FOCUS_SYNC_COOLDOWN_MS) return;
        lastFocusSyncAt = now;
        idlePollStreak = 0;
        void fetchOutline(true, { useSince: true });
        scheduleNextPoll();
      });
      function onVisibilityChange() {
        if (!panelVisible()) {
          if (state.viewMode === 'global') wasHiddenInGlobalBoard = true;
          livePanel.stop();
          stopLivePoll();
          return;
        }
        if (IS_SIDEBAR_BOARD && state.viewMode === 'global') {
          const isReentry = wasHiddenInGlobalBoard;
          wasHiddenInGlobalBoard = false;
          const now = Date.now();
          if (isReentry) {
            lastFocusSyncAt = now;
            void enterGlobalView({ triggerAutoRefine: true });
          } else {
            if (pendingGlobalAutoRefineOnEntry && !state.globalLoading && state.globalBoard) {
              pendingGlobalAutoRefineOnEntry = false;
              maybeAutoRefineGlobalEntry();
            }
            if (now - lastFocusSyncAt >= FOCUS_SYNC_COOLDOWN_MS) {
              lastFocusSyncAt = now;
              void fetchGlobalOutline();
            }
          }
          stopLivePoll();
        } else if (state.conversationId) {
          if (state.viewMode === 'global') {
            const isReentry = wasHiddenInGlobalBoard;
            wasHiddenInGlobalBoard = false;
            if (isReentry) {
              void enterGlobalView({ triggerAutoRefine: true });
            } else if (pendingGlobalAutoRefineOnEntry && !state.globalLoading && state.globalBoard) {
              pendingGlobalAutoRefineOnEntry = false;
              maybeAutoRefineGlobalEntry();
            }
          }
          const now = Date.now();
          if (!livePanel.bound(state.conversationId) || now - lastFocusSyncAt >= FOCUS_SYNC_COOLDOWN_MS) {
            lastFocusSyncAt = now;
            idlePollStreak = 0;
            void fetchOutline(true, { useSince: true });
          } else if (state.viewMode === 'board' && state.lastLiveTurn) {
            observeLiveAndBoardAutoRefine(state.conversationId, state.lastLiveTurn);
          }
          startLivePoll();
        } else {
          stopLivePoll();
        }
      }
      document.addEventListener('visibilitychange', onVisibilityChange);
      window.addEventListener('pagehide', () => {
        livePanel.stop();
        stopLivePoll();
      });
      window.addEventListener('pageshow', onVisibilityChange);
      if (typeof IntersectionObserver === 'function') {
        new IntersectionObserver((entries) => {
          panelIntersecting = entries.some((entry) => entry.isIntersecting);
          onVisibilityChange();
        }).observe(document.querySelector('.app-shell'));
      }

      if (window.sidecar && typeof window.sidecar.getWorkspaceUris === 'function') {
        window.sidecar.getWorkspaceUris().then((uris) => {
          if (Array.isArray(uris) && uris.length > 0 && !state.hostWorkspaceRoot) {
            state.hostWorkspaceRoot = fileUriToPath(uris[0]);
          }
        }).catch(() => {});
      }

      if (IS_SIDEBAR_BOARD && state.viewMode === 'global') {
        render();
        if (document.visibilityState === 'visible') void enterGlobalView({ triggerAutoRefine: true });
        else wasHiddenInGlobalBoard = true;
      } else if (state.conversationId) {
        if (requestedView === 'split' || requestedView === 'global') {
          if (requestedView === 'split' || searchParams.get('scope') === 'all') {
            state.globalScope = requestedView === 'split' ? 'split' : 'all';
            state.userChoseGlobalScope = true;
          }
          setViewMode('global', { skipRender: true });
        }
        loadBoundOutline();
      } else {
        render();
      }
    })();
