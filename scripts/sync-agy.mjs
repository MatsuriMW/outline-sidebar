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
  ['lib/fs-utils.mjs', 'lib/fs-utils.mjs'],
  ['lib/evidence.mjs', 'lib/evidence.mjs'],
  ['lib/status.mjs', 'lib/status.mjs'],
  ['lib/i18n-core.mjs', 'lib/i18n-core.mjs'],
  ['lib/harness-signals.mjs', 'lib/harness-signals.mjs'],
  ['lib/density-model.mjs', 'lib/density-model.mjs'],
  ['lib/board-core.mjs', 'lib/board-core.mjs'],
  ['lib/board-layout.mjs', 'lib/board-layout.mjs'],
  ['lib/global-board-core.mjs', 'lib/global-board-core.mjs'],
  ['lib/global-discovery.mjs', 'lib/global-discovery.mjs'],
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
  ['lib/extraction-signals.mjs', 'lib/extraction-signals.mjs'],
  ['lib/panel-assembler.mjs', 'lib/panel-assembler.mjs'],
  ['lib/update-checker.mjs', 'lib/update-checker.mjs'],
  ['scripts/session-io.mjs', 'scripts/session-io.mjs'],
  ['scripts/store.mjs', 'scripts/store.mjs'],
  ['scripts/branches.mjs', 'scripts/branches.mjs'],
  ['scripts/agy-worker-pool.mjs', 'scripts/agy-worker-pool.mjs'],
  ['scripts/refine-llm.mjs', 'scripts/refine-llm.mjs'],
  ['scripts/mcp-server.mjs', 'scripts/mcp-server.mjs'],
  ['scripts/hook-handler.mjs', 'scripts/hook-handler.mjs'],
  ['sidecars/outline_pane/sidecar.json', 'sidecars/outline_pane/sidecar.json'],
  ['sidecars/outline_pane/main.mjs', 'sidecars/outline_pane/main.mjs'],
  ['sidecars/outline_pane/index.html', 'sidecars/outline_pane/index.html'],
  ['sidecars/outline_pane/styles.css', 'sidecars/outline_pane/styles.css'],
  ['sidecars/outline_pane/icons.js', 'sidecars/outline_pane/icons.js'],
  ['sidecars/outline_pane/ruler.js', 'sidecars/outline_pane/ruler.js'],
  ['sidecars/outline_pane/board.js', 'sidecars/outline_pane/board.js'],
  ['sidecars/outline_pane/app.js', 'sidecars/outline_pane/app.js']
];

const EXECUTABLE_TARGETS = new Set([
  'scripts/hook-handler.mjs',
  'scripts/mcp-server.mjs'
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
