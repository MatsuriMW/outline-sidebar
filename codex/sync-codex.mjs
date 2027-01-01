#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CODEX_HOME = process.env.OUTLINE_CODEX_HOME || path.join(os.homedir(), '.codex');
const MARKETPLACE_NAME = 'outline-sidebar-local';
const MARKETPLACE_ROOT =
  process.env.OUTLINE_CODEX_MARKETPLACE_DIR ||
  path.join(CODEX_HOME, 'local-marketplaces', 'outline-sidebar');
const PLUGIN_DEST = path.join(MARKETPLACE_ROOT, 'plugins', 'outline-sidebar');
const HOOK_MARKER = 'outline-sidebar-codex-hook';

const SYNC_MAP = [
  ['codex/.codex-plugin/plugin.json', '.codex-plugin/plugin.json'],
  ['codex/.mcp.json', '.mcp.json'],
  ['codex/skills/outline/SKILL.md', 'skills/outline/SKILL.md'],
  ['codex/skills/whiteboard/SKILL.md', 'skills/whiteboard/SKILL.md'],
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
  ['codex/codex-db.mjs', 'codex/codex-db.mjs'],
  ['codex/codex-branches.mjs', 'codex/codex-branches.mjs'],
  ['codex/codex-store.mjs', 'codex/codex-store.mjs'],
  ['codex/codex-refine-llm.mjs', 'codex/codex-refine-llm.mjs'],
  ['codex/codex-hook-handler.mjs', 'codex/codex-hook-handler.mjs'],
  ['codex/mcp-app-shim.js', 'codex/mcp-app-shim.js'],
  ['codex/mcp-server.mjs', 'codex/mcp-server.mjs']
];

const EXECUTABLE_TARGETS = new Set([
  'codex/mcp-server.mjs',
  'codex/codex-hook-handler.mjs'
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

function writeMarketplaceManifest() {
  const mpPath = path.join(MARKETPLACE_ROOT, '.agents', 'plugins', 'marketplace.json');
  fs.mkdirSync(path.dirname(mpPath), { recursive: true });
  const manifest = {
    name: MARKETPLACE_NAME,
    interface: {
      displayName: 'Whiteboard Local'
    },
    plugins: [
      {
        name: 'outline-sidebar',
        source: {
          source: 'local',
          path: './plugins/outline-sidebar'
        },
        policy: {
          installation: 'AVAILABLE',
          authentication: 'ON_INSTALL'
        },
        category: 'Productivity'
      }
    ]
  };
  fs.writeFileSync(mpPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
}

function backupCodexConfigFiles() {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupDir = path.join(os.homedir(), 'Backups', `codex-outline-${stamp}`);
  let backedUp = false;
  for (const name of ['config.toml', 'hooks.json']) {
    const src = path.join(CODEX_HOME, name);
    if (fs.existsSync(src)) {
      fs.mkdirSync(backupDir, { recursive: true });
      fs.copyFileSync(src, path.join(backupDir, name));
      backedUp = true;
    }
  }
  return backedUp ? backupDir : '';
}

function resolveCodexCli() {
  const candidates = [
    process.env.OUTLINE_CODEX_BIN,
    path.join(os.homedir(), '.local', 'bin', 'codex'),
    '/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex',
    '/opt/homebrew/bin/codex',
    '/usr/local/bin/codex'
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return 'codex';
}

function runCodex(args) {
  const bin = resolveCodexCli();
  const res = spawnSync(bin, args, { encoding: 'utf8' });
  return {
    status: res.status ?? 1,
    stdout: String(res.stdout || ''),
    stderr: String(res.stderr || '')
  };
}

function syncCachedPluginDirs() {
  const cacheBase = path.join(CODEX_HOME, 'plugins', 'cache', MARKETPLACE_NAME, 'outline-sidebar');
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

function installSessionStartHook() {
  const hooksPath = path.join(CODEX_HOME, 'hooks.json');
  let data = { hooks: {} };
  if (fs.existsSync(hooksPath)) {
    const raw = fs.readFileSync(hooksPath, 'utf8').trim();
    if (raw) data = JSON.parse(raw);
  }
  if (!data.hooks || typeof data.hooks !== 'object') data.hooks = {};
  if (!Array.isArray(data.hooks.SessionStart)) data.hooks.SessionStart = [];

  const handlerPath = path.join(PLUGIN_DEST, 'codex', 'codex-hook-handler.mjs');
  const command = `node --no-warnings "${handlerPath}" # ${HOOK_MARKER}`;

  const already = data.hooks.SessionStart.some((group) =>
    group &&
    Array.isArray(group.hooks) &&
    group.hooks.some((h) => h && typeof h.command === 'string' && h.command.includes(HOOK_MARKER))
  );
  if (already) {
    console.log('SessionStart hook already installed in ~/.codex/hooks.json (skipped).');
    return;
  }

  data.hooks.SessionStart.push({
    hooks: [
      {
        type: 'command',
        command,
        timeout: 5,
        statusMessage: 'Whiteboard thread context'
      }
    ]
  });
  fs.writeFileSync(hooksPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  console.log(`Installed SessionStart hook into ${hooksPath} (approve once in Codex Settings > Hooks).`);
}

const filesOnly = process.argv.includes('--files-only');
const installHooks = process.argv.includes('--install-hooks');

copyPluginTree(PLUGIN_DEST);
writeMarketplaceManifest();
console.log(`Synced ${SYNC_MAP.length} files to ${PLUGIN_DEST}`);

if (!filesOnly) {
  const backupDir = backupCodexConfigFiles();
  if (backupDir) console.log(`Backed up Codex config to ${backupDir}`);

  const listRes = runCodex(['plugin', 'marketplace', 'list']);
  if (!listRes.stdout.includes(MARKETPLACE_NAME)) {
    const addMp = runCodex(['plugin', 'marketplace', 'add', MARKETPLACE_ROOT]);
    if (addMp.status !== 0) {
      console.error('Failed to add local marketplace:', addMp.stderr || addMp.stdout);
      process.exit(1);
    }
    console.log(`Added Codex local marketplace: ${MARKETPLACE_NAME}`);
  }

  const addPlugin = runCodex(['plugin', 'add', `outline-sidebar@${MARKETPLACE_NAME}`]);
  if (addPlugin.status !== 0) {
    console.error('Failed to add Codex plugin:', addPlugin.stderr || addPlugin.stdout);
    process.exit(1);
  }
  console.log(`Installed/refreshed plugin: outline-sidebar@${MARKETPLACE_NAME}`);

  const cached = syncCachedPluginDirs();
  if (cached.length > 0) {
    console.log(`Refreshed plugin cache: ${cached.join(', ')}`);
  }

  if (installHooks) {
    installSessionStartHook();
  }
}
