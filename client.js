// DeepSeek Harness (dsh) Browser Client Bundle
// Format: CJS factory inside `window.__ModuleLoader__.load({ id, factory })`
// External dependencies restricted strictly to guaranteed DSH platform seeds (`react`).

(function () {
  const PLUGIN_ID = 'dsh-plugin-outline-sidebar';
  const CLIENT_BUILD = '1.7.0';
  const API_PATH = 'api/dsh-outline-sidebar';
  const MAX_SHOWN = 5;

  function apiUrl(subPath) {
    const clean = String(subPath || '');
    if (typeof document !== 'undefined' && typeof document.baseURI === 'string' && document.baseURI) {
      try {
        return new URL(`${API_PATH}${clean}`, document.baseURI).href;
      } catch {}
    }
    return `/${API_PATH}${clean}`;
  }

  function createPluginFactory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useMemo, useCallback, useRef, Component } = React;

    const STYLE_CSS = `
      .dsh-outline-root {
        --dsh-ol-bg: #faf9f6;
        --dsh-ol-elevated: #f1efe9;
        --dsh-ol-hover: #eae8e1;
        --dsh-ol-active: #e5e2d9;
        --dsh-ol-border: #e3e1d8;
        --dsh-ol-border-strong: #cfcdc2;
        --dsh-ol-rule: #c4c1b6;
        --dsh-ol-tree: #dcdad0;
        --dsh-ol-text: #181817;
        --dsh-ol-conc: #2b2a27;
        --dsh-ol-sec: #575650;
        --dsh-ol-muted: #86847c;
        --dsh-ol-faint: #b7b5ac;
        --dsh-ol-ok: #536b56;
        --dsh-ol-warn: #9a6328;
        --dsh-ol-warn-soft: rgba(154, 99, 40, 0.07);
        --dsh-ol-warn-border: rgba(154, 99, 40, 0.26);
        display: flex;
        flex-direction: column;
        height: 100%;
        width: 100%;
        background: var(--dsh-ol-bg);
        color: var(--dsh-ol-text);
        font-family: -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
        font-size: 13px;
        line-height: 1.55;
        font-feature-settings: "tnum" 1;
        overflow: hidden;
        box-sizing: border-box;
      }
      @media (prefers-color-scheme: dark) {
        html:not([data-theme="light"]):not(.light) .dsh-outline-root:not([data-force-theme="light"]) {
          --dsh-ol-bg: #171716;
          --dsh-ol-elevated: #1d1d1b;
          --dsh-ol-hover: #222220;
          --dsh-ol-active: #262623;
          --dsh-ol-border: #272724;
          --dsh-ol-border-strong: #363632;
          --dsh-ol-rule: #474641;
          --dsh-ol-tree: #292926;
          --dsh-ol-text: #e6e5e0;
          --dsh-ol-conc: #cecdc6;
          --dsh-ol-sec: #989790;
          --dsh-ol-muted: #6c6b65;
          --dsh-ol-faint: #464541;
          --dsh-ol-ok: #7e9681;
          --dsh-ol-warn: #c5925b;
          --dsh-ol-warn-soft: rgba(197, 146, 91, 0.08);
          --dsh-ol-warn-border: rgba(197, 146, 91, 0.28);
        }
      }
      html[data-theme="dark"] .dsh-outline-root:not([data-force-theme="light"]),
      html.dark .dsh-outline-root:not([data-force-theme="light"]),
      body[data-ds-dark-theme] .dsh-outline-root:not([data-force-theme="light"]),
      .dsh-outline-root[data-force-theme="dark"] {
        --dsh-ol-bg: #171716;
        --dsh-ol-elevated: #1d1d1b;
        --dsh-ol-hover: #222220;
        --dsh-ol-active: #262623;
        --dsh-ol-border: #272724;
        --dsh-ol-border-strong: #363632;
        --dsh-ol-rule: #474641;
        --dsh-ol-tree: #292926;
        --dsh-ol-text: #e6e5e0;
        --dsh-ol-conc: #cecdc6;
        --dsh-ol-sec: #989790;
        --dsh-ol-muted: #6c6b65;
        --dsh-ol-faint: #464541;
        --dsh-ol-ok: #7e9681;
        --dsh-ol-warn: #c5925b;
        --dsh-ol-warn-soft: rgba(197, 146, 91, 0.08);
        --dsh-ol-warn-border: rgba(197, 146, 91, 0.28);
      }
      .dsh-outline-root * { box-sizing: border-box; }
      .dsh-ol-top { flex-shrink: 0; padding: 12px 15px 10px; border-bottom: 1px solid var(--dsh-ol-border); background: var(--dsh-ol-bg); }
      .dsh-ol-titlebar { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 9px; }
      .dsh-ol-title { font-size: 13px; font-weight: 600; letter-spacing: -0.01em; color: var(--dsh-ol-text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .dsh-ol-actions { display: flex; align-items: center; gap: 2px; flex-shrink: 0; }
      .dsh-ol-ibtn { position: relative; background: transparent; border: none; color: var(--dsh-ol-muted); border-radius: 4px; width: 24px; height: 24px; padding: 0; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; transition: background 0.12s ease, color 0.12s ease; }
      .dsh-ol-ibtn:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-sec); }
      .dsh-ol-ibtn:disabled { opacity: 0.4; pointer-events: none; }
      .dsh-ol-ibtn.busy { opacity: 0.7; pointer-events: none; }
      .dsh-ol-ibtn.busy svg { animation: dsh-ol-spin 0.9s linear infinite; }
      .dsh-ol-ibtn.refining svg { animation: dsh-ol-pulse 1.1s ease-in-out infinite; }
      .dsh-ol-ibtn.accent { color: var(--dsh-ol-text); }
      .dsh-ol-ibtn.accent::after { content: ''; position: absolute; top: 3px; right: 3px; width: 4px; height: 4px; border-radius: 50%; background: var(--dsh-ol-warn); }
      @keyframes dsh-ol-spin { to { transform: rotate(360deg); } }
      @keyframes dsh-ol-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
      .dsh-ol-parentbar { display: flex; align-items: center; justify-content: space-between; gap: 8px; background: var(--dsh-ol-elevated); border: 1px solid var(--dsh-ol-border); border-radius: 5px; padding: 5px 9px; margin-bottom: 8px; font-size: 11px; color: var(--dsh-ol-sec); }
      .dsh-ol-resume { background: var(--dsh-ol-elevated); border: 1px solid var(--dsh-ol-border); border-radius: 5px; padding: 7px 10px; margin-bottom: 10px; display: flex; flex-direction: column; gap: 3px; }
      .dsh-ol-rrow { display: grid; grid-template-columns: 16px minmax(0, 1fr); align-items: center; gap: 7px; font-size: 11.5px; line-height: 1.45; cursor: pointer; border-radius: 3px; padding: 2px 4px; margin: 0 -4px; }
      .dsh-ol-rrow:hover { background: var(--dsh-ol-hover); }
      .dsh-ol-rtag { color: var(--dsh-ol-muted); display: inline-flex; align-items: center; justify-content: center; }
      .dsh-ol-rtag.warn { color: var(--dsh-ol-warn); }
      .dsh-ol-rval { color: var(--dsh-ol-sec); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .dsh-ol-rval.strong { color: var(--dsh-ol-text); font-weight: 500; }
      .dsh-ol-controls { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .dsh-ol-lenses { display: flex; align-items: center; gap: 2px; flex-shrink: 0; }
      .dsh-ol-lbtn { border: none; background: transparent; color: var(--dsh-ol-muted); font-family: inherit; font-size: 11px; height: 25px; padding: 0 7px; border-radius: 4px; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; transition: color 0.12s ease, background 0.12s ease; }
      .dsh-ol-lbtn:hover { color: var(--dsh-ol-sec); }
      .dsh-ol-lbtn.active { background: var(--dsh-ol-elevated); color: var(--dsh-ol-text); font-weight: 500; }
      .dsh-ol-lcnt { font-size: 10px; color: var(--dsh-ol-muted); font-family: ui-monospace, Menlo, monospace; }
      .dsh-ol-searchwrap { position: relative; flex: 1; max-width: 150px; display: flex; align-items: center; }
      .dsh-ol-searchicon { position: absolute; left: 7px; color: var(--dsh-ol-muted); pointer-events: none; display: inline-flex; }
      .dsh-ol-search { width: 100%; height: 25px; background: transparent; border: 1px solid var(--dsh-ol-border); color: var(--dsh-ol-text); border-radius: 4px; padding: 0 8px 0 23px; font-size: 11.5px; outline: none; transition: border-color 0.12s ease, background 0.12s ease; }
      .dsh-ol-search::placeholder { color: var(--dsh-ol-muted); }
      .dsh-ol-search:focus { background: var(--dsh-ol-elevated); border-color: var(--dsh-ol-border-strong); }
      .dsh-ol-scroll { flex: 1; overflow-y: auto; padding: 8px 15px 20px; contain: layout style; }
      .dsh-ol-empty { text-align: center; padding: 40px 16px; color: var(--dsh-ol-muted); font-size: 12px; }
      .dsh-ol-nwrap { margin-bottom: 2px; }
      .dsh-ol-nwrap.root { padding-top: 9px; margin-top: 9px; border-top: 1px solid var(--dsh-ol-border); }
      .dsh-ol-nwrap.root:first-child { padding-top: 2px; margin-top: 0; border-top: none; }
      .dsh-ol-kids { margin-left: 8px; padding-left: 12px; border-left: 1px solid var(--dsh-ol-tree); margin-top: 3px; }
      .dsh-ol-ncard { position: relative; border-radius: 4px; padding: 4px 6px; margin: 0 -6px; contain: layout style; transition: background 0.12s ease, opacity 0.14s ease; }
      .dsh-ol-ncard:hover { background: var(--dsh-ol-hover); }
      .dsh-ol-ncard.hi { background: var(--dsh-ol-active); }
      .dsh-ol-ncard.pinned { box-shadow: inset 2px 0 0 var(--dsh-ol-warn); }
      .dsh-ol-ncard.dim { opacity: 0.38; }
      .dsh-ol-ncard.dim:hover { opacity: 0.9; }
      .dsh-ol-ncard.branch { background: transparent; border-left: 1.5px solid var(--dsh-ol-border-strong); padding-left: 7px; border-radius: 0 4px 4px 0; }
      .dsh-ol-ncard.branch:hover { background: var(--dsh-ol-hover); }
      .dsh-ol-nhead { display: flex; align-items: flex-start; gap: 6px; cursor: pointer; user-select: none; -webkit-user-select: none; }
      .dsh-ol-stbtn { width: 18px; height: 18px; margin-top: 1px; border: none; background: transparent; border-radius: 4px; padding: 0; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; cursor: pointer; transition: background 0.12s ease, transform 0.12s ease; }
      .dsh-ol-stbtn:hover { background: var(--dsh-ol-active); transform: scale(1.08); }
      .dsh-ol-st-svg { display: block; flex-shrink: 0; }
      .dsh-ol-st-svg * { transform-box: view-box; transform-origin: 12px 12px; }
      .dsh-ol-st-svg .spin { animation: dsh-ol-st-spin 1.6s linear infinite; }
      @keyframes dsh-ol-st-spin { to { transform: rotate(360deg); } }
      .dsh-ol-st-svg.hitlimit .needle { transform: translate(0.5px, 3px) rotate(72deg); }
      .dsh-ol-st-svg.fire .draw { stroke-dasharray: 1; animation: dsh-ol-st-draw 0.4s ease-out both; }
      .dsh-ol-st-svg.fire .draw.late { animation-delay: 0.2s; }
      .dsh-ol-st-svg.fire .draw.slash { animation-delay: 0.5s; }
      @keyframes dsh-ol-st-draw { from { stroke-dashoffset: 1; opacity: 0; } 25% { opacity: 1; } to { stroke-dashoffset: 0; opacity: 1; } }
      .dsh-ol-st-svg.fire .seg { animation: dsh-ol-st-seg 0.3s ease-out both; animation-delay: calc((var(--i) + 1) * 0.1s); }
      @keyframes dsh-ol-st-seg { from { opacity: 0; } to { opacity: 1; } }
      .dsh-ol-tnum { margin-top: 2px; font-family: ui-monospace, Menlo, monospace; font-size: 10.5px; color: var(--dsh-ol-muted); flex-shrink: 0; min-width: 22px; }
      .dsh-ol-ntitle { font-size: 12.5px; font-weight: 450; color: var(--dsh-ol-text); flex: 1; min-width: 0; cursor: pointer; line-height: 1.45; word-break: break-word; }
      .dsh-ol-ntitle.root { font-weight: 600; font-size: 13px; letter-spacing: -0.01em; }
      .dsh-ol-ntitle.cancelled { text-decoration: line-through; opacity: 0.6; }
      .dsh-ol-badges { display: inline-flex; align-items: center; gap: 5px; flex-shrink: 0; margin-top: 2px; }
      .dsh-ol-fbtn { border: none; background: transparent; color: var(--dsh-ol-muted); font-family: ui-monospace, Menlo, monospace; font-size: 10px; line-height: 1.4; cursor: pointer; padding: 0; max-width: 100%; display: inline-flex; align-items: center; gap: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dsh-ol-fbtn svg { flex-shrink: 0; opacity: 0.8; }
      .dsh-ol-fbtn span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dsh-ol-fbtn:hover { color: var(--dsh-ol-sec); text-decoration: underline; }
      .dsh-ol-mark { font-family: ui-monospace, Menlo, monospace; font-size: 10px; line-height: 1.3; white-space: nowrap; }
      .dsh-ol-mark.ok { color: var(--dsh-ol-ok); }
      .dsh-ol-mark.pin { color: var(--dsh-ol-warn); }
      .dsh-ol-mark.sub { color: var(--dsh-ol-muted); border: 1px solid var(--dsh-ol-border); padding: 1px 3px; border-radius: 3px; display: inline-flex; align-items: center; }
      .dsh-ol-mark.swarm { color: var(--dsh-ol-sec); border: 1px solid var(--dsh-ol-border-strong); background: var(--dsh-ol-elevated); padding: 1px 3px; border-radius: 3px; display: inline-flex; align-items: center; }
      .dsh-ol-mark.model { color: var(--dsh-ol-muted); font-size: 9.5px; }
      .dsh-ol-mark.stale { color: var(--dsh-ol-warn); background: var(--dsh-ol-warn-soft); border: 1px solid var(--dsh-ol-warn-border); padding: 1px 3px; border-radius: 3px; display: inline-flex; align-items: center; }
      .dsh-ol-mark.opencnt { color: var(--dsh-ol-warn); opacity: 0.88; display: inline-flex; align-items: center; gap: 2px; }
      .dsh-ol-mark.folded { color: var(--dsh-ol-muted); background: var(--dsh-ol-elevated); border: 1px solid var(--dsh-ol-border); padding: 0 4px; border-radius: 3px; line-height: 1.5; font-size: 9.5px; cursor: pointer; }
      .dsh-ol-mark.folded:hover { border-color: var(--dsh-ol-border-strong); color: var(--dsh-ol-text); }
      .dsh-ol-openbtn { border: 1px solid var(--dsh-ol-border-strong); background: var(--dsh-ol-elevated); color: var(--dsh-ol-sec); width: 20px; height: 18px; padding: 0; border-radius: 3px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
      .dsh-ol-openbtn:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); }
      .dsh-ol-morebtn { background: transparent; border: none; color: var(--dsh-ol-faint); font-size: 14px; line-height: 1; padding: 0 7px; border-radius: 3px; cursor: pointer; flex-shrink: 0; }
      .dsh-ol-morebtn:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-sec); }
      .dsh-ol-actionbar { margin: 6px 0 2px 24px; display: flex; flex-wrap: wrap; align-items: center; gap: 4px; padding: 6px 8px; background: var(--dsh-ol-elevated); border: 1px solid var(--dsh-ol-border-strong); border-radius: 6px; }
      .dsh-ol-statuspicker { margin: 6px 0 2px 24px; padding: 6px 7px; background: var(--dsh-ol-elevated); border: 1px solid var(--dsh-ol-border-strong); border-radius: 6px; display: flex; flex-direction: column; gap: 5px; }
      .dsh-ol-sthead { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
      .dsh-ol-sttitle { font-size: 10.5px; color: var(--dsh-ol-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dsh-ol-strow { display: flex; flex-wrap: wrap; gap: 3px; }
      .dsh-ol-stchip { height: 22px; padding: 0 6px; border-radius: 4px; border: 1px solid var(--dsh-ol-border); background: var(--dsh-ol-bg); color: var(--dsh-ol-sec); font-family: inherit; font-size: 10px; display: inline-flex; align-items: center; gap: 4px; cursor: pointer; }
      .dsh-ol-stchip:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); border-color: var(--dsh-ol-border-strong); }
      .dsh-ol-stchip.on { border-color: var(--dsh-ol-warn); color: var(--dsh-ol-text); background: var(--dsh-ol-active); font-weight: 500; }
      .dsh-ol-ab-title { flex: 1; min-width: 90px; font-size: 10.5px; color: var(--dsh-ol-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dsh-ol-chip { font-size: 10px; line-height: 1; height: 22px; padding: 0 6px; border-radius: 4px; border: 1px solid var(--dsh-ol-border-strong); background: var(--dsh-ol-elevated); color: var(--dsh-ol-sec); display: inline-flex; align-items: center; justify-content: center; gap: 2px; cursor: pointer; }
      .dsh-ol-chip.icon { width: 22px; padding: 0; }
      .dsh-ol-chip:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); }
      .dsh-ol-chip.on { border-color: var(--dsh-ol-warn); color: var(--dsh-ol-warn); background: var(--dsh-ol-active); }
      .dsh-ol-details { margin-left: 24px; margin-top: 3px; display: flex; flex-direction: column; gap: 4px; }
      .dsh-ol-sblock { display: flex; align-items: baseline; justify-content: space-between; gap: 6px; font-size: 11.5px; line-height: 1.5; }
      .dsh-ol-sfiles { display: flex; align-items: center; line-height: 1.35; }
      .dsh-ol-sq { color: var(--dsh-ol-muted); }
      .dsh-ol-sconc { color: var(--dsh-ol-conc); border-left: 1.5px solid var(--dsh-ol-rule); padding-left: 8px; }
      .dsh-ol-sconc.stale { color: var(--dsh-ol-warn); border-left-color: var(--dsh-ol-warn); }
      .dsh-ol-sopen { color: var(--dsh-ol-sec); display: flex; align-items: baseline; gap: 6px; }
      .dsh-ol-opendot { flex-shrink: 0; color: var(--dsh-ol-warn); transform: translateY(1.5px); }
      .dsh-ol-evbox { margin: 2px 0; padding: 4px 8px; border-left: 1px solid var(--dsh-ol-border-strong); font-family: ui-monospace, Menlo, monospace; font-size: 10px; color: var(--dsh-ol-muted); display: flex; flex-direction: column; gap: 2px; }
      .dsh-ol-evfile { border: none; background: transparent; color: inherit; font-family: ui-monospace, Menlo, monospace; font-size: 10px; text-align: left; padding: 0; cursor: pointer; word-break: break-all; }
      .dsh-ol-evfile:hover { color: var(--dsh-ol-text); text-decoration: underline; }
      .dsh-ol-evfile.stale { color: var(--dsh-ol-warn); }
      .dsh-ol-drawer { margin-top: 5px; padding: 7px 9px; background: var(--dsh-ol-elevated); border: 1px solid var(--dsh-ol-border); border-radius: 5px; display: flex; flex-direction: column; gap: 6px; font-size: 11.5px; line-height: 1.5; }
      .dsh-ol-drawer-label { font-family: ui-monospace, Menlo, monospace; font-size: 9.5px; color: var(--dsh-ol-muted); margin-bottom: 1px; }
      .dsh-ol-drawer-text { color: var(--dsh-ol-sec); white-space: pre-wrap; word-break: break-word; }
      .dsh-ol-drawer-text.reply { color: var(--dsh-ol-conc); }
      .dsh-ol-drawer-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; padding-top: 4px; border-top: 1px solid var(--dsh-ol-border); }
      .dsh-ol-more { margin: 2px 0 4px 18px; border: none; background: transparent; color: var(--dsh-ol-muted); font-family: ui-monospace, Menlo, monospace; font-size: 10.5px; padding: 2px 4px; border-radius: 3px; cursor: pointer; display: inline-flex; align-items: center; gap: 5px; }
      .dsh-ol-more:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-sec); }
      .dsh-ol-ruler { flex-shrink: 0; border-top: 1px solid var(--dsh-ol-border); background: var(--dsh-ol-bg); padding: 14px 15px 16px; display: flex; align-items: center; gap: 14px; }
      .dsh-ol-ruler__side { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; flex-shrink: 0; }
      .dsh-ol-ruler__name { font-size: 12px; letter-spacing: 0.06em; color: var(--dsh-ol-muted); white-space: nowrap; }
      .dsh-ol-spark { display: flex; align-items: flex-end; gap: 8px; flex: 1; min-width: 0; min-height: 64px; overflow-x: auto; padding: 3px 0; }
      .dsh-ol-scell { width: 20px; height: 44px; border-radius: 5px; background: var(--dsh-ol-border-strong); opacity: 0.45; cursor: pointer; flex-shrink: 0; transition: opacity 0.12s ease; }
      .dsh-ol-scell:hover { opacity: 0.9; }
      .dsh-ol-scell.conc, .dsh-ol-scell.verified { background: var(--dsh-ol-sec); opacity: 0.72; }
      .dsh-ol-scell.open { background: var(--dsh-ol-warn); opacity: 0.75; }
      .dsh-ol-scell.running { background: var(--dsh-ol-warn); opacity: 0.9; animation: dsh-ol-pulse 1.4s ease-in-out infinite; }
      .dsh-ol-scell.stale { background: var(--dsh-ol-warn); opacity: 1; height: 52px; }
      .dsh-ol-scell.pin { background: var(--dsh-ol-warn); opacity: 1; height: 54px; }
      .dsh-ol-scell.active { background: var(--dsh-ol-text); opacity: 1; height: 56px; }
      .dsh-ol-rmeta { font-size: 11px; color: var(--dsh-ol-muted); font-family: ui-monospace, Menlo, monospace; white-space: nowrap; }
      .dsh-ol-toast { position: absolute; bottom: 36px; left: 50%; transform: translateX(-50%); background: var(--dsh-ol-elevated); border: 1px solid var(--dsh-ol-border-strong); color: var(--dsh-ol-text); padding: 5px 12px; border-radius: 5px; font-size: 11px; z-index: 30; pointer-events: none; white-space: nowrap; max-width: calc(100% - 24px); overflow: hidden; text-overflow: ellipsis; }
      @keyframes dsh-ol-chat-flash {
        0% { box-shadow: 0 0 0 2px rgba(154, 99, 40, 0.58); border-radius: 6px; }
        100% { box-shadow: 0 0 0 2px rgba(154, 99, 40, 0); border-radius: 6px; }
      }
      .dsh-ol-chat-flash { animation: dsh-ol-chat-flash 1.6s ease-out; }
      .dsh-ol-hdr-btn { position: relative; display: inline-flex; flex: none; align-items: center; justify-content: center; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 28px; background: transparent; color: var(--dsw-alias-label-tertiary, currentColor); cursor: pointer; transition: background 0.12s ease, color 0.12s ease; }
      .dsh-ol-hdr-btn:hover, .dsh-ol-hdr-btn:focus-visible { color: var(--dsw-alias-label-secondary, currentColor); background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.12)); outline: none; }
      .dsh-ol-hdr-dot { position: absolute; top: 5px; right: 5px; width: 5px; height: 5px; border-radius: 50%; background: #c5925b; pointer-events: none; }
      .dsh-ol-tabtitle { display: inline-flex; align-items: center; gap: 4px; min-width: 0; padding-right: 18px; white-space: nowrap; }
      .dsh-ol-tabbadge { font-family: ui-monospace, Menlo, monospace; font-size: 9.5px; line-height: 1; padding: 1px 4px; border-radius: 999px; background: rgba(128, 128, 128, 0.14); opacity: 0.85; }
      .dsh-ol-tabbadge.warn { color: #c5925b; background: rgba(197, 146, 91, 0.14); opacity: 1; font-weight: 600; }
    `;

    function ensureStylesMounted() {
      if (typeof document === 'undefined') return;
      if (document.getElementById('dsh-outline-sidebar-styles')) return;
      const style = document.createElement('style');
      style.id = 'dsh-outline-sidebar-styles';
      style.textContent = STYLE_CSS;
      document.head.appendChild(style);
    }

    // Sync boot fallback mirroring locale/{zh,en}.json; refreshed live from GET /api/dsh-outline-sidebar/locale.
    const COPY_STRINGS = {
      zh: {
        title: '会话认知目录 (Outline Sidebar)',
        description: '把线性对话自动归拢为最多 3 层的话题认知地图，带顶部 3 秒回魂卡、文件变更过期提醒与单向锚点引用。',
        tabTitle: 'Outline',
        guideTitle: 'Outline',
        guideDescription: '查看当前会话的三层话题结构、敲定结论与待复验项',
        toggleShortcut: '打开/收起会话大纲',
        noActiveSession: '当前无打开会话',
        sparkClickTip: '点击展开此条',
        blockedTag: '阻塞',
        defaultTitle: '会话认知目录',
        fold: '收起',
        unfold: '展开',
        all: '全览',
        conc: '结论',
        open: '待定',
        search: '筛选目录… ( / )',
        topic: '话题',
        decided: '定论',
        pending: '待决',
        staleTag: '复验',
        sub: '子会话',
        swarm: 'Swarm',
        stale: '待复验',
        verifiedTip: '已通过命令验证',
        quote: '引用',
        concKind: '结论',
        openKind: '待定',
        prefix: '目录',
        quotedMsg: '已预填至输入框并复制锚点',
        copiedMd: '已复制当前视图 Markdown',
        refresh: '刷新',
        densityTip: '切换显示密度（概览 / 结论 / 全细节）',
        refine: '精细化',
        refining: '整理中…',
        refineDone: '目录已整理为 3 层结构',
        refineSent: '正在整理为 3 层目录…',
        refineFail: '整理失败，已保留原目录',
        openConvFull: '打开会话 ↗',
        backToParent: '返回主会话 ↗',
        copiedConvId: '已复制子会话 ID',
        openedFile: '已在侧栏打开 {name}',
        copiedFile: '已复制文件路径',
        drawerPrompt: '提问 / 任务',
        drawerReply: '结论 / 回复',
        drawerFiles: '改动文件',
        drawerCmds: '命令证据',
        pin: '固定',
        unpin: '取消固定',
        importance: '重要度',
        impNone: '无',
        imp1: '1 · 低',
        imp2: '2 · 中',
        imp3: '3 · 高',
        rulerName: '注意力刻度尺',
        moreMenu: '更多（固定 / 重要度 / 引用 / 折叠）',
        synced: '已同步 · {n} 轮',
        syncedEmpty: '暂无可同步对话记录',
        detail1: '已切换至概览',
        detail2: '已展开结论',
        detail3: '已展开全部细节',
        empty: '发送首条消息后会自动同步本会话目录；也可点「刷新」立即读取。',
        noMatch: '当前过滤条件下无匹配目录项',
        more: '··· 展开更早 {n} 轮同话题记录',
        less: '− 收起早期记录',
        footer: '{t} 话题 / {r} 轮',
        titleRowTip: '单击折叠/展开 · 双击跳转到对话原文',
        branchRowTip: '单击折叠/展开 · 双击打开子会话',
        statusTip: '{label} · 点击切换状态 · ⇧点击快捷流转',
        statusAuto: '自动',
        statusPickerTitle: '切换任务状态',
        foldedCountTip: '已折叠 {n} 项，点击展开',
        jumpedChat: '已跳转到对话原文位置',
        jumpFallbackCopied: '已展开原文详情并复制定位片段（⌘F 定位）',
        noOriginalText: '该条目暂无原文片段',
        failed: '操作失败，请重试'
      },
      en: {
        title: 'Outline Sidebar',
        description: 'Zero-maintenance 3-level topic cognitive map with 3-second context resume, passive file-staleness radar, and one-way composer quoting.',
        tabTitle: 'Outline',
        guideTitle: 'Outline',
        guideDescription: 'Inspect the 3-level topic directory, settled decisions, and stale verifications',
        toggleShortcut: 'Toggle Outline',
        noActiveSession: 'No active session',
        sparkClickTip: 'Click to expand',
        blockedTag: 'Blocked',
        defaultTitle: 'Session Outline',
        fold: 'Collapse',
        unfold: 'Expand',
        all: 'All',
        conc: 'Decisions',
        open: 'Open',
        search: 'Filter… ( / )',
        topic: 'TOPIC',
        decided: 'DECIDED',
        pending: 'OPEN',
        staleTag: 'STALE',
        sub: 'subagent',
        swarm: 'Swarm',
        stale: 'stale',
        verifiedTip: 'Verified by command',
        quote: 'Quote',
        concKind: 'Decision',
        openKind: 'Open',
        prefix: 'Outline',
        quotedMsg: 'Prefilled composer & copied anchor',
        copiedMd: 'Copied current view Markdown',
        refresh: 'Refresh',
        densityTip: 'Cycle display density (Brief / Decided / Full)',
        refine: 'Refine',
        refining: 'Refining…',
        refineDone: 'Refined into 3-level outline',
        refineSent: 'Refining into 3 levels…',
        refineFail: 'Refinement failed; existing outline preserved',
        openConvFull: 'Open chat ↗',
        backToParent: 'Parent chat ↗',
        copiedConvId: 'Copied sub-session ID',
        openedFile: 'Opened {name} in side pane',
        copiedFile: 'Copied file path',
        drawerPrompt: 'Prompt / Brief',
        drawerReply: 'Conclusion / Reply',
        drawerFiles: 'Files',
        drawerCmds: 'Commands',
        pin: 'Pin',
        unpin: 'Unpin',
        importance: 'Importance',
        impNone: 'None',
        imp1: '1 · Low',
        imp2: '2 · Medium',
        imp3: '3 · High',
        rulerName: '注意力刻度尺',
        moreMenu: 'More: pin / importance / quote / fold',
        synced: 'Synced · {n} turns',
        syncedEmpty: 'No transcript turns found yet',
        detail1: 'Overview only',
        detail2: 'Conclusions shown',
        detail3: 'All details shown',
        empty: 'Outline syncs automatically once this session has turns, or click Refresh.',
        noMatch: 'No matching outline entries',
        more: '··· Show {n} earlier sibling turns',
        less: '− Hide earlier turns',
        footer: '{t} topics / {r} turns',
        titleRowTip: 'Click: fold/unfold · Double-click: jump to original message',
        branchRowTip: 'Click: fold/unfold · Double-click: open sub-session',
        statusTip: '{label} · Click to set status · Shift+Click to cycle',
        statusAuto: 'Auto',
        statusPickerTitle: 'Set status',
        foldedCountTip: '{n} collapsed — click to expand',
        jumpedChat: 'Jumped to original message',
        jumpFallbackCopied: 'Opened turn details & copied snippet for Find',
        noOriginalText: 'No original text snippet available',
        failed: 'Action failed, retry'
      }
    };

    const localeDictStore = (() => {
      const dicts = {
        zh: { ...COPY_STRINGS.zh },
        en: { ...COPY_STRINGS.en }
      };
      const listeners = new Set();
      let ver = 0;
      return {
        get(lang) {
          return dicts[lang] || dicts.zh;
        },
        version() {
          return ver;
        },
        merge(remote) {
          if (!remote || typeof remote !== 'object') return;
          let changed = false;
          for (const code of ['zh', 'en']) {
            const incoming = remote[code];
            if (!incoming || typeof incoming !== 'object') continue;
            for (const [k, v] of Object.entries(incoming)) {
              if (typeof v === 'string' && v && dicts[code][k] !== v) {
                dicts[code][k] = v;
                changed = true;
              }
            }
          }
          if (changed) {
            ver += 1;
            listeners.forEach((fn) => { try { fn(); } catch {} });
          }
        },
        subscribe(fn) {
          listeners.add(fn);
          return () => listeners.delete(fn);
        }
      };
    })();

    function formatTpl(tpl, vars) {
      return String(tpl || '').replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] !== undefined ? String(vars[k]) : m));
    }

    function buildCopy(lang) {
      const d = localeDictStore.get(lang);
      return {
        ...d,
        openedFile: (name) => formatTpl(d.openedFile, { name }),
        synced: (n) => (n > 0 ? formatTpl(d.synced, { n }) : d.syncedEmpty),
        more: (n) => formatTpl(d.more, { n }),
        footer: (t, r) => formatTpl(d.footer, { t, r }),
        statusTip: (label) => formatTpl(d.statusTip, { label }),
        foldedCountTip: (n) => formatTpl(d.foldedCountTip, { n })
      };
    }

    // Inline SVG UI icons (ported 1:1 from sidecars/outline_pane/icons.js)
    const svgIcon = (size, viewBox, children, cls) =>
      h('svg', { width: size, height: size, viewBox, fill: 'none', className: cls || undefined, 'aria-hidden': 'true' }, children);
    const ICON_REFRESH = () => svgIcon(14, '0 0 16 16', [
      h('path', { key: 'a', d: 'M13.2 8a5.2 5.2 0 1 1-1.4-3.55', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' }),
      h('path', { key: 'b', d: 'M13.4 2.7v2.4H11', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' })
    ]);
    const ICON_DENSITY_1 = () => svgIcon(14, '0 0 16 16', [
      h('rect', { key: 'a', x: 2.5, y: 5, width: 11, height: 6, rx: 1.5, stroke: 'currentColor', strokeWidth: 1.35 }),
      h('path', { key: 'b', d: 'M5 8h6', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round' })
    ]);
    const ICON_DENSITY_2 = () => svgIcon(14, '0 0 16 16', [
      h('rect', { key: 'a', x: 2.5, y: 3.5, width: 11, height: 9, rx: 1.5, stroke: 'currentColor', strokeWidth: 1.35 }),
      h('path', { key: 'b', d: 'M5 6.5h6M5 9.5h4.2', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round' })
    ]);
    const ICON_DENSITY_3 = () => svgIcon(14, '0 0 16 16', [
      h('rect', { key: 'a', x: 2.5, y: 2.2, width: 11, height: 11.6, rx: 1.5, stroke: 'currentColor', strokeWidth: 1.35 }),
      h('path', { key: 'b', d: 'M5 5.2h6M5 8h6M5 10.8h4', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round' })
    ]);
    const ICON_REFINE = () => svgIcon(14, '0 0 16 16', [
      h('path', { key: 'a', d: 'M2.5 3.5h5.2M4.5 3.5v8.2h6.8M4.5 7.7h5.6', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round', strokeLinejoin: 'round' }),
      h('path', { key: 'b', d: 'M12.3 1.8l.55 1.5 1.5.55-1.5.55-.55 1.5-.55-1.5-1.5-.55 1.5-.55.55-1.5z', fill: 'currentColor' })
    ]);
    const ICON_MD = () => svgIcon(14, '0 0 16 16', [
      h('path', { key: 'a', d: 'M2.2 11.4V4.6l2.8 3.2 2.8-3.2v6.8M11.6 4.6v6.5M9.6 9.2l2 2 2-2', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' })
    ]);
    const ICON_FOLD_ALL = () => svgIcon(14, '0 0 16 16', [
      h('path', { key: 'a', d: 'M4.5 4.2L8 7.5l3.5-3.3M4.5 11.8L8 8.5l3.5 3.3', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' })
    ]);
    const ICON_UNFOLD_ALL = () => svgIcon(14, '0 0 16 16', [
      h('path', { key: 'a', d: 'M4.5 6.8L8 3.5l3.5 3.3M4.5 9.2L8 12.5l3.5-3.3', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' })
    ]);
    const ICON_TOPIC = () => svgIcon(12, '0 0 16 16', [
      h('rect', { key: 'a', x: 2.5, y: 2.8, width: 4.4, height: 4.4, rx: 1, stroke: 'currentColor', strokeWidth: 1.4 }),
      h('path', { key: 'b', d: 'M4.7 7.2v4.6h3.2M9.5 5h4M9.5 11.8h4', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' })
    ]);
    const ICON_DECIDED = () => svgIcon(12, '0 0 16 16', [
      h('circle', { key: 'a', cx: 8, cy: 8, r: 5.6, stroke: 'currentColor', strokeWidth: 1.4 }),
      h('path', { key: 'b', d: 'M5.4 8.2l1.8 1.8 3.5-3.8', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' })
    ]);
    const ICON_OPEN = () => svgIcon(12, '0 0 16 16', [
      h('circle', { key: 'a', cx: 8, cy: 8, r: 5.6, stroke: 'currentColor', strokeWidth: 1.35 }),
      h('path', { key: 'b', d: 'M6.4 6.3a1.7 1.7 0 0 1 3.2.7c0 1-1.6 1.2-1.6 2.2', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round' }),
      h('circle', { key: 'c', cx: 8, cy: 11.3, r: 0.7, fill: 'currentColor' })
    ]);
    const ICON_STALE = () => svgIcon(11, '0 0 16 16', [
      h('path', { key: 'a', d: 'M8 2.3L14 13H2L8 2.3z', stroke: 'currentColor', strokeWidth: 1.4, strokeLinejoin: 'round' }),
      h('path', { key: 'b', d: 'M8 6.3v3.3M8 11.2v.2', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' })
    ]);
    const ICON_LENS_ALL = () => svgIcon(12, '0 0 16 16', [
      h('circle', { key: 'a', cx: 3.3, cy: 4.2, r: 1, fill: 'currentColor' }),
      h('path', { key: 'b', d: 'M6 4.2h7.5', stroke: 'currentColor', strokeWidth: 1.45, strokeLinecap: 'round' }),
      h('circle', { key: 'c', cx: 3.3, cy: 8, r: 1, fill: 'currentColor' }),
      h('path', { key: 'd', d: 'M6 8h7.5', stroke: 'currentColor', strokeWidth: 1.45, strokeLinecap: 'round' }),
      h('circle', { key: 'e', cx: 3.3, cy: 11.8, r: 1, fill: 'currentColor' }),
      h('path', { key: 'f', d: 'M6 11.8h7.5', stroke: 'currentColor', strokeWidth: 1.45, strokeLinecap: 'round' })
    ]);
    const ICON_SEARCH = () => svgIcon(11, '0 0 12 12', [
      h('circle', { key: 'a', cx: 5.2, cy: 5.2, r: 3.8, stroke: 'currentColor', strokeWidth: 1.3 }),
      h('path', { key: 'b', d: 'M8.1 8.1L10.6 10.6', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' })
    ]);
    const ICON_SWARM = () => svgIcon(11, '0 0 16 16', [
      h('circle', { key: 'a', cx: 8, cy: 4, r: 2, stroke: 'currentColor', strokeWidth: 1.4 }),
      h('circle', { key: 'b', cx: 3.8, cy: 11.8, r: 2, stroke: 'currentColor', strokeWidth: 1.4 }),
      h('circle', { key: 'c', cx: 12.2, cy: 11.8, r: 2, stroke: 'currentColor', strokeWidth: 1.4 }),
      h('path', { key: 'd', d: 'M6.9 5.7L4.9 10.1M9.1 5.7l2 4.4M5.8 11.8h4.4', stroke: 'currentColor', strokeWidth: 1.2 })
    ]);
    const ICON_SUBAGENT = () => svgIcon(11, '0 0 16 16', [
      h('circle', { key: 'a', cx: 4.5, cy: 3.8, r: 1.8, stroke: 'currentColor', strokeWidth: 1.4 }),
      h('circle', { key: 'b', cx: 4.5, cy: 12.2, r: 1.8, stroke: 'currentColor', strokeWidth: 1.4 }),
      h('circle', { key: 'c', cx: 11.8, cy: 8, r: 1.8, stroke: 'currentColor', strokeWidth: 1.4 }),
      h('path', { key: 'd', d: 'M4.5 5.6v4.8M6.3 12.2c2.8 0 3.2-1.8 4-2.7', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' })
    ]);
    const ICON_EXTERNAL = () => svgIcon(11, '0 0 16 16', [
      h('path', { key: 'a', d: 'M6.5 3.5H4a1 1 0 0 0-1 1v7.5a1 1 0 0 0 1 1h7.5a1 1 0 0 0 1-1V9.5M9.5 3.5h3v3M12.3 3.7L7.2 8.8', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' })
    ]);
    const ICON_PIN = () => svgIcon(11, '0 0 16 16', [
      h('path', { key: 'a', d: 'M9.8 2.8l3.4 3.4-1.5 1.5-2.1-.6-2.4 2.4.6 2.1-1.2 1.2-2.2-2.2-2.2 2.2M5.4 10.6L3.2 8.4l1.2-1.2 2.1.6 2.4-2.4-.6-2.1 1.5-1.5', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round', strokeLinejoin: 'round' })
    ]);
    const ICON_QUOTE = () => svgIcon(11, '0 0 16 16', [
      h('path', { key: 'a', d: 'M3.2 8.2c0-2.4 1.2-4 3.2-4.6M3.2 8.2h2.9v3.6H3.2V8.2zm6.4 0c0-2.4 1.2-4 3.2-4.6M9.6 8.2h2.9v3.6H9.6V8.2z', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round', strokeLinejoin: 'round' })
    ]);
    const ICON_FOLD_ONE = () => svgIcon(11, '0 0 16 16', [
      h('path', { key: 'a', d: 'M4.2 10L8 6.2 11.8 10', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' })
    ]);
    const ICON_UNFOLD_ONE = () => svgIcon(11, '0 0 16 16', [
      h('path', { key: 'a', d: 'M4.2 6.2L8 10l3.8-3.8', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' })
    ]);
    const ICON_FILE = () => svgIcon(10, '0 0 16 16', [
      h('path', { key: 'a', d: 'M9.5 2.2H4.2a1 1 0 0 0-1 1v9.6a1 1 0 0 0 1 1h7.6a1 1 0 0 0 1-1V5.5L9.5 2.2z', stroke: 'currentColor', strokeWidth: 1.35, strokeLinejoin: 'round' }),
      h('path', { key: 'b', d: 'M9.5 2.2V5.5h3.3', stroke: 'currentColor', strokeWidth: 1.35, strokeLinejoin: 'round' })
    ]);
    const OPEN_RING_SVG = () => svgIcon(9, '0 0 10 10', [
      h('circle', { key: 'a', cx: 5, cy: 5, r: 3.5, stroke: 'currentColor', strokeWidth: 1.35 })
    ], 'dsh-ol-opendot');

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
    function getStatusMeta(st) { return STATUS_META[st] || STATUS_META.TODO; }
    function isOpenStatus(st) { return getStatusMeta(st).group !== 'completed'; }
    function nextStatus(st) {
      const key = STATUS_META[st] ? st : 'DONE';
      if (key === 'TODO') return 'DOING';
      if (key === 'DOING' || key === 'TOREVIEW') return 'DONE';
      if (key === 'DONE' || key === 'YES' || key === 'NO' || key === 'SKIP' || key === 'FAILED' || key === 'CANCELLED') return 'TODO';
      return 'DOING';
    }
    function renderStatusSvgEl(status, isFire, size) {
      const info = getStatusMeta(status);
      const px = size || 14;
      const p = (d, cls, key) => h('path', Object.assign({ key, d }, cls ? { className: cls } : {}, cls && cls.includes('draw') ? { pathLength: 1 } : {}));
      let children;
      switch (info.icon) {
        case 'todo':
          children = [
            'M10.1 2.182a10 10 0 0 1 3.8 0', 'M17.609 3.721a10 10 0 0 1 2.69 2.7',
            'M21.818 10.1a10 10 0 0 1 0 3.8', 'M20.279 17.609a10 10 0 0 1-2.7 2.69',
            'M13.9 21.818a10 10 0 0 1-3.8 0', 'M6.391 20.279a10 10 0 0 1-2.69-2.7',
            'M2.182 13.9a10 10 0 0 1 0-3.8', 'M3.721 6.391a10 10 0 0 1 2.7-2.69'
          ].map((d, i) => h('path', { key: i, className: 'seg', style: { '--i': i }, d }));
          break;
        case 'bot':
          children = [
            p('M12 8V4H8', '', 'a'),
            h('rect', { key: 'b', x: 4, y: 8, width: 16, height: 12, rx: 2 }),
            p('M2 14h2', '', 'c'), p('M20 14h2', '', 'd'),
            h('g', { key: 'e', className: 'eyes' },
              h('line', { x1: 15, x2: 15, y1: 13, y2: 15 }),
              h('line', { x1: 9, x2: 9, y1: 13, y2: 15 })
            )
          ];
          break;
        case 'doing':
          children = [h('g', { key: 'g', className: 'spin' },
            p('M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8', '', 'a'),
            p('M21 3v5h-5', '', 'b')
          )];
          break;
        case 'done':
          children = [h('circle', { key: 'c', cx: 12, cy: 12, r: 10 }), p('m9 12 2 2 4-4', 'draw', 'p')];
          break;
        case 'paused':
          children = [
            h('rect', { key: 'l', className: 'l', x: 6, y: 4, width: 4, height: 16, rx: 1 }),
            h('rect', { key: 'r', className: 'r', x: 14, y: 4, width: 4, height: 16, rx: 1 })
          ];
          break;
        case 'waiting':
          children = [h('g', { key: 'g', className: 'flip' },
            p('M5 22h14', '', 'a'), p('M5 2h14', '', 'b'),
            p('M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22', '', 'c'),
            p('M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2', '', 'd')
          )];
          break;
        case 'suspended':
          children = [h('g', { key: 'g', className: 'wob' }, [
            'm10 20-1.25-2.5L6 18', 'M10 4 8.75 6.5 6 6', 'm14 20 1.25-2.5L18 18', 'm14 4 1.25 2.5L18 6',
            'm17 21-3-6h-4', 'm17 3-3 6 1.5 3', 'M2 12h6.5L10 9', 'm20 10-1.5 2 1.5 2',
            'M22 12h-6.5L14 15', 'm4 10 1.5 2L4 14', 'm7 21 3-6-1.5-3', 'm7 3 3 6h4'
          ].map((d, i) => p(d, '', i)))];
          break;
        case 'cancelled':
          children = [
            h('circle', { key: 'c', className: 'draw', pathLength: 1, cx: 12, cy: 12, r: 10 }),
            p('m4.9 4.9 14.2 14.2', 'draw slash', 'p')
          ];
          break;
        case 'failed':
          children = [p('M18 6 6 18', 'draw', 'a'), p('m6 6 12 12', 'draw late', 'b')];
          break;
        case 'review':
          children = [
            p('M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0', 'lid', 'a'),
            h('circle', { key: 'b', className: 'pupil', cx: 12, cy: 12, r: 3 })
          ];
          break;
        case 'needok':
          children = [h('g', { key: 'g', className: 'wave' },
            p('M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2', '', 'a'),
            p('M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2', '', 'b'),
            p('M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8', '', 'c'),
            p('M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15', '', 'd')
          )];
          break;
        case 'errored':
          children = [h('g', { key: 'g', className: 'shake' },
            p('M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z', '', 'a'),
            h('line', { key: 'b', x1: 12, x2: 12, y1: 8, y2: 12 }),
            h('line', { key: 'c', x1: 12, x2: 12.01, y1: 16, y2: 16 })
          )];
          break;
        case 'hitlimit':
          children = [p('m12 14 4-4', 'needle', 'a'), p('M3.34 19a10 10 0 1 1 17.32 0', '', 'b')];
          break;
        case 'delegated':
          children = [h('g', { key: 'g', className: 'fly' },
            p('M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z', '', 'a'),
            p('m21.854 2.147-10.94 10.939', '', 'b')
          )];
          break;
        case 'rework':
          children = [
            p('M13 21h8', '', 'a'), p('m15 5 4 4', '', 'b'),
            p('M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z', 'draw', 'c')
          ];
          break;
        case 'unclear':
          children = [
            p('M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719', '', 'a'),
            p('M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3', 'draw', 'b'),
            p('M12 17h.01', '', 'c')
          ];
          break;
        case 'yes':
          children = [
            p('M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z', '', 'a'),
            p('M7 10v12', '', 'b')
          ];
          break;
        case 'no':
          children = [
            p('M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z', '', 'a'),
            p('M17 14V2', '', 'b')
          ];
          break;
        case 'skip':
          children = [
            p('M21 4v16', '', 'a'),
            p('M6.029 4.285A2 2 0 0 0 3 6v12a2 2 0 0 0 3.029 1.715l9.997-5.998a2 2 0 0 0 .003-3.432z', '', 'b')
          ];
          break;
        case 'queued':
          children = [
            h('g', { key: 'r', className: 'ring' },
              p('M18 20.5L19.5 22', '', 'a'), p('M6 20.5L4.5 22', '', 'b'),
              p('M21 13C21 17.968 16.968 22 12 22C7.032 22 3 17.968 3 13C3 8.032 7.032 4 12 4C16.968 4 21 8.032 21 13Z', '', 'c'),
              p('M15.339 15.862L12.549 14.197C12.063 13.909 11.667 13.216 11.667 12.649V8.95898', '', 'd')
            ),
            h('g', { key: 'b', className: 'bells' },
              p('M18 2L21.747 5.31064', '', 'e'), p('M6 2L2.25304 5.31064', '', 'f')
            )
          ];
          break;
        default:
          children = [p('M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20', '', 'a')];
      }
      return h(
        'svg',
        {
          className: `dsh-ol-st-svg ${info.icon}${isFire ? ' fire' : ''}`,
          width: px,
          height: px,
          viewBox: '-1 -1 26 26',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 2.2,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': 'true'
        },
        children
      );
    }

    function stickyNode(node) { return Boolean(node && (node.pinned || (node.importance || 0) > 0)); }
    function formatTurn(n) { return `#${n}`; }
    function normTextEq(a, b) {
      return String(a || '').replace(/\s+/g, '') === String(b || '').replace(/\s+/g, '');
    }
    function shortFile(files, cmdLen) {
      if ((!files || !files.length) && !cmdLen) return '';
      if (files && files.length) {
        const base = String(files[0]).split(/[\\/]/).pop();
        return files.length > 1 ? `${base} +${files.length - 1}` : base;
      }
      return `${cmdLen} cmd`;
    }
    function deriveFallbackRulerItems(list) {
      const arr = Array.isArray(list) ? list.filter(Boolean) : [];
      const nonGroup = arr.filter((n) => !n.isTopicGroup);
      const src = nonGroup.length > 0 ? nonGroup : arr;
      return src.map((n) => {
        const st = n.status || 'TODO';
        const bmStatus = n.branchMeta && n.branchMeta.status ? String(n.branchMeta.status) : '';
        let tone = 'default';
        if (st === 'DOING' || bmStatus === 'running' || bmStatus === 'working') tone = 'running';
        else if (n.isStale || st === 'ERRORED' || st === 'FAILED' || st === 'HITLIMIT') tone = 'stale';
        else if (isOpenStatus(st)) tone = 'open';
        else if (n.verifiedByCommand) tone = 'verified';
        else if (n.conclusion) tone = 'conc';
        return {
          id: n.id,
          turn: Number(n.turn) || 0,
          title: String(n.title || ''),
          isTopicGroup: Boolean(n.isTopicGroup),
          kind: n.kind || 'turn',
          status: st,
          effectiveStatus: st,
          tone,
          pinned: Boolean(n.pinned),
          importance: Number(n.importance) || 0,
          isSticky: Boolean(n.pinned || (n.importance || 0) > 0),
          isStale: Boolean(n.isStale),
          verifiedByCommand: Boolean(n.verifiedByCommand),
          compacted: false,
          branchStatus: bmStatus
        };
      });
    }
    function getRulerItems(payloadOrNodes) {
      if (
        payloadOrNodes &&
        !Array.isArray(payloadOrNodes) &&
        payloadOrNodes.ruler &&
        Array.isArray(payloadOrNodes.ruler.items)
      ) {
        return payloadOrNodes.ruler.items;
      }
      if (payloadOrNodes && !Array.isArray(payloadOrNodes) && Array.isArray(payloadOrNodes.nodes)) {
        return deriveFallbackRulerItems(payloadOrNodes.nodes);
      }
      return deriveFallbackRulerItems(payloadOrNodes);
    }
    function getLatestNodeId(payloadOrNodes) {
      if (
        payloadOrNodes &&
        !Array.isArray(payloadOrNodes) &&
        payloadOrNodes.ruler &&
        payloadOrNodes.ruler.latestNodeId
      ) {
        return payloadOrNodes.ruler.latestNodeId;
      }
      const items = getRulerItems(payloadOrNodes);
      return items.length > 0 ? items[items.length - 1].id : null;
    }
    function hasDrawerContent(node) {
      if (!node) return false;
      return Boolean(
        node.userPreview ||
        node.replyPreview ||
        node.conclusion ||
        (Array.isArray(node.openItems) && node.openItems.length > 0) ||
        (Array.isArray(node.touchedFiles) && node.touchedFiles.length > 0) ||
        (Array.isArray(node.commands) && node.commands.length > 0)
      );
    }

    function parseCssColorLuminance(str) {
      const s = String(str || '').trim().toLowerCase();
      const hex = s.match(/^#([0-9a-f]{3,8})$/);
      let r, g, b;
      if (hex) {
        const hx = hex[1];
        if (hx.length === 3 || hx.length === 4) {
          r = parseInt(hx[0] + hx[0], 16);
          g = parseInt(hx[1] + hx[1], 16);
          b = parseInt(hx[2] + hx[2], 16);
        } else {
          r = parseInt(hx.slice(0, 2), 16);
          g = parseInt(hx.slice(2, 4), 16);
          b = parseInt(hx.slice(4, 6), 16);
        }
      } else {
        const rgb = s.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?/);
        if (!rgb) return null;
        if (rgb[4] !== undefined && Number(rgb[4]) === 0) return null;
        r = Number(rgb[1]);
        g = Number(rgb[2]);
        b = Number(rgb[3]);
      }
      return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    }

    function encodeResourcePath(rawPath) {
      return String(rawPath || '')
        .replace(/\\/g, '/')
        .replace(/^(?:\.\/)+/, '')
        .split('/')
        .map(encodeURIComponent)
        .join('/');
    }

    function resolveFileAddress(sessionId, workspace, relOrAbs) {
      const normalized = String(relOrAbs || '').trim().replace(/\\/g, '/');
      if (!normalized || !sessionId) return '';
      const root = String(workspace || '').replace(/\\/g, '/').replace(/\/+$/, '');
      let rel = normalized;
      if (root && normalized === root) rel = '';
      else if (root && normalized.startsWith(`${root}/`)) rel = normalized.slice(root.length + 1);
      return `dsh-resource://file/session/${encodeURIComponent(sessionId)}/${encodeResourcePath(rel)}`;
    }

    function resolveSubagentAddress(branchMeta, fallbackParentId) {
      if (!branchMeta) return '';
      const childId = branchMeta.sessionId || branchMeta.conversationId || '';
      const parentId = branchMeta.parentSessionId || fallbackParentId || '';
      if (!childId || !parentId) return '';
      const mode = branchMeta.mode || 'continuable';
      const qs = new URLSearchParams({ parent: parentId, mode });
      return `dsh-resource://subagentchat/session/${encodeURIComponent(childId)}?${qs.toString()}`;
    }

    function readHostSvc(hostCtx, key) {
      if (!hostCtx) return undefined;
      try {
        if (typeof hostCtx.get === 'function') {
          const v = hostCtx.get(key);
          if (v !== undefined) return v;
        }
        return hostCtx[key];
      } catch {
        return undefined;
      }
    }

    function readHostLang(hostCtx) {
      try {
        const locSvc = readHostSvc(hostCtx, 'locale');
        const snap = locSvc && typeof locSvc.getSnapshot === 'function' ? locSvc.getSnapshot() : null;
        const active = snap && typeof snap.active === 'string' ? snap.active : '';
        if (active) return active.toLowerCase().startsWith('zh') ? 'zh' : 'en';
      } catch {}
      return detectSystemLang();
    }

    // Reactive per-session badge store shared across Outline panel, tab title, and header utility button.
    const sessionMetaStore = (() => {
      const bySession = new Map();
      const listeners = new Set();
      return {
        get(sid) {
          return (sid && bySession.get(sid)) || { staleCount: 0, openCount: 0, totalTurns: 0 };
        },
        publish(sid, stats) {
          if (!sid || !stats) return;
          const next = {
            staleCount: Number(stats.staleCount) || 0,
            openCount: Number(stats.openCount) || 0,
            totalTurns: Number(stats.totalTurns) || 0
          };
          const prev = bySession.get(sid);
          if (
            prev &&
            prev.staleCount === next.staleCount &&
            prev.openCount === next.openCount &&
            prev.totalTurns === next.totalTurns
          ) {
            return;
          }
          bySession.set(sid, next);
          for (const fn of listeners) {
            try { fn(); } catch {}
          }
        },
        subscribe(fn) {
          listeners.add(fn);
          return () => listeners.delete(fn);
        }
      };
    })();

    function computeBadgeCounts(nodes) {
      let staleCount = 0;
      let openCount = 0;
      let totalTurns = 0;
      for (const n of Array.isArray(nodes) ? nodes : []) {
        if (!n || n.isTopicGroup) continue;
        totalTurns += 1;
        if (n.isStale) {
          staleCount += 1;
          openCount += 1;
        } else if (n.isStatusManual ? isOpenStatus(n.status) : Boolean(isOpenStatus(n.status) || (n.openItems && n.openItems.length))) {
          openCount += 1;
        }
      }
      return { staleCount, openCount, totalTurns };
    }

    function prefillDshComposer(anchorText, sessionId, getHostCtx, quoteMeta) {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(anchorText).catch(() => {});
      }
      // 1. Official DSH 0.3.x Lexical composer API (soft-resolved, zero extra required inject)
      try {
        const hostCtx = typeof getHostCtx === 'function' ? getHostCtx() : null;
        if (hostCtx && sessionId) {
          const readSvc = (k) => readHostSvc(hostCtx, k);
          const sessionsSvc = readSvc('sessions');
          const convSvc = readSvc('conversation');
          const binding =
            sessionsSvc && typeof sessionsSvc.binding === 'function'
              ? sessionsSvc.binding(sessionId)
              : undefined;
          const actx =
            (binding && binding.ctx) ||
            (sessionsSvc && typeof sessionsSvc.scope === 'function' ? sessionsSvc.scope(sessionId) : undefined);
          if (actx && convSvc && convSvc.input && typeof convSvc.input.for === 'function') {
            const input = convSvc.input.for(actx);
            // 1a. Native atomic quote card: preserves existing draft text & @file chips.
            if (input && typeof input.insertQuote === 'function') {
              const summary =
                quoteMeta && quoteMeta.label && quoteMeta.title
                  ? {
                      label: String(quoteMeta.label),
                      title: String(quoteMeta.title),
                      ...(quoteMeta.detail ? { detail: String(quoteMeta.detail) } : {}),
                      body: String(quoteMeta.body || '')
                    }
                  : undefined;
              if (input.insertQuote(anchorText, summary)) {
                if (typeof input.focus === 'function') input.focus();
                return true;
              }
            }
            // 1b. Scoped slash insertion when draft contains chips or is claimed.
            const snap =
              input && input.state && typeof input.state.getSnapshot === 'function'
                ? input.state.getSnapshot()
                : null;
            const cur = snap && typeof snap.draft === 'string' ? snap.draft : '';
            const lead = cur && !/\s$/.test(cur) ? ' ' : '';
            if (
              snap &&
              (((snap.occurrences || []).length > 0) || snap.phase === 'claimed') &&
              snap.draftRev !== undefined
            ) {
              actx.emit('slash/input-insert-text', {
                text: `${lead}${anchorText} `,
                span: { draftRev: snap.draftRev, start: cur.length, end: cur.length }
              });
              return true;
            }
            if (input && typeof input.setDraft === 'function') {
              const next = cur ? `${cur.trimEnd()}\n${anchorText} ` : `${anchorText} `;
              input.setDraft(next);
              return true;
            }
          }
        }
      } catch {}
      if (typeof document === 'undefined') return false;
      // 2. Fallback: visible contenteditable composer outside the Outline panel
      const editables = Array.from(document.querySelectorAll('[contenteditable="true"]'));
      const ce = editables.find(
        (el) =>
          el.offsetParent !== null &&
          !(el.closest && el.closest('.dsh-outline-root'))
      );
      if (ce) {
        try {
          ce.focus();
          const cur = (ce.textContent || '').trim();
          const ok = document.execCommand('insertText', false, `${cur ? '\n' : ''}${anchorText} `);
          if (ok) return true;
        } catch {}
      }
      // 3. Fallback: plain <textarea> composer
      const candidates = Array.from(document.querySelectorAll('textarea'));
      const composer = candidates.find(
        (el) => !el.disabled && !el.readOnly && el.offsetParent !== null && !(el.closest && el.closest('.dsh-outline-root'))
      );
      if (composer) {
        const cur = composer.value || '';
        const next = cur ? `${cur.trimEnd()}\n${anchorText} ` : `${anchorText} `;
        const setter =
          Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value') &&
          Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
        if (setter) setter.call(composer, next);
        else composer.value = next;
        composer.dispatchEvent(new Event('input', { bubbles: true }));
        composer.focus();
        return true;
      }
      return false;
    }

    const TITLE_CLICK_DELAY_MS = 250;
    const CHAT_EXCLUDED_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION']);

    function copyTextFallback(text) {
      if (!text) return;
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).catch(() => {});
        }
      } catch {}
      if (typeof document === 'undefined' || !document.body) return;
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {}
    }

    function normalizeSearchText(s) {
      return String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
    }

    function extractChatNeedles(node) {
      if (!node) return [];
      const seen = new Set();
      const out = [];
      const push = (rawStr, maxLen = 48) => {
        const cleaned = String(rawStr || '').replace(/…+$/g, '').replace(/\s+/g, ' ').trim();
        if (cleaned.length < 2) return;
        const clipped = cleaned.slice(0, maxLen).trim();
        const norm = normalizeSearchText(clipped);
        if (norm.length >= 2 && !seen.has(norm)) {
          seen.add(norm);
          out.push({ raw: clipped, norm });
        }
      };
      const firstUserLine = String(node.userPreview || '')
        .split(/\r?\n+/)
        .map((l) => l.trim())
        .find((l) => l.length >= 2);
      if (firstUserLine) {
        push(firstUserLine, 48);
        if (firstUserLine.length > 28) push(firstUserLine, 24);
      }
      if (node.question) push(node.question, 48);
      if (node.title && !/^Turn #\d+$/i.test(String(node.title).trim())) push(node.title, 48);
      const firstReplyLine = String(node.replyPreview || '')
        .split(/\r?\n+/)
        .map((l) => l.trim())
        .find((l) => l.length >= 2);
      if (firstReplyLine) push(firstReplyLine, 48);
      if (node.conclusion) push(node.conclusion, 40);
      return out;
    }

    function disengageChatScrollFollow(scroller) {
      if (!scroller || typeof scroller.dispatchEvent !== 'function' || typeof Event !== 'function') return;
      try {
        scroller.dispatchEvent(new Event('beforematch', { bubbles: false }));
      } catch {}
    }

    function flashAndScrollChatEl(el) {
      if (!el) return;
      const flow = typeof el.closest === 'function' ? el.closest('[data-chat-flow]') : null;
      const scroller = flow && flow.parentElement;
      if (scroller && typeof scroller.getBoundingClientRect === 'function' && typeof el.getBoundingClientRect === 'function') {
        const alignToEl = () => {
          disengageChatScrollFollow(scroller);
          const elRect = el.getBoundingClientRect();
          const scRect = scroller.getBoundingClientRect();
          const targetTop = Math.max(0, scroller.scrollTop + (elRect.top - scRect.top) - 24);
          scroller.scrollTop = targetTop;
        };
        alignToEl();
        if (el.__dshOlSettleTimer) clearTimeout(el.__dshOlSettleTimer);
        el.__dshOlSettleTimer = setTimeout(() => {
          el.__dshOlSettleTimer = null;
          if (!el.isConnected || !scroller.isConnected) return;
          const delta = Math.abs(el.getBoundingClientRect().top - scroller.getBoundingClientRect().top);
          if (delta > 120) alignToEl();
        }, 160);
      } else if (typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      if (el.classList) {
        el.classList.remove('dsh-ol-chat-flash');
        void el.offsetWidth;
        el.classList.add('dsh-ol-chat-flash');
        if (el.__dshOlFlashTimer) clearTimeout(el.__dshOlFlashTimer);
        el.__dshOlFlashTimer = setTimeout(() => {
          el.classList.remove('dsh-ol-chat-flash');
          el.__dshOlFlashTimer = null;
        }, 1600);
      }
    }

    function findChatTurnEl(turnNum, rootEl) {
      if (typeof document === 'undefined' || !Number.isFinite(turnNum)) return null;
      const selectors = [
        `[data-chat-flow] [data-chat-turn="${turnNum}"]:not([hidden]):not([hidden] *)`,
        `[data-chat-turn="${turnNum}"]:not([hidden]):not([hidden] *)`
      ];
      for (const sel of selectors) {
        const list = typeof document.querySelectorAll === 'function' ? document.querySelectorAll(sel) : [];
        for (let i = 0; i < list.length; i += 1) {
          const el = list[i];
          if (!el) continue;
          if (rootEl && typeof rootEl.contains === 'function' && rootEl.contains(el)) continue;
          if (typeof el.closest === 'function' && el.closest('.dsh-outline-root')) continue;
          if (typeof el.getBoundingClientRect === 'function') {
            const rect = el.getBoundingClientRect();
            if (rect.height > 0 && rect.width > 0) return el;
          } else {
            return el;
          }
        }
      }
      return null;
    }

    async function waitForChatTurnEl(turnNum, rootEl, timeoutMs = 600) {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() <= deadline) {
        const found = findChatTurnEl(turnNum, rootEl);
        if (found) return found;
        await new Promise((r) => setTimeout(r, 50));
      }
      return findChatTurnEl(turnNum, rootEl);
    }

    async function scrollDshChatToNode(target, rootEl, sessionId, getHostCtx) {
      if (typeof document === 'undefined' || !document.body || !target) {
        return { found: false, snippet: '' };
      }
      const needles = extractChatNeedles(target);
      const primarySnippet = (needles[0] && needles[0].raw) || '';

      // 1. Native DSH 0.3.x turnOutline + loadThrough + [data-chat-turn] cross-page jump
      try {
        const hostCtx = typeof getHostCtx === 'function' ? getHostCtx() : null;
        const sessionsSvc = readHostSvc(hostCtx, 'sessions');
        const binding =
          sessionsSvc && sessionId && typeof sessionsSvc.binding === 'function'
            ? sessionsSvc.binding(sessionId)
            : undefined;
        const sess = binding && binding.session;
        const projFace =
          sess && sess.projections && typeof sess.projections.faceOf === 'function'
            ? sess.projections.faceOf('turnOutline')
            : undefined;
        const rawOutline =
          projFace && typeof projFace.getSnapshot === 'function' ? projFace.getSnapshot() : null;
        const entries = Array.isArray(rawOutline) ? rawOutline : [];
        let matchedEntry = null;
        if (entries.length > 0) {
          const promptProbe = normalizeSearchText(target.userPreview || target.title || '').slice(0, 28);
          if (promptProbe.length >= 4) {
            matchedEntry =
              entries.find((e) => {
                const ep = normalizeSearchText(e && e.prompt);
                return ep && (ep.includes(promptProbe) || promptProbe.includes(ep.slice(0, 20)));
              }) || null;
          }
          if (!matchedEntry && Number.isFinite(target.turn)) {
            matchedEntry =
              entries.find((e) => e && e.turn === target.turn) ||
              entries.find((e) => e && e.turn === target.turn - 1) ||
              null;
          }
        }
        const directTurn = (matchedEntry && Number.isFinite(matchedEntry.turn) ? matchedEntry.turn : target.turn);
        let turnEl = findChatTurnEl(directTurn, rootEl);
        if (!turnEl && matchedEntry && Number.isFinite(matchedEntry.seq) && sess && typeof sess.loadThrough === 'function') {
          const preFlow = typeof document.querySelector === 'function' ? document.querySelector('[data-chat-flow]') : null;
          disengageChatScrollFollow(preFlow && preFlow.parentElement);
          await sess.loadThrough(matchedEntry.seq);
          turnEl = await waitForChatTurnEl(matchedEntry.turn, rootEl, 600);
        }
        if (turnEl) {
          flashAndScrollChatEl(turnEl);
          return { found: true, snippet: primarySnippet };
        }
      } catch {}

      if (!needles.length) return { found: false, snippet: '' };

      // 2. Fallback: text search scoped to [data-chat-flow] (never matching the sidebar itself)
      const searchRoot =
        (typeof document.querySelector === 'function' && document.querySelector('[data-chat-flow]')) ||
        document.body;
      const isExcluded = (el) => {
        if (!el) return true;
        if (CHAT_EXCLUDED_TAGS.has(String(el.tagName || '').toUpperCase())) return true;
        if (rootEl && typeof rootEl.contains === 'function' && rootEl.contains(el)) return true;
        if (typeof el.closest === 'function' && el.closest('.dsh-outline-root')) return true;
        return false;
      };
      const isVisible = (el) => {
        if (!el || typeof el.getBoundingClientRect !== 'function') return false;
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      };
      const pickBestMatch = (candidates) => {
        let best = null;
        let bestScore = Infinity;
        for (const el of candidates) {
          const rect = el.getBoundingClientRect();
          const inMain = Boolean(el.closest && el.closest('main, [data-chat-flow]'));
          const preferredPane = inMain || rect.width >= 240;
          const len = (el.textContent || '').length;
          const score = (preferredPane ? 0 : 1000000) + len;
          if (score < bestScore) {
            bestScore = score;
            best = el;
          }
        }
        return best;
      };

      const blockSel = 'p, li, pre, blockquote, h1, h2, h3, h4, article, section, div';
      const fallbackSel = 'p, li, pre, blockquote, h1, h2, h3, h4, article, [data-chat-turn], [data-message-id], [data-role], div';

      for (const needle of needles) {
        let matchedEl = null;
        if (typeof document.createTreeWalker === 'function' && typeof NodeFilter !== 'undefined') {
          const fastCandidates = new Set();
          const walker = document.createTreeWalker(searchRoot, NodeFilter.SHOW_TEXT);
          let txtNode;
          while ((txtNode = walker.nextNode())) {
            const parent = txtNode.parentElement;
            if (!parent || isExcluded(parent)) continue;
            if (!normalizeSearchText(txtNode.nodeValue).includes(needle.norm)) continue;
            const block = (parent.closest && parent.closest(blockSel)) || parent;
            if (block && block !== document.body && !isExcluded(block) && isVisible(block)) {
              fastCandidates.add(block);
            }
          }
          if (fastCandidates.size > 0) matchedEl = pickBestMatch(fastCandidates);
        }
        if (!matchedEl && typeof searchRoot.querySelectorAll === 'function') {
          const fallbackCandidates = [];
          const els = searchRoot.querySelectorAll(fallbackSel);
          for (let i = 0; i < els.length; i += 1) {
            const el = els[i];
            if (el === document.body || isExcluded(el) || !isVisible(el)) continue;
            const rawText = el.textContent || '';
            if (rawText.length > 12000) continue;
            if (normalizeSearchText(rawText).includes(needle.norm)) fallbackCandidates.push(el);
          }
          if (fallbackCandidates.length > 0) matchedEl = pickBestMatch(fallbackCandidates);
        }
        if (matchedEl) {
          flashAndScrollChatEl(matchedEl);
          return { found: true, snippet: needle.raw };
        }
      }
      return { found: false, snippet: primarySnippet };
    }

    function detectSystemLang() {
      if (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang) {
        if (/^zh/i.test(document.documentElement.lang)) return 'zh';
        if (/^en/i.test(document.documentElement.lang)) return 'en';
      }
      if (typeof navigator !== 'undefined' && /^zh/i.test(navigator.language || '')) return 'zh';
      return 'en';
    }

    function buildLocalMarkdown(payload, lens, query, i18n) {
      const nodes = Array.isArray(payload.nodes) ? payload.nodes : [];
      const q = String(query || '').trim().toLowerCase();
      const matches = (node) => {
        if (q) {
          const hay = [
            node.title,
            node.question,
            node.conclusion,
            ...(node.openItems || []),
            ...(node.touchedFiles || [])
          ].join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (lens === 'conclusions') return Boolean(node.question || node.conclusion);
        if (lens === 'open') {
          if (node.isStale) return true;
          if (node.isStatusManual) return isOpenStatus(node.status);
          return Boolean(isOpenStatus(node.status) || (node.openItems && node.openItems.length > 0));
        }
        return true;
      };
      const childrenMap = new Map();
      for (const n of nodes) {
        const k = n.parentId || '__root__';
        if (!childrenMap.has(k)) childrenMap.set(k, []);
        childrenMap.get(k).push(n);
      }
      const subtreeHas = (node) =>
        matches(node) || (childrenMap.get(node.id) || []).some(subtreeHas);
      const lines = [`# ${payload.title || i18n.defaultTitle}`, ''];
      const walk = (node, depth) => {
        if (!subtreeHas(node)) return;
        const ind = '  '.repeat(depth);
        const flags = [];
        const isBranch = node.kind === 'subagent' || node.kind === 'swarm';
        if (node.kind === 'subagent') flags.push(`[${i18n.sub}]`);
        if (node.kind === 'swarm') flags.push(`[${i18n.swarm}]`);
        if (node.isStale) flags.push(`[${i18n.stale}]`);
        else if (node.verifiedByCommand) flags.push('[✓]');
        const label = node.isTopicGroup
          ? node.title
          : isBranch
            ? `↳ ${node.title}`
            : `[${formatTurn(node.turn)}] ${node.title}`;
        lines.push(`${ind}- **${label}** ${flags.join(' ')}`.trimEnd());
        if (node.question) lines.push(`${ind}  - Q: ${node.question}`);
        if (node.conclusion && lens !== 'open') lines.push(`${ind}  - ${i18n.concKind}: ${node.conclusion}`);
        if (lens !== 'conclusions') {
          for (const item of node.openItems || []) lines.push(`${ind}  - ${i18n.openKind}: ${item}`);
        }
        if (lens === 'all' && Array.isArray(node.touchedFiles) && node.touchedFiles.length > 0) {
          lines.push(`${ind}  - Files: ${node.touchedFiles.map((f) => '`' + f + '`').join(', ')}`);
        }
        for (const ch of childrenMap.get(node.id) || []) walk(ch, depth + 1);
      };
      for (const r of childrenMap.get('__root__') || []) walk(r, 0);
      return lines.join('\n');
    }

    // ErrorBoundary prevents any unexpected state error from crashing DSH's slot tree
    class OutlineErrorBoundary extends Component {
      constructor(props) {
        super(props);
        this.state = { hasError: false };
      }
      static getDerivedStateFromError() {
        return { hasError: true };
      }
      render() {
        if (this.state.hasError) {
          return h(
            'div',
            { className: 'dsh-outline-root', style: { padding: '24px', color: '#86847c', fontSize: '12px' } },
            'Outline view temporarily unavailable. Click to retry.',
            h(
              'button',
              {
                className: 'dsh-ol-chip',
                style: { marginTop: '8px', alignSelf: 'flex-start' },
                onClick: () => this.setState({ hasError: false })
              },
              'Retry'
            )
          );
        }
        return this.props.children;
      }
    }

    const CACHE_PREFIX = 'dsh-ol-cache:';

    function readOutlineCache(sessionId) {
      try {
        const raw = window.localStorage.getItem(CACHE_PREFIX + sessionId);
        if (!raw) return null;
        const hit = JSON.parse(raw);
        if (!hit || !hit.payload || !Array.isArray(hit.payload.nodes)) return null;
        return hit;
      } catch {
        return null;
      }
    }

    function writeOutlineCache(sessionId, payload) {
      try {
        const slim = payload && payload.markdown !== undefined
          ? { ...payload, markdown: undefined }
          : payload;
        window.localStorage.setItem(CACHE_PREFIX + sessionId, JSON.stringify({ at: Date.now(), payload: slim }));
      } catch {}
    }

    function AttentionRuler({
      ruler,
      nodes,
      highlightedId,
      lang,
      i18n,
      scrollToEndRef,
      hasInitScrollRef,
      onSelectNode
    }) {
      const sparkRef = useRef(null);
      const items = useMemo(
        () => getRulerItems({ ruler, nodes }),
        [ruler, nodes]
      );

      // Horizontal wheel scrubbing on attention ruler
      useEffect(() => {
        const el = sparkRef.current;
        if (!el || typeof el.addEventListener !== 'function') return undefined;
        const onWheel = (e) => {
          if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
            e.preventDefault();
            el.scrollLeft += e.deltaY;
          }
        };
        el.addEventListener('wheel', onWheel, { passive: false });
        return () => el.removeEventListener('wheel', onWheel);
      }, []);

      // Scroll attention ruler to rightmost latest block when updated
      useEffect(() => {
        const sparkEl = sparkRef.current;
        if (sparkEl && (scrollToEndRef.current || !hasInitScrollRef.current) && items.length > 0) {
          sparkEl.scrollLeft = sparkEl.scrollWidth;
          hasInitScrollRef.current = true;
          scrollToEndRef.current = false;
        }
      }, [ruler, nodes, items.length, scrollToEndRef, hasInitScrollRef]);

      const list = Array.isArray(nodes) ? nodes : [];
      const topicCnt =
        ruler && ruler.stats && Number.isFinite(ruler.stats.topicsCount)
          ? ruler.stats.topicsCount
          : list.filter((n) => !n.parentId).length;
      const realTurnCnt =
        ruler && ruler.stats && Number.isFinite(ruler.stats.realTurnsCount)
          ? ruler.stats.realTurnsCount
          : list.filter((n) => !n.isTopicGroup && n.kind !== 'subagent' && n.kind !== 'swarm').length || list.length;

      return h('div', { className: 'dsh-ol-ruler' },
        h('div', { className: 'dsh-ol-spark', ref: sparkRef },
          items.map((item) => {
            const st = item.status || 'TODO';
            const stMeta = getStatusMeta(st);
            const stLbl = lang === 'zh' ? stMeta.zhLabel : stMeta.label;
            let cls = 'dsh-ol-scell';
            if (item.tone === 'running') cls += ' running';
            else if (item.tone === 'stale') cls += ' stale';
            else if (item.tone === 'open' || (item.tone === 'default' && isOpenStatus(st))) cls += ' open';
            else if (item.tone === 'verified') cls += ' verified';
            else if (item.tone === 'conc') cls += ' conc';
            if (item.isSticky || item.pinned || (item.importance || 0) > 0) cls += ' pin';
            if (highlightedId === item.id) cls += ' active';
            const label = item.isTopicGroup ? item.title : `${formatTurn(item.turn)} ${item.title}`;
            const branchTip = item.branchStatus ? ` · ${item.kind}:${item.branchStatus}` : '';
            const pinTip = (item.isSticky || item.pinned || (item.importance || 0) > 0)
              ? (item.importance ? ` · ★${item.importance}` : ' · pinned')
              : '';
            return h('div', {
              key: item.id,
              'data-dsh-ol-spark': item.id,
              className: cls,
              title: `${label} · ${stLbl}${branchTip}${pinTip} · ${i18n.sparkClickTip}`,
              onClick: () => {
                if (typeof onSelectNode === 'function') onSelectNode(item.id);
              }
            });
          })
        ),
        h('div', { className: 'dsh-ol-ruler__side' },
          h('span', { className: 'dsh-ol-ruler__name' }, i18n.rulerName),
          h('span', { className: 'dsh-ol-rmeta' }, i18n.footer(topicCnt, realTurnCnt))
        )
      );
    }

    function OutlinePanelInner(props) {
      const { sessionId, getSidebarRight, getHostCtx } = props;
      const [lang, setLang] = useState(() => readHostLang(typeof getHostCtx === 'function' ? getHostCtx() : null));
      const [dictVer, setDictVer] = useState(() => localeDictStore.version());
      const i18n = useMemo(() => buildCopy(lang), [lang, dictVer]);

      const cachedHit = useMemo(() => (sessionId ? readOutlineCache(sessionId) : null), [sessionId]);
      const [payload, setPayload] = useState(
        cachedHit
          ? cachedHit.payload
          : { title: '', workspace: '', updatedAt: 0, refined: false, hasUnrefinedTurns: false, parentSession: null, nodes: [], resumeBanner: null }
      );
      const [lens, setLens] = useState('all');
      const [rawQuery, setRawQuery] = useState('');
      const [query, setQuery] = useState('');
      const [detail, setDetail] = useState(2);
      const [collapsed, setCollapsed] = useState({});
      const [expandedMore, setExpandedMore] = useState({});
      const [expandedEv, setExpandedEv] = useState({});
      const [expandedDrawer, setExpandedDrawer] = useState({});
      const [nodeDetail, setNodeDetail] = useState({});
      const [highlightedId, setHighlightedId] = useState(null);
      const [foldAll, setFoldAll] = useState(false);
      const [toast, setToast] = useState('');
      const [menu, setMenu] = useState(null);
      const [statusPicker, setStatusPicker] = useState(null);
      const [busy, setBusy] = useState(false);
      const [refining, setRefining] = useState(false);
      const [forceTheme, setForceTheme] = useState('');

      const rootRef = useRef(null);
      const toastTimerRef = useRef(null);
      const clickTimerRef = useRef({ timer: null, id: null });
      const idleStreakRef = useRef(0);
      const updatedAtRef = useRef((cachedHit && cachedHit.payload && cachedHit.payload.updatedAt) || 0);
      const lastCachedAtRef = useRef((cachedHit && cachedHit.payload && cachedHit.payload.updatedAt) || 0);
      const isPanelVisibleRef = useRef(true);
      const eventDrivenRef = useRef(false);
      const prevSparkCountRef = useRef(getRulerItems(payload).length);
      const userSelectedRef = useRef(false);
      const hasInitScrollRef = useRef(false);
      const scrollRulerEndRef = useRef(false);
      const busyRef = useRef(false);
      const refiningRef = useRef(false);
      const aliveRef = useRef(true);
      const sidRef = useRef(sessionId);

      busyRef.current = busy;
      refiningRef.current = refining;
      sidRef.current = sessionId;

      useEffect(() => {
        ensureStylesMounted();
        aliveRef.current = true;
        return () => { aliveRef.current = false; };
      }, []);

      // Live host locale sync (ctx.locale) + remote locale/{zh,en}.json updates
      useEffect(() => {
        const unsubDict = localeDictStore.subscribe(() => setDictVer(localeDictStore.version()));
        const hostCtx = typeof getHostCtx === 'function' ? getHostCtx() : null;
        const locSvc = readHostSvc(hostCtx, 'locale');
        if (!locSvc) return unsubDict;
        const syncLang = () => setLang(readHostLang(hostCtx));
        syncLang();
        const unsubLoc = typeof locSvc.subscribe === 'function' ? locSvc.subscribe(syncLang) : undefined;
        return () => {
          unsubDict();
          if (typeof unsubLoc === 'function') unsubLoc();
        };
      }, [getHostCtx]);

      // Publish initial cached badge counts so tab title & header button match immediately
      useEffect(() => {
        if (sessionId && cachedHit && cachedHit.payload && Array.isArray(cachedHit.payload.nodes)) {
          sessionMetaStore.publish(sessionId, computeBadgeCounts(cachedHit.payload.nodes));
        }
      }, [sessionId, cachedHit]);

      // Host theme auto-sync (official body[data-ds-dark-theme] first, zero-reflow)
      useEffect(() => {
        if (typeof document === 'undefined') return undefined;
        const syncTheme = () => {
          const docEl = document.documentElement;
          const body = document.body;
          if (body && body.hasAttribute('data-ds-dark-theme')) {
            setForceTheme('');
            return;
          }
          const attr = docEl.getAttribute('data-theme') || (body && body.getAttribute('data-theme'));
          if (attr === 'dark' || attr === 'light') {
            setForceTheme('');
            return;
          }
          if (docEl.classList.contains('dark') || docEl.classList.contains('light')) {
            setForceTheme('');
            return;
          }
          if (typeof getComputedStyle === 'function') {
            const bgVar = getComputedStyle(docEl).getPropertyValue('--background');
            let lum = parseCssColorLuminance(bgVar);
            if (lum === null && body) {
              lum = parseCssColorLuminance(getComputedStyle(body).backgroundColor);
            }
            if (lum !== null) setForceTheme(lum < 0.45 ? 'dark' : 'light');
          }
        };
        syncTheme();
        const mo = new MutationObserver(syncTheme);
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
        if (document.body) {
          mo.observe(document.body, { attributes: true, attributeFilter: ['data-ds-dark-theme', 'data-theme', 'class'] });
        }
        return () => mo.disconnect();
      }, []);

      // Search input debounce (100ms)
      useEffect(() => {
        if (!rawQuery) {
          setQuery('');
          return undefined;
        }
        const t = setTimeout(() => setQuery(rawQuery), 100);
        return () => clearTimeout(t);
      }, [rawQuery]);

      const clearPendingClick = useCallback(() => {
        if (clickTimerRef.current.timer) {
          clearTimeout(clickTimerRef.current.timer);
          clickTimerRef.current.timer = null;
        }
        clickTimerRef.current.id = null;
      }, []);

      useEffect(() => () => clearPendingClick(), [clearPendingClick]);

      const showNotice = useCallback((msg) => {
        setToast(msg);
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => {
          if (aliveRef.current) setToast('');
          toastTimerRef.current = null;
        }, 1800);
      }, []);

      const ingestPayload = useCallback((next) => {
        if (!next || typeof next !== 'object' || !Array.isArray(next.nodes)) return;
        if (next.sessionId && sidRef.current && next.sessionId !== sidRef.current) return;
        const prevCount = prevSparkCountRef.current;
        const nextSpark = getRulerItems(next);
        const latestId = getLatestNodeId(next);
        updatedAtRef.current = next.updatedAt || updatedAtRef.current;
        prevSparkCountRef.current = nextSpark.length;
        setPayload(next);
        if (sidRef.current) {
          sessionMetaStore.publish(sidRef.current, computeBadgeCounts(next.nodes));
          if (!next.updatedAt || next.updatedAt !== lastCachedAtRef.current) {
            lastCachedAtRef.current = next.updatedAt || 0;
            writeOutlineCache(sidRef.current, next);
          }
        }
        setHighlightedId((cur) => {
          const stillExists = nextSpark.some((n) => n.id === cur);
          if (latestId && (!hasInitScrollRef.current || !cur || !stillExists || (!userSelectedRef.current && nextSpark.length > prevCount))) {
            scrollRulerEndRef.current = true;
            return latestId;
          }
          return cur;
        });
      }, []);

      const fetchOutline = useCallback(async (silent = false, { useSince = false } = {}) => {
        if (!sessionId) return null;
        if (!silent) setBusy(true);
        try {
          const qs = new URLSearchParams({ sessionId, sync: '1' });
          if (useSince && updatedAtRef.current > 0) qs.set('since', String(updatedAtRef.current));
          const res = await fetch(apiUrl(`/outline?${qs.toString()}`), { cache: 'no-store' });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data.ok) {
            if (!silent) showNotice(data.error || i18n.failed);
            return null;
          }
          if (!aliveRef.current || sidRef.current !== sessionId) return null;
          if (data.unchanged) {
            idleStreakRef.current += 1;
            return null;
          }
          idleStreakRef.current = 0;
          ingestPayload(data.value);
          return data.value;
        } catch {
          if (!silent) showNotice(i18n.failed);
          return null;
        } finally {
          if (!silent && aliveRef.current) setBusy(false);
        }
      }, [sessionId, ingestPayload, showNotice, i18n]);

      // Report visible session & auto-sync immediately on mount / session switch
      useEffect(() => {
        if (!sessionId) return undefined;
        void fetch(apiUrl('/action'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'seen', sessionId })
        }).catch(() => {});
        void fetchOutline(Boolean(cachedHit), { useSince: false });
        return undefined;
      }, [sessionId]);

      // Track live panel visibility via IntersectionObserver (pause polling while keepMounted & hidden)
      useEffect(() => {
        const el = rootRef.current;
        if (!el || typeof IntersectionObserver !== 'function') {
          isPanelVisibleRef.current = true;
          return undefined;
        }
        const io = new IntersectionObserver(
          (entries) => {
            const visible = entries.some((e) => e.isIntersecting);
            const wasVisible = isPanelVisibleRef.current;
            isPanelVisibleRef.current = visible;
            if (visible && !wasVisible && document.visibilityState === 'visible') {
              idleStreakRef.current = 0;
              void fetchOutline(true, { useSince: true });
            }
          },
          { threshold: 0 }
        );
        io.observe(el);
        return () => io.disconnect();
      }, [fetchOutline]);

      // Event-driven instant sync (running / turnOutline / agentTeam / sessions.list) with 250ms debounce
      useEffect(() => {
        if (!sessionId) return undefined;
        const hostCtx = typeof getHostCtx === 'function' ? getHostCtx() : null;
        const sessionsSvc = readHostSvc(hostCtx, 'sessions');
        if (!sessionsSvc) return undefined;
        const unsubs = [];
        let debounceTimer = null;
        const scheduleSync = () => {
          if (!isPanelVisibleRef.current || (typeof document !== 'undefined' && document.visibilityState !== 'visible')) {
            return;
          }
          if (debounceTimer) clearTimeout(debounceTimer);
          debounceTimer = setTimeout(() => {
            debounceTimer = null;
            if (!aliveRef.current || sidRef.current !== sessionId) return;
            if (!busyRef.current && !refiningRef.current && isPanelVisibleRef.current) {
              idleStreakRef.current = 0;
              void fetchOutline(true, { useSince: true });
            }
          }, 250);
        };
        try {
          const binding = typeof sessionsSvc.binding === 'function' ? sessionsSvc.binding(sessionId) : undefined;
          const sess = binding && binding.session;
          if (sess && typeof sess.subscribe === 'function') {
            let lastRunning = Boolean(sess.getSnapshot && sess.getSnapshot().running);
            unsubs.push(
              sess.subscribe(() => {
                const nowRunning = Boolean(sess.getSnapshot && sess.getSnapshot().running);
                if (nowRunning !== lastRunning) {
                  lastRunning = nowRunning;
                  scheduleSync();
                }
              })
            );
            eventDrivenRef.current = true;
          }
          if (sess && sess.projections && typeof sess.projections.faceOf === 'function') {
            for (const key of ['turnOutline', 'agentTeam']) {
              const face = sess.projections.faceOf(key);
              if (face && typeof face.subscribe === 'function') {
                unsubs.push(face.subscribe(scheduleSync));
                eventDrivenRef.current = true;
              }
            }
          }
          if (sessionsSvc.list && typeof sessionsSvc.list.subscribe === 'function') {
            const readListSig = () => {
              const snap = typeof sessionsSvc.list.getSnapshot === 'function' ? sessionsSvc.list.getSnapshot() : null;
              const row = snap && snap.byId && snap.byId[sessionId];
              return row ? `${row.updatedAt || 0}:${Boolean(row.running)}` : '';
            };
            let prevSig = readListSig();
            unsubs.push(
              sessionsSvc.list.subscribe(() => {
                const nextSig = readListSig();
                if (nextSig !== prevSig) {
                  prevSig = nextSig;
                  scheduleSync();
                }
              })
            );
          }
        } catch {}
        return () => {
          eventDrivenRef.current = false;
          if (debounceTimer) clearTimeout(debounceTimer);
          for (const fn of unsubs) {
            try { if (typeof fn === 'function') fn(); } catch {}
          }
        };
      }, [sessionId, getHostCtx, fetchOutline]);

      // Visibility-gated adaptive polling fallback (5s -> 15s -> 60s when event-driven; 3s -> 8s -> 20s otherwise)
      useEffect(() => {
        if (!sessionId || typeof document === 'undefined') return undefined;
        let timer = null;
        let cancelled = false;
        const nextDelay = () => {
          const s = idleStreakRef.current;
          if (eventDrivenRef.current) {
            if (s >= 10) return 60000;
            if (s >= 3) return 15000;
            return 5000;
          }
          if (s >= 15) return 20000;
          if (s >= 5) return 8000;
          return 3000;
        };
        const stop = () => {
          if (timer) { clearTimeout(timer); timer = null; }
        };
        const schedule = () => {
          stop();
          if (cancelled || document.visibilityState !== 'visible') return;
          timer = setTimeout(async () => {
            timer = null;
            if (cancelled || document.visibilityState !== 'visible') return;
            if (isPanelVisibleRef.current && !busyRef.current && !refiningRef.current) {
              await fetchOutline(true, { useSince: true });
            }
            schedule();
          }, nextDelay());
        };
        const wake = () => {
          if (document.visibilityState === 'visible') {
            if (isPanelVisibleRef.current) {
              idleStreakRef.current = 0;
              void fetchOutline(true, { useSince: true });
            }
            schedule();
          } else {
            stop();
          }
        };
        schedule();
        window.addEventListener('focus', wake);
        document.addEventListener('visibilitychange', wake);
        return () => {
          cancelled = true;
          stop();
          window.removeEventListener('focus', wake);
          document.removeEventListener('visibilitychange', wake);
        };
      }, [sessionId, fetchOutline]);

      const postAction = useCallback(async (action, extra = {}) => {
        if (!sessionId) return null;
        const res = await fetch(apiUrl('/action'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, sessionId, ...extra })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          throw new Error(data.error || `HTTP ${res.status}`);
        }
        if (aliveRef.current && sidRef.current === sessionId) {
          idleStreakRef.current = 0;
          ingestPayload(data.value);
        }
        return data.value;
      }, [sessionId, ingestPayload]);

      const handleRefresh = useCallback(async () => {
        if (!sessionId || busy) return;
        clearPendingClick();
        setBusy(true);
        userSelectedRef.current = false;
        scrollRulerEndRef.current = true;
        try {
          const val =
            !payload.refined || (payload.nodes || []).length === 0
              ? await postAction('backfill')
              : await fetchOutline(true, { useSince: false });
          setNodeDetail({});
          const count = val && Array.isArray(val.nodes) ? val.nodes.length : (payload.nodes || []).length;
          showNotice(i18n.synced(count));
        } catch (err) {
          showNotice((err && err.message) || i18n.failed);
        } finally {
          if (aliveRef.current) setBusy(false);
        }
      }, [sessionId, busy, payload, postAction, fetchOutline, clearPendingClick, showNotice, i18n]);

      const handleDensity = useCallback(() => {
        clearPendingClick();
        setDetail((d) => {
          const next = d === 2 ? 3 : d === 3 ? 1 : 2;
          showNotice(next === 1 ? i18n.detail1 : next === 2 ? i18n.detail2 : i18n.detail3);
          return next;
        });
        setNodeDetail({});
      }, [clearPendingClick, showNotice, i18n]);

      const handleRefine = useCallback(async () => {
        if (!sessionId || refining || busy) return;
        clearPendingClick();
        setRefining(true);
        userSelectedRef.current = false;
        scrollRulerEndRef.current = true;
        showNotice(i18n.refineSent);
        try {
          await postAction('refine');
          setNodeDetail({});
          showNotice(i18n.refineDone);
        } catch (err) {
          showNotice((err && err.message) || i18n.refineFail);
        } finally {
          if (aliveRef.current) setRefining(false);
        }
      }, [sessionId, refining, busy, clearPendingClick, postAction, showNotice, i18n]);

      const markNode = useCallback(async (id, patch) => {
        if (!sessionId) return;
        try {
          await postAction('mark', { id, ...patch });
        } catch (err) {
          showNotice((err && err.message) || i18n.failed);
        }
      }, [sessionId, postAction, showNotice, i18n]);

      const openFileInDsh = useCallback((relOrAbs) => {
        const raw = String(relOrAbs || '').trim();
        if (!raw) return;
        const base = raw.split(/[\\/]/).pop() || raw;
        const right = typeof getSidebarRight === 'function' ? getSidebarRight() : undefined;
        const addr = resolveFileAddress(sessionId, payload.workspace, raw);
        if (right && typeof right.openResource === 'function' && addr) {
          try {
            right.openResource(addr);
            showNotice(i18n.openedFile(base));
            return;
          } catch {}
        }
        copyTextFallback(raw);
        showNotice(i18n.copiedFile);
      }, [sessionId, payload.workspace, getSidebarRight, showNotice, i18n]);

      const openSubagentInDsh = useCallback((branchMeta) => {
        if (!branchMeta) return;
        const childId = branchMeta.sessionId || branchMeta.conversationId || '';
        const right = typeof getSidebarRight === 'function' ? getSidebarRight() : undefined;
        const addr = resolveSubagentAddress(branchMeta, sessionId);
        if (right && typeof right.openResource === 'function' && addr) {
          try {
            right.openResource(addr, { kind: 'subagentchat' });
            return;
          } catch {}
        }
        if (childId) {
          copyTextFallback(childId);
          showNotice(i18n.copiedConvId);
        }
      }, [sessionId, getSidebarRight, showNotice, i18n]);

      useEffect(() => {
        if ((!menu && !statusPicker) || typeof window === 'undefined') return undefined;
        const close = (e) => {
          if (menu && !(e && e.target && e.target.closest && e.target.closest('.dsh-ol-actionbar, .dsh-ol-morebtn'))) {
            setMenu(null);
          }
          if (statusPicker && !(e && e.target && e.target.closest && e.target.closest('.dsh-ol-statuspicker, .dsh-ol-stbtn'))) {
            setStatusPicker(null);
          }
        };
        const onKey = (e) => {
          if (e.key === 'Escape') {
            setMenu(null);
            setStatusPicker(null);
          }
        };
        window.addEventListener('mousedown', close);
        window.addEventListener('keydown', onKey);
        return () => {
          window.removeEventListener('mousedown', close);
          window.removeEventListener('keydown', onKey);
        };
      }, [menu, statusPicker]);

      const nodes = Array.isArray(payload.nodes) ? payload.nodes : [];
      const nonGroupNodes = useMemo(() => nodes.filter((n) => !n.isTopicGroup), [nodes]);
      const countableNodes = nonGroupNodes.length > 0 ? nonGroupNodes : nodes;

      const matchesNode = useCallback(
        (node) => {
          const q = query.trim().toLowerCase();
          if (q) {
            const hay = [
              node.title,
              node.question,
              node.conclusion,
              ...(node.openItems || []),
              ...(node.touchedFiles || [])
            ].join(' ').toLowerCase();
            if (!hay.includes(q)) return false;
          }
          if (lens === 'conclusions') return Boolean(node.question || node.conclusion);
          if (lens === 'open') {
            if (node.isStale) return true;
            if (node.isStatusManual) return isOpenStatus(node.status);
            return Boolean(isOpenStatus(node.status) || (node.openItems && node.openItems.length));
          }
          return true;
        },
        [query, lens]
      );

      const nodeById = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

      const childrenMap = useMemo(() => {
        const m = new Map();
        for (const n of nodes) {
          const pid = n.parentId || '__root__';
          if (!m.has(pid)) m.set(pid, []);
          m.get(pid).push(n);
        }
        return m;
      }, [nodes]);

      const subtreeHasMatch = useCallback(
        (node) => matchesNode(node) || (childrenMap.get(node.id) || []).some(subtreeHasMatch),
        [matchesNode, childrenMap]
      );

      const jumpTo = useCallback(
        (id) => {
          if (!id) return;
          let cur = nodeById.get(id);
          const nextCol = { ...collapsed };
          const nextMore = { ...expandedMore };
          const guard = new Set();
          while (cur && cur.parentId && !guard.has(cur.id)) {
            guard.add(cur.id);
            delete nextCol[cur.parentId];
            nextMore[cur.parentId] = true;
            cur = nodeById.get(cur.parentId);
          }
          setCollapsed(nextCol);
          setExpandedMore(nextMore);
          setHighlightedId(id);
          const latestId = getLatestNodeId(nodes);
          userSelectedRef.current = Boolean(latestId && id !== latestId);
          if (typeof document !== 'undefined') {
            setTimeout(() => {
              const el = document.querySelector(`[data-dsh-ol-node="${id}"]`);
              if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
              const cell = document.querySelector(`[data-dsh-ol-spark="${id}"]`);
              if (cell && cell.scrollIntoView) cell.scrollIntoView({ inline: 'nearest', block: 'nearest' });
            }, 20);
          }
        },
        [nodes, nodeById, collapsed, expandedMore]
      );

      const resolveSourceNode = useCallback(
        (node) => {
          if (!node || !node.isTopicGroup) return node;
          const queue = [...(childrenMap.get(node.id) || [])];
          const visited = new Set([node.id]);
          let firstChild = null;
          let firstRealTurn = null;
          while (queue.length > 0) {
            const cur = queue.shift();
            if (!cur || visited.has(cur.id)) continue;
            visited.add(cur.id);
            if (!firstChild) firstChild = cur;
            const isRealTurn = !cur.isTopicGroup && cur.kind !== 'subagent' && cur.kind !== 'swarm';
            if (isRealTurn) {
              if (cur.userPreview || cur.replyPreview || cur.conclusion) return cur;
              if (!firstRealTurn) firstRealTurn = cur;
            }
            for (const ch of childrenMap.get(cur.id) || []) queue.push(ch);
          }
          return firstRealTurn || firstChild || node;
        },
        [childrenMap]
      );

      const expandNodeFromRuler = useCallback(
        (n) => {
          if (!n) return;
          const id = n.id;
          // Ensure all collapsed or folded-sibling ancestors are unfolded so the node is visible.
          const nextCol = { ...collapsed };
          const nextMore = { ...expandedMore };
          let colChanged = false;
          let moreChanged = false;
          let anc = n.parentId ? nodeById.get(n.parentId) : null;
          const guard = new Set([id]);
          while (anc && !guard.has(anc.id)) {
            guard.add(anc.id);
            if (nextCol[anc.id]) {
              nextCol[anc.id] = false;
              colChanged = true;
            }
            if (!nextMore[anc.id]) {
              nextMore[anc.id] = true;
              moreChanged = true;
            }
            anc = anc.parentId ? nodeById.get(anc.parentId) : null;
          }

          const kids = childrenMap.get(id) || [];
          const hasKids = kids.length > 0;
          const isBranch = n.kind === 'subagent' || n.kind === 'swarm';
          const ov = nodeDetail[id];
          const showDetail = ov === 'open' ? true : ov === 'closed' ? false : detail >= 2;
          const showFull = ov === 'open' ? true : ov === 'closed' ? false : detail >= 3;
          const heading = lens === 'conclusions' && n.question ? n.question : n.title;
          const hasQ = Boolean(n.question && !normTextEq(heading, n.question) && lens !== 'open');
          const hasC = Boolean(n.conclusion && lens !== 'open');
          const hasO = Boolean(Array.isArray(n.openItems) && n.openItems.length > 0 && lens !== 'conclusions');
          const hasFileRow = Boolean(shortFile(n.touchedFiles, (n.commands && n.commands.length) || 0) && lens !== 'conclusions');
          const hasInlineSummary = hasQ || hasC || hasFileRow;
          const hasEvidence =
            (Array.isArray(n.touchedFiles) && n.touchedFiles.length > 0) ||
            (Array.isArray(n.commands) && n.commands.length > 0);
          const hasHiddenOpenItems = !showFull && hasO;
          const hasHiddenEvidence =
            hasEvidence && lens !== 'conclusions' && !expandedEv[id];

          const commitAncestors = () => {
            if (colChanged) setCollapsed(nextCol);
            if (moreChanged) setExpandedMore(nextMore);
          };

          // Step 1: If node has collapsed children, unfold them first.
          if (hasKids && nextCol[id]) {
            nextCol[id] = false;
            colChanged = true;
            if (!n.isTopicGroup && !showDetail) {
              setNodeDetail((p) => ({ ...p, [id]: 'open' }));
            }
            commitAncestors();
            return;
          }

          // Step 2: If node is currently collapsed (no inline detail & drawer closed), expand it.
          if (!expandedDrawer[id] && !showDetail && !n.isTopicGroup) {
            if (hasInlineSummary) {
              setNodeDetail((p) => ({ ...p, [id]: 'open' }));
            } else if (hasDrawerContent(n)) {
              setNodeDetail((p) => ({ ...p, [id]: 'open' }));
              setExpandedDrawer((p) => ({ ...p, [id]: true }));
            }
            commitAncestors();
            return;
          }

          // Step 3: Already expanded — progressively reveal more information, never collapse.
          if (hasKids && kids.length > MAX_SHOWN && !nextMore[id]) {
            nextMore[id] = true;
            moreChanged = true;
            commitAncestors();
            return;
          }

          if (!expandedDrawer[id] && !n.isTopicGroup) {
            if (hasHiddenOpenItems || hasHiddenEvidence) {
              setNodeDetail((p) => ({ ...p, [id]: 'open' }));
              if (hasHiddenEvidence) setExpandedEv((p) => ({ ...p, [id]: true }));
              commitAncestors();
              return;
            }
            if (hasDrawerContent(n)) {
              setNodeDetail((p) => ({ ...p, [id]: 'open' }));
              setExpandedDrawer((p) => ({ ...p, [id]: true }));
              commitAncestors();
              return;
            }
          }
          // Already at maximum expansion: keep expanded as-is.
          commitAncestors();
        },
        [collapsed, expandedMore, nodeById, childrenMap, nodeDetail, detail, lens, expandedEv, expandedDrawer]
      );

      const toggleNodeFold = useCallback(
        (node) => {
          if (!node) return;
          const kids = (childrenMap.get(node.id) || []).filter(subtreeHasMatch);
          if (kids.length > 0) {
            const willExpand = Boolean(collapsed[node.id]);
            setCollapsed((p) => ({ ...p, [node.id]: !willExpand }));
            setExpandedDrawer((p) => ({ ...p, [node.id]: false }));
            if (!node.isTopicGroup) {
              setNodeDetail((p) => ({ ...p, [node.id]: willExpand ? 'open' : 'closed' }));
            }
          } else {
            const ov = nodeDetail[node.id];
            const showDetail = ov === 'open' ? true : ov === 'closed' ? false : detail >= 2;
            const showFull = ov === 'open' ? true : ov === 'closed' ? false : detail >= 3;
            const isBranch = node.kind === 'subagent' || node.kind === 'swarm';
            const heading = lens === 'conclusions' && node.question ? node.question : node.title;
            const hasQ = Boolean(node.question && !normTextEq(heading, node.question) && lens !== 'open');
            const hasC = Boolean(node.conclusion && lens !== 'open');
            const hasO = Boolean(Array.isArray(node.openItems) && node.openItems.length > 0 && lens !== 'conclusions');
            const hasFileRow = Boolean(shortFile(node.touchedFiles, (node.commands && node.commands.length) || 0) && lens !== 'conclusions');
            const isLeafOpen =
              Boolean(expandedDrawer[node.id]) ||
              (showDetail && (hasQ || hasC || hasFileRow)) ||
              (showFull && hasO);
            if (isLeafOpen) {
              setExpandedDrawer((p) => ({ ...p, [node.id]: false }));
              setExpandedEv((p) => ({ ...p, [node.id]: false }));
              setNodeDetail((p) => ({ ...p, [node.id]: 'closed' }));
            } else if (hasQ || hasC || hasO || hasFileRow) {
              setExpandedDrawer((p) => ({ ...p, [node.id]: false }));
              setNodeDetail((p) => ({ ...p, [node.id]: 'open' }));
            } else if (hasDrawerContent(node)) {
              setExpandedDrawer((p) => ({ ...p, [node.id]: true }));
            }
          }
          const latestId = getLatestNodeId(nodes);
          userSelectedRef.current = Boolean(latestId && node.id !== latestId);
          setHighlightedId(node.id);
        },
        [childrenMap, subtreeHasMatch, collapsed, expandedDrawer, nodeDetail, detail, lens, nodes]
      );

      const handleDoubleClickNode = useCallback(
        async (node) => {
          if (!node) return;
          if (
            (node.kind === 'subagent' || node.kind === 'swarm') &&
            node.branchMeta &&
            (node.branchMeta.sessionId || node.branchMeta.conversationId)
          ) {
            setHighlightedId(node.id);
            openSubagentInDsh(node.branchMeta);
            return;
          }
          const target = resolveSourceNode(node);
          const res = await scrollDshChatToNode(target, rootRef.current, sessionId, getHostCtx);
          if (!aliveRef.current || sidRef.current !== sessionId) return;
          if (res.found) {
            setHighlightedId(target.id);
            showNotice(i18n.jumpedChat);
          } else if (res.snippet) {
            copyTextFallback(res.snippet);
            setExpandedDrawer((p) => ({ ...p, [target.id]: true }));
            jumpTo(target.id);
            showNotice(i18n.jumpFallbackCopied);
          } else {
            if (hasDrawerContent(target)) setExpandedDrawer((p) => ({ ...p, [target.id]: true }));
            jumpTo(target.id);
            showNotice(i18n.noOriginalText);
          }
        },
        [resolveSourceNode, openSubagentInDsh, sessionId, getHostCtx, showNotice, i18n, jumpTo]
      );

      const handleQuote = useCallback(
        (node, kindLabel, detailText) => {
          const trail = [];
          let cur = node;
          const guard = new Set();
          while (cur && !guard.has(cur.id)) {
            guard.add(cur.id);
            trail.unshift(cur.isTopicGroup ? cur.title : `${formatTurn(cur.turn)} ${cur.title}`);
            cur = cur.parentId ? nodeById.get(cur.parentId) : null;
          }
          const anchor = detailText
            ? `[${i18n.prefix} ${trail.join(' / ')} — ${kindLabel}: ${detailText}]`
            : `[${i18n.prefix} ${trail.join(' / ')}]`;
          const quoteMeta = {
            label: node.isTopicGroup ? i18n.prefix : formatTurn(node.turn),
            title: node.title,
            detail: trail.length > 1 ? trail.join(' / ') : '',
            body: detailText || node.conclusion || ''
          };
          prefillDshComposer(anchor, sessionId, getHostCtx, quoteMeta);
          showNotice(i18n.quotedMsg);
        },
        [nodeById, i18n, showNotice, sessionId, getHostCtx]
      );

      function renderNode(node, depth) {
        const ov = nodeDetail[node.id];
        const showDetail = ov === 'open' ? true : ov === 'closed' ? false : detail >= 2;
        const showFull = ov === 'open' ? true : ov === 'closed' ? false : detail >= 3;
        const isBranch = node.kind === 'subagent' || node.kind === 'swarm';
        const bm = node.branchMeta || null;
        const kids = (childrenMap.get(node.id) || []).filter(subtreeHasMatch);
        const branchKidCount = kids.filter((k) => k.kind === 'subagent' || k.kind === 'swarm').length;
        const hasKids = kids.length > 0;
        const isCol = Boolean(collapsed[node.id]);
        const isDrawerOpen = Boolean(expandedDrawer[node.id]);
        const direct = matchesNode(node);
        const dimCls = !direct && (lens !== 'all' || query.trim()) ? ' dim' : '';
        const hiCls = highlightedId === node.id ? ' hi' : '';
        const branchCls = isBranch ? ' branch' : '';

        const heading = lens === 'conclusions' && node.question ? node.question : node.title;
        const fHint = shortFile(node.touchedFiles, (node.commands && node.commands.length) || 0);
        const nodeStatus = node.status || 'TODO';
        const stInfo = getStatusMeta(nodeStatus);
        const stLabel = lang === 'zh' ? stInfo.zhLabel : stInfo.label;
        const isFire = Boolean(node.statusAt && Date.now() - node.statusAt < FIRE_MS);
        const stickyKidsCount = hasKids ? kids.filter(stickyNode).length : 0;
        const hiddenKidsCount = hasKids && isCol ? kids.length - stickyKidsCount : 0;

        const badgeEls = [];
        if (hiddenKidsCount > 0) {
          const fcLabel = branchKidCount === hiddenKidsCount ? `↳ ${hiddenKidsCount}` : `+${hiddenKidsCount}`;
          badgeEls.push(
            h('button', {
              key: 'fc',
              className: 'dsh-ol-mark folded',
              title: i18n.foldedCountTip(hiddenKidsCount),
              onClick: (e) => {
                e.stopPropagation();
                clearPendingClick();
                setCollapsed((p) => ({ ...p, [node.id]: false }));
              },
              onDoubleClick: (e) => { e.stopPropagation(); clearPendingClick(); }
            }, fcLabel)
          );
        }
        if (isBranch) {
          badgeEls.push(
            h('span', {
              key: 'br',
              className: `dsh-ol-mark ${node.kind === 'swarm' ? 'swarm' : 'sub'}`,
              title: node.kind === 'swarm' ? i18n.swarm : i18n.sub
            }, node.kind === 'swarm' ? ICON_SWARM() : ICON_SUBAGENT())
          );
          if (bm && bm.taskId && bm.role) {
            badgeEls.push(h('span', { key: 'role', className: 'dsh-ol-mark model', title: bm.role }, bm.role));
          }
          if (bm && bm.blocked) {
            badgeEls.push(h('span', { key: 'blk', className: 'dsh-ol-mark stale' }, i18n.blockedTag));
          }
          if (bm && bm.model) {
            badgeEls.push(h('span', { key: 'mod', className: 'dsh-ol-mark model' }, bm.model));
          }
        }
        if (showDetail && !showFull && Array.isArray(node.openItems) && node.openItems.length > 0 && lens !== 'conclusions') {
          badgeEls.push(
            h('span', { key: 'oc', className: 'dsh-ol-mark opencnt', title: i18n.open }, OPEN_RING_SVG(), String(node.openItems.length))
          );
        }
        if (!isBranch && showDetail) {
          if (node.isStale) {
            badgeEls.push(h('span', { key: 'st', className: 'dsh-ol-mark stale', title: i18n.stale }, ICON_STALE()));
          } else if (node.verifiedByCommand) {
            badgeEls.push(h('span', { key: 'ok', className: 'dsh-ol-mark ok', title: i18n.verifiedTip }, '✓'));
          }
        }

        const openConvBtn =
          isBranch && bm && (bm.sessionId || bm.conversationId)
            ? h('button', {
                className: 'dsh-ol-openbtn',
                title: i18n.openConvFull,
                'aria-label': i18n.openConvFull,
                onClick: (e) => {
                  e.stopPropagation();
                  clearPendingClick();
                  openSubagentInDsh(bm);
                },
                onDoubleClick: (e) => { e.stopPropagation(); clearPendingClick(); }
              }, ICON_EXTERNAL())
            : null;

        const detailEls = [];
        if (!isDrawerOpen) {
          if (showDetail && fHint && lens !== 'conclusions') {
            detailEls.push(
              h('div', { key: 'files', className: 'dsh-ol-sblock dsh-ol-sfiles' },
                h('button', {
                  className: 'dsh-ol-fbtn',
                  title: fHint,
                  onClick: (e) => {
                    e.stopPropagation();
                    clearPendingClick();
                    setExpandedEv((p) => ({ ...p, [node.id]: !p[node.id] }));
                  },
                  onDoubleClick: (e) => { e.stopPropagation(); clearPendingClick(); }
                }, ICON_FILE(), h('span', null, fHint))
              )
            );
            if (expandedEv[node.id] && ((node.touchedFiles && node.touchedFiles.length) || (node.commands && node.commands.length))) {
              const evRows = [];
              (node.touchedFiles || []).forEach((f) => {
                const isSt = (node.staleFiles || []).includes(f);
                evRows.push(h('button', {
                  key: `f-${f}`,
                  className: `dsh-ol-evfile${isSt ? ' stale' : ''}`,
                  title: f,
                  onClick: (e) => { e.stopPropagation(); openFileInDsh(f); }
                }, `${isSt ? '! ' : ''}${f}`));
              });
              (node.commands || []).forEach((c, idx) => {
                evRows.push(h('div', { key: `c-${idx}` }, `${c.isOk ? '✓' : '×'} $ ${c.command}`));
              });
              detailEls.push(h('div', { key: 'ev', className: 'dsh-ol-evbox' }, evRows));
            }
          }
          if (showDetail && node.question && !normTextEq(heading, node.question) && lens !== 'open') {
            detailEls.push(h('div', { key: 'q', className: 'dsh-ol-sblock dsh-ol-sq' }, h('span', null, node.question)));
          }
          if (showDetail && node.conclusion && lens !== 'open') {
            detailEls.push(
              h('div', { key: 'c', className: `dsh-ol-sblock dsh-ol-sconc${node.isStale ? ' stale' : ''}` }, h('span', null, node.conclusion))
            );
          }
          if (showFull && Array.isArray(node.openItems) && node.openItems.length > 0 && lens !== 'conclusions') {
            node.openItems.forEach((item, idx) => {
              detailEls.push(
                h('div', { key: `o-${idx}`, className: 'dsh-ol-sblock' },
                  h('span', { className: 'dsh-ol-sopen' }, OPEN_RING_SVG(), h('span', null, item))
                )
              );
            });
          }
        } else {
          const drawerParts = [];
          if (node.userPreview) {
            drawerParts.push(h('div', { key: 'dp' },
              h('div', { className: 'dsh-ol-drawer-label' }, i18n.drawerPrompt),
              h('div', { className: 'dsh-ol-drawer-text' }, node.userPreview)
            ));
          }
          const replyText = node.replyPreview || node.conclusion || '';
          if (replyText) {
            drawerParts.push(h('div', { key: 'dr' },
              h('div', { className: 'dsh-ol-drawer-label' }, i18n.drawerReply),
              h('div', { className: 'dsh-ol-drawer-text reply' }, replyText)
            ));
          }
          if (Array.isArray(node.openItems) && node.openItems.length > 0) {
            node.openItems.forEach((item, idx) => {
              drawerParts.push(h('div', { key: `do-${idx}`, className: 'dsh-ol-sblock' },
                h('span', { className: 'dsh-ol-sopen' }, OPEN_RING_SVG(), h('span', null, item))
              ));
            });
          }
          if (Array.isArray(node.touchedFiles) && node.touchedFiles.length > 0) {
            drawerParts.push(h('div', { key: 'df' },
              h('div', { className: 'dsh-ol-drawer-label' }, i18n.drawerFiles),
              h('div', { className: 'dsh-ol-evbox' }, node.touchedFiles.map((f) => {
                const isSt = (node.staleFiles || []).includes(f);
                const base = String(f).split(/[\\/]/).pop();
                return h('button', {
                  key: f,
                  className: `dsh-ol-evfile${isSt ? ' stale' : ''}`,
                  title: f,
                  onClick: (e) => { e.stopPropagation(); openFileInDsh(f); }
                }, `${isSt ? '! ' : ''}${base}${f !== base ? ` · ${f}` : ''}`);
              }))
            ));
          }
          if (Array.isArray(node.commands) && node.commands.length > 0) {
            drawerParts.push(h('div', { key: 'dc' },
              h('div', { className: 'dsh-ol-drawer-label' }, i18n.drawerCmds),
              h('div', { className: 'dsh-ol-evbox' }, node.commands.map((c, idx) =>
                h('div', { key: idx }, `${c.isOk ? '✓' : '×'} $ ${c.command}`)
              ))
            ));
          }
          const drawerBtns = [
            h('button', {
              key: 'q', className: 'dsh-ol-chip icon', title: i18n.quote, 'aria-label': i18n.quote,
              onClick: (e) => { e.stopPropagation(); handleQuote(node, '', ''); }
            }, ICON_QUOTE()),
            h('button', {
              key: 'p', className: `dsh-ol-chip icon${node.pinned ? ' on' : ''}`,
              title: node.pinned ? i18n.unpin : i18n.pin, 'aria-label': node.pinned ? i18n.unpin : i18n.pin,
              onClick: (e) => { e.stopPropagation(); void markNode(node.id, { pinned: !node.pinned }); }
            }, ICON_PIN())
          ];
          if (isBranch && bm && (bm.sessionId || bm.conversationId)) {
            drawerBtns.push(h('button', {
              key: 'oc', className: 'dsh-ol-openbtn', title: i18n.openConvFull, 'aria-label': i18n.openConvFull,
              onClick: (e) => { e.stopPropagation(); openSubagentInDsh(bm); }
            }, ICON_EXTERNAL()));
          }
          drawerParts.push(h('div', { key: 'da', className: 'dsh-ol-drawer-actions' }, drawerBtns));
          detailEls.push(h('div', { key: 'drawer', className: 'dsh-ol-drawer' }, drawerParts));
        }

        let kidsBlock = null;
        if (hasKids) {
          const stickyKids = kids.filter(stickyNode);
          const restKids = kids.filter((k) => !stickyNode(k));
          if (isCol) {
            kidsBlock = stickyKids.length
              ? h('div', { className: 'dsh-ol-kids pinned-only' }, stickyKids.map((k) => renderNode(k, depth + 1)))
              : null;
          } else {
            const showAll = Boolean(expandedMore[node.id]) || kids.length <= MAX_SHOWN;
            const recentRestIds = new Set(restKids.slice(-MAX_SHOWN).map((k) => k.id));
            const visibleKids = showAll ? kids : kids.filter((k) => stickyNode(k) || recentRestIds.has(k.id));
            const hiddenCnt = !showAll ? kids.length - visibleKids.length : 0;
            kidsBlock = h(
              'div',
              { className: 'dsh-ol-kids' },
              hiddenCnt > 0
                ? h('button', {
                    className: 'dsh-ol-more',
                    onClick: () => setExpandedMore((p) => ({ ...p, [node.id]: true }))
                  }, i18n.more(hiddenCnt))
                : kids.length > MAX_SHOWN && visibleKids.length === kids.length
                  ? h('button', {
                      className: 'dsh-ol-more',
                      onClick: () => setExpandedMore((p) => ({ ...p, [node.id]: false }))
                    }, i18n.less)
                  : null,
              visibleKids.map((k) => renderNode(k, depth + 1))
            );
          }
        }

        const abHeading = node.isTopicGroup ? node.title : `${formatTurn(node.turn)} ${node.title}`;
        return h(
          'div',
          { key: node.id, 'data-dsh-ol-node': node.id, className: `dsh-ol-nwrap${depth === 0 ? ' root' : ''}` },
          h(
            'div',
            {
              className: `dsh-ol-ncard${dimCls}${hiCls}${branchCls}${stickyNode(node) ? ' pinned' : ''}`,
              onContextMenu: (e) => {
                e.preventDefault();
                e.stopPropagation();
                setStatusPicker(null);
                setMenu({ id: node.id });
              }
            },
            h(
              'div',
              {
                className: 'dsh-ol-nhead',
                title: isBranch && bm && (bm.sessionId || bm.conversationId) ? i18n.branchRowTip : i18n.titleRowTip,
                onClick: (e) => {
                  if (e.detail >= 2) { clearPendingClick(); return; }
                  if (e.detail === 0) { clearPendingClick(); toggleNodeFold(node); return; }
                  const prevId = clickTimerRef.current.id;
                  clearPendingClick();
                  if (prevId && prevId !== node.id) {
                    const prevNode = nodeById.get(prevId);
                    if (prevNode) toggleNodeFold(prevNode);
                  }
                  clickTimerRef.current.id = node.id;
                  clickTimerRef.current.timer = setTimeout(() => {
                    clickTimerRef.current.timer = null;
                    clickTimerRef.current.id = null;
                    toggleNodeFold(node);
                  }, TITLE_CLICK_DELAY_MS);
                },
                onDoubleClick: (e) => {
                  e.preventDefault();
                  clearPendingClick();
                  handleDoubleClickNode(node);
                }
              },
              h('button', {
                className: 'dsh-ol-stbtn',
                style: { color: stInfo.color },
                title: i18n.statusTip(stLabel),
                'aria-label': stLabel,
                onClick: (e) => {
                  e.stopPropagation();
                  clearPendingClick();
                  if (e.shiftKey) {
                    setStatusPicker(null);
                    void markNode(node.id, { status: nextStatus(nodeStatus) });
                  } else {
                    setMenu(null);
                    setStatusPicker((cur) => (cur === node.id ? null : node.id));
                  }
                },
                onDoubleClick: (e) => { e.stopPropagation(); clearPendingClick(); }
              }, renderStatusSvgEl(nodeStatus, isFire, 14)),
              node.isTopicGroup ? null : h('span', { className: 'dsh-ol-tnum' }, isBranch ? '↳' : formatTurn(node.turn)),
              h('span', { className: `dsh-ol-ntitle${depth === 0 ? ' root' : ''}${nodeStatus === 'CANCELLED' ? ' cancelled' : ''}` }, heading),
              h('span', { className: 'dsh-ol-badges' }, badgeEls),
              openConvBtn,
              stickyNode(node)
                ? h('span', {
                    className: 'dsh-ol-mark pin',
                    title: node.importance ? `${i18n.importance} ${node.importance}` : i18n.pin
                  }, node.importance ? '★'.repeat(node.importance) : '◉')
                : null,
              h('button', {
                className: 'dsh-ol-morebtn',
                title: i18n.moreMenu,
                onClick: (e) => {
                  e.stopPropagation();
                  clearPendingClick();
                  setStatusPicker(null);
                  setMenu((m) => (m && m.id === node.id ? null : { id: node.id }));
                },
                onDoubleClick: (e) => { e.stopPropagation(); clearPendingClick(); }
              }, '…')
            ),
            statusPicker === node.id
              ? h('div', { className: 'dsh-ol-statuspicker', onClick: (e) => e.stopPropagation() },
                  h('div', { className: 'dsh-ol-sthead' },
                    h('span', { className: 'dsh-ol-sttitle' }, `${i18n.statusPickerTitle} · ${stLabel}`),
                    h('span', { style: { display: 'inline-flex', gap: '4px' } },
                      node.isStatusManual
                        ? h('button', {
                            className: 'dsh-ol-chip',
                            onClick: (e) => { e.stopPropagation(); setStatusPicker(null); void markNode(node.id, { status: '' }); }
                          }, i18n.statusAuto)
                        : null,
                      h('button', {
                        className: 'dsh-ol-chip icon',
                        'aria-label': 'Close',
                        onClick: (e) => { e.stopPropagation(); setStatusPicker(null); }
                      }, '×')
                    )
                  ),
                  STATUS_GROUPS.map((group, gi) =>
                    h('div', { key: gi, className: 'dsh-ol-strow' },
                      group.map((stKey) => {
                        const meta = getStatusMeta(stKey);
                        const lbl = lang === 'zh' ? meta.zhLabel : meta.label;
                        return h('button', {
                          key: stKey,
                          className: `dsh-ol-stchip${nodeStatus === stKey ? ' on' : ''}`,
                          title: meta.label,
                          onClick: (e) => { e.stopPropagation(); setStatusPicker(null); void markNode(node.id, { status: stKey }); }
                        }, h('span', { style: { color: meta.color, display: 'inline-flex' } }, renderStatusSvgEl(stKey, false, 12)), h('span', null, lbl));
                      })
                    )
                  )
                )
              : null,
            menu && menu.id === node.id
              ? (() => {
                  const chip = (key, content, run, active, tip, isIcon) =>
                    h('button', {
                      key,
                      className: `dsh-ol-chip${isIcon ? ' icon' : ''}${active ? ' on' : ''}`,
                      title: tip,
                      'aria-label': tip,
                      onClick: (e) => { e.stopPropagation(); run(); setMenu(null); }
                    }, content);
                  return h('div', { className: 'dsh-ol-actionbar', onClick: (e) => e.stopPropagation() },
                    h('span', { className: 'dsh-ol-ab-title' }, abHeading),
                    chip('status', h('span', { style: { color: stInfo.color, display: 'inline-flex' } }, renderStatusSvgEl(nodeStatus, false, 12)), () => setStatusPicker(node.id), false, stLabel, true),
                    chip('pin', ICON_PIN(), () => void markNode(node.id, { pinned: !node.pinned }), Boolean(node.pinned), node.pinned ? i18n.unpin : i18n.pin, true),
                    chip('i0', '0', () => void markNode(node.id, { importance: 0 }), (node.importance || 0) === 0, i18n.impNone, false),
                    chip('i1', '★', () => void markNode(node.id, { importance: 1 }), node.importance === 1, i18n.imp1, false),
                    chip('i2', '★★', () => void markNode(node.id, { importance: 2 }), node.importance === 2, i18n.imp2, false),
                    chip('i3', '★★★', () => void markNode(node.id, { importance: 3 }), node.importance === 3, i18n.imp3, false),
                    chip('quote', ICON_QUOTE(), () => handleQuote(node, '', ''), false, i18n.quote, true),
                    hasKids ? chip('fold', isCol ? ICON_UNFOLD_ONE() : ICON_FOLD_ONE(), () => setCollapsed((p) => ({ ...p, [node.id]: !p[node.id] })), false, isCol ? i18n.unfold : i18n.fold, true) : null,
                    chip('x', '×', () => {}, false, 'Close', true)
                  );
                })()
              : null,
            detailEls.length > 0 ? h('div', { className: 'dsh-ol-details' }, detailEls) : null
          ),
          kidsBlock
        );
      }

      const concCnt = countableNodes.filter((n) => Boolean(n.question || n.conclusion)).length;
      const openCnt = countableNodes.filter((n) =>
        Boolean(
          n.isStale ||
            (n.isStatusManual
              ? isOpenStatus(n.status)
              : isOpenStatus(n.status) || (n.openItems && n.openItems.length))
        )
      ).length;
      const roots = (childrenMap.get('__root__') || []).filter(subtreeHasMatch);
      const rb = payload.resumeBanner;
      const realTurnCnt =
        nodes.filter((n) => !n.isTopicGroup && n.kind !== 'subagent' && n.kind !== 'swarm').length || nodes.length;
      const topicCnt = nodes.filter((n) => !n.parentId).length;

      return h(
        'div',
        {
          className: 'dsh-outline-root',
          ref: rootRef,
          'data-force-theme': forceTheme || undefined,
          style: { position: 'relative' }
        },
        h('div', { className: 'dsh-ol-top' },
          h('div', { className: 'dsh-ol-titlebar' },
            h('div', { className: 'dsh-ol-title' }, payload.title || i18n.defaultTitle),
            h('div', { className: 'dsh-ol-actions' },
              h('button', {
                className: `dsh-ol-ibtn${busy ? ' busy' : ''}`,
                title: i18n.refresh,
                'aria-label': i18n.refresh,
                disabled: !sessionId || busy,
                onClick: () => void handleRefresh()
              }, ICON_REFRESH()),
              h('button', {
                className: 'dsh-ol-ibtn',
                title: i18n.densityTip,
                'aria-label': i18n.densityTip,
                disabled: !sessionId,
                onClick: handleDensity
              }, detail === 1 ? ICON_DENSITY_1() : detail === 2 ? ICON_DENSITY_2() : ICON_DENSITY_3()),
              sessionId && nodes.length > 0
                ? h('button', {
                    className: `dsh-ol-ibtn${refining ? ' refining' : ''}${!payload.refined || payload.hasUnrefinedTurns ? ' accent' : ''}`,
                    title: refining ? i18n.refining : i18n.refine,
                    'aria-label': refining ? i18n.refining : i18n.refine,
                    disabled: busy || refining,
                    onClick: () => void handleRefine()
                  }, ICON_REFINE())
                : null,
              h('button', {
                className: 'dsh-ol-ibtn',
                title: lang === 'zh' ? '复制 Markdown' : 'Copy Markdown',
                'aria-label': 'Copy Markdown',
                onClick: () => {
                  copyTextFallback(buildLocalMarkdown(payload, lens, query, i18n));
                  showNotice(i18n.copiedMd);
                }
              }, ICON_MD()),
              h('button', {
                className: 'dsh-ol-ibtn',
                title: foldAll ? i18n.unfold : i18n.fold,
                'aria-label': foldAll ? i18n.unfold : i18n.fold,
                onClick: () => {
                  clearPendingClick();
                  const next = !foldAll;
                  setFoldAll(next);
                  if (next) {
                    const allRoots = {};
                    nodes.filter((n) => !n.parentId).forEach((n) => { allRoots[n.id] = true; });
                    setCollapsed(allRoots);
                  } else {
                    setCollapsed({});
                  }
                }
              }, foldAll ? ICON_UNFOLD_ALL() : ICON_FOLD_ALL())
            )
          ),
          payload.parentSession && payload.parentSession.sessionId
            ? h('div', { className: 'dsh-ol-parentbar' },
                h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '5px', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
                  ICON_SUBAGENT(),
                  h('span', null, payload.parentSession.label || i18n.sub)
                ),
                h('button', {
                  className: 'dsh-ol-openbtn',
                  title: i18n.backToParent,
                  'aria-label': i18n.backToParent,
                  onClick: () => {
                    copyTextFallback(payload.parentSession.sessionId);
                    showNotice(i18n.copiedConvId);
                  }
                }, ICON_EXTERNAL())
              )
            : null,
          detail >= 2 && rb && (rb.activeTopic || rb.latestConclusion || rb.openAnchor)
            ? h('div', { className: 'dsh-ol-resume' },
                rb.activeTopic
                  ? h('div', { className: 'dsh-ol-rrow', title: i18n.topic, onClick: () => jumpTo(rb.activeTopic.nodeId) },
                      h('span', { className: 'dsh-ol-rtag' }, ICON_TOPIC()),
                      h('span', { className: 'dsh-ol-rval strong' }, rb.activeTopic.isTopicGroup ? rb.activeTopic.title : `${formatTurn(rb.activeTopic.turn)}  ${rb.activeTopic.title}`)
                    )
                  : null,
                rb.latestConclusion
                  ? h('div', { className: 'dsh-ol-rrow', title: i18n.decided, onClick: () => jumpTo(rb.latestConclusion.nodeId) },
                      h('span', { className: 'dsh-ol-rtag' }, ICON_DECIDED()),
                      h('span', { className: 'dsh-ol-rval' }, rb.latestConclusion.text)
                    )
                  : null,
                rb.openAnchor
                  ? h('div', { className: 'dsh-ol-rrow', title: rb.openAnchor.kind === 'stale' ? i18n.staleTag : i18n.pending, onClick: () => jumpTo(rb.openAnchor.nodeId) },
                      h('span', { className: `dsh-ol-rtag${rb.openAnchor.kind === 'stale' ? ' warn' : ''}` }, rb.openAnchor.kind === 'stale' ? ICON_STALE() : ICON_OPEN()),
                      h('span', { className: 'dsh-ol-rval' }, `${formatTurn(rb.openAnchor.turn)}  ${rb.openAnchor.text}`)
                    )
                  : null
              )
            : null,
          h('div', { className: 'dsh-ol-controls' },
            h('div', { className: 'dsh-ol-lenses', role: 'tablist' },
              h('button', { className: `dsh-ol-lbtn${lens === 'all' ? ' active' : ''}`, title: i18n.all, 'aria-label': i18n.all, onClick: () => setLens('all') }, ICON_LENS_ALL(), h('span', { className: 'dsh-ol-lcnt' }, countableNodes.length)),
              h('button', { className: `dsh-ol-lbtn${lens === 'conclusions' ? ' active' : ''}`, title: i18n.conc, 'aria-label': i18n.conc, onClick: () => setLens('conclusions') }, ICON_DECIDED(), h('span', { className: 'dsh-ol-lcnt' }, concCnt)),
              h('button', { className: `dsh-ol-lbtn${lens === 'open' ? ' active' : ''}`, title: i18n.open, 'aria-label': i18n.open, onClick: () => setLens('open') }, ICON_OPEN(), h('span', { className: 'dsh-ol-lcnt' }, openCnt))
            ),
            h('div', { className: 'dsh-ol-searchwrap' },
              h('span', { className: 'dsh-ol-searchicon' }, ICON_SEARCH()),
              h('input', {
                type: 'search',
                className: 'dsh-ol-search',
                value: rawQuery,
                placeholder: '/',
                title: i18n.search,
                onChange: (e) => setRawQuery(e.target.value || '')
              })
            )
          )
        ),
        h('div', { className: 'dsh-ol-scroll' },
          nodes.length === 0
            ? h('div', { className: 'dsh-ol-empty' }, i18n.empty)
            : roots.length === 0
              ? h('div', { className: 'dsh-ol-empty' }, i18n.noMatch)
              : roots.map((r) => renderNode(r, 0))
        ),
        h(AttentionRuler, {
          ruler: payload.ruler,
          nodes,
          highlightedId,
          lang,
          i18n,
          scrollToEndRef: scrollRulerEndRef,
          hasInitScrollRef,
          onSelectNode: (id) => {
            const n = nodeById.get(id);
            if (!n) return;
            expandNodeFromRuler(n);
            const latestId = getLatestNodeId(payload);
            userSelectedRef.current = Boolean(latestId && n.id !== latestId);
            setHighlightedId(n.id);
            const label = n.isTopicGroup ? n.title : `${formatTurn(n.turn)} ${n.title}`;
            if (typeof document !== 'undefined') {
              setTimeout(() => {
                const el = document.querySelector(`[data-dsh-ol-node="${n.id}"]`);
                if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                const cell = document.querySelector(`[data-dsh-ol-spark="${n.id}"]`);
                if (cell && cell.scrollIntoView) cell.scrollIntoView({ inline: 'nearest', block: 'nearest' });
              }, 20);
            }
            showNotice(label);
          }
        }),
        toast ? h('div', { className: 'dsh-ol-toast' }, toast) : null
      );
    }

    function SafeOutlineTab(props) {
      return h(OutlineErrorBoundary, { key: props.sessionId }, h(OutlinePanelInner, props));
    }

    function useSessionBadgeMeta(sessionId) {
      const [meta, setMeta] = useState(() => sessionMetaStore.get(sessionId));
      useEffect(() => {
        setMeta(sessionMetaStore.get(sessionId));
        return sessionMetaStore.subscribe(() => setMeta(sessionMetaStore.get(sessionId)));
      }, [sessionId]);
      return meta;
    }

    function useDictVersion() {
      const [ver, setVer] = useState(() => localeDictStore.version());
      useEffect(() => localeDictStore.subscribe(() => setVer(localeDictStore.version())), []);
      return ver;
    }

    function OutlineTabTitle(props) {
      const meta = useSessionBadgeMeta(props && props.sessionId);
      const dictVer = useDictVersion();
      const hostCtx = props && typeof props.getHostCtx === 'function' ? props.getHostCtx() : null;
      const tabLabel = useMemo(() => buildCopy(readHostLang(hostCtx)).tabTitle, [hostCtx, dictVer]);
      const count = meta.staleCount > 0 ? meta.staleCount : meta.openCount;
      return h(
        'span',
        { className: 'dsh-ol-tabtitle' },
        tabLabel,
        count > 0
          ? h('span', { className: `dsh-ol-tabbadge${meta.staleCount > 0 ? ' warn' : ''}` }, String(count))
          : null
      );
    }

    function OutlineHeaderButton(props) {
      const sid = props && props.sessionId;
      const meta = useSessionBadgeMeta(sid);
      const dictVer = useDictVersion();
      const hostCtx = props && typeof props.getHostCtx === 'function' ? props.getHostCtx() : null;
      const label = useMemo(() => buildCopy(readHostLang(hostCtx)).toggleShortcut, [hostCtx, dictVer]);
      useEffect(() => { ensureStylesMounted(); }, []);
      return h(
        'button',
        {
          type: 'button',
          className: 'dsh-ol-hdr-btn',
          title: meta.staleCount > 0 ? `${label} (${meta.staleCount})` : label,
          'aria-label': label,
          onClick: () => {
            if (props && typeof props.onToggle === 'function') props.onToggle(sid);
          }
        },
        h(
          'svg',
          { width: 15, height: 15, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' },
          h('line', { x1: 2.5, y1: 4, x2: 13.5, y2: 4 }),
          h('line', { x1: 5, y1: 8, x2: 13.5, y2: 8 }),
          h('line', { x1: 5, y1: 12, x2: 11.5, y2: 12 })
        ),
        meta.staleCount > 0 ? h('span', { className: 'dsh-ol-hdr-dot' }) : null
      );
    }

    // Cordis Browser Plugin Entry
    const inject = ['sidebarRightTabs', 'slots'];

    function apply(ctx) {
      let localeDisposer = null;
      const registerHostLocale = () => {
        const locSvc = readHostSvc(ctx, 'locale');
        if (!locSvc || typeof locSvc.register !== 'function') return;
        try {
          if (typeof localeDisposer === 'function') {
            try { localeDisposer(); } catch {}
            localeDisposer = null;
          }
          const disp = locSvc.register('outlineSidebar', {
            zh: localeDictStore.get('zh'),
            en: localeDictStore.get('en')
          });
          if (typeof disp === 'function') {
            localeDisposer = disp;
          }
        } catch {}
      };
      registerHostLocale();
      if (typeof ctx.effect === 'function') {
        ctx.effect(() => () => {
          if (typeof localeDisposer === 'function') {
            try { localeDisposer(); } catch {}
            localeDisposer = null;
          }
        });
      }

      if (typeof fetch === 'function') {
        void fetch(apiUrl('locale'))
          .then((r) => (r && r.ok ? r.json() : null))
          .then((res) => {
            if (res && res.ok && res.value) {
              localeDictStore.merge(res.value);
              registerHostLocale();
            }
          })
          .catch(() => {});
      }

      const getSidebarRight = () => readHostSvc(ctx, 'sidebarRight');

      const toggleOutlineTab = (targetOrSessionId) => {
        const sr = getSidebarRight();
        if (!sr) return;
        try {
          const expanded = typeof sr.isExpanded === 'function' ? Boolean(sr.isExpanded()) : false;
          const active = typeof sr.active === 'function' ? sr.active() : undefined;
          if (active && active.kind === 'outline') {
            if (typeof sr.toggleExpanded === 'function') sr.toggleExpanded();
            return;
          }
          if (
            targetOrSessionId &&
            typeof targetOrSessionId === 'object' &&
            typeof sr.openTabFromTarget === 'function'
          ) {
            sr.openTabFromTarget('outline', targetOrSessionId);
          } else if (typeof targetOrSessionId === 'string' && targetOrSessionId && typeof sr.openTabIn === 'function') {
            sr.openTabIn(targetOrSessionId, 'outline');
          } else if (typeof sr.openTab === 'function') {
            sr.openTab('outline');
          }
          if (typeof sr.isExpanded === 'function' && !sr.isExpanded() && typeof sr.toggleExpanded === 'function') {
            sr.toggleExpanded();
          } else if (!expanded && typeof sr.isExpanded !== 'function' && typeof sr.toggleExpanded === 'function') {
            sr.toggleExpanded();
          }
        } catch {}
      };

      const registerShortcut = (shortcutSvc) => {
        if (!shortcutSvc || typeof shortcutSvc.register !== 'function') return;
        return shortcutSvc.register({
          id: 'outline.toggle',
          label: () => buildCopy(readHostLang(ctx)).toggleShortcut,
          aliases: ['outline', 'cognitive map', '会话大纲'],
          defaults: {
            'desktop:macos': { code: 'KeyO', modifiers: ['primary', 'shift'] },
            'desktop:windows': { code: 'KeyO', modifiers: ['primary', 'shift'] },
            'desktop:linux': { code: 'KeyO', modifiers: ['primary', 'shift'] },
            'web:macos': { code: 'KeyO', modifiers: ['primary', 'alt', 'shift'] },
            'web:windows': { code: 'KeyO', modifiers: ['primary', 'alt', 'shift'] }
          },
          regions: ['page', 'editable', 'terminal'],
          modals: [],
          resolve: ({ target: element }) => {
            const sr = getSidebarRight();
            const target = sr && typeof sr.commandTarget === 'function' ? sr.commandTarget(element) : undefined;
            if (!target) {
              return {
                status: 'blocked',
                reason: buildCopy(readHostLang(ctx)).noActiveSession
              };
            }
            return { status: 'handled', run: () => toggleOutlineTab(target) };
          }
        });
      };

      if (typeof ctx.inject === 'function') {
        ctx.inject(['shortcuts'], (subCtx) => {
          const disp = registerShortcut(readHostSvc(subCtx, 'shortcuts'));
          if (typeof disp === 'function' && typeof subCtx.effect === 'function') {
            subCtx.effect(() => disp);
          }
        });
      } else {
        const directShortcuts = readHostSvc(ctx, 'shortcuts');
        if (directShortcuts) ctx.effect(() => registerShortcut(directShortcuts));
      }

      ctx.effect(() => ctx.sidebarRightTabs.register({
        id: PLUGIN_ID,
        kind: 'outline',
        keepMounted: true,
        title: () => buildCopy(readHostLang(ctx)).tabTitle,
        guide: [{
          id: 'outline',
          order: 90,
          commandId: 'outline.toggle',
          title: () => buildCopy(readHostLang(ctx)).guideTitle,
          description: () => buildCopy(readHostLang(ctx)).guideDescription
        }]
      }));

      ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
        {
          name: 'sidebar.right.pane.tab',
          key: PLUGIN_ID,
          inject: (sessionId) => ({ sessionId, getSidebarRight, getHostCtx: () => ctx })
        },
        SafeOutlineTab
      )));

      ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab.title', () => ctx.slots.register(
        {
          name: 'sidebar.right.pane.tab.title',
          key: PLUGIN_ID,
          inject: (sessionId) => ({ sessionId, getHostCtx: () => ctx })
        },
        OutlineTabTitle
      )));

      ctx.effect(() => ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register(
        {
          name: 'conversation.session.header.utilities',
          id: `${PLUGIN_ID}:header`,
          order: 80,
          inject: (sessionId) => ({ sessionId, getHostCtx: () => ctx, onToggle: toggleOutlineTab })
        },
        OutlineHeaderButton
      )));
    }

    return {
      name: PLUGIN_ID,
      inject,
      apply,
      SafeOutlineTab,
      COPY_STRINGS,
      default: { name: PLUGIN_ID, inject, apply }
    };
  }

  if (typeof window !== 'undefined' && window.__ModuleLoader__ && typeof window.__ModuleLoader__.load === 'function') {
    window.__ModuleLoader__.load({
      id: PLUGIN_ID,
      factory: createPluginFactory
    });
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { id: PLUGIN_ID, createPluginFactory };
  }
})();
