(function () {
  var bridge = window.__OUTLINE_MCP_APP_BRIDGE__;
  if (!bridge || typeof bridge.initMcpAppShim !== 'function') return;

  bridge.initMcpAppShim({
    appInfo: { name: 'outline-sidebar', version: '1.11.1' },
    hostErrorLabel: 'MCP Apps host',
    sidecarFlags: { isCodexHost: true },
    idField: 'threadId',
    idParamKeys: ['conversationId', 'threadId'],
    idKeys: [
      'threadId',
      'thread_id',
      'conversationId',
      'conversation_id',
      'sessionId',
      'session_id',
      'openai/threadId',
      'openai/session'
    ],
    listEndpoint: '/api/threads',
    listToolName: 'outline_panel_list_threads',
    listResultKey: 'threads',
    availableDisplayModes: ['fullscreen', 'inline'],
    fallbackPickerDelayMs: 800,
    emitLocaleWhenUnbound: true,
    onHostContext: function (ctx) {
      if (ctx.safeAreaInsets && typeof ctx.safeAreaInsets === 'object') {
        var si = ctx.safeAreaInsets;
        var shell = document.querySelector('.app-shell');
        if (shell) {
          if (Number(si.top) > 0) shell.style.paddingTop = Number(si.top) + 'px';
          if (Number(si.right) > 0) shell.style.paddingRight = Number(si.right) + 'px';
          if (Number(si.left) > 0) shell.style.paddingLeft = Number(si.left) + 'px';
        }
      }
      var rects = ctx['openai/occludingRects'];
      if (Array.isArray(rects)) {
        var bottomClear = 0;
        var vh = window.innerHeight || 0;
        for (var j = 0; j < rects.length; j++) {
          var rc = rects[j];
          if (rc && Number(rc.height) > 0 && vh > 0 && Number(rc.y) + Number(rc.height) >= vh - 8) {
            bottomClear = Math.max(bottomClear, vh - Number(rc.y) + 8);
          }
        }
        var ruler = document.querySelector('.ruler-bar');
        if (ruler) {
          ruler.style.paddingBottom = bottomClear > 0 ? bottomClear + 'px' : '';
        }
      }
    },
    createUi: function (api) {
      return {
        addArtifactComment: function (opts) {
          if (!api.isEmbedded || !opts || !opts.comment) return;
          var hostCapabilities = api.getHostCapabilities() || {};
          var exp = hostCapabilities.experimental || {};
          var hasMsg = exp['openai/message'] != null || hostCapabilities.message != null;
          var hasCtx = exp['openai/modelContext'] != null || hostCapabilities.updateModelContext != null;
          if (hasMsg) {
            api.sendRpc('ui/message', {
              role: 'user',
              content: [{ type: 'text', text: String(opts.comment) }],
              _meta: {
                'openai/message': { target: 'active', send: false }
              }
            }).catch(function () {});
          } else if (hasCtx) {
            api.sendRpc('ui/update-model-context', {
              content: [
                {
                  type: 'text',
                  text: String(opts.comment),
                  _meta: {
                    'openai/group': { title: 'Whiteboard' },
                    'openai/title': String(opts.selection || opts.pageTitle || 'Whiteboard')
                  }
                }
              ]
            }).catch(function () {});
          }
        },
        toggleAuxPane: function (opts) {
          if (!opts || !opts.uri || !api.isEmbedded) return;
          var absPath = api.fileUriToPath(opts.uri);
          if (!absPath) return;
          var hostCapabilities = api.getHostCapabilities() || {};
          var exp = hostCapabilities.experimental || {};
          var fallbackOpen = function () {
            api.callServerTool('outline_panel_action', {
              action: 'open_file',
              threadId: api.getCurrentId(),
              path: absPath
            }).catch(function () {});
          };
          if (exp['openai/files'] != null) {
            api.sendRpc('openai/files/open', { path: absPath }).catch(fallbackOpen);
          } else {
            fallbackOpen();
          }
        },
        toggleConversation: function (targetThreadId) {
          var tid = String(targetThreadId || '').trim();
          if (!tid || !api.isEmbedded) return;
          api.sendRpc('ui/open-link', { url: 'codex://threads/' + encodeURIComponent(tid) })
            .then(function (r) {
              if (r && r.isError) throw new Error('openLink rejected');
            })
            .catch(function () {
              api.callServerTool('outline_panel_action', {
                action: 'open_thread',
                threadId: api.getCurrentId() || tid,
                targetThreadId: tid
              }).catch(function () {});
            });
        }
      };
    }
  });
})();
