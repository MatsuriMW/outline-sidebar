#!/usr/bin/env node
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createGlobalBoardService } from '../lib/global-board-service.mjs';
import { createWorkBuddyGlobalDiscovery } from '../lib/global-discovery.mjs';
import { createMcpAppServer } from '../lib/mcp-app-server.mjs';
import { createPanelHtmlAssembler } from '../lib/panel-assembler.mjs';
import { createUpdateChecker } from '../lib/update-checker.mjs';
import { getWorkBuddyHomes, listRecentWorkBuddySessions, readWorkBuddyHostLocaleInfo } from './workbuddy-db.mjs';
import {
  buildWorkBuddyInChatRefineFallback,
  controlAutoRefine,
  getWorkBuddyRefineProgress,
  refineWorkBuddySessionWithModel,
  synthesizeWorkBuddyGlobalSessions
} from './workbuddy-refine-llm.mjs';
import {
  backfillWorkBuddyOutline,
  buildWorkBuddyOutlinePayload,
  clearWorkBuddyOutlineSession,
  getWorkBuddyStoreDir,
  loadWorkBuddySessionReadOnly,
  recordWorkBuddyTurnNode,
  refineWorkBuddyOutline,
  regroupWorkBuddyOutlineNodes,
  renameWorkBuddyNodeTitle,
  renameWorkBuddySessionTitle,
  requireSessionId,
  syncWorkBuddySession,
  toMarkdown,
  updateWorkBuddyNodeFlags
} from './workbuddy-store.mjs';

export const VERSION = '1.11.1';
export const PANEL_RESOURCE_URI = 'ui://outline-sidebar/workbuddy-panel-v1';
export const updateChecker = createUpdateChecker({
  platform: 'workbuddy',
  currentVersion: VERSION,
  getStoreDir: getWorkBuddyStoreDir
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const readPanelHtml = createPanelHtmlAssembler({
  repoRoot: REPO_ROOT,
  shimPath: path.join(__dirname, 'mcp-app-shim.js')
});

const SESSION_ID_DESC =
  'Exact WorkBuddy sessionId (required to isolate per-session outlines).';

let cachedWbGlobalDiscover = null;
let cachedWbGlobalDirs = '';
const globalBoard = createGlobalBoardService('workbuddy');

function getWbGlobalDiscover() {
  const storeDir = getWorkBuddyStoreDir();
  const homesSig = getWorkBuddyHomes().join(',');
  const sig = `${storeDir}|${homesSig}`;
  if (!cachedWbGlobalDiscover || cachedWbGlobalDirs !== sig) {
    cachedWbGlobalDirs = sig;
    globalBoard.invalidate();
    cachedWbGlobalDiscover = createWorkBuddyGlobalDiscovery({
      storeDir,
      listSessions: listRecentWorkBuddySessions,
      loadSession: loadWorkBuddySessionReadOnly,
      syncSession: syncWorkBuddySession
    });
  }
  return cachedWbGlobalDiscover;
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
  idField: 'sessionId',
  idDescription: SESSION_ID_DESC,
  metaKeys: ['sessionId', 'session_id', 'conversationId', 'conversation_id', 'wbSessionId'],
  envKeys: ['WORKBUDDY_SESSION_ID', 'CODEBUDDY_SESSION_ID'],
  requireId: requireSessionId,
  missingIdError: 'A valid sessionId is required to prevent cross-session leakage.',
  hostLabel: 'WorkBuddy',
  entityLabel: 'session',
  entitiesLabel: 'sessions',
  listToolName: 'outline_panel_list_sessions',
  listToolTitle: 'Whiteboard Panel List Sessions',
  listToolDescription: 'App-only: list recent WorkBuddy sessions for explicit single-session binding.',
  listResultKey: 'sessions',
  standaloneListPath: '/api/sessions',
  standaloneLabel: 'workbuddy outline standalone',
  noListenEnvVar: 'OUTLINE_WORKBUDDY_NO_LISTEN',
  extraOpenTools: [
    {
      name: 'outline_open',
      title: 'Whiteboard',
      description:
        'Open the Whiteboard right-hand panel for the active WorkBuddy session. Use on /whiteboard, /outline, or once on the first substantive reply. Pass sessionId if known from SessionStart, otherwise omit.',
      inputSchema: {
        type: 'object',
        properties: {
          view: { type: 'string', enum: ['board', 'global', 'outline'] },
          scope: { type: 'string', enum: ['workspace', 'all'] },
          sessionId: { type: 'string', description: SESSION_ID_DESC }
        }
      },
      annotations: { readOnlyHint: true },
      _meta: {
        ui: { resourceUri: PANEL_RESOURCE_URI },
        workbuddy: { ui: { launchSurface: 'panel' } }
      }
    }
  ],
  actionDescription:
    'App-only: perform an outline mutation (backfill/mark/rename/regroup/clear/refine/export_board/open_file/check_update/dismiss_update/open_release).',
  includeIdInOpen: true,
  buildOpenMeta: (sid) => ({
    'workbuddy.ai/artifact': {
      stableId: sid ? `outline-${sid}` : 'outline-panel',
      title: 'Whiteboard'
    }
  }),
  openReadyText: (sid, totalTurns) => `Whiteboard panel ready for session ${sid} (${totalTurns} turns).`,
  openEmptyText: 'Whiteboard panel opened.',
  clearMessage: 'Outline cleared for current WorkBuddy session.',
  getStoreDir: getWorkBuddyStoreDir,
  getGlobalDiscover: getWbGlobalDiscover,
  readHostLocaleInfo: readWorkBuddyHostLocaleInfo,
  listRecent: listRecentWorkBuddySessions,
  loadSessionReadOnly: loadWorkBuddySessionReadOnly,
  syncSession: syncWorkBuddySession,
  buildOutlinePayload: buildWorkBuddyOutlinePayload,
  backfillOutline: backfillWorkBuddyOutline,
  updateNodeFlags: updateWorkBuddyNodeFlags,
  renameNodeTitle: renameWorkBuddyNodeTitle,
  renameSessionTitle: renameWorkBuddySessionTitle,
  recordTurnNode: recordWorkBuddyTurnNode,
  regroupOutlineNodes: regroupWorkBuddyOutlineNodes,
  refineOutline: refineWorkBuddyOutline,
  clearOutlineSession: clearWorkBuddyOutlineSession,
  toMarkdown,
  getRefineProgress: getWorkBuddyRefineProgress,
  controlAutoRefine,
  refineWithModel: refineWorkBuddySessionWithModel,
  synthesizeGlobalSessions: synthesizeWorkBuddyGlobalSessions,
  onRefineError(sid, err, args) {
    const msg = String((err && err.message) || err || '');
    if (!args.auto && !/No conversation turns|already running/i.test(msg)) {
      return buildWorkBuddyInChatRefineFallback(sid, msg);
    }
    return null;
  }
});

export const TOOLS = server.TOOLS;
export const handleRpcRequest = server.handleRpcRequest;

server.startIfMain();
