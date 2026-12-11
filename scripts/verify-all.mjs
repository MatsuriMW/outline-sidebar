#!/usr/bin/env node
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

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
// PART B: Verify Google Antigravity Edition (v1.1.0)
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
assert.equal(agyManifest.version, '1.1.0');
assert(fs.existsSync(path.join(ROOT, agyManifest.logo)), 'Antigravity logo exists');

const mcpConfig = JSON.parse(fs.readFileSync(path.join(ROOT, 'mcp_config.json'), 'utf8'));
assert(mcpConfig.mcpServers && mcpConfig.mcpServers.outline);
assert(!mcpConfig.mcpServers.outline.env, 'No duplicate env in mcp_config.json');

const hooksConfig = JSON.parse(fs.readFileSync(path.join(ROOT, 'hooks.json'), 'utf8'));
assert(!JSON.stringify(hooksConfig).includes('${PLUGIN_ROOT}'), 'hooks.json uses relative paths');

const skillMd = fs.readFileSync(path.join(ROOT, 'skills/outline/SKILL.md'), 'utf8');
assert.match(skillMd, /^---\nname:\s*outline\n/);

const panelHtml = fs.readFileSync(path.join(ROOT, 'scripts/ui/panel.html'), 'utf8');
assert(!panelHtml.includes('http://') && !panelHtml.includes('https://'), 'Zero external URLs in panel.html');

const tmpAgyStore = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-outline-verify-'));
const agyEnv = { ...process.env, OUTLINE_SIDEBAR_DATA_DIR: tmpAgyStore };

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
    if (out.length === 4) {
      proc.kill();
      resolve(out);
    }
  });
  proc.stderr.on('data', (d) => reject(new Error(d.toString())));
  const reqs = [
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } },
    { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} },
    { jsonrpc: '2.0', id: 3, method: 'resources/read', params: { uri: 'ui://outline-sidebar/panel.html' } },
    {
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: {
        name: 'outline_record_turn',
        arguments: { title: '实现 PKCE 模块', parentId: null, conclusion: '采用 S256 并通过单测' }
      }
    }
  ];
  for (const r of reqs) proc.stdin.write(JSON.stringify(r) + '\n');
});

assert.equal(mcpReplies[0].result.serverInfo.version, '1.1.0');
assert.equal(mcpReplies[2].result.contents[0].mimeType, 'text/html;profile=mcp-app');
assert.equal(mcpReplies[3].result.structuredContent.nodes[0].verifiedByCommand, true);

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

// ============================================================================
// PART C: Verify DeepSeek Harness (dsh) Edition (v1.1.0)
// ============================================================================
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
assert.equal(pkg.name, 'dsh-plugin-outline-sidebar');
assert.equal(pkg.version, '1.1.0');
assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml');

const tmpDshStore = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-outline-verify-'));
process.env.DSH_OUTLINE_DATA_DIR = tmpDshStore;

const hostMod = await import(path.join(ROOT, 'index.js'));
assert.deepEqual(hostMod.inject, ['tools']);

const listeners = new Map();
const registeredTools = new Map();
const registeredCommands = new Map();
const registeredRoutes = [];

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

async function callDshRoute(method, urlStr) {
  const req = new EventEmitter();
  req.method = method;
  req.url = urlStr;
  let status = 200;
  let respBody = '';
  const res = { writeHead(s) { status = s; }, end(b) { respBody = b; } };
  const p = registeredRoutes[0].handler(req, res);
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

// Browser ModuleLoader test
const clientCode = fs.readFileSync(path.join(ROOT, 'client.js'), 'utf8');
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
  Component: class {}
};
const clientExports = loadedBundle.factory((spec) => {
  assert.equal(spec, 'react');
  return stubReact;
});
let slotOk = false;
clientExports.apply({
  effect: (fn) => fn(),
  sidebarRightTabs: { register: () => () => {} },
  slots: {
    register(spec, Comp) {
      if (spec.name === 'sidebar.right.pane.tab') {
        assert(Comp({}).tag);
        slotOk = true;
      }
      return () => {};
    },
    inject: (_n, cb) => cb()
  }
});
assert(slotOk, 'DSH Right Sidebar React slot mounted cleanly');
fs.rmSync(tmpDshStore, { recursive: true, force: true });

console.log('UNIFIED_3_PLATFORM_VERIFY_ALL_PASSED');
