#!/usr/bin/env node
// Pure zero-dependency Shift Left architecture & syntax linter for outline-sidebar.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { MIRROR_MODULES, renderMirroredBlock } from "./sync-dsh-mirrors.mjs";

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EXCLUDED_TOP_DIRS = new Set(["node_modules", ".git", "tests", "tools", "hooks", "bin", "dist", "out"]);
const SHARED_SIDECAR_ENTRY = ["sidecars/outline_pane/index.html"];
const FS_TOKEN_NAMES = ["2xs", "xs", "sm", "md", "lg"];
const ALLOWED_WEIGHTS = new Set(["400", "500", "600", "700"]);

export function discoverSidecarStyleLayers(rootDir = DEFAULT_ROOT) {
  const dir = path.join(rootDir, "sidecars/outline_pane/styles");
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((ent) => ent.isFile() && ent.name.endsWith(".css"))
    .map((ent) => `sidecars/outline_pane/styles/${ent.name}`)
    .sort();
}

export function discoverSidecarUiModules(rootDir = DEFAULT_ROOT) {
  const dir = path.join(rootDir, "sidecars/outline_pane/ui");
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((ent) => ent.isFile() && (ent.name.endsWith(".js") || ent.name.endsWith(".mjs")))
    .map((ent) => `sidecars/outline_pane/ui/${ent.name}`)
    .sort();
}
const SHARED_ROOT_FILES = ["LICENSE", "NOTICE", "assets/logo.svg"];
const SYNC_SCRIPTS = [
  "agy/sync-agy.mjs",
  "codex/sync-codex.mjs",
  "workbuddy/sync-workbuddy.mjs",
];
const ALLOWED_ZH_LATIN_TOKENS = new Set(["Whiteboard", "Markdown", "Mermaid", "ID", "PR", "v", "B", "F", "PNG", "SVG"]);
const PERSONAL_PATH_RE = /\/Users\/([A-Za-z0-9._-]+)\//g;
const ALLOWED_USERS = new Set(["example", "<user>"]);
const IMPORT_FROM_RE = /\b(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/g;
const DYNAMIC_IMPORT_RE = /\bimport\(\s*["']([^"']+)["']\s*\)/g;
const AGY_PLUGIN_ALLOWLIST = new Set([
  "$schema",
  "name",
  "displayName",
  "version",
  "description",
  "logo",
  "suggestedPrompts",
  "author",
  "homepage",
  "repository",
  "license",
  "keywords",
]);
const SECRET_VALUE_RE = /\b(?:sk-[A-Za-z0-9]{16,}|AIza[0-9A-Za-z_-]{20,}|ghp_[A-Za-z0-9]{20,})\b/;

export const ACTIVE_DIR_HINTS = Object.freeze([
  "lib/",
  "lib/browser/",
  "lib/parsers/",
  "sidecars/outline_pane/ui/",
  "agy/",
  "codex/",
  "workbuddy/",
  "dsh/",
]);

export const LEGACY_GENERIC_FILES = new Set();

const GENERIC_DUMP_BASENAME_RE = /^(?:utils?|helpers?|common|shared|misc|temp|tmp|tools?|lib|base)\.(?:[cm]?js|tsx?)$/i;
const GENERIC_ROLE_BASENAME_RE = /^(?:service|manager|controller|handler)\.(?:[cm]?js|tsx?)$/i;

function normalizeRelPosix(rel) {
  return path.posix.normalize(String(rel || "").replace(/\\/g, "/")).replace(/^(?:\.\/|\/)+/, "");
}

export function checkGenericFilenameRatchet(
  files = [],
  legacySet = LEGACY_GENERIC_FILES,
  hints = ACTIVE_DIR_HINTS,
) {
  const errs = [];
  const hintText = hints.join(", ");
  const normalizedFiles = new Set();
  for (const rawRel of files || []) {
    const rel = normalizeRelPosix(rawRel);
    if (rel && rel !== ".") normalizedFiles.add(rel);
  }
  const normalizedLegacy = new Set();
  for (const rawLegacy of legacySet || []) {
    const rel = normalizeRelPosix(rawLegacy);
    if (rel && rel !== ".") normalizedLegacy.add(rel);
  }

  for (const rel of [...normalizedFiles].sort()) {
    const base = path.posix.basename(rel);
    const depth = rel.split("/").length - 1;
    const isTier1 = GENERIC_DUMP_BASENAME_RE.test(base);
    const isTier2 = !isTier1 && depth <= 1 && GENERIC_ROLE_BASENAME_RE.test(base);
    if (!isTier1 && !isTier2) continue;
    if (normalizedLegacy.has(rel)) continue;
    if (isTier1) {
      errs.push(`${rel}: [generic-filename-ratchet] catch-all generic basename is forbidden; use a domain-prefixed name under (${hintText})`);
    } else {
      errs.push(`${rel}: [generic-filename-ratchet] bare role name at depth ${depth} (<= 1) is forbidden; move under a domain subdir (depth >= 2) or add a domain prefix (${hintText})`);
    }
  }

  for (const rel of [...normalizedLegacy].sort()) {
    if (!normalizedFiles.has(rel)) {
      errs.push(`${rel}: [generic-filename-ratchet] stale LEGACY_GENERIC_FILES entry no longer exists; remove it to tighten the ratchet`);
      continue;
    }
    const base = path.posix.basename(rel);
    const depth = rel.split("/").length - 1;
    const stillFlagged = GENERIC_DUMP_BASENAME_RE.test(base)
      || (depth <= 1 && GENERIC_ROLE_BASENAME_RE.test(base));
    if (!stillFlagged) {
      errs.push(`${rel}: [generic-filename-ratchet] stale LEGACY_GENERIC_FILES entry no longer violates the ratchet; remove it to tighten the ratchet`);
    }
  }
  return errs;
}

export function discoverActiveJsFiles(rootDir = DEFAULT_ROOT) {
  const results = [];
  function walk(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, ent.name);
      const rel = path.relative(rootDir, abs).replace(/\\/g, "/");
      const top = rel.split("/")[0];
      if (ent.isDirectory()) {
        if (top.startsWith(".") && top !== ".antigravity-plugin" && top !== ".codex-plugin" && top !== ".codebuddy-plugin") continue;
        if (EXCLUDED_TOP_DIRS.has(rel.split("/")[0]) || ent.name === "node_modules" || ent.name === ".git") continue;
        walk(abs);
      } else if ((ent.name.endsWith(".js") || ent.name.endsWith(".mjs")) && rel !== "scripts/lint-arch.test.mjs") {
        results.push(rel);
      }
    }
  }
  walk(rootDir);
  return results.sort();
}

export function checkZeroRuntimeDeps(pkg) {
  const deps = Object.keys(pkg?.dependencies || {});
  return deps.length ? [`package.json: [zero-runtime-deps] unexpected runtime dependencies: ${deps.join(", ")}`] : [];
}

export function discoverSharedCoreFiles(rootDir = DEFAULT_ROOT) {
  const libDir = path.join(rootDir, "lib");
  if (!fs.existsSync(libDir)) return [];
  const results = [];
  function walk(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, ent.name);
      const rel = path.relative(rootDir, abs).replace(/\\/g, "/");
      if (ent.isDirectory()) {
        if (ent.name === "node_modules" || ent.name === ".git") continue;
        walk(abs);
      } else if (ent.name.endsWith(".mjs")) {
        results.push(rel);
      }
    }
  }
  walk(libDir);
  return results.sort();
}

export function checkCoreLayerIsolation(rootDir = DEFAULT_ROOT) {
  const errs = [];
  for (const rel of discoverSharedCoreFiles(rootDir)) {
    const abs = path.join(rootDir, rel);
    if (!fs.existsSync(abs)) continue;
    const src = fs.readFileSync(abs, "utf8");
    for (const re of [IMPORT_FROM_RE, DYNAMIC_IMPORT_RE]) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(src))) {
        const spec = m[1];
        if (!spec.startsWith(".")) continue;
        const target = path.relative(rootDir, path.resolve(path.dirname(abs), spec)).replace(/\\/g, "/");
        if (
          target === "index.js" ||
          target === "client.js" ||
          target.startsWith("dsh/") ||
          target.startsWith("agy/") ||
          target.startsWith("scripts/") ||
          target.startsWith("sidecars/") ||
          target.startsWith("codex/") ||
          target.startsWith("workbuddy/")
        ) {
          errs.push(`${rel}: [core-isolation] shared core must not import ${target}`);
        }
      }
    }
  }
  return errs;
}

export function discoverZeroImportBrowserFiles(rootDir = DEFAULT_ROOT) {
  const browserDir = path.join(rootDir, "lib/browser");
  if (!fs.existsSync(browserDir)) return [];
  return fs.readdirSync(browserDir, { withFileTypes: true })
    .filter((ent) => ent.isFile() && ent.name.endsWith(".mjs"))
    .map((ent) => `lib/browser/${ent.name}`)
    .sort();
}

export function checkZeroImportGlobals(rootDir = DEFAULT_ROOT) {
  const errs = [];
  for (const rel of discoverZeroImportBrowserFiles(rootDir)) {
    const src = fs.readFileSync(path.join(rootDir, rel), "utf8");
    if (/^\s*import\s+/m.test(src) || /\bimport\s*\(/.test(src) || /^\s*export\s+[\s\S]*?\bfrom\s+['"]/m.test(src)) {
      const tag = rel === "lib/browser/i18n-core.mjs" ? "i18n-zero-import" : "zero-import-global";
      errs.push(`${rel}: [${tag}] must remain zero-import for HTML global wrapping`);
    }
  }
  return errs;
}

export function checkSyncMapsCompleteness(rootDir = DEFAULT_ROOT) {
  const errs = [];
  const sharedCore = discoverSharedCoreFiles(rootDir);
  const sidecarAssets = [
    ...SHARED_SIDECAR_ENTRY,
    ...discoverSidecarStyleLayers(rootDir),
    ...discoverSidecarUiModules(rootDir),
  ];
  const required = [...sharedCore, ...sidecarAssets, ...SHARED_ROOT_FILES]
    .filter((rel) => fs.existsSync(path.join(rootDir, rel)));

  for (const scriptRel of SYNC_SCRIPTS) {
    const abs = path.join(rootDir, scriptRel);
    if (!fs.existsSync(abs)) continue;
    const src = fs.readFileSync(abs, "utf8");
    const blockMatch = src.match(/const\s+SYNC_MAP\s*=\s*\[([\s\S]*?)\];/);
    if (!blockMatch) {
      errs.push(`${scriptRel}: [sync-map-incomplete] missing SYNC_MAP array`);
      continue;
    }
    const entries = [...blockMatch[1].matchAll(/\[\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]+)['"]\s*\]/g)].map((m) => m[1]);
    const entrySet = new Set(entries);
    for (const srcRel of entries) {
      if (!fs.existsSync(path.join(rootDir, srcRel))) {
        errs.push(`${scriptRel}: [sync-map-missing-src] SYNC_MAP source does not exist: ${srcRel}`);
      }
    }
    for (const reqRel of required) {
      if (!entrySet.has(reqRel)) {
        errs.push(`${scriptRel}: [sync-map-incomplete] SYNC_MAP missing required shared file: ${reqRel}`);
      }
    }
  }
  return errs;
}

export function checkDocsConsistency(rootDir = DEFAULT_ROOT) {
  const errs = [];
  const readPkgVer = (rel) => {
    const abs = path.join(rootDir, rel);
    return fs.existsSync(abs) ? readJson(abs).version || "" : "";
  };
  const versions = {
    agy: readPkgVer(".antigravity-plugin/plugin.json"),
    codex: readPkgVer("codex/.codex-plugin/plugin.json"),
    workbuddy: readPkgVer("workbuddy/.codebuddy-plugin/plugin.json"),
    dsh: readPkgVer("package.json"),
  };

  for (const docRel of ["README.md", "README.en.md", ".antigravity-plugin/README.md"]) {
    const abs = path.join(rootDir, docRel);
    if (!fs.existsSync(abs)) continue;
    const src = fs.readFileSync(abs, "utf8");

    const verChecks = docRel === ".antigravity-plugin/README.md"
      ? [
          [/outline-sidebar-antigravity-v(\d+\.\d+\.\d+)\.zip/g, versions.agy, "agy"],
          [/releases\/tag\/v(\d+\.\d+\.\d+)/g, versions.agy, "release-tag"],
        ]
      : [
          [/outline-sidebar-antigravity-v(\d+\.\d+\.\d+)\.zip/g, versions.agy, "agy"],
          [/outline-sidebar-codex-v(\d+\.\d+\.\d+)\.zip/g, versions.codex, "codex"],
          [/outline-sidebar-workbuddy-v(\d+\.\d+\.\d+)\.zip/g, versions.workbuddy, "workbuddy"],
          [/dsh-plugin-outline-sidebar-(\d+\.\d+\.\d+)\.tgz/g, versions.dsh, "dsh"],
          [/releases\/tag\/v(\d+\.\d+\.\d+)/g, versions.agy, "release-tag"],
        ];
    for (const [re, expected, label] of verChecks) {
      if (!expected) continue;
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(src))) {
        if (m[1] !== expected) {
          errs.push(`${docRel}: [docs-version-drift] ${label} link has v${m[1]}, expected v${expected}`);
        }
      }
    }

    const assetRe = /src="(docs\/[^"]+)"|\]\((docs\/[^)#\s]+)\)/g;
    let am;
    while ((am = assetRe.exec(src))) {
      const assetRel = am[1] || am[2];
      if (!fs.existsSync(path.join(rootDir, assetRel))) {
        errs.push(`${docRel}: [docs-missing-asset] referenced file does not exist: ${assetRel}`);
      }
    }

    const anchorIds = new Set([...src.matchAll(/<a\s+id="([^"]+)"/g)].map((m) => m[1]));
    const openRefRe = /\(#(open-[a-z0-9-]+)\)/g;
    let rm;
    while ((rm = openRefRe.exec(src))) {
      if (!anchorIds.has(rm[1])) {
        errs.push(`${docRel}: [docs-broken-anchor] broken internal anchor #${rm[1]}`);
      }
    }
  }
  return errs;
}

export function checkSidecarNoExternalUrls(rootDir = DEFAULT_ROOT) {
  const errs = [];
  const staticAssets = [
    ...SHARED_SIDECAR_ENTRY,
    ...discoverSidecarStyleLayers(rootDir),
    ...discoverSidecarUiModules(rootDir),
  ];
  for (const rel of staticAssets) {
    const abs = path.join(rootDir, rel);
    if (!fs.existsSync(abs)) continue;
    const lines = fs.readFileSync(abs, "utf8").split("\n");
    for (let i = 0; i < lines.length; i += 1) {
      const m = lines[i].match(/https?:\/\/[^\s"'`)>]+/);
      if (m) errs.push(`${rel}:${i + 1}: [sidecar-no-external-url] found URL ${m[0]}`);
    }
  }
  const mainAbs = path.join(rootDir, "sidecars/outline_pane/main.mjs");
  if (fs.existsSync(mainAbs)) {
    const lines = fs.readFileSync(mainAbs, "utf8").split("\n");
    for (let i = 0; i < lines.length; i += 1) {
      const matches = lines[i].matchAll(/https?:\/\/([^\s"'`/:)>]+)/g);
      for (const m of matches) {
        if (m[1] !== "127.0.0.1" && m[1] !== "localhost") {
          errs.push(`sidecars/outline_pane/main.mjs:${i + 1}: [sidecar-no-external-url] non-loopback URL host ${m[1]}`);
        }
      }
    }
  }
  return errs;
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function matchVersion(filePath, re) {
  if (!fs.existsSync(filePath)) return "";
  const m = fs.readFileSync(filePath, "utf8").match(re);
  return m ? m[1] : "";
}

export function checkFourPlatformVersionSync(rootDir = DEFAULT_ROOT) {
  const errs = [];
  const checkGroup = (label, entries) => {
    const valid = entries.filter(([, v]) => Boolean(v));
    for (const [name, v] of entries) {
      if (!v) errs.push(`[version-sync:${label}] missing version in ${name}`);
    }
    const unique = new Set(valid.map(([, v]) => v));
    if (unique.size > 1) {
      const detail = valid.map(([n, v]) => `${n}=${v}`).join(", ");
      errs.push(`[version-sync:${label}] drifted versions: ${detail}`);
    }
  };

  const pkgVer = fs.existsSync(path.join(rootDir, "package.json")) ? readJson(path.join(rootDir, "package.json")).version : "";
  checkGroup("dsh", [
    ["package.json", pkgVer],
    ["dsh/dsh-client.js", matchVersion(path.join(rootDir, "dsh/dsh-client.js"), /\bCLIENT_BUILD\s*=\s*['"]([^'"]+)['"]/)],
  ]);

  const agyVer = fs.existsSync(path.join(rootDir, ".antigravity-plugin/plugin.json"))
    ? readJson(path.join(rootDir, ".antigravity-plugin/plugin.json")).version
    : "";
  checkGroup("agy", [
    [".antigravity-plugin/plugin.json", agyVer],
    ["agy/mcp-server.mjs", matchVersion(path.join(rootDir, "agy/mcp-server.mjs"), /\bversion\s*:\s*['"]([0-9]+\.[0-9]+\.[0-9]+)['"]/)],
    ["sidecars/outline_pane/main.mjs", matchVersion(path.join(rootDir, "sidecars/outline_pane/main.mjs"), /\bVERSION\s*=\s*['"]([^'"]+)['"]/)],
    ["sidecars/outline_pane/ui/outline-pane-controller.js", matchVersion(path.join(rootDir, "sidecars/outline_pane/ui/outline-pane-controller.js"), /\bCLIENT_BUILD\s*=\s*['"]([^'"]+)['"]/)],
  ]);

  const codexVer = fs.existsSync(path.join(rootDir, "codex/.codex-plugin/plugin.json"))
    ? readJson(path.join(rootDir, "codex/.codex-plugin/plugin.json")).version
    : "";
  checkGroup("codex", [
    ["codex/.codex-plugin/plugin.json", codexVer],
    ["codex/mcp-server.mjs", matchVersion(path.join(rootDir, "codex/mcp-server.mjs"), /\bVERSION\s*=\s*['"]([^'"]+)['"]/)],
    ["codex/mcp-app-shim.js", matchVersion(path.join(rootDir, "codex/mcp-app-shim.js"), /appInfo\s*:\s*\{[^}]*version\s*:\s*['"]([^'"]+)['"]/)],
  ]);

  const wbVer = fs.existsSync(path.join(rootDir, "workbuddy/.codebuddy-plugin/plugin.json"))
    ? readJson(path.join(rootDir, "workbuddy/.codebuddy-plugin/plugin.json")).version
    : "";
  const wbSyncPath = path.join(rootDir, "workbuddy/sync-workbuddy.mjs");
  const wbEntries = [
    ["workbuddy/.codebuddy-plugin/plugin.json", wbVer],
    ["workbuddy/mcp-server.mjs", matchVersion(path.join(rootDir, "workbuddy/mcp-server.mjs"), /\bVERSION\s*=\s*['"]([^'"]+)['"]/)],
    ["workbuddy/mcp-app-shim.js", matchVersion(path.join(rootDir, "workbuddy/mcp-app-shim.js"), /appInfo\s*:\s*\{[^}]*version\s*:\s*['"]([^'"]+)['"]/)],
  ];
  const wbSyncLiteralVer = matchVersion(wbSyncPath, /category\s*:\s*['"]Productivity['"][\s\S]{0,60}\bversion\s*:\s*['"]([0-9]+\.[0-9]+\.[0-9]+)['"]/);
  if (wbSyncLiteralVer) {
    wbEntries.push(["workbuddy/sync-workbuddy.mjs", wbSyncLiteralVer]);
  }
  checkGroup("workbuddy", wbEntries);
  return errs;
}

export function checkNoPersonalPaths(rootDir = DEFAULT_ROOT, files = discoverActiveJsFiles(rootDir)) {
  const errs = [];
  for (const rel of files) {
    const abs = path.join(rootDir, rel);
    if (!fs.existsSync(abs)) continue;
    const lines = fs.readFileSync(abs, "utf8").split("\n");
    for (let i = 0; i < lines.length; i += 1) {
      PERSONAL_PATH_RE.lastIndex = 0;
      let m;
      while ((m = PERSONAL_PATH_RE.exec(lines[i]))) {
        if (!ALLOWED_USERS.has(m[1])) {
          errs.push(`${rel}:${i + 1}: [no-personal-path] hardcoded user path /Users/${m[1]}/`);
        }
      }
    }
  }
  return errs;
}

function extractBalancedArgs(source, openParenIdx) {
  let depth = 1;
  let inStr = null;
  for (let i = openParenIdx + 1; i < source.length && depth > 0; i += 1) {
    const ch = source[i];
    if (inStr) {
      if (ch === "\\" && i + 1 < source.length) i += 1;
      else if (ch === inStr) inStr = null;
    } else if (ch === '"' || ch === "'" || ch === "`") {
      inStr = ch;
    } else if (ch === "(") {
      depth += 1;
    } else if (ch === ")") {
      depth -= 1;
      if (depth === 0) return source.slice(openParenIdx + 1, i);
    }
  }
  return source.slice(openParenIdx + 1);
}

export function checkSubprocessSafety(rootDir = DEFAULT_ROOT, files = discoverActiveJsFiles(rootDir)) {
  const errs = [];
  for (const rel of files) {
    if (!/^(lib|agy|dsh|scripts|codex|workbuddy)\//.test(rel) || rel === "scripts/lint-arch.mjs") continue;
    const abs = path.join(rootDir, rel);
    if (!fs.existsSync(abs)) continue;
    const src = fs.readFileSync(abs, "utf8");
    const shellMatch = src.match(/\bshell\s*:\s*true\b/);
    if (shellMatch) {
      errs.push(`${rel}: [subprocess-safety] shell option must not be enabled`);
    }
    const rawExecImport = src.match(/import\s*\{([^}]*)\}\s*from\s*['"](?:node:)?child_process['"]/g) || [];
    for (const clause of rawExecImport) {
      const inner = clause.match(/\{([^}]*)\}/)?.[1] || "";
      const names = inner.split(",").map((s) => s.trim().split(/\s+as\s+/)[0].trim());
      if (names.some((n) => n === "exec" || n === "execSync")) {
        errs.push(`${rel}: [subprocess-safety] avoid raw shell exec/execSync; use execFile/spawn instead`);
      }
    }
    const winCmdRe = /\b(?:execFile|execFileSync|spawn|spawnSync)\(\s*['"]cmd(?:\.exe)?['"]/g;
    let m;
    while ((m = winCmdRe.exec(src))) {
      const openParenIdx = m.index + m[0].indexOf("(");
      const callArgs = extractBalancedArgs(src, openParenIdx);
      if (!/\bwindowsHide\s*:\s*true\b/.test(callArgs)) {
        errs.push(`${rel}: [subprocess-safety] Windows cmd spawn/execFile must set windowsHide: true`);
      }
    }
    if (!/\.test\.mjs$/.test(rel) && rel !== "scripts/verify-all.mjs") {
      if (/\.stdin(?:\?\.|\.)(?:end|write)\s*\(/.test(src) && !/\.stdin(?:\?\.|\.)on(?:\?\.)?\(\s*['"]error['"]/.test(src)) {
        errs.push(`${rel}: [subprocess-stdin-guard] files calling .stdin.end/.write must register a .stdin.on('error', ...) handler`);
      }
    }
  }
  return errs;
}

export function checkDirectiveComments(rootDir = DEFAULT_ROOT, files = discoverActiveJsFiles(rootDir)) {
  const errs = [];
  for (const rel of files) {
    if (rel === "scripts/lint-arch.mjs" || /\.test\.mjs$/.test(rel)) continue;
    const abs = path.join(rootDir, rel);
    if (!fs.existsSync(abs)) continue;
    const lines = fs.readFileSync(abs, "utf8").split("\n");
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      const commentIdx = (() => {
        const sl = line.indexOf("//");
        const bk = line.indexOf("/*");
        if (sl === -1) return bk;
        if (bk === -1) return sl;
        return Math.min(sl, bk);
      })();
      if (commentIdx === -1) continue;
      const comment = line.slice(commentIdx).replace(/\*\/\s*$/, "").trim();
      if (/@ts-ignore\b/.test(comment)) {
        errs.push(`${rel}:${i + 1}: [no-unreasoned-suppress] @ts-ignore is banned; fix the type or use @ts-expect-error -- <reason>`);
        continue;
      }
      const dm = comment.match(/(?:eslint-disable(?:-next-line|-line)?|@ts-expect-error)\b(.*)$/);
      if (dm) {
        const tail = dm[1] || "";
        if (!/--\s*\S+/.test(tail)) {
          errs.push(`${rel}:${i + 1}: [no-unreasoned-suppress] lint/type suppression requires "-- <reason>" on the same line`);
        }
      }
    }
  }
  return errs;
}

export function checkPluginManifests(rootDir = DEFAULT_ROOT) {
  const errs = [];
  const agyManifestPath = path.join(rootDir, ".antigravity-plugin/plugin.json");
  if (fs.existsSync(agyManifestPath)) {
    const manifest = readJson(agyManifestPath);
    for (const key of Object.keys(manifest)) {
      if (!AGY_PLUGIN_ALLOWLIST.has(key)) {
        errs.push(`.antigravity-plugin/plugin.json: [manifest-schema] unknown top-level field "${key}"`);
      }
    }
  }
  const mcpPath = path.join(rootDir, "mcp_config.json");
  if (fs.existsSync(mcpPath)) {
    const mcp = readJson(mcpPath);
    for (const [srvName, srv] of Object.entries(mcp?.mcpServers || {})) {
      for (const arg of srv?.args || []) {
        const s = String(arg);
        if (/\/Users\//.test(s)) {
          errs.push(`mcp_config.json: [manifest-path] server "${srvName}" arg contains personal path: ${s}`);
        }
        if (/(?:scripts|agy)\//.test(s) && !s.includes("${PLUGIN_ROOT}")) {
          errs.push(`mcp_config.json: [manifest-path] server "${srvName}" script arg must use \${PLUGIN_ROOT}: ${s}`);
        }
      }
      for (const [envKey, envVal] of Object.entries(srv?.env || {})) {
        if (SECRET_VALUE_RE.test(String(envVal))) {
          errs.push(`mcp_config.json: [manifest-secret] server "${srvName}" env "${envKey}" contains hardcoded secret`);
        }
      }
    }
  }
  const hooksPath = path.join(rootDir, "hooks.json");
  if (fs.existsSync(hooksPath)) {
    const hooks = readJson(hooksPath);
    const walkHooks = (node, trail) => {
      if (Array.isArray(node)) {
        node.forEach((item, idx) => walkHooks(item, `${trail}[${idx}]`));
        return;
      }
      if (!node || typeof node !== "object") return;
      if (node.type === "command") {
        const cmd = String(node.command || "");
        if (/\/Users\//.test(cmd) || /(?:^|\s)\/(?!\/)/.test(cmd)) {
          errs.push(`hooks.json: [manifest-hook] ${trail} command must use relative paths: ${cmd}`);
        }
        if (typeof node.timeout !== "number" || node.timeout <= 0) {
          errs.push(`hooks.json: [manifest-hook] ${trail} command hook must set positive numeric timeout`);
        }
      }
      for (const [k, v] of Object.entries(node)) walkHooks(v, trail ? `${trail}.${k}` : k);
    };
    walkHooks(hooks, "");
  }
  for (const docRel of ["rules/outline-sync.md", "skills/outline/SKILL.md", "skills/whiteboard/SKILL.md"]) {
    const abs = path.join(rootDir, docRel);
    if (!fs.existsSync(abs)) continue;
    const src = fs.readFileSync(abs, "utf8");
    if (src.includes("sidecar://outline-sidebar/outline_pane/board")) {
      errs.push(`${docRel}: [sidecar-link-contract] disallowed legacy /board link; use sidecar://outline-sidebar/outline_pane/?view=global`);
    }
  }
  return errs;
}

export function checkWindowsPathSafety(rootDir = DEFAULT_ROOT, files = discoverActiveJsFiles(rootDir)) {
  const errs = [];
  for (const rel of files) {
    if (rel === "scripts/lint-arch.mjs") continue;
    const abs = path.join(rootDir, rel);
    if (!fs.existsSync(abs)) continue;
    const src = fs.readFileSync(abs, "utf8");
    if (/\bimport\(\s*path\.(?:join|resolve)\(/.test(src)) {
      errs.push(`${rel}: [windows-esm] raw import(path.join/resolve(...)) breaks on Windows; wrap with pathToFileURL(...).href`);
    }
  }
  const gitattrPath = path.join(rootDir, ".gitattributes");
  const hasGit = fs.existsSync(path.join(rootDir, ".git"));
  if (fs.existsSync(gitattrPath)) {
    const content = fs.readFileSync(gitattrPath, "utf8");
    if (!content.includes("eol=lf")) {
      errs.push(".gitattributes: [windows-eol] must include eol=lf rules");
    }
  } else if (hasGit) {
    errs.push(".gitattributes: [windows-eol] missing .gitattributes with eol=lf rules");
  }
  return errs;
}

function checkI18nPairPurity(errs, label, zhObj, enObj) {
  if (!zhObj || typeof zhObj !== "object" || !enObj || typeof enObj !== "object") {
    errs.push(`${label}: [i18n-purity] missing zh or en dictionary`);
    return;
  }
  const zhKeys = Object.keys(zhObj).sort();
  const enKeys = Object.keys(enObj).sort();
  const zhSet = new Set(zhKeys);
  const enSet = new Set(enKeys);
  for (const k of zhKeys) {
    if (!enSet.has(k)) errs.push(`${label}: [i18n-keys] key "${k}" missing in en`);
  }
  for (const k of enKeys) {
    if (!zhSet.has(k)) errs.push(`${label}: [i18n-keys] key "${k}" missing in zh`);
  }
  for (const k of zhKeys) {
    const zv = zhObj[k];
    if (typeof zv !== "string") {
      errs.push(`${label}.zh.${k}: [i18n-purity] value must be string`);
      continue;
    }
    if (k !== "" && zv.length === 0) {
      errs.push(`${label}.zh.${k}: [i18n-purity] empty string`);
    }
    if (/[\u200B\uFEFF]/.test(zv)) {
      errs.push(`${label}.zh.${k}: [i18n-purity] contains zero-width space or BOM`);
    }
    const stripped = zv.replace(/\{[a-zA-Z0-9_]+\}/g, "");
    const latinTokens = stripped.match(/[A-Za-z]+/g) || [];
    for (const tok of latinTokens) {
      if (!ALLOWED_ZH_LATIN_TOKENS.has(tok)) {
        errs.push(`${label}.zh.${k}: [i18n-zh-leak] unexpected English UI token "${tok}" in "${zv}"`);
      }
    }
  }
  for (const k of enKeys) {
    const ev = enObj[k];
    if (typeof ev !== "string") {
      errs.push(`${label}.en.${k}: [i18n-purity] value must be string`);
      continue;
    }
    if (k !== "" && ev.length === 0) {
      errs.push(`${label}.en.${k}: [i18n-purity] empty string`);
    }
    if (/[\u200B\uFEFF]/.test(ev)) {
      errs.push(`${label}.en.${k}: [i18n-purity] contains zero-width space or BOM`);
    }
    if (/[\u3400-\u9fff]/.test(ev)) {
      errs.push(`${label}.en.${k}: [i18n-en-leak] unexpected CJK text in "${ev}"`);
    }
  }
}

function extractFunctionBody(source, headerRe) {
  const m = headerRe.exec(source);
  if (!m) return null;
  const openBraceIdx = source.indexOf("{", m.index);
  if (openBraceIdx === -1) return null;
  let depth = 1;
  let inStr = null;
  for (let i = openBraceIdx + 1; i < source.length && depth > 0; i += 1) {
    const ch = source[i];
    if (inStr) {
      if (ch === "\\" && i + 1 < source.length) i += 1;
      else if (ch === inStr) inStr = null;
    } else if (ch === '"' || ch === "'" || ch === "`") {
      inStr = ch;
    } else if (ch === "{") {
      depth += 1;
    } else if (ch === "}") {
      depth -= 1;
      if (depth === 0) return source.slice(openBraceIdx + 1, i);
    }
  }
  return null;
}

export function checkI18nArchitecture(rootDir = DEFAULT_ROOT) {
  const errs = [];
  const coreAbs = path.join(rootDir, "lib/browser/i18n-core.mjs");
  let exported = null;
  if (fs.existsSync(coreAbs)) {
    const src = fs.readFileSync(coreAbs, "utf8");
    try {
      const stripped = src
        .replace(/^\s*import\s+[^;\n]+;?\s*$/gm, "")
        .replace(/^export\s+(?=(?:const|let|var|function)\b)/gm, "");
      const script = `${stripped}\n;({ UI_MESSAGES, PHASE_LABELS, STEP_LABELS, BRANCH_ROLE_LABELS, STATUS_LABELS, STATUS_GROUP_LABELS, createI18n: typeof createI18n === 'function' ? createI18n : null });`;
      exported = vm.runInNewContext(script, {}, { filename: "lib/browser/i18n-core.mjs" });
    } catch (e) {
      errs.push(`lib/browser/i18n-core.mjs: [i18n-eval] failed to evaluate: ${e.message}`);
    }
    if (exported) {
      for (const [name, tbl] of [
        ["UI_MESSAGES", exported.UI_MESSAGES],
        ["PHASE_LABELS", exported.PHASE_LABELS],
        ["STEP_LABELS", exported.STEP_LABELS],
        ["BRANCH_ROLE_LABELS", exported.BRANCH_ROLE_LABELS],
        ["STATUS_LABELS", exported.STATUS_LABELS],
        ["STATUS_GROUP_LABELS", exported.STATUS_GROUP_LABELS],
      ]) {
        checkI18nPairPurity(errs, `lib/browser/i18n-core.mjs:${name}`, tbl && tbl.zh, tbl && tbl.en);
      }
      const locZhPath = path.join(rootDir, "locale/zh.json");
      const locEnPath = path.join(rootDir, "locale/en.json");
      const hasLocZh = fs.existsSync(locZhPath);
      const hasLocEn = fs.existsSync(locEnPath);
      if (hasLocZh !== hasLocEn) {
        errs.push("locale/*.json: [i18n-locale-missing] both locale/zh.json and locale/en.json must exist");
      } else if (hasLocZh && hasLocEn) {
        try {
          const locZh = readJson(locZhPath);
          const locEn = readJson(locEnPath);
          if (!locZh || typeof locZh !== "object" || Array.isArray(locZh) || !locEn || typeof locEn !== "object" || Array.isArray(locEn)) {
            errs.push("locale/*.json: [i18n-locale-parse] locale/zh.json and locale/en.json must be plain JSON objects");
          } else {
            checkI18nPairPurity(errs, "locale", locZh, locEn);
            const ssotZh = (exported.UI_MESSAGES && exported.UI_MESSAGES.zh) || {};
            const ssotEn = (exported.UI_MESSAGES && exported.UI_MESSAGES.en) || {};
            for (const k of new Set([...Object.keys(ssotZh), ...Object.keys(locZh)])) {
              if (locZh[k] !== ssotZh[k]) {
                errs.push(`locale/zh.json:${k}: [i18n-locale-drift] differs from lib/browser/i18n-core.mjs UI_MESSAGES.zh`);
              }
            }
            for (const k of new Set([...Object.keys(ssotEn), ...Object.keys(locEn)])) {
              if (locEn[k] !== ssotEn[k]) {
                errs.push(`locale/en.json:${k}: [i18n-locale-drift] differs from lib/browser/i18n-core.mjs UI_MESSAGES.en`);
              }
            }
          }
        } catch (e) {
          errs.push(`locale/*.json: [i18n-locale-parse] ${e.message}`);
        }
      }
    }
  }

  for (const rel of [
    "sidecars/outline_pane/ui/outline-pane-controller.js",
    "sidecars/outline_pane/ui/outline-tree-renderer.js",
    "sidecars/outline_pane/ui/attention-ruler.js",
    "sidecars/outline_pane/ui/thought-board-canvas.js",
    "sidecars/outline_pane/ui/thought-board-hud.js",
    "sidecars/outline_pane/ui/thought-board-renderer.js",
    "sidecars/outline_pane/ui/host-bridge.js",
    "sidecars/outline_pane/ui/global-view-bar.js",
  ]) {
    const abs = path.join(rootDir, rel);
    if (!fs.existsSync(abs)) continue;
    const src = fs.readFileSync(abs, "utf8");
    if (/\bconst\s+I18N\s*=/.test(src)) {
      errs.push(`${rel}: [i18n-ssot] must consume window.__OUTLINE_I18N__ instead of declaring const I18N`);
    }
    if (/\b(?:PHASE_LABEL_ZH|STEP_LABEL_ZH)\b/.test(src)) {
      errs.push(`${rel}: [i18n-ssot] must consume window.__OUTLINE_I18N__ domain maps instead of duplicating PHASE/STEP_LABEL_ZH`);
    }
  }

  if (exported && exported.UI_MESSAGES && exported.UI_MESSAGES.zh && typeof exported.createI18n === "function") {
    const uiKeys = new Set(Object.keys(exported.UI_MESSAGES.zh));
    const coreKeys = new Set(Object.keys(exported.createI18n("zh")));

    const appRel = "sidecars/outline_pane/ui/outline-pane-controller.js";
    const appAbs = path.join(rootDir, appRel);
    if (fs.existsSync(appAbs)) {
      const appSrc = fs.readFileSync(appAbs, "utf8");
      const buildBlock = extractFunctionBody(appSrc, /\bfunction\s+buildAppI18n\s*\([^)]*\)\s*\{/);
      if (buildBlock) {
        for (const m of buildBlock.matchAll(/\bcore\.([a-zA-Z0-9_]+)\b/g)) {
          if (!coreKeys.has(m[1])) {
            errs.push(`${appRel}: [i18n-ref] unknown core.${m[1]} in buildAppI18n`);
          }
        }
        const appAliases = new Set([...buildBlock.matchAll(/^\s+([a-zA-Z0-9_]+)\s*:/gm)].map((m) => m[1]));
        const validAppKeys = new Set([...coreKeys, ...appAliases]);
        for (const checkRel of [
          appRel,
          "sidecars/outline_pane/ui/outline-tree-renderer.js",
          "sidecars/outline_pane/ui/attention-ruler.js",
          "sidecars/outline_pane/ui/host-bridge.js",
          "sidecars/outline_pane/ui/global-view-bar.js",
        ]) {
          const checkAbs = path.join(rootDir, checkRel);
          if (!fs.existsSync(checkAbs)) continue;
          const checkSrc = fs.readFileSync(checkAbs, "utf8");
          const reported = new Set();
          for (const re of [/\bi18n\.([a-zA-Z0-9_]+)\b/g, /\bt\(\)\.([a-zA-Z0-9_]+)\b/g]) {
            for (const m of checkSrc.matchAll(re)) {
              if (!validAppKeys.has(m[1]) && !reported.has(m[1])) {
                reported.add(m[1]);
                errs.push(`${checkRel}: [i18n-ref] unknown i18n key "${m[1]}"`);
              }
            }
          }
        }
      }
    }

    const boardRel = "sidecars/outline_pane/ui/thought-board-canvas.js";
    const boardAbs = path.join(rootDir, boardRel);
    if (fs.existsSync(boardAbs)) {
      const boardSrc = fs.readFileSync(boardAbs, "utf8");
      const labelsBlock = extractFunctionBody(boardSrc, /\bfunction\s+labels\s*\(\s*\)\s*\{/);
      if (labelsBlock) {
        const bReported = new Set();
        for (const m of labelsBlock.matchAll(/\bd\.([a-zA-Z0-9_]+)\b/g)) {
          if (!coreKeys.has(m[1]) && !bReported.has(m[1])) {
            bReported.add(m[1]);
            errs.push(`${boardRel}: [i18n-ref] unknown d.${m[1]} in labels()`);
          }
        }
      }
    }

    const clientAbs = path.join(rootDir, "dsh/dsh-client.js");
    if (fs.existsSync(clientAbs)) {
      const clientSrc = fs.readFileSync(clientAbs, "utf8");
      const copyBlock = extractFunctionBody(clientSrc, /\bfunction\s+buildCopy\s*\([^)]*\)\s*\{/);
      if (copyBlock) {
        for (const m of copyBlock.matchAll(/\bd\.([a-zA-Z0-9_]+)\b/g)) {
          if (!uiKeys.has(m[1])) {
            errs.push(`dsh/dsh-client.js: [i18n-ref] unknown d.${m[1]} in buildCopy`);
          }
        }
        const copyAliases = new Set([...copyBlock.matchAll(/^\s+([a-zA-Z0-9_]+)\s*:/gm)].map((m) => m[1]));
        const validCopyKeys = new Set([...uiKeys, ...copyAliases]);
        const cReported = new Set();
        for (const m of clientSrc.matchAll(/\bi18n\.([a-zA-Z0-9_]+)\b/g)) {
          if (!validCopyKeys.has(m[1]) && !cReported.has(m[1])) {
            cReported.add(m[1]);
            errs.push(`dsh/dsh-client.js: [i18n-ref] unknown i18n key "${m[1]}"`);
          }
        }
      }
    }
  }
  return errs;
}

export function checkPanelAssemblerManifest(rootDir = DEFAULT_ROOT) {
  const errs = [];
  const asmAbs = path.join(rootDir, "lib/panel-assembler.mjs");
  if (!fs.existsSync(asmAbs)) return errs;
  const src = fs.readFileSync(asmAbs, "utf8");
  const checkList = (constName, actualFiles) => {
    const m = src.match(new RegExp(`export\\s+const\\s+${constName}\\s*=\\s*\\[([\\s\\S]*?)\\];`));
    if (!m) {
      errs.push(`lib/panel-assembler.mjs: [assembler-manifest] missing ${constName}`);
      return;
    }
    const listed = [...m[1].matchAll(/['"]([^'"]+)['"]/g)].map((x) => x[1]);
    const listedSet = new Set(listed);
    const actualSet = new Set(actualFiles);
    for (const rel of listed) {
      if (!fs.existsSync(path.join(rootDir, rel))) {
        errs.push(`lib/panel-assembler.mjs: [assembler-manifest] ${constName} references missing file: ${rel}`);
      } else if (!actualSet.has(rel)) {
        errs.push(`lib/panel-assembler.mjs: [assembler-manifest] ${constName} has unexpected entry: ${rel}`);
      }
    }
    for (const rel of actualFiles) {
      if (!listedSet.has(rel)) {
        errs.push(`lib/panel-assembler.mjs: [assembler-manifest] ${constName} missing file: ${rel}`);
      }
    }
  };
  checkList("PANEL_STYLE_LAYERS", discoverSidecarStyleLayers(rootDir));
  checkList("PANEL_UI_MODULES", discoverSidecarUiModules(rootDir));
  const browserFiles = discoverZeroImportBrowserFiles(rootDir);
  if (browserFiles.length > 0) {
    const coreMatch = src.match(/export\s+const\s+PANEL_CORE_ASSETS\s*=\s*\[([\s\S]*?)\];/);
    if (!coreMatch) {
      errs.push("lib/panel-assembler.mjs: [assembler-manifest] missing PANEL_CORE_ASSETS");
    } else {
      const listed = new Set([...coreMatch[1].matchAll(/['"]([^'"]+)['"]/g)].map((x) => x[1]));
      for (const rel of browserFiles) {
        if (!listed.has(rel)) {
          errs.push(`lib/panel-assembler.mjs: [assembler-manifest] PANEL_CORE_ASSETS missing browser module: ${rel}`);
        }
      }
    }
  }
  const dshClientAbs = path.join(rootDir, "dsh/dsh-client.js");
  if (fs.existsSync(dshClientAbs)) {
    const dshSrc = fs.readFileSync(dshClientAbs, "utf8").replace(/\r\n/g, "\n");
    for (const name of MIRROR_MODULES) {
      const modRel = `lib/browser/${name}.mjs`;
      const modAbs = path.join(rootDir, modRel);
      if (!fs.existsSync(modAbs)) continue;
      const expectedMirror = renderMirroredBlock(fs.readFileSync(modAbs, "utf8"));
      if (!dshSrc.includes(expectedMirror)) {
        errs.push(`dsh/dsh-client.js: [dsh-${name}-mirror] must mirror ${modRel} verbatim with 4-space indent`);
      }
    }
  }
  return errs;
}

const TITLE_SELECTOR_RE = /(?:\.(?:board-block-title|board-block-ws|board-block-goal-text|board-card-title|board-out-text|board-insp-title|board-switcher-title|board-ov-goal-text|board-sw-inline-goal|board-rail-tip-title|board-rail-tip-ws|board-rail-tip-goal|board-scrub-title|board-crumb-seg|node-title|session-title|artifact-title|ab-title|status-picker-title|dsh-ol-board-btitle|dsh-ol-board-bws|dsh-ol-board-bgoal-txt|dsh-ol-board-ctitle|dsh-ol-board-otext|dsh-ol-board-ititle|dsh-ol-board-swtitle|dsh-ol-board-ovgoal-txt|dsh-ol-board-igoal|dsh-ol-board-rtiptitle|dsh-ol-board-rtipws|dsh-ol-board-rtipgoal|dsh-ol-board-scrubtitle|dsh-ol-board-cseg|dsh-ol-ntitle|dsh-ol-title|dsh-ol-ab-title|dsh-ol-sttitle)(?![a-zA-Z0-9_-])|\.(?:ol-sessions|dsh-ol-sessions)\s+span(?![a-zA-Z0-9_-]))/;

function scanNoTitleTruncation(errs, label, cssText) {
  const clean = String(cssText || "").replace(/\/\*[\s\S]*?\*\//g, "");
  // Match leaf rule blocks (selector { declarations }) inside or outside @media/@container
  const stack = [];
  let tokenStart = 0;
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (ch === "{") {
      const sel = clean.slice(tokenStart, i).trim();
      stack.push({ sel, bodyStart: i + 1, hasChildBlock: false });
      if (stack.length >= 2) stack[stack.length - 2].hasChildBlock = true;
      tokenStart = i + 1;
    } else if (ch === "}" && stack.length > 0) {
      const frame = stack.pop();
      if (!frame.hasChildBlock && !frame.sel.startsWith("@") && TITLE_SELECTOR_RE.test(frame.sel)) {
        const decls = clean.slice(frame.bodyStart, i);
        if (/text-overflow\s*:\s*ellipsis/i.test(decls)) {
          errs.push(`${label}: [ui-no-title-truncation] "${frame.sel.replace(/\s+/g, " ")}" must not use text-overflow: ellipsis`);
        }
        if (/white-space\s*:\s*nowrap/i.test(decls)) {
          errs.push(`${label}: [ui-no-title-truncation] "${frame.sel.replace(/\s+/g, " ")}" must not use white-space: nowrap`);
        }
        if (/-webkit-line-clamp\s*:/i.test(decls)) {
          errs.push(`${label}: [ui-no-title-truncation] "${frame.sel.replace(/\s+/g, " ")}" must not use -webkit-line-clamp`);
        }
      }
      tokenStart = i + 1;
    } else if (ch === ";" && stack.length === 0) {
      tokenStart = i + 1;
    }
  }
}

function scanCssTypographyBlock(errs, label, cssText) {
  const lines = String(cssText || "").split("\n");
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.includes("font-size:") && !line.includes("clamp(")) {
      const m = line.match(/font-size:\s*([0-9.]+)px/);
      if (m) {
        const val = Number(m[1]);
        if (val < 10 || !Number.isInteger(val)) {
          errs.push(`${label}:${i + 1}: [ui-typo-size] disallowed static font-size ${m[1]}px (use integer tokens >=10px)`);
        }
      }
    }
    const wm = line.match(/font-weight:\s*(\d+)/);
    if (wm && !ALLOWED_WEIGHTS.has(wm[1])) {
      errs.push(`${label}:${i + 1}: [ui-typo-weight] disallowed intermediate font-weight ${wm[1]} (use 400/500/600/700)`);
    }
    if (line.includes("word-break: break-word")) {
      errs.push(`${label}:${i + 1}: [ui-typo-wrap] deprecated word-break: break-word (use overflow-wrap: break-word)`);
    }
  }
  scanNoTitleTruncation(errs, label, cssText);
}

export function checkUiTypographyDiscipline(rootDir = DEFAULT_ROOT) {
  const errs = [];
  const styleLayers = discoverSidecarStyleLayers(rootDir);
  let combinedSidecarCss = "";
  const sidecarFsTokens = {};

  for (const rel of styleLayers) {
    const css = fs.readFileSync(path.join(rootDir, rel), "utf8");
    combinedSidecarCss += `\n${css}`;
    scanCssTypographyBlock(errs, rel, css);
    if (rel.endsWith("/01-design-tokens.css")) {
      for (const name of FS_TOKEN_NAMES) {
        const m = css.match(new RegExp(`--fs-${name}:\\s*([0-9.]+px)`));
        if (m) sidecarFsTokens[name] = m[1];
      }
    }
  }

  if (styleLayers.length > 0) {
    if (!combinedSidecarCss.includes("text-autospace: normal")) {
      errs.push("sidecars/outline_pane/styles/*.css: [ui-typo-autospace] missing text-autospace: normal");
    }
    if (!combinedSidecarCss.includes("font-variant-numeric: tabular-nums")) {
      errs.push("sidecars/outline_pane/styles/*.css: [ui-typo-tnum] missing font-variant-numeric: tabular-nums");
    }
  }

  const dshAbs = path.join(rootDir, "dsh/dsh-client.js");
  if (fs.existsSync(dshAbs)) {
    const dshSrc = fs.readFileSync(dshAbs, "utf8");
    const m = dshSrc.match(/const\s+STYLE_CSS\s*=\s*`([\s\S]*?)`;/);
    if (m) {
      const dshCss = m[1];
      scanCssTypographyBlock(errs, "dsh/dsh-client.js:STYLE_CSS", dshCss);
      if (!dshCss.includes("text-autospace: normal")) {
        errs.push("dsh/dsh-client.js:STYLE_CSS: [ui-typo-autospace] missing text-autospace: normal");
      }
      if (!dshCss.includes("font-variant-numeric: tabular-nums")) {
        errs.push("dsh/dsh-client.js:STYLE_CSS: [ui-typo-tnum] missing font-variant-numeric: tabular-nums");
      }
      const definedVars = new Set([...dshCss.matchAll(/(--dsh-ol-[a-z0-9-]+)\s*:/g)].map((x) => x[1]));
      const usedVars = new Set([...dshCss.matchAll(/var\((--dsh-ol-[a-z0-9-]+)/g)].map((x) => x[1]));
      for (const v of usedVars) {
        if (!definedVars.has(v)) {
          errs.push(`dsh/dsh-client.js:STYLE_CSS: [ui-typo-var] undefined custom property ${v}`);
        }
      }
      for (const name of FS_TOKEN_NAMES) {
        const dm = dshCss.match(new RegExp(`--dsh-ol-fs-${name}:\\s*([0-9.]+px)`));
        if (sidecarFsTokens[name] && (!dm || dm[1] !== sidecarFsTokens[name])) {
          errs.push(`dsh/dsh-client.js:STYLE_CSS: [ui-typo-parity] --dsh-ol-fs-${name}=${dm ? dm[1] : "missing"} != sidecar --fs-${name}=${sidecarFsTokens[name]}`);
        }
      }
    }
  }
  return errs;
}

function skipJsToken(src, i) {
  const ch = src[i];
  if (ch === "/" && src[i + 1] === "/") {
    const nl = src.indexOf("\n", i + 2);
    return { next: nl < 0 ? src.length : nl, isComment: true };
  }
  if (ch === "/" && src[i + 1] === "*") {
    const end = src.indexOf("*/", i + 2);
    return { next: end < 0 ? src.length : end + 2, isComment: true };
  }
  if (ch === "'" || ch === '"') {
    let j = i + 1;
    while (j < src.length) {
      if (src[j] === "\\") j += 2;
      else if (src[j] === ch) return { next: j + 1, isComment: false };
      else j += 1;
    }
    return { next: src.length, isComment: false };
  }
  return null;
}

function scanTemplateChunk(src, startIdx) {
  let i = startIdx;
  while (i < src.length) {
    if (src[i] === "\\") {
      i += 2;
    } else if (src[i] === "`") {
      return { next: i + 1, opensExpr: false };
    } else if (src[i] === "$" && src[i + 1] === "{") {
      return { next: i + 2, opensExpr: true };
    } else {
      i += 1;
    }
  }
  return { next: src.length, opensExpr: false };
}

function findMatchingBrace(src, openIdx) {
  if (openIdx < 0 || src[openIdx] !== "{") return -1;
  let depth = 1;
  const tplStack = [];
  for (let i = openIdx + 1; i < src.length; ) {
    const skipped = skipJsToken(src, i);
    if (skipped) {
      i = skipped.next;
      continue;
    }
    const ch = src[i];
    if (ch === "`") {
      const res = scanTemplateChunk(src, i + 1);
      if (res.opensExpr) {
        tplStack.push(depth);
        depth += 1;
      }
      i = res.next;
      continue;
    }
    if (ch === "{") {
      depth += 1;
    } else if (ch === "}") {
      depth -= 1;
      if (depth === 0) return i;
      if (tplStack.length > 0 && depth === tplStack[tplStack.length - 1]) {
        tplStack.pop();
        const res = scanTemplateChunk(src, i + 1);
        if (res.opensExpr) {
          tplStack.push(depth);
          depth += 1;
        }
        i = res.next;
        continue;
      }
    }
    i += 1;
  }
  return -1;
}

function stripJsComments(src) {
  let out = "";
  const tplStack = [];
  let depth = 0;
  for (let i = 0; i < src.length; ) {
    const skipped = skipJsToken(src, i);
    if (skipped) {
      out += skipped.isComment ? " " : src.slice(i, skipped.next);
      i = skipped.next;
      continue;
    }
    const ch = src[i];
    if (ch === "`") {
      const res = scanTemplateChunk(src, i + 1);
      out += src.slice(i, res.next);
      if (res.opensExpr) {
        tplStack.push(depth);
        depth += 1;
      }
      i = res.next;
      continue;
    }
    if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (tplStack.length > 0 && depth === tplStack[tplStack.length - 1]) {
        tplStack.pop();
        const res = scanTemplateChunk(src, i + 1);
        out += src.slice(i, res.next);
        if (res.opensExpr) {
          tplStack.push(depth);
          depth += 1;
        }
        i = res.next;
        continue;
      }
    }
    out += ch;
    i += 1;
  }
  return out;
}

export function checkDshSessionCreatedNoThrow(rootDir = DEFAULT_ROOT) {
  const errs = [];
  const hostPath = path.join(rootDir, "dsh/dsh-host.mjs");
  if (!fs.existsSync(hostPath)) return errs;
  const code = stripJsComments(fs.readFileSync(hostPath, "utf8"));
  const re = /ctx\.on\(\s*['"]session\/created['"]\s*,\s*(?:(?:async\s+)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>|(?:async\s+)?function(?:\s+[A-Za-z_$][\w$]*)?\s*\([^)]*\))\s*\{/g;
  let m;
  let found = 0;
  while ((m = re.exec(code)) !== null) {
    found += 1;
    const openIdx = m.index + m[0].length - 1;
    const closeIdx = findMatchingBrace(code, openIdx);
    if (closeIdx < 0) {
      errs.push("dsh/dsh-host.mjs: [dsh-session-created-no-throw] unclosed session/created listener");
      continue;
    }
    const body = code.slice(openIdx + 1, closeIdx).trim();
    if (!body.startsWith("try") || !/^try\s*\{/.test(body)) {
      errs.push("dsh/dsh-host.mjs: [dsh-session-created-no-throw] session/created callback must wrap entire body in try { ... } catch");
      continue;
    }
    const tryOpen = body.indexOf("{");
    const tryClose = findMatchingBrace(body, tryOpen);
    const afterTry = tryClose >= 0 ? body.slice(tryClose + 1).trim() : "";
    const catchMatch = /^catch\s*(?:\([^)]*\))?\s*\{/.exec(afterTry);
    if (!catchMatch) {
      errs.push("dsh/dsh-host.mjs: [dsh-session-created-no-throw] session/created try block must have catch clause");
      continue;
    }
    const cOpen = afterTry.indexOf("{");
    const cClose = findMatchingBrace(afterTry, cOpen);
    let trailing = "unclosed";
    if (cClose >= 0) {
      let rest = afterTry.slice(cClose + 1).trim();
      const finallyMatch = /^finally\s*\{/.exec(rest);
      if (finallyMatch) {
        const fOpen = finallyMatch[0].length - 1;
        const fClose = findMatchingBrace(rest, fOpen);
        rest = fClose >= 0 ? rest.slice(fClose + 1).trim() : "unclosed";
      }
      trailing = rest;
    }
    if (trailing) {
      errs.push("dsh/dsh-host.mjs: [dsh-session-created-no-throw] statements outside try/catch in session/created callback");
    }
  }
  if (found === 0) return errs;
  return errs;
}

export function runArchLint(rootDir = DEFAULT_ROOT, { skipSyntaxCheck = false } = {}) {
  const files = discoverActiveJsFiles(rootDir);
  const errs = [];
  if (!skipSyntaxCheck) {
    for (const rel of files) {
      const res = spawnSync(process.execPath, ["--check", path.join(rootDir, rel)], {
        encoding: "utf8",
        windowsHide: true,
      });
      if (res.status !== 0) {
        errs.push(`${rel}: [syntax] ${(res.stderr || res.stdout || "node --check failed").trim()}`);
      }
    }
  }
  const pkgPath = path.join(rootDir, "package.json");
  if (fs.existsSync(pkgPath)) {
    errs.push(...checkZeroRuntimeDeps(readJson(pkgPath)));
  }
  errs.push(...checkCoreLayerIsolation(rootDir));
  errs.push(...checkZeroImportGlobals(rootDir));
  errs.push(...checkPanelAssemblerManifest(rootDir));
  errs.push(...checkSyncMapsCompleteness(rootDir));
  errs.push(...checkDocsConsistency(rootDir));
  errs.push(...checkSidecarNoExternalUrls(rootDir));
  errs.push(...checkFourPlatformVersionSync(rootDir));
  errs.push(...checkNoPersonalPaths(rootDir, files));
  errs.push(...checkSubprocessSafety(rootDir, files));
  errs.push(...checkDirectiveComments(rootDir, files));
  errs.push(...checkPluginManifests(rootDir));
  errs.push(...checkWindowsPathSafety(rootDir, files));
  errs.push(...checkI18nArchitecture(rootDir));
  errs.push(...checkUiTypographyDiscipline(rootDir));
  errs.push(...checkGenericFilenameRatchet(files));
  errs.push(...checkDshSessionCreatedNoThrow(rootDir));
  return { ok: errs.length === 0, fileCount: files.length, errors: errs };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const res = runArchLint(DEFAULT_ROOT);
  if (!res.ok) {
    for (const e of res.errors) console.error(e);
    console.error(`FAIL lint-arch: ${res.errors.length} violation(s)`);
    process.exit(1);
  }
  console.log(`PASS lint-arch: ${res.fileCount} active JS/MJS files · deps/core/zero-import/assembler/sync-maps/docs/sidecar/version-sync/paths/subprocess/directives/manifests/win-paths/i18n/typography/generic-filenames OK`);
}
