#!/usr/bin/env node
// Zero-dependency diff-routed verification runner for outline-sidebar (verify-loop-ops v3).
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_BRANCHES = new Set(["main", "master"]);
const ANSI_ESC = String.fromCharCode(27);
const ANSI_BEL = String.fromCharCode(7);
const ANSI_OSC_RE = new RegExp(`${ANSI_ESC}\\]8;;.*?(?:${ANSI_ESC}\\\\|${ANSI_BEL})`, "g");
const ANSI_CSI_RE = new RegExp(`${ANSI_ESC}\\[[0-9;?]*[ -/]*[@-~]`, "g");
const NODE_WRAPPER_RE = /^(?:npm error\s+(?:Lifecycle script|code|path|command|errno|A complete log)|npm ERR!|ELIFECYCLE\b|Node\.js v\d)/i;
const DOC_EXT_RE = /\.(?:md|mdx|txt|rst|svg|png|jpg|jpeg|gif|webp)$/i;
const CODE_EXT_RE = /\.(?:js|mjs|cjs|ts|tsx)$/i;
const MANIFEST_EXACT = new Set(["package.json", "mcp_config.json", "hooks.json"]);
const LOG_DIR_PREFIX = "outline-sidebar-verify-";
const MAX_BUFFER = 64 * 1024 * 1024;
const STEP_TIMEOUT_MS = 180_000;

export function normalizeRelPath(filePath) {
  return String(filePath || "")
    .replace(/\\/g, "/")
    .replace(/^\.\//, "")
    .replace(/\/+/g, "/")
    .trim();
}

export function parseStatusPorcelain(stdout) {
  const lines = String(stdout || "").split(/\r?\n/);
  const changed = [];
  const untracked = [];
  let hasStaged = false;

  for (const rawLine of lines) {
    if (rawLine.length < 4) continue;
    const x = rawLine[0];
    const y = rawLine[1];
    let filePart = rawLine.slice(3);
    const arrowIdx = filePart.indexOf(" -> ");
    if (arrowIdx !== -1) {
      filePart = filePart.slice(arrowIdx + 4);
    }
    const rel = normalizeRelPath(filePart);
    if (!rel) continue;
    changed.push(rel);
    if (x !== " " && x !== "?") hasStaged = true;
    if (x === "?" && y === "?") untracked.push(rel);
  }

  return {
    hasChanges: changed.length > 0,
    hasStaged,
    changed: [...new Set(changed)].sort(),
    untracked: [...new Set(untracked)].sort(),
  };
}

function stripAnsi(text) {
  return String(text || "").replace(ANSI_OSC_RE, "").replace(ANSI_CSI_RE, "");
}

export function extractTopErrors(text, limit = 5) {
  const cleanedLines = stripAnsi(text)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const highSignal = [];
  const fallback = [];
  const seen = new Set();

  const push = (bucket, line) => {
    const snippet = line.slice(0, 240);
    if (!seen.has(snippet)) {
      seen.add(snippet);
      bucket.push(snippet);
    }
  };

  for (const line of cleanedLines) {
    if (NODE_WRAPPER_RE.test(line)) continue;
    if (/^(?:✓|✔|ok\s+\d+\b)/i.test(line)) continue;
    if (/^(?:✗|✖|×)\s*failing tests:?$/i.test(line)) continue;
    if (
      /^(?:✗|✖|×|not ok\b|test at .+:\d+(?::\d+)?$|AssertionError\b|SyntaxError\b|TypeError\b|ReferenceError\b|FAIL\b)/i.test(line)
      || /\S+:\d+(?::\d+)?:\s*error:\s+/i.test(line)
    ) {
      push(highSignal, line);
      continue;
    }
    if (/^(?:error\b|err\b|fail\b|failed\b)/i.test(line) || /error:|failed|✗|✖|assertionerror/i.test(line)) {
      push(fallback, line);
    }
  }

  const results = [...highSignal, ...fallback].slice(0, limit);
  if (results.length === 0 && cleanedLines.length > 0) {
    return [cleanedLines[cleanedLines.length - 1].slice(0, 240)];
  }
  return results;
}

export function pruneOldVerifyDirs(baseDir, keep = 10, prefix = LOG_DIR_PREFIX) {
  let entries;
  try {
    entries = fs.readdirSync(baseDir, { withFileTypes: true });
  } catch {
    return 0;
  }
  const candidates = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || !entry.name.startsWith(prefix)) continue;
    const full = path.join(baseDir, entry.name);
    try {
      const mtimeNs = fs.statSync(full, { bigint: true }).mtimeNs;
      candidates.push({ full, mtimeNs });
    } catch {
      continue;
    }
  }
  candidates.sort((a, b) => (b.mtimeNs > a.mtimeNs ? 1 : b.mtimeNs < a.mtimeNs ? -1 : 0));
  let removed = 0;
  for (const item of candidates.slice(Math.max(keep, 0))) {
    try {
      fs.rmSync(item.full, { recursive: true, force: true });
      removed += 1;
    } catch {
      continue;
    }
  }
  return removed;
}

function stripGitEnvVars(env = process.env) {
  const out = {};
  for (const [k, v] of Object.entries(env)) {
    if (!k.startsWith("GIT_")) out[k] = v;
  }
  return out;
}

const USAGE_TEXT = [
  "Usage: node scripts/verify-loop.mjs [options]",
  "",
  "Options:",
  "  --mode <fast|full>   Verification mode (default: fast)",
  "  --base <ref>         Git base ref for diff routing",
  "  --worktree-only      Inspect only unstaged/staged/untracked changes",
  "  --e2e                Include opt-in headless Chrome CDP browser smoke check",
  "  --dry-run            Print planned steps without running them",
  "  --json               Emit structured JSON output",
  "  -h, --help           Show this help message and exit",
].join("\n");

export function buildStepEnv(step, { lintArchPassed = false, env = process.env } = {}) {
  const out = step?.stripGitEnv ? stripGitEnvVars(env) : { ...env };
  if (step?.id === "test-lint-arch" && lintArchPassed) {
    out.OUTLINE_LINT_ARCH_SYNTAX_CHECKED = "1";
  }
  return out;
}

function writeFileAtomic(targetPath, content) {
  const tmpPath = `${targetPath}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmpPath, content, "utf8");
  fs.renameSync(tmpPath, targetPath);
}

function isManifestFile(rel) {
  return MANIFEST_EXACT.has(rel) || /^\.[a-z0-9-]+-plugin\/plugin\.json$/i.test(rel);
}

function isDocsOrSkillsFile(rel) {
  return (
    rel.startsWith("docs/")
    || rel.startsWith(".agents/")
    || rel.startsWith("skills/")
    || rel.startsWith("rules/")
    || /^README.*\.md$/i.test(rel)
    || DOC_EXT_RE.test(rel)
  );
}

function isContractDocFile(rel) {
  return (
    rel === "rules/outline-sync.md"
    || rel.startsWith("skills/")
    || rel.startsWith("codex/skills/")
    || rel.startsWith("workbuddy/skills/")
  );
}

function isCoreSurfaceFile(rel) {
  return rel.startsWith("lib/") || rel === "scripts/outline-core-fuzz.test.mjs";
}

function isToolingScriptFile(rel) {
  return rel.startsWith("scripts/");
}

function isCiOrHookConfigFile(rel) {
  return rel === ".github/workflows/ci.yml" || rel === "lefthook.yml";
}

function isAgyRuntimeFile(rel) {
  return (
    rel.startsWith("lib/")
    || rel.startsWith("sidecars/")
    || rel.startsWith("agy/")
    || rel === "mcp_config.json"
    || rel === "hooks.json"
  );
}

function isHostSurfaceFile(rel) {
  return (
    rel.startsWith("agy/")
    || rel.startsWith("sidecars/")
    || rel.startsWith("dsh/")
    || rel.startsWith("codex/")
    || rel.startsWith("workbuddy/")
    || rel.startsWith("hooks/")
    || rel.startsWith("locale/")
    || isManifestFile(rel)
  );
}

function readJsonVersion(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"))?.version || "";
  } catch {
    return "";
  }
}

function extractSyncMapEntries(syncScriptPath) {
  try {
    const src = fs.readFileSync(syncScriptPath, "utf8");
    const m = src.match(/const\s+SYNC_MAP\s*=\s*\[([\s\S]*?)\];/);
    if (!m) return [];
    const entries = [];
    for (const pair of m[1].matchAll(/\[\s*["']([^"']+)["']\s*,\s*["']([^"']+)["']\s*\]/g)) {
      entries.push([pair[1], pair[2]]);
    }
    return entries;
  } catch {
    return [];
  }
}

function collectRelativeFiles(rootDir, relDir, out) {
  const absDir = path.join(rootDir, ...relDir.split("/"));
  if (!fs.existsSync(absDir)) return;
  for (const ent of fs.readdirSync(absDir, { withFileTypes: true })) {
    if (ent.name === ".DS_Store") continue;
    const childRel = `${relDir}/${ent.name}`;
    if (ent.isDirectory()) collectRelativeFiles(rootDir, childRel, out);
    else if (ent.isFile()) out.push(childRel);
  }
}

function collectDshShippedFiles(rootDir) {
  const out = [];
  for (const dir of ["dsh", "lib", "skills/outline"]) {
    collectRelativeFiles(rootDir, dir, out);
  }
  const localeDir = path.join(rootDir, "locale");
  if (fs.existsSync(localeDir)) {
    for (const ent of fs.readdirSync(localeDir, { withFileTypes: true })) {
      if (ent.isFile() && ent.name.endsWith(".json")) out.push(`locale/${ent.name}`);
    }
  }
  for (const single of ["cordis.patch.yml", "icon.svg"]) {
    if (fs.existsSync(path.join(rootDir, single))) out.push(single);
  }
  return [...new Set(out)].sort();
}

export function checkLocalHostDrift(rootDir = DEFAULT_ROOT, homeDir = os.homedir()) {
  const targets = [
    {
      host: "agy",
      repoManifest: path.join(rootDir, ".antigravity-plugin", "plugin.json"),
      installedRoot: path.join(homeDir, ".gemini", "config", "plugins", "outline-sidebar"),
      installedManifest: path.join(homeDir, ".gemini", "config", "plugins", "outline-sidebar", "plugin.json"),
      syncScript: path.join(rootDir, "agy", "sync-agy.mjs"),
      syncHint: "npm run sync:agy -- --restart",
    },
    {
      host: "codex",
      repoManifest: path.join(rootDir, "codex", ".codex-plugin", "plugin.json"),
      installedRoot: path.join(homeDir, ".codex", "local-marketplaces", "outline-sidebar", "plugins", "outline-sidebar"),
      installedManifest: path.join(homeDir, ".codex", "local-marketplaces", "outline-sidebar", "plugins", "outline-sidebar", ".codex-plugin", "plugin.json"),
      syncScript: path.join(rootDir, "codex", "sync-codex.mjs"),
      syncHint: "npm run sync:codex",
    },
    {
      host: "workbuddy",
      repoManifest: path.join(rootDir, "workbuddy", ".codebuddy-plugin", "plugin.json"),
      installedRoot: path.join(homeDir, ".workbuddy", "local-marketplaces", "outline-sidebar", "plugins", "outline-sidebar"),
      installedManifest: path.join(homeDir, ".workbuddy", "local-marketplaces", "outline-sidebar", "plugins", "outline-sidebar", ".codebuddy-plugin", "plugin.json"),
      syncScript: path.join(rootDir, "workbuddy", "sync-workbuddy.mjs"),
      syncHint: "npm run sync:workbuddy",
    },
    {
      host: "dsh",
      repoManifest: path.join(rootDir, "package.json"),
      installedRoot: path.join(homeDir, ".dsh", "profiles", "desktop", "node_modules", "dsh-plugin-outline-sidebar"),
      installedManifest: path.join(homeDir, ".dsh", "profiles", "desktop", "node_modules", "dsh-plugin-outline-sidebar", "package.json"),
      syncScript: null,
      syncHint: "npm pack --pack-destination ./dist (back up ~/.dsh/profiles/desktop/package.json first)",
    },
  ];
  const drift = [];
  for (const t of targets) {
    if (!fs.existsSync(t.repoManifest) || !fs.existsSync(t.installedManifest)) continue;
    const repoVersion = readJsonVersion(t.repoManifest);
    const installedVersion = readJsonVersion(t.installedManifest);
    if (repoVersion && installedVersion && repoVersion !== installedVersion) {
      drift.push({ host: t.host, kind: "version", repoVersion, installedVersion, driftedFiles: [], syncHint: t.syncHint });
    } else if (t.host === "dsh") {
      const driftedFiles = [];
      for (const rel of collectDshShippedFiles(rootDir)) {
        const srcPath = path.join(rootDir, ...rel.split("/"));
        const dstPath = path.join(t.installedRoot, ...rel.split("/"));
        let matches = false;
        try {
          matches = fs.existsSync(dstPath) && fs.readFileSync(srcPath).equals(fs.readFileSync(dstPath));
        } catch {
          matches = false;
        }
        if (!matches) driftedFiles.push(rel);
      }
      if (driftedFiles.length > 0) {
        drift.push({ host: t.host, kind: "files", repoVersion, installedVersion, driftedFiles, syncHint: t.syncHint });
      }
    } else if (t.syncScript && fs.existsSync(t.syncScript)) {
      const driftedFiles = [];
      let anyAgyRuntime = false;
      for (const [srcRel, dstRel] of extractSyncMapEntries(t.syncScript)) {
        const srcPath = path.join(rootDir, ...srcRel.split("/"));
        if (!fs.existsSync(srcPath)) continue;
        const dstPath = path.join(t.installedRoot, ...dstRel.split("/"));
        let matches = false;
        try {
          matches = fs.existsSync(dstPath) && fs.readFileSync(srcPath).equals(fs.readFileSync(dstPath));
        } catch {
          matches = false;
        }
        if (!matches) {
          driftedFiles.push(dstRel);
          if (isAgyRuntimeFile(srcRel)) anyAgyRuntime = true;
        }
      }
      if (driftedFiles.length > 0) {
        const syncHint = t.host === "agy"
          ? (anyAgyRuntime ? "npm run sync:agy -- --restart" : "npm run sync:agy")
          : t.syncHint;
        drift.push({ host: t.host, kind: "files", repoVersion, installedVersion, driftedFiles, syncHint });
      }
    }
  }
  return drift;
}

function makeCatalogSteps(agyValidateCmd = ["agy", "plugin", "validate", "."]) {
  return {
    "lint-arch": {
      id: "lint-arch",
      label: "node scripts/lint-arch.mjs",
      cmd: [process.execPath, "scripts/lint-arch.mjs"],
      stripGitEnv: true,
    },
    "test-lint-arch": {
      id: "test-lint-arch",
      label: "node --test scripts/lint-arch.test.mjs",
      cmd: [process.execPath, "--test", "scripts/lint-arch.test.mjs"],
      stripGitEnv: true,
    },
    "test-sync-dsh-mirrors": {
      id: "test-sync-dsh-mirrors",
      label: "node --test scripts/sync-dsh-mirrors.test.mjs",
      cmd: [process.execPath, "--test", "scripts/sync-dsh-mirrors.test.mjs"],
      stripGitEnv: true,
    },
    "test-verify-loop": {
      id: "test-verify-loop",
      label: "node --test scripts/verify-loop.test.mjs",
      cmd: [process.execPath, "--test", "scripts/verify-loop.test.mjs"],
      stripGitEnv: true,
    },
    "fuzz-core": {
      id: "fuzz-core",
      label: "node --test scripts/outline-core-fuzz.test.mjs",
      cmd: [process.execPath, "--test", "scripts/outline-core-fuzz.test.mjs"],
      stripGitEnv: true,
    },
    "verify-all": {
      id: "verify-all",
      label: "node scripts/verify-all.mjs",
      cmd: [process.execPath, "scripts/verify-all.mjs"],
      stripGitEnv: true,
    },
    "e2e-smoke": {
      id: "e2e-smoke",
      label: "node scripts/e2e-smoke.mjs",
      cmd: [process.execPath, "scripts/e2e-smoke.mjs"],
      stripGitEnv: true,
    },
    "agy-plugin-validate": {
      id: "agy-plugin-validate",
      label: "agy plugin validate .",
      cmd: agyValidateCmd,
      stripGitEnv: true,
    },
    "git-diff-check": {
      id: "git-diff-check",
      label: "git diff --no-ext-diff --check",
      cmd: ["git", "-c", "core.quotepath=false", "diff", "--no-ext-diff", "--check"],
      stripGitEnv: false,
    },
    "git-diff-cached-check": {
      id: "git-diff-cached-check",
      label: "git diff --cached --no-ext-diff --check",
      cmd: ["git", "-c", "core.quotepath=false", "diff", "--cached", "--no-ext-diff", "--check"],
      stripGitEnv: false,
    },
    "staged-size": {
      id: "staged-size",
      label: "node scripts/check-staged-files.mjs",
      cmd: [process.execPath, "scripts/check-staged-files.mjs"],
      stripGitEnv: false,
    },
  };
}

export function resolveAgyValidateCmd(whereOutput, platform = process.platform) {
  const candidates = String(whereOutput || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (candidates.length === 0) return null;
  if (platform === "win32") {
    const exe = candidates.find((c) => /\.exe$/i.test(c));
    if (exe) return [exe, "plugin", "validate", "."];
    const shim = candidates.find((c) => /\.(?:cmd|bat)$/i.test(c));
    if (shim) return ["cmd.exe", "/d", "/c", shim, "plugin", "validate", "."];
    return null;
  }
  return [candidates[0], "plugin", "validate", "."];
}

export function planVerification({
  changedFiles = [],
  mode = "fast",
  hasStaged = false,
  branch = "",
  hasWorktreeChanges = false,
  hasAgyCli = false,
  agyValidateCmd = null,
  includeE2e = false,
} = {}) {
  const normalized = [...new Set(changedFiles.map(normalizeRelPath).filter(Boolean))].sort();
  const catalog = makeCatalogSteps(agyValidateCmd || ["agy", "plugin", "validate", "."]);
  const flags = {
    dirtyOnDefaultBranch: Boolean(hasWorktreeChanges && DEFAULT_BRANCHES.has(branch)),
    fallbackUsed: false,
    agySyncRecommended: false,
    agyRestartRecommended: false,
    codexSyncRecommended: false,
    workbuddySyncRecommended: false,
    dshPackRecommended: false,
    e2eRecommended: false,
  };
  const unmappedFiles = [];

  for (const rel of normalized) {
    if (
      !includeE2e
      && (
        rel.startsWith("sidecars/")
        || rel === "dsh/dsh-client.js"
        || rel.startsWith("lib/browser/")
        || rel === "scripts/e2e-smoke.mjs"
      )
    ) {
      flags.e2eRecommended = true;
    }
    if (isAgyRuntimeFile(rel)) {
      flags.agyRestartRecommended = true;
    }
    if (rel.startsWith("assets/") || rel === "LICENSE" || rel === "NOTICE") {
      flags.agySyncRecommended = true;
      flags.codexSyncRecommended = true;
      flags.workbuddySyncRecommended = true;
      if (rel === "NOTICE") flags.dshPackRecommended = true;
    }
    if (rel.startsWith("lib/")) {
      flags.agySyncRecommended = true;
      flags.codexSyncRecommended = true;
      flags.workbuddySyncRecommended = true;
      flags.dshPackRecommended = true;
    }
    if (rel.startsWith("sidecars/")) {
      flags.agySyncRecommended = true;
      flags.codexSyncRecommended = true;
      flags.workbuddySyncRecommended = true;
    }
    if (
      rel.startsWith("agy/")
      || rel.startsWith("hooks/")
      || rel.startsWith("rules/")
      || rel.startsWith("skills/")
      || rel === "mcp_config.json"
      || rel === "hooks.json"
      || rel.startsWith(".antigravity-plugin/")
    ) {
      flags.agySyncRecommended = true;
    }
    if (rel.startsWith("codex/") || rel.startsWith(".codex-plugin/")) {
      flags.codexSyncRecommended = true;
    }
    if (rel.startsWith("workbuddy/") || rel.startsWith(".codebuddy-plugin/")) {
      flags.workbuddySyncRecommended = true;
    }
    if (rel.startsWith("dsh/") || rel.startsWith("locale/") || rel === "package.json" || rel === "cordis.patch.yml") {
      flags.dshPackRecommended = true;
    }
  }

  if (mode === "full") {
    const ids = ["lint-arch", "test-lint-arch", "test-sync-dsh-mirrors", "test-verify-loop", "fuzz-core", "verify-all"];
    if (includeE2e) ids.push("e2e-smoke");
    if (hasAgyCli) ids.push("agy-plugin-validate");
    ids.push("git-diff-check");
    if (hasStaged) {
      ids.push("git-diff-cached-check", "staged-size");
    }
    return {
      mode,
      steps: ids.map((id) => catalog[id]),
      flags,
      unmappedFiles,
    };
  }

  const wanted = new Set(["lint-arch", "test-lint-arch"]);
  let sawAnyMatched = false;

  for (const rel of normalized) {
    if (
      rel === "scripts/sync-dsh-mirrors.mjs"
      || rel === "scripts/sync-dsh-mirrors.test.mjs"
      || rel === "dsh/dsh-client.js"
      || rel.startsWith("lib/browser/")
    ) {
      wanted.add("test-sync-dsh-mirrors");
    }
    if (isCoreSurfaceFile(rel)) {
      wanted.add("fuzz-core");
      wanted.add("verify-all");
      sawAnyMatched = true;
    } else if (isToolingScriptFile(rel)) {
      wanted.add("test-verify-loop");
      if (rel === "scripts/verify-all.mjs") wanted.add("verify-all");
      sawAnyMatched = true;
    } else if (isCiOrHookConfigFile(rel)) {
      wanted.add("test-verify-loop");
      wanted.add("git-diff-check");
      sawAnyMatched = true;
    } else if (isContractDocFile(rel)) {
      wanted.add("verify-all");
      sawAnyMatched = true;
    } else if (isHostSurfaceFile(rel)) {
      wanted.add("verify-all");
      sawAnyMatched = true;
    } else if (isDocsOrSkillsFile(rel)) {
      wanted.add("git-diff-check");
      sawAnyMatched = true;
    } else if (CODE_EXT_RE.test(rel)) {
      wanted.add("fuzz-core");
      wanted.add("verify-all");
      flags.fallbackUsed = true;
      unmappedFiles.push(rel);
      sawAnyMatched = true;
    }
  }

  if (includeE2e) {
    wanted.add("e2e-smoke");
  }
  if (!sawAnyMatched || hasWorktreeChanges) {
    wanted.add("git-diff-check");
  }
  if (hasAgyCli && flags.agySyncRecommended) {
    wanted.add("agy-plugin-validate");
  }
  if (hasStaged) {
    wanted.add("git-diff-cached-check");
    wanted.add("staged-size");
  }

  const order = [
    "lint-arch",
    "test-lint-arch",
    "test-sync-dsh-mirrors",
    "test-verify-loop",
    "fuzz-core",
    "verify-all",
    "e2e-smoke",
    "agy-plugin-validate",
    "git-diff-check",
    "git-diff-cached-check",
    "staged-size",
  ];
  return {
    mode,
    steps: order.filter((id) => wanted.has(id)).map((id) => catalog[id]),
    flags,
    unmappedFiles,
  };
}

function runGit(rootDir, args) {
  return spawnSync("git", args, {
    cwd: rootDir,
    encoding: "utf8",
    maxBuffer: MAX_BUFFER,
    windowsHide: true,
  });
}

export function collectGitChanges(rootDir = DEFAULT_ROOT, baseRef = null, { worktreeOnly = false } = {}) {
  const branchRes = runGit(rootDir, ["rev-parse", "--abbrev-ref", "HEAD"]);
  const branch = branchRes.status === 0 ? branchRes.stdout.trim() : "unknown";

  const statusRes = runGit(rootDir, ["-c", "core.quotepath=false", "status", "--porcelain=v1", "-uall"]);
  const status = statusRes.status === 0
    ? parseStatusPorcelain(statusRes.stdout)
    : { hasChanges: false, hasStaged: false, changed: [], untracked: [] };

  const files = new Set(status.changed);
  let diffBase = "worktree";

  if (!worktreeOnly) {
    let resolvedBase = baseRef;
    if (!resolvedBase && !DEFAULT_BRANCHES.has(branch)) {
      for (const candidate of ["main", "master", "origin/main", "origin/master"]) {
        const probe = runGit(rootDir, ["merge-base", "HEAD", candidate]);
        if (probe.status === 0 && probe.stdout.trim()) {
          resolvedBase = candidate;
          break;
        }
      }
    }
    if (resolvedBase) {
      diffBase = resolvedBase;
      const diffRes = runGit(rootDir, ["-c", "core.quotepath=false", "diff", "--no-ext-diff", "--name-only", `${resolvedBase}...HEAD`]);
      if (diffRes.status === 0) {
        for (const line of diffRes.stdout.split(/\r?\n/)) {
          const rel = normalizeRelPath(line);
          if (rel) files.add(rel);
        }
      }
    }
  }

  return {
    branch,
    diffBase,
    hasStaged: status.hasStaged,
    hasWorktreeChanges: status.hasChanges,
    changedFiles: [...files].sort(),
  };
}

function parseArgs(argv) {
  let mode = "fast";
  let base = null;
  let worktreeOnly = false;
  let includeE2e = false;
  let dryRun = false;
  let json = false;
  let help = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      help = true;
    } else if (arg === "--mode" && argv[i + 1]) {
      mode = argv[i + 1];
      i += 1;
    } else if (arg.startsWith("--mode=")) {
      mode = arg.slice("--mode=".length);
    } else if (arg === "--base" && argv[i + 1]) {
      base = argv[i + 1];
      i += 1;
    } else if (arg.startsWith("--base=")) {
      base = arg.slice("--base=".length);
    } else if (arg === "--worktree-only") {
      worktreeOnly = true;
    } else if (arg === "--e2e") {
      includeE2e = true;
    } else if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg === "--json") {
      json = true;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  if (mode !== "fast" && mode !== "full") {
    throw new Error(`Invalid --mode "${mode}" (expected "fast" or "full")`);
  }
  return { mode, base, worktreeOnly, includeE2e, dryRun, json, help };
}

function formatDuration(ms) {
  return `${(ms / 1000).toFixed(2)}s`;
}

function detectAgyValidateCmd() {
  const probe = spawnSync(process.platform === "win32" ? "where" : "which", ["agy"], {
    encoding: "utf8",
    windowsHide: true,
  });
  if (probe.status !== 0) return null;
  return resolveAgyValidateCmd(probe.stdout, process.platform);
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(USAGE_TEXT);
    return;
  }
  const gitInfo = collectGitChanges(DEFAULT_ROOT, opts.base, { worktreeOnly: opts.worktreeOnly });
  const agyValidateCmd = detectAgyValidateCmd();
  const plan = planVerification({
    changedFiles: gitInfo.changedFiles,
    mode: opts.mode,
    hasStaged: gitInfo.hasStaged,
    branch: gitInfo.branch,
    hasWorktreeChanges: gitInfo.hasWorktreeChanges,
    hasAgyCli: Boolean(agyValidateCmd),
    agyValidateCmd,
    includeE2e: opts.includeE2e,
  });

  if (opts.dryRun) {
    const payload = {
      repo: "outline-sidebar",
      dryRun: true,
      branch: gitInfo.branch,
      diffBase: gitInfo.diffBase,
      changedFiles: gitInfo.changedFiles,
      flags: plan.flags,
      unmappedFiles: plan.unmappedFiles,
      mode: plan.mode,
      steps: plan.steps,
    };
    if (opts.json) {
      console.log(JSON.stringify(payload, null, 2));
    } else {
      console.log(`DRY-RUN outline-sidebar (${opts.mode}) branch=${gitInfo.branch} diffBase=${gitInfo.diffBase} files=${gitInfo.changedFiles.length}`);
      for (const step of plan.steps) {
        console.log(`  [PLAN] ${step.id}: ${step.label}`);
      }
    }
    return;
  }

  const runStartedAt = Date.now();
  const tmpRoot = os.tmpdir();
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const logDir = path.join(tmpRoot, `${LOG_DIR_PREFIX}${stamp}-${process.pid}`);
  fs.mkdirSync(logDir, { recursive: true });
  pruneOldVerifyDirs(tmpRoot, 10, LOG_DIR_PREFIX);

  const stepResults = [];
  let failed = false;
  let lintArchPassed = false;

  for (let i = 0; i < plan.steps.length; i += 1) {
    const step = plan.steps[i];
    if (failed) {
      stepResults.push({
        id: step.id,
        label: step.label,
        status: "SKIP",
        durationMs: 0,
        exitCode: null,
        reason: "previous step failed",
        logPath: null,
        topErrors: [],
      });
      continue;
    }

    const logPath = path.join(logDir, `${String(i + 1).padStart(2, "0")}-${step.id}.log`);
    const env = buildStepEnv(step, { lintArchPassed });
    const started = Date.now();
    const res = spawnSync(step.cmd[0], step.cmd.slice(1), {
      cwd: DEFAULT_ROOT,
      env,
      encoding: "utf8",
      maxBuffer: MAX_BUFFER,
      timeout: STEP_TIMEOUT_MS,
      windowsHide: true,
    });
    const durationMs = Date.now() - started;
    const combined = `${res.stdout || ""}${res.stderr || ""}${res.error ? `\n${String(res.error)}\n` : ""}`;
    writeFileAtomic(logPath, combined);

    const ok = !res.error && res.status === 0;
    if (ok && step.id === "lint-arch") lintArchPassed = true;
    const topErrors = ok ? [] : extractTopErrors(combined, 5);
    stepResults.push({
      id: step.id,
      label: step.label,
      status: ok ? "PASS" : "FAIL",
      durationMs,
      exitCode: res.status ?? (res.error ? 1 : 0),
      logPath,
      topErrors,
    });
    if (!ok) failed = true;
  }

  const hostDrift = opts.mode === "full" && process.env.CI !== "true"
    ? checkLocalHostDrift(DEFAULT_ROOT)
    : [];
  const totalDurationMs = Date.now() - runStartedAt;
  const summary = {
    repo: "outline-sidebar",
    ok: !failed,
    mode: opts.mode,
    branch: gitInfo.branch,
    diffBase: gitInfo.diffBase,
    changedFiles: gitInfo.changedFiles,
    flags: plan.flags,
    hostDrift,
    metrics: { totalDurationMs },
    logDir,
    steps: stepResults,
  };
  const summaryPath = path.join(logDir, "summary.json");
  writeFileAtomic(summaryPath, `${JSON.stringify(summary, null, 2)}\n`);

  if (opts.json) {
    console.log(JSON.stringify({ ...summary, summaryPath }, null, 2));
  } else {
    console.log(`\n=== outline-sidebar verify (${opts.mode}) [${summary.ok ? "PASS" : "FAIL"}] ===`);
    console.log(`Branch: ${gitInfo.branch} | Diff base: ${gitInfo.diffBase} (${gitInfo.changedFiles.length} file(s))`);
    for (const s of stepResults) {
      const extra = s.status === "SKIP" ? `(${s.reason})` : `${formatDuration(s.durationMs)} -> ${s.logPath}`;
      console.log(`  [${s.status}] ${s.id.padEnd(22)} ${s.label}  ${extra}`);
      for (const err of (s.topErrors || []).slice(0, 3)) {
        console.log(`         error: ${err}`);
      }
    }
    if (plan.flags.dirtyOnDefaultBranch) console.log(`WARN: dirty working tree on default branch (${gitInfo.branch})`);
    if (plan.flags.agyRestartRecommended) {
      console.log("HINT: Antigravity runtime changed -> consider npm run sync:agy -- --restart && agy plugin validate --strict ~/.gemini/config/plugins/outline-sidebar");
    } else if (plan.flags.agySyncRecommended) {
      console.log("HINT: Antigravity surface changed -> consider npm run sync:agy && agy plugin validate --strict ~/.gemini/config/plugins/outline-sidebar");
    }
    if (plan.flags.codexSyncRecommended) console.log("HINT: Codex surface changed -> consider npm run sync:codex");
    if (plan.flags.workbuddySyncRecommended) console.log("HINT: WorkBuddy surface changed -> consider npm run sync:workbuddy");
    if (plan.flags.dshPackRecommended) console.log("HINT: DSH surface changed -> consider npm pack --pack-destination ./dist");
    if (plan.flags.e2eRecommended) console.log("HINT: Board/UI or E2E surface changed -> consider npm run verify:e2e");
    for (const d of hostDrift) {
      if (d.kind === "files") {
        const preview = d.driftedFiles.slice(0, 3).join(", ");
        const extra = d.driftedFiles.length > 3 ? ` +${d.driftedFiles.length - 3} more` : "";
        console.log(`DRIFT: ${d.host} v${d.repoVersion} has ${d.driftedFiles.length} unsynced file(s) (${preview}${extra}) -> ${d.syncHint}`);
      } else {
        console.log(`DRIFT: ${d.host} installed v${d.installedVersion} != repo v${d.repoVersion} -> ${d.syncHint}`);
      }
    }
    console.log(`Metrics: totalDurationMs=${totalDurationMs}`);
    console.log(`Summary: ${summaryPath}`);
  }

  if (failed) process.exit(1);
}

const normEntry = (p) => (process.platform === "win32" ? path.resolve(p).toLowerCase() : path.resolve(p));
const isCli = Boolean(process.argv[1] && normEntry(process.argv[1]) === normEntry(fileURLToPath(import.meta.url)));
if (isCli) {
  try {
    main();
  } catch (err) {
    console.error(`verify-loop failed: ${err?.message || err}`);
    process.exit(1);
  }
}
