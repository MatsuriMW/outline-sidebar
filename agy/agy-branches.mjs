import fs from 'node:fs';
import path from 'node:path';
import { createLruCache } from '../lib/fs-utils.mjs';
import { clampParent, normalizeRelPath } from '../lib/outline-core.mjs';
import {
  indexCuratedNodesBySourceTurn,
  insertNodeAfterSubtree,
  renumberWithInheritedBranchTurns
} from '../lib/branch-utils.mjs';
import { stripMarkdownNoise } from '../lib/transcript-parser.mjs';

const TAIL_BYTES = 24576;
const REVERSE_SCAN_TTL_MS = 60000;
const REVERSE_SCAN_LIMIT = 20;

const childSignalCache = createLruCache(64);
const tailStatusCache = createLruCache(64);
const boardStatsCache = createLruCache(32);

function unwrapArg(val) {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (typeof parsed === 'string') return parsed;
    } catch {
      // Fallback cleanup
    }
  }
  return trimmed.replace(/^"|"$/g, '').replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\');
}

/**
 * Lightweight cached scan of a child conversation's `transcript.jsonl` to collect
 * touched files (`write_file` / `edit_file`) and blocking gate signals (`ask_question` / `RequestFeedback` / `ERROR_MESSAGE`).
 */
export function scanChildTranscriptSignals(transcriptPath, workspaceRoots = []) {
  const empty = { touchedFiles: [], gateStatus: '', gateReason: '' };
  if (!transcriptPath) return empty;
  const sig = statSig(transcriptPath);
  if (!sig) return empty;
  const roots = Array.isArray(workspaceRoots) ? workspaceRoots.filter(Boolean) : [];
  const cacheKey = `${transcriptPath}|${sig}|${roots.join(',')}`;
  const cachedSignal = childSignalCache.get(cacheKey);
  if (cachedSignal !== undefined) {
    return cachedSignal;
  }

  let text = '';
  try {
    text = fs.readFileSync(transcriptPath, 'utf8');
  } catch {
    return empty;
  }

  const touchedFiles = [];
  let lastExplicitUserIdx = -1;
  const lines = text.split(/\r?\n/);
  let gateStatus = '';
  let gateReason = '';

  const parsedEntries = [];
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (
      line.includes('"write_file"') ||
      line.includes('"edit_file"') ||
      line.includes('"ask_question"') ||
      line.includes('"ERROR_MESSAGE"') ||
      line.includes('"USER_EXPLICIT"')
    ) {
      try {
        const obj = JSON.parse(line);
        if (obj && typeof obj === 'object') {
          if (obj.type === 'USER_INPUT' && obj.source === 'USER_EXPLICIT') {
            lastExplicitUserIdx = parsedEntries.length;
          }
          parsedEntries.push(obj);
        }
      } catch {
        // Ignore malformed line
      }
    }
  }

  for (let i = 0; i < parsedEntries.length; i += 1) {
    const obj = parsedEntries[i];
    if (obj.type === 'ERROR_MESSAGE' && i === parsedEntries.length - 1) {
      gateStatus = 'error';
      gateReason = cleanSnippet(obj.error || obj.error_code || '子代理执行出错', 120) || '子代理执行出错';
      continue;
    }
    if (obj.type !== 'PLANNER_RESPONSE' || !Array.isArray(obj.tool_calls)) continue;
    for (const tc of obj.tool_calls) {
      if (!tc || typeof tc !== 'object') continue;
      const args = tc.args && typeof tc.args === 'object' ? tc.args : {};
      if (tc.name === 'write_file' || tc.name === 'edit_file') {
        const rawPath = unwrapArg(args.Path ?? args.path ?? '');
        if (rawPath) {
          const rel = normalizeRelPath(rawPath, roots[0] || '', roots);
          if (rel && !touchedFiles.includes(rel) && touchedFiles.length < 12) {
            touchedFiles.push(rel);
          }
        }
        if (tc.name === 'write_file' && args.ArtifactMetadata && i > lastExplicitUserIdx) {
          try {
            const meta = JSON.parse(unwrapArg(args.ArtifactMetadata));
            if (meta && meta.RequestFeedback === true) {
              gateStatus = 'needok';
              gateReason = cleanSnippet(meta.Summary || rawPath, 120) || '等待确认子代理方案';
            }
          } catch {
            // Ignore malformed metadata
          }
        }
      } else if (tc.name === 'ask_question' && i > lastExplicitUserIdx && i === parsedEntries.length - 1) {
        gateStatus = 'needok';
        try {
          const qs = JSON.parse(unwrapArg(args.questions));
          const q = Array.isArray(qs) && qs[0] && qs[0].question ? cleanSnippet(qs[0].question, 120) : '';
          gateReason = q || '等待回答子代理问题';
        } catch {
          gateReason = '等待回答子代理问题';
        }
      }
    }
  }

  const result = { touchedFiles, gateStatus, gateReason };
  childSignalCache.set(cacheKey, result);
  return result;
}

const reverseCache = {
  brainDir: '',
  brainMtimeMs: 0,
  at: 0,
  byMemberConvId: new Map()
};

function statSig(filePath) {
  try {
    if (!filePath || !fs.existsSync(filePath)) return '';
    const st = fs.statSync(filePath);
    return `${Math.floor(st.mtimeMs)}:${st.size}`;
  } catch {
    return '';
  }
}

function cleanSnippet(raw, maxLen = 220) {
  const s = stripMarkdownNoise(raw)
    .replace(/^\s*#{1,6}\s+/gm, '')
    .replace(/^\s*[-*•>]+\s+/gm, '')
    .replace(/^\s*@[a-z0-9_-]+\s*(\[done\])?\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!s) return '';
  return s.length > maxLen ? `${s.slice(0, maxLen)}…` : s;
}

export function formatShortModel(raw) {
  const s = String(raw || '').trim();
  if (!s || s === 'inherit') return '';
  const lower = s.toLowerCase();
  const effortMap = {
    xhigh: 'XH',
    high: 'H',
    medium: 'M',
    low: 'L',
    lite: 'Lite'
  };
  let family = '';
  if (lower.includes('neon')) family = 'Neon';
  else if (lower.includes('carbon')) family = 'Carbon';
  else if (lower.includes('helium')) family = 'Helium';
  else if (lower.includes('hydrogen')) family = 'Hydrogen';
  else if (lower.includes('opus')) family = 'Opus';
  else if (lower.includes('sonnet')) family = 'Sonnet';
  else if (lower.includes('flash_lite') || lower.includes('flash-lite')) return 'Flash Lite';
  else if (lower.includes('flash')) return 'Flash';
  else if (lower === 'pro') return 'Pro';

  if (family) {
    const effMatch = lower.match(/(?:^|[-_\s(])(xhigh|high|medium|low)(?:$|[-_\s)])/);
    const eff = effMatch ? ` ${effortMap[effMatch[1]]}` : '';
    return `${family}${eff}`;
  }
  return s.slice(0, 18);
}

/**
 * Read only the tail of a child conversation's transcript.jsonl to determine live status & latest reply.
 */
export function readTranscriptTailStatus(transcriptPath) {
  try {
    if (!transcriptPath) {
      return { exists: false, status: 'running', lastReply: '', mtimeMs: 0 };
    }
    const sig = statSig(transcriptPath);
    if (!sig) {
      return { exists: false, status: 'running', lastReply: '', mtimeMs: 0 };
    }
    const cacheKey = `${transcriptPath}|${sig}`;
    const cached = tailStatusCache.get(cacheKey);
    if (cached !== undefined) return { ...cached };
    const st = fs.statSync(transcriptPath);
    const start = Math.max(0, st.size - TAIL_BYTES);
    const len = st.size - start;
    let text = '';
    if (len > 0) {
      const fd = fs.openSync(transcriptPath, 'r');
      try {
        const buf = Buffer.alloc(len);
        fs.readSync(fd, buf, 0, len, start);
        text = buf.toString('utf8');
      } finally {
        fs.closeSync(fd);
      }
    }
    const rawLines = text.split(/\r?\n/);
    if (start > 0 && rawLines.length > 0) rawLines.shift(); // drop partial leading line

    const entries = [];
    for (const line of rawLines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const obj = JSON.parse(trimmed);
        if (obj && typeof obj === 'object') entries.push(obj);
      } catch {
        // Ignore partial trailing line
      }
    }

    let lastReply = '';
    for (let i = entries.length - 1; i >= 0; i -= 1) {
      if (entries[i].type === 'PLANNER_RESPONSE' && typeof entries[i].content === 'string') {
        const s = cleanSnippet(entries[i].content, 220);
        if (s) {
          lastReply = s;
          break;
        }
      }
    }

    let status = 'running';
    const last = entries[entries.length - 1];
    if (last) {
      if (last.type === 'ERROR_MESSAGE') {
        status = 'error';
      } else if (last.type === 'PLANNER_RESPONSE') {
        const hasTools = Array.isArray(last.tool_calls) && last.tool_calls.length > 0;
        if (!hasTools) status = 'done';
      } else if (last.type === 'GENERIC') {
        // Check whether the preceding planner step called swarm_wait
        for (let i = entries.length - 2; i >= 0; i -= 1) {
          if (entries[i].type === 'PLANNER_RESPONSE') {
            const tcs = Array.isArray(entries[i].tool_calls) ? entries[i].tool_calls : [];
            if (tcs.some((tc) => tc && tc.name === 'swarm_wait') && last.status === 'DONE') {
              status = 'waiting';
            }
            break;
          }
        }
      }
    }

    const result = { exists: true, status, lastReply, mtimeMs: Math.floor(st.mtimeMs) };
    tailStatusCache.set(cacheKey, result);
    return { ...result };
  } catch {
    return { exists: false, status: 'running', lastReply: '', mtimeMs: 0 };
  }
}

function getSwarmDir(brainDir, convId) {
  return path.join(brainDir, convId, '.system_generated', 'swarm');
}

function parseBoardStats(boardPath) {
  const sig = statSig(boardPath);
  if (!sig) return new Map();
  const cacheKey = `${boardPath}|${sig}`;
  const cached = boardStatsCache.get(cacheKey);
  if (cached !== undefined) return cached;
  const byMember = new Map();
  let text = '';
  try {
    text = fs.readFileSync(boardPath, 'utf8');
  } catch {
    return byMember;
  }
  const ensure = (name) => {
    const key = name.toLowerCase();
    if (!byMember.has(key)) {
      byMember.set(key, {
        brief: '',
        lastReport: '',
        hasDonePost: false,
        firstPostTime: 0,
        lastPostTime: 0,
        postCount: 0
      });
    }
    return byMember.get(key);
  };
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    let obj;
    try {
      obj = JSON.parse(line);
    } catch {
      continue;
    }
    if (!obj || typeof obj !== 'object') continue;
    const agent = String(obj.agent || '').trim();
    const postText = String(obj.text || '').trim();
    const ts = obj.time ? Date.parse(obj.time) : 0;

    if (agent && agent.toLowerCase() !== 'coordinator') {
      const m = ensure(agent);
      m.postCount += 1;
      m.awaitingReport = false;
      if (Number.isFinite(ts) && ts > 0) {
        if (!m.firstPostTime || ts < m.firstPostTime) m.firstPostTime = ts;
        if (ts > m.lastPostTime) m.lastPostTime = ts;
      }
      if (postText) {
        m.hasDonePost = /\[done\]/i.test(postText);
        m.lastReport = cleanSnippet(postText, 220);
      }
    }

    // Only an explicit brief starts a new assignment. Ordinary mentions can refer to other workers.
    const mentions = postText.match(/@([a-z0-9_-]+)/gi) || [];
    for (const [index, rawM] of mentions.entries()) {
      const target = rawM.slice(1).toLowerCase();
      if (!target || target === 'all' || target === 'coordinator' || target === agent.toLowerCase()) continue;
      const m = ensure(target);
      if (obj.kind === 'brief' && index === 0 && postText.startsWith(rawM)) {
        m.brief = cleanSnippet(postText, 260);
        m.hasDonePost = false;
        m.lastReport = '';
        m.lastPostTime = 0;
        m.awaitingReport = true;
      } else if (!m.brief && postText) {
        m.brief = cleanSnippet(postText, 260);
      }
      if (!m.firstPostTime && Number.isFinite(ts) && ts > 0) {
        m.firstPostTime = ts;
      }
    }
  }
  boardStatsCache.set(cacheKey, byMember);
  return byMember;
}

export function readSwarmParent(conversationId, brainDir) {
  if (!conversationId || !brainDir) return null;
  // Coordinators are never child workers; skip directory scanning completely.
  if (fs.existsSync(path.join(getSwarmDir(brainDir, conversationId), 'members.json'))) {
    return null;
  }
  const now = Date.now();
  let curBrainMtime = 0;
  try {
    if (fs.existsSync(brainDir)) {
      curBrainMtime = Math.floor(fs.statSync(brainDir).mtimeMs);
    }
  } catch {
    curBrainMtime = 0;
  }
  const cacheStale =
    reverseCache.brainDir !== brainDir ||
    reverseCache.brainMtimeMs !== curBrainMtime ||
    now - reverseCache.at > REVERSE_SCAN_TTL_MS;
  if (cacheStale) {
    const nextMap = new Map();
    try {
      if (fs.existsSync(brainDir)) {
        const dirs = fs
          .readdirSync(brainDir)
          .filter((d) => /^[0-9a-f-]{8,}$/i.test(d))
          .map((d) => {
            const membersPath = path.join(getSwarmDir(brainDir, d), 'members.json');
            if (!fs.existsSync(membersPath)) return null;
            try {
              return { d, membersPath, mtimeMs: fs.statSync(membersPath).mtimeMs };
            } catch {
              return null;
            }
          })
          .filter(Boolean)
          .sort((a, b) => b.mtimeMs - a.mtimeMs)
          .slice(0, REVERSE_SCAN_LIMIT);

        for (const item of dirs) {
          try {
            const data = JSON.parse(fs.readFileSync(item.membersPath, 'utf8'));
            const members = data && typeof data.members === 'object' ? data.members : {};
            for (const [name, info] of Object.entries(members)) {
              if (!info || info.role === 'coordinator' || !info.conversation_id) continue;
              nextMap.set(String(info.conversation_id), {
                coordinatorId: item.d,
                swarmTitle: String(data.title || ''),
                memberName: name
              });
            }
          } catch {
            // Skip malformed members.json
          }
        }
      }
    } catch {
      // Non-fatal
    }
    reverseCache.brainDir = brainDir;
    reverseCache.brainMtimeMs = curBrainMtime;
    reverseCache.at = now;
    reverseCache.byMemberConvId = nextMap;
  }
  return reverseCache.byMemberConvId.get(conversationId) || null;
}

export function readSwarmData(conversationId, brainDir, workspaceRoots = []) {
  if (!conversationId || !brainDir) return null;
  const swarmDir = getSwarmDir(brainDir, conversationId);
  const membersPath = path.join(swarmDir, 'members.json');
  if (!fs.existsSync(membersPath)) {
    const parent = readSwarmParent(conversationId, brainDir);
    return parent ? { isCoordinator: false, swarmParent: parent } : null;
  }

  let membersObj;
  try {
    membersObj = JSON.parse(fs.readFileSync(membersPath, 'utf8'));
  } catch {
    return null;
  }
  const membersMap = membersObj && typeof membersObj.members === 'object' ? membersObj.members : {};
  const boardStats = parseBoardStats(path.join(swarmDir, 'board.jsonl'));
  const workers = [];

  for (const [name, info] of Object.entries(membersMap)) {
    if (!info || typeof info !== 'object') continue;
    if (info.role === 'coordinator' || name === 'coordinator') continue;
    const wConvId = String(info.conversation_id || '');
    const bStat = boardStats.get(name.toLowerCase()) || {
      brief: '',
      lastReport: '',
      hasDonePost: false,
      firstPostTime: 0,
      lastPostTime: 0,
      postCount: 0
    };
    const childTranscriptPath = wConvId
      ? path.join(brainDir, wConvId, '.system_generated', 'logs', 'transcript.jsonl')
      : '';
    const tail = childTranscriptPath
      ? readTranscriptTailStatus(childTranscriptPath)
      : { exists: false, status: 'waiting', lastReply: '', mtimeMs: 0 };
    const childSignals = childTranscriptPath
      ? scanChildTranscriptSignals(childTranscriptPath, workspaceRoots)
      : { touchedFiles: [], gateStatus: '', gateReason: '' };

    const isKilled = Boolean(info.killed || info.phase === 'KILLED');
    let status;
    if (isKilled) {
      status = bStat.hasDonePost || bStat.lastReport ? 'done' : 'killed';
    } else if (childSignals.gateStatus === 'needok') {
      status = 'needok';
    } else if (childSignals.gateStatus === 'error') {
      status = 'error';
    } else if (bStat.hasDonePost && (!tail.exists || tail.status === 'waiting' || tail.status === 'done')) {
      status = 'done';
    } else if (bStat.awaitingReport && tail.status !== 'error') {
      status = 'running';
    } else if (tail.exists) {
      status = tail.status === 'done' ? 'waiting' : tail.status;
    } else {
      status = info.wake_mode === 'working' ? 'working' : 'waiting';
    }

    const wm = typeof info.workspace_mode === 'string' ? info.workspace_mode.trim() : '';
    const workspace = wm && wm !== 'inherit' ? wm : '';
    const conclusion = bStat.awaitingReport ? '' : bStat.lastReport || tail.lastReply || '';
    const wakeupAt = bStat.lastPostTime || tail.mtimeMs || 0;
    const unreadWakeup = Boolean(conclusion && (bStat.hasDonePost || status === 'done' || status === 'waiting'));

    workers.push({
      name,
      conversationId: wConvId,
      role: String(info.role || 'worker'),
      addedBy: String(info.added_by || 'coordinator'),
      model: formatShortModel(info.applied_model || info.model || info.desired_model || ''),
      workspace,
      status,
      gateReason: childSignals.gateReason || '',
      touchedFiles: childSignals.touchedFiles,
      brief: bStat.brief,
      conclusion,
      postCount: bStat.postCount || 0,
      firstPostTime: bStat.firstPostTime || 0,
      mtimeMs: tail.mtimeMs || bStat.lastPostTime || 0,
      unreadWakeup,
      wakeupSummary: conclusion,
      wakeupAt
    });
  }

  return {
    isCoordinator: true,
    title: String(membersObj.title || ''),
    workers
  };
}

export function computeBranchSig(conversationId, brainDir, existingNodes = []) {
  if (!conversationId || !brainDir) return '';
  const parts = [];
  const swarmDir = getSwarmDir(brainDir, conversationId);
  const mSig = statSig(path.join(swarmDir, 'members.json'));
  const bSig = statSig(path.join(swarmDir, 'board.jsonl'));
  if (mSig) parts.push(`sm:${mSig}`);
  if (bSig) parts.push(`sb:${bSig}`);

  const seen = new Set();
  for (const n of existingNodes || []) {
    const cid = n && n.branchMeta && n.branchMeta.conversationId;
    if (!cid || seen.has(cid)) continue;
    if (n.branchMeta.status === 'done' || n.branchMeta.status === 'killed') continue;
    seen.add(cid);
    const tSig = statSig(path.join(brainDir, cid, '.system_generated', 'logs', 'transcript.jsonl'));
    if (tSig) parts.push(`b:${cid}:${tSig}`);
  }
  return parts.join('|');
}

function makeBranchNode(seq, parentId, kind, title, fields) {
  const node = {
    id: `t${seq}`,
    turn: seq,
    parentId: parentId || null,
    kind,
    title: String(title || kind).replace(/\s+/g, ' ').trim().slice(0, 48),
    question: '',
    conclusion: String(fields.conclusion || '').trim().slice(0, 220),
    openItems: [],
    userPreview: String(fields.userPreview || '').trim().slice(0, 400),
    replyPreview: String(fields.replyPreview || fields.conclusion || '').trim().slice(0, 600),
    touchedFiles: Array.isArray(fields.touchedFiles) ? fields.touchedFiles.slice(0, 12) : [],
    commands: [],
    subagents: [],
    verifiedByCommand: false,
    isStale: false,
    staleFiles: [],
    pinned: false,
    importance: 0,
    source: 'branch',
    branchMeta: fields.branchMeta,
    createdAt: fields.createdAt || Date.now()
  };
  if (fields.gateReason) node.gateReason = String(fields.gateReason).trim().slice(0, 140);
  if (fields.unreadWakeup) {
    node.unreadWakeup = true;
    node.wakeupSummary = String(fields.wakeupSummary || fields.conclusion || '').trim().slice(0, 220);
    node.wakeupAt = Number(fields.wakeupAt) > 0 ? Number(fields.wakeupAt) : node.createdAt;
  }
  return node;
}

function matchWorkerToTurn(worker, turnNodes) {
  if (!Array.isArray(turnNodes) || turnNodes.length === 0) return null;
  const wLower = worker.name.toLowerCase();
  for (const tn of turnNodes) {
    const adds = Array.isArray(tn._swarmAdds) ? tn._swarmAdds : [];
    for (const add of adds) {
      const base = String(add.name || '').toLowerCase();
      if (!base) continue;
      if (wLower === base || wLower.startsWith(`${base}-`)) {
        return tn;
      }
    }
  }
  if (worker.firstPostTime > 0) {
    let best = null;
    for (const tn of turnNodes) {
      if (Number.isFinite(tn.createdAt) && tn.createdAt <= worker.firstPostTime + 5000) {
        best = tn;
      }
    }
    if (best) return best;
  }
  return turnNodes[turnNodes.length - 1];
}

/**
 * Takes transcript-derived turn nodes (which may carry transient `_subagentCalls` / `_swarmAdds`),
 * attaches live Subagent & Swarm child branch nodes directly under their launching turn, and strips transient fields.
 */
export function attachBranchNodes(turnNodes, { conversationId, brainDir, workspaceRoots = [] }) {
  const cleanTurns = (Array.isArray(turnNodes) ? turnNodes : []).map((n) => ({ ...n }));
  const swarm = readSwarmData(conversationId, brainDir, workspaceRoots);
  const swarmWorkers = swarm && swarm.isCoordinator ? swarm.workers : [];

  const resultNodes = [];
  let seq = 1;
  const placedTurnMap = new Map(); // original turn obj -> placed node

  // 1. Place each turn node followed immediately by its subagent branch nodes
  for (const tn of cleanTurns) {
    const subCalls = Array.isArray(tn._subagentCalls) ? tn._subagentCalls : [];
    const swarmAdds = Array.isArray(tn._swarmAdds) ? tn._swarmAdds : [];
    const placedTurn = { ...tn, id: `t${seq}`, turn: seq };
    delete placedTurn._subagentCalls;
    delete placedTurn._swarmAdds;
    resultNodes.push(placedTurn);
    placedTurnMap.set(tn, placedTurn);
    seq += 1;

    // Attach subagents launched in this turn
    const seenSubIds = new Set();
    for (const sub of subCalls) {
      const subConvId = String(sub.conversationId || '');
      const dedupeKey = subConvId || `${sub.role}:${sub.createdAt}`;
      if (seenSubIds.has(dedupeKey)) continue;
      seenSubIds.add(dedupeKey);

      const subTranscriptPath = subConvId
        ? path.join(brainDir, subConvId, '.system_generated', 'logs', 'transcript.jsonl')
        : '';
      const tail = subTranscriptPath
        ? readTranscriptTailStatus(subTranscriptPath)
        : { exists: false, status: 'done', lastReply: '', mtimeMs: 0 };
      const childSignals = subTranscriptPath
        ? scanChildTranscriptSignals(subTranscriptPath, workspaceRoots)
        : { touchedFiles: [], gateStatus: '', gateReason: '' };
      const status = childSignals.gateStatus === 'needok'
        ? 'needok'
        : childSignals.gateStatus === 'error'
          ? 'error'
          : sub.resultSummary
            ? 'done'
            : tail.exists
              ? tail.status
              : 'running';
      const summary = sub.resultSummary || tail.lastReply || '';
      const unreadWakeup = Boolean(summary && (status === 'done' || status === 'waiting'));
      const branchNode = makeBranchNode(seq, placedTurn.id, 'subagent', sub.role || sub.typeName || 'Subagent', {
        userPreview: sub.prompt || '',
        conclusion: summary,
        replyPreview: summary,
        touchedFiles: childSignals.touchedFiles,
        gateReason: childSignals.gateReason,
        unreadWakeup,
        wakeupSummary: summary,
        wakeupAt: tail.mtimeMs || sub.createdAt || Date.now(),
        createdAt: sub.createdAt || Date.now(),
        branchMeta: {
          kind: 'subagent',
          conversationId: subConvId,
          model: formatShortModel(sub.model),
          status,
          role: sub.role || sub.typeName || 'Subagent'
        }
      });
      resultNodes.push(branchNode);
      seq += 1;
    }

    // Re-attach transient swarmAdds onto lookup for step 2
    placedTurn._tmpSwarmAdds = swarmAdds;
  }

  // 2. Attach swarm workers (root workers under launching turn, nested helpers under addedBy parent worker)
  if (swarmWorkers.length > 0) {
    const workerNodeByName = new Map();
    const pending = [...swarmWorkers];
    const placedTurnList = cleanTurns.map((tn) => {
      const pt = placedTurnMap.get(tn);
      return { ...pt, _swarmAdds: pt._tmpSwarmAdds };
    });

    // Pass A: coordinator-added (root) workers
    const rootWorkers = pending.filter((w) => !w.addedBy || w.addedBy === 'coordinator');
    const nestedWorkers = pending.filter((w) => w.addedBy && w.addedBy !== 'coordinator');

    const insertWorkerNode = (w, parentId) => {
      const safeParent = clampParent(resultNodes, parentId);
      const branchNode = makeBranchNode(seq, safeParent, 'swarm', w.name, {
        userPreview: w.brief || '',
        conclusion: w.conclusion || '',
        replyPreview: w.conclusion || '',
        touchedFiles: w.touchedFiles || [],
        gateReason: w.gateReason || '',
        unreadWakeup: Boolean(w.unreadWakeup),
        wakeupSummary: w.wakeupSummary || w.conclusion || '',
        wakeupAt: w.wakeupAt || w.mtimeMs || 0,
        createdAt: w.firstPostTime || w.mtimeMs || Date.now(),
        branchMeta: {
          kind: 'swarm',
          conversationId: w.conversationId || '',
          model: w.model || '',
          ...(w.workspace ? { workspace: w.workspace } : {}),
          status: w.status,
          role: w.role,
          addedBy: w.addedBy,
          ...(w.postCount ? { postCount: w.postCount } : {}),
          ...(w.firstPostTime ? { firstPostTime: w.firstPostTime } : {})
        }
      });
      // Insert right after parent's existing subtree to keep display order natural
      insertNodeAfterSubtree(resultNodes, safeParent, branchNode);
      workerNodeByName.set(w.name, branchNode);
      seq += 1;
    };

    for (const w of rootWorkers) {
      const targetTurn = matchWorkerToTurn(w, placedTurnList);
      insertWorkerNode(w, targetTurn ? targetTurn.id : null);
    }

    // Pass B: nested helper workers (up to MAX_DEPTH = 2, guarded against cycles)
    let progressed = true;
    const remaining = [...nestedWorkers];
    while (remaining.length > 0 && progressed) {
      progressed = false;
      for (let i = 0; i < remaining.length; ) {
        const w = remaining[i];
        const parentWorker = workerNodeByName.get(w.addedBy);
        if (parentWorker) {
          insertWorkerNode(w, parentWorker.id);
          remaining.splice(i, 1);
          progressed = true;
        } else {
          i += 1;
        }
      }
    }
    // Any orphaned/cyclic nested worker attaches to its matched turn or last turn
    for (const w of remaining) {
      const targetTurn = matchWorkerToTurn(w, placedTurnList);
      insertWorkerNode(w, targetTurn ? targetTurn.id : null);
    }
  }

  // Strip temporary lookup fields & keep real turn numbers consecutive (branches inherit parent turn)
  return renumberWithInheritedBranchTurns(resultNodes);
}

/**
 * Re-attaches branch nodes onto an existing curated/refined session tree without losing hierarchy or pins.
 */
export function mergeBranchesIntoCuratedNodes(curatedNodes, transcriptTurnNodes, { conversationId, brainDir, workspaceRoots = [] }) {
  const baseNodes = (Array.isArray(curatedNodes) ? curatedNodes : []).filter(
    (n) => n && n.kind !== 'subagent' && n.kind !== 'swarm'
  );
  const fullWithBranches = attachBranchNodes(transcriptTurnNodes, { conversationId, brainDir, workspaceRoots });
  const freshBranches = fullWithBranches.filter((n) => n.kind === 'subagent' || n.kind === 'swarm');
  if (freshBranches.length === 0) return baseNodes;

  // Map transcript turn node id -> { origTurn, titleKey }
  const turnMetaById = new Map();
  for (const n of fullWithBranches) {
    if (n.kind !== 'subagent' && n.kind !== 'swarm') {
      turnMetaById.set(n.id, {
        origTurn: n.turn,
        titleKey: String(n.title || '').trim().toLowerCase().slice(0, 20)
      });
    }
  }
  const branchById = new Map(freshBranches.map((b) => [b.id, b]));
  const { baseById, baseIdBySourceTurn, baseIdByKey, fallbackParentId, maxSeq: initMaxSeq } =
    indexCuratedNodesBySourceTurn(baseNodes);

  const out = [...baseNodes];
  let maxSeq = initMaxSeq;

  const remappedBranchId = new Map();
  const branchTurnById = new Map();
  for (const b of freshBranches) {
    let targetParent = null;
    if (b.parentId && remappedBranchId.has(b.parentId)) {
      targetParent = remappedBranchId.get(b.parentId);
    } else if (b.parentId && branchById.has(b.parentId)) {
      targetParent = fallbackParentId;
    } else if (b.parentId && turnMetaById.has(b.parentId)) {
      const meta = turnMetaById.get(b.parentId);
      targetParent =
        baseIdBySourceTurn.get(meta.origTurn) ||
        baseIdByKey.get(meta.titleKey) ||
        fallbackParentId;
    } else {
      targetParent = fallbackParentId;
    }
    const safeParent = clampParent(out, targetParent);
    const parentNode = safeParent ? baseById.get(safeParent) : null;
    const inheritedTurn =
      (safeParent && branchTurnById.get(safeParent)) ||
      (parentNode && parentNode.turn) ||
      0;
    const newId = `t${++maxSeq}`;
    remappedBranchId.set(b.id, newId);
    branchTurnById.set(newId, inheritedTurn);
    const cloned = {
      ...b,
      id: newId,
      parentId: safeParent,
      turn: inheritedTurn
    };
    out.push(cloned);
  }

  return out;
}
