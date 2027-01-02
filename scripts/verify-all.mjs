#!/usr/bin/env node
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';
import {
  MODEL_STATUSES,
  STATUSES,
  STATUS_INFO,
  applyRegroupMappings,
  attachResolvedStatuses,
  clearReverifiedStaleness,
  computeResumeBanner,
  flagStaleNodesForFile,
  getNodeDepth,
  isVerificationCommand,
  nextStatus,
  normalizeStatus,
  parseAntigravityTranscript,
  parseCodexRolloutJsonl,
  parseCodexThreadItems,
  buildNodesFromMessages,
  toMarkdown
} from '../lib/outline-core.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const importRel = (rel) => import(pathToFileURL(path.join(ROOT, rel)).href);
process.env.OUTLINE_UPDATE_CHECK = '0';

// ============================================================================
// PART A: Verify Claude Code Edition (v0.15.0) Integrity & Coexistence
// ============================================================================
const claudeManifest = JSON.parse(
  fs.readFileSync(path.join(ROOT, '.claude-plugin/plugin.json'), 'utf8')
);
assert.equal(claudeManifest.name, 'outline-sidebar');
assert.equal(claudeManifest.version, '0.15.0');
assert(fs.existsSync(path.join(ROOT, 'hooks/hooks.json')), 'Claude hooks/hooks.json intact');
assert(fs.existsSync(path.join(ROOT, 'hooks/register.tsx')), 'Claude hooks/register.tsx intact');
assert(fs.existsSync(path.join(ROOT, 'fonts/OutlineSidebarLucide.ttf')), 'Claude fonts intact');
assert(fs.existsSync(path.join(ROOT, 'tests/outline.test.tsx')), 'Claude tests intact');

// ============================================================================
// PART B: Verify Google Antigravity Edition (v1.16.0 Sidecar + Scoped MCP)
// ============================================================================
const agyManifest = JSON.parse(
  fs.readFileSync(path.join(ROOT, '.antigravity-plugin/plugin.json'), 'utf8')
);
const allowedAgyKeys = new Set([
  '$schema', 'name', 'displayName', 'description', 'version', 'disabled',
  'logo', 'suggestedPrompts', 'skills', 'author', 'homepage', 'repository',
  'license', 'keywords', 'extensions'
]);
for (const k of Object.keys(agyManifest)) {
  assert(allowedAgyKeys.has(k), `Disallowed key in .antigravity-plugin/plugin.json: ${k}`);
}
assert.equal(agyManifest.version, '1.16.0');
assert(fs.existsSync(path.join(ROOT, agyManifest.logo)), 'Antigravity logo exists');

const mcpConfig = JSON.parse(fs.readFileSync(path.join(ROOT, 'mcp_config.json'), 'utf8'));
assert(mcpConfig.mcpServers && mcpConfig.mcpServers.outline);
assert(!mcpConfig.mcpServers.outline.env, 'No duplicate env in mcp_config.json');

const hooksConfig = JSON.parse(fs.readFileSync(path.join(ROOT, 'hooks.json'), 'utf8'));
assert(!JSON.stringify(hooksConfig).includes('${PLUGIN_ROOT}'), 'hooks.json uses relative paths');

const skillMd = fs.readFileSync(path.join(ROOT, 'skills/outline/SKILL.md'), 'utf8');
assert.match(skillMd, /^---\r?\nname:\s*outline\r?\n/);
assert(
  skillMd.includes('sidecar://outline-sidebar/outline_pane/') && /do NOT call any `outline_\*` MCP tool/i.test(skillMd),
  'SKILL.md specifies zero-tool fast open for bare /outline'
);
const outlineRuleMd = fs.readFileSync(path.join(ROOT, 'rules/outline-sync.md'), 'utf8');
assert(
  outlineRuleMd.includes('sidecar://outline-sidebar/outline_pane/') && /do \*\*not\*\* call any `outline_\*` MCP tool/i.test(outlineRuleMd),
  'rules/outline-sync.md specifies zero-tool fast open for bare /outline'
);

const whiteboardSkill = fs.readFileSync(path.join(ROOT, 'skills/whiteboard/SKILL.md'), 'utf8');
assert.match(whiteboardSkill, /^---\r?\nname:\s*whiteboard\r?\n/);
assert.match(whiteboardSkill, /do \*\*not\*\* call any `outline_\*` MCP tool/i);
assert(outlineRuleMd.includes('[Whiteboard](sidecar://outline-sidebar/outline_pane/?view=auto)'));
for (const [command, query] of [
  ['', 'auto'], [' single', 'single'], [' split', 'split'], [' global', 'global&scope=all'], [' outline', 'outline']
]) {
  const row = whiteboardSkill.split(/\r?\n/).find(line => line.startsWith('| `/whiteboard' + command + '`'));
  assert(row?.endsWith('[Whiteboard](sidecar://outline-sidebar/outline_pane/?view=' + query + ') |'), command || 'auto');
}
for (const action of ['text', 'export', 'regroup', 'clear']) assert(whiteboardSkill.includes('/whiteboard ' + action));

const { isBareOutlineOpenText } = await importRel('lib/turn-builder.mjs');
for (const cmd of ['/outline', '/outline open', '/outline global', '/whiteboard', '/whiteboard open', '/whiteboard single', '/whiteboard split', '/whiteboard global', '/whiteboard outline', '/outline-sidebar:whiteboard global']) {
  assert.equal(isBareOutlineOpenText(cmd), true, `bare open recognized: ${cmd}`);
}
assert.equal(isBareOutlineOpenText('/whiteboard text'), false);
assert.equal(isBareOutlineOpenText('/whiteboard export'), false);

const codexWbSkill = fs.readFileSync(path.join(ROOT, 'codex/skills/whiteboard/SKILL.md'), 'utf8');
assert.match(codexWbSkill, /^---\r?\nname:\s*whiteboard\r?\n/);
assert(!codexWbSkill.includes('/whiteboard split'), 'codex whiteboard skill omits split');
for (const a of ['single', 'global', 'outline', 'text', 'export', 'regroup', 'clear']) assert(codexWbSkill.includes('/whiteboard ' + a));
const wbWbSkill = fs.readFileSync(path.join(ROOT, 'workbuddy/skills/whiteboard/SKILL.md'), 'utf8');
assert.match(wbWbSkill, /^---\r?\nname:\s*whiteboard\r?\n/);
assert(!wbWbSkill.includes('/whiteboard split'), 'workbuddy whiteboard skill omits split');
for (const a of ['single', 'global', 'outline', 'text', 'export', 'regroup', 'clear']) assert(wbWbSkill.includes('/whiteboard ' + a));

const sidecarJson = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/sidecar.json'), 'utf8')
);
assert.equal(agyManifest.displayName, 'Whiteboard');
assert.equal(sidecarJson.display_name, 'Whiteboard');
assert.equal(sidecarJson.ui_config.display_name, 'Whiteboard');
assert(sidecarJson.ui_config.views.every(view => view.title === 'Whiteboard'));
assert.equal(sidecarJson.has_web_ui, true);
assert.equal(sidecarJson.ui_config.views[0].entrypoint, 'SIDECAR_UI_ENTRYPOINT_AUX_PANE');

const sidecarStylesDir = path.join(ROOT, 'sidecars/outline_pane/styles');
const sidecarStyleFiles = fs.readdirSync(sidecarStylesDir).filter((f) => f.endsWith('.css')).sort();
const sidecarStyles = sidecarStyleFiles.map((f) => fs.readFileSync(path.join(sidecarStylesDir, f), 'utf8')).join('\n\n');
const sidecarHtml = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/index.html'), 'utf8');
const { wrapZeroImportEsmAsGlobal } = await importRel('lib/fs-utils.mjs');
const boardHudModelSrc = fs.readFileSync(path.join(ROOT, 'lib/browser/board-hud-model.mjs'), 'utf8');
const boardHudModelGlobalJs = wrapZeroImportEsmAsGlobal(boardHudModelSrc, '__OUTLINE_BOARD_HUD_MODEL__');
const mcpAppBridgeSrc = fs.readFileSync(path.join(ROOT, 'lib/browser/mcp-app-bridge.mjs'), 'utf8');
const mcpAppBridgeGlobalJs = wrapZeroImportEsmAsGlobal(mcpAppBridgeSrc, '__OUTLINE_MCP_APP_BRIDGE__');
const sidecarIcons = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/ui/status-icons.js'), 'utf8');
const sidecarHostBridge = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/ui/host-bridge.js'), 'utf8');
const sidecarGlobalBar = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/ui/global-view-bar.js'), 'utf8');
const sidecarRuler = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/ui/attention-ruler.js'), 'utf8');
const sidecarTreeRenderer = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/ui/outline-tree-renderer.js'), 'utf8');
const sidecarBoardHud = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/ui/thought-board-hud.js'), 'utf8');
const sidecarBoardRenderer = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/ui/thought-board-renderer.js'), 'utf8');
const sidecarBoardCanvas = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/ui/thought-board-canvas.js'), 'utf8');
const sidecarBoard = `${boardHudModelGlobalJs}\n${sidecarBoardHud}\n${sidecarBoardRenderer}\n${sidecarBoardCanvas}`;
const sidecarAppCtrl = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/ui/outline-pane-controller.js'), 'utf8');
for (const instructions of [skillMd, outlineRuleMd]) {
  assert(instructions.includes('[Whiteboard](sidecar://outline-sidebar/outline_pane/?view=global)'));
  assert(!instructions.includes('sidecar://outline-sidebar/outline_pane/board'));
}
assert(sidecarAppCtrl.includes("requestedView === 'global'") && sidecarAppCtrl.includes("setViewMode('global', { skipRender: true })"));
const sidecarApp = `${sidecarHostBridge}\n${sidecarGlobalBar}\n${sidecarAppCtrl}\n${sidecarTreeRenderer}`;
for (const [label, text] of [
  ['index.html', sidecarHtml],
  ...sidecarStyleFiles.map((f) => [`styles/${f}`, fs.readFileSync(path.join(sidecarStylesDir, f), 'utf8')]),
  ['ui/status-icons.js', sidecarIcons],
  ['ui/host-bridge.js', sidecarHostBridge],
  ['ui/global-view-bar.js', sidecarGlobalBar],
  ['ui/attention-ruler.js', sidecarRuler],
  ['ui/outline-tree-renderer.js', sidecarTreeRenderer],
  ['ui/thought-board-hud.js', sidecarBoardHud],
  ['ui/thought-board-renderer.js', sidecarBoardRenderer],
  ['ui/thought-board-canvas.js', sidecarBoardCanvas],
  ['ui/outline-pane-controller.js', sidecarAppCtrl]
]) {
  assert(!text.includes('http://') && !text.includes('https://'), `Zero external URLs in sidecar ${label}`);
}
assert(sidecarHtml.includes('/preload.js'), 'sidecar index.html loads /preload.js');
assert(
  sidecarHtml.includes('__OUTLINE_STYLES__') &&
    sidecarHtml.includes('__OUTLINE_ICONS__') &&
    sidecarHtml.includes('__OUTLINE_HOST_BRIDGE__') &&
    sidecarHtml.includes('__OUTLINE_GLOBAL_VIEW_BAR__') &&
    sidecarHtml.includes('__OUTLINE_DENSITY__') &&
    sidecarHtml.includes('__OUTLINE_BOARD_LAYOUT__') &&
    sidecarHtml.includes('__OUTLINE_BOARD_HUD_MODEL__') &&
    sidecarHtml.includes('__OUTLINE_RULER__') &&
    sidecarHtml.includes('__OUTLINE_TREE_RENDERER__') &&
    sidecarHtml.includes('__OUTLINE_BOARD_HUD__') &&
    sidecarHtml.includes('__OUTLINE_BOARD_RENDERER__') &&
    sidecarHtml.includes('__OUTLINE_BOARD__') &&
    sidecarHtml.includes('__OUTLINE_APP__'),
  'sidecar index.html uses inline assembly markers'
);
assert(sidecarRuler.includes('window.__OUTLINE_RULER__') && sidecarRuler.includes('createAttentionRuler'), 'sidecar ruler.js exports Attention Ruler helper');
assert(
  sidecarIcons.includes('ICON_REFRESH') &&
    sidecarIcons.includes('ICON_DECIDED') &&
    sidecarIcons.includes('ICON_OPEN') &&
    sidecarIcons.includes('ICON_REFINE') &&
    sidecarIcons.includes('ICON_ZIPPER') &&
    sidecarIcons.includes('ICON_PLAN') &&
    sidecarIcons.includes('ZIPPER_RULER_SVG') &&
    sidecarIcons.includes('STATUS_GROUP_META'),
  'sidecar icons.js defines inline SVG icons including zipper, plan, and status groups'
);
assert(sidecarApp.includes('window.sidecar.conversationId'), 'sidecar app.js reads window.sidecar.conversationId');
assert(sidecarApp.includes("'1.16.0'"), 'sidecar app.js version constant present');
assert(!sidecarApp.includes('v${CLIENT_BUILD}'), 'sidecar app.js must not display version number in UI');
assert(sidecarApp.includes('createDensityState(1)'), 'sidecar app.js defaults to detail: 1 via density-model');
assert(!sidecarHtml.includes('densityBtn') && sidecarHtml.includes('rulerDensitySeg'), 'sidecar removes header densityBtn and keeps bottom-right rulerDensitySeg');
assert(sidecarHtml.includes('zipperPopover') && sidecarHtml.includes('scrubPreview') && sidecarHtml.includes('ctxMeter') && sidecarHtml.includes('viewportRail'), 'sidecar index.html includes upgraded Attention Ruler DOM');
assert(sidecarHtml.includes('fileFilterBar') && !sidecarHtml.includes('ol-inspector'), 'sidecar index.html includes fileFilterBar and stays single-column');
assert(sidecarApp.includes('function formatTurn(n) { return `#${n}`; }'), 'sidecar app.js formats turns as #1, #2, #3');
assert(!sidecarApp.includes("padStart(2, '0')"), 'sidecar app.js does not zero-pad turn numbers');
assert(sidecarApp.includes('data-open-file'), 'sidecar app.js includes clickable data-open-file');
assert(sidecarApp.includes('toggleAuxPane'), 'sidecar app.js calls toggleAuxPane');
assert(sidecarApp.includes('toggleConversation'), 'sidecar app.js calls toggleConversation');
assert(sidecarApp.includes('data-open-conv'), 'sidecar app.js includes data-open-conv');
assert(sidecarApp.includes('raw-convo-box') && !sidecarApp.includes('turn-drawer'), 'sidecar app.js consolidates turn-drawer into Density 3 raw-convo-box');
assert(sidecarApp.includes("apiPostAction('refine'"), 'sidecar app.js triggers silent backend refine');
assert(!sidecarApp.includes('agent.sendMessage'), 'sidecar app.js refine does not pollute main chat via sendMessage');
assert(sidecarApp.includes("qs.set('sync', '1')"), 'sidecar app.js polls with sync=1');
assert(sidecarApp.includes('inline-actionbar') && sidecarApp.includes('createAttentionRuler') && sidecarRuler.includes('data-spark-id'), 'sidecar includes inline-actionbar and extracted ruler.js');
assert(!sidecarApp.includes('class="quote-btn"'), 'sidecar app.js has no hover quote-btn');
assert(!sidecarHtml.includes('id="langBtn"') && !sidecarApp.includes('id="langBtn"'), 'sidecar removes language switcher button');
assert(sidecarApp.includes('verifiedTip'), 'sidecar app.js uses dedicated verifiedTip tooltip');
assert(!sidecarApp.includes('showFull && !showAll'), 'sidecar app.js allows expanding earlier siblings at all densities');
assert(sidecarApp.includes('isTopicGroup'), 'sidecar app.js handles synthetic isTopicGroup headers');
assert(sidecarRuler.includes('scrollWidth'), 'sidecar ruler.js scrolls attention ruler to rightmost latest block');
assert(sidecarApp.includes('idlePollStreak'), 'sidecar app.js uses adaptive polling backoff');
assert(sidecarRuler.includes("'wheel'"), 'sidecar ruler.js supports horizontal wheel scrubbing on attention ruler');
assert(sidecarApp.includes('data-title-row'), 'sidecar app.js marks full title row with data-title-row');
assert(sidecarApp.includes("'dblclick'"), 'sidecar app.js binds dblclick listener');
assert(sidecarApp.includes('toggleTitleRowFold'), 'sidecar app.js defines toggleTitleRowFold');
assert(sidecarApp.includes('handleTitleRowDoubleClick'), 'sidecar app.js defines handleTitleRowDoubleClick');
assert(sidecarApp.includes('extractLocateSnippet'), 'sidecar app.js defines extractLocateSnippet');
assert(sidecarApp.includes('resolveSourceTargetNode'), 'sidecar app.js defines resolveSourceTargetNode');
assert(sidecarStyles.includes('user-select: none'), 'sidecar styles.css disables accidental text selection on title rows');
assert(!sidecarStyles.includes('bottom: 40px'), 'sidecar styles.css has no bottom: 40px overlay');
assert(sidecarApp.includes('status-icon-btn') && sidecarApp.includes('status-picker') && sidecarApp.includes('mark-folded-count'), 'sidecar app.js renders 8-status leading icons, picker, and folded count pill');
assert(sidecarStyles.includes('.status-icon-btn') && sidecarStyles.includes('.status-picker') && sidecarStyles.includes('.mark-folded-count'), 'sidecar styles.css defines status icon, picker, and folded count styles');
assert(
  !sidecarApp.includes('mark-compacted') &&
    sidecarApp.includes('compacted-note') &&
    sidecarStyles.includes('.node-head > .more-btn') &&
    sidecarStyles.includes('.badges-inline:empty') &&
    sidecarStyles.includes('padding: 8px 8px 20px') &&
    sidecarApp.includes('leaf-bullet') &&
    sidecarStyles.includes('min-width: 22px'),
  'sidecar reclaims horizontal space while keeping leaf-bullet, fixed turn-num width, and Density-3 compacted-note'
);
assert(sidecarApp.includes('fold-toggle-btn') && sidecarApp.includes('leaf-bullet') && sidecarStyles.includes('.fold-toggle-btn') && sidecarStyles.includes('.leaf-bullet'), 'sidecar renders outliner chevrons and leaf bullets');
const sidecarI18nSrc = fs.readFileSync(path.join(ROOT, 'lib/browser/i18n-core.mjs'), 'utf8');
assert(sidecarI18nSrc.includes("conflictLabel: '同改此文件：'") && sidecarApp.includes('i18n.conflictLabel'), 'sidecar uses 同改此文件 conflict label from i18n-core');
assert(sidecarIcons.includes('STATUS_META') && sidecarIcons.includes('renderStatusSvg'), 'sidecar icons.js exports 8-status icons');
assert(sidecarIcons.includes('ICON_PIN') && sidecarIcons.includes('ICON_PIN_FILLED') && sidecarIcons.includes('M9.3 2.5L13.5 6.7'), 'sidecar icons.js exports standard pushpin outline and filled icons');
assert(!sidecarApp.includes('◉'), 'sidecar app.js replaces legacy ◉ pin glyph with pushpin SVG');
assert(sidecarI18nSrc.includes("pin: '置顶'") && sidecarI18nSrc.includes("unpin: '取消置顶'") && sidecarApp.includes('i18n.unpin : i18n.pin') && sidecarApp.includes('pinnedAnchors'), 'sidecar uses 置顶 copy from i18n-core and renders pinnedAnchors in resume banner');
assert(sidecarRuler.includes('spark-pin-mark') && sidecarRuler.includes('is-pinned') && sidecarStyles.includes('.spark-pin-mark') && sidecarStyles.includes('.spark-cell.is-pinned'), 'AGY/Codex Attention Ruler renders visible pushpin crown for pinned items');
const sidecarStatusMetaBlock = (sidecarIcons.match(/const STATUS_META = \{[\s\S]*?\n\s*\};/) || [''])[0];
assert(sidecarStatusMetaBlock.length > 0, 'sidecar icons.js defines STATUS_META block');
for (const retired of ['TODOFORAI', 'QUEUED', 'SUSPENDED', 'REWORK', 'UNCLEAR', 'HITLIMIT', 'YES', 'NO', 'SKIP', 'FAILED', 'DELEGATED', 'WAITING']) {
  const re = new RegExp(`^\\s*${retired}:`, 'm');
  assert(!re.test(sidecarStatusMetaBlock), `sidecar icons.js STATUS_META excludes retired status ${retired}`);
}
assert(sidecarIcons.includes('ICON_FILE'), 'sidecar icons.js defines inline file icon');
assert(sidecarApp.includes('sub-files') && sidecarStyles.includes('.sub-files'), 'sidecar renders related files row beneath title when expanded');
assert(sidecarApp.includes('function expandNodeFromRuler(node)'), 'sidecar defines expandNodeFromRuler helper');
const sidecarExpandStart = sidecarApp.indexOf('function expandNodeFromRuler(node)');
const sidecarExpandEnd = sidecarApp.indexOf('function handleTitleRowDoubleClick', sidecarExpandStart);
const sidecarExpandBody = sidecarApp.slice(sidecarExpandStart, sidecarExpandEnd);
assert(
  sidecarExpandStart > 0 &&
    sidecarExpandEnd > sidecarExpandStart &&
    sidecarExpandBody.includes('expandNodeFromRulerState'),
  'sidecar Attention Ruler click delegates to expandNodeFromRulerState (strictly expand-only)'
);
assert(
  sidecarApp.includes('expandNodeFromRuler(node);'),
  'sidecar [data-spark-id] handler delegates to expandNodeFromRuler'
);

const tmpAgyStore = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-outline-verify-'));
const tmpAgyBrain = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-brain-verify-'));

function writeBrainTranscript(convId, lines) {
  const dir = path.join(tmpAgyBrain, convId, '.system_generated', 'logs');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'transcript.jsonl'), lines.map((l) => JSON.stringify(l)).join('\n'), 'utf8');
}

writeBrainTranscript('conv-agy-a', [
  {
    step_index: 0,
    source: 'USER_EXPLICIT',
    type: 'USER_INPUT',
    content: '<USER_REQUEST>\nFix PKCE token refresh?\n</USER_REQUEST>\n<ADDITIONAL_METADATA>\n2026\n</ADDITIONAL_METADATA>'
  },
  {
    step_index: 1,
    source: 'MODEL',
    type: 'PLANNER_RESPONSE',
    content: 'Let me inspect the code first.'
  },
  {
    step_index: 2,
    source: 'MODEL',
    type: 'PLANNER_RESPONSE',
    content: '## Summary\n\nUpdated PKCE verifier rotation and unit tests pass.\n\nShould we also clear stale cookies?'
  },
  {
    step_index: 3,
    source: 'USER_EXPLICIT',
    type: 'USER_INPUT',
    content: 'Yes, clear cookies too'
  },
  {
    step_index: 4,
    source: 'MODEL',
    type: 'PLANNER_RESPONSE',
    content: 'Cleared auth cookies on logout.\n\n```js\nconsole.log("ignore");\n```'
  }
]);

writeBrainTranscript('conv-agy-b', [
  {
    step_index: 0,
    source: 'USER_EXPLICIT',
    type: 'USER_INPUT',
    content: '<USER_REQUEST>\nUnrelated Conversation B Task\n</USER_REQUEST>'
  },
  {
    step_index: 1,
    source: 'MODEL',
    type: 'PLANNER_RESPONSE',
    content: 'Conversation B conclusion only.'
  }
]);

const agyEnv = {
  ...process.env,
  ANTIGRAVITY_CONVERSATION_ID: '',
  OUTLINE_SIDEBAR_DATA_DIR: tmpAgyStore,
  OUTLINE_SIDEBAR_BRAIN_DIR: tmpAgyBrain
};

function runAgyHook(payload) {
  const res = spawnSync('node', ['./agy/hook-handler.mjs'], {
    cwd: ROOT,
    env: agyEnv,
    input: JSON.stringify(payload),
    encoding: 'utf8',
    windowsHide: true
  });
  assert.equal(res.status, 0, `Antigravity hook failed: ${res.stderr}`);
  assert.deepEqual(JSON.parse(res.stdout.trim()), {});
}

runAgyHook({
  hookEventName: 'SessionStart',
  conversationId: 'conv-agy-1',
  cwd: '/workspace/app',
  workspacePaths: ['/workspace/app'],
  lastUserInput: 'Refactor auth to PKCE'
});
runAgyHook({
  hookEventName: 'PostToolUse',
  conversationId: 'conv-agy-1',
  cwd: '/workspace/app',
  workspacePaths: ['/workspace/app'],
  toolCall: { id: 'tc1', name: 'write_file', args: { Path: '/workspace/app/src/pkce.ts' } },
  error: ''
});
runAgyHook({
  hookEventName: 'PostToolUse',
  conversationId: 'conv-agy-1',
  cwd: '/workspace/app',
  workspacePaths: ['/workspace/app'],
  toolCall: { id: 'tc2', name: 'run_command', args: { CommandLine: 'npm test' } },
  error: ''
});

// Parallel hooks on conv-agy-a then conv-agy-b (b is most recent globally)
runAgyHook({
  hookEventName: 'SessionStart',
  conversationId: 'conv-agy-a',
  cwd: '/workspace/app',
  workspacePaths: ['/workspace/app'],
  lastUserInput: 'Fix PKCE token refresh?'
});
runAgyHook({
  hookEventName: 'SessionStart',
  conversationId: 'conv-agy-b',
  cwd: '/workspace/other',
  workspacePaths: ['/workspace/other'],
  lastUserInput: 'Unrelated Conversation B Task'
});

process.env.OUTLINE_SIDEBAR_DATA_DIR = tmpAgyStore;
process.env.OUTLINE_SIDEBAR_BRAIN_DIR = tmpAgyBrain;
process.env.OUTLINE_SIDECAR_NO_LISTEN = '1';
const sidecarMod = await importRel('sidecars/outline_pane/main.mjs');
assert.equal(sidecarMod.handleHealth().version, '1.16.0');
assert.equal(sidecarMod.handleOutlineGet({}).status, 400, 'Sidecar GET requires conversationId');
assert.equal(sidecarMod.handleOutlineGet({ conversationId: 'auto' }).status, 400);
assert.equal(sidecarMod.handleOutlineAction({ action: 'backfill' }).status, 400, 'Sidecar POST requires conversationId');

// Backfill conv-agy-a even though conv-agy-b fired hook later
const bfA = sidecarMod.handleOutlineAction({ action: 'backfill', conversationId: 'conv-agy-a' });
assert.equal(bfA.status, 200);
assert.equal(bfA.body.value.conversationId, 'conv-agy-a');
assert.equal(bfA.body.value.nodes.length, 2, 'AGY sidecar backfill extracts 2 explicit turns from conv-agy-a only');
assert.equal(bfA.body.value.nodes[0].title, 'Fix PKCE token refresh?');
assert.equal(bfA.body.value.nodes[0].question, 'Fix PKCE token refresh?');
assert.equal(bfA.body.value.nodes[0].conclusion, 'Updated PKCE verifier rotation and unit tests pass.');
assert.deepEqual(bfA.body.value.nodes[0].openItems, ['Should we also clear stale cookies?']);
assert.equal(bfA.body.value.nodes[1].conclusion, 'Cleared auth cookies on logout.');

const getB = sidecarMod.handleOutlineGet({ conversationId: 'conv-agy-b' });
assert.equal(getB.status, 200);
assert.equal(getB.body.value.conversationId, 'conv-agy-b');
assert.equal(getB.body.value.nodes.length, 0, 'conv-agy-b must stay isolated from conv-agy-a backfill');
assert.equal(getB.body.value.markdown, undefined, 'Sidecar GET /api/outline omits unused markdown payload');

const bfB = sidecarMod.handleOutlineAction({ action: 'backfill', conversationId: 'conv-agy-b' });
assert.equal(bfB.status, 200);
assert.equal(bfB.body.value.nodes[0].title, 'Unrelated Conversation B Task');

const markA = sidecarMod.handleOutlineAction({
  action: 'mark',
  conversationId: 'conv-agy-a',
  id: 't1',
  pinned: true,
  importance: 2,
  status: 'PAUSED'
});
assert.equal(markA.status, 200);
assert.equal(markA.body.value.nodes[0].pinned, true);
assert.equal(markA.body.value.nodes[0].importance, 2);
assert.equal(markA.body.value.nodes[0].status, 'PAUSED');
assert.equal(markA.body.value.nodes[0].isStatusManual, true);

const emptyRefA = sidecarMod.handleOutlineAction({
  action: 'refine_apply',
  conversationId: 'conv-agy-a',
  topics: []
});
assert.equal(emptyRefA.status, 400, 'Empty refine_apply rejected without wiping nodes');
assert.equal(sidecarMod.handleOutlineGet({ conversationId: 'conv-agy-a' }).body.value.nodes.length, 2);

const refA = sidecarMod.handleOutlineAction({
  action: 'refine_apply',
  conversationId: 'conv-agy-a',
  topics: [
    {
      title: 'PKCE Auth Fixes',
      children: [
        {
          title: 'Fix PKCE token refresh?',
          question: 'Fix PKCE token refresh?',
          conclusion: 'Updated verifier rotation & cleared cookies.'
        }
      ]
    }
  ]
});
assert.equal(refA.status, 200);
assert.equal(refA.body.value.refined, true);
assert.equal(refA.body.value.nodes.length, 2);
assert.equal(refA.body.value.nodes[1].parentId, 't1');
assert.equal(refA.body.value.nodes[1].pinned, true);
assert.equal(refA.body.value.nodes[1].importance, 2);
assert.equal(refA.body.value.nodes[1].status, 'PAUSED', 'Refine preserves manual status');
assert.equal(refA.body.value.nodes[1].isStatusManual, true);
assert.equal(refA.body.value.nodes[0].status, 'PAUSED', 'Topic group rolls up child status');

const resetStA = sidecarMod.handleOutlineAction({
  action: 'mark',
  conversationId: 'conv-agy-a',
  id: 't2',
  status: ''
});
assert.equal(resetStA.status, 200);
assert.equal(resetStA.body.value.nodes[1].isStatusManual, false, 'Empty status clears manual override');

const clrA = sidecarMod.handleOutlineAction({ action: 'clear', conversationId: 'conv-agy-a' });
assert.equal(clrA.status, 200);
assert.equal(clrA.body.value.nodes.length, 0);
assert.equal(clrA.body.value.refined, false);
assert.equal(sidecarMod.handleOutlineGet({ conversationId: 'conv-agy-b' }).body.value.nodes.length, 1, 'Clearing conv-agy-a leaves conv-agy-b intact');

// MCP Server checks (strict conversationId required, zero duplicate aux_pane UI)
const mcpReplies = await new Promise((resolve, reject) => {
  const proc = spawn('node', ['./agy/mcp-server.mjs'], { cwd: ROOT, env: agyEnv, windowsHide: true });
  const out = [];
  let buf = '';
  proc.stdout.on('data', (chunk) => {
    buf += chunk.toString('utf8');
    let idx;
    while ((idx = buf.indexOf('\n')) !== -1) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (line) out.push(JSON.parse(line));
    }
    if (out.length === 8) {
      proc.kill();
      resolve(out);
    }
  });
  proc.stderr.on('data', (d) => reject(new Error(d.toString())));
  const reqs = [
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } },
    { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} },
    { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'outline_get', arguments: {} } },
    { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'outline_record_turn', arguments: { title: 'Missing cid' } } },
    { jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'outline_clear', arguments: {} } },
    {
      jsonrpc: '2.0',
      id: 6,
      method: 'tools/call',
      params: {
        name: 'outline_record_turn',
        arguments: { conversationId: 'conv-agy-1', title: '实现 PKCE 模块', parentId: null, conclusion: '采用 S256 并通过单测', status: 'TOREVIEW' }
      }
    },
    {
      jsonrpc: '2.0',
      id: 7,
      method: 'tools/call',
      params: { name: 'outline_get', arguments: { conversationId: 'conv-agy-1' } }
    },
    {
      jsonrpc: '2.0',
      id: 8,
      method: 'tools/call',
      params: { name: 'outline_get', arguments: { conversationId: 'conv-agy-2' } }
    }
  ];
  for (const r of reqs) proc.stdin.write(JSON.stringify(r) + '\n');
});

assert.equal(mcpReplies[0].result.serverInfo.version, '1.16.0');
const listedTools = mcpReplies[1].result.tools;
assert.deepEqual(
  listedTools.filter((tool) => tool._meta?.['com.google.antigravity/ui']),
  [],
  'MCP server must not expose duplicate aux_pane UI alongside Sidecar'
);
assert.equal(mcpReplies[2].result.isError, true, 'MCP outline_get without conversationId errors');
assert.equal(mcpReplies[3].result.isError, true, 'MCP outline_record_turn without conversationId errors');
assert.equal(mcpReplies[4].result.isError, true, 'MCP outline_clear without conversationId errors');
assert.equal(mcpReplies[5].result.structuredContent.nodes[0].verifiedByCommand, true);
assert.equal(mcpReplies[5].result.structuredContent.nodes[0].status, 'TOREVIEW', 'MCP outline_record_turn accepts optional status');
assert.equal(mcpReplies[6].result.structuredContent.nodes.length, 1);
assert.equal(mcpReplies[7].result.structuredContent.nodes.length, 0, 'conv-agy-2 remains isolated');

// Verify all MCP tool schemas use scalar types (no array types) and no `const` keyword
function assertValidGeminiSchema(schema, loc) {
  if (!schema || typeof schema !== 'object') return;
  if ('type' in schema) {
    assert.equal(typeof schema.type, 'string', `Non-scalar schema type at ${loc}: ${JSON.stringify(schema.type)}`);
  }
  assert(!('const' in schema), `Disallowed 'const' keyword at ${loc}`);
  if (schema.properties && typeof schema.properties === 'object') {
    for (const [k, v] of Object.entries(schema.properties)) {
      assertValidGeminiSchema(v, `${loc}.${k}`);
    }
  }
  if (schema.items && typeof schema.items === 'object') {
    assertValidGeminiSchema(schema.items, `${loc}[]`);
  }
}
for (const tool of listedTools) {
  assertValidGeminiSchema(tool.inputSchema, `tool:${tool.name}`);
}

// Transcript tool-evidence extraction, filler title, colon lead-in, sync=1, since, clear suppression, incremental append
writeBrainTranscript('conv-agy-ev', [
  {
    step_index: 0,
    source: 'USER_EXPLICIT',
    type: 'USER_INPUT',
    created_at: '2026-12-21T10:00:00Z',
    content: '<USER_REQUEST>\nImplement auth guard\n</USER_REQUEST>'
  },
  {
    step_index: 1,
    source: 'MODEL',
    type: 'PLANNER_RESPONSE',
    created_at: '2026-12-21T10:00:05Z',
    tool_calls: [
      { name: 'write_file', args: { Path: JSON.stringify('/ws/src/guard.js') } },
      { name: 'run_command', args: { CommandLine: JSON.stringify('npm test') } },
      { name: 'invoke_subagent', args: { Role: JSON.stringify('Security Auditor') } }
    ]
  },
  { step_index: 2, source: 'MODEL', type: 'GENERIC', status: 'DONE', content: 'Created file.' },
  { step_index: 3, source: 'MODEL', type: 'GENERIC', status: 'DONE', content: 'Command exited with code 0.\n\nPASS' },
  { step_index: 4, source: 'MODEL', type: 'GENERIC', status: 'DONE', content: 'Subagent started.' },
  {
    step_index: 5,
    source: 'MODEL',
    type: 'PLANNER_RESPONSE',
    created_at: '2026-12-21T10:00:10Z',
    content: '总结如下：\n\n已完成鉴权守卫并通过全部单测。'
  },
  {
    step_index: 6,
    source: 'USER_EXPLICIT',
    type: 'USER_INPUT',
    created_at: '2026-12-21T10:01:00Z',
    content: '好'
  },
  {
    step_index: 7,
    source: 'MODEL',
    type: 'PLANNER_RESPONSE',
    created_at: '2026-12-21T10:01:05Z',
    tool_calls: [
      { name: 'edit_file', args: { Path: JSON.stringify('/ws/src/guard.js') } },
      { name: 'run_command', args: { CommandLine: JSON.stringify('node check.js') } }
    ]
  },
  { step_index: 8, source: 'MODEL', type: 'GENERIC', status: 'DONE', content: 'Applied 1 edit.' },
  { step_index: 9, source: 'MODEL', type: 'GENERIC', status: 'DONE', content: 'Command exited with code 1.\n\nFAIL' },
  {
    step_index: 10,
    source: 'MODEL',
    type: 'PLANNER_RESPONSE',
    created_at: '2026-12-21T10:01:10Z',
    content: '## 边界检查收紧\n\n本次调整有一个重要结论：\n\n已补齐空 token 分支校验。'
  }
]);

// Bare handleOutlineGet remains read-only (no sync=1)
const evNoSync = sidecarMod.handleOutlineGet({ conversationId: 'conv-agy-ev' });
assert.equal(evNoSync.body.value.nodes.length, 0, 'handleOutlineGet without sync=1 stays read-only');

// With sync=1, transcript evidence, branch nodes & semantics hydrate automatically
const evSynced = sidecarMod.handleOutlineGet({ conversationId: 'conv-agy-ev', sync: '1' });
assert.equal(evSynced.status, 200);
const evNodes = evSynced.body.value.nodes;
const evTurns = evNodes.filter((n) => n.kind === 'turn');
const evBranches = evNodes.filter((n) => n.kind === 'subagent');
assert.equal(evTurns.length, 2, 'sync=1 hydrates 2 turn nodes');
assert.equal(evBranches.length, 1, 'sync=1 attaches Security Auditor as subagent branch node');
assert.equal(evBranches[0].parentId, evTurns[0].id);
assert.equal(evBranches[0].title, 'Security Auditor');
assert.deepEqual(evTurns[0].touchedFiles, ['/ws/src/guard.js']);
assert.equal(evTurns[0].commands.length, 1);
assert.equal(evTurns[0].commands[0].isOk, true);
assert.equal(evTurns[0].verifiedByCommand, true);
assert.deepEqual(evTurns[0].subagents, ['Security Auditor']);
assert.equal(evTurns[0].conclusion, '已完成鉴权守卫并通过全部单测。', 'Short colon lead-in skipped for clean conclusion');
assert.equal(evTurns[0].isStale, true, 'Subsequent edit marks earlier verified turn stale');
assert.equal(evTurns[1].title, '边界检查收紧', 'Pure confirmation turn synthesizes title from heading');
assert.equal(evTurns[1].conclusion, '本次调整有一个重要结论： 已补齐空 token 分支校验。', 'Longer colon lead-in combines with next paragraph');
assert.equal(evTurns[1].commands[0].isOk, false, 'Non-zero exit code recorded as failed command');

// since=<updatedAt> returns unchanged: true
const evUnchanged = sidecarMod.handleOutlineGet({
  conversationId: 'conv-agy-ev',
  sync: '1',
  since: String(evSynced.body.value.updatedAt)
});
assert.equal(evUnchanged.status, 200);
assert.equal(evUnchanged.body.unchanged, true);

// 4-level topic tree clamped to MAX_DEPTH = 2, evidence & branches preserved on refine
const evRef = sidecarMod.handleOutlineAction({
  action: 'refine_apply',
  conversationId: 'conv-agy-ev',
  topics: [
    {
      title: 'Auth Guard Task',
      children: [
        {
          title: 'Implement auth guard',
          conclusion: 'Guard done.',
          children: [
            {
              title: 'Level 2 subproblem',
              children: [
                { title: 'Level 3 must clamp' }
              ]
            }
          ]
        }
      ]
    }
  ]
});
assert.equal(evRef.status, 200);
for (const n of evRef.body.value.nodes) {
  assert(getNodeDepth(evRef.body.value.nodes, n.id) <= 2, `MAX_DEPTH violated by node ${n.id}`);
}
assert.deepEqual(evRef.body.value.nodes[1].touchedFiles, ['/ws/src/guard.js'], 'Refine preserves touchedFiles');
assert.equal(evRef.body.value.nodes[1].verifiedByCommand, true, 'Refine preserves verifiedByCommand');
assert(evRef.body.value.nodes.some((n) => n.kind === 'subagent' && n.title === 'Security Auditor'), 'Refine preserves subagent branches');

// Incremental append when a new transcript turn arrives preserves refined tree
const evTranscriptPath = path.join(tmpAgyBrain, 'conv-agy-ev', '.system_generated', 'logs', 'transcript.jsonl');
fs.appendFileSync(
  evTranscriptPath,
  '\n' +
    JSON.stringify({
      step_index: 11,
      source: 'USER_EXPLICIT',
      type: 'USER_INPUT',
      created_at: '2026-12-21T10:02:00Z',
      content: 'Re-run full suite'
    }) +
    '\n' +
    JSON.stringify({
      step_index: 12,
      source: 'MODEL',
      type: 'PLANNER_RESPONSE',
      created_at: '2026-12-21T10:02:05Z',
      tool_calls: [{ name: 'run_command', args: { CommandLine: JSON.stringify('npx vitest run') } }]
    }) +
    '\n' +
    JSON.stringify({
      step_index: 13,
      source: 'MODEL',
      type: 'GENERIC',
      status: 'DONE',
      content: 'Command exited with code 0.\n\nAll passed'
    }) +
    '\n' +
    JSON.stringify({
      step_index: 14,
      source: 'MODEL',
      type: 'PLANNER_RESPONSE',
      created_at: '2026-12-21T10:02:10Z',
      content: '全部测试重新通过。'
    }),
  'utf8'
);
const evAfterAppend = sidecarMod.handleOutlineGet({ conversationId: 'conv-agy-ev', sync: '1' });
assert.equal(evAfterAppend.body.value.refined, true, 'Refined flag preserved on incremental append');
assert.equal(evAfterAppend.body.value.hasUnrefinedTurns, true);
assert.equal(evAfterAppend.body.value.nodes.filter((n) => n.kind === 'turn').length, 5, 'New turn appended to refined tree');
assert.equal(evAfterAppend.body.value.nodes[1].isStale, false, 'Passing suite in appended turn clears staleness');

// Multi-line/chained verification command recognition & false-positive stale guard
assert.equal(isVerificationCommand('set -e\necho "=== 1 ==="\nnpm run verify'), true);
assert.equal(isVerificationCommand('cd /repo && npm run test:unit'), true);
assert.equal(isVerificationCommand('python3 ~/.config/scripts/test_suite.py'), true);
assert.equal(isVerificationCommand('git status'), false);
assert.equal(isVerificationCommand('echo "npm test"'), false);

const unverifiedNote = { id: 'u1', touchedFiles: ['notes/2026.md'], conclusion: '写了日记', verifiedByCommand: false, isStale: false, staleFiles: [] };
flagStaleNodesForFile([unverifiedNote], 'notes/2026.md');
assert.equal(unverifiedNote.isStale, false, 'Unverified prose turn must not turn stale on subsequent edit');

// Queued user messages merge, trailing SYSTEM_MESSAGE wakeup does not overwrite main reply, Swarm nested branches + reverse lookup
const swarmCoordId = '11111111-2222-3333-4444-555555555555';
const swarmWorkerId = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
const swarmHelperId = '99999999-8888-7777-6666-555555555555';
writeBrainTranscript(swarmCoordId, [
  { step_index: 0, source: 'USER_EXPLICIT', type: 'USER_INPUT', created_at: '2026-12-21T10:00:00Z', content: 'First queued line' },
  { step_index: 1, source: 'USER_EXPLICIT', type: 'USER_INPUT', created_at: '2026-12-21T10:00:01Z', content: 'Second queued line' },
  {
    step_index: 2,
    source: 'MODEL',
    type: 'PLANNER_RESPONSE',
    created_at: '2026-12-21T10:00:05Z',
    tool_calls: [{ name: 'swarm', args: { action: '"add"', name: '"reviewer"', model: '"gemini-4-carbon-medium"', brief: '"Review core"' } }]
  },
  { step_index: 3, source: 'MODEL', type: 'GENERIC', status: 'DONE', content: 'Spawned.' },
  { step_index: 4, source: 'MODEL', type: 'PLANNER_RESPONSE', created_at: '2026-12-21T10:00:10Z', content: 'Main answer stays intact.' },
  { step_index: 5, source: 'SYSTEM', type: 'SYSTEM_MESSAGE', content: '[Message] sender=bg/task-1 content=CI done' },
  { step_index: 6, source: 'MODEL', type: 'PLANNER_RESPONSE', created_at: '2026-12-21T10:00:20Z', content: 'Trailing wakeup should NOT overwrite main reply.' }
]);
const swarmDir = path.join(tmpAgyBrain, swarmCoordId, '.system_generated', 'swarm');
fs.mkdirSync(swarmDir, { recursive: true });
fs.writeFileSync(
  path.join(swarmDir, 'members.json'),
  JSON.stringify({
    title: 'Code Audit',
    members: {
      coordinator: { conversation_id: swarmCoordId, role: 'coordinator', phase: 'RUNNING', killed: false },
      reviewer: { conversation_id: swarmWorkerId, role: 'worker', phase: 'KILLED', killed: true, model: 'gemini-4-carbon-medium' },
      helper: { conversation_id: swarmHelperId, role: 'worker', added_by: 'reviewer', phase: 'KILLED', killed: true, model: 'gemini-4-hydrogen-low' }
    }
  }),
  'utf8'
);
fs.writeFileSync(
  path.join(swarmDir, 'board.jsonl'),
  [
    { seq: 1, agent: 'coordinator', text: '@reviewer Review core', time: '2026-12-21T10:00:06Z' },
    { seq: 2, agent: 'reviewer', text: '@coordinator [done] Found 2 issues.', time: '2026-12-21T10:00:15Z' },
    { seq: 3, agent: 'helper', text: '@reviewer [done] Verified helper check.', time: '2026-12-21T10:00:14Z' }
  ]
    .map((l) => JSON.stringify(l))
    .join('\n'),
  'utf8'
);
const swSynced = sidecarMod.handleOutlineGet({ conversationId: swarmCoordId, sync: '1' });
const swTurns = swSynced.body.value.nodes.filter((n) => n.kind === 'turn');
const swWorkers = swSynced.body.value.nodes.filter((n) => n.kind === 'swarm');
assert.equal(swTurns.length, 1, 'Queued consecutive user messages merge cleanly');
assert.equal(swTurns[0].conclusion, 'Main answer stays intact.', 'Trailing wakeup does not overwrite main reply');
assert.equal(swWorkers.length, 2, 'Both root and nested helper swarm workers attach');
const revNode = swWorkers.find((w) => w.title === 'reviewer');
const hlpNode = swWorkers.find((w) => w.title === 'helper');
assert.equal(revNode.parentId, swTurns[0].id);
assert.equal(hlpNode.parentId, revNode.id, 'Nested helper attaches under added_by worker');
assert.equal(revNode.branchMeta.conversationId, swarmWorkerId);
assert.equal(revNode.branchMeta.model, 'Carbon M');
assert.equal(revNode.branchMeta.status, 'done');
// Reverse lookup when opened inside worker conversation
const workerView = sidecarMod.handleOutlineGet({ conversationId: swarmWorkerId });
assert.equal(workerView.body.value.swarmParent?.coordinatorId, swarmCoordId);

// Race guard: recordTurnNode upgrades in-place transcript node instead of duplicating
const raceMod = await importRel('agy/agy-store.mjs');
const raceConv = 'conv-agy-race';
writeBrainTranscript(raceConv, [
  { step_index: 0, source: 'USER_EXPLICIT', type: 'USER_INPUT', created_at: '2026-12-21T10:00:00Z', content: 'Refactor cache' }
]);
sidecarMod.handleOutlineGet({ conversationId: raceConv, sync: '1' });
const raceAfterMcp = raceMod.recordTurnNode({ conversationId: raceConv, title: '重构缓存层', conclusion: '完成 LRU 实现' });
assert.equal(raceAfterMcp.nodes.length, 1, 'recordTurnNode upgrades active transcript node in place');
assert.equal(raceAfterMcp.nodes[0].title, '重构缓存层');
assert.equal(raceAfterMcp.nodes[0].source, 'mcp');

// Fast-skip transcript parser: huge untracked GENERIC & CHECKPOINT lines skipped while tracked slot stays aligned
const fastSkipLines = [
  JSON.stringify({ step_index: 0, source: 'USER_EXPLICIT', type: 'USER_INPUT', created_at: '2026-12-21T10:00:00Z', content: 'Mixed tools turn' }),
  JSON.stringify({
    step_index: 1,
    source: 'MODEL',
    type: 'PLANNER_RESPONSE',
    created_at: '2026-12-21T10:00:02Z',
    tool_calls: [
      { name: 'read_file', args: { Path: '"README.md"' } },
      { name: 'write_file', args: { Path: '"/ws/src/mixed.js"' } },
      { name: 'run_command', args: { CommandLine: '"npm test"' } }
    ]
  }),
  JSON.stringify({ step_index: 2, source: 'MODEL', type: 'GENERIC', status: 'DONE', content: 'x'.repeat(20000) }),
  JSON.stringify({ step_index: 3, source: 'MODEL', type: 'GENERIC', status: 'DONE', content: 'Created file.' }),
  JSON.stringify({ step_index: 4, source: 'MODEL', type: 'GENERIC', status: 'DONE', content: 'Command exited with code 0.\n\nPASS' }),
  JSON.stringify({ step_index: 5, source: 'SYSTEM', type: 'CHECKPOINT', content: '{"type":"USER_INPUT"}' }),
  JSON.stringify({ step_index: 6, source: 'MODEL', type: 'PLANNER_RESPONSE', created_at: '2026-12-21T10:00:05Z', content: 'Done.' })
].join('\n');
const fastSkipNodes = buildNodesFromMessages(parseAntigravityTranscript(fastSkipLines, ['/ws']), ['/ws']);
assert.equal(fastSkipNodes.length, 1);
assert.deepEqual(fastSkipNodes[0].touchedFiles, ['src/mixed.js'], 'Fast-skip keeps write_file aligned after untracked read_file');
assert.equal(fastSkipNodes[0].verifiedByCommand, true, 'Fast-skip keeps run_command result aligned');

// Hook no-op guard & session LRU cache external invalidation
const agyIoMod = await importRel('agy/agy-session-io.mjs');
const hookBefore = agyIoMod.loadSession('conv-agy-1');
runAgyHook({
  hookEventName: 'SessionStart',
  conversationId: 'conv-agy-1',
  cwd: '/workspace/app',
  workspacePaths: ['/workspace/app'],
  lastUserInput: 'Refactor auth to PKCE'
});
const hookAfterNoop = agyIoMod.loadSession('conv-agy-1');
assert.equal(hookAfterNoop.updatedAt, hookBefore.updatedAt, 'Duplicate no-op hook event does not rewrite session file');
const extPath = agyIoMod.getSessionPath('conv-agy-1');
const extJson = JSON.parse(fs.readFileSync(extPath, 'utf8'));
extJson.title = 'External Overwrite Title';
fs.writeFileSync(extPath, JSON.stringify(extJson, null, 2), 'utf8');
assert.equal(agyIoMod.loadSession('conv-agy-1').title, 'External Overwrite Title', 'LRU session cache invalidates on external file write');

// Core regressions: underscore preservation, CJK multi-question dedup, sourceTurns evidence/pin/branch preservation,
// sessionTitle update, consecutive turn numbering with branches, resumeBanner openItems scoping, toMarkdown format
const coreTestTranscript = [
  JSON.stringify({
    step_index: 0,
    source: 'USER_EXPLICIT',
    type: 'USER_INPUT',
    created_at: '2026-12-21T10:00:00Z',
    content: '这是问题一？这是问题二？'
  }),
  JSON.stringify({
    step_index: 1,
    source: 'MODEL',
    type: 'PLANNER_RESPONSE',
    created_at: '2026-12-21T10:00:05Z',
    content: '已修复 `outline_record_turn` 与 **outline_pane** 的 _斜体_ 展示。还有别的问题吗？'
  }),
  JSON.stringify({
    step_index: 2,
    source: 'USER_EXPLICIT',
    type: 'USER_INPUT',
    created_at: '2026-12-21T10:01:00Z',
    content: '没有了，继续收尾'
  }),
  JSON.stringify({
    step_index: 3,
    source: 'MODEL',
    type: 'PLANNER_RESPONSE',
    created_at: '2026-12-21T10:01:05Z',
    content: '全部完成。'
  })
].join('\n');
const coreMsgs = parseAntigravityTranscript(coreTestTranscript, []);
const coreTurns = buildNodesFromMessages(coreMsgs, []);
assert.equal(coreTurns[0].question, coreTurns[0].title, 'Multi-question CJK prompt joins without stray space');
assert(coreTurns[0].conclusion.includes('outline_record_turn'), 'Underscores inside snake_case preserved');
assert(coreTurns[0].conclusion.includes('outline_pane'), 'Underscores inside bold snake_case preserved');
assert(coreTurns[0].conclusion.includes('斜体') && !coreTurns[0].conclusion.includes('_斜体_'), 'Word-boundary markdown italics still stripped');
assert.equal(computeResumeBanner(coreTurns, { refined: false }).openAnchor, null, 'Unrefined banner ignores earlier answered openItems');
const coreLatestOpen = [
  ...coreTurns,
  { id: 't3', turn: 3, kind: 'turn', title: 'Latest', conclusion: '', openItems: ['新待决项？'], isStale: false }
];
assert.equal(computeResumeBanner(coreLatestOpen, { refined: false }).openAnchor?.text, '新待决项？', 'Unrefined banner surfaces latest turn openItems');
assert.equal(computeResumeBanner(coreTurns, { refined: true }).openAnchor?.text, '还有别的问题吗？', 'Refined banner surfaces remaining openItems');

// Bare /outline / /outline open turns filtered safely without corrupting adjacent turns
const slashFilterTranscript = [
  JSON.stringify({
    step_index: 0,
    source: 'USER_EXPLICIT',
    type: 'USER_INPUT',
    created_at: '2026-12-21T11:00:00Z',
    content: '<USER_REQUEST>Fix auth bug</USER_REQUEST>'
  }),
  JSON.stringify({
    step_index: 1,
    source: 'MODEL',
    type: 'PLANNER_RESPONSE',
    created_at: '2026-12-21T11:00:05Z',
    content: 'Fixed token refresh in auth.mjs',
    tool_calls: [{ name: 'edit_file', args: { Path: '"auth.mjs"' } }]
  }),
  JSON.stringify({ type: 'GENERIC', status: 'DONE', content: 'Made 1 replacement' }),
  JSON.stringify({
    step_index: 2,
    source: 'USER_EXPLICIT',
    type: 'USER_INPUT',
    created_at: '2026-12-21T11:01:00Z',
    content: '<USER_REQUEST>/outline</USER_REQUEST>'
  }),
  JSON.stringify({
    step_index: 3,
    source: 'MODEL',
    type: 'PLANNER_RESPONSE',
    created_at: '2026-12-21T11:01:02Z',
    content: '[Outline](sidecar://outline-sidebar/outline_pane/)'
  }),
  JSON.stringify({
    step_index: 4,
    source: 'USER_EXPLICIT',
    type: 'USER_INPUT',
    created_at: '2026-12-21T11:02:00Z',
    content: '<USER_REQUEST>/outline open</USER_REQUEST>'
  }),
  JSON.stringify({
    step_index: 5,
    source: 'USER_EXPLICIT',
    type: 'USER_INPUT',
    created_at: '2026-12-21T11:02:10Z',
    content: '<USER_REQUEST>Add tests</USER_REQUEST>'
  }),
  JSON.stringify({
    step_index: 6,
    source: 'MODEL',
    type: 'PLANNER_RESPONSE',
    created_at: '2026-12-21T11:02:20Z',
    content: 'All tests pass'
  }),
  JSON.stringify({
    step_index: 7,
    source: 'USER_EXPLICIT',
    type: 'USER_INPUT',
    created_at: '2026-12-21T11:03:00Z',
    content: '<USER_REQUEST>/outline export</USER_REQUEST>'
  }),
  JSON.stringify({
    step_index: 8,
    source: 'MODEL',
    type: 'PLANNER_RESPONSE',
    created_at: '2026-12-21T11:03:05Z',
    content: 'Exported markdown summary'
  }),
  JSON.stringify({
    step_index: 9,
    source: 'USER_EXPLICIT',
    type: 'USER_INPUT',
    created_at: '2026-12-21T11:04:00Z',
    content: '<USER_REQUEST>/outline-sidebar:outline</USER_REQUEST>'
  }),
  JSON.stringify({
    step_index: 10,
    source: 'MODEL',
    type: 'PLANNER_RESPONSE',
    created_at: '2026-12-21T11:04:01Z',
    content: '[Outline](sidecar://outline-sidebar/outline_pane/)'
  })
].join('\n');
const slashNodes = buildNodesFromMessages(parseAntigravityTranscript(slashFilterTranscript, []), []);
assert.equal(slashNodes.length, 3, 'Bare /outline summon turns are filtered out while subcommands remain');
assert.deepEqual(slashNodes.map((n) => n.title), ['Fix auth bug', 'Add tests', '/outline export']);
assert(slashNodes[0].conclusion.includes('Fixed token refresh in auth.mjs'), 'Previous turn conclusion not overwritten by bare /outline reply');
assert(slashNodes[0].replyPreview.includes('Fixed token refresh in auth.mjs'), 'Previous turn replyPreview not overwritten by bare /outline reply');
assert(!slashNodes.some((n) => /^\/(?:outline-sidebar:)?outline(?:\s+open)?$/i.test(n.title)), 'Zero bare /outline titles remain');

const slashWithEvidence = [
  JSON.stringify({
    step_index: 0,
    source: 'USER_EXPLICIT',
    type: 'USER_INPUT',
    created_at: '2026-12-21T11:05:00Z',
    content: '<USER_REQUEST>/outline</USER_REQUEST>'
  }),
  JSON.stringify({
    step_index: 1,
    source: 'MODEL',
    type: 'PLANNER_RESPONSE',
    created_at: '2026-12-21T11:05:05Z',
    content: 'Updated file.',
    tool_calls: [{ name: 'edit_file', args: { Path: '"notes.md"' } }]
  }),
  JSON.stringify({ type: 'GENERIC', status: 'DONE', content: 'Made 1 replacement' })
].join('\n');
const slashEvNodes = buildNodesFromMessages(parseAntigravityTranscript(slashWithEvidence, []), []);
assert.equal(slashEvNodes.length, 1, 'Bare /outline turn with real file/command evidence is retained');
const whiteboardNodes = transcript => buildNodesFromMessages(parseAntigravityTranscript(transcript, []), []);
for (const command of ['/whiteboard', '/whiteboard open', '/whiteboard single', '/whiteboard split', '/whiteboard global', '/whiteboard outline', '/outline-sidebar:whiteboard']) {
  const transcript = slashFilterTranscript.replaceAll('>/outline<', '>' + command + '<');
  assert.deepEqual(whiteboardNodes(transcript).map(n => n.title), slashNodes.map(n => n.title), command);
}
for (const command of ['/whiteboard text', '/whiteboard export', '/whiteboard regroup', '/whiteboard clear', '/whiteboard split and explain']) {
  assert.equal(whiteboardNodes(slashFilterTranscript.replace('/outline export', command))[2].title, command);
}
assert.equal(whiteboardNodes(slashWithEvidence.replace('/outline', '/whiteboard')).length, 1);
assert.equal(buildNodesFromMessages([{ role: 'user', content: '/whiteboard' }]).length, 0, 'Bare /whiteboard open turns are skipped across hosts');

// Refine with rewritten titles + sourceTurns on conv-agy-ev (which has touchedFiles, commands, verifiedByCommand, subagent)
const pinBeforeRef = sidecarMod.handleOutlineAction({
  action: 'mark',
  conversationId: 'conv-agy-ev',
  id: 't2',
  pinned: true,
  importance: 3
});
assert.equal(pinBeforeRef.status, 200);
const srcRef = sidecarMod.handleOutlineAction({
  action: 'refine_apply',
  conversationId: 'conv-agy-ev',
  topics: [
    {
      title: '鉴权守卫分组',
      children: [
        {
          title: '彻底改写后的第1轮标题',
          sourceTurns: [1],
          conclusion: 'Guard done.'
        },
        {
          title: '彻底改写后的第2轮标题',
          sourceTurns: [2],
          conclusion: 'Edge check done.'
        }
      ]
    }
  ]
});
assert.equal(srcRef.status, 200);
assert.equal(srcRef.body.value.nodes[0].isTopicGroup, true, 'Synthetic root marked isTopicGroup');
assert.equal(srcRef.body.value.nodes[1].turn, 1, 'Child keeps real turn 1');
assert.deepEqual(srcRef.body.value.nodes[1].touchedFiles, ['/ws/src/guard.js'], 'sourceTurns preserves touchedFiles despite title rewrite');
assert.equal(srcRef.body.value.nodes[1].verifiedByCommand, true, 'sourceTurns preserves verifiedByCommand despite title rewrite');
assert(srcRef.body.value.nodes[1].userPreview, 'sourceTurns preserves userPreview');
assert.equal(srcRef.body.value.nodes[1].pinned, true, 'sourceTurns preserves pinned');
assert.equal(srcRef.body.value.nodes[1].importance, 3, 'sourceTurns preserves importance');
const evBranchAfterSrcRef = srcRef.body.value.nodes.find((n) => n.kind === 'subagent');
assert(evBranchAfterSrcRef, 'Subagent branch preserved after sourceTurns refine');
assert.equal(evBranchAfterSrcRef.parentId, srcRef.body.value.nodes[1].id, 'Subagent branch attaches to exact launching refined turn via sourceTurns');
const mdCheck = toMarkdown(srcRef.body.value, 'all');
assert(mdCheck.includes('- **鉴权守卫分组**') && !mdCheck.includes('[#01]'), 'toMarkdown omits [#N] on topic groups and does not zero-pad');
assert(mdCheck.includes('[#1]'), 'toMarkdown uses unpadded [#1]');

// Re-refining an already-refined session via mock agy (with sessionTitle + sourceTurns)
const mockAgyBin = path.join(tmpAgyStore, 'mock-agy.mjs');
fs.writeFileSync(
  mockAgyBin,
  `#!/usr/bin/env node
if (process.env.MOCK_AGY_FAIL === '1') { process.stderr.write('mock boom'); process.exit(1); }
process.stdout.write(JSON.stringify({
  status: 'SUCCESS',
  response: JSON.stringify({
    sessionTitle: 'Swarm 审查会话',
    topics: [{ title: 'Swarm 审查任务', children: [{ title: '重写后的审查轮次', sourceTurns: [1], conclusion: 'Main answer stays intact.' }] }]
  })
}));
`,
  'utf8'
);
if (process.platform !== 'win32') fs.chmodSync(mockAgyBin, 0o755);
process.env.OUTLINE_SIDEBAR_AGY_BIN = mockAgyBin;
process.env.MOCK_AGY_FAIL = '1';
const refFail = await sidecarMod.handleOutlineAction({ action: 'refine', conversationId: swarmCoordId });
assert.equal(refFail.status, 500, 'Failed silent refine returns 500');
assert.equal(sidecarMod.handleOutlineGet({ conversationId: swarmCoordId }).body.value.nodes.length, 3, 'Failed refine keeps all nodes & branches');
delete process.env.MOCK_AGY_FAIL;
const refOk = await sidecarMod.handleOutlineAction({ action: 'refine', conversationId: swarmCoordId });
assert.equal(refOk.status, 200, 'Silent refine succeeds');
assert.equal(refOk.body.value.refined, true);
assert.equal(refOk.body.value.title, 'Swarm 审查会话', 'Silent refine updates sessionTitle');
assert(refOk.body.value.nodes.some((n) => n.kind === 'swarm' && n.title === 'reviewer'), 'Silent refine preserves Swarm branches');
const swMdZh = toMarkdown(refOk.body.value, 'all', 'zh');
const swMdEn = toMarkdown(refOk.body.value, 'all', 'en');
assert(swMdZh.includes('[协作]') && !swMdZh.includes('(Outline)'), 'toMarkdown zh uses pure Chinese [协作] tag without bilingual header');
assert(swMdEn.includes('[swarm]') && !swMdEn.includes('会话目录'), 'toMarkdown en uses pure English [swarm] tag without Chinese header');
// Re-refine must not nest previous topic header as a turn
const refTwice = await sidecarMod.handleOutlineAction({ action: 'refine', conversationId: swarmCoordId });
assert.equal(refTwice.status, 200);
assert.equal(refTwice.body.value.stats.totalTurns, 1, 'Re-refining does not inflate real turn count');
assert.equal(refTwice.body.value.nodes.filter((n) => n.isTopicGroup).length, 1, 'Re-refining produces clean single topic group');
delete process.env.OUTLINE_SIDEBAR_AGY_BIN;

// Explicit clear suppresses re-hydration until transcript changes
const evCleared = sidecarMod.handleOutlineAction({ action: 'clear', conversationId: 'conv-agy-ev' });
assert.equal(evCleared.body.value.nodes.length, 0);
const evAfterClearSync = sidecarMod.handleOutlineGet({ conversationId: 'conv-agy-ev', sync: '1' });
assert.equal(evAfterClearSync.body.value.nodes.length, 0, 'Explicit clear suppresses auto re-hydration on unchanged transcript');

// Edit file -> stale -> run suite -> cleared!
runAgyHook({
  hookEventName: 'PostToolUse',
  conversationId: 'conv-agy-1',
  cwd: '/workspace/app',
  workspacePaths: ['/workspace/app'],
  toolCall: { id: 'tc3', name: 'edit_file', args: { Path: '/workspace/app/src/pkce.ts' } },
  error: ''
});

const agyStoreMod = await importRel('agy/agy-store.mjs');
process.env.OUTLINE_SIDEBAR_DATA_DIR = tmpAgyStore;
assert.equal(agyStoreMod.loadSession('conv-agy-1').nodes[0].isStale, true);

runAgyHook({
  hookEventName: 'PostToolUse',
  conversationId: 'conv-agy-1',
  cwd: '/workspace/app',
  workspacePaths: ['/workspace/app'],
  toolCall: { id: 'tc4', name: 'run_command', args: { CommandLine: 'npx vitest run' } },
  error: ''
});
assert.equal(agyStoreMod.loadSession('conv-agy-1').nodes[0].isStale, false, 'Separate-turn test pass clears stale');

// Test MAX_DEPTH = 2 clamping
agyStoreMod.recordTurnNode({ conversationId: 'conv-agy-1', title: 'L1 child', parentId: 't1' });
agyStoreMod.recordTurnNode({ conversationId: 'conv-agy-1', title: 'L2 subproblem', parentId: 't2' });
const p4 = agyStoreMod.recordTurnNode({ conversationId: 'conv-agy-1', title: 'L3 clamped', parentId: 't3' });
assert.equal(p4.nodes.find((n) => n.id === 't4').parentId, 't2');

// Test AGY refined session updates tail node in-place at same turn count while preserving pinned
writeBrainTranscript('conv-agy-tail', [
  { step_index: 0, source: 'USER_EXPLICIT', type: 'USER_INPUT', content: '<USER_REQUEST>Start agy live task</USER_REQUEST>' },
  { step_index: 1, source: 'MODEL', type: 'PLANNER_RESPONSE', content: 'Analyzing...' }
]);
const agyTailBf = sidecarMod.handleOutlineAction({ action: 'backfill', conversationId: 'conv-agy-tail' });
assert.equal(agyTailBf.status, 200);
sidecarMod.handleOutlineAction({ action: 'mark', conversationId: 'conv-agy-tail', id: 't1', pinned: true });
const agyTailRef = sidecarMod.handleOutlineAction({
  action: 'refine_apply',
  conversationId: 'conv-agy-tail',
  topics: [{ title: 'Live AGY Group', children: [{ title: 'Start agy live task', sourceTurns: [1], status: 'DOING', conclusion: '' }] }]
});
assert.equal(agyTailRef.status, 200);
assert.equal(agyTailRef.body.value.nodes.find((n) => !n.isTopicGroup).pinned, true);
writeBrainTranscript('conv-agy-tail', [
  { step_index: 0, source: 'USER_EXPLICIT', type: 'USER_INPUT', content: '<USER_REQUEST>Start agy live task</USER_REQUEST>' },
  { step_index: 1, source: 'MODEL', type: 'PLANNER_RESPONSE', content: 'AGY live task finished cleanly.' }
]);
const agyTailSynced = sidecarMod.handleOutlineGet({ conversationId: 'conv-agy-tail', sync: '1' });
const agyTailAfter = agyTailSynced.body.value.nodes.find((n) => !n.isTopicGroup);
assert.equal(agyTailAfter.conclusion, 'AGY live task finished cleanly.', 'AGY refined session updates blank tail conclusion in-place');
assert.equal(agyTailAfter.pinned, true, 'AGY live tail update preserves pinned flag');

{
  const prefix = 'antigravity-multi-conversation-layout-v3-';
  const store = path.join(tmpAgyStore, 'app_storage.json');
  process.env.OUTLINE_AGY_APP_STORAGE = store;
  const [a, b, c, outside] = [1, 2, 3, 4].map(n => `00000000-0000-4000-8000-00000000000${n}`);
  for (const id of [a, b, c, outside]) {
    writeBrainTranscript(id, [
      { step_index: 0, source: 'USER_EXPLICIT', type: 'USER_INPUT', content: `<USER_REQUEST>Investigate pane ${id}</USER_REQUEST>` },
      { step_index: 1, source: 'MODEL', type: 'PLANNER_RESPONSE', content: 'Pane result' }
    ]);
  }
  const storage = {};
  const pane = cascadeId => ({ type: 'pane', cascadeId, id: 'pane-' + cascadeId });
  function layout(ids, focus, index = [ids]) {
    storage[prefix + 'index'] = JSON.stringify(index);
    storage[prefix + [...ids].sort().join('+')] = JSON.stringify({
      focusedPaneId: 'pane-' + focus,
      rootNode: { type: 'split', children: [pane(ids[0]), { type: 'split', children: ids.slice(1).map(pane) }] }
    });
    fs.writeFileSync(store, JSON.stringify(storage));
  }
  const query = { conversationId: a, scope: 'split', forceSync: true };
  const get = (q = query) => sidecarMod.handleGlobalOutlineGet(q);
  const sources = value => value.board.blocks.map(block => block.sourceSessionId);
  layout([outside, a], a);
  layout([b, a], b);
  assert.equal(sidecarMod.handleOutlineGet({ conversationId: a, checkSplit: '1' }).body.splitAvailable, true);
  const first = get({ ...query, scope: 'workspace', preferSplit: '1' }).body.value;
  assert.deepEqual(sources(first), [b, a]);
  assert.equal(first.board.activeBlockId, 'gblk:' + b);
  assert.equal(first.markdown.includes(outside), false);
  const core = await importRel('lib/global-board-core.mjs');
  const splitVm = core.buildGlobalBoardViewModel([a, outside, b].map(id => ({
    id, workspace: '/' + id, updatedAt: 1,
    nodes: [{ id: 't1', turn: 1, title: 'Investigate the pane', status: 'DONE' }]
  })), {
    scope: 'split', sessionIds: [b, a, b], currentWorkspaceRoot: '/' + a,
    synthesis: { sources: [[b, 1], [a, 1]], summary: 'other scope' }
  });
  assert.deepEqual(sources({ board: splitVm }), [b, a]);
  assert.equal(splitVm.scopeKey, first.board.scopeKey, 'Duplicate pane IDs must not change the split scope key');
  assert.equal(splitVm.summary, '');
  assert.deepEqual(core.buildGlobalSynthesisInput(splitVm).sessions.map(s => s.sessionId).sort(), [a, b]);
  assert.equal(fs.existsSync(path.join(tmpAgyStore, 'sessions', outside + '.json')), false);
  assert.equal(get({ ...query, sinceSig: first.globalSig }).body.unchanged, true);
  assert.equal(get({ scope: 'split' }).status, 400);
  assert.equal(get({ ...query, conversationId: outside }).status, 400);
  assert.equal(sidecarMod.handleOutlineGet({ conversationId: outside, checkSplit: '1' }).body.splitAvailable, false, 'An unrelated split must not redirect /whiteboard');
  const sidebar = { surface: 'sidebar-board', scope: 'all', preferSplit: '1', forceSync: true };
  assert.deepEqual(sources(get(sidebar).body.value), [b, a]);
  layout([b, a], a);
  const focused = get({ ...query, sinceSig: first.globalSig }).body.value;
  assert.equal(focused.board.activeBlockId, 'gblk:' + a);
  assert.equal(focused.board.scopeKey, first.board.scopeKey);
  layout([a, b], a);
  const moved = get({ ...query, sinceSig: focused.globalSig }).body.value;
  assert.deepEqual(sources(moved), [a, b]);
  assert.equal(moved.board.scopeKey, first.board.scopeKey);
  layout([b, a, c, '_new'], a);
  assert.deepEqual(sources(get().body.value), [b, a, c]);
  const pending = '00000000-0000-4000-8000-000000000005';
  layout([a, pending, '_new', b], pending);
  const added = get({ ...query, sinceSig: moved.globalSig }).body.value;
  assert.deepEqual(added.board.splitMemberIds, [a, pending, b], 'Keep real panes before the first content turn');
  assert.deepEqual(sources(added), [a, b], 'Do not invent cards for a pending pane');
  assert.deepEqual(core.buildGlobalSynthesisInput(added.board).sessions.map(s => s.sessionId).sort(), [a, b]);
  layout([pending, a], a);
  const removed = get({ ...query, sinceSig: added.globalSig }).body.value;
  assert.deepEqual(removed.board.splitMemberIds, [pending, a]);
  assert.deepEqual(sources(removed), [a]);
  writeBrainTranscript(pending, [
    { step_index: 0, source: 'USER_EXPLICIT', type: 'USER_INPUT', content: '<USER_REQUEST>Investigate new pane</USER_REQUEST>' }
  ]);
  assert.deepEqual(sources(get({ ...query, sinceSig: removed.globalSig }).body.value), [pending, a]);
  layout([c, a], c);
  const replaced = get({ ...query, sinceSig: first.globalSig }).body.value;
  assert.deepEqual(sources(replaced), [c, a]);
  assert.notEqual(replaced.board.scopeKey, first.board.scopeKey);
  assert.equal((await sidecarMod.handleGlobalAction({ ...query, action: 'synthesize', scopeKey: first.board.scopeKey })).status, 409);
  layout([a, c], a, [[a, c], [b, outside]]);
  assert.deepEqual(sources(get().body.value), [a, c]);
  assert.equal(get({ ...sidebar, scope: 'split' }).status, 400);
  assert.equal(get(sidebar).body.splitUnavailable, true);
  layout([a, c], a, [[a, c], [b, a]]);
  assert.equal(get().status, 400);
  for (const ids of [[a, a], [a, '../invalid'], [a, '_new'], [a]]) {
    layout(ids, a);
    assert.equal(get().status, 400);
  }
  layout([a, c], a, []);
  assert.equal(get().status, 400, 'Closed split cannot use retained layouts');
  fs.writeFileSync(store, '{');
  assert.equal(get().status, 400);
  delete process.env.OUTLINE_AGY_APP_STORAGE;
}

fs.rmSync(tmpAgyStore, { recursive: true, force: true });
fs.rmSync(tmpAgyBrain, { recursive: true, force: true });

// ============================================================================
// PART C: Verify DeepSeek Harness (dsh) Edition (v1.18.0)
// ============================================================================
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
assert.equal(pkg.name, 'dsh-plugin-outline-sidebar');
assert.equal(pkg.version, '1.18.0');
assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml');

const tmpDshStore = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-outline-verify-'));
process.env.DSH_OUTLINE_DATA_DIR = tmpDshStore;

const hostMod = await importRel('dsh/dsh-host.mjs');
assert.deepEqual(hostMod.inject, ['tools']);

const listeners = new Map();
const registeredTools = new Map();
const registeredCommands = new Map();
const registeredRoutes = [];
const llmCalls = [];
let mockLlmMode = 'error';

const mockMessages = [
  {
    role: 'user',
    source: { kind: 'user' },
    content: [{ type: 'text', text: '修复色块点击和更多按钮位置？' }]
  },
  {
    role: 'user',
    source: { kind: 'agent-instructions' },
    content: [{ type: 'text', text: '<system-reminder>Workspace rules</system-reminder>' }]
  },
  {
    role: 'user',
    source: { kind: 'agent-deck-memory' },
    content: [{ type: 'text', text: '常驻个人画像与偏好（[记忆] 自动注入）：...' }]
  },
  {
    role: 'assistant',
    source: { kind: 'model' },
    content: [
      { type: 'text', text: '我先查看代码。' },
      { type: 'tool-call', id: 'tc-w1', name: 'write', arguments: JSON.stringify({ file_path: '/ws/client.js' }) },
      { type: 'tool-call', id: 'tc-b1', name: 'bash', arguments: JSON.stringify({ command: 'npm test' }) },
      { type: 'tool-call', id: 'tc-s1', name: 'subagent', arguments: JSON.stringify({ name: 'ui-auditor', description: 'Audit UI layout', prompt: 'Check inline actionbar' }) }
    ]
  },
  {
    role: 'tool',
    toolCallId: 'tc-w1',
    isError: false,
    content: [{ type: 'text', text: 'ok' }]
  },
  {
    role: 'tool',
    toolCallId: 'tc-b1',
    isError: false,
    content: [{ type: 'text', text: 'PASS' }]
  },
  {
    role: 'tool',
    toolCallId: 'tc-s1',
    isError: false,
    content: [{ type: 'text', text: 'started subagent ui-auditor' }]
  },
  {
    role: 'assistant',
    source: { kind: 'model' },
    content: [
      {
        type: 'text',
        text: '## 改了什么\n\n已将更多按钮改到当前行下方，色块点击仅切换对应条目。\n\n```js\nconst ignore = 1;\n```\n\n需要顺便升版本吗？'
      }
    ]
  },
  {
    role: 'user',
    source: { kind: 'time-context' },
    content: [{ type: 'text', text: 'Time sampled while preparing turn 2' }]
  },
  {
    role: 'user',
    source: { kind: 'user' },
    content: [{ type: 'text', text: '好，升到 1.7.0' }]
  },
  {
    role: 'assistant',
    source: { kind: 'model' },
    content: [
      { type: 'tool-call', id: 'tc-e2', name: 'edit', arguments: JSON.stringify({ file_path: '/ws/client.js' }) },
      { type: 'text', text: '已升级至 1.7.0 并完成验证。' }
    ]
  },
  {
    role: 'tool',
    toolCallId: 'tc-e2',
    isError: false,
    content: [{ type: 'text', text: 'edited' }]
  }
];
let mockDshSeq = 12;
let mockDshMessages = [...mockMessages];
let mockDescendants = [
  { id: 'child-auditor-1', kind: 'child', label: 'ui-auditor', activity: 'running', mode: 'continuable', agentModel: 'deepseek-flash' }
];
let mockAgentTeam = {
  enabled: true,
  tasks: [
    {
      id: 'task-1',
      revision: 1,
      subject: '重构认证模块',
      description: '迁移到 PKCE 流程',
      status: 'in_progress',
      ownerId: 'teammate-1',
      ownerName: 'auth-dev',
      ready: true,
      blockedBy: [],
      writeScopes: ['src/auth.ts']
    },
    {
      id: 'task-2',
      revision: 1,
      subject: '补全集成测试',
      description: '等待认证模块完成',
      status: 'pending',
      ready: false,
      blockedBy: ['task-1'],
      writeScopes: ['test/auth.test.ts']
    }
  ]
};

const mockCtx = {
  on(event, fn) {
    if (!listeners.has(event)) listeners.set(event, []);
    listeners.get(event).push(fn);
    return () => {};
  },
  emit(event, ...args) {
    for (const fn of listeners.get(event) || []) fn(...args);
  },
  effect(fn) {
    fn();
  },
  tools: {
    register(tool) {
      registeredTools.set(tool.name, tool);
      return () => registeredTools.delete(tool.name);
    }
  },
  commands: {
    register(cmd) {
      registeredCommands.set(cmd.name, cmd);
      return () => registeredCommands.delete(cmd.name);
    }
  },
  webServer: {
    register(route) {
      registeredRoutes.push(route);
      return () => {};
    }
  },
  sessions: {
    get(sid) {
      if (sid === 'child-auditor-1') {
        return {
          id: sid,
          header: { parentSession: 'sess-dsh-bc', cwd: '/ws', origin: 'subagent', label: 'ui-auditor' },
          requestContext: () => ({ provider: 'deepseek-official', model: 'deepseek-flash' }),
          deriveMessages: () => [
            { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: 'Check inline actionbar' }] },
            { role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text: 'Actionbar looks clean.' }] }
          ]
        };
      }
      if (sid === 'sess-dsh-empty') {
        return {
          id: sid,
          header: { cwd: '/ws' },
          seq: 1,
          deriveMessages: () => []
        };
      }
      if (sid === 'sess-dsh-team') {
        return {
          id: sid,
          header: { cwd: '/ws' },
          seq: 2,
          deriveMessages: () => [
            { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '启动团队协作重构' }] },
            { role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text: '已创建共享任务板。' }] }
          ],
          snapshotEvents: () => []
        };
      }
      if (sid !== 'sess-dsh-bc' && sid !== 'sess-dsh-tail-update') return undefined;
      return {
        id: sid,
        header: { cwd: '/ws' },
        get seq() { return mockDshSeq; },
        requestContext: () => ({ provider: 'deepseek-official', model: 'deepseek-v4-pro' }),
        deriveMessages: () => mockDshMessages,
        snapshotEvents: () => []
      };
    }
  },
  subagents: {
    async listDescendants(rootId) {
      return rootId === 'sess-dsh-bc' ? mockDescendants : [];
    }
  },
  workingDirectory: {
    get(sess) {
      return (sess && sess.header && sess.header.cwd) || '/ws';
    }
  },
  sessionProjections: {
    snapshot(sess, keys) {
      if (sess && sess.id === 'sess-dsh-team' && (!keys || keys.includes('agentTeam'))) {
        return { values: { agentTeam: mockAgentTeam } };
      }
      return { values: {} };
    }
  },
  get(key) {
    if (key === 'sessions') return mockCtx.sessions;
    if (key === 'subagents') return mockCtx.subagents;
    if (key === 'workingDirectory') return mockCtx.workingDirectory;
    if (key === 'sessionProjections') return mockCtx.sessionProjections;
    if (key === 'llm') return mockCtx.llm;
    return undefined;
  },
  llm: {
    async prepareCall(cfg) {
      return {
        config: cfg,
        async *stream(opts) {
          llmCalls.push(opts);
          if (mockLlmMode === 'error') {
            yield {
              type: 'finish',
              reason: { kind: 'error', failure: { message: 'Insufficient Balance', code: 'QUOTA' } }
            };
            return;
          }
          yield {
            type: 'text-delta',
            index: 0,
            text: JSON.stringify({
              sessionTitle: 'Outline 改进会话',
              topics: [
                {
                  title: 'Outline Sidebar 改进',
                  children: [
                    {
                      title: '彻底改写后的色块修复',
                      sourceTurns: [1],
                      question: '修复色块点击和更多按钮位置？',
                      conclusion: '改为行内动作条并实现单条色块切换。',
                      openItems: ['需要顺便升版本吗？']
                    },
                    {
                      title: '升级版本至 1.7.0',
                      sourceTurns: [2],
                      conclusion: '已完成验证。'
                    }
                  ]
                }
              ]
            })
          };
          yield { type: 'finish', reason: { kind: 'stop' } };
        }
      };
    }
  },
  inject(_deps, cb) {
    cb(mockCtx);
  }
};

hostMod.apply(mockCtx);
await new Promise((r) => setTimeout(r, 40));

for (const toolName of ['outline_record_turn', 'outline_get', 'outline_export', 'outline_regroup', 'outline_refine_apply', 'outline_clear']) {
  assert(registeredTools.has(toolName), `DSH tool registered: ${toolName}`);
}
// DSH 0.3.0-rc.3 schema invariant: every object schema inside parameters must declare additionalProperties explicitly
for (const [tName, toolSpec] of registeredTools.entries()) {
  const checkDshSchema = (schema, loc) => {
    if (!schema || typeof schema !== 'object') return;
    if (schema.type === 'object' && typeof schema.additionalProperties !== 'boolean') {
      throw new Error(`DSH schema invariant violated at ${loc}: additionalProperties must be boolean`);
    }
    if (schema.items) checkDshSchema(schema.items, `${loc}.items`);
    if (schema.properties) {
      for (const [pk, pv] of Object.entries(schema.properties)) {
        checkDshSchema(pv, `${loc}.properties.${pk}`);
      }
    }
  };
  for (const [pk, pv] of Object.entries(toolSpec.parameters || {})) {
    checkDshSchema(pv, `tool:${tName}.parameters.${pk}`);
  }
}
assert(registeredCommands.has('outline'), 'DSH /outline command registered');
assert.equal(registeredRoutes.length, 1, 'DSH webServer route registered');
{
  const broken = new EventEmitter();
  let brokenWrites = 0;
  broken.writeHead = (code) => assert.equal(code, 200);
  broken.write = () => {
    brokenWrites += 1;
    if (brokenWrites > 1) throw new Error('EPIPE');
  };
  const ended = new EventEmitter();
  let endedWrites = 0;
  ended.writeHead = (code) => assert.equal(code, 200);
  ended.write = () => {
    endedWrites += 1;
    ended.writableEnded = true;
  };
  const receiver = new EventEmitter();
  const writes = [];
  receiver.writeHead = (code) => assert.equal(code, 200);
  receiver.write = (line) => writes.push(line);
  await registeredRoutes[0].handler({ method: 'GET', url: '/api/dsh-outline-sidebar/commands?sessionId=local' }, broken);
  await registeredRoutes[0].handler({ method: 'GET', url: '/api/dsh-outline-sidebar/commands?sessionId=local' }, ended);
  await registeredRoutes[0].handler({ method: 'GET', url: '/api/dsh-outline-sidebar/commands?sessionId=local' }, receiver);
  const wake = (sessionId) => registeredCommands.get('outline').handler({ agent: { sessionId }, rawInput: 'global' });
  wake('other');
  wake('local');
  wake('local');
  receiver.emit('close');
  wake('local');
  assert.equal(brokenWrites, 2, 'Broken SSE client is pruned after first write error');
  assert.equal(endedWrites, 1, 'Ended SSE client is pruned before write');
  assert.deepEqual(writes, [': connected\n\n', 'data: global\n\n', 'data: global\n\n']);
}

mockCtx.emit('session/created', { id: 'sess-dsh-1' });
mockCtx.emit(
  'tools/result',
  { sessionId: 'sess-dsh-1', name: 'write', arguments: JSON.stringify({ file_path: 'src/auth.ts' }) },
  { content: [{ type: 'text', text: 'ok' }] }
);
mockCtx.emit(
  'tools/result',
  { sessionId: 'sess-dsh-1', name: 'bash', arguments: JSON.stringify({ command: 'pnpm test' }) },
  { content: [{ type: 'text', text: 'PASS' }] }
);
await registeredTools.get('outline_record_turn').execute(
  { title: '重构鉴权逻辑', conclusion: '单测全部通过' },
  { sessionId: 'sess-dsh-1' }
);
mockCtx.emit(
  'tools/result',
  { sessionId: 'sess-dsh-1', name: 'edit', arguments: JSON.stringify({ file_path: 'src/auth.ts' }) },
  { content: [{ type: 'text', text: 'edited' }] }
);

async function callDshRoute(method, urlStr, bodyObj = null) {
  const req = new EventEmitter();
  req.method = method;
  req.url = urlStr;
  let status = 200;
  let respBody = '';
  const res = { writeHead(s) { status = s; }, end(b) { respBody = b; } };
  const p = registeredRoutes[0].handler(req, res);
  if (bodyObj !== null) {
    req.emit('data', Buffer.from(JSON.stringify(bodyObj), 'utf8'));
  }
  req.emit('end');
  await p;
  return { status, json: JSON.parse(respBody) };
}

const dshR1 = await callDshRoute('GET', '/api/dsh-outline-sidebar/outline?sessionId=sess-dsh-1');
assert.equal(dshR1.json.value.nodes[0].isStale, true);

mockCtx.emit(
  'tools/result',
  { sessionId: 'sess-dsh-1', name: 'bash', arguments: JSON.stringify({ command: 'pnpm test' }) },
  { content: [{ type: 'text', text: 'PASS' }] }
);
const dshR2 = await callDshRoute('GET', '/api/dsh-outline-sidebar/outline?sessionId=sess-dsh-1');
assert.equal(dshR2.json.value.nodes[0].isStale, false);
const emptySession = await callDshRoute('GET', '/api/dsh-outline-sidebar/outline?sessionId=sess-dsh-2');
assert.equal(emptySession.json.value.sessionId, 'sess-dsh-2');
assert.deepEqual(emptySession.json.value.nodes, []);
assert.equal((await callDshRoute('GET', '/api/dsh-outline-sidebar/outline')).status, 400);
assert.equal((await callDshRoute('POST', '/api/dsh-outline-sidebar/action', { action: 'seen', sessionId: 'sess-dsh-bc' })).status, 200);
for (const act of ['backfill', 'refine', 'mark', 'clear']) {
  assert.equal(
    (await callDshRoute('POST', '/api/dsh-outline-sidebar/action', { action: act, id: 't1' })).status,
    400,
    `DSH POST /action (${act}) without sessionId must return 400`
  );
}

// DSH empty-message backfill guard (does not wipe existing recorded nodes)
await registeredTools.get('outline_record_turn').execute(
  { title: '保留的手记节点', sessionId: 'sess-dsh-empty' },
  { sessionId: 'sess-dsh-empty' }
);
const dshEmptyBf = await callDshRoute('POST', '/api/dsh-outline-sidebar/action', {
  action: 'backfill',
  sessionId: 'sess-dsh-empty'
});
assert.equal(dshEmptyBf.status, 200);
assert.equal(dshEmptyBf.json.value.nodes.length, 1, 'DSH backfill must not wipe existing nodes on empty messages');

// DSH auto-sync via GET /outline?sync=1 + tool evidence + subagent branch + since
const dshNoSync = await callDshRoute('GET', '/api/dsh-outline-sidebar/outline?sessionId=sess-dsh-bc');
assert.equal(dshNoSync.json.value.nodes.length, 0, 'DSH GET without sync=1 stays read-only');

const dshSynced = await callDshRoute('GET', '/api/dsh-outline-sidebar/outline?sessionId=sess-dsh-bc&sync=1');
assert.equal(dshSynced.status, 200);
assert.equal(dshSynced.json.value.markdown, undefined, 'DSH GET sync=1 omits unused markdown');
assert.equal(dshSynced.json.value.workspace, '/ws');
const dshSyncTurns = dshSynced.json.value.nodes.filter((n) => n.kind === 'turn');
const dshSyncBranches = dshSynced.json.value.nodes.filter((n) => n.kind === 'subagent');
assert.equal(dshSyncTurns.length, 2, 'DSH sync=1 extracts 2 real turns and excludes injected noise');
assert.equal(dshSyncTurns[0].title, '修复色块点击和更多按钮位置？');
assert.equal(dshSyncTurns[0].conclusion, '已将更多按钮改到当前行下方，色块点击仅切换对应条目。');
assert.deepEqual(dshSyncTurns[0].openItems, ['需要顺便升版本吗？']);
assert.deepEqual(dshSyncTurns[0].touchedFiles, ['client.js'], 'DSH sync=1 extracts write tool touchedFiles relative to cwd');
assert.equal(dshSyncTurns[0].verifiedByCommand, true, 'DSH sync=1 extracts passing npm test verification');
assert.equal(dshSyncTurns[0].isStale, true, 'Subsequent edit marks earlier verified turn stale');
assert.equal(dshSyncBranches.length, 1, 'DSH sync=1 attaches live subagent branch');
assert.equal(dshSyncBranches[0].parentId, dshSyncTurns[0].id);
assert.equal(dshSyncBranches[0].branchMeta.sessionId, 'child-auditor-1');
assert.equal(dshSyncBranches[0].branchMeta.model, 'Flash');
assert.equal(dshSyncBranches[0].branchMeta.status, 'running');
assert.equal(dshSyncBranches[0].status, 'DOING', 'Running DSH child session resolves to DOING');

const dshUnchanged = await callDshRoute(
  'GET',
  `/api/dsh-outline-sidebar/outline?sessionId=sess-dsh-bc&sync=1&since=${dshSynced.json.value.updatedAt}`
);
assert.equal(dshUnchanged.status, 200);
assert.equal(dshUnchanged.json.unchanged, true, 'DSH since=<updatedAt> returns unchanged: true');

// DSH B/C + mark + error preservation + lossless sourceTurns refine + re-refine + incremental append
const dshBf = await callDshRoute('POST', '/api/dsh-outline-sidebar/action', {
  action: 'backfill',
  sessionId: 'sess-dsh-bc'
});
assert.equal(dshBf.status, 200);
assert.equal(dshBf.json.value.nodes.filter((n) => n.kind === 'turn').length, 2, 'DSH B excludes injected non-user messages');

const dshMark = await callDshRoute('POST', '/api/dsh-outline-sidebar/action', {
  action: 'mark',
  sessionId: 'sess-dsh-bc',
  id: 't1',
  pinned: true,
  importance: 2,
  status: 'TOREVIEW'
});
assert.equal(dshMark.status, 200);
assert.equal(dshMark.json.value.nodes[0].pinned, true);
assert.equal(dshMark.json.value.nodes[0].importance, 2);
assert.equal(dshMark.json.value.nodes[0].status, 'TOREVIEW');
assert.equal(dshMark.json.value.nodes[0].isStatusManual, true);

const dshMarkMissingId = await callDshRoute('POST', '/api/dsh-outline-sidebar/action', {
  action: 'mark',
  sessionId: 'sess-dsh-bc',
  pinned: true
});
assert.equal(dshMarkMissingId.status, 400, 'DSH mark requires id');

mockLlmMode = 'error';
const dshRefErr = await callDshRoute('POST', '/api/dsh-outline-sidebar/action', {
  action: 'refine',
  sessionId: 'sess-dsh-bc'
});
assert.equal(dshRefErr.status, 500);
assert(dshRefErr.json.error.includes('Insufficient Balance'));
const dshAfterErr = await callDshRoute('GET', '/api/dsh-outline-sidebar/outline?sessionId=sess-dsh-bc');
assert.equal(dshAfterErr.json.value.nodes.length, 3, 'LLM error must not wipe existing nodes or branches');
assert.equal(dshAfterErr.json.value.refined, false);

mockLlmMode = 'ok';
const dshRefOk = await callDshRoute('POST', '/api/dsh-outline-sidebar/action', {
  action: 'refine',
  sessionId: 'sess-dsh-bc'
});
assert.equal(dshRefOk.status, 200);
assert.equal(dshRefOk.json.value.refined, true);
assert.equal(dshRefOk.json.value.title, 'Outline 改进会话', 'DSH refine updates sessionTitle');
assert.equal(dshRefOk.json.value.nodes[0].isTopicGroup, true);
assert.equal(dshRefOk.json.value.nodes[1].parentId, 't1');
assert.deepEqual(dshRefOk.json.value.nodes[1].touchedFiles, ['client.js'], 'DSH sourceTurns preserves touchedFiles despite title rewrite');
assert.equal(dshRefOk.json.value.nodes[1].verifiedByCommand, true, 'DSH sourceTurns preserves verifiedByCommand');
assert(dshRefOk.json.value.nodes[1].userPreview, 'DSH sourceTurns preserves userPreview');
assert.equal(dshRefOk.json.value.nodes[1].pinned, true, 'Refine preserves pinned flag');
assert.equal(dshRefOk.json.value.nodes[1].importance, 2, 'Refine preserves importance');
assert.equal(dshRefOk.json.value.nodes[1].status, 'TOREVIEW', 'DSH refine preserves manual status');
assert.equal(dshRefOk.json.value.nodes[1].isStatusManual, true);
assert.equal(dshRefOk.json.value.nodes[0].status, 'TOREVIEW', 'DSH topic group rolls up child status');
const dshBranchAfterRef = dshRefOk.json.value.nodes.find((n) => n.kind === 'subagent');
assert(dshBranchAfterRef, 'DSH refine preserves subagent branch');
assert.equal(dshBranchAfterRef.parentId, dshRefOk.json.value.nodes[1].id, 'Subagent attaches to refined launching turn via sourceTurns');

// Re-refine must not nest previous isTopicGroup header
const dshRefTwice = await callDshRoute('POST', '/api/dsh-outline-sidebar/action', {
  action: 'refine',
  sessionId: 'sess-dsh-bc'
});
assert.equal(dshRefTwice.status, 200);
assert.equal(dshRefTwice.json.value.stats.totalTurns, 2, 'Re-refining does not inflate turn count');
assert.equal(dshRefTwice.json.value.nodes.filter((n) => n.isTopicGroup).length, 1, 'Re-refining keeps single topic group');

// Incremental append after new user turn + verification pass clears staleness
mockDshSeq += 1;
mockDshMessages = [
  ...mockDshMessages,
  { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '重跑全量测试' }] },
  {
    role: 'assistant',
    source: { kind: 'model' },
    content: [
      { type: 'tool-call', id: 'tc-b3', name: 'bash', arguments: JSON.stringify({ command: 'npm run verify' }) },
      { type: 'text', text: '全量验证通过。' }
    ]
  },
  { role: 'tool', toolCallId: 'tc-b3', isError: false, content: [{ type: 'text', text: 'PASS' }] }
];
const dshAppended = await callDshRoute('GET', '/api/dsh-outline-sidebar/outline?sessionId=sess-dsh-bc&sync=1');
assert.equal(dshAppended.json.value.refined, true);
assert.equal(dshAppended.json.value.liveTurn.complete, false, 'DSH tool output is not a terminal response');
mockDshMessages.push({ role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text: 'All done' }] });
mockDshSeq += 1;
const completedDsh = await callDshRoute('GET', '/api/dsh-outline-sidebar/outline?sessionId=sess-dsh-bc&sync=1');
assert.deepEqual(completedDsh.json.value.liveTurn, { turn: 3, complete: true, pending: true });
{
  const origPrepareCall = mockCtx.llm.prepareCall;
  try {
    // 1. Non-turn event seq bump (e.g. delivery-accepted) during DSH auto-refine must NOT discard result.
    mockCtx.llm.prepareCall = async (cfg) => ({
      config: cfg,
      async *stream() {
        mockDshSeq += 1;
        yield { type: 'text-delta', index: 0, text: JSON.stringify({ topics: [{ title: '重跑全量测试', children: [{ title: '验证通过', sourceTurns: [3], status: 'DONE' }] }] }) };
        yield { type: 'finish', reason: { kind: 'stop' } };
      }
    });
    const autoOk = await callDshRoute('POST', '/api/dsh-outline-sidebar/action', {
      action: 'refine', sessionId: 'sess-dsh-bc', auto: { id: 'auto-seq-ok', after: 2, turn: 3 }
    });
    assert.equal(autoOk.status, 200, 'DSH auto-refine survives non-turn seq bump');
    assert.equal(autoOk.json.value.hasUnrefinedTurns, false);

    // 2. A real new user turn starting during DSH auto-refine must reject and preserve existing outline.
    mockDshSeq += 1;
    mockDshMessages.push(
      { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '补个边界测试' }] },
      { role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text: '边界测试已补。' }] }
    );
    const synced4 = await callDshRoute('GET', '/api/dsh-outline-sidebar/outline?sessionId=sess-dsh-bc&sync=1');
    assert.deepEqual(synced4.json.value.liveTurn, { turn: 4, complete: true, pending: true });
    const prevNodesJson = JSON.stringify(synced4.json.value.nodes);
    const savedMsgs = mockDshMessages.slice();
    mockCtx.llm.prepareCall = async (cfg) => ({
      config: cfg,
      async *stream() {
        mockDshMessages.push({ role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '打断当前精排' }] });
        yield { type: 'text-delta', index: 0, text: JSON.stringify({ topics: [{ title: '过期结果', children: [{ title: '不应写入', sourceTurns: [4], status: 'DONE' }] }] }) };
        yield { type: 'finish', reason: { kind: 'stop' } };
      }
    });
    const autoStale = await callDshRoute('POST', '/api/dsh-outline-sidebar/action', {
      action: 'refine', sessionId: 'sess-dsh-bc', auto: { id: 'auto-stale', after: 3, turn: 4 }
    });
    assert.equal(autoStale.status, 500, 'DSH auto-refine rejects when conversation advances mid-flight');
    assert(/Conversation changed/i.test(autoStale.json.error || ''));
    mockDshMessages = savedMsgs;
    const afterStale = await callDshRoute('GET', '/api/dsh-outline-sidebar/outline?sessionId=sess-dsh-bc');
    assert.equal(JSON.stringify(afterStale.json.value.nodes), prevNodesJson, 'Rejected auto-refine preserves outline');
    mockDshMessages.pop();
    mockDshMessages.pop();
    mockDshSeq += 1;
    await callDshRoute('GET', '/api/dsh-outline-sidebar/outline?sessionId=sess-dsh-bc&sync=1');
  } finally {
    mockCtx.llm.prepareCall = origPrepareCall;
  }
}
assert.equal(dshAppended.json.value.hasUnrefinedTurns, true);
assert.equal(dshAppended.json.value.nodes.filter((n) => n.kind === 'turn' && !n.isTopicGroup).length, 3);
assert.equal(dshAppended.json.value.nodes[1].isStale, false, 'Passing verification in appended turn clears staleness');

// POST /action refine_apply + outline_refine_apply empty guard
assert.equal(
  (await callDshRoute('POST', '/api/dsh-outline-sidebar/action', { action: 'refine_apply', sessionId: 'sess-dsh-bc', topics: [] })).status,
  400,
  'Empty refine_apply rejected'
);
const dshRefApply = await callDshRoute('POST', '/api/dsh-outline-sidebar/action', {
  action: 'refine_apply',
  sessionId: 'sess-dsh-bc',
  sessionTitle: 'Manual Applied Title',
  topics: [{ title: '主题一', children: [{ title: '轮次一', sourceTurns: [1], conclusion: 'c1' }] }]
});
assert.equal(dshRefApply.status, 200);
assert.equal(dshRefApply.json.value.title, 'Manual Applied Title');

const dshResetSt = await callDshRoute('POST', '/api/dsh-outline-sidebar/action', {
  action: 'mark',
  sessionId: 'sess-dsh-bc',
  id: 't2',
  status: ''
});
assert.equal(dshResetSt.status, 200);
assert.equal(dshResetSt.json.value.nodes[1].isStatusManual, false, 'DSH empty status clears manual override');
const lastLlmPromptText = llmCalls[llmCalls.length - 1].messages[0].content[0].text;
assert(!lastLlmPromptText.includes('<system-reminder>'), 'Refine prompt excludes system-reminder');
assert(!lastLlmPromptText.includes('常驻个人画像'), 'Refine prompt excludes injected memory');

const dshClr = await callDshRoute('POST', '/api/dsh-outline-sidebar/action', {
  action: 'clear',
  sessionId: 'sess-dsh-bc'
});
assert.equal(dshClr.status, 200);
assert.equal(dshClr.json.value.nodes.length, 0);
assert.equal(dshClr.json.value.refined, false);
const dshAfterClearSync = await callDshRoute('GET', '/api/dsh-outline-sidebar/outline?sessionId=sess-dsh-bc&sync=1');
assert.equal(dshAfterClearSync.json.value.nodes.length, 0, 'Explicit clear suppresses auto re-hydration on unchanged session');

// In-place tail update on refined DSH session (same turn count updates evidence/conclusion while preserving manual marks)
{
  const tailSid = 'sess-dsh-tail-update';
  const origSeq = mockDshSeq;
  const origMsgs = mockDshMessages;
  const origTeam = mockAgentTeam;
  mockAgentTeam = null;
  mockDshSeq = 50;
  mockDshMessages = [
    { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '整理模块结构' }] },
    { role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text: '正在检查。' }] }
  ];
  await callDshRoute('GET', `/api/dsh-outline-sidebar/outline?sessionId=${tailSid}&sync=1`);
  await callDshRoute('POST', '/api/dsh-outline-sidebar/action', {
    action: 'refine_apply',
    sessionId: tailSid,
    sessionTitle: '模块整理',
    topics: [{ title: '架构', children: [{ title: '整理模块', sourceTurns: [1], conclusion: '' }] }]
  });
  await callDshRoute('POST', '/api/dsh-outline-sidebar/action', {
    action: 'mark',
    sessionId: tailSid,
    id: 't2',
    pinned: true,
    importance: 3,
    status: 'DOING'
  });
  mockDshSeq = 51;
  mockDshMessages = [
    ...mockDshMessages,
    {
      role: 'assistant',
      source: { kind: 'model' },
      content: [
        { type: 'tool-call', id: 'tc-tail-w', name: 'write', arguments: JSON.stringify({ file_path: '/ws/lib/new.mjs' }) },
        { type: 'tool-call', id: 'tc-tail-b', name: 'bash', arguments: JSON.stringify({ command: 'npm run verify' }) },
        { type: 'text', text: '已完成模块拆分并通过验证。' }
      ]
    },
    { role: 'tool', toolCallId: 'tc-tail-w', isError: false, content: [{ type: 'text', text: 'ok' }] },
    { role: 'tool', toolCallId: 'tc-tail-b', isError: false, content: [{ type: 'text', text: 'PASS' }] }
  ];
  const afterTail = await callDshRoute('GET', `/api/dsh-outline-sidebar/outline?sessionId=${tailSid}&sync=1`);
  const tailNode = afterTail.json.value.nodes.find((n) => n.id === 't2');
  assert(tailNode, 'Tail node t2 remains after in-place update');
  assert.equal(afterTail.json.value.stats.totalTurns, 1, 'In-place tail update does not append duplicate turn');
  assert.equal(tailNode.conclusion, '已完成模块拆分并通过验证。', 'Blank conclusion fills in on tail update');
  assert.deepEqual(tailNode.touchedFiles, ['lib/new.mjs'], 'Tail update attaches new touchedFiles');
  assert.equal(tailNode.verifiedByCommand, true, 'Tail update attaches passing verification command');
  assert.equal(tailNode.pinned, true, 'Tail update preserves pinned flag');
  assert.equal(tailNode.importance, 3, 'Tail update preserves importance');
  assert.equal(tailNode.status, 'DOING', 'Tail update preserves manual status');
  assert.equal(tailNode.isStatusManual, true);
  mockDshSeq = origSeq;
  mockDshMessages = origMsgs;
  mockAgentTeam = origTeam;
}

// Host performance guards: read-only tools skip disk write, duplicate active/visible marks skip rewrite, LRU invalidates on external edit
const dshStoreMod = await importRel('dsh/dsh-store.mjs');
const noopSid = 'sess-dsh-noop-io';
const noopPath = path.join(tmpDshStore, 'sessions', `${noopSid}.json`);
mockCtx.emit(
  'tools/result',
  { sessionId: noopSid, name: 'read', arguments: JSON.stringify({ file_path: 'README.md' }) },
  { content: [{ type: 'text', text: 'contents' }] }
);
mockCtx.emit(
  'tools/result',
  { sessionId: noopSid, name: 'grep', arguments: JSON.stringify({ pattern: 'foo' }) },
  { content: [{ type: 'text', text: 'match' }] }
);
assert.equal(fs.existsSync(noopPath), false, 'Read/grep tool results must not touch disk');
const activeMapFile = path.join(tmpDshStore, 'active-sessions.json');
dshStoreMod.markActiveSession('sess-dsh-lru');
dshStoreMod.markVisibleSession('sess-dsh-lru');
const activeMtimeBefore = fs.statSync(activeMapFile).mtimeMs;
dshStoreMod.markActiveSession('sess-dsh-lru');
dshStoreMod.markVisibleSession('sess-dsh-lru');
assert.equal(fs.statSync(activeMapFile).mtimeMs, activeMtimeBefore, 'Duplicate markActive/Visible skips rewrite');
dshStoreMod.recordTurnNode({ sessionId: 'sess-dsh-lru', title: 'LRU 初始标题' });
const lruPath = path.join(tmpDshStore, 'sessions', 'sess-dsh-lru.json');
const lruRaw = JSON.parse(fs.readFileSync(lruPath, 'utf8'));
lruRaw.title = '外部改写标题';
fs.writeFileSync(lruPath, JSON.stringify(lruRaw, null, 2), 'utf8');
assert.equal(dshStoreMod.loadSession('sess-dsh-lru').title, '外部改写标题', 'DSH session LRU cache invalidates on external file write');

// Feature #7: Agent Team shared tasks mapped to kind: 'swarm' branch nodes
const teamSync1 = await callDshRoute('GET', '/api/dsh-outline-sidebar/outline?sessionId=sess-dsh-team&sync=1');
assert.equal(teamSync1.status, 200);
const teamBranches1 = teamSync1.json.value.nodes.filter((n) => n.kind === 'swarm');
assert.equal(teamBranches1.length, 2, 'Agent Team tasks attach as swarm branch nodes');
assert.equal(teamBranches1[0].branchMeta.taskId, 'task-1');
assert.equal(teamBranches1[0].status, 'DOING');
assert.deepEqual(teamBranches1[0].touchedFiles, ['src/auth.ts']);
assert.equal(teamBranches1[1].branchMeta.taskId, 'task-2');
assert.equal(teamBranches1[1].status, 'PAUSED');
assert.equal(teamBranches1[1].branchMeta.blocked, true);
mockAgentTeam = {
  enabled: true,
  tasks: [{ ...mockAgentTeam.tasks[0], revision: 2, status: 'completed' }]
};
const teamSync2 = await callDshRoute('GET', '/api/dsh-outline-sidebar/outline?sessionId=sess-dsh-team&sync=1');
const teamBranches2 = teamSync2.json.value.nodes.filter((n) => n.kind === 'swarm');
assert.equal(teamBranches2.length, 1);
assert.equal(teamBranches2[0].status, 'DONE', 'Completed Agent Team task transitions to DONE');

// Browser ModuleLoader test
const clientCode = fs.readFileSync(path.join(ROOT, 'dsh/dsh-client.js'), 'utf8');
const clientNoSvgNs = clientCode.replaceAll('xmlns="http://www.w3.org/2000/svg"', '');
assert(!clientNoSvgNs.includes('http://') && !clientNoSvgNs.includes('https://'), 'Zero external URLs in client.js');
assert(clientCode.includes("CLIENT_BUILD = '1.18.0'"), 'client.js version updated to 1.18.0');
assert(!clientCode.includes('v${CLIENT_BUILD}'), 'client.js must not display version number in UI');
assert(!clientCode.includes("padStart(2, '0')"), 'client.js does not zero-pad turn numbers');
assert(!clientCode.includes('bottom: 40px'), 'client.js uses inline actionbar instead of bottom: 40px overlay');
assert(!clientCode.includes('if (detail < 2) void load(2)'), 'client.js ruler click does not trigger global load(2)');
assert(!clientCode.includes('showFull && !showAll'), 'client.js allows expanding earlier siblings at all densities');
assert(clientCode.includes('createDensityState(1)'), 'client.js defaults to detail: 1 via DENSITY_HELPERS');
assert(clientCode.includes('ICON_REFRESH') && clientCode.includes('ICON_DENSITY_2') && clientCode.includes('ICON_REFINE') && clientCode.includes('ICON_MD') && clientCode.includes('ICON_FOLD_ALL') && clientCode.includes('ICON_ZIPPER') && clientCode.includes('ICON_PLAN'), 'client.js uses monochrome SVG icons including zipper and plan');
assert(!clientCode.includes("lang === 'zh' ? 'EN' : '中'"), 'client.js removes manual language switcher button');
assert(clientCode.includes('buildLocalMarkdown'), 'client.js copies filtered local Markdown');
assert(clientCode.includes('openResource'), 'client.js uses native sidebarRight.openResource');
assert(clientCode.includes("readSvc('conversation')") && clientCode.includes('input.setDraft') && clientCode.includes('[contenteditable="true"]'), 'client.js supports DSH 0.3.x Lexical composer Quote with contenteditable fallback');
assert(clientCode.includes('insertQuote') && clientCode.includes('loadThrough') && clientCode.includes('data-chat-turn') && clientCode.includes('turnOutline'), 'client.js integrates native Quote card and cross-page turn jump');
assert(clientCode.includes('data-ds-dark-theme') && clientCode.includes('IntersectionObserver') && clientCode.includes('contain: layout style'), 'client.js integrates native dark theme, visibility gating, and CSS containment');
assert(!clientCode.includes("attributeFilter: ['style'"), 'client.js avoids observing style mutations to prevent reflows');
assert(clientCode.includes('idleStreakRef'), 'client.js uses adaptive polling backoff');
assert(clientCode.includes('scrollWidth'), 'client.js scrolls attention ruler to rightmost latest block');
assert(clientCode.includes("'wheel'"), 'client.js supports horizontal wheel scrubbing on attention ruler');
assert(clientCode.includes('dsh-ol-rawbox') && !clientCode.includes("className: 'dsh-ol-drawer'"), 'client.js consolidates turn drawer into Density 3 dsh-ol-rawbox');
assert(clientCode.includes('dsh-ol-dseg') && clientCode.includes('dsh-ol-zipper') && clientCode.includes('dsh-ol-ctxmeter') && clientCode.includes('dsh-ol-scrub') && clientCode.includes('dsh-ol-ffbar'), 'client.js includes prototype ruler switcher, zipper, ctx meter, scrub preview, and file filter bar');
assert(clientCode.includes('同改此文件'), 'client.js uses 同改此文件 conflict label');
assert(clientCode.includes('onDoubleClick'), 'client.js binds onDoubleClick on title rows');
assert(clientCode.includes('toggleNodeFold'), 'client.js defines toggleNodeFold');
assert(clientCode.includes('scrollDshChatToNode'), 'client.js defines scrollDshChatToNode');
assert(clientCode.includes('dsh-ol-chat-flash'), 'client.js includes chat flash highlight class');
assert(clientCode.includes('dsh-ol-stbtn') && clientCode.includes('dsh-ol-statuspicker') && clientCode.includes('dsh-ol-mark folded'), 'client.js renders 8-status icons, picker, and folded pill');
assert(clientCode.includes('ICON_PIN_FILLED') && clientCode.includes('M9.3 2.5L13.5 6.7') && !clientCode.includes('◉'), 'client.js uses standard pushpin SVG icons without legacy ◉ glyph');
assert(clientCode.includes('dsh-ol-sparkpin') && clientCode.includes('.dsh-ol-scell.pinned') && clientCode.includes('pinnedAnchors'), 'client.js renders pinned pushpin crown on Attention Ruler and pinnedAnchors in resume banner');
const clientStatusMetaBlock = (clientCode.match(/const STATUS_META = \{[\s\S]*?\n\s*\};/) || [''])[0];
assert(clientStatusMetaBlock.length > 0, 'client.js defines STATUS_META block');
for (const retired of ['TODOFORAI', 'QUEUED', 'SUSPENDED', 'REWORK', 'UNCLEAR', 'HITLIMIT', 'YES', 'NO', 'SKIP', 'FAILED', 'DELEGATED', 'WAITING']) {
  const re = new RegExp(`^\\s*${retired}:`, 'm');
  assert(!re.test(clientStatusMetaBlock), `client.js STATUS_META excludes retired status ${retired}`);
}
assert(clientCode.includes('dsh-ol-foldbtn') && clientCode.includes('dsh-ol-leafbullet'), 'client.js renders outliner chevrons and leaf bullets');
assert(
  !clientCode.includes('dsh-ol-mark compacted') &&
    clientCode.includes('dsh-ol-compacted-note') &&
    clientCode.includes('.dsh-ol-nhead > .dsh-ol-morebtn') &&
    clientCode.includes('.dsh-ol-badges:empty') &&
    clientCode.includes('padding: 8px 8px 20px') &&
    clientCode.includes('dsh-ol-leafbullet') &&
    clientCode.includes('min-width: 22px'),
  'client.js reclaims horizontal space while keeping dsh-ol-leafbullet, fixed turn-num width, and Density-3 compacted-note'
);
assert(clientCode.includes('dsh-ol-sfiles') && !clientCode.includes('.dsh-ol-nhead:hover .dsh-ol-fbtn'), 'client.js renders related files row beneath title when expanded');
assert(!clientCode.includes("'Attention ruler'") && clientCode.includes('rulerName: "注意力刻度尺"') && clientCode.includes('rulerName: "Attention Ruler"'), 'client.js uses pure zh 注意力刻度尺 and pure en Attention Ruler');
assert(clientCode.includes('点击展开此条') && !clientCode.includes('点击展开/折叠此条'), 'client.js ruler tooltip reflects expand-only behavior');
const dshExpandStart = clientCode.indexOf('const expandNodeFromRuler = useCallback(');
const dshExpandEnd = clientCode.indexOf('const toggleNodeFold = useCallback(', dshExpandStart);
const dshExpandBody = clientCode.slice(dshExpandStart, dshExpandEnd);
assert(
  dshExpandStart > 0 &&
    dshExpandEnd > dshExpandStart &&
    dshExpandBody.includes('expandNodeFromRulerState'),
  'client.js expandNodeFromRuler delegates to DENSITY_HELPERS.expandNodeFromRulerState (strictly expand-only)'
);
const dshRulerIdx = clientCode.indexOf('function AttentionRuler(');
const dshRulerEnd = clientCode.indexOf('function OutlinePanelInner(', dshRulerIdx);
const dshRulerCallIdx = clientCode.indexOf('h(AttentionRuler,');
const dshRulerCallBody = clientCode.slice(dshRulerCallIdx, clientCode.indexOf("className: 'dsh-ol-toast'", dshRulerCallIdx));
assert(
  dshRulerIdx > 0 &&
    dshRulerEnd > dshRulerIdx &&
    clientCode.slice(dshRulerIdx, dshRulerEnd).includes('onSelectNode(') &&
    dshRulerCallIdx > 0 &&
    dshRulerCallBody.includes('expandNodeFromRuler(n);') &&
    !dshRulerCallBody.includes('!willExpand') &&
    !dshRulerCallBody.includes(": 'closed'"),
  'client.js AttentionRuler component delegates spark click to expandNodeFromRuler'
);
let loadedBundle = null;
const sandbox = {
  window: { __ModuleLoader__: { load(entry) { loadedBundle = entry; } } },
  console
};
vm.createContext(sandbox);
vm.runInContext(clientCode, sandbox);
assert.equal(loadedBundle.id, 'dsh-plugin-outline-sidebar');
const stubReact = {
  createElement: (tag, props, ...kids) => ({ tag, props, kids }),
  useState: (init) => [typeof init === 'function' ? init() : init, () => {}],
  useEffect: () => {},
  useMemo: (fn) => fn(),
  useCallback: (fn) => fn,
  useRef: (v) => ({ current: v }),
  Component: class {}
};
const clientExports = loadedBundle.factory((spec) => {
  assert.equal(spec, 'react');
  return stubReact;
});
let slotOk = false;
let titleSlotOk = false;
let headerSlotOk = false;
let shortcutRegistered = null;
let tabType;
const scopedSlots = [];
clientExports.apply({
  effect: (fn) => fn(),
  locale: { getSnapshot: () => ({ active: 'zh' }), subscribe: () => () => {} },
  shortcuts: { register(spec) { shortcutRegistered = spec; return () => {}; } },
  sidebarRightTabs: { register(definition) { tabType = definition; return () => {}; } },
  slots: {
    register(spec, Comp) {
      if (spec.name === 'sidebar.right.pane.tab') {
        assert(Comp({}).tag);
        assert.equal(spec.inject('sess-dsh-2').sessionId, 'sess-dsh-2');
        slotOk = true;
      } else if (spec.name === 'sidebar.right.pane.tab.title') {
        const rendered = Comp(spec.inject('sess-dsh-2'));
        assert(rendered && rendered.tag === 'span');
        titleSlotOk = true;
      } else if (spec.name === 'conversation.session.header.utilities') {
        const rendered = Comp(spec.inject('sess-dsh-2'));
        assert(rendered && rendered.tag === 'button');
        headerSlotOk = true;
      }
      return () => {};
    },
    inject: (name, cb) => { scopedSlots.push(name); return cb(); }
  }
});
assert(slotOk, 'DSH Right Sidebar React slot mounted cleanly');
assert(titleSlotOk, 'DSH Tab Title React slot mounted cleanly');
assert(headerSlotOk, 'DSH Header Utilities React slot mounted cleanly');
assert(scopedSlots.includes('sidebar.right.pane.tab'));
assert(scopedSlots.includes('sidebar.right.pane.tab.title'));
assert(scopedSlots.includes('conversation.session.header.utilities'));
assert.equal(shortcutRegistered && shortcutRegistered.id, 'outline.toggle');
assert.deepEqual(JSON.parse(JSON.stringify(shortcutRegistered.defaults['desktop:macos'])), { code: 'KeyO', modifiers: ['primary', 'shift'] }, 'Desktop shortcut uses Cmd/Ctrl+Shift+O to avoid workspace.openLocal conflict');
assert.deepEqual(JSON.parse(JSON.stringify(shortcutRegistered.defaults['web:macos'])), { code: 'KeyO', modifiers: ['primary', 'alt', 'shift'] }, 'Web shortcut uses Cmd/Ctrl+Alt+Shift+O to pass isWebBindingAllowed and avoid workspace.add/openLocal conflicts');
assert(clientCode.includes('bm.role') && clientCode.includes('bm.blocked') && clientCode.includes('i18n.blockedTag'), 'client.js renders Agent Team owner role and blocked badge');
assert(!clientCode.includes('!isBranch && showDetail && fHint'), 'client.js allows Agent Team writeScopes files row on branch nodes');
assert(clientCode.includes("fetch(apiUrl('locale'))"), 'client.js loads remote locale/{zh,en}.json from host route');

const dshLocaleResp = await callDshRoute('GET', '/api/dsh-outline-sidebar/locale');
assert.equal(dshLocaleResp.status, 200, 'DSH GET /locale returns 200');
const locZh = JSON.parse(fs.readFileSync(path.join(ROOT, 'locale/zh.json'), 'utf8'));
const locEn = JSON.parse(fs.readFileSync(path.join(ROOT, 'locale/en.json'), 'utf8'));
assert.deepEqual(Object.keys(locZh).sort(), Object.keys(locEn).sort(), 'locale/zh.json and locale/en.json have identical key sets');
for (const [code, dict] of [['zh', locZh], ['en', locEn]]) {
  for (const [k, v] of Object.entries(dict)) {
    assert(typeof v === 'string' && v.length > 0, `locale/${code}.json key ${k} must be non-empty string`);
    assert(!/[\u200B\uFEFF]/.test(v), `locale/${code}.json key ${k} must not contain zero-width space or BOM`);
  }
}
assert.deepEqual(dshLocaleResp.json.value.zh, locZh, 'GET /locale zh matches locale/zh.json');
assert.deepEqual(dshLocaleResp.json.value.en, locEn, 'GET /locale en matches locale/en.json');
assert.deepEqual(JSON.parse(JSON.stringify(clientExports.COPY_STRINGS.zh)), locZh, 'client.js COPY_STRINGS.zh matches locale/zh.json verbatim');
assert.deepEqual(JSON.parse(JSON.stringify(clientExports.COPY_STRINGS.en)), locEn, 'client.js COPY_STRINGS.en matches locale/en.json verbatim');

// Behavioral parity check: client.js DENSITY_HELPERS matches lib/browser/density-model.mjs
{
  const dm = await importRel('lib/browser/density-model.mjs');
  const dshDm = clientExports.DENSITY_HELPERS;
  assert(dshDm && typeof dshDm.createDensityState === 'function', 'client.js exports DENSITY_HELPERS');
  const pNodes = [
    { id: 'tA', turn: 0, parentId: null, isTopicGroup: true, title: 'Topic A', status: 'DONE' },
    { id: 'a1', turn: 1, parentId: 'tA', kind: 'turn', title: 'Turn 1', status: 'DONE', pinned: true, conclusion: 'C1' },
    { id: 'tB', turn: 0, parentId: null, isTopicGroup: true, title: 'Topic B', status: 'DOING' },
    { id: 'b1', turn: 2, parentId: 'tB', kind: 'turn', title: 'Turn 2', status: 'DONE' },
    { id: 'b2', turn: 3, parentId: 'tB', kind: 'turn', title: 'Turn 3', status: 'DOING', userPreview: 'run' }
  ];
  const s1 = dm.createDensityState(1);
  const s2 = dshDm.createDensityState(1);
  const i1 = dm.buildDensityIndexes(pNodes);
  const i2 = dshDm.buildDensityIndexes(pNodes);
  dm.applyAdaptiveStateForDensity1(pNodes, s1, i1);
  dshDm.applyAdaptiveStateForDensity1(pNodes, s2, i2);
  assert.deepEqual([...s2.collapsedIds], [...s1.collapsedIds]);
  for (const n of pNodes) {
    assert.equal(dshDm.getNodeEffectiveDensity(n, s2, i2), dm.getNodeEffectiveDensity(n, s1, i1));
  }
  assert.equal(dshDm.applyTitleToggle('tA', pNodes, s2, i2), dm.applyTitleToggle('tA', pNodes, s1, i1));
  assert.equal(dshDm.applyStatusChangeSideEffects({ ...pNodes[4], status: 'DONE' }, s2, i2), dm.applyStatusChangeSideEffects({ ...pNodes[4], status: 'DONE' }, s1, i1));
  assert.equal(dshDm.expandNodeFromRulerState(pNodes[4], s2, i2), dm.expandNodeFromRulerState(pNodes[4], s1, i1));
  assert.equal(dshDm.applyDoubleClickElevate(pNodes[1], s2, i2), dm.applyDoubleClickElevate(pNodes[1], s1, i1));
}

// PR 1 (DSH 0.4.x compat & routing): engines range, webServer-only mount, refine parentCwd/parentEvents,
// uiWorkspace.openSession, resolveFileAddress ?host=, and origin === 'side' filtering.
{
  assert.equal(pkg.engines.dsh, '>=0.1.5 <0.5.0', 'engines.dsh allows DSH 0.4.x GA while capping <0.5.0');
  const parseSemver = (v) => {
    const m = /^(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?$/.exec(v);
    assert(m, `Invalid semver fixture: ${v}`);
    return [Number(m[1]), Number(m[2]), Number(m[3])];
  };
  const cmpVer = (a, b) => {
    for (let i = 0; i < 3; i += 1) if (a[i] !== b[i]) return a[i] - b[i];
    return 0;
  };
  const matchDshRange = (range, ver) => {
    const v = parseSemver(ver);
    return range.trim().split(/\s+/).every((part) => {
      if (part.startsWith('>=')) return cmpVer(v, parseSemver(part.slice(2))) >= 0;
      if (part.startsWith('<')) return cmpVer(v, parseSemver(part.slice(1))) < 0;
      return false;
    });
  };
  for (const okVer of ['0.3.0', '0.3.9', '0.4.0-rc.2', '0.4.0', '0.4.99']) {
    assert.equal(matchDshRange(pkg.engines.dsh, okVer), true, `engines.dsh must accept ${okVer}`);
  }
  for (const badVer of ['0.1.4', '0.5.0', '1.0.0']) {
    assert.equal(matchDshRange(pkg.engines.dsh, badVer), false, `engines.dsh must reject ${badVer}`);
  }

  // Mount with webServer ONLY (no sessions, no llm)
  const wsOnlyRoutes = new Map();
  const wsOnlyCtx = {
    on: () => () => {},
    effect: (fn) => fn(),
    tools: { register: () => () => {} },
    get: () => undefined,
    inject: (keys, cb) => {
      if (keys.length === 1 && keys[0] === 'webServer') {
        cb({
          effect: (fn) => fn(),
          webServer: { register: (spec) => { wsOnlyRoutes.set(spec.path, spec.handler); return () => {}; } }
        });
      }
    }
  };
  hostMod.apply(wsOnlyCtx);
  const wsOnlyHandler = wsOnlyRoutes.get('/api/dsh-outline-sidebar');
  assert(wsOnlyHandler, 'DSH HTTP routes mount with webServer alone without requiring sessions or llm');
  const callWsOnly = (method, subUrl, body = null) => new Promise((resolve) => {
    const req = {
      method,
      url: subUrl,
      on: (ev, cb) => {
        if (ev === 'data' && body !== null) cb(Buffer.from(JSON.stringify(body)));
        if (ev === 'end') cb();
      }
    };
    const res = {
      status: 200,
      writeHead(s) { this.status = s; },
      end(c) { resolve({ status: this.status, json: JSON.parse(c || '{}') }); }
    };
    void wsOnlyHandler(req, res);
  });
  assert.equal((await callWsOnly('GET', '/api/dsh-outline-sidebar/health')).status, 200, 'webServer-only /health returns 200');
  assert.equal((await callWsOnly('GET', '/api/dsh-outline-sidebar/outline?sessionId=sess-dsh-bc')).status, 200, 'webServer-only read-only /outline returns 200');
  assert.equal((await callWsOnly('GET', '/api/dsh-outline-sidebar/global-outline?scope=all&timeWindow=today')).status, 200, 'webServer-only /global-outline returns 200');
  assert.equal((await callWsOnly('POST', '/api/dsh-outline-sidebar/action', { action: 'refine', sessionId: 'sess-dsh-bc' })).status, 400, 'webServer-only refine returns 400');
  assert.equal((await callWsOnly('POST', '/api/dsh-outline-sidebar/global-action', { action: 'synthesize', sessionId: 'sess-dsh-bc', scope: 'all' })).status, 400, 'webServer-only synthesize returns 400');

  // refine & refineOutline preserve cross-workspace branchMeta.workspace and wakeupAt from parentEvents
  const refSid = 'sess-dsh-refine-meta';
  const refChildSess = {
    id: 'child-meta-1',
    header: { parentSession: refSid, cwd: '/ws-worktree/feature-x', origin: 'subagent', label: 'meta-worker' },
    deriveMessages: () => [
      { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: 'Check meta' }] },
      { role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text: 'Meta done.' }] }
    ],
    snapshotEvents: () => []
  };
  const refParentSess = {
    id: refSid,
    header: { cwd: '/ws' },
    seq: 5,
    requestContext: () => ({ provider: 'deepseek-official', model: 'deepseek-v4-pro' }),
    deriveMessages: () => [
      { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: 'Run cross-workspace subagent' }] },
      { role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text: 'Done.' }] }
    ],
    snapshotEvents: () => [{ type: 'subagent-settled', time: 1700001234000, data: { sessionId: 'child-meta-1' } }]
  };
  const refSessionsSvc = {
    get: (id) => (id === refSid ? refParentSess : id === 'child-meta-1' ? refChildSess : undefined),
    list: () => [refParentSess, refChildSess, {
      id: 'sess-dsh-side-live',
      header: { cwd: '/ws', origin: 'side', title: 'Side chat' },
      updatedAt: Date.now(),
      deriveMessages: () => [
        { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: 'Quick side question' }] },
        { role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text: 'Side answer' }] }
      ]
    }]
  };
  const refRoutes = new Map();
  hostMod.apply({
    on: () => () => {},
    effect: (fn) => fn(),
    tools: { register: () => () => {} },
    subagents: {
      async listDescendants(id) {
        return id === refSid
          ? [{ id: 'child-meta-1', kind: 'child', label: 'meta-worker', activity: 'idle', mode: 'continuable' }]
          : [];
      }
    },
    workingDirectory: { get: (s) => (s && s.header && s.header.cwd) || '/ws' },
    llm: {
      async prepareCall(cfg) {
        return {
          config: cfg,
          async *stream() {
            yield { type: 'text-delta', index: 0, text: JSON.stringify({ topics: [{ title: 'Meta Topic', children: [{ title: 'Cross-ws branch', sourceTurns: [1], status: 'DONE' }] }] }) };
            yield { type: 'finish', reason: { kind: 'stop' } };
          }
        };
      }
    },
    get: (k) => {
      if (k === 'sessions') return refSessionsSvc;
      if (k === 'subagents') return { async listDescendants(id) { return id === refSid ? [{ id: 'child-meta-1', kind: 'child', label: 'meta-worker', activity: 'idle', mode: 'continuable' }] : []; } };
      if (k === 'workingDirectory') return { get: (s) => (s && s.header && s.header.cwd) || '/ws' };
      if (k === 'llm') return {
        async prepareCall(cfg) {
          return {
            config: cfg,
            async *stream() {
              yield { type: 'text-delta', index: 0, text: JSON.stringify({ topics: [{ title: 'Meta Topic', children: [{ title: 'Cross-ws branch', sourceTurns: [1], status: 'DONE' }] }] }) };
              yield { type: 'finish', reason: { kind: 'stop' } };
            }
          };
        }
      };
      return undefined;
    },
    inject: (keys, cb) => {
      if (keys.length === 1 && keys[0] === 'webServer') {
        cb({
          effect: (fn) => fn(),
          webServer: { register: (spec) => { refRoutes.set(spec.path, spec.handler); return () => {}; } }
        });
      }
    }
  });
  const refHandler = refRoutes.get('/api/dsh-outline-sidebar');
  const callRef = (method, subUrl, body = null) => new Promise((resolve) => {
    const req = {
      method,
      url: subUrl,
      on: (ev, cb) => {
        if (ev === 'data' && body !== null) cb(Buffer.from(JSON.stringify(body)));
        if (ev === 'end') cb();
      }
    };
    const res = {
      status: 200,
      writeHead(s) { this.status = s; },
      end(c) { resolve({ status: this.status, json: JSON.parse(c || '{}') }); }
    };
    void refHandler(req, res);
  });
  const refActionRes = await callRef('POST', '/api/dsh-outline-sidebar/action', { action: 'refine', sessionId: refSid });
  assert.equal(refActionRes.status, 200);
  const refSubBranch = refActionRes.json.value.nodes.find((n) => n.kind === 'subagent');
  assert(refSubBranch, 'DSH refine keeps subagent branch');
  assert.equal(refSubBranch.branchMeta.workspace, 'feature-x', 'DSH refine forwards parentCwd so branch preserves cross-workspace name');
  assert.equal(refSubBranch.wakeupAt, 1700001234000, 'DSH refine forwards parentEvents so branch preserves settledAt/wakeupAt');

  const refApplyActionRes = await callRef('POST', '/api/dsh-outline-sidebar/action', {
    action: 'refine_apply',
    sessionId: refSid,
    topics: [{ title: 'Applied Meta', children: [{ title: 'Applied child', sourceTurns: [1], status: 'DONE' }] }]
  });
  assert.equal(refApplyActionRes.status, 200);
  const refApplySubBranch = refApplyActionRes.json.value.nodes.find((n) => n.kind === 'subagent');
  assert(refApplySubBranch, 'DSH refine_apply keeps subagent branch');
  assert.equal(refApplySubBranch.wakeupAt, 1700001234000, 'DSH refine_apply forwards parentEvents so branch preserves settledAt/wakeupAt');

  const dshStoreDirect = await importRel('dsh/dsh-store.mjs');
  const directRefPayload = dshStoreDirect.refineOutline(
    refSid,
    [{ title: 'Direct Meta', children: [{ title: 'Direct child', sourceTurns: [1], status: 'DONE' }] }],
    {
      cwd: '/ws',
      transcriptTurns: [{ id: 't1', turn: 1, parentId: null, kind: 'turn', title: 'Run', touchedFiles: [], commands: [], subagents: [], openItems: [] }],
      descendants: [{ id: 'child-meta-1', kind: 'child', label: 'meta-worker', activity: 'idle', mode: 'continuable' }],
      sessionsService: refSessionsSvc,
      parentEvents: [{ type: 'subagent-settled', time: 1700009999000, data: { sessionId: 'child-meta-1' } }]
    }
  );
  const directSubBranch = directRefPayload.nodes.find((n) => n.kind === 'subagent');
  assert.equal(directSubBranch.branchMeta.workspace, 'feature-x', 'refineOutline forwards parentCwd to mergeDshBranchesIntoCuratedNodes');
  assert.equal(directSubBranch.wakeupAt, 1700009999000, 'refineOutline forwards parentEvents to mergeDshBranchesIntoCuratedNodes');

  // origin === 'side' filtered in live (/global-outline) and persisted (createDshGlobalDiscovery) paths
  const sideGlobalRes = await callRef('GET', '/api/dsh-outline-sidebar/global-outline?scope=all&timeWindow=today&filter=all&includeChores=1&lang=en');
  assert.equal(sideGlobalRes.status, 200);
  const sideGlobalIds = sideGlobalRes.json.value.board.blocks.map((b) => b.sourceSessionId);
  assert(!sideGlobalIds.includes('sess-dsh-side-live'), 'origin === side live session excluded by normalizeLiveSessionEntry');
  {
    const gDiscPr1 = await importRel('lib/global-discovery.mjs');
    const sideStore = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-side-filter-'));
    try {
      fs.mkdirSync(path.join(sideStore, 'sessions'), { recursive: true });
      fs.writeFileSync(path.join(sideStore, 'sessions', 'main-p.json'), JSON.stringify({ sessionId: 'main-p', title: 'Main P', workspace: '/ws', updatedAt: Date.now(), nodes: [{ id: 'n1', turn: 1, title: 'T' }] }));
      fs.writeFileSync(path.join(sideStore, 'sessions', 'side-p.json'), JSON.stringify({ sessionId: 'side-p', origin: 'side', title: 'Side P', workspace: '/ws', updatedAt: Date.now(), nodes: [{ id: 'n1', turn: 1, title: 'T' }] }));
      const syncedLiveIds = [];
      const disc = gDiscPr1.createDshGlobalDiscovery({
        storeDir: sideStore,
        loadSession: (id) => JSON.parse(fs.readFileSync(path.join(sideStore, 'sessions', `${id}.json`), 'utf8')),
        syncSession: (id) => {
          syncedLiveIds.push(id);
          return { sessionId: id, title: id, workspace: '/ws', updatedAt: Date.now(), nodes: [{ id: 'n1', turn: 1, title: 'T' }] };
        }
      });
      const res = disc({
        liveSessions: [
          { id: 'side-live', dshSession: { header: { origin: 'side', cwd: '/ws', title: 'Side L' }, updatedAt: Date.now(), deriveMessages: () => [] } },
          { id: 'main-live', dshSession: { header: { cwd: '/ws', title: 'Main L' }, updatedAt: Date.now(), deriveMessages: () => [] } }
        ]
      });
      const foundIds = res.sessions.map((s) => s.id);
      assert(foundIds.includes('main-p'), 'Non-side persisted session retained');
      assert(!foundIds.includes('side-p'), 'origin === side persisted session filtered');
      assert(syncedLiveIds.includes('main-live') && foundIds.includes('main-live'), 'Non-side live session synced and retained');
      assert(!syncedLiveIds.includes('side-live') && !foundIds.includes('side-live'), 'origin === side live session filtered in createDshGlobalDiscovery');
    } finally {
      fs.rmSync(sideStore, { recursive: true, force: true });
    }
  }

  // dsh-client.js resolveFileAddress (?host=), openFileInDsh (workingDirectoryHost), and openSessionInDsh (uiWorkspace.openSession)
  {
    const extractFn = (marker, endMarker) => {
      const s = clientCode.indexOf(marker);
      assert(s >= 0, `Found ${marker} in dsh-client.js`);
      const e = clientCode.indexOf(endMarker, s);
      assert(e > s, `Found end of ${marker} in dsh-client.js`);
      return clientCode.slice(s, e);
    };
    const fileAddrSrc = extractFn('function encodeResourcePath(', 'function resolveSubagentAddress(');
    const addrBox = {};
    vm.runInNewContext(`${fileAddrSrc}\nthis.resolveFileAddress = resolveFileAddress;`, addrBox);
    assert.equal(
      addrBox.resolveFileAddress('s/1', '/ws/app', '/ws/app/src/a b.js'),
      'dsh-resource://file/session/s%2F1/src/a%20b.js',
      'resolveFileAddress omits ?host= when hostId absent'
    );
    assert.equal(
      addrBox.resolveFileAddress('s/1', '/ws/app', 'src/a.js', '   '),
      'dsh-resource://file/session/s%2F1/src/a.js',
      'resolveFileAddress omits ?host= when hostId blank'
    );
    assert.equal(
      addrBox.resolveFileAddress('s/1', '/ws/app', '/ws/app/src/a.js', 'ssh:prod/01'),
      'dsh-resource://file/session/s%2F1/src/a.js?host=ssh%3Aprod%2F01',
      'resolveFileAddress encodes ?host= when hostId provided'
    );

    const openFileSrc = extractFn('const openFileInDsh = useCallback(', 'const openSubagentInDsh = useCallback(');
    const openedResources = [];
    const fileBox = {
      useCallback: (fn) => fn,
      sessionId: 'sess-rmt',
      payload: { workspace: '/repo' },
      getSidebarRight: () => ({ openResource: (addr) => openedResources.push(addr) }),
      getHostCtx: () => ({
        get: (k) => k === 'sessions'
          ? { binding: (id) => id === 'sess-rmt' ? { session: { projections: { faceOf: (key) => key === 'workingDirectoryHost' ? { getSnapshot: () => ({ id: 'host-eu-1' }) } : undefined } } } : undefined }
          : undefined
      }),
      readHostSvc: (ctx, k) => ctx && ctx.get ? ctx.get(k) : undefined,
      resolveFileAddress: addrBox.resolveFileAddress,
      copyTextFallback: () => {},
      showNotice: () => {},
      i18n: { openedFile: (b) => b, copiedFile: 'copied' }
    };
    vm.runInNewContext(`${openFileSrc}\nthis.openFileInDsh = openFileInDsh;`, fileBox);
    fileBox.openFileInDsh('/repo/lib/core.mjs');
    assert.deepEqual(openedResources, ['dsh-resource://file/session/sess-rmt/lib/core.mjs?host=host-eu-1'], 'openFileInDsh passes workingDirectoryHost id to openResource');

    const openSessSrc = extractFn('const openSessionInDsh = useCallback(', 'const globalCacheRef = useRef(');
    const calls = [];
    const makeOpenRunner = (svcMap) => {
      const box = {
        useCallback: (fn) => fn,
        getHostCtx: () => ({ get: (k) => svcMap[k] }),
        readHostSvc: (ctx, k) => ctx && ctx.get ? ctx.get(k) : undefined,
        copyTextFallback: (v) => calls.push(['copy', v]),
        showNotice: (m) => calls.push(['notice', m]),
        i18n: { copiedConvId: 'copied-id' }
      };
      vm.runInNewContext(`${openSessSrc}\nthis.openSessionInDsh = openSessionInDsh;`, box);
      return box.openSessionInDsh;
    };
    makeOpenRunner({
      uiWorkspace: { openSession: (id) => calls.push(['uiWorkspace.openSession', id]) },
      sessions: { select: (id) => calls.push(['sessions.select', id]) }
    })('  target-1  ');
    assert.deepEqual(calls, [['uiWorkspace.openSession', 'target-1']], 'openSessionInDsh prefers uiWorkspace.openSession');
    calls.length = 0;
    makeOpenRunner({
      uiWorkspace: { openSession: () => { throw new Error('boom'); } },
      sessions: { select: (id) => calls.push(['sessions.select', id]) }
    })('target-2');
    assert.deepEqual(calls, [['sessions.select', 'target-2']], 'openSessionInDsh falls back to sessions.select if uiWorkspace throws');
    calls.length = 0;
    makeOpenRunner({})('target-3');
    assert.deepEqual(calls, [['copy', 'target-3'], ['notice', 'copied-id']], 'openSessionInDsh copies ID when no host opener exists');
  }
}

{
  const dshTr = await importRel('dsh/dsh-transcript.mjs');
  const dshSt = await importRel('dsh/dsh-store.mjs');
  const ocMod = await importRel('lib/outline-core.mjs');

  assert.equal(dshTr.classifyDshToolCall('outline_record_turn', {}).kind, 'ignore');
  assert.equal(dshTr.classifyDshToolCall('str_replace_editor', JSON.stringify({ command: 'view', path: '/ws/a.js' })).kind, 'ignore');
  assert.deepEqual(
    (() => { const c = dshTr.classifyDshToolCall('str_replace_editor', { command: 'str_replace', path: '/ws/a.js', file_path: '/ws/wrong.js' }); return { kind: c.kind, filePath: c.filePath }; })(),
    { kind: 'file_edit', filePath: '/ws/a.js' },
    'str_replace_editor reads args.path only'
  );
  assert.equal(dshTr.classifyDshToolCall('str_replace_editor', { command: 'create', file_path: '/ws/wrong.js' }).filePath, '');
  assert.equal(dshTr.classifyDshToolCall('pwsh', JSON.stringify({ command: 'npm test' })).kind, 'shell');
  assert.equal(dshTr.classifyDshToolCall('pwsh', { command: 'npm test' }).command, 'npm test');
  assert.equal(dshTr.classifyDshToolCall('write', { file_path: '/ws/b.js' }).filePath, '/ws/b.js');
  assert.equal(dshTr.classifyDshToolCall('subagent', { name: 'auditor' }).kind, 'subagent');
  assert.equal(dshTr.classifyDshToolCall('ask_user_question', { questions: [] }).kind, 'ask_user');
  const origJsonParse = JSON.parse;
  let parseCalls = 0;
  try {
    JSON.parse = (...a) => {
      parseCalls += 1;
      return origJsonParse(...a);
    };
    for (const ignored of ['read', 'grep', 'glob', 'search', 'outline_record_turn']) {
      assert.equal(dshTr.classifyDshToolCall(ignored, '{"path":"/ws/a.js"}').kind, 'ignore');
    }
    assert.equal(parseCalls, 0, 'ignored tools skip JSON.parse for serialized rawArgs');
    assert.equal(dshTr.classifyDshToolCall('pwsh', '{"command":"echo ok"}').kind, 'shell');
    assert.equal(parseCalls, 1, 'matched tool parses serialized rawArgs once');
  } finally {
    JSON.parse = origJsonParse;
  }
  const dshStoreSrc = fs.readFileSync(path.join(ROOT, 'dsh/dsh-store.mjs'), 'utf8');
  assert(
    dshStoreSrc.includes("import { classifyDshToolCall } from './dsh-transcript.mjs';") &&
    !dshStoreSrc.includes('isStrReplaceEditor') &&
    !dshStoreSrc.includes('isFileEdit'),
    'dsh-store.mjs reuses classifyDshToolCall without duplicating tool regexes'
  );

  const trRes = dshTr.parseDshMessagesWithSignals([
    { id: 'u1', role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: 'Inspect and edit files' }] },
    {
      role: 'assistant',
      source: { kind: 'model' },
      content: [
        { type: 'tool-call', id: 'se-view', name: 'str_replace_editor', arguments: JSON.stringify({ command: 'view', path: '/ws/read-only.js' }) },
        { type: 'tool-call', id: 'se-create', name: 'str_replace_editor', arguments: JSON.stringify({ command: 'create', path: '/ws/created.js' }) },
        { type: 'tool-call', id: 'se-rep', name: 'str_replace_editor', arguments: JSON.stringify({ command: 'str_replace', path: '/ws/edited.js' }) },
        { type: 'tool-call', id: 'se-ins', name: 'str_replace_editor', arguments: JSON.stringify({ command: 'insert', path: '/ws/inserted.js' }) },
        { type: 'tool-call', id: 'se-fp', name: 'str_replace_editor', arguments: JSON.stringify({ command: 'str_replace', file_path: '/ws/wrong-key.js' }) },
        { type: 'tool-call', id: 'pw-fail', name: 'pwsh', arguments: JSON.stringify({ command: 'npm test' }) },
        { type: 'tool-call', id: 'pw-ok', name: 'pwsh', arguments: JSON.stringify({ command: 'npm run verify' }) }
      ]
    },
    { role: 'tool', toolCallId: 'se-view', isError: false, content: [{ type: 'text', text: 'content' }] },
    { role: 'tool', toolCallId: 'se-create', isError: false, content: [{ type: 'text', text: 'created' }] },
    { role: 'tool', toolCallId: 'se-rep', isError: false, content: [{ type: 'text', text: 'replaced' }] },
    { role: 'tool', toolCallId: 'se-ins', isError: false, content: [{ type: 'text', text: 'inserted' }] },
    { role: 'tool', toolCallId: 'se-fp', isError: false, content: [{ type: 'text', text: 'ok' }] },
    { role: 'tool', toolCallId: 'pw-fail', isError: true, content: [{ type: 'text', text: 'exit with code 1' }] },
    { role: 'tool', toolCallId: 'pw-ok', isError: false, content: [{ type: 'text', text: 'PASS' }] },
    { role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text: 'All edits verified.' }] }
  ], ['/ws'], [
    { type: 'user/message', seq: 42, time: 1000, data: { id: 'u1' } }
  ]);
  const trNodes = buildNodesFromMessages(trRes.messages, ['/ws']);
  assert.equal(trNodes.length, 1);
  assert.equal(trNodes[0].turnSeq, 42, 'turnSeq propagates from user/message event to built node');
  assert.deepEqual(
    trNodes[0].touchedFiles.sort(),
    ['created.js', 'edited.js', 'inserted.js'],
    'str_replace_editor ignores view & wrong file_path key while recording create/str_replace/insert via args.path'
  );
  assert.equal(trNodes[0].commands.length, 2, 'pwsh records failing and passing commands');
  assert.equal(trNodes[0].commands[0].isOk, false);
  assert.equal(trNodes[0].commands[1].isOk, true);
  assert.equal(trNodes[0].verifiedByCommand, true);

  const obsSid = 'sess-dsh-native-obs';
  dshSt.backfillOutline(obsSid, [
    { id: 'ou1', role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: 'Seed verified file' }] },
    {
      role: 'assistant',
      source: { kind: 'model' },
      content: [
        { type: 'tool-call', id: 'ob-1', name: 'str_replace_editor', arguments: JSON.stringify({ command: 'create', path: '/ws/src/app.js' }) },
        { type: 'tool-call', id: 'ob-2', name: 'pwsh', arguments: JSON.stringify({ command: 'npm test' }) }
      ]
    },
    { role: 'tool', toolCallId: 'ob-1', isError: false, content: [{ type: 'text', text: 'ok' }] },
    { role: 'tool', toolCallId: 'ob-2', isError: false, content: [{ type: 'text', text: 'PASS' }] },
    { role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text: 'Verified.' }] }
  ], { cwd: '/ws' });
  const viewObs = dshSt.loadSessionReadOnly(obsSid);
  assert(viewObs.nodes[0].verifiedByCommand, 'seeded node is verified by pwsh');
  const viewBeforeCount = (viewObs.pendingEvidence && viewObs.pendingEvidence.touchedFiles || []).length;
  dshSt.observeDshToolResult(
    { sessionId: obsSid, cwd: '/ws', name: 'str_replace_editor', arguments: { command: 'view', path: '/ws/src/app.js' } },
    { isError: false }
  );
  const afterView = dshSt.loadSessionReadOnly(obsSid);
  assert.equal((afterView.pendingEvidence && afterView.pendingEvidence.touchedFiles || []).length, viewBeforeCount, 'observeDshToolResult ignores str_replace_editor view');
  assert(!afterView.nodes.some((n) => n.isStale), 'str_replace_editor view does not trigger stale');

  dshSt.observeDshToolResult(
    { sessionId: obsSid, cwd: '/ws', name: 'str_replace_editor', arguments: { command: 'str_replace', path: '/ws/src/app.js' } },
    { isError: false }
  );
  const afterEdit = dshSt.loadSessionReadOnly(obsSid);
  assert(afterEdit.pendingEvidence.touchedFiles.includes('src/app.js'), 'observeDshToolResult records str_replace args.path');
  assert(afterEdit.nodes.some((n) => n.isStale), 'observeDshToolResult triggers stale on str_replace');

  dshSt.observeDshToolResult(
    { sessionId: obsSid, cwd: '/ws', name: 'pwsh', arguments: { command: 'npm test' } },
    { isError: true }
  );
  assert(dshSt.loadSessionReadOnly(obsSid).nodes.some((n) => n.isStale), 'failing pwsh keeps stale');
  dshSt.observeDshToolResult(
    { sessionId: obsSid, cwd: '/ws', name: 'pwsh', arguments: { command: 'npm test' } },
    { isError: false }
  );
  assert(!dshSt.loadSessionReadOnly(obsSid).nodes.some((n) => n.isStale), 'passing pwsh clears stale');

  const askQs = [
    {
      id: 'q1',
      question: 'Choose backend?',
      options: [{ label: 'SQLite (Recommended)' }, { label: 'Postgres' }],
      multi_select: false
    },
    {
      id: 'q2',
      question: 'Optional tags?',
      options: [{ label: 'alpha' }, { label: 'beta' }],
      multi_select: true
    }
  ];

  const s1Res = dshTr.parseDshMessagesWithSignals([
    { id: 'u1', role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: 'Plan DB' }] },
    { role: 'assistant', source: { kind: 'model' }, content: [{ type: 'tool-call', id: 'aq-1', name: 'ask_user_question', arguments: JSON.stringify({ questions: askQs }) }] }
  ], ['/ws'], [{ type: 'user/message', seq: 10, data: { id: 'u1' } }]);
  const s1Nodes = buildNodesFromMessages(s1Res.messages, ['/ws']);
  assert.equal(s1Nodes[0].status, 'NEEDOK', 'unanswered ask_user_question emits NEEDOK');
  assert.equal(s1Nodes[0].gateReason, 'Choose backend?');
  assert.equal(s1Res.pendingGateReason, 'Choose backend?');

  const s2aRes = dshTr.parseDshMessagesWithSignals([
    { id: 'u1', role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: 'Plan DB' }] },
    { role: 'assistant', source: { kind: 'model' }, content: [{ type: 'tool-call', id: 'aq-t', name: 'ask_user_question', arguments: JSON.stringify({ questions: askQs }) }] },
    { role: 'tool', toolCallId: 'aq-t', isError: false, content: [{ type: 'text', text: JSON.stringify({ pending: true, message: 'No answer batch arrived before the timeout. This is pending, not a skipped answer. The user can still answer; their reply will be a user message identified as answer_to_pending_question.' }) }] },
    { role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text: 'Continuing independent work while waiting.' }] }
  ], ['/ws'], [{ type: 'user/message', seq: 20, data: { id: 'u1' } }]);
  const s2aNodes = buildNodesFromMessages(s2aRes.messages, ['/ws']);
  assert.equal(s2aNodes[0].status, 'NEEDOK', 'timed pendingNotice keeps NEEDOK despite follow-up assistant prose');
  assert.equal(s2aNodes[0].gateReason, 'Choose backend?');

  const s2bRes = dshTr.parseDshMessagesWithSignals([
    { id: 'u1', role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: 'Plan DB' }] },
    { role: 'assistant', source: { kind: 'model' }, content: [{ type: 'tool-call', id: 'aq-t', name: 'ask_user_question', arguments: JSON.stringify({ questions: askQs }) }] },
    { role: 'tool', toolCallId: 'aq-t', isError: false, content: [{ type: 'text', text: JSON.stringify({ pending: true, pendingNotice: 'timed out' }) }] },
    {
      id: 'u-reply',
      role: 'user',
      source: { kind: 'user-question-reply', callId: 'aq-t', outcome: 'answered' },
      content: [{
        type: 'text',
        text: JSON.stringify({
          kind: 'answer_to_pending_question',
          tool: 'ask_user_question',
          callId: 'aq-t',
          questions: askQs,
          answers: [
            { id: 'q1', selected: ['SQLite (Recommended)'], custom: 'with WAL' },
            { id: 'q2', selected: ['alpha', 'beta'] }
          ]
        })
      }]
    },
    { role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text: 'Proceeding with SQLite.' }] }
  ], ['/ws'], [{ type: 'user/message', seq: 21, data: { id: 'u1' } }]);
  const s2bNodes = buildNodesFromMessages(s2bRes.messages, ['/ws']);
  assert.equal(s2bNodes.length, 1, 'answer_to_pending_question reply does not spawn a bogus extra turn');
  assert.notEqual(s2bNodes[0].status, 'NEEDOK', 'matching answer_to_pending_question clears NEEDOK');
  assert.equal(s2bNodes[0].decisionChoices.length, 2, 'timed reply populates decisionChoices for both questions');
  assert(s2bNodes[0].decisionChoices[0].chosen.includes('SQLite'));
  assert(s2bNodes[0].decisionChoices[0].chosen.includes('with WAL'));
  assert.deepEqual(s2bNodes[0].decisionChoices[0].rejected, ['Postgres']);

  const s3Res = dshTr.parseDshMessagesWithSignals([
    { id: 'u1', role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: 'Plan DB' }] },
    { role: 'assistant', source: { kind: 'model' }, content: [{ type: 'tool-call', id: 'aq-3', name: 'ask_user_question', arguments: JSON.stringify({ questions: askQs }) }] },
    { role: 'tool', toolCallId: 'aq-3', isError: false, content: [{ type: 'text', text: JSON.stringify({ answers: [{ id: 'q1', selected: ['Postgres'] }, { id: 'q2', selected: [] }] }) }] },
    { role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text: 'Using Postgres.' }] }
  ], ['/ws'], [{ type: 'user/message', seq: 30, data: { id: 'u1' } }]);
  const s3Nodes = buildNodesFromMessages(s3Res.messages, ['/ws']);
  assert.notEqual(s3Nodes[0].status, 'NEEDOK', 'answered ask_user_question clears NEEDOK');
  assert.equal(s3Nodes[0].decisionChoices.length, 1, 'skipped empty selected+custom entry is ignored');
  assert.equal(s3Nodes[0].decisionChoices[0].chosen, 'Postgres');

  const refSess = { sessionId: 'sess-turnseq', nodes: [], nextSeq: 1, refined: false };
  const refinedNodes = ocMod.buildNodesFromTopics([
    { title: 'DB Setup', children: [{ title: 'Select SQLite', sourceTurns: [1], status: 'DONE' }] }
  ]);
  ocMod.applyGeneratedOutline(refSess, refinedNodes, true, { transcriptTurns: trNodes });
  const leafWithSeq = refSess.nodes.find((n) => !n.isTopicGroup);
  assert.equal(leafWithSeq.turnSeq, 42, 'applyGeneratedOutline preserves turnSeq from transcriptTurns');
  {
    const scrollStart = clientCode.indexOf('async function scrollDshChatToNode(');
    const scrollEnd = clientCode.indexOf('    function detectSystemLang(', scrollStart);
    assert(scrollStart > 0 && scrollEnd > scrollStart, 'Found scrollDshChatToNode in dsh-client.js');
    const scrollSrc = clientCode.slice(scrollStart, scrollEnd);
    const loadedSeqs = [];
    let mountedAfterLoad = false;
    const fakeEl = { scrollIntoView() {}, classList: { add() {}, remove() {} } };
    const scrollBox = {
      document: { body: {}, querySelector: () => null },
      extractChatNeedles: () => [{ raw: 'Select SQLite', norm: 'select sqlite' }],
      readHostSvc: (ctx, k) => ctx && ctx.get ? ctx.get(k) : undefined,
      findChatTurnEl: () => (mountedAfterLoad ? fakeEl : null),
      disengageChatScrollFollow: () => {},
      waitForChatTurnEl: async () => (mountedAfterLoad ? fakeEl : null),
      flashAndScrollChatEl: () => {},
      normalizeSearchText: (s) => String(s || '').toLowerCase(),
      CHAT_EXCLUDED_TAGS: new Set()
    };
    vm.runInNewContext(`${scrollSrc}\nthis.scrollDshChatToNode = scrollDshChatToNode;`, scrollBox);
    const scrollResult = await scrollBox.scrollDshChatToNode(
      { turn: 1, turnSeq: 42, title: 'Select SQLite' },
      null,
      'sess-turnseq',
      () => ({
        get: (k) => k === 'sessions' ? {
          binding: () => ({
            session: {
              loadThrough: async (seq) => {
                loadedSeqs.push(seq);
                mountedAfterLoad = true;
              },
              projections: { faceOf: () => ({ getSnapshot: () => [] }) }
            }
          })
        } : undefined
      })
    );
    assert.deepEqual(loadedSeqs, [42], 'scrollDshChatToNode calls sess.loadThrough(target.turnSeq) even with empty turnOutline');
    assert.equal(scrollResult.found, true);

    const fallbackSeqs = [];
    mountedAfterLoad = false;
    const fallbackResult = await scrollBox.scrollDshChatToNode(
      { turn: 1, turnSeq: 42, title: 'Select SQLite' },
      null,
      'sess-turnseq',
      () => ({
        get: (k) => k === 'sessions' ? {
          binding: () => ({
            session: {
              loadThrough: async (seq) => {
                fallbackSeqs.push(seq);
                if (seq === 42) throw new Error('stale seq');
                mountedAfterLoad = true;
              },
              projections: {
                faceOf: () => ({ getSnapshot: () => [{ turn: 1, seq: 99, prompt: 'Select SQLite' }] })
              }
            }
          })
        } : undefined
      })
    );
    assert.deepEqual(fallbackSeqs, [42, 99], 'scrollDshChatToNode falls back to turnOutline when loadThrough(target.turnSeq) rejects');
    assert.equal(fallbackResult.found, true);
  }
}

{
  const sseListeners = new Map();
  const sseRoutes = new Map();
  const sseCleanups = [];
  hostMod.apply({
    on(ev, fn) {
      if (!sseListeners.has(ev)) sseListeners.set(ev, []);
      sseListeners.get(ev).push(fn);
      return () => {};
    },
    effect(fn) {
      const clean = fn();
      if (typeof clean === 'function') sseCleanups.push(clean);
    },
    tools: { register: () => () => {} },
    get: () => undefined,
    inject(keys, cb) {
      if (keys.length === 1 && keys[0] === 'webServer') {
        cb({
          effect: (fn) => {
            const clean = fn();
            if (typeof clean === 'function') sseCleanups.push(clean);
          },
          webServer: { register: (spec) => { sseRoutes.set(spec.path, spec.handler); return () => {}; } }
        });
      }
    }
  });
  const emitSseEv = (ev, ...args) => {
    for (const fn of sseListeners.get(ev) || []) fn(...args);
  };

  assert.doesNotThrow(() => {
    emitSseEv('session/created', {
      get id() { throw new Error('veto test'); }
    });
  }, 'session/created listener swallows errors so publication is never vetoed');

  const sseHandler = sseRoutes.get('/api/dsh-outline-sidebar');
  const sseFrames = [];
  let sseEnded = false;
  const subRes = {
    writableEnded: false,
    destroyed: false,
    writeHead() {},
    once() {},
    write(chunk) { sseFrames.push(String(chunk)); },
    end() { this.writableEnded = true; sseEnded = true; }
  };
  void sseHandler({ method: 'GET', url: '/api/dsh-outline-sidebar/commands?sessionId=sse-live-1', on: () => {} }, subRes);
  for (let i = 1; i <= 10; i += 1) {
    emitSseEv('session/event', { id: 'sse-live-1' }, { seq: 100 + i });
  }
  emitSseEv('session/event', { id: 'sse-unsub-2' }, { seq: 999 });
  await new Promise((r) => setTimeout(r, 340));
  assert.deepEqual(sseFrames, [': connected\n\n', 'data: sync:110\n\n'], '10 rapid session/event calls debounce into a single sync:<lastSeq> frame');

  const beforeFallbackTs = Date.now();
  emitSseEv('session/event', { id: 'sse-live-1' }, { seq: '' });
  await new Promise((r) => setTimeout(r, 340));
  const emptySeqFrame = sseFrames[sseFrames.length - 1] || '';
  assert.match(emptySeqFrame, /^data: sync:\d+\n\n$/);
  const emptySeqNum = Number(emptySeqFrame.slice('data: sync:'.length).trim());
  assert(emptySeqNum >= beforeFallbackTs, `empty string seq must fall back to Date.now(), got ${emptySeqFrame}`);

  const beforeFalseTs = Date.now();
  emitSseEv('session/event', { id: 'sse-live-1' }, { seq: false });
  await new Promise((r) => setTimeout(r, 340));
  const falseSeqFrame = sseFrames[sseFrames.length - 1] || '';
  assert.match(falseSeqFrame, /^data: sync:\d+\n\n$/);
  const falseSeqNum = Number(falseSeqFrame.slice('data: sync:'.length).trim());
  assert(falseSeqNum >= beforeFalseTs, `boolean false seq must fall back to Date.now(), got ${falseSeqFrame}`);

  emitSseEv('session/event', { id: 'sse-live-1' }, { seq: 0 });
  await new Promise((r) => setTimeout(r, 340));
  assert.equal(sseFrames[sseFrames.length - 1], 'data: sync:0\n\n', 'finite numeric 0 stays sync:0');

  const baseFramesLen = sseFrames.length;

  emitSseEv('session/event', { id: 'sse-live-1' }, { seq: 200 });
  emitSseEv('session/disposed', { id: 'sse-live-1' });
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(sseEnded, true, 'session/disposed closes SSE response');
  assert.equal(sseFrames.length, baseFramesLen, 'session/disposed cancels pending debounced sync frame');

  const hubStart = clientCode.indexOf('const commandStreamHub = new Map();');
  const hubEnd = clientCode.indexOf('    function OutlineHeaderButton(', hubStart);
  assert(hubStart > 0 && hubEnd > hubStart, 'Found commandStreamHub in dsh-client.js');
  const hubSrc = clientCode.slice(hubStart, hubEnd);
  const createdEs = [];
  class FakeEventSource {
    constructor(url) {
      this.url = url;
      this.readyState = 0;
      this.closed = false;
      this.onopen = null;
      this.onmessage = null;
      this.onerror = null;
      createdEs.push(this);
    }
    close() { this.closed = true; this.readyState = 2; }
  }
  let scheduledRetries = 0;
  const hubBox = {
    EventSource: FakeEventSource,
    apiUrl: (p) => `/api/dsh-outline-sidebar${p}`,
    setTimeout: (fn, ms) => { scheduledRetries += 1; return setTimeout(fn, ms); },
    clearTimeout
  };
  vm.runInNewContext(`${hubSrc}\nthis.subscribeCommandStream = subscribeCommandStream;`, hubBox);
  const gotA = [];
  const gotB = [];
  const healthB = [];
  const unsubA = hubBox.subscribeCommandStream('s-hub', (d) => gotA.push(d));
  const unsubB = hubBox.subscribeCommandStream('s-hub', (d) => gotB.push(d), (h) => healthB.push(h));
  assert.equal(createdEs.length, 1, 'commandStreamHub reuses single EventSource for same sessionId');
  createdEs[0].onopen();
  createdEs[0].onmessage({ data: 'sync:7' });
  createdEs[0].onmessage({ data: 'board' });
  createdEs[0].onerror();
  assert.deepEqual(gotA, ['sync:7', 'board']);
  assert.deepEqual(gotB, ['sync:7', 'board']);
  assert.deepEqual(healthB, [false, true, false]);
  unsubA();
  assert.equal(createdEs[0].closed, false, 'EventSource stays open while a subscriber remains');
  unsubB();
  assert.equal(createdEs[0].closed, true, 'EventSource closes when last subscriber unsubscribes');

  const staleEs = createdEs[0];
  const gotC = [];
  const healthC = [];
  const unsubC = hubBox.subscribeCommandStream('s-hub', (d) => gotC.push(d), (h) => healthC.push(h));
  assert.equal(createdEs.length, 2, 'resubscribing after last unsubscribe creates a new EventSource');
  const retriesBeforeStale = scheduledRetries;
  staleEs.onopen();
  staleEs.onmessage({ data: 'stale' });
  staleEs.onerror();
  assert.deepEqual(gotC, [], 'stale EventSource onmessage ignored after resubscribe');
  assert.deepEqual(healthC, [false], 'stale EventSource onopen/onerror ignored after resubscribe');
  assert.equal(scheduledRetries, retriesBeforeStale, 'stale EventSource onerror must not schedule retry');
  unsubB();
  createdEs[1].onmessage({ data: 'sync:42' });
  assert.deepEqual(gotC, ['sync:42'], 'repeated cleanup of an old subscription preserves the replacement stream');
  unsubC();
  for (const fn of sseCleanups) fn();
}

{
  const globalSlots = [];
  const injectedGlobalSlots = [];
  clientExports.apply({
    effect: (fn) => fn(),
    locale: { getSnapshot: () => ({ active: 'zh' }), subscribe: () => () => {} },
    sidebarRightTabs: { register: () => () => {} },
    slots: {
      register(spec, Comp) {
        globalSlots.push({ spec, Comp });
        return () => {};
      },
      inject: (name, cb) => { injectedGlobalSlots.push(name); return cb(); }
    }
  });
  const panelListSlot = globalSlots.find((x) => x.spec.name === 'sidebar.panellist');
  const mainSlot = globalSlots.find((x) => x.spec.name === 'main');
  assert(panelListSlot, 'Registers sidebar.panellist slot');
  assert.equal(panelListSlot.spec.id, 'outline-sidebar-global');
  assert.equal(panelListSlot.spec.order, 90);
  assert.equal('keepMounted' in panelListSlot.spec, false, 'sidebar.panellist must NOT receive keepMounted');
  assert.equal(panelListSlot.Comp({ size: 18 }).props.width, 18, 'sidebar.panellist icon accepts { size }');
  assert(mainSlot, 'Registers main fullscreen slot');
  assert.equal(mainSlot.spec.key, 'outline-sidebar-global');
  assert.equal(mainSlot.spec.scope, 'root');
  const mainInjected = mainSlot.spec.inject();
  assert.equal(mainInjected.sessionId, '');
  assert.equal(mainInjected.standaloneGlobal, true);
  assert(injectedGlobalSlots.includes('sidebar.panellist') && injectedGlobalSlots.includes('main'));
  const mainEl = mainSlot.Comp(mainInjected);
  assert.equal(mainEl.props.key, 'standalone-global');
  assert.equal(mainEl.kids[0].props.standaloneGlobal, true);

  assert(
    clientCode.includes("const [viewMode, setViewMode] = useState(() => (standaloneGlobal ? 'global' : (detectDshFullscreen() ? 'board' : 'tree')));") &&
    clientCode.includes("const [globalScope, setGlobalScope] = useState(() => (standaloneGlobal ? 'all' : 'workspace'));") &&
    clientCode.includes('const userChoseGlobalScopeRef = useRef(standaloneGlobal);') &&
    clientCode.includes('if (!sidNorm && !standaloneGlobal) return;') &&
    clientCode.includes("if (sidNorm) qs.set('sessionId', sidNorm);"),
    'standaloneGlobal initializes viewMode=global, globalScope=all, userChoseGlobalScopeRef=true, and omits empty sessionId'
  );
  assert(
    !clientCode.includes('dsh-resource://subagentchat/session/${encodeURIComponent(clean)}') &&
    clientCode.includes('onOpenConversation: openSessionInDsh'),
    'Global board opens top-level sessions via uiWorkspace.openSession instead of subagentchat URI'
  );
  assert(
    clientCode.includes('if (sidNorm) {\n                  prefillDshComposer(text, sidNorm, getHostCtx, {\n                    title: gc.title ||') &&
    clientCode.includes('if (sidNorm) {\n                  prefillDshComposer(text, sidNorm, getHostCtx, {\n                    title: dn.title ||') &&
    clientCode.includes('if (!sidNorm) {\n            copyTextFallback(anchor);\n            showNotice(i18n.quotedMsg);\n            return;\n          }'),
    'Quote handlers skip prefillDshComposer and fall back to clipboard when sessionId is empty'
  );

  const coldStore = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-cold-disc-'));
  const prevColdEnv = process.env.DSH_OUTLINE_DATA_DIR;
  process.env.DSH_OUTLINE_DATA_DIR = coldStore;
  try {
    fs.mkdirSync(path.join(coldStore, 'sessions'), { recursive: true });
    const nowBase = Date.now();

    fs.writeFileSync(
      path.join(coldStore, 'sessions', 'cold-01.json'),
      JSON.stringify({
        sessionId: 'cold-01',
        title: 'Cached Real Session',
        workspace: '/repo/cached-proj',
        updatedAt: nowBase - 1000,
        nodes: [{ id: 't1', turn: 1, parentId: null, kind: 'turn', title: 'Persisted real node', status: 'DONE' }]
      })
    );
    const liveSess = {
      id: 'live-dup',
      header: { id: 'live-dup', cwd: '/repo/live', createdAt: nowBase },
      updatedAt: nowBase,
      deriveMessages: () => [{ role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: 'Live prompt' }] }]
    };
    const unorderedColdEntries = [];

    unorderedColdEntries.push({ header: { id: 'bad-mig', cwd: '/repo/m', createdAt: nowBase + 9000 }, formatStatus: 'migration-required' });
    unorderedColdEntries.push({ header: { id: 'bad-sub', cwd: '/repo/s', origin: 'subagent', createdAt: nowBase + 8000 } });
    unorderedColdEntries.push({ header: { id: 'bad-side', cwd: '/repo/sd', origin: 'side', createdAt: nowBase + 7000 } });
    unorderedColdEntries.push({ header: { id: 'live-dup', cwd: '/repo/live', createdAt: nowBase + 6000 } });

    for (let i = 1; i <= 20; i += 1) {
      const idx = ((i * 7) % 20) + 1;
      const padded = String(idx).padStart(2, '0');
      unorderedColdEntries.push({
        header: {
          id: `cold-${padded}`,
          cwd: `/repo/proj-${padded}`,
          createdAt: nowBase - idx * 60_000
        }
      });
    }
    let persistMode = 'ok';
    const coldRoutes = new Map();
    const coldSessionsSvc = { get: (id) => (id === 'live-dup' ? liveSess : undefined), list: () => [liveSess] };
    hostMod.apply({
      on: () => () => {},
      effect: () => {},
      tools: { register: () => () => {} },
      get: (k) => {
        if (k === 'sessions') return coldSessionsSvc;
        if (k === 'sessionPersistence') {
          return {
            async list() {
              if (persistMode === 'throw') throw new Error('lock busy');
              return unorderedColdEntries;
            }
          };
        }
        return undefined;
      },
      inject: (keys, cb) => {
        if (keys.length === 1 && keys[0] === 'webServer') {
          cb({
            effect: (fn) => fn(),
            webServer: { register: (spec) => { coldRoutes.set(spec.path, spec.handler); return () => {}; } }
          });
        }
      }
    });
    const coldHandler = coldRoutes.get('/api/dsh-outline-sidebar');
    const callCold = (subUrl) => new Promise((resolve) => {
      const req = { method: 'GET', url: subUrl, on: (ev, cb) => { if (ev === 'end') cb(); } };
      const res = { status: 200, writeHead(s) { this.status = s; }, end(c) { resolve({ status: this.status, json: JSON.parse(c || '{}') }); } };
      void coldHandler(req, res);
    });

    const coldNormal = await callCold('/api/dsh-outline-sidebar/global-outline?scope=all&timeWindow=today&filter=all&includeChores=1&lang=en');
    assert.equal(coldNormal.status, 200, 'Empty sessionId global-outline returns 200');
    const blockIds = coldNormal.json.value.board.blocks.map((b) => b.sourceSessionId);
    assert(!blockIds.includes('bad-mig'), 'Filters migration-required cold entries');
    assert(!blockIds.includes('bad-sub'), 'Filters subagent cold entries');
    assert(!blockIds.includes('bad-side'), 'Filters side cold entries');
    assert(blockIds.includes('live-dup'), 'Keeps live session');
    assert(blockIds.includes('cold-01'), 'Keeps cached persisted session');
    const cachedBlock = coldNormal.json.value.board.blocks.find((b) => b.sourceSessionId === 'cold-01');
    assert.equal(cachedBlock.title, 'Cached Real Session', 'Reuses cached persisted session instead of placeholder');
    for (let i = 2; i <= 8; i += 1) {
      const id = `cold-${String(i).padStart(2, '0')}`;
      assert(blockIds.includes(id), `Uncached newest cold session ${id} survives projectSessionMilestones via placeholder node`);
    }
    assert(!blockIds.includes('cold-09'), 'Normal cold discovery caps at 8 entries after filtering and sorting');
    assert(!blockIds.includes('cold-20'), 'Oldest cold session excluded by cap');

    const coldForce = await callCold('/api/dsh-outline-sidebar/global-outline?scope=all&timeWindow=today&filter=all&includeChores=1&forceSync=1&lang=en');
    const forceIds = coldForce.json.value.board.blocks.map((b) => b.sourceSessionId);
    assert.equal(forceIds.length, 16, 'forceSync fills global board up to MAX_GLOBAL_SESSIONS (16)');
    assert(forceIds.includes('live-dup') && forceIds.includes('cold-15'), 'forceSync includes live-dup plus cold-01..cold-15');
    assert(!forceIds.includes('cold-17'), 'forceSync caps cold discovery at 16');

    coldSessionsSvc.list = () => [];
    const liveDupPath = path.join(coldStore, 'sessions', 'live-dup.json');
    if (fs.existsSync(liveDupPath)) fs.unlinkSync(liveDupPath);
    const savedColdEntries = unorderedColdEntries.slice();
    unorderedColdEntries.length = 0;
    unorderedColdEntries.push(...savedColdEntries.filter((e) => !e.header || e.header.id !== 'live-dup'));
    const coldForceNoLive = await callCold('/api/dsh-outline-sidebar/global-outline?scope=all&timeWindow=today&filter=all&includeChores=1&forceSync=1&lang=en');
    const forceNoLiveIds = coldForceNoLive.json.value.board.blocks.map((b) => b.sourceSessionId);
    assert(forceNoLiveIds.includes('cold-16'), 'forceSync expands cold discovery cap to 16');
    assert(!forceNoLiveIds.includes('cold-17'), 'forceSync caps cold discovery at 16 (excludes cold-17)');
    coldSessionsSvc.list = () => [liveSess];

    persistMode = 'throw';
    const coldErr = await callCold('/api/dsh-outline-sidebar/global-outline?scope=all&timeWindow=today&filter=all&includeChores=1&forceSync=1&lang=en');
    assert.equal(coldErr.status, 200, 'sessionPersistence.list() throwing degrades gracefully to 200');

    fs.writeFileSync(
      path.join(coldStore, 'sessions', 'cold_alias_01.json'),
      JSON.stringify({
        sessionId: 'cold_alias_01',
        title: 'Sanitized Cached Session',
        workspace: '/repo/alias-cached',
        updatedAt: nowBase + 5000,
        nodes: [{ id: 't1', turn: 1, parentId: null, kind: 'turn', title: 'Sanitized real node', status: 'DONE' }]
      })
    );
    fs.writeFileSync(
      path.join(coldStore, 'outside-secret.json'),
      JSON.stringify({
        sessionId: 'outside-secret',
        title: 'Outside Decoy',
        workspace: '/repo/outside',
        updatedAt: nowBase + 4000,
        nodes: [{ id: 't1', turn: 1, parentId: null, kind: 'turn', title: 'Outside decoy', status: 'DONE' }]
      })
    );
    persistMode = 'ok';
    unorderedColdEntries.length = 0;
    unorderedColdEntries.push(
      { header: { id: 'cold/alias:01', cwd: '/repo/alias', createdAt: nowBase + 5000 } },
      { header: { id: '../outside-secret', cwd: '/repo/trav', createdAt: nowBase + 4000 } }
    );
    coldSessionsSvc.list = () => [];
    const coldSanitized = await callCold('/api/dsh-outline-sidebar/global-outline?scope=all&timeWindow=today&filter=all&includeChores=1&lang=en');
    assert.equal(coldSanitized.status, 200, 'Sanitized cold ID global-outline returns 200');
    const sanitizedIds = coldSanitized.json.value.board.blocks.map((b) => b.sourceSessionId);
    assert(sanitizedIds.includes('cold_alias_01'), 'Keeps persisted sanitized session');
    assert(!sanitizedIds.includes('cold/alias:01'), 'Skips duplicate cold placeholder when sanitized persisted file exists');
    const sanitizedBlock = coldSanitized.json.value.board.blocks.find((b) => b.sourceSessionId === 'cold_alias_01');
    assert.equal(sanitizedBlock.title, 'Sanitized Cached Session', 'Uses cached persisted session for sanitized id');
    assert(sanitizedIds.includes('../outside-secret'), 'Traversal-like cold id stays inside sessions/ and does not match parent outside-secret.json');
  } finally {
    if (prevColdEnv === undefined) delete process.env.DSH_OUTLINE_DATA_DIR;
    else process.env.DSH_OUTLINE_DATA_DIR = prevColdEnv;
    fs.rmSync(coldStore, { recursive: true, force: true });
  }
}
assert.equal(tabType.keepMounted, true);
assert.equal(tabType.guide[0].id, 'outline');
assert.equal(tabType.guide[0].commandId, 'outline.toggle');
assert.equal(tabType.guide[0].title(), 'Whiteboard');
assert.equal(typeof tabType.guide[0].description(), 'string');
assert.equal(typeof tabType.guide[0].order, 'number');
assert(['extension', undefined].includes(tabType.priority));

const staleNode = { isStale: true, staleFiles: ['src/editor.js'] };
clearReverifiedStaleness([staleNode], [{ command: 'git status', isOk: true }]);
assert.equal(staleNode.isStale, true);
clearReverifiedStaleness([staleNode], [{ command: 'npm test', isOk: true }]);
assert.equal(staleNode.isStale, false);

const tree = { nodes: [
  { id: 'a', parentId: null },
  { id: 'b', parentId: 'a' },
  { id: 'c', parentId: 'b' },
  { id: 'd', parentId: null }
] };
applyRegroupMappings(tree, [{ id: 'a', parentId: 'd' }]);
assert.equal(tree.nodes[0].parentId, null);
assert.equal(getNodeDepth(tree.nodes, 'c'), 2);

// Shared 8-status model (lib/status.mjs) tests + legacy alias compatibility
assert.equal(STATUSES.length, 8, 'Streamlined 8 canonical statuses present');
assert.equal(MODEL_STATUSES.length, 8, 'MODEL_STATUSES matches all 8 canonical statuses');
for (const key of STATUSES) {
  assert(STATUS_INFO[key].color.startsWith('#'), `Status ${key} has hex color`);
}
assert.equal(normalizeStatus('TODOFORAI'), 'TODO');
assert.equal(normalizeStatus('todo4ai'), 'TODO');
assert.equal(normalizeStatus('QUEUED'), 'TODO');
assert.equal(normalizeStatus('SUSPENDED'), 'PAUSED');
assert.equal(normalizeStatus('DELEGATED'), 'DOING');
assert.equal(normalizeStatus('REWORK'), 'TOREVIEW');
assert.equal(normalizeStatus('WAITING'), 'NEEDOK');
assert.equal(normalizeStatus('UNCLEAR'), 'NEEDOK');
assert.equal(normalizeStatus('HITLIMIT'), 'ERRORED');
assert.equal(normalizeStatus('FAILED'), 'ERRORED');
assert.equal(normalizeStatus('YES'), 'DONE');
assert.equal(normalizeStatus('NO'), 'CANCELLED');
assert.equal(normalizeStatus('SKIP'), 'CANCELLED');
assert.equal(normalizeStatus('canceled'), 'CANCELLED');
assert.equal(normalizeStatus('in-progress'), 'DOING');
assert.equal(normalizeStatus('running'), 'DOING');
assert.equal(normalizeStatus('wait'), 'NEEDOK');
assert.equal(normalizeStatus('need review'), 'TOREVIEW');
assert.equal(normalizeStatus('error'), 'ERRORED');
assert.equal(normalizeStatus('killed'), 'CANCELLED');
assert.equal(nextStatus('TODO'), 'DOING');
assert.equal(nextStatus('DOING'), 'DONE');
assert.equal(nextStatus('TOREVIEW'), 'DONE');
assert.equal(nextStatus('DONE'), 'TODO');
assert.equal(nextStatus('CANCELLED'), 'TODO');
assert.equal(nextStatus('NEEDOK'), 'DOING');

const resolvedSamples = attachResolvedStatuses([
  { id: 'g1', kind: 'turn', isTopicGroup: true, title: 'Group' },
  { id: 's1', parentId: 'g1', kind: 'turn', title: 'Stale', isStale: true, verifiedByCommand: true, conclusion: 'done' },
  { id: 's2', parentId: 'g1', kind: 'turn', title: 'Verified', verifiedByCommand: true, conclusion: 'ok' },
  { id: 's3', parentId: 'g1', kind: 'turn', title: 'FailedCmd', verifiedByCommand: false, commands: [{ command: 'node x.js', isOk: false }], conclusion: 'err' },
  { id: 's4', parentId: 'g1', kind: 'turn', title: 'OpenChoice', openItems: ['是否继续？'], conclusion: 'ask' },
  { id: 'b1', parentId: 's4', kind: 'swarm', title: 'worker', branchMeta: { status: 'running' } }
], { refined: true });
assert.equal(resolvedSamples.find((n) => n.id === 's1').status, 'TOREVIEW', 'Stale node resolves to TOREVIEW');
assert.equal(resolvedSamples.find((n) => n.id === 's2').status, 'DONE', 'Verified node resolves to DONE');
assert.equal(resolvedSamples.find((n) => n.id === 's3').status, 'ERRORED', 'Failed command resolves to ERRORED');
assert.equal(resolvedSamples.find((n) => n.id === 's4').status, 'DOING', 'Turn with running branch resolves to DOING');
assert.equal(resolvedSamples.find((n) => n.id === 'b1').status, 'DOING', 'Running branch resolves to DOING');
assert.equal(resolvedSamples.find((n) => n.id === 'g1').status, 'DOING', 'Topic group rolls up DOING over ERRORED/TOREVIEW/DONE');

const groupErrorRollup = attachResolvedStatuses([
  { id: 'g1e', kind: 'turn', isTopicGroup: true, title: 'ErrorGroup' },
  { id: 'e1', parentId: 'g1e', kind: 'turn', title: 'Stale', isStale: true, conclusion: 'done' },
  { id: 'e2', parentId: 'g1e', kind: 'turn', title: 'Err', commands: [{ command: 'node z.js', isOk: false }], conclusion: 'err' }
], { refined: true });
assert.equal(groupErrorRollup.find((n) => n.id === 'g1e').status, 'ERRORED', 'Topic group rolls up ERRORED over TOREVIEW');

const groupDoingRollup = attachResolvedStatuses([
  { id: 'g2', kind: 'turn', isTopicGroup: true, title: 'ActiveGroup' },
  { id: 'd1', parentId: 'g2', kind: 'turn', title: 'Err', commands: [{ command: 'node y.js', isOk: false }], conclusion: 'err' },
  { id: 'd2', parentId: 'g2', kind: 'turn', title: 'RunningNow' }
], { refined: true });
assert.equal(groupDoingRollup.find((n) => n.id === 'd2').status, 'DOING');
assert.equal(groupDoingRollup.find((n) => n.id === 'g2').status, 'DOING', 'Topic group rolls up DOING over ERRORED');

const latestOpenWait = attachResolvedStatuses([
  { id: 'w1', kind: 'turn', title: 'Wait', openItems: ['Pending external API response'], conclusion: 'waiting' }
], { refined: false });
assert.equal(latestOpenWait[0].status, 'NEEDOK');
const latestNeedOk = attachResolvedStatuses([
  { id: 'n1', kind: 'turn', title: 'Ask', openItems: ['是否提交 PR？'], conclusion: 'asking' }
], { refined: false });
assert.equal(latestNeedOk[0].status, 'NEEDOK');
const latestEditReview = attachResolvedStatuses([
  { id: 'r1', kind: 'turn', title: 'Edited', touchedFiles: ['src/a.js'], conclusion: 'edited' }
], { refined: false });
assert.equal(latestEditReview[0].status, 'DONE', 'Completed latest edited turn resolves to DONE unless stale');

fs.rmSync(tmpDshStore, { recursive: true, force: true });


// ============================================================================
// PART D: Verify OpenAI Codex Desktop Edition (v1.12.0 MCP Apps + SQLite)
// ============================================================================
const codexManifest = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'codex/.codex-plugin/plugin.json'), 'utf8')
);
assert.equal(codexManifest.name, 'outline-sidebar');
assert.equal(codexManifest.version, '1.12.0');
assert.equal(codexManifest.interface.displayName, 'Whiteboard');
assert.equal(codexManifest.skills, './skills/');
assert.equal(codexManifest.mcpServers, './.mcp.json');
assert.equal(codexManifest.extensions['com.openai'].requires_local_executor, true);

const codexMcpJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'codex/.mcp.json'), 'utf8'));
assert(codexMcpJson.mcpServers && codexMcpJson.mcpServers['outline-sidebar']);
assert.deepEqual(codexMcpJson.mcpServers['outline-sidebar'].args, ['--no-warnings', './codex/mcp-server.mjs']);

const codexSkillMd = fs.readFileSync(path.join(ROOT, 'codex/skills/outline/SKILL.md'), 'utf8');
assert.match(codexSkillMd, /^---\nname:\s*outline\n/);
assert(codexSkillMd.includes('outline_open') && codexSkillMd.includes('outline_refine_apply'));

const codexShimJs = fs.readFileSync(path.join(ROOT, 'codex/mcp-app-shim.js'), 'utf8');
const codexShimBundleJs = `${mcpAppBridgeGlobalJs}\n${codexShimJs}`;
assert(!codexShimBundleJs.includes('https://'), 'codex shim + bridge has zero https:// external URLs');
assert(!/http:\/\/(?!localhost\b)/.test(codexShimBundleJs), 'codex shim + bridge has zero external http:// URLs');
for (const token of [
  'ui/initialize',
  'ui/notifications/initialized',
  'ui/message',
  'send: false',
  'openai/files/open',
  'ui/open-link',
  'codex://threads/',
  'outline-host-bind',
  'window.sidecar'
]) {
  assert(codexShimBundleJs.includes(token), `codex shim + bridge includes ${token}`);
}
// Codex shim VM smoke test with shared mcp-app-bridge
{
  const posted = [];
  const dispatched = [];
  let msgHandler = () => {};
  const mockWin = {
    __ANTIGRAVITY_SIDECAR_SEARCH__: '?threadId=codex-t1',
    innerHeight: 600,
    parent: {
      postMessage: (m) => {
        posted.push(m);
        if (m.method === 'ui/initialize') {
          msgHandler({ data: { jsonrpc: '2.0', id: m.id, result: { hostCapabilities: { experimental: { 'openai/message': true } } } } });
        } else if (m.method === 'tools/call' && m.params?.name === 'outline_panel_action') {
          msgHandler({ data: { jsonrpc: '2.0', id: m.id, result: { isError: false, structuredContent: { ok: true, value: { status: 'disabled' } } } } });
        }
      }
    },
    addEventListener: (t, fn) => { if (t === 'message') msgHandler = fn; },
    dispatchEvent: (ev) => { dispatched.push(ev); },
    postMessage: () => {}
  };
  vm.runInNewContext(codexShimBundleJs, {
    window: mockWin,
    document: { title: '', head: { appendChild() {} }, querySelector: () => null, createElement: () => ({}), documentElement: { setAttribute() {}, style: { setProperty() {} } } },
    location: { search: '?threadId=codex-t1' },
    URL, URLSearchParams, CustomEvent: function CustomEvent(t, o) { this.type = t; this.detail = o?.detail; },
    Map, Promise, setTimeout: () => 0, clearTimeout() {}
  });
  await Promise.resolve();
  assert(posted.some((m) => m.method === 'ui/initialize' && m.params?.appInfo?.version === '1.12.0'), 'Codex shim sends ui/initialize with v1.12.0');
  assert.equal(mockWin.sidecar.outlinePluginVersion, codexManifest.version);
  msgHandler({ data: { jsonrpc: '2.0', method: 'ui/notifications/tool-input', params: { arguments: { view: 'global', scope: 'all' } } } });
  assert(dispatched.some((e) => e?.type === 'outline-host-bind' && e.detail?.view === 'global' && e.detail?.scope === 'all'), 'mcp-app-bridge forwards view/scope on tool-input');
  mockWin.sidecar.ui.toggleConversation('child-01');
  assert(posted.some(m => m.method === 'ui/open-link' && m.params?.url === 'codex://threads/child-01'));
  mockWin.sidecar.ui.addArtifactComment({ comment: 'Quote text' });
  assert(posted.some((m) => m.method === 'ui/message' && m.params?._meta?.['openai/message']?.send === false), 'Codex shim sends non-auto-sending ui/message quote');
  const chk = await mockWin.sidecar.fetch('/api/action', { method: 'POST', body: JSON.stringify({ action: 'check_update', force: true }) });
  assert.equal(chk.status, 200, 'Codex shim check_update succeeds via shared bridge');
}

// Parser unit checks: parseCodexThreadItems + parseCodexRolloutJsonl
{
  const readSkill = 'cat /plugins/cache/outline-sidebar-local/outline-sidebar/1.6.2/skills/outline/SKILL.md';
  const readWbSkill = 'cat /plugins/cache/outline-sidebar-local/outline-sidebar/1.12.0/skills/whiteboard/SKILL.md';
  for (const [command, expected] of [[readSkill, 0], [readSkill + ' && npm run verify', 1], [readWbSkill, 0], [readWbSkill + ' && npm run verify', 1], ['cat /repo/notes.md', 1]]) {
    const rows = [
      { type: 'userMessage', content: [{ type: 'text', text: '/outline global' }] },
      { type: 'commandExecution', command, exitCode: 0 },
      { type: 'agentMessage', phase: 'final_answer', text: 'Opened.' }
    ].map(item => ({ turn_id: 'wake', item_json: JSON.stringify(item) }));
    assert.equal(buildNodesFromMessages(parseCodexThreadItems(rows)).length, expected);
  }
  // Rollout JSONL fallback: tool call after assistant text clears finalReply until a terminal reply arrives.
  const { completedTranscriptTurn } = await importRel('lib/session-store.mjs');
  const rolloutLines = [
    JSON.stringify({ type: 'response_item', payload: { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'Run check' }] } }),
    JSON.stringify({ type: 'response_item', payload: { type: 'message', role: 'assistant', phase: 'final_answer', content: [{ type: 'output_text', text: 'Checking' }] } }),
    JSON.stringify({ type: 'response_item', payload: { type: 'custom_tool_call', call_id: 'c1', name: 'exec', input: 'npm test' } })
  ];
  assert.equal(completedTranscriptTurn(buildNodesFromMessages(parseCodexRolloutJsonl(rolloutLines.join('\n')))), 0);
  rolloutLines.push(JSON.stringify({ type: 'response_item', payload: { type: 'message', role: 'assistant', phase: 'final_answer', content: [{ type: 'output_text', text: 'Passed' }] } }));
  assert.equal(completedTranscriptTurn(buildNodesFromMessages(parseCodexRolloutJsonl(rolloutLines.join('\n')))), 1);
}
const codexParsedMsgs = parseCodexThreadItems(
  [
    {
      turn_id: 'turn-1',
      item_type: 'userMessage',
      created_at_ms: 1000,
      item_json: JSON.stringify({
        type: 'userMessage',
        content: [
          { type: 'input_text', text: '# AGENTS.md instructions for /repo\nignore me' },
          { type: 'text', text: 'Fix token refresh race?' }
        ]
      })
    },
    {
      turn_id: 'turn-1',
      item_type: 'agentMessage',
      created_at_ms: 1100,
      item_json: JSON.stringify({ type: 'agentMessage', phase: 'commentary', text: 'Checking files first.' })
    },
    {
      turn_id: 'turn-1',
      item_type: 'fileChange',
      created_at_ms: 1200,
      item_json: JSON.stringify({
        type: 'fileChange',
        status: 'completed',
        changes: [{ path: '/repo/src/auth.mjs', kind: { type: 'update' } }]
      })
    },
    {
      turn_id: 'turn-1',
      item_type: 'commandExecution',
      created_at_ms: 1300,
      item_json: JSON.stringify({
        type: 'commandExecution',
        command: "/bin/zsh -lc 'npm run verify'",
        status: 'completed',
        exitCode: 0
      })
    },
    {
      turn_id: 'turn-1',
      item_type: 'agentMessage',
      created_at_ms: 1400,
      item_json: JSON.stringify({
        type: 'agentMessage',
        phase: 'final_answer',
        text: 'Fixed token refresh mutex and verification passed.'
      })
    },
    {
      turn_id: 'turn-2',
      item_type: 'userMessage',
      created_at_ms: 2000,
      item_json: JSON.stringify({ type: 'userMessage', content: [{ type: 'text', text: 'Tweak auth timeout' }] })
    },
    {
      turn_id: 'turn-2',
      item_type: 'fileChange',
      created_at_ms: 2100,
      item_json: JSON.stringify({
        type: 'fileChange',
        status: 'completed',
        changes: [{ path: '/repo/src/auth.mjs', kind: { type: 'update' } }]
      })
    },
    {
      turn_id: 'turn-2',
      item_type: 'agentMessage',
      created_at_ms: 2200,
      item_json: JSON.stringify({ type: 'agentMessage', phase: 'final_answer', text: 'Adjusted timeout to 10s.' })
    }
  ],
  ['/repo']
);
const codexParsedNodes = buildNodesFromMessages(codexParsedMsgs, ['/repo']);
assert.equal(codexParsedNodes.length, 2, 'Codex thread items produce 2 turns');
assert.equal(codexParsedNodes[0].title, 'Fix token refresh race?');
assert.equal(codexParsedNodes[0].conclusion, 'Fixed token refresh mutex and verification passed.');
assert.equal(codexParsedNodes[0].verifiedByCommand, true, 'Unwrapped /bin/zsh -lc npm run verify marks verified');
assert.equal(codexParsedNodes[0].isStale, true, 'Later edit to src/auth.mjs marks turn 1 stale');
assert.deepEqual(codexParsedNodes[0].touchedFiles, ['src/auth.mjs']);

const codexRolloutSample = [
  { type: 'session_meta', payload: { id: 'r1', cwd: '/repo' } },
  {
    type: 'event_msg',
    payload: {
      type: 'item_completed',
      turn_id: 'rt1',
      started_at_ms: 5000,
      item: { type: 'UserMessage', content: [{ type: 'text', text: '# AGENTS.md instructions for /repo' }] }
    }
  },
  {
    type: 'event_msg',
    payload: {
      type: 'item_completed',
      turn_id: 'rt1',
      started_at_ms: 5050,
      item: { type: 'UserMessage', content: [{ type: 'text', text: 'Check rollout parser' }] }
    }
  },
  {
    type: 'event_msg',
    payload: {
      type: 'item_completed',
      turn_id: 'rt1',
      started_at_ms: 5100,
      item: { type: 'AgentMessage', phase: 'final_answer', text: 'Rollout parsed cleanly.' }
    }
  }
].map((x) => JSON.stringify(x)).join('\n');
const rolloutNodes = buildNodesFromMessages(parseCodexRolloutJsonl(codexRolloutSample, ['/repo']), ['/repo']);
assert.equal(rolloutNodes.length, 1);
assert.equal(rolloutNodes[0].title, 'Check rollout parser');
assert.equal(rolloutNodes[0].conclusion, 'Rollout parsed cleanly.');

// Parallel spawn outputs can arrive out of order, after the next user message.
for (const structured of [false, true]) {
  const response = payload => ({ type: 'response_item', payload });
  const completed = item => ({ type: 'event_msg', payload: { type: 'item_completed', item } });
  const user = content => structured ? completed({ type: 'userMessage', content }) : response({ type: 'message', role: 'user', content });
  const spawn = call_id => response({ type: 'function_call', name: 'spawn_agent', call_id, arguments: JSON.stringify({ message: 'Audit ' + call_id }) });
  const result = (call_id, output) => response({ type: 'function_call_output', call_id, output });
  const lines = [
    user('Run the audits'), spawn('a'), spawn('b'), spawn('missing'), spawn('failed'),
    response({ type: 'function_call', name: 'spawn_agent', call_id: 'opaque', encrypted_content: true,
      arguments: JSON.stringify({ task_name: 'audit', message: 'opaque-content' }) }),
    result('opaque', '{"agent_id":"child-c"}'),
    ...(structured ? [completed({ type: 'collabAgentToolCall', tool: 'spawn_agent', receiverThreadIds: ['child-a'] })] : []),
    user('Check the results'), result('b', '{"agent_id":"child-b"}'), result('a', '{"agent_id":"child-a"}'),
    result('failed', 'spawn failed'), result('unrelated', '{"agent_id":"wrong-thread"}')
  ];
  const turns = buildNodesFromMessages(parseCodexRolloutJsonl(lines.map(x => JSON.stringify(x)).join('\n')));
  assert.deepEqual(turns[0]._subagentCalls?.map(c => [c.conversationId, c.brief]), [['child-a', 'Audit a'], ['child-b', 'Audit b'], ['child-c', 'audit']]);
  assert.equal(turns[1]._subagentCalls?.length || 0, 0);
}

{
  const { attachCodexBranchNodes } = await importRel('codex/codex-branches.mjs');
  const user = content => ({ type: 'userMessage', content });
  const report = { type: 'collabAgentToolCall', agentsStates: { worker: { status: 'completed', message: 'Old result' } } };
  const run = { type: 'collabAgentToolCall', agentsStates: { worker: 'in_progress' } };
  const activity = kind => ({ type: 'subAgentActivity', kind, agentThreadId: 'worker', agentPath: '/root/audit' });
  for (const restart of [run, activity('interacted')]) {
    for (const followup of [[], [user('Check again')]]) {
      const finished = followup.length && restart.kind === 'interacted';
      const items = [user('Audit'), report, ...followup, restart, ...(finished ? [activity('completed')] : [])];
      const rows = items.map((item, i) => ({ item_type: item.type, item_json: JSON.stringify(item), created_at_ms: i + 100 }));
      const turns = buildNodesFromMessages(parseCodexThreadItems(rows));
      const worker = attachCodexBranchNodes(turns, 'unpersisted-parent').find(n => n.kind === 'subagent');
      assert.equal(worker.turn, 1);
      assert.equal(worker.branchMeta.status, finished ? 'done' : 'running');
      assert.equal(worker.conclusion, '', 'A restarted agent must not repeat the previous report');
      assert(!worker.unreadWakeup && !worker.wakeupAt);
      assert(!turns.at(-1)._subagentCalls[0].reportAt);
    }
  }
}

// Regression: multiple userMessages inside one turn_id split into distinct turns,
// and XML question-reply + file-mention wrappers clean up to human-readable text.
const codexMultiMsgInSameTurn = parseCodexThreadItems(
  [
    {
      turn_id: 'shared-turn',
      item_type: 'userMessage',
      created_at_ms: 1000,
      item_json: JSON.stringify({
        type: 'userMessage',
        content: [
          {
            type: 'text',
            text: '<send_user_message_question_reply>[{"question":"方式","answer":"直接接入"}]</send_user_message_question_reply>'
          }
        ]
      })
    },
    {
      turn_id: 'shared-turn',
      item_type: 'agentMessage',
      created_at_ms: 1100,
      item_json: JSON.stringify({ type: 'agentMessage', phase: 'final_answer', text: '已按直接接入方案推进。' })
    },
    {
      turn_id: 'shared-turn',
      item_type: 'userMessage',
      created_at_ms: 1200,
      item_json: JSON.stringify({
        type: 'userMessage',
        content: [
          {
            type: 'text',
            text: '\n# Files mentioned by the user:\n\n## clip.png: /tmp/clip.png\nImage attachment: true\n\n## My request:\n另外翻卡界面同步改一下'
          }
        ]
      })
    },
    {
      turn_id: 'shared-turn',
      item_type: 'agentMessage',
      created_at_ms: 1300,
      item_json: JSON.stringify({ type: 'agentMessage', phase: 'final_answer', text: '翻卡界面已同步更新。' })
    }
  ],
  ['/repo']
);
const multiMsgNodes = buildNodesFromMessages(codexMultiMsgInSameTurn, ['/repo']);
assert.equal(multiMsgNodes.length, 2, 'Two userMessages sharing one turn_id must split into 2 turns');
assert.equal(multiMsgNodes[0].title, '直接接入');
assert(!multiMsgNodes[0].userPreview.includes('<send_user_message_question_reply>'), 'No raw question_reply XML tag leaks into userPreview');
assert.equal(multiMsgNodes[0].conclusion, '已按直接接入方案推进。');
assert.equal(multiMsgNodes[1].title, '另外翻卡界面同步改一下');
assert(!multiMsgNodes[1].userPreview.includes('Files mentioned by the user'), 'No file-mention wrapper leaks into userPreview');
assert.equal(multiMsgNodes[1].conclusion, '翻卡界面已同步更新。');

// Isolated SQLite fixture (state_5.sqlite + thread_history_1.sqlite)
const tmpCodexHome = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-home-verify-'));
fs.writeFileSync(path.join(tmpCodexHome, 'config.toml'), 'localeOverride = "zh-CN"\n', 'utf8');
const tmpCodexData = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-data-verify-'));
const { DatabaseSync } = await import('node:sqlite');

const stateDb = new DatabaseSync(path.join(tmpCodexHome, 'state_5.sqlite'));
stateDb.exec(`
  CREATE TABLE threads (
    id TEXT PRIMARY KEY,
    rollout_path TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL DEFAULT 0,
    created_at_ms INTEGER,
    updated_at_ms INTEGER,
    cwd TEXT NOT NULL DEFAULT '',
    title TEXT NOT NULL DEFAULT '',
    first_user_message TEXT NOT NULL DEFAULT '',
    model TEXT,
    agent_nickname TEXT,
    agent_role TEXT,
    thread_source TEXT,
    archived INTEGER NOT NULL DEFAULT 0,
    attached_thread_parent_id TEXT
  );
  CREATE TABLE thread_spawn_edges (
    parent_thread_id TEXT NOT NULL,
    child_thread_id TEXT NOT NULL PRIMARY KEY,
    status TEXT NOT NULL
  );
`);
const insThread = stateDb.prepare(
  'INSERT INTO threads (id, created_at, updated_at, created_at_ms, updated_at_ms, cwd, title, first_user_message, model, agent_nickname, agent_role, thread_source, archived, attached_thread_parent_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)'
);
insThread.run('thread-codex-a', 100, 200, 100000, 200000, '/workspace/codex-a', 'Thread A Auth Task', 'Fix PKCE in Codex?', 'gpt-6.3-astra', null, null, 'user', null);
insThread.run('thread-codex-b', 110, 300, 110000, 300000, '/workspace/codex-b', 'Thread B Unrelated', 'Thread B task only', 'gpt-6-luna', null, null, 'user', null);
insThread.run('thread-codex-sub', 150, 250, 150000, 250000, '/workspace/codex-a', 'Subagent Audit', 'Audit PKCE code paths', 'gpt-6-luna', 'auditor', 'researcher', 'subagent', null);
stateDb.prepare('INSERT INTO thread_spawn_edges (parent_thread_id, child_thread_id, status) VALUES (?, ?, ?)').run('thread-codex-a', 'thread-codex-sub', 'completed');
stateDb.close();

const histDb = new DatabaseSync(path.join(tmpCodexHome, 'thread_history_1.sqlite'));
histDb.exec(`
  CREATE TABLE thread_items (
    thread_id TEXT NOT NULL,
    turn_id TEXT NOT NULL,
    item_id TEXT NOT NULL,
    rollout_ordinal INTEGER NOT NULL,
    created_at_ms INTEGER NOT NULL,
    item_json TEXT NOT NULL,
    item_type TEXT NOT NULL DEFAULT '',
    PRIMARY KEY (thread_id, turn_id, item_id)
  );
  CREATE TABLE thread_history_projection_state (
    thread_id TEXT PRIMARY KEY,
    next_rollout_byte_offset INTEGER NOT NULL,
    next_rollout_ordinal INTEGER NOT NULL,
    items_revision TEXT
  );
`);
const insItem = histDb.prepare(
  'INSERT INTO thread_items (thread_id, turn_id, item_id, rollout_ordinal, created_at_ms, item_json, item_type) VALUES (?, ?, ?, ?, ?, ?, ?)'
);
insItem.run('thread-codex-a', 'ta1', 'i1', 1, 100000, JSON.stringify({ type: 'userMessage', content: [{ type: 'text', text: 'Fix PKCE in Codex?' }] }), 'userMessage');
insItem.run('thread-codex-a', 'ta1', 'i2', 2, 105000, JSON.stringify({ type: 'fileChange', status: 'completed', changes: [{ path: '/workspace/codex-a/src/pkce.mjs', kind: { type: 'update' } }] }), 'fileChange');
insItem.run('thread-codex-a', 'ta1', 'i3', 3, 110000, JSON.stringify({ type: 'commandExecution', command: "/bin/zsh -lc 'npm test'", status: 'completed', exitCode: 0 }), 'commandExecution');
insItem.run('thread-codex-a', 'ta1', 'i4', 4, 120000, JSON.stringify({ type: 'agentMessage', phase: 'final_answer', text: 'PKCE fixed and tests pass.' }), 'agentMessage');
insItem.run('thread-codex-b', 'tb1', 'j1', 1, 200000, JSON.stringify({ type: 'userMessage', content: [{ type: 'text', text: 'Thread B task only' }] }), 'userMessage');
insItem.run('thread-codex-b', 'tb1', 'j2', 2, 210000, JSON.stringify({ type: 'agentMessage', phase: 'final_answer', text: 'Thread B conclusion.' }), 'agentMessage');
insItem.run('thread-codex-sub', 'ts1', 'k1', 1, 155000, JSON.stringify({ type: 'agentMessage', phase: 'final_answer', text: 'PKCE verifier entropy verified.' }), 'agentMessage');
histDb.prepare('INSERT INTO thread_history_projection_state VALUES (?, ?, ?, ?)').run('thread-codex-a', 100, 5, 'rev1');
histDb.prepare('INSERT INTO thread_history_projection_state VALUES (?, ?, ?, ?)').run('thread-codex-b', 100, 3, 'rev1');
histDb.close();

const codexEnv = {
  ...process.env,
  CODEX_THREAD_ID: '',
  OUTLINE_CODEX_HOME: tmpCodexHome,
  OUTLINE_CODEX_DATA_DIR: tmpCodexData,
  OUTLINE_CODEX_NO_LISTEN: '1'
};

process.env.OUTLINE_CODEX_HOME = tmpCodexHome;
process.env.OUTLINE_CODEX_DATA_DIR = tmpCodexData;
process.env.OUTLINE_CODEX_NO_LISTEN = '1';
const codexStore = await importRel('codex/codex-store.mjs');
const codexRefiner = await importRel('codex/codex-refine-llm.mjs');

assert.throws(() => codexStore.requireThreadId(''));
assert.throws(() => codexStore.requireThreadId('auto'));
assert.throws(() => codexStore.requireThreadId('current'));
assert.throws(() => codexStore.requireThreadId('default'));

const syncedA = codexStore.backfillCodexOutline('thread-codex-a');
assert.equal(syncedA.conversationId, 'thread-codex-a');
assert.equal(syncedA.hostLocale, 'zh', 'buildCodexOutlinePayload reads localeOverride = "zh-CN" as hostLocale zh');
assert.equal(syncedA.nodes.some((n) => n.kind === 'subagent' && n.branchMeta.conversationId === 'thread-codex-sub'), true, 'Parent attaches spawned subagent branch');
assert.equal(syncedA.nodes[0].verifiedByCommand, true);
{
  const { completedTranscriptTurn } = await importRel('lib/session-store.mjs');
  const { buildNodesFromMessages } = await importRel('lib/outline-core.mjs');
  for (const phase of ['commentary', 'final_answer']) {
    const rows = [
      { turn_id: 'a', item_json: JSON.stringify({ type: 'userMessage', content: [{ type: 'text', text: 'Inspect this file' }] }) },
      { turn_id: 'a', item_json: JSON.stringify({ type: 'agentMessage', phase, text: 'Inspected' }) }
    ];
    const turns = buildNodesFromMessages(parseCodexThreadItems(rows));
    assert.equal(completedTranscriptTurn(turns), phase === 'final_answer' ? 1 : 0);
    const running = parseCodexThreadItems(rows, [], { a: { status: 'in_progress' } });
    assert.equal(completedTranscriptTurn(buildNodesFromMessages(running)), 0);
  }
}

const syncedSub = codexStore.buildCodexOutlinePayload(codexStore.loadCodexSession('thread-codex-sub'));
assert.equal(syncedSub.swarmParent && syncedSub.swarmParent.coordinatorId, 'thread-codex-a', 'Child thread exposes parent back-link');

codexStore.updateCodexNodeFlags('thread-codex-a', 't1', { pinned: true, importance: 3, status: 'PAUSED' });
await assert.rejects(
  () => codexRefiner.refineCodexSessionWithLightweightModel('thread-codex-a', { runner: async () => JSON.stringify({ sessionTitle: '', topics: [] }) }),
  'Empty topics refine must reject without wiping nodes'
);
assert.equal(codexStore.loadCodexSession('thread-codex-a').nodes.length >= 2, true);

assert.deepEqual(syncedA.liveTurn, { turn: 1, complete: true, pending: true });
{
  const auto = { id: 'panel-A', turn: 1, after: 0 };
  const saved = codexStore.loadCodexSession('thread-codex-a');
  const cancelled = codexRefiner.refineCodexSessionWithLightweightModel('thread-codex-a', {
    auto,
    runner: async (prompt, model, hooks) => {
      assert.equal(codexRefiner.controlAutoRefine('thread-codex-b', auto.id, true), false);
      assert.equal(codexRefiner.controlAutoRefine('thread-codex-a', 'panel-B', true), false);
      assert.equal(codexRefiner.controlAutoRefine('thread-codex-a', auto.id, true), true);
      assert(hooks.signal.aborted);
      return JSON.stringify({ topics: [{ title: 'Late response', sourceTurns: [1] }] });
    }
  });
  await assert.rejects(cancelled, /abort/i);
  assert.deepEqual(codexStore.loadCodexSession('thread-codex-a'), saved, 'Late results after close cannot overwrite the outline');
}
const refinedA = await codexRefiner.refineCodexSessionWithLightweightModel('thread-codex-a', {
  runner: async () =>
    JSON.stringify({
      sessionTitle: 'PKCE Auth',
      topics: [
        {
          title: 'PKCE Fixes',
          sourceTurns: [],
          status: '',
          question: '',
          conclusion: '',
          openItems: [],
          children: [
            {
              title: 'Fix PKCE in Codex?',
              sourceTurns: [1],
              status: 'DONE',
              question: 'Fix PKCE in Codex?',
              conclusion: 'PKCE fixed and audited.',
              openItems: [],
              children: []
            }
          ]
        }
      ]
    })
});
assert.equal(refinedA.refined, true);
assert.equal(refinedA.title, 'PKCE Auth');
const refChildA = refinedA.nodes.find((n) => n.title === 'Fix PKCE in Codex?');
assert(refChildA && refChildA.pinned === true && refChildA.importance === 3 && refChildA.status === 'PAUSED', 'Refine preserves pinned/importance/manual status');
assert.equal(refinedA.nodes.some((n) => n.kind === 'subagent'), true, 'Refine re-attaches subagent branch');

// Codex Hook Handler tests
const hookStartRes = spawnSync('node', ['--no-warnings', './codex/codex-hook-handler.mjs'], {
  cwd: ROOT,
  env: codexEnv,
  input: JSON.stringify({ hook_event_name: 'SessionStart', session_id: 'thread-codex-a', cwd: '/workspace/codex-a' }),
  encoding: 'utf8',
  windowsHide: true
});
assert.equal(hookStartRes.status, 0);
const hookStartJson = JSON.parse(hookStartRes.stdout.trim());
assert(
  hookStartJson.hookSpecificOutput &&
    hookStartJson.hookSpecificOutput.additionalContext.includes('thread-codex-a'),
  'SessionStart hook injects exact threadId'
);

const hookPostRes = spawnSync('node', ['--no-warnings', './codex/codex-hook-handler.mjs'], {
  cwd: ROOT,
  env: codexEnv,
  input: JSON.stringify({
    hook_event_name: 'PostToolUse',
    session_id: 'thread-codex-b',
    cwd: '/workspace/codex-b',
    tool_name: 'Bash',
    tool_input: { command: 'npm test' },
    tool_response: 'ok'
  }),
  encoding: 'utf8',
  windowsHide: true
});
assert.equal(hookPostRes.status, 0);
assert.deepEqual(JSON.parse(hookPostRes.stdout.trim()), {});

// Codex MCP Apps stdio server checks (must have zero stderr!)
const codexMcpRes = await new Promise((resolve, reject) => {
  const proc = spawn('node', ['--no-warnings', './codex/mcp-server.mjs'], {
    cwd: ROOT,
    env: { ...codexEnv, OUTLINE_CODEX_NO_LISTEN: '' },
    windowsHide: true
  });
  const out = [];
  let buf = '';
  let stderr = '';
  proc.stdout.on('data', (chunk) => {
    buf += chunk.toString('utf8');
    let idx;
    while ((idx = buf.indexOf('\n')) !== -1) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (line) out.push(JSON.parse(line));
    }
    if (out.length === 8) {
      proc.kill();
      resolve({ out, stderr });
    }
  });
  proc.stderr.on('data', (d) => {
    stderr += d.toString('utf8');
  });
  proc.on('error', reject);
  const reqs = [
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25' } },
    { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} },
    { jsonrpc: '2.0', id: 3, method: 'resources/list', params: {} },
    { jsonrpc: '2.0', id: 4, method: 'resources/read', params: { uri: 'ui://outline-sidebar/panel-v1' } },
    { jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'outline_panel', arguments: {} } },
    { jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'outline_open', arguments: { threadId: 'thread-codex-b' } } },
    { jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'outline_get', arguments: {} } },
    { jsonrpc: '2.0', id: 8, method: 'tools/call', params: { name: 'outline_panel_get', arguments: { threadId: 'thread-codex-b', sync: true } } }
  ];
  for (const r of reqs) proc.stdin.write(`${JSON.stringify(r)}\n`);
});

assert.equal(codexMcpRes.stderr.trim(), '', `Codex MCP server emitted unexpected stderr: ${codexMcpRes.stderr}`);
const cReplies = codexMcpRes.out;
assert.equal(cReplies[0].result.serverInfo.version, '1.12.0');
const codexTools = cReplies[1].result.tools;
assert.equal(codexTools.length, 13, 'Codex MCP server exposes 13 tools');
assert(codexTools.some((t) => t.name === 'outline_panel_global_get'), 'Codex MCP server exposes outline_panel_global_get');
const panelTool = codexTools.find((t) => t.name === 'outline_panel');
assert.deepEqual(panelTool._meta['openai/ui'].entrypoints, [{ type: 'thread' }]);
assert.deepEqual(panelTool._meta.ui.visibility, ['app']);
const openTool = codexTools.find((t) => t.name === 'outline_open');
assert.equal(openTool._meta.ui.resourceUri, 'ui://outline-sidebar/panel-v1');
assert.equal(cReplies[2].result.resources[0].mimeType, 'text/html;profile=mcp-app');
const panelResItem = cReplies[3].result.contents[0];
assert.equal(panelResItem.mimeType, 'text/html;profile=mcp-app');
assert.equal(panelResItem._meta['openai/ui'].preferredDisplayMode, 'fullscreen');
assert(!panelResItem.text.includes('/preload.js'), 'Assembled Codex HTML inlines shim instead of /preload.js');
assert(!panelResItem.text.includes('https://'), 'Assembled Codex HTML contains zero https:// URLs');
assert(!/http:\/\/(?!localhost\b)/.test(panelResItem.text.replaceAll('xmlns="http://www.w3.org/2000/svg"', '')), 'Assembled Codex HTML contains zero external http:// URLs');
assert.equal(cReplies[4].result.structuredContent.conversationId, '', 'Static outline_panel {} does NOT guess latest thread');
assert.equal(cReplies[4].result.structuredContent.hostLocale, 'zh', 'outline_panel returns hostLocale zh');
assert.equal(cReplies[4].result.structuredContent.threads.length, 2, 'Static outline_panel {} returns recent user threads (excludes subagent)');
assert.equal(cReplies[5].result.structuredContent.conversationId, 'thread-codex-b');
assert.equal(cReplies[5].result.structuredContent.hostLocale, 'zh', 'outline_open returns hostLocale zh');
assert.equal(cReplies[6].result.isError, true, 'outline_get without threadId returns isError: true');
assert.equal(cReplies[7].result.structuredContent.value.conversationId, 'thread-codex-b');
assert.equal(cReplies[7].result.structuredContent.value.hostLocale, 'zh', 'outline_panel_get returns hostLocale zh');
assert.equal(cReplies[7].result.structuredContent.value.nodes[0].title, 'Thread B task only');

// Regression suite for Codex Desktop native signals, ghost/internal filtering,
// worktree normalization, SQLite JSON1 projection, and refined-session live tail sync.
const tmpCodexAdvHome = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-adv-home-'));
const tmpCodexAdvData = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-adv-data-'));
const advStateDb = new DatabaseSync(path.join(tmpCodexAdvHome, 'state_5.sqlite'));
advStateDb.exec(`
  CREATE TABLE threads (
    id TEXT PRIMARY KEY,
    rollout_path TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL DEFAULT 0,
    created_at_ms INTEGER,
    updated_at_ms INTEGER,
    cwd TEXT NOT NULL DEFAULT '',
    title TEXT NOT NULL DEFAULT '',
    first_user_message TEXT NOT NULL DEFAULT '',
    model TEXT,
    agent_nickname TEXT,
    agent_role TEXT,
    agent_path TEXT,
    source TEXT,
    thread_source TEXT,
    has_user_event INTEGER NOT NULL DEFAULT 1,
    tokens_used INTEGER NOT NULL DEFAULT 0,
    archived INTEGER NOT NULL DEFAULT 0,
    attached_thread_parent_id TEXT
  );
  CREATE TABLE thread_spawn_edges (
    parent_thread_id TEXT NOT NULL,
    child_thread_id TEXT NOT NULL PRIMARY KEY,
    status TEXT NOT NULL
  );
  CREATE TABLE thread_attachments (
    id TEXT PRIMARY KEY,
    thread_id TEXT NOT NULL,
    attachment_type TEXT NOT NULL,
    identity_key TEXT NOT NULL,
    payload TEXT NOT NULL,
    created_at INTEGER NOT NULL DEFAULT 0
  );
`);
const insAdvThread = advStateDb.prepare(
  'INSERT INTO threads (id, created_at, updated_at, created_at_ms, updated_at_ms, cwd, title, first_user_message, model, agent_nickname, agent_role, agent_path, source, thread_source, has_user_event, tokens_used, archived, attached_thread_parent_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)'
);
insAdvThread.run('adv-parent', 100, 200, 100000, 200000, '/workspace/repo', 'Adv Parent', 'Task 1', 'gpt-6.3-astra', null, null, null, 'vscode', 'user', 1, 5000, null);
insAdvThread.run('adv-sub-spawn', 110, 180, 110000, 180000, '/workspace/repo', 'Audit sub', 'Audit auth flow', 'gpt-6-luna', 'auditor', 'researcher', '/root/auditor', '{"subagent":{"thread_spawn":{"parent_thread_id":"adv-parent"}}}', 'subagent', 0, 1200, null);
insAdvThread.run('adv-ghost', 120, 120, 120000, 120000, '/workspace/repo', '', '', 'gpt-6.3-astra', null, null, null, 'vscode', 'user', 0, 0, 'adv-parent');
insAdvThread.run('adv-guardian', 130, 300, 130000, 300000, '/workspace/repo', 'Guardian review', '', 'codex-auto-review', null, null, null, '{"subagent":{"other":"guardian"}}', 'guardian_review', 0, 900, null);
insAdvThread.run('adv-exec', 140, 310, 140000, 310000, '/workspace/repo', 'Ephemeral exec', 'Reply OK', 'gpt-6-luna', null, null, null, 'exec', 'user', 1, 100, null);
insAdvThread.run('adv-live', 150, 320, 150000, 320000, '/workspace/repo', 'Live Sync Thread', 'Start live', 'gpt-6.3-astra', null, null, null, 'vscode', 'user', 1, 200, null);
advStateDb.prepare('INSERT INTO thread_attachments VALUES (?, ?, ?, ?, ?, ?)').run(
  'att-wt-1',
  'adv-parent',
  'worktree',
  '/tmp/wt/repo',
  JSON.stringify({ root: '/tmp/wt/repo', workspaceRoot: '/tmp/wt/repo' }),
  100
);
advStateDb.close();

const advHistDb = new DatabaseSync(path.join(tmpCodexAdvHome, 'thread_history_1.sqlite'));
advHistDb.exec(`
  CREATE TABLE thread_turns (
    thread_id TEXT NOT NULL,
    turn_id TEXT NOT NULL,
    rollout_ordinal INTEGER NOT NULL,
    status TEXT NOT NULL,
    error_json TEXT,
    PRIMARY KEY (thread_id, turn_id)
  );
  CREATE TABLE thread_items (
    thread_id TEXT NOT NULL,
    turn_id TEXT NOT NULL,
    item_id TEXT NOT NULL,
    rollout_ordinal INTEGER NOT NULL,
    created_at_ms INTEGER NOT NULL,
    item_json TEXT NOT NULL,
    item_type TEXT NOT NULL DEFAULT '',
    PRIMARY KEY (thread_id, turn_id, item_id)
  );
  CREATE TABLE thread_history_projection_state (
    thread_id TEXT PRIMARY KEY,
    next_rollout_byte_offset INTEGER NOT NULL,
    next_rollout_ordinal INTEGER NOT NULL,
    items_revision TEXT
  );
`);
const insAdvTurn = advHistDb.prepare('INSERT INTO thread_turns (thread_id, turn_id, rollout_ordinal, status, error_json) VALUES (?, ?, ?, ?, ?)');
const insAdvItem = advHistDb.prepare('INSERT INTO thread_items (thread_id, turn_id, item_id, rollout_ordinal, created_at_ms, item_json, item_type) VALUES (?, ?, ?, ?, ?, ?, ?)');
const bigPad = 'x'.repeat(62000);

// adv-parent: turn 1 spawns adv-sub-spawn via collabAgentToolCall; turn 2 edits worktree file + huge output + exits review mode;
// turn 3 shares turn_id across 2 userMessages where the tail hits usage limit (HITLIMIT only on the 2nd segment!).
insAdvTurn.run('adv-parent', 'pt1', 1, 'completed', null);
insAdvTurn.run('adv-parent', 'pt2', 2, 'interrupted', null);
insAdvTurn.run('adv-parent', 'pt3', 3, 'failed', JSON.stringify({ message: "You’ve hit your usage limit. Try again later." }));
insAdvItem.run('adv-parent', 'pt1', 'p1', 1, 100000, JSON.stringify({ type: 'userMessage', content: [{ type: 'text', text: 'Audit auth module' }] }), 'userMessage');
insAdvItem.run('adv-parent', 'pt1', 'p2', 2, 101000, JSON.stringify({ type: 'collabAgentToolCall', tool: 'spawn_agent', receiverThreadIds: ['adv-sub-spawn'], prompt: 'Audit auth paths', agentsStates: { 'adv-sub-spawn': { status: 'completed' } } }), 'collabAgentToolCall');
insAdvItem.run('adv-parent', 'pt1', 'p3', 3, 102000, JSON.stringify({ type: 'plan', text: 'Plan: audit OAuth callbacks and token cache.' }), 'plan');
insAdvItem.run('adv-parent', 'pt2', 'p4', 4, 200000, JSON.stringify({ type: 'userMessage', content: [{ type: 'text', text: 'Edit worktree file' }] }), 'userMessage');
insAdvItem.run('adv-parent', 'pt2', 'p5', 5, 201000, JSON.stringify({ type: 'fileChange', status: 'completed', changes: [{ path: '/tmp/wt/repo/src/wt.mjs', diff: bigPad }] }), 'fileChange');
insAdvItem.run('adv-parent', 'pt2', 'p6', 6, 202000, JSON.stringify({ type: 'commandExecution', command: "/bin/zsh -lc 'npm test'", status: 'completed', exitCode: 0, aggregatedOutput: bigPad }), 'commandExecution');
insAdvItem.run('adv-parent', 'pt2', 'p7', 7, 202500, JSON.stringify({ type: 'mcpToolCall', server: 'cua_repl', tool: 'js', status: 'completed', arguments: { code: 'x' }, result: bigPad }), 'mcpToolCall');
insAdvItem.run('adv-parent', 'pt2', 'p8', 8, 203000, JSON.stringify({ type: 'exitedReviewMode', review: 'Review complete: clean diff.' }), 'exitedReviewMode');
insAdvItem.run('adv-parent', 'pt3', 'p9', 9, 300000, JSON.stringify({ type: 'userMessage', content: [{ type: 'text', text: 'First follow-up in shared turn' }] }), 'userMessage');
insAdvItem.run('adv-parent', 'pt3', 'p10', 10, 301000, JSON.stringify({ type: 'agentMessage', phase: 'final_answer', text: 'First follow-up completed cleanly.' }), 'agentMessage');
insAdvItem.run('adv-parent', 'pt3', 'p11', 11, 302000, JSON.stringify({ type: 'userMessage', content: [{ type: 'text', text: 'Second follow-up hits limit' }] }), 'userMessage');
insAdvItem.run('adv-parent', 'pt3', 'p12', 12, 303000, JSON.stringify({ type: 'agentMessage', phase: 'commentary', text: 'Working on second follow-up…' }), 'agentMessage');
advHistDb.prepare('INSERT INTO thread_history_projection_state VALUES (?, ?, ?, ?)').run('adv-parent', 500, 13, 'arev1');

// adv-sub-spawn edits file + passes npm test
insAdvTurn.run('adv-sub-spawn', 'st1', 1, 'completed', null);
insAdvItem.run('adv-sub-spawn', 'st1', 's1', 1, 111000, JSON.stringify({ type: 'fileChange', status: 'completed', changes: [{ path: '/workspace/repo/src/audit.mjs' }] }), 'fileChange');
insAdvItem.run('adv-sub-spawn', 'st1', 's2', 2, 112000, JSON.stringify({ type: 'commandExecution', command: 'npm test', status: 'completed', exitCode: 0 }), 'commandExecution');
insAdvItem.run('adv-sub-spawn', 'st1', 's3', 3, 113000, JSON.stringify({ type: 'agentMessage', phase: 'final_answer', text: 'Auth audit passed.' }), 'agentMessage');

// adv-live starts inProgress with no conclusion
insAdvTurn.run('adv-live', 'lt1', 1, 'inProgress', null);
insAdvItem.run('adv-live', 'lt1', 'l1', 1, 150000, JSON.stringify({ type: 'userMessage', content: [{ type: 'text', text: 'Start live task' }] }), 'userMessage');
insAdvItem.run('adv-live', 'lt1', 'l2', 2, 151000, JSON.stringify({ type: 'agentMessage', phase: 'commentary', text: 'Analyzing…' }), 'agentMessage');
advHistDb.prepare('INSERT INTO thread_history_projection_state VALUES (?, ?, ?, ?)').run('adv-live', 100, 3, 'lrev1');
advHistDb.close();

process.env.OUTLINE_CODEX_HOME = tmpCodexAdvHome;
process.env.OUTLINE_CODEX_DATA_DIR = tmpCodexAdvData;
const codexDbMod = await importRel('codex/codex-db.mjs');

const recentAdv = codexDbMod.listRecentCodexThreads(20);
assert(recentAdv.every((t) => t.id !== 'adv-guardian' && t.id !== 'adv-exec' && t.id !== 'adv-ghost' && t.id !== 'adv-sub-spawn'), 'listRecentCodexThreads excludes guardian, exec, ghost, and subagent threads');

const advOutline = codexStore.backfillCodexOutline('adv-parent');
const advTurns = advOutline.nodes.filter((n) => !n.isTopicGroup && n.kind !== 'subagent');
assert.equal(advTurns.length, 4, 'adv-parent splits into 4 turns (shared pt3 splits cleanly)');
assert.equal(advTurns[0].conclusion, 'Plan: audit OAuth callbacks and token cache.', 'Plan item populates conclusion when no final_answer');
assert.deepEqual(advTurns[1].touchedFiles, ['src/wt.mjs'], 'Worktree attachment root normalizes touched file path');
assert.equal(advTurns[1].verifiedByCommand, true, 'JSON1 projection preserves verifiedByCommand even with 62KB aggregatedOutput/result');
assert.equal(advTurns[1].conclusion, 'Review complete: clean diff.', 'exitedReviewMode populates conclusion');
assert.equal(advTurns[1].status, 'PAUSED', 'interrupted thread_turns status maps to PAUSED');
assert.equal(advTurns[2].status, 'DONE', 'Earlier segment in shared failed turn_id stays DONE');
assert.equal(advTurns[3].status, 'ERRORED', 'Tail segment in shared failed turn_id maps to ERRORED');

const advSubBranches = advOutline.nodes.filter((n) => n.kind === 'subagent');
assert.equal(advSubBranches.length, 1, 'Discovers source.thread_spawn subagent and excludes ghost attached_thread_parent_id');
assert.equal(advSubBranches[0].branchMeta.conversationId, 'adv-sub-spawn');
assert.equal(advSubBranches[0].parentId, advTurns[0].id, 'collabAgentToolCall attaches subagent to exact launching turn #1');
assert.deepEqual(advSubBranches[0].touchedFiles, ['src/audit.mjs'], 'Child subagent carries touchedFiles');
assert.equal(advSubBranches[0].verifiedByCommand, true, 'Child subagent carries verifiedByCommand');
assert.equal(advSubBranches[0].branchMeta.agentPath, '/root/auditor');

{
  const history = new DatabaseSync(path.join(tmpCodexAdvHome, 'thread_history_1.sqlite'));
  const before = codexDbMod.probeCodexThreadSync('adv-parent').branchSig;
  history.exec("INSERT INTO thread_turns VALUES ('adv-sub-spawn','st2',4,'inProgress',NULL)");
  const resumed = codexStore.syncCodexSession('adv-parent').nodes.find(n => n.kind === 'subagent');
  assert.equal(resumed.branchMeta.status, 'running', 'Live follow-up overrides stale completed spawn state');
  assert.equal(resumed.conclusion, '', 'Earlier final answer must not leak into a new assignment');
  assert.notEqual(codexDbMod.probeCodexThreadSync('adv-parent').branchSig, before, 'Child-only history updates invalidate parent');
  history.exec("UPDATE thread_turns SET status='failed' WHERE turn_id='st2'");
  assert.equal(codexStore.syncCodexSession('adv-parent').nodes.find(n => n.kind === 'subagent').branchMeta.status, 'error');
  history.exec("UPDATE thread_turns SET status='completed' WHERE turn_id='st2'");
  const pendingReport = codexStore.syncCodexSession('adv-parent').nodes.find(n => n.kind === 'subagent');
  assert.equal(pendingReport.conclusion, '', 'Wait for the latest turn result even after status completes');
  history.prepare('INSERT INTO thread_items (thread_id, turn_id, item_id, rollout_ordinal, created_at_ms, item_json, item_type) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run('adv-sub-spawn', 'st2', 's4', 5, 160000, JSON.stringify({type: 'agentMessage', phase: 'final_answer', text: 'Second result'}), 'agentMessage');
  history.close();
  const done = codexStore.syncCodexSession('adv-parent').nodes.find(n => n.kind === 'subagent');
  assert.equal(done.conclusion, 'Second result');
  assert.equal(done.wakeupAt, 160000, 'Read state follows the report time, not unrelated thread metadata');
  const receipts = new DatabaseSync(path.join(tmpCodexAdvHome, 'state_5.sqlite'));
  receipts.exec("CREATE TABLE thread_read_receipts (thread_id TEXT PRIMARY KEY, first_unread_turn TEXT, last_published_turn TEXT)");
  receipts.exec("INSERT INTO thread_read_receipts VALUES ('adv-sub-spawn', NULL, 'st2')");
  receipts.close();
  const read = codexStore.syncCodexSession('adv-parent').nodes.find(n => n.kind === 'subagent');
  assert(!read.unreadWakeup, 'Native Codex read receipt clears the report without changing the parent');
}

// Verify refined session updates tail node in-place when same turn count transitions inProgress -> completed
codexStore.backfillCodexOutline('adv-live');
codexStore.updateCodexNodeFlags('adv-live', 't1', { pinned: true });
const advLiveRefined = codexStore.refineCodexOutline('adv-live', [
  { title: 'Live Group', children: [{ title: 'Start live task', sourceTurns: [1], status: 'DOING', conclusion: '' }] }
]);
const liveTailBefore = advLiveRefined.nodes.find((n) => !n.isTopicGroup);
assert.equal(liveTailBefore.status, 'DOING');
assert.equal(liveTailBefore.pinned, true);

const advHistDb2 = new DatabaseSync(path.join(tmpCodexAdvHome, 'thread_history_1.sqlite'));
advHistDb2.prepare("UPDATE thread_turns SET status = 'completed' WHERE thread_id = 'adv-live' AND turn_id = 'lt1'").run();
advHistDb2.prepare('INSERT INTO thread_items (thread_id, turn_id, item_id, rollout_ordinal, created_at_ms, item_json, item_type) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
  'adv-live',
  'lt1',
  'l3',
  3,
  152000,
  JSON.stringify({ type: 'agentMessage', phase: 'final_answer', text: 'Live task finished cleanly.' }),
  'agentMessage'
);
advHistDb2.prepare("UPDATE thread_history_projection_state SET next_rollout_ordinal = 4, items_revision = 'lrev2' WHERE thread_id = 'adv-live'").run();
advHistDb2.close();

const liveSyncedAfter = codexStore.buildCodexOutlinePayload(codexStore.syncCodexSession('adv-live'));
const liveTailAfter = liveSyncedAfter.nodes.find((n) => !n.isTopicGroup);
assert.equal(liveTailAfter.conclusion, 'Live task finished cleanly.', 'Refined session updates blank tail conclusion in-place');
assert.equal(liveTailAfter.status, 'DONE', 'Refined session updates tail status in-place from DOING to DONE');
assert.equal(liveTailAfter.pinned, true, 'Live tail update preserves pinned flag');

fs.rmSync(tmpCodexAdvHome, { recursive: true, force: true });
fs.rmSync(tmpCodexAdvData, { recursive: true, force: true });
fs.rmSync(tmpCodexHome, { recursive: true, force: true });
fs.rmSync(tmpCodexData, { recursive: true, force: true });

// Verify all unified modules import cleanly
for (const rel of [
  'lib/ruler.mjs',
  'lib/turn-builder.mjs',
  'lib/parsers/agy-transcript.mjs',
  'lib/parsers/codex-transcript.mjs',
  'lib/branch-utils.mjs',
  'lib/session-store.mjs',
  'lib/mcp-transport.mjs'
]) {
  const mod = await importRel(rel);
  assert(Object.keys(mod).length > 0, `Unified module exports symbols: ${rel}`);
}

// Verify unified lib/ruler.mjs view model (topic grouping, branch clustering, compaction cuts, Scheme A context usage)
{
  const rulerMod = await importRel('lib/ruler.mjs');
  const sampleNodes = [
    { id: 'g1', turn: 0, parentId: null, isTopicGroup: true, kind: 'turn', title: 'Topic 1', status: 'DONE' },
    { id: 'n1', turn: 1, parentId: 'g1', kind: 'turn', title: 'First', status: 'DONE', touchedFiles: ['a.js'] },
    { id: 'n2', turn: 2, parentId: 'g1', kind: 'turn', title: 'Second', status: 'DONE', isStale: true, pinned: true, importance: 2 },
    { id: 'g2', turn: 0, parentId: null, isTopicGroup: true, kind: 'turn', title: 'Topic 2', status: 'DOING' },
    { id: 'n3', turn: 3, parentId: 'g2', kind: 'turn', title: 'Dispatch', status: 'DELEGATED' },
    { id: 'b1', turn: 3, parentId: 'n3', kind: 'swarm', title: 'worker-a', status: 'DOING', branchMeta: { status: 'running', model: 'Carbon M' } },
    { id: 'n4', turn: 4, parentId: 'g2', kind: 'turn', title: 'Gate', status: 'NEEDOK' }
  ];
  const model = rulerMod.buildRulerModel(sampleNodes, {
    compactions: [
      { id: 'cp-mid', index: 1, afterTurn: 1, compactedTurns: 1 },
      { id: 'cp-end', index: 2, afterTurn: 2, compactedTurns: 2 }
    ],
    contextUsage: { usedTokens: 174000, maxTokens: 200000, mode: 'exact' }
  });
  assert.equal(model.items.length, 5, 'ruler.items excludes synthetic topic groups');
  assert.equal(model.latestNodeId, 'n4', 'ruler.latestNodeId points to last item');
  assert.equal(model.stats.topicsCount, 2, 'ruler.stats.topicsCount counts root topics');
  assert.equal(model.stats.realTurnsCount, 4, 'ruler.stats.realTurnsCount excludes groups and branches');
  assert.equal(model.stats.compactedCount, 2, 'ruler.stats.compactedCount marks turns <= latest compaction');
  assert.equal(model.stats.pinnedCount, 1, 'ruler.stats.pinnedCount counts explicitly pinned items');
  assert.equal(model.items[1].effectiveStatus, 'TOREVIEW', 'stale node resolves to TOREVIEW effectiveStatus');
  assert.equal(model.items[1].compacted, true, 'turn #2 is compacted');
  assert.equal(model.items[3].compacted, false, 'branch under turn #3 is not compacted');
  assert.equal(model.entries[0].kind, 'group', 'first entry is topic group 1');
  assert.equal(model.entries[0].isCompactedGroup, true, 'group 1 fully compacted');
  assert(model.entries[0].items.some((x) => x.kind === 'compaction' && x.compaction.id === 'cp-mid' && !x.isLatest), 'intra-topic compaction inserted inline and marked older');
  assert.equal(model.entries[1].kind, 'compaction', 'inter-topic compaction trails group 1');
  assert.equal(model.entries[1].isLatest, true, 'latest compaction flagged isLatest');
  assert.equal(model.entries[2].items[0].branches.length, 1, 'branch node clustered under parent turn unit');
  assert.equal(model.contextUsage.pct, 87, 'exact context usage pct computed');
  assert.equal(model.contextUsage.level, 'warm', '87% maps to warm level (85-89%)');

  const highCtx = rulerMod.normalizeContextUsage({ usedTokens: 184000, maxTokens: 200000, mode: 'adaptive' });
  assert.equal(highCtx.pct, 92);
  assert.equal(highCtx.level, 'high', '92% maps to high level (>=90%)');

  const agyTokensOnly = rulerMod.normalizeContextUsage({ usedTokens: 375000, maxTokens: 0, mode: 'tokens-only' });
  assert.equal(agyTokensOnly.pct, null, 'tokens-only mode does not invent fake pct');
  assert.equal(agyTokensOnly.level, 'normal', 'tokens-only mode stays neutral');
  assert.equal(agyTokensOnly.usedTokens, 375000);

  // Ensure both payload builders attach payload.ruler and Codex assembler inlines ruler.js
  assert(liveSyncedAfter.ruler && liveSyncedAfter.ruler.items.length >= 1, 'Codex payload includes payload.ruler');
  const codexServerMod = await importRel('codex/mcp-server.mjs');
  const assembledHtml = codexServerMod.readAssembledPanelHtml();
  assert(assembledHtml.includes('window.__OUTLINE_RULER__') && !assembledHtml.includes('/* __OUTLINE_RULER__ */'), 'Codex assembled HTML inlines sidecars/outline_pane/ruler.js');
}

// ============================================================================
// PART E: Harness Signals, Density Model & 3-Platform Native Signal Collectors
// ============================================================================
{
  const hsMod = await importRel('lib/harness-signals.mjs');
  const dmMod = await importRel('lib/browser/density-model.mjs');
  const rulerMod = await importRel('lib/ruler.mjs');
  const statusMod = await importRel('lib/status.mjs');

  // 1) Zero imports invariant on lib/browser/density-model.mjs (for zero-build browser wrapping in PR 2)
  const dmSource = fs.readFileSync(path.join(ROOT, 'lib/browser/density-model.mjs'), 'utf8');
  assert(!/^\s*import\s+/m.test(dmSource), 'lib/browser/density-model.mjs has zero import statements');

  // 2) Unified BRANCH_STATUS_MAP & resolveEffectiveStatus
  assert.equal(statusMod.resolveEffectiveStatus({ status: 'DONE', branchMeta: { status: 'needok' } }), 'NEEDOK');
  assert.equal(statusMod.resolveEffectiveStatus({ status: 'TODO', isStale: true, branchMeta: { status: 'running' } }), 'TOREVIEW');
  assert.equal(statusMod.resolveEffectiveStatus({ status: 'SKIP', isStatusManual: true, isStale: true }), 'CANCELLED');
  assert.equal(statusMod.resolveEffectiveStatus({ status: 'CANCELLED', isStatusManual: true, isStale: true }), 'CANCELLED');

  // 3) Harness signals: compactions, zipper quote, artifacts, conflicts, wakeup, gate-first banner
  const hsNodes = [
    { id: 'g1', turn: 0, parentId: null, isTopicGroup: true, kind: 'turn', title: 'Topic A', status: 'DONE' },
    { id: 'n1', turn: 1, parentId: 'g1', kind: 'turn', title: 'Spec', conclusion: 'Done spec.', status: 'DONE', pinned: true, touchedFiles: ['a.js'] },
    { id: 'n2', turn: 2, parentId: 'g1', kind: 'turn', title: 'Impl', conclusion: 'Impl done.', status: 'DONE', isStale: true, staleFiles: ['a.js'] },
    { id: 'g2', turn: 0, parentId: null, isTopicGroup: true, kind: 'turn', title: 'Topic B', status: 'DOING' },
    { id: 'n3', turn: 3, parentId: 'g2', kind: 'turn', title: 'Dispatch', status: 'DELEGATED', gateReason: 'main gate', openItems: ['main open?'] },
    { id: 'b1', turn: 3, parentId: 'n3', kind: 'swarm', title: 'w-a', status: 'DOING', touchedFiles: ['shared.js', 'only-a.js'], branchMeta: { status: 'running', workspace: 'branch' }, unreadWakeup: true, wakeupSummary: '刚回报', wakeupAt: 1000 },
    { id: 'b2', turn: 3, parentId: 'n3', kind: 'swarm', title: 'w-b', status: 'NEEDOK', gateReason: 'approve fuzz', touchedFiles: ['shared.js'], branchMeta: { status: 'needok', workspace: 'share' } },
    { id: 'b3', turn: 3, parentId: 'n3', kind: 'subagent', title: 'w-dead', status: 'CANCELLED', touchedFiles: ['only-a.js'], branchMeta: { status: 'killed' } }
  ];
  const cps = hsMod.normalizeCompactions([
    { id: 'cp-2', index: 2, afterTurn: 2 },
    { id: 'cp-1', index: 1, afterTurn: 1 },
    { id: 'cp-1', index: 9, afterTurn: 1 }
  ]);
  assert.equal(cps.length, 2, 'normalizeCompactions deduplicates by id and sorts');
  assert.equal(cps[0].id, 'cp-1');
  assert.equal(hsMod.isNodeCompacted(hsNodes[1], cps), true);
  assert.equal(hsMod.isNodeCompacted(hsNodes[4], cps), false);
  assert.equal(hsMod.isTopicFullyCompacted(hsNodes[0], hsNodes, cps), true);
  assert.equal(hsMod.isTopicFullyCompacted(hsNodes[3], hsNodes, cps), false);

  const zqPins = hsMod.buildZipperQuoteText(hsNodes, cps[1], { lang: 'zh' });
  assert.equal(zqPins.kind, 'pins');
  assert.equal(zqPins.count, 1);
  assert.equal(zqPins.filesCount, 1);
  assert(zqPins.text.includes('#1 Spec') && zqPins.text.includes('a.js'));

  const zqFallback = hsMod.buildZipperQuoteText(
    [{ id: 'x1', turn: 1, kind: 'turn', title: 'T1', conclusion: 'Latest conc' }],
    { id: 'cp-1', index: 1, afterTurn: 1 },
    { lang: 'en' }
  );
  assert.equal(zqFallback.kind, 'conclusion');
  assert(zqFallback.text.includes('Latest conclusion #1'));

  const arts = hsMod.normalizeArtifacts([
    { kind: 'plan', label: 'My Plan', path: 'plans/a.md' },
    { kind: 'plan', label: 'Duplicate', path: 'plans/a.md' },
    { kind: 'other', path: 'docs/report.html' }
  ]);
  assert.equal(arts.length, 2);
  assert.equal(arts[1].kind, 'artifact');
  assert.equal(arts[1].label, 'report.html');

  const conflicts = hsMod.computeBranchFileConflicts(hsNodes);
  assert.deepEqual(Object.keys(conflicts), ['shared.js'], 'conflicts exclude CANCELLED branch');
  assert.equal(conflicts['shared.js'].length, 2);

  const rb = hsMod.computeResumeBanner(hsNodes, { refined: true });
  assert.equal(rb.openAnchor.kind, 'gate', 'branch gate bubbles ahead of main gate, stale, and open');
  assert.equal(rb.openAnchor.nodeId, 'b2');
  assert.equal(rb.openAnchor.isBranch, true);
  assert.equal(rb.openAnchor.gateStatus, 'NEEDOK');
  assert(rb.openAnchor.text.includes('approve fuzz'));
  assert(Array.isArray(rb.pinnedAnchors) && rb.pinnedAnchors.length === 1 && rb.pinnedAnchors[0].nodeId === 'n1', 'resumeBanner includes pinnedAnchors');

  // Ruler carries unreadWakeup metadata
  const rModel = rulerMod.buildRulerModel(hsNodes, { compactions: cps });
  const b1Item = rModel.items.find((x) => x.id === 'b1');
  assert.equal(b1Item.unreadWakeup, true);
  assert.equal(b1Item.wakeupSummary, '刚回报');
  assert.equal(rModel.stats.unreadWakeupCount, 1);

  // 4) Density model state machine
  const dNodes = [
    { id: 'tA', turn: 0, parentId: null, isTopicGroup: true, title: 'A', status: 'DONE' },
    { id: 'a1', turn: 1, parentId: 'tA', kind: 'turn', title: 'A1', status: 'DONE' },
    { id: 'tB', turn: 0, parentId: null, isTopicGroup: true, title: 'B', status: 'DOING' },
    { id: 'b1', turn: 2, parentId: 'tB', kind: 'turn', title: 'B1', status: 'DONE' },
    { id: 'b2', turn: 3, parentId: 'tB', kind: 'turn', title: 'B2', status: 'DOING', userPreview: 'hello', replyPreview: 'world' },
    { id: 'b3', turn: 4, parentId: 'tB', kind: 'turn', title: 'B3', status: 'TODO' },
    { id: 'b4', turn: 5, parentId: 'tB', kind: 'turn', title: 'B4', status: 'TODO' },
    { id: 'b5', turn: 6, parentId: 'tB', kind: 'turn', title: 'B5', status: 'TODO' },
    { id: 'b6', turn: 7, parentId: 'tB', kind: 'turn', title: 'B6', status: 'TODO' }
  ];
  const dIdx = dmMod.buildDensityIndexes(dNodes);
  const dState = dmMod.createDensityState(1);
  dmMod.applyAdaptiveStateForDensity1(dNodes, dState, dIdx);
  assert.equal(dState.collapsedIds.has('tA'), true, 'non-DOING topic collapses in D1');
  assert.equal(dState.collapsedIds.has('tB'), false, 'DOING topic stays open in D1');
  assert.equal(dmMod.getNodeEffectiveDensity(dNodes[3], dState, dIdx), 1, 'completed child stays D1 inside DOING topic');
  assert.equal(dmMod.getNodeEffectiveDensity(dNodes[4], dState, dIdx), 2, 'DOING child opens at D2');

  // Scheme A free multi-open: expanding tA does not close tB
  assert.equal(dmMod.applyTitleToggle('tA', dNodes, dState, dIdx), 'expanded-d2');
  assert.equal(dState.collapsedIds.has('tA'), false);
  assert.equal(dState.collapsedIds.has('tB'), false);
  assert.equal(dmMod.getNodeEffectiveDensity(dNodes[1], dState, dIdx), 2, 'expanded parent elevates child to D2');

  // Fallback without DOING opens latest turn root
  const noDoingNodes = dNodes.map((n) => ({ ...n, status: n.status === 'DOING' ? 'DONE' : n.status }));
  const ndIdx = dmMod.buildDensityIndexes(noDoingNodes);
  const ndState = dmMod.createDensityState(1);
  dmMod.applyAdaptiveStateForDensity1(noDoingNodes, ndState, ndIdx);
  assert.equal(ndState.collapsedIds.has('tA'), true);
  assert.equal(ndState.collapsedIds.has('tB'), false, 'fallback keeps latest turn topic open');

  // Status change side effects
  const statusNode = { ...dNodes[4], status: 'DONE' };
  assert.equal(dmMod.applyStatusChangeSideEffects(statusNode, dState, dIdx), 'completed-d1');
  assert.equal(dState.nodeDensityOverrides.get('b2'), 1);
  statusNode.status = 'DOING';
  assert.equal(dmMod.applyStatusChangeSideEffects(statusNode, dState, dIdx), 'doing-d2');
  assert.equal(dState.nodeDensityOverrides.get('b2'), 2);

  // Expand-only ruler progression (never shrinks)
  dState.expandedMoreIds.delete('tB');
  assert.equal(dmMod.expandNodeFromRulerState(dNodes[2], dState, dIdx, { maxShown: 5 }), 'expanded-more');
  dState.nodeDensityOverrides.set('b2', 1);
  assert.equal(dmMod.expandNodeFromRulerState(dNodes[4], dState, dIdx), 'elevated-d2');
  assert.equal(dmMod.expandNodeFromRulerState(dNodes[4], dState, dIdx), 'elevated-d3');
  assert.equal(dmMod.expandNodeFromRulerState(dNodes[4], dState, dIdx), 'expanded-raw');
  assert.equal(dmMod.expandNodeFromRulerState(dNodes[4], dState, dIdx), 'max');

  // Global density 1 resets scroll flag
  assert.deepEqual(dmMod.applyGlobalDensityChange(1, dNodes, dState, dIdx), { detail: 1, shouldResetScrollTop: true });
  assert.deepEqual(dmMod.applyGlobalDensityChange(2, dNodes, dState, dIdx), { detail: 2, shouldResetScrollTop: false });

  // 5) AGY native collector (Scheme A tokens-only vs adaptive, gates, artifacts, swarm workspace_mode)
  const agyParser = await importRel('lib/parsers/agy-transcript.mjs');
  const agyPreCp = [
    JSON.stringify({ type: 'USER_INPUT', source: 'USER_EXPLICIT', content: 'Plan feature', created_at: '2026-12-01T00:00:00Z' }),
    JSON.stringify({
      type: 'PLANNER_RESPONSE',
      input_tokens: 12000,
      cache_read_tokens: 8000,
      content: 'Drafted plan',
      tool_calls: [
        { name: 'write_file', args: { Path: '"/repo/plan.md"', ArtifactMetadata: JSON.stringify({ RequestFeedback: true, Summary: 'Feature plan', UserFacing: true }) } }
      ]
    }),
    JSON.stringify({ type: 'GENERIC', status: 'DONE', content: 'Created file.' })
  ].join('\n');
  const agyPreRes = agyParser.parseAntigravityTranscriptWithSignals(agyPreCp, ['/repo']);
  assert.equal(agyPreRes.compactions.length, 0);
  assert.equal(agyPreRes.contextUsage.mode, 'tokens-only');
  assert.equal(agyPreRes.contextUsage.pct, null);
  const agyPreTurns = buildNodesFromMessages(agyPreRes.messages, ['/repo']);
  assert.equal(agyPreTurns[0].artifacts[0].kind, 'plan');
  assert.equal(agyPreTurns[0].status, 'NEEDOK');

  const agyPostCp = [
    agyPreCp,
    JSON.stringify({ type: 'CHECKPOINT', input_tokens: 5000, cache_read_tokens: 495000, created_at: '2026-12-01T00:10:00Z' }),
    JSON.stringify({ type: 'USER_INPUT', source: 'USER_EXPLICIT', content: 'Continue', created_at: '2026-12-01T00:11:00Z' }),
    JSON.stringify({
      type: 'PLANNER_RESPONSE',
      input_tokens: 10000,
      cache_read_tokens: 40000,
      content: 'Running',
      tool_calls: [{ name: 'exit_plan_mode', args: { plan: '"# Final Plan\\nSteps"' } }]
    }),
    JSON.stringify({ type: 'GENERIC', status: 'DONE', content: 'ok' }),
    JSON.stringify({ type: 'ERROR_MESSAGE', error: 'Boom error' })
  ].join('\n');
  const agyPostRes = agyParser.parseAntigravityTranscriptWithSignals(agyPostCp, ['/repo']);
  assert.equal(agyPostRes.compactions.length, 1);
  assert.equal(agyPostRes.compactions[0].afterTurn, 1);
  assert.equal(agyPostRes.contextUsage.mode, 'adaptive');
  assert.equal(agyPostRes.contextUsage.maxTokens, 500000);
  const agyPostTurns = buildNodesFromMessages(agyPostRes.messages, ['/repo']);
  assert.equal(agyPostTurns[1].artifacts[0].kind, 'plan');
  assert.equal(agyPostTurns[1].status, 'ERRORED');
  assert.equal(agyPostTurns[1].gateReason, 'Boom error');

  const branchesMod = await importRel('agy/agy-branches.mjs');
  const tmpAgySig = fs.mkdtempSync(path.join(os.tmpdir(), 'ol-agy-sig-'));
  try {
    const coord = '11111111-1111-1111-1111-111111111111';
    const w1 = '22222222-2222-2222-2222-222222222222';
    const w2 = '33333333-3333-3333-3333-333333333333';
    fs.mkdirSync(path.join(tmpAgySig, coord, '.system_generated/swarm'), { recursive: true });
    fs.mkdirSync(path.join(tmpAgySig, w1, '.system_generated/logs'), { recursive: true });
    fs.mkdirSync(path.join(tmpAgySig, w2, '.system_generated/logs'), { recursive: true });
    fs.writeFileSync(path.join(tmpAgySig, coord, '.system_generated/swarm/members.json'), JSON.stringify({
      title: 'T',
      members: {
        coordinator: { role: 'coordinator', conversation_id: coord },
        Alpha: { role: 'worker', conversation_id: w1, workspace_mode: 'branch', added_by: 'coordinator' },
        beta: { role: 'worker', conversation_id: w2, workspace_mode: 'share', added_by: 'coordinator' }
      }
    }));
    fs.writeFileSync(path.join(tmpAgySig, coord, '.system_generated/swarm/board.jsonl'),
      JSON.stringify({ agent: 'Alpha', text: '[done] edited shared', time: '2026-12-01T00:05:00Z' }) + '\n'
    );
    fs.writeFileSync(path.join(tmpAgySig, w1, '.system_generated/logs/transcript.jsonl'),
      JSON.stringify({ type: 'PLANNER_RESPONSE', tool_calls: [{ name: 'edit_file', args: { Path: '"/repo/src/shared.js"' } }] }) + '\n'
    );
    fs.writeFileSync(path.join(tmpAgySig, w2, '.system_generated/logs/transcript.jsonl'),
      JSON.stringify({ type: 'PLANNER_RESPONSE', tool_calls: [{ name: 'write_file', args: { Path: '"/repo/src/shared.js"' } }] }) + '\n'
    );
    const attached = branchesMod.attachBranchNodes(
      [{ id: 't1', turn: 1, parentId: null, kind: 'turn', title: 'Go', touchedFiles: [], commands: [], subagents: [], openItems: [] }],
      { conversationId: coord, brainDir: tmpAgySig, workspaceRoots: ['/repo'] }
    );
    const alphaNode = attached.find((n) => n.title === 'Alpha');
    assert.equal(alphaNode.branchMeta.workspace, 'branch');
    assert.equal(alphaNode.unreadWakeup, true);
    assert.deepEqual(alphaNode.touchedFiles, ['src/shared.js']);
    const busy = Array.from({ length: 12 }, (_, i) => ({ branchMeta: { conversationId: 'busy-' + i, status: 'running' } }));
    busy.push({ branchMeta: { conversationId: w2, status: 'running' } });
    const before = branchesMod.computeBranchSig(coord, tmpAgySig, busy);
    fs.appendFileSync(path.join(tmpAgySig, w2, '.system_generated/logs/transcript.jsonl'), '{"type":"ERROR_MESSAGE"}\n');
    assert.notEqual(branchesMod.computeBranchSig(coord, tmpAgySig, busy), before, 'Worker 13 can independently invalidate the parent');
    fs.appendFileSync(path.join(tmpAgySig, coord, '.system_generated/swarm/board.jsonl'),
      JSON.stringify({ agent: 'Alpha', text: 'Reviewing second patch', time: '2026-12-01T00:06:00Z' }) + '\n');
    const next = branchesMod.readSwarmData(coord, tmpAgySig).workers.find(w => w.name === 'Alpha');
    assert.equal(next.conclusion, 'Reviewing second patch', 'Follow-up report supersedes earlier [done]');
    assert.equal(next.unreadWakeup, false, 'Earlier [done] does not label new progress as a completed report');
    const boardPath = path.join(tmpAgySig, coord, '.system_generated/swarm/board.jsonl');
    const readAlpha = () => branchesMod.readSwarmData(coord, tmpAgySig).workers.find(w => w.name === 'Alpha');
    fs.appendFileSync(path.join(tmpAgySig, w1, '.system_generated/logs/transcript.jsonl'),
      JSON.stringify({ type: 'PLANNER_RESPONSE', content: 'Prior reply' }) + '\n');
    fs.appendFileSync(boardPath, JSON.stringify({ agent: 'Alpha', text: '@coordinator [done] All clear' }) + '\n');
    assert.equal(readAlpha().status, 'done', 'A parked worker has already finished the reported task');
    fs.appendFileSync(boardPath, JSON.stringify({ agent: 'coordinator', kind: 'brief', text: '@aLpHa Review again' }) + '\n');
    const reassigned = readAlpha();
    assert.equal(reassigned.status, 'running');
    assert.equal(reassigned.conclusion, '');
    assert.equal(reassigned.unreadWakeup, false);
    assert.match(reassigned.brief, /Review again/);
    const agyConflicts = hsMod.computeBranchFileConflicts(attached);
    assert.equal(agyConflicts['src/shared.js'].length, 2, 'AGY parallel worker file conflict detected');
  } finally {
    fs.rmSync(tmpAgySig, { recursive: true, force: true });
  }

  // 6) Codex native collector (contextCompaction, rollout token_count, plan/review artifacts, request_user_input)
  const codexParser = await importRel('lib/parsers/codex-transcript.mjs');
  const cxItems = codexParser.parseCodexThreadItemsWithSignals([
    { turn_id: 'u1', item_type: 'userMessage', item_json: JSON.stringify({ type: 'userMessage', content: [{ type: 'text', text: 'Plan it' }] }) },
    { turn_id: 'u1', item_type: 'plan', item_json: JSON.stringify({ type: 'plan', text: '# Rollout Plan\nStep 1' }) },
    { turn_id: 'u1', item_type: 'contextCompaction', created_at_ms: 1700000000000, item_json: JSON.stringify({ type: 'contextCompaction', id: 'cx-cp-1' }) },
    { turn_id: 'u2', item_type: 'userMessage', item_json: JSON.stringify({ type: 'userMessage', content: [{ type: 'text', text: 'Review & ask' }] }) },
    { turn_id: 'u2', item_type: 'exitedReviewMode', item_json: JSON.stringify({ type: 'exitedReviewMode', review: 'Looks solid' }) },
    { turn_id: 'u2', item_type: 'mcpToolCall', item_json: JSON.stringify({ type: 'mcpToolCall', server: 'ui', tool: 'request_user_input', status: 'inProgress', arguments: { questions: [{ question: 'Ship now?' }] } }) }
  ], ['/repo']);
  assert.equal(cxItems.compactions.length, 1);
  assert.equal(cxItems.compactions[0].afterTurn, 1);
  const cxNodes = buildNodesFromMessages(cxItems.messages, ['/repo']);
  assert.equal(cxNodes[0].artifacts[0].kind, 'plan');
  assert.equal(cxNodes[1].artifacts[0].kind, 'artifact');
  assert.equal(cxNodes[1].status, 'NEEDOK');
  assert.equal(cxNodes[1].gateReason, 'Ship now?');

  const cxRollout = [
    JSON.stringify({ type: 'event_msg', timestamp: '2026-12-01T00:00:00Z', payload: { type: 'item_completed', turn_id: 't1', item: { type: 'userMessage', content: [{ type: 'text', text: 'Hi' }] } } }),
    JSON.stringify({ type: 'compacted', timestamp: '2026-12-01T00:01:00Z', payload: { window_id: 'w-1' } }),
    JSON.stringify({ type: 'event_msg', timestamp: '2026-12-01T00:02:00Z', payload: { type: 'token_count', info: { last_token_usage: { total_tokens: 180000 }, model_context_window: 200000 } } })
  ].join('\n');
  const cxRollRes = codexParser.parseCodexRolloutJsonlWithSignals(cxRollout, ['/repo']);
  assert.equal(cxRollRes.compactions.length, 1);
  assert.equal(cxRollRes.contextUsage.mode, 'exact');
  assert.equal(cxRollRes.contextUsage.usedTokens, 180000);
  assert.equal(cxRollRes.contextUsage.maxTokens, 200000);

  // 7) DSH native collector (compaction/summary, request/context+usage, approval/*, deliverables/todo, child cwd isolation)
  const dshSyncMod = await importRel('dsh/dsh-sync.mjs');
  const dshMsgs = [
    { id: 'u1', role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: 'Build' }] },
    { id: 'a1', role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text: 'Done 1' }] },
    { id: 'u2', role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: 'Approve' }] },
    { id: 'a2', role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text: 'Waiting' }, { type: 'tool-call', id: 'call-ap', name: 'edit', arguments: { path: '/repo/x.js' } }] }
  ];
  const dshEvents = [
    { type: 'user/message', seq: 10, time: 1000, data: { id: 'u1' } },
    { type: 'request/context', seq: 12, time: 1100, data: { contextWindow: 1000000 } },
    { type: 'assistant/message', seq: 15, time: 1200, data: { message: { id: 'a1' }, usage: { totalTokens: 250000 } } },
    { type: 'compaction/summary', seq: 20, time: 1300, data: { compactionId: 'dsh-cp-1', shadowedRange: { start: 1, end: 18 } } },
    { type: 'user/message', seq: 25, time: 2000, data: { id: 'u2' } },
    { type: 'deliverables/presented', seq: 28, time: 2100, data: { turn: 2, files: [{ path: '/repo/report.md', description: 'Report' }] } },
    { type: 'todo/write', seq: 29, time: 2200, data: { todos: [{ content: 'A', status: 'completed' }, { content: 'B', status: 'pending' }] } },
    { type: 'approval/asked', seq: 30, time: 2300, data: { id: 'ap-1', toolName: 'edit', callId: 'call-ap', reason: 'Need write' } },
    { type: 'approval/asked', seq: 31, time: 2400, data: { id: 'ap-2', toolName: 'bash', reason: 'Already ok' } },
    { type: 'approval/decided', seq: 32, time: 2500, data: { id: 'ap-2', outcome: 'allowed-once' } }
  ];
  const dshParsed = dshSyncMod.parseDshMessagesWithSignals(dshMsgs, ['/repo'], dshEvents);
  assert.equal(dshParsed.compactions.length, 1);
  assert.equal(dshParsed.compactions[0].afterTurn, 1, 'shadowedRange.end aligns compaction after turn 1');
  assert.equal(dshParsed.contextUsage.mode, 'exact');
  assert.equal(dshParsed.contextUsage.usedTokens, 250000);
  assert.equal(dshParsed.contextUsage.maxTokens, 1000000);
  const dshTurns = buildNodesFromMessages(dshParsed.messages, ['/repo']);
  assert.equal(dshTurns[1].status, 'NEEDOK');
  assert.equal(dshTurns[1].gateReason, 'Need write');
  assert.equal(dshTurns[1].artifacts.length, 2);

  // Ordinary DSH subagent cwd isolation & touchedFiles & wakeup
  const fakeSessions = {
    get(id) {
      if (id === 'sub-1') {
        return {
          header: { parentSession: 'main-s', cwd: '/wt/feature-a' },
          deriveMessages: () => [
            { id: 'su1', role: 'user', source: { kind: 'user' }, content: 'Check file' },
            { id: 'sa1', role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text: 'Checked ok' }, { type: 'tool-call', id: 'c1', name: 'edit', arguments: { path: '/wt/feature-a/src/a.js' } }] }
          ],
          snapshotEvents: () => []
        };
      }
      return null;
    }
  };
  const dshAttached = dshSyncMod.attachDshBranches(
    [{ id: 't1', turn: 1, parentId: null, kind: 'turn', title: 'Main', touchedFiles: [], commands: [], subagents: [], openItems: [] }],
    {
      sessionId: 'main-s',
      parentCwd: '/repo',
      parentEvents: [{ type: 'subagent-settled', time: 9999, data: { sessionId: 'sub-1' } }],
      descendants: [{ kind: 'child', id: 'sub-1', label: 'worker-1', activity: 'idle', createdAt: 1000 }],
      sessionsService: fakeSessions
    }
  );
  const dshSub = dshAttached.find((n) => n.kind === 'subagent');
  assert.equal(dshSub.branchMeta.workspace, 'feature-a');
  assert.deepEqual(dshSub.touchedFiles, ['src/a.js']);
  assert.equal(dshSub.unreadWakeup, true);
  assert.equal(dshSub.wakeupAt, 9999);

  // 8) PR 2: wrapZeroImportEsmAsGlobal parity + AGY/Codex HTML assembly + ruler compaction quote
  const { wrapZeroImportEsmAsGlobal } = await importRel('lib/fs-utils.mjs');
  assert.throws(() => wrapZeroImportEsmAsGlobal("import fs from 'node:fs';\nexport const x = 1;", '__BAD__'));
  const densitySrc = fs.readFileSync(path.join(ROOT, 'lib/browser/density-model.mjs'), 'utf8');
  const wrappedDensity = wrapZeroImportEsmAsGlobal(densitySrc, '__OUTLINE_DENSITY__');
  const sandbox = { window: {} };
  vm.runInNewContext(wrappedDensity, sandbox);
  const inlinedDm = sandbox.window.__OUTLINE_DENSITY__;
  assert(inlinedDm && typeof inlinedDm.createDensityState === 'function', 'wrapped density-model exposes API on window.__OUTLINE_DENSITY__');
  const pNodes = [
    { id: 'tA', turn: 0, parentId: null, isTopicGroup: true, title: 'A', status: 'DONE' },
    { id: 'a1', turn: 1, parentId: 'tA', kind: 'turn', title: 'Done 1', status: 'DONE', pinned: true, conclusion: 'Shipped A1' },
    { id: 'tB', turn: 0, parentId: null, isTopicGroup: true, title: 'B', status: 'DOING' },
    { id: 'b1', turn: 2, parentId: 'tB', kind: 'turn', title: 'Doing 2', status: 'DOING', userPreview: 'run' }
  ];
  const sEsm = dmMod.createDensityState(1);
  const sInline = inlinedDm.createDensityState(1);
  const iEsm = dmMod.buildDensityIndexes(pNodes);
  const iInline = inlinedDm.buildDensityIndexes(pNodes);
  dmMod.applyAdaptiveStateForDensity1(pNodes, sEsm, iEsm);
  inlinedDm.applyAdaptiveStateForDensity1(pNodes, sInline, iInline);
  assert.deepEqual([...sInline.collapsedIds], [...sEsm.collapsedIds]);
  assert.equal(inlinedDm.getNodeEffectiveDensity(pNodes[1], sInline, iInline), dmMod.getNodeEffectiveDensity(pNodes[1], sEsm, iEsm));
  assert.equal(inlinedDm.getNodeEffectiveDensity(pNodes[3], sInline, iInline), dmMod.getNodeEffectiveDensity(pNodes[3], sEsm, iEsm));
  assert.equal(inlinedDm.applyTitleToggle('tA', pNodes, sInline, iInline), dmMod.applyTitleToggle('tA', pNodes, sEsm, iEsm));
  assert.equal(inlinedDm.expandNodeFromRulerState(pNodes[3], sInline, iInline), dmMod.expandNodeFromRulerState(pNodes[3], sEsm, iEsm));

  // Verify ruler compaction entries carry precomputed quote { kind, count, turns, filesCount, zh, en }
  const qRuler = rulerMod.buildRulerModel(pNodes, {
    compactions: [{ id: 'cp-q1', index: 1, afterTurn: 1, compactedTurns: 1 }]
  });
  assert.equal(qRuler.compactions.length, 1);
  assert.equal(qRuler.compactions[0].quote.kind, 'pins');
  assert.equal(qRuler.compactions[0].quote.count, 1);
  assert(qRuler.compactions[0].quote.zh.includes('Shipped A1'), 'zipper zh quote includes pinned conclusion');
  assert(qRuler.compactions[0].quote.en.includes('Shipped A1'), 'zipper en quote includes pinned conclusion');

  // Verify both AGY readIndexHtml() and Codex readAssembledPanelHtml() inline __OUTLINE_DENSITY__ cleanly
  process.env.OUTLINE_SIDECAR_NO_LISTEN = '1';
  process.env.OUTLINE_CODEX_NO_LISTEN = '1';
  const agyMainMod = await importRel('sidecars/outline_pane/main.mjs');
  const codexMainMod = await importRel('codex/mcp-server.mjs');
  const agyAssembled = agyMainMod.readIndexHtml();
  const codexAssembled = codexMainMod.readAssembledPanelHtml();
  for (const [label, html] of [['AGY', agyAssembled], ['Codex', codexAssembled]]) {
    assert(html.includes('window.__OUTLINE_DENSITY__'), `${label} assembled HTML inlines window.__OUTLINE_DENSITY__`);
    assert(html.includes('window.__OUTLINE_BOARD_LAYOUT__'), `${label} assembled HTML inlines window.__OUTLINE_BOARD_LAYOUT__`);
    assert(html.includes('window.__OUTLINE_RULER__'), `${label} assembled HTML inlines window.__OUTLINE_RULER__`);
    assert(html.includes('window.__OUTLINE_BOARD__'), `${label} assembled HTML inlines window.__OUTLINE_BOARD__`);
    assert(
      !html.includes('/* __OUTLINE_STYLES__ */') &&
        !html.includes('/* __OUTLINE_ICONS__ */') &&
        !html.includes('/* __OUTLINE_DENSITY__ */') &&
        !html.includes('/* __OUTLINE_BOARD_LAYOUT__ */') &&
        !html.includes('/* __OUTLINE_RULER__ */') &&
        !html.includes('/* __OUTLINE_BOARD__ */') &&
        !html.includes('/* __OUTLINE_APP__ */'),
      `${label} assembled HTML has no unresolved markers`
    );
    const scrubbed = (label === 'Codex'
      ? html.replaceAll("new URL(url, 'http://localhost')", '')
      : html
    ).replaceAll('xmlns="http://www.w3.org/2000/svg"', '');
    assert(!scrubbed.includes('http://') && !scrubbed.includes('https://'), `${label} assembled HTML has zero external URLs`);
    assert(!html.includes('bottom: 40px'), `${label} assembled HTML has no bottom: 40px overlay`);
  }

  // Real-device QA regression checks: HTML entity + markdown link/heading cleanup & DSH style refresh
  const { stripMarkdownNoise } = await importRel('lib/turn-builder.mjs');
  assert.equal(stripMarkdownNoise('&#x20;[Spec](/path/to/spec.md)'), ' Spec', 'stripMarkdownNoise decodes &#x20; and unwraps markdown links');
  assert.equal(stripMarkdownNoise('&nbsp;[Docs](/docs)&nbsp;ok'), ' Docs ok', 'stripMarkdownNoise decodes &nbsp;');
  const cleanedTurnNodes = buildNodesFromMessages([
    { role: 'user', source: { kind: 'user' }, content: '&#x20;[架构优化与业务契约进度 Spec](/Users/example/spec.md)，按记录做。' },
    { role: 'assistant', content: '已完成。' },
    { role: 'user', source: { kind: 'user' }, content: '# 任务：将原型落地到三端' },
    { role: 'assistant', content: '好的。' }
  ]);
  assert(!cleanedTurnNodes[0].title.includes('&#x20;') && !cleanedTurnNodes[0].title.includes('/Users/example/spec.md'), 'buildNodesFromMessages cleans HTML entity and markdown URL from turn title');
  assert(!cleanedTurnNodes[1].title.startsWith('# '), 'buildNodesFromMessages strips leading ATX heading marker from turn title');
  const dshClientSrc = fs.readFileSync(path.join(ROOT, 'dsh/dsh-client.js'), 'utf8');
  assert(dshClientSrc.includes('if (style.textContent !== STYLE_CSS)'), 'DSH ensureStylesMounted refreshes stale style element on reload');
  assert(dshClientSrc.includes('.dsh-ol-artbtn span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap;'), 'DSH artifact button truncates cleanly on single line');
  const agyCssSrc = sidecarStyles;
  assert(agyCssSrc.includes('.meta-artifact-btn span {') && agyCssSrc.includes('text-overflow: ellipsis;'), 'AGY/Codex artifact button truncates cleanly on single line');

  // Softened dark lines & draggable 3-stop density slider parity checks
  assert.equal(dmMod.densityToSliderPercent(1), 0);
  assert.equal(dmMod.densityToSliderPercent(2), 50);
  assert.equal(dmMod.densityToSliderPercent(3), 100);
  assert.equal(dmMod.densityToSliderPercent(9), 100);
  assert.equal(dmMod.sliderRatioToDensity(0), 1);
  assert.equal(dmMod.sliderRatioToDensity(0.24), 1);
  assert.equal(dmMod.sliderRatioToDensity(0.5), 2);
  assert.equal(dmMod.sliderRatioToDensity(0.76), 3);
  assert.equal(dmMod.sliderRatioToDensity(1), 3);
  assert.equal(inlinedDm.densityToSliderPercent(2), 50);
  assert.equal(inlinedDm.sliderRatioToDensity(0.8), 3);
  assert(dshClientSrc.includes('function densityToSliderPercent') && dshClientSrc.includes('function sliderRatioToDensity'), 'DSH DENSITY_HELPERS mirrors slider math');
  for (const [label, html] of [['AGY', agyAssembled], ['Codex', codexAssembled]]) {
    assert(html.includes('id="rulerDensityTrack"') && html.includes('id="rulerDensityThumb"') && html.includes('role="slider"'), `${label} includes draggable density slider`);
    assert(!html.includes('outline: 1.5px solid var(--text)'), `${label} removes harsh active spark outline`);
    assert(!html.includes('height: 2.5px;'), `${label} softens thick viewport rail`);
  }
  assert(dshClientSrc.includes('dsh-ol-dtrack') && dshClientSrc.includes('dsh-ol-dthumb') && dshClientSrc.includes("role: 'slider'"), 'DSH includes draggable density slider');
  assert(!dshClientSrc.includes('outline: 1.5px solid var(--dsh-ol-text)'), 'DSH removes harsh active spark outline');
  assert(!dshClientSrc.includes('height: 2.5px;'), 'DSH softens thick viewport rail');

  // branchFileConflicts contract regression checks (canonical Record<string, Array> + legacy array)
  const conflictMapObj = dmMod.normalizeBranchFileConflictsMap(conflicts);
  assert.equal(conflictMapObj.get('shared.js').length, 2, 'normalizeBranchFileConflictsMap reads canonical object map');
  const conflictMapArr = dmMod.normalizeBranchFileConflictsMap([
    { file: 'a.js', nodes: [{ id: '1' }, { id: '2' }] },
    { file: 'b.js', nodes: [{ id: '1' }] }
  ]);
  assert.equal(conflictMapArr.get('a.js').length, 2, 'normalizeBranchFileConflictsMap accepts legacy array form');
  assert.equal(conflictMapArr.has('b.js'), false, 'normalizeBranchFileConflictsMap filters out single-branch entries');
  assert.equal(
    inlinedDm.normalizeBranchFileConflictsMap(conflicts).get('shared.js').length,
    2,
    'inlined density-model mirrors normalizeBranchFileConflictsMap'
  );
  const agyAppSrc = sidecarApp;
  assert(!agyAppSrc.includes('Array.isArray(payload.branchFileConflicts)'), 'AGY/Codex app.js accepts object-map branchFileConflicts');
  assert(agyAppSrc.includes('normalizeBranchFileConflictsMap'), 'AGY/Codex app.js uses normalizeBranchFileConflictsMap');
  assert(!dshClientSrc.includes('Array.isArray(payload.branchFileConflicts)'), 'DSH client.js accepts object-map branchFileConflicts');
  assert(dshClientSrc.includes('normalizeBranchFileConflictsMap'), 'DSH client.js uses normalizeBranchFileConflictsMap');
}

// ============================================================================
// PART E: Shared Update Notifier & Release Archive Integrity
// ============================================================================
{
  // Shared panel-assembler module: asset manifest, cache hit, shim replacement, zero-import global wrapping
  const assemblerMod = await importRel('lib/panel-assembler.mjs');
  assert(Array.isArray(assemblerMod.PANEL_CORE_ASSETS) && assemblerMod.PANEL_CORE_ASSETS.includes('sidecars/outline_pane/index.html'));
  const agyAsmFn = assemblerMod.createPanelHtmlAssembler({ repoRoot: ROOT });
  const agyAsm1 = agyAsmFn();
  const agyAsm2 = agyAsmFn();
  assert.equal(agyAsm1, agyAsm2, 'createPanelHtmlAssembler returns cached HTML when asset signatures match');
  assert(agyAsm1.includes('<script src="/preload.js"></script>'), 'AGY assembly keeps preload.js script tag');
  assert(agyAsm1.includes('window.__OUTLINE_I18N__') && agyAsm1.includes('window.__OUTLINE_DENSITY__') && agyAsm1.includes('window.__OUTLINE_BOARD_LAYOUT__'));
  assert(agyAsm1.includes('window.__OUTLINE_BOARD_HUD_MODEL__') && agyAsm1.includes('window.__OUTLINE_BOARD_RENDERER__') && agyAsm1.includes('window.__OUTLINE_HOST_BRIDGE__') && agyAsm1.includes('window.__OUTLINE_GLOBAL_VIEW_BAR__'), 'assembler injects extracted HUD model, board renderer, host bridge, and global view bar');
  assert(!agyAsm1.includes('window.__OUTLINE_MCP_APP_BRIDGE__'), 'AGY assembly omits MCP Apps bridge');
  assert(agyAsm1.includes('window.__OUTLINE_TREE_RENDERER__') && agyAsm1.includes('window.__OUTLINE_BOARD_HUD__'), 'assembler injects extracted tree renderer & board HUD modules');
  assert(Array.isArray(assemblerMod.PANEL_STYLE_LAYERS) && assemblerMod.PANEL_STYLE_LAYERS.length === 8, 'assembler exposes 8 ordered CSS layers');
  assert(Array.isArray(assemblerMod.PANEL_UI_MODULES) && assemblerMod.PANEL_UI_MODULES.length === 9, 'assembler exposes 9 ordered UI modules');
  assert(!/\/\*\s*__OUTLINE_[A-Z_]+__\s*\*\//.test(agyAsm1), 'assembled HTML leaves zero __OUTLINE_*__ placeholders');
  const i18nUnitMod = await importRel('lib/browser/i18n-core.mjs');
  assert.equal(i18nUnitMod.bindNumberUnit('3 话题 / 12 轮'), '3\u00A0话题 / 12\u00A0轮', 'bindNumberUnit binds digits and Chinese units');
  assert.equal(i18nUnitMod.bindNumberUnit('5 cards · 2 open'), '5\u00A0cards · 2\u00A0open', 'bindNumberUnit binds digits and English units');
  assert(!i18nUnitMod.UI_MESSAGES.zh.footer.includes('\u00A0'), 'UI_MESSAGES templates stay clean ASCII spaces');
  assert(i18nUnitMod.createI18n('zh').footer(3, 12).includes('\u00A0'), 'createI18n footer applies non-breaking number-unit binding');
  const codexAsm = assemblerMod.createPanelHtmlAssembler({
    repoRoot: ROOT,
    shimPath: path.join(ROOT, 'codex/mcp-app-shim.js')
  })();
  assert(!codexAsm.includes('<script src="/preload.js"></script>') && codexAsm.includes('isCodexHost') && codexAsm.includes('window.__OUTLINE_MCP_APP_BRIDGE__'), 'Codex assembly inlines shared MCP bridge + shim replacing preload.js');

  const uc = await importRel('lib/update-checker.mjs');
  assert.equal(uc.compareSemver('1.4.2', '1.4.1'), 1);
  assert.equal(uc.compareSemver('v1.4.1', '1.4.1'), 0);
  assert.equal(uc.compareSemver('1.4.1', '1.4.2'), -1);
  assert.equal(uc.compareSemver('1.5.0-beta.1', '1.5.0'), -1);
  assert.equal(uc.compareSemver('1.5.0-beta.2', '1.5.0-beta.1'), 1);
  assert.equal(uc.compareSemver('not-a-ver', '1.0.0'), null);
  assert.equal(uc.isNewerVersion('1.4.2', '1.4.1'), true);
  assert.equal(uc.isNewerVersion('1.4.1', '1.4.1'), false);
  assert.equal(uc.isNewerVersion('invalid', '1.4.1'), false);

  for (const lang of ['zh', 'en']) {
    const labels = JSON.parse(fs.readFileSync(path.join(ROOT, 'locale', lang + '.json'), 'utf8'));
    assert.equal(labels.title, 'Whiteboard');
    assert.equal(labels.tabTitle, 'Whiteboard');
    const banner = lang === 'zh' ? 'docs/whiteboard-sidebar.webp' : 'docs/whiteboard-sidebar.en.webp';
    const readme = fs.readFileSync(path.join(ROOT, lang === 'zh' ? 'README.md' : 'README.en.md'), 'utf8');
    assert(readme.split(/\r?\n/)[0].includes('](' + banner + ')'));
    assert(pkg.files.includes(banner) && fs.existsSync(path.join(ROOT, banner)));
  }
  for (const [platform, name] of Object.entries({
    agy: 'outline-sidebar-antigravity-v2.0.0.zip',
    codex: 'outline-sidebar-codex-v2.0.0.zip',
    workbuddy: 'outline-sidebar-workbuddy-v2.0.0.zip',
    dsh: 'dsh-plugin-outline-sidebar-2.0.0.tgz'
  })) {
    const release = uc.parseReleaseVersions({ name: 'Whiteboard Sidebar', assets: [{ name }] });
    assert.equal(release.versions[platform], '2.0.0');
    const prompts = uc.buildUpgradePrompts(platform, { currentVersion: '1.0.0', latestVersion: release.versions[platform] });
    for (const text of [prompts.upgradePromptZh, prompts.upgradePromptEn]) {
      assert(text.includes('Whiteboard') && text.includes(name), platform + ' keeps its upgrade artifact after renaming');
    }
  }

  // Per-platform asset parsing & single-platform hotfix isolation
  const multiParsed = uc.parseReleaseVersions({
    tag_name: 'v1.4.2',
    html_url: 'https://github.com/MatsuriMW/whiteboard-sidebar/releases/tag/v1.4.2',
    published_at: '2026-12-22T06:00:00Z',
    body: [
      '## Highlights',
      '- **Faster sync** across [all hosts](https://example.com/docs) with zero overhead https://example.com/raw',
      '- Fixed rare race when switching threads quickly and verifying stale marks with a very long sentence that definitely exceeds eighty characters total',
      '- Added `check_update` action button',
      '- Fourth bullet should be dropped'
    ].join('\n'),
    assets: [
      { name: 'outline-sidebar-antigravity-v1.4.2.zip' },
      { name: 'outline-sidebar-codex-v1.1.2.zip' },
      { name: 'dsh-plugin-outline-sidebar-1.8.2.tgz' }
    ]
  });
  assert.deepEqual(multiParsed.versions, { agy: '1.4.2', codex: '1.1.2', workbuddy: '', dsh: '1.8.2' });
  assert.equal(multiParsed.releaseHighlights.length, 3, 'parseReleaseVersions caps releaseHighlights at 3 items');
  assert(!multiParsed.releaseHighlights[0].includes('https://') && !multiParsed.releaseHighlights[0].includes('**'), 'releaseHighlights strips URLs and Markdown');
  assert(multiParsed.releaseHighlights.every((h) => h.length <= 80), 'Every releaseHighlight is <= 80 chars');
  assert(multiParsed.releaseHighlights[2].includes('check_update'), 'releaseHighlights keeps readable inline code text');

  const agyOnlyParsed = uc.parseReleaseVersions({
    tag_name: 'v1.4.3',
    html_url: 'https://evil.example/phish',
    assets: [{ name: 'outline-sidebar-antigravity-v1.4.3.zip' }]
  });
  assert.equal(agyOnlyParsed.versions.agy, '1.4.3');
  assert.equal(agyOnlyParsed.versions.codex, '', 'AGY-only tag must not bleed into Codex version');
  assert.equal(agyOnlyParsed.versions.workbuddy, '', 'AGY-only tag must not bleed into WorkBuddy version');
  assert.equal(agyOnlyParsed.versions.dsh, '', 'AGY-only tag must not bleed into DSH version');
  assert.equal(agyOnlyParsed.releaseUrl, uc.RELEASES_LATEST_URL, 'Unsafe html_url sanitizes to official latest URL');

  assert.equal(uc.parseReleaseVersions({ draft: true, tag_name: 'v9.9.9' }), null);
  assert.equal(uc.parseReleaseVersions({ prerelease: true, tag_name: 'v9.9.9' }), null);

  // URL validator
  assert.throws(() => uc.openValidatedReleaseUrl('https://evil.example/releases/tag/v1.4.2'), /Blocked unsafe/);
  assert.throws(() => uc.openValidatedReleaseUrl('javascript:alert(1)'), /Blocked unsafe/);
  assert.equal(
    uc.openValidatedReleaseUrl('https://github.com/MatsuriMW/whiteboard-sidebar/releases/tag/v1.4.2').simulated,
    true
  );

  // Disabled env guard never triggers fetch
  let disabledCalls = 0;
  const disabledChecker = uc.createUpdateChecker({
    platform: 'agy',
    currentVersion: '1.4.2',
    getStoreDir: () => os.tmpdir(),
    fetchFn: async () => {
      disabledCalls += 1;
      return { ok: false, status: 500 };
    }
  });
  assert.equal(disabledChecker.getUpdateInfo(), null);
  await disabledChecker.refreshNow();
  assert.equal(disabledCalls, 0, 'OUTLINE_UPDATE_CHECK=0 suppresses all fetch calls');

  // Mock fetch lifecycle: 200 -> TTL cache hit -> 304 ETag -> error backoff -> dismiss -> newer version
  const tmpUcDir = fs.mkdtempSync(path.join(os.tmpdir(), 'outline-uc-'));
  let fetchCount = 0;
  let lastIfNoneMatch = '';
  let mockResponder = async () => ({
    ok: true,
    status: 200,
    headers: { get: (k) => (k.toLowerCase() === 'etag' ? '"etag-1"' : null) },
    json: async () => ({
      tag_name: 'v1.4.2',
      html_url: 'https://github.com/MatsuriMW/whiteboard-sidebar/releases/tag/v1.4.2',
      published_at: '2026-12-22T06:00:00Z',
      assets: [
        { name: 'outline-sidebar-antigravity-v1.4.2.zip' },
        { name: 'outline-sidebar-codex-v1.1.2.zip' },
        { name: 'dsh-plugin-outline-sidebar-1.8.2.tgz' }
      ]
    })
  });
  const liveChecker = uc.createUpdateChecker({
    platform: 'codex',
    currentVersion: '1.1.1',
    getStoreDir: () => tmpUcDir,
    ttlMs: 1000,
    errorTtlMs: 1000,
    forceEnable: true,
    fetchFn: async (_url, opts) => {
      fetchCount += 1;
      lastIfNoneMatch = (opts && opts.headers && opts.headers['If-None-Match']) || '';
      return mockResponder();
    }
  });
  assert.equal(liveChecker.getUpdateInfo(), null, 'Initial synchronous call returns null before async fetch');
  await liveChecker.refreshNow();
  assert.equal(fetchCount, 1);
  const up1 = liveChecker.getUpdateInfo();
  assert(up1 && up1.latestVersion === '1.1.2' && up1.currentVersion === '1.1.1');
  assert(up1.upgradePromptZh.includes('v1.1.2') && up1.upgradePromptEn.includes('v1.1.2'));
  assert.equal(fetchCount, 1, 'TTL cache hit avoids duplicate fetch');

  // Force TTL expiry and verify 304 ETag reuse
  const cacheFile = path.join(tmpUcDir, 'update-check.json');
  const saved1 = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
  saved1.checkedAt = Date.now() - 5000;
  fs.writeFileSync(cacheFile, JSON.stringify(saved1));
  mockResponder = async () => ({ ok: false, status: 304, headers: { get: () => null } });
  const fresh304 = uc.createUpdateChecker({
    platform: 'codex',
    currentVersion: '1.1.1',
    getStoreDir: () => tmpUcDir,
    ttlMs: 1000,
    errorTtlMs: 1000,
    forceEnable: true,
    fetchFn: async (_url, opts) => {
      fetchCount += 1;
      lastIfNoneMatch = (opts && opts.headers && opts.headers['If-None-Match']) || '';
      return mockResponder();
    }
  });
  await fresh304.refreshNow();
  assert.equal(lastIfNoneMatch, '"etag-1"', 'Sends If-None-Match ETag header on revalidation');
  assert.equal(fresh304.getUpdateInfo().latestVersion, '1.1.2', '304 keeps cached latest version');

  // Dismiss current version persists across instances; newer version re-notifies
  assert.equal(fresh304.dismissVersion('1.1.2'), true);
  assert.equal(fresh304.getUpdateInfo(), null, 'Dismissed version is hidden');
  mockResponder = async () => ({
    ok: true,
    status: 200,
    headers: { get: () => '"etag-2"' },
    json: async () => ({
      tag_name: 'v1.4.3',
      html_url: 'https://github.com/MatsuriMW/whiteboard-sidebar/releases/tag/v1.4.3',
      assets: [{ name: 'outline-sidebar-codex-v1.1.3.zip' }]
    })
  });
  await fresh304.refreshNow();
  assert.equal(fresh304.getUpdateInfo().latestVersion, '1.1.3', 'Higher version overrides previous dismiss');

  // Network error backs off silently without clearing cached update
  mockResponder = async () => { throw new Error('offline'); };
  const errRes = await fresh304.refreshNow();
  assert.equal(errRes.latestVersion, '1.1.3', 'Offline failure preserves last good update info');
  assert.equal(JSON.parse(fs.readFileSync(cacheFile, 'utf8')).schemaVersion, 2, 'Writes schemaVersion: 2 cache');

  // Legacy v1 cache skips If-None-Match so full 200 JSON backfills releaseHighlights
  const legacyCache = {
    checkedAt: Date.now() - 5000,
    lastErrorAt: 0,
    etag: '"legacy-etag"',
    releaseTag: 'v1.4.3',
    releaseUrl: 'https://github.com/MatsuriMW/whiteboard-sidebar/releases/tag/v1.4.3',
    versions: { codex: '1.1.3' }
  };
  fs.writeFileSync(cacheFile, JSON.stringify(legacyCache));
  let legacyReqCount = 0;
  let legacyIfNoneMatch = 'unset';
  let legacyMode = 'available';
  const manualChecker = uc.createUpdateChecker({
    platform: 'codex',
    currentVersion: '1.1.1',
    getStoreDir: () => tmpUcDir,
    ttlMs: 1000,
    errorTtlMs: 1000,
    manualCooldownMs: 10_000,
    forceEnable: true,
    fetchFn: async (_url, opts) => {
      legacyReqCount += 1;
      legacyIfNoneMatch = (opts && opts.headers && opts.headers['If-None-Match']) || '';
      if (legacyMode === 'error') throw new Error('boom');
      return {
        ok: true,
        status: 200,
        headers: { get: () => '"v2-etag"' },
        json: async () =>
          legacyMode === 'up_to_date'
            ? { tag_name: 'v1.1.1', assets: [{ name: 'outline-sidebar-codex-v1.1.1.zip' }] }
            : {
                tag_name: 'v1.4.4',
                body: '- Added explicit update button\n- Unified panel assembler',
                assets: [{ name: 'outline-sidebar-codex-v1.1.4.zip' }]
              }
      };
    }
  });
  await manualChecker.refreshNow();
  assert.equal(legacyIfNoneMatch, '', 'Legacy cache without schemaVersion 2 skips If-None-Match');
  assert.equal(manualChecker.getUpdateInfo().releaseHighlights.length, 2, 'Backfills releaseHighlights on v2 upgrade');

  // checkNow ignores ETag, respects 10s manual cooldown, returns dismissed update when requested
  assert.equal(manualChecker.dismissVersion('1.1.4'), true);
  assert.equal(manualChecker.getUpdateInfo(), null, 'getUpdateInfo stays null for dismissed version');
  assert.equal(manualChecker.getUpdateInfo({ includeDismissed: true }).dismissed, true, 'includeDismissed returns dismissed update');
  const check1 = await manualChecker.checkNow({ ignoreDismissed: true });
  assert.equal(check1.status, 'available');
  assert.equal(check1.currentVersion, '1.1.1');
  assert(check1.checkedAt > 0);
  assert.equal(check1.updateInfo.latestVersion, '1.1.4');
  assert.equal(check1.updateInfo.dismissed, true);
  assert.equal(legacyIfNoneMatch, '', 'checkNow(force:true) skips If-None-Match');
  const countAfterCheck1 = legacyReqCount;
  const checkCooldown = await manualChecker.checkNow({ ignoreDismissed: true });
  assert.equal(checkCooldown.status, 'available');
  assert.equal(legacyReqCount, countAfterCheck1, '10s manual cooldown avoids duplicate GitHub requests');

  // Fresh instance reload after dismissVersion must preserve dismissed state across 304 refresh
  const reloadedUc = uc.createUpdateChecker({
    platform: 'codex',
    currentVersion: '1.1.1',
    getStoreDir: () => tmpUcDir,
    manualCooldownMs: 0,
    forceEnable: true,
    fetchFn: async () => ({
      ok: true,
      status: 304,
      headers: { get: () => '"v2"' },
      json: async () => ({})
    })
  });
  await reloadedUc.refreshNow();
  assert.equal(reloadedUc.getUpdateInfo(), null, 'reloaded update checker suppresses dismissed version after 304');
  assert.equal(reloadedUc.getUpdateInfo({ includeDismissed: true }).dismissed, true, 'reloaded includeDismissed shares persisted cache');

  // Verify disabled / up_to_date / error envelopes from checkNow
  const disCheck = await disabledChecker.checkNow({ ignoreDismissed: true });
  assert.equal(disCheck.status, 'disabled');
  const upToDateChecker = uc.createUpdateChecker({
    platform: 'codex',
    currentVersion: '1.1.1',
    getStoreDir: () => tmpUcDir,
    manualCooldownMs: 0,
    forceEnable: true,
    fetchFn: async () => ({
      ok: true,
      status: 200,
      headers: { get: () => '"v3"' },
      json: async () => ({ tag_name: 'v1.1.1', assets: [{ name: 'outline-sidebar-codex-v1.1.1.zip' }] })
    })
  });
  const utdRes = await upToDateChecker.checkNow({ ignoreDismissed: true });
  assert.equal(utdRes.status, 'up_to_date');
  assert.equal(utdRes.updateInfo, null);
  const errChecker = uc.createUpdateChecker({
    platform: 'codex',
    currentVersion: '1.1.1',
    getStoreDir: () => tmpUcDir,
    manualCooldownMs: 0,
    forceEnable: true,
    fetchFn: async () => { throw new Error('network down'); }
  });
  const errCheckRes = await errChecker.checkNow({ ignoreDismissed: true });
  assert.equal(errCheckRes.status, 'error');
  assert.equal(uc.handleUpdateAction(manualChecker, 'mark', {}), null, 'handleUpdateAction ignores non-update actions');
  fs.rmSync(tmpUcDir, { recursive: true, force: true });

  // Verify SYNC_MAP includes LICENSE, NOTICE, lib/panel-assembler.mjs, and lib/update-checker.mjs
  const syncAgySrc = fs.readFileSync(path.join(ROOT, 'agy/sync-agy.mjs'), 'utf8');
  const syncCodexSrc = fs.readFileSync(path.join(ROOT, 'codex/sync-codex.mjs'), 'utf8');
  const syncWbSrc = fs.readFileSync(path.join(ROOT, 'workbuddy/sync-workbuddy.mjs'), 'utf8');
  for (const [name, src] of [['sync-agy.mjs', syncAgySrc], ['sync-codex.mjs', syncCodexSrc], ['sync-workbuddy.mjs', syncWbSrc]]) {
    assert(src.includes("['LICENSE', 'LICENSE']"), `${name} syncs LICENSE`);
    assert(src.includes("['NOTICE', 'NOTICE']"), `${name} syncs NOTICE`);
    assert(src.includes("['lib/panel-assembler.mjs', 'lib/panel-assembler.mjs']"), `${name} syncs lib/panel-assembler.mjs`);
    assert(src.includes("['lib/update-checker.mjs', 'lib/update-checker.mjs']"), `${name} syncs lib/update-checker.mjs`);
  }

  // Verify UI markup, shims, action schemas & platform stateless update endpoints
  const sidecarHtmlSrc = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/index.html'), 'utf8');
  const sidecarAppSrc = sidecarApp;
  const dshClientSrc = fs.readFileSync(path.join(ROOT, 'dsh/dsh-client.js'), 'utf8');
  const codexShimSrc = fs.readFileSync(path.join(ROOT, 'codex/mcp-app-shim.js'), 'utf8');
  const wbShimSrc = fs.readFileSync(path.join(ROOT, 'workbuddy/mcp-app-shim.js'), 'utf8');
  assert(sidecarHtmlSrc.includes('id="updateBar"') && sidecarHtmlSrc.includes('id="updateCheckBtn"') && sidecarHtmlSrc.includes('id="updatePopover"'), 'AGY/Codex index.html includes updateBar, updateCheckBtn, and updatePopover');
  assert(sidecarAppSrc.includes('data-update-copy') && sidecarAppSrc.includes('data-update-open') && sidecarAppSrc.includes('data-update-dismiss') && sidecarAppSrc.includes('data-update-recheck'), 'AGY/Codex app.js wires update bar and popover actions');
  assert(dshClientSrc.includes('dsh-ol-updatebar') && dshClientSrc.includes('dsh-ol-updatepop') && dshClientSrc.includes('check_update') && dshClientSrc.includes('dismiss_update') && dshClientSrc.includes('open_release'), 'DSH client.js wires updateBar and popover actions');
  assert(!sidecarHtmlSrc.includes('https://') && !sidecarAppSrc.includes('https://') && !dshClientSrc.includes('https://'), 'Update bar UI keeps zero external URLs');
  assert(mcpAppBridgeSrc.includes("'check_update'") && codexShimSrc.includes('__OUTLINE_MCP_APP_BRIDGE__') && wbShimSrc.includes('__OUTLINE_MCP_APP_BRIDGE__'), 'Codex & WorkBuddy shims share mcp-app-bridge check_update exemption');

  // AGY: stateless update actions work without conversationId; stateful actions still return 400
  const agyDismiss = sidecarMod.handleOutlineAction({ action: 'dismiss_update', conversationId: 'conv-agy-b', version: '9.9.9' });
  assert.equal(agyDismiss.status, 200);
  assert.equal(agyDismiss.body.value.dismissed, true);
  assert.equal(sidecarMod.handleOutlineAction({ action: 'dismiss_update', version: '9.9.9' }).status, 200, 'AGY dismiss_update works without conversationId');
  assert.equal(sidecarMod.handleOutlineAction({ action: 'open_release', url: uc.RELEASES_LATEST_URL }).status, 200, 'AGY open_release works without conversationId');
  const agyCheck = await sidecarMod.handleOutlineAction({ action: 'check_update', force: true });
  assert.equal(agyCheck.status, 200, 'AGY check_update works without conversationId');
  assert.equal(agyCheck.body.value.status, 'disabled');
  for (const statefulAction of ['backfill', 'mark', 'regroup', 'clear', 'refine', 'refine_apply']) {
    assert.equal(sidecarMod.handleOutlineAction({ action: statefulAction }).status, 400, `AGY stateful action ${statefulAction} still requires conversationId`);
  }

  // Codex: schema includes `force`, stateless update actions work unbound, stateful actions still error
  const codexMain = await importRel('codex/mcp-server.mjs');
  const codexActionTool = codexMain.TOOLS.find((t) => t.name === 'outline_panel_action');
  assert(codexActionTool && codexActionTool.inputSchema.properties.force, 'Codex outline_panel_action schema includes force');
  const codexDismiss = await codexMain.handleRpcRequest({
    jsonrpc: '2.0',
    id: 99,
    method: 'tools/call',
    params: { name: 'outline_panel_action', arguments: { action: 'dismiss_update', version: '9.9.9' } }
  });
  assert.equal(codexDismiss.result.isError, false, 'Codex dismiss_update works even when unbound');
  assert.equal(codexDismiss.result.structuredContent.value.dismissed, true);
  const codexCheck = await codexMain.handleRpcRequest({
    jsonrpc: '2.0',
    id: 100,
    method: 'tools/call',
    params: { name: 'outline_panel_action', arguments: { action: 'check_update', force: true } }
  });
  assert.equal(codexCheck.result.isError, false, 'Codex check_update works even when unbound');
  assert.equal(codexCheck.result.structuredContent.value.status, 'disabled');
  const inheritedThreadId = process.env.CODEX_THREAD_ID;
  delete process.env.CODEX_THREAD_ID;
  const codexMarkUnbound = await codexMain.handleRpcRequest({
    jsonrpc: '2.0',
    id: 101,
    method: 'tools/call',
    params: { name: 'outline_panel_action', arguments: { action: 'mark', id: 't1' } }
  }).finally(() => {
    if (inheritedThreadId !== undefined) process.env.CODEX_THREAD_ID = inheritedThreadId;
  });
  assert.equal(codexMarkUnbound.result.isError, true, 'Codex stateful action still rejects missing threadId');

  // WorkBuddy: schema includes `force`, stateless update actions work unbound, stateful actions still error
  const prevWbNoListenForUc = process.env.OUTLINE_WORKBUDDY_NO_LISTEN;
  process.env.OUTLINE_WORKBUDDY_NO_LISTEN = '1';
  const wbMain = await importRel('workbuddy/mcp-server.mjs');
  if (prevWbNoListenForUc === undefined) delete process.env.OUTLINE_WORKBUDDY_NO_LISTEN;
  else process.env.OUTLINE_WORKBUDDY_NO_LISTEN = prevWbNoListenForUc;
  const wbActionTool = wbMain.TOOLS.find((t) => t.name === 'outline_panel_action');
  assert(wbActionTool && wbActionTool.inputSchema.properties.force, 'WorkBuddy outline_panel_action schema includes force');
  const wbCheck = await wbMain.handleRpcRequest({
    jsonrpc: '2.0',
    id: 102,
    method: 'tools/call',
    params: { name: 'outline_panel_action', arguments: { action: 'check_update', force: true } }
  });
  assert.equal(wbCheck.result.isError, false, 'WorkBuddy check_update works even when unbound');
  assert.equal(wbCheck.result.structuredContent.value.status, 'disabled');
  const wbMarkUnbound = await wbMain.handleRpcRequest({
    jsonrpc: '2.0',
    id: 103,
    method: 'tools/call',
    params: { name: 'outline_panel_action', arguments: { action: 'mark', id: 't1' } }
  });
  assert.equal(wbMarkUnbound.result.isError, true, 'WorkBuddy stateful action still rejects missing sessionId');

  // DSH: stateless update actions work without sessionId; stateful actions still return 400
  const dshDismissNoId = await callDshRoute('POST', '/api/dsh-outline-sidebar/action', { action: 'dismiss_update', version: '9.9.9' });
  assert.equal(dshDismissNoId.status, 200, 'DSH dismiss_update works without sessionId');
  const dshOpenNoId = await callDshRoute('POST', '/api/dsh-outline-sidebar/action', { action: 'open_release', url: uc.RELEASES_LATEST_URL });
  assert.equal(dshOpenNoId.status, 200, 'DSH open_release works without sessionId');
  const dshCheckNoId = await callDshRoute('POST', '/api/dsh-outline-sidebar/action', { action: 'check_update', force: true });
  assert.equal(dshCheckNoId.status, 200, 'DSH check_update works without sessionId');
  assert.equal(dshCheckNoId.json.value.status, 'disabled');
  const dshDismissOk = await callDshRoute('POST', '/api/dsh-outline-sidebar/action', { action: 'dismiss_update', sessionId: 'sess-dsh-team', version: '9.9.9' });
  assert.equal(dshDismissOk.status, 200);
  assert.equal(dshDismissOk.json.value.dismissed, true);
  for (const statefulAction of ['backfill', 'mark', 'regroup', 'clear', 'refine', 'refine_apply']) {
    const r = await callDshRoute('POST', '/api/dsh-outline-sidebar/action', { action: statefulAction });
    assert.equal(r.status, 400, `DSH stateful action ${statefulAction} still requires sessionId`);
  }

  // ============================================================================
  // PART F: Live Client State Alignment (B1–B5) + README Refine Asset Check
  // ============================================================================
  {
    const agyParserF = await importRel('lib/parsers/agy-transcript.mjs');
    const codexParserF = await importRel('lib/parsers/codex-transcript.mjs');
    const dshSyncF = await importRel('dsh/dsh-sync.mjs');
    const tbF = await importRel('lib/turn-builder.mjs');
    const ioF = await importRel('agy/agy-session-io.mjs');

    // B1: AGY interim text + pending tool_call resolves to DOING; transient ERROR_MESSAGE clears on recovery
    const agyRunningText = [
      JSON.stringify({ type: 'USER_INPUT', source: 'USER_EXPLICIT', content: 'Check logs', created_at: '2026-12-22T01:00:00Z' }),
      JSON.stringify({ type: 'PLANNER_RESPONSE', content: 'Let me inspect logs first...', tool_calls: [{ name: 'run_command', args: { CommandLine: '"ls"' } }] }),
      JSON.stringify({ type: 'GENERIC', status: 'DONE', content: 'Command exited with code 0.' })
    ].join('\n');
    const agyRunningTurns = buildNodesFromMessages(agyParserF.parseAntigravityTranscriptWithSignals(agyRunningText, ['/repo']).messages, ['/repo']);
    assert.equal(attachResolvedStatuses(agyRunningTurns)[0].status, 'DOING', 'AGY interim text + pending tool return resolves to DOING');

    const agyRecoveredText = [
      JSON.stringify({ type: 'USER_INPUT', source: 'USER_EXPLICIT', content: 'Fix build', created_at: '2026-12-22T01:00:00Z' }),
      JSON.stringify({ type: 'ERROR_MESSAGE', error: 'Transient rate limit' }),
      JSON.stringify({ type: 'PLANNER_RESPONSE', content: 'Retried and fixed cleanly.' })
    ].join('\n');
    const agyRecoveredTurns = buildNodesFromMessages(agyParserF.parseAntigravityTranscriptWithSignals(agyRecoveredText, ['/repo']).messages, ['/repo']);
    assert.equal(attachResolvedStatuses(agyRecoveredTurns)[0].status, 'DONE', 'AGY transient ERROR_MESSAGE cleared after recovery reply');

    // B1: AGY Stop hook -> PAUSED / ERRORED, cleared by next PostToolUse
    ioF.recordHookEvent({ hookEventName: 'Stop', conversationId: 'conv-stop-test', terminationReason: 'USER_CANCELED', fullyIdle: true });
    assert.equal(ioF.loadSession('conv-stop-test').liveStopState.status, 'PAUSED', 'Stop USER_CANCELED records PAUSED');
    ioF.recordHookEvent({ hookEventName: 'Stop', conversationId: 'conv-stop-test', terminationReason: 'ERROR', error: 'Boom', fullyIdle: true });
    assert.equal(ioF.loadSession('conv-stop-test').liveStopState.status, 'ERRORED', 'Stop ERROR records ERRORED');
    ioF.recordHookEvent({ hookEventName: 'PostToolUse', conversationId: 'conv-stop-test', toolCall: { name: 'run_command', args: { CommandLine: 'echo ok' } } });
    assert.equal(ioF.loadSession('conv-stop-test').liveStopState, null, 'PostToolUse clears stale liveStopState');

    // B2: DSH pending tool-call resolves to DOING; turn/aborted resolves to PAUSED
    const dshLiveMsgs = [
      { id: 'lu1', role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: 'Run test' }] },
      { id: 'la1', role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text: 'Running now' }, { type: 'tool-call', id: 'tc-live', name: 'bash', arguments: { command: 'npm test' } }] }
    ];
    const dshLiveEvents = [{ type: 'user/message', seq: 1, time: 1000, data: { id: 'lu1' } }];
    const dshLiveTurns = buildNodesFromMessages(dshSyncF.parseDshMessagesWithSignals(dshLiveMsgs, ['/repo'], dshLiveEvents).messages, ['/repo']);
    assert.equal(attachResolvedStatuses(dshLiveTurns)[0].status, 'DOING', 'DSH pending tool-call without tool/result resolves to DOING');

    const dshAbortEvents = [
      { type: 'user/message', seq: 1, time: 1000, data: { id: 'lu1' } },
      { type: 'assistant/message', seq: 2, time: 1100, data: { message: { id: 'la1' } } },
      { type: 'turn/aborted', seq: 3, time: 1200, data: {} }
    ];
    const dshAbortTurns = buildNodesFromMessages(dshSyncF.parseDshMessagesWithSignals(dshLiveMsgs, ['/repo'], dshAbortEvents).messages, ['/repo']);
    assert.equal(attachResolvedStatuses(dshAbortTurns)[0].status, 'PAUSED', 'DSH turn/aborted resolves to PAUSED');

    // B3: Codex inProgress + request_user_input surfaces NEEDOK (not shadowed by DOING)
    const cxAsk = codexParserF.parseCodexThreadItemsWithSignals(
      [
        { turn_id: 'cx-t1', item_type: 'userMessage', item_json: JSON.stringify({ type: 'userMessage', content: [{ type: 'text', text: 'Deploy' }] }) },
        { turn_id: 'cx-t1', item_type: 'mcpToolCall', item_json: JSON.stringify({ type: 'mcpToolCall', server: 'ui', tool: 'request_user_input', status: 'inProgress', arguments: { questions: [{ question: 'Proceed?' }] } }) }
      ],
      ['/repo'],
      { 'cx-t1': 'inProgress' }
    );
    const cxAskTurns = buildNodesFromMessages(cxAsk.messages, ['/repo']);
    assert.equal(attachResolvedStatuses(cxAskTurns)[0].status, 'NEEDOK', 'Codex pending request_user_input overrides inProgress DOING');
    assert(fs.readFileSync(path.join(ROOT, 'codex/codex-db.mjs'), 'utf8').includes("'%user_input%'"), 'codex-db.mjs preserves request_user_input arguments');

    // B5: Rhetorical mid-reply ? ignored while genuine closing ? extracted
    const rhetorical = tbF.extractAssistantSemantics(['为什么会这样？因为缓存未刷新。\n\n已经修复并验证通过。']);
    assert.deepEqual(rhetorical.openItems, [], 'Rhetorical opening/mid-reply ? ignored when answer ends declaratively');
    const closingAsk = tbF.extractAssistantSemantics(['已完成代码修改。\n\n需要顺便提交 PR 吗？']);
    assert.deepEqual(closingAsk.openItems, ['需要顺便提交 PR 吗？'], 'Genuine closing ? extracted');

    // README Refine annotated screenshot check
    const refineImgPath = path.join(ROOT, 'docs/components/refine-semantic-topology.webp');
    assert(fs.existsSync(refineImgPath), 'README Refine annotated screenshot exists');
    assert(fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8').includes('docs/components/refine-semantic-topology.webp'), 'README.md embeds Refine screenshot');
    assert(fs.readFileSync(path.join(ROOT, 'README.en.md'), 'utf8').includes('docs/components/refine-semantic-topology.webp'), 'README.en.md embeds Refine screenshot');

    // Regression: stdio MCP server drains large 254KB resources/read before EOF exit
    {
      const r1 = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
      const r2 = JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'resources/read', params: { uri: 'ui://outline-sidebar/panel-v1' } });
      const stdioEnv = { ...process.env };
      delete stdioEnv.OUTLINE_CODEX_NO_LISTEN;
      const cxRes = spawnSync('node', ['--no-warnings', './codex/mcp-server.mjs'], {
        cwd: ROOT,
        env: stdioEnv,
        input: `${r1}\n${r2}\n`,
        encoding: 'utf8',
        timeout: 8000,
        maxBuffer: 4 * 1024 * 1024,
        windowsHide: true
      });
      assert.equal(cxRes.status, 0, 'Codex stdio MCP exits cleanly on EOF');
      const cxLines = cxRes.stdout.trim().split('\n').map((l) => JSON.parse(l));
      assert.equal(cxLines.length, 2, 'Codex stdio MCP flushes both responses before exit');
      assert(cxLines[1].result.contents[0].text.length > 100000, 'Full >100KB panel HTML flushed intact');
    }

    // Regression: AGY Stop + refineOutline preserves extraSig & prevents overwriting refined tail status
    {
      const tmpRefBrain = fs.mkdtempSync(path.join(os.tmpdir(), 'ol-ref-stop-'));
      const prevBrain = process.env.OUTLINE_SIDEBAR_BRAIN_DIR;
      process.env.OUTLINE_SIDEBAR_BRAIN_DIR = tmpRefBrain;
      try {
        const cid = 'conv-ref-extra-sig';
        const lDir = path.join(tmpRefBrain, cid, '.system_generated', 'logs');
        fs.mkdirSync(lDir, { recursive: true });
        fs.writeFileSync(path.join(lDir, 'transcript.jsonl'), [
          JSON.stringify({ type: 'USER_INPUT', source: 'USER_EXPLICIT', content: 'Implement fix', created_at: '2026-12-22T02:00:00Z' }),
          JSON.stringify({ type: 'PLANNER_RESPONSE', content: 'Working', tool_calls: [{ name: 'run_command', args: { CommandLine: '"ls"' } }], created_at: '2026-12-22T02:00:01Z' })
        ].join('\n'));
        const agyStoreF = await importRel('agy/agy-store.mjs');
        ioF.recordHookEvent({ hookEventName: 'Stop', conversationId: cid, terminationReason: 'NO_TOOL_CALL', fullyIdle: true, lastUserInput: 'Implement fix' });
        agyStoreF.refineOutline(cid, [{ title: 'Fix', children: [{ title: 'Implement fix', sourceTurns: [1], status: 'DONE', conclusion: 'Done' }] }]);
        const afterSync = agyStoreF.syncSessionFromTranscript(cid);
        const child = afterSync.nodes.find((n) => !n.isTopicGroup);
        assert.equal(child.status, 'DONE', 'refineOutline keeps extraSig so immediate sync preserves refined DONE status');
        // Tool-only turn with Stop(DONE) resolves to DONE (never stuck in DOING)
        const cidToolOnly = 'conv-tool-only-stop';
        const lDir2 = path.join(tmpRefBrain, cidToolOnly, '.system_generated', 'logs');
        fs.mkdirSync(lDir2, { recursive: true });
        fs.writeFileSync(path.join(lDir2, 'transcript.jsonl'), [
          JSON.stringify({ type: 'USER_INPUT', source: 'USER_EXPLICIT', content: 'Run tool', created_at: '2026-12-22T02:00:00Z' }),
          JSON.stringify({ type: 'PLANNER_RESPONSE', content: '', tool_calls: [{ name: 'run_command', args: { CommandLine: '"ls"' } }], created_at: '2026-12-22T02:00:01Z' })
        ].join('\n'));
        ioF.recordHookEvent({ hookEventName: 'Stop', conversationId: cidToolOnly, terminationReason: 'NO_TOOL_CALL', fullyIdle: true, lastUserInput: 'Run tool' });
        const toolOnlySynced = agyStoreF.syncSessionFromTranscript(cidToolOnly);
        assert.equal(attachResolvedStatuses(toolOnlySynced.nodes)[0].status, 'DONE', 'Tool-only turn settled to DONE on Stop(NO_TOOL_CALL, fullyIdle:true)');
      } finally {
        if (prevBrain === undefined) delete process.env.OUTLINE_SIDEBAR_BRAIN_DIR;
        else process.env.OUTLINE_SIDEBAR_BRAIN_DIR = prevBrain;
        fs.rmSync(tmpRefBrain, { recursive: true, force: true });
      }
    }

    // Regression: Resume banner treats heuristic openItems NEEDOK below stale alert, explicit gateReason stays Priority 1
    {
      const hsF = await importRel('lib/harness-signals.mjs');
      const staleVsOpen = attachResolvedStatuses([
        { id: 't1', turn: 1, kind: 'turn', title: 'Verified', conclusion: 'ok', isStale: true, staleFiles: ['a.js'] },
        { id: 't2', turn: 2, kind: 'turn', title: 'ClosingQ', conclusion: 'done', openItems: ['需要顺便改测试吗？'] }
      ], { refined: true });
      assert.equal(hsF.computeResumeBanner(staleVsOpen, { refined: true }).openAnchor.kind, 'stale', 'Heuristic openItems NEEDOK yields to Priority 2 stale alert');
      const realGateVsStale = attachResolvedStatuses([
        { id: 't1', turn: 1, kind: 'turn', title: 'Verified', conclusion: 'ok', isStale: true, staleFiles: ['a.js'] },
        { id: 't2', turn: 2, kind: 'turn', title: 'Asked', status: 'NEEDOK', gateReason: 'Confirm deploy?', conclusion: '' }
      ], { refined: true });
      assert.equal(hsF.computeResumeBanner(realGateVsStale, { refined: true }).openAnchor.kind, 'gate', 'Explicit gateReason NEEDOK stays Priority 1 gate');
    }

    // Regression: AGY object error unwrap, terminal status preserved over ask_question, trailing /outline doesn't steal DOING, Turn-1 sidecar link stripped
    {
      const errObjTr = [
        JSON.stringify({ type: 'USER_INPUT', source: 'USER_EXPLICIT', content: 'Do work' }),
        JSON.stringify({ type: 'PLANNER_RESPONSE', status: 'ERROR', error: { message: 'Quota hit' }, tool_calls: [{ name: 'ask_question', args: { questions: JSON.stringify([{ question: 'Retry?' }]) } }] })
      ].join('\n');
      const errObjNodes = buildNodesFromMessages(agyParserF.parseAntigravityTranscriptWithSignals(errObjTr, ['/repo']).messages, ['/repo']);
      assert.equal(errObjNodes[0].status, 'ERRORED', 'Terminal ERROR on PLANNER_RESPONSE not overwritten by ask_question');
      assert.equal(errObjNodes[0].gateReason, 'Quota hit', 'Object error unwrapped without [object Object]');

      ioF.recordHookEvent({ hookEventName: 'Stop', conversationId: 'conv-err-obj', terminationReason: 'ERROR', error: { message: 'Network reset' }, fullyIdle: true });
      assert.equal(ioF.loadSession('conv-err-obj').liveStopState.gateReason, 'Network reset', 'Stop hook unwraps object error');

      const trailingOutlineTr = [
        JSON.stringify({ type: 'USER_INPUT', source: 'USER_EXPLICIT', content: 'Build app' }),
        JSON.stringify({ type: 'PLANNER_RESPONSE', content: 'Running...', tool_calls: [{ name: 'run_command', args: { CommandLine: '"npm test"' } }] }),
        JSON.stringify({ type: 'USER_INPUT', source: 'USER_EXPLICIT', content: '/outline' })
      ].join('\n');
      const trailNodes = buildNodesFromMessages(agyParserF.parseAntigravityTranscriptWithSignals(trailingOutlineTr, ['/repo']).messages, ['/repo']);
      assert.equal(trailNodes.length, 1);
      assert.equal(attachResolvedStatuses(trailNodes)[0].status, 'DOING', 'Trailing bare /outline does not steal DOING from active turn');

      const turn1AutoLink = tbF.extractAssistantSemantics(['已经实现功能。\n\n需要继续同步吗？\n\n[Outline](sidecar://outline-sidebar/outline_pane/)']);
      assert.deepEqual(turn1AutoLink.openItems, ['需要继续同步吗？'], 'Turn-1 auto-open sidecar link does not mask closing question');
    }

    // Regression: DSH multi-turn abort keeps Turn 1 PAUSED without disabling Turn 2 live detection & clears stale gateReason
    {
      const mtMsgs = [
        { id: 'mu1', role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: 'Turn 1' }] },
        { id: 'ma1', role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text: 'Need approval' }, { type: 'tool-call', id: 'mc1', name: 'edit', arguments: { path: '/repo/a.js' } }] },
        { id: 'mu2', role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: 'Turn 2' }] },
        { id: 'ma2', role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text: 'Running' }, { type: 'tool-call', id: 'mc2', name: 'bash', arguments: { command: 'npm test' } }] }
      ];
      const mtEvents = [
        { type: 'user/message', seq: 1, time: 1000, data: { id: 'mu1' } },
        { type: 'assistant/message', seq: 2, time: 1100, data: { message: { id: 'ma1' } } },
        { type: 'approval/asked', seq: 3, time: 1200, data: { id: 'ap-mt', toolName: 'edit', callId: 'mc1', reason: 'Approve edit' } },
        { type: 'turn/aborted', seq: 4, time: 1300, data: {} },
        { type: 'user/message', seq: 5, time: 2000, data: { id: 'mu2' } },
        { type: 'assistant/message', seq: 6, time: 2100, data: { message: { id: 'ma2' } } }
      ];
      const mtTurns = buildNodesFromMessages(dshSyncF.parseDshMessagesWithSignals(mtMsgs, ['/repo'], mtEvents).messages, ['/repo']);
      assert.equal(mtTurns[0].status, 'PAUSED', 'Turn 1 retains PAUSED after Turn 2 begins');
      assert(!mtTurns[0].gateReason, 'Aborted turn clears stale approval gateReason');
      assert.equal(attachResolvedStatuses(mtTurns)[1].status, 'DOING', 'Turn 2 live pending tool-call still resolves to DOING');
    }

    // Regression: Codex request_user_input parses JSON string args and clears on terminal status
    {
      const cxStr = codexParserF.parseCodexThreadItemsWithSignals(
        [
          { turn_id: 'cs1', item_type: 'userMessage', item_json: JSON.stringify({ type: 'userMessage', content: [{ type: 'text', text: 'Ask' }] }) },
          { turn_id: 'cs1', item_type: 'mcpToolCall', item_json: JSON.stringify({ type: 'mcpToolCall', server: 'ui', tool: 'request_user_input', status: 'inProgress', arguments: JSON.stringify({ questions: [{ question: 'Pick A or B?' }] }) }) }
        ],
        ['/repo'],
        { cs1: 'inProgress' }
      );
      const cxStrTurns = buildNodesFromMessages(cxStr.messages, ['/repo']);
      assert.equal(cxStrTurns[0].gateReason, 'Pick A or B?', 'Codex request_user_input parses JSON string arguments');

      const cxDone = codexParserF.parseCodexThreadItemsWithSignals(
        [
          { turn_id: 'cs2', item_type: 'userMessage', item_json: JSON.stringify({ type: 'userMessage', content: [{ type: 'text', text: 'Ask cancelled' }] }) },
          { turn_id: 'cs2', item_type: 'mcpToolCall', item_json: JSON.stringify({ type: 'mcpToolCall', server: 'ui', tool: 'request_user_input', status: 'inProgress', arguments: { questions: [{ question: 'Old?' }] } }) },
          { turn_id: 'cs2', item_type: 'mcpToolCall', item_json: JSON.stringify({ type: 'mcpToolCall', server: 'ui', tool: 'request_user_input', status: 'cancelled', arguments: {} }) },
          { turn_id: 'cs2', item_type: 'agentMessage', item_json: JSON.stringify({ type: 'agentMessage', text: 'Done after cancel.' }) }
        ],
        ['/repo'],
        { cs2: 'completed' }
      );
      assert.equal(attachResolvedStatuses(buildNodesFromMessages(cxDone.messages, ['/repo']))[0].status, 'DONE', 'Terminal cancelled request_user_input clears NEEDOK');
    }

    // Regression: Single pinned anchor uses <button type="button"> & icons.js exports normalizeClientStatus
    {
      const sidecarIconsF = sidecarIcons;
      const sidecarAppF = sidecarApp;
      const clientF = fs.readFileSync(path.join(ROOT, 'dsh/dsh-client.js'), 'utf8');
      assert(sidecarIconsF.includes('normalizeClientStatus,'), 'sidecars/outline_pane/icons.js exports normalizeClientStatus');
      assert(sidecarAppF.includes('<button type="button" class="resume-row" data-jump='), 'AGY/Codex single pinned anchor uses native button');
      assert(clientF.includes("h('button', { key: 'pins', type: 'button', className: 'dsh-ol-rrow'"), 'DSH single pinned anchor uses native button');
    }

    // PART G: User Question Weighting in Refine + Dedicated Q&A Lens (`qa`)
    {
      const { serializeSessionForRefine, buildRefineSystemInstructions } = await importRel('lib/refine-core.mjs');
      const { buildCoreOutlineTools } = await importRel('lib/mcp-transport.mjs');
      const { isUserQuestionNode, buildNodesFromTopics, applyGeneratedOutline, toMarkdown, buildOutlineStats, buildRulerModel } = await importRel('lib/outline-core.mjs');

      // 1. Implicit vs explicit user question detection (excludes pure imperatives)
      const qaMsgs = [
        { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '帮我改一下 README 里的文案' }] },
        { role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text: '已修改 README 文案。' }] },
        { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '为什么这里要用 SQLite' }] },
        { role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text: '因为 Codex 本机历史存在 SQLite 中，只读查询更快。' }] },
        { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '它和 rollout JSONL 有什么区别？' }] },
        { role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text: 'SQLite 支持 JSON1 投影过滤大体积输出，JSONL 仅作缺失兜底。' }] }
      ];
      const qaTurns = buildNodesFromMessages(qaMsgs, []);
      assert.equal(qaTurns.length, 3);
      assert.equal(qaTurns[0].question, '', 'Pure imperative command is not classified as a user question');
      assert.equal(qaTurns[1].question, '为什么这里要用 SQLite', 'Implicit CN question without ? is extracted');
      assert.equal(qaTurns[2].question, '它和 rollout JSONL 有什么区别？', 'Explicit CN question with ？ is extracted');
      assert.equal(isUserQuestionNode(qaTurns[0]), false);
      assert.equal(isUserQuestionNode(qaTurns[1]), true);

      // 2. Refine serialization marks user questions & keeps them under tight truncation budget
      const fillerTurns = [];
      for (let i = 1; i <= 12; i += 1) {
        fillerTurns.push({
          id: `ft${i}`,
          turn: i,
          kind: 'turn',
          title: `Execution step ${i} refactoring module code`,
          userPreview: `Please refactor execution step ${i} and verify formatting across helper files.`,
          question: i === 4 ? '为什么需要把这部分拆到独立核心文件？' : '',
          conclusion: `Completed step ${i} with clean diff and passing syntax checks.`,
          replyPreview: i === 4 ? '因为 AGY、Codex 和 DSH 三端共用核心逻辑，拆出来避免三处各自维护分叉。' : ''
        });
      }
      const serializedQa = JSON.parse(serializeSessionForRefine(fillerTurns, 1600));
      const keptQ = serializedQa.find((it) => it.turn === 4);
      assert(keptQ && keptQ.isUserQuestion === true, 'Refine serialization prioritizes mid-session user question under tight budget');
      assert.equal(keptQ.question, '为什么需要把这部分拆到独立核心文件？');
      assert(keptQ.reply && keptQ.reply.includes('避免三处各自维护分叉'), 'Refine serialization includes fuller reply preview for user questions');
      const refineInstr = buildRefineSystemInstructions();
      assert(refineInstr.includes('HIGH PRIORITY FOR USER QUESTIONS'), 'Refine system instructions emphasize user question priority');
      assert(refineInstr.includes('Do NOT merge, fold away, or omit a user question turn'), 'Refine forbids swallowing user question turns');

      // 3. applyGeneratedOutline inherits missing question & restores omitted user question turn
      const qaSession = { conversationId: 'qa-restore', title: '', nodes: [...qaTurns], nextSeq: 4, refined: false };
      const partialRefined = buildNodesFromTopics([
        {
          title: '存储说明',
          children: [
            { title: '修改 README', sourceTurns: [1], status: 'DONE', question: '', conclusion: '更新完成' },
            { title: 'SQLite 选型原因', sourceTurns: [2], status: 'DONE', question: '', conclusion: '' }
          ]
        }
      ]);
      applyGeneratedOutline(qaSession, partialRefined, true, { transcriptTurns: qaTurns });
      const inheritedQ = qaSession.nodes.find((n) => Array.isArray(n.sourceTurns) && n.sourceTurns.includes(2));
      assert.equal(inheritedQ.question, '为什么这里要用 SQLite', 'Mapped turn inherits omitted question from transcript');
      assert(inheritedQ.conclusion.includes('只读查询更快'), 'Mapped turn inherits omitted conclusion from transcript');
      const restoredQ = qaSession.nodes.find((n) => Array.isArray(n.sourceTurns) && n.sourceTurns.includes(3));
      assert(restoredQ, 'Completely omitted user question turn is restored automatically on refine');
      assert.equal(restoredQ.question, '它和 rollout JSONL 有什么区别？');
      assert.equal(restoredQ.parentId, qaSession.nodes[0].id, 'Restored question attaches to nearest preceding root topic');

      // 4. Attention Ruler elevates completed pure Q&A turn above done-minor
      const qaRuler = buildRulerModel([
        { id: 'r1', turn: 1, kind: 'turn', title: 'Done cmd', status: 'DONE', question: '', conclusion: 'ok', touchedFiles: [], commands: [], openItems: [] },
        { id: 'r2', turn: 2, kind: 'turn', title: 'Why SQLite?', status: 'DONE', question: '为什么用 SQLite？', conclusion: '只读更快', touchedFiles: [], commands: [], openItems: [] }
      ]);
      assert.equal(qaRuler.items[0].weightTier, 'done-minor');
      assert.equal(qaRuler.items[1].weightTier, 'done-rich', 'Completed Q&A turn promoted to done-rich on Attention Ruler');
      assert.equal(qaRuler.items[1].hasQuestion, true);

      // 5. Markdown export, stats, and MCP schema support `qa` lens
      const qaMd = toMarkdown(qaSession, 'qa');
      assert(qaMd.includes('为什么这里要用 SQLite') && qaMd.includes('- 答: '), 'qa Markdown exports Chinese questions with pure Chinese 答: answers');
      assert(toMarkdown(qaSession, 'qa', 'en').includes('- A: '), 'qa Markdown exports A: answers in English mode');
      assert(qaMd.includes('它和 rollout JSONL 有什么区别？'), 'qa Markdown includes restored question');
      assert(!qaMd.includes('修改 README'), 'qa Markdown excludes pure execution turns');
      assert.equal(buildOutlineStats(qaSession.nodes).questionsCount, 2, 'Stats counts questions accurately');
      const coreTools = buildCoreOutlineTools({ idField: 'conversationId' });
      assert(coreTools.find((t) => t.name === 'outline_get').inputSchema.properties.lens.enum.includes('qa'), 'outline_get schema supports qa lens');
      assert(coreTools.find((t) => t.name === 'outline_export').inputSchema.properties.lens.enum.includes('qa'), 'outline_export schema supports qa lens');
      const cxToolsMod = await importRel('codex/mcp-server.mjs');
      assert.deepEqual(
        cxToolsMod.TOOLS.find((t) => t.name === 'outline_panel_get').inputSchema.properties.lens.enum,
        ['all', 'qa', 'conclusions', 'open'],
        'Codex outline_panel_get schema supports qa lens'
      );

      // 6. Sidecar & DSH UI contract checks for Q&A lens & question surfacing
      const sidecarHtmlQa = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/index.html'), 'utf8');
      const sidecarIconsQa = sidecarIcons;
      const sidecarAppQa = sidecarApp;
      const clientQa = fs.readFileSync(path.join(ROOT, 'dsh/dsh-client.js'), 'utf8');
      assert(sidecarHtmlQa.includes('data-lens="qa"') && sidecarHtmlQa.includes('id="lensQaBtn"'), 'Sidecar HTML renders Q&A lens button');
      assert(sidecarIconsQa.includes('ICON_QA'), 'Sidecar icons.js exports ICON_QA');
      assert(sidecarAppQa.includes('isQuestionNode') && sidecarAppQa.includes('isSurfacedNode') && sidecarAppQa.includes("state.lens === 'qa'"), 'Sidecar app.js surfaces questions and renders Q&A lens');
      assert(clientQa.includes('ICON_QA') && clientQa.includes("lens === 'qa'") && clientQa.includes('isSurfacedNode'), 'DSH client.js surfaces questions and renders Q&A lens');
    }
  }

  fs.rmSync(tmpAgyStore, { recursive: true, force: true });
  fs.rmSync(tmpDshStore, { recursive: true, force: true });
  fs.rmSync(tmpCodexAdvData, { recursive: true, force: true });
}

console.log('CODEX_DESKTOP_VERIFY_PASSED');

// ============================================================================
// PART H: WorkBuddy Desktop (`workbuddy` v1.11.0) Adapter & MCP App Verification
// ============================================================================
{
  const tmpWbHome = fs.mkdtempSync(path.join(os.tmpdir(), 'ol-wb-home-'));
  const tmpWbData = fs.mkdtempSync(path.join(os.tmpdir(), 'ol-wb-data-'));
  const tmpWbSync = fs.mkdtempSync(path.join(os.tmpdir(), 'ol-wb-sync-'));
  const prevEnv = {
    OUTLINE_WORKBUDDY_HOME: process.env.OUTLINE_WORKBUDDY_HOME,
    OUTLINE_WORKBUDDY_DATA_DIR: process.env.OUTLINE_WORKBUDDY_DATA_DIR,
    OUTLINE_WORKBUDDY_NO_LISTEN: process.env.OUTLINE_WORKBUDDY_NO_LISTEN
  };
  process.env.OUTLINE_WORKBUDDY_HOME = tmpWbHome;
  process.env.OUTLINE_WORKBUDDY_DATA_DIR = tmpWbData;
  process.env.OUTLINE_WORKBUDDY_NO_LISTEN = '1';

  try {
    // 1. Manifests & versions
    const wbManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'workbuddy/.codebuddy-plugin/plugin.json'), 'utf8'));
    const wbMcpCfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'workbuddy/.mcp.json'), 'utf8'));
    const wbHooksCfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'workbuddy/hooks/hooks.json'), 'utf8'));
    const wbSkill = fs.readFileSync(path.join(ROOT, 'workbuddy/skills/outline/SKILL.md'), 'utf8');
    assert.equal(wbManifest.name, 'outline-sidebar');
    assert.equal(wbManifest.version, '1.11.0');
    assert.equal(wbManifest.displayName, 'Whiteboard');
    assert(wbMcpCfg.mcpServers['outline-sidebar'].args.some((a) => a.includes('${CODEBUDDY_PLUGIN_ROOT}')), 'WorkBuddy .mcp.json uses CODEBUDDY_PLUGIN_ROOT');
    assert(Array.isArray(wbHooksCfg.hooks.SessionStart) && Array.isArray(wbHooksCfg.hooks.PostToolUse), 'WorkBuddy hooks.json defines SessionStart and PostToolUse');
    assert(wbSkill.includes('outline_open') && wbSkill.includes('host/getWBCurrentSessionId'), 'WorkBuddy SKILL.md documents outline_open auto-bind');

    // 2. Transcript parser with Harness signals
    const wbParser = await importRel('lib/parsers/workbuddy-transcript.mjs');
    const projDir = path.join(tmpWbHome, 'projects', 'Users-example-repo');
    fs.mkdirSync(projDir, { recursive: true });
    fs.mkdirSync(path.join(tmpWbHome, 'app'), { recursive: true });
    fs.writeFileSync(path.join(tmpWbHome, 'app', 'app-config.json'), JSON.stringify({ locale: 'zh-CN' }), 'utf8');

    const wbSid = 'wb-sess-001';
    const wbJsonl = [
      JSON.stringify({ type: 'session-meta', id: 'm1', sessionId: wbSid, timestamp: 1700000000000 }),
      JSON.stringify({ type: 'ai-title', id: 't0', aiTitle: 'WorkBuddy 测试会话', sessionId: wbSid, cwd: '/repo', timestamp: 1700000001000 }),
      // Injected context block (must be ignored!)
      JSON.stringify({ type: 'message', role: 'user', providerData: { startsNewUserRequest: false }, content: [{ type: 'input_text', text: '<system-reminder data-role="additional-data"><current_time>2026</current_time></system-reminder>' }], timestamp: 1700000002000 }),
      // Real turn 1: edit + passing test + artifact
      JSON.stringify({ type: 'message', role: 'user', providerData: { startsNewUserRequest: true }, content: [{ type: 'text', text: '修复登录逻辑并跑测试' }], cwd: '/repo', timestamp: 1700000010000 }),
      JSON.stringify({ type: 'function_call', callId: 'c1', name: 'Edit', arguments: JSON.stringify({ file_path: '/repo/src/auth.js', old_string: 'a', new_string: 'b' }), cwd: '/repo', timestamp: 1700000011000 }),
      JSON.stringify({ type: 'function_call_result', callId: 'c1', name: 'Edit', status: 'completed', output: { type: 'text', text: 'ok' }, timestamp: 1700000012000 }),
      JSON.stringify({ type: 'function_call', callId: 'c2', name: 'Bash', arguments: JSON.stringify({ command: 'npm test' }), cwd: '/repo', timestamp: 1700000013000 }),
      JSON.stringify({ type: 'function_call_result', callId: 'c2', name: 'Bash', status: 'completed', output: { type: 'text', text: 'pass' }, providerData: { toolResult: { rawResponse: { exitCode: 0 } } }, timestamp: 1700000014000 }),
      JSON.stringify({ type: 'function_call', callId: 'c3', name: 'present_files', arguments: JSON.stringify({ files: ['/repo/docs/report.md'], cwd: '/repo' }), timestamp: 1700000015000 }),
      JSON.stringify({ type: 'function_call_result', callId: 'c3', name: 'present_files', status: 'completed', output: [{ type: 'text', text: 'ok' }], timestamp: 1700000016000 }),
      JSON.stringify({ type: 'function_call', callId: 'c4', name: 'show_widget', arguments: JSON.stringify({ title: '指标看板' }), timestamp: 1700000017000 }),
      JSON.stringify({ type: 'function_call_result', callId: 'c4', name: 'show_widget', status: 'completed', output: [{ type: 'text', text: 'ok' }], timestamp: 1700000018000 }),
      JSON.stringify({ type: 'message', role: 'assistant', status: 'completed', providerData: { usage: { inputTokens: 30000, outputTokens: 2000, totalTokens: 32000 } }, content: [{ type: 'text', text: '已修复登录逻辑，测试全部通过。' }], timestamp: 1700000019000 }),
      // Compaction boundary
      JSON.stringify({ type: 'compact_boundary', id: 'wb-cp-1', timestamp: 1700000025000 }),
      // Turn 2: failed Bash with status='completed' and rawResponse.exitCode=1, plus completed AskUserQuestion
      JSON.stringify({ type: 'message', role: 'user', providerData: { startsNewUserRequest: true }, content: [{ type: 'text', text: '为什么认证失败了？' }], cwd: '/repo', timestamp: 1700000030000 }),
      JSON.stringify({ type: 'function_call', callId: 'c5', name: 'Write', arguments: JSON.stringify({ file_path: '/repo/src/auth.js', content: 'x' }), cwd: '/repo', timestamp: 1700000031000 }),
      JSON.stringify({ type: 'function_call_result', callId: 'c5', name: 'Write', status: 'completed', output: { type: 'text', text: 'ok' }, timestamp: 1700000032000 }),
      JSON.stringify({ type: 'function_call', callId: 'c6', name: 'Bash', arguments: JSON.stringify({ command: 'npm run verify' }), cwd: '/repo', timestamp: 1700000033000 }),
      JSON.stringify({ type: 'function_call_result', callId: 'c6', name: 'Bash', status: 'completed', output: { type: 'text', text: 'failed' }, providerData: { toolResult: { rawResponse: { exitCode: 1 } } }, timestamp: 1700000034000 }),
      JSON.stringify({ type: 'function_call', callId: 'c7', name: 'AskUserQuestion', arguments: JSON.stringify({ questions: [{ question: '要继续吗？' }] }), timestamp: 1700000035000 }),
      JSON.stringify({ type: 'function_call_result', callId: 'c7', name: 'AskUserQuestion', status: 'completed', output: { type: 'text', text: 'yes' }, timestamp: 1700000036000 }),
      JSON.stringify({ type: 'message', role: 'assistant', status: 'completed', providerData: { usage: { totalTokens: 16000 } }, content: [{ type: 'text', text: '因为 token 校验漏了空值判断。' }], timestamp: 1700000037000 }),
      // Turn 3: pending AskUserQuestion gate
      JSON.stringify({ type: 'message', role: 'user', providerData: { startsNewUserRequest: true }, content: [{ type: 'text', text: '确认下一步方案' }], cwd: '/repo', timestamp: 1700000040000 }),
      JSON.stringify({ type: 'function_call', callId: 'c8', name: 'AskUserQuestion', arguments: JSON.stringify({ questions: [{ question: '是否直接合并？' }] }), timestamp: 1700000041000 })
    ].join('\n');
    fs.writeFileSync(path.join(projDir, `${wbSid}.jsonl`), wbJsonl, 'utf8');

    const wbParsed = wbParser.parseWorkBuddyTranscriptWithSignals(wbJsonl, ['/repo']);
    assert.equal(wbParsed.aiTitle, 'WorkBuddy 测试会话', 'WorkBuddy ai-title parsed');
    assert.equal(wbParsed.compactions.length, 1, 'WorkBuddy compaction boundary parsed');
    assert.equal(wbParsed.compactions[0].afterTurn, 1);
    assert.equal(wbParsed.contextUsage.mode, 'adaptive', 'WorkBuddy contextUsage switches to adaptive after compaction');
    assert.equal(wbParsed.contextUsage.usedTokens, 16000);
    assert.equal(wbParsed.contextUsage.maxTokens, 32000);

    const wbTurns = buildNodesFromMessages(wbParsed.messages, ['/repo']);
    assert.equal(wbTurns.length, 3, 'startsNewUserRequest:false context reminder filtered out');
    assert.equal(wbTurns[0].verifiedByCommand, true, 'Turn 1 verified by passing npm test');
    assert.equal(wbTurns[0].isStale, true, 'Turn 1 flagged stale after Turn 2 writes src/auth.js');
    assert.equal(wbTurns[0].artifacts.length, 2, 'present_files and show_widget recorded as artifacts');
    assert.equal(wbTurns[1].commands.find((c) => c.command.includes('npm run verify')).isOk, false, 'Bash status=completed with rawResponse.exitCode=1 is marked failed');
    assert.equal(wbTurns[1].question, '为什么认证失败了？', 'Turn 2 question extracted');
    assert.notEqual(wbTurns[1].status, 'NEEDOK', 'Completed AskUserQuestion clears gate');
    assert.equal(wbTurns[2].status, 'NEEDOK', 'Pending AskUserQuestion sets NEEDOK gate');
    assert.equal(wbTurns[2].gateReason, '是否直接合并？', 'Pending AskUserQuestion populates gateReason');

    // Live DOING tail check
    const wbDoingParsed = wbParser.parseWorkBuddyTranscriptWithSignals([
      JSON.stringify({ type: 'message', role: 'user', providerData: { startsNewUserRequest: true }, content: [{ type: 'text', text: 'Run build' }], timestamp: 1000 }),
      JSON.stringify({ type: 'message', role: 'assistant', status: 'incomplete', content: [], timestamp: 2000 })
    ].join('\n'));
    const wbDoingTurns = buildNodesFromMessages(wbDoingParsed.messages, []);
    assert.equal(wbDoingTurns[0].status, 'DOING', 'Incomplete empty assistant turn maps to DOING');

    // 3. Store isolation, sync, mark, regroup, refine, clear, hooks, listRecent
    const wbDb = await importRel('workbuddy/workbuddy-db.mjs');
    const wbStore = await importRel('workbuddy/workbuddy-store.mjs');
    assert.throws(() => wbStore.requireSessionId(''), 'rejects empty sessionId');
    assert.throws(() => wbStore.requireSessionId('auto'), 'rejects auto sessionId');
    assert.throws(() => wbStore.requireSessionId('current'), 'rejects current sessionId');
    assert.throws(() => wbStore.requireSessionId('default'), 'rejects default sessionId');
    assert.equal(wbDb.readWorkBuddyHostLocale(), 'zh', 'reads WorkBuddy app-config.json locale');
    const recentWb = wbDb.listRecentWorkBuddySessions(10);
    assert.equal(recentWb.length, 1);
    assert.equal(recentWb[0].id, wbSid);
    assert.equal(recentWb[0].title, 'WorkBuddy 测试会话');

    const wbSynced = wbStore.syncWorkBuddySession(wbSid);
    assert.equal(wbSynced.nodes.length, 3);
    assert.equal(wbSynced.title, 'WorkBuddy 测试会话');

    const targetNodeId = wbSynced.nodes[0].id;
    wbStore.updateWorkBuddyNodeFlags(wbSid, targetNodeId, { pinned: true, importance: 2 });
    const refinedWb = wbStore.refineWorkBuddyOutline(wbSid, [
      { title: '认证模块', children: [{ title: '修复登录逻辑', sourceTurns: [1], conclusion: '已修好' }, { title: '失败根因', sourceTurns: [2], question: '为什么认证失败了？', conclusion: '空值校验缺失' }] }
    ]);
    assert.equal(refinedWb.refined, true);
    const preservedPin = refinedWb.nodes.find((n) => Array.isArray(n.sourceTurns) && n.sourceTurns.includes(1));
    assert.equal(preservedPin.pinned, true, 'WorkBuddy refine preserves pinned flag');
    assert.equal(preservedPin.importance, 2, 'WorkBuddy refine preserves importance flag');

    wbStore.clearWorkBuddyOutlineSession(wbSid);
    const afterClearWb = wbStore.syncWorkBuddySession(wbSid);
    assert.equal(afterClearWb.nodes.length, 0, 'clearedTranscriptSig suppresses immediate re-sync after clear');

    // Fresh store instance reload on disk keeps clearedTranscriptSig and never resurrects cleared nodes
    const { createSessionPersistence, createSyncedOutlineStore } = await importRel('lib/session-store.mjs');
    const tmpReloadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'osb-clear-reload-'));
    try {
      const makeStore = (branchSig = 'b0') => createSyncedOutlineStore({
        persistence: createSessionPersistence({ getStoreDir: () => tmpReloadDir }),
        probeSync: () => ({ sig: 'sig-v1', branchSig, combinedSig: `sig-v1|${branchSig}` }),
        readRootsForSync: () => ({ roots: [], meta: {} }),
        readTranscriptTurns: () => [{ id: 't1', turn: 1, title: 'Keep cleared', question: 'Q', conclusion: 'A' }],
        attachBranches: (turns) => turns,
        mergeCuratedBranches: (nodes) => nodes
      });
      const firstStore = makeStore('b0');
      assert.equal(firstStore.syncSession('conv-reload').nodes.length, 1);
      firstStore.clearOutlineSession('conv-reload');
      // Change branchSig so syncSession bypasses transcriptSyncSig short-circuit and exercises clearedTranscriptSig.
      const secondStore = makeStore('b1');
      assert.equal(secondStore.syncSession('conv-reload').nodes.length, 0, 'fresh reloaded store keeps cleared outline empty for same transcript sig');
    } finally {
      fs.rmSync(tmpReloadDir, { recursive: true, force: true });
    }

    wbStore.recordWorkBuddyHookEvent({
      hook_event_name: 'SessionStart',
      session_id: 'wb-hook-test',
      cwd: '/repo'
    });
    wbStore.recordWorkBuddyHookEvent({
      hook_event_name: 'PostToolUse',
      session_id: 'wb-hook-test',
      cwd: '/repo',
      tool_name: 'Edit',
      tool_input: { file_path: '/repo/src/a.js' },
      tool_response: { ok: true }
    });
    assert(wbStore.loadWorkBuddySession('wb-hook-test').pendingEvidence.touchedFiles.includes('src/a.js'), 'PostToolUse Edit captured in pendingEvidence');

    // Hook handler subprocess fail-open & SessionStart output
    const hookProc = spawnSync(process.execPath, [path.join(ROOT, 'workbuddy/workbuddy-hook-handler.mjs')], {
      input: JSON.stringify({ hook_event_name: 'SessionStart', session_id: 'wb-hook-cli', cwd: '/repo' }),
      encoding: 'utf8',
      env: { ...process.env },
      windowsHide: true
    });
    assert.equal(hookProc.status, 0);
    const hookOut = JSON.parse(hookProc.stdout.trim());
    assert.equal(hookOut.hookSpecificOutput.hookEventName, 'SessionStart');
    assert(hookOut.hookSpecificOutput.additionalContext.includes('wb-hook-cli'));
    assert(hookOut.hookSpecificOutput.additionalContext.includes('first substantive reply') && hookOut.hookSpecificOutput.additionalContext.includes('outline_open'), 'SessionStart instructs first-turn auto-open');

    // 2b. Semantic extraction & meta-turn isolation regression suite
    const hostEnvelope = '<system-reminder><user_info>host</user_info><identity_context>internal</identity_context><product_identity>app</product_identity></system-reminder>';
    const wakeEnvelope = '<command-message>outline</command-message><command-name>/outline</command-name><command-args>global</command-args>';
    assert.equal(wbParser.cleanWorkBuddyUserText(hostEnvelope + 'actual question'), 'actual question');
    assert(wbParser.isWorkBuddyBoilerplateUserText(wbParser.cleanWorkBuddyUserText(hostEnvelope + wakeEnvelope)));
    assert.equal(
      wbParser.cleanWorkBuddyUserText('<system-reminder data-role="user-context"><user_info>SOUL.md</user_info></system-reminder><user_query>解释 TCP 三次握手</user_query><image_local_path>/tmp/a.png</image_local_path>'),
      '解释 TCP 三次握手',
      'cleanWorkBuddyUserText keeps only <user_query> inner text'
    );
    assert.equal(
      wbParser.cleanWorkBuddyUserText('<user_query>RST 是什么 @[目录 #1 <user_query>上一轮问题]</user_query>'),
      'RST 是什么',
      'cleanWorkBuddyUserText strips Outline quote pill echo'
    );
    assert.equal(
      wbParser.cleanWorkBuddyUserText('<user_query>@image#1:photo.png @"/repo/docs/a.md" @"/repo/docs/b.md" 帮我整理</user_query>'),
      '帮我整理',
      'cleanWorkBuddyUserText strips image tokens and leading abs path attachments'
    );
    assert.equal(
      wbParser.cleanWorkBuddyUserText('<user_query>参考 @"/repo/dir/notes.md" 写总结</user_query>'),
      '参考 notes.md 写总结',
      'cleanWorkBuddyUserText shortens mid-sentence abs path to basename'
    );
    assert.equal(
      wbParser.cleanWorkBuddyUserText('<user_query><message_quote><table>x</table></message_quote>做成挖空卡</user_query>'),
      '做成挖空卡',
      'cleanWorkBuddyUserText strips message_quote block when prose remains'
    );
    assert.equal(
      wbParser.cleanWorkBuddyUserText('<user_query><message_quote><table>x</table></message_quote></user_query>'),
      '[引用内容]',
      'cleanWorkBuddyUserText keeps placeholder for quote-only turn'
    );
    const wbSemJsonl = [
      JSON.stringify({ type: 'context-usage', contextTokens: 45678, timestamp: 100 }),
      JSON.stringify({ type: 'message', role: 'user', providerData: { startsNewUserRequest: true }, content: [{ type: 'input_text', text: '<system-reminder>x</system-reminder>' }, { type: 'input_text', text: '<user_query>修改插件位置</user_query>' }], cwd: '/repo', timestamp: 1000 }),
      JSON.stringify({ type: 'function_call', callId: 'ow1', name: 'mcp__outline_sidebar__outline_open', arguments: JSON.stringify({ sessionId: wbSid }), timestamp: 1100 }),
      JSON.stringify({ type: 'function_call_result', callId: 'ow1', name: 'mcp__outline_sidebar__outline_open', status: 'completed', output: 'ok', timestamp: 1200 }),
      JSON.stringify({ type: 'message', role: 'assistant', status: 'completed', content: [{ type: 'text', text: '我先找到这个插件的位置。' }], timestamp: 1300 }),
      JSON.stringify({ type: 'message', role: 'assistant', status: 'completed', content: [{ type: 'text', text: '三处都改好了，已在插件目录生效。' }], timestamp: 1400 }),
      // Real follow-up marked startsNewUserRequest: false WITH <user_query>
      JSON.stringify({ type: 'message', role: 'user', providerData: { startsNewUserRequest: false }, content: [{ type: 'input_text', text: '<user_query>它最终目标是什么？</user_query>' }], timestamp: 2000 }),
      // Synthetic compaction summary & continuation & task notification (must NOT create turns or break curSeg)
      JSON.stringify({ type: 'message', role: 'user', content: [{ type: 'input_text', text: '<conversation_history_summary>Summary...</conversation_history_summary>' }], timestamp: 2100 }),
      JSON.stringify({ type: 'message', role: 'user', content: [{ type: 'input_text', text: 'Please continue with the conversation based on the summarized context above. Maintain the same level of detail.' }], timestamp: 2200 }),
      JSON.stringify({ type: 'message', role: 'user', content: [{ type: 'input_text', text: '<task-notification><task-id>1</task-id></task-notification>' }], timestamp: 2300 }),
      JSON.stringify({ type: 'message', role: 'assistant', status: 'completed', content: [{ type: 'text', text: '最终目标是输出可直接粘贴的提示词。' }], timestamp: 2400 }),
      // Internal [Outline Refine] meta-turn (must NOT pollute turns or append onto Turn 2)
      JSON.stringify({ type: 'message', role: 'user', providerData: { startsNewUserRequest: true }, content: [{ type: 'input_text', text: '<user_query>[Outline Refine] Call outline_refine_apply right now for sessionId="s1".</user_query>' }], timestamp: 3000 }),
      JSON.stringify({ type: 'function_call', callId: 'rf1', name: 'mcp__outline_sidebar__outline_refine_apply', arguments: JSON.stringify({ sessionId: 's1', topics: [] }), timestamp: 3100 }),
      JSON.stringify({ type: 'message', role: 'assistant', status: 'completed', content: [{ type: 'text', text: '已完成目录精排。' }], timestamp: 3200 })
    ].join('\n');
    const wbSemParsed = wbParser.parseWorkBuddyTranscriptWithSignals(wbSemJsonl, ['/repo']);
    assert.equal(wbSemParsed.contextUsage.usedTokens, 45678, 'context-usage record updates usedTokens');
    assert.equal(wbSemParsed.compactions.length, 1, 'conversation_history_summary produces compaction boundary');
    const wbSemTurns = buildNodesFromMessages(wbSemParsed.messages, ['/repo']);
    assert.equal(wbSemTurns.length, 2, 'recovers startsNewUserRequest:false follow-up and drops compaction/task/[Outline Refine] turns');
    assert.equal(wbSemTurns[0].conclusion, '三处都改好了，已在插件目录生效。', 'multi-step assistant picks final answer over narration');
    assert.equal(wbSemTurns[0].title, '修改插件位置');
    assert.equal(wbSemTurns[1].title, '它最终目标是什么？');
    assert.equal(wbSemTurns[1].conclusion, '最终目标是输出可直接粘贴的提示词。', 'answer after compaction attaches to real follow-up turn');
    assert.equal((wbSemTurns[1].artifacts || []).length, 0, 'underscore mcp__outline_sidebar__outline_* tool ignored');

    // Regression: fresh non-refined transcript re-sync must NOT resurrect stale prevHit.question while keeping pins
    const { applyGeneratedOutline } = await importRel('lib/outline-core.mjs');
    const staleSession = {
      nodes: [
        { id: 't1', turn: 1, title: 'RST 是什么', question: '<user_query>stale dirty question？', userPreview: '<user_query>old', replyPreview: 'old reply', source: 'transcript', pinned: true, importance: 1 }
      ]
    };
    const freshNodes = [
      { id: 't1', turn: 1, title: 'RST 是什么', question: '', userPreview: 'RST 是什么', replyPreview: 'RST 是复位标志', source: 'transcript' }
    ];
    applyGeneratedOutline(staleSession, freshNodes, false);
    assert.equal(staleSession.nodes[0].question, '', 'non-refined transcript re-sync does not resurrect stale question');
    assert.equal(staleSession.nodes[0].userPreview, 'RST 是什么', 'keeps fresh userPreview');
    assert.equal(staleSession.nodes[0].pinned, true, 'still preserves pinned flag across re-sync');
    assert.equal(staleSession.nodes[0].importance, 1, 'still preserves importance flag across re-sync');

    const hookBad = spawnSync(process.execPath, [path.join(ROOT, 'workbuddy/workbuddy-hook-handler.mjs')], {
      input: '{bad json',
      encoding: 'utf8',
      env: { ...process.env },
      windowsHide: true
    });
    assert.equal(hookBad.status, 0);
    assert.equal(hookBad.stdout.trim(), '{}', 'Hook handler fails open on invalid JSON');

    // 4. Refine LLM wrapper (raw JSON, CodeBuddy envelope, failure preserves outline)
    const wbRefine = await importRel('workbuddy/workbuddy-refine-llm.mjs');
    assert.equal(
      wbRefine.extractRefineOutputText(JSON.stringify({ structured_output: { sessionTitle: 'T', topics: [{ title: 'A' }] } })),
      JSON.stringify({ sessionTitle: 'T', topics: [{ title: 'A' }] }),
      'extractRefineOutputText unwraps structured_output'
    );
    wbStore.backfillWorkBuddyOutline(wbSid);
    await wbRefine.refineWorkBuddySessionWithModel(wbSid, {
      runner: async () => JSON.stringify({ result: JSON.stringify({ sessionTitle: '精排标题', topics: [{ title: '登录', children: [{ title: '修复测试', sourceTurns: [1] }] }] }) })
    });
    const wbAfterRefine = wbStore.loadWorkBuddySession(wbSid);
    assert.equal(wbAfterRefine.refined, true);
    assert.equal(wbAfterRefine.title, '精排标题');
    let wbRefineFailed = false;
    try {
      await wbRefine.refineWorkBuddySessionWithModel(wbSid, {
        runner: async () => { throw new Error('simulated failure'); }
      });
    } catch {
      wbRefineFailed = true;
    }
    assert.equal(wbRefineFailed, true);
    assert.equal(wbStore.loadWorkBuddySession(wbSid).nodes.length, wbAfterRefine.nodes.length, 'Failed refine preserves existing WorkBuddy outline');

    // 5. MCP server contract & assembled HTML
    const wbServer = await importRel('workbuddy/mcp-server.mjs');
    const wbInit = await wbServer.handleRpcRequest({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2026-01-26' } });
    assert.equal(wbInit.result.serverInfo.version, '1.11.0');
    const wbResList = await wbServer.handleRpcRequest({ jsonrpc: '2.0', id: 2, method: 'resources/list' });
    assert.equal(wbResList.result.resources[0].mimeType, 'text/html;profile=mcp-app');
    const wbResRead = await wbServer.handleRpcRequest({ jsonrpc: '2.0', id: 3, method: 'resources/read', params: { uri: wbServer.PANEL_RESOURCE_URI } });
    const wbHtml = wbResRead.result.contents[0].text;
    assert(wbHtml.includes('window.__OUTLINE_DENSITY__'), 'WorkBuddy HTML inlines __OUTLINE_DENSITY__');
    assert(wbHtml.includes('window.__OUTLINE_BOARD_LAYOUT__'), 'WorkBuddy HTML inlines __OUTLINE_BOARD_LAYOUT__');
    assert(wbHtml.includes('window.__OUTLINE_RULER__'), 'WorkBuddy HTML inlines __OUTLINE_RULER__');
    assert(wbHtml.includes('window.__OUTLINE_BOARD__'), 'WorkBuddy HTML inlines __OUTLINE_BOARD__');
    assert(wbHtml.includes('host/getWBCurrentSessionId'), 'WorkBuddy HTML includes host/getWBCurrentSessionId auto-bind');
    assert(wbHtml.includes("hostLabel: 'WorkBuddy'"), 'WorkBuddy HTML sets hostLabel to WorkBuddy');
    assert(wbHtml.includes("sendRpc('ui/update-model-context'"), 'WorkBuddy Quote uses ui/update-model-context');
    const addCommentIdx = wbHtml.indexOf('addArtifactComment: function');
    const toggleAuxIdx = wbHtml.indexOf('toggleAuxPane: function');
    assert(addCommentIdx > 0 && toggleAuxIdx > addCommentIdx && !wbHtml.slice(addCommentIdx, toggleAuxIdx).includes('ui/message'), 'WorkBuddy Quote handler never sends ui/message');
    assert(wbHtml.includes('!activeWbSid || activeWbSid !== actionSid'), 'In-chat Refine fallback fails closed unless active WorkBuddy sessionId matches bound sessionId');
    // Deterministic behavioral check: runInChatRefineFallback must reject empty or mismatched session IDs with 409 and never post ui/message
    {
      const posted = [];
      const mockWindow = {
        __ANTIGRAVITY_SIDECAR_SEARCH__: '?sessionId=wb-bound-1',
        __mcpHostTestApi: { getWBCurrentSessionId: () => Promise.resolve('') },
        parent: null,
        addEventListener() {},
        dispatchEvent() {},
        postMessage() {}
      };
      mockWindow.parent = {
        postMessage(msg) {
          posted.push(msg);
          if (msg.method === 'tools/call') {
            mockMessageHandler({
              data: {
                jsonrpc: '2.0',
                id: msg.id,
                result: {
                  isError: false,
                  structuredContent: { ok: false, needsInChatRefine: true, refinePrompt: '[Outline Refine] secret', baselineRefinedAt: 0 }
                }
              }
            });
          } else if (msg.method === 'host/getWBCurrentSessionId') {
            mockMessageHandler({ data: { jsonrpc: '2.0', id: msg.id, result: '' } });
          } else if (msg.method === 'ui/initialize') {
            mockMessageHandler({ data: { jsonrpc: '2.0', id: msg.id, result: {} } });
          }
        }
      };
      let mockMessageHandler = () => {};
      mockWindow.addEventListener = (type, fn) => {
        if (type === 'message') mockMessageHandler = fn;
      };
      const wbShimSrc = fs.readFileSync(path.join(ROOT, 'workbuddy/mcp-app-shim.js'), 'utf8');
      vm.runInNewContext(`${mcpAppBridgeGlobalJs}\n${wbShimSrc}`, {
        window: mockWindow,
        document: { title: '', head: { appendChild() {} }, querySelector: () => null, createElement: () => ({}) },
        location: { search: '?sessionId=wb-bound-1' },
        URL,
        URLSearchParams,
        CustomEvent: function CustomEvent(t, o) { this.type = t; this.detail = o?.detail; },
        Map,
        Promise,
        setTimeout: () => 0,
        clearTimeout() {}
      });
      assert.equal(mockWindow.sidecar.outlinePluginVersion, wbManifest.version);
      const emptyRes = await mockWindow.sidecar.fetch('/api/action', {
        method: 'POST',
        body: JSON.stringify({ action: 'refine', sessionId: 'wb-bound-1' })
      });
      assert.equal(emptyRes.status, 409, 'In-chat Refine fallback returns 409 when active WorkBuddy sessionId is empty');
      assert(!posted.some((m) => m.method === 'ui/message'), 'In-chat Refine fallback must not send ui/message when active sessionId is unverifiable');

      mockWindow.parent.postMessage = (msg) => {
        posted.push(msg);
        if (msg.method === 'tools/call') {
          mockMessageHandler({
            data: {
              jsonrpc: '2.0',
              id: msg.id,
              result: {
                isError: false,
                structuredContent: { ok: false, needsInChatRefine: true, refinePrompt: '[Outline Refine] secret', baselineRefinedAt: 0 }
              }
            }
          });
        } else if (msg.method === 'host/getWBCurrentSessionId') {
          mockMessageHandler({ data: { jsonrpc: '2.0', id: msg.id, result: 'wb-other-2' } });
        }
      };
      const mismatchRes = await mockWindow.sidecar.fetch('/api/action', {
        method: 'POST',
        body: JSON.stringify({ action: 'refine', sessionId: 'wb-bound-1' })
      });
      assert.equal(mismatchRes.status, 409, 'In-chat Refine fallback returns 409 when active WorkBuddy sessionId mismatches');
      assert(!posted.some((m) => m.method === 'ui/message'), 'In-chat Refine fallback must not send ui/message on sessionId mismatch');
    }
    assert(!wbHtml.includes('/* __OUTLINE_'), 'WorkBuddy HTML has no unresolved inline markers');
    assert(!/https?:\/\/[^\s"'`)>]+/.test(wbHtml.replaceAll("new URL(url, 'http://localhost')", '').replaceAll('xmlns="http://www.w3.org/2000/svg"', '')), 'WorkBuddy HTML has no external URLs');

    const wbToolsList = await wbServer.handleRpcRequest({ jsonrpc: '2.0', id: 4, method: 'tools/list' });
    const openTool = wbToolsList.result.tools.find((t) => t.name === 'outline_open');
    assert.equal(openTool._meta.workbuddy.ui.launchSurface, 'panel', 'outline_open launches in WorkBuddy right-hand panel');
    assert.equal(openTool._meta.ui.resourceUri, wbServer.PANEL_RESOURCE_URI);

    const openRes = await wbServer.handleRpcRequest({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'outline_open', arguments: { sessionId: wbSid } } });
    assert.equal(openRes.result.isError, false);
    assert.equal(openRes.result._meta['workbuddy.ai/artifact'].stableId, `outline-${wbSid}`);
    assert.equal(openRes.result._meta['workbuddy.ai/artifact'].title, 'Whiteboard');
    assert(!wbToolsList.result.tools.some((t) => t.name === 'outline_panel'), 'WorkBuddy does not declare outline_panel');
    const badPanelRes = await wbServer.handleRpcRequest({ jsonrpc: '2.0', id: 51, method: 'tools/call', params: { name: 'outline_panel', arguments: {} } });
    assert.equal(badPanelRes.error?.code, -32601, 'WorkBuddy rejects undeclared outline_panel with -32601');
    assert.equal(badPanelRes.error?.message, 'Unknown tool: outline_panel');

    const listRes = await wbServer.handleRpcRequest({ jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'outline_panel_list_sessions', arguments: { limit: 5 } } });
    assert.equal(listRes.result.structuredContent.sessions.length, 1);

    const badGet = await wbServer.handleRpcRequest({ jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'outline_panel_get', arguments: { sessionId: 'auto' } } });
    assert.equal(badGet.result.isError, true, 'outline_panel_get rejects auto sessionId');

    const okGet = await wbServer.handleRpcRequest({ jsonrpc: '2.0', id: 8, method: 'tools/call', params: { name: 'outline_panel_get', arguments: { sessionId: wbSid, lens: 'qa', sync: true } } });
    assert.equal(okGet.result.isError, false);
    assert.equal(okGet.result.structuredContent.value.conversationId, wbSid);

    const markRes = await wbServer.handleRpcRequest({ jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'outline_panel_action', arguments: { action: 'mark', sessionId: wbSid, id: 't1', pinned: true } } });
    assert.equal(markRes.result.isError, false);

    // 5b. Fallback Refine payload on CLI auth failure + outline_refine_apply sessionTitle & refinedAt
    const wbFallback = wbRefine.buildWorkBuddyInChatRefineFallback(wbSid, '401 Authentication required');
    assert(wbFallback && wbFallback.needsInChatRefine === true, 'buildWorkBuddyInChatRefineFallback sets needsInChatRefine');
    assert(wbFallback.refinePrompt.startsWith('[Outline Refine]'), 'in-chat Refine prompt starts with [Outline Refine]');
    assert(wbFallback.refinePrompt.includes(wbSid), 'in-chat Refine prompt includes target sessionId');
    const prevRefinedAt = wbStore.loadWorkBuddySession(wbSid).refinedAt || 0;
    const applyRes = await wbServer.handleRpcRequest({
      jsonrpc: '2.0',
      id: 10,
      method: 'tools/call',
      params: {
        name: 'outline_refine_apply',
        arguments: {
          sessionId: wbSid,
          sessionTitle: '精排测试标题',
          topics: [{ title: '认证', children: [{ title: '修复登录', sourceTurns: [1], conclusion: '完成' }] }]
        }
      }
    });
    assert.equal(applyRes.result.isError, false);
    assert.equal(applyRes.result.structuredContent.title, '精排测试标题', 'outline_refine_apply applies sessionTitle');
    assert(applyRes.result.structuredContent.refinedAt > prevRefinedAt, 'outline_refine_apply advances refinedAt');

    // 6. Update checker supports platform='workbuddy'
    const ucMod = await importRel('lib/update-checker.mjs');
    const parsedRel = ucMod.parseReleaseVersions({
      tag_name: 'v1.4.5',
      html_url: 'https://github.com/MatsuriMW/whiteboard-sidebar/releases/tag/v1.4.5',
      assets: [{ name: 'outline-sidebar-workbuddy-1.2.0.zip' }]
    });
    assert.equal(parsedRel.versions.workbuddy, '1.2.0', 'update-checker extracts WorkBuddy asset version');
    const wbPrompts = ucMod.buildUpgradePrompts('workbuddy', { currentVersion: '1.0.0', latestVersion: '1.2.0', releaseUrl: parsedRel.releaseUrl });
    assert(wbPrompts.upgradePromptZh.includes('npm run sync:workbuddy') && wbPrompts.upgradePromptEn.includes('npm run sync:workbuddy'));

    // 7. sync-workbuddy.mjs --files-only into isolated temp home
    const syncProc = spawnSync(process.execPath, [path.join(ROOT, 'workbuddy/sync-workbuddy.mjs'), '--files-only'], {
      encoding: 'utf8',
      env: { ...process.env, OUTLINE_WORKBUDDY_HOME: tmpWbSync },
      windowsHide: true
    });
    assert.equal(syncProc.status, 0, syncProc.stderr || syncProc.stdout);
    assert(fs.existsSync(path.join(tmpWbSync, 'local-marketplaces/outline-sidebar/.codebuddy-plugin/marketplace.json')));
    assert(fs.existsSync(path.join(tmpWbSync, 'local-marketplaces/outline-sidebar/plugins/outline-sidebar/workbuddy/mcp-server.mjs')));
    assert(fs.existsSync(path.join(tmpWbSync, 'local-marketplaces/outline-sidebar/plugins/outline-sidebar/lib/parsers/workbuddy-transcript.mjs')));

    // 7b. Packaging import smoke checks: ensure synced AGY, Codex, and WorkBuddy bundles have no missing ESM imports
    const smokeImport = (entryAbs, extraEnv = {}) => {
      const res = spawnSync(
        process.execPath,
        ['--no-warnings', '--input-type=module', '-e', `import { pathToFileURL } from 'node:url'; await import(pathToFileURL(process.argv[1]).href);`, entryAbs],
        { encoding: 'utf8', env: { ...process.env, ...extraEnv }, windowsHide: true }
      );
      assert.equal(res.status, 0, `Synced bundle import failed for ${entryAbs}: ${res.stderr || res.stdout}`);
    };
    const tmpAgySync = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-agy-pack-'));
    const tmpCodexSync = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-codex-pack-'));
    try {
      const agySyncProc = spawnSync(process.execPath, [path.join(ROOT, 'agy/sync-agy.mjs')], {
        encoding: 'utf8',
        env: { ...process.env, OUTLINE_AGY_DEST: tmpAgySync },
        windowsHide: true
      });
      assert.equal(agySyncProc.status, 0, agySyncProc.stderr || agySyncProc.stdout);
      smokeImport(path.join(tmpAgySync, 'sidecars/outline_pane/main.mjs'), { OUTLINE_SIDECAR_NO_LISTEN: '1' });

      const codexSyncProc = spawnSync(process.execPath, [path.join(ROOT, 'codex/sync-codex.mjs'), '--files-only'], {
        encoding: 'utf8',
        env: { ...process.env, OUTLINE_CODEX_MARKETPLACE_DIR: tmpCodexSync },
        windowsHide: true
      });
      assert.equal(codexSyncProc.status, 0, codexSyncProc.stderr || codexSyncProc.stdout);
      smokeImport(path.join(tmpCodexSync, 'plugins/outline-sidebar/codex/mcp-server.mjs'), { OUTLINE_CODEX_NO_LISTEN: '1' });

      smokeImport(path.join(tmpWbSync, 'local-marketplaces/outline-sidebar/plugins/outline-sidebar/workbuddy/mcp-server.mjs'), { OUTLINE_WORKBUDDY_NO_LISTEN: '1' });
    } finally {
      fs.rmSync(tmpAgySync, { recursive: true, force: true });
      fs.rmSync(tmpCodexSync, { recursive: true, force: true });
    }

    // 8. README WorkBuddy showcase assets & install guide links
    const wbShotOverview = path.join(ROOT, 'docs/components/workbuddy-panel-overview.webp');
    const wbShotEntry = path.join(ROOT, 'docs/components/entry-workbuddy.webp');
    assert(fs.existsSync(wbShotOverview) && fs.statSync(wbShotOverview).size > 0, 'workbuddy-panel-overview.webp exists and is non-empty');
    assert(fs.existsSync(wbShotEntry) && fs.statSync(wbShotEntry).size > 0, 'entry-workbuddy.webp exists and is non-empty');
    const readmeZh = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
    const readmeEn = fs.readFileSync(path.join(ROOT, 'README.en.md'), 'utf8');
    for (const [label, text] of [['README.md', readmeZh], ['README.en.md', readmeEn]]) {
      assert(text.includes('docs/components/workbuddy-panel-overview.webp'), `${label} embeds workbuddy-panel-overview.webp`);
      assert(text.includes('docs/components/entry-workbuddy.webp'), `${label} embeds entry-workbuddy.webp`);
      assert(text.includes('npm run sync:workbuddy'), `${label} documents npm run sync:workbuddy`);
    }
  } finally {
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    fs.rmSync(tmpWbHome, { recursive: true, force: true });
    fs.rmSync(tmpWbData, { recursive: true, force: true });
    fs.rmSync(tmpWbSync, { recursive: true, force: true });
  }
}

console.log('WORKBUDDY_DESKTOP_VERIFY_PASSED');

// PART I: Thought-Chain Board Core & Refine Expansion Verification
{
  const boardCore = await importRel('lib/board-core.mjs');
  const boardLayout = await importRel('lib/browser/board-layout.mjs');
  const refineCore = await importRel('lib/refine-core.mjs');
  const outlineCore = await importRel('lib/outline-core.mjs');
  const mcpTransport = await importRel('lib/mcp-transport.mjs');
  const { wrapZeroImportEsmAsGlobal } = await importRel('lib/fs-utils.mjs');
  const { parseAntigravityTranscriptWithSignals } = await importRel('lib/parsers/agy-transcript.mjs');

  // 1. extractThinkingCue windowing (first 600 + last 600) & early stop at 2 cues
  const middleNoise = 'plain filler text without cues. '.repeat(60); // > 1800 chars
  const thinkingSample =
    'Actually the original cache key drops locale. ' +
    middleNoise +
    'Root cause confirmed in middle window. ' +
    middleNoise +
    'Instead we switch to a composite key. ' +
    'And later we decided to drop legacy fallback.';
  const cue = boardCore.extractThinkingCue(thinkingSample, 260);
  assert(!cue.includes('Actually the original cache key drops locale.'), 'extractThinkingCue prefers strong pivot/decision cues over weak opening contrast');
  assert(cue.includes('Instead we switch to a composite key.'), 'extractThinkingCue captures highest-scored tail pivot cue');
  assert(cue.includes('decided to drop legacy fallback'), 'extractThinkingCue captures later strong decision cue on tie');
  assert(cue.split(' · ').length <= 2, 'extractThinkingCue caps at 2 cues');
  assert(cue.length <= 260, 'extractThinkingCue respects maxChars cap');

  // 2. AGY transcript parser captures reasoningPreview into built node
  const agyJsonl = [
    JSON.stringify({ type: 'USER_INPUT', source: 'USER_EXPLICIT', created_at: '2026-12-25T00:00:00Z', content: 'Fix caching bug' }),
    JSON.stringify({
      type: 'PLANNER_RESPONSE',
      created_at: '2026-12-25T00:00:05Z',
      thinking: 'First thought is simple. However the root cause is stale mtime key; switching to inode+mtime+size.',
      content: 'Fixed cache invalidation key.'
    })
  ].join('\n');
  const parsedAgy = parseAntigravityTranscriptWithSignals(agyJsonl, []);
  const agyBuilt = outlineCore.buildNodesFromMessages(parsedAgy.messages, []);
  assert.equal(agyBuilt.length, 1);
  assert(agyBuilt[0].reasoningPreview && agyBuilt[0].reasoningPreview.includes('root cause'), 'AGY parser captures reasoningPreview');

  // 3. REFINE_MAX_CHARS & strict OpenAI/Codex JSON Schema
  assert.equal(refineCore.REFINE_MAX_CHARS, 32000, 'REFINE_MAX_CHARS expanded to 32000');
  function assertStrictOpenAiSchema(node, trail) {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'object') {
      assert.equal(node.additionalProperties, false, `${trail} must set additionalProperties: false`);
      const propKeys = Object.keys(node.properties || {});
      assert(Array.isArray(node.required), `${trail} must declare required array`);
      for (const k of propKeys) {
        assert(node.required.includes(k), `${trail}.required missing "${k}"`);
        assertStrictOpenAiSchema(node.properties[k], `${trail}.${k}`);
      }
    } else if (node.type === 'array' && node.items) {
      assertStrictOpenAiSchema(node.items, `${trail}[]`);
    }
  }
  assertStrictOpenAiSchema(refineCore.REFINE_OUTPUT_JSON_SCHEMA, 'REFINE_OUTPUT_JSON_SCHEMA');

  // 4. Gemini MCP scalar schema guard (no array `type`, no `const`)
  function assertGeminiScalarSchema(node, trail) {
    if (!node || typeof node !== 'object') return;
    assert(!Array.isArray(node.type), `${trail} must not use array type`);
    assert(!Object.prototype.hasOwnProperty.call(node, 'const'), `${trail} must not use const`);
    if (node.properties) {
      for (const [k, v] of Object.entries(node.properties)) assertGeminiScalarSchema(v, `${trail}.${k}`);
    }
    if (node.items) assertGeminiScalarSchema(node.items, `${trail}[]`);
  }
  for (const tool of mcpTransport.buildCoreOutlineTools()) {
    assertGeminiScalarSchema(tool.inputSchema, `mcp.${tool.name}`);
  }

  // 5. parseRefinedPayloadJson backward compatibility & flow extraction
  const legacyParsed = refineCore.parseRefinedPayloadJson(JSON.stringify({ sessionTitle: 'Old', topics: [{ title: 'T1' }] }));
  assert.equal(legacyParsed.flow, null, 'Legacy payload without flow parses cleanly with flow: null');
  const flowParsed = refineCore.parseRefinedPayloadJson(JSON.stringify({
    sessionTitle: 'New',
    topics: [{ title: 'T1', phase: 'explore', blockSummary: 'Check issue', children: [] }],
    flow: { summary: 'Shifted approach', edges: [{ fromTurn: 1, toTurn: 2, type: 'pivots_to', label: 'too slow' }], pivots: [] }
  }));
  assert(flowParsed.flow && flowParsed.flow.edges.length === 1, 'Payload with flow extracts flow object');

  // 6. normalizeFlowGraph: self-loop on merged sourceTurns, dedup, cap 28 edges & 6 pivots
  const mergedNodes = [
    { id: 't1', turn: 0, isTopicGroup: true, parentId: null, title: 'G1', phase: 'explore' },
    { id: 't2', turn: 2, parentId: 't1', kind: 'turn', title: 'Merged 2+3', sourceTurns: [2, 3], stepKind: 'pivot', why: 'avoid drift' },
    ...Array.from({ length: 35 }, (_, i) => ({
      id: `t${i + 3}`,
      turn: i + 4,
      parentId: 't1',
      kind: 'turn',
      title: `Step ${i + 4}`,
      sourceTurns: [i + 4]
    }))
  ];
  const rawEdges = [
    { fromTurn: 2, toTurn: 3, type: 'pivots_to', label: 'self-loop must drop' },
    { fromTurn: 2, toTurn: 999, type: 'blocks', label: 'dangling must drop' },
    { fromTurn: 2, toTurn: 4, type: 'leads_to', label: 'weak' },
    { fromTurn: 2, toTurn: 4, type: 'pivots_to', label: 'stronger' },
    ...Array.from({ length: 32 }, (_, i) => ({ fromTurn: i + 4, toTurn: i + 5, type: 'revises', label: `r${i}` }))
  ];
  const rawPivots = Array.from({ length: 9 }, (_, i) => ({ turn: i + 4, from: `A${i}`, to: `B${i}`, reason: `why${i}` }));
  const normFlow = boardCore.normalizeFlowGraph({ summary: 'S', edges: rawEdges, pivots: rawPivots }, mergedNodes);
  assert.equal(normFlow.edges.length, 28, 'normalizeFlowGraph caps semantic edges at 28');
  assert.equal(normFlow.pivots.length, 6, 'normalizeFlowGraph caps pivots at 6');
  assert(!normFlow.edges.some((e) => e.fromNodeId === e.toNodeId), 'merged sourceTurns [2,3] produces no self-loop');
  const pair24 = normFlow.edges.find((e) => e.fromNodeId === 't2' && e.toNodeId === 't3');
  assert.equal(pair24 && pair24.type, 'pivots_to', 'dedup keeps higher priority edge type');

  // 7. deriveBoardViewModel: flat unrefined chunking & refined semantic suppression
  const flatNodes = Array.from({ length: 10 }, (_, i) => ({
    id: `f${i + 1}`,
    turn: i + 1,
    parentId: null,
    kind: 'turn',
    title: `Turn ${i + 1}`,
    conclusion: `Done ${i + 1}`,
    createdAt: 1700000000000 + i * 60_000 + (i >= 4 ? 40 * 60_000 : 0)
  }));
  const flatVm = boardCore.deriveBoardViewModel(flatNodes, null, { refined: false, compactions: [{ afterTurn: 8 }] });
  assert.equal(flatVm.isFallback, true, 'Unrefined board marks isFallback: true');
  assert(flatVm.blocks.length >= 3, `Expected >=3 chunks for time gap + compaction, got ${flatVm.blocks.length}`);

  // Regression: flat unrefined session with both mainTurns and orphan branch keeps the orphan branch card (PR #23)
  const flatOrphanVm = boardCore.deriveBoardViewModel([
    ...flatNodes.slice(0, 2),
    { id: 'ob1', turn: 3, parentId: null, kind: 'subagent', title: 'Orphan helper', status: 'DONE', effectiveStatus: 'DONE' }
  ], null, { refined: false });
  assert(flatOrphanVm.cards.some((c) => c.id === 'ob1'), 'Flat unrefined board preserves orphan branch alongside main turns');
  assert(flatOrphanVm.blocks[flatOrphanVm.blocks.length - 1].stepIds.includes('ob1'), 'Orphan branch attaches to final flat chunk');

  {
    const workers = [
      { id: 'sw', turn: 1, parentId: 'f1', kind: 'swarm', title: 'Review', status: 'DOING' },
      { id: 'nested', turn: 1, parentId: 'sw', kind: 'swarm', title: 'Audit', status: 'NEEDOK' }
    ];
    const nestedVm = boardCore.deriveBoardViewModel([flatNodes[0], ...workers]);
    assert(nestedVm.edges.some(e => e.fromNodeId === 'sw' && e.toNodeId === 'nested'));
    for (const mode of ['vertical', 'spatial']) {
      const options = { detailMode: 'spine', mode, collapsedClusters: ['br-f1'] };
      const folded = boardLayout.computeBoardLayout(nestedVm, options);
      assert.equal(folded.branchClusters[0].count, 2);
      assert.equal(folded.branchClusters[0].errorCount, 1);
      assert.equal(folded.cards.length, 1, 'Manual fold wins over an active or blocked worker');
      const found = boardLayout.computeBoardLayout(nestedVm, { ...options, forceExpandCardIds: ['nested'] });
      assert.equal(found.cardMap.nested.parentId, 'sw');
      assert(found.cardMap.nested.isMiniBranch, 'Search reveals nested helper in its original launch group');
    }
    const large = boardCore.deriveBoardViewModel([flatNodes[0], ...Array.from({ length: 15 }, (_, i) => ({ ...workers[0], id: 'sw-' + i }))]);
    const dock = boardLayout.computeBoardLayout(large).branchClusters[0];
    assert.equal(dock.activeCount, 15);
    assert.equal(dock.expanded, false, 'Large running groups start compact');
  }

  const refinedNodes = outlineCore.buildNodesFromTopics([
    {
      title: 'Explore',
      phase: 'explore',
      blockSummary: 'Trace root cause',
      children: [
        { title: 'Read logs', sourceTurns: [1], stepKind: 'finding', conclusion: 'Found leak' },
        { title: 'Pivot fix', sourceTurns: [2], stepKind: 'pivot', why: 'Too fragile', conclusion: 'Use atomic rename' }
      ]
    },
    {
      title: 'Verify',
      phase: 'verify',
      blockSummary: 'Confirm green',
      children: [
        { title: 'Run suite', sourceTurns: [3], stepKind: 'action', conclusion: 'Passed' }
      ]
    }
  ]);
  const refinedFlow = { summary: 'Trace -> Pivot -> Verify', edges: [{ fromTurn: 1, toTurn: 2, type: 'pivots_to', label: 'fragile' }], pivots: [{ turn: 2, from: 'patch', to: 'atomic', reason: 'safe' }] };
  const refinedVm = boardCore.deriveBoardViewModel(refinedNodes, refinedFlow, { refined: true });
  assert.equal(refinedVm.isFallback, false);
  const edge12 = refinedVm.edges.filter((e) => e.fromNodeId === refinedVm.cards[0].id && e.toNodeId === refinedVm.cards[1].id);
  assert.equal(edge12.length, 1, 'Explicit semantic edge suppresses duplicate default leads_to');
  assert.equal(edge12[0].type, 'pivots_to');

  // 7b. Regression: unrefined rebuild clears stale session.flow so old IDs never collide with flat nodes
  const staleFlowSession = { nodes: [], nextSeq: 1, title: '', refined: false, flow: null };
  outlineCore.applyGeneratedOutline(staleFlowSession, refinedNodes, true, { flow: refinedFlow });
  assert(staleFlowSession.flow && staleFlowSession.flow.edges.length === 1, 'Refined apply stores normalized flow');
  outlineCore.applyGeneratedOutline(staleFlowSession, flatNodes, false);
  assert.equal(staleFlowSession.flow, null, 'Unrefined rebuild clears stale flow graph');

  // 8. Layout zero-overlap + camera math + Mermaid + zero-import wrapper (single source in board-layout.mjs)
  const layoutSrc = fs.readFileSync(path.join(ROOT, 'lib/browser/board-layout.mjs'), 'utf8');
  const wrappedLayout = wrapZeroImportEsmAsGlobal(layoutSrc, '__OUTLINE_BOARD_LAYOUT__');
  assert(wrappedLayout.includes('window.__OUTLINE_BOARD_LAYOUT__'), 'board-layout wraps as zero-import global');
  assert(wrappedLayout.includes('boardToMermaid'), 'wrapped board-layout exposes boardToMermaid');
  for (const mode of ['vertical', 'spatial']) {
    const lay = boardLayout.computeBoardLayout(refinedVm, { mode, viewportW: mode === 'spatial' ? 760 : 360 });
    for (let i = 0; i < lay.cards.length; i += 1) {
      for (let j = i + 1; j < lay.cards.length; j += 1) {
        const a = lay.cards[i];
        const b = lay.cards[j];
        const hit = a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
        assert.equal(hit, false, `Cards overlap in ${mode} layout`);
      }
    }
  }
  assert.equal(boardCore.boardToMermaid, boardLayout.boardToMermaid, 'board-core re-exports boardLayout.boardToMermaid');
  const mmd = boardCore.boardToMermaid(refinedVm);
  assert(mmd.startsWith('flowchart TD') && mmd.includes('subgraph B1') && mmd.includes('fragile'), 'boardToMermaid outputs valid flowchart');

  // 9. Boundary check: zero board_state / board_annotate write actions anywhere in active server files
  for (const rel of ['sidecars/outline_pane/main.mjs', 'lib/mcp-app-server.mjs', 'codex/mcp-server.mjs', 'workbuddy/mcp-server.mjs', 'dsh/dsh-host.mjs']) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert(!src.includes('board_state') && !src.includes('board_annotate'), `${rel} must not add board write endpoints`);
  }
  // 10. UI single-source & accessibility checks
  const boardUiSrc = sidecarBoard;
  assert(!boardUiSrc.includes('buildMermaidLocal') && boardUiSrc.includes('engine.boardToMermaid'), 'board.js reuses engine.boardToMermaid');
  assert(boardUiSrc.includes("addEventListener('keydown'"), 'board.js supports keyboard selection on cards');
  const stylesUiSrc = sidecarStyles;
  assert(stylesUiSrc.includes('.toast.visible.has-action'), 'styles.css keeps action toast clickable in Tree view');
  assert(!/\.app-shell\.is-board-view\s+\.toast\s*\{[^}]*pointer-events\s*:\s*auto/.test(stylesUiSrc), 'hidden toast in board view does not intercept clicks');
  const appUiSrc = sidecarApp;
  const setViewBody = appUiSrc.slice(appUiSrc.indexOf('function setViewMode('), appUiSrc.indexOf('const attentionRuler'));
  assert(!setViewBody.includes('thoughtBoard.render(') && setViewBody.includes('thoughtBoard.fitView()'), 'setViewMode avoids duplicate thoughtBoard.render');
  // 11. README showcase asset check, ordering & thought-chain extraction narrative
  const boardShot = path.join(ROOT, 'docs/components/thought-chain-board.webp');
  const liveSemShot = path.join(ROOT, 'docs/components/board-live-semantic-links.webp');
  const liveSubShot = path.join(ROOT, 'docs/components/board-live-subagents-flow.webp');
  assert(fs.existsSync(boardShot) && fs.statSync(boardShot).size > 0, 'thought-chain-board.webp exists and is non-empty');
  assert(fs.existsSync(liveSemShot) && fs.statSync(liveSemShot).size > 0, 'board-live-semantic-links.webp exists and is non-empty');
  assert(fs.existsSync(liveSubShot) && fs.statSync(liveSubShot).size > 0, 'board-live-subagents-flow.webp exists and is non-empty');
  const readmeZh = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  const readmeEn = fs.readFileSync(path.join(ROOT, 'README.en.md'), 'utf8');
  for (const [label, text, boardHdr, refineHdr, rolePhrase] of [
    ['README.md', readmeZh, '### 只读思维链白板', '### 整理长对话结构', '提取对话的骨干与思维链'],
    ['README.en.md', readmeEn, '### Read-Only Thought-Chain Board', '### Reorganizing Long Threads', 'extracting the spine and thought chain']
  ]) {
    assert(text.includes('docs/components/thought-chain-board.webp'), `${label} embeds thought-chain-board.webp`);
    assert(text.includes('docs/components/board-live-semantic-links.webp'), `${label} embeds board-live-semantic-links.webp`);
    assert(text.includes('docs/components/board-live-subagents-flow.webp'), `${label} embeds board-live-subagents-flow.webp`);
    assert(text.indexOf(boardHdr) > 0 && text.indexOf(boardHdr) < text.indexOf(refineHdr), `${label} places Thought-Chain Board before Refine`);
    assert(text.includes(rolePhrase), `${label} explains thought-chain extraction role`);
  }

  // 12. Board hit-test & fullscreen detection
  const sampleLay = boardLayout.computeBoardLayout(refinedVm, { mode: 'vertical', viewportW: 360 });
  const blk0 = sampleLay.blocks[0];
  const crd0 = sampleLay.cards[0];
  assert.equal(boardLayout.isPointOnBoardContent(sampleLay, crd0.x + 10, crd0.y + 10), true, 'Point inside card is on board content');
  assert.equal(boardLayout.isPointOnBoardContent(sampleLay, blk0.x + 4, blk0.y + 4), true, 'Point inside block padding is on board content');
  assert.equal(boardLayout.isPointOnBoardContent(sampleLay, blk0.x - 12, blk0.y + 10), false, 'Point in left blank dot-grid is outside board content');
  assert.equal(boardLayout.isPointOnBoardContent(sampleLay, blk0.x + blk0.w + 20, blk0.y + 10), false, 'Point in right blank dot-grid is outside board content');
  assert.equal(boardLayout.isHostFullscreenLike({ outerWidth: 1512, outerHeight: 982, screenAvailWidth: 1512, screenAvailHeight: 982 }), true, 'Fullscreen window detected');
  assert.equal(boardLayout.isHostFullscreenLike({ outerWidth: 1360, outerHeight: 840, screenAvailWidth: 1512, screenAvailHeight: 982 }), true, 'Near-fullscreen window detected');
  assert.equal(boardLayout.isHostFullscreenLike({ outerWidth: 756, outerHeight: 982, screenAvailWidth: 1512, screenAvailHeight: 982 }), false, 'Split-screen window is not fullscreen');
  assert.equal(boardLayout.isHostFullscreenLike({ outerWidth: 1512, outerHeight: 500, screenAvailWidth: 1512, screenAvailHeight: 982 }), false, 'Short window height is not fullscreen');
  assert.equal(boardLayout.isHostFullscreenLike({ fullscreenElement: true }), true, 'fullscreenElement forces fullscreen');

  // 13. Board wheel/drag, auto-unfold & forceFull UI contract
  assert(boardUiSrc.includes('isPointOnBoardContent'), 'board.js routes wheel events using isPointOnBoardContent');
  assert(!boardUiSrc.includes("closest('.board-card, .board-controls')"), 'board.js allows dragging from cards and blocks');
  assert(boardUiSrc.includes('suppressClickUntil') && boardUiSrc.includes('< 4'), 'board.js guards card clicks with 4px drag threshold');
  assert(boardUiSrc.includes('hiddenCardIds') && boardUiSrc.includes('branchClusters'), 'board.js auto-unfolds folded cards/clusters in focusCard');
  assert(boardUiSrc.includes('.board-fold-pill, .board-branch-cluster, .board-out-chip'), 'board.js preserves selection when clicking pills/clusters/chips');
  assert(appUiSrc.includes('forceFull'), 'app.js supports Shift+Click forceFull refine');
  assert(appUiSrc.includes('stopRefineMonitors();') && appUiSrc.includes('state.conversationId !== reqConvId'), 'app.js resets refine monitors on conversation switch and guards stale completion');
  assert(appUiSrc.includes('isStreamingPreview: true') && appUiSrc.includes('sessionTitle: (nextProg.previewPayload'), 'app.js passes sessionTitle during streaming board preview');

  // 14. Streaming Refine parser & tracker (non-throwing, partial JSON, preview throttling)
  const partial1 = '```json\n{"sessionTitle":"重构白板与\\"流式\\"","topics":[{"title":"阶段一","phase":"explore","blockSummary":"拆解","sourceTurns":[],"status":"","question":"","conclusion":"","openItems":[],"children":[{"title":"排查","sourceTurns":[1,2],"status":"DONE","question":"","conclusion":"结论","openItems":[],"stepKind":"finding","why":"","children":[]}]},{"title":"阶段二","children":[{"title":"进行中","sourceTurns":[3]';
  const parsedP1 = refineCore.extractPartialRefineProgress(partial1);
  assert.equal(parsedP1.sessionTitle, '重构白板与"流式"', 'extractPartialRefineProgress unescapes sessionTitle');
  assert.equal(parsedP1.parsedTopicsCount, 1, 'extractPartialRefineProgress extracts 1 completed topic');
  assert.equal(parsedP1.parsedTurnsCount, 3, 'extractPartialRefineProgress counts completed + in-progress closed sourceTurns');
  assert.deepEqual(parsedP1.topicTitles, ['阶段一', '阶段二'], 'extractPartialRefineProgress includes streaming topic title');
  assert.equal(parsedP1.hasFlowStarted, false, 'flow not started yet');
  const parsedFlow = refineCore.extractPartialRefineProgress('{"sessionTitle":"T","topics":[{"title":"A","children":[]}],"flow":{"summary":"S"');
  assert.equal(parsedFlow.hasFlowStarted, true, 'detects flow section started');
  assert.equal(refineCore.extractPartialRefineProgress('{broken').parsedTopicsCount, 0, 'malformed partial JSON never throws');
  assert.equal(refineCore.extractPartialRefineProgress('').sessionTitle, '', 'empty buffer never throws');

  const trk = refineCore.createRefineProgressTracker();
  trk.start('s1', { totalTurns: 4 });
  assert.equal(trk.get('s1').stage, 'preparing');
  let previewBuilds = 0;
  trk.updateFromStream('s1', partial1, ({ sessionTitle, topics }) => {
    previewBuilds += 1;
    return outlineCore.buildTransientRefinePreview(refinedNodes, topics, sessionTitle);
  });
  assert.equal(trk.get('s1').stage, 'streaming');
  assert.equal(previewBuilds, 1, 'builds transient preview on first completed topic');
  assert(trk.get('s1').previewPayload && trk.get('s1').previewPayload.board.blocks.length === 1, 'transient preview carries board blocks');
  trk.updateFromStream('s1', `${partial1},"why":""}`, () => {
    previewBuilds += 1;
    return null;
  });
  assert.equal(previewBuilds, 1, 'throttles preview rebuild until another topic closes');
  trk.clear('s1');
  assert.equal(trk.get('s1'), null, 'tracker clears cleanly');

  // 15. Streaming NDJSON parsers & CLI speedup flags
  const agyRefMod = await importRel('agy/agy-refine-llm.mjs');
  assert.equal(agyRefMod.parseAgyStreamJsonChunk('{"event":"init"}').kind, 'init');
  assert.deepEqual(agyRefMod.parseAgyStreamJsonChunk('{"event":"step_update","step_update":{"step_type":"agent_response","text_delta":"{\\"a\\""}}'), { kind: 'delta', text: '{"a"' });
  assert.deepEqual(agyRefMod.parseAgyStreamJsonChunk('{"event":"step_update","step_update":{"step_type":"agent_response","state":"DONE","text_delta":"}"}}'), { kind: 'delta', text: '}', done: true });
  assert.deepEqual(agyRefMod.parseAgyStreamJsonChunk('{"event":"step_update","step_update":{"step_type":"agent_response","state":"DONE"}}'), { kind: 'delta', text: '', done: true });
  assert.equal(agyRefMod.parseAgyStreamJsonChunk('{"event":"result","result":{"status":"SUCCESS","response":"{\\"topics\\":[]}"}}').kind, 'result');
  const agyRefSrc = fs.readFileSync(path.join(ROOT, 'agy/agy-refine-llm.mjs'), 'utf8');
  const refineRunnerSrc = fs.readFileSync(path.join(ROOT, 'lib/refine-runner.mjs'), 'utf8');
  assert(agyRefSrc.includes("'stream-json'") && agyRefSrc.includes('os.tmpdir()') && agyRefSrc.includes('detachChildProcess') && agyRefSrc.includes('createRefineOrchestrator'), 'AGY refine uses stream-json, tmpdir cwd, shared orchestrator, and detachChildProcess');
  assert(refineRunnerSrc.includes('child.unref') && refineRunnerSrc.includes('removeAllListeners'), 'refine-runner detaches stdio listeners and unrefs child processes');

  const wbRefMod = await importRel('workbuddy/workbuddy-refine-llm.mjs');
  assert.equal(wbRefMod.parseWorkBuddyStreamJsonChunk('{"type":"stream_event","event":{"delta":{"type":"text_delta","text":"hi"}}}').kind, 'delta');
  assert.equal(wbRefMod.parseWorkBuddyStreamJsonChunk('{"type":"result","structured_output":{"topics":[]}}').kind, 'result');
  assert.deepEqual(wbRefMod.parseWorkBuddyStreamJsonChunk('{"type":"result","is_error":true,"errors":["401 Authentication required"]}'), { kind: 'error', error: 'CodeBuddy CLI requires authentication. Run codebuddy and enter /login.' });
  assert.deepEqual(wbRefMod.parseWorkBuddyStreamJsonChunk('{"type":"assistant","message":{"content":[{"type":"text","text":"401 Unauthorized"}],"usage":{"input_tokens":0,"output_tokens":0}}}'), { kind: 'error', error: 'CodeBuddy CLI requires authentication. Run codebuddy and enter /login.' });
  const wbRefSrc = fs.readFileSync(path.join(ROOT, 'workbuddy/workbuddy-refine-llm.mjs'), 'utf8');
  assert(wbRefSrc.includes("'--no-session-persistence'") && wbRefSrc.includes("'--strict-mcp-config'") && wbRefSrc.includes("'stream-json'") && wbRefSrc.includes('detachChildProcess') && wbRefSrc.includes('createRefineOrchestrator'), 'WorkBuddy refine disables persistence/MCP boot, streams, uses orchestrator, and early-resolves');
  assert(wbRefSrc.includes("child.stdin.on('error'") && wbRefSrc.includes("child.kill('SIGTERM')"), 'WorkBuddy refine guards stdin EPIPE and terminates error child');

  const codexRefMod = await importRel('codex/codex-refine-llm.mjs');
  assert.deepEqual(codexRefMod.parseCodexExecJsonEvent('{"type":"item.completed","item":{"type":"agent_message","text":"{}"}}'), { kind: 'delta_full', text: '{}', done: true });
  assert.deepEqual(codexRefMod.parseCodexExecJsonEvent('{"type":"error","message":"usage limit reached"}'), { kind: 'error', error: 'usage limit reached' });
  assert.deepEqual(codexRefMod.parseCodexExecJsonEvent('{"type":"turn.failed","error":{"message":"You hit your usage limit."}}'), { kind: 'error', error: 'You hit your usage limit.' });
  const codexRefSrc = fs.readFileSync(path.join(ROOT, 'codex/codex-refine-llm.mjs'), 'utf8');
  assert(codexRefSrc.includes("child.stdin.on('error'"), 'Codex refine guards stdin EPIPE on abort');
  for (const flag of ["'--ignore-rules'", "'--json'", "'--effort'", "'--no-read-memories'", "'--no-subagents'", "'--web-search'", "'--reasoning-summary'", "'--verbosity'"]) {
    assert(codexRefSrc.includes(flag), `Codex refine passes ${flag}`);
  }
  assert(codexRefSrc.includes('os.tmpdir()') && codexRefSrc.includes('detachChildProcess') && codexRefSrc.includes('createRefineOrchestrator'), 'Codex refine uses tmpdir cwd, shared orchestrator, and early-resolve detach');

  // Regression: Codex early resolve defers tmpDir cleanup until detached child closes (PR #31)
  {
    const { EventEmitter: CodexEE } = await import('node:events');
    let capturedOutPath = '';
    let mockChild = null;
    const validCodexPayload = JSON.stringify({
      sessionTitle: '延迟清理',
      topics: [{ title: '阶段', children: [{ title: '步骤', sourceTurns: [1] }] }]
    });
    const earlyPromise = codexRefMod.defaultCodexExecRunner('prompt', 'gpt-6-luna', {}, {
      spawnFn: (_bin, args) => {
        const outIdx = args.indexOf('-o');
        capturedOutPath = outIdx >= 0 ? args[outIdx + 1] : '';
        mockChild = new CodexEE();
        mockChild.exitCode = null;
        mockChild.signalCode = null;
        mockChild.stdout = Object.assign(new CodexEE(), { resume() {}, unref() {} });
        mockChild.stderr = Object.assign(new CodexEE(), { resume() {}, unref() {} });
        mockChild.stdin = Object.assign(new CodexEE(), {
          end() {
            setImmediate(() => {
              mockChild.stdout.emit('data', `${JSON.stringify({ type: 'item.completed', item: { type: 'agent_message', text: validCodexPayload } })}\n`);
            });
          }
        });
        mockChild.kill = () => {};
        mockChild.unref = () => {};
        return mockChild;
      }
    });
    const earlyText = await earlyPromise;
    assert.equal(JSON.parse(earlyText).sessionTitle, '延迟清理', 'Codex runner resolves early on valid item.completed');
    assert(capturedOutPath && fs.existsSync(path.dirname(capturedOutPath)), 'tmpDir stays alive until detached Codex child closes');
    mockChild.exitCode = 0;
    mockChild.emit('close', 0);
    assert.equal(fs.existsSync(path.dirname(capturedOutPath)), false, 'tmpDir is removed once detached Codex child closes');
  }

  // Regression: AGY warm pool fallback only retries transient failures (PR #31)
  assert.equal(agyRefMod.isTransientWarmPoolError(Object.assign(new Error('write EPIPE'), { code: 'EPIPE' })), true, 'EPIPE is transient');
  assert.equal(agyRefMod.isTransientWarmPoolError(new Error('agy stream-json closed (1)')), true, 'stream-json closed is transient');
  assert.equal(agyRefMod.isTransientWarmPoolError(new Error('Warm AGY refine timed out.')), false, 'timeout must not trigger fallback double-wait');
  assert.equal(agyRefMod.isTransientWarmPoolError(new Error('Refine model status: ERROR')), false, 'model status error must not retry');
  assert.equal(agyRefMod.isTransientWarmPoolError(new Error('401 unauthenticated quota exceeded')), false, 'auth/quota error must not retry');

  const dshIndexSrc = fs.readFileSync(path.join(ROOT, 'dsh/dsh-host.mjs'), 'utf8');
  assert(dshIndexSrc.includes('createRefineOrchestrator') && dshIndexSrc.includes('reduceThinkingControls') && dshIndexSrc.includes('compactSchema: true'), 'DSH index.js uses shared orchestrator, compactSchema, and thinking controls reducer');
  assert(dshIndexSrc.includes('system: systemPrompt') && dshIndexSrc.includes('text: userBody'), 'DSH index.js separates systemPrompt and userBody without duplication');

  // 17. Wave 2: Branch role/status fix (completed Eval Runner is NOT a red Blocker)
  {
    const branchNodes = [
      { id: 'r1', parentId: null, isTopicGroup: true, title: '评测与收敛', phase: 'verify', turn: 0 },
      { id: 't1', parentId: 'r1', title: '提出初始方案', status: 'DONE', effectiveStatus: 'DONE', turn: 1, stepKind: 'hypothesis', sourceTurns: [1] },
      { id: 't2', parentId: 'r1', title: '修改工具函数 A', status: 'DONE', effectiveStatus: 'DONE', turn: 2, stepKind: 'action', touchedFiles: ['src/a.mjs'], sourceTurns: [2] },
      { id: 't3', parentId: 'r1', title: '修改工具函数 B', status: 'DONE', effectiveStatus: 'DONE', turn: 3, stepKind: 'action', touchedFiles: ['src/b.mjs'], sourceTurns: [3] },
      { id: 't4', parentId: 'r1', title: '转向原子写入', status: 'DONE', effectiveStatus: 'DONE', turn: 4, stepKind: 'pivot', why: '原方案易竞态', conclusion: '完成 PR #42 原子写入并验证', touchedFiles: ['src/a.mjs', 'src/core.mjs'], verifiedByCommand: true, artifacts: [{ kind: 'plan', label: '方案稿', path: 'docs/plan.md' }], openItems: ['补齐 Windows 测试'], sourceTurns: [4] },
      { id: 'b-eval', parentId: 't4', kind: 'subagent', title: 'Eval Runner', status: 'DONE', effectiveStatus: 'DONE', turn: 0, branchMeta: { role: 'eval' } },
      { id: 'b-err', parentId: 't1', kind: 'subagent', title: 'Review Bot', status: 'ERRORED', effectiveStatus: 'ERRORED', turn: 0, branchMeta: { role: 'review' } }
    ];
    const w2Flow = {
      summary: '假设 -> 实现 -> 转向原子写入',
      edges: [
        { fromTurn: 1, toTurn: 4, type: 'pivots_to', label: '竞态风险' },
        { fromNodeId: 't4', toNodeId: 'b-eval', type: 'branches_to', label: '' }
      ],
      pivots: [{ turn: 4, from: '直接写', to: '原子写', reason: '并发安全' }]
    };
    const w2Vm = boardCore.deriveBoardViewModel(branchNodes, w2Flow, { refined: true });
    const evalCard = w2Vm.cards.find((c) => c.id === 'b-eval');
    const errCard = w2Vm.cards.find((c) => c.id === 'b-err');
    const t1Card = w2Vm.cards.find((c) => c.id === 't1');
    const t2Card = w2Vm.cards.find((c) => c.id === 't2');
    const t4Card = w2Vm.cards.find((c) => c.id === 't4');
    assert.equal(evalCard.branchRoleKey, 'verify', 'Eval Runner classified as verify role');
    assert.equal(evalCard.branchRoleZh, '评测', 'Eval Runner zh role label');
    assert.equal(evalCard.stepKind, '', 'Completed Eval Runner must NOT be mislabeled as blocker or decision');
    assert.equal(evalCard.stepColorKey, 'green', 'Completed branch card uses green status color');
    assert.equal(errCard.branchRoleKey, 'review', 'Review Bot classified as review role');
    assert.equal(errCard.stepKind, 'blocker', 'Errored branch card gets blocker stepKind');
    assert.equal(errCard.stepColorKey, 'red', 'Errored branch card uses red status color');

    // 18. Wave 2: isSuperseded & salience (including openItems kept on spine)
    assert.equal(t1Card.isSuperseded, true, 'Source node of pivots_to edge is marked isSuperseded');
    assert.equal(t1Card.supersededBy, 't4', 'isSuperseded records target nodeId');
    assert.equal(t2Card.salience, 'routine', 'Middle DONE action card has routine salience');
    assert.equal(t4Card.salience, 'spine', 'Pivot/verified card has spine salience');
    assert.equal(w2Vm.spineStats.routineCount, 2, 'spineStats counts routine cards');
    assert.equal(w2Vm.spineStats.branchCount, 2, 'spineStats counts branch cards');
    const openOnlyNodes = [
      { id: 'r1', parentId: null, isTopicGroup: true, title: 'T', turn: 0 },
      { id: 'a1', parentId: 'r1', title: 'Start', status: 'DONE', turn: 1, stepKind: 'action' },
      { id: 'a2', parentId: 'r1', title: 'Mid open', status: 'DONE', turn: 2, stepKind: 'action', openItems: ['Check edge case'] },
      { id: 'a3', parentId: 'r1', title: 'End', status: 'DONE', turn: 3, stepKind: 'action' }
    ];
    const openOnlyVm = boardCore.deriveBoardViewModel(openOnlyNodes, null, { refined: true });
    assert.equal(openOnlyVm.cards.find((c) => c.id === 'a2').salience, 'spine', 'Main card with openItems stays on spine');

    // 19. Wave 2: Outcome / Deliverable Ledger summary (no URLs, PR #N extracted, files deduped)
    assert(w2Vm.outcome, 'outcome summary is built');
    assert(w2Vm.outcome.decisions.some((d) => d.nodeId === 't4'), 'outcome includes pivot/decision node');
    assert.deepEqual(w2Vm.outcome.deliverableRefs, ['PR #42'], 'outcome extracts PR #42 reference');
    assert.equal(w2Vm.outcome.totalFilesCount, 3, 'outcome deduplicates modified files');
    assert.equal(w2Vm.outcome.artifacts.length, 1, 'outcome captures artifacts');
    assert.equal(w2Vm.outcome.verifiedCount, 1, 'outcome counts verified cards');
    assert.equal(w2Vm.outcome.openItems.length, 1, 'outcome collects open items');

    // 20. Wave 2: Spine layout folding, branch clusters, expand, outcomeRect & zero-overlap
    const spineLay = boardLayout.computeBoardLayout(w2Vm, { mode: 'vertical', viewportW: 360, detailMode: 'spine', includeOutcome: true });
    assert(spineLay.foldPills.length === 1 && spineLay.foldPills[0].count === 2, 'spine mode folds consecutive routine cards into 1 pill');
    const doneCluster = spineLay.branchClusters.find((cl) => cl.parentNodeId === 't4');
    const errCluster = spineLay.branchClusters.find((cl) => cl.parentNodeId === 't1');
    assert(spineLay.branchClusters.length === 2, 'spine mode builds 2 side-attached branch clusters');
    assert(doneCluster && doneCluster.count === 1 && doneCluster.expanded === false && doneCluster.doneCount === 1, 'DONE-only branch cluster starts collapsed');
    assert(errCluster && errCluster.count === 1 && errCluster.expanded === true && errCluster.errorCount === 1, 'errored branch cluster auto-expands with errorCount');
    assert(spineLay.outcomeRect && spineLay.outcomeRect.h > 40, 'computeBoardLayout places outcomeRect');
    assert.equal(boardLayout.isPointOnBoardContent(spineLay, spineLay.outcomeRect.x + 12, spineLay.outcomeRect.y + 12), true, 'isPointOnBoardContent covers outcomeRect');
    assert.equal(boardLayout.isPointOnBoardContent(spineLay, doneCluster.x + 8, doneCluster.y + 8), true, 'isPointOnBoardContent covers branchClusters');
    assert.equal(boardLayout.isPointOnBoardContent(spineLay, spineLay.foldPills[0].x + 8, spineLay.foldPills[0].y + 8), true, 'isPointOnBoardContent covers foldPills');

    const forceExpandedLay = boardLayout.computeBoardLayout(w2Vm, { mode: 'vertical', viewportW: 360, detailMode: 'spine', forceExpandCardIds: new Set(['t2']), includeOutcome: true });
    assert(forceExpandedLay.cards.some((c) => c.id === 't2'), 'forceExpandCardIds unfolds matching routine card in spine mode');

    const clusterId = doneCluster.id;
    const expandedLay = boardLayout.computeBoardLayout(w2Vm, { mode: 'vertical', viewportW: 360, detailMode: 'spine', expandedClusters: new Set([clusterId]), includeOutcome: true });
    assert(expandedLay.cards.some((c) => c.id === 'b-eval' && c.isMiniBranch), 'expanding branch cluster renders mini branch cards');
    assert(!expandedLay.edges.some((e) => e.fromNodeId === 't4' && e.toNodeId === 'b-eval'), 'docked branch suppresses redundant detour branches_to edge');
    for (let i = 0; i < expandedLay.cards.length; i += 1) {
      for (let j = i + 1; j < expandedLay.cards.length; j += 1) {
        const a = expandedLay.cards[i];
        const b = expandedLay.cards[j];
        const hit = a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
        assert.equal(hit, false, `Expanded spine cards overlap (${a.id} vs ${b.id})`);
      }
    }

    // 21. Wave 2: Stage handoff & Session outcome Markdown export
    const blkId = spineLay.blocks[0].id;
    const handoffMd = boardLayout.blockToHandoffMarkdown(w2Vm, blkId, 'zh');
    assert(handoffMd.includes('评测与收敛') && handoffMd.includes('转向原子写入') && handoffMd.includes('原方案易竞态'), 'blockToHandoffMarkdown exports stage title, pivot and why');
    const outcomeMd = boardLayout.sessionOutcomeToMarkdown(w2Vm, '测试会话', 'zh');
    assert(outcomeMd.includes('测试会话') && outcomeMd.includes('PR #42') && outcomeMd.includes('补齐 Windows 测试'), 'sessionOutcomeToMarkdown exports title, PR refs, and open items');

    // 22. Heptabase-style constrained whiteboard, gutter skip-edges, collapsible sections & locate metadata
    const hbNodes = [
      { id: 'hb-r1', parentId: null, isTopicGroup: true, title: '规则沉淀', phase: 'decide', blockSummary: '解释规则并精简分级', turn: 0 },
      { id: 'hb-16', parentId: 'hb-r1', title: 'PR 审查含义', stepKind: 'question', status: 'DONE', effectiveStatus: 'DONE', turn: 16, sourceTurns: [16], reasoningPreview: 'RAW_ENGLISH_SHOULD_NOT_GROW_CARD' },
      { id: 'hb-17', parentId: 'hb-r1', title: '改动变化', stepKind: 'question', status: 'ERRORED', effectiveStatus: 'ERRORED', turn: 17, sourceTurns: [17], conclusion: '已启动子代理' },
      { id: 'hb-18', parentId: 'hb-r1', title: '按复杂度分级', stepKind: 'question', status: 'DOING', effectiveStatus: 'DOING', turn: 18, sourceTurns: [18], why: '避免小改动干等云端', conclusion: '赞同分级' },
      { id: 'hb-19', parentId: 'hb-r1', title: '精简全局规则', stepKind: 'action', status: 'DONE', effectiveStatus: 'DONE', turn: 19, sourceTurns: [19], artifacts: [{ kind: 'plan', label: '执行状态完全正常', path: '' }] },
      { id: 'hb-r2', parentId: null, isTopicGroup: true, title: '收尾回归', phase: 'verify', blockSummary: '跑完四端验收', turn: 0 },
      { id: 'hb-20', parentId: 'hb-r2', title: '跑完验收', stepKind: 'finding', status: 'DONE', effectiveStatus: 'DONE', turn: 20, sourceTurns: [20], verifiedByCommand: true, artifacts: [{ kind: 'artifact', label: '验收报告', path: 'docs/report.md' }] }
    ];
    const hbFlow = {
      summary: '分级审查并收口',
      edges: [
        { fromTurn: 16, toTurn: 18, type: 'pivots_to', label: '改为按复杂度分级' },
        { fromTurn: 18, toTurn: 19, type: 'resolves', label: '精简写入规则' },
        { fromTurn: 19, toTurn: 20, type: 'leads_to', label: '进入回归' }
      ],
      pivots: [{ turn: 18, from: '全等云端', to: '按复杂度分级', reason: '减少空等' }]
    };
    const hbVm = boardCore.deriveBoardViewModel(hbNodes, hbFlow, { refined: true });
    assert.equal(hbVm.hasRunningTask, true, 'deriveBoardViewModel flags hasRunningTask for DOING card');
    assert.equal(hbVm.activeCardId, 'hb-18', 'deriveBoardViewModel locates DOING activeCardId');
    assert.equal(hbVm.activeBlockId, 'blk-hb-r1', 'deriveBoardViewModel locates DOING activeBlockId');
    assert.equal(hbVm.attentionCardIds[0], 'hb-17', 'attentionCardIds prioritizes ERRORED card first');
    assert.equal(hbVm.blocks[0].cardCount, 4, 'block summary counts non-branch cards');
    assert.equal(hbVm.blocks[0].pivotCount, 1, 'block summary counts pivots');
    assert.equal(hbVm.blocks[0].attentionCount, 1, 'block summary counts attention cards');

    // Regression: superseded ERRORED/TOREVIEW/openItems nodes are excluded from attentionCardIds & attentionCount (PR #35)
    const supAttNodes = [
      { id: 'sr1', parentId: null, isTopicGroup: true, title: '方案迭代', turn: 0 },
      { id: 's1', parentId: 'sr1', title: '旧报错尝试', status: 'ERRORED', effectiveStatus: 'ERRORED', openItems: ['待查'], turn: 1, sourceTurns: [1] },
      { id: 's2', parentId: 'sr1', title: '新修复方案', status: 'DONE', effectiveStatus: 'DONE', turn: 2, sourceTurns: [2] },
      { id: 's3', parentId: 'sr1', title: '待复核项', status: 'TOREVIEW', effectiveStatus: 'TOREVIEW', openItems: ['保留待办'], turn: 3, sourceTurns: [3] }
    ];
    const supAttFlow = { summary: '', edges: [{ fromTurn: 1, toTurn: 2, type: 'pivots_to', label: '换方案' }], pivots: [] };
    const supAttVm = boardCore.deriveBoardViewModel(supAttNodes, supAttFlow, { refined: true });
    assert.equal(supAttVm.cards.find((c) => c.id === 's1').isSuperseded, true);
    assert.deepEqual(supAttVm.attentionCardIds, ['s3'], 'attentionCardIds skips superseded ERRORED/openItems card');
    assert.equal(supAttVm.blocks[0].attentionCount, 1, 'block attentionCount excludes superseded card');
    assert.deepEqual(
      supAttVm.outcome.openItems.map((item) => item.nodeId),
      ['s3'],
      'outcome.openItems skips superseded node openItems (PR #53)'
    );
    assert.equal(hbVm.blocks[0].hasDoing, true, 'block summary marks hasDoing');
    assert(hbVm.outcome.decisions.some((d) => d.nodeId === 'hb-18'), 'outcome decisions include pivot target with conclusion');
    assert(hbVm.outcome.artifacts.every((a) => Boolean(a.path)), 'outcome drops no-path note artifacts when path artifacts exist');

    // Card face height ignores raw reasoningPreview when why is empty
    const hNoCue = boardLayout.estimateCardHeight({ title: 'T', conclusion: 'C' });
    const hRawOnly = boardLayout.estimateCardHeight({ title: 'T', conclusion: 'C', reasoningPreview: 'RAW_ENGLISH_CUE' });
    assert.equal(hRawOnly, hNoCue, 'estimateCardHeight ignores raw reasoningPreview without curated why');

    // Spatial mode: same-block skip-edge routes to right gutter & adjacent labeled edge expands gap
    const hbSpatial = boardLayout.computeBoardLayout(hbVm, { mode: 'spatial', viewportW: 760, includeOutcome: true });
    const hbBlk1 = hbSpatial.blockMap['blk-hb-r1'];
    const skipEdge = hbSpatial.edges.find((e) => e.fromNodeId === 'hb-16' && e.toNodeId === 'hb-18');
    const c17 = hbSpatial.cardMap['hb-17'];
    assert(skipEdge && skipEdge.labelPos.x > hbBlk1.x + hbBlk1.w, 'spatial same-block skip-edge routes label into right gutter');
    assert(
      skipEdge.labelPos.x > c17.x + c17.w || skipEdge.labelPos.y < c17.y || skipEdge.labelPos.y > c17.y + c17.h,
      'skip-edge label does not overlap intermediate card #17'
    );
    const c18 = hbSpatial.cardMap['hb-18'];
    const c19 = hbSpatial.cardMap['hb-19'];
    assert(c19.y - (c18.y + c18.h) >= 28, 'adjacent labeled edge expands inter-card gap for pill clearance');

    // Collapsible sections (Heptabase) + auto-expand on search forceExpandCardIds
    const colLay = boardLayout.computeBoardLayout(hbVm, { mode: 'spatial', viewportW: 760, collapsedBlockIds: new Set(['blk-hb-r1']) });
    assert.equal(colLay.blockMap['blk-hb-r1'].isCollapsed, true, 'collapsedBlockIds marks section collapsed');
    assert(colLay.blockMap['blk-hb-r1'].h <= 90, 'collapsed section shrinks to compact summary height');
    assert(!colLay.cards.some((c) => c.blockId === 'blk-hb-r1'), 'collapsed section omits inner cards from canvas');
    assert(colLay.edges.some((e) => e.fromNodeId === 'blk-hb-r1' && e.toNodeId === 'hb-20'), 'cross-block edge redirects to collapsed section rect');

    // Spatial column gap expands when left column has labeled skip-edges so left-aligned detour pills never hit either column
    const hbBlk2 = hbSpatial.blockMap['blk-hb-r2'];
    assert(skipEdge.lane >= 0 && hbBlk2.x >= skipEdge.labelPos.x + 112, 'spatial column gap clears left-aligned detour pill without hitting adjacent column');
    assert(boardUiSrc.includes("e.lane >= 0 ? ' is-detour' : ''"), 'board.js attaches is-detour class for left-aligned gutter labels');
    assert(clientCode.includes("e.lane >= 0 ? ' detour' : ''"), 'client.js attaches detour class for left-aligned gutter labels');

    // Vertical collapsed section keeps straight spine routing & semantic edge wins over backbone on dedup
    const colVert = boardLayout.computeBoardLayout(hbVm, { mode: 'vertical', viewportW: 360, collapsedBlockIds: new Set(['blk-hb-r1']) });
    const crossEdgeVert = colVert.edges.find((e) => e.fromNodeId === 'blk-hb-r1' && e.toNodeId === 'hb-20');
    assert(crossEdgeVert && crossEdgeVert.lane === -1, 'collapsed section maintains vertical direct spine continuity');
    const multiEdgeVm = boardCore.deriveBoardViewModel([
      { id: 'mr1', parentId: null, isTopicGroup: true, title: 'S1', turn: 0 },
      { id: 'm1', parentId: 'mr1', title: 'A', turn: 1, sourceTurns: [1] },
      { id: 'm2', parentId: 'mr1', title: 'B', turn: 2, sourceTurns: [2] },
      { id: 'mr2', parentId: null, isTopicGroup: true, title: 'S2', turn: 0 },
      { id: 'm3', parentId: 'mr2', title: 'C', turn: 3, sourceTurns: [3] }
    ], {
      edges: [
        { fromTurn: 2, toTurn: 3, type: 'leads_to', label: '' },
        { fromTurn: 1, toTurn: 3, type: 'pivots_to', label: '关键转向' }
      ],
      pivots: []
    }, { refined: true });
    const multiCol = boardLayout.computeBoardLayout(multiEdgeVm, { mode: 'vertical', viewportW: 360, collapsedBlockIds: new Set(['blk-mr1']) });
    const multiEdge = multiCol.edges.find((e) => e.fromNodeId === 'blk-mr1' && e.toNodeId === 'm3');
    assert(multiEdge && multiEdge.isSemantic && multiEdge.label === '关键转向', 'collapsed section keeps semantic labeled edge over backbone edge');

    const forceBlkLay = boardLayout.computeBoardLayout(hbVm, { mode: 'spatial', viewportW: 760, collapsedBlockIds: new Set(['blk-hb-r1']), forceExpandCardIds: new Set(['hb-18']) });
    assert.equal(forceBlkLay.blockMap['blk-hb-r1'].isCollapsed, false, 'forceExpandCardIds auto-unfolds collapsed section');
    assert(forceBlkLay.cards.some((c) => c.id === 'hb-18'), 'auto-unfolded section restores matched card');

    // Bounded camera clamping, focusRect & semantic zoom tiers
    const clampedHigh = boardLayout.clampCamera({ x: 9999, y: 9999, zoom: 1 }, { width: hbSpatial.width, height: hbSpatial.height }, 400, 700);
    const clampedLow = boardLayout.clampCamera({ x: -9999, y: -9999, zoom: 1 }, { width: hbSpatial.width, height: hbSpatial.height }, 400, 700);
    assert(clampedHigh.x < 400 && clampedHigh.y < 700, 'clampCamera keeps board inside viewport on extreme positive pan');
    assert(clampedLow.x + hbSpatial.width > 0 && clampedLow.y + hbSpatial.height > 0, 'clampCamera keeps board inside viewport on extreme negative pan');
    const fr = boardLayout.focusRect(hbBlk1, 400, 700, { pad: 24, minZoom: 0.55, maxZoom: 1.0 });
    assert(fr.zoom >= 0.55 && fr.zoom <= 1.0 && Number.isFinite(fr.x) && Number.isFinite(fr.y), 'focusRect frames target within zoom bounds');
    assert.equal(boardLayout.getZoomTier(0.45), 'overview');
    assert.equal(boardLayout.getZoomTier(0.70), 'mid');
    assert.equal(boardLayout.getZoomTier(1.0), 'detail');

    // AGY exit_plan_mode filters status chatter
    const agyParser = await importRel('lib/parsers/agy-transcript.mjs');
    const chatterRes = agyParser.parseAntigravityTranscript([
      { role: 'USER_EXPLICIT', text: '检查 PR 状态' },
      {
        role: 'MODEL',
        toolCalls: [{ name: 'exit_plan_mode', args: { plan: '执行状态完全正常：第一波 PR 已合入' } }],
        text: 'OK'
      }
    ]);
    assert(
      !chatterRes.some((t) => Array.isArray(t.evidence && t.evidence.artifacts) && t.evidence.artifacts.length > 0),
      'AGY parser drops noisy exit_plan_mode status chatter'
    );

    // Sidecar board.js hides raw reasoningPreview on card face while keeping inspector fallback
    assert(boardUiSrc.includes("const cueText = !c.isCompact && !c.isMiniBranch && !(firstDc && c.whyIsAutoDecision) ? (c.why || '') : '';"), 'board.js hides raw reasoningPreview and auto-decision duplicate why on card face');
    assert(boardUiSrc.includes('data-board-cmd="focus-current"') && boardUiSrc.includes('data-board-cmd="focus-attention"'), 'board.js renders quick-locate controls');
    assert(boardUiSrc.includes('data-board-focus-block=') && boardUiSrc.includes('data-board-fold-block='), 'board.js renders Heptabase section focus and collapse controls');
  }

  // 23. Wave 2: Incremental Refine plan, prompt & merge
  {
    const incSession = {
      title: '原会话标题',
      refined: true,
      hasUnrefinedTurns: true,
      nodes: [
        { id: 'r1', parentId: null, isTopicGroup: true, title: '方案设计', phase: 'build', turn: 0 },
        { id: 'n1', parentId: 'r1', title: '初始讨论', status: 'DONE', turn: 1, sourceTurns: [1] },
        { id: 'n2', parentId: 'r1', title: '初步实现', status: 'DONE', turn: 2, sourceTurns: [2] },
        { id: 't3', parentId: null, source: 'transcript', title: '新增第 3 轮', turn: 3 }
      ],
      flow: {
        summary: '设计 -> 实现',
        edges: [{ fromNodeId: 'n1', toNodeId: 'n2', type: 'resolves', label: '落地' }],
        pivots: [{ nodeId: 'n2', from: '草稿', to: '实现', reason: '收敛' }]
      }
    };
    const allInputs = [
      { id: 'i1', title: '轮1', userPreview: 'q1', conclusion: 'c1', turn: 1 },
      { id: 'i2', title: '轮2', userPreview: 'q2', conclusion: 'c2', turn: 2 },
      { id: 'i3', title: '轮3', userPreview: 'q3', conclusion: 'c3', turn: 3, reasoningPreview: 'tradeoff cue' }
    ];
    {
      const { createRefineOrchestrator } = await importRel('lib/refine-runner.mjs');
      const runner = createRefineOrchestrator();
      for (const prev of [incSession, { nodes: allInputs.map((n) => ({ ...n, source: 'transcript' })) }]) {
        const spec = {
          sessionId: 'incremental',
          auto: { id: 'foreground', turn: 3, after: 2 },
          session: { ...prev, completedTurn: 3, syncedTurnCount: 3 },
          baseNodes: allInputs.map((n) => ({ ...n, finalReply: true })),
          executePrompt: async ({ mode, plan }) => {
            assert.equal(mode, 'incremental');
            assert.deepEqual(JSON.parse(plan.tailTurnsJson).map((n) => n.turn), [3]);
            return JSON.stringify({ topics: [{ title: 'Last', sourceTurns: [3] }] });
          }
        };
        await assert.rejects(runner.run({ ...spec,
          executePrompt: async () => JSON.stringify({ topics: [{ title: 'Wrong turn', sourceTurns: [2] }] })
        }), /outside the new range/);
        const out = await runner.run(spec);
        assert.equal(out.topics.at(-1).title, 'Last');
        assert(out.topics.length >= 2, 'Prior history is preserved even without a previous model pass');
        await assert.rejects(runner.run({ ...spec, session: { ...spec.session, completedTurn: 0 } }), /No new completed/);
        await assert.rejects(runner.run({ ...spec, session: { ...spec.session, refined: true, hasUnrefinedTurns: false } }), /No new completed/);
      }
    }
    const plan = refineCore.extractIncrementalRefinePlan(incSession, allInputs);
    assert.equal(plan.isIncremental, true, 'extractIncrementalRefinePlan activates when refined + hasUnrefinedTurns');
    assert.equal(plan.maxRefinedTurn, 2, 'maxRefinedTurn derived from curated sourceTurns');
    assert.equal(plan.newTurnsCount, 1, 'tail contains only new turn 3');
    const incPrompt = refineCore.buildIncrementalRefinePrompt(plan);
    assert(incPrompt.includes('INCREMENTAL MODE') && incPrompt.includes('turns 1..2'), 'incremental prompt freezes turns 1..2');

    const mergedSame = outlineCore.mergeIncrementalRefineOutput(plan, {
      sessionTitle: '',
      topics: [{ title: '方案设计', phase: 'build', blockSummary: '继续实现', children: [{ title: '补充第 3 轮', sourceTurns: [3], status: 'DONE' }] }],
      flow: { summary: '设计 -> 实现 -> 补充', edges: [{ fromTurn: 2, toTurn: 3, type: 'resolves', label: '补完' }], pivots: [] }
    }, incSession.title);
    assert.equal(mergedSame.topics.length, 1, 'matching last frozen root title appends children instead of duplicating root');
    assert.equal(mergedSame.topics[0].children.length, 3, 'appended child to last frozen root');
    assert.equal(mergedSame.flow.edges.length, 2, 'preserves prior flow edges and adds new edge');
    assert.equal(mergedSame.sessionTitle, '原会话标题', 'falls back to existingTitle when delta omits sessionTitle');

    const mergedNew = outlineCore.mergeIncrementalRefineOutput(plan, {
      sessionTitle: '新标题',
      topics: [{ title: '验收阶段', phase: 'verify', children: [{ title: '运行测试', sourceTurns: [3], status: 'DONE' }] }],
      flow: null
    }, incSession.title);
    assert.equal(mergedNew.topics.length, 2, 'non-matching topic title appends a new root');
    assert.equal(mergedNew.flow.edges.length, 1, 'preserves prior flow even when delta omits flow');
    assert.throws(() => outlineCore.mergeIncrementalRefineOutput(plan, { topics: [] }, 'T'), /empty topics/, 'rejects empty incremental delta');

    const notInc = refineCore.extractIncrementalRefinePlan({ ...incSession, hasUnrefinedTurns: false }, allInputs);
    assert.equal(notInc.isIncremental, false, 'skips incremental mode when no unrefined turns');

    // Schema parity check for forceFull option across Codex & WorkBuddy MCP servers via shared lib/mcp-app-server.mjs
    for (const rel of ['codex/mcp-server.mjs', 'workbuddy/mcp-server.mjs']) {
      const s = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      assert(s.includes('../lib/mcp-app-server.mjs'), `${rel} delegates to shared lib/mcp-app-server.mjs`);
      const mod = await importRel(rel);
      assert(
        Boolean(mod.TOOLS.find((t) => t.name === 'outline_panel_action').inputSchema.properties.forceFull),
        `${rel} exposes forceFull option for incremental/full Refine`
      );
    }
  }

  // 16 & 22. DSH client.js Thought-Chain Board parity, fullscreen auto-open & zero external URLs
  {
    assert(clientCode.includes('BOARD_LAYOUT_HELPERS'), 'DSH client.js defines BOARD_LAYOUT_HELPERS');
    assert(clientCode.includes('function ThoughtBoard('), 'DSH client.js mounts ThoughtBoard component');
    assert(clientCode.includes('autoOpenedFullscreenSessions'), 'DSH client.js auto-opens sidebar in Board view on fullscreen');
    assert(clientCode.includes('dsh-ol-refinebar'), 'DSH client.js renders streaming Refine progress bar');
    assert(clientCode.includes('isSheetOpen ? ICON_CHEVRON_UP() : CHEVRON_DOWN()'), 'DSH ThoughtBoard invokes chevron icon functions');
    assert(!clientCode.includes('📄'), 'DSH ThoughtBoard uses monochrome ICON_FILE instead of emoji');
    assert(!/https?:\/\//.test(clientCode.replaceAll('xmlns="http://www.w3.org/2000/svg"', '')), 'DSH client.js contains zero external http/https URLs');
    assert(clientCode.includes('dsh-ol-board-outcome') && clientCode.includes('dsh-ol-board-fpill') && clientCode.includes('dsh-ol-board-bcluster'), 'DSH client.js renders outcome card, fold pills, and branch clusters');
    assert(clientCode.includes('dsh-ol-board-locrow') && clientCode.includes('dsh-ol-board-stagerail') && clientCode.includes('zoom-overview') && clientCode.includes('dsh-ol-board-otag'), 'DSH client.js renders Heptabase nav, locate row, stage rail, semantic zoom, and pathless outcome tags');
    assert(clientCode.includes('BOARD_LAYOUT_HELPERS.clampCamera') && clientCode.includes('BOARD_LAYOUT_HELPERS.focusRect') && clientCode.includes('BOARD_LAYOUT_HELPERS.getZoomTier'), 'DSH client.js uses clampCamera, focusRect, and getZoomTier');
    assert(clientCode.includes('collapsedBlockIds') && clientCode.includes('toggleCollapseOthers'), 'DSH client.js supports Heptabase collapsible Sections and focus-active toggle');
    assert(clientCode.includes("const cueText = !c.isCompact && !c.isMiniBranch && !(firstDc && c.whyIsAutoDecision) ? (c.why || '') : '';"), 'DSH client.js hides raw reasoningPreview and auto-decision duplicate why on card face');
    assert(clientCode.includes('forceFull'), 'DSH client.js supports Shift+Click forceFull refine');
    assert(clientCode.includes('.dsh-ol-board-fpill, .dsh-ol-board-bcluster, .dsh-ol-board-ochip'), 'DSH client.js preserves selection when clicking pills/clusters/chips');
    assert(clientCode.includes('sidRef.current !== reqSessionId'), 'DSH client.js guards stale refine completion on session switch');
    assert(clientCode.includes('activeEl.isContentEditable'), 'DSH client.js guards contentEditable elements from global shortcuts');
    assert(clientCode.includes('dsh-ol-langbtn') && clientCode.includes('detectContentLocale') && clientCode.includes('resolveUiLocale'), 'DSH client.js ships smart auto-locale + compact language toggle');
    assert(clientCode.includes('ev.target !== ev.currentTarget'), 'DSH ThoughtBoard card onKeyDown guards child controls');
    assert(!clientCode.includes('aria-label": \'View mode\'') && !clientCode.includes("'aria-label': 'View mode'") && !clientCode.includes("'aria-label': 'Copy Markdown'"), 'DSH client.js localizes View mode and Copy Markdown aria-labels');
    assert(clientCode.includes('selCard.why') && clientCode.includes(': selCard.reasoningPreview'), 'DSH ThoughtBoard inspector suppresses raw reasoningPreview when curated why exists');
    assert.equal(locEn.rulerName, 'Attention Ruler', 'locale/en.json uses pure English Attention Ruler');
    assert.equal(clientExports.COPY_STRINGS.en.rulerName, 'Attention Ruler', 'client.js COPY_STRINGS.en uses pure English Attention Ruler');
    assert(!/setViewMode\(\(cur\)\s*=>\s*\{[\s\S]*?setBoardFitTrigger/.test(clientCode), 'DSH client.js keeps B shortcut toggle pure outside setViewMode updater');
    assert(clientCode.includes("ev.key !== 'Enter' && ev.key !== ' '"), 'DSH ThoughtBoard cards support Enter/Space keyboard selection');
    assert(/setRefineStartedAt\(0\);[\s\S]{0,220}setToast\(''\);\s*setToastAction\(null\);/.test(clientCode), 'DSH client.js clears toast and toastAction on sessionId switch');
    const dshBl = clientExports.BOARD_LAYOUT_HELPERS;
    assert(dshBl && typeof dshBl.computeBoardLayout === 'function', 'client.js exports BOARD_LAYOUT_HELPERS');
    assert.equal(dshBl.isPointOnBoardContent(sampleLay, crd0.x + 10, crd0.y + 10), true, 'DSH BOARD_LAYOUT_HELPERS isPointOnBoardContent matches');
    assert.equal(dshBl.isPointOnBoardContent(sampleLay, blk0.x - 12, blk0.y + 10), false, 'DSH BOARD_LAYOUT_HELPERS outside hit-test matches');
    assert.equal(dshBl.isHostFullscreenLike({ outerWidth: 1512, outerHeight: 982, screenAvailWidth: 1512, screenAvailHeight: 982 }), true, 'DSH isHostFullscreenLike fullscreen matches');
    assert.equal(dshBl.isHostFullscreenLike({ outerWidth: 756, outerHeight: 982, screenAvailWidth: 1512, screenAvailHeight: 982 }), false, 'DSH isHostFullscreenLike split-screen matches');
    assert.equal(dshBl.boardToMermaid(refinedVm), boardLayout.boardToMermaid(refinedVm), 'DSH boardToMermaid matches lib/browser/board-layout.mjs');
    assert.equal(dshBl.boardToMermaid(refinedVm, 'en'), boardLayout.boardToMermaid(refinedVm, 'en'), 'DSH boardToMermaid en matches lib/browser/board-layout.mjs');
    const emptyBlkVm = { blocks: [{ id: 'be', title: '', fallbackStageIndex: 2, phase: 'build', stepIds: ['ce'] }], cards: [{ id: 'ce', turn: 1, title: 'Step', isBranch: false, touchedFiles: [], openItems: [] }], edges: [], pivots: [], outcome: null };
    assert(dshBl.boardToMermaid(emptyBlkVm, 'en').includes('Stage 2') && dshBl.blockToHandoffMarkdown(emptyBlkVm, 'be', 'zh').includes('阶段 2'), 'DSH BOARD_LAYOUT_HELPERS handles empty blk.title via fallbackStageIndex');
    const dshW2Nodes = [
      { id: 'r1', parentId: null, isTopicGroup: true, title: '评测与收敛', phase: 'verify', turn: 0 },
      { id: 't1', parentId: 'r1', title: '提出方案', status: 'DONE', effectiveStatus: 'DONE', turn: 1, stepKind: 'hypothesis', sourceTurns: [1] },
      { id: 't2', parentId: 'r1', title: '改动 A', status: 'DONE', effectiveStatus: 'DONE', turn: 2, stepKind: 'action', touchedFiles: ['a.mjs'], sourceTurns: [2] },
      { id: 't3', parentId: 'r1', title: '改动 B', status: 'DONE', effectiveStatus: 'DONE', turn: 3, stepKind: 'action', touchedFiles: ['b.mjs'], sourceTurns: [3] },
      { id: 't4', parentId: 'r1', title: '定论', status: 'DONE', effectiveStatus: 'DONE', turn: 4, stepKind: 'pivot', why: '避竞态', conclusion: 'PR #42 完成', touchedFiles: ['a.mjs'], verifiedByCommand: true, sourceTurns: [4] },
      { id: 'b1', parentId: 't4', kind: 'subagent', title: 'Eval Runner', status: 'DONE', effectiveStatus: 'DONE', turn: 0 }
    ];
    const dshW2Vm = boardCore.deriveBoardViewModel(dshW2Nodes, { summary: 'S', edges: [{ fromTurn: 1, toTurn: 4, type: 'pivots_to', label: '竞态' }], pivots: [] }, { refined: true });
    const coreSpine = boardLayout.computeBoardLayout(dshW2Vm, { mode: 'vertical', viewportW: 360, detailMode: 'spine', includeOutcome: true });
    const dshSpine = dshBl.computeBoardLayout(dshW2Vm, { mode: 'vertical', viewportW: 360, detailMode: 'spine', includeOutcome: true });
    assert.equal(dshSpine.foldPills.length, coreSpine.foldPills.length, 'DSH spine layout foldPills parity');
    assert.equal(dshSpine.branchClusters.length, coreSpine.branchClusters.length, 'DSH spine layout branchClusters parity');
    assert.equal(dshSpine.outcomeRect && dshSpine.outcomeRect.h, coreSpine.outcomeRect && coreSpine.outcomeRect.h, 'DSH spine layout outcomeRect parity');
    const bid = coreSpine.blocks[0].id;
    assert.equal(dshBl.blockToHandoffMarkdown(dshW2Vm, bid, 'zh'), boardLayout.blockToHandoffMarkdown(dshW2Vm, bid, 'zh'), 'DSH blockToHandoffMarkdown matches lib/browser/board-layout.mjs');
    assert.equal(dshBl.sessionOutcomeToMarkdown(dshW2Vm, '测试会话', 'zh'), boardLayout.sessionOutcomeToMarkdown(dshW2Vm, '测试会话', 'zh'), 'DSH sessionOutcomeToMarkdown matches lib/browser/board-layout.mjs');
  }

  // 24. Sparse Refine, compact schema, leaf-root merge, chunked Map-Reduce & shared refine-runner
  {
    const refineRunner = await importRel('lib/refine-runner.mjs');

    // 24a. Sparse conclusion inheritance for routine non-question child nodes
    const sparseTranscript = [
      { id: 'u1', turn: 1, title: '编辑 A', conclusion: '已调整 helper A 并通过语法检查', status: 'DONE' },
      { id: 'u2', turn: 2, title: '运行中步骤', conclusion: '不应覆盖 DOING', status: 'DOING' }
    ];
    const sparseSession = { conversationId: 'sp1', title: '', nodes: [...sparseTranscript], nextSeq: 3, refined: false };
    const sparseNodes = outlineCore.buildNodesFromTopics([
      {
        title: '常规改动',
        children: [
          { title: '修改 helper A', sourceTurns: [1], status: 'DONE', stepKind: 'action' },
          { title: '推进第二步', sourceTurns: [2], status: 'DOING', stepKind: 'action' }
        ]
      }
    ]);
    outlineCore.applyGeneratedOutline(sparseSession, sparseNodes, true, { transcriptTurns: sparseTranscript });
    const inheritedRoutine = sparseSession.nodes.find((n) => Array.isArray(n.sourceTurns) && n.sourceTurns.includes(1));
    const doingRoutine = sparseSession.nodes.find((n) => Array.isArray(n.sourceTurns) && n.sourceTurns.includes(2));
    assert.equal(inheritedRoutine.conclusion, '已调整 helper A 并通过语法检查', 'Routine child inherits conclusion when LLM omits it');
    assert.equal(doingRoutine.conclusion || '', '', 'DOING child does not inherit stale conclusion');
    const rootHeader = sparseSession.nodes.find((n) => n.isTopicGroup);
    assert.equal(rootHeader.conclusion || '', '', 'Topic group header stays free of inherited conclusion');

    // 24b. Leaf-root incremental merge wraps original turn into first child
    const leafPlan = {
      isIncremental: true,
      maxRefinedTurn: 1,
      frozenTopics: [{ title: '初始排查', sourceTurns: [1], status: 'DONE', question: '', conclusion: '定位到竞态', openItems: [], phase: 'explore', blockSummary: '排查', children: [] }],
      existingFlowTurns: null
    };
    const mergedLeaf = outlineCore.mergeIncrementalRefineOutput(leafPlan, {
      sessionTitle: '竞态修复',
      topics: [{ title: '初始排查', phase: 'explore', children: [{ title: '验证修复', sourceTurns: [2], status: 'DONE' }] }],
      flow: null
    }, '');
    assert.equal(mergedLeaf.topics.length, 1);
    assert.deepEqual(mergedLeaf.topics[0].sourceTurns, [], 'Promoted leaf root clears sourceTurns');
    assert.equal(mergedLeaf.topics[0].status, '', 'Promoted leaf root clears status');
    assert.equal(mergedLeaf.topics[0].conclusion, '', 'Promoted leaf root clears conclusion');
    assert.equal(mergedLeaf.topics[0].children.length, 2, 'Promoted leaf turn preserved as child[0] alongside new child');
    assert.deepEqual(mergedLeaf.topics[0].children[0].sourceTurns, [1], 'Original leaf turn preserved');

    // 24c. Compact schema instructions, no duplicate system prompt in incremental userBody & slim routine input
    const fullInstr = refineCore.buildRefineSystemInstructions({ compactSchema: false });
    const compactInstr = refineCore.buildRefineSystemInstructions({ compactSchema: true });
    assert(compactInstr.includes('COMPACT JSON') && compactInstr.includes('SPARSE CONCLUSION') && compactInstr.includes('status:"DONE"'), 'compact instructions enable compact+sparse output while preserving status:DONE');
    assert(!fullInstr.includes('COMPACT JSON') && fullInstr.includes('SPARSE CONCLUSION'), 'strict schema instructions keep all keys while enabling sparse conclusion');
    const incUserBody = refineCore.buildIncrementalRefineUserBody({ maxRefinedTurn: 3, existingSummary: [], tailTurnsJson: '[{"turn":4}]' });
    assert(!incUserBody.includes('HIGH PRIORITY FOR USER QUESTIONS'), 'incremental user body excludes duplicate system instructions');
    const slimArr = JSON.parse(refineCore.serializeSessionForRefine([
      { id: 'r', turn: 1, title: 'Routine', userPreview: 'u'.repeat(300), conclusion: 'c'.repeat(260), status: 'DONE' },
      { id: 'q', turn: 2, title: 'Why?', question: '为什么这么设计？', userPreview: 'q'.repeat(300), conclusion: 'a'.repeat(260), status: 'DONE' }
    ]));
    assert.equal(slimArr[0].user.length, 160, 'Routine turn userPreview slimmed to 160');
    assert.equal(slimArr[0].conclusion.length, 140, 'Routine turn conclusion slimmed to 140');
    assert.equal(slimArr[1].user.length, 300, 'Question turn keeps full userPreview budget');
    assert.equal(slimArr[1].conclusion.length, 260, 'Question turn keeps full conclusion budget');
    const compactParsed = refineCore.parseRefinedPayloadJson('{"sessionTitle":"T","topics":[{"title":"A","children":[{"title":"B","sourceTurns":[1]}]}]}');
    assert.equal(compactParsed.topics[0].children[0].title, 'B', 'Compact JSON omitting empty fields parses cleanly');

    // 24d. Parallel chunk split & merge
    assert.equal(refineCore.splitTurnsForParallelRefine(Array.from({ length: 12 }, (_, i) => ({ id: `m${i}`, turn: i + 1, title: `t${i}` }))), null, 'Short sessions stay single-pass');
    const longNodes = Array.from({ length: 22 }, (_, i) => ({
      id: `l${i}`, turn: i + 1, title: `Step ${i + 1}`, conclusion: `Done ${i + 1}`, status: 'DONE',
      createdAt: 1000000 + i * 60000 + (i >= 10 ? 3600000 : 0)
    }));
    const split = refineCore.splitTurnsForParallelRefine(longNodes);
    assert(split && split.chunks.length >= 2 && split.chunks.length <= 3, 'Splits 22-turn session into 2-3 chunks');
    assert.equal(split.chunks[0].turnStart, 1);
    assert.equal(split.chunks[split.chunks.length - 1].turnEnd, 22);
    const mergedChunks = outlineCore.mergeChunkedRefineOutputs([
      { sessionTitle: '长会话', topics: [{ title: '阶段一', phase: 'build', children: [{ title: 'A', sourceTurns: [1] }] }], flow: { summary: '建骨架', edges: [{ fromTurn: 1, toTurn: 2, type: 'resolves', label: 'ok' }], pivots: [] } },
      { sessionTitle: '', topics: [{ title: '阶段一', phase: 'build', children: [{ title: 'B', sourceTurns: [11] }] }, { title: '阶段二', phase: 'verify', children: [{ title: 'C', sourceTurns: [20] }] }], flow: { summary: '验收', edges: [{ fromTurn: 11, toTurn: 20, type: 'resolves', label: 'pass' }], pivots: [{ turn: 20, from: 'x', to: 'y', reason: 'z' }] } }
    ]);
    assert.equal(mergedChunks.topics.length, 2, 'Adjacent matching root across chunk boundary merged');
    assert.equal(mergedChunks.topics[0].children.length, 2, 'Both chunk children preserved under merged root');
    assert.equal(mergedChunks.flow.edges.length, 2, 'Chunk flow edges combined');
    assert.throws(() => outlineCore.mergeChunkedRefineOutputs([{ topics: [] }]), /empty topics/, 'Chunk merge fails closed on empty');

    // 24e. Shared createRefineOrchestrator + NDJSON splitter + detachChildProcess
    const lines = [];
    const splitter = refineRunner.createNdjsonLineSplitter((l) => lines.push(l));
    splitter.feed('{"a":1}\n{"b":');
    splitter.feed('2}\n{"c":3}');
    assert.deepEqual(lines, ['{"a":1}', '{"b":2}']);
    splitter.flush();
    assert.deepEqual(lines, ['{"a":1}', '{"b":2}', '{"c":3}']);

    let detached = 0;
    const mockStream = { removeAllListeners() { detached++; }, resume() { detached++; }, unref() { detached++; } };
    refineRunner.detachChildProcess({ stdout: mockStream, stderr: mockStream, unref() { detached++; } });
    assert.equal(detached, 7, 'detachChildProcess cleans listeners, resumes, and unrefs streams & child');

    const orch = refineRunner.createRefineOrchestrator();
    const seenModes = [];
    let observedChunkProgress = null;
    const resChunked = await orch.run({
      sessionId: 'orch-long',
      session: { title: '', refined: false, hasUnrefinedTurns: false, nodes: longNodes },
      baseNodes: longNodes,
      compactSchema: true,
      executePrompt: async ({ mode, chunk, hooks }) => {
        seenModes.push(mode);
        const partial = JSON.stringify({ sessionTitle: '并行', topics: [{ title: `段 ${chunk.index + 1}`, children: [{ title: `T${chunk.turnStart}`, sourceTurns: [chunk.turnStart] }] }] });
        hooks.onDelta(partial);
        const snap = orch.getProgress('orch-long');
        if (snap && snap.topicTitles && snap.topicTitles.length > 0 && (!observedChunkProgress || snap.parsedTurnsCount > observedChunkProgress.parsedTurnsCount)) {
          observedChunkProgress = { parsedTurnsCount: snap.parsedTurnsCount, topicTitles: [...snap.topicTitles] };
        }
        return partial;
      }
    });
    assert(seenModes.length >= 2 && seenModes.every((m) => m === 'chunk'), 'Orchestrator fans out long session in parallel chunk mode');
    assert(observedChunkProgress && observedChunkProgress.parsedTurnsCount >= seenModes.length && observedChunkProgress.topicTitles.includes('段 1'), 'syncChunkProgress forwards combined parsedTurnsCount and topicTitles');
    assert.equal(resChunked.topics.length, seenModes.length, 'Orchestrator merges chunk topics');
    assert.equal(orch.isRunning('orch-long'), false, 'Orchestrator clears inFlight after completion');
    assert.equal(orch.getProgress('orch-long'), null, 'Orchestrator clears progress after completion');

    // Regression: hooks.resetProgress clears stale previewPayload/topics while keeping startedAt (PR #31)
    let beforeResetSnap = null;
    let afterResetSnap = null;
    await orch.run({
      sessionId: 'orch-reset',
      session: { title: '', refined: false, nodes: sparseTranscript },
      baseNodes: sparseTranscript,
      executePrompt: async ({ hooks }) => {
        hooks.onDelta(JSON.stringify({ sessionTitle: '旧标题', topics: [{ title: '旧阶段', children: [{ title: '旧步', sourceTurns: [1] }] }] }));
        beforeResetSnap = orch.getProgress('orch-reset');
        hooks.resetProgress();
        afterResetSnap = orch.getProgress('orch-reset');
        return JSON.stringify({ sessionTitle: '新标题', topics: [{ title: '新阶段', children: [{ title: '新步', sourceTurns: [1] }] }] });
      }
    });
    assert(beforeResetSnap && beforeResetSnap.parsedTopicsCount === 1 && beforeResetSnap.previewPayload, 'progress captured before reset');
    assert(afterResetSnap && afterResetSnap.parsedTopicsCount === 0 && afterResetSnap.parsedTurnsCount === 0 && afterResetSnap.previewPayload === null && afterResetSnap.sessionTitle === '' && afterResetSnap.topicTitles.length === 0, 'resetProgress clears stale preview/counts/title');
    assert.equal(afterResetSnap.startedAt, beforeResetSnap.startedAt, 'resetProgress preserves startedAt timer');

    // 24f. AGY warm worker pool (zero-token standby, strict isolation, reuse, drain, LRU, dispose, error cleanup)
    const { EventEmitter } = await import('node:events');
    const { createAgyWorkerPool } = await importRel('agy/agy-worker-pool.mjs');
    const spawned = [];
    const mockSpawn = (cmd, args) => {
      const proc = new EventEmitter();
      proc.stdout = new EventEmitter();
      proc.stderr = new EventEmitter();
      proc.writes = [];
      proc.killed = false;
      proc.unreffed = false;
      proc.stdin = Object.assign(new EventEmitter(), {
        destroyed: false,
        write(data) { proc.writes.push(String(data)); },
        end() { this.destroyed = true; }
      });
      proc.kill = () => { proc.killed = true; proc.emit('close', 0); };
      proc.unref = () => { proc.unreffed = true; };
      proc.emitLine = (obj) => proc.stdout.emit('data', `${JSON.stringify(obj)}\n`);
      proc.cmd = cmd;
      proc.args = args;
      spawned.push(proc);
      return proc;
    };
    const pool = createAgyWorkerPool({
      resolveBin: () => 'agy',
      parseChunk: agyRefMod.parseAgyStreamJsonChunk,
      parsePayload: refineCore.parseRefinedPayloadJson,
      spawnFn: mockSpawn,
      maxBoundWorkers: 2,
      maxTurnsPerWorker: 2,
      idleTtlMs: 0
    });
    const validReply = (title) => JSON.stringify({ sessionTitle: title, topics: [{ title: '阶段', children: [{ title: '步骤', sourceTurns: [1] }] }] });

    assert.equal(pool.prewarmStandby('Gemini Hydrogen (Low)'), true, 'Prewarms standby slot');
    assert.equal(pool.prewarmStandby('Gemini Hydrogen (Low)'), false, 'Skips duplicate prewarm for same model');
    assert.equal(spawned.length, 1);
    assert.equal(spawned[0].writes.length, 0, 'Zero-token standby writes nothing to stdin before Refine');
    assert.equal(pool.getStats().hasStandby, true);

    // Claim standby for convA with early DONE resolve + trailing result drain
    const pA1 = pool.runTurn('convA', 'prompt-A1', 'Gemini Hydrogen (Low)');
    assert.equal(spawned.length, 1, 'convA claims prewarmed standby without spawning');
    assert.equal(pool.getStats().hasStandby, false);
    assert.equal(JSON.parse(spawned[0].writes[0]).event, 'user', 'Writes stream-json user event envelope');
    spawned[0].emitLine({ event: 'init' });
    spawned[0].emitLine({ event: 'step_update', step_update: { step_type: 'agent_response', state: 'DONE', text_delta: validReply('A1') } });
    assert.equal(JSON.parse(await pA1).sessionTitle, 'A1', 'Early-resolves on valid DONE delta');
    spawned[0].emitLine({ event: 'result', result: { status: 'SUCCESS', response: validReply('A1') } });

    // Turn 2 on convA reuses the exact same bound worker
    const pA2 = pool.runTurn('convA', 'prompt-A2', 'Gemini Hydrogen (Low)');
    assert.equal(spawned.length, 1, 'convA Turn 2 reuses bound warm worker');
    spawned[0].emitLine({ event: 'result', result: { status: 'SUCCESS', response: validReply('A2') } });
    assert.equal(JSON.parse(await pA2).sessionTitle, 'A2');
    assert.equal(spawned[0].killed, true, 'Worker recycles after reaching maxTurnsPerWorker=2');
    assert.equal(pool.getStats().boundCount, 0);

    // Strict per-conversation isolation & LRU eviction (maxBoundWorkers=2)
    const p1 = pool.runTurn('c1', 'p1', 'Gemini Hydrogen (Low)');
    const w1 = spawned[1];
    w1.emitLine({ event: 'result', result: { status: 'SUCCESS', response: validReply('C1') } });
    await p1;

    const p2 = pool.runTurn('c2', 'p2', 'Gemini Hydrogen (Low)');
    const w2 = spawned[2];
    assert.notEqual(w2, w1, 'c2 never reuses c1 bound worker');
    w2.emitLine({ event: 'result', result: { status: 'SUCCESS', response: validReply('C2') } });
    await p2;

    const p3 = pool.runTurn('c3', 'p3', 'Gemini Hydrogen (Low)');
    const w3 = spawned[3];
    assert.equal(w1.killed, true, 'LRU evicts oldest bound worker c1 when exceeding maxBoundWorkers');
    assert.deepEqual(pool.getStats().boundIds.sort(), ['c2', 'c3']);
    w3.emitLine({ event: 'result', result: { status: 'SUCCESS', response: validReply('C3') } });
    await p3;

    // disposeWorker targets only the specified conversationId
    assert.equal(pool.disposeWorker('c2'), true);
    assert.equal(w2.killed, true);
    assert.equal(w3.killed, false, 'disposeWorker(c2) leaves c3 untouched');
    assert.equal(pool.disposeWorker('missing'), false);

    // Crashed worker rejects cleanly and is removed from boundWorkers
    const pErr = pool.runTurn('c3', 'p3-err', 'Gemini Hydrogen (Low)');
    assert.doesNotThrow(() => w3.stdin.emit('error', new Error('EPIPE')), 'stdin error listener swallows EPIPE without crashing');
    w3.stderr.emit('data', 'boom');
    w3.emit('close', 1);
    await assert.rejects(() => pErr, /boom/);
    assert.equal(pool.getStats().boundCount, 0, 'Crashed worker removed from boundWorkers');
    pool.disposeAll();

    // Draining worker whose trailing result never arrives is killed & evicted after drainTimeoutMs
    const drainSpawned = [];
    const drainPool = createAgyWorkerPool({
      resolveBin: () => 'agy',
      parseChunk: agyRefMod.parseAgyStreamJsonChunk,
      parsePayload: refineCore.parseRefinedPayloadJson,
      spawnFn: (cmd, args) => {
        const proc = mockSpawn(cmd, args);
        drainSpawned.push(proc);
        return proc;
      },
      drainTimeoutMs: 30,
      idleTtlMs: 0
    });
    const pDrain = drainPool.runTurn('d1', 'pd1', 'Gemini Hydrogen (Low)');
    drainSpawned[0].emitLine({ event: 'step_update', step_update: { step_type: 'agent_response', state: 'DONE', text_delta: validReply('D1') } });
    assert.equal(JSON.parse(await pDrain).sessionTitle, 'D1');
    await new Promise((r) => setTimeout(r, 70));
    assert.equal(drainSpawned[0].killed, true, 'Stalled drain worker killed after drainTimeoutMs');
    assert.equal(drainPool.getStats().boundCount, 0, 'Stalled drain worker evicted from boundWorkers');
    drainPool.disposeAll();

    // Concurrent in-flight rejection
    let release;
    const pendingRun = orch.run({
      sessionId: 'orch-lock',
      session: { title: 'S', refined: false, nodes: sparseTranscript },
      baseNodes: sparseTranscript,
      executePrompt: () => new Promise((r) => { release = () => r('{"sessionTitle":"S","topics":[{"title":"A","children":[{"title":"B","sourceTurns":[1]}]}]}'); })
    });
    await assert.rejects(
      () => orch.run({ sessionId: 'orch-lock', session: { nodes: sparseTranscript }, baseNodes: sparseTranscript, executePrompt: async () => '' }),
      /already running/
    );
    release();
    await pendingRun;
    // 24g. Layered i18n SSOT (lib/browser/i18n-core.mjs) & host assembly verification
    const i18nCore = await importRel('lib/browser/i18n-core.mjs');
    assert.equal(i18nCore.detectContentLocale([{ title: '修复白板滚轮缩放', question: '为什么会抖动？' }], '会话认知目录'), 'zh', 'detectContentLocale detects Chinese even with placeholder title');
    assert.equal(i18nCore.detectContentLocale([{ title: 'Refactor cache invalidation', userPreview: 'Please update the worker pool timeout and add unit tests' }], 'Session Outline'), 'en', 'detectContentLocale detects English');
    assert.equal(i18nCore.detectContentLocale([], 'Whiteboard'), '', 'The plugin label must not switch the content language to English');
    assert.equal(i18nCore.detectContentLocale([{ title: 'src/lib/browser/i18n-core.mjs' }], 'Outline'), '', 'detectContentLocale ignores bare file path');
    assert.equal(i18nCore.resolveUiLocale({ pref: 'en', hostLocale: 'zh', hostExplicit: true, contentLocale: 'zh', systemLocale: 'zh' }), 'en', 'Manual pref beats explicit host & content');
    assert.equal(i18nCore.resolveUiLocale({ pref: 'auto', hostLocale: 'zh', hostExplicit: true, contentLocale: 'en', systemLocale: 'en' }), 'zh', 'Explicit Chinese host beats English content');
    assert.equal(i18nCore.resolveUiLocale({ pref: 'auto', hostLocale: 'en', hostExplicit: false, contentLocale: 'zh', systemLocale: 'en' }), 'zh', 'Chinese conversation content beats implicit en-US system locale');
    assert.equal(i18nCore.resolveUiLocale({ pref: 'auto', hostLocale: 'en', hostExplicit: false, contentLocale: 'en', systemLocale: 'en' }), 'en', 'English conversation renders pure English');
    // 3-step nextLangPref cycle for both auto->zh and auto->en
    assert.equal(i18nCore.nextLangPref('auto', 'zh', 'zh'), 'en');
    assert.equal(i18nCore.nextLangPref('en', 'en', 'zh'), 'zh');
    assert.equal(i18nCore.nextLangPref('zh', 'zh', 'zh'), 'auto');
    assert.equal(i18nCore.nextLangPref('auto', 'en', 'en'), 'zh');
    assert.equal(i18nCore.nextLangPref('zh', 'zh', 'en'), 'en');
    assert.equal(i18nCore.nextLangPref('en', 'en', 'en'), 'auto');

    // boardToMermaid & block fallback stage titles follow lang
    assert(boardLayout.boardToMermaid(null, 'zh').includes('暂无思维链节点'));
    assert(boardLayout.boardToMermaid(null, 'en').includes('No thought-chain nodes yet'));
    const fallbackStageVm = { blocks: [{ id: 'b1', title: '', fallbackStageIndex: 2, phase: 'build', stepIds: ['c1'] }], cards: [{ id: 'c1', turn: 1, title: 'Step 1', isBranch: false, touchedFiles: [], openItems: [] }], edges: [], pivots: [], outcome: null };
    assert(boardLayout.boardToMermaid(fallbackStageVm, 'zh').includes('阶段 2'));
    assert(boardLayout.boardToMermaid(fallbackStageVm, 'en').includes('Stage 2'));
    assert(boardLayout.blockToHandoffMarkdown(fallbackStageVm, 'b1', 'en').includes('Stage 2'));
    assert(boardLayout.blockToHandoffMarkdown(fallbackStageVm, 'b1', 'zh').includes('阶段 2'));

    // HTML assembly inlines __OUTLINE_I18N__ across AGY, Codex, WorkBuddy
    assert(sidecarMod.readIndexHtml().includes('window.__OUTLINE_I18N__'), 'AGY sidecar HTML inlines __OUTLINE_I18N__');
    const codexMcpMod = await importRel('codex/mcp-server.mjs');
    const wbMcpMod = await importRel('workbuddy/mcp-server.mjs');
    assert(codexMcpMod.readAssembledPanelHtml().includes('window.__OUTLINE_I18N__'), 'Codex panel HTML inlines __OUTLINE_I18N__');
    assert(wbMcpMod.readAssembledPanelHtml().includes('window.__OUTLINE_I18N__'), 'WorkBuddy panel HTML inlines __OUTLINE_I18N__');
    // Inspector suppresses raw English reasoningPreview when curated why exists
    assert(boardUiSrc.includes('else if (card.reasoningPreview)'), 'board.js hides raw reasoningPreview when curated why is present');
    // Sidecar index.html no longer hardcodes Chinese labels or static English aria-labels
    const idxHtmlSrc = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/index.html'), 'utf8');
    assert(!idxHtmlSrc.includes('会话认知目录') && !idxHtmlSrc.includes('aria-label="Refresh"') && idxHtmlSrc.includes('id="langToggleBtn"'), 'index.html delegates labels to i18n runtime and mounts langToggleBtn');
  }
  console.log('THOUGHT_CHAIN_BOARD_CORE_VERIFY_PASSED');
}

// ============================================================================
// PART I: PR 2 Extraction Signals, Redaction, Multi-Host Reasoning,
//         Anti-Double-Counting, Branch Findings, Chunk Anchors & Compaction Divider
// ============================================================================
{
  const sig = await importRel('lib/extraction-signals.mjs');
  const coreMod = await importRel('lib/outline-core.mjs');
  const tbMod = await importRel('lib/turn-builder.mjs');
  const refCore = await importRel('lib/refine-core.mjs');
  const boardCore = await importRel('lib/board-core.mjs');
  const boardLayout = await importRel('lib/browser/board-layout.mjs');
  const agyParser = await importRel('lib/parsers/agy-transcript.mjs');
  const codexParser = await importRel('lib/parsers/codex-transcript.mjs');
  const dshParser = await importRel('dsh/dsh-transcript.mjs');
  const wbParser = await importRel('lib/parsers/workbuddy-transcript.mjs');

  // 1. High-entropy cipher blob skip + 3-window scored thinking cues (strong > weak, tie favors later)
  const cipher = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
    .repeat(2)
    .slice(0, 96);
  assert.equal(sig.isHighEntropyCipherBlob(cipher), true, 'Detects high-entropy Base64 cipher blob');
  assert.equal(sig.isHighEntropyCipherBlob('We decided to switch to SQLite WAL mode for safety.'), false);
  assert.equal(sig.extractScoredThinkingCues([cipher]), '', 'Skips pure cipher blob');

  const padText = 'routine inspection step '.repeat(40);
  const longThinking = [
    '不过一开始考虑用临时文件方案。',
    padText,
    '最终决定改用共享纯核心模块避免分叉。',
    padText,
    '其实后来又想到需要保留兼容字段。',
    '最终排除双写方案，改为单一事实源。'
  ].join('\n');
  const scoredCue = sig.extractScoredThinkingCues(longThinking, { maxCues: 2, maxChars: 260 });
  assert(scoredCue.includes('最终决定改用共享纯核心模块') || scoredCue.includes('最终排除双写方案'), 'Three-window scoring selects strong pivot/decision cues');
  assert(!scoredCue.includes('不过一开始考虑用临时文件'), 'Strong decision cues outrank weak opening contrast');

  // 2. Failure hint extraction + secret redaction (construct fake secrets dynamically)
  const fakeSk = 'sk-' + 'AbCdEf1234567890';
  const fakeAiza = 'AIza' + 'SyDummyKey1234567890';
  const fakeGhp = 'ghp_' + '1234567890abcdef1234';
  const noisyErr = [
    'running build...',
    `AssertionError: failed with ${fakeSk} and ${fakeAiza} and ${fakeGhp} Bearer mySecretTokenValue token=supersecret123`,
    'Command exited with code 1'
  ].join('\n');
  const hint = sig.extractCommandFailureHint(noisyErr, 90);
  assert(hint.startsWith('AssertionError:'), 'Prefers explicit error class over exit code');
  assert(hint.length <= 90, 'Truncates failureHint to <= 90 chars');
  assert(!hint.includes(fakeSk) && !hint.includes(fakeAiza) && !hint.includes(fakeGhp) && !hint.includes('mySecretTokenValue') && !hint.includes('supersecret123'), 'Redacts all API keys, bearer tokens, and assignments');
  assert.equal(sig.extractCommandFailureHint('all done cleanly\noutput ok'), '', 'Returns empty when no error pattern matches');

  // 3. Polite offer filter vs real choice questions
  assert.equal(sig.isPoliteOfferQuestion('需要我帮你再检查一下其他文件吗？'), true);
  assert.equal(sig.isPoliteOfferQuestion('Would you like me to run the test suite?'), true);
  assert.equal(sig.isPoliteOfferQuestion('该用方案 A 还是方案 B？'), false);
  assert.equal(sig.isPoliteOfferQuestion('Which port should the server bind to?'), false);

  // 4. Log / stack title extraction
  const stackTitle = sig.extractLogOrStackTitle('TypeError: Cannot read properties of undefined (reading foo)\n    at run (/app/index.js:12:3)');
  assert(stackTitle.startsWith('TypeError:'), 'Extracts exception line from stack trace');
  assert.equal(sig.extractLogOrStackTitle('请帮我排查这个登录报错，我贴在下面：\nError: timeout'), '', 'Preserves natural-language first line');

  // 5. B heuristic: skip preface, prefer summary heading, filter polite offer questions
  const bSem = tbMod.extractAssistantSemantics([
    [
      '好的，我先来看一下相关文件。',
      '',
      '这里是一些中间分析步骤，检查了多个模块和依赖。',
      '',
      '## 总结',
      '已修复缓存失效逻辑并补齐回归测试。',
      '',
      '需要我帮你推送到远端吗？'
    ].join('\n')
  ]);
  assert(bSem.conclusion.includes('已修复缓存失效逻辑'), 'Prefers explicit 总结 section over opening preface');
  assert.deepEqual(bSem.openItems, [], 'Filters polite offer question out of openItems');

  // 6. Failure -> pass recovery + failureHint propagation & mega-turn milestones
  const recoveryMsgs = [
    { role: 'user', source: { kind: 'user' }, content: '修一下测试并验证' },
    {
      role: 'assistant',
      content: '## 排查失败原因\n先跑一遍测试。',
      evidence: {
        touchedFiles: ['a.mjs'],
        commands: [{ command: 'npm test', isOk: false, failureHint: 'AssertionError: expected 1 to equal 2' }],
        subagents: [],
        artifacts: [{ kind: 'plan', label: '修复方案', path: '' }]
      }
    },
    {
      role: 'assistant',
      content: '## 修改逻辑\n已更新断言。',
      evidence: { touchedFiles: ['b.mjs'], commands: [], subagents: [], artifacts: [] }
    },
    {
      role: 'assistant',
      content: '## 复验通过\n测试全部通过。',
      evidence: { touchedFiles: ['c.mjs'], commands: [{ command: 'npm test', isOk: true, verified: true }], subagents: [], artifacts: [] }
    }
  ];
  const recNodes = coreMod.buildNodesFromMessages(recoveryMsgs);
  assert.equal(recNodes.length, 1);
  assert.equal(recNodes[0].recoveredFromError, true, 'Detects fail-then-pass recovery');
  assert(recNodes[0].failureHint && recNodes[0].failureHint.includes('AssertionError'), 'Preserves failureHint after recovery');
  assert(Array.isArray(recNodes[0].milestones) && recNodes[0].milestones.length >= 2, 'Extracts 2-4 milestones for mega-turns');

  // 7. Four parsers reasoning extraction + codex-db SQL security check (never reads encrypted_content)
  const codexDbSrc = fs.readFileSync(path.join(ROOT, 'codex/codex-db.mjs'), 'utf8');
  assert(codexDbSrc.includes("json_extract(item_json, '$.summary')") && !codexDbSrc.includes("json_extract(item_json, '$.encrypted_content')"), 'codex-db projects only reasoning.summary');
  const codexItemsRes = codexParser.parseCodexThreadItemsWithSignals([
    { turnId: 'tu1', itemType: 'userMessage', item: { content: 'Fix auth' } },
    { turnId: 'tu1', itemType: 'reasoning', item: { summary: ['Root cause is stale cache; decided to switch to atomic write.'], encrypted_content: cipher } },
    { turnId: 'tu1', itemType: 'commandExecution', item: { command: 'npm test', status: 'failed', exitCode: 1, failureOutput: 'TypeError: bad token=' + 'xyz123456' } },
    { turnId: 'tu1', itemType: 'agentMessage', item: { text: 'Updated cache writer.' } }
  ]);
  const codexAsst = codexItemsRes.messages.find((m) => m.role === 'assistant');
  assert(codexAsst && codexAsst.reasoningPreview.includes('Root cause'), 'Codex parser extracts reasoning summary');
  assert(!codexAsst.reasoningPreview.includes(cipher.slice(0, 16)), 'Codex parser never leaks encrypted_content');
  assert(codexAsst.evidence.commands[0].failureHint.includes('TypeError:') && !codexAsst.evidence.commands[0].failureHint.includes('xyz123456'), 'Codex parser extracts redacted failureHint');

  const dshParsed = dshParser.parseDshMessagesWithSignals([
    { id: 'u1', role: 'user', source: { kind: 'user' }, content: 'Check bug' },
    {
      id: 'a1',
      role: 'assistant',
      content: [
        { type: 'reasoning_content', reasoning_content: 'However, the real root cause is missing await; decided to add await.' },
        { type: 'text', text: 'Fixed missing await.' }
      ]
    }
  ]);
  assert(dshParsed.messages.some((m) => m.reasoningPreview && m.reasoningPreview.includes('root cause')), 'DSH parser extracts reasoning_content');

  const wbParsed = wbParser.parseWorkBuddyTranscriptWithSignals([
    JSON.stringify({ type: 'message', role: 'user', content: '<user_query>Debug test</user_query>' }),
    JSON.stringify({ type: 'thinking', thinking: 'Wait, actually we should switch to atomic rename to avoid race.' }),
    JSON.stringify({ type: 'message', role: 'assistant', content: [{ type: 'text', text: 'Switched to atomic rename.' }] })
  ].join('\n'));
  assert(wbParsed.messages.some((m) => m.reasoningPreview && m.reasoningPreview.includes('switch to atomic rename')), 'WorkBuddy parser extracts thinking cues');

  const agyParsed = agyParser.parseAntigravityTranscriptWithSignals([
    JSON.stringify({ type: 'USER_INPUT', source: 'USER_EXPLICIT', content: 'Run verify' }),
    JSON.stringify({ type: 'PLANNER_RESPONSE', content: 'Running', tool_calls: [{ name: 'run_command', args: { CommandLine: '"npm test"' } }] }),
    JSON.stringify({ type: 'GENERIC', status: 'DONE', content: 'Command exited with code 1\nSyntaxError: Unexpected token' })
  ].join('\n'));
  assert(agyParsed.messages.some((m) => m.evidence && m.evidence.commands[0] && m.evidence.commands[0].failureHint.includes('SyntaxError:')), 'AGY parser attaches failureHint');

  // 8. Anti-double-counting in applyGeneratedOutline + buildOutlineStats
  const dedupSession = {
    title: 'Dedup',
    nodes: [{
      id: 't1',
      turn: 1,
      parentId: null,
      title: 'Mega turn',
      touchedFiles: ['a.mjs'],
      commands: [{ command: 'npm test', isOk: true, verified: true }],
      verifiedByCommand: true,
      recoveredFromError: true,
      failureHint: 'AssertionError: old'
    }]
  };
  const splitTopics = [{
    title: 'Topic A',
    children: [{
      title: 'Parent step',
      sourceTurns: [1],
      status: 'DONE',
      children: [
        { title: 'Sub milestone 1', sourceTurns: [1], status: 'DONE' },
        { title: 'Sub milestone 2', sourceTurns: [1], status: 'DONE' }
      ]
    }]
  }];
  const builtSplit = coreMod.buildNodesFromTopics(splitTopics);
  coreMod.applyGeneratedOutline(dedupSession, builtSplit, true, { transcriptTurns: dedupSession.nodes });
  const l1Node = dedupSession.nodes.find((n) => n.title === 'Parent step');
  const subNodes = dedupSession.nodes.filter((n) => n.title.startsWith('Sub milestone'));
  assert.equal(l1Node.verifiedByCommand, true, 'First node claims verifiedByCommand');
  assert.equal(l1Node.touchedFiles.length, 1, 'First node claims touchedFiles');
  assert.equal(l1Node.recoveredFromError, true, 'First node claims recoveredFromError');
  assert(subNodes.every((sn) => sn.isSubStep === true && !sn.verifiedByCommand && sn.touchedFiles.length === 0), 'Duplicate sourceTurns sub-steps marked isSubStep with zero duplicated evidence');
  const dedupStats = coreMod.buildOutlineStats(dedupSession.nodes);
  assert.equal(dedupStats.totalTurns, 1, 'totalTurns excludes isSubStep nodes');
  assert.equal(dedupStats.verifiedCount, 1, 'verifiedCount excludes isSubStep nodes');

  // 9. Refine schema unchanged + branch findings + chunk priorAnchors + incremental keyNodes + afterCompaction
  assert.deepEqual(
    refCore.REFINE_OUTPUT_JSON_SCHEMA.required,
    ['sessionTitle', 'topics', 'flow'],
    'REFINE_OUTPUT_JSON_SCHEMA root stays strictly compatible'
  );
  const richNodes = Array.from({ length: 20 }, (_, i) => ({
    id: `t${i + 1}`,
    turn: i + 1,
    parentId: null,
    kind: 'turn',
    title: `Step ${i + 1}`,
    question: i === 2 ? 'Why did it fail?' : '',
    conclusion: `Done ${i + 1}`,
    recoveredFromError: i === 3,
    failureHint: i === 3 ? 'Error: boom' : '',
    milestones: i === 4 ? ['Step A', 'Step B'] : undefined,
    createdAt: 100000 + i * 60000
  }));
  richNodes.push({
    id: 'b1',
    turn: 2,
    parentId: 't2',
    kind: 'subagent',
    title: 'Code reviewer',
    status: 'DONE',
    conclusion: 'Found race condition in cache'
  });
  const serJson = JSON.parse(refCore.serializeSessionForRefine(richNodes, 32000, { compactions: [{ afterTurn: 5, index: 1 }] }));
  assert.equal(serJson[1].branches[0].role, 'Code reviewer', 'Branches serialize as { role, status, finding }');
  assert.equal(serJson[1].branches[0].finding, 'Found race condition in cache');
  assert.equal(serJson[3].recoveredFromError, true);
  assert.equal(serJson[3].failureHint, 'Error: boom');
  assert.deepEqual(serJson[4].milestones, ['Step A', 'Step B']);
  assert.equal(serJson[5].afterCompaction, true, 'Marks turn immediately after compaction');

  const chunkPlan = refCore.splitTurnsForParallelRefine(richNodes, { compactions: [{ afterTurn: 10 }] });
  assert(chunkPlan && chunkPlan.chunks.length >= 2);
  assert.equal(chunkPlan.chunks[0].priorAnchors.length, 0, 'Chunk 0 has no priorAnchors');
  assert(chunkPlan.chunks[1].priorAnchors.length >= 2 && JSON.stringify(chunkPlan.chunks[1].priorAnchors).length <= 320, 'Chunk >= 2 has compact priorAnchors');

  const incSession = {
    refined: true,
    hasUnrefinedTurns: true,
    nodes: [
      { id: 'g1', turn: 0, parentId: null, isTopicGroup: true, title: 'Auth' },
      { id: 'c1', turn: 1, parentId: 'g1', title: 'Investigate', sourceTurns: [1], stepKind: 'question' },
      { id: 'c2', turn: 2, parentId: 'g1', title: 'Switch token', sourceTurns: [2], stepKind: 'decision' }
    ]
  };
  const incPlan = refCore.extractIncrementalRefinePlan(incSession, richNodes.slice(0, 4));
  assert.equal(incPlan.isIncremental, true);
  assert(Array.isArray(incPlan.existingSummary[0].keyNodes) && incPlan.existingSummary[0].keyNodes.length >= 2, 'Incremental summary includes keyNodes');

  // 10. Board compaction divider
  const cpVm = boardCore.deriveBoardViewModel(
    [
      { id: 'n1', turn: 1, parentId: null, title: 'Before', conclusion: 'Done' },
      { id: 'n2', turn: 2, parentId: null, title: 'After', conclusion: 'Done' }
    ],
    null,
    { refined: false, compactions: [{ index: 1, afterTurn: 1 }] }
  );
  assert.equal(cpVm.cards[1].afterCompaction, true, 'Board marks card right after compaction');
  const cpLayout = boardLayout.computeBoardLayout(cpVm, { mode: 'vertical', viewportW: 360 });
  assert(Array.isArray(cpLayout.compactionDividers) && cpLayout.compactionDividers.length === 1, 'computeBoardLayout emits compactionDividers');
}

// ---------------------------------------------------------------------------
// Part J: PR 3 — Global thought chain (single-host parallel swimlane board)
// ---------------------------------------------------------------------------
{
  const boardCore = await importRel('lib/board-core.mjs');
  const refCore = await importRel('lib/refine-core.mjs');
  const boardLayout = await importRel('lib/browser/board-layout.mjs');
  {
    const src = fs.readFileSync(path.join(ROOT, 'lib/browser/live-panel.mjs'), 'utf8').replace('export function', 'function').trim();
    const dsh = fs.readFileSync(path.join(ROOT, 'dsh/dsh-client.js'), 'utf8');
    assert(dsh.includes(src.replace(/^(.+)/gm, '    $1')), 'DSH must mirror the zero-import visibility controller');
    const timers = new Map();
    let seq = 0;
    const schedule = (fn) => { timers.set(++seq, fn); return seq; };
    const clear = (id) => timers.delete(id);
    const create = vm.runInNewContext('(' + src + ')', {
      setTimeout: schedule, setInterval: schedule, clearTimeout: clear, clearInterval: clear
    });
    const flush = () => {
      const first = timers.entries().next().value;
      assert(first);
      clear(first[0]);
      return first[1]();
    };
    const log = [];
    let visible = true;
    let finish;
    const panel = create({
      visible: () => visible,
      busy: () => false,
      refine: ({ turn, after }) => {
        log.push(['refine', after, turn]);
        return new Promise((resolve) => { finish = resolve; });
      },
      control: (id, auto, cancel) => log.push([id, auto.turn, cancel])
    });
    const loadBound = vm.runInNewContext('(' + sidecarAppCtrl.slice(
      sidecarAppCtrl.indexOf('function loadBoundOutline('), sidecarAppCtrl.indexOf('async function loadAvailableThreads(')
    ).trim() + ')', {
      state: { conversationId: 'reopened' },
      ingestPayload: (payload, opts) => {
        if (!opts?.fromCache) panel.observe('reopened', payload.liveTurn);
      },
      fetchOutline: () => panel.observe('reopened', { turn: 5, complete: true, pending: true }),
      startLivePoll: () => {}
    });
    loadBound({ nodes: [], liveTurn: { turn: 1, complete: true, pending: true } });
    assert(panel.bound('reopened'));
    assert.equal(timers.size, 0, 'A replayed MCP tool result must not queue turns completed while closed');
    panel.stop();
    const observe = (id, turn, complete = true) => panel.observe(id, { turn, complete, pending: true });
    observe('A', 4);
    observe('A', 5, false);
    assert.equal(timers.size, 0);
    observe('A', 5);
    observe('A', 5);
    assert.equal(timers.size, 1);
    visible = false;
    await flush();
    assert.deepEqual(log, [], 'Hidden during debounce must not spend tokens');
    visible = true;
    observe('A', 6);
    observe('A', 7, false);
    observe('A', 7);
    const late = flush();
    observe('A', 7);
    observe('B', 2);
    finish();
    await late;
    assert.deepEqual(log, [['refine', 6, 7], ['A', 7, true]]);
    assert.equal(timers.size, 0);
    observe('B', 3);
    const success = flush();
    finish();
    await success;
    observe('B', 3);
    panel.stop();
    observe('B', 3);
    assert.equal(timers.size, 0, 'No replay when reopening a completed turn');
    assert.deepEqual(log.at(-1), ['refine', 2, 3]);
    // Superseded-turn race: starting turn 4 while turn 3 auto-refine is in flight cancels 3 and restores after=2.
    log.length = 0;
    observe('B', 4, false);
    observe('B', 4, true);
    const run3 = flush();
    assert.deepEqual(log, [['refine', 3, 4]]);
    observe('B', 5, false);
    assert.deepEqual(log, [['refine', 3, 4], ['B', 4, true]]);
    finish();
    await run3;
    observe('B', 5, true);
    const run5 = flush();
    finish();
    await run5;
    assert.deepEqual(log.at(-1), ['refine', 3, 5], 'Superseded run restores after so turn 4+5 refine together');
    assert.equal((await importRel('lib/outline-core.mjs')).buildNodesFromMessages([{ role: 'user', source: { kind: 'user' }, content: '/outline global' }]).length, 0);
  }
  const gCore = await importRel('lib/global-board-core.mjs');
  const gDisc = await importRel('lib/global-discovery.mjs');

  // 1. GLOBAL_EDGE_TYPES strictly isolated from single-session EDGE_TYPES & REFINE_OUTPUT_JSON_SCHEMA
  for (const et of gCore.GLOBAL_EDGE_TYPES) {
    assert(!boardCore.EDGE_TYPES.includes(et), `GLOBAL_EDGE_TYPE ${et} must not leak into single-session EDGE_TYPES`);
  }
  const refSchemaStr = JSON.stringify(refCore.REFINE_OUTPUT_JSON_SCHEMA || {});
  assert(!refSchemaStr.includes('parallel_explore') && !refSchemaStr.includes('ref_handoff'), 'REFINE_OUTPUT_JSON_SCHEMA must stay untouched by global edge types');

  // 2. Git worktree root resolution & POSIX repo-relative normalization
  const wtRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ol-wt-test-'));
  try {
    const mainRepo = path.join(wtRoot, 'main-repo');
    const gitCommon = path.join(mainRepo, '.git');
    const wtMeta = path.join(gitCommon, 'worktrees', 'feat-a');
    const wtDir = path.join(wtRoot, 'feat-a-wt');
    fs.mkdirSync(wtMeta, { recursive: true });
    fs.mkdirSync(wtDir, { recursive: true });
    fs.writeFileSync(path.join(wtDir, '.git'), `gitdir: ${wtMeta}\n`, 'utf8');
    fs.writeFileSync(path.join(wtMeta, 'commondir'), '../..\n', 'utf8');
    assert.equal(
      gDisc.resolveGitRepoRoot(wtDir),
      mainRepo.replace(/\\/g, '/'),
      'Worktree resolves to main repository root'
    );
    assert.equal(
      gDisc.normalizeRepoRelPath(path.join(wtDir, 'lib', 'a.mjs'), wtDir, mainRepo),
      'lib/a.mjs',
      'normalizeRepoRelPath returns POSIX repo-relative path'
    );
  } finally {
    fs.rmSync(wtRoot, { recursive: true, force: true });
  }

  // 3. Discovery statSig caching, budget cap & partialSync
  const nowMs = Date.now();
  let syncCalls = 0;
  const manyIds = Array.from({ length: 10 }, (_, i) => `conv-b-${i}`);
  const discoverBudget = gDisc.createGlobalSessionDiscovery({
    listCandidates: () => manyIds.map((id) => ({ id, mtimeMs: nowMs, sig: `${id}:1` })),
    readSessionSummary: (cand) => ({ id: cand.id, title: `S ${cand.id}`, workspace: '/tmp/ws', repoRoot: '/tmp/ws', updatedAt: nowMs, nodes: [{ id: 'n1', turn: 1, title: 'T' }] }),
    syncCandidate: (cand) => { syncCalls += 1; return { id: cand.id, title: `S ${cand.id}`, workspace: '/tmp/ws', updatedAt: nowMs, nodes: [{ id: 'n1', turn: 1, title: 'T' }] }; },
    maxSyncPerPoll: 3,
    budgetMs: 5000
  });
  const d1 = discoverBudget();
  assert.equal(d1.partialSync, true, 'Exceeding maxSyncPerPoll sets partialSync: true');
  assert.equal(syncCalls, 3, 'Respects maxSyncPerPoll hard cap');
  const d2 = discoverBudget();
  assert.equal(syncCalls, 6, 'Reuses cached summaries for unchanged sigs and advances remaining candidates');
  assert.equal(d2.partialSync, true, 'Still partial while remaining candidates wait');

  // 4. AGY discovery filters out swarm child workers
  const agyTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ol-agy-glob-'));
  try {
    const storeD = path.join(agyTmp, 'store');
    const brainD = path.join(agyTmp, 'brain');
    fs.mkdirSync(path.join(storeD, 'sessions'), { recursive: true });
    for (const id of ['parent-1', 'worker-1']) {
      fs.mkdirSync(path.join(brainD, id, '.system_generated', 'logs'), { recursive: true });
      fs.writeFileSync(path.join(brainD, id, '.system_generated', 'logs', 'transcript.jsonl'), '{"type":"USER_INPUT","content":"hi"}\n', 'utf8');
    }
    const agyRes = gDisc.discoverAgyGlobalSessions({
      storeDir: storeD,
      brainDir: brainD,
      loadSession: (id) => ({ conversationId: id, title: id, workspace: '/tmp/ws', updatedAt: nowMs, nodes: [{ id: 'n1', turn: 1, title: 'Work' }] }),
      syncSession: (id) => ({ conversationId: id, title: id, workspace: '/tmp/ws', updatedAt: nowMs, nodes: [{ id: 'n1', turn: 1, title: 'Work' }] }),
      readSwarmParent: (id) => (id === 'worker-1' ? { parentConversationId: 'parent-1' } : null)
    });
    assert(agyRes.sessions.some((s) => s.id === 'parent-1'), 'Keeps top-level AGY session');
    assert(!agyRes.sessions.some((s) => s.id === 'worker-1'), 'Filters out swarm worker child session');
  } finally {
    fs.rmSync(agyTmp, { recursive: true, force: true });
  }

  // 5. Global ViewModel 4-bucket sort, hard-evidence edges, filtering & zero-overlap layout
  const sessionsFixture = [
    {
      id: 'sess-settled',
      title: 'Settled Work',
      repoRoot: '/repo/alpha',
      updatedAt: nowMs - 4 * 3600 * 1000,
      turnCount: 3,
      nodes: [
        { id: 's1', turn: 1, title: 'Init', status: 'DONE', touchedFiles: ['lib/old.mjs'] },
        { id: 's2', turn: 2, title: 'Ship PR #42', status: 'DONE', conclusion: 'Merged PR #42', touchedFiles: ['lib/old.mjs'] }
      ]
    },
    {
      id: 'sess-attn',
      title: 'Broken Auth',
      repoRoot: '/repo/alpha',
      updatedAt: nowMs - 5 * 60 * 1000,
      turnCount: 4,
      nodes: [
        { id: 'a1', turn: 1, title: 'Goal', status: 'DONE', conclusion: 'Fix auth' },
        { id: 'a2', turn: 2, title: 'Edit core', status: 'ERRORED', touchedFiles: ['lib/shared.mjs'], openItems: ['Fix race'] }
      ]
    },
    {
      id: 'sess-active',
      title: 'Active Refactor',
      repoRoot: '/repo/alpha',
      updatedAt: nowMs - 2 * 60 * 1000,
      turnCount: 2,
      nodes: [
        { id: 'b1', turn: 1, title: 'Refactor', status: 'DOING', touchedFiles: ['lib/shared.mjs'], userPreview: 'Follow up PR #42' }
      ]
    },
    {
      id: 'sess-other-ws',
      title: 'Other Repo',
      repoRoot: '/repo/beta',
      updatedAt: nowMs - 10 * 60 * 1000,
      turnCount: 1,
      nodes: [{ id: 'o1', turn: 1, title: 'Beta task', status: 'DONE' }]
    },
    {
      id: 'sess-child',
      title: 'Hidden Child',
      parentSessionId: 'sess-active',
      repoRoot: '/repo/alpha',
      updatedAt: nowMs - 1 * 60 * 1000,
      turnCount: 1,
      nodes: [{ id: 'c1', turn: 1, title: 'Child step', status: 'DONE' }]
    }
  ];
  const gVm = gCore.buildGlobalBoardViewModel(sessionsFixture, {
    currentSessionId: 'sess-active',
    currentWorkspaceRoot: '/repo/alpha',
    scope: 'workspace',
    timeWindow: 'today',
    filter: 'all',
    nowMs
  });
  assert.equal(gVm.boardKind, 'global');
  assert.equal(gVm.blocks.length, 3, 'Workspace scope excludes other repo and deduplicates child session');
  assert.equal(gVm.blocks[0].sourceSessionId, 'sess-settled', 'chronological sort places earliest session first');
  assert.equal(gVm.blocks[1].sourceSessionId, 'sess-attn', 'chronological sort places middle session second');
  assert.equal(gVm.blocks[2].sourceSessionId, 'sess-active', 'chronological sort places latest session last');
  assert.equal(gVm.activeBlockId, 'gblk:sess-active', 'activeBlockId targets current/latest session');
  assert(!gVm.edges.some((e) => e.type === 'file_conflict' || e.type === 'file_handoff'), 'Canvas omits file conflict and file handoff edges');
  assert(gVm.evidenceLinks.some((l) => l.type === 'shared_files' && l.evidence === 'shared.mjs'), 'Background evidenceLinks keeps same-repo shared_files');
  assert(gVm.edges.some((e) => e.type === 'ref_handoff' && e.label === 'PR #42'), 'Detects PR #42 ref handoff');
  {
    const make = (id, repoRoot) => ({
      id, repoRoot, title: id, updatedAt: nowMs,
      nodes: Array.from({ length: 9 }, (_, i) => ({
        id: 'step' + i, turn: i + 1, title: i === 0 ? 'Choose transport' : 'Test',
        stepKind: i === 1 ? 'pivot' : 'action', why: i === 1 ? 'No event delivery' : '',
        openItems: i === 8 ? ['Validate reconnect'] : [], verifiedByCommand: i > 2,
        conclusion: i === 8 ? 'PR #42' : ''
      }))
    });
    const links = (a, b) => gCore.buildGlobalBoardViewModel([make('alpha', a), make('beta', b)], { scope: 'all', nowMs });
    for (const [a, b] of [['/repo/a', '/repo/b'], ['', ''], ['/repo/a', '']]) {
      assert(!links(a, b).edges.some((e) => e.type === 'ref_handoff'), 'A bare PR number needs the same known repo');
    }
    const same = links('C:\\repo\\a\\', 'C:/repo/a');
    assert(same.edges.some((e) => e.type === 'ref_handoff'));
    assert(gCore.globalBoardToMarkdown(same).includes('No event delivery'));
    // Test 6-input buildGlobalSynthesisInput including flowPivots, reasoningPreview & Layer 2 evidenceLinks
    const richSessions = [
      {
        id: 'alpha', repoRoot: '/repo/a', title: 'https://x.com/noisy-url', updatedAt: nowMs - 5000,
        flowSummary: 'Evaluate transport layers for sidebar sync',
        flowPivots: [{ nodeId: 'step1', from: 'Long polling', to: 'SSE stream', reason: 'Lower latency' }],
        nodes: [
          { id: 'step0', turn: 1, title: 'Choose transport', question: 'Polling or SSE?', conclusion: 'PR #42', touchedFiles: ['dsh-host.mjs'] },
          { id: 'step1', turn: 2, title: 'Drop polling', stepKind: 'pivot', why: 'No event delivery', reasoningPreview: 'Rejected polling due to 3s delay', openItems: ['Validate reconnect'], touchedFiles: ['dsh-host.mjs'] }
        ]
      },
      {
        id: 'beta', repoRoot: '/repo/a', title: 'Follow-up SSE hardening', updatedAt: nowMs,
        nodes: [
          { id: 'b0', turn: 1, title: 'Harden SSE', conclusion: 'Done PR #42', verifiedByCommand: true, touchedFiles: ['dsh-host.mjs'] }
        ]
      }
    ];
    const richVm = gCore.buildGlobalBoardViewModel(richSessions, { scope: 'all', nowMs });
    assert(richVm.pivots.some((p) => p.from === 'Long polling' && p.to === 'SSE stream'), 'Zero-LLM baseline surfaces flowPivots');
    const synInput = gCore.buildGlobalSynthesisInput(richVm);
    assert.equal(synInput.sessions.length, 2);
    assert(synInput.sessions[0].hypothesesAndRejected.some((s) => s.includes('Long polling')));
    assert(synInput.sessions[0].hypothesesAndRejected.some((s) => s.includes('Rejected polling')));
    assert(synInput.sessions[0].pivots.some((p) => p[0] === 'Long polling' && p[2] === 'Lower latency'));
    assert(synInput.evidenceLinks.some((l) => l.type === 'shared_files' || l.type === 'ref_handoff'), 'Layer 2 hard-evidence links fed into Layer 3');

    const { synthesizeGlobalSessionsWithModel, readCachedGlobalSynthesis } = await importRel('agy/agy-refine-llm.mjs');
    const tmpSynDir = fs.mkdtempSync(path.join(os.tmpdir(), 'osb-syn-'));
    try {
      const synthesis = await synthesizeGlobalSessionsWithModel(richVm, {
        storeDir: tmpSynDir,
        scopeKey: richVm.scopeKey,
        execRunner: async (prompt) => {
          const parsedIn = JSON.parse(prompt.split('\n').at(-1));
          assert.equal(parsedIn.sessions[0].goal, 'Evaluate transport layers for sidebar sync');
          assert(parsedIn.sessions[0].questions.includes('Polling or SSE?'));
          assert(parsedIn.evidenceLinks.length >= 1);
          const edge = { type: 'depends_on', fromSessionId: 'beta', toSessionId: 'alpha', label: 'Hardens SSE dsh-host' };
          return JSON.stringify({
            summary: 'Started by comparing polling vs SSE, pivoted to SSE for latency, then hardened reconnect in beta.',
            pivots: [{ sessionId: 'alpha', from: 'Long polling', to: 'SSE stream', reason: 'Lower latency' }],
            sessionTitles: { alpha: 'Transport Selection' },
            edges: [edge, { ...edge, label: '', type: 'parallel_explore' }, { ...edge, fromSessionId: 'third' }]
          });
        }
      });
      assert.equal(synthesis.edges.length, 1);
      assert.equal(synthesis.pivots.length, 1);
      assert.equal(synthesis.sessionTitles.alpha, 'Transport Selection');
      // Scope-isolated persistence (v2 envelope)
      const wsScope = 'workspace:today:/repo/a';
      assert.equal(readCachedGlobalSynthesis(tmpSynDir, wsScope), null, 'Different scopeKey does not leak synthesis');
      const allCached = readCachedGlobalSynthesis(tmpSynDir, richVm.scopeKey);
      assert(allCached && allCached.summary.includes('pivoted to SSE'));
      // Apply synthesis onto ViewModel, verify titles, pivots, summary, stale detection & Markdown
      const linked = gCore.buildGlobalBoardViewModel(richSessions, { scope: 'all', nowMs, synthesis });
      assert(linked.edges.some((e) => e.type === 'depends_on'));
      assert.equal(linked.blocks.find((b) => b.sourceSessionId === 'alpha').title, 'Transport Selection');
      assert.equal(linked.synthesisStale, false);
      const linkedMd = gCore.globalBoardToMarkdown(linked, 'zh');
      assert(linkedMd.includes('## 判断演进') && linkedMd.includes('## 关键转向与被否决方案') && linkedMd.includes('Long polling → SSE stream'));
      const updatedInputs = richSessions.map((s, idx) => (idx === 0 ? { ...s, updatedAt: s.updatedAt + 100 } : s));
      const staleVm = gCore.buildGlobalBoardViewModel(updatedInputs, { scope: 'all', nowMs, synthesis });
      assert.equal(staleVm.isFallback, false, 'Valid scope-matched synthesis stays visible while marked stale');
      assert.equal(staleVm.synthesisStale, true, 'Updated sources mark cached synthesis stale');
      assert(gCore.buildGlobalBoardViewModel(richSessions, { scope: 'workspace', currentWorkspaceRoot: '/repo/a', nowMs, synthesis }).isFallback, 'Wrong scopeKey falls back');
      assert(gCore.buildGlobalBoardViewModel(richSessions.slice(1), { scope: 'all', nowMs, synthesis }).isFallback, 'Missing source session falls back');
    } finally {
      fs.rmSync(tmpSynDir, { recursive: true, force: true });
    }
    // Filter out internal Refine & Global Synthesis helper prompts
    assert.equal(gDisc.isInternalSyntheticSession({ title: 'Organize conversation turns into a 3-level topic' }), true);
    assert.equal(gDisc.isInternalSyntheticSession({ title: 'Analyze parallel coding sessions from the same host' }), true);
    assert.equal(gDisc.isInternalSyntheticSession({ title: "Synthesize how the user's judgment evolved across parallel" }), true);
    assert.equal(gDisc.isInternalSyntheticSession({ title: 'Normal debugging session' }), false);
    // Global Refine button wiring covers right-pane global and sidebar /board
    const ctrlSrc = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/ui/outline-pane-controller.js'), 'utf8');
    assert(ctrlSrc.includes('canGlobalRefine') && ctrlSrc.includes("if (state.viewMode === 'global') void handleGlobalSynthesize()"), 'Top-bar Refine button dispatches global synthesis');
    const canvasSrc = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/ui/thought-board-canvas.js'), 'utf8');
    assert(
      canvasSrc.includes('const nextOpen = !isOverviewSheetOpen();') && canvasSrc.includes('overviewSheetOpen = nextOpen;'),
      'Auto-expanded global overview sheet closes on first click via single-source isOverviewSheetOpen()'
    );
    const mainSrc = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/main.mjs'), 'utf8');
    const serviceSrc = fs.readFileSync(path.join(ROOT, 'lib/global-board-service.mjs'), 'utf8');
    assert(serviceSrc.includes("q.forceSync === true || q.forceSync === '1' || q.forceSync === 'true'"), 'forceSync parses query-string truthy values strictly');
    const gsSrc = fs.readFileSync(path.join(ROOT, 'lib/global-synthesis.mjs'), 'utf8');
    assert(mainSrc.includes("const rawConvId = data.conversationId || fallbackConvId || '';") && serviceSrc.includes('clearCachedGlobalSynthesis(storeDir, scopeKey)') && gsSrc.includes('writeJsonAtomic(synPath, raw)'), 'clear_synthesis resolves conversationId consistently and writes atomically via global-synthesis.mjs');
  }
  assert.equal(gVm.globalStats.conflictCount, undefined, 'Global stats drops conflictCount');
  const gMd = gCore.globalBoardToMarkdown(gVm, 'zh');
  assert(gMd.includes('全局思维链') && gMd.includes('Broken Auth') && !gMd.includes('冲突'), 'Markdown export uses thought-chain framing without conflict badges');

  // Filter: attention only; legacy conflicts safely falls back to all
  const gAttention = gCore.buildGlobalBoardViewModel(sessionsFixture, {
    currentSessionId: 'sess-active',
    currentWorkspaceRoot: '/repo/alpha',
    scope: 'workspace',
    timeWindow: 'today',
    filter: 'attention',
    nowMs
  });
  assert.equal(gAttention.blocks.length, 1, 'attention filter keeps only attention sessions');
  assert.equal(gAttention.blocks[0].sourceSessionId, 'sess-attn');
  const gLegacyConflicts = gCore.buildGlobalBoardViewModel(sessionsFixture, {
    currentSessionId: 'sess-active',
    currentWorkspaceRoot: '/repo/alpha',
    scope: 'workspace',
    timeWindow: 'today',
    filter: 'conflicts',
    nowMs
  });
  assert.equal(gLegacyConflicts.blocks.length, 3, 'legacy conflicts filter safely falls back to all');

  // Layout reuse produces non-overlapping cards
  const gLay = boardLayout.computeBoardLayout(gVm, { mode: 'spatial', viewportW: 900, detailMode: 'full', includeOutcome: true });
  assert(gLay.blocks.length === 3 && gLay.cards.length >= 4, 'computeBoardLayout renders global board directly');
  for (let i = 0; i < gLay.cards.length; i += 1) {
    for (let j = i + 1; j < gLay.cards.length; j += 1) {
      const a = gLay.cards[i];
      const b = gLay.cards[j];
      const hit = a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
      assert.equal(hit, false, `Global board cards overlap (${a.id} vs ${b.id})`);
    }
  }

  // 6. Host global endpoints & strict ADR-04 single-session rejection intact
  const agyMainMod = await importRel('sidecars/outline_pane/main.mjs');
  const gOutRes = agyMainMod.handleGlobalOutlineGet({ scope: 'all', timeWindow: '7d', filter: 'all', lang: 'zh' });
  assert.equal(gOutRes.status, 200, 'AGY /api/global-outline returns 200 without requiring conversationId');
  assert.equal(gOutRes.body.value.board.boardKind, 'global');
  assert.equal(agyMainMod.handleOutlineGet({}).status, 400, 'AGY single-session /api/outline still rejects missing ID with 400');

  // 7. UI markup invariants (3-tab switcher, global filter bar, zero external URLs)
  const indexHtml = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/index.html'), 'utf8');
  const sidecarBoardJs = sidecarBoard;
  const sidecarAppJs = sidecarApp;
  const dshClientJs = fs.readFileSync(path.join(ROOT, 'dsh/dsh-client.js'), 'utf8');
  assert(indexHtml.includes('id="viewGlobalBtn"') && indexHtml.includes('id="globalFilterBar"'), 'index.html exposes global tab & filter bar');
  assert(sidecarBoardJs.includes('data-board-open-conv') && sidecarBoardJs.includes('parallel_explore'), 'board.js supports cross-session jump and global edge dashes');
  assert(sidecarAppJs.includes('/api/global-outline') && sidecarAppJs.includes('/api/global-action'), 'app.js wires AGY global outline and explicit synthesis');
  assert(dshClientJs.includes('/global-outline') && dshClientJs.includes('dsh-ol-gbar'), 'client.js wires DSH global outline and filter bar');
  assert(!sidecarAppJs.includes('https://') && !sidecarBoardJs.includes('https://'), 'Global UI contains zero external https:// URLs');

  // 8. Live-session regression fixes (v1.8.1)
  // 8a. Cross-repo same filename must NOT emit shared_files evidence or canvas file edges
  const crossRepoVm = gCore.buildGlobalBoardViewModel([
    {
      id: 'cr-alpha-1',
      title: 'Alpha README',
      repoRoot: '/repo/alpha',
      updatedAt: nowMs - 60_000,
      nodes: [{ id: 'n1', turn: 1, status: 'DOING', title: 'Edit alpha docs', touchedFiles: ['README.md'] }]
    },
    {
      id: 'cr-beta-1',
      title: 'Beta README',
      repoRoot: '/repo/beta',
      updatedAt: nowMs - 30_000,
      nodes: [{ id: 'n2', turn: 1, status: 'DOING', title: 'Edit beta docs', touchedFiles: ['README.md'] }]
    },
    {
      id: 'cr-alpha-2',
      title: 'Alpha README #2',
      repoRoot: '/repo/alpha',
      updatedAt: nowMs - 10_000,
      nodes: [{ id: 'n3', turn: 1, status: 'DOING', title: 'Review alpha docs', touchedFiles: ['README.md'] }]
    }
  ], { scope: 'all', timeWindow: 'today', nowMs });
  assert.equal(crossRepoVm.edges.filter((e) => e.type === 'file_conflict' || e.type === 'file_handoff').length, 0, 'Canvas has no file edges');
  const readmeShared = crossRepoVm.evidenceLinks.filter((l) => l.type === 'shared_files');
  assert.equal(readmeShared.length, 1, 'Only same-repo README.md pairs produce shared_files evidence');
  assert.equal(readmeShared[0].evidence, 'README.md', 'Evidence label uses basename, not compound key');
  assert(!readmeShared.some((l) => l.fromSessionId === 'cr-beta-1' || l.toSessionId === 'cr-beta-1'), 'Different repo README.md must not pair');

  // 8b. Multi-wakeup turn surfaces final summary instead of interim progress stub
  const turnBuilderMod = await importRel('lib/turn-builder.mjs');
  // 8b-title. Clean boundary clipping & dynamic full-title layout geometry
  assert.equal(
    turnBuilderMod.clipTitleAtBoundary('我的 yty 的 gmail 这个账号的订阅可能掉了，你看要不要切到 Klauschen2799 去？我刚看了一下后台记录', 60),
    '我的 yty 的 gmail 这个账号的订阅可能掉了，你看要不要切到 Klauschen2799 去？',
    'clipTitleAtBoundary stops cleanly at sentence terminator instead of mid-sentence'
  );
  assert.equal(
    turnBuilderMod.clipTitleAtBoundary('第一步完成，第二步完成，第三步完成，第四步还没有开始处理这个问题非常长需要换行', 30),
    '第一步完成，第二步完成，第三步完成',
    'clipTitleAtBoundary falls back to clause boundary'
  );
  const shortCardH = boardLayout.estimateCardHeight({ title: '短标题' });
  const longTitle = '这是一个非常非常长的标题用来测试所有缩放档位下都不允许被截断或省略号裁掉';
  const longCardH = boardLayout.estimateCardHeight({ title: longTitle });
  assert(longCardH > shortCardH, 'Long title card height grows beyond short title card');
  assert(
    boardLayout.estimateCardHeight({ title: longTitle, salience: 'routine' }, { compactRoutine: true }) > 66,
    'Compact routine card height grows for wrapped long titles'
  );
  assert(
    boardLayout.estimateCardHeight({ title: longTitle, isBranch: true }, { miniBranch: true }) > 72,
    'Mini-branch card height grows for wrapped long titles'
  );
  const wrappedBlockVm = {
    boardKind: 'global',
    blocks: [
      { id: 'wb1', title: '这是一个超过两行用来验证块头部动态高度不会压住第一张卡片的长标题', stepIds: ['wc1', 'wc2'] }
    ],
    cards: [
      { id: 'wc1', blockId: 'wb1', turn: 1, title: longTitle, effectiveStatus: 'DONE' },
      { id: 'wc2', blockId: 'wb1', turn: 2, title: '第二个标题', effectiveStatus: 'DONE' }
    ],
    edges: [],
    outcome: { decisions: [{ nodeId: 'wc1', turn: 1, title: longTitle }], openItems: [], files: [], totalFilesCount: 0 }
  };
  const wrappedLay = boardLayout.computeBoardLayout(wrappedBlockVm, { mode: 'spatial', viewportW: 900, detailMode: 'full', includeOutcome: true });
  const wb1 = wrappedLay.blocks[0];
  const wc1 = wrappedLay.cards.find((c) => c.id === 'wc1');
  assert(wc1.y - wb1.y > 54, `Wrapped block header expands padTop dynamically (${wc1.y - wb1.y}px)`);
  for (let i = 0; i < wrappedLay.cards.length; i += 1) {
    for (let j = i + 1; j < wrappedLay.cards.length; j += 1) {
      const a = wrappedLay.cards[i];
      const b = wrappedLay.cards[j];
      const hit = a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
      assert.equal(hit, false, `Wrapped title cards overlap (${a.id} vs ${b.id})`);
    }
  }
  const wakeupNodes = turnBuilderMod.buildNodesFromMessages([
    { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '全部做完并发版' }], createdAt: nowMs - 100_000 },
    { role: 'assistant', content: [{ type: 'text', text: '正在执行 pre-push 门禁验证，完成后继续等待 CI 与云端审查。' }], createdAt: nowMs - 90_000 },
    { role: 'assistant', content: [{ type: 'text', text: '全部 4 个 PR 与发版均已完成，仓库保持干净且开放 PR 为 0。' }], isWakeup: true, createdAt: nowMs - 10_000 }
  ]);
  assert(wakeupNodes[0].conclusion.includes('全部 4 个 PR 与发版均已完成'), 'Multi-wakeup turn chooses final summary over interim progress stub');

  // 8c. priorityIds are synced first under maxSyncPerPoll cap
  const syncedOrder = [];
  const priDisc = gDisc.createGlobalSessionDiscovery({
    listCandidates: () => ['c1', 'c2', 'c3', 'conv-last'].map((id) => ({ id, mtimeMs: nowMs, sig: `${id}:1` })),
    readSessionSummary: (cand) => ({ id: cand.id, title: cand.id, workspace: '/tmp/ws', updatedAt: nowMs, nodes: [] }),
    syncCandidate: (cand) => {
      syncedOrder.push(cand.id);
      return { id: cand.id, title: cand.id, workspace: '/tmp/ws', updatedAt: nowMs, nodes: [{ id: 'n1', turn: 1, title: 'Synced' }] };
    },
    maxSyncPerPoll: 2,
    budgetMs: 5000
  });
  priDisc({ priorityIds: ['conv-last'] });
  assert.equal(syncedOrder[0], 'conv-last', 'priorityIds session is synced before budget is consumed');

  // 8d. sampleThreeWindows never slices mid-word ASCII token
  const extMod = await importRel('lib/extraction-signals.mjs');
  const longThinking = `${'alpha '.repeat(180)}Instead of using broken responses rather than false up-to-date assertions. ${'omega '.repeat(260)}`;
  const cueSample = extMod.extractScoredThinkingCues([longThinking], { maxCues: 2, maxChars: 220 });
  assert(!/\bses\s+rather\b/i.test(cueSample), `Cue must not start with sliced word: ${cueSample}`);
  assert(/responses\s+rather/i.test(cueSample), `Cue preserves full word across mid-window boundary: ${cueSample}`);

  // 8e. Fresh update checker reading error-only cache returns 'error', never false 'up_to_date'
  const upMod = await importRel('lib/update-checker.mjs');
  const upTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ol-up-err-'));
  try {
    fs.writeFileSync(path.join(upTmp, 'update-check.json'), JSON.stringify({
      schemaVersion: 2,
      checkedAt: 0,
      lastErrorAt: Date.now(),
      lastManualCheckAt: Date.now(),
      versions: {}
    }), 'utf8');
    const errChecker = upMod.createUpdateChecker({
      platform: 'agy',
      currentVersion: '1.8.0',
      getStoreDir: () => upTmp,
      forceEnable: true,
      fetchFn: async () => ({ ok: false, status: 403, headers: { get: () => null } })
    });
    const r1 = await errChecker.checkNow({ force: true });
    assert.equal(r1.status, 'error', 'First failed fetch reports error');
    const r2 = await errChecker.checkNow({ force: true });
    assert.equal(r2.status, 'error', 'Cooldown check on error-only cache reports error, not up_to_date');
  } finally {
    fs.rmSync(upTmp, { recursive: true, force: true });
  }

  // 8f. Internal Refine/probe helper sessions are filtered out of global discovery
  assert.equal(gDisc.isInternalSyntheticSession({ title: 'You are an outline organizer. Group turns', workspace: '/Users/example/repo' }), true);
  assert.equal(gDisc.isInternalSyntheticSession({ title: 'Return ONLY valid JSON: {"sessionTitle":"Test"}', workspace: '/tmp' }), true);
  assert.equal(gDisc.isInternalSyntheticSession({ title: 'Real task', workspace: '/private/var/folders/ab/cd/T' }), true);
  assert.equal(gDisc.isInternalSyntheticSession({ title: 'Real task', workspace: '/repo/outline-sidebar' }), false);

  // 8g. Same-pair multi-file overlaps aggregate into 1 background shared_files evidence link with "+N" label
  const aggVm = gCore.buildGlobalBoardViewModel([
    {
      id: 'agg-1',
      title: 'Session `A`',
      repoRoot: '/repo/same',
      updatedAt: nowMs - 60_000,
      nodes: [{ id: 'a1', turn: 1, status: 'DOING', title: 'Edit 4', touchedFiles: ['src/a.mjs', 'src/b.mjs', 'src/c.mjs', 'src/d.mjs'] }]
    },
    {
      id: 'agg-2',
      title: 'Session `B`',
      repoRoot: '/repo/same',
      updatedAt: nowMs - 30_000,
      nodes: [{ id: 'b1', turn: 1, status: 'DOING', title: 'Edit 4', touchedFiles: ['src/a.mjs', 'src/b.mjs', 'src/c.mjs', 'src/d.mjs'] }]
    }
  ], { scope: 'all', timeWindow: 'today', nowMs });
  assert.equal(aggVm.edges.filter((e) => e.type === 'file_conflict' || e.type === 'file_handoff').length, 0, 'Canvas has no file edges');
  const aggShared = aggVm.evidenceLinks.filter((l) => l.type === 'shared_files');
  assert.equal(aggShared.length, 1, 'Multi-file same-pair overlaps aggregate to 1 evidence link');
  assert.equal(aggShared[0].evidence, 'a.mjs +3', 'Aggregated evidence label shows first basename + remaining count');
  assert(!aggVm.blocks[0].title.includes('`'), 'Global block titles strip raw backticks');

  // 8g-v2. Thought-chain V2: ask_question decisionChoices pipeline, zero-LLM title purification,
  //        isWaitingStub demotion, evidenceLinks priority/post-filter cap, and V2 Refine serialization/prompt
  {
    const agyP = await importRel('lib/parsers/agy-transcript.mjs');
    const tb = await importRel('lib/turn-builder.mjs');
    const olCore = await importRel('lib/outline-core.mjs');
    const qs = [
      { question: '全局白板怎么处理冲突红线？', options: ['(Recommended) 拆双视图', '彻底只做思维链'] },
      { question: '画布如何组织？', options: ['(Recommended) 打破会话框', '保留每会话一框'] }
    ];
    const aqResText = 'Created At: 2026-12-27T18:27:44+08:00\nCompleted At: 2026-12-27T18:29:08+08:00\nDuration: 1m24s\nA1: 彻底只做思维链\nA2: 保留每会话一框';
    const dcs = agyP.extractAskQuestionDecisions(qs, aqResText);
    assert.equal(dcs.length, 2, 'Extracts both answered ask_question decisions');
    assert.equal(dcs[0].chosen, '彻底只做思维链');
    assert.deepEqual(dcs[0].rejected, ['拆双视图'], 'Strips (Recommended) prefix and captures rejected option');
    assert.equal(dcs[1].chosen, '保留每会话一框');
    assert.deepEqual(dcs[1].rejected, ['打破会话框']);

    // PR #73 Gemini review #1: single-select exact match & multi-select delimiter-boundary match
    const singlePrefixDcs = agyP.extractAskQuestionDecisions(
      [{ question: '画布？', options: ['保留', '保留每会话一框', '重做'] }],
      'A1: 保留每会话一框'
    );
    assert.deepEqual(singlePrefixDcs[0].rejected, ['保留', '重做'], 'Single-select does not drop short substring option from rejected');
    const multiDcs = agyP.extractAskQuestionDecisions(
      [{ question: '启用哪些？', is_multi_select: true, options: ['(Recommended) 日志', '日志与指标', '链路, 追踪', '告警'] }],
      'A1: 日志与指标, 链路, 追踪'
    );
    assert.deepEqual(multiDcs[0].rejected, ['日志', '告警'], 'Multi-select matches longest boundary option and keeps shorter substring in rejected');

    const aqLog = [
      JSON.stringify({ type: 'USER_INPUT', source: 'USER_EXPLICIT', content: '我想看我自己的思维链' }),
      JSON.stringify({ type: 'PLANNER_RESPONSE', source: 'MODEL', content: '请拍板', tool_calls: [{ name: 'ask_question', args: { questions: JSON.stringify(qs) } }] }),
      JSON.stringify({ type: 'GENERIC', source: 'MODEL', status: 'DONE', content: aqResText }),
      JSON.stringify({ type: 'PLANNER_RESPONSE', source: 'MODEL', content: '已按你的选择重构完成。' })
    ].join('\n');
    const aqMsgs = agyP.parseAntigravityTranscript(aqLog);
    const aqTurns = tb.buildNodesFromMessages(aqMsgs);
    assert.equal(aqTurns.length, 1);
    assert.equal(aqTurns[0].decisionChoices.length, 2, 'buildNodesFromMessages preserves decisionChoices');

    const aqBoard = boardCore.deriveBoardViewModel(aqTurns, null, { refined: false });
    assert.equal(aqBoard.cards[0].stepKind, 'decision', 'decisionChoices upgrades fallback stepKind to decision');
    assert(aqBoard.cards[0].why.includes('彻底只做思维链') && aqBoard.cards[0].why.includes('拆双视图'), 'Fallback why reflects chosen and rejected');
    assert.equal(aqBoard.cards[0].whyIsAutoDecision, true, 'Auto fallback why sets whyIsAutoDecision=true');

    const explicitWhyBoard = boardCore.deriveBoardViewModel(
      [{ ...aqTurns[0], why: 'LLM 独立原因' }],
      null,
      { refined: true }
    );
    assert.equal(explicitWhyBoard.cards[0].whyIsAutoDecision, false, 'Explicit why sets whyIsAutoDecision=false');

    const aqSess = { nodes: aqTurns.map((t) => ({ ...t })) };
    const refinedNodes = olCore.buildNodesFromTopics([{ title: '纯化思维链', phase: 'decide', children: [{ title: '确立纯思维链与单会话框', sourceTurns: [1], status: 'DONE', stepKind: 'decision' }] }]);
    olCore.applyGeneratedOutline(aqSess, refinedNodes, true, { transcriptTurns: aqTurns });
    const mergedL1 = aqSess.nodes.find((n) => !n.isTopicGroup);
    assert.equal(mergedL1.decisionChoices.length, 2, 'applyGeneratedOutline preserves decisionChoices');
    assert(mergedL1.why.includes('否决'), 'applyGeneratedOutline fills why from decisionChoices when omitted by LLM');

    const aqGlobalVm = gCore.buildGlobalBoardViewModel([
      { id: 'v2-s1', title: 'S1', repoRoot: '/repo/v2', updatedAt: nowMs - 1000, nodes: aqSess.nodes },
      { id: 'v2-s2', title: 'S2', repoRoot: '/repo/v2', updatedAt: nowMs, nodes: [{ id: 'n1', turn: 1, title: 'Follow-up', status: 'DONE' }] }
    ], { scope: 'all', nowMs });
    assert.equal(aqGlobalVm.cards[0].stepKind, 'decision');
    assert.equal(aqGlobalVm.cards[0].whyIsAutoDecision, true, 'Global milestone sets whyIsAutoDecision=true when why is auto-filled');
    const explicitGlobalVm = gCore.buildGlobalBoardViewModel([
      { id: 'v2-e1', title: 'E1', repoRoot: '/repo/v2', updatedAt: nowMs, nodes: [{ ...mergedL1, why: 'Explicit reason' }] }
    ], { scope: 'all', nowMs });
    assert.equal(explicitGlobalVm.cards[0].whyIsAutoDecision, false, 'Global milestone sets whyIsAutoDecision=false when why is explicit');
    const aqSynIn = gCore.buildGlobalSynthesisInput(aqGlobalVm);
    assert(aqSynIn.sessions[0].hypothesesAndRejected.some((s) => s.includes('rejected: 拆双视图')), 'Layer 3 receives rejected ask_question option');
    assert(aqSynIn.sessions[0].conclusions.some((s) => s.includes('chosen: 彻底只做思维链')), 'Layer 3 receives chosen ask_question option');

    // Zero-LLM title purification & WAITING_STUB_RE guard
    const pureTurns = tb.buildNodesFromMessages([
      { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: 'https://x.com/example/status/123456' }], createdAt: nowMs - 5000 },
      { role: 'assistant', content: [{ type: 'text', text: '已通过 Ego Lite 完整阅读推文指向的原文 排版与字体指南，整理出五项可落地的间距改进。' }], createdAt: nowMs - 4000 },
      { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '继续啊' }], createdAt: nowMs - 3000 },
      { role: 'assistant', content: [{ type: 'text', text: '实机 E2E 测出 2 个真实缺陷并定位根因。' }], createdAt: nowMs - 2000 },
      { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '好了吗？做完' }], createdAt: nowMs - 1500 },
      { role: 'assistant', content: [{ type: 'text', text: '正在等待云端 CI 与 Gemini 复审结果。' }], createdAt: nowMs - 1000 }
    ]);
    assert(pureTurns[0].title.includes('排版与字体指南') && !pureTurns[0].title.startsWith('https://'), `Bare URL title purified: ${pureTurns[0].title}`);
    assert(pureTurns[1].title.includes('实机 E2E 测出 2 个真实缺陷'), `Short nudge title purified: ${pureTurns[1].title}`);
    assert.equal(pureTurns[2].isWaitingStub, true, 'Waiting-only turn flagged isWaitingStub');
    assert.equal(pureTurns[2].title, '好了吗？做完', 'Waiting stub conclusion does not overwrite title');

    // Waiting stub demoted below real findings/decisions in global milestones
    const msCards = gCore.projectSessionMilestones({
      id: 'ms-1',
      title: 'MS',
      nodes: [
        { id: 'm1', turn: 1, title: 'Start', status: 'DONE' },
        { id: 'm2', turn: 2, title: 'Wait CI', status: 'DONE', isWaitingStub: true },
        { id: 'm3', turn: 3, title: 'Wait CI 2', status: 'DONE', isWaitingStub: true },
        { id: 'm4', turn: 4, title: 'Wait CI 3', status: 'DONE', isWaitingStub: true },
        { id: 'm5', turn: 5, title: 'Real Finding', status: 'DONE', stepKind: 'finding', conclusion: 'Found bug' },
        { id: 'm6', turn: 6, title: 'Real Decision', status: 'DONE', decisionChoices: [{ question: 'Q', chosen: 'A', rejected: ['B'] }] },
        { id: 'm7', turn: 7, title: 'End', status: 'DONE' }
      ]
    }, 5);
    assert(msCards.some((c) => c.sourceNodeId === 'm5') && msCards.some((c) => c.sourceNodeId === 'm6'), 'Global milestones keep finding & decisionChoices');
    assert(!msCards.some((c) => c.sourceNodeId === 'm2' || c.sourceNodeId === 'm3'), 'Waiting stubs demoted out of middle milestone slots');

    // PR #72 Gemini review suggestion #1: evidenceLinks prioritizes lineage/ref_handoff and caps post-filter
    const manyShared = Array.from({ length: 10 }, (_, idx) => ({
      id: `ev-s-${idx}`,
      title: `S${idx}`,
      repoRoot: '/repo/ev',
      updatedAt: nowMs - (20 - idx) * 60_000,
      nodes: [
        {
          id: `n-${idx}`,
          turn: 1,
          title: idx >= 8 ? 'Follow up PR #77' : 'Work',
          status: idx >= 8 ? 'ERRORED' : 'DONE',
          touchedFiles: Array.from({ length: 10 }, (__, j) => `shared-${Math.min(idx, j)}.mjs`)
        }
      ]
    }));
    const evAllVm = gCore.buildGlobalBoardViewModel(manyShared, { scope: 'all', filter: 'all', nowMs });
    assert(evAllVm.evidenceLinks.length <= 16, 'evidenceLinks capped at 16');
    assert(evAllVm.evidenceLinks.some((l) => l.type === 'ref_handoff' && l.evidence === 'PR #77'), 'ref_handoff prioritized ahead of shared_files');
    const evAttnVm = gCore.buildGlobalBoardViewModel(manyShared, { scope: 'all', filter: 'attention', nowMs });
    assert(evAttnVm.evidenceLinks.some((l) => l.type === 'ref_handoff' && l.evidence === 'PR #77'), 'Post-filter attention view keeps ref_handoff between visible attention sessions');

    // Refine serialization carries decisions/waitingOnly and prompt teaches V2 cognitive-unit rules
    const ser = JSON.parse(refCore.serializeSessionForRefine(aqTurns.concat([pureTurns[2]])));
    assert(Array.isArray(ser[0].decisions) && ser[0].decisions[0].rejected[0] === '拆双视图', 'Refine input includes ask_question decisions');
    assert.equal(ser[1].waitingOnly, true, 'Refine input tags waitingOnly turn');
    const refInstr = refCore.buildRefineSystemInstructions({ compactSchema: true });
    assert(refInstr.includes('MERGE consecutive routine execution') && refInstr.includes('unrelated ops interruptions') && refInstr.includes('judgment/outcome propositions'), 'Refine instructions encode V2 cognitive-unit rules');
    assert(refInstr.includes('NEVER merge or omit `isUserQuestion`'), 'Refine instructions protect user questions and decisions');
  }

  // 8g-p0. P0 surfacing: PARSER_SCHEMA_VERSION cache bust, curated decision backfill, dirty title purification,
  //        active openItems suppression, global file-sharing edge blocking, pivot dedup, card height & HUD layout CSS
  {
    const ssMod = await importRel('lib/session-store.mjs');
    const stMod = await importRel('lib/status.mjs');
    const tb = await importRel('lib/turn-builder.mjs');
    const blMod = await importRel('lib/browser/board-layout.mjs');
    const hsMod = await importRel('lib/harness-signals.mjs');
    assert.equal(ssMod.PARSER_SCHEMA_VERSION, 'v4', 'Exports PARSER_SCHEMA_VERSION=v4');

    // Backfill decisionChoices onto curated session without overwriting curated title/conclusion/pin
    const curatedSess = {
      refined: true,
      nodes: [
        { id: 'g1', turn: 1, isTopicGroup: true, title: '阶段一' },
        { id: 'n1', turn: 1, parentId: 'g1', title: '精排标题不变', conclusion: '精排结论不变', pinned: true, stepKind: 'action', sourceTurns: [2] }
      ]
    };
    const bfChanged = ssMod.backfillDecisionChoicesOntoCurated(curatedSess, [
      { turn: 2, title: 'raw', decisionChoices: [{ question: '选哪个？', chosen: '方案 A', rejected: ['方案 B'] }] }
    ]);
    assert.equal(bfChanged, true, 'Backfills decisionChoices onto curated node by sourceTurns');
    assert.equal(curatedSess.nodes[1].title, '精排标题不变', 'Curated title untouched');
    assert.equal(curatedSess.nodes[1].conclusion, '精排结论不变', 'Curated conclusion untouched');
    assert.equal(curatedSess.nodes[1].pinned, true, 'Curated pin untouched');
    assert.equal(curatedSess.nodes[1].stepKind, 'decision', 'Upgrades blank/action stepKind to decision');
    assert(curatedSess.nodes[1].why.includes('方案 A'), 'Fills default why when missing');

    // Zero-LLM turn-builder catches remaining leaky titles & long replies containing "等待"
    const p0Turns = tb.buildNodesFromMessages([
      { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '1' }], createdAt: nowMs - 9000 },
      { role: 'assistant', content: [{ type: 'text', text: '### 一、已完成 P0 缓存优化\n\n本次改动修复了版本化重解析。' }], createdAt: nowMs - 8000 },
      { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '好，就按照你说得来吧' }], createdAt: nowMs - 7000 },
      { role: 'assistant', content: [{ type: 'text', text: '已创建 3 小时定时任务并在完成后通知。' }], createdAt: nowMs - 6000 },
      { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '[图片/媒体附件]' }], createdAt: nowMs - 5000 },
      { role: 'assistant', content: [{ type: 'text', text: '### 本次改动内容\n\n完成了白板布局重构与静态检查。' }], createdAt: nowMs - 4000 },
      { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: 'https://x.com/test/status/999' }], createdAt: nowMs - 3000 },
      { role: 'assistant', content: [{ type: 'text', text: '这段长分析解释了为什么应该把等待状态与实质结论分开处理，并整理出一套清晰的四阶段上线顺序和评估指标，同时避免在等待任务完成期间错误地覆盖掉原本已经明确下来的技术方案与风险边界，确保长文结论即使包含相关词语也能被正常提纯为有意义的卡片标题。' }], createdAt: nowMs - 2000 },
      { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '好了之后按照最新版本的情况全量更新本地 spec' }], createdAt: nowMs - 1000 },
      { role: 'assistant', content: [{ type: 'text', text: '已同步规格文档。' }], createdAt: nowMs }
    ]);
    assert.equal(p0Turns[0].title, '已完成 P0 缓存优化', 'Strips CN section prefix and replaces bare digit title');
    assert(p0Turns[1].title.includes('定时任务'), `Purifies 你说得来吧 filler: ${p0Turns[1].title}`);
    assert(p0Turns[2].title.includes('白板布局重构') && !p0Turns[2].title.includes('本次改动'), `Skips generic 本次改动内容 heading: ${p0Turns[2].title}`);
    assert(!p0Turns[3].title.startsWith('https://'), `Long conclusion with 等待 still purifies URL title: ${p0Turns[3].title}`);
    assert(p0Turns[4].title.startsWith('按照最新版本'), `Strips colloquial 好了之后 prefix: ${p0Turns[4].title}`);

    // Active openItems suppression across status, board outcome, resume banner, stats, global board
    const unrefOpenNodes = [
      { id: 'u1', turn: 1, title: 'Earlier Q', conclusion: 'Done', openItems: ['旧提问？'] },
      { id: 'u2', turn: 2, title: 'Latest', conclusion: 'All good', openItems: [] }
    ];
    assert.equal(stMod.isNodeOpenItemsActive(unrefOpenNodes[0], { refined: false, isLatest: false }), false);
    assert.equal(stMod.attachResolvedStatuses(unrefOpenNodes, { refined: false })[0].status, 'DONE');
    const unrefBoard = boardCore.deriveBoardViewModel(unrefOpenNodes, null, { refined: false });
    assert.deepEqual(unrefBoard.cards[0].openItems, [], 'Unrefined earlier openItems cleared on board card');
    assert.deepEqual(unrefBoard.outcome ? unrefBoard.outcome.openItems : [], [], 'Unrefined earlier openItems cleared from outcome');
    assert.equal(hsMod.computeResumeBanner(unrefOpenNodes, { refined: false }).openAnchor, null);

    const partialOpenNodes = [
      { id: 'p1', turn: 1, title: 'Refined Old Q', conclusion: 'Old', openItems: ['已过期选项？'] },
      { id: 'p2', turn: 2, title: 'Tail Unrefined', conclusion: 'Answered', openItems: [] }
    ];
    assert.equal(stMod.attachResolvedStatuses(partialOpenNodes, { refined: true, hasUnrefinedTurns: true })[0].status, 'DONE');
    const partialBoard = boardCore.deriveBoardViewModel(partialOpenNodes, null, { refined: true, hasUnrefinedTurns: true });
    assert.deepEqual(partialBoard.outcome ? partialBoard.outcome.openItems : [], [], 'Partially refined earlier openItems cleared when newer unrefined turns exist');
    assert.equal(partialBoard.cards[0].openItems.length, 0);

    // Global file-sharing edge filter & pivot dedup by sessionId
    assert.equal(gCore.isFileSharingEdgeLabel('共享 scan-coordinator.js +8'), true);
    assert.equal(gCore.isFileSharingEdgeLabel('修改同一文件 foo.ts'), true);
    assert.equal(gCore.isFileSharingEdgeLabel('修改同文件'), true);
    assert.equal(gCore.isFileSharingEdgeLabel('shared file foo.ts'), true);
    assert.equal(gCore.isFileSharingEdgeLabel('深蓝基线验收延续'), false);
    const dedupVm = gCore.buildGlobalBoardViewModel([
      {
        id: 'gd-1', title: 'S1', repoRoot: '/repo/gd', updatedAt: nowMs - 1000,
        flow: { pivots: [{ nodeId: 'n1', from: '原基线', to: '深蓝', reason: '提高对比度' }] },
        nodes: [{ id: 'n1', turn: 1, title: 'Step 1', status: 'DONE' }]
      },
      {
        id: 'gd-2', title: 'S2', repoRoot: '/repo/gd', updatedAt: nowMs,
        nodes: [{ id: 'n2', turn: 1, title: 'Step 2', status: 'DONE' }]
      }
    ], {
      scope: 'all',
      nowMs,
      synthesis: {
        scopeKey: 'all:today:*',
        sources: [['gd-1', nowMs - 1000], ['gd-2', nowMs]],
        edges: [
          { fromSessionId: 'gd-1', toSessionId: 'gd-2', type: 'depends_on', label: '共享 scan-coordinator.js +8' },
          { fromSessionId: 'gd-1', toSessionId: 'gd-2', type: 'depends_on', label: '深蓝基线验收延续' }
        ],
        pivots: [{ sessionId: 'gd-1', from: '原基线配色', to: '深蓝配色', reason: '提高侧栏对比度' }]
      }
    });
    assert(!dedupVm.edges.some((e) => e.label.includes('共享 scan-coordinator')), 'Filters smuggled file-sharing synthesis edges');
    assert(dedupVm.edges.some((e) => e.label === '深蓝基线验收延续'), 'Keeps genuine semantic synthesis edge');
    assert.equal(dedupVm.pivots.filter((p) => p.sessionId === 'gd-1').length, 1, 'Dedupes synthesized vs baseline flowPivots by sessionId');

    // estimateCardHeight accounts for card-face decisionChoices
    const plainH = blMod.estimateCardHeight({ title: 'Decision', conclusion: 'Done', why: '' });
    const dcH = blMod.estimateCardHeight({ title: 'Decision', conclusion: 'Done', why: '', decisionChoices: [{ chosen: '采用纯思维链视图', rejected: ['拆成双视图并保留红线'] }] });
    assert(dcH > plainH + 20, `Decision card height (${dcH}) accounts for chosen/rejected rows over plain (${plainH})`);

    // Unified Dark Charcoal Frosted HUD structural layout regression check
    const hudCss = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/styles/07-board-floating-hud.css'), 'utf8');
    assert(hudCss.includes('.board-hud-command-bar') && hudCss.includes('.board-switcher-pop.is-unified-sheet'), '07-board-floating-hud.css uses unified .board-hud-command-bar and .is-unified-sheet');
    assert(!hudCss.includes('top: 48px;') && !hudCss.includes('margin-top: 34px;'), '07-board-floating-hud.css drops hardcoded narrow HUD offsets');
    assert(!hudCss.includes('.board-pivot-float'), '07-board-floating-hud.css removes detached light .board-pivot-float');
    assert(hudCss.includes('@container ol-shell (max-width: 600px)'), '07-board-floating-hud.css wraps unified command bar at max-width: 600px');
    assert(!/\.board-breadcrumb-pill\s*\{[^}]*(?<!-)\bheight\s*:\s*28px/.test(hudCss), 'Narrow breadcrumb pill does not hardcode height: 28px');

    // Deterministic unit tests for thought-board-hud.js Option 2 merged Overview Sheet
    const hudWin = {};
    const hudCtx = vm.createContext({ window: hudWin });
    new vm.Script(`${boardHudModelGlobalJs}\n${sidecarBoardHud}`, { filename: 'thought-board-hud.js' }).runInContext(hudCtx);
    const hudApi = hudWin.__OUTLINE_BOARD_HUD__;
    // Deterministic unit tests for lib/browser/board-hud-model.mjs
    const hudModelMod = await importRel('lib/browser/board-hud-model.mjs');
    assert.equal(hudModelMod.getBeatKindLabel('pivot', true), '转向', 'board-hud-model maps Chinese pivot label');
    assert.equal(hudModelMod.getBeatKindLabel('blocker', false), 'Blocker', 'board-hud-model maps English blocker label');
    const sparkM = hudModelMod.buildTrajectorySparklineModel({
      depthLabel: '12t',
      depthRatio: 0.75,
      statusTone: 'pivot',
      beats: [{ cardId: 'c1', turn: 3, title: '转向', kind: 'pivot', tone: 'ok', y: 0.26, branch: true }]
    }, { selectedCardId: 'c1', formatTurn: (t) => `#${t}`, isZh: true });
    assert.equal(sparkM.pts[0].isSelected, true, 'sparkline marks selected beat');
    assert.equal(sparkM.pts[0].tip, '#3 · 转向 · 转向', 'sparkline formats beat tooltip');
    assert.equal(hudModelMod.formatTrajectoryThumbTitle({ depthLabel: '12t', beats: [{ kind: 'pivot', branch: true }] }, true), '12t · 1 转向 · 含子分支');
    // Dead legacy CSS & HUD semantic token checks
    const tokensCss01 = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/styles/01-design-tokens.css'), 'utf8');
    const canvasCss05Check = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/styles/05-thought-board-canvas.css'), 'utf8');
    const shellCss02Check = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/styles/02-shell-and-toolbar.css'), 'utf8');
    assert(tokensCss01.includes('--hud-bar-bg:') && tokensCss01.includes('--hud-sheet-bg:') && tokensCss01.includes('--hud-ink:'), '01-design-tokens.css defines --hud-* tokens');
    assert(!hudCss.includes('#f4f3ee') && hudCss.includes('var(--hud-ink)'), '07-board-floating-hud.css consumes --hud-* tokens');
    assert(shellCss02Check.includes('.refine-progress-bar'), '02-shell-and-toolbar.css owns shared .refine-progress-bar');
    for (const deadSel of ['.board-stage-pill', '.board-pivot-drawer', '.board-ctrl-btn', '.board-mode-toggle', '.board-outcome-jump', '.refine-progress-bar']) {
      assert(!canvasCss05Check.includes(deadSel), `05-thought-board-canvas.css drops legacy/relocated selector ${deadSel}`);
    }
    // Extracted thought-board-renderer.js VM unit test
    const brWin = {};
    new vm.Script(sidecarBoardRenderer, { filename: 'thought-board-renderer.js' }).runInContext(vm.createContext({ window: brWin }));
    const brApi = brWin.__OUTLINE_BOARD_RENDERER__;
    const brBlocks = brApi.renderBoardBlocksHtml({
      blocks: [{ id: 'gb-1', title: 'S1', workspaceName: 'outline-sidebar', sourceSessionId: 'gs-1', x: 0, y: 0, w: 280, h: 120 }],
      isGlobal: true, hasDrillCallback: true,
      labels: { zh: true, stageFallback: (i) => `Stage ${i}`, drillSession: '进入白板', globalOpenSession: '打开', expandBlock: '展开', collapseBlock: '折叠', stageActiveBadge: '进行中', stageCurrentBadge: '当前', locateStageTip: '定位', collapsedSummary: () => '' },
      icons: { ICON_DRILL_BOARD: '<svg data-r="d"></svg>' }, escapeHtml: (s) => String(s || '')
    });
    assert(brBlocks.includes('is-global-head') && brBlocks.includes('board-block-subbar') && brBlocks.includes('<svg data-r="d"></svg>'), 'thought-board-renderer.js renders global block header, subbar, and unified icon');
    // Extracted host-bridge.js & global-view-bar.js VM unit tests
    const hbWin = {};
    new vm.Script(sidecarHostBridge, { filename: 'host-bridge.js' }).runInContext(vm.createContext({ window: hbWin, fetch: () => {} }));
    assert.equal(hbWin.__OUTLINE_HOST_BRIDGE__.fileUriToPath(hbWin.__OUTLINE_HOST_BRIDGE__.pathToFileUri('/repo/a b.mjs')), '/repo/a b.mjs', 'host-bridge round-trips POSIX file URIs');
    assert(hbWin.__OUTLINE_HOST_BRIDGE__.parseCssColorLuminance('#171716') < 0.2, 'host-bridge computes dark luminance');
    const gbWin = {};
    new vm.Script(sidecarGlobalBar, { filename: 'global-view-bar.js' }).runInContext(vm.createContext({ window: gbWin }));
    const gbOut = gbWin.__OUTLINE_GLOBAL_VIEW_BAR__.renderGlobalFilterBarHtml({
      state: { viewMode: 'global', globalScope: 'workspace', globalTimeWindow: 'today', globalFilter: 'all', globalHost: 'agy', globalBoard: { globalStats: { totalSessions: 3, choreCount: 1 } } },
      isSidebarBoard: false,
      i18n: { globalScopeWorkspace: 'WS', globalScopeAll: 'All', globalTimeToday: 'Today', globalTime7d: '7d', globalFilterAll: 'All', globalFilterAttention: 'Attn', globalChoresToggle: 'Chores', globalSessionsCount: (n) => `${n}s`, globalSynthesizeBtn: 'Syn', globalCopyMd: 'MD', globalFocusCurrent: 'Cur' },
      icons: {}, escapeHtml: (s) => String(s || '')
    });
    assert(gbOut.visible && gbOut.html.includes('data-g-chores="1"') && gbOut.html.includes('data-g-cmd="synthesize"'), 'global-view-bar.js renders filter pills, chores toggle, and synthesize action');
    const i18nMod = await importRel('lib/browser/i18n-core.mjs');
    const zhD = i18nMod.createI18n('zh');
    const hudLabels = {
      zh: true,
      globalRoot: zhD.boardGlobalRoot,
      backToGlobal: zhD.boardBackToGlobal,
      drillSession: zhD.boardDrillSession,
      cardCount: zhD.boardCardCount,
      switcherTip: zhD.boardSwitcherTip,
      statusDoneCount: zhD.boardStatusDoneCount,
      statusAttentionCount: zhD.boardStatusAttentionCount,
      statusActiveCount: zhD.boardStatusActiveCount,
      statusOpenCount: zhD.boardStatusOpenCount,
      pivotsTitle: zhD.boardPivotsTitle,
      globalEvolutionTitle: zhD.globalEvolutionTitle,
      globalSynthesisStale: zhD.globalSynthesisStale,
      globalDraftBadge: zhD.globalDraftBadge,
      draftBadge: zhD.boardDraftHint,
      draftRefiningBadge: zhD.boardDraftRefiningHint,
      collapse: zhD.boardCollapse,
      expand: zhD.boardExpand,
      locateCurrent: zhD.boardLocateCurrent,
      locateCurrentLive: zhD.boardLocateCurrentLive,
      locateCurrentTip: zhD.boardLocateCurrentTip,
      locateAttention: zhD.boardLocateAttention,
      locateAttentionTip: zhD.boardLocateAttentionTip,
      outcomeJump: zhD.boardOutcomeJump,
      collapseOthers: zhD.boardCollapseOthers,
      expandAllBlocks: zhD.boardExpandAllBlocks,
      stageFallback: zhD.boardStageFallback,
      overviewSessions: zhD.boardOverviewSessions,
      overviewStages: zhD.boardOverviewStages,
      overviewAllCount: zhD.boardOverviewAllCount,
      overviewPivotsOnly: zhD.boardOverviewPivotsOnly,
      overviewHideSummary: zhD.boardOverviewHideSummary,
      overviewShowSummary: zhD.boardOverviewShowSummary,
      overviewEvoShort: zhD.boardOverviewEvoShort,
      overviewFootStats: zhD.boardOverviewFootStats,
      overviewStageFootStats: zhD.boardOverviewStageFootStats
    };
    const hudIcons = { ICON_TARGET: '', ICON_CHEVRON_DOWN: '', ICON_CHEVRON_UP: '', ICON_CHEVRON_RIGHT: '', ICON_DRILL_BOARD: '<svg data-ico="drill"></svg>', getStatusMeta: () => ({ color: '#629c7f', label: 'Done', zhLabel: '已完成' }), renderStatusSvg: () => '' };
    const escFn = (s) => String(s || '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    const globalHudVm = {
      boardKind: 'global',
      summary: '跨会话演进总述测试',
      synthesisStale: true,
      hasRunningTask: true,
      activeBlockId: 'gb-2',
      attentionCardIds: ['gc-1'],
      blocks: [
        { id: 'gb-1', title: '会话甲', workspaceName: 'outline-sidebar', sourceSessionId: 'gs-1', stepIds: ['gc-1'] },
        { id: 'gb-2', title: '会话乙', workspaceName: 'nautilus-spiral-app', sourceSessionId: 'gs-2', stepIds: ['gc-2'] }
      ],
      cards: [
        { id: 'gc-1', blockId: 'gb-1', turn: 2, title: '卡1', effectiveStatus: 'ERRORED' },
        { id: 'gc-2', blockId: 'gb-2', turn: 4, title: '卡2', effectiveStatus: 'DOING' }
      ],
      pivots: [
        { sessionId: 'gs-2', sessionTitle: '会话乙', nodeId: 'gc-2', from: '旧方案', to: '新方案', reason: '简化心智' }
      ]
    };
    const globalHudLay = blMod.computeBoardLayout(globalHudVm, { mode: 'spatial', viewportW: 840 });
    const outGlobalOpen = hudApi.renderTopHudHtml({
      boardVm: globalHudVm, layout: globalHudLay, isGlobal: true, selectedCardId: 'gc-2',
      sheetOpen: true, narrativeCollapsed: false, overviewListFilter: 'all',
      collapsedBlockIds: new Set(), hasDrillCallback: true, lastIsBound: true, lastNodesLen: 2,
      labels: hudLabels, icons: hudIcons, engine: blMod, formatTurn: (t) => `#${t}`, escapeHtml: escFn
    });
    assert.equal(outGlobalOpen.visible, true, 'Global HUD renders visible');
    assert.equal(outGlobalOpen.hasQuick, false, 'Global HUD embeds chips inside command bar instead of separate floating quickHud');
    assert(outGlobalOpen.topHtml.includes('board-hud-command-bar') && outGlobalOpen.topHtml.includes('board-breadcrumb-pill') && outGlobalOpen.topHtml.includes('board-hud-chips'), 'Command bar integrates breadcrumb and chips');
    assert(outGlobalOpen.topHtml.includes('board-switcher-pop is-unified-sheet'), 'Renders single merged Overview Sheet');
    assert(outGlobalOpen.topHtml.includes('width="80" height="48"') && outGlobalOpen.topHtml.includes('<polygon') && outGlobalOpen.topHtml.includes('fill="rgba(255,255,255,0.08)"'), 'Renders 80x48 Scheme B trajectory sparkline with pivot diamond and depth bar');
    assert(outGlobalOpen.topHtml.includes('data-board-beat-card="gc-2"') && outGlobalOpen.topHtml.includes('board-sw-beat-hit') && outGlobalOpen.topHtml.includes('<title>#4 · 转向 · 卡2</title>') && outGlobalOpen.topHtml.includes('board-sw-beat is-selected'), 'Renders clickable, accessible, selection-synced SVG beat targets');
    assert(outGlobalOpen.topHtml.includes('board-ov-narrative-wrap') && outGlobalOpen.topHtml.includes('跨会话演进总述测试'), 'Shows synthesis narrative lead');
    assert(outGlobalOpen.topHtml.includes('↳ 旧方案 → 新方案'), 'Inlines session pivot inside matching row');
    assert.equal((outGlobalOpen.topHtml.match(/class="board-switcher-row/g) || []).length, 2, 'Lists each session once with no duplicate list');
    assert(
      outGlobalOpen.topHtml.includes('class="board-sw-drill-btn"') &&
      outGlobalOpen.topHtml.includes('aria-label="进入白板"') &&
      outGlobalOpen.topHtml.includes('<svg data-ico="drill"></svg>') &&
      !outGlobalOpen.topHtml.includes('>进入白板</button>'),
      'Overview Sheet renders unified drill-in icon button with aria-label and tooltip'
    );
    assert(
      outGlobalOpen.topHtml.includes('class="board-switcher-ws">outline-sidebar</span>') &&
      outGlobalOpen.topHtml.includes('class="board-switcher-ws">nautilus-spiral-app</span>'),
      'Overview Sheet rows display full workspaceName on Global Board'
    );
    const inspHtml = hudApi.renderInspectorHtml({
      card: { ...globalHudVm.cards[1], sourceSessionId: 'gs-2' }, isGlobal: true, lastRealConvId: 'other', hasDrillCallback: true,
      labels: hudLabels, icons: hudIcons, formatTurn: (t) => `#${t}`, escapeHtml: escFn
    });
    assert(
      inspHtml.includes('data-board-drill-session="gs-2"') &&
      inspHtml.includes('<svg data-ico="drill"></svg><span>进入白板</span>'),
      'Card Inspector pairs unified drill-in icon with label'
    );
    const wsLayWith = blMod.computeBoardLayout(globalHudVm, { mode: 'spatial', viewportW: 840 });
    const wsLayWithout = blMod.computeBoardLayout({
      ...globalHudVm,
      blocks: globalHudVm.blocks.map((b) => ({ ...b, workspaceName: '', summary: '' }))
    }, { mode: 'spatial', viewportW: 840 });
    assert(
      wsLayWith.cardMap['gc-2'].y - wsLayWith.blockMap['gb-2'].y >= wsLayWithout.cardMap['gc-2'].y - wsLayWithout.blockMap['gb-2'].y,
      'Global layout reserves vertical top padding for always-visible workspaceName'
    );
    const wsLongLay = blMod.computeBoardLayout({
      ...globalHudVm,
      blocks: globalHudVm.blocks.map((b) => ({ ...b, workspaceName: 'very-long-monorepo-workspace-name-for-wrapping-check' }))
    }, { mode: 'spatial', viewportW: 840 });
    assert(
      wsLongLay.cardMap['gc-2'].y - wsLongLay.blockMap['gb-2'].y > wsLayWithout.cardMap['gc-2'].y - wsLayWithout.blockMap['gb-2'].y,
      'Global layout grows top padding when workspaceName wraps to multiple lines'
    );
    const canvasCss05 = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/styles/05-thought-board-canvas.css'), 'utf8');
    const wsBlockRule = canvasCss05.match(/\.board-block-ws\s*\{([^}]*)\}/);
    assert(wsBlockRule && !wsBlockRule[1].includes('max-width: 100px') && !wsBlockRule[1].includes('text-overflow: ellipsis'), '05-thought-board-canvas.css leaves .board-block-ws untruncated');
    const zoomCss06 = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/styles/06-board-semantic-zoom.css'), 'utf8');
    const overviewHideMatch = zoomCss06.match(/\.board-viewport\.is-zoom-overview[\s\S]*?display:\s*none;\s*\}/);
    assert(overviewHideMatch && !overviewHideMatch[0].includes('.board-block-subbar'), '06-board-semantic-zoom.css keeps .board-block-subbar visible at rest in overview zoom');
    assert(!/\.board-viewport\.is-zoom-macro\s+\.board-block-subbar/.test(zoomCss06), '06-board-semantic-zoom.css keeps .board-block-subbar visible at rest in macro zoom');
    assert(sidecarBoardRenderer.includes('class="board-block-drill-btn"') && sidecarBoardRenderer.includes('>${drillBoardIcon}</button>'), 'thought-board-renderer.js renders unified icon in .board-block-drill-btn');
    assert.equal(blMod.buildSwitcherGroups(wsLayWith, globalHudVm)[0].workspaceName, 'outline-sidebar', 'buildSwitcherGroups exposes workspaceName');

    // Collapsed narrative & pivots filter + fallback
    const outCollapsed = hudApi.renderTopHudHtml({
      boardVm: globalHudVm, layout: globalHudLay, isGlobal: true,
      sheetOpen: true, narrativeCollapsed: true, overviewListFilter: 'pivots',
      collapsedBlockIds: new Set(), hasDrillCallback: true, lastIsBound: true, lastNodesLen: 2,
      labels: hudLabels, icons: hudIcons, engine: blMod, formatTurn: (t) => `#${t}`, escapeHtml: escFn
    });
    assert(!outCollapsed.topHtml.includes('board-ov-narrative-wrap') && outCollapsed.topHtml.includes('展开总述'), 'narrativeCollapsed hides body and flips toggle label');
    assert.equal((outCollapsed.topHtml.match(/class="board-switcher-row/g) || []).length, 1, 'overviewListFilter=pivots filters to rows with pivots');

    // Unmapped pivot safety strip + filter fallback when zero groups match
    const unmappedVm = { ...globalHudVm, pivots: [{ sessionId: 'missing-s', sessionTitle: '旧会话', nodeId: 'missing-n', from: 'A', to: 'B', reason: 'orphan' }] };
    const outUnmapped = hudApi.renderTopHudHtml({
      boardVm: unmappedVm, layout: globalHudLay, isGlobal: true,
      sheetOpen: true, narrativeCollapsed: false, overviewListFilter: 'pivots',
      collapsedBlockIds: new Set(), hasDrillCallback: true, lastIsBound: true, lastNodesLen: 2,
      labels: hudLabels, icons: hudIcons, engine: blMod, formatTurn: (t) => `#${t}`, escapeHtml: escFn
    });
    assert(outUnmapped.topHtml.includes('board-ov-unmapped') && outUnmapped.topHtml.includes('旧会话 · A → B'), 'Unmapped pivots stay accessible inside safety strip');
    assert.equal((outUnmapped.topHtml.match(/class="board-switcher-row/g) || []).length, 2, 'overviewListFilter=pivots falls back to all rows when zero groups match');

    // Single-session board maps card pivot to its owning stage row via cardMap[nodeId].blockId
    const sessHudVm = {
      boardKind: 'session',
      summary: '单会话演进摘要',
      activeBlockId: 'sb-1',
      attentionCardIds: [],
      blocks: [
        { id: 'sb-1', title: '阶段一', stepIds: ['sc-1'] },
        { id: 'sb-2', title: '阶段二', stepIds: ['sc-2'] }
      ],
      cards: [
        { id: 'sc-1', blockId: 'sb-1', turn: 1, title: '起', effectiveStatus: 'DONE' },
        { id: 'sc-2', blockId: 'sb-2', turn: 2, title: '转', effectiveStatus: 'TODO' }
      ],
      pivots: [{ nodeId: 'sc-2', from: '方案甲', to: '方案乙', reason: '更简单' }]
    };
    const sessHudLay = blMod.computeBoardLayout(sessHudVm, { mode: 'vertical', viewportW: 400 });
    const outSess = hudApi.renderTopHudHtml({
      boardVm: sessHudVm, layout: sessHudLay, isGlobal: false,
      sheetOpen: true, narrativeCollapsed: false, overviewListFilter: 'pivots',
      collapsedBlockIds: new Set(), lastIsBound: true, lastNodesLen: 2,
      labels: hudLabels, icons: hudIcons, engine: blMod, formatTurn: (t) => `#${t}`, escapeHtml: escFn
    });
    assert.equal((outSess.topHtml.match(/class="board-switcher-row/g) || []).length, 1, 'Single-session maps pivot to stage row and filters cleanly');
    assert(outSess.topHtml.includes('阶段二') && outSess.topHtml.includes('↳ 方案甲 → 方案乙'), 'Stage row displays inline card pivot');

    // Canvas single-source state & clickable beat wiring check (PM-540 guard)
    assert(sidecarBoardCanvas.includes('isOverviewSheetOpen()') && !sidecarBoardCanvas.includes('pivotsDrawerOpen') && !sidecarBoardCanvas.includes('switcherOpen'), 'thought-board-canvas.js unifies HUD drawer state under single-source overviewSheetOpen');
    assert(
      sidecarBoardCanvas.indexOf("closest('[data-board-beat-card]')") > 0 &&
      sidecarBoardCanvas.indexOf("closest('[data-board-beat-card]')") < sidecarBoardCanvas.indexOf("closest('[data-board-focus-block]')"),
      'thought-board-canvas.js intercepts [data-board-beat-card] before [data-board-focus-block]'
    );

    // Pure HUD dock & left-rail model + renderer unit tests
    const hudModelDockMod = await importRel('lib/browser/board-hud-model.mjs');
    assert.equal(hudModelDockMod.HANDLE_HIT_WIDTH_PX, 44, 'handle hit box tightly wraps centered 36px pill');
    assert.equal(hudModelDockMod.HANDLE_HIT_HEIGHT_PX, 13, 'handle hit box height stays compact near edge');
    assert.equal(hudModelDockMod.computeDockRevealState({}), false, 'dock stays hidden at rest');
    assert.equal(hudModelDockMod.computeDockRevealState({ handleHovered: true }), true, 'dock reveals when handle pill is hovered');
    assert.equal(hudModelDockMod.computeDockRevealState({ nearBottom: true }), false, 'dock ignores legacy edge-proximity flag');
    assert.equal(hudModelDockMod.computeDockRevealState({ hoveringDock: true }), true, 'dock stays open while hovered');
    assert.equal(hudModelDockMod.computeDockRevealState({ focusWithin: true }), true, 'dock stays open with keyboard focus');
    assert.equal(hudModelDockMod.computeDockRevealState({ scrubDragging: true }), true, 'dock stays open while dragging ticks');
    assert.equal(hudModelDockMod.computeDockRevealState({ zoomPopOpen: true }), true, 'dock stays open while zoom popover is open');
    assert.equal(hudModelDockMod.computeLeftRailClearance(1000, 0), 126, 'default left-rail clearance uses 12 + 104 + 10');
    assert.equal(hudModelDockMod.computeLeftRailClearance(1000, 118), 128, 'measured left-rail clearance adds 10px margin');
    assert.equal(hudModelDockMod.computeLeftRailClearance(240, 140), 101, 'left-rail clearance caps at 42% of viewport width');
    assert.equal(hudModelDockMod.computeTopHudRevealState({}), false, 'top HUD stays hidden at rest');
    assert.equal(hudModelDockMod.computeTopHudRevealState({ handleHovered: true }), true, 'top HUD reveals when handle pill is hovered');
    assert.equal(hudModelDockMod.computeTopHudRevealState({ nearTop: true }), false, 'top HUD ignores legacy edge-proximity flag');
    assert.equal(hudModelDockMod.computeTopHudRevealState({ hoveringTop: true }), true, 'top HUD stays open while hovered');
    assert.equal(hudModelDockMod.computeTopHudRevealState({ focusWithin: true }), true, 'top HUD stays open with keyboard focus');
    assert.equal(hudModelDockMod.computeTopHudRevealState({ overviewSheetOpen: true }), true, 'top HUD locks open while Overview Sheet is open');
    const mockVpRect = { left: 0, top: 0, width: 1000, height: 600, bottom: 600 };
    assert.equal(hudModelDockMod.isPointInHandleZone(mockVpRect, 500, 6, 'top'), true, 'center top pill coordinates match handle zone');
    assert.equal(hudModelDockMod.isPointInHandleZone(mockVpRect, 180, 6, 'top'), false, 'off-center top edge coordinates stay outside handle zone');
    assert.equal(hudModelDockMod.isPointInHandleZone(mockVpRect, 500, 594, 'bottom'), true, 'center bottom pill coordinates match handle zone');
    assert.equal(hudModelDockMod.isPointInHandleZone(mockVpRect, 180, 594, 'bottom'), false, 'off-center bottom edge coordinates stay outside handle zone');
    assert.equal(hudModelDockMod.computeLeftRailTopOffset({ viewportW: 1100, topHudRevealed: false }), 12, 'wide rail starts at top 12px when top HUD hidden');
    assert.equal(hudModelDockMod.computeLeftRailTopOffset({ viewportW: 1100, topHudRevealed: true, cmdWidth: 680, cmdHeight: 40 }), 12, 'wide rail stays at 12px when centered command bar clears rail');
    assert.equal(hudModelDockMod.computeLeftRailTopOffset({ viewportW: 400, topHudRevealed: false }), 8, 'narrow rail sits at 8px when top HUD hidden');
    assert.equal(hudModelDockMod.computeLeftRailTopOffset({ viewportW: 400, topHudRevealed: true, cmdWidth: 380, cmdHeight: 68 }), 84, 'narrow rail glides below revealed command bar');
    const railHtml = hudApi.renderLeftRailHtml({
      boardVm: globalHudVm, layout: globalHudLay, isGlobal: true, selectedCardId: 'gc-2',
      lastFocusedBlockId: 'gb-2', labels: { ...hudLabels, railTitle: zhD.boardRailTitle, railExpandTip: zhD.boardRailExpandTip },
      icons: { ...hudIcons, ICON_OVERVIEW_EXPAND: '<svg data-ico="expand"></svg>' },
      engine: blMod, formatTurn: (t) => `#${t}`, escapeHtml: escFn
    });
    assert(railHtml.includes('board-left-rail-head') && railHtml.includes('data-board-rail-expand="1"') && !railHtml.includes('data-board-rail-close'), 'Persistent left rail renders expand control without destructive close button');
    assert.equal((railHtml.match(/class="board-rail-item/g) || []).length, 2, 'Left rail lists all session sparklines');
    assert.doesNotMatch(railHtml, /data-board-rail-(?:toggle|fold|handle)/, 'Embedded MCP boards keep their fixed rail');
    assert(railHtml.includes('data-board-beat-card="gc-2"') && railHtml.includes('board-rail-tooltip'), 'Left rail keeps sparkline beats clickable and includes unclipped tooltip container');

    // Regression: handle blur clears hovered state on both sidecar and DSH; single ICON_DRILL_BOARD source
    assert(
      /dom\.topHandle\.addEventListener\('blur'[\s\S]{0,120}topHandleHovered\s*=\s*false[\s\S]{0,80}syncTopHudVisibility\(\)/.test(sidecarBoardCanvas),
      'thought-board-canvas.js clears topHandleHovered on blur'
    );
    assert(
      /dom\.dockHandle\.addEventListener\('blur'[\s\S]{0,120}dockHandleHovered\s*=\s*false[\s\S]{0,80}syncDockVisibility\(\)/.test(sidecarBoardCanvas),
      'thought-board-canvas.js clears dockHandleHovered on blur'
    );
    const dshClientSrc = fs.readFileSync(path.join(ROOT, 'dsh/dsh-client.js'), 'utf8');
    assert(
      dshClientSrc.includes('onBlur: () => { topHandleRef.current = false; syncTopHudVisibility(); }') &&
      dshClientSrc.includes('onBlur: () => { dockHandleRef.current = false; syncDockVisibility(); }'),
      'dsh/dsh-client.js clears top/dock handle ref on blur'
    );
    const hudSrcText = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/ui/thought-board-hud.js'), 'utf8');
    assert(
      !sidecarBoardCanvas.includes('FALLBACK_ICON_DRILL_BOARD') &&
      !hudSrcText.includes('FALLBACK_ICON_DRILL_BOARD') &&
      !sidecarBoardRenderer.includes('FALLBACK_ICON_DRILL_BOARD'),
      'No duplicate FALLBACK_ICON_DRILL_BOARD definitions across thought-board modules'
    );
  }

  // 8g-p1. P1 signal filters: global utility chore folding & high-signal conclusions lens
  {
    const olCore = await importRel('lib/outline-core.mjs');
    const settledAt = nowMs - 30 * 60 * 1000;
    const choreSessions = [
      { id: 'ch-m1', title: '架构重构讨论', repoRoot: '/repo/p1', updatedAt: settledAt - 4000, turnCount: 5, nodes: [{ id: 'n1', turn: 1, title: '开始', status: 'DONE' }] },
      { id: 'ch-m2', title: '白板纯化与门禁', repoRoot: '/repo/p1', updatedAt: settledAt - 3000, turnCount: 4, nodes: [{ id: 'n2', turn: 1, title: '设计', status: 'DONE' }] },
      { id: 'ch-timer', title: '设定 5 小时定时任务', repoRoot: '/repo/p1', updatedAt: settledAt - 2000, turnCount: 1, nodes: [{ id: 'n3', turn: 1, title: '设定 5 小时定时任务', status: 'DONE' }] },
      { id: 'ch-mail', title: 'Gmail 新消息总结', repoRoot: '/repo/p1', updatedAt: settledAt - 1500, turnCount: 1, nodes: [{ id: 'n4', turn: 1, title: '总结邮箱新消息', status: 'DONE' }] },
      { id: 'ch-qa', title: '侧栏验收 QA-A227', repoRoot: '/repo/p1', updatedAt: settledAt - 1000, turnCount: 1, nodes: [{ id: 'n5', turn: 1, title: '确认蓝基线', status: 'DONE' }] },
      { id: 'ch-attn', title: '设定定时任务失败', repoRoot: '/repo/p1', updatedAt: settledAt - 900, turnCount: 1, nodes: [{ id: 'n6', turn: 1, title: '定时报错', status: 'ERRORED' }] },
      { id: 'ch-active', title: '设定 3 小时定时任务', repoRoot: '/repo/p1', updatedAt: nowMs - 60_000, turnCount: 1, nodes: [{ id: 'n9', turn: 1, title: '定时执行中', status: 'DONE' }] },
      { id: 'ch-open', title: '邮箱规则待确认', repoRoot: '/repo/p1', updatedAt: settledAt - 850, turnCount: 1, nodes: [{ id: 'n10', turn: 1, title: '待确认过滤规则', status: 'PAUSED' }] },
      { id: 'ch-word', title: '迁移 alqa-pipeline 配置', repoRoot: '/repo/p1', updatedAt: settledAt - 820, turnCount: 1, nodes: [{ id: 'n11', turn: 1, title: '调整 alqa-pipeline', status: 'DONE' }] },
      { id: 'ch-dc', title: '提醒方案拍板', repoRoot: '/repo/p1', updatedAt: settledAt - 800, turnCount: 1, nodes: [{ id: 'n7', turn: 1, title: '选提醒方案', status: 'DONE', decisionChoices: [{ question: '怎么提醒？', chosen: '关掉全部', rejected: ['保留周报'] }] }] },
      { id: 'ch-pr', title: 'Gmail 插件 PR #99', repoRoot: '/repo/p1', updatedAt: settledAt - 700, turnCount: 1, nodes: [{ id: 'n8', turn: 1, title: 'Merged PR #99', status: 'DONE' }] }
    ];
    const foldedVm = gCore.buildGlobalBoardViewModel(choreSessions, { scope: 'all', filter: 'all', includeChores: false, nowMs });
    assert.equal(foldedVm.globalStats.choreCount, 3, 'Classifies exactly 3 safe settled utility chore sessions');
    assert.equal(foldedVm.globalStats.mainCount, 8, 'Keeps main, attention, active, open, word-boundary non-qa, decisionChoices, and PR sessions');
    assert.equal(foldedVm.blocks.length, 8, 'Default includeChores=false folds 3 chores out of canvas');
    assert(foldedVm.blocks.some((b) => b.sourceSessionId === 'ch-attn'), 'Never hides attention chore');
    assert(foldedVm.blocks.some((b) => b.sourceSessionId === 'ch-active'), 'Never hides active chore');
    assert(foldedVm.blocks.some((b) => b.sourceSessionId === 'ch-open'), 'Never hides open chore');
    assert(foldedVm.blocks.some((b) => b.sourceSessionId === 'ch-word'), 'Requires word boundary before qa-');
    assert(foldedVm.blocks.some((b) => b.sourceSessionId === 'ch-dc'), 'Never hides chore with decisionChoices');
    assert(foldedVm.blocks.some((b) => b.sourceSessionId === 'ch-pr'), 'Never hides chore referencing PR #');
    assert.equal(foldedVm.choreSessions.length, 3, 'Exposes folded choreSessions metadata');
    const expandedVm = gCore.buildGlobalBoardViewModel(choreSessions, { scope: 'all', filter: 'all', includeChores: true, nowMs });
    assert.equal(expandedVm.blocks.length, 11, 'includeChores=true restores all sessions');

    // High-signal conclusions lens (isKeyConclusionNode)
    const concNodes = [
      { id: 'c1', turn: 1, title: '普通闲聊', question: '这个怎么看？', conclusion: '大概是这样。' },
      { id: 'c2', turn: 2, title: '纯操作', conclusion: '已改好样式。', stepKind: 'action' },
      { id: 'c3', turn: 3, title: '关键决策', conclusion: '仅做思维链', stepKind: 'decision' },
      { id: 'c4', turn: 4, title: '有验证结论', conclusion: '7/7 PASS', verifiedByCommand: true },
      { id: 'c5', turn: 5, title: '用户拍板', decisionChoices: [{ question: '选哪个', chosen: 'A', rejected: ['B'] }] },
      { id: 'c6', turn: 6, title: '用户置顶', conclusion: '记住这条', pinned: true },
      { id: 'c7', turn: 7, title: '转向', conclusion: '换思路', why: '原方案过重' },
      { id: 'c8', turn: 8, title: '关键发现', conclusion: '定位根因', stepKind: 'finding' }
    ];
    assert.equal(olCore.isKeyConclusionNode(concNodes[0]), false, 'Plain Q&A reply excluded from key conclusions');
    assert.equal(olCore.isKeyConclusionNode(concNodes[1]), false, 'Unverified action reply excluded from key conclusions');
    assert.equal(olCore.buildOutlineStats(concNodes).conclusionsCount, 6, 'Stats count only high-signal conclusions');
    const concMd = olCore.toMarkdown({ title: 'T', nodes: concNodes }, 'conclusions');
    assert(!concMd.includes('普通闲聊') && !concMd.includes('纯操作') && concMd.includes('关键决策') && concMd.includes('有验证结论'), 'conclusions Markdown filters out low-signal replies');

    // Controller wiring check
    const ctrlSrc = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/ui/outline-pane-controller.js'), 'utf8');
    assert(ctrlSrc.includes('data-g-chores') && ctrlSrc.includes('autoExpandedGlobalScope'), 'Controller wires chore toggle and sparse-workspace auto-expand');
    assert(ctrlSrc.includes("globalTimeWindow: 'today'") && !ctrlSrc.includes("IS_SIDEBAR_BOARD ? '7d' : 'today'"), 'Outline Board defaults globalTimeWindow to today');

    // Global block header deduplication, full-width title row, subbar placement & tall decisionChoices height
    const b0 = foldedVm.blocks[0];
    assert(!String(b0.summary || '').includes('·'), 'Global block summary omits duplicate bucket status text');
    assert(b0.statusLabelZh && Object.prototype.hasOwnProperty.call(b0, 'workspaceName'), 'Global block exposes workspaceName and statusLabelZh');
    const rendererSrc = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/ui/thought-board-renderer.js'), 'utf8');
    assert(rendererSrc.includes('is-global-head') && rendererSrc.includes('board-block-subbar'), 'Global block places title full-width and status/actions in subbar');
    const blP1 = await importRel('lib/browser/board-layout.mjs');
    const longDcH = blP1.estimateCardHeight({
      title: '整理成一份可复用的规则或个人审美基线文档',
      conclusion: '已按你的选择落地完毕，未修改 GEMINI.md 和 CLAUDE.md。',
      decisionChoices: [{
        chosen: '主库建基线文档 + 建 Skill 分发各端（审美/产品与界面审美基线.md + skillshare design 组，不占非设计会话上下文）',
        rejected: ['仅在主库建个人审美基线文档（审美/产品与界面审美基线.md），需要时手动引用']
      }]
    });
    assert(longDcH >= 200, `Multi-line decision card height (${longDcH}) prevents bottom clipping`);
  }

  // 8h. buildGlobalSessionSummary prefers explicit activityAt over refreshed session.updatedAt
  const oldSummary = gDisc.buildGlobalSessionSummary({
    conversationId: 'old-1',
    title: 'Finished `task`',
    workspace: '/repo/same',
    updatedAt: nowMs,
    nodes: [{ id: 'n1', turn: 1, status: 'DONE', title: 'Done' }]
  }, { idField: 'conversationId', activityAt: nowMs - 3 * 3600 * 1000 });
  assert.equal(oldSummary.updatedAt, nowMs - 3 * 3600 * 1000, 'Uses real activityAt instead of refreshed updatedAt');
  assert(!oldSummary.title.includes('`'), 'Summary title strips raw backticks');
  assert.equal(gCore.classifySessionBucket(oldSummary, nowMs), 'settled', 'Inactive completed session classifies as settled');

  // 8i. Major milestone / recovered-and-verified turns remain on the Board spine
  const spineCheckVm = boardCore.deriveBoardViewModel([
    { id: 'r1', parentId: null, isTopicGroup: true, title: 'Ship', turn: 0 },
    { id: 'sp1', parentId: 'r1', title: 'Start', status: 'DONE', turn: 1, stepKind: 'action' },
    { id: 'sp2', parentId: 'r1', title: 'Routine', status: 'DONE', turn: 2, stepKind: 'action' },
    { id: 'sp3', parentId: 'r1', title: 'Big PR turn', status: 'DONE', turn: 3, stepKind: 'action', milestones: ['Plan', 'Ship'] },
    { id: 'sp4', parentId: 'r1', title: 'Recovered turn', status: 'DONE', turn: 4, stepKind: 'action', recoveredFromError: true, verifiedByCommand: true },
    { id: 'sp5', parentId: 'r1', title: 'End', status: 'DONE', turn: 5, stepKind: 'action' }
  ], null, { refined: true });
  assert.equal(spineCheckVm.cards.find((c) => c.id === 'sp2').salience, 'routine');
  assert.equal(spineCheckVm.cards.find((c) => c.id === 'sp3').salience, 'spine', 'Milestone turn stays on spine');
  assert.equal(spineCheckVm.cards.find((c) => c.id === 'sp4').salience, 'spine', 'Recovered+verified turn stays on spine');

  // 8j. Anchored exit-code regex ignores quoted "Command exited with code 1." in stdout when real exit is 0
  const agyParserMod = await importRel('lib/parsers/agy-transcript.mjs');
  const fakeLog = [
    JSON.stringify({ type: 'USER_INPUT', source: 'USER_EXPLICIT', content: 'run diag' }),
    JSON.stringify({
      type: 'PLANNER_RESPONSE',
      source: 'MODEL',
      tool_calls: [{ id: 'tc1', name: 'run_command', args: { CommandLine: 'node diag.mjs' } }]
    }),
    JSON.stringify({
      type: 'GENERIC',
      source: 'MODEL',
      status: 'DONE',
      tool_call_id: 'tc1',
      content: 'Command exited with code 0.\n\nCommand output:\nhint="Command exited with code 1."\n'
    })
  ].join('\n');
  const parsedDiag = agyParserMod.parseAntigravityTranscript(fakeLog);
  const diagCmd = parsedDiag.flatMap((m) => (m.evidence && m.evidence.commands) || [])[0];
  assert.equal(diagCmd.isOk, true, 'Exit code 0 header wins over quoted exit code 1 in stdout');
  assert.equal(diagCmd.failureHint || '', '', 'No spurious failureHint on successful command');

  // 8k. Global view suppresses single-session draft hint & header strips backticks
  assert(sidecarBoardJs.includes('!hasRealContent && boardVm.isFallback && !isGlobal'), 'board.js hides draft hint in global mode');
  assert(dshClientJs.includes("board.isFallback && board.boardKind !== 'global'"), 'client.js hides draft hint in global mode');
  assert(dshClientJs.includes('.dsh-ol-board-bws') && dshClientJs.includes('.dsh-ol-board-swws'), 'DSH renders untruncated workspace names on Global Board blocks and Overview Sheet rows');
  assert(sidecarAppJs.includes("replace(/`/g, '')") && dshClientJs.includes("replace(/`/g, '')"), 'Headers strip raw backticks');

  // 8l. Assembled panel HTML smoke test across AGY, Codex, and WorkBuddy (placeholders, zero external URLs, vm.Script syntax)
  const { createPanelHtmlAssembler } = await importRel('lib/panel-assembler.mjs');
  for (const host of [
    { name: 'agy', shimPath: '' },
    { name: 'codex', shimPath: path.join(ROOT, 'codex', 'mcp-app-shim.js') },
    { name: 'workbuddy', shimPath: path.join(ROOT, 'workbuddy', 'mcp-app-shim.js') }
  ]) {
    const html = createPanelHtmlAssembler({ repoRoot: ROOT, shimPath: host.shimPath })();
    assert(!/\/\*\s*__OUTLINE_/.test(html), `${host.name} assembled HTML has unresolved __OUTLINE_ placeholder`);
    const extUrls = [...html.replaceAll('xmlns="http://www.w3.org/2000/svg"', '').matchAll(/https?:\/\/([^\s"'`/:)>]+)/g)]
      .map((m) => m[1])
      .filter((h) => h !== '127.0.0.1' && h !== 'localhost');
    assert.deepEqual(extUrls, [], `${host.name} assembled HTML contains unexpected external URL(s): ${extUrls.join(', ')}`);
    if (host.shimPath) {
      assert(!html.includes('<script src="/preload.js"></script>'), `${host.name} assembled HTML must inline shim in place of /preload.js`);
    }
    let scriptCount = 0;
    for (const m of html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)) {
      scriptCount += 1;
      new vm.Script(m[1], { filename: `${host.name}-panel-script-${scriptCount}.js` });
    }
    assert(scriptCount >= 1, `${host.name} assembled HTML must contain at least one inline <script>`);
  }

  // 8m. Video-inspired whiteboard HUD innovations (breadcrumb switcher, filmstrip scrubber, quiet lineage)
  {
    const blMod = await importRel('lib/browser/board-layout.mjs');
    // Lineage BFS: linear + branching + cyclic graph safety
    const linEdges = [
      { id: 'e1', fromNodeId: 'a', toNodeId: 'b' },
      { id: 'e2', fromNodeId: 'b', toNodeId: 'c' },
      { id: 'e3', fromNodeId: 'b', toNodeId: 'd' },
      { id: 'e4', fromNodeId: 'd', toNodeId: 'a' }
    ];
    const lg = blMod.computeLineageGraph(linEdges, 'b');
    assert(lg.lineageNodes.has('a') && lg.lineageNodes.has('b') && lg.lineageNodes.has('c') && lg.lineageNodes.has('d'), 'computeLineageGraph traverses cycle safely');
    assert(lg.upstreamEdgeIds.has('e1') && lg.downstreamEdgeIds.has('e2') && lg.downstreamEdgeIds.has('e3'), 'computeLineageGraph splits upstream & downstream edges');
    assert.deepEqual([...blMod.computeLineageGraph([], 'solo').lineageNodes], ['solo'], 'An isolated card stays highlighted');
    const lgEmpty = blMod.computeLineageGraph(linEdges, '');
    assert.equal(lgEmpty.lineageNodes.size, 0, 'computeLineageGraph returns empty sets for blank targetId');

    // Scrubber ticks across expanded + collapsed blocks & all 5 tones
    const mockVm = {
      blocks: [
        { id: 'blk1', title: 'Explore', colorKey: 'blue', stepIds: ['c1', 'c2', 'c3'] },
        { id: 'blk2', title: 'Ship', colorKey: 'green', stepIds: ['c4', 'c5'] }
      ],
      cards: [
        { id: 'c1', blockId: 'blk1', turn: 1, title: 'Done step', effectiveStatus: 'DONE' },
        { id: 'c2', blockId: 'blk1', turn: 2, title: 'Pivot step', effectiveStatus: 'TODO', stepKind: 'pivot' },
        { id: 'c3', blockId: 'blk1', turn: 3, title: 'Todo step', effectiveStatus: 'TODO' },
        { id: 'c4', blockId: 'blk2', turn: 4, title: 'Active step', effectiveStatus: 'DOING' },
        { id: 'c5', blockId: 'blk2', turn: 5, title: 'Stale step', effectiveStatus: 'DONE', isStale: true }
      ],
      edges: []
    };
    const mockLay = blMod.computeBoardLayout(mockVm, { mode: 'spatial', viewportW: 1200, collapsedBlockIds: ['blk2'] });
    const ticks = blMod.buildScrubberTicks(mockLay, mockVm);
    assert.equal(ticks.length, 4, 'buildScrubberTicks includes 3 expanded cards + 1 collapsed block lead card');
    assert.equal(ticks[0].tone, 'ok');
    assert.equal(ticks[1].tone, 'pivot');
    assert.equal(ticks[2].tone, 'neutral');
    assert.equal(ticks[3].tone, 'attention', 'collapsed block prefers attention card as lead tick');

    // Switcher thumbnail groups normalize miniRects into [0..1]
    const swGroups = blMod.buildSwitcherGroups(mockLay, mockVm);
    assert.equal(swGroups.length, 2);
    assert.equal(swGroups[0].doneCount, 1);
    assert.equal(swGroups[0].openCount, 2);
    assert.equal(swGroups[1].activeCount, 1);
    assert.equal(swGroups[1].attentionCount, 1);
    for (const g of swGroups) {
      assert(g.miniRects.length >= 1, 'switcher group emits at least one thumbnail rect');
      for (const r of g.miniRects) {
        assert(r.x >= 0 && r.x <= 1 && r.y >= 0 && r.y <= 1 && r.w > 0 && r.w <= 1 && r.h > 0 && r.h <= 1, 'thumbnail rect stays normalized in [0..1]');
      }
    }

    // UI wiring assertions in board.js & Shift-Left regression guards
    for (const token of ['computeLineageGraph', 'buildScrubberTicks', 'buildSwitcherGroups', 'data-board-ticks', 'data-board-switcher-toggle', 'data-board-scrub-card', 'data-board-zoom-toggle', 'stepCard']) {
      assert(sidecarBoardJs.includes(token), `board.js wires ${token}`);
    }
    assert(
      sidecarBoardJs.includes('.board-dock > .board-dock-btn[data-board-cmd="fit"]'),
      'board.js selects fitBtn via .board-dock-btn so icon does not overwrite dock-count'
    );
    const sidecarCssForGuard = sidecarStyles;
    assert(
      /\.board-cards-layer\s*\{[^}]*pointer-events:\s*none/.test(sidecarCssForGuard) &&
        /\.board-cards-layer\s*>\s*\*\s*\{[^}]*pointer-events:\s*auto/.test(sidecarCssForGuard),
      'styles.css keeps .board-cards-layer click-through so block headers stay clickable'
    );
    // Regression guards for PR #55 Gemini review fixes:
    // (1) buildSwitcherGroups aligns doneCount with classifyCardTone ('ok' includes status:'DONE' & verifiedByCommand)
    const parityVm = {
      blocks: [{ id: 'pb1', title: 'Parity', colorKey: 'green', stepIds: ['p1', 'p2', 'p3'] }],
      cards: [
        { id: 'p1', blockId: 'pb1', turn: 1, title: 'Status-only done', status: 'DONE' },
        { id: 'p2', blockId: 'pb1', turn: 2, title: 'Verified todo', effectiveStatus: 'TODO', verifiedByCommand: true, isStale: false },
        { id: 'p3', blockId: 'pb1', turn: 3, title: 'Plain todo', effectiveStatus: 'TODO' }
      ],
      edges: []
    };
    const parityGroups = blMod.buildSwitcherGroups(blMod.computeBoardLayout(parityVm, { mode: 'vertical', viewportW: 400 }), parityVm);
    assert.equal(parityGroups[0].doneCount, 2, 'buildSwitcherGroups counts status:DONE and verifiedByCommand under doneCount');
    assert.equal(parityGroups[0].openCount, 1, 'buildSwitcherGroups keeps non-ok todo under openCount');
    // (1b) Scheme B trajectory beats preserve cognitive primitives & real turn depth scaling
    const trajVm = {
      boardKind: 'global',
      blocks: [
        { id: 'tb-1', title: 'Deep', turnRange: '16t', sourceSessionId: 'ts-1', stepIds: ['tc-1', 'tc-2', 'tc-3'] },
        { id: 'tb-2', title: 'Stage', turnRange: '#12–#17', sourceSessionId: 'ts-2', stepIds: ['tc-4'] },
        { id: 'tb-3', title: 'Short', turnRange: '4t', sourceSessionId: 'ts-3', stepIds: ['tc-5'] }
      ],
      cards: [
        { id: 'tc-1', blockId: 'tb-1', turn: 1, title: 'Pivot done', status: 'DONE', stepKind: 'pivot' },
        { id: 'tc-2', blockId: 'tb-1', turn: 2, title: 'Chosen', status: 'DONE', decisionChoices: [{ chosen: 'A', rejected: ['B'] }] },
        { id: 'tc-3', blockId: 'tb-1', turn: 3, title: 'Fork', status: 'DOING', isBranch: true },
        { id: 'tc-4', blockId: 'tb-2', turn: 12, title: 'Q', status: 'TODO', stepKind: 'question' },
        { id: 'tc-5', blockId: 'tb-3', turn: 1, title: 'S', status: 'DONE' }
      ],
      edges: [],
      pivots: []
    };
    const trajGroups = blMod.buildSwitcherGroups(blMod.computeBoardLayout(trajVm, { mode: 'spatial', viewportW: 840 }), trajVm);
    assert.equal(trajGroups[0].beats[0].kind, 'pivot', 'Completed pivot stays pivot beat instead of being masked by DONE');
    assert.equal(trajGroups[0].beats[0].cardId, 'tc-1', 'Trajectory beat carries real cardId');
    assert.equal(trajGroups[0].beats[0].turn, 1, 'Trajectory beat carries turn number');
    assert.equal(trajGroups[0].beats[0].title, 'Pivot done', 'Trajectory beat carries card title');
    assert(trajGroups[0].beats[0].y < 0.35, 'First pivot beat bends trajectory upward');
    assert.equal(trajGroups[0].beats[1].kind, 'decision', 'decisionChoices emits decision beat');
    assert.equal(trajGroups[0].beats[2].branch, true, 'isBranch emits branch twig flag');
    assert.equal(trajGroups[0].turnDepth, 16, 'Parses 16t real turnDepth');
    assert.equal(trajGroups[0].depthRatio, 1, 'Deepest group scales depthRatio to 1');
    assert.equal(trajGroups[1].turnDepth, 6, 'Parses #12–#17 span into turnDepth=6');
    assert.equal(trajGroups[1].depthLabel, '#12–17', 'Compacts stage range label to #12–17');
    assert.equal(trajGroups[2].depthRatio, 0.25, 'Short 4t session scales proportionally to 0.25');
    // (2) Tick track scrolls cleanly on long sessions & maps pointer via rendered tick centers
    assert(/\.board-tick-track\s*\{[^}]*overflow-x:\s*auto/.test(sidecarCssForGuard), 'styles.css allows horizontal scrolling on .board-tick-track');
    assert(sidecarBoardJs.includes("dom.ticksTrack.querySelectorAll('[data-tick-idx]')"), 'board.js matches tick index from rendered tick centers');
    // (3) Dead scrubDragMoved removed
    assert(!sidecarBoardJs.includes('scrubDragMoved'), 'board.js removes unused scrubDragMoved variable');

    // (4) DSH ThoughtBoard 1:1 parity checks
    const dshClientSrcForParity = fs.readFileSync(path.join(ROOT, 'dsh/dsh-client.js'), 'utf8');
    assert(/\.dsh-ol-board-cards\s*\{[^}]*pointer-events:\s*none/.test(dshClientSrcForParity), 'DSH keeps .dsh-ol-board-cards click-through');
    assert(/\.dsh-ol-board-ticks\s*\{[^}]*overflow-x:\s*auto/.test(dshClientSrcForParity), 'DSH tick track supports horizontal scroll');
    assert(dshClientSrcForParity.includes('.dsh-ol-board-cmdbar') && dshClientSrcForParity.includes('.dsh-ol-board-ipivot'), 'DSH renders unified dark-frosted command bar and inline pivot strips');
    assert(dshClientSrcForParity.includes('@container dsh-ol-shell (max-width: 600px)'), 'DSH unified command bar wraps cleanly on narrow viewports');
    assert(!dshClientSrcForParity.includes('.dsh-ol-board-quickhud') && !dshClientSrcForParity.includes('.dsh-ol-board-pfloat'), 'DSH removes colliding detached quickhud and light pfloat');
    assert(dshClientSrcForParity.includes("closest('.dsh-ol-board-swpop, .dsh-ol-board-zpop, .dsh-ol-board-lrail')"), 'DSH guards wheel events inside unified overview sheet, zoom popover, and left rail');
    assert(dshClientSrcForParity.includes('.dsh-ol-board-lrail') && dshClientSrcForParity.includes('.dsh-ol-board-dhandle') && dshClientSrcForParity.includes('.dsh-ol-board-dockwrap.revealed') && dshClientSrcForParity.includes('.dsh-ol-board-thandle') && dshClientSrcForParity.includes('.dsh-ol-board-hudbar.revealed'), 'DSH includes persistent left rail, top/bottom handles, and auto-hide HUD CSS parity');
    assert(dshClientSrcForParity.includes('computeDockRevealState') && dshClientSrcForParity.includes('computeTopHudRevealState') && dshClientSrcForParity.includes('computeLeftRailTopOffset') && dshClientSrcForParity.includes('computeLeftRailClearance') && dshClientSrcForParity.includes('selectActiveBlock'), 'DSH wires persistent rail, top/bottom auto-hide helpers, and real-time block sync');
    assert(dshClientSrcForParity.includes("'data-dsh-beat-card': b.cardId") && dshClientSrcForParity.includes('focusCard(b.cardId)'), 'DSH trajectory beats are individually clickable and jump to card');
    assert(dshClientSrcForParity.includes('scrubDragRef.current === null') && dshClientSrcForParity.includes('setPointerCapture(ev.pointerId)'), 'DSH scrubber drag checks strict null and captures pointer');
    assert(/dsh-ol-board-swrow[\s\S]{0,360}onKeyDown:/.test(dshClientSrcForParity), 'DSH switcher rows support keyboard Enter/Space activation');
    assert(!/\.dsh-ol-board-scrub\s*\{[^}]*transition:\s*left/.test(dshClientSrcForParity), 'DSH scrub preview removes redundant transition: left');
    assert(dshClientSrcForParity.includes('computeLineageGraph') && dshClientSrcForParity.includes('buildScrubberTicks') && dshClientSrcForParity.includes('buildSwitcherGroups'), 'DSH exports and wires all 3 board-layout HUD helpers');
    const prevWin = globalThis.window;
    let dshMod = null;
    globalThis.window = {
      __ModuleLoader__: { load: (def) => { dshMod = def; } },
      localStorage: { getItem: () => null, setItem: () => {} },
      matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
      addEventListener: () => {},
      removeEventListener: () => {}
    };
    try {
      const fakeReq = (name) => name === 'react'
        ? { Component: class {}, createElement: () => null, Fragment: 'f', useState: () => [null, () => {}], useEffect: () => {}, useMemo: (fn) => fn(), useRef: () => ({ current: null }), useCallback: (fn) => fn }
        : {};
      new vm.Script(dshClientSrcForParity, { filename: 'dsh-client.js' }).runInThisContext();
      const loaded = dshMod.factory(fakeReq);
      const dshBl = loaded.BOARD_LAYOUT_HELPERS;
      assert.deepEqual(
        Array.from(dshBl.computeLineageGraph(linEdges, 'b').lineageNodes).sort(),
        Array.from(lg.lineageNodes).sort(),
        'DSH computeLineageGraph matches lib/browser/board-layout.mjs'
      );
      assert.deepEqual(dshBl.buildScrubberTicks(mockLay, mockVm), ticks, 'DSH buildScrubberTicks matches lib/browser/board-layout.mjs');
      assert.deepEqual(dshBl.buildSwitcherGroups(mockLay, mockVm), swGroups, 'DSH buildSwitcherGroups matches lib/browser/board-layout.mjs');
    } finally {
      globalThis.window = prevWin;
    }
  }

  // 8n. Antigravity left-sidebar /board entrypoint & surface injection
  {
    const scJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/sidecar.json'), 'utf8'));
    const entrypoints = (scJson.ui_config && scJson.ui_config.views || []).map((v) => `${v.entrypoint}:${v.path}`);
    assert(entrypoints.includes('SIDECAR_UI_ENTRYPOINT_AUX_PANE:/'), 'sidecar.json keeps AUX_PANE at /');
    assert(entrypoints.includes('SIDECAR_UI_ENTRYPOINT_SIDEBAR:/board'), 'sidecar.json registers SIDEBAR whiteboard at /board');

    const defaultHtml = agyMainMod.readIndexHtml();
    const sidebarBoardHtml = agyMainMod.readIndexHtml({ surface: 'sidebar-board' });
    assert(!defaultHtml.includes("window.__OUTLINE_SIDECAR_SURFACE__ = 'sidebar-board'"), 'default / HTML omits sidebar-board surface injection');
    assert(sidebarBoardHtml.includes("window.__OUTLINE_SIDECAR_SURFACE__ = 'sidebar-board'"), '/board HTML injects sidebar-board surface flag');
    assert(sidecarApp.includes('state.drilledSessionId === cleanId'), 'IS_SIDEBAR_BOARD host bind keeps global view unless actively drilled');
    assert(/if \(IS_SIDEBAR_BOARD && state\.viewMode === 'global'\) \{\s*state\.drilledSessionId = '';\s*stopLivePoll\(\);/.test(sidecarApp), 'applyBoundConversationId clears drilledSessionId and stops live poll when returning to global');
    assert(/addEventListener\('focus'[\s\S]{0,220}\(IS_SIDEBAR_BOARD \|\| state\.globalScope === 'split'\) && state\.viewMode === 'global'[\s\S]{0,160}fetchGlobalOutline\(\)/.test(sidecarApp), 'focus handler refreshes global board instead of polling single session in sidebar global and split modes');
    assert(sidecarApp.includes("addEventListener('visibilitychange', onVisibilityChange)") && /function onVisibilityChange\(\)[\s\S]{0,240}IS_SIDEBAR_BOARD && state\.viewMode === 'global'[\s\S]{0,900}stopLivePoll\(\)/.test(sidecarApp), 'visibilitychange handler keeps live poll stopped in sidebar global mode');
    assert(sidecarApp.includes("IS_SIDEBAR_BOARD && state.viewMode === 'global'"), 'IS_SIDEBAR_BOARD startup loads global outline even when conversationId is present');
    const sidecarMainSrcForBoard = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/main.mjs'), 'utf8');
    assert(sidecarMainSrcForBoard.includes("url.pathname === '/board/'") && sidecarApp.includes("location.pathname === '/board/'"), '/board/ trailing slash stays compatible');
  }

  // 8o. Adaptive initial auto-fit, column packing & viewport space utilization
  {
    const blMod = await importRel('lib/browser/board-layout.mjs');
    const makeFitVm = (numBlocks, cardsPerBlock, opts = {}) => {
      const blocks = [];
      const cards = [];
      const edges = [];
      let turn = 1;
      for (let b = 0; b < numBlocks; b += 1) {
        const bid = `fb-${b + 1}`;
        const stepIds = [];
        const nCards = Array.isArray(cardsPerBlock) ? cardsPerBlock[b % cardsPerBlock.length] : cardsPerBlock;
        for (let c = 0; c < nCards; c += 1) {
          const cid = `fc-${b + 1}-${c + 1}`;
          stepIds.push(cid);
          cards.push({
            id: cid,
            blockId: bid,
            turn: turn++,
            title: `步骤标题 ${b + 1}.${c + 1}`,
            conclusion: c % 2 === 0 ? '简明扼要的阶段性结论描述' : '',
            why: c === 1 ? '转向理由' : '',
            effectiveStatus: b === numBlocks - 1 && c === nCards - 1 ? 'DOING' : 'DONE',
            salience: 'spine',
            touchedFiles: ['a.mjs']
          });
        }
        blocks.push({ id: bid, title: `阶段 ${b + 1}`, colorKey: 'blue', stepIds, isActive: b === numBlocks - 1 });
        if (opts.shortSkipLabel && stepIds.length >= 3) {
          edges.push({ id: `fskip-${b}`, fromNodeId: stepIds[0], toNodeId: stepIds[2], type: 'pivots_to', isSemantic: true, label: '方案B' });
        }
      }
      return {
        boardKind: opts.isGlobal ? 'global' : 'session',
        blocks,
        cards,
        edges,
        activeBlockId: blocks[blocks.length - 1].id,
        outcome: opts.withOutcome === false ? null : {
          decisions: [{ nodeId: cards[0].id, turn: 1, title: '定论 A' }, { nodeId: cards[Math.min(1, cards.length - 1)].id, turn: 2, title: '定论 B' }],
          files: ['a.mjs', 'b.mjs'],
          totalFilesCount: 2,
          artifacts: [],
          deliverableRefs: ['PR #1'],
          openItems: [{ nodeId: cards[0].id, turn: 1, text: '待确认' }],
          verifiedCount: 1,
          staleCount: 0
        }
      };
    };

    const assertNoOutcomeOverlap = (lay, label) => {
      if (!lay.outcomeRect) return;
      const o = lay.outcomeRect;
      for (const b of lay.blocks) {
        const hit = o.x < b.x + b.w && o.x + o.w > b.x && o.y < b.y + b.h && o.y + o.h > b.y;
        assert.equal(hit, false, `${label}: outcomeRect overlaps block ${b.id}`);
      }
      for (const c of lay.cards) {
        const hit = o.x < c.x + c.w && o.x + o.w > c.x && o.y < c.y + c.h && o.y + o.h > c.y;
        assert.equal(hit, false, `${label}: outcomeRect overlaps card ${c.id}`);
      }
    };

    // 1. Wide 1440x820, 4-block board picks 4 cols with crisp zoom & high width fill
    const vm4 = makeFitVm(4, [3, 3, 3, 3]);
    const lay4 = blMod.computeBoardLayout(vm4, { mode: 'auto', viewportW: 1440, viewportH: 820, includeOutcome: true });
    assert.equal(lay4.cols, 4, '1440x820 4-block board selects 4 columns');
    assertNoOutcomeOverlap(lay4, '4-block');
    const cam4 = blMod.fitBoardCamera(lay4, 1440, 820);
    assert(cam4.zoom >= 0.90, `4-block zoom should be >= 0.90, got ${cam4.zoom}`);
    assert((lay4.contentBounds.width * cam4.zoom) / (1440 - 32) >= 0.85, '4-block fills >= 85% available width');

    // 2. Wide 1440x820, 9-block & 12-block Global Board: >=5 cols, above overview LOD, zero top-clip
    const vm9 = makeFitVm(9, [4, 3, 3, 4, 2, 3, 3, 2, 3], { isGlobal: true });
    const lay9 = blMod.computeBoardLayout(vm9, { mode: 'auto', viewportW: 1440, viewportH: 820, includeOutcome: true });
    assert(lay9.cols >= 5, `9-block global board should pick >=5 cols, got ${lay9.cols}`);
    assertNoOutcomeOverlap(lay9, '9-block-global');
    const cam9 = blMod.fitBoardCamera(lay9, 1440, 820, { isGlobal: true });
    assert(cam9.zoom >= 0.60, `9-block global zoom should stay >= 0.60 (above overview LOD), got ${cam9.zoom}`);
    assert((lay9.contentBounds.width * cam9.zoom) / (1440 - 32) >= 0.85, '9-block global fills >= 85% available width');
    assert(cam9.y + lay9.contentBounds.y * cam9.zoom >= 52 - 1, '9-block global Row 1 never clips above safeTop');

    const vm12 = makeFitVm(12, [4, 3, 3, 4, 2, 3, 3, 2, 3, 4, 2, 3], { isGlobal: true });
    const lay12 = blMod.computeBoardLayout(vm12, { mode: 'auto', viewportW: 1440, viewportH: 820, includeOutcome: true });
    assert(lay12.cols >= 5, `12-block global board should pick >=5 cols, got ${lay12.cols}`);
    assertNoOutcomeOverlap(lay12, '12-block-global');
    const cam12 = blMod.fitBoardCamera(lay12, 1440, 820, { isGlobal: true });
    assert(cam12.zoom >= 0.60, `12-block global zoom should stay >= 0.60, got ${cam12.zoom}`);
    assert((lay12.contentBounds.width * cam12.zoom) / (1440 - 32) >= 0.85, '12-block global fills >= 85% available width');
    assert(cam12.y + lay12.contentBounds.y * cam12.zoom >= 52 - 1, '12-block global Row 1 never clips above safeTop');

    // 3. Split-pane 660x820, 3-block board picks 2 cols with readable zoom >= 0.80
    const vm3 = makeFitVm(3, [3, 3, 3]);
    const lay3 = blMod.computeBoardLayout(vm3, { mode: 'auto', viewportW: 660, viewportH: 820, includeOutcome: true });
    assert.equal(lay3.cols, 2, '660x820 3-block split-pane picks 2 columns');
    assertNoOutcomeOverlap(lay3, 'split-3');
    const cam3 = blMod.fitBoardCamera(lay3, 660, 820);
    assert(cam3.zoom >= 0.80, `660x820 3-block zoom should be >= 0.80, got ${cam3.zoom}`);

    // 4. Small 2-block + outcome on 1280x780 scales up cleanly (<= 1.25) with zero overlap
    const vm2 = makeFitVm(2, [3, 2]);
    const lay2 = blMod.computeBoardLayout(vm2, { mode: 'auto', viewportW: 1280, viewportH: 780, includeOutcome: true });
    assertNoOutcomeOverlap(lay2, 'small-2');
    const cam2 = blMod.fitBoardCamera(lay2, 1280, 780);
    assert(cam2.zoom > 1.0 && cam2.zoom <= 1.25, `Small 2-block zoom should be in (1.0, 1.25], got ${cam2.zoom}`);
    assert((lay2.contentBounds.width * cam2.zoom) / (1280 - 32) >= 0.75, 'Small 2-block fills >= 75% available width');

    // 5. Skinny tall 1-block board on 1440x820 keeps readable zoom floor >= 0.72
    const vm1 = makeFitVm(1, [14], { withOutcome: false });
    const lay1 = blMod.computeBoardLayout(vm1, { mode: 'auto', viewportW: 1440, viewportH: 820 });
    const cam1 = blMod.fitBoardCamera(lay1, 1440, 820);
    assert(cam1.zoom >= 0.72, `Skinny tall 1-block zoom floor should be >= 0.72, got ${cam1.zoom}`);

    // 6. Narrow vertical 380x760 with short detour label fills >= 82% width
    const vmV = makeFitVm(2, [3, 3], { shortSkipLabel: true });
    const layV = blMod.computeBoardLayout(vmV, { mode: 'auto', viewportW: 380, viewportH: 760, includeOutcome: true });
    assert.equal(layV.mode, 'vertical');
    const camV = blMod.fitBoardCamera(layV, 380, 760);
    assert((layV.contentBounds.width * camV.zoom) / 380 >= 0.82, 'Narrow vertical board with short detour label fills >= 82% width');

    // 7. DSH BOARD_LAYOUT_HELPERS parity on adaptive computeBoardLayout & fitBoardCamera
    const prevWinFit = globalThis.window;
    let dshModFit = null;
    globalThis.window = {
      __ModuleLoader__: { load: (def) => { dshModFit = def; } },
      localStorage: { getItem: () => null, setItem: () => {} },
      matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
      addEventListener: () => {},
      removeEventListener: () => {}
    };
    try {
      const fakeReq = (name) => name === 'react'
        ? { Component: class {}, createElement: () => null, Fragment: 'f', useState: () => [null, () => {}], useEffect: () => {}, useMemo: (fn) => fn(), useRef: () => ({ current: null }), useCallback: (fn) => fn }
        : {};
      new vm.Script(dshClientJs, { filename: 'dsh-client.js' }).runInThisContext();
      const dshBl = dshModFit.factory(fakeReq).BOARD_LAYOUT_HELPERS;
      assert.equal(typeof dshBl.fitBoardCamera, 'function', 'DSH exports fitBoardCamera');
      const dshLay9 = dshBl.computeBoardLayout(vm9, { mode: 'auto', viewportW: 1440, viewportH: 820, includeOutcome: true });
      assert.equal(dshLay9.cols, lay9.cols, 'DSH cols matches board-layout.mjs');
      assert.deepEqual(dshLay9.contentBounds, lay9.contentBounds, 'DSH contentBounds matches board-layout.mjs');
      assert.deepEqual(
        dshBl.fitBoardCamera(dshLay9, 1440, 820, { isGlobal: true }),
        cam9,
        'DSH fitBoardCamera matches board-layout.mjs'
      );
    } finally {
      globalThis.window = prevWinFit;
    }

    // 8. Source wiring guards
    assert(sidecarBoardJs.includes('fitBoardCamera') && sidecarBoardJs.includes('userAdjustedCamera') && sidecarBoardJs.includes('viewportH'), 'board.js wires fitBoardCamera, userAdjustedCamera, and viewportH');
    assert(sidecarBoardJs.includes('boardFilterKey') && sidecarApp.includes('boardFilterKey'), 'sidecar resets global board fit on boardFilterKey change');
    assert(dshClientJs.includes('fitBoardCamera') && dshClientJs.includes('userAdjustedCamRef') && dshClientJs.includes('viewportH'), 'dsh-client.js wires fitBoardCamera, userAdjustedCamRef, and viewportH');
    assert(dshClientJs.includes('global:${sessionId || \'\'}:${globalScope}:${globalTimeWindow}:${globalFilter}'), 'dsh-client.js resets global board fit on filter change');
  }

  // 8p. Heptabase-style zoom-adaptive semantic density thresholds & CSS/DOM wiring
  {
    const blMod = await importRel('lib/browser/board-layout.mjs');
    const expectedTiers = [
      [0.45, 'overview'],
      [0.60, 'overview'],
      [0.70, 'mid'],
      [0.85, 'mid'],
      [0.90, 'detail'],
      [1.0, 'detail'],
      [1.35, 'closeup'],
      [1.5, 'closeup']
    ];
    for (const [z, tier] of expectedTiers) {
      assert.equal(blMod.getZoomTier(z), tier, `board-layout getZoomTier(${z}) === ${tier}`);
    }

    const prevWinLod = globalThis.window;
    let dshModLod = null;
    globalThis.window = {
      __ModuleLoader__: { load: (def) => { dshModLod = def; } },
      localStorage: { getItem: () => null, setItem: () => {} },
      matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
      addEventListener: () => {},
      removeEventListener: () => {}
    };
    try {
      const fakeReq = (name) => name === 'react'
        ? { Component: class {}, createElement: () => null, Fragment: 'f', useState: () => [null, () => {}], useEffect: () => {}, useMemo: (fn) => fn(), useRef: () => ({ current: null }), useCallback: (fn) => fn }
        : {};
      new vm.Script(dshClientJs, { filename: 'dsh-client.js' }).runInThisContext();
      const dshBl = dshModLod.factory(fakeReq).BOARD_LAYOUT_HELPERS;
      for (const [z, tier] of expectedTiers) {
        assert.equal(dshBl.getZoomTier(z), tier, `DSH getZoomTier(${z}) === ${tier}`);
      }
    } finally {
      globalThis.window = prevWinLod;
    }

    const sidecarCss = sidecarStyles;
    for (const tok of ['--board-zoom', 'is-zoom-macro', 'is-short-card', '--card-st-color', 'is-out-deliv']) {
      assert(sidecarBoardJs.includes(tok), `board.js wires ${tok}`);
    }
    assert(sidecarCss.includes('is-zoom-macro') && sidecarCss.includes('is-zoom-closeup') && sidecarCss.includes('board-card-closeup') && sidecarCss.includes('is-short-card') && sidecarCss.includes('is-out-deliv'), 'styles define 5-tier semantic zoom including closeup interior');
    assert(sidecarBoardJs.includes('is-zoom-closeup') && sidecarBoardJs.includes('board-card-closeup'), 'thought-board-canvas.js wires closeup zoom tier and card interior');
    assert(sidecarCss.includes('.board-closeup-open + .board-closeup-open') && !sidecarCss.includes('.board-closeup-open:nth-of-type'), 'closeup keeps first open item visible even when preceded by reasoningPreview div');
    assert(!sidecarCss.includes('opacity: 0.08'), 'styles.css removes faint opacity:0.08 ghost text in overview');
    assert(/\.board-viewport\.is-zoom-overview \.board-card-head,[\s\S]{0,260}display:\s*none/.test(sidecarCss), 'styles.css hides card head/conc/cue/foot with display:none in overview');

    for (const tok of ['--board-zoom', 'zoom-macro', 'zoom-closeup', 'dsh-ol-board-closeup', 'short-card', '--card-st-color', 'osec-deliv', 'osec-open']) {
      assert(dshClientJs.includes(tok), `dsh-client.js wires ${tok}`);
    }
    assert(dshClientJs.includes('.dsh-ol-board-copen + .dsh-ol-board-copen') && !dshClientJs.includes('.dsh-ol-board-copen:nth-of-type'), 'dsh-client.js closeup keeps first open item visible even when preceded by reasoningPreview div');
    assert(/\.sub-conclusion\s*\{[^}]*max-width:\s*var\(--measure-prose\)/.test(sidecarStyles), 'sidecar .sub-conclusion enforces --measure-prose');
    assert(/\.dsh-ol-sconc\s*\{[^}]*max-width:\s*var\(--dsh-ol-measure-prose\)/.test(dshClientJs), 'DSH .dsh-ol-sconc enforces --dsh-ol-measure-prose');
    assert(/\.evidence-file-btn\s*\{[^}]*text-overflow:\s*ellipsis/.test(sidecarStyles) && !/\.evidence-file-btn\s*\{[^}]*word-break:\s*break-all/.test(sidecarStyles), 'sidecar .evidence-file-btn truncates cleanly with ellipsis');
    assert(/\.dsh-ol-evfile\s*\{[^}]*text-overflow:\s*ellipsis/.test(dshClientJs) && !/\.dsh-ol-evfile\s*\{[^}]*word-break:\s*break-all/.test(dshClientJs), 'DSH .dsh-ol-evfile truncates cleanly with ellipsis');
    assert(/\.board-closeup-file\s*>\s*span\s*\{[^}]*text-overflow:\s*ellipsis/.test(sidecarStyles), 'sidecar .board-closeup-file > span truncates cleanly with ellipsis');
    assert(/\.dsh-ol-board-cfile\s*>\s*span\s*\{[^}]*text-overflow:\s*ellipsis/.test(dshClientJs), 'DSH .dsh-ol-board-cfile > span truncates cleanly with ellipsis');
    assert(/\.node-card\.density-3\s*\{[^}]*border-color:\s*transparent/.test(sidecarStyles), 'sidecar .node-card.density-3 uses borderless surface layering');
    assert(/\.dsh-ol-ncard\.d3\s*\{[^}]*border-color:\s*transparent/.test(dshClientJs), 'DSH .dsh-ol-ncard.d3 uses borderless surface layering');
    assert(/\.qa-tag\s*\{[^}]*border:\s*none/.test(sidecarStyles), 'sidecar .qa-tag uses borderless tonal pill');
    assert(/\.dsh-ol-qa-tag\s*\{[^}]*border:\s*none/.test(dshClientJs), 'DSH .dsh-ol-qa-tag uses borderless tonal pill');
    assert(!dshClientJs.includes('opacity: 0.08'), 'dsh-client.js removes faint opacity:0.08 ghost text in overview');
    assert(/\.dsh-ol-board-vp\.zoom-overview \.dsh-ol-board-chead,[\s\S]{0,260}display:\s*none/.test(dshClientJs), 'dsh-client.js hides card head/conc/cue/foot with display:none in overview');
  }

  // 8q. Performance & caching regressions (incremental AGY transcript, stat-first global discovery,
  //     branch & WorkBuddy stat-sig caches, readonly session/payload cache, frontend short-circuit & bounded storage)
  {
    const fsUtilsMod = await importRel('lib/fs-utils.mjs');
    const agyParserMod = await importRel('lib/parsers/agy-transcript.mjs');
    const agyBranchesMod = await importRel('agy/agy-branches.mjs');
    const gDiscMod = await importRel('lib/global-discovery.mjs');
    const sessionStoreMod = await importRel('lib/session-store.mjs');
    const wbDbMod = await importRel('workbuddy/workbuddy-db.mjs');
    const agyMainMod = await importRel('sidecars/outline_pane/main.mjs');

    // 1. createLruCache evicts least-recently-used key
    const lru = fsUtilsMod.createLruCache(2);
    lru.set('a', 1);
    lru.set('b', 2);
    assert.equal(lru.get('a'), 1, 'LRU get returns value and refreshes recency');
    lru.set('c', 3);
    assert.equal(lru.has('b'), false, 'LRU evicts least recently used entry');
    assert.equal(lru.get('a'), 1);
    assert.equal(lru.get('c'), 3);

    // 2. Incremental AGY transcript parser strictly matches full string parse across append, partial line, hit, truncate, overwrite
    const perfTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ol-perf-test-'));
    try {
      const trPath = path.join(perfTmp, 'transcript.jsonl');
      const line1 = JSON.stringify({ type: 'USER_INPUT', source: 'USER_EXPLICIT', created_at: '2026-01-01T00:00:01Z', content: '<USER_REQUEST>Fix caching</USER_REQUEST>' });
      const longThink = `${'a'.repeat(500)} 问题在于重复全量解析，因此决定改为增量追加缓存。 ${'b'.repeat(900)}`;
      const line2 = JSON.stringify({
        type: 'PLANNER_RESPONSE',
        created_at: '2026-01-01T00:00:02Z',
        input_tokens: 1200,
        cache_read_tokens: 300,
        thinking: longThink,
        content: 'Editing file now.',
        tool_calls: [
          { name: 'read_file', args: { Path: '/repo/ignored.txt' } },
          { name: 'write_file', args: { Path: '"/repo/src/cache.mjs"' } },
          { name: 'run_command', args: { CommandLine: '"npm test"' } },
          { name: 'invoke_subagent', args: { Role: '"Reviewer"', TypeName: '"research"', Model: '"flash"', Prompt: '"Check diff"' } }
        ]
      });
      const g1 = JSON.stringify({ type: 'GENERIC', status: 'DONE', content: 'huge read_file payload '.repeat(20) });
      const g2 = JSON.stringify({ type: 'GENERIC', status: 'DONE', content: 'Wrote file successfully.' });
      const g3 = JSON.stringify({ type: 'GENERIC', status: 'DONE', content: `${'log\n'.repeat(100)}Command exited with code 0\n` });
      const g4 = JSON.stringify({ type: 'GENERIC', status: 'DONE', content: '{"conversationId":"sub-11111111"}' });

      const step1 = `${[line1, line2, g1, g2, g3, g4].join('\n')}\n`;
      fs.writeFileSync(trPath, step1, 'utf8');
      const r1Inc = agyParserMod.parseAntigravityTranscriptFileWithSignals(trPath, ['/repo']);
      const r1Full = agyParserMod.parseAntigravityTranscriptWithSignals(step1, ['/repo']);
      assert.deepEqual(r1Inc, r1Full, 'Incremental parse matches full parse on initial load');

      // Exact cache hit returns identical object
      const r1Hit = agyParserMod.parseAntigravityTranscriptFileWithSignals(trPath, ['/repo']);
      assert.equal(r1Hit, r1Inc, 'Exact stat hit returns cached result reference');

      // Append trailing line WITHOUT newline (partial write)
      const sysWake = JSON.stringify({ type: 'SYSTEM_MESSAGE', content: 'sender=sub-11111111 content=Review passed cleanly.' });
      const step2 = `${step1}${sysWake.slice(0, 35)}`;
      fs.writeFileSync(trPath, step2, 'utf8');
      const r2Inc = agyParserMod.parseAntigravityTranscriptFileWithSignals(trPath, ['/repo']);
      const r2Full = agyParserMod.parseAntigravityTranscriptWithSignals(step2, ['/repo']);
      assert.deepEqual(r2Inc, r2Full, 'Incremental parse matches full parse with trailing partial line');

      // Complete trailing line and append CHECKPOINT + ERROR_MESSAGE + new turn
      const lineCp = JSON.stringify({ type: 'CHECKPOINT', created_at: '2026-01-01T00:00:05Z', input_tokens: 4000 });
      const lineErr = JSON.stringify({ type: 'ERROR_MESSAGE', error: 'Transient network error' });
      const line3 = JSON.stringify({ type: 'USER_INPUT', source: 'USER_EXPLICIT', created_at: '2026-01-01T00:00:06Z', content: '<USER_REQUEST>Retry tests</USER_REQUEST>' });
      const line4 = JSON.stringify({ type: 'PLANNER_RESPONSE', created_at: '2026-01-01T00:00:07Z', input_tokens: 2000, content: 'All green.' });
      const step3 = `${step1}${sysWake}\n${lineCp}\n${lineErr}\n${line3}\n${line4}\n`;
      fs.writeFileSync(trPath, step3, 'utf8');
      const r3Inc = agyParserMod.parseAntigravityTranscriptFileWithSignals(trPath, ['/repo']);
      const r3Full = agyParserMod.parseAntigravityTranscriptWithSignals(step3, ['/repo']);
      assert.deepEqual(r3Inc, r3Full, 'Incremental parse matches full parse after completing partial line + appending turns/checkpoint/error');

      // Truncate / shrink file -> falls back to full rebuild cleanly
      const step4 = `${line1}\n`;
      fs.writeFileSync(trPath, step4, 'utf8');
      const r4Inc = agyParserMod.parseAntigravityTranscriptFileWithSignals(trPath, ['/repo']);
      const r4Full = agyParserMod.parseAntigravityTranscriptWithSignals(step4, ['/repo']);
      assert.deepEqual(r4Inc, r4Full, 'Incremental parse rebuilds cleanly after truncation');

      // Same-size overwrite with bumped mtime
      const altLine1 = JSON.stringify({ type: 'USER_INPUT', source: 'USER_EXPLICIT', created_at: '2026-01-01T00:00:01Z', content: '<USER_REQUEST>Fix locking</USER_REQUEST>' });
      assert.equal(altLine1.length, line1.length, 'Fixture lengths equal for same-size overwrite test');
      const step5 = `${altLine1}\n`;
      fs.writeFileSync(trPath, step5, 'utf8');
      const future = new Date(Date.now() + 5000);
      fs.utimesSync(trPath, future, future);
      const r5Inc = agyParserMod.parseAntigravityTranscriptFileWithSignals(trPath, ['/repo']);
      const r5Full = agyParserMod.parseAntigravityTranscriptWithSignals(step5, ['/repo']);
      assert.deepEqual(r5Inc, r5Full, 'Incremental parse rebuilds cleanly after same-size overwrite');

      // 3. Branch tail status cache hits & invalidates on update
      const tailRes1 = agyBranchesMod.readTranscriptTailStatus(trPath);
      const tailRes2 = agyBranchesMod.readTranscriptTailStatus(trPath);
      assert.deepEqual(tailRes1, tailRes2);
      const newLine = `${step5}${line4}\n`;
      fs.writeFileSync(trPath, newLine, 'utf8');
      const future2 = new Date(Date.now() + 8000);
      fs.utimesSync(trPath, future2, future2);
      const tailRes3 = agyBranchesMod.readTranscriptTailStatus(trPath);
      assert.equal(tailRes3.status, 'done', 'readTranscriptTailStatus invalidates cache on file change');

      // 4. Stat-first AGY global discovery (40 dirs + synthetic + swarm worker) & discoverSig stability
      const gStore = path.join(perfTmp, 'g-store');
      const gBrain = path.join(perfTmp, 'g-brain');
      fs.mkdirSync(path.join(gStore, 'sessions'), { recursive: true });
      const baseTime = Date.now() - 100000;
      for (let i = 0; i < 40; i += 1) {
        const cid = i === 38 ? 'syn-worker' : i === 39 ? 'swarm-child' : `sess-${String(i).padStart(2, '0')}`;
        const tDir = path.join(gBrain, cid, '.system_generated', 'logs');
        fs.mkdirSync(tDir, { recursive: true });
        const tp = path.join(tDir, 'transcript.jsonl');
        const txt = cid === 'syn-worker'
          ? '{"type":"USER_INPUT","content":"You are an outline organizer"}\n'
          : `{"type":"USER_INPUT","source":"USER_EXPLICIT","content":"task ${i}"}\n`;
        fs.writeFileSync(tp, txt, 'utf8');
        const ts = new Date(baseTime + i * 1000);
        fs.utimesSync(tp, ts, ts);
      }
      let loadCalls = 0;
      const gDisc = gDiscMod.createAgyGlobalDiscovery({
        storeDir: gStore,
        brainDir: gBrain,
        maxSessions: 12,
        loadSession: (id) => { loadCalls += 1; return { conversationId: id, title: id, workspace: '/repo', updatedAt: baseTime, nodes: [{ id: 'n1', turn: 1, title: id }] }; },
        syncSession: null,
        readSwarmParent: (id) => (id === 'swarm-child' ? { coordinatorId: 'sess-00' } : null)
      });
      const gd1 = gDisc();
      assert.equal(gd1.sessions.length, 12, 'Stat-first discovery collects exact maxSessions valid candidates');
      assert.equal(gd1.partialSync, true, 'First pass caps sync at maxSyncPerPoll=6');
      assert(!gd1.sessions.some((s) => s.id === 'syn-worker'), 'Filters synthetic session');
      assert(!gd1.sessions.some((s) => s.id === 'swarm-child'), 'Filters swarm child session');
      assert(gd1.discoverSig && gd1.discoverSig.includes('sess-37'), 'Emits deterministic discoverSig');
      const gd2 = gDisc();
      assert.equal(gd2.partialSync, false, 'Second pass finishes caching remaining candidates');
      const settledLoadCalls = loadCalls;
      const gd3 = gDisc();
      assert.equal(gd3.discoverSig, gd2.discoverSig, 'discoverSig stays stable once settled');
      assert.equal(loadCalls, settledLoadCalls, 'Warm discovery skips loadSession for unchanged candidates');

      // 4b. getPostSyncSig eliminates redundant double-sync when syncCandidate creates/updates session file
      let postSyncCalls = 0;
      const psFileSig = new Map([['ps-1', 't:100']]);
      const psDisc = gDiscMod.createGlobalSessionDiscovery({
        listCandidates: () => [{ id: 'ps-1', mtimeMs: baseTime, sig: psFileSig.get('ps-1') }],
        syncCandidate: (cand) => {
          postSyncCalls += 1;
          psFileSig.set(cand.id, 's:200|t:100');
          return { id: cand.id, title: 'PS', workspace: '/repo', updatedAt: baseTime, nodes: [{ id: 'n1', turn: 1, title: 'A' }] };
        },
        getPostSyncSig: (cand) => psFileSig.get(cand.id) || ''
      });
      const ps1 = psDisc();
      assert.equal(postSyncCalls, 1);
      assert(ps1.discoverSig.includes('s:200|t:100'), 'Emits post-sync sig after syncCandidate writes session');
      const ps2 = psDisc();
      assert.equal(postSyncCalls, 1, 'Does not double-sync candidate whose session file was just written');
      assert.equal(ps2.discoverSig, ps1.discoverSig, 'discoverSig matches immediately on next poll');

      // 4c. Synthetic sessions cached as null still short-circuit subsequent polls until sig changes
      let synCalls = 0;
      let synSig = 'v1';
      const synDisc = gDiscMod.createGlobalSessionDiscovery({
        listCandidates: () => [{ id: 'syn-1', mtimeMs: baseTime, sig: synSig }],
        syncCandidate: () => {
          synCalls += 1;
          return { id: 'syn-1', title: 'You are an outline organizer', workspace: '/repo', updatedAt: baseTime, nodes: [] };
        }
      });
      const sr1 = synDisc();
      assert.equal(sr1.sessions.length, 0, 'Synthetic session is excluded from discovered list');
      assert.equal(synCalls, 1);
      const sr2 = synDisc();
      assert.equal(sr2.sessions.length, 0);
      assert.equal(synCalls, 1, 'Null-cached synthetic session skips syncCandidate for same sig');
      synSig = 'v2';
      synDisc();
      assert.equal(synCalls, 2, 'Synthetic session re-evaluates after sig changes');

      // 5. DSH persisted candidates use the same discovery path as live requests.
      const pStore = path.join(perfTmp, 'p-store');
      fs.mkdirSync(path.join(pStore, 'sessions'), { recursive: true });
      const sMain = path.join(pStore, 'sessions', 'main.json');
      const sSub = path.join(pStore, 'sessions', 'sub.json');
      fs.writeFileSync(sMain, JSON.stringify({ sessionId: 'main', title: 'Main v1', workspace: '/repo', updatedAt: baseTime, nodes: [{ id: 'n1', turn: 1, title: 'A' }] }));
      fs.writeFileSync(sSub, JSON.stringify({ sessionId: 'sub', origin: 'subagent', title: 'Sub', workspace: '/repo', updatedAt: baseTime, nodes: [{ id: 'n1', turn: 1, title: 'B' }] }));
      const discover = gDiscMod.createDshGlobalDiscovery({
        storeDir: pStore,
        loadSession: id => JSON.parse(fs.readFileSync(path.join(pStore, 'sessions', id + '.json'), 'utf8'))
      });
      const pr1 = discover();
      assert.equal(pr1.sessions.length, 1);
      assert.equal(pr1.sessions[0].title, 'Main v1');
      assert(pr1.discoverSig.length > 0);
      fs.writeFileSync(sMain, JSON.stringify({ sessionId: 'main', title: 'Main v2 changed', workspace: '/repo', updatedAt: baseTime + 500, nodes: [{ id: 'n1', turn: 1, title: 'A' }] }));
      const futureP = new Date(Date.now() + 3000);
      fs.utimesSync(sMain, futureP, futureP);
      const pr2 = discover();
      assert.equal(pr2.sessions[0].title, 'Main v2 changed', 'Persisted discovery invalidates cache on file change');

      const replacement = path.join(pStore, 'replacement.json');
      fs.writeFileSync(replacement, fs.readFileSync(sMain, 'utf8').replace('Main v2', 'Main v3'));
      fs.utimesSync(replacement, futureP, futureP);
      fs.renameSync(replacement, sMain);
      assert.equal(discover().sessions[0].title, 'Main v3 changed', 'Same-size atomic replacement with unchanged mtime is visible');

      const { createGlobalBoardService } = await importRel('lib/global-board-service.mjs');
      for (const host of ['agy', 'codex', 'workbuddy', 'dsh']) {
        const service = createGlobalBoardService(host);
        let discoveries = 0;
        const context = {
          discover: opts => { discoveries++; return discover(opts); },
          storeDir: pStore, currentSessionId: 'main', workspace: '/repo'
        };
        const read = query => service.read({ ...context, query });
        const { globalSig } = read({}).value;
        assert.equal(read({ sinceSig: globalSig }).unchanged, true);
        assert(read({ scope: 'all', sinceSig: globalSig }).value);
        assert(!globalSig.includes(pStore));
        assert.equal(read({ scope: 'split', sessionIds: ['main', 'sub'] }).splitUnavailable, true);
        let calls = 0;
        const synthesize = (board, opts) => {
          assert.equal(board.scopeKey, opts.scopeKey);
          assert.equal(opts.storeDir, pStore);
          calls++;
        };
        const refined = await service.act({
          ...context, query: { action: 'synthesize', sinceSig: globalSig }, synthesize
        });
        assert.equal(calls, 1);
        assert.notEqual(refined.value.globalSig, globalSig);
        discoveries = 0;
        const cleared = await service.act({
          ...context, query: { action: 'clear_synthesis', forceSync: true, sinceSig: refined.value.globalSig }
        });
        assert.equal(discoveries, 1, 'Clear only discovers sessions for the result');
        const stale = await service.act({
          ...context, splitLayout: { ids: ['main', 'other'] },
          query: { action: 'clear_synthesis', scope: 'split', scopeKey: 'split:main+old' }
        });
        assert.equal(stale.conflict, true);
        assert.equal(discoveries, 1, 'Stale split clear is rejected before discovery');
        assert(cleared.value.board);
        assert.notEqual(cleared.value.globalSig, refined.value.globalSig);
      }

      // 6. handleGlobalOutlineGet sinceSig negotiation
      const gFull = agyMainMod.handleGlobalOutlineGet({ scope: 'all', timeWindow: '7d', filter: 'all', lang: 'zh' });
      assert.equal(gFull.status, 200);
      assert(typeof gFull.body.value.globalSig === 'string' && gFull.body.value.globalSig.length > 0, 'AGY global outline returns globalSig');
      assert(gFull.body.value.globalSig.includes('|tb:'), 'AGY globalSig includes time-bucket segment');
      const gSame = agyMainMod.handleGlobalOutlineGet({ scope: 'all', timeWindow: '7d', filter: 'all', lang: 'zh', sinceSig: gFull.body.value.globalSig });
      assert.equal(gSame.status, 200);
      assert.equal(gSame.body.unchanged, true, 'AGY global outline returns unchanged: true for matching sinceSig');

      // 7. WorkBuddy stat-sig caches (metaLite + locale)
      const prevWbHome = process.env.OUTLINE_WORKBUDDY_HOME;
      try {
        const wbHome = path.join(perfTmp, 'wb-home');
        const wbProj = path.join(wbHome, 'projects', 'p1');
        fs.mkdirSync(path.join(wbHome, 'app'), { recursive: true });
        fs.mkdirSync(wbProj, { recursive: true });
        fs.writeFileSync(path.join(wbHome, 'app', 'app-config.json'), JSON.stringify({ locale: 'zh-CN' }));
        const wbFile = path.join(wbProj, 'wb-sess-1.jsonl');
        fs.writeFileSync(wbFile, `${JSON.stringify({ type: 'ai-title', aiTitle: 'Title One', cwd: '/repo' })}\n`);
        process.env.OUTLINE_WORKBUDDY_HOME = wbHome;
        assert.equal(wbDbMod.readWorkBuddyHostLocaleInfo().locale, 'zh');
        const wp1 = wbDbMod.probeWorkBuddySessionSync('wb-sess-1');
        assert.equal(wp1.meta.title, 'Title One');
        fs.writeFileSync(path.join(wbHome, 'app', 'app-config.json'), JSON.stringify({ locale: 'en-US' }));
        const futureWb = new Date(Date.now() + 4000);
        fs.utimesSync(path.join(wbHome, 'app', 'app-config.json'), futureWb, futureWb);
        assert.equal(wbDbMod.readWorkBuddyHostLocaleInfo().locale, 'en', 'WorkBuddy locale cache invalidates on config change');
        fs.writeFileSync(wbFile, `${JSON.stringify({ type: 'ai-title', aiTitle: 'Title Two Updated', cwd: '/repo' })}\n`);
        fs.utimesSync(wbFile, futureWb, futureWb);
        const wp2 = wbDbMod.probeWorkBuddySessionSync('wb-sess-1');
        assert.equal(wp2.meta.title, 'Title Two Updated', 'WorkBuddy metaLite cache invalidates on transcript change');
      } finally {
        if (prevWbHome === undefined) delete process.env.OUTLINE_WORKBUDDY_HOME;
        else process.env.OUTLINE_WORKBUDDY_HOME = prevWbHome;
      }

      // 8. Monotonic saveSession updatedAt, loadSessionReadOnly, and WeakMap payload cache safety
      const sStoreDir = path.join(perfTmp, 's-store');
      const pers = sessionStoreMod.createSessionPersistence({
        getStoreDir: () => sStoreDir,
        idField: 'conversationId'
      });
      const synced = sessionStoreMod.createSyncedOutlineStore({
        persistence: pers,
        probeSync: () => ({ sig: '', branchSig: '', combinedSig: '' }),
        readRootsForSync: () => ({ roots: [], meta: null }),
        readTranscriptTurns: () => ({ turns: [] }),
        attachBranches: (t) => t,
        mergeCuratedBranches: (n) => n
      });
      const sObj = pers.makeFallbackSession('mono-1');
      sObj.nodes = [{ id: 't1', turn: 1, parentId: null, kind: 'turn', title: 'Initial' }];
      pers.saveSession(sObj);
      const tA = sObj.updatedAt;
      pers.saveSession(sObj);
      const tB = sObj.updatedAt;
      assert(tB > tA, 'saveSession enforces strictly monotonic updatedAt');
      const ro1 = pers.loadSessionReadOnly('mono-1');
      const ro2 = pers.loadSessionReadOnly('mono-1');
      assert.equal(ro1, ro2, 'loadSessionReadOnly returns shared reference without cloning');
      const pay1 = synced.buildOutlinePayload(ro1, 'all', { includeMarkdown: false });
      const pay2 = synced.buildOutlinePayload(ro1, 'all', { includeMarkdown: false });
      assert.equal(pay1, pay2, 'buildOutlinePayload caches payload for readonly session refs');
      // Mutable custom session object must NOT hit stale cache
      const customObj = pers.loadSession('mono-1');
      const cPay1 = synced.buildOutlinePayload(customObj, 'all', { includeMarkdown: false });
      customObj.nodes[0].title = 'Mutated';
      const cPay2 = synced.buildOutlinePayload(customObj, 'all', { includeMarkdown: false });
      assert.notEqual(cPay1, cPay2, 'Mutable session objects bypass readonly payload cache');
      assert.equal(cPay2.nodes[0].title, 'Mutated');

      // 9. board.js render short-circuit skips duplicate DOM writes when inputs unchanged
      const layoutMod = await importRel('lib/browser/board-layout.mjs');
      const makeEl = () => {
        const listeners = {};
        const classes = new Set();
        return {
          _html: '',
          htmlWrites: 0,
          style: { display: '', setProperty() {}, removeProperty() {} },
          className: '',
          classList: {
            add(c) { classes.add(c); },
            remove(c) { classes.delete(c); },
            contains(c) { return classes.has(c); },
            toggle(c, force) { const next = force === undefined ? !classes.has(c) : Boolean(force); if (next) classes.add(c); else classes.delete(c); return next; }
          },
          clientWidth: 900,
          clientHeight: 600,
          textContent: '',
          attributes: {},
          get innerHTML() { return this._html; },
          set innerHTML(v) { this._html = v; this.htmlWrites += 1; },
          setAttribute(k, v) { this.attributes[k] = v; },
          getAttribute(k) { return this.attributes[k]; },
          querySelector() { return null; },
          querySelectorAll() { return []; },
          addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
          dispatch(ev, evtObj) { (listeners[ev] || []).forEach((fn) => fn(evtObj)); },
          contains() { return false; },
          getBoundingClientRect() { return { top: 0, bottom: 600, left: 0, right: 900, width: 900, height: 600 }; }
        };
      };
      const stageKids = {
        '[data-board-pivot]': makeEl(),
        '[data-board-viewport]': makeEl(),
        '[data-board-world]': makeEl(),
        '[data-board-svg]': makeEl(),
        '[data-board-blocks]': makeEl(),
        '[data-board-edge-labels]': makeEl(),
        '[data-board-cards]': makeEl(),
        '[data-board-hud-bar]': makeEl(),
        '[data-board-top-handle]': makeEl(),
        '[data-board-top-hud]': makeEl(),
        '[data-board-quick-hud]': makeEl(),
        '[data-board-left-rail]': makeEl(),
        '[data-board-empty]': makeEl(),
        '[data-board-dock-handle]': makeEl(),
        '[data-board-controls]': makeEl(),
        '[data-board-dock]': makeEl(),
        '[data-board-ticks]': makeEl(),
        '[data-board-scrub-card]': makeEl(),
        '[data-board-zoom-pop]': makeEl(),
        '[data-board-dock-count]': makeEl(),
        '[data-board-cmd="step-prev"]': makeEl(),
        '[data-board-cmd="step-next"]': makeEl(),
        '[data-board-pct-val]': makeEl(),
        '[data-board-zoom-toggle="1"]': makeEl(),
        '[data-board-zoom-caret]': makeEl(),
        '.board-dock > .board-dock-btn[data-board-cmd="fit"]': makeEl(),
        '[data-board-cmd="toggle-mode"]': makeEl(),
        '[data-board-inspector]': makeEl()
      };
      const fakeStage = {
        ...makeEl(),
        querySelector(sel) { return stageKids[sel] || null; }
      };
      const hudModelModForVm = await importRel('lib/browser/board-hud-model.mjs');
      const boardHudSrc = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/ui/thought-board-hud.js'), 'utf8');
      const boardWin = {
        __OUTLINE_BOARD_LAYOUT__: layoutMod,
        __OUTLINE_BOARD_HUD_MODEL__: hudModelModForVm,
        __OUTLINE_I18N__: null,
        addEventListener() {},
        removeEventListener() {},
        ResizeObserver: undefined
      };
      const boardCtx = vm.createContext({
        window: boardWin,
        document: { addEventListener() {}, removeEventListener() {} },
        requestAnimationFrame: (fn) => { fn(); return 1; },
        setTimeout,
        clearTimeout,
        CSS: undefined,
        innerWidth: 900,
        innerHeight: 600
      });
      new vm.Script(boardHudSrc, { filename: 'thought-board-hud.js' }).runInContext(boardCtx);
      new vm.Script(sidecarBoardJs, { filename: 'board.js' }).runInContext(boardCtx);
      let drillCalled = 0;
      const tb = boardWin.__OUTLINE_BOARD__.createThoughtBoard({
        stageEl: fakeStage,
        escapeHtml: (s) => String(s || ''),
        renderStatusSvg: () => '',
        getStatusMeta: () => ({ color: '#666', label: 'Todo', zhLabel: '待办' }),
        formatTurn: (t) => `#${t}`,
        ICON_PIN_FILLED: '', ICON_STALE: '', ICON_SUBAGENT: '', ICON_SWARM: '',
        ICON_QUOTE: '', ICON_FILE: '', ICON_EXTERNAL: '', ICON_FIT_VIEW: '',
        ICON_ORIENT_VERTICAL: '', ICON_ORIENT_HORIZONTAL: '', ICON_MERMAID: '',
        ICON_COPY: '', ICON_MINUS: '', ICON_PLUS: '', ICON_TARGET: '',
        ICON_CHEVRON_DOWN: '', ICON_CHEVRON_RIGHT: '', ICON_CHEVRON_LEFT: '',
        ICON_CHEVRON_UP: '', ICON_OVERVIEW_EXPAND: '',
        onDrillSession: () => { drillCalled += 1; }
      });
      const sampleBoardVm = {
        boardKind: 'session',
        blocks: [{ id: 'b1', title: 'B1', colorKey: 'blue', stepIds: ['c1'], cardCount: 1 }],
        cards: [{ id: 'c1', turn: 1, blockId: 'b1', title: 'Card 1', effectiveStatus: 'TODO', stepColorKey: 'blue' }],
        edges: [],
        pivots: []
      };
      const renderArgs = {
        board: sampleBoardVm,
        conversationId: 'conv-short',
        sessionTitle: 'Demo',
        lang: 'zh',
        isBound: true,
        nodesCount: 1,
        isFilterActive: false,
        filterStateKey: 'all||',
        matchesCard: () => true
      };
      tb.render(renderArgs);
      assert.equal(stageKids['[data-board-cards]'].htmlWrites, 1, 'First board render writes cards layer once');
      tb.render(renderArgs);
      assert.equal(stageKids['[data-board-cards]'].htmlWrites, 1, 'Duplicate board render with unchanged inputs skips DOM rewrite');
      tb.render({ ...renderArgs, filterStateKey: 'open||' });
      assert.equal(stageKids['[data-board-cards]'].htmlWrites, 2, 'Changing filterStateKey triggers board re-render');

      // 9b. Left-rail beat dock & auto-hide dock VM interaction checks
      const gVm = {
        boardKind: 'global',
        summary: 'Global evo',
        activeBlockId: 'gb1',
        blocks: [
          { id: 'gb1', title: 'S1', workspaceName: 'ws-a', sourceSessionId: 'gs1', stepIds: ['gc1'], cardCount: 1 },
          { id: 'gb2', title: 'S2', workspaceName: 'ws-b', sourceSessionId: 'gs2', stepIds: ['gc2'], cardCount: 1 }
        ],
        cards: [
          { id: 'gc1', turn: 1, blockId: 'gb1', title: 'Card A', effectiveStatus: 'DONE', stepColorKey: 'green' },
          { id: 'gc2', turn: 2, blockId: 'gb2', title: 'Card B', effectiveStatus: 'DOING', stepColorKey: 'blue' }
        ],
        edges: [],
        pivots: []
      };
      tb.render({ ...renderArgs, board: gVm, conversationId: 'conv-g', nodesCount: 2 });
      assert.equal(stageKids['[data-board-hud-bar]'].classList.contains('is-revealed'), false, 'Top HUD starts hidden at rest');
      assert.equal(stageKids['[data-board-controls]'].classList.contains('is-revealed'), false, 'Bottom dock starts hidden at rest');
      assert.equal(stageKids['[data-board-left-rail]'].style.display, 'flex', 'Left rail starts persistently visible on load');
      const mkClick = (matchAttr, val) => ({
        stopPropagation() {},
        preventDefault() {},
        target: { closest: (sel) => (sel.includes(matchAttr) ? { getAttribute: (a) => (a === matchAttr ? val : null) } : null) }
      });
      // Off-handle edge proximity must NOT wake top HUD; direct handle pill hover wakes it
      stageKids['[data-board-viewport]'].dispatch('pointermove', { clientX: 120, clientY: 6 });
      assert.equal(stageKids['[data-board-hud-bar]'].classList.contains('is-revealed'), false, 'Top edge proximity away from pill keeps top HUD hidden');
      stageKids['[data-board-top-handle]'].dispatch('pointerenter', {});
      assert.equal(stageKids['[data-board-hud-bar]'].classList.contains('is-revealed'), true, 'Hovering top handle pill reveals top HUD bar');
      // Expand overview sheet locks top HUD and hides left rail temporarily
      fakeStage.dispatch('click', mkClick('data-board-rail-expand', '1'));
      assert.equal(stageKids['[data-board-hud-bar]'].classList.contains('is-revealed'), true, 'Open Overview Sheet locks top HUD visible');
      assert.equal(stageKids['[data-board-left-rail]'].style.display, 'none', 'Overview Sheet temporarily replaces left rail');
      // Clicking beat dot closes Overview Sheet, restores persistent rail, never calls onDrillSession, shifts camera right
      fakeStage.dispatch('click', mkClick('data-board-beat-card', 'gc2'));
      assert.equal(drillCalled, 0, 'Clicking beat dot never exits global board via onDrillSession');
      assert.equal(stageKids['[data-board-left-rail]'].style.display, 'flex', 'Clicking beat dot restores persistent left sparkline rail');
      assert(stageKids['[data-board-left-rail]'].innerHTML.includes('board-rail-item is-current" data-board-rail-item="gb2"'), 'Left rail highlights gb2 for clicked card gc2');
      const camWithRail = tb.getCamera();
      const layG = tb.getLayoutSnapshot();
      const cardBScreenCenter = camWithRail.x + (layG.cardMap.gc2.x + layG.cardMap.gc2.w / 2) * camWithRail.zoom;
      assert(cardBScreenCenter > 450 + 40, `Focused card center (${cardBScreenCenter.toFixed(1)}) shifts right to clear left rail`);
      // Clicking another block body immediately switches persistent left rail and clears cross-block card selection
      fakeStage.dispatch('click', mkClick('data-board-block', 'gb1'));
      assert(stageKids['[data-board-left-rail]'].innerHTML.includes('board-rail-item is-current" data-board-rail-item="gb1"'), 'Clicking block body gb1 immediately switches left rail highlight to gb1');
      assert.equal(tb.hasInspectorOpen(), false, 'Switching block clears cross-block card inspector');
      // Clicking card gc2 switches rail back to gb2
      fakeStage.dispatch('click', mkClick('data-board-card', 'gc2'));
      assert(stageKids['[data-board-left-rail]'].innerHTML.includes('board-rail-item is-current" data-board-rail-item="gb2"'), 'Clicking card gc2 immediately highlights gb2 in left rail');
      // Clicking block header gb1 immediately switches rail to gb1
      fakeStage.dispatch('click', mkClick('data-board-focus-block', 'gb1'));
      assert(stageKids['[data-board-left-rail]'].innerHTML.includes('board-rail-item is-current" data-board-rail-item="gb1"'), 'Clicking block header gb1 immediately highlights gb1 in left rail');
      // Off-handle bottom edge proximity must NOT wake dock; direct handle pill hover wakes it
      stageKids['[data-board-viewport]'].dispatch('pointermove', { clientX: 120, clientY: 594 });
      assert.equal(stageKids['[data-board-controls]'].classList.contains('is-revealed'), false, 'Bottom edge proximity away from pill keeps dock hidden');
      stageKids['[data-board-dock-handle]'].dispatch('pointerenter', {});
      assert.equal(stageKids['[data-board-controls]'].classList.contains('is-revealed'), true, 'Hovering bottom handle pill reveals dock');
      fakeStage.dispatch('click', mkClick('data-board-zoom-toggle', '1'));
      stageKids['[data-board-viewport]'].dispatch('pointermove', { clientY: 200 });
      assert.equal(stageKids['[data-board-controls]'].classList.contains('is-revealed'), true, 'Open zoom popover locks dock visible even when pointer leaves bottom');
      fakeStage.dispatch('click', mkClick('data-board-zoom-toggle', '1'));
      tb.closePopovers();
      tb.fitView({ resetFocus: true });

      // Regression guards for Chrome E2E bugs (focus-visible lock, overflow:clip, no scrollIntoView, rail-top sync)
      assert(sidecarBoardCanvas.includes(":focus-visible") && dshClientJs.includes(":focus-visible"), 'Dock focus lock gates on :focus-visible across sidecar and DSH');
      const canvasCssClip = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/styles/05-thought-board-canvas.css'), 'utf8');
      assert(/\.board-viewport\s*\{[^}]*overflow:\s*clip/.test(canvasCssClip), '.board-viewport uses overflow: clip so scrollIntoView cannot shift top command bar');
      assert(/\.board-block\s*\{[^}]*pointer-events:\s*auto/.test(canvasCssClip), '.board-block accepts pointer clicks so block body syncs persistent left rail');
      assert(/\.dsh-ol-board-blk\s*\{[^}]*pointer-events:\s*auto/.test(dshClientJs), '.dsh-ol-board-blk accepts pointer clicks so block body syncs persistent left rail');
      assert(/\.dsh-ol-board-vp\s*\{[^}]*overflow:\s*clip/.test(dshClientJs), '.dsh-ol-board-vp uses overflow: clip so scrollIntoView cannot shift top command bar');
      assert(!sidecarBoardCanvas.includes('scrollIntoView('), 'thought-board-canvas.js avoids scrollIntoView on ticks/rail items');
      assert(!dshClientJs.includes("curItem.scrollIntoView") && !dshClientJs.includes("actEl.scrollIntoView"), 'DSH ThoughtBoard avoids scrollIntoView on ticks/rail items');
      assert(/function renderPivotStrip\(\)[\s\S]{0,1600}updateRailPosition\(\)/.test(sidecarBoardCanvas), 'renderPivotStrip refreshes --board-rail-top after command bar updates');

      // 10. Source guards for app.js & dsh-client.js bounded client caches + tree short-circuit
      assert(sidecarApp.includes('CLIENT_CACHE_MAX = 20') && sidecarApp.includes('pruneClientOutlineStorage'), 'app.js has bounded client localStorage cache');
      assert(sidecarApp.includes('derivedIndexCache') && sidecarApp.includes('state._treeDomStale = true'), 'app.js memoizes derived indexes and skips hidden tree DOM in board view');
      assert(sidecarApp.includes('sinceSig') && !sidecarApp.includes('globalSigByKey'), 'app.js binds sinceSig inside globalBoardCache');
      assert(dshClientJs.includes('CACHE_MAX_ENTRIES = 20') && dshClientJs.includes('pruneOutlineCache'), 'dsh-client.js has bounded localStorage eviction');
      assert(dshClientJs.includes('sinceSig') && dshClientJs.includes('globalCacheRef'), 'dsh-client.js binds sinceSig inside globalCacheRef');
    } finally {
      fs.rmSync(perfTmp, { recursive: true, force: true });
    }
  }
}

// === User Goal Extraction, Refine Schema, Sparkline Bullseye & 4-Host Parity ===
{
  const bCore = await importRel('lib/board-core.mjs');
  const olCore = await importRel('lib/outline-core.mjs');
  const refCore = await importRel('lib/refine-core.mjs');
  const blMod = await importRel('lib/browser/board-layout.mjs');
  const hudMod = await importRel('lib/browser/board-hud-model.mjs');
  const gCore = await importRel('lib/global-board-core.mjs');
  const i18nMod = await importRel('lib/browser/i18n-core.mjs');
  const { buildGlobalSessionSummary } = await importRel('lib/global-discovery.mjs');

  assert.equal(bCore.STEP_KIND_META.goal.colorKey, 'teal', 'STEP_KIND_META.goal uses mineral teal');
  assert.equal(
    bCore.isLikelyUserGoalNode({ id: 'g1', title: '界面融合', userPreview: '能把这两个界面做的更融合同一一些么？' }, { isFirstSubstantive: true, existingGoalCount: 0, totalSubstantive: 6 }),
    true,
    'Recognizes polite Chinese goal question on first substantive turn'
  );
  assert.equal(
    bCore.isLikelyUserGoalNode({ id: 'q1', title: '为什么失败', userPreview: '为什么这个请求会返回 400 错误？' }, { isFirstSubstantive: true, existingGoalCount: 0, totalSubstantive: 6 }),
    false,
    'Pure explanation question stays question, not goal'
  );
  assert.equal(
    bCore.isLikelyUserGoalNode({ id: 'm1', title: '识别目标', userPreview: '另外思维链的提取上，你看能不能识别一下用户提出的目标并展示更显眼一些？' }, { isFirstSubstantive: false, existingGoalCount: 1, totalSubstantive: 8 }),
    true,
    'Recognizes mid-session scope-expansion user goal'
  );
  assert.equal(
    bCore.isLikelyUserGoalNode({ id: 'w1', title: '等待完成', userPreview: '正在等待后台 CI 结束', isWaitingStub: true }, { isFirstSubstantive: true, existingGoalCount: 0, totalSubstantive: 4 }),
    false,
    'Skips waiting stubs'
  );
  assert.equal(
    bCore.isLikelyUserGoalNode({ id: 'f1', title: '好的', userPreview: '好' }, { isFirstSubstantive: true, existingGoalCount: 0, totalSubstantive: 4 }),
    false,
    'Skips short filler turns'
  );
  assert.equal(
    bCore.isLikelyUserGoalNode({ id: 'c1', title: '另外增加新功能', userPreview: '另外帮我把目标高亮做到四个宿主端上' }, { isFirstSubstantive: false, existingGoalCount: 2, totalSubstantive: 4 }),
    false,
    'Enforces mid-session fallback goal cap'
  );

  // normalizeFlowGraph with & without goal
  const gNodes = [
    { id: 't1', turn: 1, title: '融合两个白板界面', userPreview: '能把这两个界面做的更融合同一一些么？', status: 'DONE', conclusion: '已统一暗色磨砂 HUD' },
    { id: 't2', turn: 2, title: '修 CI', status: 'DONE', conclusion: 'CI 通过', verifiedByCommand: true },
    { id: 't3', turn: 3, title: '突出显示用户目标', userPreview: '另外帮我把用户的目标提取和展示做得更显眼一些', status: 'DOING' }
  ];
  const normWithGoal = bCore.normalizeFlowGraph({ goal: '统一白板体验并突出用户目标', summary: '从融合到目标强化', edges: [], pivots: [] }, gNodes);
  assert.equal(normWithGoal.goal, '统一白板体验并突出用户目标');
  const normLegacy = bCore.normalizeFlowGraph({ summary: '旧版无 goal', edges: [], pivots: [] }, gNodes);
  assert.equal(normLegacy.goal, '', 'Legacy persisted flow without goal stays backward-compatible');

  // mergeIncrementalRefineOutput preserves/updates flow.goal
  const incPlan = {
    maxRefinedTurn: 1,
    frozenTopics: [{ title: 'HUD 融合', phase: 'build', children: [{ title: '融合界面', sourceTurns: [1] }] }],
    existingFlowTurns: { goal: '原始融合目标', summary: '起步', edges: [], pivots: [] }
  };
  const incMergedKeep = olCore.mergeIncrementalRefineOutput(incPlan, { topics: [{ title: '收尾', phase: 'verify', children: [{ title: '跑测试', sourceTurns: [2] }] }], flow: { summary: '补充测试', edges: [], pivots: [] } }, '会话');
  assert.equal(incMergedKeep.flow.goal, '原始融合目标', 'Incremental merge preserves prior flow.goal when delta omits it');
  const incMergedUpdate = olCore.mergeIncrementalRefineOutput(incPlan, { topics: [{ title: '收尾', phase: 'verify', children: [{ title: '加目标高亮', sourceTurns: [2] }] }], flow: { goal: '融合白板并突出目标', summary: '扩充范围', edges: [], pivots: [] } }, '会话');
  assert.equal(incMergedUpdate.flow.goal, '融合白板并突出目标', 'Incremental merge updates flow.goal when delta provides a new one');

  // Refine schema & prompt include goal
  assert(refCore.REFINE_OUTPUT_JSON_SCHEMA.properties.flow.required.includes('goal'), 'FLOW_SCHEMA requires goal');
  assert(refCore.buildRefineSystemInstructions({ compactSchema: true }).includes('USER GOAL (HIGH PRIORITY)'), 'Refine instructions highlight user goal extraction');

  // Single-session board view model & outcome goal
  const sVm = bCore.deriveBoardViewModel(gNodes, normWithGoal, { refined: false });
  assert.equal(sVm.goal, '统一白板体验并突出用户目标');
  assert.deepEqual(sVm.goalCardIds, ['t1', 't3']);
  assert.equal(sVm.cards.find((c) => c.id === 't1').stepColorKey, 'teal');
  assert.equal(sVm.outcome.goal, '统一白板体验并突出用户目标');
  assert(blMod.sessionOutcomeToMarkdown(sVm, '测试会话', 'zh').includes('## 核心目标'), 'Outcome markdown includes goal section');

  // getDistinctBlockGoal deduplication
  assert.equal(blMod.getDistinctBlockGoal({ title: '统一白板 HUD', goal: '统一白板 HUD' }), '');
  assert.equal(blMod.getDistinctBlockGoal({ title: '统一白板 HUD 与左侧轨', goal: '统一白板 HUD 与左侧轨。' }), '');
  assert.equal(blMod.getDistinctBlockGoal({ title: '侧栏重构', goal: '把全局与单会话白板的顶底条统一成暗色磨砂' }), '把全局与单会话白板的顶底条统一成暗色磨砂');

  // Regression: long Chinese goal reserves >3 wrapped lines of padTop (up to 8) to avoid overlapping Card #1
  const shortGoalLay = blMod.computeBoardLayout({
    boardKind: 'global',
    blocks: [{ id: 'lgb-1', title: '侧栏重构', workspaceName: 'outline-sidebar', goal: '简短目标', stepIds: ['lgc-1'] }],
    cards: [{ id: 'lgc-1', blockId: 'lgb-1', turn: 1, title: '卡一', effectiveStatus: 'DONE' }]
  }, { mode: 'spatial', viewportW: 900 });
  const longGoalLay = blMod.computeBoardLayout({
    boardKind: 'global',
    blocks: [{ id: 'lgb-1', title: '侧栏重构', workspaceName: 'outline-sidebar', goal: '把全局白板与单会话白板的顶底条统一为暗色磨砂手柄触发并在所有四个宿主端完整高亮展示用户提出的原始目标与中段扩充目标以确保长会话随时可回顾初衷', stepIds: ['lgc-1'] }],
    cards: [{ id: 'lgc-1', blockId: 'lgb-1', turn: 1, title: '卡一', effectiveStatus: 'DONE' }]
  }, { mode: 'spatial', viewportW: 900 });
  const shortPadTop = shortGoalLay.cardMap['lgc-1'].y - shortGoalLay.blockMap['lgb-1'].y;
  const longPadTop = longGoalLay.cardMap['lgc-1'].y - longGoalLay.blockMap['lgb-1'].y;
  assert(longPadTop >= shortPadTop + 48, `Expected long Chinese goal padTop (${longPadTop}) to grow >= 48px beyond short goal (${shortPadTop})`);

  // Global discovery, view model, synthesis input & markdown
  const discSum = buildGlobalSessionSummary({ conversationId: 'gs-g1', title: '侧栏重构', flow: { goal: '让目标卡片更显眼', summary: 'summary1' }, nodes: gNodes });
  assert.equal(discSum.flowGoal, '让目标卡片更显眼', 'buildGlobalSessionSummary propagates flowGoal');
  const gVm = gCore.buildGlobalBoardViewModel([
    { ...discSum, repoRoot: '/repo/goal', updatedAt: Date.now() },
    { id: 'gs-g2', title: '另一会话', repoRoot: '/repo/goal', updatedAt: Date.now() - 1000, nodes: [{ id: 'x1', turn: 1, title: '修布局', userPreview: '请修复卡片重叠问题', status: 'DONE' }] }
  ], { scope: 'all', currentSessionId: 'gs-g1' });
  assert.equal(gVm.goal, '让目标卡片更显眼');
  assert(gVm.cards.some((c) => c.stepKind === 'goal' && c.stepColorKey === 'teal'), 'Global goal cards keep mineral teal even when DONE');
  const gSynIn = gCore.buildGlobalSynthesisInput(gVm);
  assert(Array.isArray(gSynIn.sessions[0].userGoals) && gSynIn.sessions[0].userGoals.length >= 1, 'buildGlobalSynthesisInput includes userGoals');
  assert(gCore.globalBoardToMarkdown(gVm, 'zh').includes('## 核心目标'), 'globalBoardToMarkdown emits goal section');

  // Sparkline goal retention (>7 beats), elevated anchor & teal color even when ok
  const longGoalVm = {
    boardKind: 'session',
    goal: '贯穿全程的用户目标',
    goalCardId: 'lg-1',
    goalCardIds: ['lg-1', 'lg-5'],
    blocks: [{ id: 'lb-1', title: '长流程', goal: '贯穿全程的用户目标', goalCardId: 'lg-1', stepIds: Array.from({ length: 10 }, (_, i) => `lg-${i + 1}`) }],
    cards: Array.from({ length: 10 }, (_, i) => ({
      id: `lg-${i + 1}`, blockId: 'lb-1', turn: i + 1, title: `步 ${i + 1}`,
      stepKind: i === 0 || i === 4 ? 'goal' : 'action',
      stepColorKey: i === 0 || i === 4 ? 'teal' : 'gray',
      effectiveStatus: 'DONE'
    }))
  };
  const longLay = blMod.computeBoardLayout(longGoalVm, { mode: 'vertical', viewportW: 400 });
  const longGroups = blMod.buildSwitcherGroups(longLay, longGoalVm);
  assert(longGroups[0].beats.some((b) => b.cardId === 'lg-5' && b.kind === 'goal'), 'buildSwitcherGroups retains mid-session goal beat even with >7 beats');
  assert.equal(hudMod.getHudBeatColor({ kind: 'goal', tone: 'ok' }), '#6ac2c6', 'getHudBeatColor keeps mineral teal for completed goal beats');
  assert.equal(hudMod.getBeatKindLabel('goal', true), '目标');
  assert(hudMod.formatTrajectoryThumbTitle(longGroups[0], true).includes('目标:'), 'formatTrajectoryThumbTitle prepends goal');

  // Sidecar renderer & HUD markup checks
  const uiCtx = { window: { __OUTLINE_BOARD_HUD_MODEL__: hudMod, __OUTLINE_BOARD_LAYOUT__: blMod }, console };
  vm.createContext(uiCtx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/ui/thought-board-hud.js'), 'utf8'), uiCtx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/ui/thought-board-renderer.js'), 'utf8'), uiCtx);
  const escHtml = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const zhD = i18nMod.createI18n('zh');
  const goalLabels = {
    zh: true, phaseLabel: zhD.phaseLabel, stepLabel: zhD.stepLabel, branchRoleLabel: zhD.branchRoleLabel,
    stageFallback: zhD.boardStageFallback, locateStageTip: zhD.boardLocateStageTip, copyStage: zhD.boardCopyStage,
    copyOutcome: zhD.boardCopyOutcome, outcomeTitle: zhD.boardOutcomeTitle, outcomeDecisions: zhD.boardOutcomeDecisions,
    outcomeDeliverables: zhD.boardOutcomeDeliverables, outcomeOpen: zhD.boardOutcomeOpen, outcomeGoal: zhD.boardOutcomeGoal,
    goalLabel: zhD.boardGoalLabel, sessionGoalLabel: zhD.boardSessionGoalLabel, globalGoalLabel: zhD.boardGlobalGoalLabel,
    locateGoal: zhD.boardLocateGoal, locateGoalTip: zhD.boardLocateGoalTip, goalRawLabel: zhD.boardGoalRawLabel,
    locateCurrent: zhD.boardLocateCurrent, locateCurrentLive: zhD.boardLocateCurrentLive, locateCurrentTip: zhD.boardLocateCurrentTip,
    locateAttention: zhD.boardLocateAttention, locateAttentionTip: zhD.boardLocateAttentionTip, pivotsTitle: zhD.boardPivotsTitle,
    collapse: zhD.boardCollapse, expand: zhD.boardExpand, outcomeJump: zhD.boardOutcomeJump,
    cardCount: zhD.boardCardCount, statusDoneCount: zhD.boardStatusDoneCount, statusAttentionCount: zhD.boardStatusAttentionCount,
    statusActiveCount: zhD.boardStatusActiveCount, statusOpenCount: zhD.boardStatusOpenCount,
    globalRoot: zhD.boardGlobalRoot, drillSession: zhD.boardDrillSession, globalOpenSession: zhD.globalOpenSession,
    staleBadge: zhD.stale, tailTag: zhD.boardTailTag, supersededTag: zhD.boardSupersededTag,
    openItems: zhD.openCountLabel, subBadge: zhD.sub, swarmBadge: zhD.swarm, verifiedTip: zhD.verifiedTip,
    foldRoutine: zhD.foldRoutine, branchClusterCollapsed: zhD.branchClusterCollapsed, branchClusterExpanded: zhD.branchClusterExpanded,
    stageActiveBadge: zhD.boardStageActiveBadge, stageCurrentBadge: zhD.boardStageCurrentBadge,
    collapseBlock: zhD.boardCollapseBlock, expandBlock: zhD.boardExpandBlock, collapsedSummary: zhD.boardCollapsedSummary
  };
  const gIcons = { ICON_DRILL_BOARD: '<svg></svg>', ICON_TARGET: '', ICON_CHEVRON_DOWN: '', ICON_CHEVRON_UP: '', ICON_CHEVRON_RIGHT: '', getStatusMeta: () => ({ color: '#6ac2c6', label: 'Done', zhLabel: '已完成' }), renderStatusSvg: () => '' };
  const goalThumbSvg = uiCtx.window.__OUTLINE_BOARD_HUD__.renderMiniThumbSvg(longGroups[0], { escapeHtml: escHtml, selectedCardId: 'lg-1', formatTurn: (t) => `#${t}`, isZh: true });
  assert(goalThumbSvg.includes('stroke="#6ac2c6"') && goalThumbSvg.includes('fill="#d8f3f4"'), 'Sparkline renders mineral teal ◎ bullseye for goal beats');
  const goalTopOut = uiCtx.window.__OUTLINE_BOARD_HUD__.renderTopHudHtml({
    boardVm: sVm, layout: blMod.computeBoardLayout(sVm, { mode: 'vertical', viewportW: 420 }), isGlobal: false,
    sheetOpen: true, collapsedBlockIds: new Set(), lastIsBound: true, lastNodesLen: 3,
    labels: goalLabels, icons: gIcons, engine: blMod, formatTurn: (t) => `#${t}`, escapeHtml: escHtml
  });
  assert(goalTopOut.topHtml.includes('data-board-cmd="focus-goal"') && goalTopOut.topHtml.includes('board-ov-goal'), 'Top HUD renders goal jump chip and Overview Sheet renders Goal Banner');
  const gDistinctLay = blMod.computeBoardLayout({ ...gVm, blocks: gVm.blocks.map((b, i) => i === 0 ? { ...b, goal: '让用户在白板上快速回顾最初目标' } : b) }, { mode: 'spatial', viewportW: 900 });
  const gBlkHtml = uiCtx.window.__OUTLINE_BOARD_RENDERER__.renderBoardBlocksHtml({ blocks: gDistinctLay.blocks, isGlobal: true, hasDrillCallback: true, labels: goalLabels, icons: gIcons, escapeHtml: escHtml });
  assert(gBlkHtml.includes('class="board-block-goal"') && gBlkHtml.includes('让用户在白板上快速回顾最初目标'), 'Global block renders distinct goal strip');
  const sCardHtml = uiCtx.window.__OUTLINE_BOARD_RENDERER__.renderBoardCardsLayerHtml({ layout: blMod.computeBoardLayout(sVm, { mode: 'vertical', viewportW: 420, includeOutcome: true }), boardVm: sVm, filterActive: false, matchSet: new Set(), labels: goalLabels, icons: gIcons, formatTurn: (t) => `#${t}`, escapeHtml: escHtml });
  assert(sCardHtml.includes('is-goal-card') && sCardHtml.includes('◎ 目标') && sCardHtml.includes('is-out-goal'), 'Board renders teal goal card, ◎ 目标 chip, and Outcome goal section');

  const dshText = fs.readFileSync(path.join(ROOT, 'dsh/dsh-client.js'), 'utf8');
  assert(
    dshText.includes('dsh-ol-board-bgoal') &&
    dshText.includes('dsh-ol-board-ovgoal') &&
    dshText.includes('dsh-ol-board-hudchip goal') &&
    dshText.includes('dsh-ol-board-oitem goal') &&
    dshText.includes('goal-card'),
    'dsh/dsh-client.js maintains 4-host goal UI parity'
  );
  console.log('USER_GOAL_HIGHLIGHT_VERIFY_PASSED');
}

// ---------------------------------------------------------------------------
// Part N: Board auto-refine entry rules (3-min global cooldown + >3 turns single board)
// ---------------------------------------------------------------------------
{
  const arMod = await importRel('lib/browser/board-auto-refine.mjs');
  const arSrc = fs.readFileSync(path.join(ROOT, 'lib/browser/board-auto-refine.mjs'), 'utf8').replace(/\r\n/g, '\n').trimEnd();
  const dshSrc = fs.readFileSync(path.join(ROOT, 'dsh/dsh-client.js'), 'utf8').replace(/\r\n/g, '\n');
  const expectedArMirror = arSrc
    .replace(/^export (?:const|let|var|function) /gm, (m) => m.slice('export '.length))
    .split('\n')
    .map((l) => (l ? `    ${l}` : ''))
    .join('\n');
  assert(dshSrc.includes(expectedArMirror), 'DSH must mirror lib/browser/board-auto-refine.mjs verbatim');

  const memMap = new Map();
  const fakeStorage = {
    getItem: (k) => (memMap.has(k) ? memMap.get(k) : null),
    setItem: (k, v) => { memMap.set(k, String(v)); }
  };
  let clock = 1_700_000_000_000;
  const ctrl1 = arMod.createBoardAutoRefineController({ storage: fakeStorage, now: () => clock });
  assert.deepEqual(
    ctrl1.consumeGlobalEntryAutoRefine({ canSynthesize: false }),
    { shouldRefine: false, reason: 'ineligible', remainingMs: 0 },
    'Ineligible global board (<2 sessions) does not consume cooldown'
  );
  assert.equal(ctrl1.getLastGlobalRefineAt(), 0);
  assert.deepEqual(
    ctrl1.consumeGlobalEntryAutoRefine({ canSynthesize: true, isSynthesizing: true }),
    { shouldRefine: false, reason: 'ineligible', remainingMs: 0 },
    'Already-synthesizing global board does not consume cooldown'
  );
  assert.deepEqual(
    ctrl1.consumeGlobalEntryAutoRefine({ canSynthesize: true }),
    { shouldRefine: true, reason: 'entry', remainingMs: 0 },
    'First global board entry triggers auto-refine'
  );
  clock += 60_000;
  const ctrlRemount = arMod.createBoardAutoRefineController({ storage: fakeStorage, now: () => clock });
  const rCooldown1 = ctrlRemount.consumeGlobalEntryAutoRefine({ canSynthesize: true });
  assert.equal(rCooldown1.shouldRefine, false, 'Second entry within 3 min skips auto-refine even after remount');
  assert.equal(rCooldown1.reason, 'cooldown');
  assert.equal(rCooldown1.remainingMs, 120_000);
  clock += 119_000;
  const rCooldown2 = ctrlRemount.consumeGlobalEntryAutoRefine({ canSynthesize: true });
  assert.equal(rCooldown2.shouldRefine, false, 'Entry at +179s stays in cooldown without extending window');
  assert.equal(rCooldown2.remainingMs, 1_000);
  clock += 1_000;
  assert.deepEqual(
    ctrlRemount.consumeGlobalEntryAutoRefine({ canSynthesize: true }),
    { shouldRefine: true, reason: 'entry', remainingMs: 0 },
    'Entry at +180s triggers auto-refine again'
  );
  clock += 30_000;
  ctrlRemount.recordGlobalRefine(clock);
  assert.equal(ctrlRemount.getGlobalCooldownRemainingMs(clock + 10_000), 170_000, 'Manual refine refreshes 3-min cooldown window');

  // Single-session board > 3 turns threshold
  assert.equal(arMod.shouldAutoRefineSingleBoard({ viewMode: 'board', liveTurn: { turn: 1, complete: true, pending: true } }), false);
  assert.equal(arMod.shouldAutoRefineSingleBoard({ viewMode: 'board', liveTurn: { turn: 3, complete: true, pending: true } }), false);
  assert.equal(arMod.shouldAutoRefineSingleBoard({ viewMode: 'board', liveTurn: { turn: 4, complete: true, pending: true } }), true);
  assert.equal(arMod.shouldAutoRefineSingleBoard({ viewMode: 'tree', liveTurn: { turn: 4, complete: true, pending: true } }), false);
  assert.equal(arMod.shouldAutoRefineSingleBoard({ viewMode: 'global', liveTurn: { turn: 4, complete: true, pending: true } }), false);
  assert.equal(arMod.shouldAutoRefineSingleBoard({ viewMode: 'board', liveTurn: { turn: 4, complete: false, pending: true } }), false);
  assert.equal(arMod.shouldAutoRefineSingleBoard({ viewMode: 'board', liveTurn: { turn: 4, complete: true, pending: false } }), false);

  const sCtrl = arMod.createBoardAutoRefineController();
  assert.equal(sCtrl.evaluateSingleBoard({ sessionId: 's1', viewMode: 'board', visible: true, refining: false, liveTurn: { turn: 3, complete: true, pending: true } }).shouldRefine, false);
  assert.equal(sCtrl.evaluateSingleBoard({ sessionId: 's1', viewMode: 'board', visible: true, refining: false, liveTurn: { turn: 4, complete: true, pending: true } }).shouldRefine, true);
  sCtrl.markSingleBoardAttempted('s1', 4);
  assert.equal(sCtrl.evaluateSingleBoard({ sessionId: 's1', viewMode: 'board', visible: true, refining: false, liveTurn: { turn: 4, complete: true, pending: true } }).reason, 'already-attempted');
  assert.equal(sCtrl.evaluateSingleBoard({ sessionId: 's1', viewMode: 'board', visible: true, refining: false, liveTurn: { turn: 5, complete: true, pending: true } }).shouldRefine, true);
  assert.equal(sCtrl.evaluateSingleBoard({ sessionId: 's1', viewMode: 'board', visible: true, refining: false, liveTurn: { turn: 2, complete: true, pending: true } }).reason, 'threshold', 'Turn shrink resets attempted marker');
  assert.equal(sCtrl.evaluateSingleBoard({ sessionId: 's1', viewMode: 'board', visible: true, refining: false, liveTurn: { turn: 4, complete: true, pending: true } }).shouldRefine, true, 'After reset, turn 4 can trigger again');

  // live-panel allowExisting option
  const liveMod = await importRel('lib/browser/live-panel.mjs');
  const timers = new Map();
  let tSeq = 0;
  const origSetTimeout = globalThis.setTimeout;
  const origClearTimeout = globalThis.clearTimeout;
  const liveLog = [];
  let lpFinish = null;
  let lpVisible = true;
  const lp = (() => {
    const src = fs.readFileSync(path.join(ROOT, 'lib/browser/live-panel.mjs'), 'utf8').replace('export function', 'function').trim();
    const factory = vm.runInNewContext('(' + src + ')', {
      setTimeout: (fn) => { timers.set(++tSeq, fn); return tSeq; },
      clearTimeout: (id) => timers.delete(id),
      setInterval: (fn) => { timers.set(++tSeq, fn); return tSeq; },
      clearInterval: (id) => timers.delete(id)
    });
    return factory({
      visible: () => lpVisible,
      busy: () => false,
      refine: (auto) => {
        liveLog.push(['refine', auto.after, auto.turn]);
        return new Promise((resolve) => { lpFinish = resolve; });
      },
      control: (id, auto, cancel) => liveLog.push(['ctrl', id, auto.turn, cancel])
    });
  })();
  lp.observe('board-1', { turn: 4, complete: true, pending: true }, { allowExisting: true });
  assert.equal(timers.size, 1, 'allowExisting queues existing completed pending turns immediately');
  lp.observe('board-1', { turn: 4, complete: true, pending: true }, { allowExisting: true });
  assert.equal(timers.size, 1, 'allowExisting deduplicates within debounce');
  const firstTimer = timers.entries().next().value;
  timers.delete(firstTimer[0]);
  const lpRun = firstTimer[1]();
  assert.deepEqual(liveLog, [['refine', 0, 4]], 'allowExisting passes after=0 to organize all turns 1..4');
  lpFinish();
  await lpRun;
  lp.stop();
  // Unrefined 3-turn session -> turn 4 completes while on board -> upgrades after from 3 to 0
  liveLog.length = 0;
  lp.observe('board-2', { turn: 3, complete: true, pending: true });
  assert.equal(timers.size, 0, '3 turns without allowExisting does not auto-refine');
  lp.observe('board-2', { turn: 4, complete: true, pending: true }, { allowExisting: true });
  assert.equal(timers.size, 1);
  const t2 = timers.entries().next().value;
  timers.delete(t2[0]);
  const lpRun2 = t2[1]();
  assert.deepEqual(liveLog, [['refine', 0, 4]], 'Upgrades after=3 to after=0 when crossing >3 turn threshold on board');
  lpFinish();
  await lpRun2;
  lp.stop();
  // cancelPending drops queued allowExisting timer and restores after so leaving board inside debounce does not start refine
  liveLog.length = 0;
  lp.observe('board-3', { turn: 4, complete: true, pending: true }, { allowExisting: true });
  assert.equal(timers.size, 1, 'Queues allowExisting timer on board entry');
  lp.cancelPending();
  assert.equal(timers.size, 0, 'cancelPending clears queued debounce timer on leaving board');
  lp.observe('board-3', { turn: 4, complete: true, pending: true });
  assert.equal(timers.size, 0, 'Restored after prevents re-queueing same turn 4 outside board');
  lp.stop();
  void origSetTimeout;
  void origClearTimeout;
  void liveMod;

  // refine-runner: auto.after === 0 works on both unrefined (full) and previously refined (incremental) sessions
  const rrMod = await importRel('lib/refine-runner.mjs');
  const orch = rrMod.createRefineOrchestrator();
  const base5 = [1, 2, 3, 4, 5].map((t) => ({
    id: `t${t}`, turn: t, parentId: null, kind: 'turn', source: 'transcript',
    title: `Turn ${t}`, userPreview: `Ask ${t}`, finalReply: `Done ${t}`
  }));
  const fullRes = await orch.run({
    sessionId: 'auto-full-5',
    session: { refined: false, hasUnrefinedTurns: false, completedTurn: 5, syncedTurnCount: 5, nodes: base5 },
    baseNodes: base5,
    auto: { id: 'af1', after: 0, turn: 5 },
    executePrompt: async () => JSON.stringify({
      sessionTitle: 'Full 5',
      flow: { goal: 'Verify auto refine', summary: 'All five', edges: [], pivots: [] },
      topics: [{ title: 'Stage 1', sourceTurns: [], children: base5.map((n) => ({ title: n.title, sourceTurns: [n.turn] })) }]
    }),
    applyResult: (p) => p
  });
  assert.equal(fullRes.sessionTitle, 'Full 5', 'auto.after=0 full refine succeeds for 5 turns');

  const curated2 = [
    { id: 'grp-1', parentId: null, isTopicGroup: true, title: 'Init', phase: 'explore', sourceTurns: [] },
    { id: 'c1', parentId: 'grp-1', turn: 1, source: 'mcp', sourceTurns: [1], title: 'Turn 1', conclusion: 'ok' },
    { id: 'c2', parentId: 'grp-1', turn: 2, source: 'mcp', sourceTurns: [2], title: 'Turn 2', conclusion: 'ok' }
  ];
  const incRes = await orch.run({
    sessionId: 'auto-inc-5',
    session: { title: 'Inc', refined: true, hasUnrefinedTurns: true, completedTurn: 5, syncedTurnCount: 5, nodes: curated2 },
    baseNodes: base5,
    auto: { id: 'ai1', after: 0, turn: 5 },
    executePrompt: async ({ mode }) => {
      assert.equal(mode, 'incremental', 'Previously refined session with auto.after=0 runs incremental mode');
      return JSON.stringify({
        sessionTitle: 'Inc',
        flow: { goal: 'Verify incremental auto refine', summary: 'Extended', edges: [], pivots: [] },
        topics: [{ title: 'Tail', sourceTurns: [], children: [3, 4, 5].map((t) => ({ title: `Turn ${t}`, sourceTurns: [t] })) }]
      });
    },
    applyResult: (p) => p
  });
  assert(incRes.topics.length >= 2, 'auto.after=0 incremental refine merges turns 3..5 cleanly');

  // Legacy completedTurn backfill check in session-store.mjs
  const ssMod = await importRel('lib/session-store.mjs');
  const tmpStoreDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ol-legacy-ct-'));
  try {
    let readTurnsCalled = 0;
    const persistence = ssMod.createSessionPersistence({
      getStoreDir: () => tmpStoreDir,
      idField: 'conversationId'
    });
    const legacySess = {
      conversationId: 'leg-1', title: 'Legacy', workspace: '/repo',
      createdAt: 1, updatedAt: 1, nextSeq: 5, refined: false, refinedAt: 0,
      hasUnrefinedTurns: false, flow: null, transcriptSyncSig: 'sig-1', clearedTranscriptSig: '',
      syncedTurnCount: 4, nodes: [1, 2, 3, 4].map((t) => ({ id: `n${t}`, turn: t, title: `T${t}`, source: 'transcript', finalReply: 'ok' }))
    };
    persistence.saveSession(legacySess);
    const store = ssMod.createSyncedOutlineStore({
      persistence,
      probeSync: () => ({ sig: 'sig-1', branchSig: '' }),
      readRootsForSync: () => ({ roots: ['/repo'], meta: {} }),
      readTranscriptTurns: () => {
        readTurnsCalled += 1;
        return [1, 2, 3, 4].map((t) => ({ id: `n${t}`, turn: t, title: `T${t}`, finalReply: 'done' }));
      },
      attachBranches: (nodes) => nodes,
      mergeCuratedBranches: (nodes) => nodes
    });
    const synced = store.syncSession('leg-1');
    assert.equal(readTurnsCalled, 1, 'Legacy session missing completedTurn bypasses early-exit to backfill');
    assert.equal(synced.completedTurn, 4, 'Legacy session backfills completedTurn');
  } finally {
    fs.rmSync(tmpStoreDir, { recursive: true, force: true });
  }

  console.log('BOARD_AUTO_REFINE_VERIFY_PASSED');
}

// Part O: 5-tier semantic zoom gear sound, manual title locks, and multi-format board export (4 hosts)
{
  const blMod = await importRel('lib/browser/board-layout.mjs');
  const bsMod = await importRel('lib/browser/board-sound.mjs');
  const beMod = await importRel('lib/browser/board-export.mjs');
  const beIoMod = await importRel('lib/board-export-io.mjs');
  const ocMod = await importRel('lib/outline-core.mjs');
  const ssMod = await importRel('lib/session-store.mjs');
  const gdMod = await importRel('lib/global-board-service.mjs');
  const gbMod = await importRel('lib/global-board-core.mjs');
  const codexStoreMod = await importRel('codex/codex-store.mjs');
  const wbStoreMod = await importRel('workbuddy/workbuddy-store.mjs');
  const dshStoreMod = await importRel('dsh/dsh-store.mjs');
  const agyStoreMod = await importRel('agy/agy-store.mjs');
  const codexRpcMod = await importRel('codex/mcp-server.mjs');
  const wbRpcMod = await importRel('workbuddy/mcp-server.mjs');

  // 1) 5-tier semantic zoom steps with ±0.015 hysteresis
  assert.equal(blMod.SEMANTIC_ZOOM_STEPS.length, 5);
  assert.equal(blMod.getSemanticZoomStep(0.30, -1), 0, 'macro tier');
  assert.equal(blMod.getSemanticZoomStep(0.55, -1), 1, 'overview tier');
  assert.equal(blMod.getSemanticZoomStep(0.75, -1), 2, 'mid tier');
  assert.equal(blMod.getSemanticZoomStep(1.00, -1), 3, 'detail tier');
  assert.equal(blMod.getSemanticZoomStep(1.50, -1), 4, 'closeup tier');
  assert.equal(blMod.getSemanticZoomStep(0.490, 0), 0, 'hysteresis prevents upward chatter from 0 -> 1 inside +0.015');
  assert.equal(blMod.getSemanticZoomStep(0.496, 0), 1, 'crosses 0 -> 1 above bound + hysteresis');
  assert.equal(blMod.getSemanticZoomStep(0.470, 1), 1, 'hysteresis prevents downward chatter from 1 -> 0 inside -0.015');
  assert.equal(blMod.getSemanticZoomStep(0.464, 1), 0, 'crosses 1 -> 0 below bound - hysteresis');
  assert.equal(blMod.getSemanticZoomStep(1.50, 0), 4, 'multi-tier jump lands directly on target tier');

  // 2) Web Audio gear click controller (cooldown, persistence, direction, dispose)
  const fakeStorageMap = new Map();
  const fakeStorage = {
    getItem: (k) => (fakeStorageMap.has(k) ? fakeStorageMap.get(k) : null),
    setItem: (k, v) => fakeStorageMap.set(k, String(v))
  };
  let mockNow = 1000;
  let closedCount = 0;
  const oscStartFreqs = [];
  const mockAudioFactory = () => ({
    state: 'suspended',
    currentTime: 0,
    sampleRate: 44100,
    destination: {},
    resume: () => Promise.resolve(),
    close: () => { closedCount += 1; return Promise.resolve(); },
    createGain: () => ({
      gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} },
      connect() {}
    }),
    createBuffer: (_c, len) => ({ getChannelData: () => new Float32Array(len) }),
    createBufferSource: () => ({ buffer: null, connect() {}, start() {}, stop() {} }),
    createBiquadFilter: () => ({
      type: '',
      Q: { setValueAtTime() {} },
      frequency: { setValueAtTime() {} },
      connect() {}
    }),
    createOscillator: () => ({
      type: '',
      frequency: {
        setValueAtTime(val) { oscStartFreqs.push(val); },
        exponentialRampToValueAtTime() {}
      },
      connect() {},
      start() {},
      stop() {}
    })
  });
  const snd = bsMod.createBoardZoomSoundController({
    storage: fakeStorage,
    audioContextFactory: mockAudioFactory,
    nowFn: () => mockNow
  });
  assert.equal(snd.isEnabled(), true, 'gear sound defaults ON');
  assert.equal(snd.syncStep(0.75, blMod.getSemanticZoomStep), 2);
  assert.equal(oscStartFreqs.length, 0, 'syncStep must remain silent');
  assert.equal(snd.onUserZoom(0.76, blMod.getSemanticZoomStep), false, 'same tier stays silent');
  assert.equal(snd.onUserZoom(1.00, blMod.getSemanticZoomStep), true, 'crossing tier plays ascending click');
  assert.equal(oscStartFreqs.length, 1);
  const ascFreq = oscStartFreqs[0];
  // Within 65ms cooldown -> suppressed
  mockNow += 30;
  assert.equal(snd.onUserZoom(1.50, blMod.getSemanticZoomStep), false, 'cooldown suppresses rapid clicks');
  mockNow += 60;
  assert.equal(snd.onUserZoom(0.55, blMod.getSemanticZoomStep), true, 'descending click plays after cooldown');
  assert.equal(oscStartFreqs.length, 2);
  assert.ok(ascFreq > oscStartFreqs[1], 'ascending click uses higher start pitch than descending click');
  snd.setEnabled(false);
  assert.equal(fakeStorageMap.get(bsMod.ZOOM_SOUND_STORAGE_KEY), '0', 'mute persists to storage');
  mockNow += 100;
  assert.equal(snd.onUserZoom(1.50, blMod.getSemanticZoomStep), false, 'muted controller stays silent');
  snd.dispose();
  assert.equal(closedCount, 1, 'dispose closes created AudioContext');

  // 3) isTitleManual locks survive Refine, purify, and global synthesis
  const testSess = {
    conversationId: 's-lock-1',
    title: 'Initial Auto Title',
    isTitleManual: false,
    refined: false,
    nodes: [
      { id: 't1', turn: 1, title: 'Auto Turn 1', parentId: '', source: 'transcript', isTopicGroup: false },
      { id: 't2', turn: 2, title: 'Auto Turn 2', parentId: '', source: 'transcript', isTopicGroup: false }
    ]
  };
  assert.equal(ocMod.renameSessionTitleInSession(testSess, 'My Custom `Board`'), true);
  assert.equal(testSess.title, 'My Custom Board');
  assert.equal(testSess.isTitleManual, true);
  // Rename node t1 before Refine
  assert.equal(ocMod.renameNodeTitleInSession(testSess, 't1', 'Locked Stage Title'), true);
  assert.equal(testSess.nodes[0].isTitleManual, true);
  ocMod.applyGeneratedOutline(
    testSess,
    [
      { id: 'root-1', turn: 1, title: 'Refined Root', isTopicGroup: true, sourceTurns: [1] },
      { id: 'child-1', turn: 1, title: 'Refined Child 1', parentId: 'root-1', sourceTurns: [1] },
      { id: 'child-2', turn: 2, title: 'Refined Child 2', parentId: 'root-1', sourceTurns: [2] }
    ],
    { refined: true, sessionTitle: 'Refined Should Not Overwrite' }
  );
  assert.equal(testSess.title, 'My Custom Board', 'Refine must preserve manual session title');
  assert.equal(testSess.isTitleManual, true);
  assert.equal(testSess.nodes.find((n) => n.id === 'child-1').title, 'Locked Stage Title', 'Refine preserves manual node title by turn');
  assert.equal(testSess.nodes.find((n) => n.id === 'child-1').isTitleManual, true);

  // Also test L0 root manual title preservation across Refine
  const l0Sess = {
    conversationId: 's-lock-l0',
    title: 'Auto',
    isTitleManual: false,
    refined: true,
    nodes: [
      { id: 'old-r1', turn: 1, title: 'Manual L0 Stage', isTitleManual: true, isTopicGroup: true, parentId: '', sourceTurns: [1, 2] },
      { id: 'old-c1', turn: 1, title: 'C1', parentId: 'old-r1', sourceTurns: [1] }
    ]
  };
  ocMod.applyGeneratedOutline(
    l0Sess,
    [
      { id: 'new-r1', turn: 1, title: 'LLM Overwrite', isTopicGroup: true, parentId: '', sourceTurns: [1, 2] },
      { id: 'new-c1', turn: 1, title: 'C1', parentId: 'new-r1', sourceTurns: [1] }
    ],
    { refined: true, sessionTitle: 'New Auto Session' }
  );
  assert.equal(l0Sess.nodes.find((n) => n.id === 'new-r1').title, 'Manual L0 Stage', 'Refine preserves manual L0 root title');
  assert.equal(l0Sess.nodes.find((n) => n.id === 'new-r1').isTitleManual, true);

  // Empty rename clears isTitleManual and falls back to first non-group node title
  ocMod.renameSessionTitleInSession(testSess, '   ');
  assert.equal(testSess.isTitleManual, false);
  assert.equal(testSess.title, 'Locked Stage Title');

  // purifySessionTitleIfDirty respects isTitleManual
  const tmpPurifyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ol-purify-lock-'));
  try {
    const persistence = ssMod.createSessionPersistence({ getStoreDir: () => tmpPurifyDir, idField: 'conversationId' });
    persistence.saveSession({
      conversationId: 'p-1',
      title: 'Turn #1',
      isTitleManual: true,
      workspace: '/repo',
      createdAt: 1,
      updatedAt: 1,
      nextSeq: 2,
      refined: false,
      refinedAt: 0,
      hasUnrefinedTurns: false,
      flow: null,
      transcriptSyncSig: 'old',
      clearedTranscriptSig: '',
      nodes: [{ id: 't1', turn: 1, title: 'Turn #1', source: 'transcript' }]
    });
    const store = ssMod.createSyncedOutlineStore({
      persistence,
      probeSync: () => ({ sig: 'new', branchSig: '' }),
      readRootsForSync: () => ({ roots: ['/repo'], meta: {} }),
      readTranscriptTurns: () => [{ id: 't1', turn: 1, title: 'Substantive New Title', finalReply: 'done' }],
      attachBranches: (nodes) => nodes,
      mergeCuratedBranches: (nodes) => nodes
    });
    const synced = store.syncSession('p-1');
    assert.equal(synced.title, 'Turn #1', 'purifySessionTitleIfDirty must not overwrite manual title');
    assert.equal(synced.isTitleManual, true);
  } finally {
    fs.rmSync(tmpPurifyDir, { recursive: true, force: true });
  }

  // Global board synthesis.sessionTitles respects block.isTitleManual
  const gNow = Date.now();
  const gVm = gbMod.buildGlobalBoardViewModel(
    [
      {
        id: 'g-manual',
        title: 'Pinned Global Name',
        isTitleManual: true,
        workspace: '/repo',
        repoRoot: '/repo',
        updatedAt: gNow,
        refined: true,
        flowSummary: '',
        flowGoal: 'Keep title',
        flowPivots: [],
        nodes: [{ id: 'n1', turn: 1, title: 'Step 1', conclusion: 'ok', status: 'DONE', updatedAt: gNow }]
      },
      {
        id: 'g-auto',
        title: 'Raw Auto Name',
        isTitleManual: false,
        workspace: '/repo',
        repoRoot: '/repo',
        updatedAt: gNow,
        refined: true,
        flowSummary: '',
        flowGoal: 'Allow rename',
        flowPivots: [],
        nodes: [{ id: 'n2', turn: 1, title: 'Step 2', conclusion: 'ok', status: 'DONE', updatedAt: gNow }]
      }
    ],
    {
      scope: 'all',
      timeWindow: 'all',
      synthesis: {
        sources: [['g-manual', gNow], ['g-auto', gNow]],
        goal: 'Test goal',
        summary: 'Test summary',
        sessionTitles: { 'g-manual': 'Should Not Replace', 'g-auto': 'Synthesized Name' },
        pivots: [],
        edges: []
      }
    }
  );
  assert.equal(gVm.blocks.find((b) => b.sourceSessionId === 'g-manual').title, 'Pinned Global Name');
  assert.equal(gVm.blocks.find((b) => b.sourceSessionId === 'g-auto').title, 'Synthesized Name');

  // 4) Export formatting, SVG rendering, literal `$` safety, and safe file I/O
  assert.equal(beMod.sanitizeExportBaseName('A/B:C*D?`E`'), 'A-B-C-D-E');
  assert.equal(beMod.buildExportFilename('My Board', 'SVG', new Date(2026, 11, 28, 9, 5)), 'My-Board-20261228-0905.svg');
  const sampleBoardVm = {
    boardKind: 'single',
    goal: 'Ship <safe> & clean export',
    summary: 'Summary line',
    blocks: [
      { id: 'b1', title: 'Architecture & Design', phase: 'decision', summary: 'Picked pure SVG', stepIds: ['c1'] }
    ],
    cards: [
      {
        id: 'c1',
        turn: 1,
        title: 'Decision <SVG> & PNG',
        stepKind: 'decision',
        stepColorKey: 'orange',
        effectiveStatus: 'DONE',
        conclusion: 'Native vector SVG',
        decisionChoices: [{ chosen: 'Pure SVG', rejected: ['foreignObject'] }],
        why: 'Avoids tainted canvas'
      }
    ],
    outcome: { decisions: [{ turn: 1, title: 'Export done' }], files: ['lib/browser/board-export.mjs'], openItems: [{ text: 'Smoke test' }] }
  };
  const sampleLayout = {
    contentBounds: { x: 0, y: 0, width: 420, height: 320 },
    blocks: [{ id: 'b1', x: 10, y: 10, w: 380, h: 200, title: 'Architecture & Design', phase: 'decision', colorKey: 'orange', summary: 'Picked pure SVG' }],
    cards: [{ id: 'c1', x: 24, y: 74, w: 340, h: 112, turn: 1, title: 'Decision <SVG> & PNG', stepKind: 'decision', stepColorKey: 'orange', effectiveStatus: 'DONE', conclusion: 'Native vector SVG', decisionChoices: [{ chosen: 'Pure SVG' }] }],
    edges: [{ id: 'e1', type: 'pivots_to', isSemantic: true, label: '转向', path: 'M 100 100 L 200 100', arrowPath: 'M 198 96 L 204 100 L 198 104 Z', lane: 0, labelPos: { x: 110, y: 90 } }],
    foldPills: [],
    branchClusters: [],
    compactionDividers: [],
    outcomeRect: { x: 10, y: 224, w: 380, h: 88 }
  };
  const mdGlobal = beMod.boardToFullMarkdown({ boardKind: 'global', blocks: [], cards: [] }, {
    title: 'Cost $& Check $1',
    globalMarkdown: '# Old Title\n\nBody text'
  });
  assert.ok(mdGlobal.startsWith('# Cost $& Check $1\n'), 'literal $ characters in title must not expand regex tokens');
  const mdSingle = beMod.boardToFullMarkdown(sampleBoardVm, { title: 'Export Plan', mermaidText: 'graph LR\n A-->B', phaseLabel: () => 'Decision' });
  assert.ok(mdSingle.includes('# Export Plan') && mdSingle.includes('```mermaid') && mdSingle.includes('lib/browser/board-export.mjs'));

  const svgLight = beMod.renderBoardToSvg(sampleLayout, sampleBoardVm, {
    title: 'Title <1> & "2"',
    theme: 'light',
    lang: 'en',
    phaseLabel: () => 'Implementation',
    stepLabel: () => 'Decision'
  });
  const svgDark = beMod.renderBoardToSvg(sampleLayout, sampleBoardVm, { title: 'Dark Board', theme: 'dark', lang: 'en' });
  assert.ok(svgLight.svg.includes('xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(!svgLight.svg.includes('<foreignObject'), 'SVG export must never emit <foreignObject>');
  assert.ok(svgLight.svg.includes('Title &lt;1&gt; &amp; &quot;2&quot;'), 'XML escapes title safely');
  assert.ok(svgDark.svg.includes('#191917'), 'dark theme uses warm-charcoal surface');
  // Verify English phase pill does not overlap block title (titleX >= pillX + pillW)
  const pillMatch = svgLight.svg.match(/<rect x="([\d.]+)" y="[\d.]+" width="([\d.]+)" height="16" rx="8"[^>]*\/>\s*<text[^>]*>Implementation<\/text>\s*<text x="([\d.]+)"/);
  assert.ok(pillMatch, 'renders English phase pill and block title');
  assert.ok(Number(pillMatch[3]) > Number(pillMatch[1]) + Number(pillMatch[2]), `English phase pill (${pillMatch[1]}+${pillMatch[2]}) must not overlap title x=${pillMatch[3]}`);

  // 5) Safe file I/O + 4-host rename / export_board / open_file integration
  const prevEnv = {
    OUTLINE_EXPORT_DIR: process.env.OUTLINE_EXPORT_DIR,
    OUTLINE_SIDEBAR_DATA_DIR: process.env.OUTLINE_SIDEBAR_DATA_DIR,
    OUTLINE_CODEX_DATA_DIR: process.env.OUTLINE_CODEX_DATA_DIR,
    OUTLINE_WORKBUDDY_DATA_DIR: process.env.OUTLINE_WORKBUDDY_DATA_DIR,
    DSH_OUTLINE_DATA_DIR: process.env.DSH_OUTLINE_DATA_DIR
  };
  const tmpExportDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ol-export-'));
  const tmpO_Agy = fs.mkdtempSync(path.join(os.tmpdir(), 'ol-o-agy-'));
  const tmpO_Codex = fs.mkdtempSync(path.join(os.tmpdir(), 'ol-o-codex-'));
  const tmpO_Wb = fs.mkdtempSync(path.join(os.tmpdir(), 'ol-o-wb-'));
  const tmpO_Dsh = fs.mkdtempSync(path.join(os.tmpdir(), 'ol-o-dsh-'));
  const validPngB64 = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]).toString('base64');

  try {
    process.env.OUTLINE_EXPORT_DIR = tmpExportDir;
    process.env.OUTLINE_SIDEBAR_DATA_DIR = tmpO_Agy;
    process.env.OUTLINE_CODEX_DATA_DIR = tmpO_Codex;
    process.env.OUTLINE_WORKBUDDY_DATA_DIR = tmpO_Wb;
    process.env.DSH_OUTLINE_DATA_DIR = tmpO_Dsh;

    // writeBoardExportFile checks
    const w1 = beIoMod.writeBoardExportFile({ filename: '../../evil/path.svg', format: 'svg', content: svgLight.svg });
    const w2 = beIoMod.writeBoardExportFile({ filename: 'path.svg', format: 'svg', content: svgLight.svg });
    assert.equal(w1.filename, 'path.svg', 'strips path traversal');
    assert.equal(w2.filename, 'path-2.svg', 'adds non-colliding suffix');
    assert.equal(path.dirname(w1.path), path.resolve(tmpExportDir));
    const wp = beIoMod.writeBoardExportFile({ filename: 'snap.png', format: 'png', content: validPngB64, encoding: 'base64' });
    assert.ok(fs.existsSync(wp.path) && wp.bytes === 12);
    assert.equal(beIoMod.handleBoardExportAction({ action: 'export_board', filename: 'bad.png', format: 'png', content: Buffer.from('notpng').toString('base64'), encoding: 'base64' }).status, 400);
    assert.equal(beIoMod.handleBoardExportAction({ action: 'export_board', filename: 'x.exe', format: 'exe', content: 'abc' }).status, 400);
    assert.equal(beIoMod.handleBoardExportAction({ action: 'export_board', filename: 'big.md', format: 'md', content: 'a'.repeat(beIoMod.MAX_EXPORT_BYTES + 1) }).status, 400);

    // global-board-titles.json CRUD
    assert.equal(gdMod.writeGlobalBoardTitle(tmpO_Agy, 'scope-a', 'AGY Global Custom'), 'AGY Global Custom');
    assert.equal(gdMod.readGlobalBoardTitle(tmpO_Agy, 'scope-a'), 'AGY Global Custom');
    assert.equal(gdMod.writeGlobalBoardTitle(tmpO_Agy, 'scope-a', ''), '');
    assert.equal(gdMod.readGlobalBoardTitle(tmpO_Agy, 'scope-a'), '');

    // AGY integration
    agyStoreMod.recordTurnNode({ conversationId: 'agy-o-1', title: 'Initial AGY', conclusion: 'ok' });
    const agyNodes = agyStoreMod.loadSessionReadOnly('agy-o-1').nodes;
    const agyExp = sidecarMod.handleOutlineAction({ action: 'export_board', filename: 'agy-test.md', format: 'md', content: '# AGY' });
    assert.equal(agyExp.status, 200);
    assert.equal(sidecarMod.handleOutlineAction({ action: 'rename', target: 'global_board', scopeKey: 'all:today:*', title: 'AGY Board Title' }).status, 200);
    const agyGlobal = sidecarMod.handleGlobalOutlineGet({ scope: 'all', timeWindow: 'today', filter: 'all', lang: 'zh' });
    assert.equal(agyGlobal.body.value.customBoardTitle, 'AGY Board Title');
    const agyRenSess = sidecarMod.handleOutlineAction({ action: 'rename', targetSessionId: 'agy-o-1', title: 'AGY Renamed Session' });
    assert.equal(agyRenSess.status, 200);
    assert.equal(agyRenSess.body.value.title, 'AGY Renamed Session');
    assert.equal(agyRenSess.body.value.isTitleManual, true);
    const agyRenNode = sidecarMod.handleOutlineAction({ action: 'rename', conversationId: 'agy-o-1', nodeId: agyNodes[0].id, title: 'AGY Renamed Node' });
    assert.equal(agyRenNode.body.value.nodes[0].title, 'AGY Renamed Node');
    assert.equal(agyRenNode.body.value.nodes[0].isTitleManual, true);

    // Codex integration (no threadId needed for export_board, global_board rename, open_file)
    codexStoreMod.recordCodexTurnNode({ threadId: 'codex-o-1', title: 'Initial Codex', conclusion: 'ok' });
    const codexNodeId = codexStoreMod.loadCodexSessionReadOnly('codex-o-1').nodes[0].id;
    const cxExp = await codexRpcMod.handleRpcRequest({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'outline_panel_action', arguments: { action: 'export_board', filename: 'cx.mmd', format: 'mmd', content: 'graph LR\nA-->B' } } });
    assert.equal(cxExp.result.structuredContent.ok, true);
    const cxOpen = await codexRpcMod.handleRpcRequest({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'outline_panel_action', arguments: { action: 'open_file', path: cxExp.result.structuredContent.value.path } } });
    assert.equal(cxOpen.result.structuredContent.ok, true, 'Codex open_file works without threadId');
    const cxGlob = await codexRpcMod.handleRpcRequest({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'outline_panel_action', arguments: { action: 'rename', target: 'global_board', scopeKey: 'all:today:*', title: 'Codex Board Title' } } });
    assert.equal(cxGlob.result.structuredContent.value.title, 'Codex Board Title');
    const cxRenSess = await codexRpcMod.handleRpcRequest({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'outline_panel_action', arguments: { action: 'rename', targetSessionId: 'codex-o-1', title: 'Codex Renamed' } } });
    assert.equal(cxRenSess.result.structuredContent.value.title, 'Codex Renamed');
    assert.equal(cxRenSess.result.structuredContent.value.isTitleManual, true);
    const cxRenNode = await codexRpcMod.handleRpcRequest({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'outline_panel_action', arguments: { action: 'rename', threadId: 'codex-o-1', nodeId: codexNodeId, title: 'Codex Node' } } });
    assert.equal(cxRenNode.result.structuredContent.value.nodes[0].title, 'Codex Node');

    // WorkBuddy integration (no sessionId needed for export_board, global_board rename, open_file)
    wbStoreMod.recordWorkBuddyTurnNode({ sessionId: 'wb-o-1', title: 'Initial WB', conclusion: 'ok' });
    const wbNodeId = wbStoreMod.loadWorkBuddySessionReadOnly('wb-o-1').nodes[0].id;
    const wbExp = await wbRpcMod.handleRpcRequest({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'outline_panel_action', arguments: { action: 'export_board', filename: 'wb.md', format: 'md', content: '# WB' } } });
    assert.equal(wbExp.result.structuredContent.ok, true);
    const wbOpen = await wbRpcMod.handleRpcRequest({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'outline_panel_action', arguments: { action: 'open_file', path: wbExp.result.structuredContent.value.path } } });
    assert.equal(wbOpen.result.structuredContent.ok, true, 'WorkBuddy open_file works without sessionId');
    const wbGlob = await wbRpcMod.handleRpcRequest({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'outline_panel_action', arguments: { action: 'rename', target: 'global_board', scopeKey: 'all:today:*', title: 'WB Board Title' } } });
    assert.equal(wbGlob.result.structuredContent.value.title, 'WB Board Title');
    const wbRenSess = await wbRpcMod.handleRpcRequest({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'outline_panel_action', arguments: { action: 'rename', targetSessionId: 'wb-o-1', title: 'WB Renamed' } } });
    assert.equal(wbRenSess.result.structuredContent.value.title, 'WB Renamed');
    assert.equal(wbRenSess.result.structuredContent.value.isTitleManual, true);
    const wbRenNode = await wbRpcMod.handleRpcRequest({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'outline_panel_action', arguments: { action: 'rename', sessionId: 'wb-o-1', nodeId: wbNodeId, title: 'WB Node' } } });
    assert.equal(wbRenNode.result.structuredContent.value.nodes[0].title, 'WB Node');

    // DSH integration via registered HTTP route
    dshStoreMod.recordTurnNode({ sessionId: 'dsh-o-1', title: 'Initial DSH', conclusion: 'ok' });
    const dshNodeId = dshStoreMod.loadSessionReadOnly('dsh-o-1').nodes[0].id;
    const dshExp = await callDshRoute('POST', '/api/dsh-outline-sidebar/action', { action: 'export_board', filename: 'dsh.md', format: 'md', content: '# DSH' });
    assert.equal(dshExp.status, 200);
    assert.equal(dshExp.json.ok, true);
    const dshGlobRen = await callDshRoute('POST', '/api/dsh-outline-sidebar/action', { action: 'rename', target: 'global_board', scopeKey: 'all:today:*', title: 'DSH Board Title' });
    assert.equal(dshGlobRen.status, 200);
    const dshGlobGet = await callDshRoute('GET', '/api/dsh-outline-sidebar/global-outline?scope=all&timeWindow=today&filter=all&lang=zh');
    assert.equal(dshGlobGet.status, 200);
    assert.equal(dshGlobGet.json.value.customBoardTitle, 'DSH Board Title');
    const dshRenSess = await callDshRoute('POST', '/api/dsh-outline-sidebar/action', { action: 'rename', targetSessionId: 'dsh-o-1', title: 'DSH Renamed' });
    assert.equal(dshRenSess.status, 200);
    assert.equal(dshRenSess.json.value.title, 'DSH Renamed');
    assert.equal(dshRenSess.json.value.isTitleManual, true);
    const dshRenNode = await callDshRoute('POST', '/api/dsh-outline-sidebar/action', { action: 'rename', sessionId: 'dsh-o-1', nodeId: dshNodeId, title: 'DSH Node' });
    assert.equal(dshRenNode.status, 200);
    assert.equal(dshRenNode.json.value.nodes[0].title, 'DSH Node');
  } finally {
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    fs.rmSync(tmpExportDir, { recursive: true, force: true });
    fs.rmSync(tmpO_Agy, { recursive: true, force: true });
    fs.rmSync(tmpO_Codex, { recursive: true, force: true });
    fs.rmSync(tmpO_Wb, { recursive: true, force: true });
    fs.rmSync(tmpO_Dsh, { recursive: true, force: true });
  }

  console.log('BOARD_SOUND_RENAME_EXPORT_VERIFY_PASSED');
}

// === Multi-Client Global Synthesis, Active Discovery, Drill-Down & Decision Choices Parity ===
{
  const gsMod = await importRel('lib/global-synthesis.mjs');
  const extMod = await importRel('lib/extraction-signals.mjs');
  const cxParser = await importRel('lib/parsers/codex-transcript.mjs');
  const wbParser = await importRel('lib/parsers/workbuddy-transcript.mjs');
  const cxRefineMod = await importRel('codex/codex-refine-llm.mjs');
  const wbRefineMod = await importRel('workbuddy/workbuddy-refine-llm.mjs');
  const dshStoreMod = await importRel('dsh/dsh-store.mjs');
  const dshHostMod = await importRel('dsh/dsh-host.mjs');
  const { handleRpcRequest: handleCxRpc, TOOLS: cxTools } = await importRel('codex/mcp-server.mjs');
  const { handleRpcRequest: handleWbRpc, TOOLS: wbTools } = await importRel('workbuddy/mcp-server.mjs');

  // 1. Strict JSON schema check (OpenAI/CodeBuddy requirement: every object has additionalProperties:false + all properties required)
  const checkStrictSchema = (node, trail = '$') => {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'object') {
      assert.equal(node.additionalProperties, false, `${trail} must set additionalProperties: false`);
      const propKeys = Object.keys(node.properties || {}).sort();
      const reqKeys = [...(node.required || [])].sort();
      assert.deepEqual(reqKeys, propKeys, `${trail} required must match all properties`);
      for (const [k, v] of Object.entries(node.properties || {})) checkStrictSchema(v, `${trail}.${k}`);
    }
    if (node.type === 'array' && node.items) checkStrictSchema(node.items, `${trail}[]`);
  };
  checkStrictSchema(gsMod.GLOBAL_SYNTHESIS_JSON_SCHEMA);
  assert(cxTools.some((t) => t.name === 'outline_panel_global_action'), 'Codex exposes outline_panel_global_action');
  assert(wbTools.some((t) => t.name === 'outline_panel_global_action'), 'WorkBuddy exposes outline_panel_global_action');

  // 2. Prompt synthetic filter compatibility + array/object map parsing + file-sharing edge rejection
  const msgs = gsMod.buildGlobalSynthesisMessages({ sessions: [] }, { arrayMaps: true });
  assert(msgs.prompt.startsWith("Synthesize how the user's judgment evolved across parallel coding sessions on the same host."), 'Global synthesis prompt matches internal synthetic filter');
  const validIds = new Set(['s1', 's2']);
  const arrParsed = gsMod.parseAndValidateGlobalSynthesis(JSON.stringify({
    structured_output: {
      goal: 'Unify parity',
      summary: 'Moved from AGY-only to 4-host core.',
      pivots: [{ sessionId: 's1', from: 'AGY only', to: 'Shared core', reason: 'Zero drift' }],
      edges: [
        { fromSessionId: 's1', toSessionId: 's2', type: 'depends_on', label: '共享 foo.mjs' },
        { fromSessionId: 's1', toSessionId: 's2', type: 'depends_on', label: 'Schema drives UI' }
      ],
      sessionTitles: [{ sessionId: 's1', title: 'Core extraction' }],
      sessionGoals: [{ sessionId: 's2', goal: 'Wire all hosts' }]
    }
  }), { blocks: [{ sourceSessionId: 's1', updatedAt: 10 }, { sourceSessionId: 's2', updatedAt: 20 }], validIds, scopeKey: 'all:today:*' });
  assert.equal(arrParsed.edges.length, 1, 'File-sharing edge rejected while valid edge kept');
  assert.equal(arrParsed.edges[0].label, 'Schema drives UI');
  assert.equal(arrParsed.sessionTitles.s1, 'Core extraction');
  assert.equal(arrParsed.sessionGoals.s2, 'Wire all hosts');
  const mapParsed = gsMod.parseAndValidateGlobalSynthesis(JSON.stringify({
    goal: 'Legacy map',
    summary: 'Still parsed cleanly',
    pivots: [],
    edges: [],
    sessionTitles: { s1: 'Legacy title' },
    sessionGoals: { s2: 'Legacy goal' }
  }), { blocks: [], validIds, scopeKey: 'k' });
  assert.equal(mapParsed.sessionTitles.s1, 'Legacy title');
  assert.equal(mapParsed.sessionGoals.s2, 'Legacy goal');

  // 3. Coordinator dedup + v2 scoped persistence + clear
  const coord = gsMod.createGlobalSynthesisCoordinator();
  let runCount = 0;
  const [r1, r2] = await Promise.all([
    coord.runScoped('scope-a', async () => { runCount += 1; await new Promise((r) => setTimeout(r, 10)); return 'ok'; }),
    coord.runScoped('scope-a', async () => { runCount += 1; return 'dup'; })
  ]);
  assert.equal(runCount, 1, 'Concurrent global synthesis deduplicates by scopeKey');
  assert.equal(r1, 'ok');
  assert.equal(r2, 'ok');

  const tmpPar = fs.mkdtempSync(path.join(os.tmpdir(), 'outline-parity-'));
  const prevParEnv = {
    OUTLINE_CODEX_HOME: process.env.OUTLINE_CODEX_HOME,
    OUTLINE_CODEX_DATA_DIR: process.env.OUTLINE_CODEX_DATA_DIR,
    OUTLINE_WORKBUDDY_HOME: process.env.OUTLINE_WORKBUDDY_HOME,
    OUTLINE_WORKBUDDY_DATA_DIR: process.env.OUTLINE_WORKBUDDY_DATA_DIR,
    DSH_OUTLINE_DATA_DIR: process.env.DSH_OUTLINE_DATA_DIR
  };
  try {
    const nowIso = new Date().toISOString();
    const nowMs = Date.now();

    // 4. Codex active discovery + synthesis + clear_synthesis
    const cxHome = path.join(tmpPar, 'codex-home');
    const cxData = path.join(tmpPar, 'codex-data');
    const cxRollDir = path.join(cxHome, 'sessions', '2026', '12', '28');
    fs.mkdirSync(cxRollDir, { recursive: true });
    process.env.OUTLINE_CODEX_HOME = cxHome;
    process.env.OUTLINE_CODEX_DATA_DIR = cxData;
    const cxId1 = '11111111-1111-4111-8111-111111111111';
    const cxId2 = '22222222-2222-4222-8222-222222222222';
    const writeRollout = (id, text) => {
      fs.writeFileSync(path.join(cxRollDir, `rollout-2026-12-28-${id}.jsonl`), [
        JSON.stringify({ type: 'session_meta', timestamp: nowIso, payload: { id, cwd: '/repo/parity' } }),
        JSON.stringify({ type: 'event_msg', timestamp: nowIso, payload: { type: 'item_completed', turn_id: 't1', item: { type: 'userMessage', content: [{ type: 'text', text }] } } }),
        JSON.stringify({ type: 'event_msg', timestamp: nowIso, payload: { type: 'item_completed', turn_id: 't1', item: { type: 'agentMessage', text: `Done: ${text}` } } })
      ].join('\n'), 'utf8');
    };
    writeRollout(cxId1, 'Design shared synthesis core');
    writeRollout(cxId2, 'Wire Codex global view');
    // Synthetic CLI session must be excluded
    writeRollout('33333333-3333-4333-8333-333333333333', "Synthesize how the user's judgment evolved across parallel coding sessions");

    const cxGlob = await handleCxRpc({
      jsonrpc: '2.0', id: 10, method: 'tools/call',
      params: { name: 'outline_panel_global_get', arguments: { scope: 'all', timeWindow: 'today', filter: 'all', includeChores: true, lang: 'en' } }
    });
    const cxVal = cxGlob.result.structuredContent.value;
    assert.equal(cxVal.canSynthesize, true);
    assert.equal(cxVal.hasSynthesis, false);
    assert.equal(cxVal.board.globalStats.totalSessions, 2, 'Codex actively discovers 2 unsynced rollouts and filters synthetic');

    const cxSynth = await cxRefineMod.synthesizeCodexGlobalSessions(cxVal.board, {
      storeDir: cxData,
      scopeKey: cxVal.board.scopeKey,
      runner: async (_prompt, _model, _hooks, opts) => {
        assert.equal(opts.schema, gsMod.GLOBAL_SYNTHESIS_JSON_SCHEMA);
        return JSON.stringify({
          goal: 'Codex global parity',
          summary: 'Core first then host wiring.',
          pivots: [{ sessionId: cxId1, from: 'Old', to: 'New', reason: 'Unified' }],
          edges: [{ fromSessionId: cxId1, toSessionId: cxId2, type: 'depends_on', label: 'Core schema' }],
          sessionTitles: [{ sessionId: cxId1, title: 'Shared Core' }],
          sessionGoals: [{ sessionId: cxId2, goal: 'Enable Codex global' }]
        });
      }
    });
    assert.equal(cxSynth.sessionTitles[cxId1], 'Shared Core');
    const cxAfter = await handleCxRpc({
      jsonrpc: '2.0', id: 11, method: 'tools/call',
      params: { name: 'outline_panel_global_get', arguments: { scope: 'all', timeWindow: 'today', filter: 'all', lang: 'en' } }
    });
    assert.equal(cxAfter.result.structuredContent.value.hasSynthesis, true);
    assert.equal(cxAfter.result.structuredContent.value.board.goal, 'Codex global parity');
    const cxCleared = await handleCxRpc({
      jsonrpc: '2.0', id: 12, method: 'tools/call',
      params: { name: 'outline_panel_global_action', arguments: { action: 'clear_synthesis', scope: 'all', timeWindow: 'today' } }
    });
    assert.equal(cxCleared.result.structuredContent.value.hasSynthesis, false);
    const cxWbOpen = await handleCxRpc({
      jsonrpc: '2.0', id: 13, method: 'tools/call',
      params: { name: 'outline_open', arguments: { view: 'global', scope: 'all' } }
    });
    assert.equal(cxWbOpen.result.structuredContent.view, 'global');
    assert.equal(cxWbOpen.result.structuredContent.scope, 'all');
    const cxWbBoard = await handleCxRpc({
      jsonrpc: '2.0', id: 14, method: 'tools/call',
      params: { name: 'outline_open', arguments: { view: 'board' } }
    });
    assert.equal(cxWbBoard.result.structuredContent.view, 'board');
    assert.equal(cxWbBoard.result.structuredContent.scope, undefined);

    // 5. WorkBuddy active discovery + synthesis (no in-chat fallback) + clear_synthesis
    const wbHome = path.join(tmpPar, 'wb-home');
    const wbData = path.join(tmpPar, 'wb-data');
    const wbProj = path.join(wbHome, 'projects', 'parity');
    fs.mkdirSync(wbProj, { recursive: true });
    process.env.OUTLINE_WORKBUDDY_HOME = wbHome;
    process.env.OUTLINE_WORKBUDDY_DATA_DIR = wbData;
    const writeWbJsonl = (sid, text) => {
      fs.writeFileSync(path.join(wbProj, `${sid}.jsonl`), [
        JSON.stringify({ type: 'message', role: 'user', cwd: '/repo/parity', content: [{ type: 'text', text }], timestamp: nowMs - 2000 }),
        JSON.stringify({ type: 'message', role: 'assistant', status: 'completed', content: [{ type: 'text', text: `OK: ${text}` }], timestamp: nowMs - 1000 })
      ].join('\n'), 'utf8');
    };
    writeWbJsonl('wb-par-1', 'WorkBuddy session one');
    writeWbJsonl('wb-par-2', 'WorkBuddy session two');

    const wbGlob = await handleWbRpc({
      jsonrpc: '2.0', id: 20, method: 'tools/call',
      params: { name: 'outline_panel_global_get', arguments: { scope: 'all', timeWindow: 'today', filter: 'all', includeChores: true, lang: 'zh' } }
    });
    const wbVal = wbGlob.result.structuredContent.value;
    assert.equal(wbVal.canSynthesize, true);
    assert.equal(wbVal.board.globalStats.totalSessions, 2, 'WorkBuddy actively discovers 2 unsynced JSONL sessions');

    await wbRefineMod.synthesizeWorkBuddyGlobalSessions(wbVal.board, {
      storeDir: wbData,
      scopeKey: wbVal.board.scopeKey,
      runner: async () => JSON.stringify({
        type: 'result',
        structured_output: {
          goal: 'WorkBuddy 齐平',
          summary: '完成主动发现与全局精排。',
          pivots: [],
          edges: [{ fromSessionId: 'wb-par-1', toSessionId: 'wb-par-2', type: 'parallel_explore', label: '并行验证' }],
          sessionTitles: [{ sessionId: 'wb-par-1', title: '会话一' }],
          sessionGoals: [{ sessionId: 'wb-par-2', goal: '验证全局视图' }]
        }
      })
    });
    const wbAfter = await handleWbRpc({
      jsonrpc: '2.0', id: 21, method: 'tools/call',
      params: { name: 'outline_panel_global_get', arguments: { scope: 'all', timeWindow: 'today', filter: 'all', lang: 'zh' } }
    });
    assert.equal(wbAfter.result.structuredContent.value.hasSynthesis, true);
    assert.equal(wbAfter.result.structuredContent.value.board.goal, 'WorkBuddy 齐平');
    const wbWbOpen = await handleWbRpc({
      jsonrpc: '2.0', id: 22, method: 'tools/call',
      params: { name: 'outline_open', arguments: { view: 'global', scope: 'all' } }
    });
    assert.equal(wbWbOpen.result.structuredContent.view, 'global');
    assert.equal(wbWbOpen.result.structuredContent.scope, 'all');
    const wbWbOutline = await handleWbRpc({
      jsonrpc: '2.0', id: 23, method: 'tools/call',
      params: { name: 'outline_open', arguments: { view: 'outline' } }
    });
    assert.equal(wbWbOutline.result.structuredContent.view, 'outline');
    assert.equal(wbWbOutline.result.structuredContent.scope, undefined);

    // 6. DSH live session discovery + branch preservation + /global-action synthesize & clear_synthesis
    const dshData = path.join(tmpPar, 'dsh-data');
    process.env.DSH_OUTLINE_DATA_DIR = dshData;
    const makeDshSess = (id, text, extra = {}) => ({
      id,
      seq: 2,
      activity: 'idle',
      cwd: '/repo/parity',
      title: text,
      updatedAt: nowMs,
      header: { origin: extra.origin || 'user', cwd: '/repo/parity', title: text, updatedAt: nowMs },
      requestContext: () => ({ provider: 'mock', model: 'mock-model' }),
      deriveMessages: () => [
        { id: `${id}-u`, role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text }] },
        { id: `${id}-a`, role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text: `Reply ${text}` }] }
      ],
      snapshotEvents: () => []
    });
    const dshLive1 = makeDshSess('dsh-g-1', 'DSH task alpha');
    const dshLive2 = makeDshSess('dsh-g-2', 'DSH task beta');
    const dshSub = makeDshSess('dsh-g-sub', 'Subagent hidden', { origin: 'subagent' });
    const dshRoutes = new Map();
    const dshCommands = new Map();
    const mockSessionsSvc = {
      get: (id) => (id === 'dsh-g-1' ? dshLive1 : id === 'dsh-g-2' ? dshLive2 : id === 'dsh-g-sub' ? dshSub : undefined),
      list: () => [dshLive1, dshLive2, dshSub]
    };
    const mockLlm = {
      prepareCall: async () => ({
        config: {},
        stream: async function* () {
          yield {
            type: 'text-delta',
            index: 0,
            text: JSON.stringify({
              goal: 'DSH global parity',
              summary: 'DSH live sessions synthesized.',
              pivots: [],
              edges: [{ fromSessionId: 'dsh-g-1', toSessionId: 'dsh-g-2', type: 'depends_on', label: 'Alpha informs beta' }],
              sessionTitles: [{ sessionId: 'dsh-g-1', title: 'Alpha' }],
              sessionGoals: [{ sessionId: 'dsh-g-2', goal: 'Beta' }]
            })
          };
          yield { type: 'finish', reason: { kind: 'stop' } };
        }
      })
    };
    const dshCtx = {
      on: () => {},
      effect: () => {},
      tools: { register: () => () => {} },
      get: (k) => (k === 'sessions' ? mockSessionsSvc : k === 'llm' ? mockLlm : undefined),
      inject: (keys, cb) => {
        if (keys.includes('commands')) {
          cb({
            commands: {
              register: (spec) => { dshCommands.set(spec.name, spec); return () => {}; }
            }
          });
        }
        if (keys.includes('webServer')) {
          cb({
            effect: (fn) => fn(),
            webServer: {
              register: (spec) => { dshRoutes.set(spec.path, spec.handler); return () => {}; }
            },
            sessions: mockSessionsSvc,
            llm: mockLlm
          });
        }
      }
    };
    dshHostMod.apply(dshCtx);
    const dshHandler = dshRoutes.get('/api/dsh-outline-sidebar');
    assert(dshHandler, 'DSH web handler mounted');
    const callDshParity = (method, subUrl, body = null) => new Promise((resolve) => {
      const req = {
        method,
        url: subUrl,
        on: (ev, cb) => {
          if (ev === 'data' && body !== null) cb(Buffer.from(JSON.stringify(body)));
          if (ev === 'end') cb();
        }
      };
      const res = {
        status: 200,
        body: '',
        writeHead(s) { this.status = s; },
        end(c) { this.body = c; resolve({ status: this.status, json: JSON.parse(c || '{}') }); }
      };
      void dshHandler(req, res);
    });
    const prepareCall = mockLlm.prepareCall;
    mockLlm.prepareCall = undefined;
    const synthQuery = { action: 'synthesize', sessionId: 'dsh-g-1', scope: 'all' };
    const actionUrl = '/api/dsh-outline-sidebar/global-action';
    const missingModel = await callDshParity('POST', actionUrl, synthQuery);
    assert.equal(missingModel.status, 400);
    assert.match(missingModel.json.error, /LLM service unavailable/);
    mockLlm.prepareCall = prepareCall;
    const route = dshLive1.requestContext;
    dshLive1.requestContext = dshLive2.requestContext = () => null;
    const missingRoute = await callDshParity('POST', actionUrl, synthQuery);
    assert.equal(missingRoute.status, 400);
    assert.match(missingRoute.json.error, /no live session/);
    dshLive1.requestContext = dshLive2.requestContext = route;
    assert(!fs.existsSync(path.join(dshData, 'sessions', 'dsh-g-1.json')), 'Rejected synthesis skips transcript sync');
    const dshGlobGet = await callDshParity('GET', '/api/dsh-outline-sidebar/global-outline?scope=all&timeWindow=today&filter=all&includeChores=1&lang=en');
    assert.equal(dshGlobGet.status, 200);
    assert.equal(dshGlobGet.json.value.canSynthesize, true);
    assert.equal(dshGlobGet.json.value.board.globalStats.totalSessions, 2, 'DSH discovers 2 live sessions and excludes subagent');
    const dshSynthRes = await callDshParity('POST', '/api/dsh-outline-sidebar/global-action', { action: 'synthesize', sessionId: 'dsh-g-1', scope: 'all', timeWindow: 'today', filter: 'all', lang: 'en' });
    assert.equal(dshSynthRes.status, 200);
    assert.equal(dshSynthRes.json.value.hasSynthesis, true);
    assert.equal(dshSynthRes.json.value.board.goal, 'DSH global parity');
    const dshClearRes = await callDshParity('POST', '/api/dsh-outline-sidebar/global-action', { action: 'clear_synthesis', sessionId: 'dsh-g-1', scope: 'all', timeWindow: 'today' });
    assert.equal(dshClearRes.json.value.hasSynthesis, false);
    const wbCmd = dshCommands.get('whiteboard');
    assert(dshCommands.has('outline') && wbCmd, 'DSH registers both /outline and /whiteboard commands');
    const cmdEvents = [];
    const cmdSseRes = {
      writableEnded: false,
      destroyed: false,
      writeHead() {},
      once() {},
      write(chunk) { cmdEvents.push(String(chunk)); },
      end() { this.writableEnded = true; }
    };
    const sseReq = {
      method: 'GET',
      url: '/api/dsh-outline-sidebar/commands?sessionId=dsh-g-1',
      on: () => {}
    };
    void dshHandler(sseReq, cmdSseRes);
    assert.equal(wbCmd.handler({ agent: { sessionId: 'dsh-g-1' }, rawInput: '' }).text, 'Whiteboard');
    assert.equal(wbCmd.handler({ agent: { sessionId: 'dsh-g-1' }, rawInput: 'single' }).text, 'Whiteboard');
    assert.equal(wbCmd.handler({ agent: { sessionId: 'dsh-g-1' }, rawInput: 'global' }).text, 'Whiteboard · Global');
    assert.equal(wbCmd.handler({ agent: { sessionId: 'dsh-g-1' }, rawInput: 'outline' }).text, 'Whiteboard · Outline');
    assert.deepEqual(cmdEvents, [': connected\n\n', 'data: board\n\n', 'data: board\n\n', 'data: global:all\n\n', 'data: tree\n\n']);
    assert.match(wbCmd.handler({ agent: { sessionId: 'dsh-g-1' }, rawInput: 'text' }).text, /Session Outline|会话大纲|#/);
    assert.match(wbCmd.handler({ agent: { sessionId: 'dsh-g-1' }, rawInput: 'export qa' }).text, /Session Outline|会话大纲|#/);
    const wbSplitRes = wbCmd.handler({ agent: { sessionId: 'dsh-g-1' }, rawInput: 'split' });
    assert.equal(wbSplitRes.kind, 'error', 'DSH /whiteboard split rejects unsupported split view');
    assert.match(wbSplitRes.text, /not supported/i);
    const wbRegroupRes = wbCmd.handler({ agent: { sessionId: 'dsh-g-1' }, rawInput: 'regroup' });
    assert.equal(wbRegroupRes.kind, 'error', 'DSH /whiteboard regroup rejects unsupported regroup command');
    assert.match(wbRegroupRes.text, /not supported/i);
    assert.equal(wbCmd.handler({ agent: { sessionId: 'dsh-g-1' }, rawInput: 'clear' }).text, 'Session outline cleared.');
    assert.equal(wbCmd.handler({ agent: {}, rawInput: '' }).kind, 'error');

    // 7. Codex & WorkBuddy decisionChoices extraction
    const decQs = [{ question: 'Pick strategy?', options: ['(Recommended) Shared core', 'Duplicate per host', 'Manual'] }];
    assert.deepEqual(
      extMod.extractStructuredQuestionDecisions(decQs, '"Pick strategy?"="Shared core"'),
      [{ question: 'Pick strategy?', chosen: 'Shared core', rejected: ['Duplicate per host', 'Manual'] }]
    );
    const cxDecParsed = cxParser.parseCodexThreadItemsWithSignals([
      { turn_id: 't1', item_type: 'userMessage', item_json: JSON.stringify({ type: 'userMessage', content: [{ type: 'text', text: 'Choose approach' }] }) },
      { turn_id: 't1', item_type: 'mcpToolCall', item_json: JSON.stringify({ type: 'mcpToolCall', server: 'ui', tool: 'request_user_input', status: 'completed', arguments: { questions: decQs }, result: { answers: { 'Pick strategy?': 'Shared core' } } }) },
      { turn_id: 't2', item_type: 'userMessage', item_json: JSON.stringify({ type: 'userMessage', content: [{ type: 'text', text: 'Next' }] }) },
      { turn_id: 't2', item_type: 'mcpToolCall', item_json: JSON.stringify({ type: 'mcpToolCall', server: 'ui', tool: 'request_user_input', status: 'cancelled', arguments: { questions: decQs }, result: { answers: { 'Pick strategy?': 'Manual' } } }) }
    ], ['/repo']);
    const cxDecTurns = buildNodesFromMessages(cxDecParsed.messages, ['/repo']);
    assert.equal(cxDecTurns[0].decisionChoices.length, 1, 'Completed Codex request_user_input produces decisionChoices');
    assert.equal(cxDecTurns[0].decisionChoices[0].chosen, 'Shared core');
    assert.equal(cxDecTurns[1].decisionChoices, undefined, 'Cancelled request_user_input must not produce false decisionChoices');

    const cxReplyParsed = cxParser.parseCodexThreadItemsWithSignals([
      { turn_id: 't1', item_type: 'userMessage', item_json: JSON.stringify({ type: 'userMessage', content: [{ type: 'text', text: 'Ask user' }] }) },
      { turn_id: 't1', item_type: 'mcpToolCall', item_json: JSON.stringify({ type: 'mcpToolCall', server: 'ui', tool: 'request_user_input', status: 'completed', arguments: { questions: decQs } }) },
      { turn_id: 't2', item_type: 'userMessage', item_json: JSON.stringify({ type: 'userMessage', content: [{ type: 'text', text: '<send_user_message_question_reply>[{"question":"Pick strategy?","answer":"Duplicate per host"}]</send_user_message_question_reply>' }] }) }
    ], ['/repo']);
    const cxReplyTurns = buildNodesFromMessages(cxReplyParsed.messages, ['/repo']);
    assert.equal(cxReplyTurns[0].decisionChoices[0].chosen, 'Duplicate per host', 'send_user_message_question_reply attaches decisionChoices to asking turn');

    const wbDecParsed = wbParser.parseWorkBuddyTranscriptWithSignals([
      JSON.stringify({ type: 'message', role: 'user', providerData: { startsNewUserRequest: true }, content: [{ type: 'text', text: 'Pick wb' }], timestamp: 1000 }),
      JSON.stringify({ type: 'function_call', callId: 'q1', name: 'AskUserQuestion', arguments: JSON.stringify({ questions: decQs }), timestamp: 1001 }),
      JSON.stringify({ type: 'function_call_result', callId: 'q1', name: 'AskUserQuestion', status: 'completed', output: { type: 'text', text: '"Pick strategy?"="Shared core"' }, timestamp: 1002 }),
      JSON.stringify({ type: 'message', role: 'user', providerData: { startsNewUserRequest: true }, content: [{ type: 'text', text: 'Cancel wb' }], timestamp: 2000 }),
      JSON.stringify({ type: 'function_call', callId: 'q2', name: 'AskUserQuestion', arguments: JSON.stringify({ questions: decQs }), timestamp: 2001 }),
      JSON.stringify({ type: 'function_call_result', callId: 'q2', name: 'AskUserQuestion', status: 'cancelled', output: { type: 'text', text: 'cancelled' }, timestamp: 2002 })
    ].join('\n'), ['/repo']);
    const wbDecTurns = buildNodesFromMessages(wbDecParsed.messages, ['/repo']);
    assert.equal(wbDecTurns[0].decisionChoices.length, 1, 'Completed WorkBuddy AskUserQuestion extracts decisionChoices');
    assert.deepEqual(wbDecTurns[0].decisionChoices[0].rejected, ['Duplicate per host', 'Manual']);
    assert.equal(wbDecTurns[1].decisionChoices, undefined, 'Cancelled AskUserQuestion must not emit decisionChoices');

    // 8. UI parity checks: shared bar, mcp-app-bridge, controller, and DSH client
    const barSrc = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/ui/global-view-bar.js'), 'utf8');
    const bridgeSrc = fs.readFileSync(path.join(ROOT, 'lib/browser/mcp-app-bridge.mjs'), 'utf8');
    const ctrlSrc = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/ui/outline-pane-controller.js'), 'utf8');
    const dshSrc = fs.readFileSync(path.join(ROOT, 'dsh/dsh-client.js'), 'utf8');
    assert(!barSrc.includes("state.globalHost === 'agy'"), 'global-view-bar.js no longer gates synthesis to AGY');
    assert(bridgeSrc.includes('includeChores') && bridgeSrc.includes('/api/global-action') && bridgeSrc.includes('outline_panel_global_action'), 'mcp-app-bridge forwards includeChores and global-action');
    assert(!ctrlSrc.includes("state.globalHost === 'agy'") && ctrlSrc.includes('state.homeConversationId'), 'controller unlocks global synthesis and preserves homeConversationId on drill-down');
    assert(dshSrc.includes('/global-action') && dshSrc.includes('dsh-ol-board-bsubbar') && dshSrc.includes('dsh-ol-board-bdrill') && dshSrc.includes('globalIncludeChores') && dshSrc.includes('consumeGlobalEntryAutoRefine'), 'DSH client includes global synthesis, auto-refine, chores toggle, dual-row header, and drill-down');
    assert(dshStoreMod.syncSessionFromDsh !== undefined, 'dsh-store exports syncSessionFromDsh');
    const dshHostSrc = fs.readFileSync(path.join(ROOT, 'dsh/dsh-host.mjs'), 'utf8');
    assert(!dshHostSrc.includes('activeDshSessionsSvc') && !dshHostSrc.includes('activeDshExtras'), 'dsh-host passes sessionsSvc and extrasById via discoverRuntimeOpts with no closure mutable state');

    // Concurrent /global-outline requests must not clobber each other's sessionsService or branch extras
    const dshConcLive = makeDshSess('dsh-conc-1', 'Concurrent task');
    const dshConcChild = makeDshSess('dsh-conc-child', 'Child agent', { origin: 'subagent' });
    let concListCalls = 0;
    const concSessionsSvc = {
      get: (id) => (id === 'dsh-conc-1' ? dshConcLive : id === 'dsh-conc-child' ? dshConcChild : undefined),
      list: () => [dshConcLive, dshConcChild]
    };
    const concSubagentSvc = {
      async listDescendants(parentId) {
        if (parentId !== 'dsh-conc-1') return [];
        const callIdx = ++concListCalls;
        await new Promise((r) => setTimeout(r, callIdx === 1 ? 30 : 2));
        return [{ id: 'dsh-conc-child', kind: 'child', label: 'Helper', activity: 'idle', status: 'completed', updatedAt: nowMs }];
      }
    };
    const concRoutes = new Map();
    dshHostMod.apply({
      on: () => {},
      effect: () => {},
      tools: { register: () => () => {} },
      get: (k) => (k === 'sessions' ? concSessionsSvc : k === 'subagents' ? concSubagentSvc : k === 'llm' ? mockLlm : undefined),
      inject: (keys, cb) => {
        if (keys.includes('commands')) {
          cb({
            commands: {
              register: (spec) => { dshCommands.set(spec.name, spec); return () => {}; }
            }
          });
        }
        if (keys.includes('webServer')) {
          cb({
            effect: (fn) => fn(),
            webServer: { register: (spec) => { concRoutes.set(spec.path, spec.handler); return () => {}; } },
            sessions: concSessionsSvc,
            llm: mockLlm
          });
        }
      }
    });
    const concHandler = concRoutes.get('/api/dsh-outline-sidebar');
    const callConc = (subUrl) => new Promise((resolve) => {
      const req = { method: 'GET', url: subUrl, on: (ev, cb) => { if (ev === 'end') cb(); } };
      const res = { status: 200, writeHead(s) { this.status = s; }, end(c) { resolve({ status: this.status, json: JSON.parse(c || '{}') }); } };
      void concHandler(req, res);
    });
    const [concA, concB] = await Promise.all([
      callConc('/api/dsh-outline-sidebar/global-outline?scope=all&timeWindow=today&filter=all&forceSync=1&lang=en'),
      callConc('/api/dsh-outline-sidebar/global-outline?scope=all&timeWindow=today&filter=all&forceSync=1&lang=en')
    ]);
    assert.equal(concA.status, 200);
    assert.equal(concB.status, 200);
    const concSessionA = concA.json.value.board.blocks.find((b) => b.sourceSessionId === 'dsh-conc-1');
    const concSessionB = concB.json.value.board.blocks.find((b) => b.sourceSessionId === 'dsh-conc-1');
    assert(concSessionA && concSessionB, 'Both concurrent global-outline calls return live session');
    const persistedConc = dshStoreMod.loadSessionReadOnly('dsh-conc-1');
    const concSubNode = persistedConc.nodes.find((n) => n.kind === 'subagent');
    assert(concSubNode && /Child agent/.test(concSubNode.conclusion || concSubNode.branchMeta?.brief || ''), 'Concurrent global-outline preserves sessionsService & branch extras');
  } finally {
    for (const [k, v] of Object.entries(prevParEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    fs.rmSync(tmpPar, { recursive: true, force: true });
  }

  console.log('MULTI_CLIENT_PARITY_VERIFY_PASSED');
}

console.log('UNIFIED_4_PLATFORM_VERIFY_ALL_PASSED');
