// DeepSeek Harness (dsh) Browser Client Bundle
// Format: CJS factory inside `window.__ModuleLoader__.load({ id, factory })`
// External dependencies restricted strictly to guaranteed DSH platform seeds (`react`).

(function () {
  const PLUGIN_ID = 'dsh-plugin-outline-sidebar';
  const CLIENT_BUILD = '1.8.4';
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
        --dsh-ol-border: #e9e7df;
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
        --dsh-ol-err: #c8635f;
        --dsh-ol-err-soft: rgba(200, 99, 95, 0.06);
        --dsh-ol-mark-bg: rgba(197, 146, 91, 0.24);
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
        container-type: inline-size;
        container-name: dsh-ol-shell;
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
          --dsh-ol-tree: #2e2e2b;
          --dsh-ol-text: #e6e5e0;
          --dsh-ol-conc: #cecdc6;
          --dsh-ol-sec: #989790;
          --dsh-ol-muted: #76756f;
          --dsh-ol-faint: #464541;
          --dsh-ol-ok: #7e9681;
          --dsh-ol-warn: #c5925b;
          --dsh-ol-warn-soft: rgba(197, 146, 91, 0.09);
          --dsh-ol-warn-border: rgba(197, 146, 91, 0.30);
          --dsh-ol-err: #d2736f;
          --dsh-ol-err-soft: rgba(200, 99, 95, 0.09);
          --dsh-ol-mark-bg: rgba(197, 146, 91, 0.32);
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
        --dsh-ol-tree: #2e2e2b;
        --dsh-ol-text: #e6e5e0;
        --dsh-ol-conc: #cecdc6;
        --dsh-ol-sec: #989790;
        --dsh-ol-muted: #76756f;
        --dsh-ol-faint: #464541;
        --dsh-ol-ok: #7e9681;
        --dsh-ol-warn: #c5925b;
        --dsh-ol-warn-soft: rgba(197, 146, 91, 0.09);
        --dsh-ol-warn-border: rgba(197, 146, 91, 0.30);
        --dsh-ol-err: #d2736f;
        --dsh-ol-err-soft: rgba(200, 99, 95, 0.09);
        --dsh-ol-mark-bg: rgba(197, 146, 91, 0.32);
      }
      .dsh-outline-root * { box-sizing: border-box; }
      .dsh-ol-top { flex-shrink: 0; padding: 12px 14px 9px; border-bottom: 1px solid var(--dsh-ol-border); background: var(--dsh-ol-bg); }
      .dsh-ol-titlebar { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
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
      .dsh-ol-updatebar { display: flex; align-items: center; justify-content: space-between; gap: 6px; background: var(--dsh-ol-warn-soft); border: 1px solid var(--dsh-ol-warn-border); border-radius: 5px; padding: 4px 8px; margin-bottom: 7px; font-size: 11px; line-height: 1.35; color: var(--dsh-ol-text); }
      .dsh-ol-updateleft { display: inline-flex; align-items: center; gap: 6px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsh-ol-warn); font-weight: 500; }
      .dsh-ol-updatedot { width: 6px; height: 6px; border-radius: 50%; background: var(--dsh-ol-warn); flex-shrink: 0; }
      .dsh-ol-updateacts { display: inline-flex; align-items: center; gap: 3px; flex-shrink: 0; }
      .dsh-ol-updatebtn { border: 1px solid var(--dsh-ol-warn-border); background: transparent; color: var(--dsh-ol-warn); font-family: inherit; font-size: 10px; line-height: 1.2; height: 19px; padding: 0 6px; border-radius: 3px; cursor: pointer; white-space: nowrap; transition: background 0.12s ease, color 0.12s ease; }
      .dsh-ol-updatebtn:hover { background: var(--dsh-ol-elevated); color: var(--dsh-ol-text); }
      .dsh-ol-updatebtn.close { border-color: transparent; padding: 0 4px; font-size: 12px; color: var(--dsh-ol-muted); }
      .dsh-ol-updatebtn.close:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); }
      .dsh-ol-parentbar { display: flex; align-items: center; justify-content: space-between; gap: 8px; background: var(--dsh-ol-elevated); border: 1px solid var(--dsh-ol-border); border-radius: 5px; padding: 5px 9px; margin-bottom: 8px; font-size: 11px; color: var(--dsh-ol-sec); }
      .dsh-ol-resume { background: var(--dsh-ol-elevated); border: 1px solid transparent; border-radius: 6px; padding: 5px 8px; margin-bottom: 8px; display: flex; flex-direction: column; gap: 1px; }
      .dsh-ol-resume.d1 { padding: 3px 8px; gap: 0; }
      .dsh-ol-resume.d3 .dsh-ol-rval { white-space: normal; overflow: visible; text-overflow: clip; }
      .dsh-ol-rrow { display: grid; grid-template-columns: 16px minmax(0, 1fr); align-items: center; gap: 6px; font-size: 11.5px; line-height: 1.45; cursor: pointer; border-radius: 3px; padding: 2px 4px; margin: 0 -4px; }
      .dsh-ol-rrow:hover { background: var(--dsh-ol-hover); }
      button.dsh-ol-rrow { border: none; background: transparent; width: calc(100% + 8px); text-align: left; font-family: inherit; color: inherit; }
      .dsh-ol-rtag { color: var(--dsh-ol-muted); display: inline-flex; align-items: center; justify-content: center; }
      .dsh-ol-rtag.warn { color: var(--dsh-ol-warn); }
      .dsh-ol-rtag.gate { color: var(--dsh-ol-err); }
      .dsh-ol-rtag.open { color: #b39a3e; }
      .dsh-ol-rtag.pin { color: var(--dsh-ol-warn); }
      .dsh-ol-rtag.pin svg { width: 11px; height: 11px; display: block; }
      .dsh-ol-rrow.pins-row { cursor: default; }
      .dsh-ol-rrow.pins-row:hover { background: transparent; }
      .dsh-ol-pinpills { display: flex; align-items: center; gap: 4px; min-width: 0; overflow-x: auto; scrollbar-width: none; }
      .dsh-ol-pinpills::-webkit-scrollbar { display: none; }
      .dsh-ol-pinpill { flex-shrink: 0; max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; border: 1px solid var(--dsh-ol-warn-border); background: var(--dsh-ol-warn-soft); color: var(--dsh-ol-warn); font-family: inherit; font-size: 10.5px; line-height: 1.3; padding: 1px 6px; border-radius: 999px; cursor: pointer; transition: background 0.12s ease, color 0.12s ease; }
      .dsh-ol-pinpill:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); }
      .dsh-ol-rval { color: var(--dsh-ol-sec); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .dsh-ol-rval.strong { color: var(--dsh-ol-text); font-weight: 550; }
      .dsh-ol-controls { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
      .dsh-ol-lenses { display: flex; align-items: center; gap: 2px; flex-shrink: 0; }
      .dsh-ol-lbtn { border: none; background: transparent; color: var(--dsh-ol-muted); font-family: inherit; font-size: 11px; height: 25px; padding: 0 6px; border-radius: 4px; cursor: pointer; display: inline-flex; align-items: center; gap: 3px; transition: color 0.12s ease, background 0.12s ease; }
      .dsh-ol-lbtn:hover { color: var(--dsh-ol-sec); }
      .dsh-ol-lbtn.active { background: var(--dsh-ol-elevated); color: var(--dsh-ol-text); font-weight: 500; }
      .dsh-ol-lcnt { font-size: 10px; color: var(--dsh-ol-muted); font-family: ui-monospace, Menlo, monospace; }
      .dsh-ol-searchwrap { position: relative; flex: 1; max-width: 145px; min-width: 56px; display: flex; align-items: center; }
      .dsh-ol-searchicon { position: absolute; left: 7px; color: var(--dsh-ol-muted); pointer-events: none; display: inline-flex; }
      .dsh-ol-search { width: 100%; height: 25px; background: transparent; border: 1px solid var(--dsh-ol-border); color: var(--dsh-ol-text); border-radius: 4px; padding: 0 8px 0 22px; font-size: 11.5px; outline: none; transition: border-color 0.12s ease, background 0.12s ease; }
      .dsh-ol-search::placeholder { color: var(--dsh-ol-muted); }
      .dsh-ol-search:focus { background: var(--dsh-ol-elevated); border-color: var(--dsh-ol-border-strong); }
      .dsh-ol-ffbar { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-top: 7px; padding: 3px 8px; border-radius: 4px; background: var(--dsh-ol-warn-soft); border: 1px solid var(--dsh-ol-warn-border); font-family: ui-monospace, Menlo, monospace; font-size: 10.5px; color: var(--dsh-ol-warn); }
      .dsh-ol-ffbar span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .dsh-ol-ffbar button { border: none; background: transparent; color: var(--dsh-ol-warn); cursor: pointer; font-size: 12px; line-height: 1; padding: 0 2px; flex-shrink: 0; }
      .dsh-ol-scroll { flex: 1; overflow-y: auto; padding: 8px 8px 20px; contain: layout style; }
      .dsh-ol-empty { text-align: center; padding: 40px 16px; color: var(--dsh-ol-muted); font-size: 12px; }
      .dsh-ol-time-div { display: flex; align-items: center; gap: 8px; margin: 10px 0 6px; color: var(--dsh-ol-muted); font-family: ui-monospace, Menlo, monospace; font-size: 9.5px; opacity: 0.78; user-select: none; }
      .dsh-ol-time-div::before, .dsh-ol-time-div::after { content: ''; flex: 1; height: 1px; background: var(--dsh-ol-border); }
      .dsh-ol-nwrap { margin-bottom: 2px; }
      .dsh-ol-nwrap.root { padding-top: 10px; margin-top: 13px; border-top: 1px solid var(--dsh-ol-border); }
      .dsh-ol-nwrap.root:first-child { padding-top: 2px; margin-top: 0; border-top: none; }
      .dsh-ol-nwrap.root.open-kids > .dsh-ol-ncard { position: sticky; top: 0; z-index: 5; background: var(--dsh-ol-bg); border: none; border-bottom: 1px solid var(--dsh-ol-border); border-radius: 0; margin: 0 -8px; padding: 6px 8px; }
      .dsh-ol-nwrap.root.open-kids > .dsh-ol-ncard:hover { background: var(--dsh-ol-elevated); }
      .dsh-ol-nwrap.root.open-kids > .dsh-ol-ncard.hi { background: var(--dsh-ol-active); }
      .dsh-ol-kids { margin-left: 5px; padding-left: 9px; border-left: 1px solid var(--dsh-ol-tree); margin-top: 3px; transition: border-color 0.14s ease; }
      .dsh-ol-kids.branch-group { border-left-style: dashed; }
      .dsh-ol-kids.active-path { border-left-color: color-mix(in srgb, var(--path-color, var(--dsh-ol-border-strong)) 55%, transparent); border-left-width: 1px; padding-left: 9px; }
      .dsh-ol-ncard { position: relative; border-radius: 5px; padding: 4px 4px 4px 5px; margin: 0 -4px; border: 1px solid transparent; contain: layout style; transition: background 0.12s ease, opacity 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease; }
      .dsh-ol-ncard:focus { outline: none; }
      .dsh-ol-ncard:focus-visible { outline: none; box-shadow: inset 0 0 0 1px var(--dsh-ol-border-strong); }
      .dsh-ol-ncard.d1 { padding: 3px 4px; }
      .dsh-ol-ncard.d1 .dsh-ol-ntitle { font-size: 12px; line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 1; -webkit-box-orient: vertical; overflow: hidden; }
      .dsh-ol-ncard.d1 .dsh-ol-ntitle.root { font-size: 12.5px; font-weight: 600; }
      .dsh-ol-ncard.d1 .dsh-ol-tnum { font-size: 10px; opacity: 0.65; }
      .dsh-ol-ncard.d1.completed { opacity: 0.82; }
      .dsh-ol-ncard.d1.completed.pinned { opacity: 1; }
      .dsh-ol-ncard.d1.compacted { opacity: 0.78; }
      .dsh-ol-ncard.d1.completed:hover, .dsh-ol-ncard.d1.completed.hi, .dsh-ol-ncard.d1.compacted:hover, .dsh-ol-ncard.d1.compacted.hi { opacity: 1; }
      .dsh-ol-ncard.d2 { padding: 6px 5px; }
      .dsh-ol-ncard.d2 .dsh-ol-ntitle { font-size: 12.5px; font-weight: 480; line-height: 1.45; }
      .dsh-ol-ncard.d3 { padding: 8px 7px; margin: 2px -4px; background: var(--dsh-ol-elevated); border-color: var(--dsh-ol-border); }
      .dsh-ol-ncard.d3 .dsh-ol-ntitle { font-size: 13px; font-weight: 560; line-height: 1.45; }
      .dsh-ol-ncard.d3 .dsh-ol-evbox { margin-top: 4px; padding-top: 6px; }
      .dsh-ol-ncard:hover { background: var(--dsh-ol-hover); }
      .dsh-ol-ncard.hi { background: var(--dsh-ol-active); }
      .dsh-ol-ncard.dim { opacity: 0.36; }
      .dsh-ol-ncard.dim:hover { opacity: 0.92; }
      .dsh-ol-ncard.urgent, .dsh-ol-ncard.br-running { background: var(--dsh-ol-err-soft); border-color: rgba(200, 99, 95, 0.24); }
      .dsh-ol-ncard.d3.urgent, .dsh-ol-ncard.d3.br-running { background: var(--dsh-ol-err-soft); border-color: rgba(200, 99, 95, 0.28); }
      .dsh-ol-ncard.urgent:hover, .dsh-ol-ncard.br-running:hover { background: var(--dsh-ol-hover); }
      .dsh-ol-ncard.urgent.hi, .dsh-ol-ncard.br-running.hi { background: var(--dsh-ol-active); }
      .dsh-ol-ncard.file-linked { box-shadow: inset 0 0 0 1px var(--dsh-ol-warn-border); background: var(--dsh-ol-warn-soft); }
      .dsh-ol-ncard.minor-done .dsh-ol-ntitle { color: var(--dsh-ol-sec); font-weight: 400; }
      .dsh-ol-ncard.branch { margin-left: 0; }
      .dsh-ol-nhead { display: flex; align-items: flex-start; gap: 4px; cursor: pointer; user-select: none; -webkit-user-select: none; }
      .dsh-ol-foldbtn { width: 14px; height: 18px; margin-top: 1px; border: none; background: transparent; color: var(--dsh-ol-muted); border-radius: 3px; padding: 0; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; cursor: pointer; transition: background 0.12s ease, color 0.12s ease; }
      .dsh-ol-foldbtn:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); }
      .dsh-ol-leafbullet { width: 14px; height: 18px; margin-top: 1px; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
      .dsh-ol-leafbullet::before { content: ''; width: 4px; height: 4px; border-radius: 50%; background: var(--dsh-ol-border-strong); transition: background 0.12s ease; }
      .dsh-ol-ncard:hover .dsh-ol-leafbullet::before, .dsh-ol-ncard.d2 .dsh-ol-leafbullet::before, .dsh-ol-ncard.d3 .dsh-ol-leafbullet::before { background: var(--dsh-ol-muted); }
      .dsh-ol-stbtn { width: 18px; height: 18px; margin-top: 1px; border: none; background: transparent; border-radius: 4px; padding: 0; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; cursor: pointer; transition: background 0.12s ease, transform 0.12s ease; }
      .dsh-ol-stbtn:hover { background: var(--dsh-ol-active); transform: scale(1.08); }
      .dsh-ol-st-svg { display: block; flex-shrink: 0; }
      .dsh-ol-st-svg * { transform-box: view-box; transform-origin: 12px 12px; }
      .dsh-ol-st-svg .spin { animation: dsh-ol-st-spin 1.6s linear infinite; }
      @keyframes dsh-ol-st-spin { to { transform: rotate(360deg); } }
      .dsh-ol-st-svg.fire .draw { stroke-dasharray: 1; animation: dsh-ol-st-draw 0.4s ease-out both; }
      .dsh-ol-st-svg.fire .draw.slash { animation-delay: 0.5s; }
      @keyframes dsh-ol-st-draw { from { stroke-dashoffset: 1; opacity: 0; } 25% { opacity: 1; } to { stroke-dashoffset: 0; opacity: 1; } }
      .dsh-ol-st-svg.fire .seg { animation: dsh-ol-st-seg 0.3s ease-out both; animation-delay: calc((var(--i) + 1) * 0.1s); }
      @keyframes dsh-ol-st-seg { from { opacity: 0; } to { opacity: 1; } }
      .dsh-ol-tnum { margin-top: 2px; font-family: ui-monospace, Menlo, monospace; font-size: 10.5px; color: var(--dsh-ol-muted); flex-shrink: 0; min-width: 22px; }
      .dsh-ol-tnum.branch-glyph { min-width: auto; margin-right: 1px; }
      .dsh-ol-ntitle { font-size: 12.5px; font-weight: 450; color: var(--dsh-ol-text); flex: 1; min-width: 0; cursor: pointer; line-height: 1.45; word-break: break-word; }
      .dsh-ol-ntitle.root { font-weight: 600; font-size: 13px; letter-spacing: -0.01em; }
      .dsh-ol-ntitle.clamped { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
      .dsh-ol-ntitle.cancelled { text-decoration: line-through; opacity: 0.58; }
      mark.dsh-ol-match { background: var(--dsh-ol-mark-bg); color: inherit; border-radius: 2px; padding: 0 1px; }
      .dsh-ol-badges { display: inline-flex; align-items: center; gap: 4px; flex-shrink: 0; margin-top: 2px; }
      .dsh-ol-badges:empty { display: none; }
      .dsh-ol-fbtn { border: none; background: transparent; color: var(--dsh-ol-muted); font-family: ui-monospace, Menlo, monospace; font-size: 10px; line-height: 1.4; cursor: pointer; padding: 0; max-width: 100%; display: inline-flex; align-items: center; gap: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dsh-ol-fbtn svg { flex-shrink: 0; opacity: 0.8; }
      .dsh-ol-fbtn span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dsh-ol-fbtn:hover { color: var(--dsh-ol-text); text-decoration: underline; }
      .dsh-ol-artbtn { border: none; background: transparent; color: var(--dsh-ol-sec); font-family: ui-monospace, Menlo, monospace; font-size: 10px; line-height: 1.4; cursor: pointer; padding: 0; max-width: 100%; min-width: 0; text-align: left; display: inline-flex; align-items: center; gap: 3px; overflow: hidden; }
      .dsh-ol-artbtn svg { flex-shrink: 0; }
      .dsh-ol-artbtn span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
      .dsh-ol-artbtn:hover { color: var(--dsh-ol-text); text-decoration: underline; }
      .dsh-ol-cmdinline { font-family: ui-monospace, Menlo, monospace; font-size: 9.5px; display: inline-flex; align-items: center; gap: 3px; color: var(--dsh-ol-muted); }
      .dsh-ol-cmdinline .sep { opacity: 0.5; margin-right: 1px; }
      .dsh-ol-cmdinline .ok { color: var(--dsh-ol-ok); font-weight: 500; }
      .dsh-ol-cmdinline .bad { color: var(--dsh-ol-err); font-weight: 550; }
      .dsh-ol-cmdinline .pfx { opacity: 0.65; margin-right: 1px; }
      .dsh-ol-mark { font-family: ui-monospace, Menlo, monospace; font-size: 9.5px; line-height: 1.35; white-space: nowrap; display: inline-flex; align-items: center; gap: 2px; }
      .dsh-ol-mark.ok { color: var(--dsh-ol-ok); font-size: 10.5px; }
      .dsh-ol-mark.pin { color: var(--dsh-ol-warn); opacity: 0.92; display: inline-flex; align-items: center; justify-content: center; }
      .dsh-ol-mark.pin svg { width: 10px; height: 10px; display: block; }
      .dsh-ol-mark.imp { color: var(--dsh-ol-warn); font-size: 9.5px; opacity: 0.78; }
      .dsh-ol-mark.progress { color: var(--dsh-ol-muted); font-size: 10px; padding: 0 1px; }
      .dsh-ol-mark.progress.done { color: var(--dsh-ol-ok); opacity: 0.85; }
      .dsh-ol-mark.worktree { color: var(--dsh-ol-muted); font-size: 9.5px; opacity: 0.82; }
      .dsh-ol-mark.elapsed { color: var(--dsh-ol-err); font-size: 9.5px; }
      .dsh-ol-mark.wakeup { color: var(--dsh-ol-ok); font-size: 9.5px; gap: 3px; }
      .dsh-ol-wakeupdot { width: 5px; height: 5px; border-radius: 50%; background: var(--dsh-ol-ok); animation: dsh-ol-pulse 2s ease-in-out infinite; }
      .dsh-ol-mark.model { color: var(--dsh-ol-muted); font-size: 9.5px; opacity: 0.85; }
      .dsh-ol-mark.stale { color: var(--dsh-ol-warn); background: var(--dsh-ol-warn-soft); border: 1px solid var(--dsh-ol-warn-border); padding: 1px 3px; border-radius: 3px; }
      .dsh-ol-stalebtn { color: var(--dsh-ol-warn); background: transparent; border: none; padding: 0 2px; font-family: ui-monospace, Menlo, monospace; font-size: 9.5px; cursor: pointer; display: inline-flex; align-items: center; gap: 2px; opacity: 0.9; }
      .dsh-ol-stalebtn:hover { opacity: 1; text-decoration: underline; }
      .dsh-ol-stalebtn .ref { opacity: 0.7; }
      .dsh-ol-ncard:hover .dsh-ol-stalebtn .ref, .dsh-ol-ncard.hi .dsh-ol-stalebtn .ref { opacity: 1; }
      .dsh-ol-mark.opencnt { color: var(--dsh-ol-warn); opacity: 0.92; padding: 0 2px; }
      .dsh-ol-mark.folded { color: var(--dsh-ol-muted); background: transparent; border: 1px solid var(--dsh-ol-border); padding: 0 4px; border-radius: 3px; line-height: 1.45; font-size: 9.5px; cursor: pointer; }
      .dsh-ol-mark.folded:hover { border-color: var(--dsh-ol-border-strong); color: var(--dsh-ol-text); }
      .dsh-ol-openbtn { border: none; background: transparent; color: var(--dsh-ol-muted); width: 18px; height: 18px; padding: 0; border-radius: 3px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; margin-top: 1px; opacity: 0; transition: opacity 0.12s ease, background 0.12s ease, color 0.12s ease; }
      .dsh-ol-openbtn:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); }
      .dsh-ol-morebtn { background: transparent; border: none; color: var(--dsh-ol-muted); font-size: 14px; line-height: 1; height: 18px; margin-top: 1px; padding: 0 4px; border-radius: 3px; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; opacity: 0; transition: opacity 0.12s ease, background 0.12s ease, color 0.12s ease; }
      .dsh-ol-morebtn:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); }
      .dsh-ol-nhead > .dsh-ol-openbtn, .dsh-ol-nhead > .dsh-ol-morebtn { display: none; }
      .dsh-ol-ncard:hover .dsh-ol-nhead > .dsh-ol-morebtn, .dsh-ol-ncard.hi .dsh-ol-nhead > .dsh-ol-morebtn, .dsh-ol-ncard.menu-open .dsh-ol-nhead > .dsh-ol-morebtn, .dsh-ol-ncard:focus-within .dsh-ol-nhead > .dsh-ol-morebtn, .dsh-ol-ncard:hover .dsh-ol-nhead > .dsh-ol-openbtn, .dsh-ol-ncard.hi .dsh-ol-nhead > .dsh-ol-openbtn, .dsh-ol-ncard.menu-open .dsh-ol-nhead > .dsh-ol-openbtn, .dsh-ol-ncard:focus-within .dsh-ol-nhead > .dsh-ol-openbtn { display: inline-flex; opacity: 1; }
      .dsh-ol-ncard:hover .dsh-ol-morebtn, .dsh-ol-ncard.hi .dsh-ol-morebtn, .dsh-ol-ncard:hover .dsh-ol-openbtn, .dsh-ol-ncard.hi .dsh-ol-openbtn, .dsh-ol-morebtn:focus-visible, .dsh-ol-openbtn:focus-visible { opacity: 1; }
      @media (hover: none) { .dsh-ol-nhead > .dsh-ol-morebtn, .dsh-ol-nhead > .dsh-ol-openbtn { display: inline-flex; opacity: 0.7; } }
      .dsh-ol-actionbar { margin: 6px 0 2px 24px; display: flex; flex-wrap: wrap; align-items: center; gap: 4px; padding: 6px 8px; background: var(--dsh-ol-elevated); border: 1px solid var(--dsh-ol-border-strong); border-radius: 6px; }
      .dsh-ol-statuspicker { margin: 6px 0 2px 24px; padding: 7px 8px; background: var(--dsh-ol-elevated); border: 1px solid var(--dsh-ol-border-strong); border-radius: 6px; display: flex; flex-direction: column; gap: 5px; }
      .dsh-ol-sthead { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
      .dsh-ol-sttitle { font-size: 10.5px; color: var(--dsh-ol-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dsh-ol-stglbl { font-family: ui-monospace, Menlo, monospace; font-size: 9.5px; color: var(--dsh-ol-muted); margin-top: 2px; letter-spacing: 0.03em; }
      .dsh-ol-strow { display: flex; flex-wrap: wrap; gap: 3px; }
      .dsh-ol-stchip { height: 22px; padding: 0 6px; border-radius: 4px; border: 1px solid var(--dsh-ol-border); background: var(--dsh-ol-bg); color: var(--dsh-ol-sec); font-family: inherit; font-size: 10px; display: inline-flex; align-items: center; gap: 4px; cursor: pointer; }
      .dsh-ol-stchip:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); border-color: var(--dsh-ol-border-strong); }
      .dsh-ol-stchip.on { border-color: var(--dsh-ol-warn); color: var(--dsh-ol-text); background: var(--dsh-ol-active); font-weight: 500; }
      .dsh-ol-ab-title { flex: 1; min-width: 80px; font-size: 10.5px; color: var(--dsh-ol-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dsh-ol-chip { font-size: 10px; line-height: 1; height: 22px; padding: 0 6px; border-radius: 4px; border: 1px solid var(--dsh-ol-border-strong); background: var(--dsh-ol-bg); color: var(--dsh-ol-sec); display: inline-flex; align-items: center; justify-content: center; gap: 2px; cursor: pointer; white-space: nowrap; }
      .dsh-ol-chip.icon { width: 22px; padding: 0; }
      .dsh-ol-chip:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); }
      .dsh-ol-chip.on { border-color: var(--dsh-ol-warn); color: var(--dsh-ol-warn); background: var(--dsh-ol-active); }
      .dsh-ol-details { margin-left: 40px; margin-top: 3px; display: flex; flex-direction: column; gap: 3px; }
      .dsh-ol-sblock { display: flex; align-items: baseline; justify-content: space-between; gap: 6px; font-size: 11.5px; line-height: 1.48; }
      .dsh-ol-brmeta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-family: ui-monospace, Menlo, monospace; font-size: 9.5px; color: var(--dsh-ol-muted); line-height: 1.35; }
      .dsh-ol-sfiles { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; line-height: 1.35; }
      .dsh-ol-sq { color: var(--dsh-ol-sec); display: flex; align-items: baseline; gap: 5px; }
      .dsh-ol-sans { color: var(--dsh-ol-conc); display: flex; align-items: baseline; gap: 5px; }
      .dsh-ol-sans.clamp4 > span:last-child { display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; }
      .dsh-ol-sans.empty { color: var(--dsh-ol-muted); font-style: italic; }
      .dsh-ol-qa-tag { flex-shrink: 0; font-family: ui-monospace, Menlo, monospace; font-size: 9.5px; line-height: 1.3; padding: 0 3px; border-radius: 3px; border: 1px solid var(--dsh-ol-border-strong); color: var(--dsh-ol-muted); background: var(--dsh-ol-elevated); }
      .dsh-ol-qa-badge { font-family: ui-monospace, Menlo, monospace; font-size: 9px; line-height: 1.35; padding: 0 4px; border-radius: 3px; border: 1px solid var(--dsh-ol-border-strong); color: var(--dsh-ol-sec); background: var(--dsh-ol-elevated); flex-shrink: 0; }
      .dsh-ol-ncard.qa-card { box-shadow: inset 2px 0 0 color-mix(in srgb, var(--dsh-ol-muted) 45%, transparent); border-radius: 4px; }
      .dsh-ol-sconc { color: var(--dsh-ol-conc); }
      .dsh-ol-sconc.clamp2 > span { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
      .dsh-ol-sconc.stale { color: var(--dsh-ol-warn); }
      .dsh-ol-sopen { color: var(--dsh-ol-sec); display: flex; align-items: baseline; gap: 6px; }
      .dsh-ol-opendot { flex-shrink: 0; color: var(--dsh-ol-warn); transform: translateY(1.5px); }
      .dsh-ol-compacted-note { display: inline-flex; align-items: center; gap: 5px; font-size: 10.5px; color: var(--dsh-ol-muted); padding: 4px 7px; border-radius: 4px; border: 1px dashed var(--dsh-ol-border-strong); background: transparent; line-height: 1.4; }
      .dsh-ol-evbox { margin: 3px 0 0; padding: 5px 0 0; border-top: 1px dashed var(--dsh-ol-border); font-family: ui-monospace, Menlo, monospace; font-size: 10px; color: var(--dsh-ol-muted); display: flex; flex-direction: column; gap: 3px; }
      .dsh-ol-artcard { padding: 5px 8px; background: var(--dsh-ol-bg); border: 1px solid var(--dsh-ol-border); border-radius: 5px; display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 11px; }
      .dsh-ol-artleft { display: inline-flex; align-items: center; gap: 6px; min-width: 0; color: var(--dsh-ol-text); }
      .dsh-ol-artkind { font-family: ui-monospace, Menlo, monospace; font-size: 9.5px; color: var(--dsh-ol-muted); flex-shrink: 0; }
      .dsh-ol-arttitle { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .dsh-ol-evrow { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; }
      .dsh-ol-evfile { border: none; background: transparent; color: var(--dsh-ol-sec); font-family: ui-monospace, Menlo, monospace; font-size: 10px; text-align: left; padding: 0; cursor: pointer; word-break: break-all; }
      .dsh-ol-evfile:hover { color: var(--dsh-ol-text); text-decoration: underline; }
      .dsh-ol-evfile.stale { color: var(--dsh-ol-warn); font-weight: 500; }
      .dsh-ol-pill { border: 1px solid var(--dsh-ol-border-strong); background: var(--dsh-ol-elevated); color: var(--dsh-ol-sec); border-radius: 3px; padding: 0 5px; font-family: ui-monospace, Menlo, monospace; font-size: 9px; line-height: 1.5; cursor: pointer; white-space: nowrap; }
      .dsh-ol-pill.cause { border-color: var(--dsh-ol-warn-border); background: var(--dsh-ol-warn-soft); color: var(--dsh-ol-warn); }
      .dsh-ol-pill:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); }
      .dsh-ol-conflict { color: var(--dsh-ol-warn); font-family: ui-monospace, Menlo, monospace; font-size: 9.5px; display: inline-flex; align-items: center; flex-wrap: wrap; gap: 4px; }
      .dsh-ol-cmdok { color: var(--dsh-ol-ok); word-break: break-all; }
      .dsh-ol-cmdbad { color: var(--dsh-ol-err); word-break: break-all; }
      .dsh-ol-d3btn { border: none; background: transparent; color: var(--dsh-ol-muted); font-family: ui-monospace, Menlo, monospace; font-size: 10px; padding: 0 3px; border-radius: 3px; cursor: pointer; margin-left: auto; white-space: nowrap; flex-shrink: 0; transition: color 0.12s ease, background 0.12s ease; }
      .dsh-ol-d3btn:hover { color: var(--dsh-ol-text); background: var(--dsh-ol-hover); }
      .dsh-ol-d3foot { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-top: 4px; padding-top: 5px; border-top: 1px dashed var(--dsh-ol-border); }
      .dsh-ol-rawbox { margin-top: 4px; padding: 6px 8px; background: var(--dsh-ol-bg); border: 1px solid var(--dsh-ol-border); border-radius: 5px; display: flex; flex-direction: column; gap: 5px; font-size: 11px; line-height: 1.5; }
      .dsh-ol-drawer-label { font-family: ui-monospace, Menlo, monospace; font-size: 9.5px; color: var(--dsh-ol-muted); margin-bottom: 1px; }
      .dsh-ol-drawer-text { color: var(--dsh-ol-sec); white-space: pre-wrap; word-break: break-word; }
      .dsh-ol-drawer-text.reply { color: var(--dsh-ol-conc); }
      .dsh-ol-drawer-text.collapsed { display: -webkit-box; -webkit-line-clamp: 5; -webkit-box-orient: vertical; overflow: hidden; }
      .dsh-ol-drawertoggle { align-self: flex-start; border: none; background: transparent; color: var(--dsh-ol-warn); font-family: ui-monospace, Menlo, monospace; font-size: 10px; cursor: pointer; padding: 0; }
      .dsh-ol-more { margin: 3px 0 4px 12px; border: none; background: transparent; color: var(--dsh-ol-muted); font-family: ui-monospace, Menlo, monospace; font-size: 10px; padding: 2px 5px; border-radius: 3px; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; }
      .dsh-ol-more:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-sec); }
      .dsh-ol-rulerwrap { flex-shrink: 0; position: relative; border-top: 1px solid var(--dsh-ol-border); background: var(--dsh-ol-bg); }
      .dsh-ol-scrub { height: 24px; padding: 0 14px 5px; display: flex; align-items: center; gap: 6px; font-size: 11px; color: var(--dsh-ol-text); pointer-events: none; opacity: 0; transform: translateY(-2px); transition: opacity 0.12s ease, transform 0.12s ease; }
      .dsh-ol-scrub.visible { opacity: 1; transform: translateY(0); }
      .dsh-ol-scrub-title { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 500; }
      .dsh-ol-scrub-meta { font-family: ui-monospace, Menlo, monospace; font-size: 10px; color: var(--dsh-ol-muted); white-space: nowrap; flex-shrink: 0; }
      .dsh-ol-ruler { padding: 9px 14px 4px; display: flex; align-items: flex-end; gap: 12px; }
      .dsh-ol-sparkbox { position: relative; flex: 1; min-width: 0; }
      .dsh-ol-spark { display: flex; align-items: flex-end; gap: 10px; overflow-x: auto; padding: 13px 2px 7px; position: relative; scrollbar-width: none; }
      .dsh-ol-spark::-webkit-scrollbar { display: none; }
      .dsh-ol-tgroup { display: flex; align-items: flex-end; gap: 4px; padding-bottom: 4px; border-bottom: 1px solid color-mix(in srgb, var(--dsh-ol-border) 65%, transparent); flex-shrink: 0; position: relative; }
      .dsh-ol-tgroup.compacted { border-bottom-style: dashed; }
      .dsh-ol-tunit { display: inline-flex; align-items: flex-end; flex-shrink: 0; margin-right: 3px; }
      .dsh-ol-bcluster { position: relative; display: inline-flex; align-items: flex-end; gap: 3px; padding: 0 2px 3px 6px; margin-bottom: 3px; }
      .dsh-ol-bcluster::before { content: ''; position: absolute; left: 0; right: 2px; bottom: 0; height: 1px; background: var(--dsh-ol-tree); pointer-events: none; }
      .dsh-ol-scell { width: 14px; height: 22px; border-radius: 3px; background: var(--spark-color, var(--dsh-ol-border-strong)); opacity: 0.34; cursor: pointer; flex-shrink: 0; position: relative; transition: transform 0.14s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.12s ease, outline-color 0.12s ease; }
      .dsh-ol-scell.s-done-minor { height: 16px; opacity: 0.22; }
      .dsh-ol-scell.s-done { height: 22px; opacity: 0.34; }
      .dsh-ol-scell.s-done-rich { height: 26px; opacity: 0.42; }
      .dsh-ol-scell.s-open { height: 32px; opacity: 0.76; }
      .dsh-ol-scell.s-focus { height: 38px; opacity: 0.90; }
      .dsh-ol-scell.s-focus-hi { height: 42px; opacity: 0.95; }
      .dsh-ol-scell.doing-motion { background-image: repeating-linear-gradient(-45deg, rgba(255,255,255,0.16) 0px, rgba(255,255,255,0.16) 3px, transparent 3px, transparent 6px); animation: dsh-ol-pulse 1.8s ease-in-out infinite; }
      .dsh-ol-scell.branch { width: 6px; height: 18px; border-radius: 999px; margin-left: 0; }
      .dsh-ol-scell.branch.h-br-run { height: 24px; opacity: 0.90; }
      .dsh-ol-scell.branch.h-br-wait { height: 20px; opacity: 0.80; }
      .dsh-ol-scell.branch.h-br-done { height: 14px; opacity: 0.34; }
      .dsh-ol-scell.compacted { background: color-mix(in srgb, var(--spark-color, var(--dsh-ol-border-strong)) 11%, transparent); border: 1.25px solid color-mix(in srgb, var(--spark-color, var(--dsh-ol-border-strong)) 54%, transparent); opacity: 1; }
      .dsh-ol-scell.compacted.s-done-minor { background: color-mix(in srgb, var(--spark-color) 7%, transparent); border-color: color-mix(in srgb, var(--spark-color) 34%, transparent); }
      .dsh-ol-scell.compacted.s-open, .dsh-ol-scell.compacted.s-focus, .dsh-ol-scell.compacted.s-focus-hi, .dsh-ol-scell.compacted.branch.h-br-run, .dsh-ol-scell.compacted.branch.h-br-wait { background: color-mix(in srgb, var(--spark-color) 18%, transparent); border-color: color-mix(in srgb, var(--spark-color) 80%, transparent); }
      .dsh-ol-scell.compacted.imp::after { background: var(--spark-color); opacity: 0.85; }
      .dsh-ol-scell.compacted.pinned { border-color: color-mix(in srgb, var(--dsh-ol-warn) 82%, transparent); box-shadow: inset 0 2px 0 var(--dsh-ol-warn); }
      .dsh-ol-spark.zipper-hover .dsh-ol-scell.compacted { background: color-mix(in srgb, var(--spark-color) 22%, transparent); border-color: var(--spark-color); }
      .dsh-ol-scell.pinned { box-shadow: inset 0 2px 0 var(--dsh-ol-warn); }
      .dsh-ol-scell.s-done-minor.pinned, .dsh-ol-scell.s-done.pinned, .dsh-ol-scell.s-done-rich.pinned, .dsh-ol-scell.branch.h-br-done.pinned { opacity: 0.78; }
      .dsh-ol-sparkpin { position: absolute; top: -11px; left: 50%; transform: translateX(-50%); color: var(--dsh-ol-warn); display: inline-flex; align-items: center; justify-content: center; pointer-events: none; line-height: 0; }
      .dsh-ol-sparkpin svg { width: 9px; height: 9px; display: block; }
      .dsh-ol-scell.branch .dsh-ol-sparkpin svg { width: 8px; height: 8px; }
      .dsh-ol-scell.imp::after { content: ''; position: absolute; top: 4px; left: 50%; width: 4px; height: 4px; margin-left: -2px; border-radius: 50%; background: var(--dsh-ol-bg); opacity: 0.92; pointer-events: none; }
      .dsh-ol-scell.imp-hi::after { border-radius: 1px; transform: rotate(45deg); }
      .dsh-ol-scell.branch.imp::after { width: 3px; height: 3px; margin-left: -1.5px; }
      .dsh-ol-scell.active { outline: 1px solid color-mix(in srgb, var(--spark-color, var(--dsh-ol-muted)) 58%, var(--dsh-ol-border-strong)); outline-offset: 1px; opacity: 1; }
      .dsh-ol-scell.s-done-minor.active, .dsh-ol-scell.s-done.active, .dsh-ol-scell.s-done-rich.active, .dsh-ol-scell.branch.h-br-done.active { opacity: 0.68; }
      .dsh-ol-scell.file-linked::before { content: ''; position: absolute; top: -6px; left: 50%; width: 4px; height: 4px; margin-left: -2px; border-radius: 50%; background: var(--dsh-ol-warn); }
      .dsh-ol-sparkwakeup { position: absolute; top: -6px; left: 50%; width: 4.5px; height: 4.5px; margin-left: -2.25px; border-radius: 50%; background: var(--dsh-ol-ok); pointer-events: none; animation: dsh-ol-pulse 2s ease-in-out infinite; }
      .dsh-ol-scell.file-linked .dsh-ol-sparkwakeup { left: calc(50% + 4px); }
      .dsh-ol-scell.pinned .dsh-ol-sparkwakeup { left: calc(50% + 6px); top: -8px; }
      .dsh-ol-scell.pinned.file-linked::before { left: calc(50% - 6px); top: -8px; }
      .dsh-ol-scell.dock-hover { transform: translateY(-3px); opacity: 1; }
      .dsh-ol-scell.dock-near { transform: translateY(-1.5px); opacity: 0.92; }
      .dsh-ol-zipper { border: none; background: transparent; padding: 0; width: 14px; height: 46px; display: inline-flex; align-items: flex-end; justify-content: center; flex-shrink: 0; align-self: flex-end; color: var(--dsh-ol-muted); opacity: 0.88; cursor: pointer; transition: color 0.14s ease, opacity 0.14s ease, transform 0.14s cubic-bezier(0.22, 1, 0.36, 1); }
      .dsh-ol-spark > .dsh-ol-zipper { margin: 0 -4px 1px; }
      .dsh-ol-tgroup > .dsh-ol-zipper { margin: 0 2px; }
      .dsh-ol-zipper.older { opacity: 0.45; }
      .dsh-ol-zipper:hover, .dsh-ol-zipper:focus-visible { color: var(--dsh-ol-text); opacity: 1; transform: translateY(-1px); outline: none; }
      .dsh-ol-zippop { position: absolute; left: 10px; right: 10px; bottom: 100%; margin-bottom: 6px; padding: 6px 9px; border-radius: 6px; background: var(--dsh-ol-elevated); border: 1px solid var(--dsh-ol-border-strong); box-shadow: 0 6px 18px rgba(0, 0, 0, 0.12); display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 11px; color: var(--dsh-ol-text); z-index: 25; }
      .dsh-ol-zippop-info { display: inline-flex; align-items: center; gap: 6px; min-width: 0; color: var(--dsh-ol-sec); }
      .dsh-ol-zippop-info span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .dsh-ol-zippop-acts { display: inline-flex; align-items: center; gap: 4px; flex-shrink: 0; }
      .dsh-ol-vrail { position: absolute; left: 0; bottom: 0; height: 1.5px; border-radius: 999px; background: var(--dsh-ol-border-strong); opacity: 0.75; pointer-events: none; transition: left 0.08s linear, width 0.08s linear; }
      .dsh-ol-ruler__side { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; flex-shrink: 0; padding-bottom: 3px; }
      .dsh-ol-dseg { display: inline-flex; align-items: center; gap: 6px; user-select: none; -webkit-user-select: none; }
      .dsh-ol-dseg.disabled { opacity: 0.4; pointer-events: none; }
      .dsh-ol-dseg-icon { border: none; background: transparent; color: var(--dsh-ol-muted); width: 14px; height: 14px; padding: 0; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; align-self: flex-start; margin-top: 1px; transition: color 0.12s ease; }
      .dsh-ol-dseg-icon:hover { color: var(--dsh-ol-text); }
      .dsh-ol-dseg-icon svg { width: 13px; height: 13px; }
      .dsh-ol-dbody { display: flex; flex-direction: column; width: 66px; }
      .dsh-ol-dtrack { position: relative; height: 14px; padding: 0 5px; display: flex; align-items: center; cursor: pointer; touch-action: none; outline: none; }
      .dsh-ol-dtrack:focus-visible .dsh-ol-dthumb { box-shadow: 0 0 0 2px var(--dsh-ol-border-strong); }
      .dsh-ol-drail { position: relative; width: 100%; height: 3px; border-radius: 999px; background: var(--dsh-ol-border); }
      .dsh-ol-dfill { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 999px; background: var(--dsh-ol-sec); transition: width 0.14s cubic-bezier(0.22, 1, 0.36, 1); }
      .dsh-ol-ddot { position: absolute; top: 50%; width: 4px; height: 4px; border-radius: 50%; background: var(--dsh-ol-border-strong); transform: translate(-50%, -50%); pointer-events: none; }
      .dsh-ol-dthumb { position: absolute; top: 50%; left: calc(5px + (100% - 10px) * var(--slider-ratio, 0)); width: 10px; height: 10px; border-radius: 50%; background: var(--dsh-ol-bg); border: 1.5px solid var(--dsh-ol-sec); box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08); transform: translate(-50%, -50%); pointer-events: none; transition: left 0.14s cubic-bezier(0.22, 1, 0.36, 1), transform 0.12s ease, border-color 0.12s ease; }
      .dsh-ol-dtrack:hover .dsh-ol-dthumb, .dsh-ol-dtrack.dragging .dsh-ol-dthumb { border-color: var(--dsh-ol-text); transform: translate(-50%, -50%) scale(1.16); }
      .dsh-ol-dtrack.dragging .dsh-ol-dfill, .dsh-ol-dtrack.dragging .dsh-ol-dthumb { transition: none; }
      .dsh-ol-dstops { display: flex; align-items: center; justify-content: space-between; margin-top: 1px; }
      .dsh-ol-dstop { border: none; background: transparent; color: var(--dsh-ol-muted); font-family: ui-monospace, Menlo, monospace; font-size: 9.5px; line-height: 1.1; padding: 0 2px; min-width: 12px; text-align: center; cursor: pointer; transition: color 0.12s ease; }
      .dsh-ol-dstop:hover { color: var(--dsh-ol-sec); }
      .dsh-ol-dstop.on { color: var(--dsh-ol-text); font-weight: 600; }
      .dsh-ol-rmeta { font-size: 10.5px; color: var(--dsh-ol-muted); font-family: ui-monospace, Menlo, monospace; white-space: nowrap; }
      .dsh-ol-ctxmeter { display: inline-flex; align-items: center; gap: 5px; margin-top: 2px; cursor: default; }
      .dsh-ol-ctxbar { width: 54px; height: 3px; border-radius: 999px; background: var(--dsh-ol-border); overflow: hidden; }
      .dsh-ol-ctxfill { height: 100%; border-radius: 999px; background: var(--dsh-ol-muted); opacity: 0.55; transition: width 0.2s ease, background-color 0.2s ease, opacity 0.2s ease; }
      .dsh-ol-ctxpct { font-family: ui-monospace, Menlo, monospace; font-size: 9.5px; color: var(--dsh-ol-muted); line-height: 1; }
      .dsh-ol-ctxmeter.warm .dsh-ol-ctxfill { background: var(--dsh-ol-warn); opacity: 0.80; }
      .dsh-ol-ctxmeter.warm .dsh-ol-ctxpct { color: var(--dsh-ol-warn); }
      .dsh-ol-ctxmeter.high .dsh-ol-ctxfill { background: var(--dsh-ol-err); opacity: 0.90; }
      .dsh-ol-ctxmeter.high .dsh-ol-ctxpct { color: var(--dsh-ol-err); font-weight: 500; }
      @container dsh-ol-shell (max-width: 320px) {
        .dsh-ol-ctxbar { display: none; }
        .dsh-ol-dbody { width: 56px; }
        .dsh-ol-ruler { padding: 8px 10px 4px; gap: 8px; }
        .dsh-ol-scrub { padding: 0 10px 5px; }
        .dsh-ol-searchwrap { max-width: 100px; }
      }
      .dsh-ol-toast { position: absolute; bottom: 88px; left: 50%; transform: translateX(-50%); background: var(--dsh-ol-text); color: var(--dsh-ol-bg); padding: 5px 12px; border-radius: 6px; font-size: 11px; z-index: 30; pointer-events: none; white-space: nowrap; max-width: calc(100% - 24px); overflow: hidden; text-overflow: ellipsis; opacity: 0.94; }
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
      let style = document.getElementById('dsh-outline-sidebar-styles');
      if (!style) {
        style = document.createElement('style');
        style.id = 'dsh-outline-sidebar-styles';
        document.head.appendChild(style);
      }
      if (style.textContent !== STYLE_CSS) {
        style.textContent = STYLE_CSS;
      }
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
        gateTag: '阻塞',
        defaultTitle: '会话认知目录',
        fold: '收起',
        unfold: '展开',
        all: '全览',
        qa: '问答',
        qaTip: '用户提问与答案（梳理知识债务）',
        qaTag: '问',
        qaAnsTag: '答',
        qaEmpty: '当前会话暂无用户提问记录',
        qaNoAnswer: '暂无整理好的回答（双击查看原文）',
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
        drawerPrompt: '提问 / Brief',
        drawerReply: '结论 / 回复',
        drawerFiles: '改动文件',
        drawerCmds: '命令证据',
        pin: '置顶',
        unpin: '取消置顶',
        pinnedTag: '置顶',
        importance: '重要度',
        impNone: '无',
        imp1: '1 · 低',
        imp2: '2 · 中',
        imp3: '3 · 高',
        rulerName: '注意力刻度尺',
        moreMenu: '更多（置顶 / 重要度 / 引用 / 折叠）',
        synced: '已同步 · {n} 轮',
        syncedEmpty: '暂无可同步对话记录',
        detail1: '密度 1 · 仅展开进行中',
        detail2: '密度 2 · 中景摘要',
        detail3: '密度 3 · 近景全细节',
        empty: '发送首条消息后会自动同步本会话目录；也可点「刷新」立即读取。',
        noMatch: '当前过滤条件下无匹配目录项',
        more: '··· 展开更早 {n} 轮同话题记录',
        less: '− 收起早期记录',
        footer: '{t} 话题 / {r} 轮',
        titleRowTip: '单击折展（1↔2）· 双击跳转到对话原文',
        branchRowTip: '单击折叠/展开 · 双击打开子会话',
        statusTip: '{label} · 点击切换状态 · ⇧点击快捷流转',
        statusAuto: '自动',
        statusPickerTitle: '切换状态',
        foldedCountTip: '已折叠 {n} 项，点击展开',
        jumpedChat: '已跳转到对话原文位置',
        jumpFallbackCopied: '已展开原文详情并复制定位片段（⌘F 定位）',
        noOriginalText: '该条目暂无原文片段',
        failed: '操作失败，请重试',
        openCountLabel: '{n} 待定',
        cmdFailLabel: '{n} 失败',
        detailsMoreBtn: '细节 ▾',
        rawOpenBtn: '查看原始对话 ▾',
        rawCloseBtn: '收起原始对话 ▴',
        longExpandBtn: '＋ 展开全文',
        longCollapseBtn: '− 收起全文',
        compactedBadgeTip: '位于上次上下文压缩前',
        compactedNote: '已压缩 · 位于上次上下文压缩前，如需模型参考请点「引用」',
        wakeupLabel: '新回报',
        wakeupTip: '后台分支刚异步回报，点击查看后清除',
        planLabel: '方案',
        artifactLabel: '产物',
        openBtn: '打开',
        conflictLabel: '同改此文件：',
        worktreeTip: '隔离工作区：{ws}（尚未并回主目录）',
        elapsedTip: '已运行时长',
        staleCauseTip: '因 #{turn} 修改 {file} 过期，点击跳转溯源',
        staleCausePill: '← #{turn} 改动',
        filterFilePrefix: '筛选文件：',
        filterFileBtnTip: '点击筛选所有触碰此文件的 {n} 轮',
        turnsCount: '{n}轮',
        toastZipperQuoted: '已汇总引用拉链前锚点（未自动发送）',
        toastZipperEmpty: '拉链前暂无可引用的 Pin 或结论',
        statusGroupActive: '执行中',
        statusGroupAttention: '待我处理',
        statusGroupDone: '已了结',
        zipperInfo: '压缩点 #{index} · 前 {turns} 轮已折叠',
        zipperHoverTitle: '上下文压缩点 #{index} · 前 {turns} 轮已折叠进摘要',
        zipperHoverHint: '点击可汇总引用 Pin 锚点',
        zipperQuotePins: '引用拉链前 {n} 条 Pin 锚点',
        zipperQuoteConc: '引用拉链前最近结论',
        ctxTokensOnly: '上下文已累计 {used} tokens',
        ctxUnknownCap: '窗口上限未知 · 首次压缩后启用估算',
        ctxUsedExact: '上下文窗口已用 {pct}%（{used}{cap}）',
        ctxHintNormal: '正常范围',
        ctxHintWarm: '85%+ 接近自动压缩，可先 Pin 关键结论',
        ctxHintHigh: '90%+ 即将触发压缩拉链',
        updateAvailable: '有新版本 v{v}',
        updateTip: '当前 v{cur} → 最新 v{next}',
        updateCopyPrompt: '升级指令',
        updateNotes: '详情 ↗',
        updateDismiss: '忽略此版本',
        updatePromptCopied: '已复制升级指令，粘贴给对话即可升级',
        updateOpened: '已打开更新发布页',
        close: '关闭'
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
        gateTag: 'GATE',
        defaultTitle: 'Session Outline',
        fold: 'Collapse',
        unfold: 'Expand',
        all: 'All',
        qa: 'Q&A',
        qaTip: 'User questions & answers (clear knowledge debt)',
        qaTag: 'Q',
        qaAnsTag: 'A',
        qaEmpty: 'No user questions recorded in this session yet',
        qaNoAnswer: 'No summarized answer yet (double-click for raw reply)',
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
        pinnedTag: 'PINNED',
        importance: 'Importance',
        impNone: 'None',
        imp1: '1 · Low',
        imp2: '2 · Medium',
        imp3: '3 · High',
        rulerName: '注意力刻度尺',
        moreMenu: 'More: pin / importance / quote / fold',
        synced: 'Synced · {n} turns',
        syncedEmpty: 'No transcript turns found yet',
        detail1: 'Density 1 · Active only',
        detail2: 'Density 2 · Summary',
        detail3: 'Density 3 · Full detail',
        empty: 'Outline syncs automatically once this session has turns, or click Refresh.',
        noMatch: 'No matching outline entries',
        more: '··· Show {n} earlier sibling turns',
        less: '− Hide earlier turns',
        footer: '{t} topics / {r} turns',
        titleRowTip: 'Click: toggle (1↔2) · Double-click: jump to original message',
        branchRowTip: 'Click: fold/unfold · Double-click: open sub-session',
        statusTip: '{label} · Click to set status · Shift+Click to cycle',
        statusAuto: 'Auto',
        statusPickerTitle: 'Set status',
        foldedCountTip: '{n} collapsed — click to expand',
        jumpedChat: 'Jumped to original message',
        jumpFallbackCopied: 'Opened turn details & copied snippet for Find',
        noOriginalText: 'No original text snippet available',
        failed: 'Action failed, retry',
        openCountLabel: '{n} open',
        cmdFailLabel: '{n} failed',
        detailsMoreBtn: 'Details ▾',
        rawOpenBtn: 'Raw transcript ▾',
        rawCloseBtn: 'Hide transcript ▴',
        longExpandBtn: '+ Show more',
        longCollapseBtn: '− Show less',
        compactedBadgeTip: 'Prior to last context compaction',
        compactedNote: 'Compacted · Before last compaction; click Quote to re-reference',
        wakeupLabel: 'New reply',
        wakeupTip: 'Background branch reported back; click to mark read',
        planLabel: 'Plan',
        artifactLabel: 'Artifact',
        openBtn: 'Open',
        conflictLabel: 'Concurrent edit: ',
        worktreeTip: 'Isolated worktree: {ws}',
        elapsedTip: 'Elapsed time',
        staleCauseTip: 'Invalidated by #{turn} modifying {file}',
        staleCausePill: '← #{turn} edit',
        filterFilePrefix: 'File: ',
        filterFileBtnTip: 'Filter all {n} turns touching this file',
        turnsCount: '{n}t',
        toastZipperQuoted: 'Quoted pre-compaction anchors (not sent)',
        toastZipperEmpty: 'No pinned anchors or conclusions before compaction',
        statusGroupActive: 'Active',
        statusGroupAttention: 'Needs attention',
        statusGroupDone: 'Completed',
        zipperInfo: 'Compaction #{index} · {turns} turns folded',
        zipperHoverTitle: 'Compaction #{index} · {turns} turns summarized',
        zipperHoverHint: 'Click to quote pinned anchors',
        zipperQuotePins: 'Quote {n} pinned anchors',
        zipperQuoteConc: 'Quote latest conclusion',
        ctxTokensOnly: 'Context used: {used} tokens',
        ctxUnknownCap: 'Window cap unknown',
        ctxUsedExact: 'Context window {pct}% ({used}{cap})',
        ctxHintNormal: 'Normal',
        ctxHintWarm: '85%+ consider pinning key decisions',
        ctxHintHigh: '90%+ compaction imminent',
        updateAvailable: 'Update v{v}',
        updateTip: 'Current v{cur} → Latest v{next}',
        updateCopyPrompt: 'Upgrade',
        updateNotes: 'Notes ↗',
        updateDismiss: 'Dismiss',
        updatePromptCopied: 'Copied AI upgrade prompt — paste into chat',
        updateOpened: 'Opened release page',
        close: 'Close'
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
        foldedCountTip: (n) => formatTpl(d.foldedCountTip, { n }),
        openCountLabel: (n) => formatTpl(d.openCountLabel, { n }),
        cmdFailLabel: (n) => formatTpl(d.cmdFailLabel, { n }),
        worktreeTip: (ws) => formatTpl(d.worktreeTip, { ws }),
        staleCauseTip: (turn, file) => formatTpl(d.staleCauseTip, { turn, file }),
        staleCausePill: (turn) => formatTpl(d.staleCausePill, { turn }),
        filterFileBtnTip: (n) => formatTpl(d.filterFileBtnTip, { n }),
        turnsCount: (n) => formatTpl(d.turnsCount, { n }),
        zipperInfo: (index, turns) => formatTpl(d.zipperInfo, { index, turns }),
        zipperHoverTitle: (index, turns) => formatTpl(d.zipperHoverTitle, { index, turns }),
        zipperQuotePins: (n) => formatTpl(d.zipperQuotePins, { n }),
        ctxTokensOnly: (used) => formatTpl(d.ctxTokensOnly, { used }),
        ctxUsedExact: (pct, used, cap) => formatTpl(d.ctxUsedExact, { pct, used, cap }),
        updateAvailable: (v) => formatTpl(d.updateAvailable, { v }),
        updateTip: (cur, next) => formatTpl(d.updateTip, { cur, next })
      };
    }

    // Inline SVG UI icons (ported 1:1 from sidecars/outline_pane/icons.js)
    const svgIcon = (size, viewBox, children, cls) =>
      h('svg', { width: size, height: size, viewBox, fill: 'none', className: cls || undefined, 'aria-hidden': 'true' }, children);
    const CHEVRON_DOWN = () => svgIcon(10, '0 0 10 10', [
      h('path', { key: 'a', d: 'M2.2 3.6L5 6.4L7.8 3.6', stroke: 'currentColor', strokeWidth: 1.45, strokeLinecap: 'round', strokeLinejoin: 'round' })
    ]);
    const CHEVRON_RIGHT = () => svgIcon(10, '0 0 10 10', [
      h('path', { key: 'a', d: 'M3.6 2.2L6.4 5L3.6 7.8', stroke: 'currentColor', strokeWidth: 1.45, strokeLinecap: 'round', strokeLinejoin: 'round' })
    ]);
    const ICON_REFRESH = () => svgIcon(14, '0 0 16 16', [
      h('path', { key: 'a', d: 'M13.2 8a5.2 5.2 0 1 1-1.4-3.55', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' }),
      h('path', { key: 'b', d: 'M13.4 2.7v2.4H11', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' })
    ]);
    const ICON_DENSITY_1 = () => svgIcon(14, '0 0 16 16', [
      h('path', { key: 'a', d: 'M5.4 2h3.2', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round' }),
      h('rect', { key: 'b', x: 5.6, y: 2.2, width: 2.8, height: 5.4, rx: 0.8, stroke: 'currentColor', strokeWidth: 1.3 }),
      h('path', { key: 'c', d: 'M7 7.6v1.3', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' }),
      h('path', { key: 'd', d: 'M8.4 5.2h1.2a4.3 4.3 0 0 1 0 8.6', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' }),
      h('path', { key: 'e', d: 'M3.4 11.2h6.2', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' }),
      h('path', { key: 'f', d: 'M2.5 13.8h10.8', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round' })
    ]);
    const ICON_DENSITY_2 = () => svgIcon(14, '0 0 16 16', [
      h('path', { key: 'a', d: 'M5.4 2h3.2', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round' }),
      h('rect', { key: 'b', x: 5.6, y: 2.2, width: 2.8, height: 5.4, rx: 0.8, stroke: 'currentColor', strokeWidth: 1.3 }),
      h('path', { key: 'c', d: 'M7 7.6v1.3', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' }),
      h('path', { key: 'd', d: 'M8.4 5.2h1.2a4.3 4.3 0 0 1 0 8.6', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' }),
      h('path', { key: 'e', d: 'M3.4 11.2h6.2', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' }),
      h('path', { key: 'f', d: 'M2.5 13.8h10.8', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round' }),
      h('circle', { key: 'g', cx: 7, cy: 10.1, r: 0.85, fill: 'currentColor' })
    ]);
    const ICON_DENSITY_3 = () => svgIcon(14, '0 0 16 16', [
      h('path', { key: 'a', d: 'M5.4 2h3.2', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round' }),
      h('rect', { key: 'b', x: 5.6, y: 2.2, width: 2.8, height: 5.4, rx: 0.8, stroke: 'currentColor', strokeWidth: 1.3 }),
      h('path', { key: 'c', d: 'M7 7.6v1.3', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' }),
      h('path', { key: 'd', d: 'M8.4 5.2h1.2a4.3 4.3 0 0 1 0 8.6', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' }),
      h('path', { key: 'e', d: 'M3.4 11.2h6.2', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' }),
      h('path', { key: 'f', d: 'M2.5 13.8h10.8', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round' }),
      h('circle', { key: 'g', cx: 7, cy: 10.1, r: 0.85, fill: 'currentColor' }),
      h('path', { key: 'h', d: 'M5.1 9.9l.9-.55M8.9 9.9l-.9-.55', stroke: 'currentColor', strokeWidth: 1.15, strokeLinecap: 'round' })
    ]);
    const ICON_ZIPPER = () => svgIcon(11, '0 0 16 16', [
      h('rect', { key: 'a', x: 5.2, y: 1.5, width: 5.6, height: 4.2, rx: 1.1, stroke: 'currentColor', strokeWidth: 1.3 }),
      h('path', { key: 'b', d: 'M8 5.7v8.8', stroke: 'currentColor', strokeWidth: 1, strokeOpacity: 0.45 }),
      h('path', { key: 'c', d: 'M5.2 7.5h2.8M8 9.2h2.8M5.2 10.9h2.8M8 12.6h2.8', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round' })
    ]);
    const ICON_PLAN = () => svgIcon(10, '0 0 16 16', [
      h('path', { key: 'a', d: 'M8 1.8L13.5 8 8 14.2 2.5 8 8 1.8z', stroke: 'currentColor', strokeWidth: 1.35, strokeLinejoin: 'round' })
    ]);
    const ZIPPER_RULER_SVG = () => h('svg', { width: 14, height: 46, viewBox: '0 0 14 46', fill: 'none', 'aria-hidden': 'true' },
      h('rect', { x: 4, y: 1.5, width: 6, height: 5.5, rx: 1.4, fill: 'var(--dsh-ol-bg)', stroke: 'currentColor', strokeWidth: 1.25 }),
      h('rect', { x: 5.2, y: 7, width: 3.6, height: 5.2, rx: 1.2, fill: 'var(--dsh-ol-bg)', stroke: 'currentColor', strokeWidth: 1.15 }),
      h('circle', { cx: 7, cy: 10.2, r: 0.7, fill: 'currentColor' }),
      h('line', { x1: 7, y1: 13, x2: 7, y2: 45, stroke: 'currentColor', strokeWidth: 0.9, strokeOpacity: 0.28 }),
      ...[14.5, 17, 19.5, 22, 24.5, 27, 29.5, 32, 34.5, 37, 39.5, 42].map((y, idx) =>
        h('rect', { key: idx, x: idx % 2 === 0 ? 3.5 : 7, y, width: 3.5, height: 1.7, rx: 0.55, fill: 'currentColor' })
      )
    );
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
    const ICON_QA = () => svgIcon(12, '0 0 16 16', [
      h('path', { key: 'a', d: 'M2.6 3.5A1.5 1.5 0 0 1 4.1 2h7.8a1.5 1.5 0 0 1 1.5 1.5v5.8a1.5 1.5 0 0 1-1.5 1.5H6.8L3.7 13.4v-2.6H4.1a1.5 1.5 0 0 1-1.5-1.5V3.5Z', stroke: 'currentColor', strokeWidth: 1.35, strokeLinejoin: 'round' }),
      h('path', { key: 'b', d: 'M6.7 5.2a1.35 1.35 0 0 1 2.6.5c0 .75-1.3.95-1.3 1.7', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' }),
      h('circle', { key: 'c', cx: 8, cy: 8.9, r: 0.65, fill: 'currentColor' })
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
      h('path', { key: 'a', d: 'M9.3 2.5L13.5 6.7', stroke: 'currentColor', strokeWidth: 1.45, strokeLinecap: 'round' }),
      h('path', { key: 'b', d: 'M10.1 3.3L6.4 7Q4.6 6.2 3.4 6.8L9.2 12.6Q9.8 11.4 9 9.6L12.7 5.9', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round', strokeLinejoin: 'round' }),
      h('path', { key: 'c', d: 'M6.3 9.7L2.5 13.5', stroke: 'currentColor', strokeWidth: 1.45, strokeLinecap: 'round' })
    ]);
    const ICON_PIN_FILLED = (size) => svgIcon(size || 11, '0 0 16 16', [
      h('path', { key: 'a', d: 'M9.3 2.5L13.5 6.7', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }),
      h('path', { key: 'b', d: 'M10.1 3.3L6.4 7Q4.6 6.2 3.4 6.8L9.2 12.6Q9.8 11.4 9 9.6L12.7 5.9Z', fill: 'currentColor', stroke: 'currentColor', strokeWidth: 1, strokeLinejoin: 'round' }),
      h('path', { key: 'c', d: 'M6.3 9.7L2.5 13.5', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' })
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
      DOING: { label: 'Doing', zhLabel: '进行中', color: '#c8635f', group: 'active', icon: 'doing' },
      PAUSED: { label: 'Paused', zhLabel: '暂停', color: '#b39a3e', group: 'inactive', icon: 'paused' },
      TOREVIEW: { label: 'ToReview', zhLabel: '待验收', color: '#b39a3e', group: 'inactive', icon: 'review', isForMe: true },
      NEEDOK: { label: 'NeedOK?', zhLabel: '等批准', color: '#bf7a45', group: 'inactive', icon: 'needok', isForMe: true },
      ERRORED: { label: 'Errored', zhLabel: '出错', color: '#93606b', group: 'inactive', icon: 'errored', isForMe: true },
      DONE: { label: 'Done', zhLabel: '已完成', color: '#629c7f', group: 'completed', icon: 'done' },
      CANCELLED: { label: 'Cancelled', zhLabel: '已取消', color: '#a4a8ac', group: 'completed', icon: 'cancelled' }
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
    function normalizeClientStatus(st) {
      if (!st) return '';
      const up = String(st).toUpperCase().replace(/[^A-Z0-9]/g, '');
      return LEGACY_STATUS_ALIASES[up] || up;
    }
    const STATUS_GROUPS = [
      ['TODO', 'DOING', 'PAUSED'],
      ['TOREVIEW', 'NEEDOK', 'ERRORED'],
      ['DONE', 'CANCELLED']
    ];
    function getStatusMeta(st) {
      const key = normalizeClientStatus(st);
      return STATUS_META[key] || STATUS_META.TODO;
    }
    function isOpenStatus(st) { return getStatusMeta(st).group !== 'completed'; }
    function nextStatus(st) {
      const norm = normalizeClientStatus(st);
      const key = STATUS_META[norm] ? norm : 'DONE';
      if (key === 'TODO') return 'DOING';
      if (key === 'DOING' || key === 'TOREVIEW') return 'DONE';
      if (key === 'DONE' || key === 'CANCELLED') return 'TODO';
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
        case 'cancelled':
          children = [
            h('circle', { key: 'c', className: 'draw', pathLength: 1, cx: 12, cy: 12, r: 10 }),
            p('m4.9 4.9 14.2 14.2', 'draw slash', 'p')
          ];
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
    function isQuestionNode(node) { return Boolean(node && !node.isTopicGroup && String(node.question || '').trim()); }
    function isSurfacedNode(node) { return stickyNode(node) || isQuestionNode(node); }
    function isBranchNode(node) { return Boolean(node && (node.kind === 'subagent' || node.kind === 'swarm')); }
    function formatTurn(n) { return `#${n}`; }
    function basenameOf(p) { return String(p || '').split(/[\\/]/).pop() || String(p || ''); }
    function formatTokensK(tokens) {
      const n = Math.max(0, Math.round(Number(tokens) || 0));
      if (n >= 1000000) return `${(n / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
      if (n >= 1000) return `${Math.round(n / 1000)}k`;
      return String(n);
    }
    function formatDurationShort(startMs) {
      const ms = Number(startMs) || 0;
      if (ms <= 0) return '';
      const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
      if (diffSec < 60) return `${diffSec}s`;
      const min = Math.floor(diffSec / 60);
      if (min < 60) return `${min}m`;
      const hr = Math.floor(min / 60);
      return `${hr}h${min % 60 ? `${min % 60}m` : ''}`;
    }
    const TIME_GAP_MS = 30 * 60 * 1000;
    function formatTimeGap(prevMs, curMs, lang) {
      if (!prevMs || !curMs || curMs - prevMs < TIME_GAP_MS) return '';
      const mins = Math.round((curMs - prevMs) / 60000);
      if (mins < 60) return lang === 'zh' ? `${mins} 分钟后` : `+${mins}m`;
      const hrs = Math.floor(mins / 60);
      if (hrs < 24) return lang === 'zh' ? `${hrs} 小时后` : `+${hrs}h`;
      const days = Math.floor(hrs / 24);
      return lang === 'zh' ? `${days} 天后` : `+${days}d`;
    }
    function getCmdCounts(node) {
      let ok = 0;
      let bad = 0;
      for (const c of (node && node.commands) || []) {
        if (c && c.isOk) ok += 1;
        else bad += 1;
      }
      return { ok, bad, total: ok + bad };
    }
    function highlightTextEl(text, query) {
      const str = String(text || '');
      const q = String(query || '').trim();
      if (!q) return str;
      const escapedQ = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      try {
        const parts = str.split(new RegExp(`(${escapedQ})`, 'gi'));
        if (parts.length <= 1) return str;
        const qLower = q.toLowerCase();
        return parts.map((part, idx) =>
          part.toLowerCase() === qLower ? h('mark', { key: idx, className: 'dsh-ol-match' }, part) : part
        );
      } catch {
        return str;
      }
    }

    // 1:1 parity adapter mirroring lib/density-model.mjs (zero external imports)
    const DENSITY_HELPERS = (() => {
      const COMPLETED_DENSITY1_STATUSES = ['DONE', 'CANCELLED'];
      const COMPLETED_DENSITY1_SET = new Set(COMPLETED_DENSITY1_STATUSES);
      const DENSITY_BRANCH_STATUS_MAP = {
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
      function defaultGetEffStatus(node) {
        if (!node || typeof node !== 'object') return 'TODO';
        if (node.isStatusManual && node.status) return String(node.status).toUpperCase();
        if (node.isStale) return 'TOREVIEW';
        if (node.branchMeta && node.branchMeta.status) {
          const mapped = DENSITY_BRANCH_STATUS_MAP[String(node.branchMeta.status).trim().toLowerCase()];
          if (mapped) return mapped;
        }
        return node.status ? String(node.status).toUpperCase() : 'TODO';
      }
      function isCompletedAutoDensity1(effStatus) {
        return COMPLETED_DENSITY1_SET.has(String(effStatus || '').toUpperCase());
      }
      function getTopicRootId(nodeId, byId) {
        let cur = byId && byId.get(nodeId);
        const guard = new Set();
        while (cur && cur.parentId && byId.has(cur.parentId) && !guard.has(cur.id)) {
          guard.add(cur.id);
          cur = byId.get(cur.parentId);
        }
        return cur ? cur.id : nodeId;
      }
      function getAncestorIds(nodeId, byId) {
        const ids = new Set();
        let cur = byId && byId.get(nodeId);
        while (cur && cur.parentId && byId.has(cur.parentId)) {
          if (ids.has(cur.parentId)) break;
          ids.add(cur.parentId);
          cur = byId.get(cur.parentId);
        }
        return ids;
      }
      function buildDensityIndexes(nodes = [], getEffStatus = defaultGetEffStatus) {
        const list = Array.isArray(nodes) ? nodes.filter(Boolean) : [];
        const byId = new Map();
        const childrenMap = new Map();
        for (const n of list) {
          byId.set(n.id, n);
          const pid = n.parentId || '__root__';
          if (!childrenMap.has(pid)) childrenMap.set(pid, []);
          childrenMap.get(pid).push(n);
        }
        let activeTurnNode = null;
        for (const n of list) {
          if (!n || n.isTopicGroup || n.kind === 'subagent' || n.kind === 'swarm') continue;
          if (!activeTurnNode || (Number(n.turn) || 0) >= (Number(activeTurnNode.turn) || 0)) {
            activeTurnNode = n;
          }
        }
        const activeTurnId = activeTurnNode ? activeTurnNode.id : null;
        const activeRootId = activeTurnId ? getTopicRootId(activeTurnId, byId) : null;
        const doingPathIds = new Set();
        const doingRootIds = new Set();
        for (const n of list) {
          if (getEffStatus(n) === 'DOING') {
            doingPathIds.add(n.id);
            doingRootIds.add(getTopicRootId(n.id, byId));
            for (const aid of getAncestorIds(n.id, byId)) doingPathIds.add(aid);
          }
        }
        return { byId, childrenMap, activeTurnId, activeRootId, doingPathIds, doingRootIds };
      }
      function createDensityState(initialDetail = 1) {
        const d = initialDetail === 2 || initialDetail === 3 ? initialDetail : 1;
        return {
          detail: d,
          collapsedIds: new Set(),
          expandedMoreIds: new Set(),
          expandedEvidenceIds: new Set(),
          expandedRawIds: new Set(),
          nodeDensityOverrides: new Map()
        };
      }
      function cloneDensityState(s) {
        return {
          detail: s.detail,
          collapsedIds: new Set(s.collapsedIds),
          expandedMoreIds: new Set(s.expandedMoreIds),
          expandedEvidenceIds: new Set(s.expandedEvidenceIds),
          expandedRawIds: new Set(s.expandedRawIds),
          nodeDensityOverrides: new Map(s.nodeDensityOverrides)
        };
      }
      function clearDescendantDensityOverrides(nodeId, overrides, indexes) {
        if (!overrides || !indexes || !indexes.childrenMap) return;
        const kids = indexes.childrenMap.get(nodeId) || [];
        for (const k of kids) {
          overrides.delete(k.id);
          clearDescendantDensityOverrides(k.id, overrides, indexes);
        }
      }
      function getNodeEffectiveDensity(node, state, indexes, getEffStatus = defaultGetEffStatus) {
        if (!node) return 1;
        const overrides = state.nodeDensityOverrides;
        if (overrides && overrides.has(node.id)) return overrides.get(node.id);
        const effSt = getEffStatus(node);
        const rootId = indexes && indexes.byId ? getTopicRootId(node.id, indexes.byId) : node.id;
        if (node.parentId && overrides && overrides.has(node.parentId)) {
          const pOv = overrides.get(node.parentId);
          if (pOv >= 2) return pOv;
        }
        if (rootId !== node.id && overrides && overrides.has(rootId)) {
          const rOv = overrides.get(rootId);
          if (rOv >= 2) return rOv;
        }
        if (state.detail === 1) {
          if (isCompletedAutoDensity1(effSt)) return 1;
          if (indexes && indexes.doingRootIds && indexes.doingRootIds.size > 0) {
            if (indexes.doingRootIds.has(rootId) && !state.collapsedIds.has(rootId)) return 2;
            return 1;
          }
          if (indexes && (node.id === indexes.activeTurnId || (rootId === indexes.activeRootId && !state.collapsedIds.has(rootId)))) {
            return 2;
          }
          return 1;
        }
        return state.detail === 3 ? 3 : 2;
      }
      function applyAdaptiveStateForDensity1(nodes, state, indexes, getEffStatus = defaultGetEffStatus) {
        const list = Array.isArray(nodes) ? nodes.filter(Boolean) : [];
        state.collapsedIds.clear();
        state.nodeDensityOverrides.clear();
        state.expandedRawIds.clear();
        state.expandedEvidenceIds.clear();
        const hasDoing = indexes.doingRootIds.size > 0;
        for (const n of list) {
          const kids = indexes.childrenMap.get(n.id) || [];
          if (kids.length > 0) {
            const stayOpen = hasDoing ? indexes.doingPathIds.has(n.id) : n.id === indexes.activeRootId;
            if (!stayOpen) state.collapsedIds.add(n.id);
          }
        }
        for (const n of list) {
          if (getEffStatus(n) === 'DOING') {
            state.collapsedIds.delete(n.id);
            for (const aid of getAncestorIds(n.id, indexes.byId)) {
              state.collapsedIds.delete(aid);
              state.expandedMoreIds.add(aid);
            }
          }
        }
      }
      function applyGlobalDensityChange(nextLevel, nodes, state, indexes, getEffStatus = defaultGetEffStatus) {
        const detail = nextLevel === 2 || nextLevel === 3 ? nextLevel : 1;
        state.detail = detail;
        state.nodeDensityOverrides.clear();
        if (detail === 1) applyAdaptiveStateForDensity1(nodes, state, indexes, getEffStatus);
        else state.collapsedIds.clear();
        return { detail, shouldResetScrollTop: detail === 1 };
      }
      function applyTitleToggle(nodeId, nodes, state, indexes, getEffStatus = defaultGetEffStatus) {
        const node = indexes && indexes.byId ? indexes.byId.get(nodeId) : null;
        if (!node) return '';
        const allKids = indexes.childrenMap.get(nodeId) || [];
        if (allKids.length > 0) {
          const willExpand = state.collapsedIds.has(nodeId);
          if (willExpand) {
            state.collapsedIds.delete(nodeId);
            clearDescendantDensityOverrides(nodeId, state.nodeDensityOverrides, indexes);
            state.nodeDensityOverrides.set(nodeId, 2);
            return 'expanded-d2';
          }
          state.collapsedIds.add(nodeId);
          state.nodeDensityOverrides.delete(nodeId);
          clearDescendantDensityOverrides(nodeId, state.nodeDensityOverrides, indexes);
          return 'collapsed';
        }
        const curD = getNodeEffectiveDensity(node, state, indexes, getEffStatus);
        if (curD <= 1) {
          state.nodeDensityOverrides.set(nodeId, 2);
          return 'leaf-d2';
        }
        state.nodeDensityOverrides.set(nodeId, 1);
        state.expandedEvidenceIds.delete(nodeId);
        state.expandedRawIds.delete(nodeId);
        return 'leaf-d1';
      }
      function applyStatusChangeSideEffects(node, state, indexes, getEffStatus = defaultGetEffStatus) {
        if (!node) return '';
        const effSt = getEffStatus(node);
        if (isCompletedAutoDensity1(effSt)) {
          state.nodeDensityOverrides.set(node.id, 1);
          state.expandedRawIds.delete(node.id);
          state.expandedEvidenceIds.delete(node.id);
          if (node.isTopicGroup) {
            clearDescendantDensityOverrides(node.id, state.nodeDensityOverrides, indexes);
            if (state.detail === 1 && !indexes.doingPathIds.has(node.id)) state.collapsedIds.add(node.id);
          }
          return 'completed-d1';
        }
        if (effSt === 'DOING') {
          for (const aid of getAncestorIds(node.id, indexes.byId)) {
            state.collapsedIds.delete(aid);
            state.expandedMoreIds.add(aid);
          }
          state.collapsedIds.delete(node.id);
          const targetD = state.detail === 3 ? 3 : 2;
          state.nodeDensityOverrides.set(node.id, targetD);
          return targetD === 3 ? 'doing-d3' : 'doing-d2';
        }
        if (state.nodeDensityOverrides.get(node.id) === 3) state.nodeDensityOverrides.delete(node.id);
        return '';
      }
      function expandNodeFromRulerState(node, state, indexes, { maxShown = 5, getEffStatus = defaultGetEffStatus } = {}) {
        if (!node) return 'max';
        const id = node.id;
        for (const aid of getAncestorIds(id, indexes.byId)) {
          state.collapsedIds.delete(aid);
          state.expandedMoreIds.add(aid);
        }
        const kids = indexes.childrenMap.get(id) || [];
        const curD = getNodeEffectiveDensity(node, state, indexes, getEffStatus);
        if (kids.length > 0 && state.collapsedIds.has(id)) {
          state.collapsedIds.delete(id);
          clearDescendantDensityOverrides(id, state.nodeDensityOverrides, indexes);
          state.nodeDensityOverrides.set(id, 2);
          return 'unfolded-d2';
        }
        if (!node.isTopicGroup && curD < 2) {
          state.nodeDensityOverrides.set(id, 2);
          return 'elevated-d2';
        }
        if (kids.length > maxShown && !state.expandedMoreIds.has(id)) {
          state.expandedMoreIds.add(id);
          return 'expanded-more';
        }
        if (!node.isTopicGroup && curD < 3) {
          state.nodeDensityOverrides.set(id, 3);
          return 'elevated-d3';
        }
        if (!state.expandedRawIds.has(id) && !node.isTopicGroup && (node.userPreview || node.replyPreview)) {
          state.expandedRawIds.add(id);
          return 'expanded-raw';
        }
        return 'max';
      }
      function applyDoubleClickElevate(node, state, indexes, getEffStatus = defaultGetEffStatus) {
        if (!node) return '';
        const id = node.id;
        if (node.isTopicGroup) {
          state.collapsedIds.delete(id);
          clearDescendantDensityOverrides(id, state.nodeDensityOverrides, indexes);
          state.nodeDensityOverrides.set(id, 3);
          return 'topic-d3';
        }
        const curD = getNodeEffectiveDensity(node, state, indexes, getEffStatus);
        if (curD < 3) {
          state.nodeDensityOverrides.set(id, 3);
          return 'elevated-d3';
        }
        if ((node.userPreview || node.replyPreview) && !state.expandedRawIds.has(id)) {
          state.expandedRawIds.add(id);
          return 'expanded-raw';
        }
        state.expandedRawIds.delete(id);
        state.nodeDensityOverrides.set(id, 2);
        return 'reverted-d2';
      }
      function densityToSliderPercent(level) {
        const n = Number(level);
        const clamped = Number.isFinite(n) ? Math.max(1, Math.min(3, Math.round(n))) : 1;
        return (clamped - 1) * 50;
      }
      function sliderRatioToDensity(ratio) {
        const n = Number(ratio);
        if (!Number.isFinite(n)) return 1;
        const clamped = Math.max(0, Math.min(1, n));
        return Math.max(1, Math.min(3, Math.round(clamped * 2) + 1));
      }
      function normalizeBranchFileConflictsMap(raw) {
        const out = new Map();
        if (!raw || typeof raw !== 'object') return out;
        if (Array.isArray(raw)) {
          for (const entry of raw) {
            if (
              entry &&
              typeof entry.file === 'string' &&
              entry.file &&
              Array.isArray(entry.nodes) &&
              entry.nodes.length >= 2
            ) {
              out.set(entry.file, entry.nodes);
            }
          }
          return out;
        }
        for (const [filePath, list] of Object.entries(raw)) {
          if (filePath && Array.isArray(list) && list.length >= 2) {
            out.set(filePath, list);
          }
        }
        return out;
      }
      return {
        COMPLETED_DENSITY1_STATUSES,
        isCompletedAutoDensity1,
        getTopicRootId,
        getAncestorIds,
        buildDensityIndexes,
        createDensityState,
        cloneDensityState,
        clearDescendantDensityOverrides,
        getNodeEffectiveDensity,
        applyAdaptiveStateForDensity1,
        applyGlobalDensityChange,
        applyTitleToggle,
        applyStatusChangeSideEffects,
        expandNodeFromRulerState,
        applyDoubleClickElevate,
        defaultGetEffStatus,
        densityToSliderPercent,
        sliderRatioToDensity,
        normalizeBranchFileConflictsMap
      };
    })();

    const DSH_BRANCH_STATUS_MAP = {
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
    function getEffectiveStatus(node) {
      if (!node || typeof node !== 'object') return 'TODO';
      if (node.effectiveStatus) return normalizeClientStatus(node.effectiveStatus) || 'TODO';
      if (node.isStatusManual && node.status) return normalizeClientStatus(node.status) || 'TODO';
      if (node.isStale) return 'TOREVIEW';
      if (node.branchMeta && node.branchMeta.status) {
        const mapped = DSH_BRANCH_STATUS_MAP[String(node.branchMeta.status).trim().toLowerCase()];
        if (mapped) return mapped;
      }
      return node.status ? (normalizeClientStatus(node.status) || 'TODO') : 'TODO';
    }

    const wakeupReadMemory = new Map();
    function wakeupStorageKey(sid) { return `dsh-ol-wakeup-read:${sid}`; }
    function loadWakeupReadMap(sid) {
      if (!sid) return new Map();
      if (wakeupReadMemory.has(sid)) return wakeupReadMemory.get(sid);
      const map = new Map();
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          const raw = window.localStorage.getItem(wakeupStorageKey(sid));
          if (raw) {
            const obj = JSON.parse(raw);
            if (obj && typeof obj === 'object') {
              for (const [k, v] of Object.entries(obj)) {
                const ts = Number(v);
                if (Number.isFinite(ts) && ts > 0) map.set(k, ts);
              }
            }
          }
        }
      } catch {}
      wakeupReadMemory.set(sid, map);
      return map;
    }
    function saveWakeupReadMap(sid, map) {
      if (!sid) return;
      wakeupReadMemory.set(sid, map);
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          const obj = {};
          for (const [k, v] of map.entries()) obj[k] = v;
          window.localStorage.setItem(wakeupStorageKey(sid), JSON.stringify(obj));
        }
      } catch {}
    }

    function getNodeTimeRange(node, indexes) {
      if (!node) return { startMs: 0, endMs: 0 };
      const ts = Number(node.createdAt || node.updatedAt || 0);
      if (ts > 0) return { startMs: ts, endMs: ts };
      const kids = indexes.childrenMap.get(node.id) || [];
      let startMs = 0;
      let endMs = 0;
      for (const k of kids) {
        if (isBranchNode(k)) continue;
        const kt = Number(k.createdAt || k.updatedAt || 0);
        if (kt > 0) {
          if (!startMs || kt < startMs) startMs = kt;
          if (!endMs || kt > endMs) endMs = kt;
        }
      }
      return { startMs, endMs };
    }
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
        else if (n.isStale || st === 'ERRORED') tone = 'stale';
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
        if (lens === 'qa') return isQuestionNode(node);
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
            : `[${formatTurn(node.turn)}] ${lens === 'qa' && node.question ? node.question : node.title}`;
        lines.push(`${ind}- **${label}** ${flags.join(' ')}`.trimEnd());
        if (lens === 'qa') {
          const answerText = node.conclusion || node.replyPreview || '';
          if (isQuestionNode(node) && answerText) lines.push(`${ind}  - A: ${answerText}`);
        } else {
          if (node.question) lines.push(`${ind}  - Q: ${node.question}`);
          if (node.conclusion && lens !== 'open') lines.push(`${ind}  - ${i18n.concKind}: ${node.conclusion}`);
          if (lens !== 'conclusions') {
            for (const item of node.openItems || []) lines.push(`${ind}  - ${i18n.openKind}: ${item}`);
          }
          if (lens === 'all' && Array.isArray(node.touchedFiles) && node.touchedFiles.length > 0) {
            lines.push(`${ind}  - Files: ${node.touchedFiles.map((f) => '`' + f + '`').join(', ')}`);
          }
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

    function deriveFallbackEntries(items) {
      if (!Array.isArray(items) || items.length === 0) return [];
      const groupItems = [];
      let i = 0;
      while (i < items.length) {
        const it = items[i];
        if (!isBranchNode(it)) {
          const branches = [];
          let j = i + 1;
          while (j < items.length && isBranchNode(items[j])) {
            branches.push(items[j]);
            j += 1;
          }
          groupItems.push({ kind: 'unit', main: it, branches, compacted: Boolean(it.compacted) });
          i = j;
        } else {
          groupItems.push({ kind: 'unit', main: it, branches: [], compacted: Boolean(it.compacted) });
          i += 1;
        }
      }
      return [{ kind: 'group', rootId: '__fallback__', items: groupItems, isCompactedGroup: false }];
    }

    function AttentionRuler({
      ruler,
      nodes,
      highlightedId,
      linkedNodeIds,
      detail,
      isBound,
      lang,
      i18n,
      scrollerRef,
      scrollToEndRef,
      hasInitScrollRef,
      isUnreadWakeup,
      onSelectNode,
      onSetDensity,
      onQuoteZipper
    }) {
      const sparkRef = useRef(null);
      const railRef = useRef(null);
      const densityRailRef = useRef(null);
      const lastDragLvlRef = useRef(0);
      const [hoveredSparkId, setHoveredSparkId] = useState(null);
      const [hoveredZipperId, setHoveredZipperId] = useState(null);
      const [hoveredCtx, setHoveredCtx] = useState(false);
      const [hoveredDensity, setHoveredDensity] = useState(false);
      const [dragRatio, setDragRatio] = useState(null);
      const [openZipperId, setOpenZipperId] = useState(null);

      const items = useMemo(() => getRulerItems({ ruler, nodes }), [ruler, nodes]);
      const itemMap = useMemo(() => new Map(items.map((it) => [it.id, it])), [items]);
      const entries = useMemo(() => {
        if (ruler && Array.isArray(ruler.entries) && ruler.entries.length > 0) return ruler.entries;
        return deriveFallbackEntries(items);
      }, [ruler, items]);
      const compactions = useMemo(
        () => (ruler && Array.isArray(ruler.compactions) ? ruler.compactions : []),
        [ruler]
      );
      const contextUsage = ruler && ruler.contextUsage ? ruler.contextUsage : null;

      const flatSparkOrder = useMemo(() => {
        const order = [];
        for (const entry of entries) {
          if (entry.kind === 'compaction') continue;
          for (const it of entry.items || []) {
            if (it.kind === 'compaction') continue;
            if (it.main && it.main.id) order.push(it.main.id);
            for (const b of it.branches || []) if (b && b.id) order.push(b.id);
          }
        }
        return order;
      }, [entries]);
      const hoveredIdx = hoveredSparkId ? flatSparkOrder.indexOf(hoveredSparkId) : -1;

      const updateRail = useCallback(() => {
        const scroller = scrollerRef && scrollerRef.current;
        const track = sparkRef.current;
        const rail = railRef.current;
        if (!scroller || !track || !rail || typeof scroller.getBoundingClientRect !== 'function') return;
        const sRect = scroller.getBoundingClientRect();
        const visIds = [];
        scroller.querySelectorAll('[data-dsh-ol-node]').forEach((el) => {
          const r = el.getBoundingClientRect();
          if (r.bottom > sRect.top + 8 && r.top < sRect.bottom - 8) {
            visIds.push(el.getAttribute('data-dsh-ol-node'));
          }
        });
        if (!visIds.length) { rail.style.width = '0px'; return; }
        const tRect = track.getBoundingClientRect();
        let minL = Infinity;
        let maxR = -Infinity;
        for (const id of visIds) {
          const cell = track.querySelector(`[data-dsh-ol-spark="${id}"]`);
          if (!cell) continue;
          const cr = cell.getBoundingClientRect();
          if (cr.left - tRect.left < minL) minL = cr.left - tRect.left;
          if (cr.right - tRect.left > maxR) maxR = cr.right - tRect.left;
        }
        if (minL === Infinity) { rail.style.width = '0px'; return; }
        const cl = Math.max(0, minL);
        const cr = Math.min(tRect.width, maxR);
        rail.style.left = `${cl}px`;
        rail.style.width = `${Math.max(10, cr - cl)}px`;
      }, [scrollerRef]);

      // Horizontal wheel scrubbing & viewport rail tracking
      useEffect(() => {
        const el = sparkRef.current;
        const scroller = scrollerRef && scrollerRef.current;
        if (!el || typeof el.addEventListener !== 'function') return undefined;
        const onWheel = (e) => {
          if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
            e.preventDefault();
            el.scrollLeft += e.deltaY;
            updateRail();
          }
        };
        el.addEventListener('wheel', onWheel, { passive: false });
        el.addEventListener('scroll', updateRail, { passive: true });
        if (scroller && typeof scroller.addEventListener === 'function') {
          scroller.addEventListener('scroll', updateRail, { passive: true });
        }
        if (typeof window !== 'undefined') window.addEventListener('resize', updateRail);
        return () => {
          el.removeEventListener('wheel', onWheel);
          el.removeEventListener('scroll', updateRail);
          if (scroller && typeof scroller.removeEventListener === 'function') {
            scroller.removeEventListener('scroll', updateRail);
          }
          if (typeof window !== 'undefined') window.removeEventListener('resize', updateRail);
        };
      }, [scrollerRef, updateRail]);

      useEffect(() => {
        const sparkEl = sparkRef.current;
        if (sparkEl && (scrollToEndRef.current || !hasInitScrollRef.current) && items.length > 0) {
          sparkEl.scrollLeft = sparkEl.scrollWidth;
          hasInitScrollRef.current = true;
          scrollToEndRef.current = false;
        }
        updateRail();
      }, [ruler, nodes, items.length, scrollToEndRef, hasInitScrollRef, updateRail]);

      useEffect(() => {
        if (!openZipperId || typeof window === 'undefined') return undefined;
        const onDown = (e) => {
          if (e && e.target && e.target.closest && e.target.closest('.dsh-ol-zippop, .dsh-ol-zipper')) return;
          setOpenZipperId(null);
        };
        window.addEventListener('mousedown', onDown);
        return () => window.removeEventListener('mousedown', onDown);
      }, [openZipperId]);

      function renderSparkCell(item) {
        const effSt = item.effectiveStatus || item.status || 'TODO';
        const stMeta = getStatusMeta(effSt);
        const color = item.color || stMeta.color || '#8a8f98';
        const isBr = isBranchNode(item);
        let cls = 'dsh-ol-scell';
        if (isBr) {
          cls += ' branch';
          if (item.weightTier === 'br-run' || effSt === 'DOING') cls += ' h-br-run';
          else if (item.weightTier === 'br-wait') cls += ' h-br-wait';
          else cls += ' h-br-done';
        } else {
          const tier = item.weightTier || 'done';
          if (tier === 'done-minor') cls += ' s-done-minor';
          else if (tier === 'done-rich') cls += ' s-done-rich';
          else if (tier === 'focus-hi') cls += ' s-focus-hi';
          else if (tier === 'focus') cls += ' s-focus';
          else if (tier === 'open') cls += ' s-open';
          else cls += ' s-done';
        }
        if (item.isMotion || effSt === 'DOING') cls += ' doing-motion';
        if (item.compacted) cls += ' compacted';
        const isPinned = Boolean(item.pinned);
        const impLevel = Math.max(0, Math.min(3, Math.round(Number(item.importance) || 0)));
        if (isPinned) cls += ' pinned';
        if (impLevel > 0) {
          cls += ' imp';
          if (impLevel >= 2) cls += ' imp-hi';
        }
        if (highlightedId === item.id) cls += ' active';
        if (linkedNodeIds && linkedNodeIds.has(item.id)) cls += ' file-linked';
        const myIdx = flatSparkOrder.indexOf(item.id);
        if (hoveredIdx >= 0 && myIdx === hoveredIdx) cls += ' dock-hover';
        else if (hoveredIdx >= 0 && Math.abs(myIdx - hoveredIdx) === 1) cls += ' dock-near';

        const unread = typeof isUnreadWakeup === 'function' ? isUnreadWakeup(item) : Boolean(item.unreadWakeup);
        const stLbl = lang === 'zh' ? stMeta.zhLabel : stMeta.label;
        const pinTip = isPinned ? ` · ${i18n.pinnedTag}` : '';
        const label = item.isTopicGroup ? item.title : `${formatTurn(item.turn)} ${item.title}`;
        return h('div', {
          key: item.id,
          'data-dsh-ol-spark': item.id,
          className: cls,
          style: { '--spark-color': color },
          title: `${label} · ${stLbl}${pinTip} · ${i18n.sparkClickTip}`,
          onMouseEnter: () => { setHoveredZipperId(null); setHoveredSparkId(item.id); },
          onClick: () => {
            setOpenZipperId(null);
            if (typeof onSelectNode === 'function') onSelectNode(item.id);
          }
        },
          isPinned ? h('span', { className: 'dsh-ol-sparkpin', 'aria-hidden': 'true' }, ICON_PIN_FILLED(9)) : null,
          unread ? h('span', { className: 'dsh-ol-sparkwakeup' }) : null
        );
      }

      function renderZipperBtn(cpEntry) {
        const cp = cpEntry.compaction || cpEntry;
        return h('button', {
          key: `zip-${cp.id}`,
          type: 'button',
          className: `dsh-ol-zipper${cpEntry.isLatest ? '' : ' older'}`,
          'aria-label': i18n.zipperInfo(cp.index, cp.compactedTurns),
          onMouseEnter: () => { setHoveredSparkId(null); setHoveredZipperId(cp.id); },
          onClick: () => { setHoveredZipperId(null); setOpenZipperId((cur) => (cur === cp.id ? null : cp.id)); }
        }, ZIPPER_RULER_SVG());
      }

      const list = Array.isArray(nodes) ? nodes : [];
      const topicCnt =
        ruler && ruler.stats && Number.isFinite(ruler.stats.topicsCount)
          ? ruler.stats.topicsCount
          : list.filter((n) => !n.parentId).length;
      const realTurnCnt =
        ruler && ruler.stats && Number.isFinite(ruler.stats.realTurnsCount)
          ? ruler.stats.realTurnsCount
          : list.filter((n) => !n.isTopicGroup && !isBranchNode(n)).length || list.length;

      const openCp = openZipperId ? compactions.find((c) => c.id === openZipperId) : null;
      const showScrub = !openZipperId && (hoveredSparkId || hoveredZipperId || hoveredDensity || dragRatio !== null || (hoveredCtx && contextUsage));
      let scrubContent = null;
      if (showScrub) {
        if (hoveredDensity || dragRatio !== null) {
          const previewLvl = dragRatio !== null ? DENSITY_HELPERS.sliderRatioToDensity(dragRatio) : detail;
          const isZh = lang !== 'en';
          const dTitle = previewLvl === 1
            ? (isZh ? '密度 1 · 仅展开进行中' : 'Density 1 · Active only')
            : previewLvl === 3
              ? (isZh ? '密度 3 · 近景全细节' : 'Density 3 · Full detail')
              : (isZh ? '密度 2 · 中景摘要' : 'Density 2 · Summary');
          const dHint = previewLvl === 1
            ? (isZh ? '拖动或点击切换' : 'Drag or click')
            : previewLvl === 3
              ? (isZh ? '含证据与原始对话' : 'Evidence & raw log')
              : (isZh ? '含结论与产物摘要' : 'Conclusion & files');
          scrubContent = [
            h('span', { key: 'dt', className: 'dsh-ol-scrub-title' }, dTitle),
            h('span', { key: 'dm', className: 'dsh-ol-scrub-meta' }, dHint)
          ];
        } else if (hoveredZipperId) {
          const cp = compactions.find((c) => c.id === hoveredZipperId);
          if (cp) {
            scrubContent = [
              h('span', { key: 'zi', style: { color: 'var(--dsh-ol-sec)', display: 'inline-flex' } }, ICON_ZIPPER()),
              h('span', { key: 'zt', className: 'dsh-ol-scrub-title' }, i18n.zipperHoverTitle(cp.index, cp.compactedTurns)),
              h('span', { key: 'zm', className: 'dsh-ol-scrub-meta' }, i18n.zipperHoverHint)
            ];
          }
        } else if (hoveredCtx && contextUsage) {
          const u = contextUsage;
          if (u.mode === 'tokens-only' || u.pct === null) {
            scrubContent = [
              h('span', { key: 'ct', className: 'dsh-ol-scrub-title' }, i18n.ctxTokensOnly(formatTokensK(u.usedTokens))),
              h('span', { key: 'cm', className: 'dsh-ol-scrub-meta' }, i18n.ctxUnknownCap)
            ];
          } else {
            const pct = Math.max(0, Math.min(100, Math.round(Number(u.pct) || 0)));
            const cap = u.maxTokens > 0 ? ` / ${formatTokensK(u.maxTokens)}` : '';
            const hint = pct >= 90 ? i18n.ctxHintHigh : pct >= 85 ? i18n.ctxHintWarm : i18n.ctxHintNormal;
            scrubContent = [
              h('span', { key: 'ct', className: 'dsh-ol-scrub-title' }, i18n.ctxUsedExact(pct, formatTokensK(u.usedTokens), cap)),
              h('span', { key: 'cm', className: 'dsh-ol-scrub-meta' }, hint)
            ];
          }
        } else if (hoveredSparkId) {
          const it = itemMap.get(hoveredSparkId);
          if (it) {
            const effSt = it.effectiveStatus || it.status || 'TODO';
            const stMeta = getStatusMeta(effSt);
            const stColor = it.color || stMeta.color || '#8a8f98';
            const stLabel = lang === 'zh' ? stMeta.zhLabel : stMeta.label;
            const unread = typeof isUnreadWakeup === 'function' ? isUnreadWakeup(it) : Boolean(it.unreadWakeup);
            const cmdTotal = (it.cmdOk || 0) + (it.cmdBad || 0);
            const metaParts = [
              it.pinned ? (lang === 'zh' ? '已置顶' : 'pinned') : '',
              unread ? i18n.wakeupLabel : '',
              it.compacted ? (lang === 'zh' ? '已压缩' : 'compacted') : '',
              stLabel,
              it.filesCount > 0 ? (lang === 'zh' ? `${it.filesCount} 文件` : `${it.filesCount} files`) : '',
              cmdTotal > 0 ? `${it.cmdOk || 0}✓${it.cmdBad ? ` ${it.cmdBad}×` : ''}` : ''
            ].filter(Boolean).join(' · ');
            const pfx = it.isTopicGroup ? '' : isBranchNode(it) ? '↳ ' : `${formatTurn(it.turn)} `;
            scrubContent = [
              h('span', { key: 'si', style: { color: stColor, display: 'inline-flex' } }, renderStatusSvgEl(effSt, false, 12)),
              it.pinned ? h('span', { key: 'pi', style: { color: 'var(--dsh-ol-warn)', display: 'inline-flex' } }, ICON_PIN_FILLED(11)) : null,
              h('span', { key: 'st', className: 'dsh-ol-scrub-title' }, `${pfx}${it.title}`),
              h('span', { key: 'sm', className: 'dsh-ol-scrub-meta' }, metaParts)
            ];
          }
        }
      }

      const showCtx = Boolean(contextUsage && (contextUsage.usedTokens > 0 || contextUsage.pct !== null));
      const isTokensOnly = showCtx && (contextUsage.mode === 'tokens-only' || contextUsage.pct === null);
      const ctxPct = showCtx && !isTokensOnly ? Math.max(0, Math.min(100, Math.round(Number(contextUsage.pct) || 0))) : 0;
      const ctxCls = `dsh-ol-ctxmeter${!isTokensOnly && ctxPct >= 90 ? ' high' : !isTokensOnly && ctxPct >= 85 ? ' warm' : ''}`;

      return h('div', { className: 'dsh-ol-rulerwrap' },
        openCp
          ? h('div', { className: 'dsh-ol-zippop' },
              h('div', { className: 'dsh-ol-zippop-info' },
                h('span', { style: { display: 'inline-flex', color: 'var(--dsh-ol-sec)' } }, ICON_ZIPPER()),
                h('span', null, i18n.zipperInfo(openCp.index, openCp.compactedTurns))
              ),
              h('div', { className: 'dsh-ol-zippop-acts' },
                h('button', {
                  type: 'button',
                  className: 'dsh-ol-chip',
                  onClick: () => {
                    setOpenZipperId(null);
                    if (typeof onQuoteZipper === 'function') onQuoteZipper(openCp);
                  }
                }, ICON_QUOTE(), ' ', openCp.quote && openCp.quote.kind === 'pins' && openCp.quote.count > 0 ? i18n.zipperQuotePins(openCp.quote.count) : i18n.zipperQuoteConc),
                h('button', {
                  type: 'button',
                  className: 'dsh-ol-chip icon',
                  title: i18n.close,
                  onClick: () => setOpenZipperId(null)
                }, '×')
              )
            )
          : null,
        h('div', { className: 'dsh-ol-ruler' },
          h('div', { className: 'dsh-ol-sparkbox' },
            h('div', {
              className: `dsh-ol-spark${hoveredZipperId ? ' zipper-hover' : ''}`,
              ref: sparkRef,
              onMouseLeave: () => { setHoveredSparkId(null); setHoveredZipperId(null); }
            },
              entries.map((entry, ei) => {
                if (entry.kind === 'compaction') return renderZipperBtn(entry);
                return h('div', {
                  key: `grp-${entry.rootId}-${ei}`,
                  className: `dsh-ol-tgroup${entry.isCompactedGroup ? ' compacted' : ''}`
                },
                  (entry.items || []).map((it, ii) => {
                    if (it.kind === 'compaction') return renderZipperBtn(it);
                    const mainEl = renderSparkCell(it.main);
                    if (Array.isArray(it.branches) && it.branches.length > 0) {
                      return h('div', { key: `unit-${it.main.id}-${ii}`, className: 'dsh-ol-tunit' },
                        mainEl,
                        h('div', { className: 'dsh-ol-bcluster' }, it.branches.map((b) => renderSparkCell(b)))
                      );
                    }
                    return mainEl;
                  })
                );
              })
            ),
            h('div', { className: 'dsh-ol-vrail', ref: railRef })
          ),
          h('div', { className: 'dsh-ol-ruler__side' },
            (() => {
              const safeDetail = detail === 2 ? 2 : detail === 3 ? 3 : 1;
              const activeRatio = dragRatio !== null ? dragRatio : DENSITY_HELPERS.densityToSliderPercent(safeDetail) / 100;
              const pctWidth = `${Math.round(activeRatio * 1000) / 10}%`;
              const calcRatio = (e) => {
                const el = densityRailRef.current;
                if (!el) return 0;
                const rect = el.getBoundingClientRect();
                if (!(rect.width > 0)) return 0;
                return Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              };
              const finishDrag = (e) => {
                if (dragRatio === null) return;
                setDragRatio(null);
                try {
                  const cur = e && e.currentTarget;
                  if (cur && e.pointerId !== undefined && cur.hasPointerCapture && cur.hasPointerCapture(e.pointerId)) {
                    cur.releasePointerCapture(e.pointerId);
                  }
                } catch {}
              };
              return h('div', {
                className: `dsh-ol-dseg${!isBound ? ' disabled' : ''}`,
                role: 'group',
                'aria-label': i18n.densityTip,
                onMouseEnter: () => setHoveredDensity(true),
                onMouseLeave: () => setHoveredDensity(false)
              },
                h('button', {
                  type: 'button',
                  className: 'dsh-ol-dseg-icon',
                  disabled: !isBound,
                  'aria-label': i18n.densityTip,
                  title: lang === 'zh' ? '点击循环切换密度' : 'Click to cycle density',
                  onClick: () => {
                    const nextLvl = safeDetail === 1 ? 2 : safeDetail === 2 ? 3 : 1;
                    if (typeof onSetDensity === 'function') onSetDensity(nextLvl);
                  }
                }, safeDetail === 1 ? ICON_DENSITY_1() : safeDetail === 2 ? ICON_DENSITY_2() : ICON_DENSITY_3()),
                h('div', { className: 'dsh-ol-dbody' },
                  h('div', {
                    className: `dsh-ol-dtrack${dragRatio !== null ? ' dragging' : ''}`,
                    role: 'slider',
                    tabIndex: isBound ? 0 : -1,
                    'aria-valuemin': 1,
                    'aria-valuemax': 3,
                    'aria-valuenow': safeDetail,
                    'aria-label': i18n.densityTip,
                    style: { '--slider-ratio': String(activeRatio) },
                    onPointerDown: (e) => {
                      if (!isBound || (e.button !== undefined && e.button !== 0)) return;
                      e.preventDefault();
                      try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
                      const r = calcRatio(e);
                      lastDragLvlRef.current = safeDetail;
                      setDragRatio(r);
                      const nextLvl = DENSITY_HELPERS.sliderRatioToDensity(r);
                      if (nextLvl !== lastDragLvlRef.current) {
                        lastDragLvlRef.current = nextLvl;
                        if (typeof onSetDensity === 'function') onSetDensity(nextLvl);
                      }
                    },
                    onPointerMove: (e) => {
                      if (dragRatio === null) return;
                      const r = calcRatio(e);
                      setDragRatio(r);
                      const nextLvl = DENSITY_HELPERS.sliderRatioToDensity(r);
                      if (nextLvl !== lastDragLvlRef.current) {
                        lastDragLvlRef.current = nextLvl;
                        if (typeof onSetDensity === 'function') onSetDensity(nextLvl);
                      }
                    },
                    onPointerUp: finishDrag,
                    onPointerCancel: finishDrag,
                    onKeyDown: (e) => {
                      if (!isBound) return;
                      let nextLvl = null;
                      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') nextLvl = Math.max(1, safeDetail - 1);
                      else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') nextLvl = Math.min(3, safeDetail + 1);
                      else if (e.key === 'Home') nextLvl = 1;
                      else if (e.key === 'End') nextLvl = 3;
                      if (nextLvl !== null) {
                        e.preventDefault();
                        if (nextLvl !== safeDetail && typeof onSetDensity === 'function') onSetDensity(nextLvl);
                      }
                    }
                  },
                    h('div', { className: 'dsh-ol-drail', ref: densityRailRef },
                      h('span', { className: 'dsh-ol-dfill', style: { width: pctWidth } }),
                      h('span', { className: 'dsh-ol-ddot', style: { left: '0%' } }),
                      h('span', { className: 'dsh-ol-ddot', style: { left: '50%' } }),
                      h('span', { className: 'dsh-ol-ddot', style: { left: '100%' } })
                    ),
                    h('span', { className: 'dsh-ol-dthumb' })
                  ),
                  h('div', { className: 'dsh-ol-dstops' },
                    [1, 2, 3].map((lvl) =>
                      h('button', {
                        key: lvl,
                        type: 'button',
                        className: `dsh-ol-dstop${safeDetail === lvl ? ' on' : ''}`,
                        disabled: !isBound,
                        'aria-label': `Density ${lvl}`,
                        onClick: () => { if (typeof onSetDensity === 'function') onSetDensity(lvl); }
                      }, String(lvl))
                    )
                  )
                )
              );
            })(),
            h('span', { className: 'dsh-ol-rmeta' }, i18n.footer(topicCnt, realTurnCnt)),
            showCtx
              ? h('div', {
                  className: ctxCls,
                  onMouseEnter: () => setHoveredCtx(true),
                  onMouseLeave: () => setHoveredCtx(false)
                },
                  !isTokensOnly ? h('div', { className: 'dsh-ol-ctxbar' }, h('div', { className: 'dsh-ol-ctxfill', style: { width: `${ctxPct}%` } })) : null,
                  h('span', { className: 'dsh-ol-ctxpct' }, isTokensOnly ? formatTokensK(contextUsage.usedTokens) : `${ctxPct}%`)
                )
              : null
          )
        ),
        h('div', { className: `dsh-ol-scrub${scrubContent ? ' visible' : ''}` }, scrubContent)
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
          : { title: '', workspace: '', updatedAt: 0, refined: false, hasUnrefinedTurns: false, parentSession: null, compactions: [], contextUsage: null, branchFileConflicts: {}, nodes: [], resumeBanner: null }
      );
      const [lens, setLens] = useState('all');
      const [rawQuery, setRawQuery] = useState('');
      const [query, setQuery] = useState('');
      const [fileFilter, setFileFilter] = useState('');
      const [hoveredFile, setHoveredFile] = useState('');
      const [hoveredNodeId, setHoveredNodeId] = useState(null);
      const [densityState, setDensityState] = useState(() => DENSITY_HELPERS.createDensityState(1));
      const [longTextExpanded, setLongTextExpanded] = useState({});
      const [wakeupReadVer, setWakeupReadVer] = useState(0);
      const [highlightedId, setHighlightedId] = useState(null);
      const [foldAll, setFoldAll] = useState(false);
      const [toast, setToast] = useState('');
      const [menu, setMenu] = useState(null);
      const [statusPicker, setStatusPicker] = useState(null);
      const [busy, setBusy] = useState(false);
      const [refining, setRefining] = useState(false);
      const [forceTheme, setForceTheme] = useState('');
      const [updateInfo, setUpdateInfo] = useState(null);
      const [dismissedUpdateVer, setDismissedUpdateVer] = useState('');

      const detail = densityState.detail;
      const rootRef = useRef(null);
      const scrollRef = useRef(null);
      const toastTimerRef = useRef(null);
      const clickTimerRef = useRef({ timer: null, id: null });
      const idleStreakRef = useRef(0);
      const updatedAtRef = useRef((cachedHit && cachedHit.payload && cachedHit.payload.updatedAt) || 0);
      const lastCachedAtRef = useRef((cachedHit && cachedHit.payload && cachedHit.payload.updatedAt) || 0);
      const isPanelVisibleRef = useRef(true);
      const eventDrivenRef = useRef(false);
      const prevSparkCountRef = useRef(getRulerItems(payload).length);
      const prevStatusMapRef = useRef(new Map());
      const hasAdaptiveInitRef = useRef(false);
      const resetScrollTopRef = useRef(false);
      const userSelectedRef = useRef(false);
      const hasInitScrollRef = useRef(false);
      const scrollRulerEndRef = useRef(false);
      const busyRef = useRef(false);
      const refiningRef = useRef(false);
      const aliveRef = useRef(true);
      const sidRef = useRef(sessionId);
      const wakeupMapRef = useRef(loadWakeupReadMap(sessionId));

      busyRef.current = busy;
      refiningRef.current = refining;
      sidRef.current = sessionId;

      useEffect(() => {
        wakeupMapRef.current = loadWakeupReadMap(sessionId);
        hasAdaptiveInitRef.current = false;
        prevStatusMapRef.current = new Map();
        setFileFilter('');
        setHoveredFile('');
        setHoveredNodeId(null);
        setLongTextExpanded({});
        setDensityState(DENSITY_HELPERS.createDensityState(1));
      }, [sessionId]);

      useEffect(() => {
        if (resetScrollTopRef.current && scrollRef.current) {
          scrollRef.current.scrollTop = 0;
          resetScrollTopRef.current = false;
        }
      }, [densityState, payload]);

      const isUnreadWakeup = useCallback((nodeOrItem) => {
        if (!nodeOrItem || !nodeOrItem.unreadWakeup) return false;
        const readAt = wakeupMapRef.current.get(nodeOrItem.id) || 0;
        const wakeupAt = Number(nodeOrItem.wakeupAt) || 0;
        if (readAt <= 0) return true;
        return wakeupAt > 0 && wakeupAt > readAt;
      }, [wakeupReadVer]);

      const markWakeupRead = useCallback((nodeId, nodeList) => {
        const list = nodeList || (Array.isArray(payload.nodes) ? payload.nodes : []);
        const node = list.find((n) => n && n.id === nodeId);
        if (!node || !node.unreadWakeup) return;
        const readAt = wakeupMapRef.current.get(nodeId) || 0;
        const wakeupAt = Number(node.wakeupAt) || 0;
        if (readAt > 0 && !(wakeupAt > 0 && wakeupAt > readAt)) return;
        wakeupMapRef.current.set(nodeId, Math.max(Date.now(), wakeupAt));
        saveWakeupReadMap(sidRef.current, wakeupMapRef.current);
        setWakeupReadVer((v) => v + 1);
      }, [payload.nodes]);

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
        const prevStatuses = prevStatusMapRef.current;
        const nextSpark = getRulerItems(next);
        const latestId = getLatestNodeId(next);
        const nextStatuses = new Map(next.nodes.map((n) => [n.id, getEffectiveStatus(n)]));
        updatedAtRef.current = next.updatedAt || updatedAtRef.current;
        prevSparkCountRef.current = nextSpark.length;
        prevStatusMapRef.current = nextStatuses;
        setPayload(next);
        if (Object.prototype.hasOwnProperty.call(next, 'updateInfo')) {
          setUpdateInfo(next.updateInfo || null);
        }

        if (!hasAdaptiveInitRef.current && next.nodes.length > 0) {
          hasAdaptiveInitRef.current = true;
          setDensityState((cur) => {
            if (cur.detail !== 1) return cur;
            const cloned = DENSITY_HELPERS.cloneDensityState(cur);
            const idxs = DENSITY_HELPERS.buildDensityIndexes(next.nodes, getEffectiveStatus);
            DENSITY_HELPERS.applyAdaptiveStateForDensity1(next.nodes, cloned, idxs, getEffectiveStatus);
            resetScrollTopRef.current = true;
            return cloned;
          });
        } else if (prevStatuses.size > 0) {
          const changedNodes = next.nodes.filter((n) => {
            const p = prevStatuses.get(n.id);
            return p && p !== nextStatuses.get(n.id);
          });
          if (changedNodes.length > 0) {
            setDensityState((cur) => {
              const cloned = DENSITY_HELPERS.cloneDensityState(cur);
              const idxs = DENSITY_HELPERS.buildDensityIndexes(next.nodes, getEffectiveStatus);
              for (const cn of changedNodes) {
                DENSITY_HELPERS.applyStatusChangeSideEffects(cn, cloned, idxs, getEffectiveStatus);
              }
              return cloned;
            });
          }
        }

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
            if (Object.prototype.hasOwnProperty.call(data, 'updateInfo')) {
              const nextUp = data.updateInfo || null;
              setUpdateInfo((cur) => {
                const prevVer = (cur && cur.latestVersion) || '';
                const nextVer = (nextUp && nextUp.latestVersion) || '';
                return prevVer === nextVer ? cur : nextUp;
              });
            }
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
          const count = val && Array.isArray(val.nodes) ? val.nodes.length : (payload.nodes || []).length;
          showNotice(i18n.synced(count));
        } catch (err) {
          showNotice((err && err.message) || i18n.failed);
        } finally {
          if (aliveRef.current) setBusy(false);
        }
      }, [sessionId, busy, payload, postAction, fetchOutline, clearPendingClick, showNotice, i18n]);

      const handleSetDensity = useCallback((nextLevel) => {
        clearPendingClick();
        const curNodes = Array.isArray(payload.nodes) ? payload.nodes : [];
        setDensityState((cur) => {
          const cloned = DENSITY_HELPERS.cloneDensityState(cur);
          const idxs = DENSITY_HELPERS.buildDensityIndexes(curNodes, getEffectiveStatus);
          const res = DENSITY_HELPERS.applyGlobalDensityChange(nextLevel, curNodes, cloned, idxs, getEffectiveStatus);
          if (res.shouldResetScrollTop) resetScrollTopRef.current = true;
          return cloned;
        });
        showNotice(nextLevel === 1 ? i18n.detail1 : nextLevel === 2 ? i18n.detail2 : i18n.detail3);
      }, [clearPendingClick, payload.nodes, showNotice, i18n]);

      const handleRefine = useCallback(async () => {
        if (!sessionId || refining || busy) return;
        clearPendingClick();
        setRefining(true);
        userSelectedRef.current = false;
        scrollRulerEndRef.current = true;
        showNotice(i18n.refineSent);
        try {
          const val = await postAction('refine');
          const nextNodes = (val && Array.isArray(val.nodes) ? val.nodes : payload.nodes) || [];
          setDensityState((cur) => {
            const cloned = DENSITY_HELPERS.cloneDensityState(cur);
            if (cloned.detail === 1) {
              const idxs = DENSITY_HELPERS.buildDensityIndexes(nextNodes, getEffectiveStatus);
              DENSITY_HELPERS.applyAdaptiveStateForDensity1(nextNodes, cloned, idxs, getEffectiveStatus);
            } else {
              cloned.nodeDensityOverrides.clear();
            }
            return cloned;
          });
          showNotice(i18n.refineDone);
        } catch (err) {
          showNotice((err && err.message) || i18n.refineFail);
        } finally {
          if (aliveRef.current) setRefining(false);
        }
      }, [sessionId, refining, busy, clearPendingClick, postAction, payload.nodes, showNotice, i18n]);

      const markNode = useCallback(async (id, patch) => {
        if (!sessionId) return;
        try {
          const val = await postAction('mark', { id, ...patch });
          if (patch && Object.prototype.hasOwnProperty.call(patch, 'status')) {
            const nextNodes = (val && Array.isArray(val.nodes) ? val.nodes : payload.nodes) || [];
            const target = nextNodes.find((n) => n && n.id === id);
            if (target) {
              setDensityState((cur) => {
                const cloned = DENSITY_HELPERS.cloneDensityState(cur);
                const idxs = DENSITY_HELPERS.buildDensityIndexes(nextNodes, getEffectiveStatus);
                DENSITY_HELPERS.applyStatusChangeSideEffects(target, cloned, idxs, getEffectiveStatus);
                return cloned;
              });
            }
          }
        } catch (err) {
          showNotice((err && err.message) || i18n.failed);
        }
      }, [sessionId, postAction, payload.nodes, showNotice, i18n]);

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
      const compactions = Array.isArray(payload.compactions) ? payload.compactions : [];
      const rawBranchFileConflicts =
        payload.branchFileConflicts && typeof payload.branchFileConflicts === 'object'
          ? payload.branchFileConflicts
          : null;
      const nonGroupNodes = useMemo(() => nodes.filter((n) => !n.isTopicGroup), [nodes]);
      const countableNodes = nonGroupNodes.length > 0 ? nonGroupNodes : nodes;

      const latestCompactionTurn = useMemo(() => {
        let max = 0;
        for (const cp of compactions) {
          const t = Number(cp && cp.afterTurn) || 0;
          if (t > max) max = t;
        }
        return max;
      }, [compactions]);

      const isNodeCompacted = useCallback((node) => Boolean(
        node && !node.isTopicGroup && latestCompactionTurn > 0 && Number(node.turn) > 0 && Number(node.turn) <= latestCompactionTurn
      ), [latestCompactionTurn]);

      const matchesNode = useCallback(
        (node) => {
          if (fileFilter && !(node.touchedFiles || []).includes(fileFilter)) return false;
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
          if (lens === 'qa') return isQuestionNode(node);
          if (lens === 'conclusions') return Boolean(node.question || node.conclusion);
          if (lens === 'open') {
            if (node.isStale) return true;
            const effSt = getEffectiveStatus(node);
            if (node.isStatusManual) return isOpenStatus(effSt);
            return Boolean(isOpenStatus(effSt) || (node.openItems && node.openItems.length));
          }
          return true;
        },
        [fileFilter, query, lens]
      );

      const indexes = useMemo(() => {
        const dIdx = DENSITY_HELPERS.buildDensityIndexes(nodes, getEffectiveStatus);
        const fileToNodes = new Map();
        const staleCauseMap = new Map();
        for (const n of nodes) {
          if (!n || n.isTopicGroup) continue;
          for (const f of n.touchedFiles || []) {
            if (!fileToNodes.has(f)) fileToNodes.set(f, []);
            fileToNodes.get(f).push(n);
          }
        }
        for (const n of nodes) {
          if (!n || !n.isStale) continue;
          for (const sf of n.staleFiles || []) {
            const owners = fileToNodes.get(sf) || [];
            let cause = null;
            for (const o of owners) {
              if (o.id === n.id) continue;
              if ((Number(o.turn) || 0) > (Number(n.turn) || 0)) {
                if (!cause || (Number(o.turn) || 0) < (Number(cause.turn) || 0)) {
                  cause = { nodeId: o.id, turn: o.turn };
                }
              }
            }
            if (cause) staleCauseMap.set(`${n.id}::${sf}`, cause);
          }
        }
        const branchFileConflicts = DENSITY_HELPERS.normalizeBranchFileConflictsMap(rawBranchFileConflicts);
        return { ...dIdx, fileToNodes, staleCauseMap, branchFileConflicts };
      }, [nodes, rawBranchFileConflicts]);

      const nodeById = indexes.byId;
      const childrenMap = indexes.childrenMap;

      const isTopicFullyCompacted = useCallback((node) => {
        if (!node || !node.isTopicGroup || latestCompactionTurn <= 0) return false;
        const kids = (childrenMap.get(node.id) || []).filter((k) => k && !isBranchNode(k));
        return kids.length > 0 && kids.every((k) => isNodeCompacted(k));
      }, [childrenMap, latestCompactionTurn, isNodeCompacted]);

      const linkedNodeIds = useMemo(() => {
        const activeFile = hoveredFile || fileFilter;
        if (!activeFile) return null;
        const list = indexes.fileToNodes.get(activeFile) || [];
        return list.length > 0 ? new Set(list.map((n) => n.id)) : null;
      }, [hoveredFile, fileFilter, indexes]);

      const activePathAncestors = useMemo(
        () => (hoveredNodeId ? DENSITY_HELPERS.getAncestorIds(hoveredNodeId, nodeById) : null),
        [hoveredNodeId, nodeById]
      );
      const activePathColor = useMemo(() => {
        if (!hoveredNodeId) return '';
        const hn = nodeById.get(hoveredNodeId);
        return hn ? (getStatusMeta(getEffectiveStatus(hn)).color || '') : '';
      }, [hoveredNodeId, nodeById]);

      const subtreeHasMatch = useCallback(
        (node) => matchesNode(node) || (childrenMap.get(node.id) || []).some(subtreeHasMatch),
        [matchesNode, childrenMap]
      );

      const jumpTo = useCallback(
        (id) => {
          if (!id) return;
          markWakeupRead(id, nodes);
          const target = nodeById.get(id);
          if (target && !matchesNode(target)) {
            if (lens !== 'all') setLens('all');
            if (fileFilter) setFileFilter('');
            if (rawQuery || query) {
              setRawQuery('');
              setQuery('');
            }
          }
          setDensityState((cur) => {
            const cloned = DENSITY_HELPERS.cloneDensityState(cur);
            for (const aid of DENSITY_HELPERS.getAncestorIds(id, nodeById)) {
              cloned.collapsedIds.delete(aid);
              cloned.expandedMoreIds.add(aid);
            }
            return cloned;
          });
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
        [nodes, nodeById, matchesNode, lens, fileFilter, rawQuery, query, markWakeupRead]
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
            const isRealTurn = !cur.isTopicGroup && !isBranchNode(cur);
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
          markWakeupRead(n.id, nodes);
          setDensityState((cur) => {
            const cloned = DENSITY_HELPERS.cloneDensityState(cur);
            DENSITY_HELPERS.expandNodeFromRulerState(n, cloned, indexes, {
              maxShown: MAX_SHOWN,
              getEffStatus: getEffectiveStatus
            });
            return cloned;
          });
        },
        [indexes, nodes, markWakeupRead]
      );

      const toggleNodeFold = useCallback(
        (node) => {
          if (!node) return;
          markWakeupRead(node.id, nodes);
          setDensityState((cur) => {
            const cloned = DENSITY_HELPERS.cloneDensityState(cur);
            DENSITY_HELPERS.applyTitleToggle(node.id, nodes, cloned, indexes, getEffectiveStatus);
            return cloned;
          });
          const latestId = getLatestNodeId(nodes);
          userSelectedRef.current = Boolean(latestId && node.id !== latestId);
          setHighlightedId(node.id);
        },
        [nodes, indexes, markWakeupRead]
      );

      const handleDoubleClickNode = useCallback(
        async (node) => {
          if (!node) return;
          markWakeupRead(node.id, nodes);
          if (
            isBranchNode(node) &&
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
          } else {
            setDensityState((cur) => {
              const cloned = DENSITY_HELPERS.cloneDensityState(cur);
              for (const aid of DENSITY_HELPERS.getAncestorIds(target.id, nodeById)) {
                cloned.collapsedIds.delete(aid);
                cloned.expandedMoreIds.add(aid);
              }
              DENSITY_HELPERS.applyDoubleClickElevate(target, cloned, indexes, getEffectiveStatus);
              return cloned;
            });
            setHighlightedId(target.id);
            if (res.snippet) {
              copyTextFallback(res.snippet);
              showNotice(i18n.jumpFallbackCopied);
            } else {
              showNotice(hasDrawerContent(target) ? i18n.detail3 : i18n.noOriginalText);
            }
          }
        },
        [resolveSourceNode, openSubagentInDsh, sessionId, getHostCtx, showNotice, i18n, nodes, nodeById, indexes, markWakeupRead]
      );

      const handleQuoteZipper = useCallback((cp) => {
        if (!cp) return;
        const q = cp.quote || {};
        const text = lang === 'zh' ? (q.zh || q.en || '') : (q.en || q.zh || '');
        if (!text) {
          showNotice(i18n.toastZipperEmpty);
          return;
        }
        prefillDshComposer(text, sessionId, getHostCtx, {
          label: i18n.prefix,
          title: i18n.zipperInfo(cp.index, cp.compactedTurns),
          body: text
        });
        showNotice(i18n.toastZipperQuoted);
      }, [lang, sessionId, getHostCtx, showNotice, i18n]);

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
        const effDensity = DENSITY_HELPERS.getNodeEffectiveDensity(node, densityState, indexes, getEffectiveStatus);
        const isQaLens = lens === 'qa';
        const isQuestion = isQuestionNode(node);
        const showSummary = effDensity >= 2 || (isQaLens && isQuestion);
        const showFull = effDensity >= 3;
        const isBranch = isBranchNode(node);
        const bm = node.branchMeta || null;
        const kids = (childrenMap.get(node.id) || []).filter(subtreeHasMatch);
        const branchKidCount = kids.filter(isBranchNode).length;
        const hasKids = kids.length > 0;
        const isCol = isQaLens ? false : densityState.collapsedIds.has(node.id);
        const isRaw = densityState.expandedRawIds.has(node.id);
        const isEvOpen = densityState.expandedEvidenceIds.has(node.id);
        const direct = matchesNode(node);
        const dimCls = !direct && (lens !== 'all' || query.trim() || fileFilter) ? ' dim' : '';
        const hiCls = highlightedId === node.id ? ' hi' : '';
        const branchCls = isBranch ? ' branch' : '';
        const linkedCls = linkedNodeIds && linkedNodeIds.has(node.id) ? ' file-linked' : '';

        const heading = (isQaLens || lens === 'conclusions') && node.question ? node.question : node.title;
        const nodeStatus = getEffectiveStatus(node);
        const stInfo = getStatusMeta(nodeStatus);
        const stLabel = lang === 'zh' ? stInfo.zhLabel : stInfo.label;
        const isFire = Boolean(node.statusAt && Date.now() - node.statusAt < FIRE_MS);
        const nodeCompacted = node.isTopicGroup ? isTopicFullyCompacted(node) : isNodeCompacted(node);
        const isUrgent = nodeStatus === 'DOING' || (isBranch && bm && bm.status === 'running');
        const urgentCls = isUrgent ? (isBranch ? ' br-running' : ' urgent') : '';
        const minorDoneCls =
          !isBranch &&
          !isOpenStatus(nodeStatus) &&
          !node.isStale &&
          !stickyNode(node) &&
          !isQuestion &&
          !(node.touchedFiles && node.touchedFiles.length) &&
          !(node.commands && node.commands.length) &&
          !(node.openItems && node.openItems.length) &&
          !hasKids
            ? ' minor-done'
            : '';
        const qaCardCls = isQuestion ? ' qa-card' : '';
        const densityCls = ` d${effDensity}${DENSITY_HELPERS.isCompletedAutoDensity1(nodeStatus) ? ' completed' : ''}${nodeCompacted ? ' compacted' : ''}${node.pinned ? ' pinned' : ''}${qaCardCls}`;
        const hasOpenKids = hasKids && !isCol;

        const surfacedKidsCount = hasKids ? kids.filter(isSurfacedNode).length : 0;
        const hiddenKidsCount = hasKids && isCol ? kids.length - surfacedKidsCount : 0;

        const badgeEls = [];
        if (isQuestion && !isQaLens) {
          badgeEls.push(h('span', { key: 'qa', className: 'dsh-ol-qa-badge', title: i18n.qaTip }, i18n.qaTag));
        }
        if (node.isTopicGroup && kids.length > 0) {
          const doneCnt = kids.filter((k) => !isOpenStatus(getEffectiveStatus(k)) && !k.isStale).length;
          const openCntK = kids.length - doneCnt;
          const hasStickyK = kids.some(isSurfacedNode);
          if (isCol && hiddenKidsCount > 0) {
            const extra = openCntK ? (lang === 'zh' ? ` · ${openCntK}待` : ` · ${openCntK}`) : (hasStickyK ? ' · ★' : '');
            badgeEls.push(
              h('button', {
                key: 'fc',
                className: 'dsh-ol-mark folded',
                title: i18n.foldedCountTip(hiddenKidsCount),
                onClick: (e) => {
                  e.stopPropagation();
                  clearPendingClick();
                  toggleNodeFold(node);
                },
                onDoubleClick: (e) => { e.stopPropagation(); clearPendingClick(); }
              }, `+${hiddenKidsCount}${extra}`)
            );
          } else {
            badgeEls.push(h('span', { key: 'pg', className: `dsh-ol-mark progress${doneCnt === kids.length ? ' done' : ''}` }, `${doneCnt}/${kids.length}`));
          }
        } else if (hiddenKidsCount > 0) {
          const runningBr = branchKidCount === hiddenKidsCount
            ? kids.filter((b) => getEffectiveStatus(b) === 'DOING').length
            : 0;
          const fcLabel = branchKidCount === hiddenKidsCount
            ? (runningBr > 0 ? `↳ ${hiddenKidsCount} (${runningBr}▶)` : `↳ ${hiddenKidsCount}`)
            : `+${hiddenKidsCount}`;
          badgeEls.push(
            h('button', {
              key: 'fc',
              className: 'dsh-ol-mark folded',
              title: i18n.foldedCountTip(hiddenKidsCount),
              onClick: (e) => {
                e.stopPropagation();
                clearPendingClick();
                toggleNodeFold(node);
              },
              onDoubleClick: (e) => { e.stopPropagation(); clearPendingClick(); }
            }, fcLabel)
          );
        }

        const branchMetaParts = [];
        if (isBranch) {
          if (isUnreadWakeup(node)) {
            badgeEls.push(
              h('span', { key: 'wk', className: 'dsh-ol-mark wakeup', title: node.wakeupSummary || i18n.wakeupTip },
                h('span', { className: 'dsh-ol-wakeupdot' }),
                showSummary ? i18n.wakeupLabel : null
              )
            );
          }
          if (bm && bm.blocked) {
            badgeEls.push(h('span', { key: 'blk', className: 'dsh-ol-mark stale' }, i18n.blockedTag));
          }
          if (showSummary && bm) {
            if (bm.workspace) {
              branchMetaParts.push(
                h('span', { key: 'ws', className: 'dsh-ol-mark worktree', title: i18n.worktreeTip(bm.workspace) },
                  `⎇ ${String(bm.workspace).replace(/^wt-/, '')}`
                )
              );
            }
            if (bm.taskId && bm.role) {
              branchMetaParts.push(h('span', { key: 'role', className: 'dsh-ol-mark model', title: bm.role }, bm.role));
            }
            if (bm.model) {
              branchMetaParts.push(h('span', { key: 'mod', className: 'dsh-ol-mark model' }, bm.model));
            }
            if (bm.status === 'running' && bm.firstPostTime) {
              const dur = formatDurationShort(bm.firstPostTime);
              if (dur) branchMetaParts.push(h('span', { key: 'dur', className: 'dsh-ol-mark elapsed', title: i18n.elapsedTip }, dur));
            }
          }
        } else if (showSummary) {
          if (!showFull && Array.isArray(node.openItems) && node.openItems.length > 0 && lens !== 'conclusions' && !isQaLens) {
            badgeEls.push(h('span', { key: 'oc', className: 'dsh-ol-mark opencnt', title: i18n.open }, i18n.openCountLabel(node.openItems.length)));
          }
          if (node.isStale) {
            const firstSf = (node.staleFiles || [])[0];
            const cause = firstSf ? indexes.staleCauseMap.get(`${node.id}::${firstSf}`) : null;
            if (cause) {
              badgeEls.push(
                h('button', {
                  key: 'st',
                  className: 'dsh-ol-stalebtn',
                  title: i18n.staleCauseTip(cause.turn, firstSf),
                  onClick: (e) => { e.stopPropagation(); jumpTo(cause.nodeId); }
                }, ICON_STALE(), h('span', { className: 'ref' }, `←#${cause.turn}`))
              );
            } else {
              badgeEls.push(h('span', { key: 'st', className: 'dsh-ol-stalebtn', title: i18n.stale }, ICON_STALE()));
            }
          } else if (node.verifiedByCommand) {
            badgeEls.push(h('span', { key: 'ok', className: 'dsh-ol-mark ok', title: i18n.verifiedTip }, '✓'));
          }
        } else if (node.isStale) {
          badgeEls.push(h('span', { key: 'st', className: 'dsh-ol-stalebtn', title: i18n.stale }, ICON_STALE()));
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

        const hasFiles = Array.isArray(node.touchedFiles) && node.touchedFiles.length > 0;
        const hasArtifacts = Array.isArray(node.artifacts) && node.artifacts.length > 0;
        const cmdCounts = getCmdCounts(node);
        const hasEvidence = hasFiles || cmdCounts.total > 0 || hasArtifacts;
        const hasRaw = Boolean(node.userPreview || node.replyPreview);

        function renderEvidenceBox() {
          const evRows = [];
          (node.artifacts || []).forEach((a, idx) => {
            const kindLbl = a.kind === 'plan' ? i18n.planLabel : i18n.artifactLabel;
            evRows.push(
              h('div', { key: `art-${idx}`, className: 'dsh-ol-artcard' },
                h('span', { className: 'dsh-ol-artleft' },
                  h('span', { style: { color: 'var(--dsh-ol-sec)', display: 'inline-flex' } }, ICON_PLAN()),
                  h('span', { className: 'dsh-ol-artkind' }, kindLbl),
                  h('span', { className: 'dsh-ol-arttitle', title: a.path }, a.label || basenameOf(a.path))
                ),
                a.path
                  ? h('button', {
                      className: 'dsh-ol-pill',
                      onClick: (e) => { e.stopPropagation(); openFileInDsh(a.path); }
                    }, i18n.openBtn)
                  : null
              )
            );
          });
          (node.touchedFiles || []).forEach((f) => {
            const isSt = (node.staleFiles || []).includes(f);
            const cause = isSt ? indexes.staleCauseMap.get(`${node.id}::${f}`) : null;
            const linkedCount = (indexes.fileToNodes.get(f) || []).length;
            const conflictList = indexes.branchFileConflicts.get(f) || [];
            const showTargets = isBranch ? conflictList.filter((x) => x.id !== node.id) : conflictList;
            evRows.push(
              h('div', { key: `f-${f}`, className: 'dsh-ol-evrow' },
                h('button', {
                  className: `dsh-ol-evfile${isSt ? ' stale' : ''}`,
                  title: f,
                  onMouseEnter: () => setHoveredFile(f),
                  onMouseLeave: () => setHoveredFile(''),
                  onClick: (e) => { e.stopPropagation(); openFileInDsh(f); }
                }, isSt ? '! ' : '', highlightTextEl(f, query)),
                linkedCount > 1
                  ? h('button', {
                      className: 'dsh-ol-pill',
                      title: i18n.filterFileBtnTip(linkedCount),
                      onClick: (e) => { e.stopPropagation(); setFileFilter((cur) => (cur === f ? '' : f)); }
                    }, i18n.turnsCount(linkedCount))
                  : null,
                cause
                  ? h('button', {
                      className: 'dsh-ol-pill cause',
                      title: i18n.staleCauseTip(cause.turn, f),
                      onClick: (e) => { e.stopPropagation(); jumpTo(cause.nodeId); }
                    }, i18n.staleCausePill(cause.turn))
                  : null,
                conflictList.length >= 2 && showTargets.length > 0
                  ? h('span', { className: 'dsh-ol-conflict' },
                      `⚡ ${i18n.conflictLabel}`,
                      showTargets.map((p) =>
                        h('button', {
                          key: p.id,
                          className: 'dsh-ol-pill cause',
                          onClick: (e) => { e.stopPropagation(); jumpTo(p.id); }
                        }, `↳ ${p.title}`)
                      )
                    )
                  : null
              )
            );
          });
          (node.commands || []).forEach((c, idx) => {
            evRows.push(h('div', { key: `c-${idx}`, className: c.isOk ? 'dsh-ol-cmdok' : 'dsh-ol-cmdbad' }, `${c.isOk ? '✓' : '×'} $ ${c.command}`));
          });
          return h('div', { key: 'ev', className: 'dsh-ol-evbox' }, evRows);
        }

        const detailEls = [];
        if (showSummary) {
          if (isBranch && branchMetaParts.length > 0) {
            const sepKids = [];
            branchMetaParts.forEach((part, idx) => {
              if (idx > 0) sepKids.push(h('span', { key: `sp-${idx}`, style: { opacity: 0.45 } }, '·'));
              sepKids.push(part);
            });
            detailEls.push(h('div', { key: 'bm', className: 'dsh-ol-brmeta' }, sepKids));
          }
          if (showFull && isNodeCompacted(node)) {
            detailEls.push(h('div', { key: 'cpn', className: 'dsh-ol-compacted-note' }, ICON_ZIPPER(), h('span', null, i18n.compactedNote)));
          }
          if (node.question && node.question !== heading && lens !== 'open') {
            detailEls.push(
              h('div', { key: 'q', className: 'dsh-ol-sblock dsh-ol-sq' },
                h('span', { className: 'dsh-ol-qa-tag' }, i18n.qaTag),
                h('span', null, highlightTextEl(node.question, query))
              )
            );
          }
          if (isQaLens && isQuestion) {
            const ansText = node.conclusion || node.replyPreview || '';
            detailEls.push(
              h('div', { key: 'a', className: `dsh-ol-sblock dsh-ol-sans${ansText ? (showFull ? '' : ' clamp4') : ' empty'}` },
                h('span', { className: 'dsh-ol-qa-tag' }, i18n.qaAnsTag),
                h('span', null, ansText ? highlightTextEl(ansText, query) : i18n.qaNoAnswer)
              )
            );
          } else if (node.conclusion && lens !== 'open') {
            detailEls.push(
              h('div', { key: 'c', className: `dsh-ol-sblock dsh-ol-sconc${node.isStale ? ' stale' : ''}${showFull ? '' : ' clamp2'}` },
                h('span', null, highlightTextEl(node.conclusion, query))
              )
            );
          }
          if (showFull && Array.isArray(node.openItems) && node.openItems.length > 0 && lens !== 'conclusions' && !isQaLens) {
            node.openItems.forEach((item, idx) => {
              detailEls.push(
                h('div', { key: `o-${idx}`, className: 'dsh-ol-sblock' },
                  h('span', { className: 'dsh-ol-sopen' }, OPEN_RING_SVG(), h('span', null, highlightTextEl(item, query)))
                )
              );
            });
          }

          if (!showFull) {
            const showEvInline = lens !== 'conclusions' && !isQaLens;
            const canElevate = !node.isTopicGroup && (hasEvidence || (node.openItems || []).length > 0 || hasRaw || Boolean(node.conclusion && node.conclusion.length > 56));
            if ((showEvInline && hasEvidence) || canElevate) {
              const firstArt = hasArtifacts ? node.artifacts[0] : null;
              const cmdSegs = [];
              if (showEvInline) {
                if (cmdCounts.ok) cmdSegs.push(h('span', { key: 'ok', className: 'ok' }, h('span', { className: 'pfx' }, '$'), `${cmdCounts.ok}✓`));
                if (cmdCounts.bad) cmdSegs.push(h('span', { key: 'bad', className: 'bad' }, i18n.cmdFailLabel(cmdCounts.bad)));
              }
              const rowItems = [];
              if (showEvInline && firstArt) {
                const aKind = firstArt.kind === 'plan' ? i18n.planLabel : i18n.artifactLabel;
                rowItems.push(
                  h('button', {
                    key: 'art',
                    className: 'dsh-ol-artbtn',
                    title: firstArt.path || firstArt.label,
                    onClick: (e) => { e.stopPropagation(); if (firstArt.path) openFileInDsh(firstArt.path); }
                  }, ICON_PLAN(), h('span', null, `${aKind} · ${basenameOf(firstArt.path || firstArt.label)}`))
                );
              }
              if (showEvInline && firstArt && hasFiles) {
                rowItems.push(h('span', { key: 's1', className: 'dsh-ol-cmdinline' }, h('span', { className: 'sep' }, '·')));
              }
              if (showEvInline && hasFiles) {
                const firstFile = node.touchedFiles[0];
                const fText = `${basenameOf(firstFile)}${node.touchedFiles.length > 1 ? ` +${node.touchedFiles.length - 1}` : ''}`;
                rowItems.push(
                  h('button', {
                    key: 'fl',
                    className: 'dsh-ol-fbtn',
                    title: firstFile,
                    onMouseEnter: () => setHoveredFile(firstFile),
                    onMouseLeave: () => setHoveredFile(''),
                    onClick: (e) => {
                      e.stopPropagation();
                      clearPendingClick();
                      setDensityState((cur) => {
                        const cloned = DENSITY_HELPERS.cloneDensityState(cur);
                        if (cloned.expandedEvidenceIds.has(node.id)) cloned.expandedEvidenceIds.delete(node.id);
                        else cloned.expandedEvidenceIds.add(node.id);
                        return cloned;
                      });
                    },
                    onDoubleClick: (e) => { e.stopPropagation(); clearPendingClick(); }
                  }, ICON_FILE(), h('span', null, fText))
                );
              }
              if (cmdSegs.length > 0) {
                const joinedCmd = [];
                if (hasFiles || hasArtifacts) joinedCmd.push(h('span', { key: 'lead', className: 'sep' }, '·'));
                cmdSegs.forEach((seg, ci) => {
                  if (ci > 0) joinedCmd.push(h('span', { key: `cs-${ci}`, className: 'sep' }, '·'));
                  joinedCmd.push(seg);
                });
                rowItems.push(h('span', { key: 'cmds', className: 'dsh-ol-cmdinline' }, joinedCmd));
              }
              if (canElevate) {
                rowItems.push(
                  h('button', {
                    key: 'd3',
                    className: 'dsh-ol-d3btn',
                    title: i18n.detail3,
                    onClick: (e) => {
                      e.stopPropagation();
                      clearPendingClick();
                      markWakeupRead(node.id, nodes);
                      setDensityState((cur) => {
                        const cloned = DENSITY_HELPERS.cloneDensityState(cur);
                        cloned.nodeDensityOverrides.set(node.id, 3);
                        return cloned;
                      });
                      setHighlightedId(node.id);
                    }
                  }, i18n.detailsMoreBtn)
                );
              }
              detailEls.push(h('div', { key: 'files', className: 'dsh-ol-sblock dsh-ol-sfiles' }, rowItems));
            }
            if (showEvInline && hasEvidence && isEvOpen) {
              detailEls.push(renderEvidenceBox());
            }
          } else {
            if (lens !== 'conclusions' && hasEvidence) {
              detailEls.push(renderEvidenceBox());
            }
            if (!node.isTopicGroup) {
              detailEls.push(
                h('div', { key: 'd3f', className: 'dsh-ol-d3foot' },
                  hasRaw
                    ? h('button', {
                        className: 'dsh-ol-d3btn',
                        style: { marginLeft: 0 },
                        onClick: (e) => {
                          e.stopPropagation();
                          setDensityState((cur) => {
                            const cloned = DENSITY_HELPERS.cloneDensityState(cur);
                            if (cloned.expandedRawIds.has(node.id)) cloned.expandedRawIds.delete(node.id);
                            else cloned.expandedRawIds.add(node.id);
                            return cloned;
                          });
                        }
                      }, isRaw ? i18n.rawCloseBtn : i18n.rawOpenBtn)
                    : h('span', null),
                  h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '4px' } },
                    h('button', {
                      className: 'dsh-ol-chip icon',
                      title: i18n.quote,
                      'aria-label': i18n.quote,
                      onClick: (e) => { e.stopPropagation(); handleQuote(node, '', ''); }
                    }, ICON_QUOTE()),
                    h('button', {
                      className: `dsh-ol-chip icon${node.pinned ? ' on' : ''}`,
                      title: node.pinned ? i18n.unpin : i18n.pin,
                      'aria-label': node.pinned ? i18n.unpin : i18n.pin,
                      onClick: (e) => { e.stopPropagation(); void markNode(node.id, { pinned: !node.pinned }); }
                    }, node.pinned ? ICON_PIN_FILLED() : ICON_PIN()),
                    isBranch && bm && (bm.sessionId || bm.conversationId)
                      ? h('button', {
                          className: 'dsh-ol-chip',
                          title: i18n.openConvFull,
                          onClick: (e) => { e.stopPropagation(); openSubagentInDsh(bm); }
                        }, i18n.openConvFull)
                      : null
                  )
                )
              );
            }
            if (isRaw && hasRaw) {
              const replyText = node.replyPreview || node.conclusion || '';
              const isLong = replyText.length > 140;
              const isLongOpen = Boolean(longTextExpanded[node.id]);
              detailEls.push(
                h('div', { key: 'raw', className: 'dsh-ol-rawbox' },
                  node.userPreview
                    ? h('div', { key: 'rp' },
                        h('div', { className: 'dsh-ol-drawer-label' }, i18n.drawerPrompt),
                        h('div', { className: 'dsh-ol-drawer-text' }, node.userPreview)
                      )
                    : null,
                  replyText
                    ? h('div', { key: 'rr' },
                        h('div', { className: 'dsh-ol-drawer-label' }, i18n.drawerReply),
                        h('div', { className: `dsh-ol-drawer-text reply${isLong && !isLongOpen ? ' collapsed' : ''}` }, replyText),
                        isLong
                          ? h('button', {
                              className: 'dsh-ol-drawertoggle',
                              onClick: (e) => {
                                e.stopPropagation();
                                setLongTextExpanded((p) => ({ ...p, [node.id]: !p[node.id] }));
                              }
                            }, isLongOpen ? i18n.longCollapseBtn : i18n.longExpandBtn)
                          : null
                      )
                    : null
                )
              );
            }
          }
        }

        let kidsBlock = null;
        if (hasKids) {
          const stickyKids = kids.filter(isSurfacedNode);
          const restKids = kids.filter((k) => !isSurfacedNode(k));
          const isActivePath = Boolean(activePathAncestors && (node.id === hoveredNodeId || activePathAncestors.has(node.id)));
          const pathStyle = isActivePath && activePathColor ? { '--path-color': activePathColor } : undefined;
          if (isCol) {
            if (stickyKids.length > 0) {
              const brGrp = stickyKids.every(isBranchNode);
              kidsBlock = h('div', { className: `dsh-ol-kids pinned-only${brGrp ? ' branch-group' : ''}${isActivePath ? ' active-path' : ''}`, style: pathStyle },
                stickyKids.map((k) => renderNode(k, depth + 1))
              );
            }
          } else {
            const showAll = isQaLens || densityState.expandedMoreIds.has(node.id) || kids.length <= MAX_SHOWN;
            const recentRestIds = new Set(restKids.slice(-MAX_SHOWN).map((k) => k.id));
            const visibleKids = showAll ? kids : kids.filter((k) => isSurfacedNode(k) || recentRestIds.has(k.id));
            const hiddenCnt = !showAll ? kids.length - visibleKids.length : 0;
            const brGrp = visibleKids.length > 0 && visibleKids.every(isBranchNode);
            const kidEls = [];
            let prevKidEnd = 0;
            visibleKids.forEach((k) => {
              if (!isBranchNode(k)) {
                const range = getNodeTimeRange(k, indexes);
                const gap = prevKidEnd && range.startMs ? formatTimeGap(prevKidEnd, range.startMs, lang) : '';
                if (gap) kidEls.push(h('div', { key: `gap-${k.id}`, className: 'dsh-ol-time-div' }, h('span', null, gap)));
                if (range.endMs) prevKidEnd = range.endMs;
              }
              kidEls.push(renderNode(k, depth + 1));
            });
            kidsBlock = h('div', { className: `dsh-ol-kids${brGrp ? ' branch-group' : ''}${isActivePath ? ' active-path' : ''}`, style: pathStyle },
              hiddenCnt > 0
                ? h('button', {
                    className: 'dsh-ol-more',
                    onClick: () => setDensityState((cur) => {
                      const cloned = DENSITY_HELPERS.cloneDensityState(cur);
                      cloned.expandedMoreIds.add(node.id);
                      return cloned;
                    })
                  }, i18n.more(hiddenCnt))
                : !isQaLens && kids.length > MAX_SHOWN && visibleKids.length === kids.length
                  ? h('button', {
                      className: 'dsh-ol-more',
                      onClick: () => setDensityState((cur) => {
                        const cloned = DENSITY_HELPERS.cloneDensityState(cur);
                        cloned.expandedMoreIds.delete(node.id);
                        return cloned;
                      })
                    }, i18n.less)
                  : null,
              kidEls
            );
          }
        }

        const statusGroupLabels = [i18n.statusGroupActive, i18n.statusGroupAttention, i18n.statusGroupDone];
        const abHeading = node.isTopicGroup ? node.title : `${formatTurn(node.turn)} ${node.title}`;
        const clampCls = !payload.refined && depth === 0 && String(node.title || '').length > 26 ? ' clamped' : '';

        const menuOpenCls = menu && menu.id === node.id ? ' menu-open' : '';

        return h(
          'div',
          { key: node.id, 'data-dsh-ol-node': node.id, className: `dsh-ol-nwrap${depth === 0 ? ' root' : ''}${hasOpenKids ? ' open-kids' : ''}` },
          h(
            'div',
            {
              className: `dsh-ol-ncard${dimCls}${hiCls}${menuOpenCls}${branchCls}${linkedCls}${urgentCls}${minorDoneCls}${densityCls}`,
              onMouseEnter: () => setHoveredNodeId(node.id),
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
              hasKids
                ? h('button', {
                    type: 'button',
                    className: 'dsh-ol-foldbtn',
                    title: isCol ? i18n.unfold : i18n.fold,
                    'aria-expanded': isCol ? 'false' : 'true',
                    onClick: (e) => { e.stopPropagation(); clearPendingClick(); toggleNodeFold(node); },
                    onDoubleClick: (e) => { e.stopPropagation(); clearPendingClick(); }
                  }, isCol ? CHEVRON_RIGHT() : CHEVRON_DOWN())
                : h('span', { className: 'dsh-ol-leafbullet', 'aria-hidden': 'true' }),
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
              node.isTopicGroup ? null : h('span', { className: `dsh-ol-tnum${isBranch ? ' branch-glyph' : ''}` }, isBranch ? '↳' : formatTurn(node.turn)),
              h('span', { className: `dsh-ol-ntitle${depth === 0 ? ' root' : ''}${clampCls}${nodeStatus === 'CANCELLED' ? ' cancelled' : ''}` }, highlightTextEl(heading, query)),
              badgeEls.length > 0 ? h('span', { className: 'dsh-ol-badges' }, badgeEls) : null,
              openConvBtn,
              node.importance > 0
                ? h('span', {
                    className: 'dsh-ol-mark imp',
                    title: `${i18n.importance} ${node.importance}`
                  }, '★'.repeat(node.importance))
                : null,
              node.pinned
                ? h('span', {
                    className: 'dsh-ol-mark pin',
                    title: i18n.pinnedTag
                  }, ICON_PIN_FILLED(10))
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
                    h(React.Fragment || 'div', { key: gi },
                      h('div', { className: 'dsh-ol-stglbl' }, statusGroupLabels[gi] || ''),
                      h('div', { className: 'dsh-ol-strow' },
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
                    chip('pin', node.pinned ? ICON_PIN_FILLED() : ICON_PIN(), () => void markNode(node.id, { pinned: !node.pinned }), Boolean(node.pinned), node.pinned ? i18n.unpin : i18n.pin, true),
                    chip('i0', '0', () => void markNode(node.id, { importance: 0 }), (node.importance || 0) === 0, i18n.impNone, false),
                    chip('i1', '★', () => void markNode(node.id, { importance: 1 }), node.importance === 1, i18n.imp1, false),
                    chip('i2', '★★', () => void markNode(node.id, { importance: 2 }), node.importance === 2, i18n.imp2, false),
                    chip('i3', '★★★', () => void markNode(node.id, { importance: 3 }), node.importance === 3, i18n.imp3, false),
                    chip('quote', ICON_QUOTE(), () => handleQuote(node, '', ''), false, i18n.quote, true),
                    hasKids ? chip('fold', isCol ? ICON_UNFOLD_ONE() : ICON_FOLD_ONE(), () => toggleNodeFold(node), false, isCol ? i18n.unfold : i18n.fold, true) : null,
                    chip('x', '×', () => {}, false, 'Close', true)
                  );
                })()
              : null,
            detailEls.length > 0 ? h('div', { className: 'dsh-ol-details' }, detailEls) : null
          ),
          kidsBlock
        );
      }

      const qaCnt = countableNodes.filter(isQuestionNode).length;
      const concCnt = countableNodes.filter((n) => Boolean(n.question || n.conclusion)).length;
      const openCnt = countableNodes.filter((n) => {
        const effSt = getEffectiveStatus(n);
        return Boolean(
          n.isStale ||
            (n.isStatusManual ? isOpenStatus(effSt) : isOpenStatus(effSt) || (n.openItems && n.openItems.length))
        );
      }).length;
      const roots = (childrenMap.get('__root__') || []).filter(subtreeHasMatch);
      const rb = payload.resumeBanner;
      const rootEls = [];
      let prevRootEnd = 0;
      roots.forEach((r) => {
        const range = getNodeTimeRange(r, indexes);
        const gap = prevRootEnd && range.startMs ? formatTimeGap(prevRootEnd, range.startMs, lang) : '';
        if (gap) rootEls.push(h('div', { key: `rgap-${r.id}`, className: 'dsh-ol-time-div' }, h('span', null, gap)));
        if (range.endMs) prevRootEnd = range.endMs;
        rootEls.push(renderNode(r, 0));
      });

      const renderResumeOpenRow = () => {
        if (!rb || !rb.openAnchor) return null;
        const oa = rb.openAnchor;
        const isGate = oa.kind === 'gate';
        const isStale = oa.kind === 'stale';
        const tagCls = isGate ? ' gate' : isStale ? ' warn' : ' open';
        const tip = isGate ? i18n.gateTag : isStale ? i18n.staleTag : i18n.pending;
        const icon = isGate ? renderStatusSvgEl(oa.gateStatus || 'NEEDOK', false, 12) : isStale ? ICON_STALE() : ICON_OPEN();
        const extra = isGate && oa.extraGates > 0 ? ` (+${oa.extraGates})` : '';
        const pfx = oa.isBranch ? '' : `${formatTurn(oa.turn)}  `;
        return h('div', { key: 'oa', className: 'dsh-ol-rrow', title: tip, onClick: () => jumpTo(oa.nodeId) },
          h('span', { className: `dsh-ol-rtag${tagCls}` }, icon),
          h('span', { className: 'dsh-ol-rval' }, `${pfx}${oa.text}${extra}`)
        );
      };

      const pinnedAnchors = rb && Array.isArray(rb.pinnedAnchors) ? rb.pinnedAnchors : [];
      const renderResumePinnedRow = () => {
        if (pinnedAnchors.length === 0) return null;
        if (pinnedAnchors.length === 1) {
          const p = pinnedAnchors[0];
          const pfx = p.isTopicGroup ? '' : p.isBranch ? '↳ ' : `${formatTurn(p.turn)}  `;
          return h('button', { key: 'pins', type: 'button', className: 'dsh-ol-rrow', title: i18n.pinnedTag, onClick: () => jumpTo(p.nodeId) },
            h('span', { className: 'dsh-ol-rtag pin' }, ICON_PIN_FILLED(11)),
            h('span', { className: 'dsh-ol-rval' }, `${pfx}${p.title || p.text}`)
          );
        }
        return h('div', { key: 'pins', className: 'dsh-ol-rrow pins-row', title: i18n.pinnedTag },
          h('span', { className: 'dsh-ol-rtag pin' }, ICON_PIN_FILLED(11)),
          h('div', { className: 'dsh-ol-pinpills' },
            pinnedAnchors.map((p) => {
              const pTitle = p.title || p.text || '';
              const label = p.isTopicGroup ? pTitle : p.isBranch ? `↳ ${pTitle}` : `${formatTurn(p.turn)} ${pTitle}`;
              return h('button', {
                key: p.nodeId,
                type: 'button',
                className: 'dsh-ol-pinpill',
                title: p.text || p.title,
                onClick: () => jumpTo(p.nodeId)
              }, label);
            })
          )
        );
      };

      const resumeRows = [];
      if (rb && (rb.activeTopic || rb.latestConclusion || rb.openAnchor || pinnedAnchors.length > 0)) {
        if (detail === 1) {
          if (rb.openAnchor && (rb.openAnchor.kind === 'gate' || rb.openAnchor.kind === 'stale')) {
            resumeRows.push(renderResumeOpenRow());
          } else if (rb.activeTopic) {
            resumeRows.push(
              h('div', { key: 'at', className: 'dsh-ol-rrow', title: i18n.topic, onClick: () => jumpTo(rb.activeTopic.nodeId) },
                h('span', { className: 'dsh-ol-rtag' }, ICON_TOPIC()),
                h('span', { className: 'dsh-ol-rval strong' }, rb.activeTopic.isTopicGroup ? rb.activeTopic.title : `${formatTurn(rb.activeTopic.turn)}  ${rb.activeTopic.title}`)
              )
            );
          } else if (rb.latestConclusion) {
            resumeRows.push(
              h('div', { key: 'lc', className: 'dsh-ol-rrow', title: i18n.decided, onClick: () => jumpTo(rb.latestConclusion.nodeId) },
                h('span', { className: 'dsh-ol-rtag' }, ICON_DECIDED()),
                h('span', { className: 'dsh-ol-rval' }, rb.latestConclusion.text)
              )
            );
          }
          if (pinnedAnchors.length > 0) resumeRows.push(renderResumePinnedRow());
        } else {
          if (rb.activeTopic) {
            resumeRows.push(
              h('div', { key: 'at', className: 'dsh-ol-rrow', title: i18n.topic, onClick: () => jumpTo(rb.activeTopic.nodeId) },
                h('span', { className: 'dsh-ol-rtag' }, ICON_TOPIC()),
                h('span', { className: 'dsh-ol-rval strong' }, rb.activeTopic.isTopicGroup ? rb.activeTopic.title : `${formatTurn(rb.activeTopic.turn)}  ${rb.activeTopic.title}`)
              )
            );
          }
          if (rb.latestConclusion) {
            resumeRows.push(
              h('div', { key: 'lc', className: 'dsh-ol-rrow', title: i18n.decided, onClick: () => jumpTo(rb.latestConclusion.nodeId) },
                h('span', { className: 'dsh-ol-rtag' }, ICON_DECIDED()),
                h('span', { className: 'dsh-ol-rval' }, rb.latestConclusion.text)
              )
            );
          }
          if (rb.openAnchor) resumeRows.push(renderResumeOpenRow());
          if (pinnedAnchors.length > 0) resumeRows.push(renderResumePinnedRow());
        }
      }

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
                  setDensityState((cur) => {
                    const cloned = DENSITY_HELPERS.cloneDensityState(cur);
                    cloned.collapsedIds.clear();
                    if (next) nodes.filter((n) => !n.parentId).forEach((n) => cloned.collapsedIds.add(n.id));
                    return cloned;
                  });
                }
              }, foldAll ? ICON_UNFOLD_ALL() : ICON_FOLD_ALL())
            )
          ),
          updateInfo && updateInfo.latestVersion && updateInfo.latestVersion !== dismissedUpdateVer
            ? h('div', { className: 'dsh-ol-updatebar' },
                h('span', {
                  className: 'dsh-ol-updateleft',
                  title: i18n.updateTip(updateInfo.currentVersion || CLIENT_BUILD, updateInfo.latestVersion)
                },
                  h('span', { className: 'dsh-ol-updatedot', 'aria-hidden': 'true' }),
                  h('span', null, i18n.updateAvailable(updateInfo.latestVersion))
                ),
                h('span', { className: 'dsh-ol-updateacts' },
                  h('button', {
                    type: 'button',
                    className: 'dsh-ol-updatebtn',
                    title: i18n.updateCopyPrompt,
                    onClick: () => {
                      const promptText = lang === 'zh'
                        ? (updateInfo.upgradePromptZh || updateInfo.upgradePromptEn || '')
                        : (updateInfo.upgradePromptEn || updateInfo.upgradePromptZh || '');
                      if (promptText) copyTextFallback(promptText);
                      showNotice(i18n.updatePromptCopied);
                    }
                  }, i18n.updateCopyPrompt),
                  h('button', {
                    type: 'button',
                    className: 'dsh-ol-updatebtn',
                    title: i18n.updateNotes,
                    onClick: () => {
                      if (!updateInfo.releaseUrl) return;
                      let opened = false;
                      try {
                        if (typeof window !== 'undefined' && typeof window.open === 'function') {
                          const win = window.open(updateInfo.releaseUrl, '_blank', 'noopener,noreferrer');
                          opened = Boolean(win);
                        }
                      } catch {}
                      if (!opened && sessionId) {
                        void fetch(apiUrl('/action'), {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ action: 'open_release', sessionId, url: updateInfo.releaseUrl })
                        }).catch(() => {});
                      }
                      showNotice(i18n.updateOpened);
                    }
                  }, i18n.updateNotes),
                  h('button', {
                    type: 'button',
                    className: 'dsh-ol-updatebtn close',
                    title: i18n.updateDismiss,
                    'aria-label': i18n.updateDismiss,
                    onClick: () => {
                      const ver = updateInfo.latestVersion;
                      setDismissedUpdateVer(ver);
                      setUpdateInfo(null);
                      if (sessionId) {
                        void fetch(apiUrl('/action'), {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ action: 'dismiss_update', sessionId, version: ver })
                        }).catch(() => {});
                      }
                    }
                  }, '×')
                )
              )
            : null,
          payload.parentSession && payload.parentSession.sessionId
            ? h('div', { className: 'dsh-ol-parentbar' },
                h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '5px', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
                  ICON_SUBAGENT(),
                  h('span', null, payload.parentSession.label || i18n.sub)
                ),
                h('button', {
                  className: 'dsh-ol-openbtn',
                  style: { opacity: 1 },
                  title: i18n.backToParent,
                  'aria-label': i18n.backToParent,
                  onClick: () => {
                    copyTextFallback(payload.parentSession.sessionId);
                    showNotice(i18n.copiedConvId);
                  }
                }, ICON_EXTERNAL())
              )
            : null,
          resumeRows.length > 0
            ? h('div', { className: `dsh-ol-resume d${detail}` }, resumeRows)
            : null,
          h('div', { className: 'dsh-ol-controls' },
            h('div', { className: 'dsh-ol-lenses', role: 'tablist' },
              h('button', { className: `dsh-ol-lbtn${lens === 'all' ? ' active' : ''}`, title: i18n.all, 'aria-label': i18n.all, onClick: () => setLens('all') }, ICON_LENS_ALL(), h('span', { className: 'dsh-ol-lcnt' }, countableNodes.length)),
              h('button', { className: `dsh-ol-lbtn${lens === 'qa' ? ' active' : ''}`, title: i18n.qaTip, 'aria-label': i18n.qa, onClick: () => setLens('qa') }, ICON_QA(), h('span', { className: 'dsh-ol-lcnt' }, qaCnt)),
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
          ),
          fileFilter
            ? h('div', { className: 'dsh-ol-ffbar' },
                h('span', null, `${i18n.filterFilePrefix}${fileFilter} (${(indexes.fileToNodes.get(fileFilter) || []).length})`),
                h('button', { type: 'button', 'aria-label': i18n.close, onClick: () => setFileFilter('') }, '×')
              )
            : null
        ),
        h('div', { className: 'dsh-ol-scroll', ref: scrollRef, onMouseLeave: () => { setHoveredFile(''); setHoveredNodeId(null); } },
          nodes.length === 0
            ? h('div', { className: 'dsh-ol-empty' }, i18n.empty)
            : roots.length === 0
              ? h('div', { className: 'dsh-ol-empty' }, lens === 'qa' && !query.trim() && !fileFilter ? i18n.qaEmpty : i18n.noMatch)
              : rootEls
        ),
        h(AttentionRuler, {
          ruler: payload.ruler,
          nodes,
          highlightedId,
          linkedNodeIds,
          detail,
          isBound: Boolean(sessionId),
          lang,
          i18n,
          scrollerRef: scrollRef,
          scrollToEndRef: scrollRulerEndRef,
          hasInitScrollRef,
          isUnreadWakeup,
          onSetDensity: handleSetDensity,
          onQuoteZipper: handleQuoteZipper,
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
      DENSITY_HELPERS,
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
