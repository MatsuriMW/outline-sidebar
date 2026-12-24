import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  extractTopErrors,
  normalizeRelPath,
  parseStatusPorcelain,
  planVerification,
  pruneOldVerifyDirs,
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
  const libPlan = planVerification({ changedFiles: ["lib/outline-core.mjs"], mode: "fast" });
  assert.deepEqual(stepIds(libPlan), ["lint-arch", "test-lint-arch", "fuzz-core", "verify-all"]);

  const toolingPlan = planVerification({ changedFiles: ["scripts/verify-loop.mjs", "scripts/lint-arch.test.mjs"], mode: "fast" });
  assert.deepEqual(stepIds(toolingPlan), ["lint-arch", "test-lint-arch", "test-verify-loop"]);

  const sidecarPlan = planVerification({ changedFiles: ["sidecars/outline_pane/app.js"], mode: "fast" });
  assert.deepEqual(stepIds(sidecarPlan), ["lint-arch", "test-lint-arch", "verify-all"]);
  assert.equal(sidecarPlan.flags.agySyncRecommended, true);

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

  const fullPlan = planVerification({ changedFiles: [], mode: "full", hasStaged: true });
  assert.deepEqual(stepIds(fullPlan), [
    "lint-arch",
    "test-lint-arch",
    "test-verify-loop",
    "fuzz-core",
    "verify-all",
    "git-diff-check",
    "git-diff-cached-check",
  ]);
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
    assert.ok(ids.has("lint-arch"), "full mode missing lint-arch from ci.yml");
    assert.ok(ids.has("test-lint-arch"), "full mode missing test-lint-arch from ci.yml");
  }
  if (ciText.includes("npm run verify")) {
    assert.ok(pkg.scripts.verify.includes("verify-all.mjs"));
    assert.ok(ids.has("verify-all"), "full mode missing verify-all from ci.yml");
  }
});
