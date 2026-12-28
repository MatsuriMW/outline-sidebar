window.__OUTLINE_ICONS__ = (function () {
const CHEVRON_DOWN = '<svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M2.2 3.6L5 6.4L7.8 3.6" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const CHEVRON_RIGHT = '<svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M3.6 2.2L6.4 5L3.6 7.8" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_CHEVRON_LEFT = '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M7.6 2.6L4.2 6L7.6 9.4" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_CHEVRON_UP = '<svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true"><path d="M2.2 6.4L5 3.6L7.8 6.4" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_OVERVIEW_EXPAND = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M9.6 2.8h3.6v3.6M13.2 2.8L9.2 6.8M6.4 13.2H2.8V9.6M2.8 13.2l4-4" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const OPEN_RING_SVG = '<svg class="open-dot-svg" width="9" height="9" viewBox="0 0 10 10" fill="none"><circle cx="5" cy="5" r="3.5" stroke="currentColor" stroke-width="1.35"/></svg>';
  const ICON_REFRESH = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M13.2 8a5.2 5.2 0 1 1-1.4-3.55" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M13.4 2.7v2.4H11" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_UPDATE = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="5.6" stroke="currentColor" stroke-width="1.35"/><path d="M8 10.6V5.5M5.7 7.6L8 5.3l2.3 2.3" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/></svg>';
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
  const ICON_QA = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none"><path d="M2.6 3.5A1.5 1.5 0 0 1 4.1 2h7.8a1.5 1.5 0 0 1 1.5 1.5v5.8a1.5 1.5 0 0 1-1.5 1.5H6.8L3.7 13.4v-2.6H4.1a1.5 1.5 0 0 1-1.5-1.5V3.5Z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/><path d="M6.7 5.2a1.35 1.35 0 0 1 2.6.5c0 .75-1.3.95-1.3 1.7" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><circle cx="8" cy="8.9" r="0.65" fill="currentColor"/></svg>';
  const ICON_STALE = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none"><path d="M8 2.3L14 13H2L8 2.3z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M8 6.3v3.3M8 11.2v.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  const ICON_LENS_ALL = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none"><circle cx="3.3" cy="4.2" r="1" fill="currentColor"/><path d="M6 4.2h7.5" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"/><circle cx="3.3" cy="8" r="1" fill="currentColor"/><path d="M6 8h7.5" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"/><circle cx="3.3" cy="11.8" r="1" fill="currentColor"/><path d="M6 11.8h7.5" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"/></svg>';
  const ICON_SWARM = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="4" r="2" stroke="currentColor" stroke-width="1.4"/><circle cx="3.8" cy="11.8" r="2" stroke="currentColor" stroke-width="1.4"/><circle cx="12.2" cy="11.8" r="2" stroke="currentColor" stroke-width="1.4"/><path d="M6.9 5.7L4.9 10.1M9.1 5.7l2 4.4M5.8 11.8h4.4" stroke="currentColor" stroke-width="1.2"/></svg>';
  const ICON_SUBAGENT = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none"><circle cx="4.5" cy="3.8" r="1.8" stroke="currentColor" stroke-width="1.4"/><circle cx="4.5" cy="12.2" r="1.8" stroke="currentColor" stroke-width="1.4"/><circle cx="11.8" cy="8" r="1.8" stroke="currentColor" stroke-width="1.4"/><path d="M4.5 5.6v4.8M6.3 12.2c2.8 0 3.2-1.8 4-2.7" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>';
  const ICON_EXTERNAL = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none"><path d="M6.5 3.5H4a1 1 0 0 0-1 1v7.5a1 1 0 0 0 1 1h7.5a1 1 0 0 0 1-1V9.5M9.5 3.5h3v3M12.3 3.7L7.2 8.8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_DRILL_BOARD = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="2" y="2.5" width="12" height="11" rx="2" stroke="currentColor" stroke-width="1.35"/><rect x="4.2" y="4.8" width="3" height="3.2" rx="0.6" fill="currentColor"/><rect x="8.8" y="4.8" width="3" height="6.4" rx="0.6" stroke="currentColor" stroke-width="1.2"/><rect x="4.2" y="9.4" width="3" height="1.8" rx="0.5" fill="currentColor"/></svg>';
  const ICON_PIN = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M9.3 2.5L13.5 6.7" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"/><path d="M10.1 3.3L6.4 7Q4.6 6.2 3.4 6.8L9.2 12.6Q9.8 11.4 9 9.6L12.7 5.9" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/><path d="M6.3 9.7L2.5 13.5" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"/></svg>';
  const ICON_PIN_FILLED = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M9.3 2.5L13.5 6.7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M10.1 3.3L6.4 7Q4.6 6.2 3.4 6.8L9.2 12.6Q9.8 11.4 9 9.6L12.7 5.9Z" fill="currentColor" stroke="currentColor" stroke-width="1" stroke-linejoin="round"/><path d="M6.3 9.7L2.5 13.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  const ICON_QUOTE = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none"><path d="M3.2 8.2c0-2.4 1.2-4 3.2-4.6M3.2 8.2h2.9v3.6H3.2V8.2zm6.4 0c0-2.4 1.2-4 3.2-4.6M9.6 8.2h2.9v3.6H9.6V8.2z" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_FOLD_ONE = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none"><path d="M4.2 10L8 6.2 11.8 10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_UNFOLD_ONE = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none"><path d="M4.2 6.2L8 10l3.8-3.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_CHECK = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none"><path d="M3.5 8.5l3 3 6-6.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_WAIT_DOT = '<svg width="10" height="10" viewBox="0 0 12 12" fill="none"><path d="M4.3 3.2v5.6M7.7 3.2v5.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  const ICON_FILE = '<svg width="10" height="10" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M9.5 2.2H4.2a1 1 0 0 0-1 1v9.6a1 1 0 0 0 1 1h7.6a1 1 0 0 0 1-1V5.5L9.5 2.2z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/><path d="M9.5 2.2V5.5h3.3" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/></svg>';
  const ICON_ZIPPER = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="5.2" y="1.5" width="5.6" height="4.2" rx="1.1" stroke="currentColor" stroke-width="1.3"/><path d="M8 5.7v8.8" stroke="currentColor" stroke-width="1" stroke-opacity="0.45"/><path d="M5.2 7.5h2.8M8 9.2h2.8M5.2 10.9h2.8M8 12.6h2.8" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/></svg>';
  const ICON_PLAN = '<svg width="10" height="10" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 1.8L13.5 8 8 14.2 2.5 8 8 1.8z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/></svg>';
  const ICON_FIT_VIEW = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2.5 6V3.5a1 1 0 0 1 1-1H6M10 2.5h2.5a1 1 0 0 1 1 1V6M13.5 10v2.5a1 1 0 0 1-1 1H10M6 13.5H3.5a1 1 0 0 1-1-1V10" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/><rect x="5.6" y="5.6" width="4.8" height="4.8" rx="1" stroke="currentColor" stroke-width="1.2"/></svg>';
  const ICON_ORIENT_VERTICAL = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="4.5" y="2" width="7" height="4" rx="1" stroke="currentColor" stroke-width="1.3"/><rect x="4.5" y="10" width="7" height="4" rx="1" stroke="currentColor" stroke-width="1.3"/><path d="M8 6v4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>';
  const ICON_ORIENT_HORIZONTAL = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="2" y="4.5" width="4.5" height="7" rx="1" stroke="currentColor" stroke-width="1.3"/><rect x="9.5" y="4.5" width="4.5" height="7" rx="1" stroke="currentColor" stroke-width="1.3"/><path d="M6.5 8h3" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>';
  const ICON_MERMAID = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="3.5" cy="4" r="1.5" stroke="currentColor" stroke-width="1.3"/><circle cx="12.5" cy="4" r="1.5" stroke="currentColor" stroke-width="1.3"/><circle cx="8" cy="12" r="1.5" stroke="currentColor" stroke-width="1.3"/><path d="M4.8 5.2L7 10.6M11.2 5.2L9 10.6" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>';
  const ICON_COPY = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="5.5" y="5.5" width="7.5" height="7.5" rx="1.4" stroke="currentColor" stroke-width="1.35"/><path d="M3.8 10.2H3.4A1.4 1.4 0 0 1 2 8.8V3.4A1.4 1.4 0 0 1 3.4 2h5.4a1.4 1.4 0 0 1 1.4 1.4v.4" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/></svg>';
  const ICON_MINUS = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 8h9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  const ICON_PLUS = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 3.5v9M3.5 8h9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  const ICON_TARGET = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="4.5" stroke="currentColor" stroke-width="1.35"/><circle cx="8" cy="8" r="1.3" fill="currentColor"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/></svg>';
  const ICON_EDIT = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M11.1 2.7l2.2 2.2L5.6 12.6l-3 .7.7-3 7.8-7.6z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/><path d="M9.7 4.1l2.2 2.2" stroke="currentColor" stroke-width="1.3"/></svg>';
  const ICON_EXPORT = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 9.8V2.8M5.4 5.3L8 2.7l2.6 2.6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M2.8 9.6v2.6a1.1 1.1 0 0 0 1.1 1.1h8.2a1.1 1.1 0 0 0 1.1-1.1V9.6" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/></svg>';
  const ICON_SOUND_ON = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2.8 6.2h2.4L8.5 3.4v9.2L5.2 9.8H2.8V6.2z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/><path d="M10.8 5.6a3.4 3.4 0 0 1 0 4.8M12.6 3.9a5.8 5.8 0 0 1 0 8.2" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/></svg>';
  const ICON_SOUND_OFF = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2.8 6.2h2.4L8.5 3.4v9.2L5.2 9.8H2.8V6.2z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/><path d="M10.7 6l3.4 4M14.1 6l-3.4 4" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/></svg>';
  const ZIPPER_RULER_SVG = '<svg class="zipper-svg" width="14" height="46" viewBox="0 0 14 46" fill="none" aria-hidden="true"><rect x="4" y="1.5" width="6" height="5.5" rx="1.4" fill="var(--bg)" stroke="currentColor" stroke-width="1.25"/><rect x="5.2" y="7" width="3.6" height="5.2" rx="1.2" fill="var(--bg)" stroke="currentColor" stroke-width="1.15"/><circle cx="7" cy="10.2" r="0.7" fill="currentColor"/><line x1="7" y1="13" x2="7" y2="45" stroke="currentColor" stroke-width="0.9" stroke-opacity="0.28"/><rect x="3.5" y="14.5" width="3.5" height="1.7" rx="0.55" fill="currentColor"/><rect x="7" y="17" width="3.5" height="1.7" rx="0.55" fill="currentColor"/><rect x="3.5" y="19.5" width="3.5" height="1.7" rx="0.55" fill="currentColor"/><rect x="7" y="22" width="3.5" height="1.7" rx="0.55" fill="currentColor"/><rect x="3.5" y="24.5" width="3.5" height="1.7" rx="0.55" fill="currentColor"/><rect x="7" y="27" width="3.5" height="1.7" rx="0.55" fill="currentColor"/><rect x="3.5" y="29.5" width="3.5" height="1.7" rx="0.55" fill="currentColor"/><rect x="7" y="32" width="3.5" height="1.7" rx="0.55" fill="currentColor"/><rect x="3.5" y="34.5" width="3.5" height="1.7" rx="0.55" fill="currentColor"/><rect x="7" y="37" width="3.5" height="1.7" rx="0.55" fill="currentColor"/><rect x="3.5" y="39.5" width="3.5" height="1.7" rx="0.55" fill="currentColor"/><rect x="7" y="42" width="3.5" height="1.7" rx="0.55" fill="currentColor"/></svg>';

  const I18N_CORE = window.__OUTLINE_I18N__ || null;
  const ST_ZH = (I18N_CORE && I18N_CORE.STATUS_LABELS && I18N_CORE.STATUS_LABELS.zh) || {};
  const ST_EN = (I18N_CORE && I18N_CORE.STATUS_LABELS && I18N_CORE.STATUS_LABELS.en) || {};
  const SG_ZH = (I18N_CORE && I18N_CORE.STATUS_GROUP_LABELS && I18N_CORE.STATUS_GROUP_LABELS.zh) || {};
  const SG_EN = (I18N_CORE && I18N_CORE.STATUS_GROUP_LABELS && I18N_CORE.STATUS_GROUP_LABELS.en) || {};
  const FIRE_MS = 2500;
  const STATUS_META = {
    TODO: { label: ST_EN.TODO || 'Todo', zhLabel: ST_ZH.TODO || '待办', color: '#5c86b4', group: 'inactive', icon: 'todo' },
    DOING: { label: ST_EN.DOING || 'Doing', zhLabel: ST_ZH.DOING || '进行中', color: '#c8635f', group: 'active', icon: 'doing' },
    PAUSED: { label: ST_EN.PAUSED || 'Paused', zhLabel: ST_ZH.PAUSED || '暂停', color: '#b39a3e', group: 'inactive', icon: 'paused' },
    TOREVIEW: { label: ST_EN.TOREVIEW || 'To Review', zhLabel: ST_ZH.TOREVIEW || '待验收', color: '#b39a3e', group: 'inactive', icon: 'review', isForMe: true },
    NEEDOK: { label: ST_EN.NEEDOK || 'Needs OK', zhLabel: ST_ZH.NEEDOK || '等批准', color: '#bf7a45', group: 'inactive', icon: 'needok', isForMe: true },
    ERRORED: { label: ST_EN.ERRORED || 'Errored', zhLabel: ST_ZH.ERRORED || '出错', color: '#93606b', group: 'inactive', icon: 'errored', isForMe: true },
    DONE: { label: ST_EN.DONE || 'Done', zhLabel: ST_ZH.DONE || '已完成', color: '#629c7f', group: 'completed', icon: 'done' },
    CANCELLED: { label: ST_EN.CANCELLED || 'Cancelled', zhLabel: ST_ZH.CANCELLED || '已取消', color: '#a4a8ac', group: 'completed', icon: 'cancelled' }
  };

  const LEGACY_STATUS_ALIASES = {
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

  function normalizeClientStatus(status) {
    if (!status) return '';
    const up = String(status).toUpperCase().replace(/[^A-Z0-9]/g, '');
    return LEGACY_STATUS_ALIASES[up] || up;
  }

  const STATUS_GROUPS = [
    ['TODO', 'DOING', 'PAUSED'],
    ['TOREVIEW', 'NEEDOK', 'ERRORED'],
    ['DONE', 'CANCELLED']
  ];

  const STATUS_GROUP_META = [
    { zh: SG_ZH.active || '执行中', en: SG_EN.active || 'Active', keys: STATUS_GROUPS[0] },
    { zh: SG_ZH.attention || '待我处理', en: SG_EN.attention || 'Needs attention', keys: STATUS_GROUPS[1] },
    { zh: SG_ZH.done || '已了结', en: SG_EN.done || 'Completed', keys: STATUS_GROUPS[2] }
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
    doing: '<g class="spin">' + P('M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8') + P('M21 3v5h-5') + '</g>',
    done: '<circle cx="12" cy="12" r="10"/>' + P('m9 12 2 2 4-4', 'draw'),
    paused: '<rect class="l" x="6" y="4" width="4" height="16" rx="1"/><rect class="r" x="14" y="4" width="4" height="16" rx="1"/>',
    cancelled: '<circle class="draw" pathLength="1" cx="12" cy="12" r="10"/>' + P('m4.9 4.9 14.2 14.2', 'draw slash'),
    review: P('M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0', 'lid') + '<circle class="pupil" cx="12" cy="12" r="3"/>',
    needok: '<g class="wave">' + P('M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2') + P('M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2') + P('M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8') + P('M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15') + '</g>',
    errored: '<g class="shake">' + P('M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z') + '<line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></g>'
  };

  function getStatusMeta(status) {
    const key = normalizeClientStatus(status);
    return STATUS_META[key] || STATUS_META.TODO;
  }

  function isOpenStatus(status) {
    return getStatusMeta(status).group !== 'completed';
  }

  function isForMeStatus(status) {
    return getStatusMeta(status).isForMe === true;
  }

  function nextStatus(status) {
    const norm = normalizeClientStatus(status);
    const key = STATUS_META[norm] ? norm : 'DONE';
    if (key === 'TODO') return 'DOING';
    if (key === 'DOING' || key === 'TOREVIEW') return 'DONE';
    if (key === 'DONE' || key === 'CANCELLED') {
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
    ICON_CHEVRON_LEFT,
    ICON_CHEVRON_UP,
    ICON_OVERVIEW_EXPAND,
    OPEN_RING_SVG,
    ICON_REFRESH,
    ICON_UPDATE,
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
    ICON_QA,
    ICON_STALE,
    ICON_LENS_ALL,
    ICON_SWARM,
    ICON_SUBAGENT,
    ICON_EXTERNAL,
    ICON_DRILL_BOARD,
    ICON_PIN,
    ICON_PIN_FILLED,
    ICON_QUOTE,
    ICON_FOLD_ONE,
    ICON_UNFOLD_ONE,
    ICON_CHECK,
    ICON_WAIT_DOT,
    ICON_FILE,
    ICON_ZIPPER,
    ICON_PLAN,
    ICON_FIT_VIEW,
    ICON_ORIENT_VERTICAL,
    ICON_ORIENT_HORIZONTAL,
    ICON_MERMAID,
    ICON_COPY,
    ICON_MINUS,
    ICON_PLUS,
    ICON_TARGET,
    ICON_EDIT,
    ICON_EXPORT,
    ICON_SOUND_ON,
    ICON_SOUND_OFF,
    ZIPPER_RULER_SVG,
    FIRE_MS,
    STATUS_META,
    STATUS_GROUPS,
    STATUS_GROUP_META,
    normalizeClientStatus,
    getStatusMeta,
    isOpenStatus,
    isForMeStatus,
    nextStatus,
    renderStatusSvg
  };
})();
