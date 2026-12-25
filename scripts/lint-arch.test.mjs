import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { normalizeRelPath } from "../lib/fs-utils.mjs";
import {
  checkCoreLayerIsolation,
  checkI18nArchitecture,
  checkNoPersonalPaths,
  checkPluginManifests,
  checkSidecarNoExternalUrls,
  checkSubprocessSafety,
  checkThreePlatformVersionSync,
  checkWindowsPathSafety,
  checkZeroRuntimeDeps,
  discoverActiveJsFiles,
  runArchLint,
} from "./lint-arch.mjs";

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("real outline-sidebar repository passes lint-arch across all active JS/MJS files", () => {
  const res = runArchLint(ROOT_DIR);
  assert.equal(res.ok, true, res.errors.join("\n"));
  assert.ok(res.fileCount >= 41, `Expected >=41 active JS/MJS files, got ${res.fileCount}`);
  assert.ok(discoverActiveJsFiles(ROOT_DIR).includes("lib/update-checker.mjs"));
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
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("checkSidecarNoExternalUrls blocks external URLs while allowing loopback in main.mjs", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "osb-url-"));
  try {
    fs.mkdirSync(path.join(tmp, "sidecars/outline_pane"), { recursive: true });
    fs.writeFileSync(path.join(tmp, "sidecars/outline_pane/index.html"), '<script src="https://cdn.example.com/a.js"></script>');
    fs.writeFileSync(path.join(tmp, "sidecars/outline_pane/main.mjs"), "const u = new URL('/', 'http://127.0.0.1');\n");
    assert.equal(checkSidecarNoExternalUrls(tmp).length, 1);
    fs.writeFileSync(path.join(tmp, "sidecars/outline_pane/main.mjs"), "const u = 'https://evil.example.com';\n");
    assert.equal(checkSidecarNoExternalUrls(tmp).length, 2);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("checkThreePlatformVersionSync catches version drift", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "osb-ver-"));
  try {
    fs.mkdirSync(path.join(tmp, ".antigravity-plugin"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "scripts"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "sidecars/outline_pane"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "codex/.codex-plugin"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "workbuddy/.codebuddy-plugin"), { recursive: true });
    fs.writeFileSync(path.join(tmp, "package.json"), JSON.stringify({ version: "1.0.0" }));
    fs.writeFileSync(path.join(tmp, "client.js"), "const CLIENT_BUILD = '1.0.1';");
    fs.writeFileSync(path.join(tmp, ".antigravity-plugin/plugin.json"), JSON.stringify({ version: "2.0.0" }));
    fs.writeFileSync(path.join(tmp, "scripts/mcp-server.mjs"), "const x = { version: '2.0.0' };");
    fs.writeFileSync(path.join(tmp, "sidecars/outline_pane/main.mjs"), "export const VERSION = '2.0.0';");
    fs.writeFileSync(path.join(tmp, "sidecars/outline_pane/app.js"), "const CLIENT_BUILD = '2.0.0';");
    fs.writeFileSync(path.join(tmp, "codex/.codex-plugin/plugin.json"), JSON.stringify({ version: "3.0.0" }));
    fs.writeFileSync(path.join(tmp, "codex/mcp-server.mjs"), "export const VERSION = '3.0.0';");
    fs.writeFileSync(path.join(tmp, "codex/mcp-app-shim.js"), "const s = { appInfo: { name: 'outline-sidebar', version: '3.0.0' } };");
    fs.writeFileSync(path.join(tmp, "workbuddy/.codebuddy-plugin/plugin.json"), JSON.stringify({ version: "4.0.0" }));
    fs.writeFileSync(path.join(tmp, "workbuddy/mcp-server.mjs"), "export const VERSION = '4.0.0';");
    fs.writeFileSync(path.join(tmp, "workbuddy/mcp-app-shim.js"), "const s = { appInfo: { name: 'outline-sidebar', version: '4.0.0' } };");
    const errs = checkThreePlatformVersionSync(tmp);
    assert.equal(errs.length, 1);
    assert.match(errs[0], /dsh/);
    fs.writeFileSync(path.join(tmp, "workbuddy/mcp-app-shim.js"), "const s = { appInfo: { name: 'outline-sidebar', version: '4.0.1' } };");
    const errs2 = checkThreePlatformVersionSync(tmp);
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
    fs.mkdirSync(path.join(tmp, "lib"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "sidecars/outline_pane"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "locale"), { recursive: true });
    fs.writeFileSync(
      path.join(tmp, "lib/i18n-core.mjs"),
      [
        "import fs from 'node:fs';",
        "export const UI_MESSAGES = { zh: { a: '含英文 Outline', onlyZh: '多' }, en: { a: '注意力刻度尺' } };",
        "export const PHASE_LABELS = { zh: { p: '探索' }, en: { p: 'Explore' } };",
        "export const STEP_LABELS = { zh: { s: '目标' }, en: { s: 'Goal' } };",
        "export const BRANCH_ROLE_LABELS = { zh: { r: '评测' }, en: { r: 'Verify' } };",
        "export const STATUS_LABELS = { zh: { DONE: '已完成' }, en: { DONE: 'Done' } };",
        "export const STATUS_GROUP_LABELS = { zh: { done: '已了结' }, en: { done: 'Completed' } };",
      ].join("\n"),
    );
    fs.writeFileSync(path.join(tmp, "locale/zh.json"), JSON.stringify({ a: "漂移值" }));
    fs.writeFileSync(path.join(tmp, "locale/en.json"), JSON.stringify({ a: "含中文" }));
    fs.writeFileSync(path.join(tmp, "sidecars/outline_pane/app.js"), "const I18N = {};\n");
    fs.writeFileSync(path.join(tmp, "sidecars/outline_pane/board.js"), "const PHASE_LABEL_ZH = {};\n");
    const errs = checkI18nArchitecture(tmp);
    assert.ok(errs.some((e) => e.includes("i18n-zero-import")));
    assert.ok(errs.some((e) => e.includes("i18n-zh-leak")));
    assert.ok(errs.some((e) => e.includes("i18n-en-leak")));
    assert.ok(errs.some((e) => e.includes("i18n-keys")));
    assert.ok(errs.some((e) => e.includes("i18n-locale-drift")));
    assert.ok(errs.some((e) => e.includes("app.js: [i18n-ssot]")));
    assert.ok(errs.some((e) => e.includes("board.js: [i18n-ssot]")));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
