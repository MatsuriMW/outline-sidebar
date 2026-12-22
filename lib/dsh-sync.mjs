import path from 'node:path';
import {
  clampParent,
  extractMessageText,
  isRealUserMessage,
  normalizeRelPath,
  stripMarkdownNoise
} from './outline-core.mjs';
import {
  indexCuratedNodesBySourceTurn,
  insertNodeAfterSubtree,
  renumberWithInheritedBranchTurns
} from './branch-utils.mjs';
import { parseDshMessagesWithSignals } from './parsers/dsh-transcript.mjs';

export { parseDshMessages, parseDshMessagesWithSignals } from './parsers/dsh-transcript.mjs';

function cleanSnippet(raw, maxLen = 220) {
  const s = stripMarkdownNoise(raw)
    .replace(/^\s*#{1,6}\s+/gm, '')
    .replace(/^\s*[-*•>]+\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!s) return '';
  return s.length > maxLen ? `${s.slice(0, maxLen)}…` : s;
}

export function formatShortModel(raw) {
  const s = String(raw || '').trim();
  if (!s || s === 'inherit') return '';
  const lower = s.toLowerCase();
  if (lower.includes('deepseek-v4-pro') || lower.includes('v4-pro')) return 'V4 Pro';
  if (lower.includes('deepseek-v4-flash') || lower.includes('v4-flash')) return 'V4 Flash';
  if (lower.includes('deepseek-flash') || lower === 'flash') return 'Flash';
  if (lower.includes('deepseek-reasoner') || lower.includes('r1')) return 'Reasoner';
  if (lower.includes('deepseek-chat') || lower.includes('v3')) return 'Chat';
  if (lower.includes('sonnet')) return 'Sonnet';
  if (lower.includes('opus')) return 'Opus';
  if (lower.includes('haiku')) return 'Haiku';
  return s.slice(0, 18);
}

function mapChildActivityStatus(activity, lastReply) {
  const act = String(activity || '').toLowerCase();
  if (act === 'running' || act === 'working') return 'running';
  if (act === 'error' || act === 'failed') return 'error';
  if (act === 'cancelled' || act === 'aborted' || act === 'killed') return 'killed';
  return lastReply ? 'done' : 'waiting';
}

function extractSettledWakeupTimes(parentEvents = []) {
  const byIdOrLabel = new Map();
  if (!Array.isArray(parentEvents)) return byIdOrLabel;
  for (const ev of parentEvents) {
    if (!ev || typeof ev !== 'object') continue;
    const t = String(ev.type || '');
    if (t !== 'subagent-settled' && t !== 'job/settled') continue;
    const evTime = Number.isFinite(ev.time) ? ev.time : 0;
    if (evTime <= 0) continue;
    const data = ev.data && typeof ev.data === 'object' ? ev.data : {};
    for (const rawKey of [data.sessionId, data.childSessionId, data.subagentId, data.jobId, data.label]) {
      const k = typeof rawKey === 'string' ? rawKey.trim() : '';
      if (k) {
        const prev = byIdOrLabel.get(k) || 0;
        if (evTime > prev) byIdOrLabel.set(k, evTime);
      }
    }
  }
  return byIdOrLabel;
}

function inspectChildSession(sessionsService, childId, parentCwd = '') {
  const empty = { parentSession: '', brief: '', lastReply: '', model: '', workspace: '', touchedFiles: [], pendingGateReason: '', lastEventTime: 0 };
  if (!sessionsService || typeof sessionsService.get !== 'function' || !childId) {
    return empty;
  }
  try {
    const child = sessionsService.get(childId);
    if (!child) return empty;
    const parentSession = (child.header && child.header.parentSession) || '';
    const childCwd = (child.header && typeof child.header.cwd === 'string' && child.header.cwd) || (typeof child.cwd === 'string' ? child.cwd : '');
    const workspace =
      childCwd && parentCwd && path.resolve(childCwd) !== path.resolve(parentCwd)
        ? path.basename(childCwd)
        : '';
    const msgs = typeof child.deriveMessages === 'function' ? child.deriveMessages() : [];
    const childEvents = typeof child.snapshotEvents === 'function' ? child.snapshotEvents() : [];
    const roots = childCwd ? [childCwd] : parentCwd ? [parentCwd] : [];
    const parsed = parseDshMessagesWithSignals(msgs, roots, childEvents);
    const touchedFiles = [];
    for (const pm of parsed.messages) {
      if (pm && pm.evidence && Array.isArray(pm.evidence.touchedFiles)) {
        for (const f of pm.evidence.touchedFiles) {
          if (f && !touchedFiles.includes(f) && touchedFiles.length < 12) {
            touchedFiles.push(f);
          }
        }
      }
    }
    let brief = '';
    let lastReply = '';
    for (const m of Array.isArray(msgs) ? msgs : []) {
      if (!m) continue;
      if (!brief && isRealUserMessage(m)) {
        brief = cleanSnippet(extractMessageText(m), 400);
      }
      if (m.role === 'assistant') {
        const s = cleanSnippet(extractMessageText(m), 220);
        if (s) lastReply = s;
      }
    }
    let model = '';
    if (typeof child.requestContext === 'function') {
      const rc = child.requestContext();
      if (rc && rc.model) model = String(rc.model);
    }
    return {
      parentSession,
      brief,
      lastReply,
      model,
      workspace,
      touchedFiles,
      pendingGateReason: parsed.pendingGateReason || '',
      lastEventTime: parsed.lastEventTime || 0
    };
  } catch {
    return empty;
  }
}

function makeBranchNode(seq, parentId, title, fields) {
  const conclusion = String(fields.conclusion || '').trim().slice(0, 220);
  const createdAt = fields.createdAt || Date.now();
  const node = {
    id: `t${seq}`,
    turn: seq,
    parentId: parentId || null,
    kind: fields.kind === 'swarm' ? 'swarm' : 'subagent',
    title: String(title || 'subagent').replace(/\s+/g, ' ').trim().slice(0, 48),
    question: '',
    conclusion,
    openItems: Array.isArray(fields.openItems) ? fields.openItems.slice(0, 6) : [],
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
    createdAt
  };
  if (fields.gateReason) node.gateReason = String(fields.gateReason).trim().slice(0, 140);
  if (fields.unreadWakeup) {
    node.unreadWakeup = true;
    node.wakeupSummary = String(fields.wakeupSummary || conclusion).trim().slice(0, 220);
    node.wakeupAt = Number(fields.wakeupAt) > 0 ? Number(fields.wakeupAt) : createdAt;
  }
  return node;
}

export function extractAgentTeamTasks(agentTeam) {
  if (!agentTeam || !agentTeam.enabled || !Array.isArray(agentTeam.tasks)) return [];
  return agentTeam.tasks.filter((t) => t && t.id && t.status !== 'deleted');
}

function mapTeamTaskStatus(status) {
  const s = String(status || '').toLowerCase();
  if (s === 'in_progress') return 'running';
  if (s === 'completed') return 'done';
  return 'waiting';
}

/**
 * Attach DSH child subagent sessions (from `subagents.listDescendants`), optional Agent Team
 * tasks (from `agentTeam` projection), and/or tool-call `_subagentCalls` under their turns.
 */
export function attachDshBranches(turnNodes, { sessionId = '', descendants = [], sessionsService = null, agentTeam = null, parentCwd = '', parentEvents = [] } = {}) {
  const cleanTurns = (Array.isArray(turnNodes) ? turnNodes : []).map((n) => ({ ...n }));
  const settledTimes = extractSettledWakeupTimes(parentEvents);
  const childEntries = (Array.isArray(descendants) ? descendants : []).filter(
    (entry) =>
      entry &&
      entry.kind === 'child' &&
      entry.id &&
      !(entry.label && String(entry.label).startsWith('Side: '))
  );

  const resultNodes = [];
  let seq = 1;
  const placedTurns = [];

  for (const tn of cleanTurns) {
    const subCalls = Array.isArray(tn._subagentCalls) ? tn._subagentCalls : [];
    const placed = { ...tn, id: `t${seq}`, turn: seq };
    delete placed._subagentCalls;
    delete placed._swarmAdds;
    resultNodes.push(placed);
    placedTurns.push({ node: placed, subCalls });
    seq += 1;
  }

  const matchedCallKeys = new Set();
  const branchNodeBySessionId = new Map();

  const findTargetTurnForChild = (entry, childInfo) => {
    const labelLower = String(entry.label || '').trim().toLowerCase();
    for (let i = 0; i < placedTurns.length; i += 1) {
      const { node, subCalls } = placedTurns[i];
      for (let j = 0; j < subCalls.length; j += 1) {
        const sc = subCalls[j];
        const scName = String(sc.name || sc.role || '').trim().toLowerCase();
        if (labelLower && scName && (scName === labelLower || labelLower.startsWith(`${scName}-`))) {
          matchedCallKeys.add(`${i}:${j}`);
          return { parentNode: node, call: sc };
        }
      }
    }
    const createdAt = Number(entry.createdAt || entry.startedAt || 0);
    if (createdAt > 0) {
      let best = null;
      for (const pt of placedTurns) {
        if (Number.isFinite(pt.node.createdAt) && pt.node.createdAt <= createdAt + 5000) {
          best = pt.node;
        }
      }
      if (best) return { parentNode: best, call: null };
    }
    if (childInfo && childInfo.parentSession && branchNodeBySessionId.has(childInfo.parentSession)) {
      return { parentNode: branchNodeBySessionId.get(childInfo.parentSession), call: null };
    }
    return { parentNode: placedTurns.length > 0 ? placedTurns[placedTurns.length - 1].node : null, call: null };
  };

  // Pass A: real descendant sessions
  const preparedChildren = childEntries.map((entry) => ({
    entry,
    info: inspectChildSession(sessionsService, entry.id, parentCwd)
  }));
  const pendingChildren = [...preparedChildren];
  let progressed = true;
  while (pendingChildren.length > 0 && progressed) {
    progressed = false;
    for (let i = 0; i < pendingChildren.length; ) {
      const { entry, info } = pendingChildren[i];
      const explicitParent = entry.parentSessionId || entry.parentId || info.parentSession || sessionId;
      const isNested = explicitParent && explicitParent !== sessionId && preparedChildren.some((c) => c.entry.id === explicitParent);
      if (isNested && !branchNodeBySessionId.has(explicitParent)) {
        i += 1;
        continue;
      }
      const target = isNested
        ? { parentNode: branchNodeBySessionId.get(explicitParent), call: null }
        : findTargetTurnForChild(entry, info);
      const safeParent = clampParent(resultNodes, target.parentNode ? target.parentNode.id : null);
      const lastReply = info.lastReply || (target.call && target.call.resultSummary) || '';
      const status = info.pendingGateReason
        ? 'needok'
        : mapChildActivityStatus(entry.activity, lastReply);
      const rawModel = entry.agentModel || entry.model || (target.call && target.call.model) || info.model || '';
      const title = entry.label || (target.call && (target.call.name || target.call.role)) || String(entry.id).slice(0, 12);
      const settledAt =
        settledTimes.get(String(entry.id)) ||
        (entry.label ? settledTimes.get(String(entry.label)) : 0) ||
        info.lastEventTime ||
        0;
      const unreadWakeup = Boolean(lastReply && (settledAt > 0 || status === 'done'));
      const branchNode = makeBranchNode(seq, safeParent, title, {
        userPreview: info.brief || (target.call && target.call.prompt) || '',
        conclusion: lastReply,
        replyPreview: lastReply,
        touchedFiles: info.touchedFiles,
        gateReason: info.pendingGateReason,
        unreadWakeup,
        wakeupSummary: lastReply,
        wakeupAt: settledAt,
        createdAt: Number(entry.createdAt || (target.call && target.call.createdAt) || Date.now()),
        branchMeta: {
          kind: 'subagent',
          sessionId: String(entry.id),
          conversationId: String(entry.id),
          parentSessionId: String(explicitParent || sessionId),
          mode: String(entry.mode || 'continuable'),
          model: formatShortModel(rawModel),
          ...(info.workspace ? { workspace: info.workspace } : {}),
          status,
          role: String(title)
        }
      });
      insertNodeAfterSubtree(resultNodes, safeParent, branchNode);
      branchNodeBySessionId.set(String(entry.id), branchNode);
      seq += 1;
      pendingChildren.splice(i, 1);
      progressed = true;
    }
  }
  for (const { entry, info } of pendingChildren) {
    const target = findTargetTurnForChild(entry, info);
    const safeParent = clampParent(resultNodes, target.parentNode ? target.parentNode.id : null);
    const lastReply = info.lastReply || '';
    const status = info.pendingGateReason
      ? 'needok'
      : mapChildActivityStatus(entry.activity, lastReply);
    const title = entry.label || String(entry.id).slice(0, 12);
    const settledAt =
      settledTimes.get(String(entry.id)) ||
      (entry.label ? settledTimes.get(String(entry.label)) : 0) ||
      info.lastEventTime ||
      0;
    const unreadWakeup = Boolean(lastReply && (settledAt > 0 || status === 'done'));
    const branchNode = makeBranchNode(seq, safeParent, title, {
      userPreview: info.brief || '',
      conclusion: lastReply,
      replyPreview: lastReply,
      touchedFiles: info.touchedFiles,
      gateReason: info.pendingGateReason,
      unreadWakeup,
      wakeupSummary: lastReply,
      wakeupAt: settledAt,
      createdAt: Number(entry.createdAt || Date.now()),
      branchMeta: {
        kind: 'subagent',
        sessionId: String(entry.id),
        conversationId: String(entry.id),
        parentSessionId: String(sessionId),
        mode: String(entry.mode || 'continuable'),
        model: formatShortModel(entry.agentModel || entry.model || info.model || ''),
        ...(info.workspace ? { workspace: info.workspace } : {}),
        status,
        role: String(title)
      }
    });
    insertNodeAfterSubtree(resultNodes, safeParent, branchNode);
    branchNodeBySessionId.set(String(entry.id), branchNode);
    seq += 1;
  }

  // Pass B: fallback lightweight branch nodes for unmatched tool-call subagents
  for (let i = 0; i < placedTurns.length; i += 1) {
    const { node, subCalls } = placedTurns[i];
    for (let j = 0; j < subCalls.length; j += 1) {
      if (matchedCallKeys.has(`${i}:${j}`)) continue;
      const sc = subCalls[j];
      const title = sc.name || sc.role || 'subagent';
      const safeParent = clampParent(resultNodes, node.id);
      const branchNode = makeBranchNode(seq, safeParent, title, {
        userPreview: sc.prompt || '',
        conclusion: sc.resultSummary || '',
        replyPreview: sc.resultSummary || '',
        createdAt: sc.createdAt || Date.now(),
        branchMeta: {
          kind: 'subagent',
          sessionId: sc.sessionId || '',
          conversationId: sc.conversationId || '',
          parentSessionId: String(sessionId),
          mode: 'continuable',
          model: formatShortModel(sc.model || ''),
          status: sc.resultSummary ? 'done' : 'waiting',
          role: String(title)
        }
      });
      insertNodeAfterSubtree(resultNodes, safeParent, branchNode);
      seq += 1;
    }
  }

  // Pass C: Agent Team shared tasks (mapped as `kind: 'swarm'` branch nodes)
  const teamTasks = extractAgentTeamTasks(agentTeam);
  for (const task of teamTasks) {
    const ownerId = task.ownerId ? String(task.ownerId) : '';
    const ownerName = task.ownerName ? String(task.ownerName) : '';
    const latestTurnId = placedTurns.length > 0 ? placedTurns[placedTurns.length - 1].node.id : null;
    const rawParent = ownerId && branchNodeBySessionId.has(ownerId)
      ? branchNodeBySessionId.get(ownerId).id
      : latestTurnId;
    const safeParent = clampParent(resultNodes, rawParent);
    const writeScopes = Array.isArray(task.writeScopes)
      ? task.writeScopes.map((w) => normalizeRelPath(String(w), '') || String(w)).filter(Boolean)
      : [];
    const blocked = task.status === 'pending' && task.ready === false;
    const blockedBy = Array.isArray(task.blockedBy) ? task.blockedBy.map(String).filter(Boolean) : [];
    const openItems = blocked && blockedBy.length > 0 ? [`等待前置任务：${blockedBy.join(', ')}`] : [];
    const desc = cleanSnippet(task.description || '', 360) || (writeScopes.length > 0 ? `范围：${writeScopes.join(', ')}` : '');
    const conclusion =
      task.status === 'completed'
        ? (ownerName ? `${ownerName} 已完成` : '已完成')
        : (ownerName ? `负责：${ownerName}` : '');
    const teamNode = makeBranchNode(seq, safeParent, task.subject || task.id, {
      kind: 'swarm',
      userPreview: desc,
      conclusion,
      replyPreview: desc || conclusion,
      touchedFiles: writeScopes,
      openItems,
      createdAt: Date.now(),
      branchMeta: {
        kind: 'swarm',
        taskId: String(task.id),
        sessionId: ownerId,
        conversationId: ownerId,
        parentSessionId: String(sessionId),
        mode: 'continuable',
        model: '',
        status: mapTeamTaskStatus(task.status),
        role: ownerName || 'team',
        blocked
      }
    });
    insertNodeAfterSubtree(resultNodes, safeParent, teamNode);
    seq += 1;
  }

  return renumberWithInheritedBranchTurns(resultNodes);
}

/**
 * Re-attaches live DSH branch nodes onto an existing curated/refined tree without losing pins or hierarchy.
 */
export function mergeDshBranchesIntoCuratedNodes(
  curatedNodes,
  transcriptTurnNodes,
  { sessionId = '', descendants = [], sessionsService = null, agentTeam = null, parentCwd = '', parentEvents = [] } = {}
) {
  const baseNodes = (Array.isArray(curatedNodes) ? curatedNodes : []).filter(
    (n) => n && n.kind !== 'subagent' && n.kind !== 'swarm'
  );
  const fullWithBranches = attachDshBranches(transcriptTurnNodes, {
    sessionId,
    descendants,
    sessionsService,
    agentTeam,
    parentCwd,
    parentEvents
  });
  const freshBranches = fullWithBranches.filter((n) => n.kind === 'subagent' || n.kind === 'swarm');
  if (freshBranches.length === 0) return baseNodes;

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
    out.push({
      ...b,
      id: newId,
      parentId: safeParent,
      turn: inheritedTurn
    });
  }
  return out;
}

/**
 * O(1) cache-invalidation signature for DSH sessions.
 */
export function computeDshSyncSig(dshSession, descendants = [], agentTeam = null) {
  if (!dshSession || typeof dshSession !== 'object') return '';
  const parts = [];
  if (Number.isFinite(dshSession.seq)) {
    parts.push(`seq:${dshSession.seq}`);
  } else if (typeof dshSession.deriveMessages === 'function') {
    const msgs = dshSession.deriveMessages();
    const list = Array.isArray(msgs) ? msgs : [];
    const last = list[list.length - 1];
    const lastLen = last ? extractMessageText(last).length : 0;
    parts.push(`m:${list.length}:${lastLen}`);
  } else {
    return '';
  }
  if (typeof dshSession.activity === 'string' && dshSession.activity) {
    parts.push(`act:${dshSession.activity}`);
  }
  const childParts = (Array.isArray(descendants) ? descendants : [])
    .filter((d) => d && d.kind === 'child' && d.id && !(d.label && String(d.label).startsWith('Side: ')))
    .map((d) => `${String(d.id).slice(0, 8)}:${String(d.activity || '')}`);
  if (childParts.length > 0) parts.push(`b:${childParts.join(',')}`);
  const teamTasks = extractAgentTeamTasks(agentTeam);
  if (teamTasks.length > 0) {
    parts.push(
      `t:${teamTasks.map((t) => `${t.id}:${t.revision || 0}:${t.status || ''}:${t.ownerId || ''}`).join(',')}`
    );
  }
  return parts.join('|');
}
