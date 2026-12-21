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

export function writeJsonAtomic(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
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

export function normalizeRelPath(filePath, cwd = '', workspacePaths = []) {
  if (!filePath || typeof filePath !== 'string') return '';
  const roots = [...(Array.isArray(workspacePaths) ? workspacePaths : []), cwd, process.cwd()].filter(Boolean);
  const normalized = filePath.replace(/\\/g, '/');
  for (const r of roots) {
    const rootNorm = String(r).replace(/\\/g, '/').replace(/\/+$/, '');
    if (rootNorm && normalized.startsWith(`${rootNorm}/`)) {
      return normalized.slice(rootNorm.length + 1);
    }
  }
  return normalized;
}
