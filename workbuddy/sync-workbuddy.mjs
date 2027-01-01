#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveWorkBuddyCli } from './workbuddy-refine-llm.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const MARKETPLACE_NAME = 'outline-sidebar-local';

const SYNC_MAP = [
  ['workbuddy/.codebuddy-plugin/plugin.json', '.codebuddy-plugin/plugin.json'],
  ['workbuddy/.mcp.json', '.mcp.json'],
  ['workbuddy/hooks/hooks.json', 'hooks/hooks.json'],
  ['workbuddy/skills/outline/SKILL.md', 'skills/outline/SKILL.md'],
  ['workbuddy/skills/whiteboard/SKILL.md', 'skills/whiteboard/SKILL.md'],
  ['LICENSE', 'LICENSE'],
  ['NOTICE', 'NOTICE'],
  ['assets/logo.svg', 'assets/logo.svg'],
  ['lib/fs-utils.mjs', 'lib/fs-utils.mjs'],
  ['lib/evidence.mjs', 'lib/evidence.mjs'],
  ['lib/status.mjs', 'lib/status.mjs'],
  ['lib/browser/i18n-core.mjs', 'lib/browser/i18n-core.mjs'],
  ['lib/browser/live-panel.mjs', 'lib/browser/live-panel.mjs'],
  ['lib/browser/board-auto-refine.mjs', 'lib/browser/board-auto-refine.mjs'],
  ['lib/harness-signals.mjs', 'lib/harness-signals.mjs'],
  ['lib/browser/density-model.mjs', 'lib/browser/density-model.mjs'],
  ['lib/board-core.mjs', 'lib/board-core.mjs'],
  ['lib/board-export-io.mjs', 'lib/board-export-io.mjs'],
  ['lib/browser/board-layout.mjs', 'lib/browser/board-layout.mjs'],
  ['lib/browser/board-hud-model.mjs', 'lib/browser/board-hud-model.mjs'],
  ['lib/browser/board-sound.mjs', 'lib/browser/board-sound.mjs'],
  ['lib/browser/board-export.mjs', 'lib/browser/board-export.mjs'],
  ['lib/browser/mcp-app-bridge.mjs', 'lib/browser/mcp-app-bridge.mjs'],
  ['lib/global-board-core.mjs', 'lib/global-board-core.mjs'],
  ['lib/global-board-service.mjs', 'lib/global-board-service.mjs'],
  ['lib/global-discovery.mjs', 'lib/global-discovery.mjs'],
  ['lib/global-synthesis.mjs', 'lib/global-synthesis.mjs'],
  ['lib/ruler.mjs', 'lib/ruler.mjs'],
  ['lib/turn-builder.mjs', 'lib/turn-builder.mjs'],
  ['lib/parsers/agy-transcript.mjs', 'lib/parsers/agy-transcript.mjs'],
  ['lib/parsers/codex-transcript.mjs', 'lib/parsers/codex-transcript.mjs'],
  ['lib/parsers/workbuddy-transcript.mjs', 'lib/parsers/workbuddy-transcript.mjs'],
  ['lib/transcript-parser.mjs', 'lib/transcript-parser.mjs'],
  ['lib/branch-utils.mjs', 'lib/branch-utils.mjs'],
  ['lib/refine-core.mjs', 'lib/refine-core.mjs'],
  ['lib/refine-runner.mjs', 'lib/refine-runner.mjs'],
  ['lib/outline-core.mjs', 'lib/outline-core.mjs'],
  ['lib/session-store.mjs', 'lib/session-store.mjs'],
  ['lib/mcp-transport.mjs', 'lib/mcp-transport.mjs'],
  ['lib/mcp-app-server.mjs', 'lib/mcp-app-server.mjs'],
  ['lib/extraction-signals.mjs', 'lib/extraction-signals.mjs'],
  ['lib/panel-assembler.mjs', 'lib/panel-assembler.mjs'],
  ['lib/update-checker.mjs', 'lib/update-checker.mjs'],
  ['sidecars/outline_pane/index.html', 'sidecars/outline_pane/index.html'],
  ['sidecars/outline_pane/styles/01-design-tokens.css', 'sidecars/outline_pane/styles/01-design-tokens.css'],
  ['sidecars/outline_pane/styles/02-shell-and-toolbar.css', 'sidecars/outline_pane/styles/02-shell-and-toolbar.css'],
  ['sidecars/outline_pane/styles/03-outline-tree.css', 'sidecars/outline_pane/styles/03-outline-tree.css'],
  ['sidecars/outline_pane/styles/04-attention-ruler.css', 'sidecars/outline_pane/styles/04-attention-ruler.css'],
  ['sidecars/outline_pane/styles/05-thought-board-canvas.css', 'sidecars/outline_pane/styles/05-thought-board-canvas.css'],
  ['sidecars/outline_pane/styles/06-board-semantic-zoom.css', 'sidecars/outline_pane/styles/06-board-semantic-zoom.css'],
  ['sidecars/outline_pane/styles/07-board-floating-hud.css', 'sidecars/outline_pane/styles/07-board-floating-hud.css'],
  ['sidecars/outline_pane/styles/08-board-inspector-and-outcome.css', 'sidecars/outline_pane/styles/08-board-inspector-and-outcome.css'],
  ['sidecars/outline_pane/ui/status-icons.js', 'sidecars/outline_pane/ui/status-icons.js'],
  ['sidecars/outline_pane/ui/host-bridge.js', 'sidecars/outline_pane/ui/host-bridge.js'],
  ['sidecars/outline_pane/ui/global-view-bar.js', 'sidecars/outline_pane/ui/global-view-bar.js'],
  ['sidecars/outline_pane/ui/attention-ruler.js', 'sidecars/outline_pane/ui/attention-ruler.js'],
  ['sidecars/outline_pane/ui/outline-tree-renderer.js', 'sidecars/outline_pane/ui/outline-tree-renderer.js'],
  ['sidecars/outline_pane/ui/thought-board-hud.js', 'sidecars/outline_pane/ui/thought-board-hud.js'],
  ['sidecars/outline_pane/ui/thought-board-renderer.js', 'sidecars/outline_pane/ui/thought-board-renderer.js'],
  ['sidecars/outline_pane/ui/thought-board-canvas.js', 'sidecars/outline_pane/ui/thought-board-canvas.js'],
  ['sidecars/outline_pane/ui/outline-pane-controller.js', 'sidecars/outline_pane/ui/outline-pane-controller.js'],
  ['workbuddy/workbuddy-db.mjs', 'workbuddy/workbuddy-db.mjs'],
  ['workbuddy/workbuddy-store.mjs', 'workbuddy/workbuddy-store.mjs'],
  ['workbuddy/workbuddy-refine-llm.mjs', 'workbuddy/workbuddy-refine-llm.mjs'],
  ['workbuddy/workbuddy-hook-handler.mjs', 'workbuddy/workbuddy-hook-handler.mjs'],
  ['workbuddy/mcp-app-shim.js', 'workbuddy/mcp-app-shim.js'],
  ['workbuddy/mcp-server.mjs', 'workbuddy/mcp-server.mjs']
];

const EXECUTABLE_TARGETS = new Set([
  'workbuddy/mcp-server.mjs',
  'workbuddy/workbuddy-hook-handler.mjs'
]);

function copyPluginTree(destDir) {
  for (const [srcRel, dstRel] of SYNC_MAP) {
    const src = path.join(ROOT, srcRel);
    const dst = path.join(destDir, dstRel);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
    if (EXECUTABLE_TARGETS.has(dstRel)) {
      fs.chmodSync(dst, 0o755);
    }
  }
}

function writeMarketplaceManifest(marketplaceRoot) {
  const mpPath = path.join(marketplaceRoot, '.codebuddy-plugin', 'marketplace.json');
  const pluginManifest = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'workbuddy', '.codebuddy-plugin', 'plugin.json'), 'utf8')
  );
  fs.mkdirSync(path.dirname(mpPath), { recursive: true });
  const manifest = {
    name: MARKETPLACE_NAME,
    description: 'Whiteboard local marketplace for WorkBuddy.',
    owner: {
      name: 'MatsuriMW',
      url: 'https://github.com/MatsuriMW'
    },
    plugins: [
      {
        name: 'outline-sidebar',
        description: '3-level topic cognitive map right-hand panel for WorkBuddy.',
        source: './plugins/outline-sidebar',
        category: 'Productivity',
        version: pluginManifest.version
      }
    ]
  };
  fs.writeFileSync(mpPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
}

function backupWorkBuddyConfigs(wbHome, label) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupDir = path.join(os.homedir(), 'Backups', `${label}-outline-${stamp}`);
  const relFiles = [
    'mcp.json',
    'settings.json',
    path.join('plugins', 'installed_plugins.json'),
    path.join('plugins', 'known_marketplaces.json')
  ];
  let backedUp = false;
  for (const rel of relFiles) {
    const src = path.join(wbHome, rel);
    if (fs.existsSync(src)) {
      const dst = path.join(backupDir, rel);
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.copyFileSync(src, dst);
      backedUp = true;
    }
  }
  return backedUp ? backupDir : '';
}

function runCodebuddy(args, wbHome) {
  const bin = resolveWorkBuddyCli();
  const res = spawnSync(bin, args, {
    encoding: 'utf8',
    windowsHide: true,
    env: {
      ...process.env,
      CODEBUDDY_CONFIG_DIR: wbHome,
      WORKBUDDY_CONFIG_DIR: wbHome
    }
  });
  return {
    status: res.status ?? 1,
    stdout: String(res.stdout || ''),
    stderr: String(res.stderr || '')
  };
}

function syncCachedPluginDirs(wbHome) {
  const cacheBase = path.join(wbHome, 'plugins', 'cache', MARKETPLACE_NAME, 'outline-sidebar');
  if (!fs.existsSync(cacheBase)) return [];
  const updated = [];
  for (const ent of fs.readdirSync(cacheBase, { withFileTypes: true })) {
    if (ent.isDirectory()) {
      const target = path.join(cacheBase, ent.name);
      copyPluginTree(target);
      updated.push(target);
    }
  }
  return updated;
}

function registerDirectMcp(wbHome, pluginDest) {
  const mcpPath = path.join(wbHome, 'mcp.json');
  let data = { mcpServers: {} };
  if (fs.existsSync(mcpPath)) {
    const raw = fs.readFileSync(mcpPath, 'utf8').trim();
    if (raw) data = JSON.parse(raw);
  }
  if (!data.mcpServers || typeof data.mcpServers !== 'object') data.mcpServers = {};
  data.mcpServers['outline-sidebar'] = {
    type: 'stdio',
    command: 'node',
    args: ['--no-warnings', path.join(pluginDest, 'workbuddy', 'mcp-server.mjs')],
    env: {
      OUTLINE_WORKBUDDY_HOME: wbHome
    }
  };
  fs.writeFileSync(mcpPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  console.log(`Registered direct MCP server in ${mcpPath}`);
}

function parseTargetHomes() {
  const envHome = (process.env.OUTLINE_WORKBUDDY_HOME || '').trim();
  if (envHome) {
    return [{ label: 'workbuddy', home: envHome }];
  }
  const idx = process.argv.indexOf('--target');
  const target = idx >= 0 ? String(process.argv[idx + 1] || 'workbuddy').trim().toLowerCase() : 'workbuddy';
  const home = os.homedir();
  if (target === 'workbuddy-ai') {
    return [{ label: 'workbuddy-ai', home: path.join(home, '.workbuddy-ai') }];
  }
  if (target === 'all') {
    return [
      { label: 'workbuddy', home: path.join(home, '.workbuddy') },
      { label: 'workbuddy-ai', home: path.join(home, '.workbuddy-ai') }
    ].filter((t) => fs.existsSync(t.home));
  }
  return [{ label: 'workbuddy', home: path.join(home, '.workbuddy') }];
}

const filesOnly = process.argv.includes('--files-only');
const mcpDirect = process.argv.includes('--mcp-direct');

for (const { label, home: wbHome } of parseTargetHomes()) {
  const marketplaceRoot = path.join(wbHome, 'local-marketplaces', 'outline-sidebar');
  const pluginDest = path.join(marketplaceRoot, 'plugins', 'outline-sidebar');

  copyPluginTree(pluginDest);
  writeMarketplaceManifest(marketplaceRoot);
  console.log(`[${label}] Synced ${SYNC_MAP.length} files to ${pluginDest}`);

  if (filesOnly) continue;

  const backupDir = backupWorkBuddyConfigs(wbHome, label);
  if (backupDir) console.log(`[${label}] Backed up config to ${backupDir}`);

  if (mcpDirect) {
    registerDirectMcp(wbHome, pluginDest);
    continue;
  }

  const valRes = runCodebuddy(['plugin', 'validate', pluginDest], wbHome);
  if (valRes.status !== 0) {
    console.error(`[${label}] Plugin validation failed:`, valRes.stderr || valRes.stdout);
    process.exit(1);
  }
  console.log(`[${label}] Validated plugin manifest.`);

  const listMp = runCodebuddy(['plugin', 'marketplace', 'list'], wbHome);
  if (!listMp.stdout.includes(MARKETPLACE_NAME)) {
    const addMp = runCodebuddy(['plugin', 'marketplace', 'add', marketplaceRoot], wbHome);
    if (addMp.status !== 0) {
      console.error(`[${label}] Failed to add local marketplace:`, addMp.stderr || addMp.stdout);
      process.exit(1);
    }
    console.log(`[${label}] Added local marketplace: ${MARKETPLACE_NAME}`);
  }

  const installRes = runCodebuddy(['plugin', 'install', `outline-sidebar@${MARKETPLACE_NAME}`], wbHome);
  if (installRes.status !== 0) {
    console.error(`[${label}] Failed to install plugin:`, installRes.stderr || installRes.stdout);
    process.exit(1);
  }
  console.log(`[${label}] Installed/refreshed plugin: outline-sidebar@${MARKETPLACE_NAME}`);

  const cached = syncCachedPluginDirs(wbHome);
  if (cached.length > 0) {
    console.log(`[${label}] Refreshed plugin cache: ${cached.join(', ')}`);
  }
}
