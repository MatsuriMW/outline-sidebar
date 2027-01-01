#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createGlobalBoardService } from '../lib/global-board-service.mjs';
import { createCodexGlobalDiscovery } from '../lib/global-discovery.mjs';
import { createMcpAppServer } from '../lib/mcp-app-server.mjs';
import { createPanelHtmlAssembler } from '../lib/panel-assembler.mjs';
import { createUpdateChecker } from '../lib/update-checker.mjs';
import { getCodexHome, listRecentCodexThreads, readCodexHostLocaleInfo } from './codex-db.mjs';
import {
  controlAutoRefine,
  getCodexRefineProgress,
  refineCodexSessionWithLightweightModel,
  synthesizeCodexGlobalSessions
} from './codex-refine-llm.mjs';
import {
  backfillCodexOutline,
  buildCodexOutlinePayload,
  clearCodexOutlineSession,
  getCodexStoreDir,
  loadCodexSessionReadOnly,
  recordCodexTurnNode,
  refineCodexOutline,
  regroupCodexOutlineNodes,
  renameCodexNodeTitle,
  renameCodexSessionTitle,
  requireThreadId,
  syncCodexSession,
  toMarkdown,
  updateCodexNodeFlags
} from './codex-store.mjs';

export const VERSION = '1.12.0';
export const PANEL_RESOURCE_URI = 'ui://outline-sidebar/panel-v1';
export const updateChecker = createUpdateChecker({
  platform: 'codex',
  currentVersion: VERSION,
  getStoreDir: getCodexStoreDir
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const readPanelHtml = createPanelHtmlAssembler({
  repoRoot: REPO_ROOT,
  shimPath: path.join(__dirname, 'mcp-app-shim.js')
});

const SAFE_TARGET_ID_RE = /^[a-zA-Z0-9_-]{8,96}$/;
const THREAD_ID_DESC =
  'Exact Codex threadId / session_id (required to isolate per-thread outlines).';

let cachedCodexGlobalDiscover = null;
let cachedCodexGlobalDirs = '';
const globalBoard = createGlobalBoardService('codex');

function getCodexGlobalDiscover() {
  const storeDir = getCodexStoreDir();
  const codexHome = getCodexHome();
  const sig = `${storeDir}|${codexHome}`;
  if (!cachedCodexGlobalDiscover || cachedCodexGlobalDirs !== sig) {
    cachedCodexGlobalDirs = sig;
    globalBoard.invalidate();
    cachedCodexGlobalDiscover = createCodexGlobalDiscovery({
      storeDir,
      listThreads: listRecentCodexThreads,
      loadSession: loadCodexSessionReadOnly,
      syncSession: syncCodexSession
    });
  }
  return cachedCodexGlobalDiscover;
}

function appendDebugProbe(entry) {
  if (process.env.OUTLINE_CODEX_DEBUG !== '1') return;
  try {
    const filePath = path.join(getCodexStoreDir(), 'debug-probe.log');
    fs.appendFileSync(filePath, `${JSON.stringify({ ts: Date.now(), ...entry })}\n`, 'utf8');
  } catch {
    // Non-fatal
  }
}

export function readAssembledPanelHtml() {
  return readPanelHtml();
}

const server = createMcpAppServer({
  version: VERSION,
  panelResourceUri: PANEL_RESOURCE_URI,
  readPanelHtml: readAssembledPanelHtml,
  updateChecker,
  globalBoard,
  idField: 'threadId',
  idDescription: THREAD_ID_DESC,
  metaKeys: [
    'threadId',
    'thread_id',
    'conversationId',
    'conversation_id',
    'sessionId',
    'session_id',
    'openai/threadId',
    'openai/session'
  ],
  envKeys: ['CODEX_THREAD_ID'],
  requireId: requireThreadId,
  missingIdError: 'A valid threadId is required to prevent cross-thread leakage.',
  hostLabel: 'Codex',
  entityLabel: 'thread',
  entitiesLabel: 'threads',
  listToolName: 'outline_panel_list_threads',
  listToolTitle: 'Whiteboard Panel List Threads',
  listToolDescription: 'App-only: list recent non-archived Codex threads for explicit single-thread binding.',
  listResultKey: 'threads',
  standaloneListPath: '/api/threads',
  standaloneLabel: 'codex outline standalone',
  noListenEnvVar: 'OUTLINE_CODEX_NO_LISTEN',
  extraOpenTools: [
    {
      name: 'outline_panel',
      title: 'Whiteboard',
      description: 'Open the per-thread Whiteboard panel beside the active conversation.',
      inputSchema: {
        type: 'object',
        properties: {},
        additionalProperties: false
      },
      annotations: { readOnlyHint: true },
      _meta: {
        ui: { resourceUri: PANEL_RESOURCE_URI, visibility: ['app'] },
        'openai/ui': { entrypoints: [{ type: 'thread' }] },
        'openai/iconStyle': 'monochrome'
      }
    },
    {
      name: 'outline_open',
      title: 'Whiteboard',
      description:
        'Open the Whiteboard panel bound to the exact Codex threadId. Use on /whiteboard, /outline, or once on the first substantive reply when threadId is provided by SessionStart.',
      inputSchema: {
        type: 'object',
        properties: {
          view: { type: 'string', enum: ['board', 'global', 'outline'] },
          scope: { type: 'string', enum: ['workspace', 'all'] },
          threadId: { type: 'string', description: THREAD_ID_DESC }
        }
      },
      annotations: { readOnlyHint: true },
      _meta: {
        ui: { resourceUri: PANEL_RESOURCE_URI },
        'openai/ui': { entrypoints: [] },
        'openai/iconStyle': 'monochrome'
      }
    }
  ],
  extraActionProps: {
    targetThreadId: { type: 'string' }
  },
  actionDescription:
    'App-only: perform an outline mutation (backfill/mark/rename/regroup/clear/refine/export_board/open_file/open_thread/check_update/dismiss_update/open_release).',
  resourceExtraMeta: {
    'openai/ui': {
      preferredDisplayMode: 'fullscreen',
      availableDisplayModes: ['fullscreen', 'inline']
    }
  },
  includeIdInOpen: false,
  openReadyText: (tid, totalTurns) => `Whiteboard panel ready for thread ${tid} (${totalTurns} turns).`,
  openEmptyText: 'Whiteboard panel opened. Select a Codex thread inside the panel to bind it.',
  clearMessage: 'Outline cleared for current Codex thread.',
  getStoreDir: getCodexStoreDir,
  getGlobalDiscover: getCodexGlobalDiscover,
  readHostLocaleInfo: readCodexHostLocaleInfo,
  listRecent: listRecentCodexThreads,
  loadSessionReadOnly: loadCodexSessionReadOnly,
  syncSession: syncCodexSession,
  buildOutlinePayload: buildCodexOutlinePayload,
  backfillOutline: backfillCodexOutline,
  updateNodeFlags: updateCodexNodeFlags,
  renameNodeTitle: renameCodexNodeTitle,
  renameSessionTitle: renameCodexSessionTitle,
  recordTurnNode: recordCodexTurnNode,
  regroupOutlineNodes: regroupCodexOutlineNodes,
  refineOutline: refineCodexOutline,
  clearOutlineSession: clearCodexOutlineSession,
  toMarkdown,
  getRefineProgress: getCodexRefineProgress,
  controlAutoRefine,
  refineWithModel: refineCodexSessionWithLightweightModel,
  synthesizeGlobalSessions: synthesizeCodexGlobalSessions,
  extraPanelAction(action, args, { execOpenSafe, jsonToolResult }) {
    if (action !== 'open_thread') return null;
    const targetId = String(args.targetThreadId || '').trim();
    if (!SAFE_TARGET_ID_RE.test(targetId)) {
      throw new Error('Invalid targetThreadId.');
    }
    execOpenSafe(`codex://threads/${targetId}`);
    return jsonToolResult({ ok: true, value: { opened: targetId } });
  },
  onDebugProbe: appendDebugProbe
});

export const TOOLS = server.TOOLS;
export const handleRpcRequest = server.handleRpcRequest;

server.startIfMain();
