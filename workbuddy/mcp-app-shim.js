(function () {
  var bridge = window.__OUTLINE_MCP_APP_BRIDGE__;
  if (!bridge || typeof bridge.initMcpAppShim !== 'function') return;

  function queryCurrentWorkBuddySessionId(api) {
    if (!api.isEmbedded) return Promise.resolve('');
    return api.sendRpc('host/getWBCurrentSessionId', {}, 5000)
      .then(function (res) {
        if (api.isValidBoundId(res)) return res.trim();
        return api.extractIdFromObj(res);
      })
      .catch(function () {
        if (window.__mcpHostTestApi && typeof window.__mcpHostTestApi.getWBCurrentSessionId === 'function') {
          return window.__mcpHostTestApi
            .getWBCurrentSessionId()
            .then(function (res2) {
              if (api.isValidBoundId(res2)) return res2.trim();
              return api.extractIdFromObj(res2);
            })
            .catch(function () {
              return '';
            });
        }
        return '';
      });
  }

  function waitForInChatRefine(api, sessionId, baselineRefinedAt, timeoutMs) {
    var deadline = Date.now() + (timeoutMs || 65000);
    return new Promise(function (resolve, reject) {
      function tick() {
        if (Date.now() > deadline) {
          reject(new Error('Refine timed out waiting for WorkBuddy assistant.'));
          return;
        }
        setTimeout(function () {
          api.callServerTool('outline_panel_get', { sessionId: sessionId, lens: 'all', sync: false }, 10000)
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

  function runInChatRefineFallback(api, actionSid, res) {
    return queryCurrentWorkBuddySessionId(api).then(function (activeWbSid) {
      if (!activeWbSid || activeWbSid !== actionSid) {
        return api.makeFetchResponse(409, {
          ok: false,
          error: !activeWbSid
            ? 'Unable to verify active WorkBuddy session; open the bound session and retry Refine.'
            : 'Active WorkBuddy session does not match bound outline session.'
        });
      }
      return api.sendRpc(
        'ui/message',
        {
          role: 'user',
          content: [{ type: 'text', text: String(res.refinePrompt) }]
        },
        15000
      )
        .then(function () {
          return waitForInChatRefine(api, actionSid, res.baselineRefinedAt, 65000);
        })
        .then(function (pollRes) {
          return api.makeFetchResponse(200, pollRes);
        })
        .catch(function (err) {
          return api.makeFetchResponse(500, {
            ok: false,
            error: (err && err.message) || res.error || 'Refine failed.'
          });
        });
    });
  }

  bridge.initMcpAppShim({
    appInfo: { name: 'outline-sidebar', version: '1.11.1' },
    // Pitfall #3: Inside WorkBuddy's Electron <webview>, window.parent === window.
    detectEmbedded: function (isIframe) {
      var hasWbPreload = false;
      try {
        hasWbPreload = Boolean(
          window.__mcpHostTestApi && typeof window.__mcpHostTestApi.getWBCurrentSessionId === 'function'
        );
      } catch (_) {
        hasWbPreload = false;
      }
      return hasWbPreload || isIframe;
    },
    hostErrorLabel: 'WorkBuddy MCP Apps host',
    sidecarFlags: { isWorkBuddyHost: true, hostLabel: 'WorkBuddy' },
    idField: 'sessionId',
    idParamKeys: ['conversationId', 'sessionId'],
    idKeys: ['sessionId', 'session_id', 'conversationId', 'conversation_id', 'wbSessionId'],
    listEndpoint: '/api/sessions',
    listToolName: 'outline_panel_list_sessions',
    listResultKey: 'sessions',
    availableDisplayModes: ['inline'],
    fallbackPickerDelayMs: 900,
    emitLocaleWhenUnbound: false,
    onActionResponse: function (actionSid, body, res, api) {
      if (body.action === 'refine' && res && res.needsInChatRefine && res.refinePrompt && api.isEmbedded) {
        return runInChatRefineFallback(api, actionSid, res);
      }
      return null;
    },
    onInitialized: function (api) {
      if (!api.getCurrentId()) {
        queryCurrentWorkBuddySessionId(api).then(function (wbSid) {
          if (wbSid && !api.getCurrentId()) {
            api.bindSession(wbSid);
          }
        });
      }
    },
    createUi: function (api) {
      return {
        // Pitfall #4: one-way quote MUST use ui/update-model-context — never ui/message.
        addArtifactComment: function (opts) {
          if (!api.isEmbedded || !opts || !opts.comment) return;
          api.sendRpc('ui/update-model-context', {
            content: [
              {
                type: 'text',
                text: String(opts.comment)
              }
            ]
          }).catch(function () {});
        },
        toggleAuxPane: function (opts) {
          if (!opts || !opts.uri || !api.isEmbedded) return;
          var absPath = api.fileUriToPath(opts.uri);
          if (!absPath) return;
          api.callServerTool('outline_panel_action', {
            action: 'open_file',
            sessionId: api.getCurrentId(),
            path: absPath
          }).catch(function () {});
        }
      };
    }
  });
})();
