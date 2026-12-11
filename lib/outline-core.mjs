import fs from 'node:fs';
import path from 'node:path';

export const MAX_DEPTH = 2; // Max 3 levels: 0 (Topic Root) -> 1 (Sibling Turn) -> 2 (Sub-problem / Subagent)
export const STORE_KEEP = 100;

export const SUITE_TEST_RE =
  /\b(vitest|jest|pytest|mocha|ava|cargo\s+test|go\s+test|npm\s+(run\s+)?test|pnpm\s+(run\s+)?test|yarn\s+test|bun\s+test|tsc\b|npm\s+run\s+build|pnpm\s+build|verify-all\.mjs)\b/i;

export function sanitizeId(raw) {
  return String(raw || 'default').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 96);
}

export function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

export function writeJsonAtomic(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, filePath);
}

export function pruneSessionsDir(sessionsDir, keep = STORE_KEEP) {
  try {
    const entries = fs
      .readdirSync(sessionsDir)
      .filter((f) => f.endsWith('.json'))
      .map((f) => {
        const full = path.join(sessionsDir, f);
        return { full, mtimeMs: fs.statSync(full).mtimeMs };
      })
      .sort((a, b) => b.mtimeMs - a.mtimeMs);
    for (const old of entries.slice(keep)) {
      try {
        fs.unlinkSync(old.full);
      } catch {
        // Ignore cleanup races
      }
    }
  } catch {
    // Non-fatal
  }
}

export function normalizeRelPath(filePath, cwd = '', workspacePaths = []) {
  if (!filePath || typeof filePath !== 'string') return '';
  const roots = [...(Array.isArray(workspacePaths) ? workspacePaths : []), cwd, process.cwd()].filter(Boolean);
  const normalized = filePath.replace(/\\/g, '/');
  for (const r of roots) {
    const rootNorm = String(r).replace(/\\/g, '/').replace(/\/+$/, '');
    if (rootNorm && normalized.startsWith(`${rootNorm}/`)) {
      return normalized.slice(rootNorm.length + 1);
    }
  }
  return normalized;
}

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

export function flagStaleNodesForFile(nodes, relPath) {
  if (!relPath || !Array.isArray(nodes)) return;
  for (const node of nodes) {
    if (Array.isArray(node.touchedFiles) && node.touchedFiles.includes(relPath)) {
      if (node.verifiedByCommand || node.conclusion) {
        node.isStale = true;
        node.staleFiles = Array.from(new Set([...(node.staleFiles || []), relPath]));
      }
    }
  }
}

/**
 * Clears stale flags on earlier nodes when a passing verification command runs,
 * even if the verification command ran in a separate turn with zero new file edits.
 */
export function clearReverifiedStaleness(nodes, touchedFiles, commands) {
  const passingCmds = (commands || []).filter((c) => c && c.isOk).map((c) => c.command);
  if (passingCmds.length === 0) return;

  const ranFullSuite = passingCmds.some((cmd) => SUITE_TEST_RE.test(cmd));
  for (const prev of nodes) {
    if (!prev.isStale || !Array.isArray(prev.staleFiles) || prev.staleFiles.length === 0) {
      continue;
    }
    const remaining = prev.staleFiles.filter((staleFile) => {
      if ((touchedFiles || []).includes(staleFile)) return false;
      const base = path.posix.basename(staleFile).replace(/\.[^.]+$/, '');
      const mentioned = passingCmds.some(
        (cmd) => cmd.includes(staleFile) || (base.length >= 3 && cmd.includes(base))
      );
      if (mentioned || ranFullSuite) return false;
      return true;
    });
    prev.staleFiles = remaining;
    if (remaining.length === 0) {
      prev.isStale = false;
    }
  }
}

export function upsertCommandEvidence(commandsList, rawCmd, isOk) {
  const cmd = String(rawCmd || '').trim().split('\n')[0].slice(0, 96);
  if (!cmd) return null;
  const entry = { command: cmd, isOk: Boolean(isOk), at: Date.now() };
  const idx = commandsList.findIndex((c) => c.command === cmd);
  if (idx !== -1) {
    commandsList[idx] = entry;
  } else {
    commandsList.push(entry);
  }
  return entry;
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
  const verifiedByCommand = commands.some((c) => c.isOk);

  if (verifiedByCommand) {
    clearReverifiedStaleness(session.nodes, touchedFiles, commands);
  }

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

  const node = {
    id,
    turn: seq,
    parentId,
    kind: inferredKind,
    title: rawTitle,
    question: input.question ? String(input.question).trim().slice(0, 80) : '',
    conclusion: input.conclusion ? String(input.conclusion).trim().slice(0, 220) : '',
    openItems: Array.isArray(input.openItems)
      ? input.openItems.map((x) => String(x).trim()).filter(Boolean).slice(0, 6)
      : [],
    touchedFiles,
    commands,
    subagents: Array.isArray(pending.subagents) ? pending.subagents.slice(0, 5) : [],
    verifiedByCommand,
    isStale: false,
    staleFiles: [],
    createdAt: Date.now()
  };

  if (!session.title) {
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
      node.parentId = clampParent(session.nodes, mapObj.get(node.id), node.id);
    }
  }
}

export function resetSessionOutline(session) {
  session.nodes = [];
  session.nextSeq = 1;
  session.pendingEvidence = { touchedFiles: [], commands: [], subagents: [] };
}

export function computeResumeBanner(nodes) {
  if (!nodes || nodes.length === 0) {
    return { activeTopic: null, latestConclusion: null, openAnchor: null };
  }
  const byId = new Map(nodes.map((n) => [n.id, n]));
  let root = nodes[nodes.length - 1];
  const seen = new Set();
  while (root && root.parentId && byId.has(root.parentId) && !seen.has(root.id)) {
    seen.add(root.id);
    root = byId.get(root.parentId);
  }

  let latestConclusion = null;
  for (let i = nodes.length - 1; i >= 0; i -= 1) {
    if (nodes[i].conclusion) {
      latestConclusion = {
        nodeId: nodes[i].id,
        turn: nodes[i].turn,
        title: nodes[i].title,
        text: nodes[i].conclusion,
        isStale: Boolean(nodes[i].isStale)
      };
      break;
    }
  }

  let openAnchor = null;
  for (let i = nodes.length - 1; i >= 0; i -= 1) {
    if (nodes[i].isStale) {
      openAnchor = {
        nodeId: nodes[i].id,
        turn: nodes[i].turn,
        kind: 'stale',
        text: `${nodes[i].title} (${(nodes[i].staleFiles || []).join(', ')})`
      };
      break;
    }
    if (nodes[i].openItems && nodes[i].openItems.length > 0) {
      openAnchor = {
        nodeId: nodes[i].id,
        turn: nodes[i].turn,
        kind: 'open',
        text: nodes[i].openItems[0]
      };
      break;
    }
  }

  return {
    activeTopic: root ? { nodeId: root.id, turn: root.turn, title: root.title } : null,
    latestConclusion,
    openAnchor
  };
}

export function toMarkdown(session, lens = 'all') {
  const nodes = session.nodes || [];
  if (nodes.length === 0) {
    return '# 会话目录 (Outline)\n\n> 暂无记录节点。 / No outline entries yet.';
  }

  const childrenMap = new Map();
  for (const n of nodes) {
    const key = n.parentId || '__root__';
    if (!childrenMap.has(key)) childrenMap.set(key, []);
    childrenMap.get(key).push(n);
  }

  function matchesLens(node) {
    if (lens === 'conclusions') return Boolean(node.question || node.conclusion);
    if (lens === 'open') return Boolean((node.openItems && node.openItems.length > 0) || node.isStale);
    return true;
  }

  function subtreeMatches(node) {
    if (matchesLens(node)) return true;
    return (childrenMap.get(node.id) || []).some(subtreeMatches);
  }

  const lines = [`# ${session.title || '会话认知目录 (Outline)'}`, ''];

  function renderNode(node, depth) {
    if (!subtreeMatches(node)) return;
    const indent = '  '.repeat(depth);
    const badges = [];
    if (node.kind === 'subagent') badges.push('[subagent]');
    if (node.isStale) badges.push('[stale]');
    else if (node.verifiedByCommand) badges.push('[✓]');

    const heading = node.question && lens === 'conclusions' ? node.question : node.title;
    const padNum = String(node.turn).padStart(2, '0');
    lines.push(`${indent}- **[#${padNum}] ${heading}** ${badges.join(' ')}`.trimEnd());

    if (node.question && heading !== node.question) {
      lines.push(`${indent}  - Q: ${node.question}`);
    }
    if (node.conclusion) {
      lines.push(`${indent}  - Conclusion: ${node.conclusion}`);
    }
    if (Array.isArray(node.openItems) && node.openItems.length > 0 && lens !== 'conclusions') {
      for (const item of node.openItems) {
        lines.push(`${indent}  - Open: ${item}`);
      }
    }
    if (lens === 'all' && Array.isArray(node.touchedFiles) && node.touchedFiles.length > 0) {
      const formattedFiles = node.touchedFiles.map((f) => '`' + f + '`').join(', ');
      lines.push(`${indent}  - Files: ${formattedFiles}`);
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

export function buildOutlineStats(nodes = []) {
  return {
    totalTurns: nodes.length,
    topicsCount: nodes.filter((n) => !n.parentId).length,
    conclusionsCount: nodes.filter((n) => Boolean(n.conclusion)).length,
    verifiedCount: nodes.filter((n) => Boolean(n.verifiedByCommand)).length,
    staleCount: nodes.filter((n) => Boolean(n.isStale)).length,
    openItemsCount: nodes.reduce((acc, n) => acc + ((n.openItems && n.openItems.length) || 0), 0)
  };
}
