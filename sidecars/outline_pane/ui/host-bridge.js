// Shared host communication, theme synchronization, clipboard, file/conversation actions,
// and bounded client outline cache for AGY, Codex, and WorkBuddy panels.
window.__OUTLINE_HOST_BRIDGE__ = (function () {
  function apiFetch(url, opts) {
    if (typeof window !== 'undefined' && window.sidecar && typeof window.sidecar.fetch === 'function') {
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

  function resolveAbsFilePath(relOrAbs, workspaceRoot) {
    const raw = String(relOrAbs || '').trim();
    if (!raw) return '';
    if (raw.startsWith('/') || /^[A-Za-z]:[\\/]/.test(raw)) return raw;
    const root = String(workspaceRoot || '').replace(/[\\/]+$/, '');
    if (!root) return raw;
    return `${root}/${raw.replace(/^[./\\]+/, '')}`;
  }

  function copyFallback(text) {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).catch(() => {});
      }
    } catch (_) {}
    try {
      if (typeof document !== 'undefined' && document.createElement && document.body) {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
    } catch (_) {}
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
    if (typeof document === 'undefined' || !document.documentElement) return;
    if (explicitTheme === 'dark' || explicitTheme === 'light') {
      document.documentElement.setAttribute('data-theme', explicitTheme);
      return;
    }
    if (typeof getComputedStyle !== 'function') return;
    const bgVal = getComputedStyle(document.documentElement).getPropertyValue('--background');
    const lum = parseCssColorLuminance(bgVal);
    if (lum !== null) {
      document.documentElement.setAttribute('data-theme', lum < 0.45 ? 'dark' : 'light');
    }
  }

  function installHostThemeSync() {
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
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
    }
    if (typeof MutationObserver === 'function' && typeof document !== 'undefined' && document.documentElement) {
      new MutationObserver(() => syncHostScheme()).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['style', 'class']
      });
    }
    syncHostScheme();
  }

  function lruMapSet(map, key, value, max) {
    if (map.has(key)) map.delete(key);
    else if (map.size >= max) {
      const oldest = map.keys().next().value;
      if (oldest !== undefined) map.delete(oldest);
    }
    map.set(key, value);
  }

  function createClientOutlineCache({ prefix, maxEntries = 20, maxBytes = 160 * 1024, memoryLimit = 16 } = {}) {
    const sessionPayloadCache = new Map();

    function pruneClientOutlineStorage(keepCount) {
      if (typeof localStorage === 'undefined') return;
      const entries = [];
      try {
        for (let i = 0; i < localStorage.length; i += 1) {
          const k = localStorage.key(i);
          if (!k || !k.startsWith(prefix)) continue;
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
          const raw = localStorage.getItem(prefix + cid);
          if (raw) {
            const hit = JSON.parse(raw);
            if (hit && hit.payload && Array.isArray(hit.payload.nodes)) {
              lruMapSet(sessionPayloadCache, cid, hit.payload, memoryLimit);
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
      lruMapSet(sessionPayloadCache, cid, slim, memoryLimit);
      try {
        if (typeof localStorage === 'undefined') return;
        const serialized = JSON.stringify({ at: Date.now(), payload: slim });
        if (serialized.length > maxBytes) return;
        const key = prefix + cid;
        try {
          localStorage.setItem(key, serialized);
        } catch (_) {
          pruneClientOutlineStorage(Math.floor(maxEntries / 2));
          try { localStorage.setItem(key, serialized); } catch (_) {}
        }
        pruneClientOutlineStorage(maxEntries);
      } catch (_) {}
    }

    return {
      sessionPayloadCache,
      pruneClientOutlineStorage,
      readClientOutlineCache,
      writeClientOutlineCache
    };
  }

  function createHostActions({ getWorkspaceRoot, getConversationId, getI18n, getConversationTitle, showToast, basename }) {
    function openFileInHost(relOrAbs) {
      const abs = resolveAbsFilePath(relOrAbs, getWorkspaceRoot());
      if (!abs) return;
      const base = basename(abs);
      const i18n = getI18n();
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

    function openConversationInHost(targetConvId) {
      const cid = String(targetConvId || '').trim();
      if (!cid) return;
      if (window.sidecar && window.sidecar.ui && typeof window.sidecar.ui.toggleConversation === 'function') {
        window.sidecar.ui.toggleConversation(cid);
        return;
      }
      copyFallback(cid);
      showToast(getI18n().copiedConvId);
    }

    function quoteTextToComposer(anchorText, uriSuffix, selectionText) {
      const i18n = getI18n();
      const convId = typeof getConversationId === 'function' ? getConversationId() : '';
      if (window.sidecar && window.sidecar.ui && typeof window.sidecar.ui.addArtifactComment === 'function') {
        window.sidecar.ui.addArtifactComment({
          uri: `outline://${convId || 'session'}/${uriSuffix}`,
          comment: anchorText,
          selection: selectionText,
          pageTitle: getConversationTitle() || i18n.defaultTitle,
          fallbackConversationId: convId || undefined
        });
      }
      copyFallback(anchorText);
    }

    return {
      openFileInHost,
      openConversationInHost,
      quoteTextToComposer
    };
  }

  return {
    apiFetch,
    fileUriToPath,
    pathToFileUri,
    resolveAbsFilePath,
    copyFallback,
    parseCssColorLuminance,
    syncHostScheme,
    installHostThemeSync,
    lruMapSet,
    createClientOutlineCache,
    createHostActions
  };
})();
