window.__OUTLINE_ICONS__ = (function () {
const CHEVRON_DOWN = '<svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M2.2 3.6L5 6.4L7.8 3.6" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const CHEVRON_RIGHT = '<svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M3.6 2.2L6.4 5L3.6 7.8" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const OPEN_RING_SVG = '<svg class="open-dot-svg" width="9" height="9" viewBox="0 0 10 10" fill="none"><circle cx="5" cy="5" r="3.5" stroke="currentColor" stroke-width="1.35"/></svg>';
  const ICON_REFRESH = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M13.2 8a5.2 5.2 0 1 1-1.4-3.55" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M13.4 2.7v2.4H11" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_DENSITY_1 = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M5.4 2h3.2" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/><rect x="5.6" y="2.2" width="2.8" height="5.4" rx="0.8" stroke="currentColor" stroke-width="1.3"/><path d="M7 7.6v1.3" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M8.4 5.2h1.2a4.3 4.3 0 0 1 0 8.6" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M3.4 11.2h6.2" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M2.5 13.8h10.8" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/></svg>';
  const ICON_DENSITY_2 = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M5.4 2h3.2" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/><rect x="5.6" y="2.2" width="2.8" height="5.4" rx="0.8" stroke="currentColor" stroke-width="1.3"/><path d="M7 7.6v1.3" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M8.4 5.2h1.2a4.3 4.3 0 0 1 0 8.6" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M3.4 11.2h6.2" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M2.5 13.8h10.8" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/><circle cx="7" cy="10.1" r="0.85" fill="currentColor"/></svg>';
  const ICON_DENSITY_3 = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M5.4 2h3.2" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/><rect x="5.6" y="2.2" width="2.8" height="5.4" rx="0.8" stroke="currentColor" stroke-width="1.3"/><path d="M7 7.6v1.3" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M8.4 5.2h1.2a4.3 4.3 0 0 1 0 8.6" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M3.4 11.2h6.2" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M2.5 13.8h10.8" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/><circle cx="7" cy="10.1" r="0.85" fill="currentColor"/><path d="M5.1 9.9l.9-.55M8.9 9.9l-.9-.55" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"/></svg>';
  const ICON_REFINE = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M2.5 3.5h5.2M4.5 3.5v8.2h6.8M4.5 7.7h5.6" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/><path d="M12.3 1.8l.55 1.5 1.5.55-1.5.55-.55 1.5-.55-1.5-1.5-.55 1.5-.55.55-1.5z" fill="currentColor"/></svg>';
  const ICON_MD = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M2.2 11.4V4.6l2.8 3.2 2.8-3.2v6.8M11.6 4.6v6.5M9.6 9.2l2 2 2-2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_FOLD_ALL = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M4.5 4.2L8 7.5l3.5-3.3M4.5 11.8L8 8.5l3.5 3.3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_UNFOLD_ALL = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M4.5 6.8L8 3.5l3.5 3.3M4.5 9.2L8 12.5l3.5-3.3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_TOPIC = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none"><rect x="2.5" y="2.8" width="4.4" height="4.4" rx="1" stroke="currentColor" stroke-width="1.4"/><path d="M4.7 7.2v4.6h3.2M9.5 5h4M9.5 11.8h4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_DECIDED = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="5.6" stroke="currentColor" stroke-width="1.4"/><path d="M5.4 8.2l1.8 1.8 3.5-3.8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_OPEN = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="5.6" stroke="currentColor" stroke-width="1.35"/><path d="M6.4 6.3a1.7 1.7 0 0 1 3.2.7c0 1-1.6 1.2-1.6 2.2" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/><circle cx="8" cy="11.3" r="0.7" fill="currentColor"/></svg>';
  const ICON_STALE = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none"><path d="M8 2.3L14 13H2L8 2.3z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M8 6.3v3.3M8 11.2v.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  const ICON_LENS_ALL = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none"><circle cx="3.3" cy="4.2" r="1" fill="currentColor"/><path d="M6 4.2h7.5" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"/><circle cx="3.3" cy="8" r="1" fill="currentColor"/><path d="M6 8h7.5" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"/><circle cx="3.3" cy="11.8" r="1" fill="currentColor"/><path d="M6 11.8h7.5" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"/></svg>';
  const ICON_SWARM = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="4" r="2" stroke="currentColor" stroke-width="1.4"/><circle cx="3.8" cy="11.8" r="2" stroke="currentColor" stroke-width="1.4"/><circle cx="12.2" cy="11.8" r="2" stroke="currentColor" stroke-width="1.4"/><path d="M6.9 5.7L4.9 10.1M9.1 5.7l2 4.4M5.8 11.8h4.4" stroke="currentColor" stroke-width="1.2"/></svg>';
  const ICON_SUBAGENT = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none"><circle cx="4.5" cy="3.8" r="1.8" stroke="currentColor" stroke-width="1.4"/><circle cx="4.5" cy="12.2" r="1.8" stroke="currentColor" stroke-width="1.4"/><circle cx="11.8" cy="8" r="1.8" stroke="currentColor" stroke-width="1.4"/><path d="M4.5 5.6v4.8M6.3 12.2c2.8 0 3.2-1.8 4-2.7" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>';
  const ICON_EXTERNAL = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none"><path d="M6.5 3.5H4a1 1 0 0 0-1 1v7.5a1 1 0 0 0 1 1h7.5a1 1 0 0 0 1-1V9.5M9.5 3.5h3v3M12.3 3.7L7.2 8.8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_PIN = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none"><path d="M9.8 2.8l3.4 3.4-1.5 1.5-2.1-.6-2.4 2.4.6 2.1-1.2 1.2-2.2-2.2-2.2 2.2M5.4 10.6L3.2 8.4l1.2-1.2 2.1.6 2.4-2.4-.6-2.1 1.5-1.5" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_QUOTE = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none"><path d="M3.2 8.2c0-2.4 1.2-4 3.2-4.6M3.2 8.2h2.9v3.6H3.2V8.2zm6.4 0c0-2.4 1.2-4 3.2-4.6M9.6 8.2h2.9v3.6H9.6V8.2z" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_FOLD_ONE = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none"><path d="M4.2 10L8 6.2 11.8 10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_UNFOLD_ONE = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none"><path d="M4.2 6.2L8 10l3.8-3.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_CHECK = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none"><path d="M3.5 8.5l3 3 6-6.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_WAIT_DOT = '<svg width="10" height="10" viewBox="0 0 12 12" fill="none"><path d="M4.3 3.2v5.6M7.7 3.2v5.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  const ICON_FILE = '<svg width="10" height="10" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M9.5 2.2H4.2a1 1 0 0 0-1 1v9.6a1 1 0 0 0 1 1h7.6a1 1 0 0 0 1-1V5.5L9.5 2.2z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/><path d="M9.5 2.2V5.5h3.3" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/></svg>';
  const ICON_ZIPPER = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="5.2" y="1.5" width="5.6" height="4.2" rx="1.1" stroke="currentColor" stroke-width="1.3"/><path d="M8 5.7v8.8" stroke="currentColor" stroke-width="1" stroke-opacity="0.45"/><path d="M5.2 7.5h2.8M8 9.2h2.8M5.2 10.9h2.8M8 12.6h2.8" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/></svg>';
  const ICON_PLAN = '<svg width="10" height="10" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 1.8L13.5 8 8 14.2 2.5 8 8 1.8z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/></svg>';
  const ZIPPER_RULER_SVG = '<svg class="zipper-svg" width="14" height="46" viewBox="0 0 14 46" fill="none" aria-hidden="true"><rect x="4" y="1.5" width="6" height="5.5" rx="1.4" fill="var(--bg)" stroke="currentColor" stroke-width="1.25"/><rect x="5.2" y="7" width="3.6" height="5.2" rx="1.2" fill="var(--bg)" stroke="currentColor" stroke-width="1.15"/><circle cx="7" cy="10.2" r="0.7" fill="currentColor"/><line x1="7" y1="13" x2="7" y2="45" stroke="currentColor" stroke-width="0.9" stroke-opacity="0.28"/><rect x="3.5" y="14.5" width="3.5" height="1.7" rx="0.55" fill="currentColor"/><rect x="7" y="17" width="3.5" height="1.7" rx="0.55" fill="currentColor"/><rect x="3.5" y="19.5" width="3.5" height="1.7" rx="0.55" fill="currentColor"/><rect x="7" y="22" width="3.5" height="1.7" rx="0.55" fill="currentColor"/><rect x="3.5" y="24.5" width="3.5" height="1.7" rx="0.55" fill="currentColor"/><rect x="7" y="27" width="3.5" height="1.7" rx="0.55" fill="currentColor"/><rect x="3.5" y="29.5" width="3.5" height="1.7" rx="0.55" fill="currentColor"/><rect x="7" y="32" width="3.5" height="1.7" rx="0.55" fill="currentColor"/><rect x="3.5" y="34.5" width="3.5" height="1.7" rx="0.55" fill="currentColor"/><rect x="7" y="37" width="3.5" height="1.7" rx="0.55" fill="currentColor"/><rect x="3.5" y="39.5" width="3.5" height="1.7" rx="0.55" fill="currentColor"/><rect x="7" y="42" width="3.5" height="1.7" rx="0.55" fill="currentColor"/></svg>';

  const FIRE_MS = 2500;
  const STATUS_META = {
    TODO: { label: 'Todo', zhLabel: '待办', color: '#5c86b4', group: 'inactive', icon: 'todo' },
    TODOFORAI: { label: 'Todo4AI', zhLabel: '留给 AI', color: '#5c86b4', group: 'inactive', icon: 'bot' },
    DOING: { label: 'Doing', zhLabel: '进行中', color: '#c8635f', group: 'active', icon: 'doing' },
    TOREVIEW: { label: 'ToReview', zhLabel: '待验收', color: '#b39a3e', group: 'inactive', icon: 'review', isForMe: true },
    REWORK: { label: 'Rework', zhLabel: '要改', color: '#c27c4e', group: 'inactive', icon: 'rework', isVerdict: true },
    UNCLEAR: { label: 'Unclear?', zhLabel: '没看懂', color: '#7d8fb3', group: 'inactive', icon: 'unclear', isVerdict: true },
    NEEDOK: { label: 'NeedOK?', zhLabel: '等批准', color: '#bf7a45', group: 'inactive', icon: 'needok', isForMe: true },
    ERRORED: { label: 'Errored', zhLabel: '出错', color: '#93606b', group: 'inactive', icon: 'errored', isForMe: true },
    HITLIMIT: { label: 'Hit Limit!', zhLabel: '限额', color: '#8a5a8c', group: 'inactive', icon: 'hitlimit' },
    QUEUED: { label: 'Queued', zhLabel: '排队中', color: '#6f86a8', group: 'inactive', icon: 'queued' },
    DELEGATED: { label: 'Delegated', zhLabel: '已派发', color: '#5b9690', group: 'inactive', icon: 'delegated' },
    PAUSED: { label: 'Paused', zhLabel: '暂停', color: '#b39a3e', group: 'inactive', icon: 'paused' },
    WAITING: { label: 'Waiting', zhLabel: '等待中', color: '#7b9bba', group: 'waiting', icon: 'waiting', isForMe: true },
    SUSPENDED: { label: 'Suspended', zhLabel: '搁置', color: '#a17f66', group: 'waiting', icon: 'suspended' },
    DONE: { label: 'Done', zhLabel: '已完成', color: '#629c7f', group: 'completed', icon: 'done' },
    YES: { label: 'Yes', zhLabel: '同意', color: '#5f9e6e', group: 'completed', icon: 'yes', isVerdict: true },
    NO: { label: 'No', zhLabel: '不同意', color: '#a4706b', group: 'completed', icon: 'no', isVerdict: true },
    SKIP: { label: 'Skip', zhLabel: '跳过', color: '#8a8f98', group: 'completed', icon: 'skip', isVerdict: true },
    FAILED: { label: 'Failed', zhLabel: '失败', color: '#93606b', group: 'completed', icon: 'failed' },
    CANCELLED: { label: 'Cancelled', zhLabel: '已取消', color: '#a4a8ac', group: 'completed', icon: 'cancelled' }
  };

  const STATUS_GROUPS = [
    ['TODO', 'TODOFORAI', 'DOING', 'QUEUED', 'DELEGATED', 'PAUSED'],
    ['TOREVIEW', 'NEEDOK', 'WAITING', 'REWORK', 'UNCLEAR', 'ERRORED', 'HITLIMIT', 'SUSPENDED'],
    ['DONE', 'YES', 'NO', 'SKIP', 'FAILED', 'CANCELLED']
  ];

  const STATUS_GROUP_META = [
    { zh: '执行中', en: 'Active', keys: STATUS_GROUPS[0] },
    { zh: '待我处理', en: 'Needs attention', keys: STATUS_GROUPS[1] },
    { zh: '已了结', en: 'Completed', keys: STATUS_GROUPS[2] }
  ];

  const P = (d, cls) => `<path${cls ? ` class="${cls}"` : ''} d="${d}"${cls && cls.includes('draw') ? ' pathLength="1"' : ''}/>`;
  const STATUS_SVG_BODIES = {
    todo: [
      'M10.1 2.182a10 10 0 0 1 3.8 0',
      'M17.609 3.721a10 10 0 0 1 2.69 2.7',
      'M21.818 10.1a10 10 0 0 1 0 3.8',
      'M20.279 17.609a10 10 0 0 1-2.7 2.69',
      'M13.9 21.818a10 10 0 0 1-3.8 0',
      'M6.391 20.279a10 10 0 0 1-2.69-2.7',
      'M2.182 13.9a10 10 0 0 1 0-3.8',
      'M3.721 6.391a10 10 0 0 1 2.7-2.69'
    ].map((d, i) => `<path class="seg" style="--i:${i}" d="${d}"/>`).join(''),
    bot: P('M12 8V4H8') + '<rect x="4" y="8" width="16" height="12" rx="2"/>' + P('M2 14h2') + P('M20 14h2') + '<g class="eyes"><line x1="15" x2="15" y1="13" y2="15"/><line x1="9" x2="9" y1="13" y2="15"/></g>',
    doing: '<g class="spin">' + P('M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8') + P('M21 3v5h-5') + '</g>',
    done: '<circle cx="12" cy="12" r="10"/>' + P('m9 12 2 2 4-4', 'draw'),
    paused: '<rect class="l" x="6" y="4" width="4" height="16" rx="1"/><rect class="r" x="14" y="4" width="4" height="16" rx="1"/>',
    waiting: '<g class="flip">' + P('M5 22h14') + P('M5 2h14') + P('M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22') + P('M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2') + '</g>',
    suspended: '<g class="wob">' + [
      'm10 20-1.25-2.5L6 18', 'M10 4 8.75 6.5 6 6', 'm14 20 1.25-2.5L18 18', 'm14 4 1.25 2.5L18 6',
      'm17 21-3-6h-4', 'm17 3-3 6 1.5 3', 'M2 12h6.5L10 9', 'm20 10-1.5 2 1.5 2',
      'M22 12h-6.5L14 15', 'm4 10 1.5 2L4 14', 'm7 21 3-6-1.5-3', 'm7 3 3 6h4'
    ].map((d) => P(d)).join('') + '</g>',
    cancelled: '<circle class="draw" pathLength="1" cx="12" cy="12" r="10"/>' + P('m4.9 4.9 14.2 14.2', 'draw slash'),
    failed: P('M18 6 6 18', 'draw') + P('m6 6 12 12', 'draw late'),
    review: P('M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0', 'lid') + '<circle class="pupil" cx="12" cy="12" r="3"/>',
    needok: '<g class="wave">' + P('M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2') + P('M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2') + P('M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8') + P('M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15') + '</g>',
    errored: '<g class="shake">' + P('M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z') + '<line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></g>',
    hitlimit: P('m12 14 4-4', 'needle') + P('M3.34 19a10 10 0 1 1 17.32 0'),
    delegated: '<g class="fly">' + P('M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z') + P('m21.854 2.147-10.94 10.939') + '</g>',
    rework: P('M13 21h8') + P('m15 5 4 4') + P('M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z', 'draw'),
    unclear: P('M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719') + P('M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3', 'draw') + P('M12 17h.01'),
    yes: P('M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z') + P('M7 10v12'),
    no: P('M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z') + P('M17 14V2'),
    skip: P('M21 4v16') + P('M6.029 4.285A2 2 0 0 0 3 6v12a2 2 0 0 0 3.029 1.715l9.997-5.998a2 2 0 0 0 .003-3.432z'),
    queued: '<g class="ring">' + P('M18 20.5L19.5 22') + P('M6 20.5L4.5 22') + P('M21 13C21 17.968 16.968 22 12 22C7.032 22 3 17.968 3 13C3 8.032 7.032 4 12 4C16.968 4 21 8.032 21 13Z') + P('M15.339 15.862L12.549 14.197C12.063 13.909 11.667 13.216 11.667 12.649V8.95898') + '</g><g class="bells">' + P('M18 2L21.747 5.31064') + P('M6 2L2.25304 5.31064') + '</g>'
  };

  function getStatusMeta(status) {
    return STATUS_META[status] || STATUS_META.TODO;
  }

  function isOpenStatus(status) {
    return getStatusMeta(status).group !== 'completed';
  }

  function isForMeStatus(status) {
    return getStatusMeta(status).isForMe === true;
  }

  function nextStatus(status) {
    const key = STATUS_META[status] ? status : 'DONE';
    if (key === 'TODO') return 'DOING';
    if (key === 'DOING' || key === 'TOREVIEW') return 'DONE';
    if (key === 'DONE' || key === 'YES' || key === 'NO' || key === 'SKIP' || key === 'FAILED' || key === 'CANCELLED') {
      return 'TODO';
    }
    return 'DOING';
  }

  function renderStatusSvg(status, isFire = false, size = 14) {
    const info = getStatusMeta(status);
    const body = STATUS_SVG_BODIES[info.icon] || STATUS_SVG_BODIES.todo;
    return `<svg class="ol-st-svg ${info.icon}${isFire ? ' fire' : ''}" width="${size}" height="${size}" viewBox="-1 -1 26 26" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  return {
    CHEVRON_DOWN,
    CHEVRON_RIGHT,
    OPEN_RING_SVG,
    ICON_REFRESH,
    ICON_DENSITY_1,
    ICON_DENSITY_2,
    ICON_DENSITY_3,
    ICON_REFINE,
    ICON_MD,
    ICON_FOLD_ALL,
    ICON_UNFOLD_ALL,
    ICON_TOPIC,
    ICON_DECIDED,
    ICON_OPEN,
    ICON_STALE,
    ICON_LENS_ALL,
    ICON_SWARM,
    ICON_SUBAGENT,
    ICON_EXTERNAL,
    ICON_PIN,
    ICON_QUOTE,
    ICON_FOLD_ONE,
    ICON_UNFOLD_ONE,
    ICON_CHECK,
    ICON_WAIT_DOT,
    ICON_FILE,
    ICON_ZIPPER,
    ICON_PLAN,
    ZIPPER_RULER_SVG,
    FIRE_MS,
    STATUS_META,
    STATUS_GROUPS,
    STATUS_GROUP_META,
    getStatusMeta,
    isOpenStatus,
    isForMeStatus,
    nextStatus,
    renderStatusSvg
  };
})();
