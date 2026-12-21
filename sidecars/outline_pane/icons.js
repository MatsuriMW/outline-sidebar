window.__OUTLINE_ICONS__ = (function () {
const CHEVRON_DOWN = '<svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M2.2 3.6L5 6.4L7.8 3.6" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const CHEVRON_RIGHT = '<svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M3.6 2.2L6.4 5L3.6 7.8" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const OPEN_RING_SVG = '<svg class="open-dot-svg" width="9" height="9" viewBox="0 0 10 10" fill="none"><circle cx="5" cy="5" r="3.5" stroke="currentColor" stroke-width="1.35"/></svg>';
  const ICON_REFRESH = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M13.2 8a5.2 5.2 0 1 1-1.4-3.55" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M13.4 2.7v2.4H11" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_DENSITY_1 = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none"><rect x="2.5" y="5" width="11" height="6" rx="1.5" stroke="currentColor" stroke-width="1.35"/><path d="M5 8h6" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/></svg>';
  const ICON_DENSITY_2 = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none"><rect x="2.5" y="3.5" width="11" height="9" rx="1.5" stroke="currentColor" stroke-width="1.35"/><path d="M5 6.5h6M5 9.5h4.2" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/></svg>';
  const ICON_DENSITY_3 = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none"><rect x="2.5" y="2.2" width="11" height="11.6" rx="1.5" stroke="currentColor" stroke-width="1.35"/><path d="M5 5.2h6M5 8h6M5 10.8h4" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/></svg>';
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
    ICON_WAIT_DOT
  };
})();
