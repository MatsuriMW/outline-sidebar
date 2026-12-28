import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createLruCache } from '../lib/fs-utils.mjs';
import {
  cleanWorkBuddyUserText,
  isWorkBuddyBoilerplateUserText,
  isWorkBuddyMetaTurnText,
  parseWorkBuddyTranscriptWithSignals,
  readJsonSafe
} from '../lib/outline-core.mjs';

const transcriptPathCache = createLruCache(128);
const metaLiteCache = createLruCache(64);
const localeCache = { key: '', info: null };
const SAFE_SESSION_ID_RE = /^[a-zA-Z0-9._-]+$/;

function statFileSig(filePath) {
  try {
    const st = fs.statSync(filePath);
    return `${st.ino}:${Math.floor(st.mtimeMs)}:${st.size}`;
  } catch {
    return '';
  }
}

function isValidSessionIdSegment(raw) {
  const s = String(raw || '').trim();
  if (!s || s === '.' || s === '..') return false;
  if (s.includes('/') || s.includes('\\') || s.includes('..')) return false;
  return SAFE_SESSION_ID_RE.test(s);
}

export function getWorkBuddyHomes() {
  const envHome = (process.env.OUTLINE_WORKBUDDY_HOME || '').trim();
  if (envHome) return [envHome];
  const cfgDir = (process.env.WORKBUDDY_CONFIG_DIR || '').trim();
  if (cfgDir) return [cfgDir];
  const home = os.homedir();
  const candidates = [
    path.join(home, '.workbuddy'),
    path.join(home, '.workbuddy-ai')
  ];
  const existing = candidates.filter((dir) => {
    try {
      return fs.existsSync(dir);
    } catch {
      return false;
    }
  });
  return existing.length > 0 ? existing : [candidates[0]];
}

export function getPrimaryWorkBuddyHome() {
  return getWorkBuddyHomes()[0];
}

export function readWorkBuddyHostLocaleInfo() {
  const homes = getWorkBuddyHomes();
  const cfgPaths = homes.map((h) => path.join(h, 'app', 'app-config.json'));
  const cfgSigs = cfgPaths.map((p) => statFileSig(p)).join('|');
  const envLoc = String(process.env.LC_ALL || process.env.LANG || '').trim();
  const cacheKey = `${homes.join('|')}|${cfgSigs}|${envLoc}`;
  if (localeCache.key === cacheKey && localeCache.info) return localeCache.info;

  let info = null;
  for (const cfgPath of cfgPaths) {
    const cfg = readJsonSafe(cfgPath, null);
    if (cfg && typeof cfg.locale === 'string' && cfg.locale.trim()) {
      info = {
        locale: /^zh/i.test(cfg.locale.trim()) ? 'zh' : 'en',
        explicit: true
      };
      break;
    }
  }
  if (!info) {
    info = envLoc
      ? { locale: /^zh/i.test(envLoc) ? 'zh' : 'en', explicit: false }
      : { locale: 'zh', explicit: false };
  }
  localeCache.key = cacheKey;
  localeCache.info = info;
  return info;
}

export function readWorkBuddyHostLocale() {
  return readWorkBuddyHostLocaleInfo().locale;
}

export function findWorkBuddyTranscriptFile(sessionId) {
  const sid = String(sessionId || '').trim();
  if (!isValidSessionIdSegment(sid)) return '';

  const homes = getWorkBuddyHomes();
  const cacheKey = `${homes.join('|')}::${sid}`;
  const cached = transcriptPathCache.get(cacheKey);
  if (cached) {
    try {
      if (fs.existsSync(cached)) return cached;
    } catch {
      // Cache miss, rescan
    }
    transcriptPathCache.delete(cacheKey);
  }

  const targetName = `${sid}.jsonl`;
  for (const homeDir of homes) {
    const projectsDir = path.join(homeDir, 'projects');
    if (!fs.existsSync(projectsDir)) continue;
    let slugs = [];
    try {
      slugs = fs.readdirSync(projectsDir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const ent of slugs) {
      if (!ent.isDirectory()) continue;
      const candidate = path.join(projectsDir, ent.name, targetName);
      try {
        if (fs.existsSync(candidate)) {
          transcriptPathCache.set(cacheKey, candidate);
          return candidate;
        }
      } catch {
        // Ignore unreadable subdir
      }
    }
  }
  return '';
}

function readTranscriptMetaLite(filePath, maxBytes = 64 * 1024) {
  const sig = statFileSig(filePath);
  if (!sig) return { cwd: '', title: '' };
  const cacheKey = `${filePath}|${sig}|${maxBytes}`;
  const cached = metaLiteCache.get(cacheKey);
  if (cached !== undefined) return cached;

  let cwd = '';
  let title = '';
  let firstUser = '';
  let chunk = '';
  let fd;
  try {
    fd = fs.openSync(filePath, 'r');
    const st = fs.fstatSync(fd);
    const readLen = Math.min(st.size, maxBytes);
    if (readLen > 0) {
      const buf = Buffer.alloc(readLen);
      fs.readSync(fd, buf, 0, readLen, 0);
      chunk = buf.toString('utf8');
    }
  } catch {
    return { cwd: '', title: '' };
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {
        // Ignore close error
      }
    }
  }

  for (const rawLine of chunk.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line[0] !== '{') continue;
    let obj;
    try {
      obj = JSON.parse(line);
    } catch {
      continue;
    }
    if (!cwd && typeof obj.cwd === 'string' && obj.cwd.trim()) {
      cwd = obj.cwd.trim();
    }
    if (obj.type === 'ai-title' && typeof obj.aiTitle === 'string' && obj.aiTitle.trim()) {
      title = obj.aiTitle.trim().slice(0, 48);
    }
    if (!firstUser && obj.type === 'message' && obj.role === 'user') {
      if (obj.isMeta === true) continue;
      let raw = '';
      if (typeof obj.content === 'string') {
        raw = obj.content;
      } else if (Array.isArray(obj.content)) {
        raw = obj.content
          .filter((b) => b && (b.type === 'text' || b.type === 'input_text') && typeof b.text === 'string')
          .map((b) => b.text)
          .join('\n');
      }
      const hasUserQuery = /<user_query\b/i.test(raw);
      if (obj.providerData && obj.providerData.startsNewUserRequest === false && !hasUserQuery) continue;
      const cleaned = cleanWorkBuddyUserText(raw);
      if (cleaned && !isWorkBuddyMetaTurnText(cleaned) && !isWorkBuddyBoilerplateUserText(cleaned)) {
        firstUser = cleaned.replace(/\s+/g, ' ').trim().slice(0, 48);
      }
    }
    if (cwd && title && firstUser) break;
  }

  const result = { cwd, title: title || firstUser };
  metaLiteCache.set(cacheKey, result);
  return result;
}

export function probeWorkBuddySessionSync(sessionId) {
  const filePath = findWorkBuddyTranscriptFile(sessionId);
  if (!filePath) return { filePath: '', sig: '', branchSig: '', extraSig: '', combinedSig: '', meta: null };
  try {
    const st = fs.statSync(filePath);
    const lite = readTranscriptMetaLite(filePath);
    const sig = `${Math.floor(st.mtimeMs)}:${st.size}`;
    const extraSig = 'wb3';
    return {
      filePath,
      sig,
      branchSig: '',
      extraSig,
      combinedSig: `${sig}||${extraSig}`,
      meta: {
        cwd: lite.cwd,
        title: lite.title,
        updatedAt: Math.floor(st.mtimeMs)
      }
    };
  } catch {
    return { filePath: '', sig: '', branchSig: '', extraSig: '', combinedSig: '', meta: null };
  }
}

export function readWorkBuddySessionBundle(sessionId, workspaceRoots = []) {
  const filePath = findWorkBuddyTranscriptFile(sessionId);
  if (!filePath) {
    return { messages: [], compactions: [], contextUsage: null, aiTitle: '', cwd: '' };
  }
  let raw = '';
  try {
    raw = fs.readFileSync(filePath, 'utf8');
  } catch {
    return { messages: [], compactions: [], contextUsage: null, aiTitle: '', cwd: '' };
  }
  return parseWorkBuddyTranscriptWithSignals(raw, workspaceRoots);
}

export function listRecentWorkBuddySessions(limit = 20) {
  const cap = Math.max(1, Math.min(100, Math.floor(Number(limit) || 20)));
  const candidates = [];
  const seen = new Set();

  for (const homeDir of getWorkBuddyHomes()) {
    const projectsDir = path.join(homeDir, 'projects');
    if (!fs.existsSync(projectsDir)) continue;
    let slugs = [];
    try {
      slugs = fs.readdirSync(projectsDir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const slug of slugs) {
      if (!slug.isDirectory()) continue;
      const slugDir = path.join(projectsDir, slug.name);
      let entries = [];
      try {
        entries = fs.readdirSync(slugDir, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const ent of entries) {
        if (!ent.isFile() || !ent.name.endsWith('.jsonl')) continue;
        const sid = ent.name.slice(0, -'.jsonl'.length);
        if (!sid || seen.has(sid) || !isValidSessionIdSegment(sid)) continue;
        const full = path.join(slugDir, ent.name);
        try {
          const st = fs.statSync(full);
          if (!(st.size > 0)) continue;
          seen.add(sid);
          candidates.push({ id: sid, full, mtimeMs: st.mtimeMs });
        } catch {
          // Skip unreadable file
        }
      }
    }
  }

  candidates.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return candidates.slice(0, cap).map((c) => {
    const meta = readTranscriptMetaLite(c.full);
    return {
      id: c.id,
      title: meta.title || c.id.slice(0, 12),
      cwd: meta.cwd || '',
      updatedAt: Math.floor(c.mtimeMs),
      filePath: c.full
    };
  });
}
