import assert from "node:assert/strict";
import test from "node:test";
import { GLOBAL_EDGE_TYPES, buildGlobalBoardViewModel, globalBoardToMarkdown } from "../lib/global-board-core.mjs";
import {
  MAX_DEPTH,
  appendTurnNode,
  applyGeneratedOutline,
  applyRegroupMappings,
  buildNodesFromMessages,
  buildNodesFromTopics,
  buildOutlineStats,
  clampParent,
  extractCommandFailureHint,
  extractLogOrStackTitle,
  extractScoredThinkingCues,
  getNodeDepth,
  isPoliteOfferQuestion,
  parseAntigravityTranscript,
  parseCodexRolloutJsonl,
  parseCodexThreadItems,
  toMarkdown,
  updateNodeFlagsInSession,
} from "../lib/outline-core.mjs";
import {
  REFINE_MAX_CHARS,
  parseRefinedPayloadJson,
  parseRefinedTopicsJson,
  serializeSessionForRefine,
} from "../lib/refine-core.mjs";
import {
  EDGE_TYPES,
  MAX_PIVOTS,
  MAX_SEMANTIC_EDGES,
  boardToMermaid,
  deriveBoardViewModel,
  extractThinkingCue,
  normalizeFlowGraph,
} from "../lib/board-core.mjs";
import {
  ZOOM_MAX,
  ZOOM_MIN,
  clampCamera,
  computeBoardLayout,
  fitBoardCamera,
  fitWidth,
  fitted,
  focusRect,
  getZoomTier,
  zoomedAt,
} from "../lib/browser/board-layout.mjs";

const DEFAULT_SEED = 20261225;
const DEFAULT_ITERS = 200;

const SEED = (() => {
  const raw = process.env.FUZZ_SEED;
  if (raw === undefined || raw === "") return DEFAULT_SEED;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed >>> 0 : DEFAULT_SEED;
})();

const ITERS = (() => {
  const raw = process.env.FUZZ_ITERS;
  if (raw === undefined || raw === "") return DEFAULT_ITERS;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_ITERS;
})();

const ctx = (iter) => `[fuzz seed=${SEED} iters=${ITERS} iter=${iter}]`;

// Mulberry32 deterministic PRNG
function makeRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng, min, maxInclusive) {
  return min + Math.floor(rng() * (maxInclusive - min + 1));
}

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

const UNICODE_POOL = [
  "Fix auth bug",
  "为什么这里需要锁？",
  "🚀🔥💡 emoji title with \u200b zero-width",
  "# Heading **bold** `code` [link](https://example.invalid)",
  "line1\r\nline2\n\tindented",
  "__proto__",
  "constructor",
  "toString",
  "```json\n{\"a\":1}\n```",
  "null\u0000byte\u0007bell",
  "日本語テスト 한국어 العربية",
  "",
  "   ",
  "x".repeat(400),
];

const STATUS_POOL = ["", null, "DONE", "DOING", "TODO", "BLOCKED", "ASK", "WAIT", "INVALID", 42, "__proto__"];
const LENS_POOL = ["all", "qa", "conclusions", "open", "unknown", ""];

function assertTreeInvariants(nodes, label) {
  const byId = new Map();
  for (const n of nodes) {
    assert.ok(n && typeof n === "object", `${label}: node must be object`);
    assert.equal(typeof n.id, "string", `${label}: node.id must be string`);
    byId.set(n.id, n);
  }
  for (const n of nodes) {
    // Strictly acyclic check via parentId walk
    const seen = new Set();
    let cur = n;
    let steps = 0;
    while (cur && cur.parentId) {
      assert.ok(!seen.has(cur.id), `${label}: cycle detected at ${cur.id}`);
      seen.add(cur.id);
      const next = byId.get(cur.parentId);
      if (!next) break;
      cur = next;
      steps += 1;
      assert.ok(steps <= nodes.length + 1, `${label}: parent walk exceeded node count`);
    }
    const depth = getNodeDepth(nodes, n.id);
    assert.ok(
      depth <= MAX_DEPTH,
      `${label}: node ${n.id} depth ${depth} exceeds MAX_DEPTH=${MAX_DEPTH}`,
    );
  }
}

function assertStatsConsistent(nodes, label) {
  const stats = buildOutlineStats(nodes);
  for (const [k, v] of Object.entries(stats)) {
    assert.ok(Number.isInteger(v) && v >= 0, `${label}: stats.${k}=${v} must be non-negative integer`);
  }
  assert.ok(stats.topicsCount <= nodes.length, `${label}: topicsCount > nodes.length`);
  assert.ok(stats.questionsCount <= nodes.length, `${label}: questionsCount > nodes.length`);
  assert.ok(stats.conclusionsCount <= nodes.length, `${label}: conclusionsCount > nodes.length`);
  assert.ok(stats.verifiedCount <= nodes.length, `${label}: verifiedCount > nodes.length`);
  assert.ok(stats.staleCount <= nodes.length, `${label}: staleCount > nodes.length`);
  assert.ok(stats.branchesCount <= nodes.length, `${label}: branchesCount > nodes.length`);
}

function makeRandomTopicTree(rng, maxDepth = 5) {
  const makeNode = (depth) => {
    const childCount = depth < maxDepth && rng() < 0.6 ? randInt(rng, 0, 3) : 0;
    const children = [];
    for (let i = 0; i < childCount; i += 1) {
      children.push(makeNode(depth + 1));
    }
    return {
      title: pick(rng, UNICODE_POOL),
      question: rng() < 0.5 ? pick(rng, UNICODE_POOL) : "",
      conclusion: rng() < 0.5 ? pick(rng, UNICODE_POOL) : "",
      status: pick(rng, STATUS_POOL),
      openItems: rng() < 0.4 ? [pick(rng, UNICODE_POOL)] : [],
      touchedFiles: rng() < 0.4 ? ["lib/outline-core.mjs", "a\\b\\c.js"] : [],
      sourceTurns: rng() < 0.5 ? [randInt(rng, 1, 15)] : [],
      children,
    };
  };
  const rootCount = randInt(rng, 1, 4);
  const topics = [];
  for (let i = 0; i < rootCount; i += 1) topics.push(makeNode(0));
  return topics;
}

function makeSessionWithTurns(rng, count) {
  const session = { nodes: [], nextSeq: 1, title: "", refined: false, pendingEvidence: { touchedFiles: [], commands: [], subagents: [] } };
  for (let i = 0; i < count; i += 1) {
    const parentCandidate = session.nodes.length > 0 && rng() < 0.65
      ? pick(rng, session.nodes).id
      : rng() < 0.1
        ? "nonexistent-id"
        : null;
    appendTurnNode(session, {
      parentId: parentCandidate,
      title: pick(rng, UNICODE_POOL),
      question: rng() < 0.4 ? pick(rng, UNICODE_POOL) : "",
      conclusion: rng() < 0.5 ? pick(rng, UNICODE_POOL) : "",
      status: pick(rng, STATUS_POOL),
      openItems: rng() < 0.3 ? [pick(rng, UNICODE_POOL)] : [],
      touchedFiles: rng() < 0.4 ? ["lib/a.mjs", "scripts/b.mjs"] : [],
      pinned: rng() < 0.3,
      importance: pick(rng, [-5, 0, 1, 2, 3, 99, NaN, "2"]),
    });
  }
  return session;
}

function assertPrototypeClean(label) {
  assert.equal(({}).polluted, undefined, `${label}: Object.prototype polluted`);
}

function makeRandomString(rng, maxLen = 200) {
  const chars = [
    "{", "}", "[", "]", "\"", ":", ",", "\\", "\n", "\r", "\t",
    "`", "a", "Z", "0", " ", "\u0000", "\u00ff", "\u2028", "中", "文", "🚀",
  ];
  const len = randInt(rng, 0, maxLen);
  let out = "";
  for (let i = 0; i < len; i += 1) out += pick(rng, chars);
  return out;
}

test(`fuzz: tree invariants (seed=${SEED}, iters=${ITERS})`, () => {
  const rng = makeRng(SEED ^ 0x11111111);
  for (let iter = 0; iter < ITERS; iter += 1) {
    const label = ctx(iter);
    const session = makeSessionWithTurns(rng, randInt(rng, 0, 18));
    assertTreeInvariants(session.nodes, `${label} after appendTurnNode`);
    assertStatsConsistent(session.nodes, `${label} after appendTurnNode`);

    // clampParent sanity on random requestedParentId / selfId
    for (let k = 0; k < 5; k += 1) {
      const req = session.nodes.length && rng() < 0.7 ? pick(rng, session.nodes).id : pick(rng, [null, "", "missing", "__proto__"]);
      const self = session.nodes.length && rng() < 0.5 ? pick(rng, session.nodes).id : null;
      const clamped = clampParent(session.nodes, req, self);
      if (clamped !== null) {
        assert.notEqual(clamped, self, `${label}: clampParent returned selfId`);
        assert.ok(getNodeDepth(session.nodes, clamped) < MAX_DEPTH, `${label}: invalid clamped depth`);
      }
    }

    // applyRegroupMappings with potential cycles, self-loops, unknown IDs, prototype keys
    const mappings = [];
    for (let m = 0; m < randInt(rng, 0, 10); m += 1) {
      const id = session.nodes.length && rng() < 0.8 ? pick(rng, session.nodes).id : pick(rng, ["ghost", "__proto__", "constructor", null]);
      const parentId = session.nodes.length && rng() < 0.7 ? pick(rng, session.nodes).id : pick(rng, [null, "", "ghost", "__proto__"]);
      mappings.push({ id, parentId });
    }
    applyRegroupMappings(session, mappings);
    assertTreeInvariants(session.nodes, `${label} after applyRegroupMappings`);

    // updateNodeFlagsInSession bounds check
    if (session.nodes.length > 0) {
      const target = pick(rng, session.nodes);
      const updated = updateNodeFlagsInSession(session, target.id, {
        pinned: pick(rng, [true, false, 0, 1, "yes"]),
        importance: pick(rng, [-999, 0, 1, 2, 3, 999, NaN, Infinity, -Infinity, "2.7", null]),
        status: pick(rng, STATUS_POOL),
      });
      assert.equal(updated, true, `${label}: updateNodeFlagsInSession should return true for existing node`);
      assert.equal(typeof target.pinned, "boolean", `${label}: pinned must be boolean`);
      assert.ok(
        Number.isInteger(target.importance) && target.importance >= 0 && target.importance <= 3,
        `${label}: importance=${target.importance} out of [0,3]`,
      );
      assert.equal(updateNodeFlagsInSession(session, "__missing__", { pinned: true }), false, `${label}: missing id should return false`);
    }

    // buildNodesFromTopics with deep trees & malformed inputs
    const topicNodes = buildNodesFromTopics(makeRandomTopicTree(rng, 5));
    assertTreeInvariants(topicNodes, `${label} after buildNodesFromTopics`);
    assertStatsConsistent(topicNodes, `${label} after buildNodesFromTopics`);

    // toMarkdown across all lenses
    for (const lens of LENS_POOL) {
      const md = toMarkdown(session, lens);
      assert.equal(typeof md, "string", `${label}: toMarkdown(${lens}) must return string`);
      assert.ok(md.length > 0, `${label}: toMarkdown(${lens}) must be non-empty`);
    }

    assertPrototypeClean(label);
  }
});

test("regression: applyGeneratedOutline fails closed on empty/malformed/null nodes", () => {
  const session = {
    nodes: [
      { id: "t1", turn: 1, parentId: null, kind: "turn", title: "Keep me", pinned: true, importance: 2 },
    ],
    nextSeq: 2,
    title: "Keep me",
    refined: true,
  };
  for (const bad of [[], null, undefined, "bad", 123, {}, [null, undefined, "bad", { noId: true }]]) {
    applyGeneratedOutline(session, bad, true);
    assert.equal(session.nodes.length, 1);
    assert.equal(session.nodes[0].id, "t1");
    assert.equal(session.nodes[0].pinned, true);
    assert.equal(session.nodes[0].importance, 2);
    assert.equal(session.nextSeq, 2);
  }
});

test(`fuzz: applyGeneratedOutline fail-closed & sticky flag preservation (seed=${SEED}, iters=${ITERS})`, () => {
  const rng = makeRng(SEED ^ 0x22222222);
  const badInputs = [[], null, undefined, {}, "bad", 123, [null, undefined, "bad", 42]];
  for (let iter = 0; iter < ITERS; iter += 1) {
    const label = ctx(iter);
    const session = makeSessionWithTurns(rng, randInt(rng, 1, 8));
    const snapshot = session.nodes.map((n) => ({ id: n.id, title: n.title, pinned: n.pinned, importance: n.importance }));

    // Empty / malformed / null input must NOT destroy existing turns
    const bad = pick(rng, badInputs);
    applyGeneratedOutline(session, bad, true);
    assert.equal(
      session.nodes.length,
      snapshot.length,
      `${label}: applyGeneratedOutline wiped ${snapshot.length} existing nodes on bad input ${JSON.stringify(bad)}`,
    );

    // Valid replacement preserves sticky flags matched by sourceTurns or title
    const pinnedNode = session.nodes.find((n) => n.pinned || n.importance > 0);
    if (pinnedNode) {
      const replacement = buildNodesFromTopics([
        {
          title: "Group",
          children: [
            {
              title: "Merged turn",
              sourceTurns: [pinnedNode.turn],
              children: [],
            },
          ],
        },
      ]);
      applyGeneratedOutline(session, replacement, true);
      const merged = session.nodes.find((n) => Array.isArray(n.sourceTurns) && n.sourceTurns.includes(pinnedNode.turn));
      assert.ok(merged, `${label}: replacement node with sourceTurns=[${pinnedNode.turn}] missing`);
      assert.equal(merged.pinned, Boolean(pinnedNode.pinned), `${label}: pinned flag not preserved`);
      assert.ok(merged.importance >= (pinnedNode.importance || 0), `${label}: importance not preserved`);
      assertTreeInvariants(session.nodes, `${label} after valid applyGeneratedOutline`);
    }
  }
});

test(`fuzz: refine payload serialization & JSON parsing (seed=${SEED}, iters=${ITERS})`, () => {
  const rng = makeRng(SEED ^ 0x33333333);
  const corruptPayloads = [
    "",
    "   ",
    null,
    undefined,
    123,
    {},
    [],
    "not json at all",
    "```json\n{\"topics\":[{\"title\":\"a\"}]",
    "```json\n{\"topics\":[]}\n```",
    "{\"status\":\"ERROR\"}",
    "{\"status\":\"SUCCESS\",\"response\":\"not-json\"}",
    "{\"topics\":\"not-an-array\"}",
    "{\"topics\":null}",
    "{\"__proto__\":{\"polluted\":true},\"topics\":[{\"title\":\"ok\"}]}",
    "{\"constructor\":{\"prototype\":{\"polluted\":true}},\"topics\":[{\"title\":\"ok\"}]}",
  ];

  for (let iter = 0; iter < ITERS; iter += 1) {
    const label = ctx(iter);
    const turnCount = rng() < 0.1 ? 0 : randInt(rng, 1, 60);
    const session = makeSessionWithTurns(rng, turnCount);
    const budget = pick(rng, [200, 500, 1500, REFINE_MAX_CHARS]);
    const serialized = serializeSessionForRefine(session, budget);
    assert.equal(typeof serialized, "string", `${label}: serialized must be string`);
    const parsedTurns = JSON.parse(serialized);
    assert.ok(Array.isArray(parsedTurns), `${label}: serialized must decode to array`);
    if (turnCount === 0) {
      assert.equal(serialized, "[]", `${label}: empty session must serialize to []`);
    } else if (parsedTurns.length > 1) {
      assert.ok(
        serialized.length <= budget,
        `${label}: serialized len ${serialized.length} exceeded budget ${budget} with ${parsedTurns.length} turns`,
      );
    }

    // Parse corrupted / adversarial inputs: must either return valid payload or throw Error
    const input = rng() < 0.5 ? pick(rng, corruptPayloads) : makeRandomString(rng, 180);
    try {
      const payload = parseRefinedPayloadJson(input);
      assert.ok(payload && Array.isArray(payload.topics) && payload.topics.length > 0, `${label}: invalid payload accepted`);
      assert.equal(typeof payload.sessionTitle, "string", `${label}: sessionTitle must be string`);
    } catch (err) {
      assert.ok(err instanceof Error, `${label}: parser threw non-Error`);
    }
    try {
      const topics = parseRefinedTopicsJson(input);
      assert.ok(Array.isArray(topics) && topics.length > 0, `${label}: invalid topics accepted`);
    } catch (err) {
      assert.ok(err instanceof Error, `${label}: parseRefinedTopicsJson threw non-Error`);
    }

    assertPrototypeClean(label);
  }
});

test(`fuzz: transcript parsers never crash on malformed inputs (seed=${SEED}, iters=${ITERS})`, () => {
  const rng = makeRng(SEED ^ 0x44444444);
  for (let iter = 0; iter < ITERS; iter += 1) {
    const label = ctx(iter);
    const eol = rng() < 0.5 ? "\r\n" : "\n";
    const lines = [];
    const lineCount = randInt(rng, 0, 12);
    for (let i = 0; i < lineCount; i += 1) {
      const kind = randInt(rng, 0, 6);
      if (kind === 0) lines.push(makeRandomString(rng, 120));
      else if (kind === 1) lines.push(JSON.stringify({ type: "USER_INPUT", content: pick(rng, [null, 123, pick(rng, UNICODE_POOL), { a: 1 }]) }));
      else if (kind === 2) lines.push(JSON.stringify({ type: "PLANNER_RESPONSE", content: pick(rng, UNICODE_POOL), tool_calls: pick(rng, [null, "bad", [{ name: "run_command", args: "{bad" }]]) }));
      else if (kind === 3) lines.push(JSON.stringify({ type: "event_msg", payload: pick(rng, [null, { type: "context_compacted" }, { type: "token_count", info: null }]) }));
      else if (kind === 4) lines.push(JSON.stringify({ type: "response_item", payload: pick(rng, [null, { role: "user", content: [{ text: pick(rng, UNICODE_POOL) }] }]) }));
      else if (kind === 5) lines.push("{\"type\":\"GENERIC\",\"content\":\"truncated");
      else lines.push("");
    }
    const jsonl = lines.join(eol);

    const agyMsgs = parseAntigravityTranscript(jsonl, ["/tmp/ws"]);
    assert.ok(Array.isArray(agyMsgs), `${label}: parseAntigravityTranscript must return array`);
    const agyNodes = buildNodesFromMessages(agyMsgs, ["/tmp/ws"]);
    assertTreeInvariants(agyNodes, `${label} agy nodes`);

    const codexMsgs = parseCodexRolloutJsonl(jsonl, ["/tmp/ws"]);
    assert.ok(Array.isArray(codexMsgs), `${label}: parseCodexRolloutJsonl must return array`);
    const codexNodes = buildNodesFromMessages(codexMsgs, ["/tmp/ws"]);
    assertTreeInvariants(codexNodes, `${label} codex nodes`);

    const rawRows = Array.from({ length: randInt(rng, 0, 8) }, () =>
      pick(rng, [
        null,
        undefined,
        "bad",
        { item: "{bad" },
        { item_type: "userMessage", item: { type: "userMessage", content: pick(rng, [null, [{ type: "text", text: pick(rng, UNICODE_POOL) }]]) } },
        { itemType: "agentMessage", item: JSON.stringify({ type: "agentMessage", text: pick(rng, UNICODE_POOL) }) },
        { itemType: "commandExecution", item: { command: pick(rng, [null, "npm test", ["echo", "hi"]]), exit_code: pick(rng, [0, 1, null]) } },
      ]),
    );
    const threadMsgs = parseCodexThreadItems(rawRows, ["/tmp/ws"], null);
    assert.ok(Array.isArray(threadMsgs), `${label}: parseCodexThreadItems must return array`);
    const threadNodes = buildNodesFromMessages(threadMsgs, ["/tmp/ws"]);
    assertTreeInvariants(threadNodes, `${label} thread nodes`);

    // Direct buildNodesFromMessages fuzz with mixed/corrupt messages
    const rawMsgs = Array.from({ length: randInt(rng, 0, 10) }, () =>
      pick(rng, [
        null,
        undefined,
        {},
        { role: pick(rng, ["user", "assistant", "system", "tool", null]), content: pick(rng, [null, 42, pick(rng, UNICODE_POOL), [{ type: "text", text: pick(rng, UNICODE_POOL) }]]) },
      ]),
    );
    const built = buildNodesFromMessages(rawMsgs, ["/tmp/ws"]);
    assertTreeInvariants(built, `${label} direct buildNodesFromMessages`);
    assertStatsConsistent(built, `${label} direct buildNodesFromMessages`);
    assertPrototypeClean(label);
  }
});

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

test(`fuzz: thought-chain board flow normalization, view model & layout invariants (seed=${SEED}, iters=${ITERS})`, () => {
  const rng = makeRng(SEED ^ 0x55555555);
  for (let iter = 0; iter < ITERS; iter += 1) {
    const label = ctx(iter);
    const turnCount = rng() < 0.08 ? 0 : randInt(rng, 1, 20);
    const nodes = [];
    for (let t = 1; t <= turnCount; t += 1) {
      nodes.push({
        id: `t${t}`,
        turn: t,
        parentId: null,
        kind: "turn",
        title: pick(rng, UNICODE_POOL),
        conclusion: rng() < 0.6 ? pick(rng, UNICODE_POOL) : "",
        question: rng() < 0.3 ? pick(rng, UNICODE_POOL) : "",
        status: pick(rng, STATUS_POOL),
        sourceTurns: [t],
        why: rng() < 0.3 ? pick(rng, UNICODE_POOL) : "",
        reasoningPreview: rng() < 0.3 ? extractThinkingCue(pick(rng, UNICODE_POOL), 260) : "",
        createdAt: 1700000000000 + t * randInt(rng, 60000, 3600000),
      });
    }

    const rawEdges = Array.from({ length: randInt(rng, 0, 45) }, () => ({
      fromTurn: pick(rng, [-1, 0, 1, randInt(rng, 1, Math.max(1, turnCount + 4)), null, "bad"]),
      toTurn: pick(rng, [-1, 0, 1, randInt(rng, 1, Math.max(1, turnCount + 4)), null, "bad"]),
      type: pick(rng, [...EDGE_TYPES, "bogus", "", null]),
      label: pick(rng, UNICODE_POOL),
    }));
    const rawPivots = Array.from({ length: randInt(rng, 0, 12) }, () => ({
      turn: pick(rng, [0, 1, randInt(rng, 1, Math.max(1, turnCount + 3)), "bad"]),
      from: pick(rng, UNICODE_POOL),
      to: pick(rng, UNICODE_POOL),
      reason: pick(rng, UNICODE_POOL),
    }));
    const rawFlow = rng() < 0.15 ? pick(rng, [null, "bad", [], {}]) : {
      summary: pick(rng, UNICODE_POOL),
      edges: rawEdges,
      pivots: rawPivots,
    };

    const normFlow = normalizeFlowGraph(rawFlow, nodes);
    if (normFlow) {
      assert.ok(normFlow.edges.length <= MAX_SEMANTIC_EDGES, `${label}: semantic edges exceeded cap`);
      assert.ok(normFlow.pivots.length <= MAX_PIVOTS, `${label}: pivots exceeded cap`);
      const validIds = new Set(nodes.map((n) => n.id));
      for (const e of normFlow.edges) {
        assert.notEqual(e.fromNodeId, e.toNodeId, `${label}: self-loop escaped normalizeFlowGraph`);
        assert.ok(validIds.has(e.fromNodeId) && validIds.has(e.toNodeId), `${label}: dangling edge escaped normalizeFlowGraph`);
        assert.ok(EDGE_TYPES.includes(e.type), `${label}: invalid edge type escaped`);
      }
    }

    const vm = deriveBoardViewModel(nodes, rawFlow, {
      refined: false,
      compactions: turnCount > 3 ? [{ afterTurn: Math.floor(turnCount / 2) }] : [],
    });
    const vmIds = new Set(vm.cards.map((c) => c.id));
    for (const e of vm.edges) {
      assert.notEqual(e.fromNodeId, e.toNodeId, `${label}: vm self-loop`);
      assert.ok(vmIds.has(e.fromNodeId) && vmIds.has(e.toNodeId), `${label}: vm dangling edge`);
    }

    for (const mode of ["vertical", "spatial"]) {
      const vpW = mode === "spatial" ? Math.floor(580 + rng() * 980) : Math.floor(300 + rng() * 220);
      const vpH = Math.floor(480 + rng() * 520);
      const layout = computeBoardLayout(vm, { mode, viewportW: vpW, viewportH: vpH, includeOutcome: rng() < 0.7 });
      assert.ok(Number.isFinite(layout.width) && layout.width > 0, `${label}: invalid layout width`);
      assert.ok(Number.isFinite(layout.height) && layout.height > 0, `${label}: invalid layout height`);
      assert.ok(layout.contentBounds && layout.contentBounds.width > 0 && layout.contentBounds.height > 0, `${label}: invalid contentBounds`);
      for (let i = 0; i < layout.blocks.length; i += 1) {
        for (let j = i + 1; j < layout.blocks.length; j += 1) {
          assert.equal(rectsOverlap(layout.blocks[i], layout.blocks[j]), false, `${label}: overlapping blocks in ${mode}`);
        }
        if (layout.outcomeRect) {
          assert.equal(rectsOverlap(layout.outcomeRect, layout.blocks[i]), false, `${label}: outcomeRect overlaps block in ${mode}`);
        }
      }
      for (let i = 0; i < layout.cards.length; i += 1) {
        for (let j = i + 1; j < layout.cards.length; j += 1) {
          assert.equal(rectsOverlap(layout.cards[i], layout.cards[j]), false, `${label}: overlapping cards in ${mode}`);
        }
        if (layout.outcomeRect) {
          assert.equal(rectsOverlap(layout.outcomeRect, layout.cards[i]), false, `${label}: outcomeRect overlaps card in ${mode}`);
        }
      }
      const z1 = zoomedAt({ x: 0, y: 0, zoom: 1 }, 100, 100, pick(rng, [0.01, 0.5, 2, 100]));
      assert.ok(z1.zoom >= ZOOM_MIN && z1.zoom <= ZOOM_MAX, `${label}: zoom out of bounds`);
      const fc = fitted({ width: layout.width, height: layout.height }, 760, 600);
      assert.ok(Number.isFinite(fc.x) && Number.isFinite(fc.y) && fc.zoom >= 0.45 && fc.zoom <= 1.0, `${label}: fitted camera invalid`);
      const fw = fitWidth({ width: layout.width, height: layout.height }, 360);
      assert.ok(Number.isFinite(fw.x) && Number.isFinite(fw.y) && fw.zoom >= 0.65 && fw.zoom <= 1.0, `${label}: fitWidth camera invalid`);
      const fbc = fitBoardCamera(layout, vpW, vpH, { isGlobal: rng() < 0.5 });
      assert.ok(Number.isFinite(fbc.x) && Number.isFinite(fbc.y) && fbc.zoom >= ZOOM_MIN && fbc.zoom <= ZOOM_MAX, `${label}: fitBoardCamera invalid`);
      const fbcGlobal = fitBoardCamera(layout, vpW, vpH, { isGlobal: true, insets: { top: 52, bottom: 58, left: 16, right: 16 } });
      assert.ok(fbcGlobal.y + layout.contentBounds.y * fbcGlobal.zoom >= 51, `${label}: fitBoardCamera global top-clipped`);
      const cc = clampCamera({ x: pick(rng, [-9999, 0, 9999]), y: pick(rng, [-9999, 0, 9999]), zoom: z1.zoom }, { width: layout.width, height: layout.height }, 360, 640);
      assert.ok(Number.isFinite(cc.x) && Number.isFinite(cc.y) && cc.zoom >= ZOOM_MIN && cc.zoom <= ZOOM_MAX, `${label}: clampCamera invalid`);
      const tier = getZoomTier(cc.zoom);
      assert.ok(tier === "overview" || tier === "mid" || tier === "detail" || tier === "closeup", `${label}: getZoomTier invalid`);
      if (layout.blocks.length > 0) {
        const fr = focusRect(layout.blocks[0], 360, 640);
        assert.ok(Number.isFinite(fr.x) && Number.isFinite(fr.y) && fr.zoom >= ZOOM_MIN && fr.zoom <= ZOOM_MAX, `${label}: focusRect invalid`);
      }
    }

    if (vm.blocks.length >= 2) {
      const colLayout = computeBoardLayout(vm, { mode: "spatial", viewportW: 760, collapsedBlockIds: new Set([vm.blocks[0].id]) });
      assert.equal(colLayout.blockMap[vm.blocks[0].id].isCollapsed, true, `${label}: collapsed section flag`);
      assert.equal(colLayout.cards.some((c) => c.blockId === vm.blocks[0].id), false, `${label}: collapsed section hides cards`);
    }

    const mermaid = boardToMermaid(vm);
    assert.ok(typeof mermaid === "string" && mermaid.startsWith("flowchart TD"), `${label}: invalid mermaid output`);
    assertPrototypeClean(label);
  }
});

test("fuzz: extraction-signals and anti-double-counting invariants", () => {
  const rng = makeRng(SEED ^ 0x51a7e1);
  const sampleFrags = [
    "其实应该改用缓存策略。",
    "最终决定排除旧方案，改为单一事实源。",
    "AssertionError: bad value with token=" + "demoValue12345",
    "需要我帮你继续处理吗？",
    "该用方案 A 还是方案 B？",
    "TypeError: Cannot read x\n    at foo (/tmp/a.js:10:2)",
    "普通中文需求描述，没有报错信息。",
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/ABCDEFGH",
    "",
  ];
  for (let iter = 0; iter < ITERS; iter += 1) {
    const label = ctx(iter);
    const n = randInt(rng, 0, 6);
    const blocks = Array.from({ length: n }, () => pick(rng, sampleFrags));
    const cue = extractScoredThinkingCues(blocks, { maxCues: 2, maxChars: 160 });
    assert.equal(typeof cue, "string", `${label}: cue must be string`);
    assert.ok(cue.length <= 160, `${label}: cue exceeds maxChars`);
    assert.ok(!cue.includes("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"), `${label}: cipher blob leaked into cue`);

    const hint = extractCommandFailureHint(blocks.join("\n"), 90);
    assert.equal(typeof hint, "string", `${label}: hint must be string`);
    assert.ok(hint.length <= 90, `${label}: hint exceeds 90 chars`);
    assert.ok(!hint.includes("demoValue12345"), `${label}: secret leaked into failureHint`);

    const polite = isPoliteOfferQuestion(pick(rng, sampleFrags));
    assert.equal(typeof polite, "boolean", `${label}: isPoliteOfferQuestion must return boolean`);

    const logTitle = extractLogOrStackTitle(pick(rng, sampleFrags));
    assert.ok(logTitle.length <= 48, `${label}: logTitle exceeds 48 chars`);

    const session = {
      title: "Fuzz",
      nodes: [{ id: "t1", turn: 1, parentId: null, title: "Turn 1", touchedFiles: ["a.mjs"], verifiedByCommand: true, commands: [{ command: "npm test", isOk: true, verified: true }] }],
    };
    const subCount = randInt(rng, 1, 3);
    const built = buildNodesFromTopics([{
      title: "Root",
      children: [{
        title: "L1",
        sourceTurns: [1],
        children: Array.from({ length: subCount }, (_, k) => ({ title: `Sub ${k}`, sourceTurns: [1] })),
      }],
    }]);
    applyGeneratedOutline(session, built, true, { transcriptTurns: session.nodes });
    const stats = buildOutlineStats(session.nodes);
    assert.equal(stats.totalTurns, 1, `${label}: duplicate sourceTurns inflated totalTurns`);
    assert.equal(stats.verifiedCount, 1, `${label}: duplicate sourceTurns inflated verifiedCount`);
  }
});

test(`fuzz: global thought-chain board invariants (seed=${SEED}, iters=${Math.min(ITERS, 120)})`, () => {
  const rng = makeRng(SEED ^ 0x55555555);
  const files = ["lib/a.mjs", "lib/b.mjs", "src/core.js", "README.md"];
  const now = 1_760_000_000_000;
  for (let iter = 0; iter < Math.min(ITERS, 120); iter += 1) {
    const label = ctx(iter);
    const nSess = randInt(rng, 0, 10);
    const sessions = Array.from({ length: nSess }, (_, i) => {
      const nNodes = randInt(rng, 0, 6);
      const repo = rng() < 0.7 ? "/repo/main" : "/repo/other";
      return {
        id: `gs-${i}`,
        title: pick(rng, UNICODE_POOL),
        repoRoot: repo,
        parentSessionId: i > 0 && rng() < 0.2 ? `gs-${randInt(rng, 0, i - 1)}` : "",
        updatedAt: now - randInt(rng, 0, 8 * 86400 * 1000),
        turnCount: nNodes,
        hasUnreadWakeup: rng() < 0.15,
        nodes: Array.from({ length: nNodes }, (_, k) => ({
          id: `n-${i}-${k}`,
          turn: k + 1,
          title: pick(rng, UNICODE_POOL),
          status: pick(rng, STATUS_POOL),
          conclusion: rng() < 0.5 ? pick(rng, UNICODE_POOL) : "",
          touchedFiles: rng() < 0.5 ? [pick(rng, files)] : [],
          openItems: rng() < 0.3 ? ["todo"] : [],
        })),
      };
    });
    const vm = buildGlobalBoardViewModel(sessions, {
      currentSessionId: sessions[0]?.id || "",
      currentWorkspaceRoot: "/repo/main",
      scope: rng() < 0.5 ? "workspace" : "all",
      timeWindow: rng() < 0.5 ? "today" : "7d",
      filter: pick(rng, ["all", "attention"]),
      nowMs: now,
    });
    assert.equal(vm.boardKind, "global", `${label}: boardKind must be global`);
    for (const e of vm.edges) {
      if (e.isSemantic) {
        assert.ok(GLOBAL_EDGE_TYPES.includes(e.type), `${label}: unexpected global edge type ${e.type}`);
        assert.ok(e.type !== "file_conflict" && e.type !== "file_handoff", `${label}: file edge must not appear on global canvas`);
      }
    }
    const md = globalBoardToMarkdown(vm, rng() < 0.5 ? "zh" : "en");
    assert.equal(typeof md, "string");
    if (vm.cards.length > 0) {
      const lay = computeBoardLayout(vm, { mode: rng() < 0.5 ? "spatial" : "vertical", viewportW: 640 });
      assert.ok(lay.width > 0 && lay.height > 0, `${label}: invalid global layout dims`);
    }
  }
});
