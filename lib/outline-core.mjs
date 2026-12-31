import { createI18n, detectContentLocale, normalizeLocale } from './browser/i18n-core.mjs';
import {
  STORE_KEEP,
  normalizeRelPath,
  pruneSessionsDir,
  readJsonSafe,
  sanitizeId,
  writeJsonAtomic
} from './fs-utils.mjs';
import {
  SUITE_TEST_RE,
  clearReverifiedStaleness,
  flagStaleNodesForFile,
  isVerificationCommand,
  upsertCommandEvidence
} from './evidence.mjs';
import {
  BRANCH_STATUS_MAP,
  FIRE_MS,
  MODEL_STATUSES,
  STATUSES,
  STATUS_INFO,
  attachResolvedStatuses,
  inferNodeStatus,
  isForMeStatus,
  isNodeOpenItemsActive,
  isOpenStatus,
  nextStatus,
  normalizeStatus,
  resolveEffectiveStatus
} from './status.mjs';
import {
  GATE_STATUSES,
  buildZipperQuoteText,
  computeBranchFileConflicts,
  computeResumeBanner,
  getLatestCompactionTurn,
  getPinsBeforeCompaction,
  isNodeCompacted,
  isTopicFullyCompacted,
  normalizeArtifacts,
  normalizeCompactions,
  normalizeWakeupMeta
} from './harness-signals.mjs';
import {
  buildRulerModel,
  computeRulerItemTone,
  getEffectiveRulerStatus,
  getRulerNodes,
  normalizeContextUsage
} from './ruler.mjs';
import {
  EDGE_TYPES,
  PHASE_KEYS,
  PHASE_PALETTE,
  STEP_KIND_KEYS,
  STEP_KIND_META,
  boardToMermaid,
  deriveBoardViewModel,
  extractThinkingCue,
  normalizeFlowGraph,
  normalizePhase,
  normalizeStepKind
} from './board-core.mjs';
import {
  extractCommandFailureHint,
  extractLogOrStackTitle,
  extractScoredThinkingCues,
  extractTurnMilestones,
  isHighEntropyCipherBlob,
  isPoliteOfferQuestion,
  redactSensitiveText
} from './extraction-signals.mjs';
import { clipTitleAtBoundary, formatDecisionChoicesWhy } from './turn-builder.mjs';
import {
  blankNode,
  buildNodesFromMessages,
  cleanCodexUserText,
  cleanWorkBuddyUserText,
  extractMessageText,
  groupConversationTurns,
  isCodexBoilerplateUserText,
  isRealUserMessage,
  isUserQuestionNode,
  isWorkBuddyBoilerplateUserText,
  isWorkBuddyMetaTurnText,
  mapCodexTurnStatus,
  parseAntigravityTranscript,
  parseCodexRolloutJsonl,
  parseCodexThreadItems,
  parseWorkBuddyTranscript,
  parseWorkBuddyTranscriptWithSignals,
  stripMarkdownNoise,
  unwrapShellCommand
} from './transcript-parser.mjs';

export {
  BRANCH_STATUS_MAP,
  EDGE_TYPES,
  FIRE_MS,
  GATE_STATUSES,
  MODEL_STATUSES,
  PHASE_KEYS,
  PHASE_PALETTE,
  STATUSES,
  STATUS_INFO,
  STEP_KIND_KEYS,
  STEP_KIND_META,
  STORE_KEEP,
  SUITE_TEST_RE,
  attachResolvedStatuses,
  boardToMermaid,
  buildNodesFromMessages,
  buildRulerModel,
  buildZipperQuoteText,
  cleanCodexUserText,
  cleanWorkBuddyUserText,
  clipTitleAtBoundary,
  clearReverifiedStaleness,
  computeBranchFileConflicts,
  computeResumeBanner,
  computeRulerItemTone,
  deriveBoardViewModel,
  extractMessageText,
  extractThinkingCue,
  flagStaleNodesForFile,
  formatDecisionChoicesWhy,
  getEffectiveRulerStatus,
  getLatestCompactionTurn,
  getPinsBeforeCompaction,
  getRulerNodes,
  groupConversationTurns,
  inferNodeStatus,
  isCodexBoilerplateUserText,
  isForMeStatus,
  isNodeCompacted,
  isNodeOpenItemsActive,
  isOpenStatus,
  isRealUserMessage,
  isTopicFullyCompacted,
  isUserQuestionNode,
  isVerificationCommand,
  isWorkBuddyBoilerplateUserText,
  isWorkBuddyMetaTurnText,
  mapCodexTurnStatus,
  nextStatus,
  normalizeArtifacts,
  normalizeCompactions,
  normalizeContextUsage,
  normalizeFlowGraph,
  normalizePhase,
  normalizeRelPath,
  normalizeStatus,
  normalizeStepKind,
  normalizeWakeupMeta,
  parseAntigravityTranscript,
  parseCodexRolloutJsonl,
  parseCodexThreadItems,
  parseWorkBuddyTranscript,
  parseWorkBuddyTranscriptWithSignals,
  pruneSessionsDir,
  readJsonSafe,
  resolveEffectiveStatus,
  sanitizeId,
  stripMarkdownNoise,
  unwrapShellCommand,
  upsertCommandEvidence,
  extractCommandFailureHint,
  extractLogOrStackTitle,
  extractScoredThinkingCues,
  extractTurnMilestones,
  isHighEntropyCipherBlob,
  isPoliteOfferQuestion,
  redactSensitiveText,
  writeJsonAtomic
};

export const MAX_DEPTH = 2; // Max 3 levels: 0 (Topic Root) -> 1 (Sibling Turn) -> 2 (Sub-problem / Subagent)

export function getNodeDepth(nodes, nodeId) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  let depth = 0;
  let cur = byId.get(nodeId);
  const seen = new Set();
  while (cur && cur.parentId && !seen.has(cur.id)) {
    seen.add(cur.id);
    cur = byId.get(cur.parentId);
    if (cur) depth += 1;
  }
  return depth;
}

export function clampParent(nodes, requestedParentId, selfId = null) {
  if (!requestedParentId) return null;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  let target = byId.get(requestedParentId);
  if (!target) return null;
  if (selfId && target.id === selfId) return null;

  const guard = new Set(selfId ? [selfId] : []);
  while (target && getNodeDepth(nodes, target.id) >= MAX_DEPTH) {
    if (!target.parentId || guard.has(target.parentId)) break;
    guard.add(target.id);
    target = byId.get(target.parentId) || target;
  }

  if (selfId && target) {
    let cursor = target;
    const seen = new Set();
    while (cursor) {
      if (cursor.id === selfId || seen.has(cursor.id)) return null;
      seen.add(cursor.id);
      cursor = cursor.parentId ? byId.get(cursor.parentId) : null;
    }
  }
  return target ? target.id : null;
}

export function appendTurnNode(session, input = {}, workspaceRoots = []) {
  const seq = session.nextSeq || session.nodes.length + 1;
  const id = `t${seq}`;
  session.nextSeq = seq + 1;

  const parentId = clampParent(session.nodes, input.parentId || null);
  const pending = session.pendingEvidence || { touchedFiles: [], commands: [], subagents: [] };

  const extraFiles = Array.isArray(input.touchedFiles)
    ? input.touchedFiles
        .map((f) => normalizeRelPath(String(f), workspaceRoots[0] || '', workspaceRoots))
        .filter(Boolean)
    : [];
  const touchedFiles = Array.from(new Set([...(pending.touchedFiles || []), ...extraFiles]));
  const commands = Array.isArray(pending.commands) ? pending.commands.slice(-12) : [];
  const verifiedByCommand = commands.some(
    (c) => c.isOk && (c.verified || isVerificationCommand(c.command))
  );

  const inferredKind =
    input.kind && ['turn', 'subagent', 'fork'].includes(input.kind)
      ? input.kind
      : pending.subagents && pending.subagents.length > 0 && parentId
        ? 'subagent'
        : 'turn';

  const fallbackTitle = session.lastUserInput || `Turn #${seq}`;
  const rawTitle = String(input.title || fallbackTitle)
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 48);

  const normalizedStatus = normalizeStatus(input.status);
  const now = Date.now();
  const node = {
    id,
    turn: seq,
    parentId,
    kind: inferredKind,
    title: rawTitle,
    question: input.question ? String(input.question).trim().slice(0, 120) : '',
    conclusion: input.conclusion ? String(input.conclusion).trim().slice(0, 260) : '',
    status: normalizedStatus || '',
    isStatusManual: false,
    statusAt: normalizedStatus ? now : 0,
    openItems: Array.isArray(input.openItems)
      ? input.openItems.map((x) => String(x).trim()).filter(Boolean).slice(0, 6)
      : [],
    touchedFiles,
    commands,
    subagents: Array.isArray(pending.subagents) ? pending.subagents.slice(0, 5) : [],
    verifiedByCommand,
    isStale: false,
    staleFiles: [],
    pinned: Boolean(input.pinned),
    importance: Math.max(0, Math.min(3, Math.round(Number(input.importance) || 0))),
    createdAt: now
  };

  if (!session.title && !session.isTitleManual) {
    session.title = rawTitle;
  }

  session.nodes.push(node);
  session.pendingEvidence = { touchedFiles: [], commands: [], subagents: [] };
  return node;
}

export function applyRegroupMappings(session, mappings = []) {
  const mapObj = new Map();
  for (const item of mappings) {
    if (item && item.id) {
      mapObj.set(String(item.id), item.parentId ? String(item.parentId) : null);
    }
  }
  for (const node of session.nodes) {
    if (mapObj.has(node.id)) {
      const parentId = clampParent(session.nodes, mapObj.get(node.id), node.id);
      const descendants = [node.id];
      const visited = new Set(descendants);
      const originalParent = node.parentId;
      node.parentId = parentId;
      for (const descendant of descendants) {
        for (const child of session.nodes) {
          if (child.parentId === descendant && !visited.has(child.id)) {
            visited.add(child.id);
            descendants.push(child.id);
          }
        }
      }
      if (descendants.some((id) => getNodeDepth(session.nodes, id) > MAX_DEPTH)) {
        node.parentId = originalParent;
      }
    }
  }
}

export function resetSessionOutline(session) {
  session.nodes = [];
  session.nextSeq = 1;
  session.refined = false;
  session.flow = null;
  session.title = '';
  session.isTitleManual = false;
  session.pendingEvidence = { touchedFiles: [], commands: [], subagents: [] };
}

function cleanManualTitle(rawTitle) {
  return String(rawTitle || '').replace(/`/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);
}

export function renameSessionTitleInSession(session, rawTitle) {
  if (!session || typeof session !== 'object') return false;
  const clean = cleanManualTitle(rawTitle);
  if (clean) {
    session.title = clean;
    session.isTitleManual = true;
    return true;
  }
  session.isTitleManual = false;
  const nodes = Array.isArray(session.nodes) ? session.nodes : [];
  const fallbackNode =
    nodes.find((n) => n && !n.isTopicGroup && n.kind !== 'subagent' && n.kind !== 'swarm' && String(n.title || '').trim()) ||
    nodes.find((n) => n && String(n.title || '').trim()) ||
    null;
  session.title = fallbackNode ? String(fallbackNode.title).trim().slice(0, 60) : '';
  return true;
}

export function renameNodeTitleInSession(session, nodeId, rawTitle) {
  const nodes = session && Array.isArray(session.nodes) ? session.nodes : [];
  const node = nodes.find((n) => n && n.id === nodeId);
  if (!node) return false;
  const clean = cleanManualTitle(rawTitle);
  if (clean) {
    node.title = clean;
    node.isTitleManual = true;
    return true;
  }
  node.isTitleManual = false;
  return true;
}

export function updateNodeFlagsInSession(session, id, patch = {}) {
  const node = (session && Array.isArray(session.nodes) ? session.nodes : []).find(
    (n) => n && n.id === id
  );
  if (!node) return false;
  if (patch.pinned !== undefined) node.pinned = Boolean(patch.pinned);
  if (patch.importance !== undefined) {
    const level = Math.round(Number(patch.importance));
    node.importance = Number.isFinite(level) ? Math.max(0, Math.min(3, level)) : 0;
  }
  if (patch.status !== undefined) {
    if (patch.status === '' || patch.status === null) {
      node.status = '';
      node.isStatusManual = false;
      node.statusAt = 0;
    } else {
      const normalized = normalizeStatus(patch.status);
      if (normalized) {
        node.status = normalized;
        node.isStatusManual = true;
        node.statusAt = Date.now();
      }
    }
  }
  return true;
}

function parseSourceTurns(extra) {
  if (!extra || typeof extra !== 'object') return [];
  const rawList = Array.isArray(extra.sourceTurns)
    ? extra.sourceTurns
    : extra.sourceTurn !== undefined
      ? [extra.sourceTurn]
      : extra.turn !== undefined
        ? [extra.turn]
        : [];
  const nums = [];
  for (const v of rawList) {
    const n = Math.floor(Number(v));
    if (Number.isFinite(n) && n > 0) nums.push(n);
  }
  return Array.from(new Set(nums)).sort((a, b) => a - b);
}

/** C: build 3-level nodes from an LLM topic tree ({ title, children, question, conclusion, openItems, touchedFiles, sourceTurns }). */
export function buildNodesFromTopics(topics = []) {
  const nodes = [];
  let seq = 1;
  let realTurnSeq = 1;
  function pushTitle(title, parentId, extra = {}, isRootTopic = false) {
    const sourceTurns = parseSourceTurns(extra);
    const isTopicGroup =
      isRootTopic &&
      parentId === null &&
      Array.isArray(extra.children) &&
      extra.children.length > 0 &&
      sourceTurns.length === 0;
    const node = blankNode(seq, parentId, 'turn');
    node.title = clipTitleAtBoundary(title, 60) || `Turn #${seq}`;
    if (isTopicGroup) {
      node.isTopicGroup = true;
      node.turn = 0;
    } else if (sourceTurns.length > 0) {
      node.turn = sourceTurns[0];
      realTurnSeq = Math.max(realTurnSeq, node.turn + 1);
    } else {
      node.turn = realTurnSeq;
      realTurnSeq += 1;
    }
    if (sourceTurns.length > 0) {
      node.sourceTurns = sourceTurns;
    }
    node.question = String(extra.question || '').trim().slice(0, 120);
    node.conclusion = String(extra.conclusion || '').trim().slice(0, 260);
    const topicStatus = normalizeStatus(extra.status);
    if (topicStatus) {
      node.status = topicStatus;
      node.isStatusManual = false;
      node.statusAt = Date.now();
    }
    node.openItems = Array.isArray(extra.openItems)
      ? extra.openItems.map((x) => String(x).trim()).filter(Boolean).slice(0, 6)
      : [];
    if (Array.isArray(extra.touchedFiles)) {
      node.touchedFiles = Array.from(
        new Set(extra.touchedFiles.map((f) => String(f || '').trim()).filter(Boolean))
      );
    }
    if (isRootTopic) {
      const phase = normalizePhase(extra.phase);
      if (phase) node.phase = phase;
      const blockSummary = typeof extra.blockSummary === 'string'
        ? extra.blockSummary.replace(/\s+/g, ' ').trim().slice(0, 60)
        : '';
      if (blockSummary) node.blockSummary = blockSummary;
    } else {
      const stepKind = normalizeStepKind(extra.stepKind);
      if (stepKind) node.stepKind = stepKind;
      const why = typeof extra.why === 'string'
        ? extra.why.replace(/\s+/g, ' ').trim().slice(0, 80)
        : '';
      if (why) node.why = why;
    }
    nodes.push(node);
    seq += 1;
    return node;
  }
  function walk(children, parentId, depth, lastL1Id) {
    for (const c of children || []) {
      const effParent = depth > MAX_DEPTH ? lastL1Id : parentId;
      const node = pushTitle(c && c.title, effParent, c || {}, false);
      const nextL1 = depth === 1 ? node.id : lastL1Id;
      walk(c && c.children, node.id, depth + 1, nextL1);
    }
  }
  for (const t of topics || []) {
    const startIdx = nodes.length;
    const rootNode = pushTitle(t && t.title, null, t || {}, true);
    walk(t && t.children, rootNode.id, 1, rootNode.id);
    if (rootNode.isTopicGroup) {
      const firstRealChild = nodes.slice(startIdx + 1).find((n) => n && !n.isTopicGroup);
      rootNode.turn = firstRealChild ? firstRealChild.turn : 0;
    }
  }
  return nodes;
}

function titleKey(title) {
  return String(title || '').trim().toLowerCase().slice(0, 20);
}

/** Replace a session's outline with generated nodes and mark its refinement state, preserving sticky flags and tool evidence. */
export function applyGeneratedOutline(session, nodes, refined, opts = {}) {
  const prevNodes = Array.isArray(session.nodes) ? session.nodes : [];
  const nextNodes = Array.isArray(nodes)
    ? nodes.filter((n) => n && typeof n === 'object' && typeof n.id === 'string' && n.id.length > 0)
    : [];
  // Fail closed: never wipe existing turns when given empty/malformed/null outline input (use resetSessionOutline to clear).
  if (nextNodes.length === 0) return;
  const transcriptTurns = Array.isArray(opts && opts.transcriptTurns) ? opts.transcriptTurns : [];

  const transcriptByTurn = new Map();
  transcriptTurns.forEach((tn, idx) => {
    if (!tn) return;
    transcriptByTurn.set(idx + 1, tn);
    if (Number.isFinite(tn.turn) && tn.turn > 0 && !transcriptByTurn.has(tn.turn)) {
      transcriptByTurn.set(tn.turn, tn);
    }
  });

  const prevByTurn = new Map();
  const addPrevByTurn = (turnNum, node) => {
    if (!Number.isFinite(turnNum) || turnNum <= 0) return;
    if (!prevByTurn.has(turnNum)) prevByTurn.set(turnNum, []);
    prevByTurn.get(turnNum).push(node);
  };

  const prevByTitle = new Map();
  const prevByIdx = new Map();
  const prevByBranchKey = new Map();
  const stickyByTitle = new Map();
  const stickyByIdx = new Map();
  const statusByTitle = new Map();
  const statusByIdx = new Map();
  prevNodes.forEach((n, idx) => {
    if (!n) return;
    const k = titleKey(n.title);
    if (k && !prevByTitle.has(k)) prevByTitle.set(k, n);
    prevByIdx.set(idx, n);
    if (n.kind === 'subagent' || n.kind === 'swarm') {
      const bKey = (n.branchMeta && n.branchMeta.conversationId) || `${n.kind}:${n.title}`;
      if (bKey && !prevByBranchKey.has(bKey)) prevByBranchKey.set(bKey, n);
    }
    if (n.pinned || (n.importance || 0) > 0) {
      const flags = { pinned: Boolean(n.pinned), importance: Math.max(0, Math.min(3, Number(n.importance) || 0)) };
      if (k && !stickyByTitle.has(k)) stickyByTitle.set(k, flags);
      stickyByIdx.set(idx, flags);
    }
    if (n.isStatusManual && normalizeStatus(n.status)) {
      const stInfo = { status: normalizeStatus(n.status), isStatusManual: true, statusAt: Number(n.statusAt) || Date.now() };
      if (k && !statusByTitle.has(k)) statusByTitle.set(k, stInfo);
      statusByIdx.set(idx, stInfo);
    }
    if (!n.isTopicGroup && n.kind !== 'subagent' && n.kind !== 'swarm') {
      if (Array.isArray(n.sourceTurns) && n.sourceTurns.length > 0) {
        for (const st of n.sourceTurns) addPrevByTurn(st, n);
      } else {
        addPrevByTurn(n.turn, n);
      }
    }
  });

  const canFallbackByIdx = nextNodes.length === prevNodes.length;
  const claimedEvidenceTurns = new Set();
  nextNodes.forEach((n, idx) => {
    if (!n) return;
    const k = titleKey(n.title);
    if (n.kind === 'subagent' || n.kind === 'swarm') {
      const bKey = (n.branchMeta && n.branchMeta.conversationId) || `${n.kind}:${n.title}`;
      const prevBranch = bKey ? prevByBranchKey.get(bKey) : null;
      if (prevBranch) {
        if (prevBranch.pinned) n.pinned = true;
        n.importance = Math.max(n.importance || 0, prevBranch.importance || 0);
        if (prevBranch.isStatusManual && normalizeStatus(prevBranch.status)) {
          n.status = normalizeStatus(prevBranch.status);
          n.isStatusManual = true;
          n.statusAt = Number(prevBranch.statusAt) || Date.now();
        }
      }
      return;
    }
    if (Array.isArray(n.sourceTurns) && n.sourceTurns.length > 0) {
      const unclaimedTurns = n.isTopicGroup
        ? n.sourceTurns
        : n.sourceTurns.filter((t) => !claimedEvidenceTurns.has(t));
      const isDuplicateSubStep = !n.isTopicGroup && unclaimedTurns.length === 0;
      if (isDuplicateSubStep) {
        n.isSubStep = true;
      } else if (!n.isTopicGroup) {
        for (const tNum of unclaimedTurns) claimedEvidenceTurns.add(tNum);
      }

      const evidenceTurns = isDuplicateSubStep ? [] : unclaimedTurns;
      const srcNodes = [];
      const seenSrc = new Set();
      const prevPinNodes = [];
      const seenPin = new Set();
      for (const tNum of n.sourceTurns) {
        const prevMatches = prevByTurn.get(tNum) || [];
        for (const pm of prevMatches) {
          if (!seenPin.has(pm)) {
            seenPin.add(pm);
            prevPinNodes.push(pm);
          }
        }
      }
      for (const tNum of evidenceTurns) {
        const prevMatches = prevByTurn.get(tNum) || [];
        const src = transcriptByTurn.get(tNum) || prevMatches[0];
        if (src && !seenSrc.has(src)) {
          seenSrc.add(src);
          srcNodes.push(src);
        }
      }
      const titlePrev = k ? prevByTitle.get(k) : null;
      if (titlePrev && !seenPin.has(titlePrev)) {
        prevPinNodes.push(titlePrev);
      }

      let isPinned = Boolean(n.pinned);
      let maxImp = Math.max(0, Math.min(3, Number(n.importance) || 0));
      let manualStatusHit = null;
      for (const pm of prevPinNodes) {
        if (pm.pinned) isPinned = true;
        maxImp = Math.max(maxImp, Math.max(0, Math.min(3, Number(pm.importance) || 0)));
        if (pm.isStatusManual && normalizeStatus(pm.status)) {
          if (!manualStatusHit || (Number(pm.statusAt) || 0) >= manualStatusHit.statusAt) {
            manualStatusHit = {
              status: normalizeStatus(pm.status),
              isStatusManual: true,
              statusAt: Number(pm.statusAt) || Date.now()
            };
          }
        }
      }
      n.pinned = isPinned;
      n.importance = maxImp;
      if (manualStatusHit) {
        n.status = manualStatusHit.status;
        n.isStatusManual = true;
        n.statusAt = manualStatusHit.statusAt;
      }

      if (srcNodes.length > 0) {
        if (!n.question) {
          const firstQ = srcNodes.find((s) => s.question);
          if (firstQ) n.question = String(firstQ.question).trim().slice(0, 120);
        }
        if (!n.conclusion && !n.isTopicGroup && n.status !== 'DOING' && (n.question || n.status === 'DONE')) {
          for (let j = srcNodes.length - 1; j >= 0; j -= 1) {
            if (srcNodes[j].conclusion) {
              n.conclusion = String(srcNodes[j].conclusion).trim().slice(0, 260);
              break;
            }
          }
        }
        if (!n.userPreview) {
          const firstUser = srcNodes.find((s) => s.userPreview);
          if (firstUser) n.userPreview = firstUser.userPreview;
        }
        if (!n.replyPreview) {
          for (let j = srcNodes.length - 1; j >= 0; j -= 1) {
            if (srcNodes[j].replyPreview) {
              n.replyPreview = srcNodes[j].replyPreview;
              break;
            }
          }
        }
        if (!n.reasoningPreview) {
          const cues = srcNodes
            .map((s) => (typeof s.reasoningPreview === 'string' ? s.reasoningPreview.trim() : ''))
            .filter(Boolean);
          if (cues.length > 0) {
            n.reasoningPreview = cues.join(' · ').slice(0, 260);
          }
        }
        if (!Number.isFinite(n.turnSeq)) {
          const seqSrc = srcNodes.find((s) => Number.isFinite(s.turnSeq));
          if (seqSrc) n.turnSeq = seqSrc.turnSeq;
        }
        const mergedFiles = new Set(Array.isArray(n.touchedFiles) ? n.touchedFiles : []);
        const mergedCmds = Array.isArray(n.commands) ? n.commands.map((c) => ({ ...c })) : [];
        const mergedSubs = new Set(Array.isArray(n.subagents) ? n.subagents : []);
        const mergedStaleFiles = new Set(Array.isArray(n.staleFiles) ? n.staleFiles : []);
        const mergedArtifacts = Array.isArray(n.artifacts) ? [...n.artifacts] : [];
        const mergedDecisions = Array.isArray(n.decisionChoices) ? [...n.decisionChoices] : [];
        let gateReason = typeof n.gateReason === 'string' ? n.gateReason : '';
        let verified = Boolean(n.verifiedByCommand);
        let stale = Boolean(n.isStale);
        let recoveredFromError = Boolean(n.recoveredFromError);
        let failureHint = typeof n.failureHint === 'string' ? n.failureHint.trim().slice(0, 90) : '';

        for (const s of srcNodes) {
          for (const f of s.touchedFiles || []) mergedFiles.add(f);
          for (const art of s.artifacts || []) mergedArtifacts.push(art);
          for (const dc of s.decisionChoices || []) {
            if (!dc || typeof dc !== 'object' || !dc.chosen) continue;
            const dup = mergedDecisions.some((x) => x.question === dc.question && x.chosen === dc.chosen);
            if (!dup && mergedDecisions.length < 4) mergedDecisions.push(dc);
          }
          if (!gateReason && s.gateReason) gateReason = s.gateReason;
          if (s.recoveredFromError) recoveredFromError = true;
          if (!failureHint && s.failureHint) failureHint = String(s.failureHint).trim().slice(0, 90);
          for (const c of s.commands || []) {
            if (!c || !c.command) continue;
            const cIdx = mergedCmds.findIndex((x) => x.command === c.command);
            if (cIdx !== -1) mergedCmds[cIdx] = { ...c };
            else mergedCmds.push({ ...c });
          }
          for (const sub of s.subagents || []) {
            if (mergedSubs.size < 5) mergedSubs.add(sub);
          }
          if (s.verifiedByCommand) verified = true;
          if (s.isStale) {
            stale = true;
            for (const sf of s.staleFiles || []) mergedStaleFiles.add(sf);
          }
        }
        n.touchedFiles = Array.from(mergedFiles);
        const normArts = normalizeArtifacts(mergedArtifacts);
        if (normArts.length > 0) n.artifacts = normArts;
        if (mergedDecisions.length > 0) {
          n.decisionChoices = mergedDecisions.slice(0, 4);
          if (!n.why) n.why = formatDecisionChoicesWhy(n.decisionChoices, 80);
        }
        if (
          srcNodes.every((s) => s.isWaitingStub === true) &&
          mergedDecisions.length === 0 &&
          !n.why &&
          !(n.openItems && n.openItems.length > 0)
        ) {
          n.isWaitingStub = true;
        }
        if (gateReason) n.gateReason = gateReason;
        if (recoveredFromError) n.recoveredFromError = true;
        if (failureHint) n.failureHint = failureHint;
        n.commands = mergedCmds.slice(-12);
        n.subagents = Array.from(mergedSubs).slice(0, 5);
        n.verifiedByCommand = verified;
        if (stale) {
          n.isStale = true;
          n.staleFiles = Array.from(mergedStaleFiles);
        }
      }
      return;
    }

    const stickyHit = stickyByTitle.get(k) || (canFallbackByIdx ? stickyByIdx.get(idx) : null);
    if (stickyHit) {
      n.pinned = stickyHit.pinned;
      n.importance = stickyHit.importance;
    }
    const statusHit = statusByTitle.get(k) || (canFallbackByIdx ? statusByIdx.get(idx) : null);
    if (statusHit) {
      n.status = statusHit.status;
      n.isStatusManual = true;
      n.statusAt = statusHit.statusAt;
    }
    const prevHit = prevByTitle.get(k) || (canFallbackByIdx ? prevByIdx.get(idx) : null);
    if (prevHit) {
      const keepFreshTranscriptText =
        !refined && n.source === 'transcript' && prevHit.source === 'transcript';
      if (!keepFreshTranscriptText) {
        if (!n.question && prevHit.question) n.question = String(prevHit.question).trim().slice(0, 120);
        if (!n.userPreview && prevHit.userPreview) n.userPreview = prevHit.userPreview;
        if (!n.replyPreview && prevHit.replyPreview) n.replyPreview = prevHit.replyPreview;
        if (!n.reasoningPreview && prevHit.reasoningPreview) n.reasoningPreview = String(prevHit.reasoningPreview).trim().slice(0, 260);
      }
      if (!refined) {
        if (!n.phase && prevHit.phase) n.phase = normalizePhase(prevHit.phase);
        if (!n.blockSummary && prevHit.blockSummary) n.blockSummary = String(prevHit.blockSummary).trim().slice(0, 60);
        if (!n.stepKind && prevHit.stepKind) n.stepKind = normalizeStepKind(prevHit.stepKind);
        if (!n.why && prevHit.why) n.why = String(prevHit.why).trim().slice(0, 80);
      }
      if (!n.gateReason && prevHit.gateReason) n.gateReason = prevHit.gateReason;
      if (!Number.isFinite(n.turnSeq) && Number.isFinite(prevHit.turnSeq)) n.turnSeq = prevHit.turnSeq;
      if ((!Array.isArray(n.artifacts) || n.artifacts.length === 0) && Array.isArray(prevHit.artifacts) && prevHit.artifacts.length > 0) {
        n.artifacts = normalizeArtifacts(prevHit.artifacts);
      }
      const hasFiles = Array.isArray(n.touchedFiles) && n.touchedFiles.length > 0;
      const hasCmds = Array.isArray(n.commands) && n.commands.length > 0;
      if (!hasFiles && !hasCmds) {
        if (Array.isArray(prevHit.touchedFiles) && prevHit.touchedFiles.length > 0) {
          n.touchedFiles = [...prevHit.touchedFiles];
        }
        if (Array.isArray(prevHit.commands) && prevHit.commands.length > 0) {
          n.commands = prevHit.commands.map((c) => ({ ...c }));
        }
        if (Array.isArray(prevHit.subagents) && prevHit.subagents.length > 0) {
          n.subagents = [...prevHit.subagents];
        }
        if (prevHit.verifiedByCommand) n.verifiedByCommand = true;
        if (prevHit.isStale) {
          n.isStale = true;
          n.staleFiles = Array.isArray(prevHit.staleFiles) ? [...prevHit.staleFiles] : [];
        }
      }
    }
  });

  if (
    refined &&
    transcriptTurns.length > 0 &&
    nextNodes.some((n) => n && Array.isArray(n.sourceTurns) && n.sourceTurns.length > 0)
  ) {
    const coveredTurns = new Set();
    const coveredQuestions = new Set();
    const normQ = (q) => String(q || '').trim().toLowerCase().replace(/\s+/g, ' ');
    for (const n of nextNodes) {
      if (!n) continue;
      if (Array.isArray(n.sourceTurns)) {
        for (const tNum of n.sourceTurns) coveredTurns.add(Number(tNum));
      }
      if (n.question) coveredQuestions.add(normQ(n.question));
    }
    const rootNodes = nextNodes.filter((n) => n && !n.parentId && n.kind !== 'subagent' && n.kind !== 'swarm');
    transcriptTurns.forEach((tn, idx) => {
      if (!isUserQuestionNode(tn)) return;
      const turnNum = Number.isFinite(tn.turn) && tn.turn > 0 ? tn.turn : idx + 1;
      const qKey = normQ(tn.question);
      if (coveredTurns.has(turnNum) || (qKey && coveredQuestions.has(qKey))) return;
      let parentRoot = null;
      for (const r of rootNodes) {
        if ((Number(r.turn) || 0) <= turnNum) parentRoot = r;
      }
      const nextId = `t${nextNodes.length + 1}`;
      const restored = {
        ...blankNode(nextNodes.length + 1, parentRoot ? parentRoot.id : null, 'turn'),
        id: nextId,
        turn: turnNum,
        sourceTurns: [turnNum],
        title: String(tn.question || tn.title || `Turn #${turnNum}`).replace(/\s+/g, ' ').trim().slice(0, 48),
        question: String(tn.question || '').trim().slice(0, 120),
        conclusion: String(tn.conclusion || '').trim().slice(0, 260),
        userPreview: tn.userPreview || '',
        replyPreview: tn.replyPreview || '',
        ...(tn.reasoningPreview ? { reasoningPreview: String(tn.reasoningPreview).trim().slice(0, 260) } : {}),
        ...(Number.isFinite(tn.turnSeq) ? { turnSeq: tn.turnSeq } : {}),
        touchedFiles: Array.isArray(tn.touchedFiles) ? [...tn.touchedFiles] : [],
        commands: Array.isArray(tn.commands) ? tn.commands.map((c) => ({ ...c })) : [],
        openItems: Array.isArray(tn.openItems) ? [...tn.openItems] : [],
        verifiedByCommand: Boolean(tn.verifiedByCommand),
        status: normalizeStatus(tn.status) || '',
        pinned: Boolean(tn.pinned),
        importance: Math.max(0, Math.min(3, Number(tn.importance) || 0))
      };
      if (Array.isArray(tn.artifacts) && tn.artifacts.length > 0) {
        restored.artifacts = normalizeArtifacts(tn.artifacts);
      }
      const prevMatches = prevByTurn.get(turnNum) || [];
      for (const pm of prevMatches) {
        if (pm.pinned) restored.pinned = true;
        restored.importance = Math.max(restored.importance, Math.max(0, Math.min(3, Number(pm.importance) || 0)));
        if (pm.isStatusManual && normalizeStatus(pm.status)) {
          restored.status = normalizeStatus(pm.status);
          restored.isStatusManual = true;
          restored.statusAt = Number(pm.statusAt) || Date.now();
        }
      }
      nextNodes.push(restored);
      coveredTurns.add(turnNum);
      if (qKey) coveredQuestions.add(qKey);
    });
  }

  session.nodes = nextNodes;
  session.nextSeq = session.nodes.length + 1;
  session.refined = Boolean(refined);
  if (refined && opts && Object.prototype.hasOwnProperty.call(opts, 'flow')) {
    session.flow = opts.flow ? normalizeFlowGraph(opts.flow, nextNodes) : null;
  } else if (!refined) {
    session.flow = null;
  }
  const cleanSessionTitle =
    opts && typeof opts.sessionTitle === 'string'
      ? opts.sessionTitle.trim().replace(/\s+/g, ' ').slice(0, 48)
      : '';
  // Preserve user-locked L0/node manual titles across Refine rebuilds.
  const collectSubtreeTurns = (nodeList) => {
    const kidsByParent = new Map();
    for (const n of nodeList) {
      if (!n) continue;
      const pid = n.parentId || '__root__';
      if (!kidsByParent.has(pid)) kidsByParent.set(pid, []);
      kidsByParent.get(pid).push(n);
    }
    const getTurnsFor = (root) => {
      const turns = new Set();
      const stack = [root];
      const seen = new Set();
      while (stack.length > 0) {
        const cur = stack.pop();
        if (!cur || seen.has(cur.id)) continue;
        seen.add(cur.id);
        if (Array.isArray(cur.sourceTurns)) {
          for (const t of cur.sourceTurns) {
            const num = Number(t);
            if (Number.isFinite(num) && num > 0) turns.add(num);
          }
        }
        const tn = Number(cur.turn);
        if (!cur.isTopicGroup && Number.isFinite(tn) && tn > 0) turns.add(tn);
        for (const ch of kidsByParent.get(cur.id) || []) stack.push(ch);
      }
      return turns;
    };
    const roots = (kidsByParent.get('__root__') || []).filter((n) => n && n.kind !== 'subagent' && n.kind !== 'swarm');
    return { roots, getTurnsFor };
  };
  const prevRootInfo = collectSubtreeTurns(prevNodes);
  const manualPrevRoots = prevRootInfo.roots
    .map((r, idx) => ({ node: r, idx, turns: prevRootInfo.getTurnsFor(r) }))
    .filter((entry) => entry.node.isTopicGroup && entry.node.isTitleManual && entry.node.title);
  if (manualPrevRoots.length > 0) {
    const nextRootInfo = collectSubtreeTurns(nextNodes);
    const usedPrev = new Set();
    for (let ni = 0; ni < nextRootInfo.roots.length; ni += 1) {
      const nr = nextRootInfo.roots[ni];
      const nTurns = nextRootInfo.getTurnsFor(nr);
      let best = null;
      let bestOverlap = 0;
      for (const pr of manualPrevRoots) {
        if (usedPrev.has(pr)) continue;
        let overlap = 0;
        for (const t of nTurns) {
          if (pr.turns.has(t)) overlap += 1;
        }
        if (overlap > bestOverlap) {
          bestOverlap = overlap;
          best = pr;
        }
      }
      if (!best && nextRootInfo.roots.length === prevRootInfo.roots.length) {
        best = manualPrevRoots.find((pr) => !usedPrev.has(pr) && pr.idx === ni) || null;
      }
      if (best) {
        usedPrev.add(best);
        nr.title = String(best.node.title).trim().slice(0, 60);
        nr.isTitleManual = true;
      }
    }
  }
  const manualTurnByTurn = new Map();
  for (const pn of prevNodes) {
    if (!pn || pn.isTopicGroup || !pn.isTitleManual || !pn.title) continue;
    const keys = Array.isArray(pn.sourceTurns) && pn.sourceTurns.length > 0 ? pn.sourceTurns : [pn.turn];
    for (const k of keys) {
      const num = Number(k);
      if (Number.isFinite(num) && num > 0 && !manualTurnByTurn.has(num)) {
        manualTurnByTurn.set(num, String(pn.title).trim().slice(0, 60));
      }
    }
  }
  if (manualTurnByTurn.size > 0) {
    for (const nn of nextNodes) {
      if (!nn || nn.isTopicGroup || nn.isTitleManual) continue;
      const keys = Array.isArray(nn.sourceTurns) && nn.sourceTurns.length > 0 ? nn.sourceTurns : [nn.turn];
      for (const k of keys) {
        const hit = manualTurnByTurn.get(Number(k));
        if (hit) {
          nn.title = hit;
          nn.isTitleManual = true;
          break;
        }
      }
    }
  }
  if (!session.isTitleManual) {
    if (refined && cleanSessionTitle) {
      session.title = cleanSessionTitle;
    } else if (
      refined &&
      session.nodes.length > 0 &&
      (!session.title || session.title.length >= 36)
    ) {
      session.title = session.nodes[0].title;
    } else if (!session.title && session.nodes.length > 0) {
      session.title = session.nodes[0].title;
    }
  }
}

export function isKeyConclusionNode(node) {
  if (!node || node.isTopicGroup) return false;
  if (node.pinned || (Number(node.importance) || 0) > 0) return true;
  if (Array.isArray(node.decisionChoices) && node.decisionChoices.length > 0) return true;
  const sk = String(node.stepKind || '').trim().toLowerCase();
  if (sk === 'decision' || sk === 'pivot' || sk === 'finding') return true;
  if (typeof node.why === 'string' && node.why.trim()) return true;
  if (node.conclusion && node.verifiedByCommand) return true;
  return false;
}

export function toMarkdown(session, lens = 'all', lang = 'auto', opts = {}) {
  const nodes = session.nodes || [];
  const requestedLang = lang === 'auto' || !lang ? '' : normalizeLocale(lang);
  const resolvedLang = requestedLang || detectContentLocale(nodes, session.title) || 'zh';
  const i18n = createI18n(resolvedLang);
  if (nodes.length === 0) {
    return `# ${i18n.defaultTitle}\n\n${i18n.mdEmpty}`;
  }
  const hasExplicitRefined = opts && Object.prototype.hasOwnProperty.call(opts, 'refined');
  const refined = hasExplicitRefined ? Boolean(opts.refined) : Boolean(session.refined);
  const hasUnrefinedTurns = hasExplicitRefined ? Boolean(opts.hasUnrefinedTurns) : Boolean(session.hasUnrefinedTurns);
  let lastMainId = '';
  let maxTurn = 0;
  for (const n of nodes) {
    if (n && !n.isTopicGroup && n.kind !== 'subagent' && n.kind !== 'swarm') {
      lastMainId = n.id;
      const t = Number(n.turn) || 0;
      if (t > maxTurn) maxTurn = t;
    }
  }
  const getActiveOpen = (node) => (
    !hasExplicitRefined && !Object.prototype.hasOwnProperty.call(session, 'refined')
      ? (Array.isArray(node.openItems) ? node.openItems : [])
      : (isNodeOpenItemsActive(node, { refined, isLatest: node.id === lastMainId, hasUnrefinedTurns, maxTurn })
          ? node.openItems
          : [])
  );

  const childrenMap = new Map();
  for (const n of nodes) {
    const key = n.parentId || '__root__';
    if (!childrenMap.has(key)) childrenMap.set(key, []);
    childrenMap.get(key).push(n);
  }

  function matchesLens(node) {
    if (lens === 'qa') return isUserQuestionNode(node);
    if (lens === 'conclusions') return isKeyConclusionNode(node);
    if (lens === 'open') return Boolean((getActiveOpen(node).length > 0) || node.isStale);
    return true;
  }

  function subtreeMatches(node) {
    if (matchesLens(node)) return true;
    return (childrenMap.get(node.id) || []).some(subtreeMatches);
  }

  const lines = [`# ${session.title || i18n.defaultTitle}`, ''];

  function renderNode(node, depth) {
    if (!subtreeMatches(node)) return;
    const indent = '  '.repeat(depth);
    const badges = [];
    if (node.kind === 'subagent') badges.push(`[${i18n.sub}]`);
    if (node.kind === 'swarm') badges.push(`[${i18n.swarm.toLowerCase()}]`);
    if (node.isStale) badges.push(`[${i18n.stale}]`);
    else if (node.verifiedByCommand) badges.push('[✓]');

    const heading = node.question && (lens === 'conclusions' || lens === 'qa') ? node.question : node.title;
    const isBranch = node.kind === 'subagent' || node.kind === 'swarm';
    const label = node.isTopicGroup
      ? heading
      : isBranch
        ? `↳ ${heading}`
        : `[#${node.turn}] ${heading}`;
    lines.push(`${indent}- **${label}** ${badges.join(' ')}`.trimEnd());

    if (lens === 'qa') {
      const answerText = node.conclusion || node.replyPreview || '';
      if (isUserQuestionNode(node) && answerText) {
        lines.push(`${indent}  - ${i18n.qaAnsTag}: ${answerText}`);
      }
    } else {
      if (node.question && heading !== node.question) {
        lines.push(`${indent}  - ${i18n.qaTag}: ${node.question}`);
      }
      if (node.conclusion) {
        lines.push(`${indent}  - ${i18n.concKind}: ${node.conclusion}`);
      }
      const activeOpen = getActiveOpen(node);
      if (activeOpen.length > 0 && lens !== 'conclusions') {
        for (const item of activeOpen) {
          lines.push(`${indent}  - ${i18n.openKind}: ${item}`);
        }
      }
      if (lens === 'all' && Array.isArray(node.touchedFiles) && node.touchedFiles.length > 0) {
        const formattedFiles = node.touchedFiles.map((f) => '`' + f + '`').join(', ');
        lines.push(`${indent}  - ${i18n.drawerFiles}: ${formattedFiles}`);
      }
    }

    for (const k of childrenMap.get(node.id) || []) {
      renderNode(k, depth + 1);
    }
  }

  for (const root of childrenMap.get('__root__') || []) {
    renderNode(root, 0);
  }

  return lines.join('\n');
}

export function buildOutlineStats(nodes = [], opts = null) {
  const realTurns = nodes.filter(
    (n) => n && !n.isTopicGroup && !n.isSubStep && n.kind !== 'subagent' && n.kind !== 'swarm'
  );
  const filterOpen = opts && typeof opts === 'object';
  let lastMainId = '';
  let maxTurn = 0;
  if (filterOpen) {
    for (const n of nodes) {
      if (n && !n.isTopicGroup && n.kind !== 'subagent' && n.kind !== 'swarm') {
        lastMainId = n.id;
        const t = Number(n.turn) || 0;
        if (t > maxTurn) maxTurn = t;
      }
    }
  }
  const openItemsCount = nodes.reduce((acc, n) => {
    if (!n || !Array.isArray(n.openItems) || n.openItems.length === 0) return acc;
    if (filterOpen && !isNodeOpenItemsActive(n, {
      refined: Boolean(opts.refined),
      isLatest: n.id === lastMainId,
      hasUnrefinedTurns: Boolean(opts.hasUnrefinedTurns),
      maxTurn
    })) return acc;
    return acc + n.openItems.length;
  }, 0);
  return {
    totalTurns: realTurns.length > 0 ? realTurns.length : nodes.length,
    topicsCount: nodes.filter((n) => !n.parentId).length,
    questionsCount: nodes.filter((n) => isUserQuestionNode(n)).length,
    conclusionsCount: nodes.filter((n) => isKeyConclusionNode(n)).length,
    verifiedCount: nodes.filter((n) => Boolean(n.verifiedByCommand) && !n.isSubStep).length,
    staleCount: nodes.filter((n) => Boolean(n.isStale)).length,
    openItemsCount,
    branchesCount: nodes.filter((n) => n && (n.kind === 'subagent' || n.kind === 'swarm')).length
  };
}

/**
 * Build a transient read-only preview payload from partially streamed Refine topics.
 * Never mutates the passed session or writes anything to disk (preserves ADR-05).
 */
export function buildTransientRefinePreview(existingNodes, partialTopics, sessionTitle = '') {
  const topics = Array.isArray(partialTopics) ? partialTopics : [];
  if (topics.length === 0) return null;
  const nodes = buildNodesFromTopics(topics);
  if (!Array.isArray(nodes) || nodes.length === 0) return null;
  const prevList = Array.isArray(existingNodes) ? existingNodes : [];
  const prevByTurn = new Map();
  for (const pn of prevList) {
    if (!pn || pn.isTopicGroup || pn.kind === 'subagent' || pn.kind === 'swarm') continue;
    if (Number.isFinite(pn.turn) && pn.turn > 0 && !prevByTurn.has(pn.turn)) {
      prevByTurn.set(pn.turn, pn);
    }
  }
  for (const n of nodes) {
    if (!n || n.isTopicGroup || !Array.isArray(n.sourceTurns) || n.sourceTurns.length === 0) continue;
    for (const st of n.sourceTurns) {
      const pn = prevByTurn.get(st);
      if (!pn) continue;
      if (pn.pinned) n.pinned = true;
      if (pn.verifiedByCommand) n.verifiedByCommand = true;
      if (pn.isStale) n.isStale = true;
      if (!n.reasoningPreview && pn.reasoningPreview) n.reasoningPreview = pn.reasoningPreview;
      if ((!Array.isArray(n.touchedFiles) || n.touchedFiles.length === 0) && Array.isArray(pn.touchedFiles) && pn.touchedFiles.length > 0) {
        n.touchedFiles = pn.touchedFiles.slice(0, 6);
      }
    }
  }
  const board = deriveBoardViewModel(nodes, null, { refined: true, compactions: [] });
  return {
    title: typeof sessionTitle === 'string' ? sessionTitle.trim().slice(0, 48) : '',
    board
  };
}

function cloneTopicDeep(topic) {
  return {
    ...topic,
    sourceTurns: Array.isArray(topic && topic.sourceTurns) ? topic.sourceTurns.slice() : [],
    openItems: Array.isArray(topic && topic.openItems) ? topic.openItems.slice() : [],
    children: Array.isArray(topic && topic.children) ? topic.children.map(cloneTopicDeep) : []
  };
}

function appendTopicIntoRoot(targetRoot, incomingTopic) {
  if (!targetRoot.phase && incomingTopic.phase) targetRoot.phase = incomingTopic.phase;
  if (incomingTopic.blockSummary) targetRoot.blockSummary = incomingTopic.blockSummary;
  const kidsToAdd = Array.isArray(incomingTopic.children) && incomingTopic.children.length > 0
    ? incomingTopic.children.map(cloneTopicDeep)
    : [cloneTopicDeep({ ...incomingTopic, children: [] })];

  // If targetRoot was previously a leaf turn holding sourceTurns, promote its own turn into
  // the first child so merging turns it into a clean topic-group header without data loss.
  if (
    (!Array.isArray(targetRoot.children) || targetRoot.children.length === 0) &&
    Array.isArray(targetRoot.sourceTurns) &&
    targetRoot.sourceTurns.length > 0
  ) {
    const promotedLeaf = cloneTopicDeep({
      title: targetRoot.title,
      sourceTurns: targetRoot.sourceTurns,
      status: targetRoot.status || '',
      question: targetRoot.question || '',
      conclusion: targetRoot.conclusion || '',
      openItems: targetRoot.openItems || [],
      stepKind: targetRoot.stepKind || '',
      why: targetRoot.why || '',
      children: []
    });
    targetRoot.sourceTurns = [];
    targetRoot.status = '';
    targetRoot.question = '';
    targetRoot.conclusion = '';
    targetRoot.openItems = [];
    targetRoot.children = [promotedLeaf, ...kidsToAdd];
    return;
  }

  targetRoot.children = [...(Array.isArray(targetRoot.children) ? targetRoot.children : []), ...kidsToAdd];
}

function mergeFlowGraphs(flowList = []) {
  const valid = flowList.filter((f) => f && typeof f === 'object');
  if (valid.length === 0) return null;
  let goal = '';
  const summaries = [];
  const edges = [];
  const edgeKeys = new Set();
  const pivots = [];
  const pivotKeys = new Set();

  for (const fl of valid) {
    if (!goal && typeof fl.goal === 'string' && fl.goal.trim()) {
      goal = fl.goal.replace(/\s+/g, ' ').trim().slice(0, 100);
    }
    const sum = String(fl.summary || '').trim();
    if (sum && !summaries.includes(sum)) summaries.push(sum);
    for (const e of Array.isArray(fl.edges) ? fl.edges : []) {
      if (!e || typeof e !== 'object') continue;
      const key = `${e.fromTurn || e.fromNodeId}->${e.toTurn || e.toNodeId}:${e.type || ''}`;
      if (edgeKeys.has(key)) continue;
      edgeKeys.add(key);
      edges.push(e);
    }
    for (const p of Array.isArray(fl.pivots) ? fl.pivots : []) {
      if (!p || typeof p !== 'object') continue;
      const key = `${p.turn || p.nodeId}|${p.from || ''}|${p.to || ''}`;
      if (pivotKeys.has(key)) continue;
      pivotKeys.add(key);
      pivots.push(p);
    }
  }
  return {
    goal,
    summary: summaries.join(' → ').slice(0, 160),
    edges,
    pivots
  };
}

/**
 * Merge an incremental Refine delta into the frozen topic skeleton and existing flow graph.
 * Fails closed when `deltaTopics` is empty so existing session state is never lost.
 */
export function mergeIncrementalRefineOutput(plan, deltaPayload, existingTitle = '') {
  const deltaTopics = deltaPayload && Array.isArray(deltaPayload.topics) ? deltaPayload.topics : [];
  if (deltaTopics.length === 0) {
    throw new Error('Incremental refine returned empty topics array.');
  }
  const mergedTopics = (plan && Array.isArray(plan.frozenTopics) ? plan.frozenTopics : []).map(cloneTopicDeep);
  const norm = (s) => String(s || '').trim().toLowerCase();

  let startIdx = 0;
  if (
    mergedTopics.length > 0 &&
    deltaTopics[0] &&
    norm(deltaTopics[0].title) &&
    norm(deltaTopics[0].title) === norm(mergedTopics[mergedTopics.length - 1].title)
  ) {
    appendTopicIntoRoot(mergedTopics[mergedTopics.length - 1], deltaTopics[0]);
    startIdx = 1;
  }

  for (let i = startIdx; i < deltaTopics.length; i += 1) {
    if (deltaTopics[i] && typeof deltaTopics[i] === 'object') {
      mergedTopics.push(cloneTopicDeep(deltaTopics[i]));
    }
  }

  const prevFlow = plan && plan.existingFlowTurns ? plan.existingFlowTurns : null;
  const nextFlow = deltaPayload && deltaPayload.flow && typeof deltaPayload.flow === 'object' ? deltaPayload.flow : null;
  const mergedFlow = mergeFlowGraphs([prevFlow, nextFlow]);
  if (mergedFlow && nextFlow && nextFlow.summary) {
    mergedFlow.summary = String(nextFlow.summary).trim().slice(0, 160);
  }
  if (mergedFlow && nextFlow && typeof nextFlow.goal === 'string' && nextFlow.goal.trim()) {
    mergedFlow.goal = nextFlow.goal.replace(/\s+/g, ' ').trim().slice(0, 100);
  }

  const sessionTitle =
    (deltaPayload && typeof deltaPayload.sessionTitle === 'string' && deltaPayload.sessionTitle.trim()) ||
    String(existingTitle || '').trim();

  return { topics: mergedTopics, sessionTitle, flow: mergedFlow };
}

/**
 * Merge parallel chunked Refine outputs into one cohesive topic tree and flow graph.
 * Fails closed if no topics were produced.
 */
export function mergeChunkedRefineOutputs(chunkPayloads = [], existingTitle = '') {
  const list = Array.isArray(chunkPayloads) ? chunkPayloads.filter((p) => p && typeof p === 'object') : [];
  const norm = (s) => String(s || '').trim().toLowerCase();
  const mergedTopics = [];
  let sessionTitle = '';
  const flows = [];

  for (const payload of list) {
    if (!sessionTitle && typeof payload.sessionTitle === 'string' && payload.sessionTitle.trim()) {
      sessionTitle = payload.sessionTitle.trim();
    }
    if (payload.flow && typeof payload.flow === 'object') {
      flows.push(payload.flow);
    }
    const topics = Array.isArray(payload.topics) ? payload.topics : [];
    for (const rawTopic of topics) {
      if (!rawTopic || typeof rawTopic !== 'object') continue;
      const last = mergedTopics.length > 0 ? mergedTopics[mergedTopics.length - 1] : null;
      if (last && norm(rawTopic.title) && norm(rawTopic.title) === norm(last.title)) {
        appendTopicIntoRoot(last, rawTopic);
      } else {
        mergedTopics.push(cloneTopicDeep(rawTopic));
      }
    }
  }

  if (mergedTopics.length === 0) {
    throw new Error('Chunked refine returned empty topics array.');
  }
  return {
    topics: mergedTopics,
    sessionTitle: sessionTitle || String(existingTitle || '').trim(),
    flow: mergeFlowGraphs(flows)
  };
}
