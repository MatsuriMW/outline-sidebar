import { MODEL_STATUSES, STATUS_INFO } from './status.mjs';
import { isUserQuestionNode } from './turn-builder.mjs';
import { EDGE_TYPES, PHASE_KEYS, STEP_KIND_KEYS } from './board-core.mjs';

export const REFINE_MAX_CHARS = 32000;

const PHASE_ENUM = ['', ...PHASE_KEYS];
const STEP_KIND_ENUM = ['', ...STEP_KIND_KEYS];

const LEVEL2_NODE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    title: { type: 'string' },
    sourceTurns: { type: 'array', items: { type: 'integer' } },
    status: { type: 'string' },
    question: { type: 'string' },
    conclusion: { type: 'string' },
    openItems: { type: 'array', items: { type: 'string' } },
    stepKind: { type: 'string', enum: STEP_KIND_ENUM },
    why: { type: 'string' }
  },
  required: ['title', 'sourceTurns', 'status', 'question', 'conclusion', 'openItems', 'stepKind', 'why']
};

const LEVEL1_NODE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    title: { type: 'string' },
    sourceTurns: { type: 'array', items: { type: 'integer' } },
    status: { type: 'string' },
    question: { type: 'string' },
    conclusion: { type: 'string' },
    openItems: { type: 'array', items: { type: 'string' } },
    stepKind: { type: 'string', enum: STEP_KIND_ENUM },
    why: { type: 'string' },
    children: { type: 'array', items: LEVEL2_NODE_SCHEMA }
  },
  required: ['title', 'sourceTurns', 'status', 'question', 'conclusion', 'openItems', 'stepKind', 'why', 'children']
};

const ROOT_TOPIC_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    title: { type: 'string' },
    sourceTurns: { type: 'array', items: { type: 'integer' } },
    status: { type: 'string' },
    question: { type: 'string' },
    conclusion: { type: 'string' },
    openItems: { type: 'array', items: { type: 'string' } },
    phase: { type: 'string', enum: PHASE_ENUM },
    blockSummary: { type: 'string' },
    children: { type: 'array', items: LEVEL1_NODE_SCHEMA }
  },
  required: ['title', 'sourceTurns', 'status', 'question', 'conclusion', 'openItems', 'phase', 'blockSummary', 'children']
};

const FLOW_EDGE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    fromTurn: { type: 'integer' },
    toTurn: { type: 'integer' },
    type: { type: 'string', enum: EDGE_TYPES },
    label: { type: 'string' }
  },
  required: ['fromTurn', 'toTurn', 'type', 'label']
};

const FLOW_PIVOT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    turn: { type: 'integer' },
    from: { type: 'string' },
    to: { type: 'string' },
    reason: { type: 'string' }
  },
  required: ['turn', 'from', 'to', 'reason']
};

const FLOW_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    summary: { type: 'string' },
    edges: { type: 'array', items: FLOW_EDGE_SCHEMA },
    pivots: { type: 'array', items: FLOW_PIVOT_SCHEMA }
  },
  required: ['summary', 'edges', 'pivots']
};

export const REFINE_OUTPUT_JSON_SCHEMA = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  type: 'object',
  additionalProperties: false,
  properties: {
    sessionTitle: { type: 'string' },
    topics: { type: 'array', items: ROOT_TOPIC_SCHEMA },
    flow: FLOW_SCHEMA
  },
  required: ['sessionTitle', 'topics', 'flow']
};

export function serializeSessionForRefine(sessionOrNodes, maxChars = REFINE_MAX_CHARS) {
  const nodes = Array.isArray(sessionOrNodes)
    ? sessionOrNodes
    : Array.isArray(sessionOrNodes && sessionOrNodes.nodes)
      ? sessionOrNodes.nodes
      : [];
  const branchesByParent = new Map();
  for (const n of nodes) {
    if (n && (n.kind === 'subagent' || n.kind === 'swarm') && n.parentId) {
      if (!branchesByParent.has(n.parentId)) branchesByParent.set(n.parentId, []);
      branchesByParent.get(n.parentId).push(n.title);
    }
  }
  const turns = nodes
    .filter((n) => n && !n.isTopicGroup && n.kind !== 'subagent' && n.kind !== 'swarm')
    .map((n, idx) => {
      const item = {
        turn: idx + 1,
        title: String(n.title || '').replace(/\s+/g, ' ').trim().slice(0, 80),
        user: String(n.userPreview || n.title || '').replace(/\s+/g, ' ').trim().slice(0, 320),
        conclusion: String(n.conclusion || '').replace(/\s+/g, ' ').trim().slice(0, 260)
      };
      if (isUserQuestionNode(n)) {
        item.question = String(n.question).replace(/\s+/g, ' ').trim().slice(0, 120);
        item.isUserQuestion = true;
        const replyRaw = String(n.replyPreview || '').replace(/\s+/g, ' ').trim();
        if (replyRaw && replyRaw !== item.conclusion) {
          item.reply = replyRaw.slice(0, 320);
        }
      }
      if (Array.isArray(n.openItems) && n.openItems.length > 0) {
        item.openItems = n.openItems.slice(0, 4);
      }
      if (Array.isArray(n.touchedFiles) && n.touchedFiles.length > 0) {
        item.files = n.touchedFiles.slice(0, 6).map((f) => String(f).split(/[\\/]/).pop());
      }
      if (n.verifiedByCommand) item.verified = true;
      if (n.isStatusManual && n.status) item.status = n.status;
      if (typeof n.reasoningPreview === 'string' && n.reasoningPreview.trim()) {
        item.reasoning = n.reasoningPreview.replace(/\s+/g, ' ').trim().slice(0, 180);
      }
      const kids = branchesByParent.get(n.id);
      if (kids && kids.length > 0) item.branches = kids.slice(0, 5);
      return item;
    });

  if (turns.length === 0) return '[]';
  const json = JSON.stringify(turns);
  if (json.length <= maxChars) return json;

  const kept = [turns[0]];
  const keptIdx = new Set([0]);
  let budget = Math.max(0, maxChars - JSON.stringify(kept).length);
  const questionBudget = Math.floor(budget * 0.45);
  let qSpent = 0;

  for (let i = turns.length - 1; i >= 1; i -= 1) {
    if (!turns[i].isUserQuestion) continue;
    const cost = JSON.stringify(turns[i]).length + 2;
    if (cost <= questionBudget - qSpent && cost <= budget) {
      keptIdx.add(i);
      qSpent += cost;
      budget -= cost;
    }
  }
  const signalBudget = Math.floor(budget * 0.45);
  let sSpent = 0;
  for (let i = turns.length - 1; i >= 1; i -= 1) {
    if (keptIdx.has(i)) continue;
    const t = turns[i];
    const isSignal = Boolean(t.reasoning || t.verified || t.status === 'ERRORED' || t.status === 'NEEDOK');
    if (!isSignal) continue;
    const cost = JSON.stringify(t).length + 2;
    if (cost <= signalBudget - sSpent && cost <= budget) {
      keptIdx.add(i);
      sSpent += cost;
      budget -= cost;
    }
  }
  for (let i = turns.length - 1; i >= 1; i -= 1) {
    if (keptIdx.has(i)) continue;
    const cost = JSON.stringify(turns[i]).length + 2;
    if (cost > budget) continue;
    keptIdx.add(i);
    budget -= cost;
  }
  const ordered = turns.filter((_, idx) => keptIdx.has(idx));
  return JSON.stringify(ordered);
}

export function buildRefineSystemInstructions() {
  const statusList = MODEL_STATUSES.map((st) => `${st}(${STATUS_INFO[st].meaning})`).join(', ');
  return [
    'You are an outline organizer. Group the following conversation turns into a clean topic tree.',
    'Rules:',
    '- Output ONLY valid JSON: {"sessionTitle":"short overall title <= 20 chars","topics":[{"title":"...","sourceTurns":[],"status":"","question":"","conclusion":"","openItems":[],"phase":"explore","blockSummary":"...","children":[{"title":"...","sourceTurns":[1],"status":"DONE","question":"...","conclusion":"...","openItems":[],"stepKind":"action","why":"","children":[]}]}],"flow":{"summary":"1-sentence thought progression","edges":[{"fromTurn":1,"toTurn":3,"type":"pivots_to","label":"short reason"}],"pivots":[{"turn":3,"from":"old idea","to":"new direction","reason":"concise why"}]}}',
    '- No markdown fences, no commentary, no preamble.',
    '- Max 3 levels total (root topic -> turn -> optional sub-problem).',
    '- sessionTitle: concise overall title for the whole conversation (<= 20 chars, same language as the conversation).',
    '- One root block = one distinct task or subject (clean group header noun phrase title <= 20 chars; leave conclusion/question/openItems empty and sourceTurns [] on roots that have children).',
    '- On every root block, set `phase` ("" or one of: explore, hypothesize, pivot, build, verify, decide) and `blockSummary` (<= 60 chars, single phrase summarizing this phase).',
    '- On every child node, set `stepKind` ("" or one of: goal, question, hypothesis, finding, pivot, decision, action, blocker) and `why` (<= 80 chars ONLY when explaining a key decision/pivot/blocker; leave "" for routine steps). Write `why` in the SAME language as the conversation (distill or translate any English `reasoning` cues into concise trade-off phrasing, e.g. "Rejected A -> chose B: reason").',
    '- `flow`: compact semantic graph referencing input 1-based `turn` numbers (NO invented IDs). Do NOT emit routine sequential `leads_to` or parent->child `branches_to` edges (those are generated automatically). Emit non-trivial semantic edges (`pivots_to`, `revises`, `blocks`, `raises`, `resolves`, `merges_into`, max 28) with crisp labels (<= 14 chars) whenever an earlier assumption/approach was revised, blocked, or led directly to a later decision, plus genuine direction changes in `pivots` (max 6). If the conversation is straightforward, keep `edges: []` and `pivots: []`.',
    '- Every input turn `turn` number MUST be mapped via `sourceTurns: [N]` (or `[N, M]` if merged) on its child node so pins, files, and command verification stay attached.',
    '- Child turns use concise verb-first titles <= 24 chars in the SAME language as the conversation.',
    `- Optional status per node (empty string or one of: ${statusList}).`,
    '- ONLY include `openItems` that remain genuinely unresolved at the END of the conversation; if an earlier question or choice was answered/decided in a later turn, set `openItems: []`.',
    '- Preserve snake_case identifiers verbatim (do NOT strip underscores `_`).',
    '- Put concise settled findings in conclusion (1 sentence).',
    '- HIGH PRIORITY FOR USER QUESTIONS (to surface and clear knowledge debt):',
    '  - Any turn where the user asks a substantive question (asking why, how something works, differences, trade-offs, design rationale, debugging cause, etc., including turns marked `isUserQuestion: true` or implicit questions in `user` without `?`/`？`; exclude pure execution commands like "fix this" or single-word confirmations) carries HIGHER weight than routine execution steps.',
    '  - Do NOT merge, fold away, or omit a user question turn; each MUST appear as its own node in the outline under its topic root (or as its own root if it spans topics), mapped accurately via `sourceTurns: [N]`.',
    '  - For every user question node: write `title` as a concise question headline (<= 24 chars, same language, ending with ?/？ when natural), write `question` as the complete clear question (<= 120 chars, ending with ?/？), and write the actual substantive ANSWER in `conclusion` (1–2 sentences, <= 260 chars; state the concrete answer/reason directly, never vague filler like "Answered user question").',
    '  - For pure execution turns without a user question, leave `question: ""` and summarize the change/result in `conclusion`.'
  ].join('\n');
}

export function buildRefinePrompt(serializedTurns) {
  return [
    buildRefineSystemInstructions(),
    '',
    'Conversation turns JSON:',
    serializedTurns
  ].join('\n');
}

export function parseRefinedPayloadJson(rawStdout) {
  let candidate = String(rawStdout || '').trim();
  if (!candidate) {
    throw new Error('Lightweight model returned empty output.');
  }
  // Unwrap `agy --output-format json` envelope `{ status, response }`
  try {
    const outer = JSON.parse(candidate);
    if (outer && typeof outer === 'object' && !Array.isArray(outer)) {
      if (outer.status && outer.status !== 'SUCCESS' && !outer.response) {
        throw new Error(`Refine model status: ${outer.status}`);
      }
      if (typeof outer.response === 'string') {
        candidate = outer.response.trim();
      } else if (Array.isArray(outer.topics)) {
        if (outer.topics.length === 0) throw new Error('Refined topics array is empty.');
        return {
          topics: outer.topics,
          sessionTitle: typeof outer.sessionTitle === 'string' ? outer.sessionTitle.trim() : '',
          flow: outer.flow && typeof outer.flow === 'object' && !Array.isArray(outer.flow) ? outer.flow : null
        };
      }
    }
  } catch (err) {
    if (err && /Refine model status|Refined topics array/.test(err.message)) throw err;
  }

  candidate = candidate
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  let parsed = null;
  try {
    parsed = JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      parsed = JSON.parse(candidate.slice(start, end + 1));
    }
  }

  const topics = parsed && Array.isArray(parsed.topics) ? parsed.topics : null;
  if (!topics || topics.length === 0) {
    throw new Error('Model response did not contain a non-empty topics array.');
  }
  const sessionTitle = parsed && typeof parsed.sessionTitle === 'string' ? parsed.sessionTitle.trim() : '';
  const flow = parsed && parsed.flow && typeof parsed.flow === 'object' && !Array.isArray(parsed.flow) ? parsed.flow : null;
  return { topics, sessionTitle, flow };
}

export function parseRefinedTopicsJson(rawStdout) {
  return parseRefinedPayloadJson(rawStdout).topics;
}

function isPureBranchNode(node) {
  return Boolean(node && (node.kind === 'subagent' || node.kind === 'swarm'));
}

function nodeToFrozenTopicObject(node, childrenMap) {
  const kids = (childrenMap.get(node.id) || [])
    .filter((k) => k && !isPureBranchNode(k))
    .map((k) => nodeToFrozenTopicObject(k, childrenMap));
  const srcTurns = Array.isArray(node.sourceTurns) && node.sourceTurns.length > 0
    ? node.sourceTurns.slice()
    : (!node.isTopicGroup && Number(node.turn) > 0 ? [Math.floor(Number(node.turn))] : []);
  const out = {
    title: String(node.title || '').trim(),
    sourceTurns: srcTurns,
    status: String(node.status || '').trim(),
    question: String(node.question || '').trim(),
    conclusion: String(node.conclusion || '').trim(),
    openItems: Array.isArray(node.openItems) ? node.openItems.slice(0, 6) : [],
    children: kids
  };
  if (!node.parentId) {
    out.phase = String(node.phase || '').trim();
    out.blockSummary = String(node.blockSummary || '').trim();
  } else {
    out.stepKind = String(node.stepKind || '').trim();
    out.why = String(node.why || '').trim();
  }
  return out;
}

/**
 * Determine whether a session qualifies for incremental Refine (freezing existing curated roots
 * and organizing only newly appended tail turns to preserve spatial memory and lower latency).
 */
export function extractIncrementalRefinePlan(session, allInputNodes) {
  if (!session || !session.refined || !session.hasUnrefinedTurns) {
    return { isIncremental: false };
  }
  const existingNodes = Array.isArray(session.nodes) ? session.nodes : [];
  if (existingNodes.length === 0) return { isIncremental: false };

  const curatedNodes = existingNodes.filter((n) => {
    if (!n || isPureBranchNode(n)) return false;
    if (n.isTopicGroup) return true;
    const hasSrc = Array.isArray(n.sourceTurns) && n.sourceTurns.length > 0;
    return !(n.source === 'transcript' && !hasSrc);
  });
  if (curatedNodes.length === 0) return { isIncremental: false };

  const curatedIds = new Set(curatedNodes.map((n) => n.id));
  const childrenMap = new Map();
  let maxRefinedTurn = 0;

  for (const n of curatedNodes) {
    const pid = n.parentId && curatedIds.has(n.parentId) ? n.parentId : '__root__';
    if (!childrenMap.has(pid)) childrenMap.set(pid, []);
    childrenMap.get(pid).push(n);

    if (Array.isArray(n.sourceTurns) && n.sourceTurns.length > 0) {
      for (const rawT of n.sourceTurns) {
        const t = Math.floor(Number(rawT));
        if (Number.isFinite(t) && t > maxRefinedTurn) maxRefinedTurn = t;
      }
    } else if (!n.isTopicGroup && Number(n.turn) > maxRefinedTurn) {
      maxRefinedTurn = Math.floor(Number(n.turn));
    }
  }

  const frozenRoots = (childrenMap.get('__root__') || [])
    .map((r) => nodeToFrozenTopicObject(r, childrenMap))
    .filter((t) => t.title);
  if (frozenRoots.length === 0 || maxRefinedTurn <= 0) {
    return { isIncremental: false };
  }

  const inputList = Array.isArray(allInputNodes) ? allInputNodes : [];
  const mainInputs = inputList.filter((n) => n && !n.isTopicGroup && !isPureBranchNode(n));
  if (mainInputs.length <= maxRefinedTurn) {
    return { isIncremental: false };
  }

  const tailTurns = [];
  for (let idx = maxRefinedTurn; idx < mainInputs.length; idx += 1) {
    const n = mainInputs[idx];
    const item = {
      turn: idx + 1,
      title: String(n.title || '').replace(/\s+/g, ' ').trim().slice(0, 80),
      user: String(n.userPreview || n.title || '').replace(/\s+/g, ' ').trim().slice(0, 320),
      conclusion: String(n.conclusion || '').replace(/\s+/g, ' ').trim().slice(0, 260)
    };
    if (isUserQuestionNode(n)) {
      item.question = String(n.question).replace(/\s+/g, ' ').trim().slice(0, 120);
      item.isUserQuestion = true;
      const replyRaw = String(n.replyPreview || '').replace(/\s+/g, ' ').trim();
      if (replyRaw && replyRaw !== item.conclusion) item.reply = replyRaw.slice(0, 320);
    }
    if (Array.isArray(n.openItems) && n.openItems.length > 0) item.openItems = n.openItems.slice(0, 4);
    if (Array.isArray(n.touchedFiles) && n.touchedFiles.length > 0) {
      item.files = n.touchedFiles.slice(0, 6).map((f) => String(f).split(/[\\/]/).pop());
    }
    if (n.verifiedByCommand) item.verified = true;
    if (n.isStatusManual && n.status) item.status = n.status;
    if (typeof n.reasoningPreview === 'string' && n.reasoningPreview.trim()) {
      item.reasoning = n.reasoningPreview.replace(/\s+/g, ' ').trim().slice(0, 180);
    }
    tailTurns.push(item);
  }
  if (tailTurns.length === 0) return { isIncremental: false };

  // Build compact summary of frozen roots so the LLM knows where new turns belong
  const existingSummary = frozenRoots.map((rt) => {
    const turns = [];
    const collect = (o) => {
      for (const t of o.sourceTurns || []) turns.push(t);
      for (const k of o.children || []) collect(k);
    };
    collect(rt);
    turns.sort((a, b) => a - b);
    return {
      title: rt.title,
      phase: rt.phase || '',
      turnRange: turns.length > 0 ? `#${turns[0]}-#${turns[turns.length - 1]}` : '',
      lastTurn: turns.length > 0 ? turns[turns.length - 1] : 0
    };
  });

  // Translate existing flow nodeIds back to turn numbers so merge stays valid after rebuild
  const idToTurn = new Map();
  for (const n of curatedNodes) {
    if (n.isTopicGroup) continue;
    const t = Array.isArray(n.sourceTurns) && n.sourceTurns.length > 0
      ? Math.floor(Number(n.sourceTurns[0]))
      : Math.floor(Number(n.turn));
    if (Number.isFinite(t) && t > 0) idToTurn.set(n.id, t);
  }
  const existingFlowTurns = session.flow && typeof session.flow === 'object'
    ? {
        summary: String(session.flow.summary || '').trim(),
        edges: (Array.isArray(session.flow.edges) ? session.flow.edges : [])
          .map((e) => ({
            fromTurn: idToTurn.get(e.fromNodeId) || 0,
            toTurn: idToTurn.get(e.toNodeId) || 0,
            type: e.type,
            label: e.label || ''
          }))
          .filter((e) => e.fromTurn > 0 && e.toTurn > 0 && e.fromTurn !== e.toTurn),
        pivots: (Array.isArray(session.flow.pivots) ? session.flow.pivots : [])
          .map((p) => ({
            turn: idToTurn.get(p.nodeId) || 0,
            from: p.from || '',
            to: p.to || '',
            reason: p.reason || ''
          }))
          .filter((p) => p.turn > 0)
      }
    : null;

  return {
    isIncremental: true,
    maxRefinedTurn,
    frozenTopics: frozenRoots,
    existingSummary,
    existingFlowTurns,
    tailTurns,
    tailTurnsJson: JSON.stringify(tailTurns),
    newTurnsCount: tailTurns.length
  };
}

/**
 * Build an incremental Refine prompt that reuses REFINE_OUTPUT_JSON_SCHEMA and organizes ONLY
 * newly appended tail turns while referencing the existing frozen topic skeleton.
 */
export function buildIncrementalRefinePrompt(plan) {
  return [
    buildRefineSystemInstructions(),
    '',
    'INCREMENTAL MODE (CRITICAL):',
    `- Existing topics already cover turns 1..${plan.maxRefinedTurn}. DO NOT repeat or emit nodes for turns 1..${plan.maxRefinedTurn}.`,
    '- Emit `topics` covering ONLY the new tail turns below, preserving their exact `turn` numbers inside `sourceTurns`.',
    '- If the first new turn(s) continue the LAST existing topic, reuse its EXACT `title` and `phase` on your first topic object so they append seamlessly.',
    '- Keep `sessionTitle` consistent with the conversation unless the overall focus shifted materially.',
    `- In \`flow.edges\`, you may link from earlier turns 1..${plan.maxRefinedTurn} into new tail turns to capture revisions, blockers, or pivots.`,
    '',
    'Existing frozen topics summary JSON:',
    JSON.stringify(plan.existingSummary || []),
    '',
    'NEW tail conversation turns JSON:',
    plan.tailTurnsJson
  ].join('\n');
}

function unescapeJsonStringLiteral(literal) {
  try {
    return String(JSON.parse(`"${literal}"`));
  } catch {
    return literal.replace(/\\"/g, '"').replace(/\\\\/g, '\\').trim();
  }
}

function countTurnsInTopicObject(topic) {
  const seen = new Set();
  let fallbackCount = 0;
  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node.sourceTurns) && node.sourceTurns.length > 0) {
      for (const raw of node.sourceTurns) {
        const n = Math.floor(Number(raw));
        if (Number.isFinite(n) && n > 0) seen.add(n);
      }
    }
    const kids = Array.isArray(node.children) ? node.children : [];
    if (kids.length > 0) {
      for (const k of kids) walk(k);
    } else if (!Array.isArray(node.sourceTurns) || node.sourceTurns.length === 0) {
      fallbackCount += 1;
    }
  };
  walk(topic);
  return seen.size > 0 ? seen.size : fallbackCount;
}

/**
 * Pure, never-throws streaming parser for partial Refine JSON output.
 * Extracts `sessionTitle`, any closed top-level `topics` objects, seen topic titles,
 * mapped turn counts, and whether the `flow` section has begun streaming.
 */
export function extractPartialRefineProgress(rawBuffer) {
  const empty = {
    sessionTitle: '',
    completedTopics: [],
    topicTitles: [],
    parsedTopicsCount: 0,
    parsedTurnsCount: 0,
    hasFlowStarted: false
  };
  try {
    let text = String(rawBuffer || '').trim();
    if (!text) return empty;
    text = text.replace(/^```(?:json)?\s*/i, '');
    const objStart = text.indexOf('{');
    if (objStart === -1) return empty;
    const src = text.slice(objStart);

    let sessionTitle = '';
    const titleMatch = src.match(/"sessionTitle"\s*:\s*"((?:\\.|[^"\\])*)"/);
    if (titleMatch && titleMatch[1] !== undefined) {
      sessionTitle = unescapeJsonStringLiteral(titleMatch[1]).trim();
    }

    const topicsKeyMatch = src.match(/"topics"\s*:\s*\[/);
    if (!topicsKeyMatch || topicsKeyMatch.index === undefined) {
      return { ...empty, sessionTitle, hasFlowStarted: /"flow"\s*:\s*\{/.test(src) };
    }

    const arrStart = topicsKeyMatch.index + topicsKeyMatch[0].length;
    const completedTopics = [];
    const topicTitles = [];
    let inString = false;
    let escape = false;
    let depth = 0;
    let topicObjStart = -1;
    let topicsArrayEnd = -1;

    for (let i = arrStart; i < src.length; i += 1) {
      const ch = src[i];
      if (inString) {
        if (escape) {
          escape = false;
        } else if (ch === '\\') {
          escape = true;
        } else if (ch === '"') {
          inString = false;
        }
        continue;
      }
      if (ch === '"') {
        inString = true;
        continue;
      }
      if (ch === '{') {
        if (depth === 0) topicObjStart = i;
        depth += 1;
      } else if (ch === '}') {
        if (depth > 0) depth -= 1;
        if (depth === 0 && topicObjStart !== -1) {
          const slice = src.slice(topicObjStart, i + 1);
          topicObjStart = -1;
          try {
            const parsed = JSON.parse(slice);
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
              completedTopics.push(parsed);
              const t = typeof parsed.title === 'string' ? parsed.title.trim() : '';
              if (t && !topicTitles.includes(t)) topicTitles.push(t);
            }
          } catch {
            // Ignore malformed partial topic slice
          }
        }
      } else if (ch === ']' && depth === 0) {
        topicsArrayEnd = i;
        break;
      }
    }

    let parsedTurnsCount = 0;
    for (const topic of completedTopics) {
      parsedTurnsCount += countTurnsInTopicObject(topic);
    }

    // Extract title & already-closed sourceTurns inside the currently streaming topic
    if (topicObjStart !== -1 && topicsArrayEnd === -1) {
      const tail = src.slice(topicObjStart);
      const inProgTitle = tail.match(/"title"\s*:\s*"((?:\\.|[^"\\])*)"/);
      if (inProgTitle && inProgTitle[1] !== undefined) {
        const t = unescapeJsonStringLiteral(inProgTitle[1]).trim();
        if (t && !topicTitles.includes(t)) topicTitles.push(t);
      }
      const turnArrRe = /"sourceTurns"\s*:\s*\[([^\]]*)\]/g;
      let tm;
      const tailTurns = new Set();
      while ((tm = turnArrRe.exec(tail))) {
        const nums = tm[1].match(/\d+/g) || [];
        for (const numStr of nums) {
          const n = Math.floor(Number(numStr));
          if (Number.isFinite(n) && n > 0) tailTurns.add(n);
        }
      }
      parsedTurnsCount += tailTurns.size;
    }

    const sliceAfterTopics = topicsArrayEnd !== -1 ? src.slice(topicsArrayEnd + 1) : '';
    const hasFlowStarted = Boolean(sliceAfterTopics && /"flow"\s*:\s*\{/.test(sliceAfterTopics));

    return {
      sessionTitle,
      completedTopics,
      topicTitles,
      parsedTopicsCount: completedTopics.length,
      parsedTurnsCount,
      hasFlowStarted
    };
  } catch {
    return empty;
  }
}

/**
 * Lightweight in-memory Refine progress tracker shared across all four hosts.
 * Transient preview payloads are never persisted to session.json.
 */
export function createRefineProgressTracker() {
  const entries = new Map();

  function snapshotOf(entry) {
    if (!entry) return null;
    return {
      active: Boolean(entry.active),
      startedAt: entry.startedAt,
      stage: entry.stage,
      totalTurns: entry.totalTurns,
      incremental: Boolean(entry.incremental),
      newTurnsCount: Number(entry.newTurnsCount) || 0,
      parsedTopicsCount: entry.parsedTopicsCount,
      parsedTurnsCount: entry.parsedTurnsCount,
      sessionTitle: entry.sessionTitle,
      topicTitles: entry.topicTitles.slice(0, 8),
      previewPayload: entry.previewPayload || null
    };
  }

  return {
    start(id, { totalTurns = 0, incremental = false, newTurnsCount = 0 } = {}) {
      const key = String(id || '');
      if (!key) return null;
      const entry = {
        active: true,
        startedAt: Date.now(),
        stage: 'preparing',
        totalTurns: Math.max(0, Math.floor(Number(totalTurns) || 0)),
        incremental: Boolean(incremental),
        newTurnsCount: Math.max(0, Math.floor(Number(newTurnsCount) || 0)),
        parsedTopicsCount: 0,
        parsedTurnsCount: 0,
        sessionTitle: '',
        topicTitles: [],
        lastPreviewTopicCount: 0,
        previewPayload: null
      };
      entries.set(key, entry);
      return snapshotOf(entry);
    },
    setStage(id, stage) {
      const entry = entries.get(String(id || ''));
      if (!entry || !stage) return;
      entry.stage = String(stage);
    },
    updateFromStream(id, rawText, buildPreviewFn) {
      const entry = entries.get(String(id || ''));
      if (!entry) return null;
      const p = extractPartialRefineProgress(rawText);
      entry.stage = p.hasFlowStarted ? 'linking' : 'streaming';
      if (p.sessionTitle) entry.sessionTitle = p.sessionTitle;
      if (p.topicTitles.length > 0) entry.topicTitles = p.topicTitles;
      entry.parsedTopicsCount = p.parsedTopicsCount;
      entry.parsedTurnsCount = p.parsedTurnsCount;
      if (
        typeof buildPreviewFn === 'function' &&
        p.completedTopics.length > 0 &&
        p.completedTopics.length > entry.lastPreviewTopicCount
      ) {
        entry.lastPreviewTopicCount = p.completedTopics.length;
        try {
          const built = buildPreviewFn({
            sessionTitle: entry.sessionTitle,
            topics: p.completedTopics
          });
          if (built && typeof built === 'object') {
            entry.previewPayload = built;
          }
        } catch {
          // Never interrupt refine streaming on preview build errors
        }
      }
      return snapshotOf(entry);
    },
    get(id) {
      return snapshotOf(entries.get(String(id || '')));
    },
    clear(id) {
      entries.delete(String(id || ''));
    }
  };
}
