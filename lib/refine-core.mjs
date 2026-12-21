import { MODEL_STATUSES, STATUS_INFO } from './status.mjs';

export const REFINE_MAX_CHARS = 20000;

const LEVEL2_NODE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    title: { type: 'string' },
    sourceTurns: { type: 'array', items: { type: 'integer' } },
    status: { type: 'string' },
    question: { type: 'string' },
    conclusion: { type: 'string' },
    openItems: { type: 'array', items: { type: 'string' } }
  },
  required: ['title', 'sourceTurns', 'status', 'question', 'conclusion', 'openItems']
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
    children: { type: 'array', items: LEVEL2_NODE_SCHEMA }
  },
  required: ['title', 'sourceTurns', 'status', 'question', 'conclusion', 'openItems', 'children']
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
    children: { type: 'array', items: LEVEL1_NODE_SCHEMA }
  },
  required: ['title', 'sourceTurns', 'status', 'question', 'conclusion', 'openItems', 'children']
};

export const REFINE_OUTPUT_JSON_SCHEMA = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  type: 'object',
  additionalProperties: false,
  properties: {
    sessionTitle: { type: 'string' },
    topics: { type: 'array', items: ROOT_TOPIC_SCHEMA }
  },
  required: ['sessionTitle', 'topics']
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
      if (Array.isArray(n.openItems) && n.openItems.length > 0) {
        item.openItems = n.openItems.slice(0, 4);
      }
      if (Array.isArray(n.touchedFiles) && n.touchedFiles.length > 0) {
        item.files = n.touchedFiles.slice(0, 6).map((f) => String(f).split(/[\\/]/).pop());
      }
      if (n.verifiedByCommand) item.verified = true;
      if (n.isStatusManual && n.status) item.status = n.status;
      const kids = branchesByParent.get(n.id);
      if (kids && kids.length > 0) item.branches = kids.slice(0, 5);
      return item;
    });

  if (turns.length === 0) return '[]';
  const json = JSON.stringify(turns);
  if (json.length <= maxChars) return json;

  const kept = [turns[0]];
  let budget = maxChars - JSON.stringify(kept).length;
  const tail = [];
  for (let i = turns.length - 1; i >= 1; i -= 1) {
    const cost = JSON.stringify(turns[i]).length + 2;
    if (cost > budget) break;
    tail.unshift(turns[i]);
    budget -= cost;
  }
  return JSON.stringify([...kept, ...tail]);
}

export function buildRefineSystemInstructions() {
  const statusList = MODEL_STATUSES.map((st) => `${st}(${STATUS_INFO[st].meaning})`).join(', ');
  return [
    'You are an outline organizer. Group the following conversation turns into a clean topic tree.',
    'Rules:',
    '- Output ONLY valid JSON: {"sessionTitle":"short overall title <= 20 chars","topics":[{"title":"...","sourceTurns":[],"status":"","question":"","conclusion":"","openItems":[],"children":[{"title":"...","sourceTurns":[1],"status":"DONE","question":"...","conclusion":"...","openItems":[],"children":[]}]}]}',
    '- No markdown fences, no commentary, no preamble.',
    '- Max 3 levels total (root topic -> turn -> optional sub-problem).',
    '- sessionTitle: concise overall title for the whole conversation (<= 20 chars, same language as the conversation).',
    '- One root block = one distinct task or subject (clean group header noun phrase title <= 20 chars; leave conclusion/question/openItems empty and sourceTurns [] on roots that have children).',
    '- Every input turn `turn` number MUST be mapped via `sourceTurns: [N]` (or `[N, M]` if merged) on its child node so pins, files, and command verification stay attached.',
    '- Child turns use concise verb-first titles <= 24 chars in the SAME language as the conversation.',
    `- Optional status per node (empty string or one of: ${statusList}).`,
    '- ONLY include `openItems` that remain genuinely unresolved at the END of the conversation; if an earlier question or choice was answered/decided in a later turn, set `openItems: []`.',
    '- Preserve snake_case identifiers verbatim (do NOT strip underscores `_`).',
    '- Put concise settled findings in conclusion (1 sentence) and analytical user questions in question (ending with ?/？).'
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
          sessionTitle: typeof outer.sessionTitle === 'string' ? outer.sessionTitle.trim() : ''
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
  return { topics, sessionTitle };
}

export function parseRefinedTopicsJson(rawStdout) {
  return parseRefinedPayloadJson(rawStdout).topics;
}
