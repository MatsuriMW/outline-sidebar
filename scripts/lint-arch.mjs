#!/usr/bin/env node
// Pure zero-dependency Shift Left architecture & syntax linter for outline-sidebar.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EXCLUDED_TOP_DIRS = new Set(["node_modules", ".git", "tests", "tools", "hooks", "bin", "dist", "out"]);
const CORE_FILES = [
  "lib/outline-core.mjs",
  "lib/refine-core.mjs",
  "lib/refine-runner.mjs",
  "lib/extraction-signals.mjs",
  "lib/panel-assembler.mjs",
  "lib/board-core.mjs",
  "lib/board-layout.mjs",
  "lib/global-board-core.mjs",
  "lib/global-discovery.mjs",
  "lib/i18n-core.mjs",
  "lib/fs-utils.mjs",
  "lib/evidence.mjs",
  "lib/status.mjs",
  "lib/density-model.mjs",
  "lib/ruler.mjs",
  "lib/turn-builder.mjs",
];
const ALLOWED_ZH_LATIN_TOKENS = new Set(["Markdown", "Mermaid", "ID", "PR", "v", "B", "F"]);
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

export function checkCoreLayerIsolation(rootDir = DEFAULT_ROOT) {
  const errs = [];
  for (const rel of CORE_FILES) {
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

export function checkSidecarNoExternalUrls(rootDir = DEFAULT_ROOT) {
  const errs = [];
  for (const rel of [
    "sidecars/outline_pane/index.html",
    "sidecars/outline_pane/styles.css",
    "sidecars/outline_pane/ruler.js",
    "sidecars/outline_pane/board.js",
    "sidecars/outline_pane/app.js",
  ]) {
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

export function checkThreePlatformVersionSync(rootDir = DEFAULT_ROOT) {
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
    ["client.js", matchVersion(path.join(rootDir, "client.js"), /\bCLIENT_BUILD\s*=\s*['"]([^'"]+)['"]/)],
  ]);

  const agyVer = fs.existsSync(path.join(rootDir, ".antigravity-plugin/plugin.json"))
    ? readJson(path.join(rootDir, ".antigravity-plugin/plugin.json")).version
    : "";
  checkGroup("agy", [
    [".antigravity-plugin/plugin.json", agyVer],
    ["scripts/mcp-server.mjs", matchVersion(path.join(rootDir, "scripts/mcp-server.mjs"), /\bversion\s*:\s*['"]([0-9]+\.[0-9]+\.[0-9]+)['"]/)],
    ["sidecars/outline_pane/main.mjs", matchVersion(path.join(rootDir, "sidecars/outline_pane/main.mjs"), /\bVERSION\s*=\s*['"]([^'"]+)['"]/)],
    ["sidecars/outline_pane/app.js", matchVersion(path.join(rootDir, "sidecars/outline_pane/app.js"), /\bCLIENT_BUILD\s*=\s*['"]([^'"]+)['"]/)],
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
  checkGroup("workbuddy", [
    ["workbuddy/.codebuddy-plugin/plugin.json", wbVer],
    ["workbuddy/mcp-server.mjs", matchVersion(path.join(rootDir, "workbuddy/mcp-server.mjs"), /\bVERSION\s*=\s*['"]([^'"]+)['"]/)],
    ["workbuddy/mcp-app-shim.js", matchVersion(path.join(rootDir, "workbuddy/mcp-app-shim.js"), /appInfo\s*:\s*\{[^}]*version\s*:\s*['"]([^'"]+)['"]/)],
  ]);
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
    if (!/^(lib|scripts|codex|workbuddy)\//.test(rel) || rel === "scripts/lint-arch.mjs") continue;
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
        if (/scripts\//.test(s) && !s.includes("${PLUGIN_ROOT}")) {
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

export function checkI18nArchitecture(rootDir = DEFAULT_ROOT) {
  const errs = [];
  const coreAbs = path.join(rootDir, "lib/i18n-core.mjs");
  if (fs.existsSync(coreAbs)) {
    const src = fs.readFileSync(coreAbs, "utf8");
    if (/^\s*import\s+/m.test(src) || /\bimport\s*\(/.test(src) || /^\s*export\s+[\s\S]*?\bfrom\s+['"]/m.test(src)) {
      errs.push("lib/i18n-core.mjs: [i18n-zero-import] must remain zero-import for HTML global wrapping");
    }
    let exported = null;
    try {
      const stripped = src
        .replace(/^\s*import\s+[^;\n]+;?\s*$/gm, "")
        .replace(/^export\s+(?=(?:const|let|var|function)\b)/gm, "");
      const script = `${stripped}\n;({ UI_MESSAGES, PHASE_LABELS, STEP_LABELS, BRANCH_ROLE_LABELS, STATUS_LABELS, STATUS_GROUP_LABELS });`;
      exported = vm.runInNewContext(script, {}, { filename: "lib/i18n-core.mjs" });
    } catch (e) {
      errs.push(`lib/i18n-core.mjs: [i18n-eval] failed to evaluate: ${e.message}`);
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
        checkI18nPairPurity(errs, `lib/i18n-core.mjs:${name}`, tbl && tbl.zh, tbl && tbl.en);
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
                errs.push(`locale/zh.json:${k}: [i18n-locale-drift] differs from lib/i18n-core.mjs UI_MESSAGES.zh`);
              }
            }
            for (const k of new Set([...Object.keys(ssotEn), ...Object.keys(locEn)])) {
              if (locEn[k] !== ssotEn[k]) {
                errs.push(`locale/en.json:${k}: [i18n-locale-drift] differs from lib/i18n-core.mjs UI_MESSAGES.en`);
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
    "sidecars/outline_pane/app.js",
    "sidecars/outline_pane/board.js",
    "sidecars/outline_pane/ruler.js",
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
  return errs;
}

export function runArchLint(rootDir = DEFAULT_ROOT) {
  const files = discoverActiveJsFiles(rootDir);
  const errs = [];
  for (const rel of files) {
    const res = spawnSync(process.execPath, ["--check", path.join(rootDir, rel)], {
      encoding: "utf8",
      windowsHide: true,
    });
    if (res.status !== 0) {
      errs.push(`${rel}: [syntax] ${(res.stderr || res.stdout || "node --check failed").trim()}`);
    }
  }
  const pkgPath = path.join(rootDir, "package.json");
  if (fs.existsSync(pkgPath)) {
    errs.push(...checkZeroRuntimeDeps(readJson(pkgPath)));
  }
  errs.push(...checkCoreLayerIsolation(rootDir));
  errs.push(...checkSidecarNoExternalUrls(rootDir));
  errs.push(...checkThreePlatformVersionSync(rootDir));
  errs.push(...checkNoPersonalPaths(rootDir, files));
  errs.push(...checkSubprocessSafety(rootDir, files));
  errs.push(...checkPluginManifests(rootDir));
  errs.push(...checkWindowsPathSafety(rootDir, files));
  errs.push(...checkI18nArchitecture(rootDir));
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
  console.log(`PASS lint-arch: ${res.fileCount} active JS/MJS files · deps/core/sidecar/version-sync/paths/subprocess/manifests/win-paths OK`);
}
