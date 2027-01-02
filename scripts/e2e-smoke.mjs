#!/usr/bin/env node
// Opt-in zero-dependency headless Chrome CDP smoke check for outline-sidebar (--e2e).
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { deriveBoardViewModel } from "../lib/board-core.mjs";
import { buildGlobalBoardViewModel } from "../lib/global-board-core.mjs";
import { createPanelHtmlAssembler } from "../lib/panel-assembler.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SLEEP = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function defaultWhich(name) {
  const res = spawnSync("which", [name], { encoding: "utf8", windowsHide: true });
  if (res.status !== 0) return "";
  return String(res.stdout || "").split(/\r?\n/)[0].trim();
}

export function findChromeBin({
  env = process.env,
  platform = process.platform,
  exists = fs.existsSync,
  which = defaultWhich,
} = {}) {
  const override = String(env?.CHROME_BIN || "").trim();
  if (override && exists(override)) return override;

  if (platform === "darwin") {
    const macCandidates = [
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      "/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary",
      "/Applications/Chromium.app/Contents/MacOS/Chromium",
      "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    ];
    for (const candidate of macCandidates) {
      if (exists(candidate)) return candidate;
    }
    return null;
  }

  if (platform === "win32") {
    const roots = [env?.ProgramFiles, env?.["ProgramFiles(x86)"], env?.LocalAppData]
      .map((item) => String(item || "").trim())
      .filter(Boolean);
    const suffixes = [
      ["Google", "Chrome", "Application", "chrome.exe"],
      ["Microsoft", "Edge", "Application", "msedge.exe"],
    ];
    for (const root of roots) {
      for (const parts of suffixes) {
        const candidate = path.win32.join(root, ...parts);
        if (exists(candidate)) return candidate;
      }
    }
    return null;
  }

  for (const name of ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"]) {
    const found = String(which(name) || "").trim();
    if (found && exists(found)) return found;
  }
  return null;
}

function readJsonBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch {
        resolve({});
      }
    });
  });
}

function buildDshPage(sid) {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="utf-8"><style>html,body,#root{margin:0;padding:0;width:100%;height:100%;overflow:hidden;}</style></head>
<body>
<div id="root"></div>
<script>
const MiniReact = (() => {
  let rootComp = null, rootProps = null, rootEl = null;
  let fibers = new Map();
  let curFiber = null;
  let effects = [];
  let queued = false;
  const sameDeps = (a, b) => a && b && a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
  function getFiber(key) {
    if (!fibers.has(key)) fibers.set(key, { states: [], memos: [], refs: [], memoEffects: [], cleanups: [], si: 0, mi: 0, ri: 0, ei: 0 });
    return fibers.get(key);
  }
  function h(type, props, ...children) {
    const flat = [];
    const push = (c) => {
      if (Array.isArray(c)) c.forEach(push);
      else if (c !== null && c !== undefined && c !== false && c !== true) flat.push(c);
    };
    children.forEach(push);
    return { type, props: props || {}, children: flat };
  }
  const EVENT_MAP = {
    onClick: 'click', onDoubleClick: 'dblclick', onPointerDown: 'pointerdown', onPointerMove: 'pointermove',
    onPointerUp: 'pointerup', onPointerCancel: 'pointercancel', onPointerEnter: 'pointerenter',
    onPointerLeave: 'pointerleave', onMouseEnter: 'mouseenter', onMouseLeave: 'mouseleave',
    onFocus: 'focusin', onBlur: 'focusout', onKeyDown: 'keydown', onChange: 'input'
  };
  function createDom(vnode, pathKey = '0') {
    if (vnode === null || vnode === undefined || vnode === false || vnode === true) return document.createTextNode('');
    if (Array.isArray(vnode)) {
      const f = document.createDocumentFragment();
      vnode.forEach((c, i) => f.appendChild(createDom(c, pathKey + '.' + i)));
      return f;
    }
    if (typeof vnode === 'string' || typeof vnode === 'number') return document.createTextNode(String(vnode));
    if (typeof vnode.type === 'function') {
      const fk = pathKey + ':' + (vnode.type.name || 'anon') + ':' + (vnode.props && vnode.props.key != null ? vnode.props.key : '');
      if (vnode.type.prototype && vnode.type.prototype.isReactComponent) {
        const inst = new vnode.type({ ...vnode.props, children: vnode.children });
        return createDom(inst.render(), fk);
      }
      const prevFiber = curFiber;
      const fiber = getFiber(fk);
      fiber.si = fiber.mi = fiber.ri = fiber.ei = 0;
      curFiber = fiber;
      const rendered = vnode.type({ ...vnode.props, children: vnode.children });
      curFiber = prevFiber;
      return createDom(rendered, fk);
    }
    if (vnode.type === 'Fragment') {
      const f = document.createDocumentFragment();
      vnode.children.forEach((c, i) => f.appendChild(createDom(c, pathKey + '.' + i)));
      return f;
    }
    const isSvg = vnode.type === 'svg' || vnode.type === 'path' || vnode.type === 'circle' || vnode.type === 'line' || vnode.type === 'rect' || vnode.type === 'polyline' || vnode.type === 'polygon' || vnode.type === 'g' || vnode.type === 'text' || vnode.type === 'defs' || vnode.type === 'marker';
    const el = isSvg ? document.createElementNS('http://www.w3.org/2000/svg', vnode.type) : document.createElement(vnode.type);
    const props = vnode.props || {};
    for (const [k, v] of Object.entries(props)) {
      if (k === 'key' || v === undefined || v === null) continue;
      if (k === 'ref') { if (typeof v === 'function') v(el); else if (v && typeof v === 'object') v.current = el; }
      else if (k === 'style' && typeof v === 'object') {
        for (const [sk, sv] of Object.entries(v)) {
          if (sv === undefined || sv === null || sv === '') continue;
          if (sk.startsWith('--')) el.style.setProperty(sk, String(sv));
          else el.style[sk] = String(sv);
        }
      } else if (k === 'className') {
        if (isSvg) el.setAttribute('class', String(v)); else el.className = String(v);
      } else if (k === 'disabled') {
        if (v) el.setAttribute('disabled', '');
      } else if (EVENT_MAP[k] && typeof v === 'function') {
        el.addEventListener(EVENT_MAP[k], v);
      } else if (!k.startsWith('on')) {
        try { el.setAttribute(k, String(v)); } catch {}
      }
    }
    vnode.children.forEach((c, i) => el.appendChild(createDom(c, pathKey + '.' + i)));
    return el;
  }
  function renderNow() {
    queued = false;
    if (!rootComp) return;
    effects = [];
    const dom = createDom(h(rootComp, rootProps), 'root');
    rootEl.innerHTML = '';
    rootEl.appendChild(dom);
    const run = effects;
    effects = [];
    for (const { fiber, idx } of run) {
      const e = fiber.memoEffects[idx];
      if (typeof fiber.cleanups[idx] === 'function') { try { fiber.cleanups[idx](); } catch {} }
      fiber.cleanups[idx] = e.fn();
    }
  }
  function schedule() {
    if (!queued) { queued = true; queueMicrotask(renderNow); }
  }
  class Component {
    constructor(props) { this.props = props; this.state = {}; }
    setState(p) { Object.assign(this.state, typeof p === 'function' ? p(this.state) : p); }
  }
  Component.prototype.isReactComponent = true;
  const React = {
    Fragment: 'Fragment',
    Component,
    createElement: h,
    useState(init) {
      const f = curFiber;
      const idx = f.si++;
      if (!(idx in f.states)) f.states[idx] = typeof init === 'function' ? init() : init;
      const setState = (val) => {
        const next = typeof val === 'function' ? val(f.states[idx]) : val;
        if (!Object.is(next, f.states[idx])) { f.states[idx] = next; schedule(); }
      };
      return [f.states[idx], setState];
    },
    useRef(init) {
      const f = curFiber;
      const idx = f.ri++;
      if (!(idx in f.refs)) f.refs[idx] = { current: init };
      return f.refs[idx];
    },
    useMemo(fn, deps) {
      const f = curFiber;
      const idx = f.mi++;
      const prev = f.memos[idx];
      if (prev && sameDeps(prev.deps, deps)) return prev.val;
      const val = fn();
      f.memos[idx] = { deps, val };
      return val;
    },
    useCallback(fn, deps) {
      return React.useMemo(() => fn, deps);
    },
    useEffect(fn, deps) {
      const f = curFiber;
      const idx = f.ei++;
      const prev = f.memoEffects[idx];
      if (!prev || !deps || !sameDeps(prev.deps, deps)) {
        f.memoEffects[idx] = { fn, deps };
        effects.push({ fiber: f, idx });
      }
    }
  };
  return {
    React,
    mount(comp, props, el) {
      rootComp = comp; rootProps = props; rootEl = el;
      fibers.clear();
      renderNow();
    }
  };
})();
window.__DSH_REQUIRE__ = (name) => (name === 'react' ? MiniReact.React : {});
window.IntersectionObserver = class {
  constructor(cb) { this._cb = cb; }
  observe(el) { queueMicrotask(() => this._cb([{ target: el, isIntersecting: true }])); }
  disconnect() {}
};
window.__DSH_ES__ = [];
window.EventSource = class {
  constructor(url) { this.url = url; this.onmessage = null; window.__DSH_ES__.push(this); }
  close() {}
};
</script>
<script>
const module = { exports: {} };
const exports = module.exports;
const require = window.__DSH_REQUIRE__;
</script>
<script src="/dsh-client.js"></script>
<script>
try {
  const dshFactory = module.exports.createPluginFactory(window.__DSH_REQUIRE__);
  if (!dshFactory || !dshFactory.SafeOutlineTab) {
    window.__DSH_ERROR__ = 'SafeOutlineTab export missing';
  } else {
    let HeaderBtn = null;
    let globalSlot = null;
    if (typeof dshFactory.apply === 'function') {
      const mockCtx = {
        effect: (fn) => fn(),
        sidebarRightTabs: { register: () => () => {} },
        slots: {
          inject: (_name, cb) => cb(),
          register: (meta, Comp) => {
            if (meta?.name === 'conversation.session.header.utilities') HeaderBtn = Comp;
            if (meta?.name === 'main' && meta.scope === 'root') globalSlot = { meta, Comp };
            return () => {};
          }
        }
      };
      try { dshFactory.apply(mockCtx); } catch {}
    }
    const noopToggle = () => {};
    const TestRoot = (props) => MiniReact.React.createElement(
      MiniReact.React.Fragment,
      null,
      HeaderBtn ? MiniReact.React.createElement(HeaderBtn, { sessionId: props.sessionId, onToggle: noopToggle }) : null,
      MiniReact.React.createElement(dshFactory.SafeOutlineTab, props)
    );
    const root = document.getElementById('root');
    if (location.search === '?global') MiniReact.mount(globalSlot.Comp, globalSlot.meta.inject(), root);
    else MiniReact.mount(TestRoot, { sessionId: '${sid}' }, root);
    window.__DSH_READY__ = true;
  }
} catch (err) {
  window.__DSH_ERROR__ = String((err && err.stack) || err);
}
</script>
</body>
</html>`;
}

class CdpClient {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.id = 0;
    this.pending = new Map();
    this.events = new Map();
  }
  async open() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener("open", resolve, { once: true });
      this.ws.addEventListener("error", reject, { once: true });
    });
    this.ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method) {
        for (const fn of this.events.get(msg.method) || []) fn(msg.params);
      }
    });
  }
  send(method, params = {}, timeoutMs = 15000) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (!this.pending.has(id)) return;
        this.pending.delete(id);
        reject(new Error(`CDP timeout after ${timeoutMs}ms: ${method}`));
      }, timeoutMs);
      this.pending.set(id, {
        resolve: (val) => { clearTimeout(timer); resolve(val); },
        reject: (err) => { clearTimeout(timer); reject(err); }
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  on(method, fn) {
    if (!this.events.has(method)) this.events.set(method, []);
    this.events.get(method).push(fn);
  }
  close() {
    try {
      this.ws.close();
    } catch {
      // ignore close errors during teardown
    }
  }
}

async function evalJs(cdp, expression) {
  const out = await cdp.send("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (out.exceptionDetails) {
    throw new Error(out.exceptionDetails.exception?.description || out.exceptionDetails.text || JSON.stringify(out.exceptionDetails));
  }
  return out.result?.value;
}

async function waitFor(fn, label, timeoutMs = 6000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await fn()) return;
    await SLEEP(60);
  }
  throw new Error(`Timed out waiting for: ${label}`);
}

export async function runE2eSmoke({ chromeBin = findChromeBin() } = {}) {
  if (typeof WebSocket !== "function") {
    throw new Error("Global WebSocket is required for --e2e smoke tests (Node 22+)");
  }
  if (!chromeBin) {
    throw new Error("Chrome/Chromium binary not found; set CHROME_BIN to run --e2e smoke tests");
  }

  const nowMs = Date.now();
  const makeNodes = (count, prefix) => Array.from({ length: count }, (_, i) => ({
    id: `${prefix}-n${i + 1}`,
    turn: i + 1,
    parentId: null,
    kind: "turn",
    title: `第 ${i + 1} 轮讨论`,
    userPreview: `请帮我处理任务 ${i + 1}`,
    conclusion: `已完成第 ${i + 1} 轮结论`,
    finalReply: `已完成第 ${i + 1} 轮回复`,
    status: "DONE",
    stepKind: i === 0 ? "goal" : "action",
  }));

  const sessions = [
    {
      id: "g-1",
      conversationId: "g-1",
      title: "会话一：全局精排测试",
      workspace: "/workspace/demo-repo",
      repoRoot: "/workspace/demo-repo",
      updatedAt: nowMs - 120_000,
      turnCount: 3,
      nodes: makeNodes(3, "g1"),
    },
    {
      id: "g-2",
      conversationId: "g-2",
      title: "会话二：单会话五轮测试",
      workspace: "/workspace/demo-repo",
      repoRoot: "/workspace/demo-repo",
      updatedAt: nowMs - 60_000,
      turnCount: 5,
      nodes: [...makeNodes(5, "g2"),
        { id: "worker", parentId: "g2-n2", kind: "swarm", status: "NEEDOK", title: "核对数据" },
        { id: "review", parentId: "g2-n2", kind: "subagent", status: "DONE", title: "代码审查" }
      ],
    },
    {
      id: "g-3",
      conversationId: "g-3",
      title: "会话三：并行分支验证",
      workspace: "/workspace/demo-repo",
      repoRoot: "/workspace/demo-repo",
      updatedAt: nowMs - 30_000,
      turnCount: 4,
      nodes: makeNodes(4, "g3"),
    },
  ];

  const events = { synthCalls: [], refineCalls: [], dshRefineCalls: [] };
  const sessionTurnMap = new Map([
    ["s-3", { count: 3, refined: false }],
    ["agents-board", { count: 3, refined: false }],
    ["s-4", { count: 4, refined: false }],
    ["g-2", { count: 5, refined: false }],
    ["dsh-3", { count: 3, refined: false }],
    ["dsh-4", { count: 4, refined: false }],
  ]);
  let isGlobalSynthesized = false;

  let splitIds = null;
  let splitSynthesisKey = "";
  const buildGlobalResponse = (query = {}) => {
    const split = query.scope === "split" || (query.preferSplit === "1" && splitIds?.length);
    if (split && !splitIds?.length) return { ok: false, error: "Split closed" };
    const members = split ? sessions.filter(s => splitIds.includes(s.id)) : sessions;
    const scopeKey = split ? "split:" + [...splitIds].sort().join("+") : "all:today:*";
    const synthesized = split ? splitSynthesisKey === scopeKey : isGlobalSynthesized;
    const board = buildGlobalBoardViewModel(sessions, {
      scope: split ? "split" : "all",
      sessionIds: splitIds,
      currentSessionId: split ? splitIds[0] : "",
      timeWindow: "today",
      filter: "all",
      includeChores: true,
      nowMs,
      ...(synthesized
        ? {
            synthesis: {
              scopeKey,
              sources: members.map((s) => [s.id, s.updatedAt]),
              goal: "验证全局自动精排 3 分钟冷却规则与目标锚定",
              summary: "全局精排已自动完成。",
              sessionGoals: { "g-1": "目标一", "g-2": "目标二", "g-3": "目标三" },
              pivots: [],
            },
          }
        : {}),
    });
    board.splitAvailable = Boolean(splitIds?.length);
    if (split) {
      board.splitFocusId = splitIds[0];
      board.splitMemberIds = splitIds;
    }
    return {
      ok: true,
      value: {
        host: "agy",
        board,
        markdown: "# Global",
        partialSync: false,
        hasSynthesis: synthesized,
        globalSig: `${scopeKey}-${synthesized ? "syn" : "raw"}`,
        updatedAt: Date.now(),
      },
    };
  };

  const buildOutlineResponse = (convId, isDsh = false) => {
    const entry = sessionTurnMap.get(convId) || { count: 4, refined: false };
    const nodes = makeNodes(entry.count, convId);
    if (convId === "g-2") nodes.push(...sessions[1].nodes.filter(n => n.kind !== "turn"));
    if (convId === "agents" || convId === "agents-board") {
      nodes.push(
        { id: "agent-a", title: "代码审查", kind: "subagent", parentId: nodes[0].id, turn: 1, status: "DONE",
          branchMeta: { conversationId: "review", agentPath: "/root/reviewer", model: "GPT", status: "done" },
          unreadWakeup: true, wakeupAt: nowMs, userPreview: "检查两个入口的权限", conclusion: "已核对两个入口。" },
        { id: "agent-b", title: "回归测试", kind: "swarm", parentId: nodes[1].id, turn: 2, status: "DOING",
          branchMeta: { conversationId: "test", workspace: "feature/worktree", status: "running" } },
        { id: "agent-c", title: "核对测试数据", kind: "swarm", parentId: "agent-b", turn: 2, status: "NEEDOK",
          branchMeta: { addedBy: "回归测试", status: "needok" }, gateReason: "等待确认数据范围" }
      );
    }
    const flow = entry.refined
      ? { goal: `自动精排完成 (${entry.count}轮)`, summary: "已按目标整理", edges: [], pivots: [] }
      : null;
    return {
      ok: true,
      value: {
        [isDsh ? "sessionId" : "conversationId"]: convId,
        title: `测试会话 ${convId}`,
        workspace: "/workspace/demo-repo",
        updatedAt: nowMs + (entry.refined ? 5000 : 0),
        refined: entry.refined,
        hasUnrefinedTurns: false,
        completedTurn: entry.count,
        syncedTurnCount: entry.count,
        liveTurn: { turn: entry.count, complete: true, pending: !entry.refined },
        nodes,
        flow,
        board: deriveBoardViewModel(nodes, flow, { refined: entry.refined }),
        compactions: [],
        contextUsage: null,
        branchFileConflicts: {},
        stats: {
          totalTurns: entry.count,
          topicsCount: entry.refined ? 1 : 0,
          conclusionsCount: entry.count,
          staleCount: 0,
          openItemsCount: 0,
          branchesCount: 0,
        },
      },
    };
  };

  const agyHtmlBase = createPanelHtmlAssembler({ repoRoot: REPO_ROOT })();
  const dshClientSrc = fs.readFileSync(path.join(REPO_ROOT, "dsh", "dsh-client.js"), "utf8");

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || "/", "http://127.0.0.1");
    if (url.pathname === "/codex" || url.pathname === "/workbuddy") {
      const shimPath = path.join(REPO_ROOT, url.pathname.slice(1), "mcp-app-shim.js");
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(createPanelHtmlAssembler({ repoRoot: REPO_ROOT, shimPath })());
      return;
    }
    if (url.pathname === "/board") {
      const html = agyHtmlBase.replace(
        '<script src="/preload.js"></script>',
        () => '<script src="/preload.js"></script>\n  <script>window.__OUTLINE_SIDECAR_SURFACE__ = "sidebar-board";</script>',
      );
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(html);
      return;
    }
    if (url.pathname === "/") {
      const convId = url.searchParams.get("conversationId") || "s-3";
      url.searchParams.set("conversationId", convId);
      const html = agyHtmlBase.replace(
        '<script src="/preload.js"></script>',
        () => `<script src="/preload.js"></script>\n  <script>window.__ANTIGRAVITY_SIDECAR_SEARCH__ = "?${url.searchParams}";</script>`,
      );
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(html);
      return;
    }
    if (url.pathname === "/dsh") {
      const sid = (url.searchParams.get("sessionId") || "dsh-3").replace(/[^a-zA-Z0-9_-]/g, "");
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(buildDshPage(sid));
      return;
    }
    if (url.pathname === "/dsh-client.js") {
      res.writeHead(200, { "content-type": "application/javascript; charset=utf-8" });
      res.end(dshClientSrc);
      return;
    }
    if (url.pathname === "/preload.js") {
      res.writeHead(200, { "content-type": "application/javascript; charset=utf-8" });
      res.end("/* noop */");
      return;
    }
    if (url.pathname === "/api/global-outline" || url.pathname === "/api/dsh-outline-sidebar/global-outline") {
      res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(buildGlobalResponse(Object.fromEntries(url.searchParams))));
      return;
    }
    if ((url.pathname === "/api/global-action" || url.pathname === "/api/dsh-outline-sidebar/global-action") && req.method === "POST") {
      const body = await readJsonBody(req);
      if (body.action === "synthesize") {
        events.synthCalls.push({ at: Date.now(), auto: Boolean(body.auto) });
        if (body.scope === "split") splitSynthesisKey = body.scopeKey;
        else isGlobalSynthesized = true;
      }
      res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(buildGlobalResponse(body)));
      return;
    }
    if (url.pathname === "/api/outline" || url.pathname === "/api/dsh-outline-sidebar/outline") {
      const isDsh = url.pathname.startsWith("/api/dsh-outline-sidebar");
      const id = url.searchParams.get(isDsh ? "sessionId" : "conversationId") || "s-3";
      res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
      const response = buildOutlineResponse(id, isDsh);
      if (url.searchParams.has("checkSplit") && splitIds?.includes(id)) response.splitAvailable = true;
      res.end(JSON.stringify(response));
      return;
    }
    if ((url.pathname === "/api/action" || url.pathname === "/api/dsh-outline-sidebar/action") && req.method === "POST") {
      const isDsh = url.pathname.startsWith("/api/dsh-outline-sidebar");
      const body = await readJsonBody(req);
      const id = body[isDsh ? "sessionId" : "conversationId"] || "s-3";
      if (body.action === "refine") {
        const rec = { at: Date.now(), id, auto: body.auto || null };
        if (isDsh) events.dshRefineCalls.push(rec);
        else events.refineCalls.push(rec);
        const entry = sessionTurnMap.get(id);
        if (entry) entry.refined = true;
      }
      if (body.action === "auto_refine_control" || body.action === "seen") {
        res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: true, active: true }));
        return;
      }
      res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(buildOutlineResponse(id, isDsh)));
      return;
    }
    if (url.pathname === "/api/dsh-outline-sidebar/locale") {
      res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ ok: true, value: { zh: {}, en: {}, domains: {} } }));
      return;
    }
    res.writeHead(404);
    res.end("not found");
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "ol-e2e-smoke-"));
  const chrome = spawn(
    chromeBin,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      "--remote-debugging-port=0",
      `--user-data-dir=${userDataDir}`,
      "about:blank",
    ],
    { stdio: ["ignore", "pipe", "pipe"], windowsHide: true },
  );

  let cdp = null;
  const consoleErrors = [];

  try {
    const wsUrl = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Chrome DevTools WebSocket timeout")), 15_000);
      let buf = "";
      chrome.once("error", (err) => {
        clearTimeout(timer);
        reject(err);
      });
      chrome.stderr.on("data", (chunk) => {
        buf += chunk.toString();
        const m = buf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
        if (m) {
          clearTimeout(timer);
          resolve(m[1]);
        }
      });
    });

    const targetRes = await fetch(`http://127.0.0.1:${new URL(wsUrl).port}/json/new?about:blank`, { method: "PUT" });
    const target = await targetRes.json();
    cdp = new CdpClient(target.webSocketDebuggerUrl);
    await cdp.open();
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Emulation.setFocusEmulationEnabled", { enabled: true });
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 2, mobile: false });
    cdp.on("Runtime.consoleAPICalled", (p) => {
      if (p.type === "error") consoleErrors.push(JSON.stringify(p.args));
    });
    cdp.on("Runtime.exceptionThrown", (p) => {
      consoleErrors.push(p.exceptionDetails?.text || "exception");
    });

    // 1. Global /board 1st entry auto-synthesize & 3-min cooldown
    await cdp.send("Page.navigate", { url: `${baseUrl}/board` });
    await waitFor(() => events.synthCalls.length === 1, "1st /board load auto-synthesize");
    assert.equal(events.synthCalls[0].auto, true);
    await cdp.send("Page.reload");
    await SLEEP(600);
    assert.equal(events.synthCalls.length, 1, "reload within 3 min must keep synthesize count at 1");
    await evalJs(cdp, "localStorage.setItem('outline-board-auto-refine:global-entry-at', String(Date.now() - 181000));");
    await cdp.send("Page.reload");
    await waitFor(() => events.synthCalls.length === 2, "reload after >3 min auto-synthesize");
    console.log("[PASS] 1. /board auto-synthesize & 3-min cooldown");

    // 2. Unified HUD, handle blur collapse, persistent left rail & non-truncated workspace/goal rendering
    await waitFor(
      async () => evalJs(cdp, "Boolean(document.querySelector('.board-hud-command-bar') && document.querySelector('.board-block-ws'))"),
      "HUD command bar and workspace labels rendered",
    );
    const goalRendered = await evalJs(cdp, "document.body.innerText.includes('验证全局自动精排 3 分钟冷却规则与目标锚定') || Boolean(document.querySelector('[data-board-goal-banner], .board-sw-goal-banner, .board-block-goal'))");
    assert.equal(goalRendered, true, "Global goal banner or node should render");
    // Dismiss overview sheet if open so top bar unlocks and persistent left rail renders
    await evalJs(cdp, "(() => { const pop = document.querySelector('.board-switcher-pop.is-unified-sheet'); if (pop) { const btn = pop.querySelector('.board-sw-close, [data-board-sw-close]') || document.querySelector('.board-hud-command-bar button'); if (btn) btn.click(); } })()");
    await waitFor(
      async () => evalJs(cdp, "(() => { const r = document.querySelector('.board-left-rail'); if (!r) return false; const b = r.getBoundingClientRect(); return getComputedStyle(r).display !== 'none' && b.width > 40; })()"),
      "persistent left rail visible after closing overview",
    );
    const wsRect = await evalJs(cdp, "(() => { const el = document.querySelector('.board-block-ws'); if (!el) return null; const r = el.getBoundingClientRect(); return { text: el.textContent.trim(), w: r.width, h: r.height }; })()");
    assert.ok(wsRect && wsRect.text.includes("demo-repo") && wsRect.w > 0 && wsRect.h > 0, `workspace label should be visible, got ${JSON.stringify(wsRect)}`);
    await evalJs(cdp, "document.querySelector('.board-top-handle')?.focus();");
    await waitFor(
      async () => evalJs(cdp, "Boolean(document.querySelector('[data-board-hud-bar].is-revealed'))"),
      "top HUD reveals on handle focus",
    );
    await evalJs(cdp, "document.querySelector('.board-top-handle')?.blur();");
    await waitFor(
      async () => evalJs(cdp, "!document.querySelector('[data-board-hud-bar].is-revealed')"),
      "top HUD collapses on handle blur",
      2000,
    );
    console.log("[PASS] 2. Unified HUD, handle blur collapse, left rail & goal/workspace rendering");

    const railSnapshot = () => evalJs(cdp, `(() => {
      const rail = document.querySelector('[data-board-left-rail]');
      const bounds = rail.getBoundingClientRect();
      const vp = rail.parentElement.getBoundingClientRect();
      return {
        left: rail.offsetLeft, top: rail.offsetTop, width: rail.offsetWidth,
        inside: bounds.left >= vp.left && bounds.right <= vp.right && bounds.top >= vp.top && bounds.bottom <= vp.bottom,
        thumbs: Array.from(rail.querySelectorAll('.board-switcher-thumb'), el => el.offsetHeight > 0),
        camera: document.querySelector('[data-board-world]').style.transform
      };
    })()`);
    const dragRail = async (selector, dx, dy) => {
      const [x, y] = await evalJs(cdp, `(() => {
        const r = document.querySelector('${selector}').getBoundingClientRect();
        return [r.left + 12, r.top + 9];
      })()`);
      await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", buttons: 1, clickCount: 1 });
      await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", button: "left", x: x + dx, y: y + dy, buttons: 1 });
      await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: x + dx, y: y + dy, button: "left", clickCount: 1 });
    };
    const initialRail = await railSnapshot();
    await dragRail("[data-board-rail-handle]", 170, 80);
    const movedRail = await railSnapshot();
    assert.equal(movedRail.left, initialRail.left + 170);
    assert.equal(movedRail.top, initialRail.top + 80);
    assert.equal(movedRail.camera, initialRail.camera);
    await SLEEP(220);
    const clickRail = selector => evalJs(cdp, `document.querySelector('${selector}').click()`);
    await clickRail("[data-board-rail-fold]");
    assert.deepEqual((await railSnapshot()).thumbs, [false, true, true]);
    await clickRail("[data-board-rail-toggle]");
    assert.ok((await railSnapshot()).width <= 40);
    await dragRail(".board-rail-launcher", 1200, 800);
    const compactRail = await railSnapshot();
    assert.ok(compactRail.inside && compactRail.left > movedRail.left && compactRail.width <= 40);
    await SLEEP(220);
    await clickRail("[data-board-rail-toggle]");
    const reopened = await railSnapshot();
    assert.ok(reopened.inside);
    assert.deepEqual(reopened.thumbs, [false, true, true]);
    await clickRail("[data-board-rail-fold]");
    assert.deepEqual((await railSnapshot()).thumbs, [true, true, true]);
    assert.equal((await railSnapshot()).camera, initialRail.camera);
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 760, height: 540, deviceScaleFactor: 2, mobile: false });
    await waitFor(async () => (await railSnapshot()).inside, "floating rail stays reachable after viewport shrinks");
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 2, mobile: false });
    console.log("[PASS] AGY rail drag, compact launcher, independent folds and viewport bounds");

    const globalBranches = await evalJs(cdp, `(() => {
      const strip = document.querySelector('.board-session-branches[data-board-drill-session="g-2"]');
      return strip && [strip.innerText, strip.classList.contains('is-warn'), strip.scrollWidth <= strip.clientWidth];
    })()`);
    assert.ok(globalBranches && globalBranches[1] && globalBranches[2]);
    assert.match(globalBranches[0], /1!/);
    assert.match(globalBranches[0], /1✓/);

    // 3. Drill-down from /board into 5-turn unrefined session (g-2)
    await evalJs(cdp, "document.querySelector('.board-session-branches[data-board-drill-session=g-2]').click();");
    await waitFor(() => events.refineCalls.some((c) => c.id === "g-2"), "drill into g-2 auto-refines");
    await waitFor(async () => evalJs(cdp, "document.querySelector('.board-inspector')?.innerText.includes('核对数据')"), "drill focuses affected worker");
    const g2Call = events.refineCalls.find((c) => c.id === "g-2");
    assert.equal(g2Call.auto?.turn, 5);
    assert.equal(g2Call.auto?.after, 0);
    console.log("[PASS] 3. /board drill into 5-turn unrefined session auto-refines");

    splitIds = ["g-3", "g-1"];
    await cdp.send("Page.navigate", { url: `${baseUrl}/?conversationId=g-1` });
    const splitRail = () => evalJs(cdp, "Array.from(document.querySelectorAll('#sessionRail [data-block]'), el => el.dataset.block).join(',')");
    await waitFor(async () => (await splitRail()) === "gblk:g-3,gblk:g-1", "automatic split view in pane order");
    assert.ok(await evalJs(cdp, "Boolean(document.querySelector('[data-g-scope=split].active') && !document.querySelector('[data-g-time]'))"));
    assert.equal(await evalJs(cdp, "Boolean(document.querySelector('.board-switcher-pop.is-unified-sheet'))"), false);
    await evalJs(cdp, "document.querySelector('[data-g-cmd=synthesize]').click()");
    await waitFor(async () => evalJs(cdp, "document.querySelector('.board-pivot-summary')?.innerText.includes('全局精排已自动完成')"), "split synthesis overview");
    assert.equal(splitSynthesisKey, "split:g-1+g-3");
    splitIds = ["g-2", "g-1", "g-3"];
    await waitFor(async () => (await splitRail()) === "gblk:g-2,gblk:g-1,gblk:g-3", "split adds pane");
    assert.equal(await evalJs(cdp, "document.body.innerText.includes('全局精排已自动完成')"), false);
    splitIds = ["g-2", "g-1"];
    await waitFor(async () => (await splitRail()) === "gblk:g-2,gblk:g-1", "split removes pane");
    splitIds = [];
    await waitFor(async () => evalJs(cdp, "document.querySelector('#sessionRail').hidden && document.body.innerText.match(/暂未识别|No split detected/) !== null"), "closed split clears board");
    splitIds = ["g-1", "g-3"];
    await waitFor(async () => (await splitRail()) === "gblk:g-1,gblk:g-3", "new split recovers");
    await evalJs(cdp, "document.querySelector('[data-g-scope=all]').click()");
    await waitFor(async () => (await splitRail()) === "gblk:g-1,gblk:g-2,gblk:g-3", "explicit all workspaces scope");
    await cdp.send("Page.navigate", { url: `${baseUrl}/board` });
    await waitFor(async () => (await splitRail()) === "gblk:g-1,gblk:g-3", "fullscreen defaults to split");
    splitIds = null;
    console.log("[PASS] AGY split defaults, live membership, empty state, recovery and manual override");

    // 4. AGY narrow (420x800) single-session /: 3-turn=0, 4-turn tree=0 -> board=1 -> re-enter=1
    events.refineCalls.length = 0;
    const narrowScript = await cdp.send("Page.addScriptToEvaluateOnNewDocument", {
      source: "Object.defineProperty(window, 'outerWidth', { configurable: true, get: () => 420 }); Object.defineProperty(window, 'innerWidth', { configurable: true, get: () => 420 });",
    });
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 420, height: 800, deviceScaleFactor: 2, mobile: false, screenWidth: 1440, screenHeight: 900 });
    const openWhiteboard = async (view, id = "s-3") => {
      const url = `${baseUrl}/?conversationId=${id}&view=${view}`;
      await cdp.send("Page.navigate", { url });
      await waitFor(async () => evalJs(cdp, `location.href === ${JSON.stringify(url)} && document.readyState === 'complete'`), view);
    };
    await openWhiteboard("auto");
    await waitFor(async () => evalJs(cdp, "Boolean(document.querySelector('#viewBoardBtn.active'))"), "narrow single board");
    await waitFor(async () => evalJs(cdp, "Boolean(document.querySelector('[data-board-rail-fold]'))"), "single board has collapsible stage previews");
    await openWhiteboard("split");
    await waitFor(async () => evalJs(cdp, "/暂未识别|No split detected/.test(document.body.innerText)"), "missing split stays empty");
    splitIds = ["g-3", "g-1"];
    await openWhiteboard("auto", "g-1");
    await waitFor(async () => (await splitRail()) === "gblk:g-3,gblk:g-1", "whiteboard follows split");
    splitIds = ["g-1", "pending", "g-2"];
    await waitFor(async () => evalJs(cdp, `document.querySelector('#sessionRail [data-block="gblk:g-1"] + button:disabled + [data-block="gblk:g-2"]') !== null &&
      document.querySelector('.global-stat-badge')?.textContent.startsWith('3')`), "pending pane counts without a fabricated card");
    await evalJs(cdp, "document.querySelector('.board-session-branches[data-board-drill-session=g-2]').click()");
    await waitFor(async () => evalJs(cdp, "Boolean(document.querySelector('[data-g-cmd=exit-drill]'))"), "drill into split member");
    splitIds = ["g-3", "g-1"];
    await waitFor(async () => (await splitRail()) === "gblk:g-3,gblk:g-1" &&
      await evalJs(cdp, "!document.querySelector('#sessionRail :disabled, [data-g-cmd=exit-drill], [data-board-drill-session=g-2]')"),
      "removal while drilled clears stale detail and pending member");
    await openWhiteboard("single", "g-1");
    await waitFor(async () => evalJs(cdp, "Boolean(document.querySelector('#viewBoardBtn.active') && document.querySelector('[data-board-card]'))"), "force single inside split");
    await openWhiteboard("outline", "g-1");
    await waitFor(async () => evalJs(cdp, "Boolean(document.querySelector('#viewTreeBtn.active') && document.querySelector('[data-card-node]'))"), "force outline inside split");
    await openWhiteboard("global&scope=all", "g-1");
    await waitFor(async () => (await splitRail()) === "gblk:g-1,gblk:g-2,gblk:g-3", "explicit global ignores split");
    await openWhiteboard("split", "g-1");
    await waitFor(async () => (await splitRail()) === "gblk:g-3,gblk:g-1", "explicit split");
    splitIds = null;
    events.refineCalls.length = 0;
    console.log("[PASS] /whiteboard auto, single, outline, global and split in narrow Antigravity pane");

    await cdp.send("Page.navigate", { url: `${baseUrl}/?conversationId=agents` });
    await waitFor(async () => evalJs(cdp, "Boolean(document.querySelector('[data-toggle-branches]'))"), "branch tracker");
    assert.equal(await evalJs(cdp, "document.querySelector('.branch-list') === null"), true);
    await evalJs(cdp, "document.querySelector('[data-toggle-branches]').click()");
    const tracker = await evalJs(cdp, `(() => {
      const list = document.querySelector('.branch-list');
      return {
        order: [...list.querySelectorAll('[data-jump]')].map(el => el.dataset.jump),
        targets: [...list.querySelectorAll('[data-open-conv]')].map(el => el.dataset.openConv),
        overflow: list.scrollWidth > list.clientWidth,
        text: list.innerText
      };
    })()`);
    assert.deepEqual(tracker.order, ["agent-c", "agent-a", "agent-b"]);
    assert.deepEqual(tracker.targets, ["review", "test"]);
    assert.equal(tracker.overflow, false);
    assert.match(tracker.text, /回归测试 → 核对测试数据/);
    assert.match(tracker.text, /root\/reviewer/);
    await evalJs(cdp, "document.querySelector('.branch-list [data-jump=agent-a]').click()");
    assert.equal(await evalJs(cdp, "Boolean(document.querySelector('[data-card-node=agent-a].highlighted'))"), true);
    assert.equal(await evalJs(cdp, "JSON.parse(localStorage.getItem('outline-wakeup-read:agents'))['branch:review']"), nowMs);
    assert.equal(await evalJs(cdp, "document.querySelector('.branch-toggle .is-new') === null"), true);
    console.log("[PASS] Branch tracking, nested Swarm, native thread targets and stable read marker");

    await cdp.send("Page.navigate", { url: `${baseUrl}/?conversationId=agents-board` });
    await waitFor(async () => evalJs(cdp, "Boolean(document.querySelector('[data-toggle-branches]'))"), "branch board data");
    await evalJs(cdp, "document.querySelector('#viewBoardBtn').click()");
    await waitFor(async () => evalJs(cdp, "Boolean(document.querySelector('[data-board-card=agent-c]'))"), "nested worker card");
    const workerGroup = ".board-branch-cluster.is-warn";
    const reportGroup = ".board-branch-cluster:not(.is-warn)";
    assert.equal(await evalJs(cdp, `document.querySelector('${reportGroup} .board-report').textContent`), "● 1");
    await evalJs(cdp, `document.querySelector('${workerGroup}').click()`);
    assert.equal(await evalJs(cdp, "document.querySelector('[data-board-card=agent-c]') === null"), true);
    await evalJs(cdp, "document.querySelector('[data-board-fold-block]').click()");
    assert.equal(await evalJs(cdp, `document.querySelector('${workerGroup}') === null`), true);
    await evalJs(cdp, "document.querySelector('[data-board-cmd=focus-attention]').click()");
    assert.equal(await evalJs(cdp, "Boolean(document.querySelector('[data-board-card=agent-c].is-selected'))"), true,
      "one attention click should reveal and select a worker behind both a folded block and a folded branch");
    await evalJs(cdp, `document.querySelector('${workerGroup}').click()`);
    await evalJs(cdp, `document.querySelector('${workerGroup}').click(); document.querySelector('[data-board-card=agent-c]').click()`);
    assert.match(await evalJs(cdp, "document.querySelector('.board-inspector').innerText"), /等待确认数据范围/);
    assert.equal(await evalJs(cdp, "Boolean(document.querySelector('[data-board-card=agent-b].is-lineage-up'))"), true,
      "selecting a docked helper highlights its delegating worker");
    await evalJs(cdp, `document.querySelector('${reportGroup}').click(); document.querySelector('[data-board-card=agent-a]').click()`);
    const details = await evalJs(cdp, "document.querySelector('.board-inspector').innerText");
    assert.match(details, /检查两个入口的权限/);
    assert.match(details, /已核对两个入口/);
    assert.match(details, /root\/reviewer/);
    assert.equal(await evalJs(cdp, "document.querySelector('[data-insp-conv]').dataset.inspConv"), "review");
    assert.equal(await evalJs(cdp, `document.querySelector('${reportGroup} .board-report').textContent`), "");
    assert.equal(await evalJs(cdp, "JSON.parse(localStorage.getItem('outline-wakeup-read:agents-board'))['branch:review']"), nowMs);
    console.log("[PASS] Board branch progress, collapse, inspector, read state and global drill");

    await cdp.send("Page.navigate", { url: `${baseUrl}/?conversationId=s-3` });
    await waitFor(async () => evalJs(cdp, "Boolean(document.querySelector('#viewBoardBtn'))"), "#viewBoardBtn ready for s-3");
    await evalJs(cdp, "document.querySelector('#viewBoardBtn').click();");
    await SLEEP(900);
    assert.equal(events.refineCalls.length, 0, "3-turn session must not auto-refine");

    await cdp.send("Page.navigate", { url: `${baseUrl}/?conversationId=s-4` });
    await waitFor(async () => evalJs(cdp, "Boolean(document.querySelector('#viewBoardBtn'))"), "#viewBoardBtn ready for s-4");
    await SLEEP(800);
    const initMode = await evalJs(cdp, "document.querySelector('#viewTreeBtn')?.classList.contains('active') ? 'tree' : 'board'");
    assert.equal(initMode, "tree", "420px sidebar should default to tree view");
    assert.equal(events.refineCalls.length, 0, "4-turn session in tree view must not auto-refine");
    await evalJs(cdp, "document.querySelector('#viewBoardBtn').click();");
    await waitFor(() => events.refineCalls.length === 1, "4-turn session on board auto-refines");
    assert.equal(events.refineCalls[0].auto?.turn, 4);
    assert.equal(events.refineCalls[0].auto?.after, 0);
    await evalJs(cdp, "document.querySelector('#viewTreeBtn').click();");
    await SLEEP(150);
    await evalJs(cdp, "document.querySelector('#viewBoardBtn').click();");
    await SLEEP(800);
    assert.equal(events.refineCalls.length, 1, "re-entering board must not duplicate auto-refine");
    await cdp.send("Page.removeScriptToEvaluateOnNewDocument", { identifier: narrowScript.identifier });
    console.log("[PASS] 4. AGY narrow (420x800): 3-turn=0, 4-turn tree=0 -> board=1 -> re-enter=1");

    // 5. DSH real SafeOutlineTab (420x800): 3-turn=0, 4-turn tree=0 -> board=1
    const dshNarrowScript = await cdp.send("Page.addScriptToEvaluateOnNewDocument", {
      source: "Object.defineProperty(window, 'outerWidth', { configurable: true, get: () => 420 }); Object.defineProperty(window, 'innerWidth', { configurable: true, get: () => 420 });",
    });
    await cdp.send("Page.navigate", { url: `${baseUrl}/dsh?sessionId=dsh-3` });
    await waitFor(async () => evalJs(cdp, "Boolean(window.__DSH_READY__ || window.__DSH_ERROR__)"), "DSH dsh-3 mount");
    const dsh3 = await evalJs(cdp, "({ ready: Boolean(window.__DSH_READY__), err: window.__DSH_ERROR__ || '' })");
    assert.equal(dsh3.ready, true, `DSH SafeOutlineTab mount failed: ${dsh3.err}`);
    await evalJs(cdp, "(() => { const btns = [...document.querySelectorAll('.dsh-ol-viewbtn')]; if (btns[1]) btns[1].click(); })()");
    await SLEEP(900);
    assert.equal(events.dshRefineCalls.length, 0, "DSH 3-turn session must not auto-refine");

    await cdp.send("Page.navigate", { url: `${baseUrl}/dsh?sessionId=dsh-4` });
    await waitFor(async () => evalJs(cdp, "Boolean(window.__DSH_READY__ || window.__DSH_ERROR__)"), "DSH dsh-4 mount");
    const dsh4 = await evalJs(cdp, "({ ready: Boolean(window.__DSH_READY__), err: window.__DSH_ERROR__ || '' })");
    assert.equal(dsh4.ready, true, `DSH SafeOutlineTab mount failed: ${dsh4.err}`);
    await SLEEP(800);
    assert.equal(events.dshRefineCalls.length, 0, "DSH 4-turn session in tree view must not auto-refine");
    await evalJs(cdp, "(() => { const btns = [...document.querySelectorAll('.dsh-ol-viewbtn')]; if (btns[1]) btns[1].click(); })()");
    await waitFor(() => events.dshRefineCalls.length === 1, "DSH 4-turn session on board auto-refines");
    assert.equal(events.dshRefineCalls[0].auto?.turn, 4);
    assert.equal(events.dshRefineCalls[0].auto?.after, 0);
    await waitFor(
      () => evalJs(cdp, "Boolean(document.querySelector('[data-dsh-rail-handle]') && !document.querySelector('.dsh-ol-board-stage.is-refining') && !document.querySelector('.dsh-ol-board-world.cam-anim'))"),
      "DSH floating rail settled",
    );
    const dshRailSnap = () => evalJs(cdp, `(() => {
      const rail = document.querySelector('.dsh-ol-board-lrail');
      const b = rail.getBoundingClientRect();
      const vp = rail.parentElement.getBoundingClientRect();
      return {
        left: rail.offsetLeft, top: rail.offsetTop, width: rail.offsetWidth,
        inside: b.left >= vp.left && b.right <= vp.right && b.top >= vp.top && b.bottom <= vp.bottom,
        thumbs: Array.from(rail.querySelectorAll('.dsh-ol-board-swthumb')).length,
        folds: Array.from(rail.querySelectorAll('[data-dsh-rail-fold]')).length
      };
    })()`);
    const dshR0 = await dshRailSnap();
    assert.ok(dshR0.folds >= 1 && dshR0.thumbs === dshR0.folds);
    await dragRail("[data-dsh-rail-handle]", 90, 60);
    const dshR1 = await dshRailSnap();
    assert.equal(dshR1.left, dshR0.left + 90);
    assert.equal(dshR1.top, dshR0.top + 60);
    await evalJs(cdp, "document.querySelector('[data-dsh-rail-fold]').click()");
    await waitFor(async () => (await dshRailSnap()).thumbs === dshR0.thumbs - 1, "DSH independent rail fold");
    await evalJs(cdp, "document.querySelector('[data-dsh-rail-toggle]').click()");
    await waitFor(async () => (await dshRailSnap()).width <= 40, "DSH compact launcher");
    await dragRail(".dsh-ol-board-rlaunch", 300, 420);
    await SLEEP(220);
    const dshRC = await dshRailSnap();
    assert.ok(dshRC.inside && dshRC.left > dshR1.left && dshRC.width <= 40, "DSH dragged launcher stays in viewport");
    await evalJs(cdp, "document.querySelector('[data-dsh-rail-toggle]').click()");
    await waitFor(async () => (await dshRailSnap()).thumbs === dshR0.thumbs - 1, "DSH launcher restores fold state");
    await dragRail("[data-dsh-rail-handle]", 260, -200);
    await waitFor(async () => {
      const tip = await evalJs(cdp, `(() => {
        const item = document.querySelector('.dsh-ol-board-lrailitem');
        if (item) item.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }));
        const el = document.querySelector('.dsh-ol-board-rtip');
        return el ? { left: el.style.left, right: el.style.right } : null;
      })()`);
      return Boolean(tip && (tip.left === 'auto' || tip.right.includes('100%')));
    }, "DSH floating rail tooltip flips left near right edge");
    const esCount = await evalJs(cdp, "window.__DSH_ES__.length");
    assert.equal(esCount, 1, `DSH shares single EventSource across HeaderBtn and SafeOutlineTab (got ${esCount})`);
    await evalJs(cdp, "window.__DSH_ES__[0].onmessage({ data: 'sync:42' })");
    await SLEEP(50);
    assert.equal(await evalJs(cdp, "Boolean(document.querySelectorAll('.dsh-ol-viewbtn')[1].classList.contains('active'))"), true, "DSH sync:42 does not switch active view");
    await evalJs(cdp, "window.__DSH_ES__[0].onmessage({ data: 'tree' })");
    await waitFor(() => evalJs(cdp, "Boolean(document.querySelector('.dsh-ol-viewbtn.active') && document.querySelectorAll('.dsh-ol-viewbtn')[0].classList.contains('active'))"), "DSH SSE tree wake");
    await evalJs(cdp, "window.__DSH_ES__[0].onmessage({ data: 'board' })");
    await waitFor(() => evalJs(cdp, "Boolean(document.querySelectorAll('.dsh-ol-viewbtn')[1].classList.contains('active'))"), "DSH SSE board wake");
    await evalJs(cdp, "window.__DSH_ES__[0].onmessage({ data: 'global:all' })");
    await waitFor(() => evalJs(cdp, "Boolean(document.querySelectorAll('.dsh-ol-viewbtn')[2].classList.contains('active'))"), "DSH SSE global:all wake");
    await waitFor(async () => {
      const snap = await dshRailSnap();
      return snap.folds >= 1 && snap.thumbs === snap.folds;
    }, "DSH folded rail items reset on global:all scope switch");
    await cdp.send("Page.removeScriptToEvaluateOnNewDocument", { identifier: dshNarrowScript.identifier });
    console.log("[PASS] 5. DSH real SafeOutlineTab (420x800): 3-turn=0, 4-turn tree=0 -> board=1, floating rail & SSE /whiteboard");

    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 2, mobile: false });
    await cdp.send("Page.navigate", { url: `${baseUrl}/dsh?global` });
    await waitFor(() => evalJs(cdp, "location.search === '?global' && !!document.querySelector('.dsh-ol-board-swthumb')"), "DSH standalone global board renders sessions");
    const standaloneRequests = await evalJs(cdp, `performance.getEntriesByType('resource')
      .map(entry => new URL(entry.name)).filter(url => url.pathname.endsWith('/global-outline'))
      .map(url => Object.fromEntries(url.searchParams))`);
    assert.equal(standaloneRequests[0]?.scope, "all");
    assert.ok(standaloneRequests.every(query => !("sessionId" in query)));
    assert.equal(await evalJs(cdp, "window.__DSH_ES__.length"), 0);
    console.log("[PASS] DSH standalone global board opens across workspaces without a session stream");

    for (const [route, manifest] of [
      ["/", ".antigravity-plugin/plugin.json"],
      ["/codex", "codex/.codex-plugin/plugin.json"],
      ["/workbuddy", "workbuddy/.codebuddy-plugin/plugin.json"],
    ]) {
      const { version } = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, manifest), "utf8"));
      await cdp.send("Page.navigate", { url: `${baseUrl}${route}?conversationId=s-3` });
      await waitFor(() => evalJs(cdp, `location.pathname === "${route}" && !!document.querySelector('#updateCheckBtn')?.title`), manifest);
      const title = await evalJs(cdp, "document.querySelector('#updateCheckBtn').title");
      assert.ok(title.includes(`v${version}`), `${manifest} expected v${version} in tooltip, got ${title}`);
      await evalJs(cdp, "document.querySelector('#updateCheckBtn').click()");
      await waitFor(() => evalJs(cdp, `document.querySelector('#updatePopover .update-pop-title')?.innerText.includes("v${version}")`), `${manifest} update popover`);
      if (route !== "/") {
        await evalJs(cdp, "document.querySelector('#updateCheckBtn').click()");
        await evalJs(cdp, "window.dispatchEvent(new CustomEvent('outline-host-bind', { detail: { view: 'board' } }))");
        await waitFor(() => evalJs(cdp, "Boolean(document.querySelector('#viewBoardBtn.active') && document.querySelector('[data-board-rail-handle]'))"), `${manifest} board bind + movable rail`);
        const before = await railSnapshot();
        await dragRail("[data-board-rail-handle]", 80, 50);
        const after = await railSnapshot();
        assert.equal(after.left, before.left + 80, `${manifest} rail drag X`);
        assert.equal(after.top, before.top + 50, `${manifest} rail drag Y`);
        await SLEEP(220);
        await evalJs(cdp, "document.querySelector('[data-board-rail-fold]').click()");
        assert.equal((await railSnapshot()).thumbs[0], false, `${manifest} rail fold`);
        await evalJs(cdp, "document.querySelector('[data-board-rail-toggle]').click()");
        assert.ok((await railSnapshot()).width <= 40, `${manifest} compact launcher`);
        await evalJs(cdp, "window.dispatchEvent(new CustomEvent('outline-host-bind', { detail: { view: 'global', scope: 'workspace' } }))");
        await waitFor(() => evalJs(cdp, "Boolean(document.querySelector('#viewGlobalBtn.active') && document.querySelector('[data-g-scope=workspace].active'))"), `${manifest} global scope=workspace bind`);
        await evalJs(cdp, "window.dispatchEvent(new CustomEvent('outline-host-bind', { detail: { view: 'global', scope: 'all' } }))");
        await waitFor(() => evalJs(cdp, "Boolean(document.querySelector('#viewGlobalBtn.active') && document.querySelector('[data-g-scope=all].active'))"), `${manifest} global scope=all bind`);
        await evalJs(cdp, "window.dispatchEvent(new CustomEvent('outline-host-bind', { detail: { view: 'outline' } }))");
        await waitFor(() => evalJs(cdp, "Boolean(document.querySelector('#viewTreeBtn.active'))"), `${manifest} outline bind`);
      }
    }
    console.log("[PASS] Shared update buttons, floating rails, and /whiteboard host-bind routing on Codex & WorkBuddy");

    // 6. Zero console errors & zero uncaught exceptions
    assert.equal(consoleErrors.length, 0, `Console errors detected: ${consoleErrors.join(" | ")}`);
    console.log("[PASS] 6. Zero console errors and zero uncaught exceptions");
    console.log("E2E_SMOKE_PASSED");
  } finally {
    if (cdp) cdp.close();
    chrome.kill("SIGTERM");
    if (typeof server.closeAllConnections === "function") server.closeAllConnections();
    await new Promise((resolve) => server.close(() => resolve()));
    await SLEEP(150);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // ignore temp cleanup lock on Windows exit
    }
  }
}

const normEntry = (p) => (process.platform === "win32" ? path.resolve(p).toLowerCase() : path.resolve(p));
const isCli = Boolean(process.argv[1] && normEntry(process.argv[1]) === normEntry(fileURLToPath(import.meta.url)));
if (isCli) {
  runE2eSmoke().catch((err) => {
    console.error(`e2e-smoke failed: ${err?.message || err}`);
    process.exit(1);
  });
}
