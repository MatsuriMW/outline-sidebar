import fs from 'node:fs';
import path from 'node:path';
import { wrapZeroImportEsmAsGlobal } from './fs-utils.mjs';

export const PANEL_CORE_ASSETS = [
  'sidecars/outline_pane/index.html',
  'sidecars/outline_pane/styles.css',
  'lib/browser/i18n-core.mjs',
  'sidecars/outline_pane/icons.js',
  'lib/browser/density-model.mjs',
  'lib/browser/board-layout.mjs',
  'sidecars/outline_pane/ruler.js',
  'sidecars/outline_pane/board.js',
  'sidecars/outline_pane/app.js'
];

const ZERO_IMPORT_GLOBALS = {
  i18n: '__OUTLINE_I18N__',
  density: '__OUTLINE_DENSITY__',
  boardLayout: '__OUTLINE_BOARD_LAYOUT__'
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
  const assetPaths = {
    html: path.join(sidecarDir, 'index.html'),
    styles: path.join(sidecarDir, 'styles.css'),
    i18n: path.join(rootDir, 'lib', 'browser', 'i18n-core.mjs'),
    icons: path.join(sidecarDir, 'icons.js'),
    density: path.join(rootDir, 'lib', 'browser', 'density-model.mjs'),
    boardLayout: path.join(rootDir, 'lib', 'browser', 'board-layout.mjs'),
    ruler: path.join(sidecarDir, 'ruler.js'),
    board: path.join(sidecarDir, 'board.js'),
    app: path.join(sidecarDir, 'app.js')
  };
  const resolvedShim = shimPath ? path.resolve(shimPath) : '';
  if (resolvedShim) {
    assetPaths.shim = resolvedShim;
  }
  const trackedPaths = Object.values(assetPaths);
  const cache = { sig: '', html: '' };

  return function readAssembledPanelHtml() {
    const sig = computeAssetsSig(trackedPaths);
    if (cache.html && cache.sig === sig) {
      return cache.html;
    }
    const tpl = fs.readFileSync(assetPaths.html, 'utf8');
    const styles = fs.readFileSync(assetPaths.styles, 'utf8');
    const i18n = wrapZeroImportEsmAsGlobal(
      fs.readFileSync(assetPaths.i18n, 'utf8'),
      ZERO_IMPORT_GLOBALS.i18n
    );
    const icons = fs.readFileSync(assetPaths.icons, 'utf8');
    const density = wrapZeroImportEsmAsGlobal(
      fs.readFileSync(assetPaths.density, 'utf8'),
      ZERO_IMPORT_GLOBALS.density
    );
    const boardLayout = wrapZeroImportEsmAsGlobal(
      fs.readFileSync(assetPaths.boardLayout, 'utf8'),
      ZERO_IMPORT_GLOBALS.boardLayout
    );
    const ruler = fs.readFileSync(assetPaths.ruler, 'utf8');
    const board = fs.readFileSync(assetPaths.board, 'utf8');
    const app = fs.readFileSync(assetPaths.app, 'utf8');

    let assembled = tpl;
    if (assetPaths.shim) {
      const shim = fs.readFileSync(assetPaths.shim, 'utf8');
      assembled = assembled.replace(
        '<script src="/preload.js"></script>',
        () => `<script>\n${shim}\n</script>`
      );
    }
    assembled = assembled
      .replace('/* __OUTLINE_STYLES__ */', () => styles)
      .replace('/* __OUTLINE_I18N__ */', () => i18n)
      .replace('/* __OUTLINE_ICONS__ */', () => icons)
      .replace('/* __OUTLINE_DENSITY__ */', () => density)
      .replace('/* __OUTLINE_BOARD_LAYOUT__ */', () => boardLayout)
      .replace('/* __OUTLINE_RULER__ */', () => ruler)
      .replace('/* __OUTLINE_BOARD__ */', () => board)
      .replace('/* __OUTLINE_APP__ */', () => app);

    cache.sig = sig;
    cache.html = assembled;
    return assembled;
  };
}
