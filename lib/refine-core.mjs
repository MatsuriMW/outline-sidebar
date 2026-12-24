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
        title: String(n.title || '').slice(0, 80),
        user: String(n.userPreview || n.title || '').slice(0, 320),
        conclusion: String(n.conclusion || '').slice(0, 260)
      };
      if (isUserQuestionNode(n)) {
        item.question = String(n.question).slice(0, 120);
        item.isUserQuestion = true;
        const replyRaw = String(n.replyPreview || '');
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
        item.reasoning = n.reasoningPreview.trim().slice(0, 180);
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
    '- On every child node, set `stepKind` ("" or one of: goal, question, hypothesis, finding, pivot, decision, action, blocker) and `why` (<= 80 chars ONLY when explaining a key decision/pivot/blocker; leave "" for routine steps).',
    '- `flow`: compact semantic graph referencing input 1-based `turn` numbers (NO invented IDs). Do NOT emit routine sequential `leads_to` or parent->child `branches_to` edges (those are generated automatically). Emit ONLY non-trivial semantic edges (`pivots_to`, `revises`, `blocks`, `raises`, `resolves`, `merges_into`, max 28) and genuine direction changes in `pivots` (max 6). If the conversation is straightforward, keep `edges: []` and `pivots: []`.',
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
