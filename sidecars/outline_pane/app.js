    (function () {
      const CLIENT_BUILD = '1.9.1';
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
      function isUnreadWakeup(nodeOrItem) {
        if (!nodeOrItem || !nodeOrItem.unreadWakeup) return false;
        const readAt = state.readWakeupMap.get(nodeOrItem.id) || 0;
        const wakeupAt = Number(nodeOrItem.wakeupAt) || 0;
        if (readAt <= 0) return true;
        return wakeupAt > 0 && wakeupAt > readAt;
      }
      function markWakeupRead(nodeId) {
        const node = state.nodes.find((n) => n.id === nodeId);
        if (!node || !node.unreadWakeup) return false;
        if (!isUnreadWakeup(node)) return false;
        const stamp = Math.max(Date.now(), Number(node.wakeupAt) || 0);
        state.readWakeupMap.set(nodeId, stamp);
        persistReadWakeupMap(state.conversationId, state.readWakeupMap);
        return true;
      }

      function detectDefaultViewMode() {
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
        viewMode: IS_SIDEBAR_BOARD ? 'global' : detectDefaultViewMode(),
        userChoseViewMode: IS_SIDEBAR_BOARD,
        drilledSessionId: '',
        compactions: [],
        contextUsage: null,
        branchFileConflicts: {},
        refined: false,
        hasUnrefinedTurns: false,
        swarmParent: null,
        resumeBanner: null,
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
        globalScope: IS_SIDEBAR_BOARD ? 'all' : 'workspace',
        globalTimeWindow: IS_SIDEBAR_BOARD ? '7d' : 'today',
        globalFilter: 'all',
        globalBoard: null,
        globalMarkdown: '',
        globalLoading: false,
        globalSynthesizing: false,
        globalPartialSync: false,
        globalHasSynthesis: false,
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
      const sessionPayloadCache = new Map();
      const globalBoardCache = new Map();

      function lruMapSet(map, key, value, max) {
        if (map.has(key)) map.delete(key);
        else if (map.size >= max) {
          const oldest = map.keys().next().value;
          if (oldest !== undefined) map.delete(oldest);
        }
        map.set(key, value);
      }

      function pruneClientOutlineStorage(keepCount) {
        if (typeof localStorage === 'undefined') return;
        const entries = [];
        try {
          for (let i = 0; i < localStorage.length; i += 1) {
            const k = localStorage.key(i);
            if (!k || !k.startsWith(CLIENT_CACHE_PREFIX)) continue;
            let at = 0;
            try {
              const parsed = JSON.parse(localStorage.getItem(k) || '');
              at = Number(parsed && parsed.at) || 0;
            } catch (_) {}
            entries.push({ k, at });
          }
          if (entries.length <= keepCount) return;
          entries.sort((a, b) => b.at - a.at);
          for (const item of entries.slice(Math.max(0, keepCount))) {
            try { localStorage.removeItem(item.k); } catch (_) {}
          }
        } catch (_) {}
      }

      function readClientOutlineCache(convId) {
        const cid = String(convId || '').trim();
        if (!cid) return null;
        const mem = sessionPayloadCache.get(cid);
        if (mem && Array.isArray(mem.nodes)) {
          sessionPayloadCache.delete(cid);
          sessionPayloadCache.set(cid, mem);
          return mem;
        }
        try {
          if (typeof localStorage !== 'undefined') {
            const raw = localStorage.getItem(CLIENT_CACHE_PREFIX + cid);
            if (raw) {
              const hit = JSON.parse(raw);
              if (hit && hit.payload && Array.isArray(hit.payload.nodes)) {
                lruMapSet(sessionPayloadCache, cid, hit.payload, 16);
                return hit.payload;
              }
            }
          }
        } catch (_) {}
        return null;
      }

      function writeClientOutlineCache(convId, payload) {
        const cid = String(convId || '').trim();
        if (!cid || !payload || !Array.isArray(payload.nodes)) return;
        const slim = payload.markdown !== undefined ? { ...payload, markdown: undefined } : payload;
        lruMapSet(sessionPayloadCache, cid, slim, 16);
        try {
          if (typeof localStorage === 'undefined') return;
          const serialized = JSON.stringify({ at: Date.now(), payload: slim });
          if (serialized.length > CLIENT_CACHE_MAX_BYTES) return;
          const key = CLIENT_CACHE_PREFIX + cid;
          try {
            localStorage.setItem(key, serialized);
          } catch (_) {
            pruneClientOutlineStorage(Math.floor(CLIENT_CACHE_MAX / 2));
            try { localStorage.setItem(key, serialized); } catch (_) {}
          }
          pruneClientOutlineStorage(CLIENT_CACHE_MAX);
        } catch (_) {}
      }

      function getGlobalCacheKey() {
        return `${state.globalScope}:${state.globalTimeWindow}:${state.globalFilter}:${state.lang}:${state.conversationId || ''}:${state.workspace || state.hostWorkspaceRoot || ''}`;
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

        for (const n of nodes) {
          if (!n || n.isTopicGroup) continue;
          nonGroupCount += 1;
          if (isQuestionNode(n)) qaCount += 1;
          if (n.question || n.conclusion) concCount += 1;
          const effSt = getEffectiveStatus(n);
          if (
            n.isStale ||
            (n.isStatusManual
              ? isOpenStatus(effSt)
              : isOpenStatus(effSt) || (n.openItems && n.openItems.length > 0))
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
            if (n.question || n.conclusion) concCount += 1;
            const effSt = getEffectiveStatus(n);
            if (
              n.isStale ||
              (n.isStatusManual
                ? isOpenStatus(effSt)
                : isOpenStatus(effSt) || (n.openItems && n.openItems.length > 0))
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

      function applyBoundConversationId(nextConvId, initialPayload) {
        const cleanId = String(nextConvId || '').trim();
        if (!cleanId) return;
        const changed = cleanId !== state.conversationId;
        state.conversationId = cleanId;
        state.showThreadPicker = false;
        if (changed) {
          state.title = '';
          state.workspace = '';
          state.updatedAt = 0;
          state.nodes = [];
          state.ruler = null;
          state.flow = null;
          state.board = null;
          state.viewMode = IS_SIDEBAR_BOARD
            ? (state.drilledSessionId === cleanId ? 'board' : 'global')
            : detectDefaultViewMode();
          state.userChoseViewMode = IS_SIDEBAR_BOARD;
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
          void fetchGlobalOutline();
          return;
        }
        if (initialPayload && Array.isArray(initialPayload.nodes)) {
          ingestPayload(initialPayload);
        } else {
          const cached = readClientOutlineCache(cleanId);
          if (cached) {
            ingestPayload(cached, { fromCache: true });
            void fetchOutline(true, { useSince: true });
          } else {
            render();
            void fetchOutline(false);
          }
        }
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

      window.addEventListener('outline-host-bind', (e) => {
        const detail = (e && e.detail) || {};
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
          return;
        }
        if (!state.conversationId && isCodexHostWithPicker() && !Array.isArray(detail.threads)) {
          void loadAvailableThreads();
          return;
        }
        render();
      });

      function quoteTextToComposer(anchorText, uriSuffix, selectionText) {
        const i18n = t();
        if (window.sidecar && window.sidecar.ui && typeof window.sidecar.ui.addArtifactComment === 'function') {
          window.sidecar.ui.addArtifactComment({
            uri: `outline://${state.conversationId || 'session'}/${uriSuffix}`,
            comment: anchorText,
            selection: selectionText,
            pageTitle: state.title || i18n.defaultTitle,
            fallbackConversationId: state.conversationId || undefined
          });
        }
        copyFallback(anchorText);
      }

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
            ICON_TARGET,
            ICON_CHEVRON_DOWN: CHEVRON_DOWN,
            ICON_CHEVRON_RIGHT: CHEVRON_RIGHT,
            ICON_CHEVRON_LEFT,
            ICON_CHEVRON_UP,
            ICON_OVERVIEW_EXPAND,
            onDrillSession: IS_SIDEBAR_BOARD ? (sid) => enterDrilledSession(sid) : undefined,
            onExitDrill: IS_SIDEBAR_BOARD ? () => exitDrilledSession() : undefined,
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

      async function fetchGlobalOutline() {
        if (state.globalLoading) return;
        const gKey = getGlobalCacheKey();
        const cachedSnap = globalBoardCache.get(gKey);
        const restoredSig =
          cachedSnap && cachedSnap.board && cachedSnap.sig ? cachedSnap.sig : '';
        if (cachedSnap && cachedSnap.board) {
          state.globalBoard = cachedSnap.board;
          state.globalMarkdown = cachedSnap.markdown || '';
          state.globalPartialSync = Boolean(cachedSnap.partialSync);
          state.globalHasSynthesis = Boolean(cachedSnap.hasSynthesis);
          if (cachedSnap.host) state.globalHost = cachedSnap.host;
          if (state.viewMode === 'global') render();
        }
        state.globalLoading = true;
        renderGlobalFilterBar();
        try {
          const qs = new URLSearchParams({
            scope: state.globalScope,
            timeWindow: state.globalTimeWindow,
            filter: state.globalFilter,
            lang: state.lang
          });
          if (state.conversationId) qs.set('conversationId', state.conversationId);
          const ws = state.workspace || state.hostWorkspaceRoot || '';
          if (ws) qs.set('workspace', ws);
          if (restoredSig) qs.set('sinceSig', restoredSig);
          const res = await apiFetch(`/api/global-outline?${qs.toString()}`);
          const data = await res.json();
          if (data && data.ok && data.unchanged) {
            if (cachedSnap && data.globalSig) {
              cachedSnap.sig = data.globalSig;
            }
            return;
          }
          if (data && data.ok && data.value) {
            const val = data.value;
            state.globalBoard = val.board || null;
            state.globalMarkdown = val.markdown || '';
            state.globalPartialSync = Boolean(val.partialSync);
            state.globalHasSynthesis = Boolean(val.hasSynthesis);
            state.globalHost = val.host || '';
            lruMapSet(globalBoardCache, gKey, {
              sig: val.globalSig || '',
              board: state.globalBoard,
              markdown: state.globalMarkdown,
              partialSync: state.globalPartialSync,
              hasSynthesis: state.globalHasSynthesis,
              host: state.globalHost
            }, 8);
          }
        } catch (err) {
          showToast((err && err.message) || t().failed);
        } finally {
          state.globalLoading = false;
          if (state.viewMode === 'global') render();
        }
      }

      async function handleGlobalSynthesize() {
        if (state.globalSynthesizing || state.globalHost !== 'agy') return;
        state.globalSynthesizing = true;
        renderGlobalFilterBar();
        try {
          const gKey = getGlobalCacheKey();
          const res = await apiFetch('/api/global-action', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'synthesize',
              conversationId: state.conversationId || '',
              workspace: state.workspace || state.hostWorkspaceRoot || '',
              scope: state.globalScope,
              timeWindow: state.globalTimeWindow,
              filter: state.globalFilter,
              lang: state.lang
            })
          });
          const data = await res.json();
          if (data && data.ok && data.value) {
            const val = data.value;
            state.globalBoard = val.board || null;
            state.globalMarkdown = val.markdown || '';
            state.globalPartialSync = Boolean(val.partialSync);
            state.globalHasSynthesis = Boolean(val.hasSynthesis);
            state.globalHost = val.host || state.globalHost || '';
            globalBoardCache.clear();
            lruMapSet(globalBoardCache, gKey, {
              sig: val.globalSig || '',
              board: state.globalBoard,
              markdown: state.globalMarkdown,
              partialSync: state.globalPartialSync,
              hasSynthesis: state.globalHasSynthesis,
              host: state.globalHost
            }, 8);
            showToast(t().globalSynthesized);
          } else {
            showToast((data && data.error) || t().failed);
          }
        } catch (err) {
          showToast((err && err.message) || t().failed);
        } finally {
          state.globalSynthesizing = false;
          if (state.viewMode === 'global') render();
        }
      }

      function enterDrilledSession(sessionId) {
        const cleanId = String(sessionId || '').trim();
        if (!cleanId) return;
        state.drilledSessionId = cleanId;
        state.viewMode = 'board';
        state.userChoseViewMode = true;
        applyBoundConversationId(cleanId, null);
        if (thoughtBoard) {
          requestAnimationFrame(() => thoughtBoard.fitView({ resetFocus: true }));
        }
      }

      function exitDrilledSession() {
        stopLivePoll();
        stopRefineMonitors();
        state.drilledSessionId = '';
        state.conversationId = '';
        state.title = '';
        state.nodes = [];
        state.board = null;
        state.ruler = null;
        state.flow = null;
        state.refining = false;
        state.refineProgress = null;
        state.viewMode = 'global';
        state.userChoseViewMode = true;
        if (!state.globalBoard) {
          const cached = globalBoardCache.get(getGlobalCacheKey());
          if (cached && cached.board) {
            state.globalBoard = cached.board;
            state.globalMarkdown = cached.markdown || '';
            state.globalPartialSync = Boolean(cached.partialSync);
            state.globalHasSynthesis = Boolean(cached.hasSynthesis);
            if (cached.host) state.globalHost = cached.host;
          }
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
        const i18n = t();
        if (IS_SIDEBAR_BOARD && state.drilledSessionId && state.viewMode === 'board') {
          el.style.display = 'flex';
          el.innerHTML = [
            `<button type="button" class="global-action-btn" data-g-cmd="exit-drill">← ${escapeHtml(i18n.boardBackToGlobal)}</button>`,
            `<span class="global-stat-badge" style="overflow:hidden;text-overflow:ellipsis;max-width:48vw;">${escapeHtml(state.title || state.drilledSessionId.slice(0, 12))}</span>`,
            `<span style="flex:1;min-width:2px;"></span>`,
            `<button type="button" class="global-action-btn" data-g-cmd="open-drilled">${ICON_EXTERNAL || ''}<span>${escapeHtml(i18n.globalOpenSession)}</span></button>`
          ].join('');
          return;
        }
        if (state.viewMode !== 'global') {
          el.style.display = 'none';
          return;
        }
        const st = (state.globalBoard && state.globalBoard.globalStats) || {};
        const countText = typeof i18n.globalSessionsCount === 'function'
          ? i18n.globalSessionsCount(st.totalSessions || 0)
          : String(st.totalSessions || 0);
        const canSynthesize = state.globalHost === 'agy' && (st.totalSessions || 0) >= 2;
        el.style.display = 'flex';
        el.innerHTML = [
          `<div class="global-filter-group">`,
          `  <button type="button" class="global-pill-btn${state.globalScope === 'workspace' ? ' active' : ''}" data-g-scope="workspace">${escapeHtml(i18n.globalScopeWorkspace)}</button>`,
          `  <button type="button" class="global-pill-btn${state.globalScope === 'all' ? ' active' : ''}" data-g-scope="all">${escapeHtml(i18n.globalScopeAll)}</button>`,
          `</div>`,
          `<div class="global-filter-group">`,
          `  <button type="button" class="global-pill-btn${state.globalTimeWindow === 'today' ? ' active' : ''}" data-g-time="today">${escapeHtml(i18n.globalTimeToday)}</button>`,
          `  <button type="button" class="global-pill-btn${state.globalTimeWindow === '7d' ? ' active' : ''}" data-g-time="7d">${escapeHtml(i18n.globalTime7d)}</button>`,
          `</div>`,
          `<div class="global-filter-group">`,
          `  <button type="button" class="global-pill-btn${state.globalFilter === 'all' ? ' active' : ''}" data-g-filter="all">${escapeHtml(i18n.globalFilterAll)}</button>`,
          `  <button type="button" class="global-pill-btn is-warn${state.globalFilter === 'attention' ? ' active' : ''}" data-g-filter="attention">${escapeHtml(i18n.globalFilterAttention)}${st.attentionCount ? ` ${st.attentionCount}` : ''}</button>`,
          `  <button type="button" class="global-pill-btn is-conflict${state.globalFilter === 'conflicts' ? ' active' : ''}" data-g-filter="conflicts">${escapeHtml(i18n.globalFilterConflicts)}${st.conflictCount ? ` ${st.conflictCount}` : ''}</button>`,
          `</div>`,
          `<span class="global-stat-badge">${escapeHtml(countText)}</span>`,
          state.globalPartialSync ? `<span class="global-partial-badge">${escapeHtml(i18n.globalPartialSync)}</span>` : '',
          `<span style="flex:1;min-width:2px;"></span>`,
          state.conversationId ? `<button type="button" class="global-action-btn" data-g-cmd="focus-current" title="${escapeHtml(i18n.globalFocusCurrent)}">${ICON_TARGET || ''}<span>${escapeHtml(i18n.globalFocusCurrent)}</span></button>` : '',
          canSynthesize ? `<button type="button" class="global-action-btn" data-g-cmd="synthesize"${state.globalSynthesizing ? ' disabled' : ''}>${ICON_REFINE || ''}<span>${escapeHtml(state.globalSynthesizing ? i18n.globalSynthesizing : i18n.globalSynthesizeBtn)}</span></button>` : '',
          `<button type="button" class="global-action-btn" data-g-cmd="copy-md" title="${escapeHtml(i18n.globalCopyMd)}">${ICON_COPY || ''}</button>`
        ].join('');
      }

      function setViewMode(nextMode, { skipRender = false, userAction = true } = {}) {
        const mode = nextMode === 'global' ? 'global' : nextMode === 'board' ? 'board' : 'tree';
        if (userAction) state.userChoseViewMode = true;
        if (mode === state.viewMode && !skipRender) return;
        state.viewMode = mode;
        state.menuNodeId = null;
        state.statusPickerNodeId = null;
        if (mode === 'board' || mode === 'global') {
          attentionRuler.closeZipperPopover();
        }
        if (mode === 'global') {
          void fetchGlobalOutline();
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
        if (brs.length === 0 || brs.length !== (kids || []).length) return '';
        const running = brs.filter((b) => getEffectiveStatus(b) === 'DOING').length;
        return running > 0 ? `↳ ${brs.length} (${running}▶)` : `↳ ${brs.length}`;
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

      function apiFetch(url, opts) {
        if (window.sidecar && typeof window.sidecar.fetch === 'function') {
          return window.sidecar.fetch(url, opts);
        }
        return fetch(url, opts);
      }

      function fileUriToPath(uri) {
        if (!uri || typeof uri !== 'string' || !uri.startsWith('file://')) return '';
        try {
          let p = decodeURIComponent(uri.slice('file://'.length));
          if (/^\/[A-Za-z]:\//.test(p)) p = p.slice(1);
          return p;
        } catch {
          return '';
        }
      }

      function pathToFileUri(absPath) {
        const norm = String(absPath || '').replace(/\\/g, '/');
        if (!norm) return '';
        if (/^[A-Za-z]:\//.test(norm)) {
          const drive = norm.slice(0, 2);
          const rest = norm.slice(2).split('/').map(encodeURIComponent).join('/');
          return `file:///${drive}${rest}`;
        }
        const encoded = norm.split('/').map(encodeURIComponent).join('/');
        return `file://${encoded.startsWith('/') ? '' : '/'}${encoded}`;
      }

      function resolveAbsFilePath(relOrAbs) {
        const raw = String(relOrAbs || '').trim();
        if (!raw) return '';
        if (raw.startsWith('/') || /^[A-Za-z]:[\\/]/.test(raw)) return raw;
        const root = (state.workspace || state.hostWorkspaceRoot || '').replace(/[\\/]+$/, '');
        if (!root) return raw;
        return `${root}/${raw.replace(/^[./\\]+/, '')}`;
      }

      function openFileInHost(relOrAbs) {
        const abs = resolveAbsFilePath(relOrAbs);
        if (!abs) return;
        const base = basename(abs);
        const i18n = t();
        if (window.sidecar && window.sidecar.ui && typeof window.sidecar.ui.toggleAuxPane === 'function' && (abs.startsWith('/') || /^[A-Za-z]:[\\/]/.test(abs))) {
          const uri = pathToFileUri(abs);
          if (uri) {
            window.sidecar.ui.toggleAuxPane({ tabType: 'fileView', uri });
            showToast(i18n.openedFile(base));
            return;
          }
        }
        copyFallback(abs);
        showToast(i18n.copiedFile);
      }

      async function apiGetOutline({ sync = true, useSince = false } = {}) {
        if (!state.conversationId) return null;
        const qs = new URLSearchParams({
          conversationId: state.conversationId,
          lens: state.lens
        });
        if (sync) qs.set('sync', '1');
        if (useSince && state.updatedAt > 0) qs.set('since', String(state.updatedAt));
        const res = await apiFetch(`/api/outline?${qs.toString()}`, { method: 'GET' });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
          throw new Error(json.error || `HTTP ${res.status}`);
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
        idlePollStreak = 0;
        ingestPayload(json.value);
        return json.value;
      }

      function parseCssColorLuminance(str) {
        const s = String(str || '').trim().toLowerCase();
        const hex = s.match(/^#([0-9a-f]{3,8})$/);
        let r, g, b;
        if (hex) {
          const h = hex[1];
          if (h.length === 3 || h.length === 4) {
            r = parseInt(h[0] + h[0], 16);
            g = parseInt(h[1] + h[1], 16);
            b = parseInt(h[2] + h[2], 16);
          } else {
            r = parseInt(h.slice(0, 2), 16);
            g = parseInt(h.slice(2, 4), 16);
            b = parseInt(h.slice(4, 6), 16);
          }
        } else {
          const rgb = s.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/);
          if (!rgb) return null;
          r = Number(rgb[1]);
          g = Number(rgb[2]);
          b = Number(rgb[3]);
        }
        return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      }

      function syncHostScheme(explicitTheme) {
        if (explicitTheme === 'dark' || explicitTheme === 'light') {
          document.documentElement.setAttribute('data-theme', explicitTheme);
          return;
        }
        const bgVal = getComputedStyle(document.documentElement).getPropertyValue('--background');
        const lum = parseCssColorLuminance(bgVal);
        if (lum !== null) {
          document.documentElement.setAttribute('data-theme', lum < 0.45 ? 'dark' : 'light');
        }
      }

      window.addEventListener('message', (event) => {
        const msg = event && event.data;
        if (!msg || typeof msg !== 'object') return;
        const body = msg.payload && typeof msg.payload === 'object' ? msg.payload : msg;
        if (msg.type === 'theme-change' || msg.type === 'ag-sidecar-theme') {
          const kind = body.themeType || body.theme;
          if (kind === 'dark' || kind === 'light') syncHostScheme(kind);
          else setTimeout(() => syncHostScheme(), 20);
        }
      });

      new MutationObserver(() => syncHostScheme()).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['style', 'class']
      });
      syncHostScheme();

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
        if (state.viewMode === 'global' && IS_SIDEBAR_BOARD) {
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
        if (!state.conversationId || document.visibilityState !== 'visible') return;
        livePollTimer = setTimeout(async () => {
          livePollTimer = null;
          if (!state.conversationId || document.visibilityState !== 'visible') return;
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

      function openConversationInHost(targetConvId) {
        const cid = String(targetConvId || '').trim();
        if (!cid) return;
        if (window.sidecar && window.sidecar.ui && typeof window.sidecar.ui.toggleConversation === 'function') {
          window.sidecar.ui.toggleConversation(cid);
          return;
        }
        copyFallback(cid);
        showToast(t().copiedConvId);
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

      async function handleRefineClick(forceFull = false) {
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
          await apiPostAction('refine', forceFull ? { forceFull: true } : {});
          if (state.conversationId !== reqConvId) return;
          if (state.detail === 1) {
            const indexes = computeDerivedIndexes(state.nodes);
            applyAdaptiveStateForDensity1(state.nodes, state, indexes, getEffectiveStatus);
          } else {
            state.nodeDensityOverrides.clear();
          }
          showToast(i18n.refineDone, {
            actionLabel: i18n.refineDoneBoardAction,
            durationMs: 4200,
            onAction: () => setViewMode('board')
          });
        } catch (err) {
          if (state.conversationId !== reqConvId) return;
          showToast((err && err.message) || i18n.refineCopied);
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

      function copyFallback(text) {
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).catch(() => {});
          }
        } catch (_) {}
        try {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
        } catch (_) {}
      }

      function buildLocalMarkdown() {
        const i18n = t();
        const childrenMap = new Map();
        for (const n of state.nodes) {
          const k = n.parentId || '__root__';
          if (!childrenMap.has(k)) childrenMap.set(k, []);
          childrenMap.get(k).push(n);
        }
        function subtreeHas(node) {
          if (matchesNode(node)) return true;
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

      function matchesNode(node) {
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
        if (state.lens === 'conclusions') return Boolean(node.question || node.conclusion);
        if (state.lens === 'open') {
          if (node.isStale) return true;
          const effSt = getEffectiveStatus(node);
          if (node.isStatusManual) return isOpenStatus(effSt);
          return Boolean(isOpenStatus(effSt) || (node.openItems && node.openItems.length > 0));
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
        const livePreviewTitle =
          state.refining && state.refineProgress
            ? (state.refineProgress.previewPayload && state.refineProgress.previewPayload.title) ||
              state.refineProgress.sessionTitle ||
              ''
            : '';
        titleEl.textContent =
          IS_SIDEBAR_BOARD && isGlobal
            ? i18n.boardSidebarTitle
            : String(livePreviewTitle || state.title || i18n.defaultTitle).replace(/`/g, '');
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
          mdEl.innerHTML = ICON_MD;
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
        mdEl.title = i18n.copyMd;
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
        if (isBound && state.nodes.length > 0) {
          refineEl.style.display = '';
          refineEl.title = state.refining
            ? i18n.refining
            : state.refined && state.hasUnrefinedTurns
              ? i18n.refineIncrementalTip
              : i18n.refine;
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
        if (upPopEl) {
          if (state.updatePopoverOpen) {
            const candidate = activeUp || dismissedUp;
            let titleText = i18n.updateUpToDate(CLIENT_BUILD);
            let titleCls = '';
            let subText = '';
            if (state.updateChecking) {
              titleText = i18n.updateChecking;
            } else if (candidate) {
              titleText = i18n.updateAvailable(candidate.latestVersion);
              titleCls = 'is-available';
              subText = i18n.updateVersionDiff(candidate.currentVersion || CLIENT_BUILD, candidate.latestVersion);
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
            upPopEl.style.display = 'flex';
            upPopEl.innerHTML = `<div class="update-pop-head"><div class="update-pop-titles"><div class="update-pop-title ${titleCls}">${escapeHtml(titleText)}</div>${subText ? `<div class="update-pop-sub">${escapeHtml(subText)}</div>` : ''}</div><button type="button" class="update-pop-close" data-update-close="1" aria-label="${escapeHtml(i18n.close)}">×</button></div>${hlHtml}<div class="update-pop-actions">${actionsHtml}</div>`;
          } else {
            upPopEl.style.display = 'none';
            upPopEl.innerHTML = '';
          }
        }

        const upBar = document.getElementById('updateBar');
        if (upBar) {
          if (activeUp) {
            const label = i18n.updateAvailable(activeUp.latestVersion);
            const tip = i18n.updateTip(activeUp.currentVersion || CLIENT_BUILD, activeUp.latestVersion);
            upBar.style.display = 'flex';
            upBar.innerHTML = `<span class="update-bar-left" title="${escapeHtml(tip)}"><span class="update-bar-dot" aria-hidden="true"></span><span>${escapeHtml(label)}</span></span><span class="update-bar-actions"><button type="button" class="update-bar-btn" data-update-copy="1" title="${escapeHtml(i18n.updateInsertPrompt)}">${escapeHtml(i18n.updateCopyPrompt)}</button><button type="button" class="update-bar-btn" data-update-open="1" title="${escapeHtml(i18n.updateNotes)}">${escapeHtml(i18n.updateNotes)}</button><button type="button" class="update-bar-btn is-close" data-update-dismiss="1" title="${escapeHtml(i18n.updateDismiss)}" aria-label="${escapeHtml(i18n.updateDismiss)}">×</button></span>`;
          } else {
            upBar.style.display = 'none';
            upBar.innerHTML = '';
          }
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
          const bannerEl = document.getElementById('resumeBanner');
        const rb = state.resumeBanner;
        const pinnedAnchors = rb && Array.isArray(rb.pinnedAnchors) ? rb.pinnedAnchors : [];
        if (rb && (rb.activeTopic || rb.latestConclusion || rb.openAnchor || pinnedAnchors.length > 0)) {
          bannerEl.style.display = 'flex';
          bannerEl.className = `resume-card is-d${state.detail}`;
          const rows = [];
          const renderOpenRow = () => {
            if (!rb.openAnchor) return '';
            const kind = rb.openAnchor.kind;
            const isGate = kind === 'gate';
            const isStaleKind = kind === 'stale';
            const tagCls = isGate ? 'is-gate' : isStaleKind ? 'is-warn' : 'is-open';
            const tagTip = isGate ? i18n.gateTag : isStaleKind ? i18n.staleTag : i18n.openTag;
            const iconHtml = isGate
              ? renderStatusSvg(rb.openAnchor.gateStatus || 'NEEDOK', false, 12)
              : isStaleKind
                ? ICON_STALE
                : ICON_OPEN;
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
                <span class="resume-tag is-pin">${ICON_PIN_FILLED}</span>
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
              <span class="resume-tag is-pin">${ICON_PIN_FILLED}</span>
              <div class="resume-pin-pills">${pills}</div>
            </div>`;
          };
          if (state.detail === 1) {
            if (rb.openAnchor && (rb.openAnchor.kind === 'gate' || rb.openAnchor.kind === 'stale')) {
              rows.push(renderOpenRow());
            } else if (rb.activeTopic) {
              const topicText = rb.activeTopic.isTopicGroup
                ? escapeHtml(rb.activeTopic.title)
                : `${formatTurn(rb.activeTopic.turn)}  ${escapeHtml(rb.activeTopic.title)}`;
              rows.push(
                `<div class="resume-row" data-jump="${escapeHtml(rb.activeTopic.nodeId)}" title="${escapeHtml(i18n.topicTag)}">
                  <span class="resume-tag">${ICON_TOPIC}</span>
                  <span class="resume-val is-strong">${topicText}</span>
                </div>`
              );
            } else if (rb.latestConclusion) {
              rows.push(
                `<div class="resume-row" data-jump="${escapeHtml(rb.latestConclusion.nodeId)}" title="${escapeHtml(i18n.concTag)}">
                  <span class="resume-tag">${ICON_DECIDED}</span>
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
                  <span class="resume-tag">${ICON_TOPIC}</span>
                  <span class="resume-val is-strong">${topicText}</span>
                </div>`
              );
            }
            if (rb.latestConclusion) {
              rows.push(
                `<div class="resume-row" data-jump="${escapeHtml(rb.latestConclusion.nodeId)}" title="${escapeHtml(i18n.concTag)}">
                  <span class="resume-tag">${ICON_DECIDED}</span>
                  <span class="resume-val">${escapeHtml(rb.latestConclusion.text)}</span>
                </div>`
              );
            }
            if (rb.openAnchor) rows.push(renderOpenRow());
            if (pinnedAnchors.length > 0) rows.push(renderPinnedRow());
          }
          bannerEl.innerHTML = rows.join('');
        } else {
          bannerEl.style.display = 'none';
        }

        function subtreeHasMatch(node) {
          if (matchesNode(node)) return true;
          return (indexes.childrenMap.get(node.id) || []).some(subtreeHasMatch);
        }

        state.visibleOrderIds = [];
        const container = document.getElementById('treeContainer');
        if ((!isBound || state.showThreadPicker) && canPickThread) {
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
          container.innerHTML = `<div class="thread-picker">
            <div class="thread-picker-head">
              <div class="thread-picker-title">${escapeHtml(i18n.pickThreadTitle)}</div>
              <button class="chip icon-chip" data-reload-threads="1" title="${escapeHtml(i18n.refresh)}" aria-label="${escapeHtml(i18n.refresh)}">${ICON_REFRESH}</button>
            </div>
            <div class="thread-picker-hint">${escapeHtml(i18n.pickThreadHint)}</div>
            <div class="thread-picker-list">${itemsHtml}</div>
          </div>`;
        } else if (!isBound) {
          container.innerHTML = `<div class="empty-state">${i18n.unbound}</div>`;
        } else if (nodes.length === 0) {
          container.innerHTML = `<div class="empty-state">${i18n.emptyWait}</div>`;
        } else {
          const roots = (indexes.childrenMap.get('__root__') || []).filter(subtreeHasMatch);
          if (roots.length === 0) {
            const isEmptyQa = state.lens === 'qa' && !state.query.trim() && !state.fileFilter;
            container.innerHTML = `<div class="empty-state">${isEmptyQa ? i18n.qaEmpty : i18n.emptyFilter}</div>`;
          } else {
            let prevRootEnd = 0;
            const parts = [];
            for (const r of roots) {
              const range = getNodeTimeRange(r, indexes);
              const gapLabel = prevRootEnd && range.startMs ? formatTimeGap(prevRootEnd, range.startMs) : '';
              if (gapLabel) parts.push(`<div class="time-divider"><span>${escapeHtml(gapLabel)}</span></div>`);
              if (range.endMs) prevRootEnd = range.endMs;
              parts.push(renderNodeHtml(r, 0));
            }
            container.innerHTML = parts.join('');
          }
        }

        function renderNodeHtml(node, depth) {
          state.visibleOrderIds.push(node.id);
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
          const stInfo = getStatusMeta(nodeStatus);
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
            !isOpenStatus(nodeStatus) &&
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
            const doneCnt = allKids.filter((k) => !isOpenStatus(getEffectiveStatus(k)) && !k.isStale).length;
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
                badges.push(`<button class="mark-stale-btn" data-jump="${escapeHtml(cause.nodeId)}" title="${escapeHtml(i18n.staleCauseTip(cause.turn, firstSf))}">${ICON_STALE}<span class="stale-ref">←#${cause.turn}</span></button>`);
              } else {
                badges.push(`<span class="mark-stale-btn" title="${escapeHtml(i18n.staleBadge)}">${ICON_STALE}</span>`);
              }
            } else if (node.verifiedByCommand) {
              badges.push(`<span class="meta-mark mark-verified" title="${escapeHtml(i18n.verifiedTip)}">✓</span>`);
            }
          } else if (node.isStale) {
            badges.push(`<span class="mark-stale-btn" title="${escapeHtml(i18n.staleBadge)}">${ICON_STALE}</span>`);
          }

          const openConvBtnHtml =
            isBranch && bm && bm.conversationId
              ? `<button class="open-conv-btn" data-open-conv="${escapeHtml(bm.conversationId)}" title="${escapeHtml(i18n.openConvFull)}" aria-label="${escapeHtml(i18n.openConvFull)}">${ICON_EXTERNAL}</button>`
              : '';

          const pinMarkParts = [];
          if (node.importance > 0) {
            pinMarkParts.push(`<span class="meta-mark mark-imp" title="${escapeHtml(`${i18n.importance} ${node.importance}`)}">${'★'.repeat(node.importance)}</span>`);
          }
          if (node.pinned) {
            pinMarkParts.push(`<span class="meta-mark mark-pin is-pinned" title="${escapeHtml(i18n.pinnedTag)}">${ICON_PIN_FILLED}</span>`);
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
                `<div class="artifact-card"><span class="artifact-card-left"><span style="color:var(--text-secondary);display:inline-flex">${ICON_PLAN}</span><span class="artifact-kind">${escapeHtml(kindLbl)}</span><span class="artifact-title" title="${escapeHtml(a.path)}">${escapeHtml(a.label || basename(a.path))}</span></span>${a.path ? `<button class="insp-turn-pill" data-open-file="${escapeHtml(a.path)}">${escapeHtml(i18n.openBtn)}</button>` : ''}</div>`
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
              details.push(`<div class="compacted-note">${ICON_ZIPPER}<span>${escapeHtml(i18n.compactedNote)}</span></div>`);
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
                details.push(`<div class="sub-block"><span class="sub-open">${OPEN_RING_SVG}<span>${highlightText(item, state.query)}</span></span></div>`);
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
                  ? `<button class="meta-artifact-btn" data-open-file="${escapeHtml(firstArt.path || '')}" title="${escapeHtml(firstArt.path || firstArt.label)}">${ICON_PLAN}<span>${escapeHtml(artKindLbl)} · ${escapeHtml(basename(firstArt.path || firstArt.label))}</span></button>`
                  : '';
                const filePart = showEvInline && hasFiles
                  ? `<button class="meta-file-btn" data-ev-toggle="${escapeHtml(node.id)}" data-file-hover="${escapeHtml(node.touchedFiles[0])}" title="${escapeHtml(node.touchedFiles[0])}">${ICON_FILE}<span>${escapeHtml(basename(node.touchedFiles[0]))}${node.touchedFiles.length > 1 ? ` +${node.touchedFiles.length - 1}` : ''}</span></button>`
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
                  <button class="chip icon-chip" data-ab-action="quote" data-ab-node="${escapeHtml(node.id)}" title="${escapeHtml(i18n.quote)}">${ICON_QUOTE}</button>
                  <button class="chip icon-chip${node.pinned ? ' on' : ''}" data-ab-action="pin" data-ab-node="${escapeHtml(node.id)}" title="${escapeHtml(node.pinned ? i18n.unpin : i18n.pin)}">${node.pinned ? ICON_PIN_FILLED : ICON_PIN}</button>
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
                    const meta = getStatusMeta(stKey);
                    const lbl = state.lang === 'zh' ? meta.zhLabel : meta.label;
                    return `<button class="status-chip${nodeStatus === stKey ? ' on' : ''}" data-status-set="${stKey}" data-status-node="${escapeHtml(node.id)}" title="${escapeHtml(lbl)}"><span style="color:${meta.color};display:inline-flex">${renderStatusSvg(stKey, false, 12)}</span><span>${escapeHtml(lbl)}</span></button>`;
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
                ${chip('status', `<span style="color:${stInfo.color};display:inline-flex">${renderStatusSvg(nodeStatus, false, 12)}</span>`, false, stLabel, '', true)}
                ${chip('pin', node.pinned ? ICON_PIN_FILLED : ICON_PIN, Boolean(node.pinned), node.pinned ? i18n.unpin : i18n.pin, '', true)}
                ${chip('imp', '0', (node.importance || 0) === 0, i18n.impNone, 'data-ab-val="0"')}
                ${chip('imp', '★', node.importance === 1, i18n.imp1, 'data-ab-val="1"')}
                ${chip('imp', '★★', node.importance === 2, i18n.imp2, 'data-ab-val="2"')}
                ${chip('imp', '★★★', node.importance === 3, i18n.imp3, 'data-ab-val="3"')}
                ${chip('quote', ICON_QUOTE, false, i18n.quote, '', true)}
                ${hasKids ? chip('fold', isCollapsed ? ICON_UNFOLD_ONE : ICON_FOLD_ONE, false, isCollapsed ? i18n.unfoldSub : i18n.foldSub, '', true) : ''}
                ${chip('close', '×', false, 'Close', '', true)}
              </div>
            `;
          }

          const outlinerLeadHtml = hasKids
            ? `<button type="button" class="fold-toggle-btn" data-fold-toggle="${escapeHtml(node.id)}" title="${escapeHtml(isCollapsed ? i18n.unfoldSub : i18n.foldSub)}" aria-expanded="${isCollapsed ? 'false' : 'true'}">${isCollapsed ? CHEVRON_RIGHT : CHEVRON_DOWN}</button>`
            : '<span class="leaf-bullet" aria-hidden="true"></span>';

          const statusIconHtml = `<button class="status-icon-btn" data-status-trigger="${escapeHtml(node.id)}" style="color:${stInfo.color}" title="${escapeHtml(i18n.statusTip(stLabel))}" aria-label="${escapeHtml(stLabel)}">${renderStatusSvg(nodeStatus, isFire, 14)}</button>`;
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
          thoughtBoard.render({
            board: state.globalBoard,
            conversationId: state.conversationId,
            boardFilterKey: `${state.globalScope}:${state.globalTimeWindow}:${state.globalFilter}`,
            sessionTitle: IS_SIDEBAR_BOARD ? i18n.boardSidebarTitle : i18n.viewGlobalTip,
            lang: state.lang,
            isBound: true,
            nodesCount: state.globalBoard && Array.isArray(state.globalBoard.cards) ? state.globalBoard.cards.length : 0,
            isFilterActive: false,
            filterStateKey: '',
            matchesCard: () => true,
            isRefining: state.globalSynthesizing,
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
              IS_SIDEBAR_BOARD && state.drilledSessionId
                ? {
                    rootLabel: i18n.boardGlobalRoot,
                    sessionTitle: livePreviewTitle || state.title || state.drilledSessionId.slice(0, 12)
                  }
                : null
          });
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
        if (e.key === 'Escape' && (state.updatePopoverOpen || state.menuNodeId || state.statusPickerNodeId || state.fileFilter || ((state.viewMode === 'board' || state.viewMode === 'global') && thoughtBoard && (thoughtBoard.hasPopoverOpen() || thoughtBoard.hasInspectorOpen())))) {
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
          if (IS_SIDEBAR_BOARD) {
            if (state.drilledSessionId && state.viewMode === 'board') exitDrilledSession();
          } else {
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
        if (!state.menuNodeId && !state.statusPickerNodeId && !state.updatePopoverOpen) return;
        let changed = false;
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
        const openConvEl = e.target.closest('[data-open-conv]');
        if (openConvEl) {
          openConversationInHost(openConvEl.getAttribute('data-open-conv'));
          return;
        }
        const openFileEl = e.target.closest('[data-open-file]');
        if (openFileEl) {
          openFileInHost(openFileEl.getAttribute('data-open-file'));
          return;
        }
        const jumpEl = e.target.closest('[data-jump]');
        if (jumpEl && !e.target.closest('[data-ev-toggle]') && !e.target.closest('[data-more-menu]') && !e.target.closest('[data-open-conv]')) {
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
          if (next && next !== state.globalScope) {
            state.globalScope = next;
            void fetchGlobalOutline();
            renderGlobalFilterBar();
          }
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
          if (cmd === 'focus-current' && thoughtBoard && state.conversationId) {
            thoughtBoard.focusBlock(`gblk:${state.conversationId}`);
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
        copyFallback(buildLocalMarkdown());
        showToast(t().toastMdCopied);
      });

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
          render();
        });
      }

      document.getElementById('refreshBtn').addEventListener('click', () => { void handleRefreshClick(); });
      document.getElementById('refineBtn').addEventListener('click', (e) => { void handleRefineClick(Boolean(e && e.shiftKey)); });
      document.getElementById('sessionTitle').addEventListener('click', () => {
        if (!isCodexHostWithPicker() || !state.conversationId) return;
        state.showThreadPicker = !state.showThreadPicker;
        if (state.showThreadPicker) void loadAvailableThreads();
        else render();
      });

      let lastFocusSyncAt = 0;
      const FOCUS_SYNC_COOLDOWN_MS = 1500;
      window.addEventListener('focus', () => {
        const now = Date.now();
        if (IS_SIDEBAR_BOARD && state.viewMode === 'global') {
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
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && IS_SIDEBAR_BOARD && state.viewMode === 'global') {
          const now = Date.now();
          if (now - lastFocusSyncAt >= FOCUS_SYNC_COOLDOWN_MS) {
            lastFocusSyncAt = now;
            void fetchGlobalOutline();
          }
          stopLivePoll();
        } else if (document.visibilityState === 'visible' && state.conversationId) {
          const now = Date.now();
          if (now - lastFocusSyncAt >= FOCUS_SYNC_COOLDOWN_MS) {
            lastFocusSyncAt = now;
            idlePollStreak = 0;
            void fetchOutline(true, { useSince: true });
          }
          startLivePoll();
        } else {
          stopLivePoll();
        }
      });

      if (window.sidecar && typeof window.sidecar.getWorkspaceUris === 'function') {
        window.sidecar.getWorkspaceUris().then((uris) => {
          if (Array.isArray(uris) && uris.length > 0 && !state.hostWorkspaceRoot) {
            state.hostWorkspaceRoot = fileUriToPath(uris[0]);
          }
        }).catch(() => {});
      }

      if (IS_SIDEBAR_BOARD && state.viewMode === 'global') {
        render();
        void fetchGlobalOutline();
      } else if (state.conversationId) {
        const cached = readClientOutlineCache(state.conversationId);
        if (cached) {
          ingestPayload(cached, { fromCache: true });
          void fetchOutline(true, { useSince: true });
        } else {
          render();
          void fetchOutline(false);
        }
        startLivePoll();
      } else {
        render();
      }
    })();
