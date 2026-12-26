import fs from 'node:fs';
import path from 'node:path';

export const STORE_KEEP = 100;

export function sanitizeId(raw) {
  return String(raw || 'default').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 96);
}

export function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

export function createLruCache(max = 64) {
  const cap = Math.max(1, Math.floor(Number(max) || 64));
  const map = new Map();
  return {
    get(key) {
      if (!map.has(key)) return undefined;
      const val = map.get(key);
      map.delete(key);
      map.set(key, val);
      return val;
    },
    set(key, value) {
      if (map.has(key)) {
        map.delete(key);
      } else if (map.size >= cap) {
        const oldest = map.keys().next().value;
        if (oldest !== undefined) map.delete(oldest);
      }
      map.set(key, value);
    },
    has(key) {
      return map.has(key);
    },
    delete(key) {
      return map.delete(key);
    },
    clear() {
      map.clear();
    },
    size() {
      return map.size;
    }
  };
}

export function ensureDirSync(dirPath) {
  if (!dirPath || fs.existsSync(dirPath)) return;
  fs.mkdirSync(dirPath, { recursive: true });
}

export function writeJsonAtomic(filePath, data) {
  ensureDirSync(path.dirname(filePath));
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, filePath);
}

export function pruneSessionsDir(sessionsDir, keep = STORE_KEEP) {
  try {
    const files = fs.readdirSync(sessionsDir).filter((f) => f.endsWith('.json'));
    if (files.length <= keep) return;
    const entries = files
      .map((f) => {
        const full = path.join(sessionsDir, f);
        return { full, mtimeMs: fs.statSync(full).mtimeMs };
      })
      .sort((a, b) => b.mtimeMs - a.mtimeMs);
    for (const old of entries.slice(keep)) {
      try {
        fs.unlinkSync(old.full);
      } catch {
        // Ignore cleanup races
      }
    }
  } catch {
    // Non-fatal
  }
}

function cleanCrossPlatformPath(raw) {
  let s = String(raw || '');
  if (/^(?:\\\\\?\\UNC\\|\/\/\?\/UNC\/)/i.test(s)) {
    s = `//${s.slice(8)}`;
  } else if (/^(?:\\\\\?\\|\/\/\?\/)/.test(s)) {
    s = s.slice(4);
  }
  s = s.replace(/\\/g, '/');
  if (/^\/[A-Za-z]:\//.test(s)) s = s.slice(1);
  return s;
}

function isWinNamespacePath(p) {
  return /^[A-Za-z]:\//.test(p) || /^\/\/[^/]+\/[^/]+/.test(p);
}

export function normalizeRelPath(filePath, cwd = '', workspacePaths = []) {
  if (!filePath || typeof filePath !== 'string') return '';
  const roots = [...(Array.isArray(workspacePaths) ? workspacePaths : []), cwd, process.cwd()].filter(Boolean);
  const normalized = cleanCrossPlatformPath(filePath);
  for (const r of roots) {
    const rootNorm = cleanCrossPlatformPath(r).replace(/\/+$/, '');
    if (!rootNorm) continue;
    const caseInsensitive = isWinNamespacePath(normalized) || isWinNamespacePath(rootNorm);
    const hay = caseInsensitive ? normalized.toLowerCase() : normalized;
    const needle = `${caseInsensitive ? rootNorm.toLowerCase() : rootNorm}/`;
    if (hay.startsWith(needle)) {
      return normalized.slice(rootNorm.length + 1);
    }
  }
  return normalized;
}

/**
 * Wrap a zero-import ESM module containing only top-level `export const/let/var/function`
 * declarations into a browser-safe IIFE assigning `window.<globalName>`.
 */
export function wrapZeroImportEsmAsGlobal(source, globalName) {
  const name = String(globalName || '').trim();
  if (!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name)) {
    throw new Error(`Invalid global name: ${name}`);
  }
  const code = String(source || '');
  // Reject real static import statements (ignoring line/block comments).
  const uncommented = code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
  if (/^\s*import\s+(?:[\s\S]*?\s+from\s+)?['"][^'"]+['"]/m.test(uncommented)) {
    throw new Error(`Cannot inline ESM module with imports as window.${name}`);
  }

  const exportedNames = [];
  const transformed = code.replace(
    /^export\s+(?:(async)\s+)?(const|let|var|function)\s+([A-Za-z_$][A-Za-z0-9_$]*)/gm,
    (_, isAsync, kw, id) => {
      if (!exportedNames.includes(id)) exportedNames.push(id);
      return `${isAsync ? `${isAsync} ` : ''}${kw} ${id}`;
    }
  );
  if (/^\s*export\s+/m.test(transformed.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''))) {
    throw new Error(`Unsupported export syntax when inlining window.${name}`);
  }

  return `window.${name} = (function () {\n${transformed}\nreturn { ${exportedNames.join(', ')} };\n})();`;
}
