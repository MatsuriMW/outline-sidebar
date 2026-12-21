import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  cleanCodexUserText,
  isCodexBoilerplateUserText,
  isVerificationCommand,
  normalizeRelPath,
  parseCodexRolloutJsonl,
  parseCodexThreadItems,
  stripMarkdownNoise,
  unwrapShellCommand
} from '../lib/outline-core.mjs';

let sqliteCtorPromise = null;
let cachedDatabaseSync = undefined;

const localeCache = { key: '', value: 'en' };
const parentCache = new Map();
const PARENT_CACHE_MAX = 32;
const probeCache = new Map();
const PROBE_CACHE_MAX = 32;
const PROBE_CACHE_TTL_MS = 2000;

const PROJECTED_ITEM_TYPES_SQL = `'userMessage', 'agentMessage', 'fileChange', 'commandExecution', 'mcpToolCall', 'collabAgentToolCall', 'subAgentActivity', 'plan', 'exitedReviewMode'`;

const PROJECTED_ITEMS_SQL = `
  SELECT turn_id, item_id, rollout_ordinal, item_type, created_at_ms,
         CASE
           WHEN item_type = 'commandExecution' THEN json_object(
             'type', 'commandExecution',
             'command', json_extract(item_json, '$.command'),
             'status', json_extract(item_json, '$.status'),
             'exitCode', json_extract(item_json, '$.exitCode')
           )
           WHEN item_type = 'mcpToolCall' THEN json_object(
             'type', 'mcpToolCall',
             'server', json_extract(item_json, '$.server'),
             'tool', json_extract(item_json, '$.tool'),
             'status', json_extract(item_json, '$.status'),
             'arguments', CASE
               WHEN lower(coalesce(json_extract(item_json, '$.tool'), '')) LIKE '%agent%'
                 OR lower(coalesce(json_extract(item_json, '$.tool'), '')) LIKE '%spawn%'
               THEN json_extract(item_json, '$.arguments')
               ELSE NULL
             END
           )
           WHEN item_type = 'fileChange' THEN json_object(
             'type', 'fileChange',
             'status', json_extract(item_json, '$.status'),
             'changes', json(
               CASE
                 WHEN json_type(item_json, '$.changes') = 'array' THEN coalesce(
                   (
                     SELECT json_group_array(
                       json_object(
                         'path', json_extract(value, '$.path'),
                         'move_path', json_extract(value, '$.move_path'),
                         'movePath', json_extract(value, '$.movePath')
                       )
                     )
                     FROM json_each(item_json, '$.changes')
                   ),
                   '[]'
                 )
                 ELSE '[]'
               END
             )
           )
           ELSE item_json
         END AS item_json
    FROM thread_items
   WHERE thread_id = ?
     AND item_type IN (${PROJECTED_ITEM_TYPES_SQL})
     AND NOT (
       item_type = 'mcpToolCall'
       AND coalesce(json_extract(item_json, '$.server'), '') = 'outline-sidebar'
     )
   ORDER BY rollout_ordinal ASC
`;

const PLAIN_ITEMS_SQL = `
  SELECT turn_id, item_id, rollout_ordinal, item_type, created_at_ms, item_json
    FROM thread_items
   WHERE thread_id = ?
     AND item_type IN (${PROJECTED_ITEM_TYPES_SQL})
   ORDER BY rollout_ordinal ASC
`;

export function getCodexHome() {
  return process.env.OUTLINE_CODEX_HOME || path.join(os.homedir(), '.codex');
}

function getStateDbPath() {
  return path.join(getCodexHome(), 'state_5.sqlite');
}

function getHistoryDbPath() {
  return path.join(getCodexHome(), 'thread_history_1.sqlite');
}

function statFileSig(filePath) {
  try {
    if (!filePath || !fs.existsSync(filePath)) return '';
    const st = fs.statSync(filePath);
    return `${Math.floor(st.mtimeMs)}:${st.size}`;
  } catch {
    return '';
  }
}

function statSingleBigInt(p) {
  try {
    const st = fs.statSync(p, { bigint: true });
    return `${st.ino}:${st.mtimeNs}:${st.size}`;
  } catch {
    return '';
  }
}

function statSqliteSig(dbPath) {
  if (!dbPath) return '';
  const main = statSingleBigInt(dbPath);
  if (!main) return '';
  const wal = statSingleBigInt(`${dbPath}-wal`);
  return wal ? `${main}|w:${wal}` : main;
}

export function readCodexHostLocale() {
  const cfgPath = path.join(getCodexHome(), 'config.toml');
  const sig = statFileSig(cfgPath);
  const envKey = `${process.env.LC_ALL || ''}|${process.env.LANG || ''}`;
  const cacheKey = `${cfgPath}|${sig}|${envKey}`;
  if (localeCache.key === cacheKey) return localeCache.value;

  let raw = '';
  if (sig) {
    try {
      const text = fs.readFileSync(cfgPath, 'utf8');
      const m = text.match(/^\s*localeOverride\s*=\s*["']([^"']+)["']/m);
      if (m && m[1] && !/^(system|auto)$/i.test(m[1].trim())) {
        raw = m[1].trim();
      }
    } catch {
      // Non-fatal
    }
  }
  if (!raw) {
    raw =
      process.env.LC_ALL ||
      process.env.LANG ||
      (typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().locale : '') ||
      '';
  }
  const value = /^zh/i.test(String(raw).trim()) ? 'zh' : 'en';
  localeCache.key = cacheKey;
  localeCache.value = value;
  return value;
}

async function loadDatabaseSync() {
  if (cachedDatabaseSync !== undefined) return cachedDatabaseSync;
  if (!sqliteCtorPromise) {
    sqliteCtorPromise = import('node:sqlite')
      .then((mod) => {
        cachedDatabaseSync = mod && typeof mod.DatabaseSync === 'function' ? mod.DatabaseSync : null;
        return cachedDatabaseSync;
      })
      .catch(() => {
        cachedDatabaseSync = null;
        return null;
      });
  }
  return sqliteCtorPromise;
}

await loadDatabaseSync();

function openReadOnlyDb(dbPath) {
  if (!cachedDatabaseSync || !dbPath || !fs.existsSync(dbPath)) return null;
  try {
    return new cachedDatabaseSync(dbPath, { readOnly: true });
  } catch {
    return null;
  }
}

function cleanThreadTitle(raw, fallbackId) {
  const cleaned = cleanCodexUserText(raw);
  const lines = String(cleaned || '')
    .split(/\r?\n+/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l && !isCodexBoilerplateUserText(l));
  const picked = lines[0] || '';
  if (picked) return picked.slice(0, 60);
  return String(fallbackId || 'Codex Thread').slice(0, 60);
}

function cleanSnippet(raw, maxLen = 220) {
  const s = stripMarkdownNoise(raw)
    .replace(/^\s*#{1,6}\s+/gm, '')
    .replace(/^\s*[-*•>]+\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!s) return '';
  return s.length > maxLen ? `${s.slice(0, maxLen)}…` : s;
}

function walkRolloutFiles(sessionsDir, maxFiles = 200) {
  const found = [];
  if (!sessionsDir || !fs.existsSync(sessionsDir)) return found;
  const stack = [sessionsDir];
  while (stack.length > 0 && found.length < maxFiles) {
    const cur = stack.pop();
    let entries;
    try {
      entries = fs.readdirSync(cur, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const ent of entries) {
      const full = path.join(cur, ent.name);
      if (ent.isDirectory()) {
        stack.push(full);
      } else if (ent.isFile() && /^rollout-.*\.jsonl$/i.test(ent.name)) {
        try {
          const st = fs.statSync(full);
          found.push({ filePath: full, name: ent.name, mtimeMs: Math.floor(st.mtimeMs), size: st.size });
        } catch {
          // Ignore transient file errors
        }
      }
    }
  }
  found.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return found;
}

function extractThreadIdFromRolloutName(name) {
  const m = String(name || '').match(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.jsonl$/i);
  return m ? m[1] : '';
}

function findRolloutPathById(threadId) {
  const tid = String(threadId || '').trim();
  if (!tid) return '';
  const sessionsDir = path.join(getCodexHome(), 'sessions');
  const files = walkRolloutFiles(sessionsDir, 400);
  const hit = files.find((f) => f.name.includes(tid));
  return hit ? hit.filePath : '';
}

function readRolloutMeta(filePath, fallbackId = '') {
  try {
    if (!filePath || !fs.existsSync(filePath)) return null;
    const fd = fs.openSync(filePath, 'r');
    let head = '';
    try {
      const buf = Buffer.alloc(16384);
      const read = fs.readSync(fd, buf, 0, buf.length, 0);
      head = buf.subarray(0, read).toString('utf8');
    } finally {
      fs.closeSync(fd);
    }
    for (const rawLine of head.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) continue;
      let obj;
      try {
        obj = JSON.parse(line);
      } catch {
        continue;
      }
      if (obj && obj.type === 'session_meta' && obj.payload) {
        const st = fs.statSync(filePath);
        const cwd = String(obj.payload.cwd || '');
        return {
          id: String(obj.payload.id || obj.payload.session_id || fallbackId),
          title: cleanThreadTitle('', obj.payload.id || fallbackId),
          firstUserMessage: '',
          cwd,
          worktreeRoots: [],
          workspaceRoots: cwd ? [cwd] : [],
          rolloutPath: filePath,
          updatedAtMs: Math.floor(st.mtimeMs),
          model: '',
          agentNickname: '',
          agentRole: '',
          agentPath: '',
          threadSource: String(obj.payload.thread_source || 'user'),
          attachedThreadParentId: ''
        };
      }
    }
  } catch {
    // Non-fatal
  }
  return null;
}

function readWorktreeRoots(stateDb, threadId) {
  const roots = [];
  if (!stateDb || !threadId) return roots;
  try {
    const rows = stateDb
      .prepare(
        `SELECT identity_key, payload
           FROM thread_attachments
          WHERE thread_id = ?
            AND attachment_type = 'worktree'
          ORDER BY created_at DESC
          LIMIT 4`
      )
      .all(threadId);
    for (const row of rows || []) {
      if (row && row.payload) {
        try {
          const p = JSON.parse(row.payload);
          for (const candidate of [p.root, p.workspaceRoot, p.recovery && p.recovery.repository]) {
            if (typeof candidate === 'string' && candidate.trim() && !roots.includes(candidate.trim())) {
              roots.push(candidate.trim());
            }
          }
        } catch {
          // Ignore malformed payload
        }
      }
      if (row && typeof row.identity_key === 'string' && row.identity_key.startsWith('/') && !roots.includes(row.identity_key)) {
        roots.push(row.identity_key);
      }
    }
  } catch {
    // thread_attachments table may be absent in minimal DBs
  }
  return roots;
}

function isGuardianThread(row) {
  if (!row) return false;
  const ts = String(row.thread_source || '').toLowerCase();
  if (ts === 'guardian_review') return true;
  const src = String(row.source || '').toLowerCase();
  if (src.includes('"guardian"')) return true;
  return false;
}

export function listRecentCodexThreads(limit = 20) {
  const cap = Math.max(1, Math.min(50, Number(limit) || 20));
  const db = openReadOnlyDb(getStateDbPath());
  if (db) {
    try {
      let rows;
      try {
        rows = db
          .prepare(
            `SELECT id, title, first_user_message, cwd, rollout_path, updated_at, updated_at_ms,
                    model, thread_source, attached_thread_parent_id
               FROM threads
              WHERE archived = 0
                AND (attached_thread_parent_id IS NULL OR attached_thread_parent_id = '')
                AND (thread_source IS NULL OR thread_source NOT IN ('subagent', 'guardian_review'))
                AND (source IS NULL OR (source != 'exec' AND source NOT LIKE '{"subagent"%'))
                AND (
                  coalesce(has_user_event, 1) != 0
                  OR length(trim(coalesce(title, ''))) > 0
                  OR length(trim(coalesce(first_user_message, ''))) > 0
                )
              ORDER BY COALESCE(updated_at_ms, updated_at * 1000) DESC
              LIMIT ?`
          )
          .all(cap);
      } catch {
        rows = db
          .prepare(
            `SELECT id, title, first_user_message, cwd, rollout_path, updated_at, updated_at_ms,
                    model, thread_source, attached_thread_parent_id
               FROM threads
              WHERE archived = 0
                AND (attached_thread_parent_id IS NULL OR attached_thread_parent_id = '')
                AND (thread_source IS NULL OR thread_source NOT IN ('subagent', 'guardian_review'))
              ORDER BY COALESCE(updated_at_ms, updated_at * 1000) DESC
              LIMIT ?`
          )
          .all(cap);
      }
      return rows
        .filter((r) => r && r.id)
        .map((r) => ({
          id: String(r.id),
          title: cleanThreadTitle(r.title || r.first_user_message, r.id),
          cwd: String(r.cwd || ''),
          rolloutPath: String(r.rollout_path || ''),
          updatedAtMs: Number(r.updated_at_ms) || (Number(r.updated_at) || 0) * 1000,
          model: String(r.model || '')
        }));
    } catch {
      // Fall through to rollout scan
    } finally {
      db.close();
    }
  }

  const files = walkRolloutFiles(path.join(getCodexHome(), 'sessions'), 120).slice(0, cap);
  return files
    .map((f) => {
      const id = extractThreadIdFromRolloutName(f.name) || path.basename(f.name, '.jsonl');
      const meta = readRolloutMeta(f.filePath, id);
      return {
        id,
        title: (meta && meta.title) || id,
        cwd: (meta && meta.cwd) || '',
        rolloutPath: f.filePath,
        updatedAtMs: f.mtimeMs,
        model: ''
      };
    })
    .filter((x) => x.id);
}

export function getCodexThreadMeta(threadId, existingStateDb = null, { includeWorktrees = true } = {}) {
  const tid = String(threadId || '').trim();
  if (!tid) return null;
  const ownsDb = !existingStateDb;
  const db = existingStateDb || openReadOnlyDb(getStateDbPath());
  if (db) {
    try {
      let row;
      try {
        row = db
          .prepare(
            `SELECT id, title, first_user_message, cwd, rollout_path, updated_at, updated_at_ms,
                    created_at, created_at_ms, model, agent_nickname, agent_role, agent_path,
                    thread_source, attached_thread_parent_id
               FROM threads
              WHERE id = ?
              LIMIT 1`
          )
          .get(tid);
      } catch {
        row = db
          .prepare(
            `SELECT id, title, first_user_message, cwd, rollout_path, updated_at, updated_at_ms,
                    created_at, created_at_ms, model, agent_nickname, agent_role,
                    thread_source, attached_thread_parent_id
               FROM threads
              WHERE id = ?
              LIMIT 1`
          )
          .get(tid);
      }
      if (row) {
        const cwd = String(row.cwd || '');
        const worktreeRoots = includeWorktrees ? readWorktreeRoots(db, tid) : [];
        const workspaceRoots = Array.from(new Set([cwd, ...worktreeRoots].filter(Boolean)));
        return {
          id: String(row.id),
          title: cleanThreadTitle(row.title || row.first_user_message, row.id),
          firstUserMessage: String(row.first_user_message || ''),
          cwd,
          worktreeRoots,
          workspaceRoots,
          rolloutPath: String(row.rollout_path || ''),
          createdAtMs: Number(row.created_at_ms) || (Number(row.created_at) || 0) * 1000,
          updatedAtMs: Number(row.updated_at_ms) || (Number(row.updated_at) || 0) * 1000,
          model: String(row.model || ''),
          agentNickname: String(row.agent_nickname || ''),
          agentRole: String(row.agent_role || ''),
          agentPath: String(row.agent_path || ''),
          threadSource: String(row.thread_source || ''),
          attachedThreadParentId: String(row.attached_thread_parent_id || '')
        };
      }
    } catch {
      // Fall through
    } finally {
      if (ownsDb) db.close();
    }
  }
  const rolloutPath = findRolloutPathById(tid);
  if (!rolloutPath) return null;
  return readRolloutMeta(rolloutPath, tid);
}

function collectChildMetaFromStateDb(stateDb, parentId, { extraChildIds = [], includeText = true } = {}) {
  const childMap = new Map();
  if (!stateDb || !parentId) return childMap;

  const upsert = (r, edgeStatus = '') => {
    if (!r || !r.id || isGuardianThread(r)) return;
    const id = String(r.id);
    if (childMap.has(id)) {
      if (edgeStatus && !childMap.get(id).edgeStatus) {
        childMap.get(id).edgeStatus = String(edgeStatus);
      }
      return;
    }
    const base = {
      id,
      edgeStatus: String(edgeStatus || ''),
      updatedAtMs: Number(r.updated_at_ms) || (Number(r.updated_at) || 0) * 1000
    };
    if (includeText) {
      const agentPath = String(r.agent_path || '');
      const pathRole = agentPath ? agentPath.split('/').filter(Boolean).pop() || '' : '';
      base.title = cleanThreadTitle(
        r.agent_nickname || r.agent_role || pathRole || r.title || r.first_user_message,
        id
      );
      base.brief = cleanSnippet(r.first_user_message || r.title || '', 260);
      base.role = String(r.agent_role || r.agent_nickname || pathRole || 'subagent');
      base.agentPath = agentPath;
      base.model = String(r.model || '');
      base.cwd = String(r.cwd || '');
      base.rolloutPath = String(r.rollout_path || '');
      base.createdAtMs = Number(r.created_at_ms) || (Number(r.created_at) || 0) * 1000;
    }
    childMap.set(id, base);
  };

  // Source 1: thread_spawn_edges
  try {
    let edges;
    try {
      edges = stateDb
        .prepare(
          `SELECT e.child_thread_id AS id, e.status AS edge_status,
                  t.title, t.first_user_message, t.rollout_path, t.model, t.cwd,
                  t.agent_nickname, t.agent_role, t.agent_path, t.thread_source, t.source,
                  t.created_at, t.created_at_ms, t.updated_at, t.updated_at_ms
             FROM thread_spawn_edges e
             LEFT JOIN threads t ON t.id = e.child_thread_id
            WHERE e.parent_thread_id = ?`
        )
        .all(parentId);
    } catch {
      edges = stateDb
        .prepare(
          `SELECT e.child_thread_id AS id, e.status AS edge_status,
                  t.title, t.first_user_message, t.rollout_path, t.model, t.cwd,
                  t.agent_nickname, t.agent_role, t.thread_source,
                  t.created_at, t.created_at_ms, t.updated_at, t.updated_at_ms
             FROM thread_spawn_edges e
             LEFT JOIN threads t ON t.id = e.child_thread_id
            WHERE e.parent_thread_id = ?`
        )
        .all(parentId);
    }
    for (const r of edges) upsert(r, r.edge_status || '');
  } catch {
    // thread_spawn_edges may not exist in minimal DB
  }

  // Source 2: attached_thread_parent_id (skip empty ghost draft threads)
  try {
    let attached;
    try {
      attached = stateDb
        .prepare(
          `SELECT id, title, first_user_message, rollout_path, model, cwd,
                  agent_nickname, agent_role, agent_path, thread_source, source,
                  has_user_event, tokens_used, created_at, created_at_ms, updated_at, updated_at_ms
             FROM threads
            WHERE attached_thread_parent_id = ?
              AND (
                coalesce(has_user_event, 0) > 0
                OR coalesce(tokens_used, 0) > 0
                OR length(trim(coalesce(title, ''))) > 0
                OR length(trim(coalesce(first_user_message, ''))) > 0
              )`
        )
        .all(parentId);
    } catch {
      attached = stateDb
        .prepare(
          `SELECT id, title, first_user_message, rollout_path, model, cwd,
                  agent_nickname, agent_role, thread_source,
                  created_at, created_at_ms, updated_at, updated_at_ms
             FROM threads
            WHERE attached_thread_parent_id = ?
              AND (
                length(trim(coalesce(title, ''))) > 0
                OR length(trim(coalesce(first_user_message, ''))) > 0
              )`
        )
        .all(parentId);
    }
    for (const r of attached) upsert(r, '');
  } catch {
    // attached_thread_parent_id may not exist in older DB
  }

  // Source 3: source JSON $.subagent.thread_spawn.parent_thread_id
  try {
    let spawned;
    try {
      spawned = stateDb
        .prepare(
          `SELECT id, title, first_user_message, rollout_path, model, cwd,
                  agent_nickname, agent_role, agent_path, thread_source, source,
                  created_at, created_at_ms, updated_at, updated_at_ms
             FROM threads
            WHERE source LIKE '%"thread_spawn"%'
              AND json_valid(source)
              AND json_extract(source, '$.subagent.thread_spawn.parent_thread_id') = ?`
        )
        .all(parentId);
    } catch {
      spawned = stateDb
        .prepare(
          `SELECT id, title, first_user_message, rollout_path, model, cwd,
                  agent_nickname, agent_role, thread_source, source,
                  created_at, created_at_ms, updated_at, updated_at_ms
             FROM threads
            WHERE source LIKE '%"thread_spawn"%'
              AND json_valid(source)
              AND json_extract(source, '$.subagent.thread_spawn.parent_thread_id') = ?`
        )
        .all(parentId);
    }
    for (const r of spawned) upsert(r, '');
  } catch {
    // source column or json_valid may be absent in minimal DB
  }

  // Source 4: extraChildIds referenced by collabAgentToolCall / subAgentActivity
  const missingIds = (Array.isArray(extraChildIds) ? extraChildIds : [])
    .map((x) => String(x || '').trim())
    .filter((id) => id && id !== parentId && !childMap.has(id));
  if (missingIds.length > 0 && includeText) {
    const placeholders = missingIds.map(() => '?').join(', ');
    try {
      let extraRows;
      try {
        extraRows = stateDb
          .prepare(
            `SELECT id, title, first_user_message, rollout_path, model, cwd,
                    agent_nickname, agent_role, agent_path, thread_source, source,
                    created_at, created_at_ms, updated_at, updated_at_ms
               FROM threads
              WHERE id IN (${placeholders})`
          )
          .all(...missingIds);
      } catch {
        extraRows = stateDb
          .prepare(
            `SELECT id, title, first_user_message, rollout_path, model, cwd,
                    agent_nickname, agent_role, thread_source,
                    created_at, created_at_ms, updated_at, updated_at_ms
               FROM threads
              WHERE id IN (${placeholders})`
          )
          .all(...missingIds);
      }
      for (const r of extraRows) upsert(r, '');
    } catch {
      // Non-fatal
    }
  }

  return childMap;
}

/**
 * Single-probe lightweight sync check: opens `state_5.sqlite` once and `thread_history_1.sqlite` once.
 * Performs zero rollout reads and zero child message reads.
 */
export function probeCodexThreadSync(threadId) {
  const tid = String(threadId || '').trim();
  if (!tid) return { meta: null, sig: '', branchSig: '', combinedSig: '|' };

  const stateDbPath = getStateDbPath();
  const histDbPath = getHistoryDbPath();
  const stateSig = statSqliteSig(stateDbPath);
  const histSig = statSqliteSig(histDbPath);
  const cacheKey = `${stateDbPath}|${stateSig}|${histDbPath}|${histSig}|${tid}`;
  const now = Date.now();
  if ((stateSig || histSig) && probeCache.has(cacheKey)) {
    const cached = probeCache.get(cacheKey);
    const rolloutPath = cached.result.meta && cached.result.meta.rolloutPath;
    const curRolloutSig = rolloutPath ? statFileSig(rolloutPath) : '';
    if (now - cached.at < PROBE_CACHE_TTL_MS && curRolloutSig === cached.rolloutSig) {
      probeCache.delete(cacheKey);
      probeCache.set(cacheKey, cached);
      return cached.result;
    }
  }

  let meta = null;
  let branchSig = '';
  const stateDb = openReadOnlyDb(stateDbPath);
  if (stateDb) {
    try {
      meta = getCodexThreadMeta(tid, stateDb, { includeWorktrees: false });
      const childMap = collectChildMetaFromStateDb(stateDb, tid, { includeText: false });
      if (childMap.size > 0) {
        const list = Array.from(childMap.values()).sort((a, b) => a.id.localeCompare(b.id));
        branchSig = list
          .map((c) => `${c.id.slice(0, 8)}:${c.edgeStatus}:${c.updatedAtMs || 0}`)
          .join('|');
      }
    } catch {
      // Non-fatal
    } finally {
      stateDb.close();
    }
  }
  if (!meta) {
    const rolloutPath = findRolloutPathById(tid);
    if (rolloutPath) meta = readRolloutMeta(rolloutPath, tid);
  }

  const parts = [];
  const histDb = openReadOnlyDb(histDbPath);
  if (histDb) {
    try {
      try {
        const proj = histDb
          .prepare(
            `SELECT next_rollout_ordinal, next_rollout_byte_offset, items_revision
               FROM thread_history_projection_state
              WHERE thread_id = ?
              LIMIT 1`
          )
          .get(tid);
        if (proj) {
          parts.push(
            `p:${proj.next_rollout_ordinal ?? ''}:${proj.next_rollout_byte_offset ?? ''}:${proj.items_revision ?? ''}`
          );
        }
      } catch {
        // Table may be absent in minimal DB
      }
      try {
        const agg = histDb
          .prepare(
            `SELECT count(*) AS cnt, max(rollout_ordinal) AS max_ord
               FROM thread_items
              WHERE thread_id = ?`
          )
          .get(tid);
        if (agg && Number(agg.cnt) > 0) {
          parts.push(`i:${agg.cnt}:${agg.max_ord ?? ''}`);
        }
      } catch {
        // Ignore
      }
      try {
        const ts = histDb
          .prepare(
            `SELECT count(*) AS cnt,
                    coalesce(sum(CASE WHEN status = 'inProgress' THEN 1 ELSE 0 END), 0) AS prog,
                    coalesce(sum(CASE WHEN status = 'failed' THEN 1 ELSE 0 END), 0) AS fail,
                    coalesce(sum(CASE WHEN status = 'interrupted' THEN 1 ELSE 0 END), 0) AS intr
               FROM thread_turns
              WHERE thread_id = ?`
          )
          .get(tid);
        if (ts && Number(ts.cnt) > 0) {
          parts.push(`t:${ts.cnt}:${ts.prog}:${ts.fail}:${ts.intr}`);
        }
      } catch {
        // thread_turns may be absent in minimal DB
      }
    } finally {
      histDb.close();
    }
  }

  const rolloutSig = meta && meta.rolloutPath ? statFileSig(meta.rolloutPath) : '';
  if (rolloutSig) parts.push(`r:${rolloutSig}`);
  if (meta && meta.updatedAtMs) parts.push(`u:${meta.updatedAtMs}`);
  const sig = parts.join('|');
  const result = { meta, sig, branchSig, combinedSig: `${sig}|${branchSig}` };
  if (stateSig || histSig) {
    if (probeCache.size >= PROBE_CACHE_MAX) {
      const oldest = probeCache.keys().next().value;
      if (oldest !== undefined) probeCache.delete(oldest);
    }
    probeCache.set(cacheKey, { at: now, rolloutSig, result });
  }
  return result;
}

export function readCodexThreadSig(threadId) {
  return probeCodexThreadSync(threadId).sig;
}

function readTurnStatusMap(histDb, threadId) {
  const map = new Map();
  if (!histDb || !threadId) return map;
  try {
    const rows = histDb
      .prepare(`SELECT turn_id, status, error_json FROM thread_turns WHERE thread_id = ?`)
      .all(threadId);
    for (const r of rows || []) {
      if (r && r.turn_id) {
        map.set(String(r.turn_id), {
          status: String(r.status || ''),
          errorJson: r.error_json || null
        });
      }
    }
  } catch {
    // thread_turns may be absent in minimal DBs
  }
  return map;
}

export function readCodexThreadMessages(threadId, workspaceRoots = [], opts = {}) {
  const tid = String(threadId || '').trim();
  if (!tid) return [];
  const meta = opts && opts.meta !== undefined ? opts.meta : getCodexThreadMeta(tid);
  const roots =
    Array.isArray(workspaceRoots) && workspaceRoots.length > 0
      ? Array.from(new Set([...workspaceRoots, ...((meta && meta.worktreeRoots) || [])].filter(Boolean)))
      : meta && Array.isArray(meta.workspaceRoots) && meta.workspaceRoots.length > 0
        ? meta.workspaceRoots
        : meta && meta.cwd
          ? [meta.cwd]
          : [];

  const ownsHistDb = !(opts && opts.histDb);
  const histDb = (opts && opts.histDb) || openReadOnlyDb(getHistoryDbPath());
  if (histDb) {
    try {
      const turnStatusMap = readTurnStatusMap(histDb, tid);
      let rows;
      try {
        rows = histDb.prepare(PROJECTED_ITEMS_SQL).all(tid);
      } catch {
        rows = histDb.prepare(PLAIN_ITEMS_SQL).all(tid);
      }
      if (Array.isArray(rows) && rows.length > 0) {
        const msgs = parseCodexThreadItems(rows, roots, turnStatusMap);
        if (msgs.length > 0) return msgs;
      }
    } catch {
      // Fall through to rollout JSONL
    } finally {
      if (ownsHistDb) histDb.close();
    }
  }

  const rolloutPath = (meta && meta.rolloutPath) || findRolloutPathById(tid);
  if (rolloutPath && fs.existsSync(rolloutPath)) {
    try {
      return parseCodexRolloutJsonl(fs.readFileSync(rolloutPath, 'utf8'), roots);
    } catch {
      return [];
    }
  }
  return [];
}

function readChildDetailsFromHistDb(histDb, child) {
  let conclusion = '';
  let mtimeMs = 0;
  let latestTurnStatus = '';
  let hasCompletedTurn = false;
  const touchedFiles = [];
  let verifiedByCommand = false;

  if (histDb) {
    try {
      const row = histDb
        .prepare(
          `SELECT item_json, created_at_ms
             FROM thread_items
            WHERE thread_id = ?
              AND item_type = 'agentMessage'
            ORDER BY CASE WHEN json_extract(item_json, '$.phase') = 'final_answer' THEN 0 ELSE 1 END ASC,
                     rollout_ordinal DESC
            LIMIT 1`
        )
        .get(child.id);
      if (row && row.item_json) {
        const obj = JSON.parse(row.item_json);
        conclusion = cleanSnippet(obj.text || '', 220);
        mtimeMs = Number(row.created_at_ms) || 0;
      }
    } catch {
      // Non-fatal
    }

    try {
      const turnRow = histDb
        .prepare(
          `SELECT status FROM thread_turns WHERE thread_id = ? ORDER BY rollout_ordinal DESC LIMIT 1`
        )
        .get(child.id);
      if (turnRow && turnRow.status) {
        latestTurnStatus = String(turnRow.status).toLowerCase();
      }
      const doneRow = histDb
        .prepare(
          `SELECT 1 AS ok FROM thread_turns WHERE thread_id = ? AND status = 'completed' LIMIT 1`
        )
        .get(child.id);
      if (doneRow) hasCompletedTurn = true;
    } catch {
      // thread_turns may be absent in minimal DBs
    }

    const childRoots = child.cwd ? [child.cwd] : [];
    try {
      const fcRows = histDb
        .prepare(
          `SELECT json_group_array(
                    json_object('path', json_extract(value, '$.path'))
                  ) AS paths_json
             FROM thread_items, json_each(item_json, '$.changes')
            WHERE thread_id = ?
              AND item_type = 'fileChange'
              AND lower(coalesce(json_extract(item_json, '$.status'), '')) NOT IN ('failed', 'declined', 'error')`
        )
        .all(child.id);
      for (const r of fcRows || []) {
        if (!r || !r.paths_json) continue;
        const arr = JSON.parse(r.paths_json);
        for (const it of arr || []) {
          if (!it || !it.path) continue;
          const rel = normalizeRelPath(String(it.path), childRoots[0] || '', childRoots);
          if (rel && !touchedFiles.includes(rel)) {
            touchedFiles.push(rel);
            if (touchedFiles.length >= 8) break;
          }
        }
        if (touchedFiles.length >= 8) break;
      }
    } catch {
      // Non-fatal
    }

    try {
      const cmdRows = histDb
        .prepare(
          `SELECT json_extract(item_json, '$.command') AS cmd,
                  json_extract(item_json, '$.status') AS st,
                  json_extract(item_json, '$.exitCode') AS ec
             FROM thread_items
            WHERE thread_id = ?
              AND item_type = 'commandExecution'
            LIMIT 40`
        )
        .all(child.id);
      for (const r of cmdRows || []) {
        if (!r || !r.cmd) continue;
        const st = String(r.st || '').toLowerCase();
        const isOk =
          st !== 'failed' &&
          st !== 'error' &&
          st !== 'declined' &&
          (r.ec === 0 || r.ec === null || r.ec === undefined);
        if (isOk && isVerificationCommand(unwrapShellCommand(r.cmd))) {
          verifiedByCommand = true;
          break;
        }
      }
    } catch {
      // Non-fatal
    }
  }

  if (!conclusion && child.rolloutPath && fs.existsSync(child.rolloutPath)) {
    try {
      const msgs = parseCodexRolloutJsonl(fs.readFileSync(child.rolloutPath, 'utf8'));
      for (let i = msgs.length - 1; i >= 0; i -= 1) {
        if (msgs[i].role === 'assistant' && msgs[i].content) {
          conclusion = cleanSnippet(msgs[i].content, 220);
          mtimeMs = Math.max(mtimeMs, Math.floor(fs.statSync(child.rolloutPath).mtimeMs));
          break;
        }
      }
    } catch {
      // Ignore
    }
  }

  return { conclusion, mtimeMs, latestTurnStatus, hasCompletedTurn, touchedFiles, verifiedByCommand };
}

function normalizeEdgeStatus(rawStatus, { hasConclusion = false, latestTurnStatus = '', hasCompletedTurn = false, updatedAtMs = 0 } = {}) {
  const s = String(rawStatus || '').trim().toLowerCase();
  if (s) {
    if (/error|fail/.test(s)) return 'error';
    if (/kill|cancel|abort/.test(s)) return 'killed';
    if (/wait|idle|pause/.test(s)) return 'waiting';
    if (/complete|done|finish|closed|resolved/.test(s)) return 'done';
    if (/run|active|work|open|pending|start/.test(s)) return 'running';
  }
  if (latestTurnStatus === 'inprogress' || latestTurnStatus === 'in_progress') return 'running';
  if (latestTurnStatus === 'failed' || latestTurnStatus === 'error') return 'error';
  if (latestTurnStatus === 'interrupted' || latestTurnStatus === 'aborted') return 'waiting';
  if (hasConclusion || hasCompletedTurn) return 'done';
  if (updatedAtMs > 0 && Date.now() - updatedAtMs > 120000) return 'done';
  return 'running';
}

export function readCodexChildThreads(threadId, opts = {}) {
  const tid = String(threadId || '').trim();
  if (!tid) return [];
  const stateDb = openReadOnlyDb(getStateDbPath());
  if (!stateDb) return [];

  let childMap;
  try {
    childMap = collectChildMetaFromStateDb(stateDb, tid, {
      extraChildIds: (opts && opts.extraChildIds) || [],
      includeText: true
    });
  } finally {
    stateDb.close();
  }

  const children = Array.from(childMap.values());
  if (children.length === 0) return [];

  // Open thread_history_1.sqlite AT MOST ONCE for all children (eliminates N+1 DB opens)
  const histDb = openReadOnlyDb(getHistoryDbPath());
  try {
    for (const child of children) {
      const det = readChildDetailsFromHistDb(histDb, child);
      child.conclusion = det.conclusion;
      if (det.mtimeMs > child.updatedAtMs) child.updatedAtMs = det.mtimeMs;
      child.touchedFiles = det.touchedFiles;
      child.verifiedByCommand = det.verifiedByCommand;
      child.status = normalizeEdgeStatus(child.edgeStatus, {
        hasConclusion: Boolean(det.conclusion),
        latestTurnStatus: det.latestTurnStatus,
        hasCompletedTurn: det.hasCompletedTurn,
        updatedAtMs: child.updatedAtMs
      });
    }
  } finally {
    if (histDb) histDb.close();
  }

  children.sort((a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0));
  return children;
}

export function readCodexParentThread(threadId) {
  const tid = String(threadId || '').trim();
  if (!tid) return null;
  const dbPath = getStateDbPath();
  const dbSig = statSqliteSig(dbPath);
  const cacheKey = `${dbPath}|${dbSig}|${tid}`;
  if (dbSig && parentCache.has(cacheKey)) {
    const val = parentCache.get(cacheKey);
    parentCache.delete(cacheKey);
    parentCache.set(cacheKey, val);
    return val;
  }

  const stateDb = openReadOnlyDb(dbPath);
  if (!stateDb) return null;
  try {
    let parentId = '';
    let memberName = '';

    try {
      const edge = stateDb
        .prepare(`SELECT parent_thread_id FROM thread_spawn_edges WHERE child_thread_id = ? LIMIT 1`)
        .get(tid);
      if (edge && edge.parent_thread_id) parentId = String(edge.parent_thread_id);
    } catch {
      // Ignore
    }

    let selfRow;
    try {
      selfRow = stateDb
        .prepare(
          `SELECT title, agent_nickname, agent_role, agent_path, attached_thread_parent_id, source
             FROM threads
            WHERE id = ?
            LIMIT 1`
        )
        .get(tid);
    } catch {
      selfRow = stateDb
        .prepare(
          `SELECT title, agent_nickname, agent_role, attached_thread_parent_id
             FROM threads
            WHERE id = ?
            LIMIT 1`
        )
        .get(tid);
    }
    if (selfRow) {
      if (!parentId && selfRow.attached_thread_parent_id) {
        parentId = String(selfRow.attached_thread_parent_id);
      }
      if (!parentId && selfRow.source) {
        try {
          const srcObj = JSON.parse(selfRow.source);
          const sp = srcObj && srcObj.subagent && srcObj.subagent.thread_spawn && srcObj.subagent.thread_spawn.parent_thread_id;
          if (typeof sp === 'string' && sp.trim()) parentId = sp.trim();
        } catch {
          // Ignore non-JSON source strings like 'vscode'
        }
      }
      const pathRole = selfRow.agent_path ? String(selfRow.agent_path).split('/').filter(Boolean).pop() || '' : '';
      memberName = cleanThreadTitle(selfRow.agent_nickname || selfRow.agent_role || pathRole || selfRow.title, 'subagent');
    }

    let result = null;
    if (parentId) {
      const parentRow = stateDb
        .prepare(`SELECT title, first_user_message FROM threads WHERE id = ? LIMIT 1`)
        .get(parentId);
      result = {
        coordinatorId: parentId,
        swarmTitle: parentRow ? cleanThreadTitle(parentRow.title || parentRow.first_user_message, parentId) : '',
        memberName: memberName || 'subagent'
      };
    }

    if (dbSig) {
      if (parentCache.size >= PARENT_CACHE_MAX) {
        const oldest = parentCache.keys().next().value;
        if (oldest !== undefined) parentCache.delete(oldest);
      }
      parentCache.set(cacheKey, result);
    }
    return result;
  } catch {
    return null;
  } finally {
    stateDb.close();
  }
}
