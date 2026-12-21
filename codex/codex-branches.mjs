import { clampParent } from '../lib/outline-core.mjs';
import { probeCodexThreadSync, readCodexChildThreads } from './codex-db.mjs';

export function formatCodexShortModel(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const m = s.match(/^gpt-([0-9]+(?:\.[0-9]+)?)-([a-z0-9]+)/i);
  if (m) {
    const family = m[2].charAt(0).toUpperCase() + m[2].slice(1);
    return `${m[1]} ${family}`;
  }
  return s.slice(0, 18);
}

export function computeCodexBranchSig(threadId) {
  return probeCodexThreadSync(threadId).branchSig;
}

function collectCollabCallsFromTurns(turnNodes) {
  const callsByChildId = new Map();
  const list = Array.isArray(turnNodes) ? turnNodes : [];
  for (let idx = 0; idx < list.length; idx += 1) {
    const tn = list[idx];
    if (!tn || !Array.isArray(tn._subagentCalls)) continue;
    const turnNum = Number.isFinite(tn.turn) && tn.turn > 0 ? tn.turn : idx + 1;
    for (const sc of tn._subagentCalls) {
      if (!sc || !sc.conversationId) continue;
      const cid = String(sc.conversationId).trim();
      if (!cid) continue;
      const prev = callsByChildId.get(cid);
      if (!prev) {
        callsByChildId.set(cid, {
          conversationId: cid,
          turn: turnNum,
          turnId: tn.id || null,
          tool: sc.tool || '',
          brief: sc.brief || '',
          agentPath: sc.agentPath || '',
          agentStatus: sc.agentStatus || '',
          agentSummary: sc.agentSummary || ''
        });
      } else {
        if (!prev.brief && sc.brief) prev.brief = sc.brief;
        if (!prev.agentPath && sc.agentPath) prev.agentPath = sc.agentPath;
        if (!prev.tool && sc.tool) prev.tool = sc.tool;
        if (sc.agentStatus) prev.agentStatus = sc.agentStatus;
        if (sc.agentSummary) prev.agentSummary = sc.agentSummary;
      }
    }
  }
  return callsByChildId;
}

function normalizeCollabStatus(rawStatus, hasSummary) {
  const s = String(rawStatus || '').trim().toLowerCase();
  if (!s) return hasSummary ? 'done' : 'running';
  if (/error|fail/.test(s)) return 'error';
  if (/kill|cancel|abort|closed/.test(s)) return 'killed';
  if (/wait|idle|pause/.test(s)) return 'waiting';
  if (/complete|done|finish|resolved/.test(s)) return 'done';
  if (/run|active|work|open|pending|start/.test(s)) return 'running';
  return hasSummary ? 'done' : 'running';
}

function mergeChildrenWithCollabCalls(threadId, turnNodes) {
  const collabCalls = collectCollabCallsFromTurns(turnNodes);
  const extraChildIds = Array.from(collabCalls.keys());
  const dbChildren = readCodexChildThreads(threadId, { extraChildIds });
  const seen = new Set();
  const merged = [];

  for (const ch of dbChildren) {
    seen.add(ch.id);
    const call = collabCalls.get(ch.id);
    if (call) {
      const pathRole = call.agentPath ? call.agentPath.split('/').filter(Boolean).pop() || '' : '';
      merged.push({
        ...ch,
        brief: ch.brief || call.brief || '',
        conclusion: ch.conclusion || call.agentSummary || '',
        role: ch.role && ch.role !== 'subagent' ? ch.role : pathRole || ch.role || 'subagent',
        agentPath: ch.agentPath || call.agentPath || '',
        title:
          ch.title && ch.title !== ch.id
            ? ch.title
            : pathRole || (call.brief ? call.brief.slice(0, 48) : ch.title),
        status: call.agentStatus && !ch.edgeStatus ? normalizeCollabStatus(call.agentStatus, Boolean(ch.conclusion || call.agentSummary)) : ch.status,
        _launchTurn: call.turn
      });
    } else {
      merged.push(ch);
    }
  }

  // Synthesize lightweight branch entries for collab calls not yet persisted in state_5.sqlite
  for (const [cid, call] of collabCalls.entries()) {
    if (seen.has(cid)) continue;
    const pathRole = call.agentPath ? call.agentPath.split('/').filter(Boolean).pop() || '' : '';
    const title = pathRole || (call.brief ? call.brief.slice(0, 48) : `subagent ${cid.slice(0, 8)}`);
    merged.push({
      id: cid,
      title,
      brief: call.brief || '',
      conclusion: call.agentSummary || '',
      role: pathRole || call.tool || 'subagent',
      agentPath: call.agentPath || '',
      model: '',
      touchedFiles: [],
      verifiedByCommand: false,
      status: normalizeCollabStatus(call.agentStatus, Boolean(call.agentSummary)),
      createdAtMs: 0,
      updatedAtMs: 0,
      _launchTurn: call.turn
    });
  }

  return merged;
}

function makeBranchNode(seq, parentId, child) {
  return {
    id: `t${seq}`,
    turn: seq,
    parentId: parentId || null,
    kind: 'subagent',
    title: String(child.title || child.role || 'Subagent').replace(/\s+/g, ' ').trim().slice(0, 48),
    question: '',
    conclusion: String(child.conclusion || '').trim().slice(0, 220),
    openItems: [],
    userPreview: String(child.brief || '').trim().slice(0, 400),
    replyPreview: String(child.conclusion || '').trim().slice(0, 600),
    touchedFiles: Array.isArray(child.touchedFiles) ? child.touchedFiles.slice(0, 8) : [],
    commands: [],
    subagents: [],
    verifiedByCommand: Boolean(child.verifiedByCommand),
    isStale: false,
    staleFiles: [],
    pinned: false,
    importance: 0,
    source: 'branch',
    branchMeta: {
      kind: 'subagent',
      conversationId: child.id,
      model: formatCodexShortModel(child.model),
      status: child.status,
      role: child.role || 'subagent',
      ...(child.agentPath ? { agentPath: child.agentPath } : {})
    },
    createdAt: child.createdAtMs || child.updatedAtMs || Date.now()
  };
}

function matchChildToTurn(child, turnNodes) {
  if (!Array.isArray(turnNodes) || turnNodes.length === 0) return null;
  if (Number.isFinite(child._launchTurn) && child._launchTurn > 0) {
    const exact = turnNodes.find((tn) => tn && tn.turn === child._launchTurn);
    if (exact) return exact;
  }
  if (child.createdAtMs > 0) {
    let best = null;
    for (const tn of turnNodes) {
      if (Number.isFinite(tn.createdAt) && tn.createdAt <= child.createdAtMs + 5000) {
        best = tn;
      }
    }
    if (best) return best;
  }
  return turnNodes[turnNodes.length - 1];
}

export function attachCodexBranchNodes(turnNodes, threadId) {
  const cleanTurns = (Array.isArray(turnNodes) ? turnNodes : []).map((n) => ({ ...n }));
  const placedTurnList = cleanTurns.map((n, idx) => ({ ...n, id: `t${idx + 1}`, turn: idx + 1 }));
  const children = mergeChildrenWithCollabCalls(threadId, placedTurnList);

  if (children.length === 0) {
    return placedTurnList.map((out) => {
      delete out._subagentCalls;
      delete out._swarmAdds;
      return out;
    });
  }

  const placed = placedTurnList.map((out) => {
    delete out._subagentCalls;
    delete out._swarmAdds;
    return out;
  });
  let seq = placed.length + 1;

  for (const child of children) {
    const target = matchChildToTurn(child, placedTurnList);
    const safeParent = clampParent(placed, target ? target.id : null);
    const branchNode = makeBranchNode(seq, safeParent, child);
    seq += 1;

    const insertIdx = safeParent ? placed.findIndex((n) => n.id === safeParent) : -1;
    if (insertIdx === -1) {
      placed.push(branchNode);
    } else {
      const subtree = new Set([safeParent]);
      let endIdx = insertIdx + 1;
      while (endIdx < placed.length && subtree.has(placed[endIdx].parentId)) {
        subtree.add(placed[endIdx].id);
        endIdx += 1;
      }
      placed.splice(endIdx, 0, branchNode);
    }
  }

  let realTurn = 0;
  const turnById = new Map();
  return placed.map((n) => {
    if (n.kind === 'subagent' || n.kind === 'swarm') {
      const parentTurn = n.parentId ? turnById.get(n.parentId) : 0;
      return { ...n, turn: parentTurn || realTurn || 1 };
    }
    realTurn += 1;
    turnById.set(n.id, realTurn);
    return { ...n, turn: realTurn };
  });
}

export function mergeCodexBranchesIntoCuratedNodes(curatedNodes, transcriptTurnNodes, threadId) {
  const baseNodes = (Array.isArray(curatedNodes) ? curatedNodes : []).filter(
    (n) => n && n.kind !== 'subagent' && n.kind !== 'swarm'
  );
  const turnList = (Array.isArray(transcriptTurnNodes) ? transcriptTurnNodes : []).map((n, idx) => ({
    ...n,
    turn: idx + 1
  }));
  const children = mergeChildrenWithCollabCalls(threadId, turnList);
  if (children.length === 0) return baseNodes;

  const baseIdBySourceTurn = new Map();
  const baseById = new Map();
  for (const n of baseNodes) {
    baseById.set(n.id, n);
    if (Array.isArray(n.sourceTurns)) {
      for (const st of n.sourceTurns) {
        if (Number.isFinite(st) && st > 0 && !baseIdBySourceTurn.has(st)) {
          baseIdBySourceTurn.set(st, n.id);
        }
      }
    }
    if (!n.isTopicGroup && Number.isFinite(n.turn) && n.turn > 0 && !baseIdBySourceTurn.has(n.turn)) {
      baseIdBySourceTurn.set(n.turn, n.id);
    }
  }
  const fallbackParentId = baseNodes.length > 0 ? baseNodes[baseNodes.length - 1].id : null;

  const out = [...baseNodes];
  let maxSeq = out.reduce((m, n) => {
    const num = Number(String(n.id || '').replace(/^t/, ''));
    return Number.isFinite(num) && num > m ? num : m;
  }, out.length);

  for (const child of children) {
    const matchedTurn = matchChildToTurn(child, turnList);
    const targetParent =
      (matchedTurn && baseIdBySourceTurn.get(matchedTurn.turn)) || fallbackParentId;
    const safeParent = clampParent(out, targetParent);
    const parentNode = safeParent ? baseById.get(safeParent) : null;
    const branchNode = makeBranchNode(++maxSeq, safeParent, child);
    branchNode.turn = (parentNode && parentNode.turn) || 1;
    out.push(branchNode);
  }
  return out;
}
