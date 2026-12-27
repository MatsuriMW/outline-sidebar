(function () {
  var hasWbPreload = false;
  try {
    hasWbPreload = Boolean(
      window.__mcpHostTestApi && typeof window.__mcpHostTestApi.getWBCurrentSessionId === 'function'
    );
  } catch (_) {
    hasWbPreload = false;
  }

  var isIframe = false;
  try {
    isIframe = Boolean(window.parent && window.parent !== window);
  } catch (_) {
    isIframe = true;
  }

  // Pitfall #3: Inside WorkBuddy's Electron <webview>, window.parent === window.
  var isEmbedded = hasWbPreload || isIframe;

  var rawSearch =
    (typeof window.__ANTIGRAVITY_SIDECAR_SEARCH__ === 'string' &&
      window.__ANTIGRAVITY_SIDECAR_SEARCH__) ||
    location.search ||
    '';
  var sp = new URLSearchParams(rawSearch);

  var currentConvId = (sp.get('conversationId') || sp.get('sessionId') || '').trim();
  var hostCapabilities = {};
  var hostContext = {};
  var rpcSeq = 1;
  var pending = new Map();
  var initReady = false;
  var receivedInitialBind = Boolean(currentConvId);
  var pendingSessionsCache = null;
  var serverHostLocale = '';
  var serverHostLocaleExplicit = false;
  var ctxLocale = '';
  var fallbackPickerTimer = null;

  function clearFallbackPickerTimer() {
    if (fallbackPickerTimer) {
      clearTimeout(fallbackPickerTimer);
      fallbackPickerTimer = null;
    }
  }

  function normalizeLocale(v) {
    if (typeof v !== 'string') return '';
    var s = v.trim();
    if (!s) return '';
    return /^zh/i.test(s) ? 'zh' : 'en';
  }

  function isValidBoundId(val) {
    return typeof val === 'string' && val.trim().length > 0 && !/^(auto|current|default)$/i.test(val.trim());
  }

  function setTabAppearance() {
    try {
      document.title = 'Outline';
      if (!document.querySelector('link[rel="icon"]')) {
        var link = document.createElement('link');
        link.rel = 'icon';
        link.type = 'image/svg+xml';
        var svg =
          '<svg viewBox="0 0 128 128" width="32" height="32">' +
          '<rect x="14" y="14" width="100" height="100" rx="22" fill="#181817" stroke="#3a3935" stroke-width="4"/>' +
          '<rect x="34" y="37" width="8" height="8" rx="1.5" fill="#e6e5e0"/>' +
          '<rect x="50" y="38" width="44" height="6" rx="3" fill="#e6e5e0"/>' +
          '<path d="M 38 51 L 38 88 M 38 64 L 49 64 M 38 88 L 49 88" stroke="#575650" stroke-width="3" fill="none"/>' +
          '<circle cx="55" cy="64" r="4" fill="#989790"/>' +
          '<rect x="65" y="61" width="29" height="6" rx="3" fill="#989790"/>' +
          '<circle cx="55" cy="88" r="4" stroke="#c5925b" stroke-width="2.5" fill="none"/>' +
          '<rect x="65" y="85" width="22" height="6" rx="3" fill="#989790"/>' +
          '</svg>';
        link.href = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
        document.head.appendChild(link);
      }
    } catch (_) {}
  }

  function emitHostBind(detail) {
    try {
      window.dispatchEvent(new CustomEvent('outline-host-bind', { detail: detail }));
    } catch (_) {}
  }

  function extractSessionIdFromObj(obj) {
    if (!obj || typeof obj !== 'object') return '';
    var keys = ['sessionId', 'session_id', 'conversationId', 'conversation_id', 'wbSessionId'];
    for (var i = 0; i < keys.length; i++) {
      var val = obj[keys[i]];
      if (isValidBoundId(val)) return val.trim();
    }
    return '';
  }

  function parseCssLum(str) {
    var s = String(str || '').trim().toLowerCase();
    var hex = s.match(/^#([0-9a-f]{3,8})$/);
    var r, g, b;
    if (hex) {
      var h = hex[1];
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
      var rgb = s.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/);
      if (!rgb) return null;
      r = Number(rgb[1]);
      g = Number(rgb[2]);
      b = Number(rgb[3]);
    }
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  }

  function applyHostContext(ctx) {
    if (!ctx || typeof ctx !== 'object') return;
    Object.assign(hostContext, ctx);
    var root = document.documentElement;

    if (ctx.styles && ctx.styles.variables && typeof ctx.styles.variables === 'object') {
      var vars = ctx.styles.variables;
      var varKeys = Object.keys(vars);
      for (var i = 0; i < varKeys.length; i++) {
        var k = varKeys[i];
        var v = vars[k];
        if (typeof v === 'string' && k.startsWith('--')) {
          try {
            root.style.setProperty(k, v);
          } catch (_) {}
        }
      }
    }

    var theme = ctx.theme;
    if (theme === 'dark' || theme === 'light') {
      root.setAttribute('data-theme', theme);
      try {
        window.postMessage({ type: 'theme-change', theme: theme }, '*');
      } catch (_) {}
    } else if (ctx.styles && ctx.styles.variables) {
      var bg = ctx.styles.variables['--color-background-primary'] || ctx.styles.variables['--background'];
      var lum = parseCssLum(bg);
      if (lum !== null) {
        var inferred = lum < 0.45 ? 'dark' : 'light';
        root.setAttribute('data-theme', inferred);
        try {
          window.postMessage({ type: 'theme-change', theme: inferred }, '*');
        } catch (_) {}
      }
    }

    if (ctx.locale) {
      var nl = normalizeLocale(ctx.locale);
      if (nl && nl !== ctxLocale) {
        ctxLocale = nl;
        if (!serverHostLocale && (currentConvId || receivedInitialBind)) {
          emitHostBind({ locale: nl });
        }
      }
    }

    if (!currentConvId) {
      var ctxSid = extractSessionIdFromObj(ctx);
      if (ctxSid) {
        receivedInitialBind = true;
        clearFallbackPickerTimer();
        currentConvId = ctxSid;
        emitHostBind({ conversationId: ctxSid, locale: serverHostLocale || ctxLocale || '' });
      }
    }
  }

  function postToHost(msg) {
    if (!isEmbedded) return;
    try {
      window.parent.postMessage(msg, '*');
    } catch (_) {}
  }

  function sendRpc(method, params, timeoutMs) {
    if (!isEmbedded) {
      return Promise.reject(new Error('Not embedded in WorkBuddy MCP Apps host'));
    }
    var id = rpcSeq++;
    return new Promise(function (resolve, reject) {
      var timer = setTimeout(function () {
        pending.delete(id);
        reject(new Error('MCP host timeout: ' + method));
      }, timeoutMs || 30000);
      pending.set(id, { resolve: resolve, reject: reject, timer: timer });
      postToHost({
        jsonrpc: '2.0',
        id: id,
        method: method,
        params: params || {}
      });
    });
  }

  function sendNotification(method, params) {
    postToHost({
      jsonrpc: '2.0',
      method: method,
      params: params || {}
    });
  }

  function unwrapToolResult(res) {
    if (!res || typeof res !== 'object') return { ok: false, error: 'Empty tool response' };
    if (res.isError) {
      var errText =
        res.content && res.content[0] && res.content[0].text
          ? String(res.content[0].text)
          : 'Tool call failed';
      return { ok: false, error: errText };
    }
    if (res.structuredContent && typeof res.structuredContent === 'object') {
      return res.structuredContent;
    }
    if (res.content && res.content[0] && typeof res.content[0].text === 'string') {
      try {
        return JSON.parse(res.content[0].text);
      } catch (_) {
        return { ok: true, value: { text: res.content[0].text } };
      }
    }
    return { ok: true, value: res };
  }

  function callServerTool(name, args, timeoutMs) {
    return sendRpc('tools/call', { name: name, arguments: args || {} }, timeoutMs).then(unwrapToolResult);
  }

  function makeFetchResponse(status, body) {
    return {
      ok: status >= 200 && status < 300,
      status: status,
      json: function () {
        return Promise.resolve(body);
      }
    };
  }

  function bindSession(sid, extra) {
    var clean = String(sid || '').trim();
    if (!isValidBoundId(clean)) return;
    receivedInitialBind = true;
    clearFallbackPickerTimer();
    currentConvId = clean;
    emitHostBind(Object.assign({ conversationId: clean, locale: serverHostLocale || ctxLocale || '' }, extra || {}));
  }

  function handleIncomingPayload(payload) {
    if (!payload || typeof payload !== 'object') return;
    var sid = extractSessionIdFromObj(payload);
    var sessions = Array.isArray(payload.sessions)
      ? payload.sessions
      : Array.isArray(payload.threads)
        ? payload.threads
        : undefined;
    var initialOutline = payload.outline && Array.isArray(payload.outline.nodes) ? payload.outline : undefined;
    var updateInfo =
      payload.updateInfo !== undefined
        ? payload.updateInfo
        : payload.outline && payload.outline.updateInfo !== undefined
          ? payload.outline.updateInfo
          : undefined;
    var dismissedUpdate =
      payload.dismissedUpdate !== undefined
        ? payload.dismissedUpdate
        : payload.outline && payload.outline.dismissedUpdate !== undefined
          ? payload.outline.dismissedUpdate
          : undefined;
    var hl = normalizeLocale(payload.hostLocale || (payload.outline && payload.outline.hostLocale));
    var hasExplicit =
      typeof payload.hostLocaleExplicit === 'boolean' ||
      Boolean(payload.outline && typeof payload.outline.hostLocaleExplicit === 'boolean');
    var hlExp =
      typeof payload.hostLocaleExplicit === 'boolean'
        ? payload.hostLocaleExplicit
        : payload.outline && typeof payload.outline.hostLocaleExplicit === 'boolean'
          ? payload.outline.hostLocaleExplicit
          : false;
    if (hl) {
      if (hasExplicit) {
        serverHostLocaleExplicit = hlExp;
      } else if (hl !== serverHostLocale) {
        serverHostLocaleExplicit = false;
      }
      serverHostLocale = hl;
    }
    var effectiveLocale = serverHostLocale || ctxLocale || '';
    var effectiveLocaleExplicit = serverHostLocale ? serverHostLocaleExplicit : false;
    if (sessions) pendingSessionsCache = sessions;
    if (sid) {
      bindSession(sid, {
        view: payload.view,
        initialPayload: initialOutline,
        threads: sessions,
        locale: effectiveLocale,
        localeExplicit: effectiveLocaleExplicit,
        updateInfo: updateInfo,
        dismissedUpdate: dismissedUpdate
      });
    } else if (sessions && !currentConvId) {
      emitHostBind({
        conversationId: '',
        view: payload.view,
        threads: sessions,
        locale: effectiveLocale,
        localeExplicit: effectiveLocaleExplicit,
        updateInfo: updateInfo,
        dismissedUpdate: dismissedUpdate
      });
    } else if (hl || updateInfo !== undefined || dismissedUpdate !== undefined) {
      emitHostBind({
        view: payload.view,
        locale: hl,
        localeExplicit: hl ? effectiveLocaleExplicit : hasExplicit ? hlExp : undefined,
        updateInfo: updateInfo,
        dismissedUpdate: dismissedUpdate
      });
    }
  }

  function handleHostMessage(event) {
    var data = event && event.data;
    if (!data || typeof data !== 'object' || data.jsonrpc !== '2.0') return;

    if (data.id !== undefined && data.id !== null && pending.has(data.id) && !data.method) {
      var entry = pending.get(data.id);
      pending.delete(data.id);
      clearTimeout(entry.timer);
      if (data.error) {
        entry.reject(new Error(data.error.message || 'RPC error'));
      } else {
        entry.resolve(data.result);
      }
      return;
    }

    if (data.method === 'ui/resource-teardown') {
      postToHost({ jsonrpc: '2.0', id: data.id, result: {} });
      return;
    }

    if (data.method === 'ui/notifications/host-context-changed') {
      applyHostContext(data.params);
      return;
    }

    if (data.method === 'ui/notifications/tool-input') {
      var args = (data.params && data.params.arguments) || {};
      var inputSid = extractSessionIdFromObj(args);
      if (inputSid && !currentConvId) {
        bindSession(inputSid);
      }
      return;
    }

    if (data.method === 'ui/notifications/tool-result') {
      var res = unwrapToolResult(data.params);
      if (res && res.ok !== false) {
        handleIncomingPayload(res.value || res);
      }
    }
  }

  function fileUriToPath(uri) {
    if (!uri || typeof uri !== 'string') return '';
    if (!uri.startsWith('file://')) return uri;
    try {
      var p = decodeURIComponent(uri.slice('file://'.length));
      if (/^\/[A-Za-z]:\//.test(p)) p = p.slice(1);
      return p;
    } catch (_) {
      return '';
    }
  }

  function listSessionsFromHost() {
    if (!isEmbedded) {
      return window
        .fetch('/api/sessions')
        .then(function (r) {
          return r.json();
        })
        .then(function (j) {
          return (j && j.value) || [];
        });
    }
    return callServerTool('outline_panel_list_sessions', { limit: 20 }, 15000).then(function (res) {
      if (!res || res.ok === false) return pendingSessionsCache || [];
      var arr = Array.isArray(res.sessions) ? res.sessions : Array.isArray(res.value) ? res.value : [];
      pendingSessionsCache = arr;
      return arr;
    });
  }

  function waitForInChatRefine(sessionId, baselineRefinedAt, timeoutMs) {
    var deadline = Date.now() + (timeoutMs || 65000);
    return new Promise(function (resolve, reject) {
      function tick() {
        if (Date.now() > deadline) {
          reject(new Error('Refine timed out waiting for WorkBuddy assistant.'));
          return;
        }
        setTimeout(function () {
          callServerTool('outline_panel_get', { sessionId: sessionId, lens: 'all', sync: false }, 10000)
            .then(function (pollRes) {
              if (
                pollRes &&
                pollRes.ok &&
                pollRes.value &&
                pollRes.value.refined &&
                Number(pollRes.value.refinedAt || 0) > Number(baselineRefinedAt || 0)
              ) {
                resolve(pollRes);
                return;
              }
              tick();
            })
            .catch(function () {
              tick();
            });
        }, 1500);
      }
      tick();
    });
  }

  function runInChatRefineFallback(actionSid, res) {
    return queryCurrentWorkBuddySessionId().then(function (activeWbSid) {
      if (!activeWbSid || activeWbSid !== actionSid) {
        return makeFetchResponse(409, {
          ok: false,
          error: !activeWbSid
            ? 'Unable to verify active WorkBuddy session; open the bound session and retry Refine.'
            : 'Active WorkBuddy session does not match bound outline session.'
        });
      }
      return sendRpc(
        'ui/message',
        {
          role: 'user',
          content: [{ type: 'text', text: String(res.refinePrompt) }]
        },
        15000
      )
        .then(function () {
          return waitForInChatRefine(actionSid, res.baselineRefinedAt, 65000);
        })
        .then(function (pollRes) {
          return makeFetchResponse(200, pollRes);
        })
        .catch(function (err) {
          return makeFetchResponse(500, {
            ok: false,
            error: (err && err.message) || res.error || 'Refine failed.'
          });
        });
    });
  }

  function queryCurrentWorkBuddySessionId() {
    if (!isEmbedded) return Promise.resolve('');
    return sendRpc('host/getWBCurrentSessionId', {}, 5000)
      .then(function (res) {
        if (isValidBoundId(res)) return res.trim();
        return extractSessionIdFromObj(res);
      })
      .catch(function () {
        if (window.__mcpHostTestApi && typeof window.__mcpHostTestApi.getWBCurrentSessionId === 'function') {
          return window.__mcpHostTestApi
            .getWBCurrentSessionId()
            .then(function (res2) {
              if (isValidBoundId(res2)) return res2.trim();
              return extractSessionIdFromObj(res2);
            })
            .catch(function () {
              return '';
            });
        }
        return '';
      });
  }

  window.sidecar = {
    isWorkBuddyHost: true,
    hostLabel: 'WorkBuddy',
    get locale() {
      return serverHostLocale || ctxLocale || '';
    },
    get conversationId() {
      return currentConvId;
    },
    set conversationId(val) {
      currentConvId = String(val || '').trim();
    },
    bindConversationId: function (nextId, initialPayload) {
      bindSession(nextId, { initialPayload: initialPayload });
    },
    listThreads: listSessionsFromHost,
    fetch: function (url, opts) {
      if (!isEmbedded) {
        return window.fetch(url, opts);
      }
      var parsed;
      try {
        parsed = new URL(url, 'http://localhost');
      } catch (_) {
        return Promise.resolve(makeFetchResponse(400, { ok: false, error: 'Invalid URL' }));
      }
      if (parsed.pathname === '/api/global-outline') {
        var gArgs = {
          sessionId: (parsed.searchParams.get('conversationId') || parsed.searchParams.get('sessionId') || currentConvId || '').trim(),
          workspace: parsed.searchParams.get('workspace') || '',
          sinceSig: parsed.searchParams.get('sinceSig') || '',
          scope: parsed.searchParams.get('scope') || 'workspace',
          timeWindow: parsed.searchParams.get('timeWindow') || 'today',
          filter: parsed.searchParams.get('filter') || 'all',
          lang: parsed.searchParams.get('lang') || 'zh'
        };
        return callServerTool('outline_panel_global_get', gArgs).then(function (res) {
          if (!res || res.ok === false) {
            return makeFetchResponse(400, res || { ok: false, error: 'Failed to load global outline' });
          }
          return makeFetchResponse(200, res);
        });
      }
      if (parsed.pathname === '/api/outline') {
        var sid = (parsed.searchParams.get('conversationId') || parsed.searchParams.get('sessionId') || currentConvId || '').trim();
        var lens = parsed.searchParams.get('lens') || 'all';
        var sync = parsed.searchParams.get('sync') === '1' || parsed.searchParams.get('sync') === 'true';
        var sinceRaw = Number(parsed.searchParams.get('since'));
        return callServerTool('outline_panel_get', {
          sessionId: sid,
          lens: lens,
          sync: sync,
          since: Number.isFinite(sinceRaw) && sinceRaw > 0 ? sinceRaw : 0
        }).then(function (res) {
          if (!res || res.ok === false) {
            return makeFetchResponse(400, res || { ok: false, error: 'Failed to load outline' });
          }
          return makeFetchResponse(200, res);
        });
      }
      if (parsed.pathname === '/api/action') {
        var body = {};
        try {
          body = opts && opts.body ? JSON.parse(opts.body) : {};
        } catch (_) {
          body = {};
        }
        var actionSid = String(body.conversationId || body.sessionId || currentConvId || '').trim();
        var timeoutMs = body.action === 'refine' ? 90000 : 30000;
        var args = Object.assign({}, body);
        if (actionSid) {
          args.sessionId = actionSid;
        } else if (body.action !== 'dismiss_update' && body.action !== 'open_release' && body.action !== 'check_update') {
          args.sessionId = '';
        }
        return callServerTool('outline_panel_action', args, timeoutMs).then(function (res) {
          if (body.action === 'refine' && res && res.needsInChatRefine && res.refinePrompt && isEmbedded) {
            return runInChatRefineFallback(actionSid, res);
          }
          if (!res || res.ok === false) {
            var code = body.action === 'refine' ? 500 : 400;
            return makeFetchResponse(code, res || { ok: false, error: 'Action failed' });
          }
          return makeFetchResponse(200, res);
        });
      }
      return Promise.resolve(makeFetchResponse(404, { ok: false, error: 'Unknown route' }));
    },
    ui: {
      // Pitfall #4: one-way quote MUST use ui/update-model-context — never ui/message.
      addArtifactComment: function (opts) {
        if (!isEmbedded || !opts || !opts.comment) return;
        sendRpc('ui/update-model-context', {
          content: [
            {
              type: 'text',
              text: String(opts.comment)
            }
          ]
        }).catch(function () {});
      },
      toggleAuxPane: function (opts) {
        if (!opts || !opts.uri || !isEmbedded) return;
        var absPath = fileUriToPath(opts.uri);
        if (!absPath) return;
        callServerTool('outline_panel_action', {
          action: 'open_file',
          sessionId: currentConvId,
          path: absPath
        }).catch(function () {});
      },
      openRelease: function (url) {
        var target = String(url || '').trim();
        if (!isEmbedded) {
          return window
            .fetch('/api/action', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'open_release', url: target, sessionId: currentConvId || '' })
            })
            .catch(function () {});
        }
        if (!target) {
          return callServerTool('outline_panel_action', {
            action: 'open_release',
            url: '',
            sessionId: currentConvId || ''
          }).catch(function () {});
        }
        return sendRpc('ui/open-link', { url: target })
          .then(function (r) {
            if (r && r.isError) throw new Error('openLink rejected');
          })
          .catch(function () {
            return callServerTool('outline_panel_action', {
              action: 'open_release',
              url: target,
              sessionId: currentConvId || ''
            }).catch(function () {});
          });
      }
    }
  };

  setTabAppearance();

  if (isEmbedded) {
    window.addEventListener('message', handleHostMessage);
    sendRpc(
      'ui/initialize',
      {
        protocolVersion: '2026-01-26',
        appInfo: { name: 'outline-sidebar', version: '1.5.2' },
        appCapabilities: {
          availableDisplayModes: ['inline']
        }
      },
      10000
    )
      .then(function (result) {
        initReady = true;
        if (result && typeof result === 'object') {
          hostCapabilities = result.hostCapabilities || {};
          applyHostContext(result.hostContext);
        }
        sendNotification('ui/notifications/initialized', {});
        if (!currentConvId) {
          queryCurrentWorkBuddySessionId().then(function (wbSid) {
            if (wbSid && !currentConvId) {
              bindSession(wbSid);
            }
          });
        }
        clearFallbackPickerTimer();
        fallbackPickerTimer = setTimeout(function () {
          fallbackPickerTimer = null;
          if (initReady && !receivedInitialBind && !currentConvId) {
            listSessionsFromHost().then(function (sessions) {
              if (!currentConvId) emitHostBind({ conversationId: '', threads: sessions });
            });
          }
        }, 900);
      })
      .catch(function () {});
  }
})();
