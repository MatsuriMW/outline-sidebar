import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { normalizeRelPath } from "../lib/fs-utils.mjs";
import {
  ACTIVE_DIR_HINTS,
  LEGACY_GENERIC_FILES,
  checkCoreLayerIsolation,
  checkDirectiveComments,
  checkDocsConsistency,
  checkDshSessionCreatedNoThrow,
  checkGenericFilenameRatchet,
  checkI18nArchitecture,
  checkNoPersonalPaths,
  checkPanelAssemblerManifest,
  checkPluginManifests,
  checkSidecarNoExternalUrls,
  checkSubprocessSafety,
  checkSyncMapsCompleteness,
  checkFourPlatformVersionSync,
  checkUiTypographyDiscipline,
  checkWindowsPathSafety,
  checkZeroImportGlobals,
  checkZeroRuntimeDeps,
  discoverActiveJsFiles,
  discoverSharedCoreFiles,
  discoverSidecarStyleLayers,
  discoverSidecarUiModules,
  discoverZeroImportBrowserFiles,
  runArchLint,
} from "./lint-arch.mjs";

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("real outline-sidebar repository passes lint-arch across all active JS/MJS files", () => {
  const res = runArchLint(ROOT_DIR, {
    skipSyntaxCheck: process.env.OUTLINE_LINT_ARCH_SYNTAX_CHECKED === "1",
  });
  assert.equal(res.ok, true, res.errors.join("\n"));
  assert.ok(res.fileCount >= 41, `Expected >=41 active JS/MJS files, got ${res.fileCount}`);
  assert.ok(discoverActiveJsFiles(ROOT_DIR).includes("lib/update-checker.mjs"));
});

test("runArchLint skipSyntaxCheck skips only node --check while keeping static rules active", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "osb-skip-syntax-"));
  try {
    fs.writeFileSync(path.join(tmp, "broken.mjs"), "export const x = (\n");
    fs.writeFileSync(path.join(tmp, "package.json"), JSON.stringify({ dependencies: { lodash: "^4.0.0" } }));

    const fullRes = runArchLint(tmp);
    assert.equal(fullRes.ok, false);
    assert.ok(fullRes.errors.some((e) => e.includes("[syntax]") && e.includes("broken.mjs")));
    assert.ok(fullRes.errors.some((e) => e.includes("[zero-runtime-deps]")));

    const skippedRes = runArchLint(tmp, { skipSyntaxCheck: true });
    assert.equal(skippedRes.ok, false);
    assert.ok(!skippedRes.errors.some((e) => e.includes("[syntax]")));
    assert.ok(skippedRes.errors.some((e) => e.includes("[zero-runtime-deps]")));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("checkZeroRuntimeDeps rejects non-empty dependencies", () => {
  assert.deepEqual(checkZeroRuntimeDeps({ dependencies: {} }), []);
  assert.equal(checkZeroRuntimeDeps({ dependencies: { lodash: "^4.0.0" } }).length, 1);
});

test("checkCoreLayerIsolation blocks static and dynamic upward imports from shared core", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "osb-core-"));
  try {
    fs.mkdirSync(path.join(tmp, "lib"), { recursive: true });
    fs.writeFileSync(path.join(tmp, "lib/outline-core.mjs"), "import { x } from '../index.js';\nexport { x };\n");
    assert.equal(checkCoreLayerIsolation(tmp).length, 1);
    fs.writeFileSync(path.join(tmp, "lib/outline-core.mjs"), "export const load = () => import('../index.js');\n");
    assert.equal(checkCoreLayerIsolation(tmp).length, 1);
    fs.writeFileSync(path.join(tmp, "lib/outline-core.mjs"), "import { x } from './fs-utils.mjs';\nexport { x };\n");
    assert.deepEqual(checkCoreLayerIsolation(tmp), []);
    // Auto-discovery catches modules beyond the old manual list (e.g. lib/update-checker.mjs)
    fs.writeFileSync(path.join(tmp, "lib/update-checker.mjs"), "import { x } from '../agy/agy-store.mjs';\nexport { x };\n");
    assert.ok(discoverSharedCoreFiles(tmp).includes("lib/update-checker.mjs"));
    assert.equal(checkCoreLayerIsolation(tmp).length, 1);
    // Any .mjs in lib/ is now shared core (DSH adapters live in dsh/)
    fs.writeFileSync(path.join(tmp, "lib/extra-shared.mjs"), "export const ok = true;\n");
    assert.ok(discoverSharedCoreFiles(tmp).includes("lib/extra-shared.mjs"));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("checkZeroImportGlobals catches imports in any lib/browser/*.mjs module", () => {
  assert.deepEqual(checkZeroImportGlobals(ROOT_DIR), []);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "osb-zi-"));
  try {
    fs.mkdirSync(path.join(tmp, "lib/browser"), { recursive: true });
    fs.writeFileSync(path.join(tmp, "lib/browser/density-model.mjs"), "import fs from 'node:fs';\nexport const x = 1;\n");
    fs.writeFileSync(path.join(tmp, "lib/browser/new-browser-helper.mjs"), "export const y = () => import('./a.mjs');\n");
    const errs = checkZeroImportGlobals(tmp);
    assert.equal(errs.length, 2);
    assert.ok(errs.every((e) => e.includes("zero-import-global")));
    fs.writeFileSync(path.join(tmp, "lib/browser/density-model.mjs"), "export const x = 1;\n");
    fs.writeFileSync(path.join(tmp, "lib/browser/new-browser-helper.mjs"), "export const y = 2;\n");
    assert.deepEqual(checkZeroImportGlobals(tmp), []);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("checkSyncMapsCompleteness passes on repo and catches missing shared lib or nonexistent source", () => {
  assert.deepEqual(checkSyncMapsCompleteness(ROOT_DIR), []);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "osb-sync-"));
  try {
    fs.mkdirSync(path.join(tmp, "lib"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "agy"), { recursive: true });
    fs.writeFileSync(path.join(tmp, "lib/a.mjs"), "export const a = 1;\n");
    fs.writeFileSync(path.join(tmp, "lib/b.mjs"), "export const b = 2;\n");
    fs.writeFileSync(
      path.join(tmp, "agy/sync-agy.mjs"),
      "const SYNC_MAP = [\n  ['lib/a.mjs', 'lib/a.mjs'],\n  ['lib/ghost.mjs', 'lib/ghost.mjs'],\n];\n",
    );
    const errs = checkSyncMapsCompleteness(tmp);
    assert.ok(errs.some((e) => e.includes("sync-map-missing-src") && e.includes("lib/ghost.mjs")));
    assert.ok(errs.some((e) => e.includes("sync-map-incomplete") && e.includes("lib/b.mjs")));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("checkDocsConsistency catches version drift, missing assets, and broken #open-* anchors", () => {
  assert.deepEqual(checkDocsConsistency(ROOT_DIR), []);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "osb-docs-"));
  try {
    fs.mkdirSync(path.join(tmp, ".antigravity-plugin"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "codex/.codex-plugin"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "workbuddy/.codebuddy-plugin"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "docs/components"), { recursive: true });
    fs.writeFileSync(path.join(tmp, ".antigravity-plugin/plugin.json"), JSON.stringify({ version: "2.0.0" }));
    fs.writeFileSync(path.join(tmp, "codex/.codex-plugin/plugin.json"), JSON.stringify({ version: "1.5.0" }));
    fs.writeFileSync(path.join(tmp, "workbuddy/.codebuddy-plugin/plugin.json"), JSON.stringify({ version: "1.4.0" }));
    fs.writeFileSync(path.join(tmp, "package.json"), JSON.stringify({ version: "3.0.0" }));
    fs.writeFileSync(path.join(tmp, "docs/components/ok.webp"), "ok");
    fs.writeFileSync(
      path.join(tmp, "README.md"),
      [
        "outline-sidebar-antigravity-v2.0.0.zip",
        "outline-sidebar-workbuddy-v1.3.0.zip",
        "dsh-plugin-outline-sidebar-2.9.0.tgz",
        "releases/tag/v1.9.9",
        '<img src="docs/components/ok.webp" />',
        '<img src="docs/components/missing.webp" />',
        '[Open](#open-missing)',
      ].join("\n"),
    );
    const errs = checkDocsConsistency(tmp);
    assert.ok(errs.some((e) => e.includes("docs-version-drift") && e.includes("workbuddy")));
    assert.ok(errs.some((e) => e.includes("docs-version-drift") && e.includes("dsh")));
    assert.ok(errs.some((e) => e.includes("docs-version-drift") && e.includes("release-tag")));
    assert.ok(errs.some((e) => e.includes("docs-missing-asset") && e.includes("missing.webp")));
    assert.ok(errs.some((e) => e.includes("docs-broken-anchor") && e.includes("#open-missing")));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("checkSidecarNoExternalUrls blocks external URLs while allowing loopback in main.mjs", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "osb-url-"));
  try {
    fs.mkdirSync(path.join(tmp, "sidecars/outline_pane/ui"), { recursive: true });
    fs.writeFileSync(path.join(tmp, "sidecars/outline_pane/index.html"), '<script src="https://cdn.example.com/a.js"></script>');
    fs.writeFileSync(path.join(tmp, "sidecars/outline_pane/ui/status-icons.js"), "const icon = 'https://cdn.example.com/i.svg';\n");
    fs.writeFileSync(path.join(tmp, "sidecars/outline_pane/main.mjs"), "const u = new URL('/', 'http://127.0.0.1');\n");
    assert.equal(checkSidecarNoExternalUrls(tmp).length, 2);
    fs.writeFileSync(path.join(tmp, "sidecars/outline_pane/main.mjs"), "const u = 'https://evil.example.com';\n");
    assert.equal(checkSidecarNoExternalUrls(tmp).length, 3);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("checkFourPlatformVersionSync catches version drift", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "osb-ver-"));
  try {
    fs.mkdirSync(path.join(tmp, ".antigravity-plugin"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "agy"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "dsh"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "sidecars/outline_pane/ui"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "codex/.codex-plugin"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "workbuddy/.codebuddy-plugin"), { recursive: true });
    fs.writeFileSync(path.join(tmp, "package.json"), JSON.stringify({ version: "1.0.0" }));
    fs.writeFileSync(path.join(tmp, "dsh/dsh-client.js"), "const CLIENT_BUILD = '1.0.1';");
    fs.writeFileSync(path.join(tmp, ".antigravity-plugin/plugin.json"), JSON.stringify({ version: "2.0.0" }));
    fs.writeFileSync(path.join(tmp, "agy/mcp-server.mjs"), "const x = { version: '2.0.0' };");
    fs.writeFileSync(path.join(tmp, "sidecars/outline_pane/main.mjs"), "export const VERSION = '2.0.0';");
    fs.writeFileSync(path.join(tmp, "sidecars/outline_pane/ui/outline-pane-controller.js"), "const CLIENT_BUILD = '2.0.0';");
    fs.writeFileSync(path.join(tmp, "codex/.codex-plugin/plugin.json"), JSON.stringify({ version: "3.0.0" }));
    fs.writeFileSync(path.join(tmp, "codex/mcp-server.mjs"), "export const VERSION = '3.0.0';");
    fs.writeFileSync(path.join(tmp, "codex/mcp-app-shim.js"), "const s = { appInfo: { name: 'outline-sidebar', version: '3.0.0' } };");
    fs.writeFileSync(path.join(tmp, "workbuddy/.codebuddy-plugin/plugin.json"), JSON.stringify({ version: "4.0.0" }));
    fs.writeFileSync(path.join(tmp, "workbuddy/mcp-server.mjs"), "export const VERSION = '4.0.0';");
    fs.writeFileSync(path.join(tmp, "workbuddy/mcp-app-shim.js"), "const s = { appInfo: { name: 'outline-sidebar', version: '4.0.0' } };");
    const errs = checkFourPlatformVersionSync(tmp);
    assert.equal(errs.length, 1);
    assert.match(errs[0], /dsh/);
    fs.writeFileSync(path.join(tmp, "workbuddy/mcp-app-shim.js"), "const s = { appInfo: { name: 'outline-sidebar', version: '4.0.1' } };");
    const errs2 = checkFourPlatformVersionSync(tmp);
    assert.ok(errs2.some((e) => e.includes("workbuddy")));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("checkNoPersonalPaths and checkSubprocessSafety catch violations and allow safe patterns", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "osb-sec-"));
  try {
    fs.mkdirSync(path.join(tmp, "lib"), { recursive: true });
    fs.writeFileSync(
      path.join(tmp, "lib/bad.mjs"),
      "import { execSync } from 'node:child_process';\nconst p = '/Users/alice/x';\nspawnSync('cmd.exe', ['/c', 'dir'], {\n  encoding: 'utf8',\n  timeout: 1000,\n});\n",
    );
    assert.equal(checkNoPersonalPaths(tmp, ["lib/bad.mjs"]).length, 1);
    assert.equal(checkSubprocessSafety(tmp, ["lib/bad.mjs"]).length, 2);

    fs.writeFileSync(
      path.join(tmp, "lib/ok.mjs"),
      "import { spawnSync } from 'node:child_process';\nconst p = '/Users/example/x';\nconst m = /a/.exec('a');\nspawnSync('cmd.exe', ['/c', 'dir'], { timeout: 1000, windowsHide: true });\n",
    );
    assert.deepEqual(checkNoPersonalPaths(tmp, ["lib/ok.mjs"]), []);
    assert.deepEqual(checkSubprocessSafety(tmp, ["lib/ok.mjs"]), []);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("checkPluginManifests validates AGY allowlist, mcp_config paths/secrets, and hooks invariants", () => {
  assert.deepEqual(checkPluginManifests(ROOT_DIR), []);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "osb-man-"));
  try {
    fs.mkdirSync(path.join(tmp, ".antigravity-plugin"), { recursive: true });
    fs.writeFileSync(path.join(tmp, ".antigravity-plugin/plugin.json"), JSON.stringify({ name: "x", unexpectedField: true }));
    fs.writeFileSync(
      path.join(tmp, "mcp_config.json"),
      JSON.stringify({ mcpServers: { s: { command: "node", args: ["/Users/alice/scripts/mcp.mjs"], env: { KEY: "sk-12345678901234567890" } } } }),
    );
    fs.writeFileSync(
      path.join(tmp, "hooks.json"),
      JSON.stringify({ h: { SessionStart: [{ type: "command", command: "node /abs/hook.mjs" }] } }),
    );
    const errs = checkPluginManifests(tmp);
    assert.ok(errs.some((e) => e.includes("unexpectedField")));
    assert.ok(errs.some((e) => e.includes("personal path")));
    assert.ok(errs.some((e) => e.includes("${PLUGIN_ROOT}")));
    assert.ok(errs.some((e) => e.includes("hardcoded secret")));
    assert.ok(errs.some((e) => e.includes("relative paths")));
    assert.ok(errs.some((e) => e.includes("positive numeric timeout")));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("normalizeRelPath handles Windows drive case, extended prefixes, and UNC paths on all OSes", () => {
  assert.equal(normalizeRelPath("c:\\Users\\Alice\\repo\\src\\a.js", "C:\\Users\\Alice\\repo"), "src/a.js");
  assert.equal(
    normalizeRelPath("\\\\?\\C:\\Users\\Alice\\repo\\src\\中文 笔记.md", "", ["C:/Users/Alice/repo"]),
    "src/中文 笔记.md",
  );
  assert.equal(normalizeRelPath("\\\\?\\UNC\\srv\\share\\repo\\a.js", "//srv/share/repo"), "a.js");
  assert.equal(normalizeRelPath("/Users/alice/repo/src/a.js", "/Users/alice/repo"), "src/a.js");
});

test("checkWindowsPathSafety catches raw import(path.join) and missing .gitattributes eol=lf", () => {
  assert.deepEqual(checkWindowsPathSafety(ROOT_DIR), []);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "osb-win-"));
  try {
    fs.mkdirSync(path.join(tmp, "scripts"), { recursive: true });
    fs.writeFileSync(path.join(tmp, "scripts/bad.mjs"), "const m = await import(path.join(ROOT, 'a.mjs'));\n");
    fs.writeFileSync(path.join(tmp, ".gitattributes"), "* text=auto\n");
    const errs = checkWindowsPathSafety(tmp, ["scripts/bad.mjs"]);
    assert.equal(errs.length, 2);
    assert.ok(errs.some((e) => e.includes("pathToFileURL")));
    assert.ok(errs.some((e) => e.includes("eol=lf")));

    fs.writeFileSync(path.join(tmp, "scripts/bad.mjs"), "const m = await import(pathToFileURL(path.join(ROOT, 'a.mjs')).href);\n");
    fs.writeFileSync(path.join(tmp, ".gitattributes"), "* text=auto\n*.mjs text eol=lf\n");
    assert.deepEqual(checkWindowsPathSafety(tmp, ["scripts/bad.mjs"]), []);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("checkI18nArchitecture enforces zero-import SSOT, pure zh/en dicts, and no duplicate sidecar tables", () => {
  assert.deepEqual(checkI18nArchitecture(ROOT_DIR), []);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "osb-i18n-"));
  try {
    fs.mkdirSync(path.join(tmp, "lib/browser"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "dsh"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "sidecars/outline_pane/ui"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "locale"), { recursive: true });
    fs.writeFileSync(
      path.join(tmp, "lib/browser/i18n-core.mjs"),
      [
        "import fs from 'node:fs';",
        "export const UI_MESSAGES = { zh: { a: '含英文 Outline', onlyZh: '多' }, en: { a: '注意力刻度尺' } };",
        "export const PHASE_LABELS = { zh: { p: '探索' }, en: { p: 'Explore' } };",
        "export const STEP_LABELS = { zh: { s: '目标' }, en: { s: 'Goal' } };",
        "export const BRANCH_ROLE_LABELS = { zh: { r: '评测' }, en: { r: 'Verify' } };",
        "export const STATUS_LABELS = { zh: { DONE: '已完成' }, en: { DONE: 'Done' } };",
        "export const STATUS_GROUP_LABELS = { zh: { done: '已了结' }, en: { done: 'Completed' } };",
        "export function createI18n(lang) { return { ...UI_MESSAGES[lang] }; }",
      ].join("\n"),
    );
    fs.writeFileSync(path.join(tmp, "locale/zh.json"), JSON.stringify({ a: "漂移值" }));
    fs.writeFileSync(path.join(tmp, "locale/en.json"), JSON.stringify({ a: "含中文" }));
    fs.writeFileSync(
      path.join(tmp, "sidecars/outline_pane/ui/outline-pane-controller.js"),
      [
        "const I18N = {};",
        "function buildAppI18n(lang) {",
        "  const core = createI18n(lang);",
        "  return {",
        "    ...core,",
        "    validAlias: core.a,",
        "    badAlias: core.missingCore,",
        "  };",
        "}",
        "const x = i18n.validAlias + t().ghostKey;",
      ].join("\n"),
    );
    fs.writeFileSync(
      path.join(tmp, "sidecars/outline_pane/ui/thought-board-canvas.js"),
      "const PHASE_LABEL_ZH = {};\nfunction labels() {\n  const d = createI18n('zh');\n  return { ok: d.a, bad: d.missingBoard };\n}\n",
    );
    fs.writeFileSync(
      path.join(tmp, "dsh/dsh-client.js"),
      [
        "function buildCopy(lang) {",
        "  const d = UI_MESSAGES[lang];",
        "  return {",
        "    ...d,",
        "    okAlias: d.a,",
        "    badD: d.missingDsh,",
        "  };",
        "}",
        "const y = i18n.okAlias + i18n.ghostClient;",
      ].join("\n"),
    );
    const errs = checkI18nArchitecture(tmp);
    assert.ok(checkZeroImportGlobals(tmp).some((e) => e.includes("i18n-zero-import")));
    assert.ok(errs.some((e) => e.includes("i18n-zh-leak")));
    assert.ok(errs.some((e) => e.includes("i18n-en-leak")));
    assert.ok(errs.some((e) => e.includes("i18n-keys")));
    assert.ok(errs.some((e) => e.includes("i18n-locale-drift")));
    assert.ok(errs.some((e) => e.includes("outline-pane-controller.js: [i18n-ssot]")));
    assert.ok(errs.some((e) => e.includes("thought-board-canvas.js: [i18n-ssot]")));
    assert.ok(errs.some((e) => e.includes("core.missingCore")));
    assert.ok(errs.some((e) => e.includes('unknown i18n key "ghostKey"')));
    assert.ok(errs.some((e) => e.includes("d.missingBoard")));
    assert.ok(errs.some((e) => e.includes("d.missingDsh")));
    assert.ok(errs.some((e) => e.includes('unknown i18n key "ghostClient"')));
    assert.ok(!errs.some((e) => e.includes("validAlias") || e.includes("okAlias")));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("Shift Left rules enforce AGY README drift, stdin error guards, directives, sidecar links, and live-panel mirror", () => {
  assert.ok(discoverZeroImportBrowserFiles(ROOT_DIR).includes("lib/browser/live-panel.mjs"));
  assert.deepEqual(checkDirectiveComments(ROOT_DIR), []);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "osb-shiftleft-"));
  try {
    // 1. .antigravity-plugin/README.md version drift
    fs.mkdirSync(path.join(tmp, ".antigravity-plugin"), { recursive: true });
    fs.writeFileSync(path.join(tmp, ".antigravity-plugin/plugin.json"), JSON.stringify({ version: "1.10.0" }));
    fs.writeFileSync(
      path.join(tmp, ".antigravity-plugin/README.md"),
      "outline-sidebar-antigravity-v1.9.2.zip\nreleases/tag/v1.9.2\n",
    );
    const docsErrs = checkDocsConsistency(tmp);
    assert.ok(docsErrs.some((e) => e.includes(".antigravity-plugin/README.md") && e.includes("agy")));
    assert.ok(docsErrs.some((e) => e.includes(".antigravity-plugin/README.md") && e.includes("release-tag")));

    // 2. subprocess-stdin-guard (direct, optional-chaining bypass, and guarded owner)
    fs.mkdirSync(path.join(tmp, "codex"), { recursive: true });
    fs.writeFileSync(path.join(tmp, "codex/unguarded.mjs"), "child.stdin.end(prompt, 'utf8');\n");
    fs.writeFileSync(path.join(tmp, "codex/bypass.mjs"), "child.stdin?.write('x');\n");
    fs.writeFileSync(path.join(tmp, "codex/guarded.mjs"), "child.stdin?.on?.('error', () => {});\nchild.stdin.end(prompt);\n");
    fs.writeFileSync(path.join(tmp, "codex/helper.test.mjs"), "child.stdin.write('test');\n");
    const subErrs = checkSubprocessSafety(tmp, [
      "codex/unguarded.mjs",
      "codex/bypass.mjs",
      "codex/guarded.mjs",
      "codex/helper.test.mjs",
    ]);
    assert.ok(subErrs.some((e) => e.includes("codex/unguarded.mjs") && e.includes("subprocess-stdin-guard")));
    assert.ok(subErrs.some((e) => e.includes("codex/bypass.mjs") && e.includes("subprocess-stdin-guard")));
    assert.ok(!subErrs.some((e) => e.includes("codex/guarded.mjs")));
    assert.ok(!subErrs.some((e) => e.includes("codex/helper.test.mjs")));

    // 3. checkDirectiveComments (banned @ts-ignore, unreasoned suppress, reasoned allow, regex non-comment)
    fs.mkdirSync(path.join(tmp, "lib/browser"), { recursive: true });
    fs.writeFileSync(
      path.join(tmp, "lib/directives.mjs"),
      [
        "// @ts-ignore -- even with reason",
        "/* eslint-disable no-console */",
        "/* eslint-disable no-console -- */",
        "// @ts-expect-error",
        "// eslint-disable-next-line no-console -- CLI output",
        "// @ts-expect-error -- host stub shape",
        "const re = /eslint-disable/;",
      ].join("\n"),
    );
    const dirErrs = checkDirectiveComments(tmp, ["lib/directives.mjs"]);
    assert.equal(dirErrs.length, 4, dirErrs.join("\n"));
    assert.ok(dirErrs.some((e) => e.includes(":1:") && e.includes("@ts-ignore")));
    assert.ok(dirErrs.some((e) => e.includes(":2:")));
    assert.ok(dirErrs.some((e) => e.includes(":3:")));
    assert.ok(dirErrs.some((e) => e.includes(":4:")));

    // 4. sidecar-link-contract
    fs.mkdirSync(path.join(tmp, "rules"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "skills/outline"), { recursive: true });
    fs.writeFileSync(path.join(tmp, "rules/outline-sync.md"), "sidecar://outline-sidebar/outline_pane/board\n");
    fs.writeFileSync(path.join(tmp, "skills/outline/SKILL.md"), "sidecar://outline-sidebar/outline_pane/?view=global\n");
    const manErrs = checkPluginManifests(tmp);
    assert.ok(manErrs.some((e) => e.includes("rules/outline-sync.md") && e.includes("sidecar-link-contract")));
    assert.ok(!manErrs.some((e) => e.includes("skills/outline/SKILL.md")));

    // 5. PANEL_CORE_ASSETS browser module coverage & dsh/dsh-client.js live-panel mirror
    fs.mkdirSync(path.join(tmp, "dsh"), { recursive: true });
    fs.writeFileSync(path.join(tmp, "lib/browser/live-panel.mjs"), "export function createLivePanel() {\n  return 1;\n}\n");
    fs.writeFileSync(path.join(tmp, "lib/browser/extra.mjs"), "export const x = 1;\n");
    fs.writeFileSync(
      path.join(tmp, "lib/panel-assembler.mjs"),
      [
        "export const PANEL_STYLE_LAYERS = [];",
        "export const PANEL_UI_MODULES = [];",
        "export const PANEL_CORE_ASSETS = ['lib/browser/live-panel.mjs'];",
      ].join("\n"),
    );
    fs.writeFileSync(path.join(tmp, "dsh/dsh-client.js"), "function createLivePanel() {\n  return 2;\n}\n");
    const asmErrs = checkPanelAssemblerManifest(tmp);
    assert.ok(asmErrs.some((e) => e.includes("lib/browser/extra.mjs")));
    assert.ok(asmErrs.some((e) => e.includes("dsh-live-panel-mirror")));
    fs.writeFileSync(path.join(tmp, "dsh/dsh-client.js"), "    function createLivePanel() {\n      return 1;\n    }\n");
    const asmErrs2 = checkPanelAssemblerManifest(tmp);
    assert.ok(!asmErrs2.some((e) => e.includes("dsh-live-panel-mirror")));
    // 6. dsh/dsh-client.js board-hud-model mirror check
    fs.writeFileSync(path.join(tmp, "lib/browser/board-hud-model.mjs"), "export const HUD_TONE_COLORS = { ok: '#7eb598' };\nexport function getHudToneColor(t) { return t; }\n");
    const hudDriftErrs = checkPanelAssemblerManifest(tmp);
    assert.ok(hudDriftErrs.some((e) => e.includes("dsh-board-hud-model-mirror")));
    fs.writeFileSync(
      path.join(tmp, "dsh/dsh-client.js"),
      "    function createLivePanel() {\n      return 1;\n    }\n    const HUD_TONE_COLORS = { ok: '#7eb598' };\n    function getHudToneColor(t) { return t; }\n",
    );
    const hudOkErrs = checkPanelAssemblerManifest(tmp);
    assert.ok(!hudOkErrs.some((e) => e.includes("dsh-board-hud-model-mirror")));
    // 7. dsh/dsh-client.js board-auto-refine mirror check
    fs.writeFileSync(path.join(tmp, "lib/browser/board-auto-refine.mjs"), "export const GLOBAL_AUTO_REFINE_COOLDOWN_MS = 180000;\nexport function shouldAutoRefineSingleBoard() { return false; }\n");
    const arDriftErrs = checkPanelAssemblerManifest(tmp);
    assert.ok(arDriftErrs.some((e) => e.includes("dsh-board-auto-refine-mirror")));
    fs.writeFileSync(
      path.join(tmp, "dsh/dsh-client.js"),
      "    function createLivePanel() {\n      return 1;\n    }\n    const HUD_TONE_COLORS = { ok: '#7eb598' };\n    function getHudToneColor(t) { return t; }\n    const GLOBAL_AUTO_REFINE_COOLDOWN_MS = 180000;\n    function shouldAutoRefineSingleBoard() { return false; }\n",
    );
    const arOkErrs = checkPanelAssemblerManifest(tmp);
    assert.ok(!arOkErrs.some((e) => e.includes("dsh-board-auto-refine-mirror")));
    // 8. dsh/dsh-client.js board-sound and board-export mirror checks
    fs.writeFileSync(path.join(tmp, "lib/browser/board-sound.mjs"), "export const ZOOM_SOUND_COOLDOWN_MS = 65;\nexport function createBoardZoomSoundController() {}\n");
    fs.writeFileSync(path.join(tmp, "lib/browser/board-export.mjs"), "export function sanitizeExportBaseName(t) { return t; }\n");
    const seDriftErrs = checkPanelAssemblerManifest(tmp);
    assert.ok(seDriftErrs.some((e) => e.includes("dsh-board-sound-mirror")));
    assert.ok(seDriftErrs.some((e) => e.includes("dsh-board-export-mirror")));
    fs.writeFileSync(
      path.join(tmp, "dsh/dsh-client.js"),
      "    function createLivePanel() {\n      return 1;\n    }\n    const HUD_TONE_COLORS = { ok: '#7eb598' };\n    function getHudToneColor(t) { return t; }\n    const GLOBAL_AUTO_REFINE_COOLDOWN_MS = 180000;\n    function shouldAutoRefineSingleBoard() { return false; }\n    const ZOOM_SOUND_COOLDOWN_MS = 65;\n    function createBoardZoomSoundController() {}\n    function sanitizeExportBaseName(t) { return t; }\n",
    );
    const seOkErrs = checkPanelAssemblerManifest(tmp);
    assert.ok(!seOkErrs.some((e) => e.includes("dsh-board-sound-mirror")));
    assert.ok(!seOkErrs.some((e) => e.includes("dsh-board-export-mirror")));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("checkPanelAssemblerManifest and checkUiTypographyDiscipline enforce layer completeness and typography invariants", () => {
  assert.deepEqual(checkPanelAssemblerManifest(ROOT_DIR), []);
  assert.deepEqual(checkUiTypographyDiscipline(ROOT_DIR), []);
  assert.equal(discoverSidecarStyleLayers(ROOT_DIR).length, 8);
  assert.equal(discoverSidecarUiModules(ROOT_DIR).length, 9);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "osb-typo-"));
  try {
    fs.mkdirSync(path.join(tmp, "lib"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "dsh"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "sidecars/outline_pane/styles"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "sidecars/outline_pane/ui"), { recursive: true });
    fs.writeFileSync(path.join(tmp, "sidecars/outline_pane/styles/01-design-tokens.css"), ":root { --fs-2xs: 10px; --fs-xs: 11px; --fs-sm: 12px; --fs-md: 13px; --fs-lg: 14px; }\n");
    fs.writeFileSync(path.join(tmp, "sidecars/outline_pane/styles/02-bad.css"), ".a { font-size: 9.5px; font-weight: 560; word-break: break-word; }\n");
    fs.writeFileSync(path.join(tmp, "sidecars/outline_pane/ui/a.js"), "// ok\n");
    fs.writeFileSync(
      path.join(tmp, "lib/panel-assembler.mjs"),
      [
        "export const PANEL_STYLE_LAYERS = ['sidecars/outline_pane/styles/01-design-tokens.css'];",
        "export const PANEL_UI_MODULES = ['sidecars/outline_pane/ui/missing.js'];",
      ].join("\n"),
    );
    fs.writeFileSync(
      path.join(tmp, "dsh/dsh-client.js"),
      "const STYLE_CSS = `\n  .x { --dsh-ol-fs-2xs: 11px; font-size: 12.5px; color: var(--dsh-ol-ghost); }\n`;\n",
    );
    const asmErrs = checkPanelAssemblerManifest(tmp);
    assert.ok(asmErrs.some((e) => e.includes("02-bad.css")));
    assert.ok(asmErrs.some((e) => e.includes("missing.js")));
    assert.ok(asmErrs.some((e) => e.includes("ui/a.js")));

    const typoErrs = checkUiTypographyDiscipline(tmp);
    assert.ok(typoErrs.some((e) => e.includes("ui-typo-size") && e.includes("9.5px")));
    assert.ok(typoErrs.some((e) => e.includes("ui-typo-weight") && e.includes("560")));
    assert.ok(typoErrs.some((e) => e.includes("ui-typo-wrap")));
    assert.ok(typoErrs.some((e) => e.includes("ui-typo-autospace")));
    assert.ok(typoErrs.some((e) => e.includes("ui-typo-tnum")));
    assert.ok(typoErrs.some((e) => e.includes("ui-typo-var") && e.includes("--dsh-ol-ghost")));
    assert.ok(typoErrs.some((e) => e.includes("ui-typo-parity") && e.includes("--dsh-ol-fs-2xs")));

    // Adversarial test for [ui-no-title-truncation]
    fs.writeFileSync(
      path.join(tmp, "sidecars/outline_pane/styles/03-trunc.css"),
      [
        "@container ol-shell (max-width: 600px) {",
        "  .board-block-title { white-space: nowrap; text-overflow: ellipsis; }",
        "}",
        ".board-card-title { display: -webkit-box; -webkit-line-clamp: 2; }",
        ".node-title { white-space: normal; overflow: visible; }",
      ].join("\n"),
    );
    const truncErrs = checkUiTypographyDiscipline(tmp);
    assert.ok(truncErrs.some((e) => e.includes("ui-no-title-truncation") && e.includes(".board-block-title") && e.includes("white-space: nowrap")));
    assert.ok(truncErrs.some((e) => e.includes("ui-no-title-truncation") && e.includes(".board-block-title") && e.includes("text-overflow: ellipsis")));
    assert.ok(truncErrs.some((e) => e.includes("ui-no-title-truncation") && e.includes(".board-card-title") && e.includes("-webkit-line-clamp")));
    assert.ok(!truncErrs.some((e) => e.includes("ui-no-title-truncation") && e.includes(".node-title")));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("checkGenericFilenameRatchet enforces two-tier naming rules, bypass normalization, stale ratchets, and valid ACTIVE_DIR_HINTS", () => {
  for (const dir of ACTIVE_DIR_HINTS) {
    assert.equal(fs.existsSync(path.join(ROOT_DIR, dir)), true, `ACTIVE_DIR_HINTS entry missing on disk: ${dir}`);
  }
  assert.equal(LEGACY_GENERIC_FILES.size, 0, "active files start clean with zero legacy generic filenames");

  const errs = checkGenericFilenameRatchet([
    "lib/utils.mjs",
    "dsh/helpers.js",
    "lib/service.mjs",
    "./lib/service.mjs",
    "/lib/service.mjs",
    "lib//service.mjs",
    "agy/manager.mjs",
    "agy\\./controller.mjs",
    "sidecars/outline_pane/ui/service.js",
    "lib/browser/board-layout.mjs",
  ]);
  assert.ok(errs.some((e) => e.includes("lib/utils.mjs")), JSON.stringify(errs));
  assert.ok(errs.some((e) => e.includes("dsh/helpers.js")), JSON.stringify(errs));
  assert.ok(errs.some((e) => e.includes("lib/service.mjs")), JSON.stringify(errs));
  assert.equal(errs.filter((e) => e.includes("lib/service.mjs")).length, 1, "bypass variants normalize to one canonical entry");
  assert.ok(errs.some((e) => e.includes("agy/manager.mjs")), JSON.stringify(errs));
  assert.ok(errs.some((e) => e.includes("agy/controller.mjs")), JSON.stringify(errs));
  assert.equal(errs.some((e) => e.includes("sidecars/outline_pane/ui/service.js")), false);
  assert.equal(errs.some((e) => e.includes("lib/browser/board-layout.mjs")), false);
  assert.ok(errs.every((e) => ACTIVE_DIR_HINTS.every((dir) => e.includes(dir))));

  const bypassOnly = checkGenericFilenameRatchet([
    "./lib/service.mjs",
    "/lib/service.mjs",
    "lib//handler.mjs",
    "codex\\./manager.mjs",
  ]);
  assert.equal(bypassOnly.length, 3, JSON.stringify(bypassOnly));
  assert.ok(bypassOnly.some((e) => e.includes("lib/service.mjs")), JSON.stringify(bypassOnly));

  const staleErrs = checkGenericFilenameRatchet(
    ["sidecars/outline_pane/ui/service.js"],
    new Set(["lib/ghost-utils.mjs", "sidecars/outline_pane/ui/service.js"]),
  );
  assert.equal(staleErrs.length, 2, JSON.stringify(staleErrs));
  assert.ok(staleErrs.every((e) => e.includes("stale LEGACY_GENERIC_FILES")));
});

test("checkDshSessionCreatedNoThrow enforces full try/catch wrapper on session/created", () => {
  assert.deepEqual(checkDshSessionCreatedNoThrow(ROOT_DIR), []);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "osb-dsh-sc-"));
  try {
    fs.mkdirSync(path.join(tmp, "dsh"), { recursive: true });
    fs.writeFileSync(
      path.join(tmp, "dsh/dsh-host.mjs"),
      "ctx.on('session/created', (session) => { markActiveSession(session.id); });\n",
    );
    assert.ok(checkDshSessionCreatedNoThrow(tmp).some((e) => e.includes("dsh-session-created-no-throw")));

    fs.writeFileSync(
      path.join(tmp, "dsh/dsh-host.mjs"),
      "ctx.on('session/created', (session) => { try { a(); } catch {} b(); });\n",
    );
    assert.ok(checkDshSessionCreatedNoThrow(tmp).some((e) => e.includes("outside try/catch")));

    fs.writeFileSync(
      path.join(tmp, "dsh/dsh-host.mjs"),
      "ctx.on('session/created', (session) => { try { markActiveSession(session.id); } catch {} });\n",
    );
    assert.deepEqual(checkDshSessionCreatedNoThrow(tmp), []);

    fs.writeFileSync(
      path.join(tmp, "dsh/dsh-host.mjs"),
      [
        "ctx.on('session/created', (session) => {",
        "  try {",
        "    // brace } in line comment",
        "    /* braces { } in block comment */",
        "    const s = 'https://example.com } {';",
        "    const t = `tpl ${ { a: '}' } } }`;",
        "    markActiveSession(session.id || s || t);",
        "  } catch {",
        "    const msg = '}';",
        "    void msg;",
        "  }",
        "});",
      ].join("\n"),
    );
    assert.deepEqual(checkDshSessionCreatedNoThrow(tmp), []);

    fs.writeFileSync(
      path.join(tmp, "dsh/dsh-host.mjs"),
      "ctx.on('session/created', (session) => { try { /* } */ a(); } catch {} b(); });\n",
    );
    assert.ok(checkDshSessionCreatedNoThrow(tmp).some((e) => e.includes("outside try/catch")));

    fs.writeFileSync(
      path.join(tmp, "dsh/dsh-host.mjs"),
      "ctx.on('session/created', function (session) { markActiveSession(session.id); });\n",
    );
    assert.ok(checkDshSessionCreatedNoThrow(tmp).some((e) => e.includes("dsh-session-created-no-throw")));

    fs.writeFileSync(
      path.join(tmp, "dsh/dsh-host.mjs"),
      "ctx.on('session/created', async function onCreated(session) { try { markActiveSession(session.id); } catch {} });\n",
    );
    assert.deepEqual(checkDshSessionCreatedNoThrow(tmp), []);

    fs.writeFileSync(
      path.join(tmp, "dsh/dsh-host.mjs"),
      "ctx.on('session/created', (session) => { try { a(); } catch {} finally { const s = '}'; void s; } b(); });\n",
    );
    assert.ok(checkDshSessionCreatedNoThrow(tmp).some((e) => e.includes("outside try/catch")));

    fs.writeFileSync(
      path.join(tmp, "dsh/dsh-host.mjs"),
      "// ctx.on('session/created', (session) => { unsafe(); });\n",
    );
    assert.deepEqual(checkDshSessionCreatedNoThrow(tmp), []);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
