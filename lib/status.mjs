/**
 * Unified 8-status model shared by Antigravity, Codex Desktop, and DeepSeek Harness.
 * Retired Agent Deck / todoseq / legacy statuses remain accepted via STATUS_ALIASES.
 */

import { STATUS_LABELS } from './browser/i18n-core.mjs';

export const FIRE_MS = 2500;

export const STATUS_INFO = {
  TODO: { label: STATUS_LABELS.en.TODO, zhLabel: STATUS_LABELS.zh.TODO, color: '#5c86b4', group: 'inactive', icon: 'todo', meaning: '定下要做、还没开始' },
  DOING: { label: STATUS_LABELS.en.DOING, zhLabel: STATUS_LABELS.zh.DOING, color: '#c8635f', group: 'active', icon: 'doing', meaning: '正在执行或还没做完，下一轮接着做' },
  PAUSED: { label: STATUS_LABELS.en.PAUSED, zhLabel: STATUS_LABELS.zh.PAUSED, color: '#b39a3e', group: 'inactive', icon: 'paused', meaning: '停在半路（被打断），之后再接着做' },
  TOREVIEW: { label: STATUS_LABELS.en.TOREVIEW, zhLabel: STATUS_LABELS.zh.TOREVIEW, color: '#b39a3e', group: 'inactive', icon: 'review', meaning: '依赖文件变动待复验，或等待用户验收结果', isForMe: true },
  NEEDOK: { label: STATUS_LABELS.en.NEEDOK, zhLabel: STATUS_LABELS.zh.NEEDOK, color: '#bf7a45', group: 'inactive', icon: 'needok', meaning: '停在等用户批准、确认或回答上', isForMe: true },
  ERRORED: { label: STATUS_LABELS.en.ERRORED, zhLabel: STATUS_LABELS.zh.ERRORED, color: '#93606b', group: 'inactive', icon: 'errored', meaning: '出错停下了，需要用户处理', isForMe: true },
  DONE: { label: STATUS_LABELS.en.DONE, zhLabel: STATUS_LABELS.zh.DONE, color: '#629c7f', group: 'completed', icon: 'done', meaning: '做完了' },
  CANCELLED: { label: STATUS_LABELS.en.CANCELLED, zhLabel: STATUS_LABELS.zh.CANCELLED, color: '#a4a8ac', group: 'completed', icon: 'cancelled', meaning: '放弃了，不做了' }
};

export const STATUSES = Object.keys(STATUS_INFO);
export const MODEL_STATUSES = STATUSES.filter((st) => !STATUS_INFO[st].isVerdict);

const STATUS_ALIASES = {
  TODOFORAI: 'TODO',
  TODO4AI: 'TODO',
  TODO2AI: 'TODO',
  TODOTOAI: 'TODO',
  QUEUED: 'TODO',
  LATER: 'TODO',
  NOW: 'DOING',
  INPROGRESS: 'DOING',
  RUNNING: 'DOING',
  WORKING: 'DOING',
  DELEGATED: 'DOING',
  SUSPENDED: 'PAUSED',
  REVIEW: 'TOREVIEW',
  NEEDREVIEW: 'TOREVIEW',
  REWORK: 'TOREVIEW',
  WAITING: 'NEEDOK',
  WAIT: 'NEEDOK',
  UNCLEAR: 'NEEDOK',
  ERROR: 'ERRORED',
  FAILED: 'ERRORED',
  HITLIMIT: 'ERRORED',
  YES: 'DONE',
  CANCELED: 'CANCELLED',
  KILLED: 'CANCELLED',
  NO: 'CANCELLED',
  SKIP: 'CANCELLED'
};

export function normalizeStatus(raw, fallback = null) {
  if (raw === null || raw === undefined) return fallback;
  const up = String(raw).toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!up) return fallback;
  const mapped = STATUS_ALIASES[up] || up;
  return Object.prototype.hasOwnProperty.call(STATUS_INFO, mapped) ? mapped : fallback;
}

export function isOpenStatus(st) {
  const key = normalizeStatus(st, 'DONE');
  return STATUS_INFO[key].group !== 'completed';
}

export function isForMeStatus(st) {
  const key = normalizeStatus(st, 'DONE');
  return STATUS_INFO[key].isForMe === true;
}

/** Exact Claude Code cycle: TODO -> DOING -> DONE, TOREVIEW -> DONE, completed -> TODO, others -> DOING. */
export function nextStatus(st) {
  const key = normalizeStatus(st, 'DONE');
  if (key === 'TODO') return 'DOING';
  if (key === 'DOING' || key === 'TOREVIEW') return 'DONE';
  if (key === 'DONE' || key === 'CANCELLED') {
    return 'TODO';
  }
  return 'DOING';
}

const ROLLUP_PRIORITY = [
  'DOING',
  'ERRORED',
  'NEEDOK',
  'TOREVIEW'
];

const ROLLUP_OPEN_FALLBACKS = new Set(['PAUSED', 'TODO']);

function rollUpChildStatuses(childStatuses) {
  const list = (Array.isArray(childStatuses) ? childStatuses : [])
    .map((s) => normalizeStatus(s))
    .filter(Boolean);
  if (list.length === 0) return null;
  for (const candidate of ROLLUP_PRIORITY) {
    if (list.includes(candidate)) return candidate;
  }
  for (let i = list.length - 1; i >= 0; i -= 1) {
    if (ROLLUP_OPEN_FALLBACKS.has(list[i])) return list[i];
  }
  if (list.every((s) => s === 'CANCELLED')) return 'CANCELLED';
  return 'DONE';
}

export const BRANCH_STATUS_MAP = {
  running: 'DOING',
  working: 'DOING',
  waiting: 'PAUSED',
  needok: 'NEEDOK',
  hitlimit: 'ERRORED',
  error: 'ERRORED',
  failed: 'ERRORED',
  killed: 'CANCELLED',
  cancelled: 'CANCELLED',
  canceled: 'CANCELLED',
  done: 'DONE',
  completed: 'DONE'
};

export function resolveEffectiveStatus(node) {
  if (!node || typeof node !== 'object') return 'TODO';
  if (node.isStatusManual) {
    const manual = normalizeStatus(node.status);
    if (manual) return manual;
  }
  if (node.isStale) return 'TOREVIEW';
  if (node.branchMeta && node.branchMeta.status) {
    const mapped = BRANCH_STATUS_MAP[String(node.branchMeta.status).trim().toLowerCase()];
    if (mapped) return mapped;
  }
  return normalizeStatus(node.status, 'TODO');
}

export function isNodeOpenItemsActive(
  node,
  { refined = false, isLatest = false, hasUnrefinedTurns = false, maxTurn = 0 } = {}
) {
  if (!node || !Array.isArray(node.openItems) || node.openItems.length === 0) return false;
  if (node.isStatusManual) return isOpenStatus(node.status);
  if (isLatest) return true;
  if (!refined) return false;
  if (hasUnrefinedTurns && maxTurn > 0 && Number(node.turn) > 0 && Number(node.turn) < maxTurn) {
    return false;
  }
  return true;
}

export function inferNodeStatus(node, opts = {}) {
  if (!node || typeof node !== 'object') return 'TODO';

  const manual = node.isStatusManual ? normalizeStatus(node.status) : null;
  if (manual) return manual;

  if (node.kind === 'subagent' || node.kind === 'swarm') {
    const bmStatus = String((node.branchMeta && node.branchMeta.status) || '').trim().toLowerCase();
    if (bmStatus && BRANCH_STATUS_MAP[bmStatus]) return BRANCH_STATUS_MAP[bmStatus];
    return normalizeStatus(node.status) || 'DOING';
  }

  if (node.isTopicGroup) {
    const rolled = rollUpChildStatuses(opts.childStatuses);
    if (rolled) return rolled;
    return normalizeStatus(node.status, 'TODO');
  }

  if (node.isStale) return 'TOREVIEW';

  const explicit = normalizeStatus(node.status);
  if (explicit) return explicit;

  if (opts.hasRunningBranch) return 'DOING';
  if (opts.isLatest && !node.conclusion && !node.replyPreview) return 'DOING';

  if (
    Array.isArray(node.commands) &&
    node.commands.length > 0 &&
    !node.verifiedByCommand &&
    node.commands[node.commands.length - 1] &&
    node.commands[node.commands.length - 1].isOk === false
  ) {
    return 'ERRORED';
  }

  if (isNodeOpenItemsActive(node, opts)) {
    return 'NEEDOK';
  }

  if (node.verifiedByCommand) return 'DONE';
  if (node.conclusion || node.replyPreview) return 'DONE';

  return 'TODO';
}

/**
 * Returns shallow-copied nodes with resolved `status` computed bottom-up (no mutation of inputs).
 */
export function attachResolvedStatuses(nodes = [], { refined = false, hasUnrefinedTurns = false } = {}) {
  const list = Array.isArray(nodes) ? nodes : [];
  if (list.length === 0) return [];

  const copies = list.map((n) => (n ? { ...n } : n));
  const byId = new Map();
  const childrenMap = new Map();
  let lastRealTurnId = null;
  let maxTurn = 0;

  for (const n of copies) {
    if (!n) continue;
    byId.set(n.id, n);
    if (n.parentId) {
      if (!childrenMap.has(n.parentId)) childrenMap.set(n.parentId, []);
      childrenMap.get(n.parentId).push(n);
    }
    if (!n.isTopicGroup && n.kind !== 'subagent' && n.kind !== 'swarm') {
      lastRealTurnId = n.id;
      const t = Number(n.turn) || 0;
      if (t > maxTurn) maxTurn = t;
    }
  }

  const resolved = new Map();
  const visiting = new Set();

  function resolveOne(node) {
    if (!node) return 'TODO';
    if (resolved.has(node.id)) return resolved.get(node.id);
    if (visiting.has(node.id)) return normalizeStatus(node.status, 'TODO');
    visiting.add(node.id);

    const kids = childrenMap.get(node.id) || [];
    const childStatuses = kids.map((k) => resolveOne(k));
    const hasRunningBranch = kids.some(
      (k) => (k.kind === 'subagent' || k.kind === 'swarm') && resolved.get(k.id) === 'DOING'
    );
    const st = inferNodeStatus(node, {
      isLatest: Boolean(lastRealTurnId && node.id === lastRealTurnId),
      refined: Boolean(refined),
      hasUnrefinedTurns: Boolean(hasUnrefinedTurns),
      maxTurn,
      childStatuses,
      hasRunningBranch
    });

    visiting.delete(node.id);
    resolved.set(node.id, st);
    node.status = st;
    return st;
  }

  for (const n of copies) {
    if (n) resolveOne(n);
  }
  return copies;
}
