#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DEST =
  process.env.OUTLINE_AGY_DEST ||
  path.join(os.homedir(), '.gemini', 'config', 'plugins', 'outline-sidebar');

const SYNC_MAP = [
  ['.antigravity-plugin/plugin.json', 'plugin.json'],
  ['.antigravity-plugin/README.md', 'README.md'],
  ['LICENSE', 'LICENSE'],
  ['NOTICE', 'NOTICE'],
  ['hooks.json', 'hooks.json'],
  ['mcp_config.json', 'mcp_config.json'],
  ['assets/logo.svg', 'assets/logo.svg'],
  ['rules/outline-sync.md', 'rules/outline-sync.md'],
  ['skills/outline/SKILL.md', 'skills/outline/SKILL.md'],
  ['skills/whiteboard/SKILL.md', 'skills/whiteboard/SKILL.md'],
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
  ['agy/agy-session-io.mjs', 'agy/agy-session-io.mjs'],
  ['agy/agy-split-layout.mjs', 'agy/agy-split-layout.mjs'],
  ['agy/agy-store.mjs', 'agy/agy-store.mjs'],
  ['agy/agy-branches.mjs', 'agy/agy-branches.mjs'],
  ['agy/agy-worker-pool.mjs', 'agy/agy-worker-pool.mjs'],
  ['agy/agy-refine-llm.mjs', 'agy/agy-refine-llm.mjs'],
  ['agy/mcp-server.mjs', 'agy/mcp-server.mjs'],
  ['agy/hook-handler.mjs', 'agy/hook-handler.mjs'],
  ['sidecars/outline_pane/sidecar.json', 'sidecars/outline_pane/sidecar.json'],
  ['sidecars/outline_pane/main.mjs', 'sidecars/outline_pane/main.mjs'],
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
  ['sidecars/outline_pane/ui/outline-pane-controller.js', 'sidecars/outline_pane/ui/outline-pane-controller.js']
];

const EXECUTABLE_TARGETS = new Set([
  'agy/hook-handler.mjs',
  'agy/mcp-server.mjs'
]);

const shouldRestart = process.argv.includes('--restart');

for (const [srcRel, dstRel] of SYNC_MAP) {
  const src = path.join(ROOT, srcRel);
  const dst = path.join(DEST, dstRel);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
  if (EXECUTABLE_TARGETS.has(dstRel)) {
    fs.chmodSync(dst, 0o755);
  }
}

if (shouldRestart) {
  const mainDst = path.join(DEST, 'sidecars/outline_pane/main.mjs');
  const now = new Date();
  fs.utimesSync(mainDst, now, now);
}

console.log(`Synced ${SYNC_MAP.length} files to ${DEST}${shouldRestart ? ' (triggered sidecar restart)' : ''}`);
