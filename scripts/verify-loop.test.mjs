import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { findChromeBin } from "./e2e-smoke.mjs";
import {
  buildStepEnv,
  checkLocalHostDrift,
  extractTopErrors,
  normalizeRelPath,
  parseStatusPorcelain,
  planVerification,
  pruneOldVerifyDirs,
  resolveAgyValidateCmd,
} from "./verify-loop.mjs";

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const stepIds = (plan) => plan.steps.map((s) => s.id);

test("normalizeRelPath normalizes slashes and leading ./", () => {
  assert.equal(normalizeRelPath(".\\lib\\outline-core.mjs"), "lib/outline-core.mjs");
  assert.equal(normalizeRelPath("./scripts//verify-loop.mjs"), "scripts/verify-loop.mjs");
});

test("parseStatusPorcelain extracts modified, staged, renamed, and untracked files", () => {
  const sample = [
    "M  lib/outline-core.mjs",
    " M README.md",
    "R  old.mjs -> scripts/new.mjs",
    "?? scripts/verify-loop.mjs",
  ].join("\n");
  const parsed = parseStatusPorcelain(sample);
  assert.equal(parsed.hasChanges, true);
  assert.equal(parsed.hasStaged, true);
  assert.deepEqual(parsed.changed, [
    "README.md",
    "lib/outline-core.mjs",
    "scripts/new.mjs",
    "scripts/verify-loop.mjs",
  ]);
  assert.deepEqual(parsed.untracked, ["scripts/verify-loop.mjs"]);
});

test("extractTopErrors strips ANSI, skips npm wrappers, and prioritizes high-signal lines", () => {
  const output = [
    "npm error Lifecycle script failed",
    "✔ passed check",
    "\u001b[31mAssertionError: expected 1 to equal 2\u001b[0m",
    "some random trailing detail",
    "TypeError: boom",
  ].join("\n");
  const top = extractTopErrors(output, 3);
  assert.equal(top[0], "AssertionError: expected 1 to equal 2");
  assert.equal(top[1], "TypeError: boom");
  assert.ok(!top.some((l) => l.includes("npm error")));
});

test("planVerification routes all surfaces accurately in fast and full modes", () => {
  const libPlan = planVerification({ changedFiles: ["lib/browser/i18n-core.mjs"], mode: "fast" });
  assert.deepEqual(stepIds(libPlan), ["lint-arch", "test-lint-arch", "test-sync-dsh-mirrors", "fuzz-core", "verify-all"]);
  assert.equal(libPlan.flags.agySyncRecommended, true);
  assert.equal(libPlan.flags.codexSyncRecommended, true);
  assert.equal(libPlan.flags.workbuddySyncRecommended, true);
  assert.equal(libPlan.flags.dshPackRecommended, true);

  const dshOnlyPlan = planVerification({ changedFiles: ["dsh/dsh-sync.mjs"], mode: "fast" });
  assert.deepEqual(stepIds(dshOnlyPlan), ["lint-arch", "test-lint-arch", "verify-all"]);
  assert.equal(dshOnlyPlan.flags.dshPackRecommended, true);
  assert.equal(dshOnlyPlan.flags.agySyncRecommended, false);
  assert.equal(dshOnlyPlan.flags.codexSyncRecommended, false);
  assert.equal(dshOnlyPlan.flags.workbuddySyncRecommended, false);

  const agyPlan = planVerification({ changedFiles: ["agy/agy-store.mjs"], mode: "fast" });
  assert.deepEqual(stepIds(agyPlan), ["lint-arch", "test-lint-arch", "verify-all"]);
  assert.equal(agyPlan.flags.fallbackUsed, false);
  assert.equal(agyPlan.flags.agySyncRecommended, true);

  const toolingPlan = planVerification({ changedFiles: ["scripts/verify-loop.mjs", "scripts/lint-arch.test.mjs"], mode: "fast" });
  assert.deepEqual(stepIds(toolingPlan), ["lint-arch", "test-lint-arch", "test-verify-loop"]);

  const verifyAllPlan = planVerification({ changedFiles: ["scripts/verify-all.mjs"], mode: "fast" });
  assert.deepEqual(stepIds(verifyAllPlan), ["lint-arch", "test-lint-arch", "test-verify-loop", "verify-all"]);

  const mirrorSyncPlan = planVerification({ changedFiles: ["scripts/sync-dsh-mirrors.mjs"], mode: "fast" });
  assert.deepEqual(stepIds(mirrorSyncPlan), ["lint-arch", "test-lint-arch", "test-sync-dsh-mirrors", "test-verify-loop"]);

  const dshClientPlan = planVerification({ changedFiles: ["dsh/dsh-client.js"], mode: "fast" });
  assert.deepEqual(stepIds(dshClientPlan), ["lint-arch", "test-lint-arch", "test-sync-dsh-mirrors", "verify-all"]);

  const sidecarPlan = planVerification({ changedFiles: ["sidecars/outline_pane/ui/outline-pane-controller.js"], mode: "fast" });
  assert.deepEqual(stepIds(sidecarPlan), ["lint-arch", "test-lint-arch", "verify-all"]);
  assert.equal(sidecarPlan.flags.agySyncRecommended, true);
  assert.equal(sidecarPlan.flags.codexSyncRecommended, true);
  assert.equal(sidecarPlan.flags.workbuddySyncRecommended, true);

  const contractPlan = planVerification({
    changedFiles: ["rules/outline-sync.md", "skills/outline/SKILL.md", "codex/skills/outline/SKILL.md", "workbuddy/skills/outline/SKILL.md"],
    mode: "fast",
  });
  assert.deepEqual(stepIds(contractPlan), ["lint-arch", "test-lint-arch", "verify-all"]);
  assert.equal(contractPlan.flags.agySyncRecommended, true);
  assert.equal(contractPlan.flags.codexSyncRecommended, true);
  assert.equal(contractPlan.flags.workbuddySyncRecommended, true);

  for (const file of ["rules/outline-sync.md", "skills/whiteboard/SKILL.md"]) {
    const agyCliFastPlan = planVerification({ changedFiles: [file], mode: "fast", hasAgyCli: true });
    assert.deepEqual(stepIds(agyCliFastPlan), ["lint-arch", "test-lint-arch", "verify-all", "agy-plugin-validate"]);
  }

  const agyCliDocsPlan = planVerification({ changedFiles: ["README.md"], mode: "fast", hasAgyCli: true });
  assert.ok(!stepIds(agyCliDocsPlan).includes("agy-plugin-validate"));

  const codexPlan = planVerification({ changedFiles: ["codex/mcp-server.mjs"], mode: "fast" });
  assert.deepEqual(stepIds(codexPlan), ["lint-arch", "test-lint-arch", "verify-all"]);
  assert.equal(codexPlan.flags.codexSyncRecommended, true);

  const wbPlan = planVerification({ changedFiles: ["workbuddy/.codebuddy-plugin/plugin.json"], mode: "fast" });
  assert.deepEqual(stepIds(wbPlan), ["lint-arch", "test-lint-arch", "verify-all"]);
  assert.equal(wbPlan.flags.workbuddySyncRecommended, true);

  const docsPlan = planVerification({ changedFiles: ["docs/arch.md", ".agents/skills/verify/SKILL.md", "README.md"], mode: "fast" });
  assert.deepEqual(stepIds(docsPlan), ["lint-arch", "test-lint-arch", "git-diff-check"]);

  const fallbackPlan = planVerification({ changedFiles: ["experimental/widget.ts"], mode: "fast" });
  assert.deepEqual(stepIds(fallbackPlan), ["lint-arch", "test-lint-arch", "fuzz-core", "verify-all"]);
  assert.equal(fallbackPlan.flags.fallbackUsed, true);
  assert.deepEqual(fallbackPlan.unmappedFiles, ["experimental/widget.ts"]);

  const stagedDocsPlan = planVerification({ changedFiles: ["README.md"], mode: "fast", hasStaged: true });
  assert.ok(stepIds(stagedDocsPlan).includes("git-diff-cached-check"));
  assert.ok(stepIds(stagedDocsPlan).includes("staged-size"));

  const dirtyMainPlan = planVerification({ changedFiles: ["README.md"], mode: "fast", branch: "main", hasWorktreeChanges: true });
  assert.equal(dirtyMainPlan.flags.dirtyOnDefaultBranch, true);

  const ciPlan = planVerification({ changedFiles: [".github/workflows/ci.yml", "lefthook.yml"], mode: "fast" });
  assert.deepEqual(stepIds(ciPlan), ["lint-arch", "test-lint-arch", "test-verify-loop", "git-diff-check"]);

  const assetsPlan = planVerification({ changedFiles: ["assets/logo.svg"], mode: "fast", hasAgyCli: true });
  assert.equal(assetsPlan.flags.agySyncRecommended, true);
  assert.equal(assetsPlan.flags.agyRestartRecommended, false);
  assert.equal(assetsPlan.flags.codexSyncRecommended, true);
  assert.equal(assetsPlan.flags.workbuddySyncRecommended, true);
  assert.ok(stepIds(assetsPlan).includes("agy-plugin-validate"));

  const noticePlan = planVerification({ changedFiles: ["NOTICE"], mode: "fast" });
  assert.equal(noticePlan.flags.dshPackRecommended, true);

  const sidecarRestartPlan = planVerification({ changedFiles: ["sidecars/outline_pane/main.mjs"], mode: "fast" });
  assert.equal(sidecarRestartPlan.flags.agyRestartRecommended, true);

  const readmeAgyPlan = planVerification({ changedFiles: [".antigravity-plugin/README.md"], mode: "fast" });
  assert.equal(readmeAgyPlan.flags.agySyncRecommended, true);
  assert.equal(readmeAgyPlan.flags.agyRestartRecommended, false);

  const dirtyCodeFastPlan = planVerification({ changedFiles: ["lib/outline-core.mjs"], mode: "fast", hasWorktreeChanges: true });
  assert.ok(stepIds(dirtyCodeFastPlan).includes("git-diff-check"));

  const fullPlan = planVerification({
    changedFiles: ["sidecars/outline_pane/ui/outline-pane-controller.js"],
    mode: "full",
    hasStaged: true,
    hasAgyCli: true,
  });
  assert.deepEqual(stepIds(fullPlan), [
    "lint-arch",
    "test-lint-arch",
    "test-sync-dsh-mirrors",
    "test-verify-loop",
    "fuzz-core",
    "verify-all",
    "agy-plugin-validate",
    "git-diff-check",
    "git-diff-cached-check",
    "staged-size",
  ]);
  assert.equal(fullPlan.flags.agySyncRecommended, true);
  assert.equal(fullPlan.flags.codexSyncRecommended, true);
  assert.equal(fullPlan.flags.workbuddySyncRecommended, true);
  assert.equal(fullPlan.flags.e2eRecommended, true);

  for (const uiFile of ["sidecars/outline_pane/main.mjs", "dsh/dsh-client.js", "lib/browser/mcp-app-bridge.mjs", "scripts/e2e-smoke.mjs"]) {
    assert.equal(planVerification({ changedFiles: [uiFile], mode: "fast", includeE2e: false }).flags.e2eRecommended, true, uiFile);
    assert.equal(planVerification({ changedFiles: [uiFile], mode: "fast", includeE2e: true }).flags.e2eRecommended, false, uiFile);
  }
  assert.equal(planVerification({ changedFiles: ["README.md", "dsh/dsh-host.mjs"], mode: "fast" }).flags.e2eRecommended, false);
});

test("resolveAgyValidateCmd handles POSIX bins and Windows .exe/.cmd/.bat shims without enabling a shell", () => {
  assert.deepEqual(
    resolveAgyValidateCmd("/usr/local/bin/agy\n", "darwin"),
    ["/usr/local/bin/agy", "plugin", "validate", "."],
  );
  assert.deepEqual(
    resolveAgyValidateCmd("C:\\Tools\\agy\r\nC:\\Tools\\agy.cmd\r\nC:\\Tools\\agy.exe\r\n", "win32"),
    ["C:\\Tools\\agy.exe", "plugin", "validate", "."],
  );
  assert.deepEqual(
    resolveAgyValidateCmd("C:\\Tools\\agy\r\nC:\\Tools\\agy.cmd\r\n", "win32"),
    ["cmd.exe", "/d", "/c", "C:\\Tools\\agy.cmd", "plugin", "validate", "."],
  );
  assert.deepEqual(
    resolveAgyValidateCmd("C:\\Tools\\agy.bat\r\n", "win32"),
    ["cmd.exe", "/d", "/c", "C:\\Tools\\agy.bat", "plugin", "validate", "."],
  );
  assert.equal(resolveAgyValidateCmd("C:\\Tools\\agy\r\n", "win32"), null);
  assert.equal(resolveAgyValidateCmd("", "darwin"), null);
  const customPlan = planVerification({
    changedFiles: ["rules/outline-sync.md"],
    mode: "fast",
    hasAgyCli: true,
    agyValidateCmd: ["cmd.exe", "/d", "/c", "C:\\Tools\\agy.cmd", "plugin", "validate", "."],
  });
  const agyStep = customPlan.steps.find((s) => s.id === "agy-plugin-validate");
  assert.deepEqual(agyStep.cmd, ["cmd.exe", "/d", "/c", "C:\\Tools\\agy.cmd", "plugin", "validate", "."]);
});

test("checkLocalHostDrift reports outdated installed manifests and ignores missing or synced ones", () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "osb-drift-repo-"));
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "osb-drift-home-"));
  try {
    fs.mkdirSync(path.join(repo, ".antigravity-plugin"), { recursive: true });
    fs.mkdirSync(path.join(repo, "codex/.codex-plugin"), { recursive: true });
    fs.writeFileSync(path.join(repo, ".antigravity-plugin/plugin.json"), JSON.stringify({ version: "2.0.0" }));
    fs.writeFileSync(path.join(repo, "codex/.codex-plugin/plugin.json"), JSON.stringify({ version: "1.5.0" }));
    fs.writeFileSync(path.join(repo, "package.json"), JSON.stringify({ version: "3.0.0" }));

    fs.mkdirSync(path.join(home, ".gemini/config/plugins/outline-sidebar"), { recursive: true });
    fs.writeFileSync(path.join(home, ".gemini/config/plugins/outline-sidebar/plugin.json"), JSON.stringify({ version: "2.0.0" }));
    fs.mkdirSync(path.join(home, ".codex/local-marketplaces/outline-sidebar/plugins/outline-sidebar/.codex-plugin"), { recursive: true });
    fs.writeFileSync(
      path.join(home, ".codex/local-marketplaces/outline-sidebar/plugins/outline-sidebar/.codex-plugin/plugin.json"),
      JSON.stringify({ version: "1.4.0" }),
    );

    const drift = checkLocalHostDrift(repo, home);
    assert.equal(drift.length, 1);
    assert.equal(drift[0].host, "codex");
    assert.equal(drift[0].kind, "version");
    assert.equal(drift[0].installedVersion, "1.4.0");
    assert.equal(drift[0].repoVersion, "1.5.0");
    assert.match(drift[0].syncHint, /sync:codex/);
  } finally {
    fs.rmSync(repo, { recursive: true, force: true });
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test("buildStepEnv sets OUTLINE_LINT_ARCH_SYNTAX_CHECKED only after lint-arch passes and strips GIT_* vars", () => {
  const baseEnv = { PATH: "/bin", GIT_INDEX_FILE: "/tmp/idx" };
  const stripped = buildStepEnv({ id: "test-lint-arch", stripGitEnv: true }, { lintArchPassed: true, env: baseEnv });
  assert.equal(stripped.OUTLINE_LINT_ARCH_SYNTAX_CHECKED, "1");
  assert.equal("GIT_INDEX_FILE" in stripped, false);
  assert.equal(stripped.PATH, "/bin");

  const notYetPassed = buildStepEnv({ id: "test-lint-arch", stripGitEnv: true }, { lintArchPassed: false, env: baseEnv });
  assert.equal("OUTLINE_LINT_ARCH_SYNTAX_CHECKED" in notYetPassed, false);

  const otherStep = buildStepEnv({ id: "verify-all", stripGitEnv: true }, { lintArchPassed: true, env: baseEnv });
  assert.equal("OUTLINE_LINT_ARCH_SYNTAX_CHECKED" in otherStep, false);

  const keepGit = buildStepEnv({ id: "git-diff-check", stripGitEnv: false }, { lintArchPassed: true, env: baseEnv });
  assert.equal(keepGit.GIT_INDEX_FILE, "/tmp/idx");
  assert.equal("OUTLINE_LINT_ARCH_SYNTAX_CHECKED" in keepGit, false);
});

test("checkLocalHostDrift detects unsynced SYNC_MAP files when versions match and selects restart hint for runtime files", () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "osb-fdrift-repo-"));
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "osb-fdrift-home-"));
  try {
    fs.mkdirSync(path.join(repo, ".antigravity-plugin"), { recursive: true });
    fs.mkdirSync(path.join(repo, "agy"), { recursive: true });
    fs.mkdirSync(path.join(repo, "lib"), { recursive: true });
    fs.writeFileSync(path.join(repo, ".antigravity-plugin/plugin.json"), JSON.stringify({ version: "1.12.0" }));
    fs.writeFileSync(path.join(repo, ".antigravity-plugin/README.md"), "# new readme\n");
    fs.writeFileSync(path.join(repo, "lib/core.mjs"), "export const v = 2;\n");
    fs.writeFileSync(
      path.join(repo, "agy/sync-agy.mjs"),
      [
        "const SYNC_MAP = [",
        "  ['.antigravity-plugin/plugin.json', 'plugin.json'],",
        "  ['.antigravity-plugin/README.md', 'README.md'],",
        "  ['lib/core.mjs', 'lib/core.mjs']",
        "];",
      ].join("\n"),
    );

    const installed = path.join(home, ".gemini/config/plugins/outline-sidebar");
    fs.mkdirSync(path.join(installed, "lib"), { recursive: true });
    fs.writeFileSync(path.join(installed, "plugin.json"), JSON.stringify({ version: "1.12.0" }));
    fs.writeFileSync(path.join(installed, "README.md"), "# old readme\n");
    fs.writeFileSync(path.join(installed, "lib/core.mjs"), "export const v = 2;\n");

    const metaDrift = checkLocalHostDrift(repo, home);
    assert.equal(metaDrift.length, 1);
    assert.equal(metaDrift[0].host, "agy");
    assert.equal(metaDrift[0].kind, "files");
    assert.deepEqual(metaDrift[0].driftedFiles, ["README.md"]);
    assert.equal(metaDrift[0].syncHint, "npm run sync:agy");

    fs.rmSync(path.join(installed, "lib/core.mjs"));
    const runtimeDrift = checkLocalHostDrift(repo, home);
    assert.equal(runtimeDrift.length, 1);
    assert.equal(runtimeDrift[0].kind, "files");
    assert.deepEqual(runtimeDrift[0].driftedFiles, ["README.md", "lib/core.mjs"]);
    assert.equal(runtimeDrift[0].syncHint, "npm run sync:agy -- --restart");

    fs.writeFileSync(path.join(installed, "README.md"), "# new readme\n");
    fs.writeFileSync(path.join(installed, "lib/core.mjs"), "export const v = 2;\n");
    assert.deepEqual(checkLocalHostDrift(repo, home), []);
  } finally {
    fs.rmSync(repo, { recursive: true, force: true });
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test("checkLocalHostDrift detects DSH shipped file drift when package versions match", () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "osb-dsh-repo-"));
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "osb-dsh-home-"));
  try {
    fs.mkdirSync(path.join(repo, "dsh"), { recursive: true });
    fs.mkdirSync(path.join(repo, "lib/browser"), { recursive: true });
    fs.mkdirSync(path.join(repo, "locale"), { recursive: true });
    fs.writeFileSync(path.join(repo, "package.json"), JSON.stringify({ version: "1.18.0" }));
    fs.writeFileSync(path.join(repo, "dsh/dsh-client.js"), "// v2\n");
    fs.writeFileSync(path.join(repo, "lib/browser/x.mjs"), "export const x = 1;\n");
    fs.writeFileSync(path.join(repo, "locale/zh.json"), "{}\n");
    fs.writeFileSync(path.join(repo, "cordis.patch.yml"), "plugins: []\n");

    const installed = path.join(home, ".dsh/profiles/desktop/node_modules/dsh-plugin-outline-sidebar");
    fs.mkdirSync(path.join(installed, "dsh"), { recursive: true });
    fs.mkdirSync(path.join(installed, "lib/browser"), { recursive: true });
    fs.mkdirSync(path.join(installed, "locale"), { recursive: true });
    fs.writeFileSync(path.join(installed, "package.json"), JSON.stringify({ version: "1.18.0" }));
    fs.writeFileSync(path.join(installed, "dsh/dsh-client.js"), "// v1\n");
    fs.writeFileSync(path.join(installed, "lib/browser/x.mjs"), "export const x = 1;\n");
    fs.writeFileSync(path.join(installed, "locale/zh.json"), "{}\n");
    fs.writeFileSync(path.join(installed, "cordis.patch.yml"), "plugins: []\n");

    const drift = checkLocalHostDrift(repo, home);
    assert.equal(drift.length, 1);
    assert.equal(drift[0].host, "dsh");
    assert.equal(drift[0].kind, "files");
    assert.deepEqual(drift[0].driftedFiles, ["dsh/dsh-client.js"]);

    fs.writeFileSync(path.join(installed, "dsh/dsh-client.js"), "// v2\n");
    assert.deepEqual(checkLocalHostDrift(repo, home), []);
  } finally {
    fs.rmSync(repo, { recursive: true, force: true });
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test("verify-loop CLI --help prints usage and exits 0", () => {
  const res = spawnSync(process.execPath, [path.join(ROOT_DIR, "scripts/verify-loop.mjs"), "--help"], {
    cwd: ROOT_DIR,
    encoding: "utf8",
    windowsHide: true,
  });
  assert.equal(res.status, 0, res.stderr);
  assert.match(res.stdout, /Usage: node scripts\/verify-loop\.mjs/);
  assert.match(res.stdout, /--mode <fast\|full>/);
  assert.match(res.stdout, /--e2e/);
});

test("opt-in --e2e includes e2e-smoke after verify-all in fast and full modes", () => {
  const fullDefault = planVerification({ mode: "full", includeE2e: false });
  assert.ok(!stepIds(fullDefault).includes("e2e-smoke"));

  const fullE2e = planVerification({ mode: "full", includeE2e: true });
  const fullIds = stepIds(fullE2e);
  assert.equal(fullIds.indexOf("e2e-smoke"), fullIds.indexOf("verify-all") + 1);

  const fastE2e = planVerification({ changedFiles: ["sidecars/outline_pane/main.mjs"], mode: "fast", includeE2e: true });
  const fastIds = stepIds(fastE2e);
  assert.equal(fastIds.indexOf("e2e-smoke"), fastIds.indexOf("verify-all") + 1);

  const cliRes = spawnSync(process.execPath, [path.join(ROOT_DIR, "scripts/verify-loop.mjs"), "--dry-run", "--json", "--e2e"], {
    cwd: ROOT_DIR,
    encoding: "utf8",
    windowsHide: true,
  });
  assert.equal(cliRes.status, 0, cliRes.stderr);
  const parsed = JSON.parse(cliRes.stdout);
  assert.ok(parsed.steps.some((s) => s.id === "e2e-smoke"));
});

test("findChromeBin honors CHROME_BIN override, platform defaults, and returns null when missing", () => {
  assert.equal(
    findChromeBin({
      env: { CHROME_BIN: "/custom/chrome" },
      platform: "linux",
      exists: (p) => p === "/custom/chrome",
      which: () => "",
    }),
    "/custom/chrome",
  );
  assert.equal(
    findChromeBin({
      env: {},
      platform: "darwin",
      exists: (p) => p === "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      which: () => "",
    }),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  );
  assert.equal(
    findChromeBin({
      env: { ProgramFiles: "C:\\Program Files" },
      platform: "win32",
      exists: (p) => p === "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
      which: () => "",
    }),
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  );
  assert.equal(
    findChromeBin({
      env: {},
      platform: "linux",
      exists: () => false,
      which: () => "",
    }),
    null,
  );
});

test("pruneOldVerifyDirs keeps newest N matching directories", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "osb-prune-"));
  try {
    const keepOther = path.join(tmp, "unrelated-dir");
    fs.mkdirSync(keepOther);
    const created = [];
    for (let i = 0; i < 5; i += 1) {
      const dir = path.join(tmp, `outline-sidebar-verify-${i}`);
      fs.mkdirSync(dir);
      const t = new Date(1_700_000_000_000 + i * 1000);
      fs.utimesSync(dir, t, t);
      created.push(dir);
    }
    const removed = pruneOldVerifyDirs(tmp, 2, "outline-sidebar-verify-");
    assert.equal(removed, 3);
    assert.equal(fs.existsSync(keepOther), true);
    assert.equal(fs.existsSync(created[0]), false);
    assert.equal(fs.existsSync(created[3]), true);
    assert.equal(fs.existsSync(created[4]), true);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("verify-loop CLI --dry-run --json returns structured plan", () => {
  const res = spawnSync(process.execPath, [path.join(ROOT_DIR, "scripts/verify-loop.mjs"), "--dry-run", "--json"], {
    cwd: ROOT_DIR,
    encoding: "utf8",
    windowsHide: true,
  });
  assert.equal(res.status, 0, res.stderr);
  const parsed = JSON.parse(res.stdout);
  assert.equal(parsed.repo, "outline-sidebar");
  assert.equal(parsed.dryRun, true);
  assert.equal(parsed.mode, "fast");
  assert.ok(Array.isArray(parsed.steps) && parsed.steps.length > 0);
  assert.ok(parsed.flags && typeof parsed.flags === "object");
});

test("full mode maintains CI parity with .github/workflows/ci.yml", () => {
  const ciText = fs.readFileSync(path.join(ROOT_DIR, ".github/workflows/ci.yml"), "utf8");
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, "package.json"), "utf8"));
  const fullPlan = planVerification({ mode: "full" });
  const ids = new Set(stepIds(fullPlan));

  if (ciText.includes("npm run lint")) {
    assert.ok(pkg.scripts.lint.includes("lint-arch.mjs"));
    assert.ok(pkg.scripts.lint.includes("lint-arch.test.mjs"));
    assert.ok(pkg.scripts.lint.includes("sync-dsh-mirrors.test.mjs"));
    assert.ok(ids.has("lint-arch"), "full mode missing lint-arch from ci.yml");
    assert.ok(ids.has("test-lint-arch"), "full mode missing test-lint-arch from ci.yml");
    assert.ok(ids.has("test-sync-dsh-mirrors"), "full mode missing test-sync-dsh-mirrors from ci.yml");
  }
  if (ciText.includes("npm run verify")) {
    assert.ok(pkg.scripts.verify.includes("verify-all.mjs"));
    assert.ok(ids.has("verify-all"), "full mode missing verify-all from ci.yml");
  }
});

test("check-staged-files blocks oversized blobs while allowlisting docs/views-showcase.png", async () => {
  const { validateStagedFiles } = await import("./check-staged-files.mjs");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "osb-staged-size-"));
  try {
    const gitEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")));
    const git = (...args) => {
      const r = spawnSync("git", args, { cwd: tmp, env: gitEnv, encoding: "utf8", windowsHide: true });
      assert.equal(r.status, 0, r.stderr || r.stdout);
    };
    git("init", "-q");
    git("config", "user.email", "test@example.com");
    git("config", "user.name", "Test");
    fs.writeFileSync(path.join(tmp, "seed.txt"), "ok\n", "utf8");
    git("add", "seed.txt");
    git("commit", "-qm", "seed");

    fs.mkdirSync(path.join(tmp, "docs"), { recursive: true });
    fs.writeFileSync(path.join(tmp, "docs", "views-showcase.png"), Buffer.alloc(1050 * 1024));
    fs.writeFileSync(path.join(tmp, "大文件.sqlite"), Buffer.alloc(1100 * 1024));
    git("add", "docs/views-showcase.png", "大文件.sqlite");
    fs.writeFileSync(path.join(tmp, "大文件.sqlite"), "small");

    const blocked = validateStagedFiles({ root: tmp, allowLarge: false });
    assert.equal(blocked.ok, false);
    assert.ok(blocked.errors.some((e) => e.includes("大文件.sqlite")));
    assert.ok(!blocked.errors.some((e) => e.includes("docs/views-showcase.png")));

    const bypassed = validateStagedFiles({ root: tmp, allowLarge: true });
    assert.equal(bypassed.ok, true);
    assert.ok(bypassed.warnings.length >= 1);

    // Oversized replacement of allowlisted docs/views-showcase.png must still be blocked
    fs.writeFileSync(path.join(tmp, "docs", "views-showcase.png"), Buffer.alloc(1200 * 1024));
    git("add", "docs/views-showcase.png");
    const overCap = validateStagedFiles({ root: tmp, allowLarge: false });
    assert.equal(overCap.ok, false);
    assert.ok(overCap.errors.some((e) => e.includes("docs/views-showcase.png")));

    // Missing cwd triggers spawn error and surfaces error.message instead of empty detail
    const missingRootRes = validateStagedFiles({ root: path.join(tmp, "does-not-exist"), allowLarge: false });
    assert.equal(missingRootRes.ok, false);
    assert.ok(missingRootRes.errors.some((e) => /git diff --cached failed: \S+/.test(e)));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
