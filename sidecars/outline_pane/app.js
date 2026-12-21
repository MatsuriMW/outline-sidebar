    (function () {
      const CLIENT_BUILD = '1.3.1';
      const MAX_SHOWN = 5;
      const {
        OPEN_RING_SVG,
        ICON_REFRESH,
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
        ICON_STALE,
        ICON_LENS_ALL,
        ICON_SWARM,
        ICON_SUBAGENT,
        ICON_EXTERNAL,
        ICON_PIN,
        ICON_QUOTE,
        ICON_FOLD_ONE,
        ICON_UNFOLD_ONE,
        ICON_FILE,
        FIRE_MS,
        STATUS_GROUPS,
        getStatusMeta,
        isOpenStatus,
        nextStatus,
        renderStatusSvg
      } = window.__OUTLINE_ICONS__ || {};

      const I18N = {
        zh: {
          defaultTitle: '会话认知目录',
          foldSub: '收起',
          unfoldSub: '展开',
          refresh: '刷新',
          density1: '简',
          density2: '结',
          density3: '全',
          densityTip: '切换显示密度（概览 / 结论 / 全细节）',
          refine: '精细化',
          refining: '整理中…',
          all: '全览',
          conc: '结论',
          open: '待定',
          search: '筛选目录… ( / )',
          topicTag: '话题',
          concTag: '定论',
          openTag: '待决',
          staleTag: '复验',
          subBadge: '子会话',
          swarmBadge: 'Swarm',
          staleBadge: '待复验',
          verifiedTip: '已通过命令验证',
          statusRunning: '运行中',
          statusWaiting: '待命',
          statusDone: '已完成',
          statusKilled: '已结束',
          statusError: '出错',
          openConv: '打开 ↗',
          openConvFull: '打开会话 ↗',
          backToCoordinator: '返回主会话 ↗',
          branchCount: (n) => `↳ ${n} 分支`,
          drawerPrompt: '提问 / 任务',
          drawerReply: '结论 / 回复',
          drawerFiles: '改动文件',
          drawerCmds: '命令证据',
          copiedConvId: '已复制子会话 ID',
          quote: '引用',
          concKind: '结论',
          openKind: '待定',
          anchorPrefix: '目录',
          pin: '固定',
          unpin: '取消固定',
          importance: '重要度',
          impNone: '无',
          imp1: '1 · 低',
          imp2: '2 · 中',
          imp3: '3 · 高',
          rulerName: '注意力刻度尺',
          moreMenu: '更多（固定 / 重要度 / 引用 / 折叠）',
          toastQuoted: '已引用至对话上下文并复制锚点',
          toastMdCopied: '已复制当前视图 Markdown',
          backfilled: (n) => n > 0 ? `已快速回填 ${n} 轮` : '暂无可回填对话记录',
          detail1: '已切换至概览',
          detail2: '已展开结论',
          detail3: '已展开全部细节',
          synced: (n) => n > 0 ? `已同步 · ${n} 轮` : '暂无可同步对话记录',
          reloaded: (n) => `已重新读取 · ${n} 轮`,
          openedFile: (name) => `已在侧栏打开 ${name}`,
          copiedFile: '已复制文件路径',
          refineDone: '目录已静默整理为 3 层结构',
          refineSent: '正在静默整理为 3 层目录…',
          refineCopied: '整理失败，已保留原目录',
          unbound: '当前面板未绑定具体会话，请在单个对话右侧栏打开 Outline。',
          emptyWait: '发送首条消息后会自动同步本会话目录；也可点「刷新」立即读取。',
          emptyFilter: '当前过滤条件下无匹配目录项',
          expandMore: (n) => `··· 展开更早 ${n} 轮同话题记录`,
          collapseMore: '− 收起早期记录',
          footerMeta: (t, r) => `${t} 话题 / ${r} 轮`,
          titleRowTip: '单击折叠/展开 · 双击查看原文并复制定位片段',
          branchRowTip: '单击折叠/展开 · 双击打开子会话',
          statusTip: (label) => `${label} · 点击切换状态 · ⇧点击快捷流转`,
          statusAuto: '自动',
          statusPickerTitle: '切换任务状态',
          foldedCountTip: (n) => `已折叠 ${n} 项，点击展开`,
          drawerCopied: '已展开原文并复制定位片段（对话区 ⌘F 粘贴定位）',
          drawerOpened: '已展开该轮原文详情',
          noOriginalText: '该条目暂无原文片段',
          pickThreadTitle: '选择当前 Codex 会话',
          pickThreadHint: '点击下方会话绑定到本右侧面板（严格单会话隔离，绝不串台）',
          pickThreadEmpty: '暂无最近 Codex 会话，发送消息后点刷新。',
          switchThreadTip: '切换绑定的 Codex 会话',
          loadingThreads: '正在读取会话列表…',
          failed: '操作失败，请重试'
        },
        en: {
          defaultTitle: 'Session Outline',
          foldSub: 'Collapse',
          unfoldSub: 'Expand',
          refresh: 'Refresh',
          density1: 'Brief',
          density2: 'Decided',
          density3: 'Full',
          densityTip: 'Cycle display density (Brief / Decided / Full)',
          refine: 'Refine',
          refining: 'Refining…',
          all: 'All',
          conc: 'Decisions',
          open: 'Open',
          search: 'Filter… ( / )',
          topicTag: 'TOPIC',
          concTag: 'DECIDED',
          openTag: 'OPEN',
          staleTag: 'STALE',
          subBadge: 'subagent',
          swarmBadge: 'Swarm',
          staleBadge: 'stale',
          verifiedTip: 'Verified by command',
          statusRunning: 'running',
          statusWaiting: 'waiting',
          statusDone: 'done',
          statusKilled: 'stopped',
          statusError: 'error',
          openConv: 'Open ↗',
          openConvFull: 'Open chat ↗',
          backToCoordinator: 'Coordinator ↗',
          branchCount: (n) => `↳ ${n} branch${n > 1 ? 'es' : ''}`,
          drawerPrompt: 'Prompt / Brief',
          drawerReply: 'Conclusion / Reply',
          drawerFiles: 'Files',
          drawerCmds: 'Commands',
          copiedConvId: 'Copied conversation ID',
          quote: 'Quote',
          concKind: 'Decision',
          openKind: 'Open',
          anchorPrefix: 'Outline',
          pin: 'Pin',
          unpin: 'Unpin',
          importance: 'Importance',
          impNone: 'None',
          imp1: '1 · Low',
          imp2: '2 · Medium',
          imp3: '3 · High',
          rulerName: '注意力刻度尺',
          moreMenu: 'More: pin / importance / quote / fold',
          toastQuoted: 'Attached to model context & copied anchor',
          toastMdCopied: 'Copied current view Markdown',
          backfilled: (n) => n > 0 ? `Quick-backfilled ${n} turns` : 'No transcript turns found yet',
          detail1: 'Overview only',
          detail2: 'Conclusions shown',
          detail3: 'All details shown',
          synced: (n) => n > 0 ? `Synced · ${n} turns` : 'No transcript turns found yet',
          reloaded: (n) => `Reloaded · ${n} turns`,
          openedFile: (name) => `Opened ${name} in side pane`,
          copiedFile: 'Copied file path',
          refineDone: 'Refined into 3-level outline',
          refineSent: 'Refining silently into 3 levels…',
          refineCopied: 'Refinement failed; existing outline preserved',
          unbound: 'No conversation bound to this pane. Open Outline inside a specific conversation.',
          emptyWait: 'Outline syncs automatically once this session has turns, or click Refresh.',
          emptyFilter: 'No matching outline entries',
          expandMore: (n) => `··· Show ${n} earlier sibling turns`,
          collapseMore: '− Hide earlier turns',
          footerMeta: (t, r) => `${t} topics / ${r} turns`,
          titleRowTip: 'Click: fold/unfold · Double-click: view original & copy snippet',
          branchRowTip: 'Click: fold/unfold · Double-click: open conversation',
          statusTip: (label) => `${label} · Click to set status · Shift+Click to cycle`,
          statusAuto: 'Auto',
          statusPickerTitle: 'Set status',
          foldedCountTip: (n) => `${n} collapsed — click to expand`,
          drawerCopied: 'Opened original text & copied snippet (Cmd/Ctrl+F in chat)',
          drawerOpened: 'Opened original turn details',
          noOriginalText: 'No original text snippet available',
          pickThreadTitle: 'Bind Codex Thread',
          pickThreadHint: 'Click a thread below to bind this panel (strict single-thread isolation).',
          pickThreadEmpty: 'No recent Codex threads found yet.',
          switchThreadTip: 'Switch bound Codex thread',
          loadingThreads: 'Loading threads…',
          failed: 'Action failed, retry'
        }
      };

      const rawSearch =
        (typeof window.__ANTIGRAVITY_SIDECAR_SEARCH__ === 'string' &&
          window.__ANTIGRAVITY_SIDECAR_SEARCH__) ||
        location.search;
      const searchParams = new URLSearchParams(rawSearch);

      function getCurrentConvId() {
        return (
          (window.sidecar && typeof window.sidecar.conversationId === 'string' && window.sidecar.conversationId.trim()) ||
          (searchParams.get('conversationId') || '').trim()
        );
      }

      const initialLocale =
        (window.sidecar && typeof window.sidecar.locale === 'string' && window.sidecar.locale) ||
        (typeof navigator !== 'undefined' ? navigator.language || '' : '');
      const defaultLang = /^zh/i.test(initialLocale) ? 'zh' : 'en';

      function applyHostLocale(raw) {
        if (typeof raw !== 'string' || !raw.trim()) return false;
        const next = /^zh/i.test(raw.trim()) ? 'zh' : 'en';
        if (next === state.lang) return false;
        state.lang = next;
        return true;
      }

      let state = {
        lang: defaultLang,
        title: '',
        workspace: '',
        hostWorkspaceRoot: '',
        conversationId: getCurrentConvId(),
        updatedAt: 0,
        nodes: [],
        refined: false,
        hasUnrefinedTurns: false,
        swarmParent: null,
        resumeBanner: null,
        stats: { totalTurns: 0, topicsCount: 0, conclusionsCount: 0, staleCount: 0, openItemsCount: 0, branchesCount: 0 },
        lens: 'all',
        query: '',
        detail: 2,
        busy: false,
        refining: false,
        menuNodeId: null,
        statusPickerNodeId: null,
        collapsedIds: new Set(),
        expandedMoreIds: new Set(),
        expandedEvidenceIds: new Set(),
        expandedDrawerIds: new Set(),
        nodeDetailOverrides: new Map(),
        highlightedId: null,
        hasInitializedScroll: false,
        userSelectedNode: false,
        _scrollRulerToEnd: false,
        foldAllChildren: false,
        visibleOrderIds: [],
        availableThreads: [],
        loadingThreads: false,
        showThreadPicker: false
      };

      function isCodexHostWithPicker() {
        return Boolean(window.sidecar && typeof window.sidecar.listThreads === 'function');
      }

      function formatRelTime(tsMs, lang) {
        const ms = Number(tsMs) || 0;
        if (ms <= 0) return '';
        const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
        if (diffSec < 60) return lang === 'zh' ? '刚刚' : 'just now';
        const diffMin = Math.floor(diffSec / 60);
        if (diffMin < 60) return lang === 'zh' ? `${diffMin}分钟前` : `${diffMin}m`;
        const diffHr = Math.floor(diffMin / 60);
        if (diffHr < 24) return lang === 'zh' ? `${diffHr}小时前` : `${diffHr}h`;
        const diffDay = Math.floor(diffHr / 24);
        return lang === 'zh' ? `${diffDay}天前` : `${diffDay}d`;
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
          state.refined = false;
          state.hasUnrefinedTurns = false;
          state.swarmParent = null;
          state.resumeBanner = null;
          state.collapsedIds.clear();
          state.expandedMoreIds.clear();
          state.expandedEvidenceIds.clear();
          state.expandedDrawerIds.clear();
          state.nodeDetailOverrides.clear();
          state.highlightedId = null;
          state.hasInitializedScroll = false;
          state.userSelectedNode = false;
          state.menuNodeId = null;
          state.statusPickerNodeId = null;
        }
        if (initialPayload && Array.isArray(initialPayload.nodes)) {
          ingestPayload(initialPayload);
        } else {
          render();
          void fetchOutline(false);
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
        applyHostLocale(detail.locale);
        applyHostLocale(detail.initialPayload && detail.initialPayload.hostLocale);
        if (Array.isArray(detail.threads)) {
          state.availableThreads = detail.threads;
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

      function getSparkNodes(nodes) {
        const list = Array.isArray(nodes) ? nodes : [];
        const nonGroup = list.filter((n) => !n.isTopicGroup);
        return nonGroup.length > 0 ? nonGroup : list;
      }

      function getLatestNodeId(nodes) {
        const spark = getSparkNodes(nodes);
        return spark.length > 0 ? spark[spark.length - 1].id : null;
      }

      function t() { return I18N[state.lang] || I18N.zh; }
      function formatTurn(n) { return `#${n}`; }
      function normTextEq(a, b) {
        return String(a || '').replace(/\s+/g, '') === String(b || '').replace(/\s+/g, '');
      }
      function stickyNode(node) { return Boolean(node && (node.pinned || (node.importance || 0) > 0)); }

      function shortFileLabel(files, cmdCount) {
        if ((!files || !files.length) && !cmdCount) return '';
        if (files && files.length) {
          const base = files[0].split('/').pop();
          const extra = files.length > 1 ? ` +${files.length - 1}` : '';
          return `${base}${extra}`;
        }
        return `${cmdCount} cmd`;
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
        const base = abs.split(/[\\/]/).pop() || abs;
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
        if (json.unchanged) {
          idlePollStreak += 1;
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
          if (kind === 'dark' || kind === 'light') {
            syncHostScheme(kind);
          } else {
            setTimeout(() => syncHostScheme(), 20);
          }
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
          state.nodeDetailOverrides.clear();
          const count = payload && Array.isArray(payload.nodes) ? payload.nodes.length : state.nodes.length;
          showToast(i18n.synced(count));
        } catch (err) {
          showToast((err && err.message) || i18n.failed);
        } finally {
          state.busy = false;
          render();
        }
      }

      function handleDensityClick() {
        if (!state.conversationId) return;
        clearPendingTitleClick();
        const i18n = t();
        if (state.detail === 2) state.detail = 3;
        else if (state.detail === 3) state.detail = 1;
        else state.detail = 2;
        state.nodeDetailOverrides.clear();
        render();
        showToast(state.detail === 1 ? i18n.detail1 : state.detail === 2 ? i18n.detail2 : i18n.detail3);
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

      async function handleRefineClick() {
        if (!state.conversationId || state.refining || state.busy) return;
        clearPendingTitleClick();
        const i18n = t();
        state.refining = true;
        state.userSelectedNode = false;
        state._scrollRulerToEnd = true;
        render();
        showToast(i18n.refineSent);
        try {
          await apiPostAction('refine');
          state.nodeDetailOverrides.clear();
          showToast(i18n.refineDone);
        } catch (err) {
          showToast((err && err.message) || i18n.refineCopied);
        } finally {
          state.refining = false;
          render();
        }
      }

      async function markNode(id, patch) {
        if (!state.conversationId) return;
        try {
          await apiPostAction('mark', { id, ...patch });
        } catch (err) {
          showToast((err && err.message) || t().failed);
        }
      }

      function showToast(text) {
        const el = document.getElementById('toast');
        el.textContent = text;
        el.classList.add('visible');
        clearTimeout(showToast._timer);
        showToast._timer = setTimeout(() => el.classList.remove('visible'), 1800);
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
          const isBranch = node.kind === 'subagent' || node.kind === 'swarm';
          if (node.kind === 'subagent') flags.push(`[${i18n.subBadge}]`);
          if (node.kind === 'swarm') flags.push(`[${i18n.swarmBadge}]`);
          if (node.isStale) flags.push(`[${i18n.staleBadge}]`);
          else if (node.verifiedByCommand) flags.push('[✓]');
          const label = node.isTopicGroup
            ? node.title
            : isBranch
              ? `↳ ${node.title}`
              : `[${formatTurn(node.turn)}] ${node.title}`;
          lines.push(`${ind}- **${label}** ${flags.join(' ')}`.trimEnd());
          if (node.question) lines.push(`${ind}  - Q: ${node.question}`);
          if (node.conclusion) lines.push(`${ind}  - ${i18n.concKind}: ${node.conclusion}`);
          for (const item of node.openItems || []) {
            lines.push(`${ind}  - ${i18n.openKind}: ${item}`);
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

        if (window.sidecar && window.sidecar.ui && typeof window.sidecar.ui.addArtifactComment === 'function') {
          window.sidecar.ui.addArtifactComment({
            uri: `outline://${state.conversationId || 'session'}/${node.id}`,
            comment: anchor,
            selection: `${formatTurn(node.turn)} ${node.title}`,
            pageTitle: state.title || i18n.defaultTitle,
            fallbackConversationId: state.conversationId || undefined
          });
        }
        copyFallback(anchor);
        showToast(i18n.toastQuoted);
      }

      function ingestPayload(payload) {
        if (!payload || typeof payload !== 'object') return;
        if (payload.conversationId && state.conversationId && payload.conversationId !== state.conversationId) {
          return;
        }
        const localeChanged = applyHostLocale(payload.hostLocale);
        if (Array.isArray(payload.nodes)) {
          const prevSparkCount = getSparkNodes(state.nodes).length;
          state.title = payload.title || '';
          if (payload.workspace) state.workspace = payload.workspace;
          state.updatedAt = payload.updatedAt || state.updatedAt;
          state.nodes = payload.nodes;
          state.refined = Boolean(payload.refined);
          state.hasUnrefinedTurns = Boolean(payload.hasUnrefinedTurns);
          state.swarmParent = payload.swarmParent || null;
          state.resumeBanner = payload.resumeBanner || null;
          state.stats = payload.stats || state.stats;
          const nextSpark = getSparkNodes(payload.nodes);
          const latestId = nextSpark.length > 0 ? nextSpark[nextSpark.length - 1].id : null;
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
        } else if (localeChanged) {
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

      function hasVisibleChildren(nodeId) {
        const byParent = new Map();
        for (const n of state.nodes) {
          const pid = n.parentId || '__root__';
          if (!byParent.has(pid)) byParent.set(pid, []);
          byParent.get(pid).push(n);
        }
        const seen = new Set();
        function subtreeHas(n) {
          if (!n || seen.has(n.id)) return false;
          seen.add(n.id);
          if (matchesNode(n)) return true;
          return (byParent.get(n.id) || []).some(subtreeHas);
        }
        return (byParent.get(nodeId) || []).some(subtreeHas);
      }

      function hasInlineSummary(node) {
        if (!node) return false;
        const isBranch = node.kind === 'subagent' || node.kind === 'swarm';
        if (!isBranch && state.lens !== 'conclusions') {
          const cmdLen = (node.commands && node.commands.length) || 0;
          if (shortFileLabel(node.touchedFiles, cmdLen)) return true;
        }
        const headingText =
          state.lens === 'conclusions' && node.question ? node.question : node.title;
        if (node.question && !normTextEq(headingText, node.question) && state.lens !== 'open') {
          return true;
        }
        if (node.conclusion && state.lens !== 'open') return true;
        if (Array.isArray(node.openItems) && node.openItems.length > 0 && state.lens !== 'conclusions') {
          return true;
        }
        return false;
      }

      function hasDrawerContent(node) {
        if (!node) return false;
        return Boolean(
          node.userPreview ||
          node.replyPreview ||
          node.conclusion ||
          (Array.isArray(node.openItems) && node.openItems.length > 0) ||
          (Array.isArray(node.touchedFiles) && node.touchedFiles.length > 0) ||
          (Array.isArray(node.commands) && node.commands.length > 0)
        );
      }

      function isLeafDetailCurrentlyVisible(node) {
        if (!node) return false;
        if (state.expandedDrawerIds.has(node.id)) return true;
        const ov = state.nodeDetailOverrides.get(node.id);
        const showDetail = ov === 'open' ? true : ov === 'closed' ? false : state.detail >= 2;
        const showFull = ov === 'open' ? true : ov === 'closed' ? false : state.detail >= 3;
        const isBranch = node.kind === 'subagent' || node.kind === 'swarm';
        if (!isBranch && showDetail && state.lens !== 'conclusions') {
          const cmdLen = (node.commands && node.commands.length) || 0;
          if (shortFileLabel(node.touchedFiles, cmdLen)) return true;
        }
        const headingText =
          state.lens === 'conclusions' && node.question ? node.question : node.title;
        if (showDetail && node.question && !normTextEq(headingText, node.question) && state.lens !== 'open') {
          return true;
        }
        if (showDetail && node.conclusion && state.lens !== 'open') return true;
        if (showFull && Array.isArray(node.openItems) && node.openItems.length > 0 && state.lens !== 'conclusions') {
          return true;
        }
        return false;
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
          const isRealTurn = !cur.isTopicGroup && cur.kind !== 'subagent' && cur.kind !== 'swarm';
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
            if (clean.length >= 2) {
              return clean.slice(0, 40).trim();
            }
          }
        }
        return String(node.title || '').trim().slice(0, 40);
      }

      function toggleTitleRowFold(id) {
        const node = state.nodes.find((n) => n.id === id);
        if (!node) return;
        if (hasVisibleChildren(id)) {
          const willExpand = state.collapsedIds.has(id);
          if (willExpand) state.collapsedIds.delete(id);
          else state.collapsedIds.add(id);
          state.expandedDrawerIds.delete(id);
          if (!node.isTopicGroup) {
            state.nodeDetailOverrides.set(id, willExpand ? 'open' : 'closed');
          }
        } else {
          if (isLeafDetailCurrentlyVisible(node)) {
            state.expandedDrawerIds.delete(id);
            state.expandedEvidenceIds.delete(id);
            state.nodeDetailOverrides.set(id, 'closed');
          } else if (hasInlineSummary(node)) {
            state.expandedDrawerIds.delete(id);
            state.nodeDetailOverrides.set(id, 'open');
          } else if (hasDrawerContent(node)) {
            state.expandedDrawerIds.add(id);
          }
        }
        const latestId = getLatestNodeId(state.nodes);
        state.highlightedId = id;
        state.userSelectedNode = Boolean(latestId && id !== latestId);
        render();
      }

      function expandNodeFromRuler(node) {
        if (!node) return;
        const id = node.id;
        // Ensure all collapsed or folded-sibling ancestors are unfolded so the node is visible.
        const byId = new Map(state.nodes.map((n) => [n.id, n]));
        let anc = node.parentId ? byId.get(node.parentId) : null;
        const guard = new Set([id]);
        while (anc && !guard.has(anc.id)) {
          guard.add(anc.id);
          state.collapsedIds.delete(anc.id);
          state.expandedMoreIds.add(anc.id);
          anc = anc.parentId ? byId.get(anc.parentId) : null;
        }
        const isBranch = node.kind === 'subagent' || node.kind === 'swarm';
        const allKids = state.nodes.filter((k) => k && k.parentId === id);
        const hasKids = allKids.length > 0;
        const ov = state.nodeDetailOverrides.get(id);
        const showDetail = ov === 'open' ? true : ov === 'closed' ? false : state.detail >= 2;
        const showFull = ov === 'open' ? true : ov === 'closed' ? false : state.detail >= 3;
        const hasEvidence =
          (Array.isArray(node.touchedFiles) && node.touchedFiles.length > 0) ||
          (Array.isArray(node.commands) && node.commands.length > 0);
        const hasHiddenOpenItems =
          !showFull &&
          Array.isArray(node.openItems) &&
          node.openItems.length > 0 &&
          state.lens !== 'conclusions';
        const hasHiddenEvidence =
          !isBranch &&
          hasEvidence &&
          state.lens !== 'conclusions' &&
          !state.expandedEvidenceIds.has(id);

        // Step 1: If node has collapsed children, unfold them first.
        if (hasKids && state.collapsedIds.has(id)) {
          state.collapsedIds.delete(id);
          if (!node.isTopicGroup && !showDetail) {
            state.nodeDetailOverrides.set(id, 'open');
          }
          return;
        }

        // Step 2: If node is currently collapsed (no inline detail & drawer closed), expand it.
        if (!state.expandedDrawerIds.has(id) && !showDetail && !node.isTopicGroup) {
          if (hasInlineSummary(node)) {
            state.nodeDetailOverrides.set(id, 'open');
          } else if (hasDrawerContent(node)) {
            state.nodeDetailOverrides.set(id, 'open');
            state.expandedDrawerIds.add(id);
          }
          return;
        }

        // Step 3: Already expanded — progressively reveal more information, never collapse.
        if (hasKids && allKids.length > MAX_SHOWN && !state.expandedMoreIds.has(id)) {
          state.expandedMoreIds.add(id);
          return;
        }

        if (!state.expandedDrawerIds.has(id) && !node.isTopicGroup) {
          if (hasHiddenOpenItems || hasHiddenEvidence) {
            state.nodeDetailOverrides.set(id, 'open');
            if (hasHiddenEvidence) state.expandedEvidenceIds.add(id);
            return;
          }
          if (hasDrawerContent(node)) {
            state.nodeDetailOverrides.set(id, 'open');
            state.expandedDrawerIds.add(id);
            return;
          }
        }
        // Already at maximum expansion: keep expanded as-is.
      }

      function handleTitleRowDoubleClick(id) {
        const node = state.nodes.find((n) => n.id === id);
        if (!node) return;
        const latestId = getLatestNodeId(state.nodes);
        if (
          (node.kind === 'subagent' || node.kind === 'swarm') &&
          node.branchMeta &&
          node.branchMeta.conversationId
        ) {
          state.highlightedId = id;
          state.userSelectedNode = Boolean(latestId && id !== latestId);
          render();
          openConversationInHost(node.branchMeta.conversationId);
          return;
        }
        const target = resolveSourceTargetNode(node);
        const byId = new Map(state.nodes.map((n) => [n.id, n]));
        let cur = byId.get(target.id);
        const guard = new Set();
        while (cur && cur.parentId && !guard.has(cur.id)) {
          guard.add(cur.id);
          state.collapsedIds.delete(cur.parentId);
          state.expandedMoreIds.add(cur.parentId);
          cur = byId.get(cur.parentId);
        }
        state.expandedDrawerIds.add(target.id);
        state.highlightedId = target.id;
        state.userSelectedNode = Boolean(latestId && target.id !== latestId);
        render();
        const dom = document.querySelector(`[data-node-id="${target.id}"]`);
        if (dom && dom.scrollIntoView) dom.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        const activeCell = document.querySelector(`[data-spark-id="${target.id}"]`);
        if (activeCell && activeCell.scrollIntoView) {
          activeCell.scrollIntoView({ inline: 'nearest', block: 'nearest' });
        }
        const i18n = t();
        const snippet = extractLocateSnippet(target);
        if (snippet) {
          copyFallback(snippet);
          showToast(i18n.drawerCopied);
        } else {
          showToast(hasDrawerContent(target) ? i18n.drawerOpened : i18n.noOriginalText);
        }
      }

      function jumpToNode(nodeId) {
        if (!nodeId) return;
        const byId = new Map(state.nodes.map((n) => [n.id, n]));
        let cur = byId.get(nodeId);
        const guard = new Set();
        while (cur && cur.parentId && !guard.has(cur.id)) {
          guard.add(cur.id);
          state.collapsedIds.delete(cur.parentId);
          state.expandedMoreIds.add(cur.parentId);
          cur = byId.get(cur.parentId);
        }
        state.highlightedId = nodeId;
        const latestId = getLatestNodeId(state.nodes);
        state.userSelectedNode = Boolean(latestId && nodeId !== latestId);
        render();
        const dom = document.querySelector(`[data-node-id="${nodeId}"]`);
        if (dom) dom.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        const activeCell = document.querySelector(`[data-spark-id="${nodeId}"]`);
        if (activeCell && activeCell.scrollIntoView) activeCell.scrollIntoView({ inline: 'nearest', block: 'nearest' });
      }

      function escapeHtml(str) {
        return String(str || '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
      }

      function matchesNode(node) {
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
        if (state.lens === 'conclusions') return Boolean(node.question || node.conclusion);
        if (state.lens === 'open') {
          if (node.isStale) return true;
          if (node.isStatusManual) return isOpenStatus(node.status);
          return Boolean(isOpenStatus(node.status) || (node.openItems && node.openItems.length > 0));
        }
        return true;
      }

      function render() {
        const i18n = t();
        const isBound = Boolean(state.conversationId);
        const canPickThread = isCodexHostWithPicker();
        const titleEl = document.getElementById('sessionTitle');
        titleEl.textContent = state.title || i18n.defaultTitle;
        if (canPickThread && isBound) {
          titleEl.style.cursor = 'pointer';
          titleEl.title = i18n.switchThreadTip;
        } else {
          titleEl.style.cursor = '';
          titleEl.title = '';
        }
        const mdEl = document.getElementById('copyMdQuickBtn');
        mdEl.innerHTML = ICON_MD;
        mdEl.title = state.lang === 'zh' ? '复制 Markdown' : 'Copy Markdown';
        const foldEl = document.getElementById('foldAllBtn');
        foldEl.innerHTML = state.foldAllChildren ? ICON_UNFOLD_ALL : ICON_FOLD_ALL;
        foldEl.title = state.foldAllChildren ? i18n.unfoldSub : i18n.foldSub;
        const refreshEl = document.getElementById('refreshBtn');
        refreshEl.innerHTML = ICON_REFRESH;
        refreshEl.title = i18n.refresh;
        refreshEl.disabled = !isBound;
        refreshEl.classList.toggle('is-busy', state.busy);
        const densityEl = document.getElementById('densityBtn');
        densityEl.innerHTML =
          state.detail === 1 ? ICON_DENSITY_1 : state.detail === 2 ? ICON_DENSITY_2 : ICON_DENSITY_3;
        densityEl.title = i18n.densityTip;
        densityEl.disabled = !isBound;
        const refineEl = document.getElementById('refineBtn');
        if (isBound && state.nodes.length > 0) {
          refineEl.style.display = '';
          refineEl.innerHTML = ICON_REFINE;
          refineEl.title = state.refining ? i18n.refining : i18n.refine;
          refineEl.disabled = state.busy || state.refining;
          refineEl.classList.toggle('is-refining', state.refining);
          refineEl.classList.toggle('is-accent', !state.refined || state.hasUnrefinedTurns);
        } else {
          refineEl.style.display = 'none';
        }
        document.getElementById('lblAll').innerHTML = ICON_LENS_ALL;
        document.getElementById('lblConc').innerHTML = ICON_DECIDED;
        document.getElementById('lblOpen').innerHTML = ICON_OPEN;
        document.getElementById('lensAllBtn').title = i18n.all;
        document.getElementById('lensConcBtn').title = i18n.conc;
        document.getElementById('lensOpenBtn').title = i18n.open;
        document.getElementById('searchInput').setAttribute('placeholder', '/');
        document.getElementById('searchInput').title = i18n.search;

        const nodes = state.nodes || [];
        const nonGroupNodes = nodes.filter((n) => !n.isTopicGroup);
        const countableNodes = nonGroupNodes.length > 0 ? nonGroupNodes : nodes;
        const concCount = countableNodes.filter((n) => Boolean(n.question || n.conclusion)).length;
        const openOrStaleCount = countableNodes.filter((n) =>
          Boolean(
            n.isStale ||
              (n.isStatusManual
                ? isOpenStatus(n.status)
                : isOpenStatus(n.status) || (n.openItems && n.openItems.length > 0))
          )
        ).length;
        document.getElementById('cntAll').textContent = String(countableNodes.length);
        document.getElementById('cntConc').textContent = String(concCount);
        document.getElementById('cntOpen').textContent = String(openOrStaleCount);

        const spBar = document.getElementById('swarmParentBar');
        if (state.swarmParent && state.swarmParent.coordinatorId) {
          spBar.style.display = 'flex';
          spBar.innerHTML = `<span style="display:inline-flex;align-items:center;gap:5px;">${ICON_SWARM}<span>${escapeHtml(state.swarmParent.memberName || 'worker')}</span></span><button class="open-conv-btn" data-open-conv="${escapeHtml(state.swarmParent.coordinatorId)}" title="${escapeHtml(i18n.backToCoordinator)}" aria-label="${escapeHtml(i18n.backToCoordinator)}">${ICON_EXTERNAL}</button>`;
        } else {
          spBar.style.display = 'none';
        }

        const bannerEl = document.getElementById('resumeBanner');
        const rb = state.resumeBanner;
        if (state.detail >= 2 && rb && (rb.activeTopic || rb.latestConclusion || rb.openAnchor)) {
          bannerEl.style.display = 'flex';
          const rows = [];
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
          if (rb.openAnchor) {
            const isStaleKind = rb.openAnchor.kind === 'stale';
            const tagTip = isStaleKind ? i18n.staleTag : i18n.openTag;
            rows.push(
              `<div class="resume-row" data-jump="${escapeHtml(rb.openAnchor.nodeId)}" title="${escapeHtml(tagTip)}">
                <span class="resume-tag ${isStaleKind ? 'is-warn' : ''}">${isStaleKind ? ICON_STALE : ICON_OPEN}</span>
                <span class="resume-val">${formatTurn(rb.openAnchor.turn)}  ${escapeHtml(rb.openAnchor.text)}</span>
              </div>`
            );
          }
          bannerEl.innerHTML = rows.join('');
        } else {
          bannerEl.style.display = 'none';
        }

        const childrenMap = new Map();
        for (const n of nodes) {
          const pid = n.parentId || '__root__';
          if (!childrenMap.has(pid)) childrenMap.set(pid, []);
          childrenMap.get(pid).push(n);
        }

        function subtreeHasMatch(node) {
          if (matchesNode(node)) return true;
          return (childrenMap.get(node.id) || []).some(subtreeHasMatch);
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
          const roots = (childrenMap.get('__root__') || []).filter(subtreeHasMatch);
          if (roots.length === 0) {
            container.innerHTML = `<div class="empty-state">${i18n.emptyFilter}</div>`;
          } else {
            container.innerHTML = roots.map((r) => renderNodeHtml(r, 0)).join('');
          }
        }

        function renderNodeHtml(node, depth) {
          state.visibleOrderIds.push(node.id);
          const ov = state.nodeDetailOverrides.get(node.id);
          const showDetail = ov === 'open' ? true : ov === 'closed' ? false : state.detail >= 2;
          const showFull = ov === 'open' ? true : ov === 'closed' ? false : state.detail >= 3;

          const isBranch = node.kind === 'subagent' || node.kind === 'swarm';
          const bm = node.branchMeta || null;
          const allKids = (childrenMap.get(node.id) || []).filter(subtreeHasMatch);
          const branchKidCount = allKids.filter((k) => k.kind === 'subagent' || k.kind === 'swarm').length;
          const hasKids = allKids.length > 0;
          const isCollapsed = state.collapsedIds.has(node.id);
          const isDrawerOpen = state.expandedDrawerIds.has(node.id);
          const directMatch = matchesNode(node);
          const dimmedClass = !directMatch && (state.lens !== 'all' || state.query.trim()) ? 'dimmed' : '';
          const hiClass = state.highlightedId === node.id ? 'highlighted' : '';
          const pinClass = stickyNode(node) ? 'pinned' : '';
          const branchClass = isBranch ? 'is-branch' : '';
          const nodeStatus = node.status || 'TODO';
          const stInfo = getStatusMeta(nodeStatus);
          const stLabel = state.lang === 'zh' ? stInfo.zhLabel : stInfo.label;
          const isFire = Boolean(node.statusAt && Date.now() - node.statusAt < FIRE_MS);
          const cancelledClass = nodeStatus === 'CANCELLED' ? 'is-cancelled' : '';
          const stickyKidsCount = hasKids ? allKids.filter(stickyNode).length : 0;
          const hiddenKidsCount = hasKids && isCollapsed ? allKids.length - stickyKidsCount : 0;

          const headingText =
            state.lens === 'conclusions' && node.question ? node.question : node.title;

          const badges = [];
          if (hiddenKidsCount > 0) {
            const label = branchKidCount === hiddenKidsCount ? `↳ ${hiddenKidsCount}` : `+${hiddenKidsCount}`;
            badges.push(
              `<button class="meta-mark mark-folded-count" data-fold-id="${escapeHtml(node.id)}" title="${escapeHtml(i18n.foldedCountTip(hiddenKidsCount))}">${label}</button>`
            );
          }
          if (isBranch) {
            const kindTip = node.kind === 'swarm' ? i18n.swarmBadge : i18n.subBadge;
            badges.push(
              `<span class="meta-mark ${node.kind === 'swarm' ? 'mark-swarm' : 'mark-sub'}" title="${escapeHtml(kindTip)}">${node.kind === 'swarm' ? ICON_SWARM : ICON_SUBAGENT}</span>`
            );
            if (bm && bm.model) {
              badges.push(`<span class="meta-mark mark-model">${escapeHtml(bm.model)}</span>`);
            }
          } else {
            if (
              showDetail &&
              !showFull &&
              Array.isArray(node.openItems) &&
              node.openItems.length > 0 &&
              state.lens !== 'conclusions'
            ) {
              badges.push(`<span class="meta-mark meta-open-count" title="${escapeHtml(i18n.open)}">${OPEN_RING_SVG}${node.openItems.length}</span>`);
            }
            if (showDetail) {
              if (node.isStale) {
                badges.push(`<span class="meta-mark mark-stale" title="${escapeHtml(i18n.staleBadge)}">${ICON_STALE}</span>`);
              } else if (node.verifiedByCommand) {
                badges.push(`<span class="meta-mark mark-verified" title="${escapeHtml(i18n.verifiedTip)}">✓</span>`);
              }
            }
          }

          const openConvBtnHtml =
            isBranch && bm && bm.conversationId
              ? `<button class="open-conv-btn" data-open-conv="${escapeHtml(bm.conversationId)}" title="${escapeHtml(i18n.openConvFull)}" aria-label="${escapeHtml(i18n.openConvFull)}">${ICON_EXTERNAL}</button>`
              : '';

          const hasEvidence =
            (node.touchedFiles && node.touchedFiles.length > 0) ||
            (node.commands && node.commands.length > 0);
          const details = [];
          if (!isDrawerOpen) {
            if (!isBranch && showDetail && state.lens !== 'conclusions') {
              const cmdLen = (node.commands && node.commands.length) || 0;
              const fileHint = shortFileLabel(node.touchedFiles, cmdLen);
              if (fileHint) {
                details.push(
                  `<div class="sub-block sub-files"><button class="meta-file-btn" data-ev-toggle="${escapeHtml(node.id)}" title="${escapeHtml(fileHint)}">${ICON_FILE}<span>${escapeHtml(fileHint)}</span></button></div>`
                );
              }
              if (hasEvidence && state.expandedEvidenceIds.has(node.id)) {
                const evLines = [];
                for (const f of node.touchedFiles || []) {
                  const isStaleFile = (node.staleFiles || []).includes(f);
                  evLines.push(
                    `<button class="evidence-file-btn${isStaleFile ? ' is-stale-file' : ''}" data-open-file="${escapeHtml(f)}" title="${escapeHtml(f)}">${isStaleFile ? '! ' : ''}${escapeHtml(f)}</button>`
                  );
                }
                for (const c of node.commands || []) {
                  evLines.push(`<div>${c.isOk ? '✓' : '×'} $ ${escapeHtml(c.command)}</div>`);
                }
                details.push(`<div class="evidence-box">${evLines.join('')}</div>`);
              }
            }
            if (showDetail && node.question && !normTextEq(headingText, node.question) && state.lens !== 'open') {
              details.push(`<div class="sub-block sub-question"><span>${escapeHtml(node.question)}</span></div>`);
            }
            if (showDetail && node.conclusion && state.lens !== 'open') {
              const staleCls = node.isStale ? 'stale-conc' : '';
              details.push(
                `<div class="sub-block sub-conclusion ${staleCls}">
                  <span>${escapeHtml(node.conclusion)}</span>
                </div>`
              );
            }
            if (showFull && Array.isArray(node.openItems) && node.openItems.length > 0 && state.lens !== 'conclusions') {
              for (const item of node.openItems) {
                details.push(
                  `<div class="sub-block">
                    <span class="sub-open">${OPEN_RING_SVG}<span>${escapeHtml(item)}</span></span>
                  </div>`
                );
              }
            }
          } else {
            const drawerParts = [];
            if (node.userPreview) {
              drawerParts.push(
                `<div><div class="drawer-label">${escapeHtml(i18n.drawerPrompt)}</div><div class="drawer-text">${escapeHtml(node.userPreview)}</div></div>`
              );
            }
            const replyText = node.replyPreview || node.conclusion || '';
            if (replyText) {
              drawerParts.push(
                `<div><div class="drawer-label">${escapeHtml(i18n.drawerReply)}</div><div class="drawer-text is-reply">${escapeHtml(replyText)}</div></div>`
              );
            }
            if (Array.isArray(node.openItems) && node.openItems.length > 0) {
              for (const item of node.openItems) {
                drawerParts.push(
                  `<div class="sub-block"><span class="sub-open">${OPEN_RING_SVG}<span>${escapeHtml(item)}</span></span></div>`
                );
              }
            }
            if (Array.isArray(node.touchedFiles) && node.touchedFiles.length > 0) {
              const fileBtns = node.touchedFiles
                .map((f) => {
                  const isStaleFile = (node.staleFiles || []).includes(f);
                  const base = f.split(/[\\/]/).pop();
                  return `<button class="evidence-file-btn${isStaleFile ? ' is-stale-file' : ''}" data-open-file="${escapeHtml(f)}" title="${escapeHtml(f)}">${isStaleFile ? '! ' : ''}${escapeHtml(base)}${f !== base ? ` <span style="opacity:0.6">· ${escapeHtml(f)}</span>` : ''}</button>`;
                })
                .join('');
              drawerParts.push(`<div><div class="drawer-label">${escapeHtml(i18n.drawerFiles)}</div><div class="evidence-box">${fileBtns}</div></div>`);
            }
            if (Array.isArray(node.commands) && node.commands.length > 0) {
              const cmdLines = node.commands
                .map((c) => `<div>${c.isOk ? '✓' : '×'} $ ${escapeHtml(c.command)}</div>`)
                .join('');
              drawerParts.push(`<div><div class="drawer-label">${escapeHtml(i18n.drawerCmds)}</div><div class="evidence-box">${cmdLines}</div></div>`);
            }
            const drawerBtns = [
              `<button class="chip icon-chip" data-ab-action="quote" data-ab-node="${escapeHtml(node.id)}" title="${escapeHtml(i18n.quote)}" aria-label="${escapeHtml(i18n.quote)}">${ICON_QUOTE}</button>`,
              `<button class="chip icon-chip${node.pinned ? ' on' : ''}" data-ab-action="pin" data-ab-node="${escapeHtml(node.id)}" title="${escapeHtml(node.pinned ? i18n.unpin : i18n.pin)}" aria-label="${escapeHtml(node.pinned ? i18n.unpin : i18n.pin)}">${ICON_PIN}</button>`
            ];
            if (isBranch && bm && bm.conversationId) {
              drawerBtns.push(
                `<button class="open-conv-btn" data-open-conv="${escapeHtml(bm.conversationId)}" title="${escapeHtml(i18n.openConvFull)}" aria-label="${escapeHtml(i18n.openConvFull)}">${ICON_EXTERNAL}</button>`
              );
            }
            drawerParts.push(`<div class="drawer-actions">${drawerBtns.join('')}</div>`);
            details.push(`<div class="turn-drawer">${drawerParts.join('')}</div>`);
          }

          let kidsHtml = '';
          if (hasKids) {
            const stickyKids = allKids.filter(stickyNode);
            const restKids = allKids.filter((k) => !stickyNode(k));
            if (isCollapsed) {
              if (stickyKids.length > 0) {
                kidsHtml = `<div class="tree-children pinned-only">${stickyKids
                  .map((k) => renderNodeHtml(k, depth + 1))
                  .join('')}</div>`;
              }
            } else {
              const showAll = state.expandedMoreIds.has(node.id) || allKids.length <= MAX_SHOWN;
              const recentRestIds = new Set(restKids.slice(-MAX_SHOWN).map((k) => k.id));
              const visibleKids = showAll
                ? allKids
                : allKids.filter((k) => stickyNode(k) || recentRestIds.has(k.id));
              const hiddenCount = !showAll ? allKids.length - visibleKids.length : 0;
              const moreBtn =
                hiddenCount > 0
                  ? `<button class="more-siblings-btn" data-more-id="${escapeHtml(node.id)}">${i18n.expandMore(hiddenCount)}</button>`
                  : allKids.length > MAX_SHOWN && visibleKids.length === allKids.length
                    ? `<button class="more-siblings-btn" data-less-id="${escapeHtml(node.id)}">${i18n.collapseMore}</button>`
                    : '';
              kidsHtml = `<div class="tree-children">${moreBtn}${visibleKids
                .map((k) => renderNodeHtml(k, depth + 1))
                .join('')}</div>`;
            }
          }

          const statusIconHtml = `<button class="status-icon-btn" data-status-trigger="${escapeHtml(node.id)}" style="color:${stInfo.color}" title="${escapeHtml(i18n.statusTip(stLabel))}" aria-label="${escapeHtml(stLabel)}">${renderStatusSvg(nodeStatus, isFire, 14)}</button>`;

          const pinMarkHtml = stickyNode(node)
            ? `<span class="meta-mark mark-pin" title="${escapeHtml(node.importance ? `${i18n.importance} ${node.importance}` : i18n.pin)}">${node.importance ? '★'.repeat(node.importance) : '◉'}</span>`
            : '';

          let statusPickerHtml = '';
          if (state.statusPickerNodeId === node.id) {
            const rowsHtml = (STATUS_GROUPS || [])
              .map((group) => {
                const chips = group
                  .map((stKey) => {
                    const meta = getStatusMeta(stKey);
                    const lbl = state.lang === 'zh' ? meta.zhLabel : meta.label;
                    return `<button class="status-chip${nodeStatus === stKey ? ' on' : ''}" data-status-set="${stKey}" data-status-node="${escapeHtml(node.id)}" title="${escapeHtml(meta.label)}"><span style="color:${meta.color};display:inline-flex">${renderStatusSvg(stKey, false, 12)}</span><span>${escapeHtml(lbl)}</span></button>`;
                  })
                  .join('');
                return `<div class="status-picker-row">${chips}</div>`;
              })
              .join('');
            const autoBtn = node.isStatusManual
              ? `<button class="chip" data-status-set="" data-status-node="${escapeHtml(node.id)}">${escapeHtml(i18n.statusAuto)}</button>`
              : '';
            statusPickerHtml = `
              <div class="status-picker">
                <div class="status-picker-head">
                  <span class="status-picker-title">${escapeHtml(i18n.statusPickerTitle)} · ${escapeHtml(stLabel)}</span>
                  <span style="display:inline-flex;gap:4px">${autoBtn}<button class="chip icon-chip" data-status-close="1" aria-label="Close">×</button></span>
                </div>
                ${rowsHtml}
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
                ${chip('pin', ICON_PIN, Boolean(node.pinned), node.pinned ? i18n.unpin : i18n.pin, '', true)}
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

          const turnNumHtml = node.isTopicGroup
            ? ''
            : `<span class="turn-num">${isBranch ? '↳' : formatTurn(node.turn)}</span>`;

          return `
            <div class="node-wrap ${depth === 0 ? 'root-topic' : ''}" data-node-id="${escapeHtml(node.id)}">
              <div class="node-card ${dimmedClass} ${hiClass} ${pinClass} ${branchClass}" data-card-node="${escapeHtml(node.id)}">
                <div class="node-head" data-title-row="${escapeHtml(node.id)}" title="${escapeHtml(isBranch && bm && bm.conversationId ? i18n.branchRowTip : i18n.titleRowTip)}">
                  ${statusIconHtml}
                  ${turnNumHtml}
                  <span class="node-title ${depth === 0 ? 'is-root' : ''} ${cancelledClass}">${escapeHtml(headingText)}</span>
                  <span class="badges-inline">${badges.join('')}</span>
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

        const sparkEl = document.getElementById('sparkTrack');
        const prevSparkScroll = sparkEl.scrollLeft;
        const sparkNodes = countableNodes;
        sparkEl.innerHTML = sparkNodes
          .map((n) => {
            const cls = [];
            const st = n.status || 'TODO';
            const stMeta = getStatusMeta(st);
            const stLabel = state.lang === 'zh' ? stMeta.zhLabel : stMeta.label;
            const bmStatus = n.branchMeta && n.branchMeta.status;
            if (st === 'DOING' || bmStatus === 'running' || bmStatus === 'working') cls.push('is-running');
            else if (st === 'ERRORED' || st === 'FAILED' || st === 'HITLIMIT' || n.isStale) cls.push('is-stale');
            else if (isOpenStatus(st)) cls.push('is-open');
            else if (n.verifiedByCommand) cls.push('is-verified');
            else if (n.conclusion) cls.push('is-conc');
            if (stickyNode(n)) cls.push('is-pin');
            if (state.highlightedId === n.id) cls.push('is-active');
            const pinTip = stickyNode(n) ? (n.importance ? ` · ★${n.importance}` : ' · pinned') : '';
            const branchTip = bmStatus ? ` · ${n.kind}:${bmStatus}` : '';
            const sparkTitle = n.isTopicGroup
              ? n.title
              : `${formatTurn(n.turn)} ${n.title}`;
            return `<div class="spark-cell ${cls.join(' ')}" data-spark-id="${escapeHtml(n.id)}" title="${escapeHtml(sparkTitle)} · ${escapeHtml(stLabel)}${escapeHtml(branchTip)}${escapeHtml(pinTip)}"></div>`;
          })
          .join('');

        if ((state._scrollRulerToEnd || !state.hasInitializedScroll) && sparkNodes.length > 0) {
          sparkEl.scrollLeft = sparkEl.scrollWidth;
          if (!state.hasInitializedScroll) {
            container.scrollTop = container.scrollHeight;
            state.hasInitializedScroll = true;
          }
          state._scrollRulerToEnd = false;
        } else {
          sparkEl.scrollLeft = prevSparkScroll;
        }

        const topicCnt = nodes.filter((n) => !n.parentId).length;
        const realTurnCnt =
          nodes.filter((n) => !n.isTopicGroup && n.kind !== 'subagent' && n.kind !== 'swarm').length ||
          nodes.length;
        document.getElementById('rulerName').textContent = i18n.rulerName;
        document.getElementById('rulerMeta').textContent = i18n.footerMeta(topicCnt, realTurnCnt);
      }

      document.addEventListener('keydown', (e) => {
        if (e.isComposing) return;
        const activeTag = document.activeElement && document.activeElement.tagName;
        if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
          if (e.key === 'Escape') {
            state.query = '';
            document.getElementById('searchInput').value = '';
            document.activeElement.blur();
            render();
          }
          return;
        }
        if (e.key === 'Escape' && (state.menuNodeId || state.statusPickerNodeId)) {
          state.menuNodeId = null;
          state.statusPickerNodeId = null;
          render();
          return;
        }
        if (e.key === '/') {
          e.preventDefault();
          document.getElementById('searchInput').focus();
          return;
        }
        const order = state.visibleOrderIds;
        if (!order.length) return;
        const curIdx = order.indexOf(state.highlightedId);
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          const nextId = order[Math.min(order.length - 1, curIdx + 1)];
          jumpToNode(nextId);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          const prevId = order[Math.max(0, curIdx <= 0 ? 0 : curIdx - 1)];
          jumpToNode(prevId);
        } else if (e.key === 'Enter' && state.highlightedId) {
          clearPendingTitleClick();
          toggleTitleRowFold(state.highlightedId);
        }
      });

      document.addEventListener('mousedown', (e) => {
        if (!state.menuNodeId && !state.statusPickerNodeId) return;
        let changed = false;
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

      document.addEventListener('click', (e) => {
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
              if (state.collapsedIds.has(id)) state.collapsedIds.delete(id);
              else state.collapsedIds.add(id);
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
        const sparkEl = e.target.closest('[data-spark-id]');
        if (sparkEl) {
          const id = sparkEl.getAttribute('data-spark-id');
          const node = state.nodes.find((n) => n.id === id);
          if (node) {
            expandNodeFromRuler(node);
            const latestId = getLatestNodeId(state.nodes);
            state.highlightedId = id;
            state.userSelectedNode = Boolean(latestId && id !== latestId);
            render();
            const dom = document.querySelector(`[data-node-id="${id}"]`);
            if (dom && dom.scrollIntoView) dom.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            const activeCell = document.querySelector(`[data-spark-id="${id}"]`);
            if (activeCell && activeCell.scrollIntoView) activeCell.scrollIntoView({ inline: 'nearest', block: 'nearest' });
            showToast(node.isTopicGroup ? node.title : `${formatTurn(node.turn)} ${node.title}`);
          }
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
          const id = foldEl.getAttribute('data-fold-id');
          if (state.collapsedIds.has(id)) state.collapsedIds.delete(id);
          else state.collapsedIds.add(id);
          render();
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
          if (state.expandedEvidenceIds.has(id)) {
            state.expandedEvidenceIds.delete(id);
          } else {
            state.expandedEvidenceIds.add(id);
          }
          render();
          return;
        }
        const titleRowEl = e.target.closest('[data-title-row]');
        if (
          titleRowEl &&
          !e.target.closest('[data-status-trigger], .status-picker, [data-fold-id], [data-ev-toggle], [data-more-menu], [data-open-conv]')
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
        }
      });

      document.addEventListener('dblclick', (e) => {
        const titleRowEl = e.target && e.target.closest && e.target.closest('[data-title-row]');
        if (
          !titleRowEl ||
          e.target.closest('[data-status-trigger], .status-picker, [data-fold-id], [data-ev-toggle], [data-more-menu], [data-open-conv]')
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

      document.getElementById('sparkTrack').addEventListener('wheel', (e) => {
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
          e.preventDefault();
          e.currentTarget.scrollLeft += e.deltaY;
        }
      }, { passive: false });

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

      document.getElementById('refreshBtn').addEventListener('click', () => { void handleRefreshClick(); });
      document.getElementById('densityBtn').addEventListener('click', handleDensityClick);
      document.getElementById('refineBtn').addEventListener('click', () => { void handleRefineClick(); });
      document.getElementById('sessionTitle').addEventListener('click', () => {
        if (!isCodexHostWithPicker() || !state.conversationId) return;
        state.showThreadPicker = !state.showThreadPicker;
        if (state.showThreadPicker) void loadAvailableThreads();
        else render();
      });

      let lastFocusSyncAt = 0;
      const FOCUS_SYNC_COOLDOWN_MS = 1500;
      window.addEventListener('focus', () => {
        if (!state.conversationId) return;
        const now = Date.now();
        if (now - lastFocusSyncAt < FOCUS_SYNC_COOLDOWN_MS) return;
        lastFocusSyncAt = now;
        idlePollStreak = 0;
        void fetchOutline(true, { useSince: true });
        scheduleNextPoll();
      });
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && state.conversationId) {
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

      render();
      if (state.conversationId) {
        void fetchOutline(false);
        startLivePoll();
      }
    })();
  
