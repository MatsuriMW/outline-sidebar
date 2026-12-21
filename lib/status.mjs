/**
 * Unified 20-status model ported from Claude Code edition (`hooks/status.ts`, Obsidian todoseq).
 * Pure zero-dependency ESM module shared by Antigravity and DeepSeek Harness.
 */

export const FIRE_MS = 2500;

export const STATUS_INFO = {
  TODO: { label: 'Todo', zhLabel: '待办', color: '#5c86b4', group: 'inactive', icon: 'todo', meaning: '定下要做、还没开始' },
  TODOFORAI: { label: 'Todo4AI', zhLabel: '留给 AI', color: '#5c86b4', group: 'inactive', icon: 'bot', meaning: '留给 AI 之后去做的事' },
  DOING: { label: 'Doing', zhLabel: '进行中', color: '#c8635f', group: 'active', icon: 'doing', meaning: '还没做完，下一轮接着做' },
  TOREVIEW: { label: 'ToReview', zhLabel: '待验收', color: '#b39a3e', group: 'inactive', icon: 'review', meaning: '做完了，等用户看一眼结果', isForMe: true },
  REWORK: { label: 'Rework', zhLabel: '要改', color: '#c27c4e', group: 'inactive', icon: 'rework', meaning: '用户验收时认为方向对、细节要改', isVerdict: true },
  UNCLEAR: { label: 'Unclear?', zhLabel: '没看懂', color: '#7d8fb3', group: 'inactive', icon: 'unclear', meaning: '用户没看懂做了什么，等解释', isVerdict: true },
  NEEDOK: { label: 'NeedOK?', zhLabel: '等批准', color: '#bf7a45', group: 'inactive', icon: 'needok', meaning: '停在等用户批准、确认或选择上', isForMe: true },
  ERRORED: { label: 'Errored', zhLabel: '出错', color: '#93606b', group: 'inactive', icon: 'errored', meaning: '出错停下了，需要用户处理', isForMe: true },
  HITLIMIT: { label: 'Hit Limit!', zhLabel: '限额', color: '#8a5a8c', group: 'inactive', icon: 'hitlimit', meaning: '额度或用量上限到了，等重置' },
  QUEUED: { label: 'Queued', zhLabel: '排队中', color: '#6f86a8', group: 'inactive', icon: 'queued', meaning: '排上队了，到点自己接着跑' },
  DELEGATED: { label: 'Delegated', zhLabel: '已派发', color: '#5b9690', group: 'inactive', icon: 'delegated', meaning: '交给子代理或别的 Agent 在跑' },
  PAUSED: { label: 'Paused', zhLabel: '暂停', color: '#b39a3e', group: 'inactive', icon: 'paused', meaning: '停在半路（被打断），之后再接着做' },
  WAITING: { label: 'Waiting', zhLabel: '等待中', color: '#7b9bba', group: 'waiting', icon: 'waiting', meaning: '在等用户或外部的东西', isForMe: true },
  SUSPENDED: { label: 'Suspended', zhLabel: '搁置', color: '#a17f66', group: 'waiting', icon: 'suspended', meaning: '先搁置，暂时不做' },
  DONE: { label: 'Done', zhLabel: '已完成', color: '#629c7f', group: 'completed', icon: 'done', meaning: '做完了' },
  YES: { label: 'Yes', zhLabel: '同意', color: '#5f9e6e', group: 'completed', icon: 'yes', meaning: '用户回答了「是」，同意', isVerdict: true },
  NO: { label: 'No', zhLabel: '不同意', color: '#a4706b', group: 'completed', icon: 'no', meaning: '用户回答了「否」，不同意', isVerdict: true },
  SKIP: { label: 'Skip', zhLabel: '跳过', color: '#8a8f98', group: 'completed', icon: 'skip', meaning: '用户跳过了这件事，不用做也不用再提', isVerdict: true },
  FAILED: { label: 'Failed', zhLabel: '失败', color: '#93606b', group: 'completed', icon: 'failed', meaning: '做了但没成功' },
  CANCELLED: { label: 'Cancelled', zhLabel: '已取消', color: '#a4a8ac', group: 'completed', icon: 'cancelled', meaning: '放弃了，不做了' }
};

export const STATUSES = Object.keys(STATUS_INFO);
export const MODEL_STATUSES = STATUSES.filter((st) => !STATUS_INFO[st].isVerdict);

const STATUS_ALIASES = {
  CANCELED: 'CANCELLED',
  TODO4AI: 'TODOFORAI',
  TODO2AI: 'TODOFORAI',
  TODOTOAI: 'TODOFORAI',
  NOW: 'DOING',
  INPROGRESS: 'DOING',
  RUNNING: 'DOING',
  WORKING: 'DOING',
  LATER: 'TODO',
  WAIT: 'WAITING',
  REVIEW: 'TOREVIEW',
  NEEDREVIEW: 'TOREVIEW',
  ERROR: 'ERRORED',
  KILLED: 'CANCELLED'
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
  if (
    key === 'DONE' ||
    key === 'YES' ||
    key === 'NO' ||
    key === 'SKIP' ||
    key === 'FAILED' ||
    key === 'CANCELLED'
  ) {
    return 'TODO';
  }
  return 'DOING';
}

const NEED_OK_RE =
  /(?:确认|批准|同意|允许|是否|要不要|选哪个|哪种|可以吗|行吗|approve|confirm|proceed|which|prefer|option)/i;

const ROLLUP_PRIORITY = [
  'DOING',
  'ERRORED',
  'HITLIMIT',
  'NEEDOK',
  'WAITING',
  'REWORK',
  'TOREVIEW',
  'UNCLEAR',
  'DELEGATED'
];

const ROLLUP_OPEN_FALLBACKS = new Set(['PAUSED', 'QUEUED', 'TODO', 'TODOFORAI', 'SUSPENDED']);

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
  if (list.includes('FAILED') && !list.includes('DONE')) return 'FAILED';
  return 'DONE';
}

export const BRANCH_STATUS_MAP = {
  running: 'DOING',
  working: 'DOING',
  waiting: 'WAITING',
  needok: 'NEEDOK',
  hitlimit: 'HITLIMIT',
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

export function inferNodeStatus(node, opts = {}) {
  if (!node || typeof node !== 'object') return 'TODO';

  const manual = node.isStatusManual ? normalizeStatus(node.status) : null;
  if (manual) return manual;

  if (node.kind === 'subagent' || node.kind === 'swarm') {
    const bmStatus = String((node.branchMeta && node.branchMeta.status) || '').trim().toLowerCase();
    if (bmStatus && BRANCH_STATUS_MAP[bmStatus]) return BRANCH_STATUS_MAP[bmStatus];
    return normalizeStatus(node.status) || 'DELEGATED';
  }

  if (node.isTopicGroup) {
    const rolled = rollUpChildStatuses(opts.childStatuses);
    if (rolled) return rolled;
    return normalizeStatus(node.status, 'TODO');
  }

  if (node.isStale) return 'TOREVIEW';

  const explicit = normalizeStatus(node.status);
  if (explicit) return explicit;

  if (opts.hasRunningBranch) return 'DELEGATED';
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

  if (
    (opts.refined || opts.isLatest) &&
    Array.isArray(node.openItems) &&
    node.openItems.length > 0
  ) {
    return node.openItems.some((item) => NEED_OK_RE.test(String(item || '')))
      ? 'NEEDOK'
      : 'WAITING';
  }

  if (node.verifiedByCommand) return 'DONE';

  if (opts.isLatest && Array.isArray(node.touchedFiles) && node.touchedFiles.length > 0) {
    return 'TOREVIEW';
  }

  if (node.conclusion || node.replyPreview) return 'DONE';

  return 'TODO';
}

/**
 * Returns shallow-copied nodes with resolved `status` computed bottom-up (no mutation of inputs).
 */
export function attachResolvedStatuses(nodes = [], { refined = false } = {}) {
  const list = Array.isArray(nodes) ? nodes : [];
  if (list.length === 0) return [];

  const copies = list.map((n) => (n ? { ...n } : n));
  const byId = new Map();
  const childrenMap = new Map();
  let lastRealTurnId = null;

  for (const n of copies) {
    if (!n) continue;
    byId.set(n.id, n);
    if (n.parentId) {
      if (!childrenMap.has(n.parentId)) childrenMap.set(n.parentId, []);
      childrenMap.get(n.parentId).push(n);
    }
    if (!n.isTopicGroup && n.kind !== 'subagent' && n.kind !== 'swarm') {
      lastRealTurnId = n.id;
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
