import fs from 'node:fs';
import path from 'node:path';
import { wrapZeroImportEsmAsGlobal } from './fs-utils.mjs';

export const PANEL_STYLE_LAYERS = [
  'sidecars/outline_pane/styles/01-design-tokens.css',
  'sidecars/outline_pane/styles/02-shell-and-toolbar.css',
  'sidecars/outline_pane/styles/03-outline-tree.css',
  'sidecars/outline_pane/styles/04-attention-ruler.css',
  'sidecars/outline_pane/styles/05-thought-board-canvas.css',
  'sidecars/outline_pane/styles/06-board-semantic-zoom.css',
  'sidecars/outline_pane/styles/07-board-floating-hud.css',
  'sidecars/outline_pane/styles/08-board-inspector-and-outcome.css'
];

export const PANEL_UI_MODULES = [
  'sidecars/outline_pane/ui/status-icons.js',
  'sidecars/outline_pane/ui/host-bridge.js',
  'sidecars/outline_pane/ui/global-view-bar.js',
  'sidecars/outline_pane/ui/attention-ruler.js',
  'sidecars/outline_pane/ui/outline-tree-renderer.js',
  'sidecars/outline_pane/ui/thought-board-hud.js',
  'sidecars/outline_pane/ui/thought-board-renderer.js',
  'sidecars/outline_pane/ui/thought-board-canvas.js',
  'sidecars/outline_pane/ui/outline-pane-controller.js'
];

export const PANEL_CORE_ASSETS = [
  'sidecars/outline_pane/index.html',
  ...PANEL_STYLE_LAYERS,
  'lib/browser/live-panel.mjs',
  'lib/browser/board-auto-refine.mjs',
  'lib/browser/i18n-core.mjs',
  'lib/browser/density-model.mjs',
  'lib/browser/board-layout.mjs',
  'lib/browser/board-hud-model.mjs',
  'lib/browser/board-sound.mjs',
  'lib/browser/board-export.mjs',
  'lib/browser/mcp-app-bridge.mjs',
  ...PANEL_UI_MODULES
];

const ZERO_IMPORT_GLOBALS = {
  i18n: '__OUTLINE_I18N__',
  boardAutoRefine: '__OUTLINE_BOARD_AUTO_REFINE__',
  density: '__OUTLINE_DENSITY__',
  boardLayout: '__OUTLINE_BOARD_LAYOUT__',
  boardHudModel: '__OUTLINE_BOARD_HUD_MODEL__',
  boardSound: '__OUTLINE_BOARD_SOUND__',
  boardExport: '__OUTLINE_BOARD_EXPORT__',
  mcpAppBridge: '__OUTLINE_MCP_APP_BRIDGE__'
};

function computeAssetsSig(filePaths) {
  return filePaths
    .map((p) => {
      try {
        const st = fs.statSync(p);
        return `${Math.floor(st.mtimeMs)}:${st.size}`;
      } catch {
        return 'missing';
      }
    })
    .join('|');
}

export function createPanelHtmlAssembler({ repoRoot, shimPath = '' } = {}) {
  const rootDir = path.resolve(String(repoRoot || process.cwd()));
  const sidecarDir = path.join(rootDir, 'sidecars', 'outline_pane');
  const stylePaths = PANEL_STYLE_LAYERS.map((rel) => path.join(rootDir, rel));
  const assetPaths = {
    html: path.join(sidecarDir, 'index.html'),
    livePanel: path.join(rootDir, 'lib/browser/live-panel.mjs'),
    boardAutoRefine: path.join(rootDir, 'lib', 'browser', 'board-auto-refine.mjs'),
    i18n: path.join(rootDir, 'lib', 'browser', 'i18n-core.mjs'),
    density: path.join(rootDir, 'lib', 'browser', 'density-model.mjs'),
    boardLayout: path.join(rootDir, 'lib', 'browser', 'board-layout.mjs'),
    boardHudModel: path.join(rootDir, 'lib', 'browser', 'board-hud-model.mjs'),
    boardSound: path.join(rootDir, 'lib', 'browser', 'board-sound.mjs'),
    boardExport: path.join(rootDir, 'lib', 'browser', 'board-export.mjs'),
    icons: path.join(sidecarDir, 'ui', 'status-icons.js'),
    hostBridge: path.join(sidecarDir, 'ui', 'host-bridge.js'),
    globalBar: path.join(sidecarDir, 'ui', 'global-view-bar.js'),
    ruler: path.join(sidecarDir, 'ui', 'attention-ruler.js'),
    treeRenderer: path.join(sidecarDir, 'ui', 'outline-tree-renderer.js'),
    boardHud: path.join(sidecarDir, 'ui', 'thought-board-hud.js'),
    boardRenderer: path.join(sidecarDir, 'ui', 'thought-board-renderer.js'),
    board: path.join(sidecarDir, 'ui', 'thought-board-canvas.js'),
    app: path.join(sidecarDir, 'ui', 'outline-pane-controller.js')
  };
  const resolvedShim = shimPath ? path.resolve(shimPath) : '';
  if (resolvedShim) {
    assetPaths.mcpAppBridge = path.join(rootDir, 'lib', 'browser', 'mcp-app-bridge.mjs');
    assetPaths.shim = resolvedShim;
  }
  const trackedPaths = [...stylePaths, ...Object.values(assetPaths)];
  const cache = { sig: '', html: '' };

  return function readAssembledPanelHtml() {
    const sig = computeAssetsSig(trackedPaths);
    if (cache.html && cache.sig === sig) {
      return cache.html;
    }
    const tpl = fs.readFileSync(assetPaths.html, 'utf8');
    const styles = stylePaths
      .map((p) => `/* === layer: ${path.basename(p)} === */\n${fs.readFileSync(p, 'utf8')}`)
      .join('\n\n');
    const i18n = wrapZeroImportEsmAsGlobal(
      fs.readFileSync(assetPaths.i18n, 'utf8'),
      ZERO_IMPORT_GLOBALS.i18n
    );
    const livePanel = wrapZeroImportEsmAsGlobal(fs.readFileSync(assetPaths.livePanel, 'utf8'), '__OUTLINE_LIVE_PANEL__');
    const boardAutoRefine = wrapZeroImportEsmAsGlobal(
      fs.readFileSync(assetPaths.boardAutoRefine, 'utf8'),
      ZERO_IMPORT_GLOBALS.boardAutoRefine
    );
    const icons = fs.readFileSync(assetPaths.icons, 'utf8');
    const hostBridge = fs.readFileSync(assetPaths.hostBridge, 'utf8');
    const globalBar = fs.readFileSync(assetPaths.globalBar, 'utf8');
    const density = wrapZeroImportEsmAsGlobal(
      fs.readFileSync(assetPaths.density, 'utf8'),
      ZERO_IMPORT_GLOBALS.density
    );
    const boardLayout = wrapZeroImportEsmAsGlobal(
      fs.readFileSync(assetPaths.boardLayout, 'utf8'),
      ZERO_IMPORT_GLOBALS.boardLayout
    );
    const boardHudModel = wrapZeroImportEsmAsGlobal(
      fs.readFileSync(assetPaths.boardHudModel, 'utf8'),
      ZERO_IMPORT_GLOBALS.boardHudModel
    );
    const boardSound = wrapZeroImportEsmAsGlobal(
      fs.readFileSync(assetPaths.boardSound, 'utf8'),
      ZERO_IMPORT_GLOBALS.boardSound
    );
    const boardExport = wrapZeroImportEsmAsGlobal(
      fs.readFileSync(assetPaths.boardExport, 'utf8'),
      ZERO_IMPORT_GLOBALS.boardExport
    );
    const ruler = fs.readFileSync(assetPaths.ruler, 'utf8');
    const treeRenderer = fs.readFileSync(assetPaths.treeRenderer, 'utf8');
    const boardHud = fs.readFileSync(assetPaths.boardHud, 'utf8');
    const boardRenderer = fs.readFileSync(assetPaths.boardRenderer, 'utf8');
    const board = fs.readFileSync(assetPaths.board, 'utf8');
    const app = fs.readFileSync(assetPaths.app, 'utf8');

    let assembled = tpl;
    if (assetPaths.shim) {
      const mcpBridge = wrapZeroImportEsmAsGlobal(
        fs.readFileSync(assetPaths.mcpAppBridge, 'utf8'),
        ZERO_IMPORT_GLOBALS.mcpAppBridge
      );
      const shim = fs.readFileSync(assetPaths.shim, 'utf8');
      assembled = assembled.replace(
        '<script src="/preload.js"></script>',
        () => `<script>\n${mcpBridge}\n${shim}\n</script>`
      );
    }
    assembled = assembled
      .replace('/* __OUTLINE_STYLES__ */', () => styles)
      .replace('/* __OUTLINE_I18N__ */', () => livePanel + '\n' + i18n)
      .replace('/* __OUTLINE_BOARD_AUTO_REFINE__ */', () => boardAutoRefine)
      .replace('/* __OUTLINE_ICONS__ */', () => icons)
      .replace('/* __OUTLINE_HOST_BRIDGE__ */', () => hostBridge)
      .replace('/* __OUTLINE_GLOBAL_VIEW_BAR__ */', () => globalBar)
      .replace('/* __OUTLINE_DENSITY__ */', () => density)
      .replace('/* __OUTLINE_BOARD_LAYOUT__ */', () => boardLayout)
      .replace('/* __OUTLINE_BOARD_HUD_MODEL__ */', () => boardHudModel)
      .replace('/* __OUTLINE_BOARD_SOUND__ */', () => boardSound)
      .replace('/* __OUTLINE_BOARD_EXPORT__ */', () => boardExport)
      .replace('/* __OUTLINE_RULER__ */', () => ruler)
      .replace('/* __OUTLINE_TREE_RENDERER__ */', () => treeRenderer)
      .replace('/* __OUTLINE_BOARD_HUD__ */', () => boardHud)
      .replace('/* __OUTLINE_BOARD_RENDERER__ */', () => boardRenderer)
      .replace('/* __OUTLINE_BOARD__ */', () => board)
      .replace('/* __OUTLINE_APP__ */', () => app);

    cache.sig = sig;
    cache.html = assembled;
    return assembled;
  };
}
