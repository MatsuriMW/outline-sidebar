#!/usr/bin/env node
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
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
  buildNodesFromMessages,
  toMarkdown
} from '../lib/outline-core.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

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
// PART B: Verify Google Antigravity Edition (v1.3.1 Sidecar + Scoped MCP)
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
assert.equal(agyManifest.version, '1.3.1');
assert(fs.existsSync(path.join(ROOT, agyManifest.logo)), 'Antigravity logo exists');

const mcpConfig = JSON.parse(fs.readFileSync(path.join(ROOT, 'mcp_config.json'), 'utf8'));
assert(mcpConfig.mcpServers && mcpConfig.mcpServers.outline);
assert(!mcpConfig.mcpServers.outline.env, 'No duplicate env in mcp_config.json');

const hooksConfig = JSON.parse(fs.readFileSync(path.join(ROOT, 'hooks.json'), 'utf8'));
assert(!JSON.stringify(hooksConfig).includes('${PLUGIN_ROOT}'), 'hooks.json uses relative paths');

const skillMd = fs.readFileSync(path.join(ROOT, 'skills/outline/SKILL.md'), 'utf8');
assert.match(skillMd, /^---\nname:\s*outline\n/);
assert(
  skillMd.includes('sidecar://outline-sidebar/outline_pane/') && /do NOT call any `outline_\*` MCP tool/i.test(skillMd),
  'SKILL.md specifies zero-tool fast open for bare /outline'
);
const outlineRuleMd = fs.readFileSync(path.join(ROOT, 'rules/outline-sync.md'), 'utf8');
assert(
  outlineRuleMd.includes('sidecar://outline-sidebar/outline_pane/') && /do \*\*not\*\* call any `outline_\*` MCP tool/i.test(outlineRuleMd),
  'rules/outline-sync.md specifies zero-tool fast open for bare /outline'
);

const sidecarJson = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/sidecar.json'), 'utf8')
);
assert.equal(sidecarJson.has_web_ui, true);
assert.equal(sidecarJson.ui_config.views[0].entrypoint, 'SIDECAR_UI_ENTRYPOINT_AUX_PANE');

const sidecarHtml = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/index.html'), 'utf8');
const sidecarStyles = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/styles.css'), 'utf8');
const sidecarIcons = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/icons.js'), 'utf8');
const sidecarApp = fs.readFileSync(path.join(ROOT, 'sidecars/outline_pane/app.js'), 'utf8');
for (const [label, text] of [
  ['index.html', sidecarHtml],
  ['styles.css', sidecarStyles],
  ['icons.js', sidecarIcons],
  ['app.js', sidecarApp]
]) {
  assert(!text.includes('http://') && !text.includes('https://'), `Zero external URLs in sidecar ${label}`);
}
assert(sidecarHtml.includes('/preload.js'), 'sidecar index.html loads /preload.js');
assert(sidecarHtml.includes('__OUTLINE_STYLES__') && sidecarHtml.includes('__OUTLINE_ICONS__') && sidecarHtml.includes('__OUTLINE_APP__'), 'sidecar index.html uses inline assembly markers');
assert(sidecarIcons.includes('ICON_REFRESH') && sidecarIcons.includes('ICON_DECIDED') && sidecarIcons.includes('ICON_OPEN') && sidecarIcons.includes('ICON_REFINE'), 'sidecar icons.js defines inline SVG icons');
assert(sidecarApp.includes('window.sidecar.conversationId'), 'sidecar app.js reads window.sidecar.conversationId');
assert(sidecarApp.includes("'1.3.1'"), 'sidecar app.js version constant present');
assert(!sidecarApp.includes('v${CLIENT_BUILD}'), 'sidecar app.js must not display version number in UI');
assert(sidecarApp.includes('detail: 2'), 'sidecar app.js defaults to detail: 2');
assert(sidecarHtml.includes('densityBtn'), 'sidecar index.html includes densityBtn');
assert(sidecarApp.includes('function formatTurn(n) { return `#${n}`; }'), 'sidecar app.js formats turns as #1, #2, #3');
assert(!sidecarApp.includes("padStart(2, '0')"), 'sidecar app.js does not zero-pad turn numbers');
assert(sidecarApp.includes('data-open-file'), 'sidecar app.js includes clickable data-open-file');
assert(sidecarApp.includes('toggleAuxPane'), 'sidecar app.js calls toggleAuxPane');
assert(sidecarApp.includes('toggleConversation'), 'sidecar app.js calls toggleConversation');
assert(sidecarApp.includes('data-open-conv'), 'sidecar app.js includes data-open-conv');
assert(sidecarApp.includes('turn-drawer'), 'sidecar app.js includes turn-drawer');
assert(sidecarApp.includes("apiPostAction('refine')"), 'sidecar app.js triggers silent backend refine');
assert(!sidecarApp.includes('agent.sendMessage'), 'sidecar app.js refine does not pollute main chat via sendMessage');
assert(sidecarApp.includes("qs.set('sync', '1')"), 'sidecar app.js polls with sync=1');
assert(sidecarApp.includes('inline-actionbar') && sidecarApp.includes('data-spark-id'), 'sidecar app.js includes inline-actionbar and data-spark-id');
assert(!sidecarApp.includes('class="quote-btn"'), 'sidecar app.js has no hover quote-btn');
assert(!sidecarHtml.includes('id="langBtn"') && !sidecarApp.includes('id="langBtn"'), 'sidecar removes language switcher button');
assert(sidecarApp.includes('verifiedTip'), 'sidecar app.js uses dedicated verifiedTip tooltip');
assert(!sidecarApp.includes('showFull && !showAll'), 'sidecar app.js allows expanding earlier siblings at all densities');
assert(sidecarApp.includes('isTopicGroup'), 'sidecar app.js handles synthetic isTopicGroup headers');
assert(sidecarApp.includes('scrollWidth'), 'sidecar app.js scrolls attention ruler to rightmost latest block');
assert(sidecarApp.includes('idlePollStreak'), 'sidecar app.js uses adaptive polling backoff');
assert(sidecarApp.includes("'wheel'"), 'sidecar app.js supports horizontal wheel scrubbing on attention ruler');
assert(sidecarApp.includes('data-title-row'), 'sidecar app.js marks full title row with data-title-row');
assert(sidecarApp.includes("'dblclick'"), 'sidecar app.js binds dblclick listener');
assert(sidecarApp.includes('toggleTitleRowFold'), 'sidecar app.js defines toggleTitleRowFold');
assert(sidecarApp.includes('handleTitleRowDoubleClick'), 'sidecar app.js defines handleTitleRowDoubleClick');
assert(sidecarApp.includes('extractLocateSnippet'), 'sidecar app.js defines extractLocateSnippet');
assert(sidecarApp.includes('resolveSourceTargetNode'), 'sidecar app.js defines resolveSourceTargetNode');
assert(sidecarStyles.includes('user-select: none'), 'sidecar styles.css disables accidental text selection on title rows');
assert(sidecarApp.includes('status-icon-btn') && sidecarApp.includes('status-picker') && sidecarApp.includes('mark-folded-count'), 'sidecar app.js renders 20-status leading icons, picker, and folded count pill');
assert(sidecarStyles.includes('.status-icon-btn') && sidecarStyles.includes('.status-picker') && sidecarStyles.includes('.mark-folded-count'), 'sidecar styles.css defines status icon, picker, and folded count styles');
assert(!sidecarApp.includes('fold-bullet') && !sidecarApp.includes('fold-toggle') && !sidecarApp.includes('class="dot'), 'sidecar app.js replaces legacy dots and chevrons with status icons');
assert(sidecarIcons.includes('STATUS_META') && sidecarIcons.includes('renderStatusSvg'), 'sidecar icons.js exports todoseq status icons');
assert(sidecarIcons.includes('ICON_FILE'), 'sidecar icons.js defines inline file icon');
assert(sidecarApp.includes('sub-files') && sidecarStyles.includes('.sub-files'), 'sidecar renders related files row beneath title when expanded');
assert(!sidecarApp.includes("'Attention ruler'") && sidecarApp.includes("rulerName: '注意力刻度尺'"), 'sidecar uses 注意力刻度尺 label');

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
  const res = spawnSync('node', ['./scripts/hook-handler.mjs'], {
    cwd: ROOT,
    env: agyEnv,
    input: JSON.stringify(payload),
    encoding: 'utf8'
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
const sidecarMod = await import(path.join(ROOT, 'sidecars/outline_pane/main.mjs'));
assert.equal(sidecarMod.handleHealth().version, '1.3.1');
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
  status: 'WAITING'
});
assert.equal(markA.status, 200);
assert.equal(markA.body.value.nodes[0].pinned, true);
assert.equal(markA.body.value.nodes[0].importance, 2);
assert.equal(markA.body.value.nodes[0].status, 'WAITING');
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
assert.equal(refA.body.value.nodes[1].status, 'WAITING', 'Refine preserves manual status');
assert.equal(refA.body.value.nodes[1].isStatusManual, true);
assert.equal(refA.body.value.nodes[0].status, 'WAITING', 'Topic group rolls up child status');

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
  const proc = spawn('node', ['./scripts/mcp-server.mjs'], { cwd: ROOT, env: agyEnv });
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

assert.equal(mcpReplies[0].result.serverInfo.version, '1.3.1');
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
const raceMod = await import(path.join(ROOT, 'scripts/store.mjs'));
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
const agyIoMod = await import(path.join(ROOT, 'scripts/session-io.mjs'));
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
fs.chmodSync(mockAgyBin, 0o755);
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
const swMd = toMarkdown(refOk.body.value, 'all');
assert(swMd.includes('[swarm]'), 'toMarkdown includes [swarm] tag');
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

const agyStoreMod = await import(path.join(ROOT, 'scripts/store.mjs'));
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
fs.rmSync(tmpAgyStore, { recursive: true, force: true });
fs.rmSync(tmpAgyBrain, { recursive: true, force: true });

// ============================================================================
// PART C: Verify DeepSeek Harness (dsh) Edition (v1.6.1)
// ============================================================================
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
assert.equal(pkg.name, 'dsh-plugin-outline-sidebar');
assert.equal(pkg.version, '1.6.1');
assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml');

const tmpDshStore = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-outline-verify-'));
process.env.DSH_OUTLINE_DATA_DIR = tmpDshStore;

const hostMod = await import(path.join(ROOT, 'index.js'));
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
    content: [{ type: 'text', text: '我先查看代码。' }]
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
    content: [{ type: 'text', text: '好，升到 1.5.1' }]
  },
  {
    role: 'assistant',
    source: { kind: 'model' },
    content: [{ type: 'text', text: '已升级至 1.5.1 并完成验证。' }]
  }
];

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
      if (sid !== 'sess-dsh-bc') return undefined;
      return {
        id: sid,
        requestContext: () => ({ provider: 'deepseek-official', model: 'deepseek-v4-pro' }),
        deriveMessages: () => mockMessages
      };
    }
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
              topics: [
                {
                  title: 'Outline Sidebar 改进',
                  children: [
                    {
                      title: '修复色块点击和更多按钮位置？',
                      question: '修复色块点击和更多按钮位置？',
                      conclusion: '改为行内动作条并实现单条色块切换。',
                      openItems: ['需要顺便升版本吗？']
                    },
                    {
                      title: '升级版本至 1.5.1',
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

for (const toolName of ['outline_record_turn', 'outline_get', 'outline_export', 'outline_regroup', 'outline_clear']) {
  assert(registeredTools.has(toolName), `DSH tool registered: ${toolName}`);
}
assert(registeredCommands.has('outline'), 'DSH /outline command registered');
assert.equal(registeredRoutes.length, 1, 'DSH webServer route registered');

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

// DSH B/C + mark + error preservation + real-user filtering
const dshBf = await callDshRoute('POST', '/api/dsh-outline-sidebar/action', {
  action: 'backfill',
  sessionId: 'sess-dsh-bc'
});
assert.equal(dshBf.status, 200);
assert.equal(dshBf.json.value.nodes.length, 2, 'DSH B excludes injected non-user messages');
assert.equal(dshBf.json.value.nodes[0].title, '修复色块点击和更多按钮位置？');
assert.equal(dshBf.json.value.nodes[0].conclusion, '已将更多按钮改到当前行下方，色块点击仅切换对应条目。');
assert.deepEqual(dshBf.json.value.nodes[0].openItems, ['需要顺便升版本吗？']);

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

mockLlmMode = 'error';
const dshRefErr = await callDshRoute('POST', '/api/dsh-outline-sidebar/action', {
  action: 'refine',
  sessionId: 'sess-dsh-bc'
});
assert.equal(dshRefErr.status, 500);
assert(dshRefErr.json.error.includes('Insufficient Balance'));
const dshAfterErr = await callDshRoute('GET', '/api/dsh-outline-sidebar/outline?sessionId=sess-dsh-bc');
assert.equal(dshAfterErr.json.value.nodes.length, 2, 'LLM error must not wipe existing nodes');
assert.equal(dshAfterErr.json.value.refined, false);

mockLlmMode = 'ok';
const dshRefOk = await callDshRoute('POST', '/api/dsh-outline-sidebar/action', {
  action: 'refine',
  sessionId: 'sess-dsh-bc'
});
assert.equal(dshRefOk.status, 200);
assert.equal(dshRefOk.json.value.refined, true);
assert.equal(dshRefOk.json.value.nodes.length, 3);
assert.equal(dshRefOk.json.value.nodes[1].parentId, 't1');
assert.equal(dshRefOk.json.value.nodes[1].pinned, true, 'Refine preserves pinned flag');
assert.equal(dshRefOk.json.value.nodes[1].importance, 2, 'Refine preserves importance');
assert.equal(dshRefOk.json.value.nodes[1].status, 'TOREVIEW', 'DSH refine preserves manual status');
assert.equal(dshRefOk.json.value.nodes[1].isStatusManual, true);
assert.equal(dshRefOk.json.value.nodes[0].status, 'TOREVIEW', 'DSH topic group rolls up child status');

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

// Browser ModuleLoader test
const clientCode = fs.readFileSync(path.join(ROOT, 'client.js'), 'utf8');
assert(clientCode.includes("CLIENT_BUILD = '1.6.1'"), 'client.js version updated to 1.6.1');
assert(!clientCode.includes('bottom: 40px'), 'client.js uses inline actionbar instead of bottom: 40px overlay');
assert(!clientCode.includes('if (detail < 2) void load(2)'), 'client.js ruler click does not trigger global load(2)');
assert(clientCode.includes('onDoubleClick'), 'client.js binds onDoubleClick on title rows');
assert(clientCode.includes('toggleNodeFold'), 'client.js defines toggleNodeFold');
assert(clientCode.includes('scrollDshChatToNode'), 'client.js defines scrollDshChatToNode');
assert(clientCode.includes('dsh-ol-chat-flash'), 'client.js includes chat flash highlight class');
assert(clientCode.includes('dsh-ol-stbtn') && clientCode.includes('dsh-ol-statuspicker') && clientCode.includes('dsh-ol-mark folded'), 'client.js renders 20-status icons, picker, and folded pill');
assert(!clientCode.includes('dsh-ol-fold') && !clientCode.includes('dsh-ol-bullet') && !clientCode.includes('dsh-ol-dot'), 'client.js replaces legacy dots and chevrons with status icons');
assert(clientCode.includes('dsh-ol-sfiles') && !clientCode.includes('.dsh-ol-nhead:hover .dsh-ol-fbtn'), 'client.js renders related files row beneath title when expanded');
assert(!clientCode.includes("'Attention ruler'") && clientCode.includes("rulerName: '注意力刻度尺'"), 'client.js uses 注意力刻度尺 label');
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
let tabType;
let scopedSlot;
clientExports.apply({
  effect: (fn) => fn(),
  sidebarRightTabs: { register(definition) { tabType = definition; return () => {}; } },
  slots: {
    register(spec, Comp) {
      if (spec.name === 'sidebar.right.pane.tab') {
        assert(Comp({}).tag);
        assert.equal(spec.inject('sess-dsh-2').sessionId, 'sess-dsh-2');
        slotOk = true;
      }
      return () => {};
    },
    inject: (name, cb) => { scopedSlot = name; return cb(); }
  }
});
assert(slotOk, 'DSH Right Sidebar React slot mounted cleanly');
assert.equal(scopedSlot, 'sidebar.right.pane.tab');
assert.equal(tabType.guide[0].id, 'outline');
assert.equal(tabType.guide[0].title(), 'Outline');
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

// Shared 20-status model (lib/status.mjs) tests
assert.equal(STATUSES.length, 20, 'All 20 todoseq statuses present');
assert.equal(MODEL_STATUSES.length, 15, 'MODEL_STATUSES excludes the 5 verdict statuses');
for (const key of STATUSES) {
  assert(STATUS_INFO[key].color.startsWith('#'), `Status ${key} has hex color`);
}
assert.equal(normalizeStatus('canceled'), 'CANCELLED');
assert.equal(normalizeStatus('todo4ai'), 'TODOFORAI');
assert.equal(normalizeStatus('in-progress'), 'DOING');
assert.equal(normalizeStatus('running'), 'DOING');
assert.equal(normalizeStatus('wait'), 'WAITING');
assert.equal(normalizeStatus('need review'), 'TOREVIEW');
assert.equal(normalizeStatus('error'), 'ERRORED');
assert.equal(normalizeStatus('killed'), 'CANCELLED');
assert.equal(nextStatus('TODO'), 'DOING');
assert.equal(nextStatus('DOING'), 'DONE');
assert.equal(nextStatus('TOREVIEW'), 'DONE');
assert.equal(nextStatus('DONE'), 'TODO');
assert.equal(nextStatus('WAITING'), 'DOING');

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
assert.equal(resolvedSamples.find((n) => n.id === 's4').status, 'DELEGATED', 'Turn with running branch resolves to DELEGATED');
assert.equal(resolvedSamples.find((n) => n.id === 'b1').status, 'DOING', 'Running branch resolves to DOING');
assert.equal(resolvedSamples.find((n) => n.id === 'g1').status, 'ERRORED', 'Topic group rolls up ERRORED over DELEGATED/TOREVIEW/DONE');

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
assert.equal(latestOpenWait[0].status, 'WAITING');
const latestNeedOk = attachResolvedStatuses([
  { id: 'n1', kind: 'turn', title: 'Ask', openItems: ['是否提交 PR？'], conclusion: 'asking' }
], { refined: false });
assert.equal(latestNeedOk[0].status, 'NEEDOK');
const latestEditReview = attachResolvedStatuses([
  { id: 'r1', kind: 'turn', title: 'Edited', touchedFiles: ['src/a.js'], conclusion: 'edited' }
], { refined: false });
assert.equal(latestEditReview[0].status, 'TOREVIEW');

fs.rmSync(tmpDshStore, { recursive: true, force: true });

console.log('UNIFIED_3_PLATFORM_VERIFY_ALL_PASSED');
