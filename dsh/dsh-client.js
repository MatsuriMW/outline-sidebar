// DeepSeek Harness (dsh) Browser Client Bundle
// Format: CJS factory inside `window.__ModuleLoader__.load({ id, factory })`
// External dependencies restricted strictly to guaranteed DSH platform seeds (`react`).

(function () {
  const PLUGIN_ID = 'dsh-plugin-outline-sidebar';
  const CLIENT_BUILD = '1.18.0';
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
      /* === 01. Design Tokens === */
      .dsh-outline-root.dsh-ol-workspace { display: flex; flex-direction: row; height: 100%; width: 100%; container: dsh-ol-workspace / inline-size; }
      .dsh-ol-workspace > .dsh-outline-root { min-width: 0; flex: 1; }
      .dsh-ol-sessions { width: 170px; flex: none; overflow: auto; scrollbar-width: thin; padding: 8px 6px; border-right: 1px solid var(--dsh-ol-border); }
      .dsh-ol-sessions button { display: flex; gap: 7px; align-items: baseline; width: 100%; padding: 9px 6px; text-align: left; font: inherit; font-size: 12px; color: inherit; background: none; border: none; border-radius: 6px; cursor: pointer; }
      .dsh-ol-sessions button:hover, .dsh-ol-sessions button:focus-visible { background: var(--dsh-ol-hover); }
      .dsh-ol-sessions button[aria-current="true"] { background: var(--dsh-ol-active); color: var(--dsh-ol-b-blue); }
      .dsh-ol-sessions b { font: 11px var(--dsh-ol-font-mono); color: var(--dsh-ol-muted); }
      .dsh-ol-sessions [data-bucket="attention"] b { color: var(--dsh-ol-err); }
      .dsh-ol-sessions [data-bucket="active"] b { color: var(--dsh-ol-b-blue); }
      .dsh-ol-sessions span { white-space: normal; overflow-wrap: anywhere; line-height: 1.35; font-weight: 600; }
      .dsh-ol-sessions small { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; white-space: normal; overflow-wrap: anywhere; font-weight: 400; color: var(--dsh-ol-sec); margin-top: 4px; line-height: 1.45; font-size: 11px; }
      @container dsh-ol-workspace (max-width: 660px) {
        .dsh-ol-sessions { width: 34px; padding: 6px 2px; }
        .dsh-ol-sessions button { justify-content: center; padding: 10px 0; }
        .dsh-ol-sessions span { display: none; }
      }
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
        --dsh-ol-font-sans: -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
        --dsh-ol-font-mono: "JetBrains Mono", "SF Mono", ui-monospace, Menlo, Consolas, monospace;
        --dsh-ol-fs-2xs: 10px;
        --dsh-ol-fs-xs: 11px;
        --dsh-ol-fs-sm: 12px;
        --dsh-ol-fs-md: 13px;
        --dsh-ol-fs-lg: 14px;
        --dsh-ol-fw-regular: 400;
        --dsh-ol-fw-medium: 500;
        --dsh-ol-fw-semibold: 600;
        --dsh-ol-fw-bold: 700;
        --dsh-ol-lh-tight: 1.35;
        --dsh-ol-lh-snug: 1.44;
        --dsh-ol-lh-normal: 1.55;
        --dsh-ol-lh-relaxed: 1.6;
        --dsh-ol-ls-heading: -0.015em;
        --dsh-ol-ls-label: 0.02em;
        --dsh-ol-ls-caps: 0.04em;
        --dsh-ol-space-group-gap: 18px;
        --dsh-ol-space-heading-gap: 4px;
        --dsh-ol-space-section-gap: 10px;
        --dsh-ol-measure-prose: 42ic;
        --dsh-ol-hud-bar-bg: rgba(30, 30, 28, 0.94);
        --dsh-ol-hud-sheet-bg: rgba(28, 28, 26, 0.96);
        --dsh-ol-hud-pill-bg: rgba(30, 30, 28, 0.88);
        --dsh-ol-hud-foot-bg: rgba(0, 0, 0, 0.16);
        --dsh-ol-hud-border: rgba(255, 255, 255, 0.12);
        --dsh-ol-hud-border-strong: rgba(255, 255, 255, 0.18);
        --dsh-ol-hud-border-subtle: rgba(255, 255, 255, 0.08);
        --dsh-ol-hud-border-muted: rgba(255, 255, 255, 0.10);
        --dsh-ol-hud-border-chip: rgba(255, 255, 255, 0.14);
        --dsh-ol-hud-ink: #f4f3ee;
        --dsh-ol-hud-ink-strong: rgba(244, 243, 238, 0.92);
        --dsh-ol-hud-ink-secondary: rgba(244, 243, 238, 0.78);
        --dsh-ol-hud-ink-body: rgba(244, 243, 238, 0.86);
        --dsh-ol-hud-ink-muted: rgba(244, 243, 238, 0.58);
        --dsh-ol-hud-ink-faint: rgba(244, 243, 238, 0.52);
        --dsh-ol-hud-ink-sep: rgba(244, 243, 238, 0.30);
        --dsh-ol-hud-surface-subtle: rgba(255, 255, 255, 0.05);
        --dsh-ol-hud-surface-hover: rgba(255, 255, 255, 0.08);
        --dsh-ol-hud-surface-active: rgba(255, 255, 255, 0.12);
        --dsh-ol-hud-surface-selected: rgba(255, 255, 255, 0.16);
        --dsh-ol-hud-shadow: 0 14px 40px rgba(0, 0, 0, 0.28), 0 2px 6px rgba(0, 0, 0, 0.14);
        --dsh-ol-hud-blue: #b7d3f2;
        --dsh-ol-hud-blue-solid: #80a9d8;
        --dsh-ol-hud-blue-bg: rgba(128, 169, 216, 0.14);
        --dsh-ol-hud-blue-bg-hover: rgba(128, 169, 216, 0.26);
        --dsh-ol-hud-blue-border: rgba(128, 169, 216, 0.34);
        --dsh-ol-hud-green: #9ecbb2;
        --dsh-ol-hud-green-solid: #7eb598;
        --dsh-ol-hud-green-bg: rgba(126, 181, 152, 0.13);
        --dsh-ol-hud-green-bg-hover: rgba(126, 181, 152, 0.21);
        --dsh-ol-hud-green-border: rgba(126, 181, 152, 0.29);
        --dsh-ol-hud-amber: #e2a86b;
        --dsh-ol-hud-amber-strong: #f0c08a;
        --dsh-ol-hud-amber-bar: #d49658;
        --dsh-ol-hud-amber-bg: rgba(212, 150, 88, 0.11);
        --dsh-ol-hud-amber-bg-hover: rgba(212, 150, 88, 0.19);
        --dsh-ol-hud-amber-border: rgba(212, 150, 88, 0.28);
        --dsh-ol-hud-red: #e9a39f;
        --dsh-ol-hud-red-solid: #dc827e;
        --dsh-ol-hud-red-bg: rgba(220, 130, 126, 0.14);
        --dsh-ol-hud-red-bg-hover: rgba(220, 130, 126, 0.22);
        --dsh-ol-hud-red-border: rgba(220, 130, 126, 0.30);
        --dsh-ol-hud-teal: #9be0e3;
        --dsh-ol-hud-teal-solid: #6ac2c6;
        --dsh-ol-hud-teal-bg: rgba(106, 194, 198, 0.14);
        --dsh-ol-hud-teal-bg-hover: rgba(106, 194, 198, 0.24);
        --dsh-ol-hud-teal-border: rgba(106, 194, 198, 0.36);
        display: flex;
        flex-direction: column;
        height: 100%;
        width: 100%;
        background: var(--dsh-ol-bg);
        color: var(--dsh-ol-text);
        font-family: var(--dsh-ol-font-sans);
        font-size: var(--dsh-ol-fs-md);
        line-height: var(--dsh-ol-lh-normal);
        text-autospace: normal;
        font-variant-numeric: tabular-nums;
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
      /* === 02. Shell and Toolbar === */
      .dsh-outline-root * { box-sizing: border-box; }
      .dsh-ol-top { position: relative; flex-shrink: 0; padding: 12px 14px 9px; border-bottom: 1px solid color-mix(in srgb, var(--dsh-ol-border) 45%, transparent); background: var(--dsh-ol-bg); }
      .dsh-ol-titlebar { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 8px; row-gap: 4px; margin-bottom: 8px; }
      .dsh-ol-title-wrap { flex: 1; min-width: 140px; display: flex; align-items: flex-start; gap: 4px; }
      .dsh-ol-title { flex: 1; min-width: 0; font-size: var(--dsh-ol-fs-lg); font-weight: var(--dsh-ol-fw-semibold); letter-spacing: var(--dsh-ol-ls-heading); line-height: 1.28; color: var(--dsh-ol-text); white-space: normal; overflow: visible; text-overflow: clip; overflow-wrap: anywhere; }
      .dsh-ol-title-edit { width: 20px; height: 20px; opacity: 0; flex-shrink: 0; }
      .dsh-ol-title-wrap:hover .dsh-ol-title-edit, .dsh-ol-title-wrap:focus-within .dsh-ol-title-edit, .dsh-ol-title-edit:focus-visible { opacity: 0.72; }
      .dsh-ol-title-edit:hover { opacity: 1; }
      .dsh-ol-title-input { width: 100%; font-family: inherit; font-size: var(--dsh-ol-fs-lg); font-weight: var(--dsh-ol-fw-semibold); letter-spacing: var(--dsh-ol-ls-heading); line-height: 1.28; color: var(--dsh-ol-text); background: var(--dsh-ol-elevated); border: 1px solid var(--dsh-ol-border-strong); border-radius: 5px; padding: 1px 6px; outline: none; }
      .dsh-ol-title-input:focus { border-color: var(--dsh-ol-b-blue); }
      .dsh-ol-expop { position: absolute; top: 40px; right: 12px; z-index: 62; width: min(268px, calc(100% - 24px)); background: var(--dsh-ol-elevated); border: 1px solid var(--dsh-ol-border-strong); border-radius: 8px; padding: 8px; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.16); display: flex; flex-direction: column; gap: 5px; font-size: var(--dsh-ol-fs-sm); color: var(--dsh-ol-text); }
      .dsh-ol-exhead { display: flex; align-items: center; justify-content: space-between; padding: 2px 4px 4px; }
      .dsh-ol-extitle { font-size: var(--dsh-ol-fs-xs); font-weight: var(--dsh-ol-fw-semibold); color: var(--dsh-ol-sec); }
      .dsh-ol-exrow { display: flex; align-items: center; gap: 4px; padding: 3px 4px; border-radius: 6px; }
      .dsh-ol-exrow:hover { background: var(--dsh-ol-hover); }
      .dsh-ol-exlabel { flex: 1; min-width: 0; font-size: var(--dsh-ol-fs-xs); color: var(--dsh-ol-text); line-height: 1.3; }
      .dsh-ol-exbtn { border: 1px solid var(--dsh-ol-border); background: var(--dsh-ol-bg); color: var(--dsh-ol-sec); border-radius: 5px; padding: 3px 7px; font-family: inherit; font-size: var(--dsh-ol-fs-2xs); font-weight: var(--dsh-ol-fw-medium); cursor: pointer; white-space: nowrap; }
      .dsh-ol-exbtn:hover { background: var(--dsh-ol-active); border-color: var(--dsh-ol-border-strong); color: var(--dsh-ol-text); }
      .dsh-ol-exbtn.primary { background: var(--dsh-ol-text); border-color: var(--dsh-ol-text); color: var(--dsh-ol-bg); }
      .dsh-ol-exbtn:disabled { opacity: 0.5; pointer-events: none; }
      .dsh-ol-actions { display: flex; align-items: center; gap: 2px; flex-shrink: 0; }
      .dsh-ol-ibtn { position: relative; background: transparent; border: none; color: var(--dsh-ol-muted); border-radius: 4px; width: 24px; height: 24px; padding: 0; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; transition: background 0.12s ease, color 0.12s ease; }
      .dsh-ol-ibtn:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-sec); }
      .dsh-ol-ibtn:disabled { opacity: 0.4; pointer-events: none; }
      .dsh-ol-ibtn.busy { opacity: 0.7; pointer-events: none; }
      .dsh-ol-ibtn.busy svg { animation: dsh-ol-spin 0.9s linear infinite; }
      .dsh-ol-ibtn.refining svg { animation: dsh-ol-pulse 1.1s ease-in-out infinite; }
      .dsh-ol-ibtn.accent { color: var(--dsh-ol-text); }
      .dsh-ol-ibtn.accent::after { content: ''; position: absolute; top: 3px; right: 3px; width: 4px; height: 4px; border-radius: 50%; background: var(--dsh-ol-warn); }
      .dsh-ol-ibtn.has-update { color: var(--dsh-ol-text); }
      .dsh-ol-ibtn.has-update::after { content: ''; position: absolute; top: 2px; right: 2px; width: 5px; height: 5px; border-radius: 50%; background: var(--dsh-ol-warn); }
      .dsh-ol-ibtn.has-dismissed-update::after { content: ''; position: absolute; top: 3px; right: 3px; width: 4px; height: 4px; border-radius: 50%; background: var(--dsh-ol-warn); opacity: 0.42; }
      .dsh-ol-ibtn.checking svg { animation: dsh-ol-pulse 0.9s ease-in-out infinite; }
      .dsh-ol-updatepop { position: absolute; top: 40px; right: 12px; z-index: 60; width: min(296px, calc(100% - 24px)); background: var(--dsh-ol-elevated); border: 1px solid var(--dsh-ol-border-strong); border-radius: 7px; padding: 10px 11px; box-shadow: 0 8px 22px rgba(0, 0, 0, 0.14); display: flex; flex-direction: column; gap: 7px; font-size: var(--dsh-ol-fs-sm); color: var(--dsh-ol-text); }
      .dsh-ol-uphead { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
      .dsh-ol-uptitles { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
      .dsh-ol-uptitle { font-size: var(--dsh-ol-fs-sm); font-weight: var(--dsh-ol-fw-semibold); color: var(--dsh-ol-text); line-height: 1.3; }
      .dsh-ol-uptitle.avail { color: var(--dsh-ol-warn); }
      .dsh-ol-uptitle.err { color: var(--dsh-ol-err); }
      .dsh-ol-upsub { font-size: var(--dsh-ol-fs-xs); font-family: var(--dsh-ol-font-mono); color: var(--dsh-ol-muted); line-height: 1.3; }
      .dsh-ol-upclose { border: none; background: transparent; color: var(--dsh-ol-muted); width: 20px; height: 20px; border-radius: 4px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; font-size: var(--dsh-ol-fs-lg); line-height: 1; flex-shrink: 0; }
      .dsh-ol-upclose:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); }
      .dsh-ol-uphl { display: flex; flex-direction: column; gap: 3px; padding: 6px 8px; background: var(--dsh-ol-bg); border: 1px solid var(--dsh-ol-border); border-radius: 5px; }
      .dsh-ol-uphl-title { font-size: var(--dsh-ol-fs-2xs); font-weight: var(--dsh-ol-fw-semibold); color: var(--dsh-ol-muted); margin-bottom: 1px; }
      .dsh-ol-uphl-list { margin: 0; padding-left: 14px; display: flex; flex-direction: column; gap: 2px; font-size: var(--dsh-ol-fs-xs); line-height: 1.4; color: var(--dsh-ol-sec); max-height: 110px; overflow-y: auto; }
      .dsh-ol-upacts { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; }
      .dsh-ol-upbtn { border: 1px solid var(--dsh-ol-border-strong); background: transparent; color: var(--dsh-ol-sec); font-family: inherit; font-size: var(--dsh-ol-fs-xs); line-height: 1.2; height: 24px; padding: 0 8px; border-radius: 4px; cursor: pointer; white-space: nowrap; transition: background 0.12s ease, color 0.12s ease, border-color 0.12s ease; }
      .dsh-ol-upbtn:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); }
      .dsh-ol-upbtn:disabled { opacity: 0.45; pointer-events: none; }
      .dsh-ol-upbtn.primary { border-color: var(--dsh-ol-warn-border); background: var(--dsh-ol-warn-soft); color: var(--dsh-ol-warn); font-weight: var(--dsh-ol-fw-medium); }
      .dsh-ol-upbtn.primary:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); }
      .dsh-ol-upbtn.quiet { border-color: transparent; color: var(--dsh-ol-muted); padding: 0 6px; }
      .dsh-ol-langbtn { position: relative; background: transparent; border: none; color: var(--dsh-ol-muted); border-radius: 4px; height: 24px; min-width: 24px; padding: 0 5px; font-family: inherit; font-size: var(--dsh-ol-fs-xs); font-weight: var(--dsh-ol-fw-semibold); display: inline-flex; align-items: center; justify-content: center; cursor: pointer; transition: background 0.12s ease, color 0.12s ease; }
      .dsh-ol-langbtn:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-sec); }
      .dsh-ol-langbtn.is-locked::after { content: ''; position: absolute; top: 3px; right: 3px; width: 4px; height: 4px; border-radius: 50%; background: var(--dsh-ol-warn); }
      @keyframes dsh-ol-spin { to { transform: rotate(360deg); } }
      @keyframes dsh-ol-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
      .dsh-ol-updatebar { display: flex; align-items: center; justify-content: space-between; gap: 6px; background: var(--dsh-ol-warn-soft); border: 1px solid var(--dsh-ol-warn-border); border-radius: 5px; padding: 4px 8px; margin-bottom: 7px; font-size: var(--dsh-ol-fs-xs); line-height: 1.35; color: var(--dsh-ol-text); }
      .dsh-ol-updateleft { display: inline-flex; align-items: center; gap: 6px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsh-ol-warn); font-weight: var(--dsh-ol-fw-medium); }
      .dsh-ol-updatedot { width: 6px; height: 6px; border-radius: 50%; background: var(--dsh-ol-warn); flex-shrink: 0; }
      .dsh-ol-updateacts { display: inline-flex; align-items: center; gap: 3px; flex-shrink: 0; }
      .dsh-ol-updatebtn { border: 1px solid var(--dsh-ol-warn-border); background: transparent; color: var(--dsh-ol-warn); font-family: inherit; font-size: var(--dsh-ol-fs-2xs); line-height: 1.2; height: 19px; padding: 0 6px; border-radius: 3px; cursor: pointer; white-space: nowrap; transition: background 0.12s ease, color 0.12s ease; }
      .dsh-ol-updatebtn:hover { background: var(--dsh-ol-elevated); color: var(--dsh-ol-text); }
      .dsh-ol-updatebtn.close { border-color: transparent; padding: 0 4px; font-size: var(--dsh-ol-fs-sm); color: var(--dsh-ol-muted); }
      .dsh-ol-updatebtn.close:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); }
      .dsh-ol-parentbar { display: flex; align-items: center; justify-content: space-between; gap: 8px; background: var(--dsh-ol-elevated); border: 1px solid var(--dsh-ol-border); border-radius: 5px; padding: 5px 9px; margin-bottom: 8px; font-size: var(--dsh-ol-fs-xs); color: var(--dsh-ol-sec); }
      .dsh-ol-resume { background: var(--dsh-ol-elevated); border: 1px solid transparent; border-radius: 6px; padding: 5px 8px; margin-bottom: 8px; display: flex; flex-direction: column; gap: 1px; }
      .dsh-ol-resume.d1 { padding: 3px 8px; gap: 0; }
      .dsh-ol-resume.d3 .dsh-ol-rval { white-space: normal; overflow: visible; text-overflow: clip; }
      .dsh-ol-rrow { display: grid; grid-template-columns: 16px minmax(0, 1fr); align-items: center; gap: 6px; font-size: var(--dsh-ol-fs-sm); line-height: 1.45; cursor: pointer; border-radius: 3px; padding: 2px 4px; margin: 0 -4px; }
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
      .dsh-ol-pinpill { flex-shrink: 0; max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; border: 1px solid var(--dsh-ol-warn-border); background: var(--dsh-ol-warn-soft); color: var(--dsh-ol-warn); font-family: inherit; font-size: var(--dsh-ol-fs-xs); line-height: var(--dsh-ol-lh-snug); padding: 1px 6px; border-radius: 999px; cursor: pointer; transition: background 0.12s ease, color 0.12s ease; }
      .dsh-ol-pinpill:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); }
      .dsh-ol-rval { color: var(--dsh-ol-sec); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .dsh-ol-rval.strong { color: var(--dsh-ol-text); font-weight: var(--dsh-ol-fw-semibold); }
      .dsh-ol-controls { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
      .dsh-ol-lenses { display: flex; align-items: center; gap: 2px; flex-shrink: 0; }
      .dsh-ol-lbtn { border: none; background: transparent; color: var(--dsh-ol-muted); font-family: inherit; font-size: var(--dsh-ol-fs-xs); height: 25px; padding: 0 6px; border-radius: 4px; cursor: pointer; display: inline-flex; align-items: center; gap: 3px; transition: color 0.12s ease, background 0.12s ease; }
      .dsh-ol-lbtn:hover { color: var(--dsh-ol-sec); }
      .dsh-ol-lbtn.active { background: var(--dsh-ol-elevated); color: var(--dsh-ol-text); font-weight: var(--dsh-ol-fw-medium); }
      .dsh-ol-lcnt { font-size: var(--dsh-ol-fs-2xs); color: var(--dsh-ol-muted); font-family: var(--dsh-ol-font-mono); }
      .dsh-ol-searchwrap { position: relative; flex: 1; max-width: 145px; min-width: 56px; display: flex; align-items: center; }
      .dsh-ol-searchicon { position: absolute; left: 7px; color: var(--dsh-ol-muted); pointer-events: none; display: inline-flex; }
      .dsh-ol-search { width: 100%; height: 25px; background: transparent; border: 1px solid var(--dsh-ol-border); color: var(--dsh-ol-text); border-radius: 4px; padding: 0 8px 0 22px; font-size: var(--dsh-ol-fs-sm); outline: none; transition: border-color 0.12s ease, background 0.12s ease; }
      .dsh-ol-search::placeholder { color: var(--dsh-ol-muted); }
      .dsh-ol-search:focus { background: var(--dsh-ol-elevated); border-color: var(--dsh-ol-border-strong); }
      .dsh-ol-ffbar { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-top: 7px; padding: 3px 8px; border-radius: 4px; background: var(--dsh-ol-warn-soft); border: 1px solid var(--dsh-ol-warn-border); font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-xs); color: var(--dsh-ol-warn); }
      .dsh-ol-ffbar span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .dsh-ol-ffbar button { border: none; background: transparent; color: var(--dsh-ol-warn); cursor: pointer; font-size: var(--dsh-ol-fs-sm); line-height: 1; padding: 0 2px; flex-shrink: 0; }
      /* === 03. Outline Tree === */
      .dsh-ol-scroll { flex: 1; overflow-y: auto; padding: 8px 8px 20px; contain: layout style; }
      .dsh-ol-empty { text-align: center; padding: 40px 16px; color: var(--dsh-ol-muted); font-size: var(--dsh-ol-fs-sm); }
      .dsh-ol-time-div { display: flex; align-items: center; gap: 8px; margin: 10px 0 6px; color: var(--dsh-ol-muted); font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); opacity: 0.78; user-select: none; }
      .dsh-ol-time-div::before, .dsh-ol-time-div::after { content: ''; flex: 1; height: 1px; background: var(--dsh-ol-border); }
      .dsh-ol-nwrap { margin-bottom: 2px; }
      .dsh-ol-nwrap.root { padding-top: 0; margin-top: var(--dsh-ol-space-group-gap); border-top: none; }
      .dsh-ol-nwrap.root:first-child { padding-top: 0; margin-top: 0; }
      .dsh-ol-nwrap.root.open-kids > .dsh-ol-ncard { position: sticky; top: 0; z-index: 5; background: var(--dsh-ol-bg); border: none; border-radius: 0; margin: 0 -8px; padding: 6px 8px 5px; box-shadow: 0 3px 8px -6px rgba(0, 0, 0, 0.16); }
      .dsh-ol-nwrap.root.open-kids > .dsh-ol-ncard:hover { background: var(--dsh-ol-elevated); }
      .dsh-ol-nwrap.root.open-kids > .dsh-ol-ncard.hi { background: var(--dsh-ol-active); }
      .dsh-ol-kids { margin-left: 5px; padding-left: 9px; border-left: 1px solid var(--dsh-ol-tree); margin-top: var(--dsh-ol-space-heading-gap); transition: border-color 0.14s ease; }
      .dsh-ol-kids.branch-group { border-left-style: dashed; }
      .dsh-ol-kids.active-path { border-left-color: color-mix(in srgb, var(--path-color, var(--dsh-ol-border-strong)) 55%, transparent); border-left-width: 1px; padding-left: 9px; }
      .dsh-ol-ncard { position: relative; border-radius: 5px; padding: 4px 4px 4px 5px; margin: 0 -4px; border: 1px solid transparent; contain: layout style; transition: background 0.12s ease, opacity 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease; }
      .dsh-ol-ncard:focus { outline: none; }
      .dsh-ol-ncard:focus-visible { outline: none; box-shadow: inset 0 0 0 1px var(--dsh-ol-border-strong); }
      .dsh-ol-ncard.d1 { padding: 3px 4px; }
      .dsh-ol-ncard.d1 .dsh-ol-ntitle { font-size: var(--dsh-ol-fs-sm); line-height: var(--dsh-ol-lh-snug); }
      .dsh-ol-ncard.d1 .dsh-ol-ntitle.root { font-size: var(--dsh-ol-fs-md); font-weight: var(--dsh-ol-fw-semibold); letter-spacing: var(--dsh-ol-ls-heading); }
      .dsh-ol-ncard.d1 .dsh-ol-tnum { font-size: var(--dsh-ol-fs-2xs); opacity: 0.65; }
      .dsh-ol-ncard.d1.completed { opacity: 0.82; }
      .dsh-ol-ncard.d1.completed.pinned { opacity: 1; }
      .dsh-ol-ncard.d1.compacted { opacity: 0.78; }
      .dsh-ol-ncard.d1.completed:hover, .dsh-ol-ncard.d1.completed.hi, .dsh-ol-ncard.d1.compacted:hover, .dsh-ol-ncard.d1.compacted.hi { opacity: 1; }
      .dsh-ol-ncard.d2 { padding: 6px 5px; }
      .dsh-ol-ncard.d2 .dsh-ol-ntitle { font-size: var(--dsh-ol-fs-md); font-weight: var(--dsh-ol-fw-medium); line-height: 1.45; }
      .dsh-ol-ncard.d3 { padding: 9px 8px; margin: 4px -4px; border-radius: 6px; background: var(--dsh-ol-elevated); border-color: transparent; }
      .dsh-ol-ncard.d3 .dsh-ol-ntitle { font-size: var(--dsh-ol-fs-md); font-weight: var(--dsh-ol-fw-semibold); line-height: 1.45; }
      .dsh-ol-ncard.d3 .dsh-ol-evbox { margin-top: 4px; padding-top: 6px; }
      .dsh-ol-ncard:hover { background: var(--dsh-ol-hover); }
      .dsh-ol-ncard.hi { background: var(--dsh-ol-active); }
      .dsh-ol-ncard.dim { opacity: 0.36; }
      .dsh-ol-ncard.dim:hover { opacity: 0.92; }
      .dsh-ol-ncard.urgent, .dsh-ol-ncard.br-running { background: var(--dsh-ol-err-soft); border-color: transparent; }
      .dsh-ol-ncard.d3.urgent, .dsh-ol-ncard.d3.br-running { background: var(--dsh-ol-err-soft); border-color: transparent; }
      .dsh-ol-ncard.urgent:hover, .dsh-ol-ncard.br-running:hover { background: var(--dsh-ol-hover); }
      .dsh-ol-ncard.urgent.hi, .dsh-ol-ncard.br-running.hi { background: var(--dsh-ol-active); }
      .dsh-ol-ncard.file-linked { box-shadow: inset 0 0 0 1px var(--dsh-ol-warn-border); background: var(--dsh-ol-warn-soft); }
      .dsh-ol-ncard.minor-done .dsh-ol-ntitle { color: var(--dsh-ol-sec); font-weight: var(--dsh-ol-fw-regular); }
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
      .dsh-ol-tnum { margin-top: 2px; font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-xs); color: var(--dsh-ol-muted); flex-shrink: 0; min-width: 22px; }
      .dsh-ol-tnum.branch-glyph { min-width: auto; margin-right: 1px; }
      .dsh-ol-ntitle { font-size: var(--dsh-ol-fs-md); font-weight: var(--dsh-ol-fw-regular); color: var(--dsh-ol-text); flex: 1; min-width: 0; cursor: pointer; line-height: var(--dsh-ol-lh-snug); overflow-wrap: break-word; text-wrap: balance; }
      .dsh-ol-ntitle.root { font-weight: var(--dsh-ol-fw-semibold); font-size: var(--dsh-ol-fs-lg); letter-spacing: var(--dsh-ol-ls-heading); }
      .dsh-ol-ntitle.clamped { white-space: normal; overflow: visible; }
      .dsh-ol-ntitle.cancelled { text-decoration: line-through; opacity: 0.58; }
      mark.dsh-ol-match { background: var(--dsh-ol-mark-bg); color: inherit; border-radius: 2px; padding: 0 1px; }
      .dsh-ol-badges { display: inline-flex; align-items: center; gap: 4px; flex-shrink: 0; margin-top: 2px; }
      .dsh-ol-badges:empty { display: none; }
      .dsh-ol-fbtn { border: none; background: transparent; color: var(--dsh-ol-muted); font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); line-height: 1.4; cursor: pointer; padding: 0; max-width: 100%; display: inline-flex; align-items: center; gap: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dsh-ol-fbtn svg { flex-shrink: 0; opacity: 0.8; }
      .dsh-ol-fbtn span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dsh-ol-fbtn:hover { color: var(--dsh-ol-text); text-decoration: underline; }
      .dsh-ol-artbtn { border: none; background: transparent; color: var(--dsh-ol-sec); font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); line-height: 1.4; cursor: pointer; padding: 0; max-width: 100%; min-width: 0; text-align: left; display: inline-flex; align-items: center; gap: 3px; overflow: hidden; }
      .dsh-ol-artbtn svg { flex-shrink: 0; }
      .dsh-ol-artbtn span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
      .dsh-ol-artbtn:hover { color: var(--dsh-ol-text); text-decoration: underline; }
      .dsh-ol-cmdinline { font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); display: inline-flex; align-items: center; gap: 3px; color: var(--dsh-ol-muted); }
      .dsh-ol-cmdinline .sep { opacity: 0.5; margin-right: 1px; }
      .dsh-ol-cmdinline .ok { color: var(--dsh-ol-ok); font-weight: var(--dsh-ol-fw-medium); }
      .dsh-ol-cmdinline .bad { color: var(--dsh-ol-err); font-weight: var(--dsh-ol-fw-semibold); }
      .dsh-ol-cmdinline .pfx { opacity: 0.65; margin-right: 1px; }
      .dsh-ol-mark { font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); line-height: 1.35; white-space: nowrap; display: inline-flex; align-items: center; gap: 2px; }
      .dsh-ol-mark.ok { color: var(--dsh-ol-ok); font-size: var(--dsh-ol-fs-xs); }
      .dsh-ol-mark.pin { color: var(--dsh-ol-warn); opacity: 0.92; display: inline-flex; align-items: center; justify-content: center; }
      .dsh-ol-mark.pin svg { width: 10px; height: 10px; display: block; }
      .dsh-ol-mark.imp { color: var(--dsh-ol-warn); font-size: var(--dsh-ol-fs-2xs); opacity: 0.78; }
      .dsh-ol-mark.progress { color: var(--dsh-ol-muted); font-size: var(--dsh-ol-fs-2xs); padding: 0 1px; }
      .dsh-ol-mark.progress.done { color: var(--dsh-ol-ok); opacity: 0.85; }
      .dsh-ol-mark.worktree { color: var(--dsh-ol-muted); font-size: var(--dsh-ol-fs-2xs); opacity: 0.82; }
      .dsh-ol-mark.elapsed { color: var(--dsh-ol-err); font-size: var(--dsh-ol-fs-2xs); }
      .dsh-ol-mark.wakeup { color: var(--dsh-ol-ok); font-size: var(--dsh-ol-fs-2xs); gap: 3px; }
      .dsh-ol-wakeupdot { width: 5px; height: 5px; border-radius: 50%; background: var(--dsh-ol-ok); animation: dsh-ol-pulse 2s ease-in-out infinite; }
      .dsh-ol-mark.model { color: var(--dsh-ol-muted); font-size: var(--dsh-ol-fs-2xs); opacity: 0.85; }
      .dsh-ol-mark.stale { color: var(--dsh-ol-warn); background: var(--dsh-ol-warn-soft); border: 1px solid var(--dsh-ol-warn-border); padding: 1px 3px; border-radius: 3px; }
      .dsh-ol-stalebtn { color: var(--dsh-ol-warn); background: transparent; border: none; padding: 0 2px; font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); cursor: pointer; display: inline-flex; align-items: center; gap: 2px; opacity: 0.9; }
      .dsh-ol-stalebtn:hover { opacity: 1; text-decoration: underline; }
      .dsh-ol-stalebtn .ref { opacity: 0.7; }
      .dsh-ol-ncard:hover .dsh-ol-stalebtn .ref, .dsh-ol-ncard.hi .dsh-ol-stalebtn .ref { opacity: 1; }
      .dsh-ol-mark.opencnt { color: var(--dsh-ol-warn); opacity: 0.92; padding: 0 2px; }
      .dsh-ol-mark.folded { color: var(--dsh-ol-muted); background: transparent; border: 1px solid var(--dsh-ol-border); padding: 0 4px; border-radius: 3px; line-height: 1.45; font-size: var(--dsh-ol-fs-2xs); cursor: pointer; }
      .dsh-ol-mark.folded:hover { border-color: var(--dsh-ol-border-strong); color: var(--dsh-ol-text); }
      .dsh-ol-openbtn { border: none; background: transparent; color: var(--dsh-ol-muted); width: 18px; height: 18px; padding: 0; border-radius: 3px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; margin-top: 1px; opacity: 0; transition: opacity 0.12s ease, background 0.12s ease, color 0.12s ease; }
      .dsh-ol-openbtn:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); }
      .dsh-ol-morebtn { background: transparent; border: none; color: var(--dsh-ol-muted); font-size: var(--dsh-ol-fs-lg); line-height: 1; height: 18px; margin-top: 1px; padding: 0 4px; border-radius: 3px; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; opacity: 0; transition: opacity 0.12s ease, background 0.12s ease, color 0.12s ease; }
      .dsh-ol-morebtn:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); }
      .dsh-ol-nhead > .dsh-ol-openbtn, .dsh-ol-nhead > .dsh-ol-morebtn { display: none; }
      .dsh-ol-ncard:hover .dsh-ol-nhead > .dsh-ol-morebtn, .dsh-ol-ncard.hi .dsh-ol-nhead > .dsh-ol-morebtn, .dsh-ol-ncard.menu-open .dsh-ol-nhead > .dsh-ol-morebtn, .dsh-ol-ncard:focus-within .dsh-ol-nhead > .dsh-ol-morebtn, .dsh-ol-ncard:hover .dsh-ol-nhead > .dsh-ol-openbtn, .dsh-ol-ncard.hi .dsh-ol-nhead > .dsh-ol-openbtn, .dsh-ol-ncard.menu-open .dsh-ol-nhead > .dsh-ol-openbtn, .dsh-ol-ncard:focus-within .dsh-ol-nhead > .dsh-ol-openbtn { display: inline-flex; opacity: 1; }
      .dsh-ol-ncard:hover .dsh-ol-morebtn, .dsh-ol-ncard.hi .dsh-ol-morebtn, .dsh-ol-ncard:hover .dsh-ol-openbtn, .dsh-ol-ncard.hi .dsh-ol-openbtn, .dsh-ol-morebtn:focus-visible, .dsh-ol-openbtn:focus-visible { opacity: 1; }
      @media (hover: none) { .dsh-ol-nhead > .dsh-ol-morebtn, .dsh-ol-nhead > .dsh-ol-openbtn { display: inline-flex; opacity: 0.7; } }
      .dsh-ol-actionbar { margin: 6px 0 2px 24px; display: flex; flex-wrap: wrap; align-items: center; gap: 4px; padding: 6px 8px; background: var(--dsh-ol-elevated); border: 1px solid var(--dsh-ol-border-strong); border-radius: 6px; }
      .dsh-ol-statuspicker { margin: 6px 0 2px 24px; padding: 7px 8px; background: var(--dsh-ol-elevated); border: 1px solid var(--dsh-ol-border-strong); border-radius: 6px; display: flex; flex-direction: column; gap: 5px; }
      .dsh-ol-sthead { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
      .dsh-ol-sttitle { font-size: var(--dsh-ol-fs-xs); color: var(--dsh-ol-muted); white-space: normal; overflow: visible; text-overflow: clip; overflow-wrap: anywhere; line-height: 1.35; }
      .dsh-ol-stglbl { font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); color: var(--dsh-ol-muted); margin-top: 2px; letter-spacing: var(--dsh-ol-ls-label); }
      .dsh-ol-strow { display: flex; flex-wrap: wrap; gap: 3px; }
      .dsh-ol-stchip { height: 22px; padding: 0 6px; border-radius: 4px; border: 1px solid var(--dsh-ol-border); background: var(--dsh-ol-bg); color: var(--dsh-ol-sec); font-family: inherit; font-size: var(--dsh-ol-fs-2xs); display: inline-flex; align-items: center; gap: 4px; cursor: pointer; }
      .dsh-ol-stchip:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); border-color: var(--dsh-ol-border-strong); }
      .dsh-ol-stchip.on { border-color: var(--dsh-ol-warn); color: var(--dsh-ol-text); background: var(--dsh-ol-active); font-weight: var(--dsh-ol-fw-medium); }
      .dsh-ol-ab-title { flex: 1; min-width: 80px; font-size: var(--dsh-ol-fs-xs); color: var(--dsh-ol-muted); white-space: normal; overflow: visible; text-overflow: clip; overflow-wrap: anywhere; line-height: 1.35; }
      .dsh-ol-chip { font-size: var(--dsh-ol-fs-2xs); line-height: 1; height: 22px; padding: 0 6px; border-radius: 4px; border: 1px solid var(--dsh-ol-border-strong); background: var(--dsh-ol-bg); color: var(--dsh-ol-sec); display: inline-flex; align-items: center; justify-content: center; gap: 2px; cursor: pointer; white-space: nowrap; }
      .dsh-ol-chip.icon { width: 22px; padding: 0; }
      .dsh-ol-chip:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); }
      .dsh-ol-chip.on { border-color: var(--dsh-ol-warn); color: var(--dsh-ol-warn); background: var(--dsh-ol-active); }
      .dsh-ol-details { margin-left: 40px; margin-top: 3px; display: flex; flex-direction: column; gap: 3px; }
      .dsh-ol-sblock { display: flex; align-items: baseline; justify-content: space-between; gap: 6px; font-size: var(--dsh-ol-fs-sm); line-height: var(--dsh-ol-lh-normal); text-wrap: pretty; overflow-wrap: break-word; }
      .dsh-ol-brmeta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); color: var(--dsh-ol-muted); line-height: 1.35; }
      .dsh-ol-sfiles { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; line-height: 1.35; }
      .dsh-ol-sq { color: var(--dsh-ol-sec); display: flex; align-items: baseline; justify-content: flex-start; gap: 5px; max-width: var(--dsh-ol-measure-prose); }
      .dsh-ol-sans { color: var(--dsh-ol-conc); display: flex; align-items: baseline; justify-content: flex-start; gap: 5px; max-width: var(--dsh-ol-measure-prose); }
      .dsh-ol-sans.clamp4 > span:last-child { display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; }
      .dsh-ol-sans.empty { color: var(--dsh-ol-muted); font-style: italic; }
      .dsh-ol-qa-tag { flex-shrink: 0; font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); letter-spacing: var(--dsh-ol-ls-caps); line-height: var(--dsh-ol-lh-snug); padding: 0 4px; border-radius: 3px; border: none; color: var(--dsh-ol-sec); opacity: 0.9; background: var(--dsh-ol-active); }
      .dsh-ol-qa-badge { font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); letter-spacing: var(--dsh-ol-ls-caps); line-height: var(--dsh-ol-lh-snug); padding: 0 4px; border-radius: 3px; border: none; color: var(--dsh-ol-sec); background: var(--dsh-ol-active); flex-shrink: 0; }
      .dsh-ol-ncard.qa-card { box-shadow: inset 2px 0 0 color-mix(in srgb, var(--dsh-ol-muted) 45%, transparent); border-radius: 4px; }
      .dsh-ol-sconc { color: var(--dsh-ol-conc); max-width: var(--dsh-ol-measure-prose); }
      .dsh-ol-sconc.clamp2 > span { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
      .dsh-ol-sconc.stale { color: var(--dsh-ol-warn); }
      .dsh-ol-sopen { color: var(--dsh-ol-sec); display: flex; align-items: baseline; gap: 6px; max-width: var(--dsh-ol-measure-prose); }
      .dsh-ol-opendot { flex-shrink: 0; color: var(--dsh-ol-warn); transform: translateY(1.5px); }
      .dsh-ol-compacted-note { display: inline-flex; align-items: center; gap: 5px; font-size: var(--dsh-ol-fs-xs); color: var(--dsh-ol-muted); padding: 4px 7px; border-radius: 4px; border: 1px dashed var(--dsh-ol-border-strong); background: transparent; line-height: 1.4; }
      .dsh-ol-evbox { margin: var(--dsh-ol-space-section-gap) 0 0; padding: 0; font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-xs); color: var(--dsh-ol-muted); display: flex; flex-direction: column; gap: 4px; }
      .dsh-ol-artcard { padding: 5px 8px; background: var(--dsh-ol-bg); border: 1px solid color-mix(in srgb, var(--dsh-ol-border) 65%, transparent); border-radius: 5px; display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: var(--dsh-ol-fs-xs); }
      .dsh-ol-artleft { display: inline-flex; align-items: center; gap: 6px; min-width: 0; color: var(--dsh-ol-text); }
      .dsh-ol-artkind { font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); color: var(--dsh-ol-muted); flex-shrink: 0; }
      .dsh-ol-arttitle { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .dsh-ol-evrow { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; min-width: 0; }
      .dsh-ol-evfile { border: none; background: transparent; color: var(--dsh-ol-sec); font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); text-align: left; padding: 0; cursor: pointer; display: inline-block; max-width: 100%; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dsh-ol-evfile:hover { color: var(--dsh-ol-text); text-decoration: underline; }
      .dsh-ol-evfile.stale { color: var(--dsh-ol-warn); font-weight: var(--dsh-ol-fw-medium); }
      .dsh-ol-pill { border: 1px solid transparent; background: var(--dsh-ol-active); color: var(--dsh-ol-sec); border-radius: 3px; padding: 0 5px; font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); line-height: 1.5; cursor: pointer; white-space: nowrap; }
      .dsh-ol-pill.cause { border-color: transparent; background: var(--dsh-ol-warn-soft); color: var(--dsh-ol-warn); }
      .dsh-ol-pill:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); }
      .dsh-ol-conflict { color: var(--dsh-ol-warn); font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); display: inline-flex; align-items: center; flex-wrap: wrap; gap: 4px; }
      .dsh-ol-cmdok { color: var(--dsh-ol-ok); word-break: break-all; }
      .dsh-ol-cmdbad { color: var(--dsh-ol-err); word-break: break-all; }
      .dsh-ol-d3btn { border: none; background: transparent; color: var(--dsh-ol-muted); font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); padding: 0 3px; border-radius: 3px; cursor: pointer; margin-left: auto; white-space: nowrap; flex-shrink: 0; transition: color 0.12s ease, background 0.12s ease; }
      .dsh-ol-d3btn:hover { color: var(--dsh-ol-text); background: var(--dsh-ol-hover); }
      .dsh-ol-d3foot { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-top: var(--dsh-ol-space-section-gap); padding-top: 0; }
      .dsh-ol-rawbox { margin-top: var(--dsh-ol-space-section-gap); padding: 8px 10px; background: var(--dsh-ol-bg); border: none; border-radius: 5px; display: flex; flex-direction: column; gap: 8px; font-size: var(--dsh-ol-fs-sm); line-height: var(--dsh-ol-lh-relaxed); }
      .dsh-ol-drawer-label { font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); letter-spacing: var(--dsh-ol-ls-label); color: var(--dsh-ol-muted); margin-bottom: 2px; }
      .dsh-ol-drawer-text { color: var(--dsh-ol-sec); white-space: pre-wrap; overflow-wrap: break-word; text-wrap: pretty; line-height: var(--dsh-ol-lh-relaxed); max-width: var(--dsh-ol-measure-prose); }
      .dsh-ol-drawer-text.reply { color: var(--dsh-ol-conc); }
      .dsh-ol-drawer-text.collapsed { display: -webkit-box; -webkit-line-clamp: 5; -webkit-box-orient: vertical; overflow: hidden; }
      .dsh-ol-drawertoggle { align-self: flex-start; border: none; background: transparent; color: var(--dsh-ol-warn); font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); cursor: pointer; padding: 0; }
      .dsh-ol-more { margin: 3px 0 4px 12px; border: none; background: transparent; color: var(--dsh-ol-muted); font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); padding: 2px 5px; border-radius: 3px; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; }
      .dsh-ol-more:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-sec); }
      /* === 04. Attention Ruler === */
      .dsh-ol-rulerwrap { flex-shrink: 0; position: relative; border-top: 1px solid var(--dsh-ol-border); background: var(--dsh-ol-bg); }
      .dsh-ol-scrub { height: 24px; padding: 0 14px 5px; display: flex; align-items: center; gap: 6px; font-size: var(--dsh-ol-fs-xs); color: var(--dsh-ol-text); pointer-events: none; opacity: 0; transform: translateY(-2px); transition: opacity 0.12s ease, transform 0.12s ease; }
      .dsh-ol-scrub.visible { opacity: 1; transform: translateY(0); }
      .dsh-ol-scrub-title { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: var(--dsh-ol-fw-medium); }
      .dsh-ol-scrub-meta { font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); color: var(--dsh-ol-muted); white-space: nowrap; flex-shrink: 0; }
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
      .dsh-ol-zippop { position: absolute; left: 10px; right: 10px; bottom: 100%; margin-bottom: 6px; padding: 6px 9px; border-radius: 6px; background: var(--dsh-ol-elevated); border: 1px solid var(--dsh-ol-border-strong); box-shadow: 0 6px 18px rgba(0, 0, 0, 0.12); display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: var(--dsh-ol-fs-xs); color: var(--dsh-ol-text); z-index: 25; }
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
      .dsh-ol-dstop { border: none; background: transparent; color: var(--dsh-ol-muted); font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); line-height: 1.1; padding: 0 2px; min-width: 12px; text-align: center; cursor: pointer; transition: color 0.12s ease; }
      .dsh-ol-dstop:hover { color: var(--dsh-ol-sec); }
      .dsh-ol-dstop.on { color: var(--dsh-ol-text); font-weight: var(--dsh-ol-fw-semibold); }
      .dsh-ol-rmeta { font-size: var(--dsh-ol-fs-xs); color: var(--dsh-ol-muted); font-family: var(--dsh-ol-font-mono); white-space: nowrap; }
      .dsh-ol-ctxmeter { display: inline-flex; align-items: center; gap: 5px; margin-top: 2px; cursor: default; }
      .dsh-ol-ctxbar { width: 54px; height: 3px; border-radius: 999px; background: var(--dsh-ol-border); overflow: hidden; }
      .dsh-ol-ctxfill { height: 100%; border-radius: 999px; background: var(--dsh-ol-muted); opacity: 0.55; transition: width 0.2s ease, background-color 0.2s ease, opacity 0.2s ease; }
      .dsh-ol-ctxpct { font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); color: var(--dsh-ol-muted); line-height: 1; }
      .dsh-ol-ctxmeter.warm .dsh-ol-ctxfill { background: var(--dsh-ol-warn); opacity: 0.80; }
      .dsh-ol-ctxmeter.warm .dsh-ol-ctxpct { color: var(--dsh-ol-warn); }
      .dsh-ol-ctxmeter.high .dsh-ol-ctxfill { background: var(--dsh-ol-err); opacity: 0.90; }
      .dsh-ol-ctxmeter.high .dsh-ol-ctxpct { color: var(--dsh-ol-err); font-weight: var(--dsh-ol-fw-medium); }
      @container dsh-ol-shell (max-width: 320px) {
        .dsh-ol-ctxbar { display: none; }
        .dsh-ol-dbody { width: 56px; }
        .dsh-ol-ruler { padding: 8px 10px 4px; gap: 8px; }
        .dsh-ol-scrub { padding: 0 10px 5px; }
        .dsh-ol-searchwrap { max-width: 100px; }
      }
      .dsh-ol-toast { position: absolute; bottom: 88px; left: 50%; transform: translateX(-50%); background: var(--dsh-ol-text); color: var(--dsh-ol-bg); padding: 5px 12px; border-radius: 6px; font-size: var(--dsh-ol-fs-xs); z-index: 30; pointer-events: none; white-space: nowrap; max-width: calc(100% - 24px); overflow: hidden; text-overflow: ellipsis; opacity: 0.94; }
      @keyframes dsh-ol-chat-flash {
        0% { box-shadow: 0 0 0 2px rgba(154, 99, 40, 0.58); border-radius: 6px; }
        100% { box-shadow: 0 0 0 2px rgba(154, 99, 40, 0); border-radius: 6px; }
      }
      .dsh-ol-chat-flash { animation: dsh-ol-chat-flash 1.6s ease-out; }
      .dsh-ol-hdr-btn { position: relative; display: inline-flex; flex: none; align-items: center; justify-content: center; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 28px; background: transparent; color: var(--dsw-alias-label-tertiary, currentColor); cursor: pointer; transition: background 0.12s ease, color 0.12s ease; }
      .dsh-ol-hdr-btn:hover, .dsh-ol-hdr-btn:focus-visible { color: var(--dsw-alias-label-secondary, currentColor); background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.12)); outline: none; }
      .dsh-ol-hdr-dot { position: absolute; top: 5px; right: 5px; width: 5px; height: 5px; border-radius: 50%; background: #c5925b; pointer-events: none; }
      .dsh-ol-tabtitle { display: inline-flex; align-items: center; gap: 4px; min-width: 0; padding-right: 18px; white-space: nowrap; }
      .dsh-ol-tabbadge { font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); line-height: 1; padding: 1px 4px; border-radius: 999px; background: rgba(128, 128, 128, 0.14); opacity: 0.85; }
      .dsh-ol-tabbadge.warn { color: #c5925b; background: rgba(197, 146, 91, 0.14); opacity: 1; font-weight: var(--dsh-ol-fw-semibold); }
      .dsh-outline-root {
        overflow: hidden;
        max-width: 100%;
        --dsh-ol-board-dot: rgba(24, 24, 23, 0.11);
        --dsh-ol-board-surface: #f7f5f0;
        --dsh-ol-b-ink: #343330; --dsh-ol-b-ink-tint: rgba(52, 51, 48, 0.055); --dsh-ol-b-ink-border: rgba(52, 51, 48, 0.20);
        --dsh-ol-b-gray: #6f6e68; --dsh-ol-b-gray-tint: rgba(111, 110, 104, 0.06); --dsh-ol-b-gray-border: rgba(111, 110, 104, 0.22);
        --dsh-ol-b-blue: #466e9b; --dsh-ol-b-blue-tint: rgba(70, 110, 155, 0.075); --dsh-ol-b-blue-border: rgba(70, 110, 155, 0.28);
        --dsh-ol-b-green: #45775d; --dsh-ol-b-green-tint: rgba(69, 119, 93, 0.075); --dsh-ol-b-green-border: rgba(69, 119, 93, 0.28);
        --dsh-ol-b-orange: #a56426; --dsh-ol-b-orange-tint: rgba(165, 100, 38, 0.085); --dsh-ol-b-orange-border: rgba(165, 100, 38, 0.34);
        --dsh-ol-b-red: #b24c4a; --dsh-ol-b-red-tint: rgba(178, 76, 74, 0.075); --dsh-ol-b-red-border: rgba(178, 76, 74, 0.30);
        --dsh-ol-b-violet: #6c5b93; --dsh-ol-b-violet-tint: rgba(108, 91, 147, 0.075); --dsh-ol-b-violet-border: rgba(108, 91, 147, 0.28);
        --dsh-ol-b-yellow: #8c7023; --dsh-ol-b-yellow-tint: rgba(166, 134, 42, 0.085); --dsh-ol-b-yellow-border: rgba(166, 134, 42, 0.34);
        --dsh-ol-b-teal: #1f6b70; --dsh-ol-b-teal-tint: rgba(31, 107, 112, 0.09); --dsh-ol-b-teal-border: rgba(31, 107, 112, 0.34);
      }
      @media (prefers-color-scheme: dark) {
        html:not([data-theme="light"]):not(.light) .dsh-outline-root:not([data-force-theme="light"]) {
          --dsh-ol-board-dot: rgba(230, 229, 224, 0.10);
          --dsh-ol-board-surface: #141413;
          --dsh-ol-b-ink: #cbc9c1; --dsh-ol-b-ink-tint: rgba(203, 201, 193, 0.07); --dsh-ol-b-ink-border: rgba(203, 201, 193, 0.22);
          --dsh-ol-b-gray: #9a9992; --dsh-ol-b-gray-tint: rgba(154, 153, 146, 0.07); --dsh-ol-b-gray-border: rgba(154, 153, 146, 0.24);
          --dsh-ol-b-blue: #80a9d8; --dsh-ol-b-blue-tint: rgba(128, 169, 216, 0.09); --dsh-ol-b-blue-border: rgba(128, 169, 216, 0.32);
          --dsh-ol-b-green: #7eb598; --dsh-ol-b-green-tint: rgba(126, 181, 152, 0.09); --dsh-ol-b-green-border: rgba(126, 181, 152, 0.32);
          --dsh-ol-b-orange: #d49658; --dsh-ol-b-orange-tint: rgba(212, 150, 88, 0.10); --dsh-ol-b-orange-border: rgba(212, 150, 88, 0.38);
          --dsh-ol-b-red: #dc827e; --dsh-ol-b-red-tint: rgba(220, 130, 126, 0.10); --dsh-ol-b-red-border: rgba(220, 130, 126, 0.36);
          --dsh-ol-b-violet: #a796ce; --dsh-ol-b-violet-tint: rgba(167, 150, 206, 0.09); --dsh-ol-b-violet-border: rgba(167, 150, 206, 0.32);
          --dsh-ol-b-yellow: #cfb35f; --dsh-ol-b-yellow-tint: rgba(207, 179, 95, 0.10); --dsh-ol-b-yellow-border: rgba(207, 179, 95, 0.36);
          --dsh-ol-b-teal: #6ac2c6; --dsh-ol-b-teal-tint: rgba(106, 194, 198, 0.12); --dsh-ol-b-teal-border: rgba(106, 194, 198, 0.40);
        }
      }
      html[data-theme="dark"] .dsh-outline-root:not([data-force-theme="light"]),
      html.dark .dsh-outline-root:not([data-force-theme="light"]),
      body[data-ds-dark-theme] .dsh-outline-root:not([data-force-theme="light"]),
      .dsh-outline-root[data-force-theme="dark"] {
        --dsh-ol-board-dot: rgba(230, 229, 224, 0.10);
        --dsh-ol-board-surface: #141413;
        --dsh-ol-b-ink: #cbc9c1; --dsh-ol-b-ink-tint: rgba(203, 201, 193, 0.07); --dsh-ol-b-ink-border: rgba(203, 201, 193, 0.22);
        --dsh-ol-b-gray: #9a9992; --dsh-ol-b-gray-tint: rgba(154, 153, 146, 0.07); --dsh-ol-b-gray-border: rgba(154, 153, 146, 0.24);
        --dsh-ol-b-blue: #80a9d8; --dsh-ol-b-blue-tint: rgba(128, 169, 216, 0.09); --dsh-ol-b-blue-border: rgba(128, 169, 216, 0.32);
        --dsh-ol-b-green: #7eb598; --dsh-ol-b-green-tint: rgba(126, 181, 152, 0.09); --dsh-ol-b-green-border: rgba(126, 181, 152, 0.32);
        --dsh-ol-b-orange: #d49658; --dsh-ol-b-orange-tint: rgba(212, 150, 88, 0.10); --dsh-ol-b-orange-border: rgba(212, 150, 88, 0.38);
        --dsh-ol-b-red: #dc827e; --dsh-ol-b-red-tint: rgba(220, 130, 126, 0.10); --dsh-ol-b-red-border: rgba(220, 130, 126, 0.36);
        --dsh-ol-b-violet: #a796ce; --dsh-ol-b-violet-tint: rgba(167, 150, 206, 0.09); --dsh-ol-b-violet-border: rgba(167, 150, 206, 0.32);
        --dsh-ol-b-yellow: #cfb35f; --dsh-ol-b-yellow-tint: rgba(207, 179, 95, 0.10); --dsh-ol-b-yellow-border: rgba(207, 179, 95, 0.36);
        --dsh-ol-b-teal: #6ac2c6; --dsh-ol-b-teal-tint: rgba(106, 194, 198, 0.12); --dsh-ol-b-teal-border: rgba(106, 194, 198, 0.40);
      }
      .dsh-ol-viewtoggle { display: inline-flex; align-items: center; flex-shrink: 0; border: 1px solid var(--dsh-ol-border-strong); border-radius: 6px; padding: 1px; background: var(--dsh-ol-elevated); gap: 1px; }
      .dsh-ol-viewbtn { border: none; background: transparent; color: var(--dsh-ol-sec); font-family: inherit; font-size: var(--dsh-ol-fs-xs); line-height: 1; height: 20px; padding: 0 7px; border-radius: 4px; cursor: pointer; white-space: nowrap; transition: background 0.12s ease, color 0.12s ease; }
      .dsh-ol-viewbtn:hover { color: var(--dsh-ol-text); }
      .dsh-ol-viewbtn.active { background: var(--dsh-ol-bg); color: var(--dsh-ol-text); font-weight: var(--dsh-ol-fw-semibold); box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06); }
      .dsh-outline-root.is-board .dsh-ol-top { padding: 9px 12px 7px; }
      .dsh-outline-root.is-board .dsh-ol-titlebar { margin-bottom: 6px; }
      .dsh-outline-root.is-board .dsh-ol-toast { bottom: 56px; pointer-events: auto; }
      .dsh-outline-root.is-global .dsh-ol-controls, .dsh-outline-root.is-global .dsh-ol-ffbar, .dsh-outline-root.is-global .dsh-ol-parentbar { display: none; }
      .dsh-ol-gbar { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; padding: 3px 0 1px; font-size: var(--dsh-ol-fs-2xs); color: var(--dsh-ol-sec); }
      .dsh-ol-ggroup { display: inline-flex; align-items: center; gap: 1px; border: 1px solid var(--dsh-ol-border); border-radius: 5px; padding: 1px; background: var(--dsh-ol-elevated); }
      .dsh-ol-gbtn { border: none; background: transparent; color: var(--dsh-ol-muted); font-family: inherit; font-size: var(--dsh-ol-fs-2xs); line-height: 1; height: 18px; padding: 0 6px; border-radius: 4px; cursor: pointer; white-space: nowrap; }
      .dsh-ol-gbtn:hover { color: var(--dsh-ol-text); }
      .dsh-ol-gbtn.active { background: var(--dsh-ol-bg); color: var(--dsh-ol-text); font-weight: var(--dsh-ol-fw-semibold); box-shadow: 0 1px 1px rgba(0, 0, 0, 0.06); }
      .dsh-ol-gbtn.warn.active { color: var(--dsh-ol-b-orange); }
      .dsh-ol-gact { height: 20px; padding: 0 6px; border-radius: 5px; border: 1px solid var(--dsh-ol-border-strong); background: var(--dsh-ol-elevated); color: var(--dsh-ol-sec); font-family: inherit; font-size: var(--dsh-ol-fs-2xs); line-height: 1; display: inline-flex; align-items: center; gap: 3px; cursor: pointer; white-space: nowrap; }
      .dsh-ol-gact:hover:not(:disabled) { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); }
      .dsh-ol-gact:disabled { opacity: 0.5; cursor: default; }
      .dsh-ol-gact svg { width: 11px; height: 11px; flex-shrink: 0; }
      .dsh-ol-gstat { font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); color: var(--dsh-ol-muted); margin-left: 2px; white-space: nowrap; }
      .dsh-ol-gpartial { font-size: var(--dsh-ol-fs-2xs); color: var(--dsh-ol-b-orange); background: var(--dsh-ol-b-orange-tint); border: 1px solid var(--dsh-ol-b-orange-border); border-radius: 4px; padding: 1px 4px; white-space: nowrap; }
      .dsh-ol-toast-action { margin-left: 8px; border: 1px solid color-mix(in srgb, var(--dsh-ol-bg) 35%, transparent); background: color-mix(in srgb, var(--dsh-ol-bg) 16%, transparent); color: var(--dsh-ol-bg); font-family: inherit; font-size: var(--dsh-ol-fs-xs); font-weight: var(--dsh-ol-fw-semibold); border-radius: 4px; padding: 1px 6px; cursor: pointer; }
      .dsh-ol-toast.has-action { pointer-events: auto; }
      .dsh-ol-refinebar { display: flex; flex-direction: column; gap: 4px; padding: 6px 9px 7px; margin-bottom: 7px; border-radius: 6px; border: 1px solid var(--dsh-ol-warn-border); background: var(--dsh-ol-warn-soft); font-size: var(--dsh-ol-fs-xs); line-height: 1.35; color: var(--dsh-ol-text); overflow: hidden; }
      .dsh-ol-refinehead { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-width: 0; }
      .dsh-ol-refinestage { display: inline-flex; align-items: center; gap: 6px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsh-ol-warn); font-weight: var(--dsh-ol-fw-semibold); }
      .dsh-ol-refinedot { width: 6px; height: 6px; border-radius: 50%; background: var(--dsh-ol-warn); flex-shrink: 0; animation: dsh-ol-pulse 1.1s ease-in-out infinite; }
      .dsh-ol-refinetime { flex-shrink: 0; font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); color: var(--dsh-ol-muted); }
      .dsh-ol-refinetrack { position: relative; height: 2px; width: 100%; border-radius: 999px; background: color-mix(in srgb, var(--dsh-ol-warn) 18%, transparent); overflow: hidden; }
      .dsh-ol-refinefill { position: absolute; inset: 0 auto 0 0; height: 100%; border-radius: 999px; background: var(--dsh-ol-warn); transition: width 0.25s ease; }
      .dsh-ol-refinefill.indeterminate { width: 34%; animation: dsh-ol-refine-sweep 1.25s ease-in-out infinite; }
      @keyframes dsh-ol-refine-sweep { 0% { transform: translateX(-110%); } 100% { transform: translateX(310%); } }
      .dsh-ol-refinechips { display: flex; align-items: center; gap: 4px; overflow-x: auto; scrollbar-width: none; }
      .dsh-ol-refinechips::-webkit-scrollbar { display: none; }
      .dsh-ol-refinechip { flex-shrink: 0; max-width: 140px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 1px 6px; border-radius: 999px; border: 1px solid var(--dsh-ol-warn-border); background: var(--dsh-ol-bg); color: var(--dsh-ol-sec); font-size: var(--dsh-ol-fs-2xs); }
      /* === 05. Thought Board Canvas === */
      .dsh-ol-board-stage { flex: 1; min-height: 0; display: flex; flex-direction: column; position: relative; overflow: hidden; background: var(--dsh-ol-board-surface); }
      .dsh-ol-board-stage.is-refining .dsh-ol-board-vp { opacity: 0.88; transition: opacity 0.2s ease; }
      .dsh-ol-board-pivots { flex-shrink: 0; display: flex; align-items: flex-start; gap: 6px; padding: 6px 10px 5px; border-bottom: 1px solid var(--dsh-ol-border); background: var(--dsh-ol-bg); min-height: 28px; overflow: hidden; }
      .dsh-ol-board-drafthint { font-size: var(--dsh-ol-fs-xs); color: var(--dsh-ol-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .dsh-ol-board-ptoggle { flex-shrink: 0; border: none; background: transparent; color: var(--dsh-ol-sec); font-family: inherit; font-size: var(--dsh-ol-fs-xs); font-weight: var(--dsh-ol-fw-semibold); display: inline-flex; align-items: center; gap: 3px; padding: 2px 4px; border-radius: 4px; cursor: pointer; white-space: nowrap; }
      .dsh-ol-board-ptoggle:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); }
      .dsh-ol-board-pbody { display: flex; flex-direction: column; gap: 3px; min-width: 0; flex: 1; }
      .dsh-ol-board-psum { font-size: var(--dsh-ol-fs-xs); color: var(--dsh-ol-sec); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .dsh-ol-board-pchips { display: flex; align-items: center; gap: 4px; overflow-x: auto; scrollbar-width: none; padding-right: 14px; }
      .dsh-ol-board-pchips::-webkit-scrollbar { display: none; }
      .dsh-ol-board-pchip { flex-shrink: 0; border: 1px solid var(--dsh-ol-b-orange-border); background: var(--dsh-ol-b-orange-tint); color: var(--dsh-ol-b-orange); font-family: inherit; font-size: var(--dsh-ol-fs-xs); line-height: var(--dsh-ol-lh-snug); padding: 2px 7px; border-radius: 999px; cursor: pointer; max-width: 210px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dsh-ol-board-pchip:hover, .dsh-ol-board-pchip.active { background: var(--dsh-ol-elevated); border-color: var(--dsh-ol-b-orange); color: var(--dsh-ol-text); }
      .dsh-ol-board-vp { flex: 1; min-height: 0; position: relative; overflow: clip; background-color: var(--dsh-ol-board-surface); background-image: radial-gradient(var(--dsh-ol-board-dot) 1.05px, transparent 1.05px); background-size: 20px 20px; cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none; }
      .dsh-ol-board-vp.panning, .dsh-ol-board-vp.panning .dsh-ol-board-card { cursor: grabbing !important; }
      .dsh-ol-board-nav { flex-shrink: 0; display: flex; flex-direction: column; gap: 4px; padding: 6px 10px; border-bottom: 1px solid var(--dsh-ol-border); background: var(--dsh-ol-bg); min-width: 0; overflow: hidden; }
      .dsh-ol-board-locrow { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; min-width: 0; }
      .dsh-ol-board-locbtn { flex-shrink: 0; height: 21px; padding: 0 7px; border-radius: 5px; border: 1px solid var(--dsh-ol-border-strong); background: var(--dsh-ol-elevated); color: var(--dsh-ol-sec); font-family: inherit; font-size: var(--dsh-ol-fs-2xs); line-height: 1; display: inline-flex; align-items: center; gap: 4px; cursor: pointer; white-space: nowrap; transition: background 0.12s ease, border-color 0.12s ease, color 0.12s ease; }
      .dsh-ol-board-locbtn:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); }
      .dsh-ol-board-locbtn svg { width: 11px; height: 11px; flex-shrink: 0; }
      .dsh-ol-board-locbtn.current { border-color: var(--dsh-ol-b-blue-border); background: var(--dsh-ol-b-blue-tint); color: var(--dsh-ol-b-blue); font-weight: var(--dsh-ol-fw-semibold); }
      .dsh-ol-board-locbtn.live { border-color: var(--dsh-ol-b-green-border); background: var(--dsh-ol-b-green-tint); color: var(--dsh-ol-b-green); }
      .dsh-ol-board-livedot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; flex-shrink: 0; animation: dsh-ol-pulse 1.3s ease-in-out infinite; }
      .dsh-ol-board-locbtn.attention { border-color: var(--dsh-ol-b-red-border); background: var(--dsh-ol-b-red-tint); color: var(--dsh-ol-b-red); font-weight: var(--dsh-ol-fw-semibold); }
      .dsh-ol-board-locbtn.pivots { border-color: var(--dsh-ol-b-orange-border); background: var(--dsh-ol-b-orange-tint); color: var(--dsh-ol-b-orange); }
      .dsh-ol-board-locbtn.pivots.open { background: var(--dsh-ol-elevated); border-color: var(--dsh-ol-b-orange); color: var(--dsh-ol-text); }
      .dsh-ol-board-locbtn.outcome { border-color: var(--dsh-ol-b-green-border); background: var(--dsh-ol-b-green-tint); color: var(--dsh-ol-b-green); }
      .dsh-ol-board-loccnt { font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); opacity: 0.88; }
      .dsh-ol-board-stagerow { display: flex; align-items: center; gap: 4px; min-width: 0; }
      .dsh-ol-board-stagerail { flex: 1; min-width: 0; display: flex; align-items: center; gap: 4px; overflow-x: auto; scrollbar-width: none; padding: 1px 0; }
      .dsh-ol-board-stagerail::-webkit-scrollbar { display: none; }
      .dsh-ol-board-spill { flex-shrink: 0; height: 20px; max-width: 128px; padding: 0 6px; border-radius: 999px; border: 1px solid var(--dsh-ol-border); background: var(--dsh-ol-bg); color: var(--dsh-ol-sec); font-family: inherit; font-size: var(--dsh-ol-fs-2xs); line-height: 1; display: inline-flex; align-items: center; gap: 4px; cursor: pointer; white-space: nowrap; }
      .dsh-ol-board-spill:hover { background: var(--dsh-ol-hover); border-color: var(--dsh-ol-border-strong); color: var(--dsh-ol-text); }
      .dsh-ol-board-spill.active { border-color: var(--blk-border, var(--dsh-ol-b-blue-border)); background: var(--blk-tint, var(--dsh-ol-b-blue-tint)); color: var(--dsh-ol-text); font-weight: var(--dsh-ol-fw-semibold); }
      .dsh-ol-board-spill.collapsed { border-style: dashed; opacity: 0.72; }
      .dsh-ol-board-sdot { width: 5px; height: 5px; border-radius: 50%; background: var(--blk-fg, var(--dsh-ol-b-gray)); flex-shrink: 0; }
      .dsh-ol-board-spilltxt { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
      .dsh-ol-board-focustog { flex-shrink: 0; height: 20px; padding: 0 6px; border-radius: 5px; border: 1px solid var(--dsh-ol-border-strong); background: var(--dsh-ol-bg); color: var(--dsh-ol-muted); font-family: inherit; font-size: var(--dsh-ol-fs-2xs); cursor: pointer; white-space: nowrap; }
      .dsh-ol-board-focustog:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); }
      .dsh-ol-board-pdrawer { display: flex; flex-direction: column; gap: 3px; min-width: 0; margin-top: 4px; padding-top: 2px; }
      .dsh-ol-board-world { position: absolute; left: 0; top: 0; transform-origin: 0 0; will-change: transform; }
      .dsh-ol-board-world.cam-anim { transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1); }
      @keyframes dsh-ol-locate-pulse { 0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--dsh-ol-warn) 55%, transparent); } 55% { box-shadow: 0 0 0 5px color-mix(in srgb, var(--dsh-ol-warn) 0%, transparent); } 100% { box-shadow: 0 0 0 0 transparent; } }
      .dsh-ol-locate-pulse { animation: dsh-ol-locate-pulse 0.85s ease-out; border-color: var(--dsh-ol-warn) !important; }
      /* === 06. Board Semantic Zoom (Heptabase 5 progressive levels) === */
      .dsh-ol-board-vp.zoom-mid .dsh-ol-board-bidx,
      .dsh-ol-board-vp.zoom-mid .dsh-ol-board-brange,
      .dsh-ol-board-vp.zoom-mid .dsh-ol-board-bsum { display: none; }
      .dsh-ol-board-vp.zoom-mid .dsh-ol-board-bcopy { display: none; }
      .dsh-ol-board-vp.zoom-mid .dsh-ol-board-blk:hover .dsh-ol-board-bcopy { display: inline-flex; }
      .dsh-ol-board-vp.zoom-mid .dsh-ol-board-btitle { font-size: clamp(13px, calc(11px / var(--board-zoom, 0.78)), 15px); font-weight: var(--dsh-ol-fw-bold); line-height: 1.25; white-space: normal; overflow: visible; text-wrap: balance; }
      .dsh-ol-board-vp.zoom-mid .dsh-ol-board-bws { font-size: clamp(10px, calc(9px / var(--board-zoom, 0.78)), 12px); line-height: 1.28; }
      .dsh-ol-board-vp.zoom-mid .dsh-ol-board-card { padding: 7px 10px 6px 11px; border-left: 3px solid var(--card-st-color, var(--blk-fg, var(--dsh-ol-border-strong))); }
      .dsh-ol-board-vp.zoom-mid .dsh-ol-board-card.goal-card { border-left-color: var(--dsh-ol-b-teal); }
      .dsh-ol-board-vp.zoom-mid .dsh-ol-board-card.goal-card .dsh-ol-board-chead .dsh-ol-b-pill { display: inline-flex; }
      .dsh-ol-board-vp.zoom-mid .dsh-ol-board-card.selected { border-left-color: var(--dsh-ol-warn); }
      .dsh-ol-board-vp.zoom-mid .dsh-ol-board-chead .dsh-ol-b-pill,
      .dsh-ol-board-vp.zoom-mid .dsh-ol-board-tailtag,
      .dsh-ol-board-vp.zoom-mid .dsh-ol-board-suptag,
      .dsh-ol-board-vp.zoom-mid .dsh-ol-board-ccue,
      .dsh-ol-board-vp.zoom-mid .dsh-ol-board-cfoot { display: none; }
      .dsh-ol-board-vp.zoom-mid .dsh-ol-board-ctitle { font-size: clamp(13px, calc(10.5px / var(--board-zoom, 0.78)), 15px); font-weight: var(--dsh-ol-fw-semibold); line-height: 1.3; text-wrap: balance; }
      .dsh-ol-board-vp.zoom-mid .dsh-ol-board-cconc { font-size: clamp(11px, calc(9.5px / var(--board-zoom, 0.78)), 13px); line-height: 1.34; -webkit-line-clamp: 1; }
      .dsh-ol-board-vp.zoom-mid .dsh-ol-board-otitle { font-size: clamp(13.5px, calc(11.5px / var(--board-zoom, 0.78)), 16.5px); }
      .dsh-ol-board-vp.zoom-mid .dsh-ol-board-oitem { font-size: clamp(12px, calc(10.2px / var(--board-zoom, 0.78)), 14.5px); }
      .dsh-ol-board-vp.zoom-mid .dsh-ol-board-ochip,
      .dsh-ol-board-vp.zoom-mid .dsh-ol-board-omore { display: none; }

      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-blk:not(.collapsed) { padding: 4px 11px 0; }
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-blk:not(.collapsed) .dsh-ol-board-bhead { height: auto; min-height: 36px; align-items: center; }
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-blk.global:not(.collapsed) .dsh-ol-board-bhead { min-height: 22px; align-items: flex-start; }
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-bws { margin-top: 2px; font-size: clamp(11px, calc(8.5px / var(--board-zoom, 0.6)), 13px); line-height: 1.25; }
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-bgoal,
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-bidx,
      .dsh-ol-board-vp.zoom-overview .dsh-ol-b-pill,
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-brange,
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-bsum,
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-bact,
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-bstatus,
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-bopen,
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-bdrill,
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-bfold,
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-bedit,
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-bcopy { display: none; }
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-blk:hover .dsh-ol-board-bstatus,
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-blk:hover .dsh-ol-board-bopen,
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-blk:hover .dsh-ol-board-bdrill,
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-blk:hover .dsh-ol-board-bfold,
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-blk:hover .dsh-ol-board-bedit { display: inline-flex; }
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-btitle { white-space: normal; display: block; overflow: visible; text-overflow: clip; overflow-wrap: anywhere; font-size: clamp(14px, calc(10.5px / var(--board-zoom, 0.6)), 17px); font-weight: var(--dsh-ol-fw-bold); line-height: 1.22; letter-spacing: var(--dsh-ol-ls-heading); text-wrap: balance; }
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-card { padding: 6px 11px 6px 12px; justify-content: center; border-left: 4px solid var(--card-st-color, var(--blk-fg, var(--dsh-ol-border-strong))); }
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-card.goal-card:not(.selected) { border-left: 4px solid var(--dsh-ol-b-teal); background: color-mix(in srgb, var(--dsh-ol-bg) 89%, var(--dsh-ol-b-teal-tint)); }
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-card.selected { border-left-color: var(--dsh-ol-warn); }
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-chead,
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-cconc,
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-cdc-row.rejected,
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-ccue,
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-cfoot { display: none; }
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-cdc-row.chosen { font-size: clamp(11px, calc(9px / var(--board-zoom, 0.6)), 13px); line-height: 1.25; }
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-ctitle { font-size: clamp(14px, calc(10px / var(--board-zoom, 0.6)), 17px); font-weight: var(--dsh-ol-fw-semibold); line-height: 1.24; letter-spacing: var(--dsh-ol-ls-heading); text-wrap: balance; }
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-card.short-card .dsh-ol-board-ctitle { font-size: clamp(14px, calc(9.8px / var(--board-zoom, 0.6)), 16.5px); line-height: 1.2; }
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-card.compact .dsh-ol-board-ctitle,
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-card.mini-branch .dsh-ol-board-ctitle { font-size: clamp(13px, calc(9.5px / var(--board-zoom, 0.6)), 16px); line-height: 1.2; }
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-outcome { padding: 10px 13px; gap: 6px; }
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-osec.osec-deliv,
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-oturn,
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-ook,
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-ostale,
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-ocopy { display: none; }
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-outcome:hover .dsh-ol-board-ocopy { display: inline-flex; }
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-otitle { font-size: clamp(14px, calc(10.5px / var(--board-zoom, 0.6)), 17px); font-weight: var(--dsh-ol-fw-bold); }
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-osect { font-size: clamp(11px, calc(8.8px / var(--board-zoom, 0.6)), 14px); }
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-oitem { font-size: clamp(13px, calc(9.2px / var(--board-zoom, 0.6)), 15.5px); line-height: 1.3; font-weight: var(--dsh-ol-fw-medium); padding: 2px 2px; }
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-cpdiv span { display: none; }
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-fpill-prev { display: none; }
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-fpill { justify-content: center; }
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-fpill-cnt,
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-bcluster { font-size: clamp(12.5px, calc(9.8px / var(--board-zoom, 0.6)), 16px); font-weight: var(--dsh-ol-fw-semibold); }
      .dsh-ol-board-vp.zoom-overview .dsh-ol-board-elabel { font-size: clamp(11.5px, calc(9.5px / var(--board-zoom, 0.6)), 15px); max-width: 156px; }

      .dsh-ol-board-vp.zoom-macro .dsh-ol-board-blk:not(.collapsed) .dsh-ol-board-bhead { height: auto; min-height: 36px; }
      .dsh-ol-board-vp.zoom-macro .dsh-ol-board-blk.global:not(.collapsed) .dsh-ol-board-bhead { min-height: 22px; align-items: flex-start; }
      .dsh-ol-board-vp.zoom-macro .dsh-ol-board-bws { font-size: clamp(12px, calc(8px / var(--board-zoom, 0.43)), 14px); line-height: 1.25; }
      .dsh-ol-board-vp.zoom-macro .dsh-ol-board-btitle { display: block; white-space: normal; overflow: visible; text-overflow: clip; overflow-wrap: anywhere; font-size: clamp(16px, calc(9.5px / var(--board-zoom, 0.43)), 20px); font-weight: var(--dsh-ol-fw-bold); line-height: 1.2; }
      .dsh-ol-board-vp.zoom-macro .dsh-ol-board-card { padding: 5px 10px 5px 12px; }
      .dsh-ol-board-vp.zoom-macro .dsh-ol-board-ctitle { display: block; white-space: normal; overflow: visible; text-overflow: clip; overflow-wrap: anywhere; font-size: clamp(15px, calc(8.8px / var(--board-zoom, 0.43)), 19px); font-weight: var(--dsh-ol-fw-bold); line-height: 1.2; text-wrap: balance; }
      .dsh-ol-board-vp.zoom-macro .dsh-ol-board-card.short-card .dsh-ol-board-ctitle,
      .dsh-ol-board-vp.zoom-macro .dsh-ol-board-card.compact .dsh-ol-board-ctitle,
      .dsh-ol-board-vp.zoom-macro .dsh-ol-board-card.mini-branch .dsh-ol-board-ctitle { display: block; white-space: normal; overflow: visible; text-overflow: clip; overflow-wrap: anywhere; font-size: clamp(14px, calc(8.5px / var(--board-zoom, 0.43)), 18px); line-height: 1.18; }
      .dsh-ol-board-vp.zoom-macro .dsh-ol-board-bgoal,
      .dsh-ol-board-vp.zoom-macro .dsh-ol-board-cdc,
      .dsh-ol-board-vp.zoom-macro .dsh-ol-board-elabel:not(.active):not(.hover-lineage) { display: none; }
      .dsh-ol-board-vp.zoom-macro .dsh-ol-board-osec.osec-open { display: none; }
      .dsh-ol-board-vp.zoom-macro .dsh-ol-board-otitle { font-size: clamp(16px, calc(9.5px / var(--board-zoom, 0.43)), 20px); line-height: 1.2; }
      .dsh-ol-board-vp.zoom-macro .dsh-ol-board-oitem { font-size: clamp(13px, calc(8.5px / var(--board-zoom, 0.43)), 16px); line-height: 1.28; }
      .dsh-ol-board-closeup { display: none; flex: 1 1 auto; flex-direction: column; gap: 2px; margin-top: 2px; min-width: 0; min-height: 0; overflow: hidden; }
      .dsh-ol-board-creason { color: var(--dsh-ol-muted); background: var(--dsh-ol-elevated); border-radius: 4px; padding: 2px 5px; line-height: 1.3; display: -webkit-box; -webkit-line-clamp: 1; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: break-word; text-wrap: pretty; flex-shrink: 0; }
      .dsh-ol-board-copen { display: flex; align-items: baseline; gap: 4px; color: var(--dsh-ol-warn); line-height: 1.28; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex-shrink: 0; }
      .dsh-ol-board-copendot { width: 5px; height: 5px; border-radius: 50%; border: 1px solid currentColor; flex-shrink: 0; transform: translateY(-1px); }
      .dsh-ol-board-copentxt { overflow: hidden; text-overflow: ellipsis; min-width: 0; }
      .dsh-ol-board-cfiles { display: flex; align-items: center; flex-wrap: nowrap; gap: 3px; min-width: 0; overflow: hidden; flex-shrink: 0; }
      .dsh-ol-board-cfile { border: 1px solid var(--dsh-ol-border); border-radius: 4px; background: var(--dsh-ol-elevated); color: var(--dsh-ol-sec); font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); line-height: var(--dsh-ol-lh-tight); padding: 1px 4px; max-width: 96px; flex-shrink: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: inline-flex; align-items: center; gap: 3px; cursor: pointer; }
      .dsh-ol-board-cfile > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dsh-ol-board-cmore { color: var(--dsh-ol-muted); font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); line-height: var(--dsh-ol-lh-tight); flex-shrink: 0; }
      .dsh-ol-board-cfile:hover { color: var(--dsh-ol-text); border-color: var(--dsh-ol-border-strong); background: var(--dsh-ol-hover); }
      .dsh-ol-board-cfile svg { width: 9px; height: 9px; flex-shrink: 0; opacity: 0.78; }
      .dsh-ol-board-vp.zoom-closeup .dsh-ol-board-card { padding: 6px 9px 5px; gap: 2px; }
      .dsh-ol-board-vp.zoom-closeup .dsh-ol-board-chead { height: 14px; flex-shrink: 0; }
      .dsh-ol-board-vp.zoom-closeup .dsh-ol-board-ctitle { font-size: clamp(10px, calc(15px / var(--board-zoom, 1.5)), 12px); font-weight: var(--dsh-ol-fw-semibold); line-height: 1.28; text-wrap: balance; flex-shrink: 0; }
      .dsh-ol-board-vp.zoom-closeup .dsh-ol-board-cconc { font-size: clamp(8.5px, calc(13.5px / var(--board-zoom, 1.5)), 10.5px); line-height: 1.32; -webkit-line-clamp: 2; text-wrap: pretty; flex-shrink: 0; }
      .dsh-ol-board-vp.zoom-closeup .dsh-ol-board-ccue { font-size: clamp(8px, calc(12px / var(--board-zoom, 1.5)), 9.5px); line-height: 1.3; white-space: nowrap; display: block; overflow: hidden; text-overflow: ellipsis; margin-top: 1px; flex-shrink: 0; }
      .dsh-ol-board-vp.zoom-closeup .dsh-ol-board-closeup { display: flex; flex: 1 1 auto; min-height: 0; overflow: hidden; font-size: clamp(7.5px, calc(11.5px / var(--board-zoom, 1.5)), 9.5px); }
      .dsh-ol-board-vp.zoom-closeup .dsh-ol-board-copen + .dsh-ol-board-copen { display: none; }
      .dsh-ol-board-vp.zoom-closeup .dsh-ol-board-cfile,
      .dsh-ol-board-vp.zoom-closeup .dsh-ol-board-cmore { font-size: clamp(7px, calc(10.5px / var(--board-zoom, 1.5)), 9px); }
      .dsh-ol-board-vp.zoom-closeup .dsh-ol-board-cfoot { font-size: clamp(7.5px, calc(11px / var(--board-zoom, 1.5)), 9.5px); padding-top: 2px; margin-top: auto; flex-shrink: 0; }
      .dsh-ol-board-vp.zoom-closeup .dsh-ol-board-card.compact .dsh-ol-board-cconc,
      .dsh-ol-board-vp.zoom-closeup .dsh-ol-board-card.mini-branch .dsh-ol-board-cconc { -webkit-line-clamp: 2; }
      .dsh-ol-board-vp.zoom-closeup .dsh-ol-board-bsum { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }

      .dsh-ol-board-svg { position: absolute; left: 0; top: 0; z-index: 2; pointer-events: none; overflow: visible; }
      .dsh-ol-board-edge { color: var(--dsh-ol-faint); transition: opacity 0.15s ease; }
      .dsh-ol-board-edge.backbone { color: var(--dsh-ol-border-strong); opacity: 0.48; }
      .dsh-ol-board-edge.semantic { opacity: 0.68; }
      .dsh-ol-board-edge.e-pivots_to, .dsh-ol-board-edge.e-revises { color: var(--dsh-ol-b-orange); }
      .dsh-ol-board-edge.e-branches_to { color: var(--dsh-ol-b-blue); }
      .dsh-ol-board-edge.e-merges_into { color: var(--dsh-ol-b-violet); }
      .dsh-ol-board-edge.e-blocks { color: var(--dsh-ol-b-red); }
      .dsh-ol-board-edge.e-raises { color: var(--dsh-ol-b-yellow); }
      .dsh-ol-board-edge.e-resolves { color: var(--dsh-ol-b-green); }
      .dsh-ol-board-edge.e-lineage { color: var(--dsh-ol-b-violet); }
      .dsh-ol-board-edge.e-ref_handoff { color: var(--dsh-ol-b-orange); }
      .dsh-ol-board-edge.e-depends_on { color: var(--dsh-ol-b-yellow); }
      .dsh-ol-board-edge.e-parallel_explore { color: var(--dsh-ol-b-gray); }
      .dsh-ol-board-eline { stroke: currentColor; stroke-width: 1.35; stroke-linecap: round; }
      .dsh-ol-board-edge.semantic .dsh-ol-board-eline { stroke-width: 1.75; }
      .dsh-ol-board-earrow { fill: currentColor; }
      .dsh-ol-board-edge.active .dsh-ol-board-eline { stroke-width: 2.35; }
      .dsh-ol-board-edge.hover-lineage { opacity: 0.92; color: var(--dsh-ol-b-blue); }
      .dsh-ol-board-edge.hover-lineage .dsh-ol-board-eline { stroke-width: 2; }
      .dsh-ol-board-edge.lineage-up { color: var(--dsh-ol-b-blue); opacity: 1; }
      .dsh-ol-board-edge.lineage-up .dsh-ol-board-eline { stroke-width: 2.35; }
      .dsh-ol-board-edge.lineage-down { color: var(--dsh-ol-b-violet); opacity: 0.96; }
      .dsh-ol-board-edge.lineage-down .dsh-ol-board-eline { stroke-width: 2.1; }
      .dsh-ol-board-edge.dim { opacity: 0.12; }
      .dsh-ol-board-elabels { position: absolute; inset: 0; z-index: 4; pointer-events: none; }
      .dsh-ol-board-elabel { position: absolute; transform: translate(-50%, -50%); max-width: 132px; padding: 1px 6px; border-radius: 999px; background: var(--dsh-ol-bg); border: 1px solid var(--dsh-ol-border-strong); color: var(--dsh-ol-sec); font-size: var(--dsh-ol-fs-xs); line-height: var(--dsh-ol-lh-snug); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; box-shadow: 0 1px 2px rgba(0,0,0,0.05); }
      .dsh-ol-board-elabel.detour { transform: translate(0, -50%); max-width: 112px; }
      .dsh-ol-board-elabel.dim { opacity: 0.16; }
      .dsh-ol-board-elabel.active { opacity: 1; font-weight: var(--dsh-ol-fw-semibold); }
      .dsh-ol-board-blocks { position: absolute; inset: 0; z-index: 1; pointer-events: none; }
      .dsh-ol-board-blk { position: absolute; pointer-events: auto; border-radius: 12px; border: 1px solid var(--blk-border, var(--dsh-ol-b-gray-border)); background: var(--blk-tint, var(--dsh-ol-b-gray-tint)); padding: 9px 12px 0; overflow: hidden; }
      .dsh-ol-board-blk.synthetic { border-style: dashed; }
      .dsh-ol-board-blk.active { box-shadow: 0 0 0 1.5px var(--blk-border, var(--dsh-ol-border-strong)); }
      .dsh-ol-board-blk.active:not(.collapsed) .dsh-ol-board-brange, .dsh-ol-board-blk.active:not(.collapsed) .dsh-ol-board-bidx { display: none; }
      .dsh-ol-board-blk.collapsed { pointer-events: auto; cursor: pointer; padding: 10px 12px; background: color-mix(in srgb, var(--dsh-ol-bg) 82%, var(--blk-tint, var(--dsh-ol-b-gray-tint))); border-style: dashed; }
      .dsh-ol-board-blk.collapsed:hover { border-style: solid; border-color: var(--blk-fg, var(--dsh-ol-muted)); background: var(--dsh-ol-bg); }
      .dsh-ol-board-bhead { pointer-events: auto; cursor: pointer; display: flex; align-items: flex-start; gap: 5px; min-height: 20px; height: auto; min-width: 0; }
      .dsh-ol-board-bhead.global { width: 100%; }
      .dsh-ol-board-bsubbar { pointer-events: auto; display: flex; flex-wrap: wrap; align-items: center; gap: 3px 5px; margin-top: 4px; min-height: 20px; min-width: 0; }
      .dsh-ol-board-bstatus { flex-shrink: 0; font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); line-height: 1.25; padding: 0 5px; border-radius: 999px; color: var(--dsh-ol-sec); background: var(--dsh-ol-bg); border: 1px solid var(--dsh-ol-border); white-space: nowrap; }
      .dsh-ol-board-bstatus.active { color: var(--blk-fg, var(--dsh-ol-b-blue)); border-color: var(--blk-border, var(--dsh-ol-b-blue-border)); }
      .dsh-ol-board-bspacer { flex: 1; min-width: 2px; }
      .dsh-ol-board-bopen, .dsh-ol-board-bdrill { pointer-events: auto; flex-shrink: 0; padding: 0; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; transition: opacity 0.12s ease, background 0.12s ease, border-color 0.12s ease, color 0.12s ease; }
      .dsh-ol-board-bopen { width: 18px; height: 18px; border: none; border-radius: 4px; background: transparent; color: var(--dsh-ol-muted); }
      .dsh-ol-board-bopen:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); }
      .dsh-ol-board-bopen svg { width: 11px; height: 11px; }
      .dsh-ol-board-bdrill { width: 20px; height: 20px; border-radius: 5px; border: 1px solid var(--dsh-ol-b-blue-border); background: var(--dsh-ol-b-blue-tint); color: var(--dsh-ol-b-blue); }
      .dsh-ol-board-bdrill:hover { background: var(--dsh-ol-bg); border-color: var(--dsh-ol-b-blue); }
      .dsh-ol-board-bdrill svg { width: 11px; height: 11px; }
      .dsh-ol-board-swdrill { flex-shrink: 0; width: 26px; height: 26px; border-radius: 7px; border: 1px solid var(--dsh-ol-hud-blue-border); background: var(--dsh-ol-hud-blue-bg); color: var(--dsh-ol-hud-blue); display: inline-flex; align-items: center; justify-content: center; cursor: pointer; padding: 0; margin-top: 2px; }
      .dsh-ol-board-swdrill:hover { background: var(--dsh-ol-hud-blue-bg-hover); }
      .dsh-ol-board-swdrill svg { width: 12px; height: 12px; }
      .dsh-ol-board-bws { font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); font-weight: var(--dsh-ol-fw-medium); color: var(--dsh-ol-sec); line-height: 1.3; white-space: normal; overflow: visible; text-overflow: clip; overflow-wrap: anywhere; min-width: 0; flex: 0 1 auto; }
      .dsh-ol-board-bidx { flex-shrink: 0; font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); color: var(--dsh-ol-muted); opacity: 0.85; }
      .dsh-ol-board-bact { flex-shrink: 0; font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); line-height: 1.25; padding: 0 4px; border-radius: 999px; color: var(--blk-fg, var(--dsh-ol-b-blue)); background: var(--dsh-ol-bg); border: 1px solid var(--blk-border, var(--dsh-ol-b-blue-border)); white-space: nowrap; }
      .dsh-ol-board-bfold { pointer-events: auto; flex-shrink: 0; width: 18px; height: 18px; padding: 0; border: none; border-radius: 4px; background: transparent; color: var(--dsh-ol-muted); display: inline-flex; align-items: center; justify-content: center; cursor: pointer; opacity: 0.7; }
      .dsh-ol-board-bfold:hover { opacity: 1; background: var(--dsh-ol-bg); color: var(--dsh-ol-text); }
      .dsh-ol-board-bedit { pointer-events: auto; flex-shrink: 0; width: 18px; height: 18px; padding: 0; border: none; border-radius: 4px; background: transparent; color: var(--dsh-ol-muted); display: inline-flex; align-items: center; justify-content: center; cursor: pointer; opacity: 0; }
      .dsh-ol-board-blk:hover .dsh-ol-board-bedit, .dsh-ol-board-blk:focus-within .dsh-ol-board-bedit { opacity: 0.68; }
      .dsh-ol-board-bedit:hover { opacity: 1; background: var(--dsh-ol-bg); color: var(--dsh-ol-text); }
      .dsh-ol-board-binput { flex: 1; min-width: 80px; font-family: inherit; font-size: var(--dsh-ol-fs-sm); font-weight: var(--dsh-ol-fw-semibold); color: var(--dsh-ol-text); background: var(--dsh-ol-bg); border: 1px solid var(--dsh-ol-b-blue); border-radius: 4px; padding: 0 5px; line-height: 1.35; outline: none; }
      .dsh-ol-board-bcmeta { font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); color: var(--dsh-ol-muted); margin-top: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .dsh-ol-board-btitle { flex: 1; min-width: 0; font-size: var(--dsh-ol-fs-sm); font-weight: var(--dsh-ol-fw-semibold); color: var(--dsh-ol-text); white-space: normal; overflow: visible; text-overflow: clip; overflow-wrap: anywhere; line-height: 1.3; }
      .dsh-ol-board-brange { flex-shrink: 0; font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); color: var(--dsh-ol-muted); }
      .dsh-ol-board-bsum { font-size: var(--dsh-ol-fs-xs); line-height: var(--dsh-ol-lh-snug); color: var(--dsh-ol-sec); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 2px; }
      .dsh-ol-b-pill { flex-shrink: 0; font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); letter-spacing: var(--dsh-ol-ls-caps); line-height: var(--dsh-ol-lh-snug); padding: 1px 5px; border-radius: 4px; border: 1px solid var(--blk-border, var(--dsh-ol-b-gray-border)); color: var(--blk-fg, var(--dsh-ol-b-gray)); background: var(--dsh-ol-bg); white-space: nowrap; }
      .dsh-ol-c-ink { --blk-fg: var(--dsh-ol-b-ink); --blk-tint: var(--dsh-ol-b-ink-tint); --blk-border: var(--dsh-ol-b-ink-border); }
      .dsh-ol-c-gray { --blk-fg: var(--dsh-ol-b-gray); --blk-tint: var(--dsh-ol-b-gray-tint); --blk-border: var(--dsh-ol-b-gray-border); }
      .dsh-ol-c-blue { --blk-fg: var(--dsh-ol-b-blue); --blk-tint: var(--dsh-ol-b-blue-tint); --blk-border: var(--dsh-ol-b-blue-border); }
      .dsh-ol-c-green { --blk-fg: var(--dsh-ol-b-green); --blk-tint: var(--dsh-ol-b-green-tint); --blk-border: var(--dsh-ol-b-green-border); }
      .dsh-ol-c-orange { --blk-fg: var(--dsh-ol-b-orange); --blk-tint: var(--dsh-ol-b-orange-tint); --blk-border: var(--dsh-ol-b-orange-border); }
      .dsh-ol-c-red { --blk-fg: var(--dsh-ol-b-red); --blk-tint: var(--dsh-ol-b-red-tint); --blk-border: var(--dsh-ol-b-red-border); }
      .dsh-ol-c-violet { --blk-fg: var(--dsh-ol-b-violet); --blk-tint: var(--dsh-ol-b-violet-tint); --blk-border: var(--dsh-ol-b-violet-border); }
      .dsh-ol-c-yellow { --blk-fg: var(--dsh-ol-b-yellow); --blk-tint: var(--dsh-ol-b-yellow-tint); --blk-border: var(--dsh-ol-b-yellow-border); }
      .dsh-ol-c-teal { --blk-fg: var(--dsh-ol-b-teal); --blk-tint: var(--dsh-ol-b-teal-tint); --blk-border: var(--dsh-ol-b-teal-border); }
      .dsh-ol-b-pill.dsh-ol-c-teal { background: var(--dsh-ol-b-teal-tint); border-color: var(--dsh-ol-b-teal-border); color: var(--dsh-ol-b-teal); font-weight: var(--dsh-ol-fw-semibold); }
      .dsh-ol-board-bgoal { pointer-events: auto; margin-top: 5px; width: 100%; border: 1px solid var(--dsh-ol-b-teal-border); border-left: 2.5px solid var(--dsh-ol-b-teal); border-radius: 6px; background: var(--dsh-ol-b-teal-tint); color: var(--dsh-ol-b-teal); padding: 3px 7px; display: flex; align-items: baseline; gap: 4px; font-family: inherit; font-size: var(--dsh-ol-fs-2xs); line-height: 1.35; text-align: left; cursor: pointer; }
      .dsh-ol-board-bgoal:hover { background: color-mix(in srgb, var(--dsh-ol-bg) 60%, var(--dsh-ol-b-teal-tint)); }
      .dsh-ol-board-bgoal-txt { min-width: 0; flex: 1; color: var(--dsh-ol-conc); white-space: normal; overflow: visible; text-overflow: clip; overflow-wrap: anywhere; }
      .dsh-ol-board-cards { position: absolute; inset: 0; z-index: 3; pointer-events: none; }
      .dsh-ol-board-cards > * { pointer-events: auto; }
      .dsh-ol-board-card { position: absolute; border-radius: 8px; border: 1px solid var(--dsh-ol-border-strong); background: var(--dsh-ol-bg); padding: 8px 10px 7px; display: flex; flex-direction: column; gap: 2px; overflow: hidden; cursor: pointer; box-shadow: 0 1px 2px rgba(0,0,0,0.045); transition: opacity 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease; }
      .dsh-ol-board-card:hover { border-color: var(--blk-border, var(--dsh-ol-muted)); box-shadow: 0 3px 10px rgba(0,0,0,0.08); }
      .dsh-ol-board-card.branch { border-style: dashed; border-color: var(--dsh-ol-b-blue-border); }
      .dsh-ol-board-card.goal-card { border-color: var(--dsh-ol-b-teal-border); border-left: 3px solid var(--dsh-ol-b-teal); background: color-mix(in srgb, var(--dsh-ol-bg) 93%, var(--dsh-ol-b-teal-tint)); }
      .dsh-ol-board-card.goal-card:hover { border-color: var(--dsh-ol-b-teal); }
      .dsh-ol-board-card.tail, .dsh-ol-board-card.stale { border-color: var(--dsh-ol-warn-border); }
      .dsh-ol-board-card.tail { border-style: dashed; }
      .dsh-ol-board-card.selected { border-color: var(--dsh-ol-warn); box-shadow: 0 0 0 1.5px var(--dsh-ol-warn), 0 4px 14px rgba(0,0,0,0.10); z-index: 6; }
      .dsh-ol-board-card.neighbor { border-color: var(--blk-border, var(--dsh-ol-sec)); }
      .dsh-ol-board-card.lineage-up { border-color: var(--dsh-ol-b-blue-border); box-shadow: 0 0 0 1px var(--dsh-ol-b-blue-border), 0 2px 8px rgba(0,0,0,0.06); }
      .dsh-ol-board-card.lineage-down { border-color: var(--dsh-ol-b-violet-border); box-shadow: 0 0 0 1px var(--dsh-ol-b-violet-border), 0 2px 8px rgba(0,0,0,0.05); }
      .dsh-ol-board-card.hover-lineage { border-color: var(--dsh-ol-b-blue-border); }
      .dsh-ol-board-card.spotlit { box-shadow: 0 0 0 1.5px var(--dsh-ol-warn-border); }
      .dsh-ol-board-card.dim { opacity: 0.28; }
      .dsh-ol-board-card.spotlit.nbdim { opacity: 0.72; }
      .dsh-ol-board-chead { display: flex; align-items: center; gap: 4px; height: 16px; flex-shrink: 0; }
      .dsh-ol-board-cturn { font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); color: var(--dsh-ol-muted); flex-shrink: 0; display: inline-flex; align-items: center; }
      .dsh-ol-board-ctitle { font-size: var(--dsh-ol-fs-sm); font-weight: var(--dsh-ol-fw-semibold); line-height: var(--dsh-ol-lh-snug); color: var(--dsh-ol-text); display: block; white-space: normal; overflow: visible; text-overflow: clip; overflow-wrap: anywhere; text-wrap: balance; }
      .dsh-ol-board-cconc { font-size: var(--dsh-ol-fs-xs); line-height: var(--dsh-ol-lh-snug); color: var(--dsh-ol-sec); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: break-word; text-wrap: pretty; }
      .dsh-ol-board-cdc { display: flex; flex-direction: column; gap: 2px; margin-top: 2px; }
      .dsh-ol-board-cdc-row { display: flex; align-items: baseline; gap: 4px; font-size: var(--dsh-ol-fs-xs); line-height: 1.32; padding: 2px 5px; border-radius: 4px; overflow-wrap: anywhere; }
      .dsh-ol-board-cdc-row.chosen { color: var(--dsh-ol-text); background: var(--dsh-ol-b-green-tint); }
      .dsh-ol-board-cdc-row.rejected { color: var(--dsh-ol-b-orange); background: var(--dsh-ol-b-orange-tint); }
      .dsh-ol-board-cdc-mark { flex-shrink: 0; font-weight: var(--dsh-ol-fw-semibold); }
      .dsh-ol-board-ccue { font-size: var(--dsh-ol-fs-xs); line-height: var(--dsh-ol-lh-snug); padding: 2px 5px; border-radius: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: auto; }
      .dsh-ol-board-ccue.why { color: var(--dsh-ol-b-orange); background: var(--dsh-ol-b-orange-tint); }
      .dsh-ol-board-ccue.thinking { color: var(--dsh-ol-muted); background: var(--dsh-ol-elevated); }
      .dsh-ol-board-cfoot { display: flex; align-items: center; gap: 7px; margin-top: auto; padding-top: 2px; font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); color: var(--dsh-ol-muted); }
      .dsh-ol-board-tailtag { font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); padding: 0 4px; border-radius: 3px; color: var(--dsh-ol-warn); border: 1px solid var(--dsh-ol-warn-border); background: var(--dsh-ol-warn-soft); white-space: nowrap; }
      .dsh-ol-board-cpdiv { position: absolute; height: 0; border-top: 1px dashed var(--dsh-ol-border-strong); display: flex; align-items: center; justify-content: center; pointer-events: none; z-index: 4; }
      .dsh-ol-board-cpdiv span { font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); line-height: 1.2; padding: 0 6px; border-radius: 999px; background: var(--dsh-ol-bg); color: var(--dsh-ol-muted); border: 1px solid var(--dsh-ol-border); white-space: nowrap; }
      .dsh-ol-board-ctrls { position: absolute; right: 10px; bottom: 10px; z-index: 10; display: inline-flex; align-items: center; gap: 1px; padding: 3px; border-radius: 8px; border: 1px solid var(--dsh-ol-border-strong); background: color-mix(in srgb, var(--dsh-ol-bg) 92%, transparent); box-shadow: 0 3px 12px rgba(0,0,0,0.10); backdrop-filter: blur(8px); }
      .dsh-ol-board-cbtn { width: 24px; height: 24px; border: none; background: transparent; color: var(--dsh-ol-sec); border-radius: 5px; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
      .dsh-ol-board-cbtn:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); }
      .dsh-ol-board-cpct { min-width: 38px; height: 24px; border: none; background: transparent; color: var(--dsh-ol-sec); font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); border-radius: 5px; cursor: pointer; padding: 0 3px; }
      .dsh-ol-board-cpct:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); }
      .dsh-ol-board-csep { width: 1px; height: 14px; background: var(--dsh-ol-border); margin: 0 2px; }
      /* === 07. Board Floating HUD === */
      .dsh-ol-board-thandle { position: absolute; top: 0; left: 50%; transform: translateX(-50%); width: 44px; height: 13px; border: none; padding: 5px 0 0; background: transparent; z-index: 15; display: inline-flex; align-items: flex-start; justify-content: center; cursor: pointer; transition: opacity 0.18s ease; }
      .dsh-ol-board-thpill { width: 36px; height: 3px; border-radius: 999px; background: color-mix(in srgb, var(--dsh-ol-text) 28%, transparent); transition: background 0.14s ease, transform 0.18s ease; }
      .dsh-ol-board-thandle:hover .dsh-ol-board-thpill, .dsh-ol-board-thandle:focus-visible .dsh-ol-board-thpill { background: color-mix(in srgb, var(--dsh-ol-text) 50%, transparent); transform: scaleX(1.16); }
      .dsh-ol-board-thandle.faded { opacity: 0; pointer-events: none; }
      .dsh-ol-board-hudbar { position: absolute; top: 12px; left: 12px; right: 12px; z-index: 16; pointer-events: none; transform: translateY(calc(-100% - 20px)); opacity: 0; transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.18s ease; }
      .dsh-ol-board-hudbar.revealed { transform: translateY(0); opacity: 1; }
      .dsh-ol-board-tophud { position: relative; margin: 0 auto; width: 100%; max-width: 680px; display: flex; flex-direction: column; align-items: center; gap: 6px; pointer-events: none; }
      .dsh-ol-board-hudbar:not(.revealed) .dsh-ol-board-tophud > * { pointer-events: none; }
      .dsh-ol-board-hudbar.revealed .dsh-ol-board-tophud > * { pointer-events: auto; }
      .dsh-ol-board-cmdbar { position: relative; width: 100%; max-width: 680px; min-height: 40px; padding: 5px 7px 5px 12px; border-radius: 16px; border: 1px solid rgba(255,255,255,0.12); background: rgba(30,30,28,0.94); color: #f4f3ee; box-shadow: 0 14px 40px rgba(0,0,0,0.28), 0 2px 6px rgba(0,0,0,0.14); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; transition: border-color 0.16s ease, background 0.16s ease; }
      .dsh-ol-board-cmdbar::before { content: ''; position: absolute; left: 0; right: 0; top: -14px; height: 14px; }
      .dsh-ol-board-cmdbar.open { border-color: rgba(255,255,255,0.18); }
      .dsh-ol-board-crumb { flex: 1 1 200px; min-width: 0; display: flex; align-items: flex-start; gap: 6px; min-height: 28px; height: auto; padding: 3px 6px; margin: -2px 0 -2px -6px; border-radius: 10px; border: none; background: transparent; color: #f4f3ee; font-family: inherit; font-size: var(--dsh-ol-fs-sm); font-weight: var(--dsh-ol-fw-medium); line-height: 1.4; text-align: left; cursor: pointer; white-space: normal; overflow: visible; transition: background 0.12s ease; }
      .dsh-ol-board-crumb:hover, .dsh-ol-board-crumb.open { background: rgba(255,255,255,0.06); }
      .dsh-ol-board-ctrail { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 5px; overflow: visible; white-space: normal; overflow-wrap: anywhere; }
      .dsh-ol-board-cseg { overflow: visible; text-overflow: clip; white-space: normal; overflow-wrap: anywhere; color: rgba(244,243,238,0.92); }
      .dsh-ol-board-cseg.root { color: rgba(244,243,238,0.56); font-weight: var(--dsh-ol-fw-regular); }
      .dsh-ol-board-cseg.leaf { color: #f4f3ee; font-weight: var(--dsh-ol-fw-semibold); font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-sm); }
      .dsh-ol-board-csep2 { color: rgba(244,243,238,0.30); font-size: var(--dsh-ol-fs-2xs); flex-shrink: 0; }
      .dsh-ol-board-vdiv { width: 1px; height: 18px; background: var(--dsh-ol-hud-border); flex-shrink: 0; }
      .dsh-ol-board-chips { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; flex-shrink: 0; }
      .dsh-ol-board-hudchip { height: 26px; padding: 0 9px; border-radius: 999px; border: 1px solid var(--dsh-ol-hud-border-muted); background: var(--dsh-ol-hud-surface-subtle); color: var(--dsh-ol-hud-ink-body); font-family: inherit; font-size: var(--dsh-ol-fs-xs); font-weight: var(--dsh-ol-fw-medium); line-height: 1; display: inline-flex; align-items: center; gap: 5px; cursor: pointer; white-space: nowrap; transition: background 0.12s ease, border-color 0.12s ease, color 0.12s ease; }
      .dsh-ol-board-hudchip:hover { background: var(--dsh-ol-hud-surface-active); color: var(--dsh-ol-hud-ink); }
      .dsh-ol-board-hudchip svg { width: 11px; height: 11px; flex-shrink: 0; }
      .dsh-ol-board-hudchip.current { background: var(--dsh-ol-hud-blue-bg); border-color: var(--dsh-ol-hud-blue-border); color: var(--dsh-ol-hud-blue); }
      .dsh-ol-board-hudchip.current:hover { background: var(--dsh-ol-hud-blue-bg-hover); }
      .dsh-ol-board-hudchip.live { background: var(--dsh-ol-hud-green-bg); border-color: var(--dsh-ol-hud-green-border); color: var(--dsh-ol-hud-green); }
      .dsh-ol-board-hudchip.live:hover { background: var(--dsh-ol-hud-green-bg-hover); }
      .dsh-ol-board-hudchip.live .dsh-ol-board-livedot { background: var(--dsh-ol-hud-green-solid); box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsh-ol-hud-green-solid) 20%, transparent); }
      .dsh-ol-board-hudchip.attention { background: var(--dsh-ol-hud-red-bg); border-color: var(--dsh-ol-hud-red-border); color: var(--dsh-ol-hud-red); }
      .dsh-ol-board-hudchip.attention:hover { background: var(--dsh-ol-hud-red-bg-hover); }
      .dsh-ol-board-hudchip.pivots { background: var(--dsh-ol-hud-amber-bg); border-color: var(--dsh-ol-hud-amber-border); color: var(--dsh-ol-hud-amber); }
      .dsh-ol-board-hudchip.pivots:hover { background: var(--dsh-ol-hud-amber-bg-hover); }
      .dsh-ol-board-hudchip.pivots.open { background: color-mix(in srgb, var(--dsh-ol-hud-amber-bar) 20%, transparent); border-color: color-mix(in srgb, var(--dsh-ol-hud-amber-bar) 48%, transparent); color: var(--dsh-ol-hud-amber-strong); }
      .dsh-ol-board-hudchip.outcome { background: var(--dsh-ol-hud-green-bg); border-color: var(--dsh-ol-hud-green-border); color: var(--dsh-ol-hud-green); }
      .dsh-ol-board-hudchip.outcome:hover { background: var(--dsh-ol-hud-green-bg-hover); }
      .dsh-ol-board-hudchip.goal { background: var(--dsh-ol-hud-teal-bg); border-color: var(--dsh-ol-hud-teal-border); color: var(--dsh-ol-hud-teal); }
      .dsh-ol-board-hudchip.goal:hover { background: var(--dsh-ol-hud-teal-bg-hover); }
      .dsh-ol-board-dpill { padding: 3px 10px; border-radius: 999px; border: 1px dashed var(--dsh-ol-hud-border-strong); background: var(--dsh-ol-hud-pill-bg); color: var(--dsh-ol-hud-ink-secondary); font-size: var(--dsh-ol-fs-2xs); white-space: normal; text-align: center; max-width: 100%; backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); }
      .dsh-ol-board-swpop { width: 100%; max-width: 680px; max-height: min(520px, 58vh); display: flex; flex-direction: column; border-radius: 16px; border: 1px solid var(--dsh-ol-hud-border); background: var(--dsh-ol-hud-sheet-bg); color: var(--dsh-ol-hud-ink); box-shadow: var(--dsh-ol-hud-shadow); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); overflow: hidden; }
      .dsh-ol-board-ovhead { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 10px 12px; border-bottom: 1px solid var(--dsh-ol-hud-border-subtle); flex-shrink: 0; }
      .dsh-ol-board-ovtitle { font-size: var(--dsh-ol-fs-md); font-weight: var(--dsh-ol-fw-semibold); color: var(--dsh-ol-hud-amber); }
      .dsh-ol-board-ovstale { font-size: var(--dsh-ol-fs-xs); font-weight: var(--dsh-ol-fw-medium); color: var(--dsh-ol-hud-amber); background: var(--dsh-ol-hud-amber-bg); border: 1px solid var(--dsh-ol-hud-amber-border); border-radius: 999px; padding: 2px 8px; white-space: nowrap; }
      .dsh-ol-board-ovacts { margin-left: auto; display: inline-flex; align-items: center; gap: 4px; }
      .dsh-ol-board-ovghost { border: none; background: transparent; color: var(--dsh-ol-hud-ink-muted); font-family: inherit; font-size: var(--dsh-ol-fs-xs); font-weight: var(--dsh-ol-fw-medium); padding: 3px 7px; border-radius: 6px; cursor: pointer; white-space: nowrap; }
      .dsh-ol-board-ovghost:hover { background: var(--dsh-ol-hud-surface-hover); color: var(--dsh-ol-hud-ink); }
      .dsh-ol-board-ovclose { width: 24px; height: 24px; border: none; background: transparent; color: var(--dsh-ol-hud-ink-faint); border-radius: 7px; cursor: pointer; font-size: var(--dsh-ol-fs-lg); line-height: 1; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
      .dsh-ol-board-ovclose:hover { background: var(--dsh-ol-hud-surface-active); color: var(--dsh-ol-hud-ink); }
      .dsh-ol-board-ovnarr { padding: 10px 12px 11px; flex-shrink: 0; }
      .dsh-ol-board-ovgoal { margin: 8px 12px 2px; padding: 7px 10px; border: 1px solid var(--dsh-ol-hud-teal-border); border-left: 2.5px solid var(--dsh-ol-hud-teal-solid); border-radius: 9px; background: var(--dsh-ol-hud-teal-bg); color: var(--dsh-ol-hud-ink); font-family: inherit; display: flex; align-items: baseline; gap: 7px; text-align: left; cursor: pointer; flex-shrink: 0; }
      .dsh-ol-board-ovgoal:hover { background: var(--dsh-ol-hud-teal-bg-hover); }
      .dsh-ol-board-ovgoal-lbl { flex-shrink: 0; font-size: var(--dsh-ol-fs-2xs); font-weight: var(--dsh-ol-fw-semibold); color: var(--dsh-ol-hud-teal); letter-spacing: var(--dsh-ol-ls-label); }
      .dsh-ol-board-ovgoal-txt { flex: 1; min-width: 0; font-size: var(--dsh-ol-fs-xs); line-height: 1.45; color: var(--dsh-ol-hud-ink-strong); white-space: normal; overflow: visible; text-overflow: clip; overflow-wrap: anywhere; }
      .dsh-ol-board-ovsum { margin: 0; font-size: var(--dsh-ol-fs-sm); line-height: 1.6; color: var(--dsh-ol-hud-ink-secondary); white-space: normal; overflow: visible; text-overflow: clip; overflow-wrap: anywhere; }
      .dsh-ol-board-ovunmap { display: flex; flex-direction: column; gap: 4px; padding: 0 12px 10px; flex-shrink: 0; }
      .dsh-ol-board-ovsub { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px; padding: 8px 12px 6px; border-top: 1px solid var(--dsh-ol-hud-border-subtle); flex-shrink: 0; }
      .dsh-ol-board-ovsub.top { border-top: none; border-bottom: 1px solid var(--dsh-ol-hud-border-subtle); padding: 8px 12px; }
      .dsh-ol-board-ovlbl { font-size: var(--dsh-ol-fs-xs); font-weight: var(--dsh-ol-fw-semibold); color: var(--dsh-ol-hud-ink-muted); letter-spacing: 0.02em; }
      .dsh-ol-board-ovfilt { display: inline-flex; align-items: center; gap: 2px; padding: 2px; border-radius: 7px; background: var(--dsh-ol-hud-surface-subtle); }
      .dsh-ol-board-ovfbtn { border: none; background: transparent; color: var(--dsh-ol-hud-ink-muted); font-family: inherit; font-size: var(--dsh-ol-fs-xs); font-weight: var(--dsh-ol-fw-medium); padding: 2px 8px; border-radius: 5px; cursor: pointer; white-space: nowrap; }
      .dsh-ol-board-ovfbtn:hover { color: var(--dsh-ol-hud-ink); }
      .dsh-ol-board-ovfbtn.active { background: var(--dsh-ol-hud-surface-active); color: var(--dsh-ol-hud-ink); font-weight: var(--dsh-ol-fw-semibold); }
      .dsh-ol-board-swlist { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 4px; padding: 6px 10px 10px; overflow-y: auto; scrollbar-width: thin; scrollbar-color: var(--dsh-ol-hud-border-strong) transparent; }
      .dsh-ol-board-swrow { display: flex; align-items: flex-start; gap: 10px; padding: 8px 9px; border-radius: 10px; border: 1px solid transparent; cursor: pointer; min-width: 0; }
      .dsh-ol-board-swrow:hover { background: var(--dsh-ol-hud-surface-hover); }
      .dsh-ol-board-swrow.current { background: var(--dsh-ol-hud-surface-active); border-color: var(--dsh-ol-hud-border); }
      .dsh-ol-board-swthumb { flex-shrink: 0; width: 80px; height: 48px; border-radius: 7px; background: var(--dsh-ol-hud-surface-subtle); border: 1px solid var(--dsh-ol-hud-border-muted); overflow: hidden; margin-top: 1px; transition: border-color 0.14s ease, background 0.14s ease; }
      .dsh-ol-board-swrow:hover .dsh-ol-board-swthumb { border-color: var(--dsh-ol-hud-border-strong); background: var(--dsh-ol-hud-surface-hover); }
      .dsh-ol-board-swrow.current .dsh-ol-board-swthumb { border-color: color-mix(in srgb, var(--dsh-ol-hud-blue-solid) 55%, transparent); background: color-mix(in srgb, var(--dsh-ol-hud-blue-solid) 8%, transparent); }
      .dsh-ol-board-beat { cursor: pointer; outline: none; }
      .dsh-ol-board-beat-ring { fill: color-mix(in srgb, var(--dsh-ol-hud-ink) 12%, transparent); stroke: var(--dsh-ol-hud-ink-faint); stroke-width: 0.9; opacity: 0; transition: opacity 0.12s ease; }
      .dsh-ol-board-beat:hover .dsh-ol-board-beat-ring, .dsh-ol-board-beat:focus-visible .dsh-ol-board-beat-ring { opacity: 1; }
      .dsh-ol-board-beat.sel .dsh-ol-board-beat-ring { opacity: 1; fill: color-mix(in srgb, var(--dsh-ol-hud-blue-solid) 22%, transparent); stroke: var(--dsh-ol-hud-blue-solid); }
      .dsh-ol-board-swmeta { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
      .dsh-ol-board-swtitle { font-size: var(--dsh-ol-fs-md); font-weight: var(--dsh-ol-fw-semibold); color: var(--dsh-ol-hud-ink); white-space: normal; overflow: visible; text-overflow: clip; overflow-wrap: anywhere; line-height: 1.38; }
      .dsh-ol-board-swsub { font-size: var(--dsh-ol-fs-xs); color: var(--dsh-ol-hud-ink-faint); white-space: normal; overflow-wrap: anywhere; line-height: 1.35; }
      .dsh-ol-board-swws { font-family: var(--dsh-ol-font-mono); font-weight: var(--dsh-ol-fw-medium); color: var(--dsh-ol-hud-ink-secondary); }
      .dsh-ol-board-swsep { margin: 0 5px; color: var(--dsh-ol-hud-ink-sep); }
      .dsh-ol-board-ipivot { margin-top: 3px; width: 100%; border: 1px solid var(--dsh-ol-hud-amber-border); border-left: 2px solid var(--dsh-ol-hud-amber-bar); background: var(--dsh-ol-hud-amber-bg); color: var(--dsh-ol-hud-amber); border-radius: 7px; padding: 4px 8px; font-family: inherit; font-size: var(--dsh-ol-fs-xs); line-height: 1.45; text-align: left; cursor: pointer; white-space: normal; overflow: visible; overflow-wrap: anywhere; }
      .dsh-ol-board-ipivot:hover { background: var(--dsh-ol-hud-amber-bg-hover); border-color: color-mix(in srgb, var(--dsh-ol-hud-amber-bar) 42%, transparent); }
      .dsh-ol-board-ipivot.active { background: color-mix(in srgb, var(--dsh-ol-hud-amber-bar) 24%, transparent); border-color: color-mix(in srgb, var(--dsh-ol-hud-amber-bar) 56%, transparent); color: var(--dsh-ol-hud-amber-strong); }
      .dsh-ol-board-igoal { margin-top: 2px; width: 100%; border: 1px solid var(--dsh-ol-hud-teal-border); border-left: 2px solid var(--dsh-ol-hud-teal-solid); background: var(--dsh-ol-hud-teal-bg); color: var(--dsh-ol-hud-teal); border-radius: 7px; padding: 3px 8px; font-family: inherit; font-size: var(--dsh-ol-fs-xs); line-height: 1.4; text-align: left; cursor: pointer; white-space: normal; overflow: visible; text-overflow: clip; overflow-wrap: anywhere; }
      .dsh-ol-board-igoal:hover { background: var(--dsh-ol-hud-teal-bg-hover); }
      .dsh-ol-board-swfoot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 12px; border-top: 1px solid var(--dsh-ol-hud-border-subtle); background: var(--dsh-ol-hud-foot-bg); flex-shrink: 0; }
      .dsh-ol-board-swfbtn { border: 1px solid var(--dsh-ol-hud-border-chip); background: var(--dsh-ol-hud-surface-subtle); color: var(--dsh-ol-hud-ink-body); border-radius: 7px; height: 24px; padding: 0 10px; font-family: inherit; font-size: var(--dsh-ol-fs-xs); font-weight: var(--dsh-ol-fw-medium); cursor: pointer; white-space: nowrap; }
      .dsh-ol-board-swfbtn:hover { background: var(--dsh-ol-hud-surface-active); color: var(--dsh-ol-hud-ink); }
      .dsh-ol-board-swfh { font-size: var(--dsh-ol-fs-xs); color: var(--dsh-ol-hud-ink-faint); }
      .dsh-ol-board-lrail { --dsh-ol-rail-top: 12px; position: absolute; left: 12px; top: var(--dsh-ol-rail-top, 12px); z-index: 15; width: 104px; max-height: calc(100% - var(--dsh-ol-rail-top, 12px) - 24px); display: flex; flex-direction: column; padding: 6px; border-radius: 14px; border: 1px solid var(--dsh-ol-hud-border); background: var(--dsh-ol-hud-sheet-bg); color: var(--dsh-ol-hud-ink); box-shadow: var(--dsh-ol-hud-shadow); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); overflow: visible; transition: top 0.22s cubic-bezier(0.22, 1, 0.36, 1); }
      .dsh-ol-board-lrail.floating { max-height: calc(100% - 12px); transition: none; }
      .dsh-ol-board-lrail.compact { width: 36px; padding: 0; border-radius: 50%; }
      .dsh-ol-board-rlaunch { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; border: 0; color: #6ac2c6; background: transparent; cursor: grab; touch-action: none; }
      .dsh-ol-board-rlaunch:hover { background: var(--dsh-ol-hud-surface-active); }
      .dsh-ol-board-rlaunch:active { cursor: grabbing; }
      .dsh-ol-board-lrailhead { display: flex; align-items: center; justify-content: space-between; gap: 2px; padding: 1px 2px 5px; margin-bottom: 5px; border-bottom: 1px solid var(--dsh-ol-hud-border-subtle); flex-shrink: 0; }
      .dsh-ol-board-lrailhead.draggable { cursor: grab; touch-action: none; }
      .dsh-ol-board-lrailhead.draggable:active { cursor: grabbing; }
      .dsh-ol-board-rbar { display: flex; align-items: center; justify-content: space-between; width: 100%; min-height: 21px; padding: 2px 4px; border: 0; border-radius: 5px; background: transparent; color: var(--dsh-ol-hud-ink-muted); font: inherit; font-size: var(--dsh-ol-fs-2xs); cursor: pointer; }
      .dsh-ol-board-rbar:hover { background: var(--dsh-ol-hud-surface-active); }
      .dsh-ol-board-rbar svg { width: 11px; height: 11px; }
      .dsh-ol-board-rbar[aria-expanded="false"] svg { transform: rotate(-90deg); }
      .dsh-ol-board-lrailitem.current .dsh-ol-board-rbar { color: var(--dsh-ol-hud-ink); }
      .dsh-ol-board-lrailtitle { font-size: var(--dsh-ol-fs-2xs); font-weight: var(--dsh-ol-fw-semibold); color: var(--dsh-ol-hud-ink-muted); white-space: nowrap; }
      .dsh-ol-board-lrailacts { display: inline-flex; align-items: center; gap: 1px; flex-shrink: 0; }
      .dsh-ol-board-lrailbtn { width: 20px; height: 20px; border: none; border-radius: 6px; background: transparent; color: var(--dsh-ol-hud-ink-muted); font-size: var(--dsh-ol-fs-md); line-height: 1; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; transition: background 0.12s ease, color 0.12s ease; }
      .dsh-ol-board-lrailbtn:hover { background: var(--dsh-ol-hud-surface-active); color: var(--dsh-ol-hud-ink); }
      .dsh-ol-board-lrailbtn svg { width: 11px; height: 11px; }
      .dsh-ol-board-lraillist { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 5px; overflow-y: auto; overflow-x: hidden; scrollbar-width: none; }
      .dsh-ol-board-lraillist::-webkit-scrollbar { display: none; }
      .dsh-ol-board-lrailitem { display: flex; flex-direction: column; align-items: center; padding: 3px; border-radius: 9px; border: 1px solid transparent; cursor: pointer; flex-shrink: 0; transition: background 0.12s ease, border-color 0.12s ease; }
      .dsh-ol-board-lrailitem:hover { background: var(--dsh-ol-hud-surface-hover); }
      .dsh-ol-board-lrailitem.current { background: var(--dsh-ol-hud-blue-bg); border-color: var(--dsh-ol-hud-blue-border); }
      .dsh-ol-board-lrailitem .dsh-ol-board-swthumb { margin-top: 0; }
      .dsh-ol-board-lrailitem.current .dsh-ol-board-swthumb { border-color: color-mix(in srgb, var(--dsh-ol-hud-blue-solid) 65%, transparent); background: color-mix(in srgb, var(--dsh-ol-hud-blue-solid) 10%, transparent); }
      .dsh-ol-board-rtip { position: absolute; left: calc(100% + 8px); top: 32px; z-index: 30; max-width: 240px; width: max-content; display: flex; flex-direction: column; gap: 2px; padding: 7px 10px; border-radius: 10px; border: 1px solid var(--dsh-ol-hud-border); background: var(--dsh-ol-hud-sheet-bg); color: var(--dsh-ol-hud-ink); box-shadow: var(--dsh-ol-hud-shadow); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); pointer-events: none; }
      .dsh-ol-board-rtiptitle { font-size: var(--dsh-ol-fs-xs); font-weight: var(--dsh-ol-fw-semibold); color: var(--dsh-ol-hud-ink); line-height: 1.35; white-space: normal; overflow: visible; text-overflow: clip; overflow-wrap: anywhere; }
      .dsh-ol-board-rtipws { font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); color: var(--dsh-ol-hud-ink-secondary); line-height: 1.3; white-space: normal; overflow: visible; text-overflow: clip; overflow-wrap: anywhere; }
      .dsh-ol-board-rtipgoal { font-size: var(--dsh-ol-fs-2xs); color: var(--dsh-ol-hud-teal); line-height: 1.35; white-space: normal; overflow: visible; text-overflow: clip; overflow-wrap: anywhere; }
      .dsh-ol-board-rtipsub { font-size: var(--dsh-ol-fs-2xs); color: var(--dsh-ol-hud-ink-faint); line-height: 1.3; }
      .dsh-ol-board-dhandle { position: absolute; bottom: 0; left: 50%; transform: translateX(-50%); width: 44px; height: 13px; border: none; padding: 0 0 5px; background: transparent; z-index: 13; display: inline-flex; align-items: flex-end; justify-content: center; cursor: pointer; transition: opacity 0.18s ease; }
      .dsh-ol-board-dhpill { width: 36px; height: 3px; border-radius: 999px; background: color-mix(in srgb, var(--dsh-ol-text) 28%, transparent); transition: background 0.14s ease, transform 0.18s ease; }
      .dsh-ol-board-dhandle:hover .dsh-ol-board-dhpill, .dsh-ol-board-dhandle:focus-visible .dsh-ol-board-dhpill { background: color-mix(in srgb, var(--dsh-ol-text) 50%, transparent); transform: scaleX(1.16); }
      .dsh-ol-board-dhandle.faded { opacity: 0; pointer-events: none; }
      .dsh-ol-board-dockwrap { position: absolute; bottom: 10px; left: 50%; transform: translate(-50%, calc(100% + 20px)); opacity: 0; z-index: 14; display: flex; flex-direction: column; align-items: center; max-width: calc(100% - 14px); pointer-events: none; transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.18s ease; }
      .dsh-ol-board-dockwrap.revealed { transform: translate(-50%, 0); opacity: 1; }
      .dsh-ol-board-dockwrap:not(.revealed) > * { pointer-events: none; }
      .dsh-ol-board-dockwrap.revealed > * { pointer-events: auto; }
      @media (prefers-reduced-motion: reduce) { .dsh-ol-board-hudbar, .dsh-ol-board-thandle, .dsh-ol-board-thpill, .dsh-ol-board-lrail, .dsh-ol-board-dockwrap, .dsh-ol-board-dhandle, .dsh-ol-board-dhpill { transition: none; } }
      @container dsh-ol-shell (max-width: 600px) {
        .dsh-ol-board-vdiv { display: none; }
        .dsh-ol-board-crumb { flex: 1 0 100%; }
        .dsh-ol-board-chips { width: 100%; padding-top: 4px; border-top: 1px solid var(--dsh-ol-hud-border-subtle); }
      }
      .dsh-ol-board-dock { position: relative; display: inline-flex; align-items: center; gap: 3px; height: 34px; padding: 0 6px; border-radius: 999px; border: 1px solid var(--dsh-ol-hud-border); background: var(--dsh-ol-hud-bar-bg); color: var(--dsh-ol-hud-ink); box-shadow: var(--dsh-ol-hud-shadow); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); max-width: 100%; }
      .dsh-ol-board-dock::after { content: ''; position: absolute; left: 0; right: 0; bottom: -16px; height: 16px; }
      .dsh-ol-board-dbtn { width: 22px; height: 22px; border: none; background: transparent; color: var(--dsh-ol-hud-ink-secondary); border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; }
      .dsh-ol-board-dbtn:hover:not(:disabled) { background: var(--dsh-ol-hud-surface-active); color: var(--dsh-ol-hud-ink); }
      .dsh-ol-board-dbtn:disabled { opacity: 0.35; cursor: default; }
      .dsh-ol-board-ticks { display: inline-flex; align-items: center; height: 24px; gap: 2.5px; padding: 0 4px; cursor: pointer; touch-action: none; max-width: 160px; overflow-x: auto; overflow-y: hidden; scrollbar-width: none; }
      .dsh-ol-board-ticks::-webkit-scrollbar { display: none; }
      .dsh-ol-board-tick { width: 2.5px; height: 10px; border: none; padding: 0; border-radius: 999px; background: color-mix(in srgb, var(--dsh-ol-hud-ink) 38%, transparent); cursor: pointer; flex-shrink: 0; transition: height 0.12s ease, background 0.12s ease, width 0.12s ease; }
      .dsh-ol-board-tick.ok { background: var(--dsh-ol-hud-green-solid); }
      .dsh-ol-board-tick.attention { background: var(--dsh-ol-hud-red-solid); }
      .dsh-ol-board-tick.active { background: var(--dsh-ol-hud-blue-solid); }
      .dsh-ol-board-tick.pivot { background: var(--dsh-ol-hud-amber-bar); }
      .dsh-ol-board-tick.goal { background: var(--dsh-ol-hud-teal-solid); height: 14px; }
      .dsh-ol-board-tick.hover { height: 17px; width: 3px; }
      .dsh-ol-board-tick.sel { height: 20px; width: 3.5px; background: var(--dsh-ol-hud-ink); box-shadow: 0 0 0 1px var(--dsh-ol-hud-border-strong); }
      .dsh-ol-board-dcount { border: none; background: transparent; color: var(--dsh-ol-hud-ink-body); font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); padding: 0 4px; height: 22px; border-radius: 6px; cursor: pointer; white-space: nowrap; flex-shrink: 0; }
      .dsh-ol-board-dcount:hover { background: var(--dsh-ol-hud-surface-hover); color: var(--dsh-ol-hud-ink); }
      .dsh-ol-board-dsep { width: 1px; height: 14px; background: var(--dsh-ol-hud-border-chip); margin: 0 2px; flex-shrink: 0; }
      .dsh-ol-board-zbtn { display: inline-flex; align-items: center; gap: 3px; height: 22px; padding: 0 6px; border: none; background: transparent; color: var(--dsh-ol-hud-ink-body); font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); border-radius: 999px; cursor: pointer; white-space: nowrap; flex-shrink: 0; }
      .dsh-ol-board-zbtn:hover, .dsh-ol-board-zbtn.open { background: var(--dsh-ol-hud-surface-active); color: var(--dsh-ol-hud-ink); }
      .dsh-ol-board-scrub { position: absolute; bottom: 44px; width: 212px; display: flex; flex-direction: column; border-radius: 10px; border: 1px solid var(--dsh-ol-hud-border); background: var(--dsh-ol-hud-sheet-bg); box-shadow: var(--dsh-ol-hud-shadow); overflow: hidden; pointer-events: none; z-index: 20; }
      .dsh-ol-board-scrubbody { background: var(--dsh-ol-bg); color: var(--dsh-ol-text); padding: 8px 9px; display: flex; flex-direction: column; gap: 3px; border-left: 3px solid var(--blk-fg, var(--dsh-ol-border-strong)); }
      .dsh-ol-board-scrubhead { display: flex; align-items: center; gap: 4px; }
      .dsh-ol-board-scrubtitle { font-size: var(--dsh-ol-fs-xs); font-weight: var(--dsh-ol-fw-semibold); line-height: var(--dsh-ol-lh-snug); text-wrap: balance; color: var(--dsh-ol-text); display: block; white-space: normal; overflow: visible; overflow-wrap: anywhere; }
      .dsh-ol-board-scrubdesc { font-size: var(--dsh-ol-fs-xs); line-height: var(--dsh-ol-lh-snug); color: var(--dsh-ol-sec); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
      .dsh-ol-board-scrubfoot { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 5px 8px; font-size: var(--dsh-ol-fs-2xs); color: var(--dsh-ol-hud-ink-body); }
      .dsh-ol-board-scrubfootl { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
      .dsh-ol-board-zpop { position: absolute; right: 0; bottom: 44px; width: 192px; display: flex; flex-direction: column; gap: 6px; padding: 8px; border-radius: 12px; border: 1px solid var(--dsh-ol-hud-border); background: var(--dsh-ol-hud-sheet-bg); color: var(--dsh-ol-hud-ink); box-shadow: var(--dsh-ol-hud-shadow); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); z-index: 20; }
      .dsh-ol-board-zprow { display: flex; align-items: center; justify-content: space-between; gap: 4px; padding: 2px; border-radius: 7px; background: var(--dsh-ol-hud-surface-subtle); }
      .dsh-ol-board-zpbtn { width: 26px; height: 24px; border: none; background: transparent; color: var(--dsh-ol-hud-ink-body); border-radius: 5px; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
      .dsh-ol-board-zpbtn:hover { background: var(--dsh-ol-hud-surface-active); color: var(--dsh-ol-hud-ink); }
      .dsh-ol-board-zppct { flex: 1; height: 24px; border: none; background: transparent; color: var(--dsh-ol-hud-ink); font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-xs); cursor: pointer; border-radius: 5px; }
      .dsh-ol-board-zppresets { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3px; }
      .dsh-ol-board-zppreset { border: 1px solid var(--dsh-ol-hud-border-muted); background: transparent; color: var(--dsh-ol-hud-ink-secondary); font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); height: 22px; border-radius: 5px; cursor: pointer; }
      .dsh-ol-board-zppreset.active { background: var(--dsh-ol-hud-surface-selected); border-color: var(--dsh-ol-hud-border-strong); color: var(--dsh-ol-hud-ink); font-weight: var(--dsh-ol-fw-semibold); }
      .dsh-ol-board-zpseg { display: grid; grid-template-columns: 1fr 1fr; gap: 2px; padding: 2px; border-radius: 7px; background: var(--dsh-ol-hud-surface-subtle); }
      .dsh-ol-board-zpsegbtn { border: none; background: transparent; color: var(--dsh-ol-hud-ink-muted); font-family: inherit; font-size: var(--dsh-ol-fs-2xs); height: 22px; border-radius: 5px; cursor: pointer; }
      .dsh-ol-board-zpsegbtn.active { background: var(--dsh-ol-hud-surface-selected); color: var(--dsh-ol-hud-ink); font-weight: var(--dsh-ol-fw-semibold); }
      .dsh-ol-board-zpacts { display: flex; flex-direction: column; gap: 2px; border-top: 1px solid var(--dsh-ol-hud-border-muted); padding-top: 5px; }
      .dsh-ol-board-zpitem { border: none; background: transparent; color: var(--dsh-ol-hud-ink-body); font-family: inherit; font-size: var(--dsh-ol-fs-xs); height: 26px; padding: 0 7px; border-radius: 6px; display: flex; align-items: center; gap: 7px; cursor: pointer; text-align: left; }
      .dsh-ol-board-zpitem:hover { background: var(--dsh-ol-hud-surface-active); color: var(--dsh-ol-hud-ink); }
      .dsh-ol-board-zpitem svg { width: 12px; height: 12px; flex-shrink: 0; opacity: 0.85; }
      .dsh-ol-board-insp { flex-shrink: 0; display: flex; flex-direction: column; gap: 5px; padding: 8px 12px 9px; border-top: 1px solid var(--dsh-ol-border-strong); background: var(--dsh-ol-bg); max-height: min(260px, 34vh); overflow-y: auto; scrollbar-gutter: stable; }
      .dsh-ol-board-ihead { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
      .dsh-ol-board-ititlewrap { display: flex; align-items: flex-start; gap: 5px; min-width: 0; flex: 1; }
      .dsh-ol-board-ititle { font-size: var(--dsh-ol-fs-sm); font-weight: var(--dsh-ol-fw-semibold); color: var(--dsh-ol-text); white-space: normal; overflow: visible; text-overflow: clip; overflow-wrap: anywhere; line-height: 1.35; }
      .dsh-ol-board-iclose { width: 20px; height: 20px; border: none; background: transparent; color: var(--dsh-ol-muted); border-radius: 4px; cursor: pointer; font-size: var(--dsh-ol-fs-lg); line-height: 1; flex-shrink: 0; }
      .dsh-ol-board-iclose:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); }
      .dsh-ol-board-iline { display: flex; align-items: baseline; gap: 6px; font-size: var(--dsh-ol-fs-xs); line-height: 1.45; color: var(--dsh-ol-sec); }
      .dsh-ol-board-ikey { flex-shrink: 0; font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); letter-spacing: var(--dsh-ol-ls-label); color: var(--dsh-ol-muted); min-width: 48px; }
      .dsh-ol-board-iline.why .dsh-ol-board-ikey { color: var(--dsh-ol-b-orange); }
      .dsh-ol-board-iline.goal .dsh-ol-board-ikey { color: var(--dsh-ol-b-teal); }
      .dsh-ol-board-ival { min-width: 0; flex: 1; color: var(--dsh-ol-conc); line-height: var(--dsh-ol-lh-relaxed); overflow-wrap: break-word; text-wrap: pretty; max-width: var(--dsh-ol-measure-prose); }
      .dsh-ol-board-iacts { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; padding-top: 2px; }
      .dsh-ol-board-ibtn { height: 22px; padding: 0 8px; border: 1px solid var(--dsh-ol-border-strong); border-radius: 5px; background: var(--dsh-ol-elevated); color: var(--dsh-ol-sec); font-family: inherit; font-size: var(--dsh-ol-fs-xs); display: inline-flex; align-items: center; gap: 4px; cursor: pointer; }
      .dsh-ol-board-ibtn:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); }
      .dsh-ol-board-empty { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: 24px; text-align: center; color: var(--dsh-ol-muted); font-size: var(--dsh-ol-fs-sm); pointer-events: none; }
      .dsh-ol-board-ptools { display: inline-flex; align-items: center; gap: 4px; flex-shrink: 0; margin-left: auto; }
      .dsh-ol-board-mtoggle { display: inline-flex; align-items: center; padding: 1px; border-radius: 5px; border: 1px solid var(--dsh-ol-border-strong); background: var(--dsh-ol-elevated); gap: 1px; }
      .dsh-ol-board-mbtn { border: none; background: transparent; color: var(--dsh-ol-muted); font-family: inherit; font-size: var(--dsh-ol-fs-2xs); line-height: 1; height: 18px; padding: 0 6px; border-radius: 4px; cursor: pointer; white-space: nowrap; }
      .dsh-ol-board-mbtn:hover { color: var(--dsh-ol-text); }
      .dsh-ol-board-mbtn.active { background: var(--dsh-ol-bg); color: var(--dsh-ol-text); font-weight: var(--dsh-ol-fw-semibold); box-shadow: 0 1px 2px rgba(0,0,0,0.06); }
      .dsh-ol-board-ojump { border: 1px solid var(--dsh-ol-b-green-border); background: var(--dsh-ol-b-green-tint); color: var(--dsh-ol-b-green); font-family: inherit; font-size: var(--dsh-ol-fs-2xs); line-height: 1; height: 20px; padding: 0 6px; border-radius: 5px; cursor: pointer; white-space: nowrap; }
      .dsh-ol-board-ojump:hover { border-color: var(--dsh-ol-b-green); background: var(--dsh-ol-elevated); }
      .dsh-ol-board-bcopy { pointer-events: auto; flex-shrink: 0; width: 18px; height: 18px; padding: 0; border: none; border-radius: 4px; background: transparent; color: var(--dsh-ol-muted); display: inline-flex; align-items: center; justify-content: center; cursor: pointer; opacity: 0.55; transition: opacity 0.12s ease, background 0.12s ease, color 0.12s ease; }
      .dsh-ol-board-bcopy:hover { opacity: 1; background: var(--dsh-ol-bg); color: var(--dsh-ol-text); }
      .dsh-ol-board-brail { stroke: var(--dsh-ol-b-blue-border); stroke-width: 1.35; stroke-linecap: round; stroke-linejoin: round; }
      .dsh-ol-board-card.spine { box-shadow: inset 2px 0 0 var(--blk-border, var(--dsh-ol-border-strong)), 0 1px 2px rgba(0,0,0,0.045); }
      .dsh-ol-board-card.compact { padding: 6px 9px 5px; background: color-mix(in srgb, var(--dsh-ol-bg) 92%, var(--dsh-ol-elevated)); border-color: var(--dsh-ol-border); }
      .dsh-ol-board-card.compact .dsh-ol-board-ctitle { font-size: var(--dsh-ol-fs-xs); font-weight: var(--dsh-ol-fw-medium); }
      .dsh-ol-board-card.compact .dsh-ol-board-cconc { font-size: var(--dsh-ol-fs-2xs); -webkit-line-clamp: 1; }
      .dsh-ol-board-card.mini-branch { padding: 6px 8px 5px; border-style: dashed; border-color: var(--dsh-ol-b-blue-border); background: color-mix(in srgb, var(--dsh-ol-bg) 94%, var(--dsh-ol-b-blue-tint)); }
      .dsh-ol-board-card.mini-branch .dsh-ol-board-ctitle { font-size: var(--dsh-ol-fs-xs); }
      .dsh-ol-board-card.mini-branch .dsh-ol-board-cconc { font-size: var(--dsh-ol-fs-2xs); -webkit-line-clamp: 1; }
      .dsh-ol-board-card.superseded { background: color-mix(in srgb, var(--dsh-ol-elevated) 78%, var(--dsh-ol-bg)); border-style: dashed; border-color: var(--dsh-ol-border-strong); opacity: 0.78; }
      .dsh-ol-board-card.superseded .dsh-ol-board-ctitle { color: var(--dsh-ol-sec); text-decoration: line-through; text-decoration-color: var(--dsh-ol-faint); }
      .dsh-ol-board-suptag { font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); padding: 0 4px; border-radius: 3px; color: var(--dsh-ol-muted); border: 1px solid var(--dsh-ol-border-strong); background: var(--dsh-ol-bg); white-space: nowrap; }
      .dsh-ol-board-fpill { position: absolute; border: 1px dashed var(--dsh-ol-border-strong); border-radius: 999px; background: color-mix(in srgb, var(--dsh-ol-bg) 88%, var(--dsh-ol-elevated)); color: var(--dsh-ol-sec); font-family: inherit; font-size: var(--dsh-ol-fs-2xs); padding: 0 10px; display: inline-flex; align-items: center; gap: 6px; cursor: pointer; overflow: hidden; white-space: nowrap; }
      .dsh-ol-board-fpill:hover { background: var(--dsh-ol-bg); border-color: var(--dsh-ol-muted); color: var(--dsh-ol-text); }
      .dsh-ol-board-fpill-cnt { font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); font-weight: var(--dsh-ol-fw-semibold); color: var(--dsh-ol-text); flex-shrink: 0; }
      .dsh-ol-board-fpill-prev { color: var(--dsh-ol-muted); overflow: hidden; text-overflow: ellipsis; min-width: 0; }
      .dsh-ol-board-bcluster { position: absolute; border: 1px dashed var(--dsh-ol-b-blue-border); border-radius: 6px; background: color-mix(in srgb, var(--dsh-ol-bg) 86%, var(--dsh-ol-b-blue-tint)); color: var(--dsh-ol-b-blue); font-family: inherit; font-size: var(--dsh-ol-fs-2xs); padding: 0 8px; display: inline-flex; align-items: center; gap: 5px; cursor: pointer; overflow: hidden; white-space: nowrap; }
      .dsh-ol-board-bcluster.expanded { border-style: solid; font-size: var(--dsh-ol-fs-2xs); color: var(--dsh-ol-sec); background: var(--dsh-ol-elevated); }
      .dsh-ol-board-bcluster.warn { border-color: var(--dsh-ol-b-red-border); color: var(--dsh-ol-b-red); background: var(--dsh-ol-b-red-tint); }
      .dsh-ol-board-outcome { position: absolute; border-radius: 12px; border: 1px solid var(--dsh-ol-b-green-border); background: color-mix(in srgb, var(--dsh-ol-bg) 94%, var(--dsh-ol-b-green-tint)); padding: 10px 12px; display: flex; flex-direction: column; gap: 7px; overflow: hidden; box-shadow: 0 2px 10px rgba(0,0,0,0.05); }
      .dsh-ol-board-ohead { display: flex; align-items: center; gap: 6px; min-width: 0; }
      .dsh-ol-board-otitle { font-size: var(--dsh-ol-fs-sm); font-weight: var(--dsh-ol-fw-bold); color: var(--dsh-ol-text); white-space: normal; overflow-wrap: anywhere; }
      .dsh-ol-board-ook { font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); color: var(--dsh-ol-ok); font-weight: var(--dsh-ol-fw-semibold); }
      .dsh-ol-board-ostale { font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); color: var(--dsh-ol-warn); }
      .dsh-ol-board-ocopy { border: 1px solid var(--dsh-ol-border-strong); border-radius: 5px; background: var(--dsh-ol-bg); color: var(--dsh-ol-sec); font-family: inherit; font-size: var(--dsh-ol-fs-2xs); height: 20px; padding: 0 6px; display: inline-flex; align-items: center; gap: 4px; cursor: pointer; white-space: nowrap; }
      .dsh-ol-board-ocopy:hover { color: var(--dsh-ol-text); border-color: var(--dsh-ol-muted); }
      .dsh-ol-board-osec { display: flex; flex-direction: column; gap: 3px; }
      .dsh-ol-board-osect { font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); color: var(--dsh-ol-muted); letter-spacing: 0.02em; }
      .dsh-ol-board-oitem { border: none; background: transparent; padding: 1px 4px; border-radius: 4px; text-align: left; font-family: inherit; font-size: var(--dsh-ol-fs-xs); line-height: 1.35; color: var(--dsh-ol-conc); display: flex; align-items: baseline; gap: 5px; cursor: pointer; }
      .dsh-ol-board-oitem:hover { background: var(--dsh-ol-hover); }
      .dsh-ol-board-oitem.open { color: var(--dsh-ol-warn); }
      .dsh-ol-board-osec.osec-goal .dsh-ol-board-osect { color: var(--dsh-ol-b-teal); font-weight: var(--dsh-ol-fw-semibold); }
      .dsh-ol-board-oitem.goal { color: var(--dsh-ol-text); background: var(--dsh-ol-b-teal-tint); border-left: 2.5px solid var(--dsh-ol-b-teal); padding: 3px 6px; }
      .dsh-ol-board-oitem.goal:hover { background: color-mix(in srgb, var(--dsh-ol-bg) 60%, var(--dsh-ol-b-teal-tint)); }
      .dsh-ol-board-oturn { font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); color: var(--dsh-ol-muted); flex-shrink: 0; }
      .dsh-ol-board-otext { white-space: normal; overflow: visible; text-overflow: clip; overflow-wrap: anywhere; min-width: 0; }
      .dsh-ol-board-ochips { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; }
      .dsh-ol-board-oref { font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); padding: 1px 5px; border-radius: 4px; border: 1px solid var(--dsh-ol-b-blue-border); background: var(--dsh-ol-b-blue-tint); color: var(--dsh-ol-b-blue); }
      .dsh-ol-board-ochip { border: 1px solid var(--dsh-ol-border-strong); border-radius: 4px; background: var(--dsh-ol-bg); color: var(--dsh-ol-sec); font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); padding: 1px 5px; cursor: pointer; max-width: 140px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dsh-ol-board-otag { border: 1px solid var(--dsh-ol-border); border-radius: 4px; background: var(--dsh-ol-elevated); color: var(--dsh-ol-sec); font-size: var(--dsh-ol-fs-2xs); padding: 1px 5px; max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dsh-ol-board-ochip:hover { color: var(--dsh-ol-text); border-color: var(--dsh-ol-muted); }
      .dsh-ol-board-omore { font-family: var(--dsh-ol-font-mono); font-size: var(--dsh-ol-fs-2xs); color: var(--dsh-ol-muted); }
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
        title: "Whiteboard",
        description: "通过三层会话目录和只读白板查看任务、关键决定、文件改动与验证状态。",
        tabTitle: "Whiteboard",
        guideTitle: "Whiteboard",
        guideDescription: "查看当前会话的三层话题结构、敲定结论与待复验项",
        toggleShortcut: "打开/收起 Whiteboard",
        noActiveSession: "当前无打开会话",
        sparkClickTip: "点击展开此条",
        blockedTag: "阻塞",
        gateTag: "阻塞",
        defaultTitle: "会话认知目录",
        viewModeLabel: "视图模式",
        fold: "收起",
        unfold: "展开",
        all: "全览",
        qa: "问答",
        qaTip: "用户提问与答案（梳理知识债务）",
        qaTag: "问",
        qaAnsTag: "答",
        qaEmpty: "当前会话暂无用户提问记录",
        qaNoAnswer: "暂无整理好的回答（双击查看原文）",
        conc: "结论",
        open: "待定",
        search: "筛选目录… ( / )",
        clearFileFilter: "清除文件筛选",
        topic: "话题",
        decided: "定论",
        pending: "待决",
        staleTag: "复验",
        sub: "子会话",
        swarm: "协作",
        stale: "待复验",
        verifiedTip: "已通过命令验证",
        quote: "引用",
        concKind: "结论",
        openKind: "待定",
        prefix: "目录",
        quotedMsg: "已预填至输入框并复制锚点",
        toastQuoted: "已引用至对话上下文并复制锚点",
        copyMd: "复制 Markdown",
        copiedMd: "已复制当前视图 Markdown",
        refresh: "刷新",
        densityLabel: "显示密度",
        densityTip: "切换显示密度（概览 / 结论 / 全细节）",
        densityCycleTip: "点击循环切换密度",
        density1Hint: "拖动或点击切换",
        density2Hint: "含结论与产物摘要",
        density3Hint: "含证据与原始对话",
        densityStop1: "密度 1",
        densityStop2: "密度 2",
        densityStop3: "密度 3",
        refine: "精细化",
        refining: "整理中…",
        refineDone: "目录与白板已整理完成",
        refineDoneBoardAction: "看白板",
        refineSent: "正在整理为 3 层目录…",
        refineFail: "整理失败，已保留原目录",
        refineStagePreparing: "正在读取对话与推理线索…",
        refineStageAnalyzing: "模型正在分析话题结构…",
        refineStageStreaming: "正在生成阶段与卡片…",
        refineStageLinking: "正在梳理语义连线与转折…",
        refineStageApplying: "正在合并标记与证据…",
        refineStreamIncPrefix: "增量 ",
        refineStreamBuilt: "已整理 {topics} 个阶段",
        refineStreamTurnsSuffix: " · {done}/{total} 轮",
        refineStreamIncStart: "正在增量整理新增 {n} 轮…",
        viewTree: "目录",
        viewBoard: "白板",
        viewBoardTip: "思维链白板 (B)",
        viewTreeTip: "认知目录 (B)",
        toastMermaidCopied: "已复制 Mermaid 流程图代码",
        boardEmptyUnbound: "当前面板未绑定具体会话。",
        boardDraftHint: "启发式草图 · 点「精细化」生成语义连线与转折",
        boardDraftRefiningHint: "正在流式整理思维链与语义连线…",
        boardEmptyWait: "会话尚无轮次，发送消息并刷新后将自动生成思维链白板。",
        boardPivotsTitle: "关键转向",
        boardCollapse: "收起",
        boardExpand: "展开",
        boardZoomOut: "缩小",
        boardZoomIn: "放大",
        boardZoomReset: "重置缩放",
        boardFit: "适应画布 (F)",
        boardToHorizontal: "切换横向网格",
        boardToVertical: "切换纵向流",
        boardCopyMermaid: "复制 Mermaid",
        boardWhyLabel: "转向理由",
        boardWhyShort: "理由",
        boardThinkingLabel: "推理线索",
        boardConcLabel: "结论",
        boardReveal: "看目录原文",
        boardOpenFile: "打开文件",
        boardOpenChat: "打开子会话 ↗",
        boardTailTag: "未精排",
        boardModeSpine: "骨干",
        boardModeFull: "全部",
        boardOutcomeJump: "成果",
        boardOutcomeTitle: "本场成果总账",
        boardOutcomeDecisions: "最终定论",
        boardOutcomeDeliverables: "实质产出",
        boardOutcomeOpen: "未尽事项",
        boardCopyStage: "复制阶段交接卡",
        boardCopyOutcome: "复制总账",
        toastStageCopied: "已复制该阶段思维交接卡",
        toastOutcomeCopied: "已复制本场成果总账",
        boardSupersededTag: "已转向",
        boardStageDefault: "阶段",
        boardStageFallback: "阶段 {n}",
        boardLocateCurrent: "当前任务",
        boardLocateCurrentLive: "正在进行",
        boardLocateCurrentTip: "一键定位当前正在做的任务块",
        boardLocateAttention: "待处理",
        boardLocateAttentionTip: "定位下一个阻塞、出错或待复验卡片",
        boardLocateStageTip: "点击定位并居中该阶段块",
        boardStageActiveBadge: "进行中",
        boardStageCurrentBadge: "当前",
        boardCollapseOthers: "聚焦当前",
        boardExpandAllBlocks: "展开阶段",
        boardCollapseBlock: "收起此阶段",
        boardExpandBlock: "展开此阶段",
        boardCollapsedMeta: "{steps} 步",
        boardCollapsedDecisions: "{n} 定论",
        boardCollapsedPivots: "{n} 转向",
        boardFoldRoutine: "+{n} 执行步",
        boardSubagentsLabel: "{n} 子任务",
        boardSubagentsCollapse: "收起 {n} 子任务",
        autoRefineTip: "可见时每轮结束自动增量精排，使用模型额度",
        refineIncrementalTip: "增量整理新增轮次（⇧点击强制全量重排）",
        openConv: "打开 ↗",
        openConvFull: "打开会话 ↗",
        backToParent: "返回主会话 ↗",
        copiedConvId: "已复制子会话 ID",
        openedFile: "已在侧栏打开 {name}",
        copiedFile: "已复制文件路径",
        drawerPrompt: "提问 / 简报",
        drawerReply: "结论 / 回复",
        drawerFiles: "改动文件",
        drawerCmds: "命令证据",
        pin: "置顶",
        unpin: "取消置顶",
        pinnedTag: "置顶",
        pinnedShort: "已置顶",
        importance: "重要度",
        impNone: "无",
        imp1: "1 · 低",
        imp2: "2 · 中",
        imp3: "3 · 高",
        rulerName: "注意力刻度尺",
        moreMenu: "更多（置顶 / 重要度 / 引用 / 折叠）",
        synced: "已同步 · {n} 轮",
        syncedEmpty: "暂无可同步对话记录",
        detail1: "密度 1 · 仅展开进行中",
        detail2: "密度 2 · 中景摘要",
        detail3: "密度 3 · 近景全细节",
        unbound: "当前面板未绑定具体会话，请在单个对话右侧栏打开目录面板。",
        empty: "发送首条消息后会自动同步本会话目录；也可点「刷新」立即读取。",
        noMatch: "当前过滤条件下无匹配目录项",
        more: "··· 展开更早 {n} 轮同话题记录",
        less: "− 收起早期记录",
        footer: "{t} 话题 / {r} 轮",
        titleRowTip: "单击折展（1↔2）· 双击跳转到对话原文",
        titleRowTipDensity3: "单击折展（1↔2）· 双击切至密度 3",
        branchRowTip: "单击折叠/展开 · 双击打开子会话",
        statusTip: "{label} · 点击切换状态 · ⇧点击快捷流转",
        statusAuto: "自动",
        statusPickerTitle: "切换状态",
        foldedCountTip: "已折叠 {n} 项，点击展开",
        jumpedChat: "已跳转到对话原文位置",
        jumpFallbackCopied: "已展开原文详情并复制定位片段（⌘F 定位）",
        drawerCopied: "已展开原文并复制定位片段（对话区 ⌘F 粘贴定位）",
        drawerOpened: "已展开至密度 3",
        noOriginalText: "该条目暂无原文片段",
        failed: "操作失败，请重试",
        openCountLabel: "{n} 待定",
        openShort: "{n}待",
        cmdFailLabel: "{n} 失败",
        detailsMoreBtn: "细节 ▾",
        rawOpenBtn: "查看原始对话 ▾",
        rawCloseBtn: "收起原始对话 ▴",
        longExpandBtn: "＋ 展开全文",
        longCollapseBtn: "− 收起全文",
        compactedTag: "已压缩",
        compactedBadgeTip: "位于上次上下文压缩前",
        compactedNote: "已压缩 · 位于上次上下文压缩前，如需模型参考请点「引用」",
        branchTracker: "子任务",
        branchBlocked: "需处理",
        wakeupLabel: "新回报",
        wakeupTip: "后台分支刚异步回报，点击查看后清除",
        planLabel: "方案",
        artifactLabel: "产物",
        openBtn: "打开",
        conflictLabel: "同改此文件：",
        worktreeTip: "隔离工作区：{ws}（尚未并回主目录）",
        elapsedTip: "已运行时长",
        staleCauseTip: "因 #{turn} 修改 {file} 过期，点击跳转溯源",
        staleCausePill: "← #{turn} 改动",
        filterFilePrefix: "筛选文件：",
        filterFileBtnTip: "点击筛选所有触碰此文件的 {n} 轮",
        turnsCount: "{n}轮",
        filesCount: "{n} 文件",
        toastZipperQuoted: "已汇总引用压缩点前锚点（未自动发送）",
        toastZipperEmpty: "压缩点前暂无可引用的置顶项或结论",
        statusGroupActive: "执行中",
        statusGroupAttention: "待我处理",
        statusGroupDone: "已了结",
        zipperInfo: "压缩点 #{index} · 前 {turns} 轮已折叠",
        zipperAria: "上下文压缩点 #{index}，前 {turns} 轮已折叠",
        zipperHoverTitle: "上下文压缩点 #{index} · 前 {turns} 轮已折叠进摘要",
        zipperHoverHint: "点击可汇总引用置顶锚点",
        zipperQuotePins: "引用压缩点前 {n} 条置顶锚点",
        zipperQuoteConc: "引用压缩点前最近结论",
        ctxTokensOnly: "上下文已累计 {used} 词元",
        ctxUnknownCap: "窗口上限未知 · 首次压缩后启用估算",
        ctxAdaptiveSuffix: "，压缩阈值估算",
        ctxUsedExact: "上下文窗口已用 {pct}%（{used}{cap}）",
        ctxHintNormal: "正常范围",
        ctxHintWarm: "85%+ 接近自动压缩，可先置顶关键结论",
        ctxHintHigh: "90%+ 即将触发上下文压缩",
        pickThreadTitle: "选择当前 {host} 会话",
        pickThreadHint: "点击下方会话绑定到本右侧面板（严格单会话隔离，绝不串台）",
        pickThreadEmpty: "暂无最近 {host} 会话，发送消息后点刷新。",
        switchThreadTip: "切换绑定的 {host} 会话",
        loadingThreads: "正在读取会话列表…",
        updateAvailable: "有新版本 v{v}",
        updateTip: "当前 v{cur} → 最新 v{next}",
        updateCopyPrompt: "升级指令",
        updateNotes: "详情 ↗",
        updateDismiss: "忽略此版本",
        updatePromptCopied: "已复制升级指令，粘贴给对话即可升级",
        updateOpened: "已打开更新发布页",
        updateBtnTip: "检查更新（当前 v{v}）",
        updateBtnNewTip: "有新版本 v{v} · 点击查看",
        updateBtnDismissedTip: "有新版本 v{v}（已忽略横幅）· 点击查看",
        updateCheckBtn: "检查更新",
        updateRecheckBtn: "重新检查",
        updateChecking: "正在检查…",
        updateUpToDate: "已是最新 v{v}",
        updateCheckFailed: "检查失败，请稍后重试",
        updateCheckDisabled: "已禁用自动检查",
        updateNotesLabel: "发布说明",
        updateInsertPrompt: "填入升级指令",
        updatePromptInserted: "已填入输入框并复制升级指令",
        updateVersionDiff: "当前 v{cur} → 最新 v{next}",
        updateHighlightsTitle: "更新要点",
        viewGlobal: "全局",
        viewGlobalTip: "全局思维链（当前宿主并行会话）",
        globalScopeSplit: "当前分屏",
        globalSplitUnavailable: "暂未识别到当前分屏。分屏恢复后会自动更新。",
        globalScopeWorkspace: "当前工作区",
        globalScopeAll: "全部工作区",
        globalTimeToday: "今日",
        globalTime7d: "近 7 天",
        globalFilterAll: "全部",
        globalFilterAttention: "待我介入",
        globalChoresToggle: "含事务",
        globalAutoExpandedAll: "当前工作区会话较少，已自动切至全部工作区",
        globalFocusCurrent: "聚焦当前会话",
        globalCopyMd: "复制全局思维链 Markdown",
        globalCopiedMd: "已复制全局思维链 Markdown",
        globalEmpty: "当前筛选条件下暂无并行会话",
        globalOpenSession: "跳转对话 ↗",
        globalQuoteToCurrent: "引用到当前对话",
        globalPartialSync: "部分同步",
        globalSessionsCount: "{n} 会话",
        globalSynthesizeBtn: "全局精排",
        globalSynthesizing: "精排中…",
        globalSynthesized: "已更新全局思维链",
        globalEvolutionTitle: "判断演进",
        globalSynthesisStale: "有新进展 · 可重排",
        globalDraftBadge: "点击「全局精排」提炼跨会话判断演进",
        globalRefineProgress: "全局精排 · 正在提炼跨会话判断演进与依赖…",
        globalRefineTip: "全局精排：提炼跨会话判断演进、关键转向与依赖关系",
        boardSidebarTitle: "Whiteboard",
        boardGlobalRoot: "全局白板",
        boardBackToGlobal: "返回全局",
        boardDrillSession: "进入白板",
        boardStepPrev: "上一张 (←)",
        boardStepNext: "下一张 (→)",
        boardCardCount: "{n} 张",
        boardSwitcherTip: "切换阶段或会话",
        boardZoomMenuTip: "缩放与视图选项",
        boardStatusDoneCount: "已完成 {n}",
        boardStatusAttentionCount: "待处理 {n}",
        boardStatusActiveCount: "进行中 {n}",
        boardStatusOpenCount: "待定 {n}",
        boardOverviewSessions: "会话",
        boardOverviewStages: "阶段",
        boardOverviewAllCount: "全部 {n}",
        boardOverviewPivotsOnly: "仅看转向 {n}",
        boardOverviewHideSummary: "收起总述",
        boardOverviewShowSummary: "展开总述",
        boardOverviewEvoShort: "演进",
        boardOverviewFootStats: "{groups} 个会话 · {pivots} 处判断转向",
        boardOverviewStageFootStats: "{groups} 个阶段 · {pivots} 处关键转向",
        boardRailTitle: "思维链",
        boardRailExpandTip: "展开总览",
        boardTopRevealTip: "悬停或点击唤出顶部工具条",
        boardDockRevealTip: "悬停或点击唤出底部工具条",
        boardGoalLabel: "目标",
        boardSessionGoalLabel: "本场目标",
        boardGlobalGoalLabel: "全局目标",
        boardLocateGoal: "目标",
        boardLocateGoalTip: "定位用户提出的目标卡片",
        boardOutcomeGoal: "原始目标",
        boardGoalRawLabel: "目标原文",
        boardZoomSoundOn: "缩放齿轮音 · 开",
        boardZoomSoundOff: "缩放齿轮音 · 关",
        boardZoomSoundTip: "缩放跨越档位时播放轻微齿轮声",
        renameTitleTip: "编辑标题",
        renameBlockTip: "重命名阶段",
        renameSessionTip: "重命名会话",
        renameTitlePlaceholder: "输入标题，留空恢复自动",
        toastTitleSaved: "已更新标题",
        toastTitleReset: "已恢复自动标题",
        exportBoard: "导出白板",
        exportBoardTitle: "导出白板",
        exportPng: "高清长图 PNG",
        exportSvg: "矢量图 SVG",
        exportMd: "白板文档 Markdown",
        exportMmd: "Mermaid 流程图",
        exportCopyShort: "复制",
        exportSaveShort: "保存",
        toastExportSaved: "已导出 {name}",
        toastExportPngCopied: "已复制白板 PNG 图片",
        toastExportPngCopyUnsupported: "当前宿主不支持复制图片，已改为保存文件",
        toastExportMdCopied: "已复制完整白板 Markdown",
        toastExportFailed: "导出失败",
        langBtnLabel: "中",
        langAutoTip: "界面语言：自动（当前中文）· 点击切换",
        langLockedTip: "界面语言：已锁定中文 · 点击切换",
        relJustNow: "刚刚",
        relMinAgo: "{n}分钟前",
        relHrAgo: "{n}小时前",
        relDayAgo: "{n}天前",
        gapMin: "{n} 分钟后",
        gapHr: "{n} 小时后",
        gapDay: "{n} 天后",
        mdEmpty: "> 暂无记录节点。",
        mdMermaidEmpty: "暂无思维链节点",
        mdKeySteps: "关键推进",
        mdSupersededTag: "[已转向]",
        mdFiles: "涉及文件",
        mdOpenItems: "待办 / 未决",
        mdOutcomeTitle: "会话成果总账",
        mdKeyPivots: "关键转向",
        mdFinalDecisions: "最终定论",
        mdDeliverables: "实质产出",
        mdRefs: "关联交付",
        mdModifiedFiles: "改动文件 ({n})",
        mdVerification: "验证状态",
        mdOpenSection: "未尽事项",
        workerFallback: "协作成员",
        close: "关闭"
      },
      en: {
        title: "Whiteboard",
        description: "Review tasks, decisions, file changes and verification status in a three-level outline and a read-only whiteboard.",
        tabTitle: "Whiteboard",
        guideTitle: "Whiteboard",
        guideDescription: "Inspect the 3-level topic directory, settled decisions, and stale verifications",
        toggleShortcut: "Toggle Whiteboard",
        noActiveSession: "No active session",
        sparkClickTip: "Click to expand",
        blockedTag: "Blocked",
        gateTag: "GATE",
        defaultTitle: "Session Outline",
        viewModeLabel: "View mode",
        fold: "Collapse",
        unfold: "Expand",
        all: "All",
        qa: "Q&A",
        qaTip: "User questions & answers (clear knowledge debt)",
        qaTag: "Q",
        qaAnsTag: "A",
        qaEmpty: "No user questions recorded in this session yet",
        qaNoAnswer: "No summarized answer yet (double-click for raw reply)",
        conc: "Decisions",
        open: "Open",
        search: "Filter… ( / )",
        clearFileFilter: "Clear file filter",
        topic: "TOPIC",
        decided: "DECIDED",
        pending: "OPEN",
        staleTag: "STALE",
        sub: "subagent",
        swarm: "Swarm",
        stale: "stale",
        verifiedTip: "Verified by command",
        quote: "Quote",
        concKind: "Decision",
        openKind: "Open",
        prefix: "Outline",
        quotedMsg: "Prefilled composer & copied anchor",
        toastQuoted: "Attached to model context & copied anchor",
        copyMd: "Copy Markdown",
        copiedMd: "Copied current view Markdown",
        refresh: "Refresh",
        densityLabel: "Display density",
        densityTip: "Cycle display density (Brief / Decided / Full)",
        densityCycleTip: "Click to cycle density",
        density1Hint: "Drag or click",
        density2Hint: "Conclusion & files",
        density3Hint: "Evidence & raw log",
        densityStop1: "Density 1",
        densityStop2: "Density 2",
        densityStop3: "Density 3",
        refine: "Refine",
        refining: "Refining…",
        refineDone: "Outline & board refined",
        refineDoneBoardAction: "View board",
        refineSent: "Refining into 3 levels…",
        refineFail: "Refinement failed; existing outline preserved",
        refineStagePreparing: "Preparing turns & reasoning cues…",
        refineStageAnalyzing: "Model analyzing topic structure…",
        refineStageStreaming: "Streaming stages & cards…",
        refineStageLinking: "Mapping semantic links & pivots…",
        refineStageApplying: "Applying flags & evidence…",
        refineStreamIncPrefix: "Incremental · ",
        refineStreamBuilt: "Built {topics} stages",
        refineStreamTurnsSuffix: " · {done}/{total} turns",
        refineStreamIncStart: "Incrementally refining {n} new turns…",
        viewTree: "Outline",
        viewBoard: "Board",
        viewBoardTip: "Thought-chain board (B)",
        viewTreeTip: "Outline directory (B)",
        toastMermaidCopied: "Copied Mermaid flowchart",
        boardEmptyUnbound: "No conversation bound to this pane.",
        boardDraftHint: "Draft graph · click Refine for semantic links & pivots",
        boardDraftRefiningHint: "Streaming thought-chain blocks & semantic links…",
        boardEmptyWait: "No turns yet. Send a message and refresh to see the thought-chain board.",
        boardPivotsTitle: "Pivots",
        boardCollapse: "Hide",
        boardExpand: "Show",
        boardZoomOut: "Zoom out",
        boardZoomIn: "Zoom in",
        boardZoomReset: "Reset zoom",
        boardFit: "Fit view (F)",
        boardToHorizontal: "Switch to spatial grid",
        boardToVertical: "Switch to vertical flow",
        boardCopyMermaid: "Copy Mermaid",
        boardWhyLabel: "Why",
        boardWhyShort: "Why",
        boardThinkingLabel: "Thinking cue",
        boardConcLabel: "Conclusion",
        boardReveal: "Reveal in outline",
        boardOpenFile: "Open file",
        boardOpenChat: "Open chat ↗",
        boardTailTag: "New",
        boardModeSpine: "Spine",
        boardModeFull: "All",
        boardOutcomeJump: "Outcome",
        boardOutcomeTitle: "Session Outcome",
        boardOutcomeDecisions: "Decisions",
        boardOutcomeDeliverables: "Deliverables",
        boardOutcomeOpen: "Open Items",
        boardCopyStage: "Copy stage handoff",
        boardCopyOutcome: "Copy recap",
        toastStageCopied: "Copied stage handoff card",
        toastOutcomeCopied: "Copied session outcome recap",
        boardSupersededTag: "Revised",
        boardStageDefault: "Stage",
        boardStageFallback: "Stage {n}",
        boardLocateCurrent: "Current",
        boardLocateCurrentLive: "Active",
        boardLocateCurrentTip: "Jump to current active task block (G)",
        boardLocateAttention: "Attention",
        boardLocateAttentionTip: "Cycle blocked, errored, or stale cards (!)",
        boardLocateStageTip: "Focus and center this stage section",
        boardStageActiveBadge: "Active",
        boardStageCurrentBadge: "Current",
        boardCollapseOthers: "Focus active",
        boardExpandAllBlocks: "Expand stages",
        boardCollapseBlock: "Collapse section",
        boardExpandBlock: "Expand section",
        boardCollapsedMeta: "{steps} steps",
        boardCollapsedDecisions: "{n} decided",
        boardCollapsedPivots: "{n} pivots",
        boardFoldRoutine: "+{n} routine",
        boardSubagentsLabel: "{n} subagents",
        boardSubagentsCollapse: "Hide {n} subagents",
        autoRefineTip: "Auto-refines new replies while visible. Uses model quota.",
        refineIncrementalTip: "Incrementally organize new turns (Shift+Click for full rebuild)",
        openConv: "Open ↗",
        openConvFull: "Open chat ↗",
        backToParent: "Parent chat ↗",
        copiedConvId: "Copied sub-session ID",
        openedFile: "Opened {name} in side pane",
        copiedFile: "Copied file path",
        drawerPrompt: "Prompt / Brief",
        drawerReply: "Conclusion / Reply",
        drawerFiles: "Files",
        drawerCmds: "Commands",
        pin: "Pin",
        unpin: "Unpin",
        pinnedTag: "PINNED",
        pinnedShort: "pinned",
        importance: "Importance",
        impNone: "None",
        imp1: "1 · Low",
        imp2: "2 · Medium",
        imp3: "3 · High",
        rulerName: "Attention Ruler",
        moreMenu: "More: pin / importance / quote / fold",
        synced: "Synced · {n} turns",
        syncedEmpty: "No transcript turns found yet",
        detail1: "Density 1 · Active only",
        detail2: "Density 2 · Summary",
        detail3: "Density 3 · Full detail",
        unbound: "No conversation bound to this pane. Open Whiteboard inside a specific conversation.",
        empty: "Whiteboard syncs automatically once this session has turns, or click Refresh.",
        noMatch: "No matching outline entries",
        more: "··· Show {n} earlier sibling turns",
        less: "− Hide earlier turns",
        footer: "{t} topics / {r} turns",
        titleRowTip: "Click: toggle (1↔2) · Double-click: jump to original message",
        titleRowTipDensity3: "Click: toggle (1↔2) · Double-click: density 3",
        branchRowTip: "Click: fold/unfold · Double-click: open sub-session",
        statusTip: "{label} · Click to set status · Shift+Click to cycle",
        statusAuto: "Auto",
        statusPickerTitle: "Set status",
        foldedCountTip: "{n} collapsed — click to expand",
        jumpedChat: "Jumped to original message",
        jumpFallbackCopied: "Opened turn details & copied snippet for Find",
        drawerCopied: "Opened detail & copied snippet (Cmd/Ctrl+F in chat)",
        drawerOpened: "Expanded to density 3",
        noOriginalText: "No original text snippet available",
        failed: "Action failed, retry",
        openCountLabel: "{n} open",
        openShort: "{n}",
        cmdFailLabel: "{n} failed",
        detailsMoreBtn: "Details ▾",
        rawOpenBtn: "Raw transcript ▾",
        rawCloseBtn: "Hide transcript ▴",
        longExpandBtn: "+ Show more",
        longCollapseBtn: "− Show less",
        compactedTag: "compacted",
        compactedBadgeTip: "Prior to last context compaction",
        compactedNote: "Compacted · Before last compaction; click Quote to re-reference",
        branchTracker: "Agents",
        branchBlocked: "Needs attention",
        wakeupLabel: "New reply",
        wakeupTip: "Background branch reported back; click to mark read",
        planLabel: "Plan",
        artifactLabel: "Artifact",
        openBtn: "Open",
        conflictLabel: "Concurrent edit: ",
        worktreeTip: "Isolated worktree: {ws}",
        elapsedTip: "Elapsed time",
        staleCauseTip: "Invalidated by #{turn} modifying {file}",
        staleCausePill: "← #{turn} edit",
        filterFilePrefix: "File: ",
        filterFileBtnTip: "Filter all {n} turns touching this file",
        turnsCount: "{n}t",
        filesCount: "{n} files",
        toastZipperQuoted: "Quoted pre-compaction anchors (not sent)",
        toastZipperEmpty: "No pinned anchors or conclusions before compaction",
        statusGroupActive: "Active",
        statusGroupAttention: "Needs attention",
        statusGroupDone: "Completed",
        zipperInfo: "Compaction #{index} · {turns} turns folded",
        zipperAria: "Compaction #{index}, {turns} turns folded",
        zipperHoverTitle: "Compaction #{index} · {turns} turns summarized",
        zipperHoverHint: "Click to quote pinned anchors",
        zipperQuotePins: "Quote {n} pinned anchors",
        zipperQuoteConc: "Quote latest conclusion",
        ctxTokensOnly: "Context used: {used} tokens",
        ctxUnknownCap: "Window cap unknown",
        ctxAdaptiveSuffix: ", adaptive est.",
        ctxUsedExact: "Context window {pct}% ({used}{cap})",
        ctxHintNormal: "Normal",
        ctxHintWarm: "85%+ consider pinning key decisions",
        ctxHintHigh: "90%+ compaction imminent",
        pickThreadTitle: "Bind {host} Thread",
        pickThreadHint: "Click a thread below to bind this panel (strict single-thread isolation).",
        pickThreadEmpty: "No recent {host} threads found yet.",
        switchThreadTip: "Switch bound {host} thread",
        loadingThreads: "Loading threads…",
        updateAvailable: "Update v{v}",
        updateTip: "Current v{cur} → Latest v{next}",
        updateCopyPrompt: "Upgrade",
        updateNotes: "Notes ↗",
        updateDismiss: "Dismiss",
        updatePromptCopied: "Copied upgrade prompt — paste into chat",
        updateOpened: "Opened release page",
        updateBtnTip: "Check for updates (v{v})",
        updateBtnNewTip: "Update v{v} available · Click to view",
        updateBtnDismissedTip: "Update v{v} (banner dismissed) · Click to view",
        updateCheckBtn: "Check for updates",
        updateRecheckBtn: "Recheck",
        updateChecking: "Checking…",
        updateUpToDate: "Up to date (v{v})",
        updateCheckFailed: "Update check failed, try again later",
        updateCheckDisabled: "Update checks are disabled",
        updateNotesLabel: "Release notes",
        updateInsertPrompt: "Insert upgrade prompt",
        updatePromptInserted: "Inserted upgrade prompt into composer & copied",
        updateVersionDiff: "Current v{cur} → Latest v{next}",
        updateHighlightsTitle: "Highlights",
        viewGlobal: "Global",
        viewGlobalTip: "Global thought chain (parallel sessions)",
        globalScopeSplit: "Current split",
        globalSplitUnavailable: "No split detected. The board will update when the split returns.",
        globalScopeWorkspace: "Workspace",
        globalScopeAll: "All workspaces",
        globalTimeToday: "Today",
        globalTime7d: "Last 7d",
        globalFilterAll: "All",
        globalFilterAttention: "Needs me",
        globalChoresToggle: "Chores",
        globalAutoExpandedAll: "Few workspace sessions — showing all workspaces",
        globalFocusCurrent: "Focus current",
        globalCopyMd: "Copy global thought-chain Markdown",
        globalCopiedMd: "Copied global thought-chain Markdown",
        globalEmpty: "No parallel sessions match filters",
        globalOpenSession: "Jump to chat ↗",
        globalQuoteToCurrent: "Quote to current chat",
        globalPartialSync: "Partial sync",
        globalSessionsCount: "{n} sessions",
        globalSynthesizeBtn: "Refine global",
        globalSynthesizing: "Refining…",
        globalSynthesized: "Global thought chain updated",
        globalEvolutionTitle: "Judgment evolution",
        globalSynthesisStale: "Updates available",
        globalDraftBadge: "Click Refine global to synthesize cross-session judgment",
        globalRefineProgress: "Refining global thought chain…",
        globalRefineTip: "Refine global: synthesize cross-session judgment evolution, pivots, and dependencies",
        boardSidebarTitle: "Whiteboard",
        boardGlobalRoot: "Global Board",
        boardBackToGlobal: "All sessions",
        boardDrillSession: "Inspect board",
        boardStepPrev: "Previous card (←)",
        boardStepNext: "Next card (→)",
        boardCardCount: "{n} cards",
        boardSwitcherTip: "Switch stage or session",
        boardZoomMenuTip: "Zoom & view options",
        boardStatusDoneCount: "{n} done",
        boardStatusAttentionCount: "{n} attention",
        boardStatusActiveCount: "{n} active",
        boardStatusOpenCount: "{n} open",
        boardOverviewSessions: "Sessions",
        boardOverviewStages: "Stages",
        boardOverviewAllCount: "All {n}",
        boardOverviewPivotsOnly: "Pivots {n}",
        boardOverviewHideSummary: "Hide summary",
        boardOverviewShowSummary: "Show summary",
        boardOverviewEvoShort: "Evolution",
        boardOverviewFootStats: "{groups} sessions · {pivots} pivots",
        boardOverviewStageFootStats: "{groups} stages · {pivots} pivots",
        boardRailTitle: "Chains",
        boardRailExpandTip: "Expand overview",
        boardTopRevealTip: "Hover or click to show top toolbar",
        boardDockRevealTip: "Hover or click to show toolbar",
        boardGoalLabel: "Goal",
        boardSessionGoalLabel: "Session goal",
        boardGlobalGoalLabel: "Overarching goal",
        boardLocateGoal: "Goal",
        boardLocateGoalTip: "Jump to user-stated goal card",
        boardOutcomeGoal: "Original goal",
        boardGoalRawLabel: "Original goal",
        boardZoomSoundOn: "Zoom click · On",
        boardZoomSoundOff: "Zoom click · Off",
        boardZoomSoundTip: "Play subtle gear click across semantic zoom tiers",
        renameTitleTip: "Edit title",
        renameBlockTip: "Rename section",
        renameSessionTip: "Rename session",
        renameTitlePlaceholder: "Enter title, empty to reset",
        toastTitleSaved: "Title updated",
        toastTitleReset: "Restored auto title",
        exportBoard: "Export board",
        exportBoardTitle: "Export board",
        exportPng: "High-res PNG",
        exportSvg: "Vector SVG",
        exportMd: "Board Markdown",
        exportMmd: "Mermaid diagram",
        exportCopyShort: "Copy",
        exportSaveShort: "Save",
        toastExportSaved: "Exported {name}",
        toastExportPngCopied: "Copied board PNG image",
        toastExportPngCopyUnsupported: "Image clipboard unavailable; saved file instead",
        toastExportMdCopied: "Copied full board Markdown",
        toastExportFailed: "Export failed",
        langBtnLabel: "EN",
        langAutoTip: "Language: Auto (English) · Click to switch",
        langLockedTip: "Language: English (locked) · Click to switch",
        relJustNow: "just now",
        relMinAgo: "{n}m",
        relHrAgo: "{n}h",
        relDayAgo: "{n}d",
        gapMin: "+{n}m",
        gapHr: "+{n}h",
        gapDay: "+{n}d",
        mdEmpty: "> No outline entries yet.",
        mdMermaidEmpty: "No thought-chain nodes yet",
        mdKeySteps: "Key Steps",
        mdSupersededTag: "[Revised]",
        mdFiles: "Files",
        mdOpenItems: "Open Items",
        mdOutcomeTitle: "Session Outcome",
        mdKeyPivots: "Key Pivots",
        mdFinalDecisions: "Final Decisions",
        mdDeliverables: "Deliverables",
        mdRefs: "Refs",
        mdModifiedFiles: "Modified files ({n})",
        mdVerification: "Verification",
        mdOpenSection: "Open Items",
        workerFallback: "worker",
        close: "Close"
      }
    };

    const localeDictStore = (() => {
      const dicts = {
        zh: { ...COPY_STRINGS.zh },
        en: { ...COPY_STRINGS.en }
      };
      const domains = {};
      const listeners = new Set();
      let ver = 0;
      return {
        get(lang) {
          return dicts[lang] || dicts.zh;
        },
        getDomain(lang, kind) {
          const code = lang === 'en' ? 'en' : 'zh';
          const tbl = domains[kind];
          return (tbl && tbl[code]) || null;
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
          if (remote.domains && typeof remote.domains === 'object') {
            for (const [dk, dv] of Object.entries(remote.domains)) {
              if (dv && typeof dv === 'object' && JSON.stringify(domains[dk]) !== JSON.stringify(dv)) {
                domains[dk] = dv;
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

    const LANG_STORAGE_KEY = 'outline-sidebar:lang-pref';
    const PLACEHOLDER_TITLES = new Set(['会话认知目录', '会话目录', 'Session Outline', 'Outline', 'Whiteboard']);

    function normalizeLocale(raw) {
      if (typeof raw !== 'string') return '';
      const s = raw.trim();
      if (!s) return '';
      if (/^zh/i.test(s)) return 'zh';
      if (/^en/i.test(s)) return 'en';
      return '';
    }

    function normalizeLangPref(raw) {
      if (typeof raw !== 'string') return 'auto';
      const s = raw.trim().toLowerCase();
      return s === 'zh' || s === 'en' || s === 'auto' ? s : 'auto';
    }

    function loadLangPref() {
      try {
        if (typeof localStorage !== 'undefined') {
          return normalizeLangPref(localStorage.getItem(LANG_STORAGE_KEY) || 'auto');
        }
      } catch {}
      return 'auto';
    }

    function saveLangPref(pref) {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(LANG_STORAGE_KEY, normalizeLangPref(pref));
        }
      } catch {}
    }

    function detectContentLocale(nodes, title = '') {
      const parts = [];
      const cleanTitle = String(title || '').trim();
      if (cleanTitle && !PLACEHOLDER_TITLES.has(cleanTitle)) parts.push(cleanTitle);
      const list = Array.isArray(nodes) ? nodes : [];
      let sampled = 0;
      let totalLen = parts.join(' ').length;
      for (let i = 0; i < list.length && sampled < 24 && totalLen < 3000; i += 1) {
        const n = list[i];
        if (!n || n.isTopicGroup) continue;
        sampled += 1;
        for (const field of [n.title, n.question, n.conclusion, n.userPreview]) {
          if (typeof field === 'string' && field.trim()) {
            const piece = field.trim();
            parts.push(piece);
            totalLen += piece.length;
            if (totalLen >= 3000) break;
          }
        }
      }
      if (parts.length === 0) return '';
      const cleaned = parts.join(' ').slice(0, 3000)
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/`[^`]*`/g, ' ')
        .replace(/https?:\/\/\S+/g, ' ')
        .replace(/(?:\/[A-Za-z0-9._-]+){2,}/g, ' ')
        .replace(/[A-Za-z]:\\[^\s]+/g, ' ')
        .replace(/\b[A-Za-z0-9._-]+\.(?:mjs|cjs|js|ts|tsx|jsx|json|md|py|rs|go|swift|css|html|yml|yaml|toml|sql|sh)\b/gi, ' ');
      const cjk = (cleaned.match(/[\u3400-\u9fff]/g) || []).length;
      const latin = (cleaned.match(/[A-Za-z]/g) || []).length;
      if (cjk >= 4 || (cjk >= 2 && cjk / Math.max(1, cjk + latin) >= 0.15)) return 'zh';
      if (latin >= 12 && cjk < 2) return 'en';
      return '';
    }

    function resolveUiLocale({ pref = 'auto', hostLocale = '', hostExplicit = false, contentLocale = '', systemLocale = '' } = {}) {
      const normPref = normalizeLangPref(pref);
      if (normPref === 'zh' || normPref === 'en') return normPref;
      const normHost = normalizeLocale(hostLocale);
      // Why: explicit Chinese host config wins even over English code-heavy chats;
      // an explicit English OS/host config still lets a Chinese conversation render in pure Chinese.
      if (hostExplicit && normHost === 'zh') return 'zh';
      const normContent = normalizeLocale(contentLocale);
      if (normContent) return normContent;
      if (normHost) return normHost;
      const normSys = normalizeLocale(systemLocale);
      if (normSys) return normSys;
      return 'zh';
    }

    function nextLangPref(currentPref, resolvedLang, autoFallbackLang) {
      const cur = normalizeLangPref(currentPref);
      const autoRes = normalizeLocale(autoFallbackLang) || normalizeLocale(resolvedLang) || 'zh';
      const opp = autoRes === 'zh' ? 'en' : 'zh';
      if (cur === 'auto') return opp;
      if (cur === opp) return autoRes;
      return 'auto';
    }

    function bindNumberUnit(text) {
      return String(text || '').replace(/(\d)\s+(?=[\u3400-\u9fffA-Za-z])/g, '$1\u00A0');
    }

    function formatTpl(tpl, vars) {
      return String(tpl || '').replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] !== undefined ? String(vars[k]) : m));
    }

    function buildCopy(lang) {
      const code = lang === 'en' ? 'en' : 'zh';
      const d = localeDictStore.get(code);
      return {
        ...d,
        lang: code,
        isZh: code === 'zh',
        openedFile: (name) => formatTpl(d.openedFile, { name }),
        synced: (n) => (n > 0 ? bindNumberUnit(formatTpl(d.synced, { n })) : d.syncedEmpty),
        more: (n) => bindNumberUnit(formatTpl(d.more, { n })),
        footer: (t, r) => bindNumberUnit(formatTpl(d.footer, { t, r })),
        statusTip: (label) => formatTpl(d.statusTip, { label }),
        foldedCountTip: (n) => bindNumberUnit(formatTpl(d.foldedCountTip, { n })),
        openCountLabel: (n) => bindNumberUnit(formatTpl(d.openCountLabel, { n })),
        openShort: (n) => bindNumberUnit(formatTpl(d.openShort, { n })),
        cmdFailLabel: (n) => bindNumberUnit(formatTpl(d.cmdFailLabel, { n })),
        worktreeTip: (ws) => formatTpl(d.worktreeTip, { ws }),
        staleCauseTip: (turn, file) => formatTpl(d.staleCauseTip, { turn, file }),
        staleCausePill: (turn) => formatTpl(d.staleCausePill, { turn }),
        filterFileBtnTip: (n) => bindNumberUnit(formatTpl(d.filterFileBtnTip, { n })),
        turnsCount: (n) => bindNumberUnit(formatTpl(d.turnsCount, { n })),
        filesCount: (n) => bindNumberUnit(formatTpl(d.filesCount, { n })),
        zipperInfo: (index, turns) => bindNumberUnit(formatTpl(d.zipperInfo, { index, turns })),
        zipperAria: (index, turns) => bindNumberUnit(formatTpl(d.zipperAria, { index, turns })),
        zipperHoverTitle: (index, turns) => bindNumberUnit(formatTpl(d.zipperHoverTitle, { index, turns })),
        zipperQuotePins: (n) => bindNumberUnit(formatTpl(d.zipperQuotePins, { n })),
        ctxTokensOnly: (used) => bindNumberUnit(formatTpl(d.ctxTokensOnly, { used })),
        ctxUsedExact: (pct, used, cap) => formatTpl(d.ctxUsedExact, { pct, used, cap }),
        updateAvailable: (v) => formatTpl(d.updateAvailable, { v }),
        updateTip: (cur, next) => formatTpl(d.updateTip, { cur, next }),
        updateBtnTip: (v) => formatTpl(d.updateBtnTip, { v }),
        updateBtnNewTip: (v) => formatTpl(d.updateBtnNewTip, { v }),
        updateBtnDismissedTip: (v) => formatTpl(d.updateBtnDismissedTip, { v }),
        updateUpToDate: (v) => formatTpl(d.updateUpToDate, { v }),
        updateVersionDiff: (cur, next) => formatTpl(d.updateVersionDiff, { cur, next }),
        globalSessionsCount: (n) => bindNumberUnit(formatTpl(d.globalSessionsCount, { n })),
        boardCardCount: (n) => bindNumberUnit(formatTpl(d.boardCardCount, { n })),
        boardStatusDoneCount: (n) => bindNumberUnit(formatTpl(d.boardStatusDoneCount, { n })),
        boardStatusAttentionCount: (n) => bindNumberUnit(formatTpl(d.boardStatusAttentionCount, { n })),
        boardStatusActiveCount: (n) => bindNumberUnit(formatTpl(d.boardStatusActiveCount, { n })),
        boardStatusOpenCount: (n) => bindNumberUnit(formatTpl(d.boardStatusOpenCount, { n })),
        boardOverviewAllCount: (n) => bindNumberUnit(formatTpl(d.boardOverviewAllCount, { n })),
        boardOverviewPivotsOnly: (n) => bindNumberUnit(formatTpl(d.boardOverviewPivotsOnly, { n })),
        boardOverviewFootStats: (groups, pivots) => bindNumberUnit(formatTpl(d.boardOverviewFootStats, { groups, pivots })),
        boardOverviewStageFootStats: (groups, pivots) => bindNumberUnit(formatTpl(d.boardOverviewStageFootStats, { groups, pivots })),
        boardStageFallback: (n) => formatTpl(d.boardStageFallback, { n }),
        boardCollapsedSummary: (steps, decisions, pivots) => {
          const parts = [];
          if (steps > 0) parts.push(bindNumberUnit(formatTpl(d.boardCollapsedMeta, { steps })));
          if (decisions > 0) parts.push(bindNumberUnit(formatTpl(d.boardCollapsedDecisions, { n: decisions })));
          if (pivots > 0) parts.push(bindNumberUnit(formatTpl(d.boardCollapsedPivots, { n: pivots })));
          return parts.join(' · ');
        },
        foldRoutine: (n) => bindNumberUnit(formatTpl(d.boardFoldRoutine, { n })),
        branchClusterCollapsed: (n, ok, err, run) => {
          const parts = [bindNumberUnit(formatTpl(d.boardSubagentsLabel, { n }))];
          if (run > 0) parts.push(`${run}▶`);
          if (err > 0) parts.push(`${err}!`);
          if (ok > 0) parts.push(`${ok}✓`);
          return parts.join(' · ');
        },
        branchClusterExpanded: (n) => bindNumberUnit(formatTpl(d.boardSubagentsCollapse, { n })),
        refineStreamTopics: (parsedTopics, parsedTurns, total, incremental) => {
          const prefix = incremental ? d.refineStreamIncPrefix : '';
          const main = formatTpl(d.refineStreamBuilt, { topics: parsedTopics });
          const suffix = total > 0 ? formatTpl(d.refineStreamTurnsSuffix, { done: Math.min(parsedTurns, total), total }) : '';
          return `${prefix}${main}${suffix}`;
        },
        refineStreamIncStart: (n) => formatTpl(d.refineStreamIncStart, { n }),
        toastExportSaved: (name) => formatTpl(d.toastExportSaved, { name }),
        langSwitchTip: (pref) => (normalizeLangPref(pref) === 'auto' ? d.langAutoTip : d.langLockedTip)
      };
    }

    // Inline SVG UI icons (ported 1:1 from sidecars/outline_pane/ui/status-icons.js)
    const svgIcon = (size, viewBox, children, cls) =>
      h('svg', { width: size, height: size, viewBox, fill: 'none', className: cls || undefined, 'aria-hidden': 'true' }, children);
    const CHEVRON_DOWN = () => svgIcon(10, '0 0 10 10', [
      h('path', { key: 'a', d: 'M2.2 3.6L5 6.4L7.8 3.6', stroke: 'currentColor', strokeWidth: 1.45, strokeLinecap: 'round', strokeLinejoin: 'round' })
    ]);
    const CHEVRON_RIGHT = () => svgIcon(10, '0 0 10 10', [
      h('path', { key: 'a', d: 'M3.6 2.2L6.4 5L3.6 7.8', stroke: 'currentColor', strokeWidth: 1.45, strokeLinecap: 'round', strokeLinejoin: 'round' })
    ]);
    const ICON_CHEVRON_LEFT = () => svgIcon(12, '0 0 12 12', [
      h('path', { key: 'a', d: 'M7.6 2.6L4.2 6L7.6 9.4', stroke: 'currentColor', strokeWidth: 1.45, strokeLinecap: 'round', strokeLinejoin: 'round' })
    ]);
    const ICON_CHEVRON_UP = () => svgIcon(10, '0 0 10 10', [
      h('path', { key: 'a', d: 'M2.2 6.4L5 3.6L7.8 6.4', stroke: 'currentColor', strokeWidth: 1.45, strokeLinecap: 'round', strokeLinejoin: 'round' })
    ]);
    const ICON_OVERVIEW_EXPAND = () => svgIcon(13, '0 0 16 16', [
      h('path', { key: 'a', d: 'M9.6 2.8h3.6v3.6M13.2 2.8L9.2 6.8M6.4 13.2H2.8V9.6M2.8 13.2l4-4', stroke: 'currentColor', strokeWidth: 1.45, strokeLinecap: 'round', strokeLinejoin: 'round' })
    ]);
    const ICON_REFRESH = () => svgIcon(14, '0 0 16 16', [
      h('path', { key: 'a', d: 'M13.2 8a5.2 5.2 0 1 1-1.4-3.55', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' }),
      h('path', { key: 'b', d: 'M13.4 2.7v2.4H11', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' })
    ]);
    const ICON_UPDATE = () => svgIcon(14, '0 0 16 16', [
      h('circle', { key: 'a', cx: 8, cy: 8, r: 5.6, stroke: 'currentColor', strokeWidth: 1.35 }),
      h('path', { key: 'b', d: 'M8 10.6V5.5M5.7 7.6L8 5.3l2.3 2.3', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round', strokeLinejoin: 'round' })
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
    const ICON_FIT_VIEW = () => svgIcon(13, '0 0 16 16', [
      h('path', { key: 'a', d: 'M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round', strokeLinejoin: 'round' }),
      h('rect', { key: 'b', x: 5.5, y: 5.5, width: 5, height: 5, rx: 1, stroke: 'currentColor', strokeWidth: 1.2 })
    ]);
    const ICON_ORIENT_VERTICAL = () => svgIcon(13, '0 0 16 16', [
      h('rect', { key: 'a', x: 4, y: 2, width: 8, height: 4.5, rx: 1, stroke: 'currentColor', strokeWidth: 1.3 }),
      h('rect', { key: 'b', x: 4, y: 9.5, width: 8, height: 4.5, rx: 1, stroke: 'currentColor', strokeWidth: 1.3 }),
      h('path', { key: 'c', d: 'M8 6.5v3', stroke: 'currentColor', strokeWidth: 1.3 })
    ]);
    const ICON_ORIENT_HORIZONTAL = () => svgIcon(13, '0 0 16 16', [
      h('rect', { key: 'a', x: 2, y: 4, width: 4.5, height: 8, rx: 1, stroke: 'currentColor', strokeWidth: 1.3 }),
      h('rect', { key: 'b', x: 9.5, y: 4, width: 4.5, height: 8, rx: 1, stroke: 'currentColor', strokeWidth: 1.3 }),
      h('path', { key: 'c', d: 'M6.5 8h3', stroke: 'currentColor', strokeWidth: 1.3 })
    ]);
    const ICON_MERMAID = () => svgIcon(13, '0 0 16 16', [
      h('circle', { key: 'a', cx: 3.5, cy: 4, r: 1.6, stroke: 'currentColor', strokeWidth: 1.3 }),
      h('circle', { key: 'b', cx: 12.5, cy: 4, r: 1.6, stroke: 'currentColor', strokeWidth: 1.3 }),
      h('circle', { key: 'c', cx: 8, cy: 12.2, r: 1.6, stroke: 'currentColor', strokeWidth: 1.3 }),
      h('path', { key: 'd', d: 'M3.5 5.6c0 2.8 4.5 2.4 4.5 5M12.5 5.6c0 2.8-4.5 2.4-4.5 5', stroke: 'currentColor', strokeWidth: 1.25, strokeLinecap: 'round' })
    ]);
    const ICON_COPY = () => svgIcon(11, '0 0 16 16', [
      h('rect', { key: 'a', x: 5.5, y: 5.5, width: 7.5, height: 7.5, rx: 1.4, stroke: 'currentColor', strokeWidth: 1.35 }),
      h('path', { key: 'b', d: 'M3.8 10.2H3.4A1.4 1.4 0 0 1 2 8.8V3.4A1.4 1.4 0 0 1 3.4 2h5.4a1.4 1.4 0 0 1 1.4 1.4v.4', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round' })
    ]);
    const ICON_MINUS = () => svgIcon(12, '0 0 16 16', [
      h('path', { key: 'a', d: 'M3.5 8h9', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' })
    ]);
    const ICON_PLUS = () => svgIcon(12, '0 0 16 16', [
      h('path', { key: 'a', d: 'M8 3.5v9M3.5 8h9', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' })
    ]);
    const ICON_TARGET = () => svgIcon(12, '0 0 16 16', [
      h('circle', { key: 'a', cx: 8, cy: 8, r: 4.5, stroke: 'currentColor', strokeWidth: 1.35 }),
      h('circle', { key: 'b', cx: 8, cy: 8, r: 1.3, fill: 'currentColor' }),
      h('path', { key: 'c', d: 'M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round' })
    ]);
    const ICON_EDIT = () => svgIcon(12, '0 0 16 16', [
      h('path', { key: 'a', d: 'M11.1 2.7l2.2 2.2L5.6 12.6l-3 .7.7-3 7.8-7.6z', stroke: 'currentColor', strokeWidth: 1.35, strokeLinejoin: 'round' }),
      h('path', { key: 'b', d: 'M9.7 4.1l2.2 2.2', stroke: 'currentColor', strokeWidth: 1.3 })
    ]);
    const ICON_DRILL_BOARD = () => svgIcon(12, '0 0 16 16', [
      h('rect', { key: 'a', x: 2, y: 2.5, width: 12, height: 11, rx: 2, stroke: 'currentColor', strokeWidth: 1.35 }),
      h('rect', { key: 'b', x: 4.2, y: 4.8, width: 3, height: 3.2, rx: 0.6, fill: 'currentColor' }),
      h('rect', { key: 'c', x: 8.8, y: 4.8, width: 3, height: 6.4, rx: 0.6, stroke: 'currentColor', strokeWidth: 1.2 }),
      h('rect', { key: 'd', x: 4.2, y: 9.4, width: 3, height: 1.8, rx: 0.5, fill: 'currentColor' })
    ]);
    const ICON_EXPORT = () => svgIcon(14, '0 0 16 16', [
      h('path', { key: 'a', d: 'M8 9.8V2.8M5.4 5.3L8 2.7l2.6 2.6', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' }),
      h('path', { key: 'b', d: 'M2.8 9.6v2.6a1.1 1.1 0 0 0 1.1 1.1h8.2a1.1 1.1 0 0 0 1.1-1.1V9.6', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round' })
    ]);
    const ICON_SOUND_ON = () => svgIcon(12, '0 0 16 16', [
      h('path', { key: 'a', d: 'M2.8 6.2h2.4L8.5 3.4v9.2L5.2 9.8H2.8V6.2z', stroke: 'currentColor', strokeWidth: 1.35, strokeLinejoin: 'round' }),
      h('path', { key: 'b', d: 'M10.8 5.6a3.4 3.4 0 0 1 0 4.8M12.6 3.9a5.8 5.8 0 0 1 0 8.2', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round' })
    ]);
    const ICON_SOUND_OFF = () => svgIcon(12, '0 0 16 16', [
      h('path', { key: 'a', d: 'M2.8 6.2h2.4L8.5 3.4v9.2L5.2 9.8H2.8V6.2z', stroke: 'currentColor', strokeWidth: 1.35, strokeLinejoin: 'round' }),
      h('path', { key: 'b', d: 'M10.7 6l3.4 4M14.1 6l-3.4 4', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round' })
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
      TOREVIEW: { label: 'To Review', zhLabel: '待验收', color: '#b39a3e', group: 'inactive', icon: 'review', isForMe: true },
      NEEDOK: { label: 'Needs OK', zhLabel: '等批准', color: '#bf7a45', group: 'inactive', icon: 'needok', isForMe: true },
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
    function formatTimeGap(prevMs, curMs, langOrI18n) {
      if (!prevMs || !curMs || curMs - prevMs < TIME_GAP_MS) return '';
      const d = typeof langOrI18n === 'object' && langOrI18n ? langOrI18n : buildCopy(langOrI18n);
      const mins = Math.round((curMs - prevMs) / 60000);
      if (mins < 60) return formatTpl(d.gapMin, { n: mins });
      const hrs = Math.floor(mins / 60);
      if (hrs < 24) return formatTpl(d.gapHr, { n: hrs });
      const days = Math.floor(hrs / 24);
      return formatTpl(d.gapDay, { n: days });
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

    // @mirror:start live-panel
    function createLivePanel({ visible, busy, refine, control }) {
      let session = '';
      let after = null;
      let run = null;
      let pending = null;
      let timer;
      let heartbeat;

      function stop() {
        clearTimeout(timer);
        clearInterval(heartbeat);
        if (run) control(session, run, true);
        session = '';
        after = pending = run = null;
      }

      async function start() {
        if (!visible()) return stop();
        if (!pending || run) return;
        if (busy()) {
          timer = setTimeout(start, 500);
          return;
        }
        const ticket = pending;
        pending = null;
        run = ticket;
        after = ticket.turn;
        heartbeat = setInterval(() => {
          if (visible()) control(session, ticket, false);
          else stop();
        }, 3000);
        try {
          await refine(ticket);
        } finally {
          if (run === ticket) {
            clearInterval(heartbeat);
            run = null;
            if (pending) timer = setTimeout(start, 500);
          }
        }
      }

      function observe(id, live, opts) {
        if (!id || !visible()) return stop();
        if (!live || !Number.isInteger(live.turn)) return;
        const allowExisting = Boolean(opts && opts.allowExisting);
        if (session !== id || live.turn < after) stop();
        session = id;
        if (run && live.turn > run.turn) {
          clearInterval(heartbeat);
          control(session, run, true);
          after = run.after;
          run = null;
        }
        // Only turns completed while this panel was visible may start a model call unless explicitly allowed.
        if (after === null) {
          after = allowExisting && live.complete && live.pending
            ? 0
            : Math.max(0, live.turn - (live.complete ? 0 : 1));
        } else if (allowExisting && live.complete && live.pending && !run && after > 0) {
          after = 0;
        }
        if (!live.pending && live.complete) after = live.turn;
        if (!live.complete || live.turn <= after || !live.pending) {
          clearTimeout(timer);
          pending = null;
          return;
        }
        if (pending?.turn === live.turn && pending?.after === after) return;
        clearTimeout(timer);
        pending = { turn: live.turn, after, id: Date.now().toString(36) + Math.random().toString(36).slice(2) };
        timer = setTimeout(start, 600);
      }

      function cancelPending() {
        clearTimeout(timer);
        if (pending && !run && after === 0) after = pending.turn;
        pending = null;
      }

      return { observe, stop, cancelPending, bound: (id) => id === session && after !== null };
    }
    // @mirror:end live-panel

    // @mirror:start board-auto-refine
    const GLOBAL_AUTO_REFINE_COOLDOWN_MS = 3 * 60 * 1000;
    const SINGLE_BOARD_AUTO_REFINE_MIN_TURNS = 4;
    const GLOBAL_AUTO_REFINE_STORAGE_KEY = 'outline-board-auto-refine:global-entry-at';

    function shouldAutoRefineSingleBoard({ viewMode, liveTurn, minTurns = SINGLE_BOARD_AUTO_REFINE_MIN_TURNS } = {}) {
      return Boolean(
        viewMode === 'board' &&
        liveTurn &&
        typeof liveTurn === 'object' &&
        Number.isInteger(liveTurn.turn) &&
        liveTurn.turn >= minTurns &&
        liveTurn.complete === true &&
        liveTurn.pending === true
      );
    }

    function createBoardAutoRefineController({
      storage = null,
      storageKey = GLOBAL_AUTO_REFINE_STORAGE_KEY,
      now = () => Date.now(),
      cooldownMs = GLOBAL_AUTO_REFINE_COOLDOWN_MS,
      minTurns = SINGLE_BOARD_AUTO_REFINE_MIN_TURNS
    } = {}) {
      let lastGlobalRefineAt = 0;
      const attemptedSingleTurns = new Map();

      function readStoredTimestamp() {
        if (!storage || typeof storage.getItem !== 'function') return 0;
        try {
          const raw = Number(storage.getItem(storageKey));
          return Number.isFinite(raw) && raw > 0 ? raw : 0;
        } catch {
          return 0;
        }
      }

      function writeStoredTimestamp(ts) {
        if (!storage || typeof storage.setItem !== 'function') return;
        try {
          storage.setItem(storageKey, String(ts));
        } catch {
          // Sandboxed webviews may block storage; keep in-memory timestamp.
        }
      }

      function getLastGlobalRefineAt() {
        const stored = readStoredTimestamp();
        if (stored > lastGlobalRefineAt) lastGlobalRefineAt = stored;
        return lastGlobalRefineAt;
      }

      function getGlobalCooldownRemainingMs(currentTime = now()) {
        const lastAt = getLastGlobalRefineAt();
        if (lastAt <= 0) return 0;
        const elapsed = currentTime - lastAt;
        if (elapsed < 0) return 0;
        return Math.max(0, cooldownMs - elapsed);
      }

      function recordGlobalRefine(currentTime = now()) {
        if (!Number.isFinite(currentTime) || currentTime <= 0) return;
        lastGlobalRefineAt = currentTime;
        writeStoredTimestamp(currentTime);
      }

      function consumeGlobalEntryAutoRefine({ canSynthesize = false, isSynthesizing = false, currentTime = now() } = {}) {
        if (!canSynthesize || isSynthesizing) {
          return { shouldRefine: false, reason: 'ineligible', remainingMs: 0 };
        }
        const remainingMs = getGlobalCooldownRemainingMs(currentTime);
        if (remainingMs > 0) {
          return { shouldRefine: false, reason: 'cooldown', remainingMs };
        }
        recordGlobalRefine(currentTime);
        return { shouldRefine: true, reason: 'entry', remainingMs: 0 };
      }

      function evaluateSingleBoard({
        sessionId = '',
        viewMode = 'tree',
        visible = false,
        refining = false,
        liveTurn = null
      } = {}) {
        if (!sessionId || !visible || refining) {
          return { shouldRefine: false, reason: 'inactive' };
        }
        if (liveTurn && Number.isInteger(liveTurn.turn)) {
          const prev = attemptedSingleTurns.get(sessionId) || 0;
          if (liveTurn.turn < prev) attemptedSingleTurns.delete(sessionId);
        }
        if (!shouldAutoRefineSingleBoard({ viewMode, liveTurn, minTurns })) {
          return { shouldRefine: false, reason: 'threshold' };
        }
        if ((attemptedSingleTurns.get(sessionId) || 0) >= liveTurn.turn) {
          return { shouldRefine: false, reason: 'already-attempted' };
        }
        return { shouldRefine: true, reason: 'threshold', turn: liveTurn.turn };
      }

      function markSingleBoardAttempted(sessionId, turn) {
        if (!sessionId || !Number.isInteger(turn) || turn <= 0) return;
        const prev = attemptedSingleTurns.get(sessionId) || 0;
        if (turn > prev) attemptedSingleTurns.set(sessionId, turn);
      }

      function resetSession(sessionId) {
        if (sessionId) attemptedSingleTurns.delete(sessionId);
      }

      return {
        getLastGlobalRefineAt,
        getGlobalCooldownRemainingMs,
        recordGlobalRefine,
        consumeGlobalEntryAutoRefine,
        evaluateSingleBoard,
        markSingleBoardAttempted,
        resetSession
      };
    }
    // @mirror:end board-auto-refine

    // 1:1 parity adapter mirroring lib/browser/density-model.mjs (zero external imports)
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

    function resolveFileAddress(sessionId, workspace, relOrAbs, hostId) {
      const normalized = String(relOrAbs || '').trim().replace(/\\/g, '/');
      if (!normalized || !sessionId) return '';
      const root = String(workspace || '').replace(/\\/g, '/').replace(/\/+$/, '');
      let rel = normalized;
      if (root && normalized === root) rel = '';
      else if (root && normalized.startsWith(`${root}/`)) rel = normalized.slice(root.length + 1);
      const base = `dsh-resource://file/session/${encodeURIComponent(sessionId)}/${encodeResourcePath(rel)}`;
      const host = String(hostId || '').trim();
      return host ? `${base}?host=${encodeURIComponent(host)}` : base;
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

    function readHostLangInfo(hostCtx) {
      try {
        const locSvc = readHostSvc(hostCtx, 'locale');
        const snap = locSvc && typeof locSvc.getSnapshot === 'function' ? locSvc.getSnapshot() : null;
        const active = snap && typeof snap.active === 'string' ? snap.active : '';
        if (active) return { locale: active.toLowerCase().startsWith('zh') ? 'zh' : 'en', explicit: true };
      } catch {}
      return { locale: detectSystemLang(), explicit: false };
    }

    function readHostLang(hostCtx) {
      return readHostLangInfo(hostCtx).locale;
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
        if (Number.isFinite(target.turnSeq) && sess) {
          let seqTurnEl = findChatTurnEl(target.turn, rootEl);
          if (!seqTurnEl && typeof sess.loadThrough === 'function') {
            const preFlow = typeof document.querySelector === 'function' ? document.querySelector('[data-chat-flow]') : null;
            disengageChatScrollFollow(preFlow && preFlow.parentElement);
            try {
              await sess.loadThrough(target.turnSeq);
              seqTurnEl = await waitForChatTurnEl(target.turn, rootEl, 600);
            } catch {}
          }
          if (seqTurnEl) {
            flashAndScrollChatEl(seqTurnEl);
            return { found: true, snippet: primarySnippet };
          }
        }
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

    function isKeyConclusionNode(node) {
      if (!node || node.isTopicGroup) return false;
      if (node.pinned || (Number(node.importance) || 0) > 0) return true;
      if (Array.isArray(node.decisionChoices) && node.decisionChoices.length > 0) return true;
      const sk = String(node.stepKind || '').trim().toLowerCase();
      if (sk === 'decision' || sk === 'pivot' || sk === 'finding') return true;
      if (typeof node.why === 'string' && node.why.trim()) return true;
      if (node.conclusion && node.verifiedByCommand) return true;
      return false;
    }

    function buildLocalMarkdown(payload, lens, query, i18n) {
      const nodes = Array.isArray(payload.nodes) ? payload.nodes : [];
      const q = String(query || '').trim().toLowerCase();
      let lastMainId = '';
      let maxMainTurn = 0;
      for (const x of nodes) {
        if (x && !x.isTopicGroup && x.kind !== 'subagent' && x.kind !== 'swarm') {
          lastMainId = x.id;
          const t = Number(x.turn) || 0;
          if (t > maxMainTurn) maxMainTurn = t;
        }
      }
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
        if (lens === 'conclusions') return isKeyConclusionNode(node);
        if (lens === 'open') {
          if (node.isStale) return true;
          if (node.isStatusManual) return isOpenStatus(node.status);
          const openActive = Array.isArray(node.openItems) && node.openItems.length > 0 && (
            node.id === lastMainId ||
            (Boolean(payload.refined) && !(Boolean(payload.hasUnrefinedTurns) && maxMainTurn > 0 && Number(node.turn) > 0 && Number(node.turn) < maxMainTurn))
          );
          return Boolean(isOpenStatus(node.status) || openActive);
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
        if (node.kind === 'swarm') flags.push(`[${i18n.swarm.toLowerCase()}]`);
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
          if (isQuestionNode(node) && answerText) lines.push(`${ind}  - ${i18n.qaAnsTag}: ${answerText}`);
        } else {
          if (node.question) lines.push(`${ind}  - ${i18n.qaTag}: ${node.question}`);
          if (node.conclusion && lens !== 'open') lines.push(`${ind}  - ${i18n.concKind}: ${node.conclusion}`);
          if (lens !== 'conclusions') {
            for (const item of node.openItems || []) lines.push(`${ind}  - ${i18n.openKind}: ${item}`);
          }
          if (lens === 'all' && Array.isArray(node.touchedFiles) && node.touchedFiles.length > 0) {
            lines.push(`${ind}  - ${i18n.drawerFiles}: ${node.touchedFiles.map((f) => '`' + f + '`').join(', ')}`);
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
    const CACHE_MAX_ENTRIES = 20;
    const CACHE_MAX_BYTES = 160 * 1024;

    function pruneOutlineCache(keepCount) {
      try {
        if (typeof window === 'undefined' || !window.localStorage) return;
        const entries = [];
        for (let i = 0; i < window.localStorage.length; i += 1) {
          const k = window.localStorage.key(i);
          if (!k || !k.startsWith(CACHE_PREFIX)) continue;
          let at = 0;
          try {
            const parsed = JSON.parse(window.localStorage.getItem(k) || '');
            at = Number(parsed && parsed.at) || 0;
          } catch {}
          entries.push({ k, at });
        }
        if (entries.length <= keepCount) return;
        entries.sort((a, b) => b.at - a.at);
        for (const item of entries.slice(Math.max(0, keepCount))) {
          try { window.localStorage.removeItem(item.k); } catch {}
        }
      } catch {}
    }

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
        if (!sessionId || typeof window === 'undefined' || !window.localStorage) return;
        const slim = payload && payload.markdown !== undefined
          ? { ...payload, markdown: undefined }
          : payload;
        const serialized = JSON.stringify({ at: Date.now(), payload: slim });
        if (serialized.length > CACHE_MAX_BYTES) return;
        const key = CACHE_PREFIX + sessionId;
        try {
          window.localStorage.setItem(key, serialized);
        } catch {
          pruneOutlineCache(Math.floor(CACHE_MAX_ENTRIES / 2));
          try { window.localStorage.setItem(key, serialized); } catch {}
        }
        pruneOutlineCache(CACHE_MAX_ENTRIES);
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

    // 1:1 parity adapter mirroring lib/browser/board-layout.mjs (zero external imports)
    const BOARD_LAYOUT_HELPERS = (function () {
    // Zero-import pure layout & camera geometry engine (inlined into webviews as window.__OUTLINE_BOARD_LAYOUT__).

    const ZOOM_MIN = 0.25;
    const ZOOM_MAX = 2.5;
    const CARD_W = 248;
    const BLOCK_W = 280;

    const BLOCK_PAD_X = 16;
    const BLOCK_PAD_TOP = 54;
    const BLOCK_PAD_BOTTOM = 16;
    const CARD_GAP_Y = 14;
    const LABELED_CARD_GAP_Y = 30;
    const BLOCK_GAP_Y = 36;
    const BLOCK_GAP_X = 68;
    const SPATIAL_COLS = 3;
    const SPATIAL_MAX_COLS = 6;
    const LANE_OFFSET_BASE = 24;
    const LANE_STEP = 28;
    const OUTER_PAD = 24;
    const SPATIAL_BREAKPOINT_W = 560;
    const COLLAPSED_BLOCK_H_BASE = 66;
    const COLLAPSED_BLOCK_H_SUMMARY = 84;

    function clamp(v, lo, hi) {
      return Math.max(lo, Math.min(hi, v));
    }

    function boardPoint(cam, screenX, screenY) {
      const zoom = clamp(Number(cam && cam.zoom) || 1, ZOOM_MIN, ZOOM_MAX);
      const cx = Number(cam && cam.x) || 0;
      const cy = Number(cam && cam.y) || 0;
      return {
        x: (screenX - cx) / zoom,
        y: (screenY - cy) / zoom
      };
    }

    function zoomedAt(cam, screenX, screenY, factor) {
      const prevZoom = clamp(Number(cam && cam.zoom) || 1, ZOOM_MIN, ZOOM_MAX);
      const scale = Number(factor);
      if (!Number.isFinite(scale) || scale <= 0) {
        return { x: Number(cam && cam.x) || 0, y: Number(cam && cam.y) || 0, zoom: prevZoom };
      }
      const nextZoom = clamp(prevZoom * scale, ZOOM_MIN, ZOOM_MAX);
      const world = boardPoint({ x: Number(cam && cam.x) || 0, y: Number(cam && cam.y) || 0, zoom: prevZoom }, screenX, screenY);
      return {
        x: screenX - world.x * nextZoom,
        y: screenY - world.y * nextZoom,
        zoom: nextZoom
      };
    }

    function panned(cam, dx, dy) {
      return {
        x: (Number(cam && cam.x) || 0) + (Number(dx) || 0),
        y: (Number(cam && cam.y) || 0) + (Number(dy) || 0),
        zoom: clamp(Number(cam && cam.zoom) || 1, ZOOM_MIN, ZOOM_MAX)
      };
    }

    function fitted(bounds, viewportW, viewportH, opts = {}) {
      const bw = Math.max(1, Number(bounds && bounds.width) || 1);
      const bh = Math.max(1, Number(bounds && bounds.height) || 1);
      const vw = Math.max(1, Number(viewportW) || 1);
      const vh = Math.max(1, Number(viewportH) || 1);
      const pad = Number.isFinite(Number(opts.pad)) ? Number(opts.pad) : 28;
      const minZ = clamp(Number.isFinite(Number(opts.minZoom)) ? Number(opts.minZoom) : 0.45, ZOOM_MIN, ZOOM_MAX);
      const maxZ = clamp(Number.isFinite(Number(opts.maxZoom)) ? Number(opts.maxZoom) : 1.0, minZ, ZOOM_MAX);

      const availW = Math.max(1, vw - pad * 2);
      const availH = Math.max(1, vh - pad * 2);
      const zoom = clamp(Math.min(availW / bw, availH / bh), minZ, maxZ);
      return {
        x: (vw - bw * zoom) / 2,
        y: (vh - bh * zoom) / 2,
        zoom
      };
    }

    function fitWidth(bounds, viewportW, opts = {}) {
      const bw = Math.max(1, Number(bounds && bounds.width) || 1);
      const vw = Math.max(1, Number(viewportW) || 1);
      const pad = Number.isFinite(Number(opts.pad)) ? Number(opts.pad) : 16;
      const minZ = clamp(Number.isFinite(Number(opts.minZoom)) ? Number(opts.minZoom) : 0.65, ZOOM_MIN, ZOOM_MAX);
      const maxZ = clamp(Number.isFinite(Number(opts.maxZoom)) ? Number(opts.maxZoom) : 1.0, minZ, ZOOM_MAX);
      const focusY = Number.isFinite(Number(opts.focusY)) ? Number(opts.focusY) : 0;

      const availW = Math.max(1, vw - pad * 2);
      const zoom = clamp(availW / bw, minZ, maxZ);
      const x = (vw - bw * zoom) / 2;
      const y = pad - focusY * zoom;
      return { x, y, zoom };
    }

    function fitBoardCamera(layout, viewportW, viewportH, opts = {}) {
      const vw = Math.max(1, Number(viewportW) || 1);
      const vh = Math.max(1, Number(viewportH) || 1);
      if (!layout) return { x: 0, y: 0, zoom: 1 };
      const insets = opts && opts.insets && typeof opts.insets === 'object' ? opts.insets : {};
      const safeTop = Number.isFinite(Number(insets.top)) ? Math.max(0, Number(insets.top)) : (vw > 780 ? 52 : vw > 420 ? 80 : 72);
      const safeBot = Number.isFinite(Number(insets.bottom)) ? Math.max(0, Number(insets.bottom)) : (vw > 420 ? 58 : 48);
      const safeLeft = Number.isFinite(Number(insets.left)) ? Math.max(0, Number(insets.left)) : (vw > 420 ? 16 : 12);
      const safeRight = Number.isFinite(Number(insets.right)) ? Math.max(0, Number(insets.right)) : (vw > 420 ? 16 : 12);
      const availW = Math.max(1, vw - safeLeft - safeRight);
      const availH = Math.max(1, vh - safeTop - safeBot);

      const cb = layout.contentBounds && Number(layout.contentBounds.width) > 0 && Number(layout.contentBounds.height) > 0
        ? layout.contentBounds
        : { x: 0, y: 0, width: Math.max(1, Number(layout.width) || 1), height: Math.max(1, Number(layout.height) || 1) };
      const cx0 = Number(cb.x) || 0;
      const cy0 = Number(cb.y) || 0;
      const cw = Math.max(1, Number(cb.width) || 1);
      const ch = Math.max(1, Number(cb.height) || 1);
      const isGlobal = Boolean(opts && opts.isGlobal);

      if (layout.mode === 'vertical') {
        const minZ = clamp(Number.isFinite(Number(opts.minZoom)) ? Number(opts.minZoom) : 0.68, ZOOM_MIN, ZOOM_MAX);
        const maxZ = clamp(Number.isFinite(Number(opts.maxZoom)) ? Number(opts.maxZoom) : 1.22, minZ, ZOOM_MAX);
        const zoom = clamp(availW / cw, minZ, maxZ);
        const scaledW = cw * zoom;
        const scaledH = ch * zoom;
        const x = safeLeft + (availW - scaledW) / 2 - cx0 * zoom;
        let y;
        if (scaledH <= availH) {
          y = safeTop + (availH - scaledH) / 2 - cy0 * zoom;
        } else if (isGlobal || !layout.activeBlockRect) {
          y = safeTop - cy0 * zoom;
        } else {
          const targetTop = Math.max(cy0, (Number(layout.activeBlockRect.y) || 0) - 10);
          const minY = safeTop + availH - (cy0 + ch) * zoom;
          const maxY = safeTop - cy0 * zoom;
          y = clamp(safeTop - targetTop * zoom, minY, maxY);
        }
        return { x, y, zoom };
      }

      const baseMinZ = clamp(Number.isFinite(Number(opts.minZoom)) ? Number(opts.minZoom) : 0.45, ZOOM_MIN, ZOOM_MAX);
      const isNarrowTall = cw <= BLOCK_W * 2 + BLOCK_GAP_X && availW / cw >= 1.15 && availH / ch < 0.62;
      const minZ = isNarrowTall ? Math.max(baseMinZ, 0.72) : baseMinZ;
      const maxZ = clamp(Number.isFinite(Number(opts.maxZoom)) ? Number(opts.maxZoom) : 1.25, minZ, ZOOM_MAX);
      const zoom = clamp(Math.min(availW / cw, availH / ch), minZ, maxZ);
      const scaledW = cw * zoom;
      const scaledH = ch * zoom;
      const x = scaledW <= availW
        ? safeLeft + (availW - scaledW) / 2 - cx0 * zoom
        : safeLeft - cx0 * zoom;
      let y;
      if (scaledH <= availH) {
        y = safeTop + (availH - scaledH) / 2 - cy0 * zoom;
      } else if (isGlobal || !layout.activeBlockRect) {
        y = safeTop - cy0 * zoom;
      } else {
        const ab = layout.activeBlockRect;
        const abCenterY = (Number(ab.y) || 0) + (Number(ab.h) || 0) / 2;
        const minY = safeTop + availH - (cy0 + ch) * zoom;
        const maxY = safeTop - cy0 * zoom;
        y = clamp(safeTop + availH / 2 - abCenterY * zoom, minY, maxY);
      }
      return { x, y, zoom };
    }

    function clampCamera(cam, bounds, viewportW, viewportH, opts = {}) {
      const zoom = clamp(Number(cam && cam.zoom) || 1, ZOOM_MIN, ZOOM_MAX);
      const cx = Number(cam && cam.x) || 0;
      const cy = Number(cam && cam.y) || 0;
      const vw = Number(viewportW) || 0;
      const vh = Number(viewportH) || 0;
      if (vw < 40 || vh < 40 || !bounds) {
        return { x: cx, y: cy, zoom };
      }
      const sw = Math.max(1, Number(bounds.width) || 1) * zoom;
      const sh = Math.max(1, Number(bounds.height) || 1) * zoom;
      const keepX = clamp(Math.round(vw * 0.28), 72, 160);
      const keepY = clamp(Math.round(vh * 0.28), 72, 160);
      const overSlack = Number.isFinite(Number(opts.overSlack)) ? Number(opts.overSlack) : 60;

      const loX = keepX - sw;
      const hiX = vw - keepX;
      const x = loX <= hiX ? clamp(cx, loX, hiX) : clamp(cx, (vw - sw) / 2 - overSlack, (vw - sw) / 2 + overSlack);

      const loY = keepY - sh;
      const hiY = vh - keepY;
      const y = loY <= hiY ? clamp(cy, loY, hiY) : clamp(cy, (vh - sh) / 2 - overSlack, (vh - sh) / 2 + overSlack);

      return { x, y, zoom };
    }

    function focusRect(rect, viewportW, viewportH, opts = {}) {
      const vw = Math.max(1, Number(viewportW) || 1);
      const vh = Math.max(1, Number(viewportH) || 1);
      if (!rect) return { x: 0, y: 0, zoom: 1 };
      const pad = Number.isFinite(Number(opts.pad)) ? Number(opts.pad) : 28;
      const minZ = clamp(Number.isFinite(Number(opts.minZoom)) ? Number(opts.minZoom) : 0.55, ZOOM_MIN, ZOOM_MAX);
      const maxZ = clamp(Number.isFinite(Number(opts.maxZoom)) ? Number(opts.maxZoom) : 1.0, minZ, ZOOM_MAX);
      const rw = Math.max(1, Number(rect.w) || 1);
      const rh = Math.max(1, Number(rect.h) || 1);
      const fitZ = Math.min(Math.max(1, vw - pad * 2) / rw, Math.max(1, vh - pad * 2) / rh);
      const zoom = clamp(
        opts.preferZoom ? Math.max(Number(opts.preferZoom), Math.min(fitZ, maxZ)) : fitZ,
        minZ,
        maxZ
      );
      return {
        x: vw / 2 - ((Number(rect.x) || 0) + rw / 2) * zoom,
        y: vh / 2 - ((Number(rect.y) || 0) + rh / 2) * zoom,
        zoom
      };
    }

    function getZoomTier(zoom) {
      const z = Number(zoom) || 1;
      return z < 0.68 ? 'overview' : z < 0.88 ? 'mid' : z >= 1.32 ? 'closeup' : 'detail';
    }

    const SEMANTIC_ZOOM_STEPS = ['macro', 'overview', 'mid', 'detail', 'closeup'];
    const SEMANTIC_ZOOM_BOUNDS = [0.48, 0.68, 0.88, 1.32];

    function getSemanticZoomStep(zoom, prevStep = -1, hysteresis = 0.015) {
      const z = Number(zoom) || 1;
      if (!Number.isInteger(prevStep) || prevStep < 0 || prevStep >= SEMANTIC_ZOOM_STEPS.length) {
        if (z < SEMANTIC_ZOOM_BOUNDS[0]) return 0;
        if (z < SEMANTIC_ZOOM_BOUNDS[1]) return 1;
        if (z < SEMANTIC_ZOOM_BOUNDS[2]) return 2;
        if (z < SEMANTIC_ZOOM_BOUNDS[3]) return 3;
        return 4;
      }
      let cur = prevStep;
      const h = Math.max(0, Number(hysteresis) || 0);
      while (cur < SEMANTIC_ZOOM_STEPS.length - 1 && z >= SEMANTIC_ZOOM_BOUNDS[cur] + h) cur += 1;
      while (cur > 0 && z < SEMANTIC_ZOOM_BOUNDS[cur - 1] - h) cur -= 1;
      return cur;
    }

    /**
     * Hit-test whether a world coordinate lies inside any phase block or step card
     * (the "board" content surface vs. the blank dot-grid background outside it).
     */
    function isPointOnBoardContent(layout, worldX, worldY) {
      if (!layout || !Number.isFinite(worldX) || !Number.isFinite(worldY)) return false;
      const blocks = Array.isArray(layout.blocks) ? layout.blocks : [];
      for (let i = 0; i < blocks.length; i += 1) {
        const b = blocks[i];
        if (b && worldX >= b.x && worldX <= b.x + b.w && worldY >= b.y && worldY <= b.y + b.h) {
          return true;
        }
      }
      const cards = Array.isArray(layout.cards) ? layout.cards : [];
      for (let i = 0; i < cards.length; i += 1) {
        const c = cards[i];
        if (c && worldX >= c.x && worldX <= c.x + c.w && worldY >= c.y && worldY <= c.y + c.h) {
          return true;
        }
      }
      const pills = Array.isArray(layout.foldPills) ? layout.foldPills : [];
      for (let i = 0; i < pills.length; i += 1) {
        const p = pills[i];
        if (p && worldX >= p.x && worldX <= p.x + p.w && worldY >= p.y && worldY <= p.y + p.h) {
          return true;
        }
      }
      const clusters = Array.isArray(layout.branchClusters) ? layout.branchClusters : [];
      for (let i = 0; i < clusters.length; i += 1) {
        const cl = clusters[i];
        if (cl && worldX >= cl.x && worldX <= cl.x + cl.w && worldY >= cl.y && worldY <= cl.y + cl.h) {
          return true;
        }
      }
      const out = layout.outcomeRect;
      if (out && worldX >= out.x && worldX <= out.x + out.w && worldY >= out.y && worldY <= out.y + out.h) {
        return true;
      }
      return false;
    }

    /**
     * Detect whether the host window is fullscreen or near-fullscreen (vs. split-screen).
     * Deliberately ignores MCP displayMode hints because some hosts report 'fullscreen'
     * for a panel slot even when the desktop window itself is split-screen.
     */
    function isHostFullscreenLike(metrics) {
      if (!metrics || typeof metrics !== 'object') return false;
      if (metrics.fullscreenElement || metrics.mediaFullscreen) return true;
      const screenW = Number(metrics.screenAvailWidth || metrics.screenWidth) || 0;
      const screenH = Number(metrics.screenAvailHeight || metrics.screenHeight) || 0;
      const winW = Number(metrics.outerWidth || metrics.innerWidth) || 0;
      const winH = Number(metrics.outerHeight || metrics.innerHeight) || 0;
      if (screenW < 800 || winW <= 0) return false;
      if (winW / screenW < 0.85) return false;
      if (screenH >= 500 && winH > 0 && winH / screenH < 0.8) return false;
      return true;
    }

    function estimateVisualUnits(text) {
      const s = String(text || '');
      let units = 0;
      for (let i = 0; i < s.length; i += 1) {
        const code = s.charCodeAt(i);
        units += code > 0x7f ? 1.85 : 1.0;
      }
      return units;
    }

    function estimateWrappedLines(text, maxUnitsPerLine, maxLines) {
      const clean = String(text || '').replace(/\s+/g, ' ').trim();
      if (!clean) return 0;
      const lines = Math.ceil(estimateVisualUnits(clean) / maxUnitsPerLine);
      return Math.max(1, Math.min(maxLines, lines));
    }

    function estimateDetourLabelWidth(label) {
      const units = estimateVisualUnits(String(label || '').trim());
      if (units <= 0) return 0;
      return clamp(Math.ceil(units * 6.2 + 16), 44, 114);
    }

    function getDistinctBlockGoal(blk) {
      if (!blk || typeof blk !== 'object') return '';
      const goal = String(blk.goal || '').replace(/\s+/g, ' ').trim();
      if (!goal) return '';
      const norm = (s) => String(s || '').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '');
      const ng = norm(goal);
      if (!ng) return '';
      const nt = norm(blk.title || '');
      if (!nt) return goal;
      if (ng === nt) return '';
      if (nt.length >= 8 && (ng.startsWith(nt) || nt.startsWith(ng))) return '';
      return goal;
    }

    function estimateBlockPadTop(blk, isGlobal) {
      const title = String((blk && blk.title) || '').trim();
      const hasSummary = Boolean(blk && blk.summary);
      if (isGlobal) {
        const wsText = String((blk && (blk.workspaceName || blk.summary)) || '').trim();
        const detailLines = Math.max(1, estimateWrappedLines(title, 24, 6));
        const wsDetailLines = wsText ? estimateWrappedLines(wsText, 22, 3) : 0;
        const subbarDetailH = wsText ? Math.max(24, 6 + wsDetailLines * 15) : 24;
        const distinctGoal = getDistinctBlockGoal(blk);
        const goalDetailH = distinctGoal ? 6 + estimateWrappedLines(`◎ ${distinctGoal}`, 24, 8) * 16 + 4 : 0;
        const detailPad = 12 + detailLines * 19 + subbarDetailH + goalDetailH + 6;
        const macroLines = Math.max(1, estimateWrappedLines(title, 20, 6));
        const wsMacroLines = wsText ? estimateWrappedLines(wsText, 24, 3) : 0;
        const macroPad = 14 + macroLines * 25 + (wsText ? 8 + wsMacroLines * 19 : 0);
        return Math.max(BLOCK_PAD_TOP, detailPad, macroPad);
      }
      const detailLines = Math.max(1, estimateWrappedLines(title, 15, 6));
      const detailPad = 14 + detailLines * 18 + (hasSummary ? 18 : 6);
      const macroLines = Math.max(1, estimateWrappedLines(title, 20, 6));
      const macroPad = 14 + macroLines * 25;
      return Math.max(BLOCK_PAD_TOP, detailPad, macroPad);
    }

    /**
     * Deterministic fixed-width card height estimator so HTML cards and SVG edge anchors match pixel-for-pixel.
     */
    function estimateCardHeight(card, opts = {}) {
      if (!card || typeof card !== 'object') return 62;
      const isMiniBranch = Boolean(opts.miniBranch && card.isBranch);
      const compactRoutine = Boolean(
        opts.compactRoutine &&
          card.salience === 'routine' &&
          !card.why &&
          !card.isStale &&
          !(Array.isArray(card.openItems) && card.openItems.length > 0)
      );
      const detailUnits = isMiniBranch ? 22 : 25;
      const midUnits = isMiniBranch ? 19 : 21;
      const macroUnits = isMiniBranch ? 16 : 18;
      const titleLinesDetail = Math.max(1, estimateWrappedLines(card.title, detailUnits, 10));
      const titleLinesMid = Math.max(1, estimateWrappedLines(card.title, midUnits, 10));
      const titleLinesMacro = Math.max(1, estimateWrappedLines(card.title, macroUnits, 10));
      const macroTitleH = 14 + titleLinesMacro * 24;
      if (compactRoutine) {
        const compactDetailH = 12 + 16 + titleLinesDetail * 16 + (card.conclusion ? 18 : 0) + 4;
        return Math.max(48, Math.round(Math.max(compactDetailH, macroTitleH)));
      }
      if (isMiniBranch) {
        const miniDetailH = 12 + 16 + titleLinesDetail * 16 + (card.conclusion ? 18 : 0) + 4;
        return Math.max(50, Math.round(Math.max(miniDetailH, macroTitleH)));
      }
      const padV = 16;
      const headH = 18;
      const titleH = titleLinesDetail * 18;
      const concLines = card.conclusion ? estimateWrappedLines(card.conclusion, 34, 2) : 0;
      const concH = concLines > 0 ? 3 + concLines * 16 : 0;
      const firstDc = Array.isArray(card.decisionChoices)
        ? card.decisionChoices.find((dc) => dc && dc.chosen)
        : null;
      const dcChosenLines = firstDc ? Math.min(4, Math.max(1, estimateWrappedLines(`✓ ${firstDc.chosen}`, 25, 4))) : 0;
      const dcRejText = firstDc && Array.isArray(firstDc.rejected) && firstDc.rejected[0] ? String(firstDc.rejected[0]).trim() : '';
      const dcRejLines = dcRejText ? Math.min(3, Math.max(1, estimateWrappedLines(`✕ ${dcRejText}`, 25, 3))) : 0;
      const dcH = firstDc ? 8 + dcChosenLines * 16 + (dcRejLines > 0 ? 4 + dcRejLines * 16 : 0) + 8 : 0;
      const showCue = Boolean(card.why && !(firstDc && card.whyIsAutoDecision));
      const cueH = showCue ? 22 : 0;
      const hasFooter =
        Boolean(card.isBranch) ||
        Boolean(card.verifiedByCommand) ||
        Boolean(card.isStale) ||
        (Array.isArray(card.openItems) && card.openItems.length > 0) ||
        (Array.isArray(card.touchedFiles) && card.touchedFiles.length > 0);
      const footerH = hasFooter ? 19 : 0;
      const detailH = padV + headH + titleH + concH + dcH + cueH + footerH + 4;
      const midH = 14 + headH + titleLinesMid * 20 + (card.conclusion ? 20 : 0) + (dcH > 0 ? dcH + 4 : 0) + 4;
      const overviewDcH = firstDc ? 18 + (dcChosenLines > 1 ? 14 : 0) : 0;
      return Math.max(64, Math.round(Math.max(detailH, midH, macroTitleH + overviewDcH)));
    }

    function buildArrowHeadPath(tipX, tipY, ux, uy, size = 7) {
      const px = -uy;
      const py = ux;
      const baseX = tipX - ux * size;
      const baseY = tipY - uy * size;
      const wing = size * 0.56;
      const lx = baseX + px * wing;
      const ly = baseY + py * wing;
      const rx = baseX - px * wing;
      const ry = baseY - py * wing;
      return `M${lx.toFixed(1)} ${ly.toFixed(1)}L${tipX.toFixed(1)} ${tipY.toFixed(1)}L${rx.toFixed(1)} ${ry.toFixed(1)}Z`;
    }

    function cubicPoint(p0, p1, p2, p3, t) {
      const mt = 1 - t;
      const mt2 = mt * mt;
      const t2 = t * t;
      return {
        x: mt2 * mt * p0.x + 3 * mt2 * t * p1.x + 3 * mt * t2 * p2.x + t2 * t * p3.x,
        y: mt2 * mt * p0.y + 3 * mt2 * t * p1.y + 3 * mt * t2 * p2.y + t2 * t * p3.y
      };
    }

    function sideAnchors(rect) {
      return {
        top: { x: rect.x + rect.w / 2, y: rect.y, nx: 0, ny: -1 },
        right: { x: rect.x + rect.w, y: rect.y + rect.h / 2, nx: 1, ny: 0 },
        bottom: { x: rect.x + rect.w / 2, y: rect.y + rect.h, nx: 0, ny: 1 },
        left: { x: rect.x, y: rect.y + rect.h / 2, nx: -1, ny: 0 }
      };
    }

    function pickNearestAnchors(fromRect, toRect) {
      const aMap = sideAnchors(fromRect);
      const bMap = sideAnchors(toRect);
      const sides = ['top', 'right', 'bottom', 'left'];
      let best = null;
      for (const sa of sides) {
        for (const sb of sides) {
          const a = aMap[sa];
          const b = bMap[sb];
          const dist = Math.hypot(b.x - a.x, b.y - a.y);
          if (!best || dist < best.dist) {
            best = { from: a, to: b, dist, fromSide: sa, toSide: sb };
          }
        }
      }
      return best;
    }

    function pickDirectionalAnchors(fromRect, toRect) {
      const aMap = sideAnchors(fromRect);
      const bMap = sideAnchors(toRect);
      if (toRect.x >= fromRect.x + fromRect.w - 10) {
        const a = aMap.right;
        const b = bMap.left;
        return { from: a, to: b, dist: Math.hypot(b.x - a.x, b.y - a.y), fromSide: 'right', toSide: 'left' };
      }
      if (fromRect.x >= toRect.x + toRect.w - 10) {
        const a = aMap.left;
        const b = bMap.right;
        return { from: a, to: b, dist: Math.hypot(b.x - a.x, b.y - a.y), fromSide: 'left', toSide: 'right' };
      }
      return pickNearestAnchors(fromRect, toRect);
    }

    function pointHitsAnyCard(x, y, rects, padX = 48, padY = 12) {
      if (!Array.isArray(rects) || rects.length === 0) return false;
      for (let i = 0; i < rects.length; i += 1) {
        const r = rects[i];
        if (!r) continue;
        if (x + padX >= r.x && x - padX <= r.x + r.w && y + padY >= r.y && y - padY <= r.y + r.h) {
          return true;
        }
      }
      return false;
    }

    function routeSpatialEdge(fromRect, toRect, allCardRects = []) {
      const pair = pickDirectionalAnchors(fromRect, toRect);
      const { from, to, dist } = pair;
      const handle = clamp(dist * 0.42, 26, 110);
      const p0 = { x: from.x, y: from.y };
      const p1 = { x: from.x + from.nx * handle, y: from.y + from.ny * handle };
      const p2 = { x: to.x + to.nx * handle, y: to.y + to.ny * handle };
      const p3 = { x: to.x, y: to.y };
      const path = `M${p0.x.toFixed(1)} ${p0.y.toFixed(1)}C${p1.x.toFixed(1)} ${p1.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)} ${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`;
      const tCandidates = [0.5, 0.34, 0.66, 0.24, 0.76];
      let bestMid = cubicPoint(p0, p1, p2, p3, 0.5);
      for (const t of tCandidates) {
        const cand = cubicPoint(p0, p1, p2, p3, t);
        if (!pointHitsAnyCard(cand.x, cand.y, allCardRects)) {
          bestMid = cand;
          break;
        }
      }
      const arrowPath = buildArrowHeadPath(p3.x, p3.y, -to.nx, -to.ny, 7);
      return {
        path,
        arrowPath,
        labelPos: { x: Math.round(bestMid.x), y: Math.round(bestMid.y) },
        lane: -1
      };
    }

    function routeVerticalDirectEdge(fromRect, toRect) {
      const x = fromRect.x + fromRect.w / 2;
      const y1 = fromRect.y + fromRect.h;
      const y2 = toRect.y;
      const p0 = { x, y: y1 };
      const p3 = { x: toRect.x + toRect.w / 2, y: y2 };
      const dy = Math.max(8, (y2 - y1) * 0.5);
      const p1 = { x: p0.x, y: p0.y + dy };
      const p2 = { x: p3.x, y: p3.y - dy };
      const path =
        Math.abs(p0.x - p3.x) < 1
          ? `M${p0.x.toFixed(1)} ${p0.y.toFixed(1)}L${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`
          : `M${p0.x.toFixed(1)} ${p0.y.toFixed(1)}C${p1.x.toFixed(1)} ${p1.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)} ${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`;
      const mid = cubicPoint(p0, p1, p2, p3, 0.5);
      const arrowPath = buildArrowHeadPath(p3.x, p3.y, 0, 1, 6.5);
      return {
        path,
        arrowPath,
        labelPos: { x: Math.round(mid.x), y: Math.round(mid.y) },
        lane: -1
      };
    }

    function allocateDetourLane(laneIntervals, yStart, yEnd) {
      const lo = Math.min(yStart, yEnd) - 8;
      const hi = Math.max(yStart, yEnd) + 8;
      for (let i = 0; i < laneIntervals.length; i += 1) {
        const conflicts = laneIntervals[i].some(([a, b]) => lo <= b && hi >= a);
        if (!conflicts) {
          laneIntervals[i].push([lo, hi]);
          return i;
        }
      }
      laneIntervals.push([[lo, hi]]);
      return laneIntervals.length - 1;
    }

    function routeVerticalDetourEdge(fromRect, toRect, laneIdx, blockRight, laneOpts = null) {
      const base = laneOpts && Number.isFinite(Number(laneOpts.base)) ? Number(laneOpts.base) : LANE_OFFSET_BASE;
      const step = laneOpts && Number.isFinite(Number(laneOpts.step)) ? Number(laneOpts.step) : LANE_STEP;
      const laneX = blockRight + base + laneIdx * step;
      const x1 = fromRect.x + fromRect.w;
      const y1 = fromRect.y + fromRect.h / 2;
      const x2 = toRect.x + toRect.w;
      const y2 = toRect.y + toRect.h / 2;
      const r = Math.min(10, Math.abs(y2 - y1) / 2, (laneX - Math.max(x1, x2)) / 2);
      const dir = y2 >= y1 ? 1 : -1;
      const safeR = Math.max(0, r);
      const path =
        safeR > 1
          ? [
              `M${x1.toFixed(1)} ${y1.toFixed(1)}`,
              `L${(laneX - safeR).toFixed(1)} ${y1.toFixed(1)}`,
              `Q${laneX.toFixed(1)} ${y1.toFixed(1)} ${laneX.toFixed(1)} ${(y1 + dir * safeR).toFixed(1)}`,
              `L${laneX.toFixed(1)} ${(y2 - dir * safeR).toFixed(1)}`,
              `Q${laneX.toFixed(1)} ${y2.toFixed(1)} ${(laneX - safeR).toFixed(1)} ${y2.toFixed(1)}`,
              `L${x2.toFixed(1)} ${y2.toFixed(1)}`
            ].join(' ')
          : `M${x1.toFixed(1)} ${y1.toFixed(1)}L${laneX.toFixed(1)} ${y1.toFixed(1)}L${laneX.toFixed(1)} ${y2.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`;
      const arrowPath = buildArrowHeadPath(x2, y2, -1, 0, 6.5);
      return {
        path,
        arrowPath,
        labelPos: { x: Math.round(laneX + 6), y: Math.round((y1 + y2) / 2) },
        lane: laneIdx
      };
    }

    function toIdSet(val) {
      if (!val) return new Set();
      if (val instanceof Set) return val;
      if (Array.isArray(val)) return new Set(val.filter(Boolean).map(String));
      return new Set();
    }

    function isBranchUrgent(card) {
      const st = String((card && card.effectiveStatus) || '').toUpperCase();
      return st === 'DOING' || st === 'ERRORED' || st === 'NEEDOK';
    }

    function estimateOutcomeHeight(outcome, outW = BLOCK_W) {
      if (!outcome) return 0;
      const availW = Math.max(180, (Number(outW) || BLOCK_W) - 24);
      const itemUnits = Math.max(16, Math.floor((availW - 20) / 9.5));
      let h = 44; // Header + padding
      if (outcome.goal) {
        h += 22 + Math.max(1, estimateWrappedLines(outcome.goal, itemUnits, 4)) * 21 + 6;
      }
      if (Array.isArray(outcome.decisions) && outcome.decisions.length > 0) {
        h += 22;
        for (const d of outcome.decisions.slice(0, 6)) {
          const text = (d && (d.title || d.text)) || '';
          h += Math.max(1, estimateWrappedLines(text, itemUnits, 5)) * 21 + 4;
        }
      }
      const refs = Array.isArray(outcome.deliverableRefs) ? outcome.deliverableRefs.slice(0, 6) : [];
      const arts = Array.isArray(outcome.artifacts) ? outcome.artifacts.slice(0, 4) : [];
      const files = Array.isArray(outcome.files) ? outcome.files.slice(0, 6) : [];
      const totalFiles = Number(outcome.totalFilesCount) || files.length;
      const hasMore = totalFiles > 6;
      const hasDeliv = refs.length > 0 || arts.length > 0 || files.length > 0;
      if (hasDeliv) {
        const chipWidths = [
          ...refs.map(() => 56),
          ...arts.map(() => 126),
          ...files.map(() => 96),
          ...(hasMore ? [34] : [])
        ];
        let rows = 1;
        let rowW = 0;
        for (let i = 0; i < chipWidths.length; i += 1) {
          const cw = Math.min(chipWidths[i], availW);
          if (rowW === 0) {
            rowW = cw;
          } else if (rowW + 4 + cw <= availW) {
            rowW += 4 + cw;
          } else {
            rows += 1;
            rowW = cw;
          }
        }
        h += 22 + rows * 22;
      }
      if (Array.isArray(outcome.openItems) && outcome.openItems.length > 0) {
        h += 22;
        for (const oi of outcome.openItems.slice(0, 4)) {
          const text = (oi && (oi.text || oi.title)) || '';
          h += Math.max(1, estimateWrappedLines(text, itemUnits, 5)) * 20 + 4;
        }
      }
      return Math.max(88, Math.round(h + 12));
    }

    function buildBlockItems(blk, cardById, detailMode, expandedClusters, forceExpandIds) {
      const ids = (blk.stepIds || []).filter((id) => cardById[id]);
      const mainCards = [];
      const branchesByParent = new Map();
      const blockMainIds = new Set();

      for (const id of ids) {
        const c = cardById[id];
        if (!c.isBranch) {
          mainCards.push(c);
          blockMainIds.add(c.id);
        }
      }

      const orphanBranches = [];
      for (const id of ids) {
        const c = cardById[id];
        if (!c.isBranch) continue;
        if (c.parentId && blockMainIds.has(c.parentId)) {
          if (!branchesByParent.has(c.parentId)) branchesByParent.set(c.parentId, []);
          branchesByParent.get(c.parentId).push(c);
        } else {
          orphanBranches.push(c);
        }
      }

      const items = [];
      const isSpineMode = detailMode === 'spine';
      const hiddenToPillId = new Map();
      const dockedBranchIds = new Set();

      let routineRun = [];
      const flushRoutineRun = () => {
        if (routineRun.length === 0) return;
        const pillId = `fold-${blk.id}-${routineRun[0].id}`;
        if (isSpineMode && !expandedClusters.has(pillId)) {
          const hiddenIds = routineRun.map((r) => r.id);
          for (const hid of hiddenIds) hiddenToPillId.set(hid, pillId);
          items.push({
            itemKind: 'fold-pill',
            id: pillId,
            blockId: blk.id,
            hiddenCardIds: hiddenIds,
            count: hiddenIds.length,
            titles: routineRun.slice(0, 3).map((r) => r.title),
            h: 28
          });
        } else {
          for (const r of routineRun) {
            items.push({
              itemKind: 'card',
              card: r,
              isCompact: true,
              h: estimateCardHeight(r, { compactRoutine: true })
            });
            const brs = branchesByParent.get(r.id) || [];
            if (brs.length > 0) appendBranchDock(r.id, brs);
          }
        }
        routineRun = [];
      };

      const appendBranchDock = (parentId, brs) => {
        const clusterId = `br-${parentId}`;
        const hasUrgent = brs.some(isBranchUrgent);
        const hasForceMatch = brs.some((b) => forceExpandIds.has(b.id));
        const expanded = expandedClusters.has(clusterId) || hasUrgent || hasForceMatch;
        for (const b of brs) dockedBranchIds.add(b.id);
        if (!expanded) {
          items.push({
            itemKind: 'branch-cluster',
            id: clusterId,
            parentNodeId: parentId,
            blockId: blk.id,
            branches: brs,
            count: brs.length,
            activeCount: brs.filter((b) => b.effectiveStatus === 'DOING').length,
            errorCount: brs.filter((b) => b.effectiveStatus === 'ERRORED' || b.effectiveStatus === 'NEEDOK').length,
            doneCount: brs.filter((b) => b.effectiveStatus === 'DONE').length,
            expanded: false,
            h: 30
          });
        } else {
          items.push({
            itemKind: 'branch-cluster',
            id: clusterId,
            parentNodeId: parentId,
            blockId: blk.id,
            branches: brs,
            count: brs.length,
            activeCount: brs.filter((b) => b.effectiveStatus === 'DOING').length,
            errorCount: brs.filter((b) => b.effectiveStatus === 'ERRORED' || b.effectiveStatus === 'NEEDOK').length,
            doneCount: brs.filter((b) => b.effectiveStatus === 'DONE').length,
            expanded: true,
            h: 22
          });
          for (const b of brs) {
            items.push({
              itemKind: 'branch-card',
              parentNodeId: parentId,
              clusterId,
              card: b,
              h: estimateCardHeight(b, { miniBranch: true })
            });
          }
        }
      };

      for (const m of mainCards) {
        const brs = branchesByParent.get(m.id) || [];
        const hasImportantBranch = brs.some((b) => isBranchUrgent(b) || forceExpandIds.has(b.id));
        const isFoldableRoutine =
          isSpineMode &&
          m.salience === 'routine' &&
          !forceExpandIds.has(m.id) &&
          !hasImportantBranch;
        if (isFoldableRoutine) {
          routineRun.push(m);
          continue;
        }
        flushRoutineRun();
        const compact = m.salience === 'routine';
        items.push({
          itemKind: 'card',
          card: m,
          isCompact: compact,
          h: estimateCardHeight(m, { compactRoutine: compact })
        });
        if (brs.length > 0) appendBranchDock(m.id, brs);
      }
      flushRoutineRun();

      for (const ob of orphanBranches) {
        items.push({
          itemKind: 'card',
          card: ob,
          isCompact: false,
          h: estimateCardHeight(ob)
        });
      }

      return { items, hiddenToPillId, dockedBranchIds };
    }

    /**
     * Compute pixel-locked block & card rects plus SVG edge paths for `vertical` or `spatial` layout.
     * Supports `'spine' | 'full'` detail mode, side-attached branch clusters, and bottom Outcome card.
     */
    function itemCardIds(item) {
      if (!item) return [];
      if (item.itemKind === 'fold-pill') return item.hiddenCardIds || [];
      if (item.itemKind === 'card' && item.card && item.card.id) return [item.card.id];
      return [];
    }

    function hasLabeledLinkBetweenItems(a, b, labeledEdgePairs) {
      if (!labeledEdgePairs || labeledEdgePairs.size === 0) return false;
      const idsA = itemCardIds(a);
      const idsB = itemCardIds(b);
      for (let i = 0; i < idsA.length; i += 1) {
        for (let j = 0; j < idsB.length; j += 1) {
          if (labeledEdgePairs.has(`${idsA[i]}->${idsB[j]}`)) return true;
        }
      }
      return false;
    }

    function computeBoardLayout(boardVm, opts = {}) {
      const vw = Number(opts && opts.viewportW) || 380;
      const vh = Number(opts && opts.viewportH) || 0;
      const isGlobal = Boolean(boardVm && boardVm.boardKind === 'global');
      const requested = opts && opts.mode;
      const mode =
        requested === 'vertical' || requested === 'spatial'
          ? requested
          : vw >= SPATIAL_BREAKPOINT_W
            ? 'spatial'
            : 'vertical';
      const detailMode = opts && opts.detailMode === 'spine' ? 'spine' : 'full';
      const expandedClusters = toIdSet(opts && opts.expandedClusters);
      const collapsedBlockIds = toIdSet(opts && opts.collapsedBlockIds);
      const forceExpandIds = toIdSet(opts && opts.forceExpandCardIds);
      const includeOutcome = Boolean(opts && opts.includeOutcome);

      const vmBlocks = boardVm && Array.isArray(boardVm.blocks) ? boardVm.blocks : [];
      const vmCards = boardVm && Array.isArray(boardVm.cards) ? boardVm.cards : [];
      const vmEdges = boardVm && Array.isArray(boardVm.edges) ? boardVm.edges : [];
      const cardById = {};
      for (const c of vmCards) {
        if (c && c.id) cardById[c.id] = c;
      }

      if (vmBlocks.length === 0 || vmCards.length === 0) {
        return {
          mode,
          detailMode,
          cols: 1,
          width: BLOCK_W + OUTER_PAD * 2,
          height: 160,
          contentBounds: { x: OUTER_PAD, y: OUTER_PAD, width: BLOCK_W, height: 112 },
          blocks: [],
          blockMap: {},
          cards: [],
          cardMap: {},
          edges: [],
          lineageEdges: [],
          foldPills: [],
          branchClusters: [],
          outcomeRect: null,
          activeBlockId: null,
          activeBlockRect: null,
          activeCardId: null,
          activeCardRect: null
        };
      }

      const labeledEdgePairs = new Set();
      for (const e of vmEdges) {
        if (e && e.isSemantic && e.label && e.fromNodeId && e.toNodeId) {
          labeledEdgePairs.add(`${e.fromNodeId}->${e.toNodeId}`);
          labeledEdgePairs.add(`${e.toNodeId}->${e.fromNodeId}`);
        }
      }

      const layoutBlocks = [];
      const blockRectMap = {};
      const layoutCards = [];
      const foldPills = [];
      const branchClusters = [];
      const cardMap = {};
      const pillMap = {};
      const hiddenToPillId = new Map();
      const hiddenToCollapsedBlockId = new Map();
      const dockedBranchIds = new Set();
      const blockItemOrder = {};
      const mainOrderIds = [];
      const mainOrderIndex = {};

      const blockPlans = vmBlocks.map((blk) => {
        const padTop = estimateBlockPadTop(blk, isGlobal);
        const hasForcedMatch = (blk.stepIds || []).some((sid) => forceExpandIds.has(sid));
        const isCollapsed = collapsedBlockIds.has(blk.id) && !hasForcedMatch;
        if (isCollapsed) {
          for (const sid of blk.stepIds || []) hiddenToCollapsedBlockId.set(sid, blk.id);
          return {
            blk,
            isCollapsed: true,
            padTop,
            items: [],
            gapAfter: [],
            height: Math.max(blk.summary ? COLLAPSED_BLOCK_H_SUMMARY : COLLAPSED_BLOCK_H_BASE, padTop + 26)
          };
        }
        const plan = buildBlockItems(blk, cardById, detailMode, expandedClusters, forceExpandIds);
        for (const [hid, pid] of plan.hiddenToPillId.entries()) hiddenToPillId.set(hid, pid);
        for (const bid of plan.dockedBranchIds) dockedBranchIds.add(bid);
        let innerH = 0;
        const gapAfter = [];
        for (let i = 0; i < plan.items.length; i += 1) {
          innerH += plan.items[i].h;
          if (i < plan.items.length - 1) {
            const cur = plan.items[i];
            const next = plan.items[i + 1];
            const isDockTight =
              next.itemKind === 'branch-cluster' ||
              (cur.itemKind === 'branch-cluster' && next.itemKind === 'branch-card') ||
              (cur.itemKind === 'branch-card' && next.itemKind === 'branch-card');
            const gap = isDockTight
              ? 6
              : hasLabeledLinkBetweenItems(cur, next, labeledEdgePairs)
                ? LABELED_CARD_GAP_Y
                : CARD_GAP_Y;
            gapAfter.push(gap);
            innerH += gap;
          } else {
            gapAfter.push(0);
          }
        }
        return {
          blk,
          isCollapsed: false,
          padTop,
          items: plan.items,
          gapAfter,
          height: padTop + Math.max(40, innerH) + BLOCK_PAD_BOTTOM
        };
      });

      const placeBlockItems = (bp, bx, by) => {
        const blkRect = {
          ...bp.blk,
          isCollapsed: Boolean(bp.isCollapsed),
          x: bx,
          y: by,
          w: BLOCK_W,
          h: bp.height
        };
        layoutBlocks.push(blkRect);
        blockRectMap[blkRect.id] = blkRect;
        blockItemOrder[blkRect.id] = [];
        if (bp.isCollapsed) {
          mainOrderIndex[blkRect.id] = mainOrderIds.length;
          mainOrderIds.push(blkRect.id);
          return;
        }

        let curY = by + bp.padTop;
        const baseCardX = bx + BLOCK_PAD_X;
        for (let i = 0; i < bp.items.length; i += 1) {
          const it = bp.items[i];
          if (it.itemKind === 'fold-pill') {
            const pill = {
              id: it.id,
              kind: 'fold-pill',
              blockId: it.blockId,
              hiddenCardIds: it.hiddenCardIds,
              count: it.count,
              titles: it.titles,
              x: baseCardX,
              y: curY,
              w: CARD_W,
              h: it.h
            };
            foldPills.push(pill);
            pillMap[pill.id] = pill;
            blockItemOrder[blkRect.id].push(pill.id);
            mainOrderIndex[pill.id] = mainOrderIds.length;
            mainOrderIds.push(pill.id);
          } else if (it.itemKind === 'branch-cluster') {
            const pRect = cardMap[it.parentNodeId];
            const cx = baseCardX + 14;
            const cw = CARD_W - 14;
            const connectorPath = pRect
              ? `M${(baseCardX + 6).toFixed(1)} ${(pRect.y + pRect.h).toFixed(1)}L${(baseCardX + 6).toFixed(1)} ${(curY + it.h / 2).toFixed(1)}L${cx.toFixed(1)} ${(curY + it.h / 2).toFixed(1)}`
              : '';
            branchClusters.push({
              id: it.id,
              kind: 'branch-cluster',
              parentNodeId: it.parentNodeId,
              blockId: it.blockId,
              branches: it.branches,
              count: it.count,
              activeCount: it.activeCount,
              errorCount: it.errorCount,
              doneCount: it.doneCount,
              expanded: it.expanded,
              x: cx,
              y: curY,
              w: cw,
              h: it.h,
              connectorPath
            });
          } else if (it.itemKind === 'branch-card') {
            const cx = baseCardX + 14;
            const cw = CARD_W - 14;
            const rect = {
              ...it.card,
              isMiniBranch: true,
              x: cx,
              y: curY,
              w: cw,
              h: it.h,
              connectorPath: `M${(baseCardX + 6).toFixed(1)} ${(curY - 8).toFixed(1)}L${(baseCardX + 6).toFixed(1)} ${(curY + it.h / 2).toFixed(1)}L${cx.toFixed(1)} ${(curY + it.h / 2).toFixed(1)}`
            };
            layoutCards.push(rect);
            cardMap[it.card.id] = rect;
          } else {
            const rect = {
              ...it.card,
              isCompact: Boolean(it.isCompact),
              x: baseCardX,
              y: curY,
              w: CARD_W,
              h: it.h
            };
            layoutCards.push(rect);
            cardMap[it.card.id] = rect;
            if (!it.card.isBranch) {
              blockItemOrder[blkRect.id].push(it.card.id);
              mainOrderIndex[it.card.id] = mainOrderIds.length;
              mainOrderIds.push(it.card.id);
            }
          }
          curY += it.h + (bp.gapAfter[i] || 0);
        }
      };

      let maxRight = OUTER_PAD + BLOCK_W;
      let maxBottom = OUTER_PAD;
      let chosenCols = 1;
      let chosenOutcomeRect = null;

      if (mode === 'vertical') {
        let curY = OUTER_PAD;
        for (const bp of blockPlans) {
          placeBlockItems(bp, OUTER_PAD, curY);
          curY += bp.height + BLOCK_GAP_Y;
          maxRight = Math.max(maxRight, OUTER_PAD + BLOCK_W);
          maxBottom = Math.max(maxBottom, curY - BLOCK_GAP_Y);
        }
        if (includeOutcome && boardVm && boardVm.outcome) {
          const outH = estimateOutcomeHeight(boardVm.outcome, BLOCK_W);
          chosenOutcomeRect = {
            x: OUTER_PAD,
            y: maxBottom + BLOCK_GAP_Y,
            w: BLOCK_W,
            h: outH
          };
          maxRight = Math.max(maxRight, chosenOutcomeRect.x + chosenOutcomeRect.w);
          maxBottom = Math.max(maxBottom, chosenOutcomeRect.y + chosenOutcomeRect.h);
        }
      } else {
        const blockOfCard = new Map();
        const orderByBlock = {};
        for (const bp of blockPlans) {
          for (const sid of bp.blk.stepIds || []) blockOfCard.set(sid, bp.blk.id);
          if (bp.isCollapsed) {
            orderByBlock[bp.blk.id] = [];
            continue;
          }
          const ord = [];
          for (const it of bp.items) {
            if (it.itemKind === 'fold-pill') ord.push({ id: it.id, ids: it.hiddenCardIds || [] });
            else if (it.itemKind === 'card' && it.card && !it.card.isBranch) ord.push({ id: it.card.id, ids: [it.card.id] });
          }
          orderByBlock[bp.blk.id] = ord;
        }

        const planSpatialGrid = (cols) => {
          const colY = new Array(cols).fill(OUTER_PAD);
          const colCount = new Array(cols).fill(0);
          const assignments = [];
          for (let idx = 0; idx < blockPlans.length; idx += 1) {
            const bp = blockPlans[idx];
            let col;
            if (isGlobal && idx >= cols) {
              col = 0;
              for (let c = 1; c < cols; c += 1) {
                if (colY[c] < colY[col]) col = c;
              }
            } else {
              col = idx % cols;
            }
            const by = colCount[col] > 0 ? colY[col] + BLOCK_GAP_Y : colY[col];
            assignments.push({ bp, col, by, idx });
            colY[col] = by + bp.height;
            colCount[col] += 1;
          }

          const colSkipEdges = new Array(cols).fill(0);
          const colSkipLabeled = new Array(cols).fill(false);
          for (const a of assignments) {
            if (a.bp.isCollapsed) continue;
            const ord = orderByBlock[a.bp.blk.id] || [];
            const posOf = (nid) => ord.findIndex((entry) => entry.ids.includes(nid));
            for (const e of vmEdges) {
              if (blockOfCard.get(e.fromNodeId) !== a.bp.blk.id || blockOfCard.get(e.toNodeId) !== a.bp.blk.id) continue;
              if (e.type === 'branches_to' && dockedBranchIds.has(e.toNodeId)) continue;
              const fi = posOf(e.fromNodeId);
              const ti = posOf(e.toNodeId);
              if (fi >= 0 && ti >= 0 && fi !== ti && ti !== fi + 1) {
                colSkipEdges[a.col] += 1;
                if (e.isSemantic && e.label) colSkipLabeled[a.col] = true;
              }
            }
          }

          const colX = new Array(cols).fill(OUTER_PAD);
          for (let col = 1; col < cols; col += 1) {
            const prevSkips = colSkipEdges[col - 1];
            const gap = prevSkips > 0
              ? Math.max(BLOCK_GAP_X, (colSkipLabeled[col - 1] ? 148 : 56) + Math.min(prevSkips - 1, 3) * 16)
              : BLOCK_GAP_X;
            colX[col] = colX[col - 1] + BLOCK_W + gap;
          }

          const blocksRight = colX[cols - 1] + BLOCK_W;
          const lastColSkips = colSkipEdges[cols - 1];
          const trailingGutter = lastColSkips > 0
            ? (colSkipLabeled[cols - 1] ? 120 : 56) + Math.min(lastColSkips - 1, 3) * 16
            : 0;
          const baseW = (blocksRight - OUTER_PAD) + trailingGutter;
          const baseH = Math.max(...colY, OUTER_PAD + 66) - OUTER_PAD;

          const outcomeCands = [];
          if (includeOutcome && boardVm && boardVm.outcome) {
            let shortCol = cols - 1;
            for (let c = cols - 2; c >= 0; c -= 1) {
              if (colY[c] < colY[shortCol] - 8) shortCol = c;
            }
            const colOutY = colCount[shortCol] > 0 ? colY[shortCol] + BLOCK_GAP_Y : colY[shortCol];
            const colOutH = estimateOutcomeHeight(boardVm.outcome, BLOCK_W);
            outcomeCands.push({
              rect: { x: colX[shortCol], y: colOutY, w: BLOCK_W, h: colOutH },
              cw: baseW,
              ch: Math.max(baseH, colOutY + colOutH - OUTER_PAD)
            });

            if (blockPlans.length <= cols && cols < SPATIAL_MAX_COLS) {
              const rightGap = lastColSkips > 0
                ? Math.max(BLOCK_GAP_X, (colSkipLabeled[cols - 1] ? 148 : 56) + Math.min(lastColSkips - 1, 3) * 16)
                : BLOCK_GAP_X;
              const sideX = blocksRight + rightGap;
              const sideH = estimateOutcomeHeight(boardVm.outcome, BLOCK_W);
              outcomeCands.push({
                rect: { x: sideX, y: OUTER_PAD, w: BLOCK_W, h: sideH },
                cw: Math.max(baseW, sideX + BLOCK_W - OUTER_PAD),
                ch: Math.max(baseH, sideH)
              });
            }

            const spanW = Math.min(Math.max(BLOCK_W, blocksRight - OUTER_PAD), BLOCK_W * 3 + BLOCK_GAP_X * 2);
            const botY = OUTER_PAD + baseH + BLOCK_GAP_Y;
            const botH = estimateOutcomeHeight(boardVm.outcome, spanW);
            outcomeCands.push({
              rect: { x: OUTER_PAD, y: botY, w: spanW, h: botH },
              cw: Math.max(baseW, spanW),
              ch: baseH + BLOCK_GAP_Y + botH
            });
          }

          return { cols, assignments, colX, baseW, baseH, outcomeCands };
        };

        let selectedPlan = null;
        let selectedOutcome = null;

        if (vh > 40) {
          const estSafeTop = vw > 780 ? 54 : vw > 420 ? 80 : 72;
          const estSafeBot = vw > 420 ? 58 : 48;
          const estSafeX = vw > 420 ? 16 : 12;
          const availW = Math.max(200, vw - estSafeX * 2);
          const availH = Math.max(160, vh - estSafeTop - estSafeBot);
          const minCols = blockPlans.length >= 2 ? 2 : 1;
          const maxCols = Math.min(
            blockPlans.length,
            Math.max(SPATIAL_COLS, Math.min(SPATIAL_MAX_COLS, Math.floor((availW + BLOCK_GAP_X) / (BLOCK_W * 0.55))))
          );
          let bestScore = -Infinity;
          for (let cols = minCols; cols <= Math.max(minCols, maxCols); cols += 1) {
            const plan = planSpatialGrid(cols);
            const cands = plan.outcomeCands.length > 0
              ? plan.outcomeCands
              : [{ rect: null, cw: plan.baseW, ch: plan.baseH }];
            for (const cand of cands) {
              const rawZ = Math.min(availW / Math.max(1, cand.cw), availH / Math.max(1, cand.ch));
              const z = clamp(rawZ, 0.45, 1.25);
              const covW = Math.min(1, (cand.cw * z) / availW);
              const covH = Math.min(1, (cand.ch * z) / availH);
              const areaFill = covW * covH;
              const overflow = Math.max(1, (cand.cw * z) / availW) * Math.max(1, (cand.ch * z) / availH);
              const lodBonus = z >= 0.68 ? 0.06 : 0;
              const score = z * 0.65 + areaFill * 0.45 + lodBonus - (overflow - 1) * 0.6;
              if (score > bestScore) {
                bestScore = score;
                selectedPlan = plan;
                selectedOutcome = cand.rect;
              }
            }
          }
        } else {
          const legacyCols = Math.min(SPATIAL_COLS, Math.max(1, blockPlans.length));
          selectedPlan = planSpatialGrid(legacyCols);
          if (selectedPlan.outcomeCands.length > 0) {
            const colCand = selectedPlan.outcomeCands[0];
            const botCand = selectedPlan.outcomeCands[selectedPlan.outcomeCands.length - 1];
            selectedOutcome = colCand.ch <= selectedPlan.baseH ? colCand.rect : botCand.rect;
          }
        }

        chosenCols = selectedPlan.cols;
        for (const a of selectedPlan.assignments) {
          const bx = selectedPlan.colX[a.col];
          placeBlockItems(a.bp, bx, a.by);
          maxRight = Math.max(maxRight, bx + BLOCK_W);
          maxBottom = Math.max(maxBottom, a.by + a.bp.height);
        }
        if (selectedOutcome) {
          chosenOutcomeRect = selectedOutcome;
          maxRight = Math.max(maxRight, chosenOutcomeRect.x + chosenOutcomeRect.w);
          maxBottom = Math.max(maxBottom, chosenOutcomeRect.y + chosenOutcomeRect.h);
        }
      }

      const resolveEdgeRect = (nodeId) => {
        if (cardMap[nodeId]) return { id: nodeId, rect: cardMap[nodeId], blockId: cardMap[nodeId].blockId };
        const pid = hiddenToPillId.get(nodeId);
        if (pid && pillMap[pid]) return { id: pid, rect: pillMap[pid], blockId: pillMap[pid].blockId };
        const cbid = hiddenToCollapsedBlockId.get(nodeId);
        if (cbid && blockRectMap[cbid]) return { id: cbid, rect: blockRectMap[cbid], blockId: cbid };
        return null;
      };

      const dedupedEdges = new Map();
      for (const e of vmEdges) {
        if (e.type === 'branches_to' && dockedBranchIds.has(e.toNodeId)) continue;
        const fromHit = resolveEdgeRect(e.fromNodeId);
        const toHit = resolveEdgeRect(e.toNodeId);
        if (!fromHit || !toHit || fromHit.id === toHit.id) continue;
        const pairKey = `${fromHit.id}->${toHit.id}`;
        const prev = dedupedEdges.get(pairKey);
        if (!prev) {
          dedupedEdges.set(pairKey, { e, fromHit, toHit });
        } else if ((e.isSemantic && !prev.e.isSemantic) || (e.isSemantic && e.label && !prev.e.label)) {
          dedupedEdges.set(pairKey, { e, fromHit, toHit });
        }
      }

      const laneIntervals = [];
      const blockLaneIntervals = {};
      const blockRight = OUTER_PAD + BLOCK_W;
      let maxLaneX = maxRight;
      const layoutEdges = [];
      const spatialObstacles = mode === 'spatial' ? [...layoutCards, ...foldPills, ...branchClusters] : [];

      for (const { e, fromHit, toHit } of dedupedEdges.values()) {
        const fromRect = fromHit.rect;
        const toRect = toHit.rect;
        let routed;
        const sameBlock = Boolean(fromHit.blockId && fromHit.blockId === toHit.blockId);
        if (sameBlock) {
          const order = blockItemOrder[fromHit.blockId] || [];
          const fIdx = order.indexOf(fromHit.id);
          const tIdx = order.indexOf(toHit.id);
          const isDirectInBlock = fIdx >= 0 && tIdx === fIdx + 1 && toRect.y >= fromRect.y + fromRect.h;
          if (isDirectInBlock) {
            routed = routeVerticalDirectEdge(fromRect, toRect);
          } else if (mode === 'vertical') {
            const laneIdx = allocateDetourLane(
              laneIntervals,
              fromRect.y + fromRect.h / 2,
              toRect.y + toRect.h / 2
            );
            routed = routeVerticalDetourEdge(fromRect, toRect, laneIdx, blockRight);
            maxLaneX = Math.max(maxLaneX, blockRight + LANE_OFFSET_BASE + laneIdx * LANE_STEP + 18);
          } else {
            const bid = fromHit.blockId;
            if (!blockLaneIntervals[bid]) blockLaneIntervals[bid] = [];
            const blkRect = blockRectMap[bid];
            const laneIdx = allocateDetourLane(
              blockLaneIntervals[bid],
              fromRect.y + fromRect.h / 2,
              toRect.y + toRect.h / 2
            );
            const laneOpts = { base: 20, step: 16 };
            const rightEdge = blkRect ? blkRect.x + blkRect.w : Math.max(fromRect.x + fromRect.w, toRect.x + toRect.w);
            routed = routeVerticalDetourEdge(fromRect, toRect, laneIdx, rightEdge, laneOpts);
            maxLaneX = Math.max(maxLaneX, rightEdge + laneOpts.base + laneIdx * laneOpts.step + 18);
          }
        } else if (mode === 'vertical') {
          const fromIdx = mainOrderIndex[fromHit.id];
          const toIdx = mainOrderIndex[toHit.id];
          const isDirectSpineForward =
            Number.isInteger(fromIdx) &&
            Number.isInteger(toIdx) &&
            toIdx === fromIdx + 1 &&
            toRect.y >= fromRect.y + fromRect.h;
          if (isDirectSpineForward) {
            routed = routeVerticalDirectEdge(fromRect, toRect);
          } else {
            const laneIdx = allocateDetourLane(
              laneIntervals,
              fromRect.y + fromRect.h / 2,
              toRect.y + toRect.h / 2
            );
            routed = routeVerticalDetourEdge(fromRect, toRect, laneIdx, blockRight);
            maxLaneX = Math.max(maxLaneX, blockRight + LANE_OFFSET_BASE + laneIdx * LANE_STEP + 18);
          }
        } else {
          routed = routeSpatialEdge(fromRect, toRect, spatialObstacles);
        }

        if (routed && routed.lane >= 0 && e.isSemantic && e.label) {
          maxLaneX = Math.max(maxLaneX, routed.labelPos.x + estimateDetourLabelWidth(e.label) + 6);
        }

        layoutEdges.push({
          ...e,
          fromNodeId: fromHit.id,
          toNodeId: toHit.id,
          ...routed
        });
      }

      const outcomeRect = chosenOutcomeRect;

      let cbMinX = Infinity;
      let cbMinY = Infinity;
      let cbMaxX = -Infinity;
      let cbMaxY = -Infinity;
      for (const b of layoutBlocks) {
        if (b.x < cbMinX) cbMinX = b.x;
        if (b.y < cbMinY) cbMinY = b.y;
        if (b.x + b.w > cbMaxX) cbMaxX = b.x + b.w;
        if (b.y + b.h > cbMaxY) cbMaxY = b.y + b.h;
      }
      if (outcomeRect) {
        if (outcomeRect.x < cbMinX) cbMinX = outcomeRect.x;
        if (outcomeRect.y < cbMinY) cbMinY = outcomeRect.y;
        if (outcomeRect.x + outcomeRect.w > cbMaxX) cbMaxX = outcomeRect.x + outcomeRect.w;
        if (outcomeRect.y + outcomeRect.h > cbMaxY) cbMaxY = outcomeRect.y + outcomeRect.h;
      }
      for (const le of layoutEdges) {
        if (le.lane >= 0 && le.labelPos) {
          const edgeX = le.isSemantic && le.label
            ? le.labelPos.x + estimateDetourLabelWidth(le.label) + 6
            : le.labelPos.x + 12;
          if (edgeX > cbMaxX) cbMaxX = edgeX;
        }
      }
      const contentBounds = Number.isFinite(cbMinX)
        ? {
            x: Math.floor(cbMinX),
            y: Math.floor(cbMinY),
            width: Math.max(1, Math.ceil(cbMaxX - cbMinX)),
            height: Math.max(1, Math.ceil(cbMaxY - cbMinY))
          }
        : { x: OUTER_PAD, y: OUTER_PAD, width: BLOCK_W, height: 112 };

      const activeBlockId = (boardVm && boardVm.activeBlockId) || (layoutBlocks.length > 0 ? layoutBlocks[layoutBlocks.length - 1].id : null);
      const activeBlockRect = layoutBlocks.find((b) => b.id === activeBlockId) || layoutBlocks[layoutBlocks.length - 1] || null;
      const activeCardId = (boardVm && boardVm.activeCardId) || null;
      const activeCardRect = activeCardId && cardMap[activeCardId] ? cardMap[activeCardId] : null;

      return {
        mode,
        detailMode,
        cols: chosenCols,
        width: Math.ceil(Math.max(maxRight, maxLaneX) + OUTER_PAD),
        height: Math.ceil(maxBottom + OUTER_PAD),
        contentBounds,
        blocks: layoutBlocks,
        blockMap: blockRectMap,
        cards: layoutCards,
        cardMap,
        edges: layoutEdges,
        // Dock connectors replace drawn edges, but selection still needs the delegation chain.
        lineageEdges: layoutEdges.concat(vmEdges.filter(e => e.type === 'branches_to' && dockedBranchIds.has(e.toNodeId) && cardMap[e.toNodeId])),
        foldPills,
        branchClusters,
        outcomeRect,
        activeBlockId,
        activeBlockRect,
        activeCardId,
        activeCardRect
      };
    }

    function escapeMermaidLabel(text) {
      return String(text || '')
        .replace(/\r?\n/g, ' ')
        .replace(/"/g, "'")
        .replace(/[[\]{}()]/g, '')
        .trim()
        .slice(0, 60);
    }

    function getLayoutExportLabels(zh) {
      const code = zh ? 'zh' : 'en';
      const d = typeof localeDictStore !== 'undefined' ? localeDictStore.get(code) : null;
      const pDom = typeof localeDictStore !== 'undefined' ? localeDictStore.getDomain(code, 'phase') : null;
      if (d && d.mdMermaidEmpty) {
        return {
          mermaidEmpty: d.mdMermaidEmpty,
          stageDefault: d.boardStageDefault,
          stageFallback: (n) => formatTpl(d.boardStageFallback, { n }),
          phaseLabel: (key) => (pDom && pDom[String(key || '')]) || (zh ? { explore: '探索', hypothesize: '假设', pivot: '转向', build: '实现', verify: '验证', decide: '定论' }[key] : { explore: 'Explore', hypothesize: 'Hypothesize', pivot: 'Pivot', build: 'Build', verify: 'Verify', decide: 'Decide' }[key]) || String(key || ''),
          keySteps: d.mdKeySteps,
          supersededTag: d.mdSupersededTag,
          whyShort: d.boardWhyShort,
          files: d.mdFiles,
          openItems: d.mdOpenItems,
          outcomeTitle: d.mdOutcomeTitle,
          keyPivots: d.mdKeyPivots,
          finalDecisions: d.mdFinalDecisions,
          deliverables: d.mdDeliverables,
          refs: d.mdRefs,
          modifiedFiles: (n) => formatTpl(d.mdModifiedFiles, { n }),
          verification: d.mdVerification,
          stale: d.stale,
          openSection: d.mdOpenSection
        };
      }
      const fallbackZh = { explore: '探索', hypothesize: '假设', pivot: '转向', build: '实现', verify: '验证', decide: '定论' };
      const fallbackEn = { explore: 'Explore', hypothesize: 'Hypothesize', pivot: 'Pivot', build: 'Build', verify: 'Verify', decide: 'Decide' };
      return {
        mermaidEmpty: zh ? '暂无思维链节点' : 'No thought-chain nodes yet',
        stageDefault: zh ? '阶段' : 'Stage',
        stageFallback: (n) => (zh ? `阶段 ${n}` : `Stage ${n}`),
        phaseLabel: (key) => (zh ? fallbackZh[String(key || '')] : fallbackEn[String(key || '')]) || String(key || ''),
        keySteps: zh ? '关键推进' : 'Key Steps',
        supersededTag: zh ? '[已转向]' : '[Revised]',
        whyShort: zh ? '理由' : 'Why',
        files: zh ? '涉及文件' : 'Files',
        openItems: zh ? '待办 / 未决' : 'Open Items',
        outcomeTitle: zh ? '会话成果总账' : 'Session Outcome',
        keyPivots: zh ? '关键转向' : 'Key Pivots',
        finalDecisions: zh ? '最终定论' : 'Final Decisions',
        deliverables: zh ? '实质产出' : 'Deliverables',
        refs: zh ? '关联交付' : 'Refs',
        modifiedFiles: (n) => (zh ? `改动文件 (${n})` : `Modified files (${n})`),
        verification: zh ? '验证状态' : 'Verification',
        stale: zh ? '待复验' : 'stale',
        openSection: zh ? '未尽事项' : 'Open Items'
      };
    }

    function resolveLayoutBlockTitle(blk, idx, exp) {
      const raw = blk && blk.title ? String(blk.title).trim() : '';
      if (raw) return raw;
      const n = blk && blk.fallbackStageIndex > 0 ? blk.fallbackStageIndex : idx > 0 ? idx : 0;
      return n > 0 ? exp.stageFallback(n) : exp.stageDefault;
    }

    /**
     * Export a read-only board view model to valid Mermaid flowchart syntax.
     */
    function boardToMermaid(boardVm, lang = 'zh') {
      const zh = lang !== 'en';
      const exp = getLayoutExportLabels(zh);
      if (!boardVm || !Array.isArray(boardVm.cards) || boardVm.cards.length === 0) {
        return `flowchart TD\n  empty["${exp.mermaidEmpty}"]`;
      }
      const lines = ['flowchart TD'];
      const idMap = new Map();
      const cardById = new Map();

      boardVm.cards.forEach((c, idx) => {
        const safeId = `N${idx + 1}`;
        idMap.set(c.id, safeId);
        cardById.set(c.id, c);
      });

      const blocks = Array.isArray(boardVm.blocks) ? boardVm.blocks : [];
      const placed = new Set();

      blocks.forEach((blk, bIdx) => {
        const stepCards = (blk.stepIds || []).map((id) => cardById.get(id)).filter(Boolean);
        if (stepCards.length === 0) return;
        const baseTitle = resolveLayoutBlockTitle(blk, bIdx + 1, exp);
        const subLabel = escapeMermaidLabel(blk.turnRange ? `${baseTitle} ${blk.turnRange}` : baseTitle);
        lines.push(`  subgraph B${bIdx + 1}["${subLabel || exp.stageFallback(bIdx + 1)}"]`);
        for (const c of stepCards) {
          const mid = idMap.get(c.id);
          if (!mid) continue;
          placed.add(c.id);
          const prefix = c.isBranch ? '↳ ' : c.turn > 0 ? `#${c.turn} ` : '';
          const label = escapeMermaidLabel(`${prefix}${c.title}`);
          lines.push(`    ${mid}["${label}"]`);
        }
        lines.push('  end');
      });

      for (const c of boardVm.cards) {
        if (placed.has(c.id)) continue;
        const mid = idMap.get(c.id);
        const prefix = c.isBranch ? '↳ ' : c.turn > 0 ? `#${c.turn} ` : '';
        const label = escapeMermaidLabel(`${prefix}${c.title}`);
        lines.push(`  ${mid}["${label}"]`);
      }

      for (const e of boardVm.edges || []) {
        const from = idMap.get(e.fromNodeId);
        const to = idMap.get(e.toNodeId);
        if (!from || !to || from === to) continue;
        const cleanLabel = escapeMermaidLabel(e.label || '');
        const isDashed = e.type === 'pivots_to' || e.type === 'revises' || e.type === 'branches_to';
        if (isDashed) {
          lines.push(cleanLabel ? `  ${from} -. "${cleanLabel}" .-> ${to}` : `  ${from} -.-> ${to}`);
        } else {
          lines.push(cleanLabel ? `  ${from} -- "${cleanLabel}" --> ${to}` : `  ${from} --> ${to}`);
        }
      }

      return lines.join('\n');
    }

    /**
     * Format a single phase block into a concise Markdown handoff card for PRs, notes, or follow-up threads.
     */
    function blockToHandoffMarkdown(boardVm, blockId, lang = 'zh') {
      const zh = lang !== 'en';
      const exp = getLayoutExportLabels(zh);
      const blocks = (boardVm && Array.isArray(boardVm.blocks) && boardVm.blocks) || [];
      const cards = (boardVm && Array.isArray(boardVm.cards) && boardVm.cards) || [];
      const blkIdx = blocks.findIndex((b) => b && b.id === blockId);
      const blk = blkIdx >= 0 ? blocks[blkIdx] : null;
      if (!blk) return '';
      const cardById = new Map(cards.map((c) => [c.id, c]));
      const stepCards = (blk.stepIds || []).map((id) => cardById.get(id)).filter(Boolean);
      const phaseLbl = blk.phase ? exp.phaseLabel(blk.phase) : '';
      const blockTitle = resolveLayoutBlockTitle(blk, blkIdx + 1, exp);

      const lines = [];
      lines.push(`## ${phaseLbl ? `[${phaseLbl}] ` : ''}${blockTitle}${blk.turnRange ? ` (${blk.turnRange})` : ''}`);
      if (blk.summary) lines.push('', blk.summary);

      const keySteps = stepCards.filter((c) => !c.isBranch);
      if (keySteps.length > 0) {
        lines.push('', `### ${exp.keySteps}`);
        for (const c of keySteps) {
          const prefix = c.turn > 0 ? `#${c.turn} ` : '';
          const statusMark = c.isSuperseded ? ` ${exp.supersededTag}` : c.verifiedByCommand && !c.isStale ? ' [✓]' : '';
          const body = c.conclusion ? ` — ${c.conclusion}` : '';
          lines.push(`- **${prefix}${c.title}**${statusMark}${body}`);
          if (c.why) lines.push(`  - ${exp.whyShort}: ${c.why}`);
        }
      }

      const fileSet = new Set();
      const openSet = new Set();
      for (const c of stepCards) {
        for (const f of c.touchedFiles || []) fileSet.add(f);
        for (const o of c.openItems || []) openSet.add(o);
      }
      if (fileSet.size > 0) {
        lines.push('', `### ${exp.files}`, Array.from(fileSet).slice(0, 12).map((f) => `- \`${f}\``).join('\n'));
      }
      if (openSet.size > 0) {
        lines.push('', `### ${exp.openItems}`, Array.from(openSet).slice(0, 6).map((o) => `- [ ] ${o}`).join('\n'));
      }
      return lines.join('\n').trim();
    }

    /**
     * Format the entire session's Thought-Chain Outcome Ledger into Markdown.
     */
    function sessionOutcomeToMarkdown(boardVm, sessionTitle = '', lang = 'zh') {
      const zh = lang !== 'en';
      const exp = getLayoutExportLabels(zh);
      const title = String(sessionTitle || exp.outcomeTitle).trim();
      const outcome = boardVm && boardVm.outcome;
      const lines = [`# ${title}`];
      const goalText = String((boardVm && boardVm.goal) || (outcome && outcome.goal) || '').trim();
      if (goalText) lines.push('', `## ${zh ? '核心目标' : 'Original Goal'}`, '', goalText);
      if (boardVm && boardVm.summary) lines.push('', boardVm.summary);

      if (boardVm && Array.isArray(boardVm.pivots) && boardVm.pivots.length > 0) {
        lines.push('', `## ${exp.keyPivots}`);
        for (const p of boardVm.pivots) {
          const arrow = p.from && p.to ? `${p.from} → ${p.to}` : p.to || p.from;
          lines.push(`- **${arrow}**${p.reason ? ` — ${p.reason}` : ''}`);
        }
      }

      if (outcome && Array.isArray(outcome.decisions) && outcome.decisions.length > 0) {
        lines.push('', `## ${exp.finalDecisions}`);
        for (const d of outcome.decisions) {
          lines.push(`- **${d.turn > 0 ? `#${d.turn} ` : ''}${d.title}**${d.conclusion ? ` — ${d.conclusion}` : ''}`);
        }
      }

      if (outcome && (outcome.deliverableRefs.length > 0 || outcome.artifacts.length > 0 || outcome.files.length > 0)) {
        lines.push('', `## ${exp.deliverables}`);
        if (outcome.deliverableRefs.length > 0) {
          lines.push(`- ${exp.refs}: ${outcome.deliverableRefs.join(', ')}`);
        }
        for (const a of outcome.artifacts || []) {
          lines.push(`- [${a.kind}] ${a.label}${a.path ? ` (\`${a.path}\`)` : ''}`);
        }
        if (outcome.files.length > 0) {
          lines.push(`- ${exp.modifiedFiles(outcome.totalFilesCount)}: ${outcome.files.map((f) => `\`${f}\``).join(', ')}`);
        }
        if (outcome.verifiedCount > 0 || outcome.staleCount > 0) {
          lines.push(`- ${exp.verification}: ${outcome.verifiedCount} ✓${outcome.staleCount > 0 ? ` · ${outcome.staleCount} ${exp.stale}` : ''}`);
        }
      }

      if (outcome && Array.isArray(outcome.openItems) && outcome.openItems.length > 0) {
        lines.push('', `## ${exp.openSection}`);
        for (const o of outcome.openItems) {
          lines.push(`- [ ] ${o.turn > 0 ? `#${o.turn} ` : ''}${o.text}`);
        }
      }

      return lines.join('\n').trim();
    }

    function classifyCardTone(card) {
      if (!card || typeof card !== 'object') return 'neutral';
      const st = String(card.effectiveStatus || card.status || '').toUpperCase();
      if (card.isStale || st === 'ERRORED' || st === 'NEEDOK' || st === 'TOREVIEW') return 'attention';
      if (st === 'DOING') return 'active';
      if (st === 'DONE' || (card.verifiedByCommand && !card.isStale)) return 'ok';
      if (card.stepKind === 'pivot') return 'pivot';
      return 'neutral';
    }

    function computeLineageGraph(edges, targetId) {
      const tid = targetId ? String(targetId) : '';
      const upstreamNodes = new Set();
      const downstreamNodes = new Set();
      const lineageNodes = new Set(tid ? [tid] : []);
      const upstreamEdgeIds = new Set();
      const downstreamEdgeIds = new Set();
      const activeEdgeIds = new Set();
      if (!tid || !Array.isArray(edges) || edges.length === 0) {
        return { targetId: tid, upstreamNodes, downstreamNodes, lineageNodes, upstreamEdgeIds, downstreamEdgeIds, activeEdgeIds };
      }
      const incoming = new Map();
      const outgoing = new Map();
      for (let i = 0; i < edges.length; i += 1) {
        const e = edges[i];
        if (!e || !e.fromNodeId || !e.toNodeId) continue;
        if (!outgoing.has(e.fromNodeId)) outgoing.set(e.fromNodeId, []);
        outgoing.get(e.fromNodeId).push(e);
        if (!incoming.has(e.toNodeId)) incoming.set(e.toNodeId, []);
        incoming.get(e.toNodeId).push(e);
      }
      const upVisited = new Set([tid]);
      const upQueue = [tid];
      while (upQueue.length > 0) {
        const cur = upQueue.shift();
        const list = incoming.get(cur) || [];
        for (let i = 0; i < list.length; i += 1) {
          const e = list[i];
          if (e.id) { upstreamEdgeIds.add(e.id); activeEdgeIds.add(e.id); }
          const prev = e.fromNodeId;
          if (!upVisited.has(prev)) {
            upVisited.add(prev);
            upstreamNodes.add(prev);
            lineageNodes.add(prev);
            upQueue.push(prev);
          }
        }
      }
      const downVisited = new Set([tid]);
      const downQueue = [tid];
      while (downQueue.length > 0) {
        const cur = downQueue.shift();
        const list = outgoing.get(cur) || [];
        for (let i = 0; i < list.length; i += 1) {
          const e = list[i];
          if (e.id) { downstreamEdgeIds.add(e.id); activeEdgeIds.add(e.id); }
          const next = e.toNodeId;
          if (!downVisited.has(next)) {
            downVisited.add(next);
            downstreamNodes.add(next);
            lineageNodes.add(next);
            downQueue.push(next);
          }
        }
      }
      return { targetId: tid, upstreamNodes, downstreamNodes, lineageNodes, upstreamEdgeIds, downstreamEdgeIds, activeEdgeIds };
    }

    function buildScrubberTicks(layout, boardVm) {
      const vmCards = boardVm && Array.isArray(boardVm.cards) ? boardVm.cards : [];
      const vmCardById = new Map();
      for (let i = 0; i < vmCards.length; i += 1) {
        if (vmCards[i] && vmCards[i].id) vmCardById.set(vmCards[i].id, vmCards[i]);
      }
      const layBlocks = layout && Array.isArray(layout.blocks) ? layout.blocks : [];
      const layCards = layout && Array.isArray(layout.cards) ? layout.cards : [];
      const ordered = [];
      const seen = new Set();
      for (let i = 0; i < layBlocks.length; i += 1) {
        const blk = layBlocks[i];
        if (!blk) continue;
        if (!blk.isCollapsed) {
          const inBlock = layCards.filter((c) => c && c.blockId === blk.id);
          const primary = inBlock.filter((c) => !c.isMiniBranch);
          const picked = (primary.length > 0 ? primary : inBlock).slice().sort((a, b) => (a.y - b.y) || (a.x - b.x));
          for (let j = 0; j < picked.length; j += 1) {
            const c = picked[j];
            if (!seen.has(c.id)) { seen.add(c.id); ordered.push({ card: c, block: blk }); }
          }
        } else {
          const stepCards = (blk.stepIds || []).map((id) => vmCardById.get(id)).filter(Boolean);
          const lead = stepCards.find((c) => classifyCardTone(c) === 'attention') || stepCards.find((c) => classifyCardTone(c) === 'active') || stepCards[0];
          if (lead && !seen.has(lead.id)) { seen.add(lead.id); ordered.push({ card: lead, block: blk }); }
        }
      }
      if (ordered.length === 0 && layCards.length > 0) {
        const sorted = layCards.slice().sort((a, b) => (a.y - b.y) || (a.x - b.x));
        for (let i = 0; i < sorted.length; i += 1) {
          const c = sorted[i];
          if (!seen.has(c.id)) { seen.add(c.id); ordered.push({ card: c, block: layBlocks.find((b) => b && b.id === c.blockId) || null }); }
        }
      }
      return ordered.map(({ card, block }, index) => ({
        index,
        cardId: String(card.id),
        blockId: String((block && block.id) || card.blockId || ''),
        blockTitle: String((block && block.title) || ''),
        blockColorKey: String((block && block.colorKey) || 'gray'),
        turn: Number(card.turn) || 0,
        title: String(card.title || ''),
        conclusion: String(card.conclusion || ''),
        why: String(card.why || ''),
        effectiveStatus: String(card.effectiveStatus || card.status || 'TODO').toUpperCase(),
        stepKind: String(card.stepKind || ''),
        isGoal: card.stepKind === 'goal',
        stepColorKey: String(card.stepColorKey || 'gray'),
        isStale: Boolean(card.isStale),
        verifiedByCommand: Boolean(card.verifiedByCommand),
        touchedFilesCount: Array.isArray(card.touchedFiles) ? card.touchedFiles.length : 0,
        openItemsCount: Array.isArray(card.openItems) ? card.openItems.length : 0,
        isBranch: Boolean(card.isBranch),
        sourceSessionId: String(card.sourceSessionId || ''),
        sourceSessionTitle: String(card.sourceSessionTitle || ''),
        tone: classifyCardTone(card)
      }));
    }

    function buildSwitcherGroups(layout, boardVm) {
      const vmCards = boardVm && Array.isArray(boardVm.cards) ? boardVm.cards : [];
      const vmCardById = new Map();
      for (let i = 0; i < vmCards.length; i += 1) {
        if (vmCards[i] && vmCards[i].id) vmCardById.set(vmCards[i].id, vmCards[i]);
      }
      const vmBlocks = boardVm && Array.isArray(boardVm.blocks) ? boardVm.blocks : [];
      const vmBlockById = new Map();
      for (let i = 0; i < vmBlocks.length; i += 1) {
        if (vmBlocks[i] && vmBlocks[i].id) vmBlockById.set(vmBlocks[i].id, vmBlocks[i]);
      }
      const vmPivots = boardVm && Array.isArray(boardVm.pivots) ? boardVm.pivots : [];
      const pivotNodeIds = new Set();
      const pivotSessionIds = new Set();
      for (let i = 0; i < vmPivots.length; i += 1) {
        const p = vmPivots[i];
        if (!p || typeof p !== 'object') continue;
        if (p.nodeId) pivotNodeIds.add(String(p.nodeId));
        if (p.sessionId) pivotSessionIds.add(String(p.sessionId));
      }
      for (let i = 0; i < vmBlocks.length; i += 1) {
        const fps = vmBlocks[i] && Array.isArray(vmBlocks[i].flowPivots) ? vmBlocks[i].flowPivots : [];
        for (let j = 0; j < fps.length; j += 1) {
          if (fps[j] && fps[j].nodeId) pivotNodeIds.add(String(fps[j].nodeId));
        }
      }
      const layBlocks = layout && Array.isArray(layout.blocks) ? layout.blocks : [];
      const layCards = layout && Array.isArray(layout.cards) ? layout.cards : [];
      const groups = layBlocks.map((blk, index) => {
        const vmBlk = vmBlockById.get(blk.id) || blk;
        const stepCards = Array.isArray(blk.stepIds) && blk.stepIds.length > 0
          ? blk.stepIds.map((id) => vmCardById.get(id)).filter(Boolean)
          : layCards.filter((c) => c && c.blockId === blk.id);
        let doneCount = 0;
        let attentionCount = 0;
        let activeCount = 0;
        let openCount = 0;
        for (let i = 0; i < stepCards.length; i += 1) {
          const tone = classifyCardTone(stepCards[i]);
          if (tone === 'attention') attentionCount += 1;
          else if (tone === 'active') activeCount += 1;
          else if (tone === 'ok') doneCount += 1;
          else openCount += 1;
        }
        const rawTR = String(blk.turnRange || vmBlk.turnRange || '').trim();
        let turnDepth = Math.max(1, stepCards.length);
        let depthLabel = stepCards.length > 0 ? `${stepCards.length}t` : '';
        const mTurns = rawTR.match(/^(\d+)\s*t$/i);
        const mRange = rawTR.match(/^#(\d+)\s*[–-]\s*#?(\d+)$/);
        const mSingle = rawTR.match(/^#(\d+)$/);
        if (mTurns) {
          turnDepth = Math.max(1, Number(mTurns[1]));
          depthLabel = `${turnDepth}t`;
        } else if (mRange) {
          const lo = Number(mRange[1]);
          const hi = Number(mRange[2]);
          turnDepth = Math.max(stepCards.length, hi - lo + 1, 1);
          depthLabel = lo === hi ? `#${lo}` : `#${lo}–${hi}`;
        } else if (mSingle) {
          turnDepth = Math.max(stepCards.length, 1);
          depthLabel = `#${mSingle[1]}`;
        }
        const flowPivotIds = new Set();
        const blkFps = Array.isArray(vmBlk.flowPivots) ? vmBlk.flowPivots : [];
        for (let i = 0; i < blkFps.length; i += 1) {
          if (blkFps[i] && blkFps[i].nodeId) flowPivotIds.add(String(blkFps[i].nodeId));
        }
        const hasExplicitPivotCard = stepCards.some(
          (c) => c && (c.stepKind === 'pivot' || pivotNodeIds.has(String(c.id)) || flowPivotIds.has(String(c.id)))
        );
        const needsFallbackPivot =
          !hasExplicitPivotCard &&
          ((blk.sourceSessionId && pivotSessionIds.has(String(blk.sourceSessionId))) || flowPivotIds.size > 0);
        const fallbackPivotCard = needsFallbackPivot
          ? stepCards.find((c) => c && c.why) || stepCards[stepCards.length - 1] || null
          : null;
        const rawBeats = stepCards.map((c) => {
          const tone = classifyCardTone(c);
          const cid = String(c.id || '');
          const isPivot = c.stepKind === 'pivot' || pivotNodeIds.has(cid) || flowPivotIds.has(cid) || c === fallbackPivotCard;
          const isBlocker = tone === 'attention' || c.stepKind === 'blocker';
          const isGoal = c.stepKind === 'goal';
          const isDecision =
            c.stepKind === 'decision' ||
            (Array.isArray(c.decisionChoices) && c.decisionChoices.some((dc) => dc && dc.chosen));
          const isQuestion = c.stepKind === 'question' || c.stepKind === 'hypothesis' || (Boolean(c.question) && !c.conclusion);
          const kind = isBlocker ? 'blocker' : isPivot ? 'pivot' : isGoal ? 'goal' : isDecision ? 'decision' : isQuestion ? 'question' : 'dot';
          const branch = Boolean(c.isBranch || (Array.isArray(c.subagents) && c.subagents.length > 0));
          return {
            cardId: cid,
            turn: Number(c.turn) || 0,
            title: String(c.title || '').trim().slice(0, 64),
            kind,
            tone,
            branch
          };
        });
        let sampledBeats = rawBeats;
        if (rawBeats.length > 7) {
          const score = (b) => {
            if (b.kind === 'goal') return 5;
            if (b.kind === 'pivot') return 4;
            if (b.kind === 'blocker') return 3;
            if (b.kind === 'decision') return 2;
            if (b.branch) return 2;
            if (b.tone === 'active') return 1;
            return 0;
          };
          const midIdx = [];
          for (let i = 1; i < rawBeats.length - 1; i += 1) midIdx.push(i);
          midIdx.sort((a, b) => score(rawBeats[b]) - score(rawBeats[a]) || a - b);
          const picked = [0, ...midIdx.slice(0, 5), rawBeats.length - 1].sort((a, b) => a - b);
          sampledBeats = picked.map((i) => rawBeats[i]);
        }
        let baseY = 0.56;
        let pivotSeen = 0;
        const beats = sampledBeats.length > 0
          ? sampledBeats.map((b, bIdx) => {
              let y = baseY;
              if (b.kind === 'goal') {
                y = bIdx === 0 ? 0.36 : 0.26;
              } else if (b.kind === 'pivot') {
                pivotSeen += 1;
                y = pivotSeen % 2 === 1 ? 0.26 : 0.44;
                baseY = pivotSeen % 2 === 1 ? 0.34 : 0.48;
              } else if (b.kind === 'blocker') {
                y = Math.min(0.7, baseY + 0.14);
              }
              return { cardId: b.cardId, turn: b.turn, title: b.title, kind: b.kind, tone: b.tone, y: Math.round(y * 100) / 100, branch: b.branch };
            })
          : [{ cardId: '', turn: 0, title: '', kind: 'dot', tone: 'neutral', y: 0.52, branch: false }];
        const hasPivotBeat = beats.some((b) => b.kind === 'pivot');
        const statusTone = attentionCount > 0
          ? 'attention'
          : activeCount > 0 || Boolean(vmBlk.hasDoing) || vmBlk.bucket === 'active'
            ? 'active'
            : (hasPivotBeat && doneCount < stepCards.length) || blk.phase === 'pivot'
              ? 'pivot'
              : doneCount > 0 && (doneCount >= stepCards.length || vmBlk.bucket === 'settled')
                ? 'ok'
                : 'neutral';
        let miniRects = [];
        if (!blk.isCollapsed) {
          const visible = layCards.filter((c) => c && c.blockId === blk.id).slice(0, 10);
          const bw = Math.max(1, Number(blk.w) || BLOCK_W);
          const bh = Math.max(1, Number(blk.h) || 120);
          miniRects = visible.map((c) => ({
            x: clamp((Number(c.x) - Number(blk.x)) / bw, 0.04, 0.92),
            y: clamp((Number(c.y) - Number(blk.y)) / bh, 0.06, 0.9),
            w: clamp((Number(c.w) || 60) / bw, 0.16, 0.92),
            h: clamp((Number(c.h) || 24) / bh, 0.08, 0.42),
            tone: classifyCardTone(c)
          }));
        } else {
          const sample = stepCards.slice(0, 4);
          const n = Math.max(1, sample.length);
          const slotH = Math.min(0.18, 0.72 / n);
          const gap = n > 1 ? Math.min(0.06, (0.76 - slotH * n) / (n - 1)) : 0;
          const startY = Math.max(0.12, (1 - (slotH * n + gap * (n - 1))) / 2);
          miniRects = (sample.length > 0 ? sample : [{}]).map((c, j) => ({
            x: 0.08,
            y: clamp(startY + j * (slotH + gap), 0.08, 0.86),
            w: 0.84,
            h: clamp(slotH, 0.1, 0.24),
            tone: classifyCardTone(c)
          }));
        }
        const goalCard = stepCards.find((c) => c && c.stepKind === 'goal') || null;
        const groupGoal = String(vmBlk.goal || (goalCard && goalCard.title) || '').trim();
        const groupGoalCardId = String(vmBlk.goalCardId || (goalCard && goalCard.id) || '');
        return {
          blockId: String(blk.id),
          index,
          title: String(blk.title || ''),
          goal: groupGoal,
          goalCardId: groupGoalCardId,
          phase: String(blk.phase || ''),
          colorKey: String(blk.colorKey || 'gray'),
          isActive: Boolean(blk.isActive),
          isCollapsed: Boolean(blk.isCollapsed),
          sourceSessionId: String(blk.sourceSessionId || ''),
          workspaceName: String(blk.workspaceName || vmBlk.workspaceName || blk.summary || '').trim(),
          summary: String(blk.summary || ''),
          turnRange: String(blk.turnRange || ''),
          cardCount: stepCards.length,
          doneCount,
          attentionCount,
          activeCount,
          openCount,
          turnDepth,
          depthRatio: 1,
          depthLabel,
          statusTone,
          beats,
          miniRects
        };
      });
      const maxTurnDepth = Math.max(1, ...groups.map((g) => g.turnDepth));
      for (let i = 0; i < groups.length; i += 1) {
        groups[i].depthRatio = Math.round(clamp(groups[i].turnDepth / maxTurnDepth, 0.14, 1) * 1000) / 1000;
      }
      return groups;
    }

    return { ZOOM_MIN, ZOOM_MAX, CARD_W, BLOCK_W, boardPoint, zoomedAt, panned, fitted, fitWidth, fitBoardCamera, clampCamera, focusRect, getZoomTier, SEMANTIC_ZOOM_STEPS, SEMANTIC_ZOOM_BOUNDS, getSemanticZoomStep, isPointOnBoardContent, isHostFullscreenLike, getDistinctBlockGoal, estimateCardHeight, computeBoardLayout, boardToMermaid, blockToHandoffMarkdown, sessionOutcomeToMarkdown, computeLineageGraph, buildScrubberTicks, buildSwitcherGroups };
    })();

    // @mirror:start board-hud-model
    // Zero-import pure view-model & sparkline geometry helpers for the dark frosted Board HUD.
    // Shared across AGY, Codex, WorkBuddy (wrapped as window.__OUTLINE_BOARD_HUD_MODEL__) and mirrored verbatim in dsh/dsh-client.js.

    const HUD_TONE_COLORS = {
      attention: '#dc827e',
      active: '#80a9d8',
      ok: '#7eb598',
      pivot: '#e2a86b',
      goal: '#6ac2c6',
      question: '#9fb3c8',
      neutral: 'rgba(244,243,238,0.56)'
    };

    const HANDLE_HIT_WIDTH_PX = 44;
    const HANDLE_HIT_HEIGHT_PX = 13;
    const DOCK_HIDE_DELAY_MS = 280;
    const LEFT_RAIL_WIDTH_PX = 104;
    const LEFT_RAIL_OFFSET_PX = 12;

    function computeDockRevealState({
      handleHovered = false,
      hoveringDock = false,
      focusWithin = false,
      scrubDragging = false,
      zoomPopOpen = false
    } = {}) {
      return Boolean(handleHovered || hoveringDock || focusWithin || scrubDragging || zoomPopOpen);
    }

    function computeTopHudRevealState({
      handleHovered = false,
      hoveringTop = false,
      focusWithin = false,
      overviewSheetOpen = false
    } = {}) {
      return Boolean(handleHovered || hoveringTop || focusWithin || overviewSheetOpen);
    }

    function isPointInHandleZone(vpRect, clientX, clientY, edge = 'top') {
      if (!vpRect || !Number.isFinite(clientX) || !Number.isFinite(clientY)) return false;
      const centerX = vpRect.left + vpRect.width / 2;
      const halfW = HANDLE_HIT_WIDTH_PX / 2 + 4;
      if (Math.abs(clientX - centerX) > halfW) return false;
      const reachY = HANDLE_HIT_HEIGHT_PX + 4;
      if (edge === 'bottom') {
        return clientY <= vpRect.bottom && clientY >= vpRect.bottom - reachY;
      }
      return clientY >= vpRect.top && clientY <= vpRect.top + reachY;
    }

    function computeLeftRailTopOffset({
      viewportW = 0,
      topHudRevealed = false,
      cmdWidth = 0,
      cmdHeight = 0
    } = {}) {
      const vw = Math.max(0, Number(viewportW) || 0);
      const baseTop = vw > 0 && vw <= 420 ? 8 : 12;
      if (!topHudRevealed) return baseTop;
      const railLeft = vw > 0 && vw <= 420 ? 8 : 12;
      const effCmdW = cmdWidth > 0 ? cmdWidth : Math.min(680, Math.max(0, vw - baseTop * 2));
      const cmdLeftRel = vw > 0 ? (vw - effCmdW) / 2 : 0;
      if (cmdLeftRel >= railLeft + LEFT_RAIL_WIDTH_PX + 8) return baseTop;
      return baseTop + (cmdHeight > 0 ? Math.ceil(cmdHeight) : 40) + 8;
    }

    function computeLeftRailClearance(viewportW, measuredRailRightPx = 0) {
      const vw = Math.max(0, Number(viewportW) || 0);
      const raw = measuredRailRightPx > 0
        ? Math.ceil(measuredRailRightPx + 10)
        : LEFT_RAIL_OFFSET_PX + LEFT_RAIL_WIDTH_PX + 10;
      return vw > 0 ? Math.min(Math.round(vw * 0.42), raw) : raw;
    }

    function getHudToneColor(tone) {
      return HUD_TONE_COLORS[tone] || HUD_TONE_COLORS.neutral;
    }

    function getHudBeatColor(beat) {
      if (!beat) return HUD_TONE_COLORS.neutral;
      if (beat.kind === 'pivot') return HUD_TONE_COLORS.pivot;
      if (beat.kind === 'blocker' || beat.tone === 'attention') return HUD_TONE_COLORS.attention;
      if (beat.kind === 'goal') return HUD_TONE_COLORS.goal;
      if (beat.tone === 'active') return HUD_TONE_COLORS.active;
      if (beat.tone === 'ok') return HUD_TONE_COLORS.ok;
      if (beat.kind === 'question') return HUD_TONE_COLORS.question;
      return HUD_TONE_COLORS.neutral;
    }

    function getBeatKindLabel(kind, isZh) {
      if (kind === 'goal') return isZh ? '目标' : 'Goal';
      if (kind === 'pivot') return isZh ? '转向' : 'Pivot';
      if (kind === 'blocker') return isZh ? '阻塞' : 'Blocker';
      if (kind === 'decision') return isZh ? '定论' : 'Decision';
      if (kind === 'question') return isZh ? '提问' : 'Question';
      return isZh ? '推进' : 'Step';
    }

    function buildTrajectorySparklineModel(group, opts = {}) {
      const g = group && typeof group === 'object' ? group : {};
      const selectedCardId = opts && opts.selectedCardId ? String(opts.selectedCardId) : '';
      const fmtTurn = opts && typeof opts.formatTurn === 'function' ? opts.formatTurn : (t) => `#${t}`;
      const isZh = opts && opts.isZh !== undefined ? Boolean(opts.isZh) : true;
      const rawBeats = Array.isArray(g.beats) && g.beats.length > 0
        ? g.beats
        : [{ cardId: '', turn: 0, title: '', kind: 'dot', tone: 'neutral', y: 0.52, branch: false }];
      const n = rawBeats.length;
      const hitR = n >= 6 ? 4.8 : 6.0;
      const hasInteractiveBeat = rawBeats.some((b) => Boolean(b && b.cardId));
      const left = 10;
      const right = 70;
      const top = 7;
      const plotH = 28;
      const pts = rawBeats.map((b, i) => {
        const x = n === 1 ? 40 : left + (i / (n - 1)) * (right - left);
        const y = top + (typeof b.y === 'number' ? b.y : 0.52) * plotH;
        const tip = b && b.cardId
          ? [b.turn > 0 ? fmtTurn(b.turn) : '', getBeatKindLabel(b.kind, isZh), b.title || ''].filter(Boolean).join(' · ')
          : '';
        return {
          beat: b,
          x,
          y,
          color: getHudBeatColor(b),
          isSelected: Boolean(selectedCardId && b && b.cardId && selectedCardId === b.cardId),
          tip,
          branchX: Math.min(75, x + 2.8),
          branchY: Math.max(3.5, y - 7.2)
        };
      });
      const polyPath = n > 1
        ? pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
        : '';
      return {
        width: 80,
        height: 48,
        hitR,
        hasInteractiveBeat,
        polyPath,
        pts,
        depthW: Math.max(8, Math.round((Number(g.depthRatio) || 0.3) * 68)),
        barColor: getHudToneColor(g.statusTone || 'neutral'),
        depthLabel: String(g.depthLabel || '').trim()
      };
    }

    function formatTrajectoryThumbTitle(group, isZh) {
      const beats = group && Array.isArray(group.beats) ? group.beats : [];
      const pivotCount = beats.filter((b) => b && b.kind === 'pivot').length;
      const blockerCount = beats.filter((b) => b && b.kind === 'blocker').length;
      const hasBranch = beats.some((b) => b && b.branch);
      const parts = [];
      if (group && group.goal) {
        parts.push(`${isZh ? '目标' : 'Goal'}: ${String(group.goal).replace(/\s+/g, ' ').trim().slice(0, 48)}`);
      }
      if (group && group.depthLabel) parts.push(String(group.depthLabel));
      if (pivotCount > 0) parts.push(isZh ? `${pivotCount} 转向` : `${pivotCount} pivot${pivotCount > 1 ? 's' : ''}`);
      if (blockerCount > 0) parts.push(isZh ? `${blockerCount} 阻塞` : `${blockerCount} blocked`);
      if (hasBranch) parts.push(isZh ? '含子分支' : 'branch');
      return parts.join(' · ');
    }

    function buildOverviewPivotIndex({
      groups = [],
      pivots = [],
      layout = null,
      boardVm = null,
      isGlobal = false,
      filter = 'all'
    } = {}) {
      const cardBlockMap = new Map();
      if (layout && layout.cardMap) {
        for (const [cid, c] of Object.entries(layout.cardMap)) {
          if (c && c.blockId) cardBlockMap.set(cid, c.blockId);
        }
      }
      if (boardVm && Array.isArray(boardVm.cards)) {
        for (const c of boardVm.cards) {
          if (c && c.id && c.blockId && !cardBlockMap.has(c.id)) {
            cardBlockMap.set(c.id, c.blockId);
          }
        }
      }
      const pivotsByBlockId = new Map();
      const unmappedPivots = [];
      for (const p of Array.isArray(pivots) ? pivots : []) {
        if (!p) continue;
        let matched = null;
        if (isGlobal && p.sessionId) {
          matched = groups.find((g) => g.sourceSessionId && g.sourceSessionId === p.sessionId) || null;
        }
        if (!matched && p.nodeId) {
          const bid = cardBlockMap.get(p.nodeId);
          if (bid) matched = groups.find((g) => g.blockId === bid) || null;
        }
        if (matched) {
          let arr = pivotsByBlockId.get(matched.blockId);
          if (!arr) {
            arr = [];
            pivotsByBlockId.set(matched.blockId, arr);
          }
          arr.push(p);
        } else {
          unmappedPivots.push(p);
        }
      }
      let groupsWithPivotsCount = 0;
      for (const g of groups) {
        if ((pivotsByBlockId.get(g.blockId) || []).length > 0) groupsWithPivotsCount += 1;
      }
      const effectiveFilter = filter === 'pivots' && groupsWithPivotsCount > 0 ? 'pivots' : 'all';
      const visibleGroups = effectiveFilter === 'pivots'
        ? groups.filter((g) => (pivotsByBlockId.get(g.blockId) || []).length > 0)
        : groups;
      return { pivotsByBlockId, unmappedPivots, groupsWithPivotsCount, effectiveFilter, visibleGroups };
    }
    // @mirror:end board-hud-model

    // @mirror:start board-sound
    // Zero-import procedural Web Audio gear-click controller for 5-tier semantic board zoom.
    // Shared across AGY, Codex, WorkBuddy (wrapped as window.__OUTLINE_BOARD_SOUND__) and mirrored verbatim in dsh/dsh-client.js.

    const ZOOM_SOUND_STORAGE_KEY = 'outline-sidebar:board-zoom-sound';
    const ZOOM_SOUND_COOLDOWN_MS = 65;

    function createBoardZoomSoundController({
      storage = null,
      audioContextFactory = null,
      nowFn = () => Date.now()
    } = {}) {
      let enabled = true;
      if (storage && typeof storage.getItem === 'function') {
        try {
          const raw = storage.getItem(ZOOM_SOUND_STORAGE_KEY);
          if (raw === '0' || raw === 'false') enabled = false;
        } catch (_) {}
      }

      let lastStep = -1;
      let lastPlayedAt = 0;
      let audioCtx = null;
      let noiseBuffer = null;

      function resolveAudioContext() {
        if (audioCtx) return audioCtx;
        let ctx = null;
        if (typeof audioContextFactory === 'function') {
          try {
            ctx = audioContextFactory();
          } catch (_) {
            ctx = null;
          }
        } else if (typeof window !== 'undefined') {
          const Ctor = window.AudioContext || window.webkitAudioContext;
          if (typeof Ctor === 'function') {
            try {
              ctx = new Ctor();
            } catch (_) {
              ctx = null;
            }
          }
        }
        if (!ctx) return null;
        audioCtx = ctx;
        return audioCtx;
      }

      function ensureNoiseBuffer(ctx) {
        if (noiseBuffer) return noiseBuffer;
        if (typeof ctx.createBuffer !== 'function') return null;
        const sr = Number(ctx.sampleRate) || 44100;
        const len = Math.max(64, Math.round(sr * 0.024));
        const buf = ctx.createBuffer(1, len, sr);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i += 1) {
          const env = Math.exp((-i / len) * 6.5);
          data[i] = (Math.random() * 2 - 1) * env;
        }
        noiseBuffer = buf;
        return noiseBuffer;
      }

      function playGearClick(stepIndex = 2, direction = 1) {
        const ctx = resolveAudioContext();
        if (!ctx) return false;
        if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
          try {
            const res = ctx.resume();
            if (res && typeof res.catch === 'function') res.catch(() => {});
          } catch (_) {}
        }
        try {
          const t = Number(ctx.currentTime) || 0;
          const idx = Math.max(0, Math.min(4, Math.round(Number(stepIndex) || 0)));
          const up = direction >= 0;

          const master = ctx.createGain();
          master.gain.setValueAtTime(0.85, t);
          master.connect(ctx.destination);

          const buf = ensureNoiseBuffer(ctx);
          if (buf && typeof ctx.createBufferSource === 'function' && typeof ctx.createBiquadFilter === 'function') {
            const src = ctx.createBufferSource();
            src.buffer = buf;
            const filter = ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.Q.setValueAtTime(5.5, t);
            filter.frequency.setValueAtTime(up ? 2550 + idx * 165 : 2150 + idx * 130, t);
            const clickGain = ctx.createGain();
            clickGain.gain.setValueAtTime(0.0001, t);
            clickGain.gain.linearRampToValueAtTime(0.075, t + 0.0015);
            clickGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.019);
            src.connect(filter);
            filter.connect(clickGain);
            clickGain.connect(master);
            src.start(t);
            src.stop(t + 0.026);
          }

          if (typeof ctx.createOscillator === 'function') {
            const osc = ctx.createOscillator();
            osc.type = 'triangle';
            const startFreq = up ? 340 + idx * 32 : 290 + idx * 24;
            const endFreq = up ? 210 + idx * 18 : 155 + idx * 14;
            osc.frequency.setValueAtTime(startFreq, t);
            osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + 0.02);
            const bodyGain = ctx.createGain();
            bodyGain.gain.setValueAtTime(0.0001, t);
            bodyGain.gain.linearRampToValueAtTime(0.032, t + 0.0015);
            bodyGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.022);
            osc.connect(bodyGain);
            bodyGain.connect(master);
            osc.start(t);
            osc.stop(t + 0.026);
          }
          return true;
        } catch (_) {
          return false;
        }
      }

      function isEnabled() {
        return enabled;
      }

      function setEnabled(next) {
        enabled = Boolean(next);
        if (storage && typeof storage.setItem === 'function') {
          try {
            storage.setItem(ZOOM_SOUND_STORAGE_KEY, enabled ? '1' : '0');
          } catch (_) {}
        }
        return enabled;
      }

      function syncStep(zoom, getStepFn) {
        if (typeof getStepFn !== 'function') return lastStep;
        lastStep = getStepFn(zoom, -1);
        return lastStep;
      }

      function reset() {
        lastStep = -1;
      }

      function onUserZoom(zoom, getStepFn) {
        if (typeof getStepFn !== 'function') return false;
        const nextStep = getStepFn(zoom, lastStep);
        if (lastStep < 0) {
          lastStep = nextStep;
          return false;
        }
        if (nextStep === lastStep) return false;
        const dir = nextStep > lastStep ? 1 : -1;
        lastStep = nextStep;
        if (!enabled) return false;
        const now = nowFn();
        if (now - lastPlayedAt < ZOOM_SOUND_COOLDOWN_MS) return false;
        lastPlayedAt = now;
        return playGearClick(nextStep, dir);
      }

      function dispose() {
        if (audioCtx && typeof audioCtx.close === 'function') {
          try {
            const res = audioCtx.close();
            if (res && typeof res.catch === 'function') res.catch(() => {});
          } catch (_) {}
        }
        audioCtx = null;
        noiseBuffer = null;
      }

      return {
        isEnabled,
        setEnabled,
        syncStep,
        reset,
        playGearClick,
        onUserZoom,
        dispose
      };
    }
    // @mirror:end board-sound

    // @mirror:start board-export
    // Zero-import pure SVG/PNG/Markdown board exporter.
    // Shared across AGY, Codex, WorkBuddy (wrapped as window.__OUTLINE_BOARD_EXPORT__) and mirrored verbatim in dsh/dsh-client.js.

    function sanitizeExportBaseName(title, fallback = 'outline-board') {
      const cleaned = String(title || '')
        .replace(/`/g, '')
        .replace(/[\u0000-\u001f\u007f]/g, '')
        .replace(/[\\/:*?"<>|]+/g, ' ')
        .replace(/\s+/g, '-')
        .replace(/^\.+/, '')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 48);
      return cleaned || fallback;
    }

    function buildExportFilename(title, ext, now = new Date()) {
      const safeExt = String(ext || 'md').toLowerCase().replace(/[^a-z0-9]/g, '') || 'md';
      const d = now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();
      const pad2 = (n) => (n < 10 ? `0${n}` : String(n));
      const stamp = `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${pad2(d.getHours())}${pad2(d.getMinutes())}`;
      return `${sanitizeExportBaseName(title)}-${stamp}.${safeExt}`;
    }

    function boardToFullMarkdown(boardVm, opts = {}) {
      const zh = opts.lang !== 'en';
      const isGlobal = Boolean(boardVm && boardVm.boardKind === 'global');
      const defaultTitle = isGlobal ? (zh ? '全局白板' : 'Global Board') : (zh ? '思维白板' : 'Thought Board');
      const cleanTitle = String(opts.title || defaultTitle).replace(/`/g, '').replace(/\s+/g, ' ').trim() || defaultTitle;
      const mermaidText = typeof opts.mermaidText === 'string' ? opts.mermaidText.trim() : '';

      if (isGlobal) {
        let base = typeof opts.globalMarkdown === 'string' ? opts.globalMarkdown.trim() : '';
        if (base) {
          base = base.replace(/^#\s+.*$/m, () => `# ${cleanTitle}`);
        } else {
          const blocks = Array.isArray(boardVm && boardVm.blocks) ? boardVm.blocks : [];
          const cards = Array.isArray(boardVm && boardVm.cards) ? boardVm.cards : [];
          const cardById = new Map(cards.map((c) => [c.id, c]));
          const lines = [`# ${cleanTitle}`];
          if (boardVm.goal) {
            lines.push('', `## ${zh ? '核心目标' : 'Overarching Goal'}`, '', boardVm.goal);
          }
          if (boardVm.summary) {
            lines.push('', `## ${zh ? '判断演进' : 'Judgment Evolution'}`, '', boardVm.summary);
          }
          for (const blk of blocks) {
            lines.push('', `## ${blk.title}${blk.turnRange ? ` (${blk.turnRange})` : ''}`);
            for (const cid of blk.stepIds || []) {
              const c = cardById.get(cid);
              if (!c) continue;
              lines.push(`- ${c.turn > 0 ? `#${c.turn} ` : ''}${c.title}${c.conclusion ? ` — ${c.conclusion}` : ''}`);
            }
          }
          base = lines.join('\n');
        }
        if (mermaidText) {
          base += `\n\n## ${zh ? '思维链图' : 'Thought-Chain Diagram'}\n\n\`\`\`mermaid\n${mermaidText}\n\`\`\``;
        }
        return base.trim();
      }

      const lines = [`# ${cleanTitle}`];
      const vm = boardVm && typeof boardVm === 'object' ? boardVm : {};
      const blocks = Array.isArray(vm.blocks) ? vm.blocks : [];
      const cards = Array.isArray(vm.cards) ? vm.cards : [];
      const cardById = new Map(cards.map((c) => [c.id, c]));
      const phaseLabel = typeof opts.phaseLabel === 'function' ? opts.phaseLabel : (k) => String(k || '');

      const goalText = String(vm.goal || (vm.outcome && vm.outcome.goal) || '').trim();
      if (goalText) {
        lines.push('', `## ${zh ? '核心目标' : 'Original Goal'}`, '', goalText);
      }
      if (vm.summary) {
        lines.push('', vm.summary);
      }
      if (Array.isArray(vm.pivots) && vm.pivots.length > 0) {
        lines.push('', `## ${zh ? '关键转向' : 'Key Pivots'}`);
        for (const p of vm.pivots) {
          if (!p) continue;
          const arrow = p.from && p.to ? `${p.from} → ${p.to}` : p.to || p.from || '';
          if (!arrow && !p.reason) continue;
          lines.push(`- **${arrow || (zh ? '转向' : 'Pivot')}**${p.reason ? ` — ${p.reason}` : ''}`);
        }
      }

      if (blocks.length > 0) {
        lines.push('', `## ${zh ? '阶段与推进' : 'Stages & Steps'}`);
        for (let i = 0; i < blocks.length; i += 1) {
          const blk = blocks[i];
          if (!blk) continue;
          const pLbl = blk.phase ? phaseLabel(blk.phase) : '';
          const bTitle = blk.title || (zh ? `阶段 ${i + 1}` : `Stage ${i + 1}`);
          lines.push('', `### ${pLbl ? `[${pLbl}] ` : ''}${bTitle}${blk.turnRange ? ` (${blk.turnRange})` : ''}`);
          if (blk.summary) lines.push('', blk.summary);
          for (const cid of blk.stepIds || []) {
            const c = cardById.get(cid);
            if (!c) continue;
            const turnTag = c.isBranch ? '↳ ' : c.turn > 0 ? `#${c.turn} ` : '';
            const stMark = c.effectiveStatus ? ` [${c.effectiveStatus}]` : '';
            lines.push(`- **${turnTag}${c.title}**${stMark}${c.conclusion ? ` — ${c.conclusion}` : ''}`);
            for (const dc of Array.isArray(c.decisionChoices) ? c.decisionChoices : []) {
              if (!dc || !dc.chosen) continue;
              const rej = Array.isArray(dc.rejected) && dc.rejected.length > 0 ? ` (${zh ? '否决' : 'Rejected'}: ${dc.rejected.join(' / ')})` : '';
              lines.push(`  - ✓ ${dc.chosen}${rej}`);
            }
            if (c.why && !c.whyIsAutoDecision) {
              lines.push(`  - ${zh ? '理由' : 'Why'}: ${c.why}`);
            }
            for (const oi of Array.isArray(c.openItems) ? c.openItems : []) {
              lines.push(`  - [ ] ${oi}`);
            }
          }
        }
      }

      const outcome = vm.outcome;
      if (outcome) {
        const hasOut =
          (Array.isArray(outcome.decisions) && outcome.decisions.length > 0) ||
          (Array.isArray(outcome.files) && outcome.files.length > 0) ||
          (Array.isArray(outcome.openItems) && outcome.openItems.length > 0) ||
          (Array.isArray(outcome.deliverableRefs) && outcome.deliverableRefs.length > 0);
        if (hasOut) {
          lines.push('', `## ${zh ? '成果总账' : 'Session Outcome'}`);
          for (const d of outcome.decisions || []) {
            lines.push(`- **${d.turn > 0 ? `#${d.turn} ` : ''}${d.title}**${d.conclusion ? ` — ${d.conclusion}` : ''}`);
          }
          if (Array.isArray(outcome.deliverableRefs) && outcome.deliverableRefs.length > 0) {
            lines.push(`- ${zh ? '关联交付' : 'Refs'}: ${outcome.deliverableRefs.join(', ')}`);
          }
          if (Array.isArray(outcome.files) && outcome.files.length > 0) {
            lines.push(`- ${zh ? `改动文件 (${outcome.totalFilesCount || outcome.files.length})` : `Modified files (${outcome.totalFilesCount || outcome.files.length})`}: ${outcome.files.map((f) => `\`${f}\``).join(', ')}`);
          }
          for (const o of outcome.openItems || []) {
            lines.push(`- [ ] ${o.turn > 0 ? `#${o.turn} ` : ''}${o.text}`);
          }
        }
      }

      if (mermaidText) {
        lines.push('', `## ${zh ? '思维链图' : 'Thought-Chain Diagram'}`, '', '```mermaid', mermaidText, '```');
      }

      return lines.join('\n').trim();
    }

    function escapeXml(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
    }

    function charWidthPx(ch, fontSize) {
      const code = ch.charCodeAt(0);
      if (code > 0x7f) return fontSize * 0.96;
      if (/[ilI.,:;'!|()\[\] ]/.test(ch)) return fontSize * 0.34;
      if (/[mwMW]/.test(ch)) return fontSize * 0.82;
      if (/[A-Z]/.test(ch)) return fontSize * 0.66;
      return fontSize * 0.56;
    }

    function measureTextWidth(text, fontSize) {
      let w = 0;
      const s = String(text || '');
      for (let i = 0; i < s.length; i += 1) {
        w += charWidthPx(s[i], fontSize);
      }
      return w;
    }

    function wrapSvgLines(text, maxWidthPx, fontSize, maxLines = 10) {
      const clean = String(text || '').replace(/\s+/g, ' ').trim();
      if (!clean) return [];
      const cap = Math.max(24, Number(maxWidthPx) || 180);
      const lines = [];
      let cur = '';
      let curW = 0;
      for (let i = 0; i < clean.length; i += 1) {
        const ch = clean[i];
        const cw = charWidthPx(ch, fontSize);
        if (cur && curW + cw > cap) {
          if (lines.length + 1 >= maxLines) {
            lines.push(cur);
            return lines;
          }
          lines.push(cur.trimEnd());
          if (ch === ' ') {
            cur = '';
            curW = 0;
          } else {
            cur = ch;
            curW = cw;
          }
        } else {
          cur += ch;
          curW += cw;
        }
      }
      if (cur.trim()) lines.push(cur.trim());
      return lines;
    }

    const EXPORT_LIGHT_PALETTE = {
      surface: '#f7f5f0',
      cardBg: '#faf9f6',
      cardElevated: '#f1efe9',
      dot: 'rgba(24,24,23,0.12)',
      text: '#181817',
      textSecondary: '#575650',
      textMuted: '#78766e',
      border: '#dad7cd',
      borderStrong: '#c4c1b6',
      colors: {
        ink: { fg: '#343330', tint: '#eceae4', border: '#c5c2b9' },
        gray: { fg: '#6f6e68', tint: '#efefea', border: '#d2d0c7' },
        blue: { fg: '#466e9b', tint: '#edf2f7', border: '#adc0d4' },
        green: { fg: '#45775d', tint: '#edf3ef', border: '#aec4b7' },
        orange: { fg: '#a56426', tint: '#f6efe8', border: '#d8b796' },
        red: { fg: '#b24c4a', tint: '#f7eded', border: '#d9aeac' },
        violet: { fg: '#6c5b93', tint: '#f1eef6', border: '#c2b9d4' },
        yellow: { fg: '#8c7023', tint: '#f6f2e5', border: '#d6c697' },
        teal: { fg: '#1f6b70', tint: '#e8f2f2', border: '#9fc3c5' }
      },
      status: {
        TODO: '#5c86b4',
        DOING: '#c8635f',
        PAUSED: '#b39a3e',
        TOREVIEW: '#b39a3e',
        NEEDOK: '#bf7a45',
        ERRORED: '#93606b',
        DONE: '#629c7f',
        CANCELLED: '#a4a8ac'
      }
    };

    const EXPORT_DARK_PALETTE = {
      surface: '#191917',
      cardBg: '#22221f',
      cardElevated: '#2a2a26',
      dot: 'rgba(244,243,238,0.09)',
      text: '#f0efe9',
      textSecondary: '#b7b5ac',
      textMuted: '#8d8b83',
      border: '#383733',
      borderStrong: '#4c4a44',
      colors: {
        ink: { fg: '#d6d4cc', tint: '#262623', border: '#46453f' },
        gray: { fg: '#a4a29a', tint: '#242421', border: '#42413c' },
        blue: { fg: '#89b1dc', tint: '#1f262e', border: '#384c63' },
        green: { fg: '#80b99b', tint: '#1f2823', border: '#365043' },
        orange: { fg: '#e2a86b', tint: '#2a241e', border: '#5c4630' },
        red: { fg: '#df8b87', tint: '#2b2020', border: '#5e3937' },
        violet: { fg: '#b1a0d6', tint: '#25222c', border: '#4a405f' },
        yellow: { fg: '#d5b962', tint: '#29261d', border: '#574c2c' },
        teal: { fg: '#6ac2c6', tint: '#1d2728', border: '#34585a' }
      },
      status: {
        TODO: '#7aa4d1',
        DOING: '#dc7c78',
        PAUSED: '#cfb45a',
        TOREVIEW: '#cfb45a',
        NEEDOK: '#d9955e',
        ERRORED: '#b9838f',
        DONE: '#78b896',
        CANCELLED: '#8c8f93'
      }
    };

    const DASH_EDGE_TYPES = new Set(['pivots_to', 'revises', 'branches_to', 'raises', 'ref_handoff', 'parallel_explore']);

    function renderSvgTextLines(lines, x, y, { fontSize = 12, lineHeight = 16, fill = '#181817', weight = '400', family = 'sans-serif' } = {}) {
      if (!lines || !lines.length) return '';
      const tspans = lines
        .map((line, i) => `<tspan x="${x.toFixed(1)}" dy="${i === 0 ? 0 : lineHeight}">${escapeXml(line)}</tspan>`)
        .join('');
      return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-family="${escapeXml(family)}" font-size="${fontSize}" font-weight="${weight}" fill="${escapeXml(fill)}">${tspans}</text>`;
    }

    function renderBoardToSvg(layout, boardVm, opts = {}) {
      const isDark = opts.theme === 'dark';
      const basePal = isDark ? EXPORT_DARK_PALETTE : EXPORT_LIGHT_PALETTE;
      const pal = {
        ...basePal,
        ...(opts.palette && typeof opts.palette === 'object' ? opts.palette : {}),
        colors: {
          ...basePal.colors,
          ...(opts.palette && opts.palette.colors ? opts.palette.colors : {})
        },
        status: {
          ...basePal.status,
          ...(opts.statusColors && typeof opts.statusColors === 'object' ? opts.statusColors : {})
        }
      };
      const zh = opts.lang !== 'en';
      const fontSans = "-apple-system, BlinkMacSystemFont, 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif";
      const fontMono = "'SF Mono', ui-monospace, Menlo, Consolas, monospace";
      const formatTurn = typeof opts.formatTurn === 'function' ? opts.formatTurn : (t) => `#${t}`;
      const phaseLabel = typeof opts.phaseLabel === 'function' ? opts.phaseLabel : (p) => String(p || '');
      const stepLabel = typeof opts.stepLabel === 'function' ? opts.stepLabel : (s) => String(s || '');

      const isGlobal = Boolean(boardVm && boardVm.boardKind === 'global');
      const blocks = layout && Array.isArray(layout.blocks) ? layout.blocks : [];
      const cards = layout && Array.isArray(layout.cards) ? layout.cards : [];
      const edges = layout && Array.isArray(layout.edges) ? layout.edges : [];
      const foldPills = layout && Array.isArray(layout.foldPills) ? layout.foldPills : [];
      const branchClusters = layout && Array.isArray(layout.branchClusters) ? layout.branchClusters : [];
      const compactionDivs = layout && Array.isArray(layout.compactionDividers) ? layout.compactionDividers : [];
      const outcomeRect = layout && layout.outcomeRect ? layout.outcomeRect : null;

      const cb = layout && layout.contentBounds && layout.contentBounds.width > 0 && layout.contentBounds.height > 0
        ? layout.contentBounds
        : {
            x: 0,
            y: 0,
            width: Math.max(320, Number(layout && layout.width) || 320),
            height: Math.max(200, Number(layout && layout.height) || 200)
          };

      const pad = 28;
      const contentW = Math.max(360, Math.ceil(cb.width));
      const width = contentW + pad * 2;
      const rawTitle = String(opts.title || (isGlobal ? (zh ? '全局白板' : 'Global Board') : (zh ? '思维白板' : 'Thought Board'))).replace(/`/g, '').trim();
      const titleLines = wrapSvgLines(rawTitle, width - pad * 2, 20, 3);
      const goalText = boardVm && boardVm.goal ? String(boardVm.goal).replace(/\s+/g, ' ').trim() : '';
      const goalLines = goalText ? wrapSvgLines(`◎ ${goalText}`, width - pad * 2 - 20, 12, 2) : [];
      const unitLbl = isGlobal ? (zh ? `${blocks.length} 个会话` : `${blocks.length} sessions`) : (zh ? `${blocks.length} 个阶段` : `${blocks.length} stages`);
      const cardLbl = zh ? `${cards.length} 张卡片` : `${cards.length} cards`;
      const metaLine = `${unitLbl} · ${cardLbl}`;
      const headerH = 22 + titleLines.length * 26 + 18 + (goalLines.length > 0 ? 12 + goalLines.length * 17 : 0) + 14;
      const height = Math.ceil(headerH + cb.height + pad * 2);
      const ox = pad - (Number(cb.x) || 0);
      const oy = headerH + pad - (Number(cb.y) || 0);

      const colorOf = (key) => pal.colors[key] || pal.colors.gray;
      const parts = [];
      parts.push(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
        `<defs>`,
        `  <pattern id="ol-dot-grid" width="20" height="20" patternUnits="userSpaceOnUse">`,
        `    <circle cx="1" cy="1" r="1.05" fill="${escapeXml(pal.dot)}"/>`,
        `  </pattern>`,
        `</defs>`,
        `<rect width="${width}" height="${height}" fill="${escapeXml(pal.surface)}"/>`,
        `<rect y="${headerH}" width="${width}" height="${height - headerH}" fill="url(#ol-dot-grid)"/>`,
        `<rect width="${width}" height="${headerH}" fill="${escapeXml(pal.cardBg)}"/>`,
        `<line x1="0" y1="${headerH}" x2="${width}" y2="${headerH}" stroke="${escapeXml(pal.border)}" stroke-width="1"/>`
      );

      // Header
      let hy = 30;
      parts.push(renderSvgTextLines(titleLines, pad, hy, { fontSize: 20, lineHeight: 26, fill: pal.text, weight: '700', family: fontSans }));
      hy += titleLines.length * 26;
      parts.push(`<text x="${pad}" y="${hy}" font-family="${escapeXml(fontMono)}" font-size="11" fill="${escapeXml(pal.textMuted)}">${escapeXml(metaLine)}</text>`);
      if (goalLines.length > 0) {
        const gy = hy + 12;
        const gh = goalLines.length * 17 + 10;
        const teal = colorOf('teal');
        parts.push(`<rect x="${pad}" y="${gy}" width="${width - pad * 2}" height="${gh}" rx="6" fill="${escapeXml(teal.tint)}" stroke="${escapeXml(teal.border)}" stroke-width="1"/>`);
        parts.push(renderSvgTextLines(goalLines, pad + 10, gy + 16, { fontSize: 12, lineHeight: 17, fill: teal.fg, weight: '500', family: fontSans }));
      }

      parts.push(`<g transform="translate(${ox.toFixed(1)}, ${oy.toFixed(1)})">`);

      // Blocks
      for (let i = 0; i < blocks.length; i += 1) {
        const blk = blocks[i];
        if (!blk) continue;
        const col = colorOf(blk.colorKey);
        const dash = blk.isSynthetic || blk.isCollapsed ? ' stroke-dasharray="5 3"' : '';
        const sw = blk.isActive ? 1.8 : 1;
        parts.push(`<rect x="${blk.x}" y="${blk.y}" width="${blk.w}" height="${blk.h}" rx="12" fill="${escapeXml(col.tint)}" stroke="${escapeXml(col.border)}" stroke-width="${sw}"${dash}/>`);

        const bx = blk.x + 12;
        let by = blk.y + 22;
        const pLbl = !isGlobal && blk.phase ? phaseLabel(blk.phase) : '';
        const bTitle = blk.title || (zh ? `阶段 ${i + 1}` : `Stage ${i + 1}`);
        const pw = pLbl ? Math.max(30, Math.ceil(measureTextWidth(pLbl, 10)) + 14) : 0;
        const titleX = pLbl ? bx + pw + 8 : bx;
        if (pLbl) {
          parts.push(`<rect x="${bx}" y="${by - 12}" width="${pw}" height="16" rx="8" fill="${escapeXml(pal.cardBg)}" stroke="${escapeXml(col.border)}" stroke-width="1"/>`);
          parts.push(`<text x="${bx + pw / 2}" y="${by - 1}" text-anchor="middle" font-family="${escapeXml(fontSans)}" font-size="10" font-weight="600" fill="${escapeXml(col.fg)}">${escapeXml(pLbl)}</text>`);
        }
        const maxTitleW = Math.max(80, blk.x + blk.w - 12 - titleX);
        const bLines = wrapSvgLines(bTitle, maxTitleW, 13, 4);
        parts.push(renderSvgTextLines(bLines, titleX, by, { fontSize: 13, lineHeight: 17, fill: pal.text, weight: '700', family: fontSans }));
        by += Math.max(1, bLines.length) * 17;

        if (isGlobal && blk.workspaceName) {
          parts.push(`<text x="${bx}" y="${by + 2}" font-family="${escapeXml(fontMono)}" font-size="10" fill="${escapeXml(pal.textMuted)}">${escapeXml(blk.workspaceName)}</text>`);
          by += 15;
        } else if (!isGlobal && blk.summary && !blk.isCollapsed) {
          const sLines = wrapSvgLines(blk.summary, blk.w - 24, 11, 2);
          parts.push(renderSvgTextLines(sLines, bx, by + 2, { fontSize: 11, lineHeight: 14, fill: pal.textSecondary, family: fontSans }));
        }
        if (isGlobal && blk.goal && !blk.isCollapsed) {
          const norm = (s) => String(s || '').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '');
          const ng = norm(blk.goal);
          const nt = norm(bTitle);
          if (ng && (!nt || (ng !== nt && !(nt.length >= 8 && (ng.startsWith(nt) || nt.startsWith(ng)))))) {
            const teal = colorOf('teal');
            const gLines = wrapSvgLines(`◎ ${blk.goal}`, blk.w - 28, 11, 2);
            parts.push(renderSvgTextLines(gLines, bx, by + 3, { fontSize: 11, lineHeight: 14, fill: teal.fg, family: fontSans }));
          }
        }
      }

      // Connector rails & edges
      for (const cl of branchClusters) {
        if (cl && cl.connectorPath) {
          parts.push(`<path d="${escapeXml(cl.connectorPath)}" fill="none" stroke="${escapeXml(pal.borderStrong)}" stroke-width="1.2"/>`);
        }
      }
      for (const c of cards) {
        if (c && c.connectorPath) {
          parts.push(`<path d="${escapeXml(c.connectorPath)}" fill="none" stroke="${escapeXml(pal.borderStrong)}" stroke-width="1.2"/>`);
        }
      }
      const edgeColor = (type) => {
        if (type === 'pivots_to' || type === 'revises' || type === 'ref_handoff') return colorOf('orange').fg;
        if (type === 'branches_to') return colorOf('blue').fg;
        if (type === 'merges_into' || type === 'lineage') return colorOf('violet').fg;
        if (type === 'blocks') return colorOf('red').fg;
        if (type === 'raises' || type === 'depends_on') return colorOf('yellow').fg;
        if (type === 'resolves') return colorOf('green').fg;
        return pal.borderStrong;
      };
      const orderedEdges = [
        ...edges.filter((e) => e && !e.isSemantic),
        ...edges.filter((e) => e && e.isSemantic)
      ];
      for (const e of orderedEdges) {
        const stroke = e.isSemantic ? edgeColor(e.type) : pal.borderStrong;
        const op = e.isSemantic ? '0.86' : '0.52';
        const sw = e.isSemantic ? '1.7' : '1.2';
        const dash = DASH_EDGE_TYPES.has(e.type) ? ' stroke-dasharray="5 3.5"' : '';
        parts.push(`<g opacity="${op}"><path d="${escapeXml(e.path)}" fill="none" stroke="${escapeXml(stroke)}" stroke-width="${sw}" stroke-linecap="round"${dash}/><path d="${escapeXml(e.arrowPath)}" fill="${escapeXml(stroke)}"/></g>`);
      }

      // Compaction dividers
      for (const cd of compactionDivs) {
        if (!cd) continue;
        parts.push(`<line x1="${cd.x}" y1="${cd.y}" x2="${cd.x + cd.w}" y2="${cd.y}" stroke="${escapeXml(pal.borderStrong)}" stroke-width="1" stroke-dasharray="4 3"/>`);
      }

      // Fold pills & branch clusters
      for (const p of foldPills) {
        if (!p) continue;
        const lbl = `+${p.count}`;
        parts.push(`<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="14" fill="${escapeXml(pal.cardElevated)}" stroke="${escapeXml(pal.borderStrong)}" stroke-width="1"/>`);
        parts.push(`<text x="${p.x + p.w / 2}" y="${p.y + p.h / 2 + 4}" text-anchor="middle" font-family="${escapeXml(fontMono)}" font-size="11" fill="${escapeXml(pal.textSecondary)}">${escapeXml(lbl)}</text>`);
      }
      for (const cl of branchClusters) {
        if (!cl) continue;
        const col = cl.errorCount > 0 ? colorOf('red') : colorOf('blue');
        const lbl = cl.expanded ? `− ${cl.count}` : `↳ ${cl.count}`;
        parts.push(`<rect x="${cl.x}" y="${cl.y}" width="${cl.w}" height="${cl.h}" rx="8" fill="${escapeXml(col.tint)}" stroke="${escapeXml(col.border)}" stroke-width="1"/>`);
        parts.push(`<text x="${cl.x + 12}" y="${cl.y + cl.h / 2 + 4}" font-family="${escapeXml(fontMono)}" font-size="11" fill="${escapeXml(col.fg)}">${escapeXml(lbl)}</text>`);
      }

      // Cards
      for (const c of cards) {
        if (!c) continue;
        const isGoal = c.stepKind === 'goal';
        const col = colorOf(c.stepColorKey || 'gray');
        const stCol = isGoal ? colorOf('teal').fg : (pal.status[String(c.effectiveStatus || 'TODO').toUpperCase()] || pal.status.TODO);
        const fill = isGoal ? colorOf('teal').tint : pal.cardBg;
        const stroke = isGoal ? colorOf('teal').border : pal.borderStrong;
        parts.push(`<rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="8" fill="${escapeXml(fill)}" stroke="${escapeXml(stroke)}" stroke-width="1"/>`);
        parts.push(`<rect x="${c.x}" y="${c.y + 6}" width="3" height="${Math.max(12, c.h - 12)}" rx="1.5" fill="${escapeXml(stCol)}"/>`);

        const cx = c.x + 11;
        const innerW = Math.max(80, c.w - 20);
        let cy = c.y + 18;
        const turnText = c.isBranch ? '↳' : c.turn > 0 ? formatTurn(c.turn) : '';
        const sLbl = c.stepKind ? (isGoal ? `◎ ${stepLabel(c.stepKind)}` : stepLabel(c.stepKind)) : '';
        let headX = cx;
        if (turnText) {
          parts.push(`<text x="${headX}" y="${cy}" font-family="${escapeXml(fontMono)}" font-size="10" fill="${escapeXml(pal.textMuted)}">${escapeXml(turnText)}</text>`);
          headX += turnText.length * 6.5 + 8;
        }
        if (sLbl) {
          const sw = Math.max(28, Math.ceil(measureTextWidth(sLbl, 10)) + 12);
          parts.push(`<rect x="${headX}" y="${cy - 10}" width="${sw}" height="14" rx="7" fill="${escapeXml(col.tint)}" stroke="${escapeXml(col.border)}" stroke-width="0.8"/>`);
          parts.push(`<text x="${headX + sw / 2}" y="${cy}" text-anchor="middle" font-family="${escapeXml(fontSans)}" font-size="10" font-weight="600" fill="${escapeXml(col.fg)}">${escapeXml(sLbl)}</text>`);
        }
        cy += 16;

        const tLines = wrapSvgLines(c.title, innerW, 12, 5);
        parts.push(renderSvgTextLines(tLines, cx, cy, { fontSize: 12, lineHeight: 16, fill: pal.text, weight: '600', family: fontSans }));
        cy += Math.max(1, tLines.length) * 16;

        const bottomLimit = c.y + c.h - 8;
        if (c.conclusion && cy + 12 <= bottomLimit) {
          const cLines = wrapSvgLines(c.conclusion, innerW, 11, 2);
          parts.push(renderSvgTextLines(cLines, cx, cy + 1, { fontSize: 11, lineHeight: 14, fill: pal.textSecondary, family: fontSans }));
          cy += cLines.length * 14 + 3;
        }

        const firstDc = Array.isArray(c.decisionChoices) ? c.decisionChoices.find((dc) => dc && dc.chosen) : null;
        if (firstDc && cy + 14 <= bottomLimit) {
          const dcLines = wrapSvgLines(`✓ ${firstDc.chosen}`, innerW - 6, 11, 2);
          parts.push(renderSvgTextLines(dcLines, cx + 2, cy + 2, { fontSize: 11, lineHeight: 14, fill: colorOf('green').fg, weight: '500', family: fontSans }));
          cy += dcLines.length * 14 + 2;
        } else if (c.why && cy + 14 <= bottomLimit) {
          const wLines = wrapSvgLines(c.why, innerW, 10, 2);
          parts.push(renderSvgTextLines(wLines, cx, cy + 2, { fontSize: 10, lineHeight: 14, fill: colorOf('orange').fg, family: fontSans }));
        }
      }

      // Edge labels (drawn on top with opaque pill background so lines never cross text)
      for (const e of orderedEdges) {
        if (!e.isSemantic || !e.label || !e.labelPos) continue;
        const col = edgeColor(e.type);
        const estW = Math.min(130, Math.max(36, e.label.length * 9 + 14));
        const lx = e.lane >= 0 ? e.labelPos.x : e.labelPos.x - estW / 2;
        const ly = e.labelPos.y - 9;
        parts.push(`<rect x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" width="${estW.toFixed(1)}" height="18" rx="9" fill="${escapeXml(pal.cardBg)}" stroke="${escapeXml(col)}" stroke-width="0.9"/>`);
        parts.push(`<text x="${(lx + estW / 2).toFixed(1)}" y="${(ly + 12.5).toFixed(1)}" text-anchor="middle" font-family="${escapeXml(fontSans)}" font-size="10" font-weight="500" fill="${escapeXml(col)}">${escapeXml(e.label)}</text>`);
      }

      // Outcome card
      if (outcomeRect && boardVm && boardVm.outcome) {
        const out = boardVm.outcome;
        const r = outcomeRect;
        parts.push(`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="12" fill="${escapeXml(pal.cardBg)}" stroke="${escapeXml(pal.borderStrong)}" stroke-width="1.2"/>`);
        const ox2 = r.x + 14;
        const maxW = Math.max(120, r.w - 28);
        let oy2 = r.y + 24;
        parts.push(`<text x="${ox2}" y="${oy2}" font-family="${escapeXml(fontSans)}" font-size="13" font-weight="700" fill="${escapeXml(pal.text)}">${escapeXml(zh ? '成果总账' : 'Outcome')}</text>`);
        oy2 += 18;
        const outLimit = r.y + r.h - 10;
        for (const d of (out.decisions || []).slice(0, 6)) {
          if (oy2 + 12 > outLimit) break;
          const dl = wrapSvgLines(`• ${d.turn > 0 ? `${formatTurn(d.turn)} ` : ''}${d.title}`, maxW, 11, 2);
          parts.push(renderSvgTextLines(dl, ox2, oy2, { fontSize: 11, lineHeight: 15, fill: pal.textSecondary, family: fontSans }));
          oy2 += dl.length * 15 + 3;
        }
        for (const o of (out.openItems || []).slice(0, 4)) {
          if (oy2 + 12 > outLimit) break;
          const ol = wrapSvgLines(`○ ${o.text}`, maxW, 11, 2);
          parts.push(renderSvgTextLines(ol, ox2, oy2, { fontSize: 11, lineHeight: 15, fill: colorOf('orange').fg, family: fontSans }));
          oy2 += ol.length * 15 + 3;
        }
      }

      parts.push(`</g>`, `</svg>`);
      return { svg: parts.join('\n'), width, height };
    }

    function svgToPngData(svgString, width, height, { scale = 2, maxDim = 8192 } = {}) {
      return new Promise((resolve, reject) => {
        if (typeof Image !== 'function' || typeof document === 'undefined' || !document.createElement) {
          reject(new Error('Canvas PNG export is unavailable in this environment.'));
          return;
        }
        const w = Math.max(1, Number(width) || 1);
        const h = Math.max(1, Number(height) || 1);
        const dpr = Math.max(1, Math.min(scale, maxDim / w, maxDim / h));
        const cw = Math.round(w * dpr);
        const ch = Math.round(h * dpr);
        const img = new Image();
        img.onload = () => {
          try {
            const canvas = document.createElement('canvas');
            canvas.width = cw;
            canvas.height = ch;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              reject(new Error('2D canvas context unavailable.'));
              return;
            }
            ctx.drawImage(img, 0, 0, cw, ch);
            const dataUrl = canvas.toDataURL('image/png');
            const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
            if (typeof canvas.toBlob === 'function') {
              canvas.toBlob((blob) => {
                resolve({ blob, base64, width: cw, height: ch });
              }, 'image/png');
            } else {
              resolve({ blob: null, base64, width: cw, height: ch });
            }
          } catch (err) {
            reject(err);
          }
        };
        img.onerror = () => reject(new Error('Failed to rasterize SVG image.'));
        img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(String(svgString || ''))}`;
      });
    }
    // @mirror:end board-export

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
          'aria-label': i18n.zipperAria(cp.index, cp.compactedTurns),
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
          const dTitle = previewLvl === 1 ? i18n.detail1 : previewLvl === 3 ? i18n.detail3 : i18n.detail2;
          const dHint = previewLvl === 1 ? i18n.density1Hint : previewLvl === 3 ? i18n.density3Hint : i18n.density2Hint;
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
              it.pinned ? i18n.pinnedShort : '',
              unread ? i18n.wakeupLabel : '',
              it.compacted ? i18n.compactedTag : '',
              stLabel,
              it.filesCount > 0 ? i18n.filesCount(it.filesCount) : '',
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
                  title: i18n.densityCycleTip,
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
                        'aria-label': [i18n.densityStop1, i18n.densityStop2, i18n.densityStop3][lvl - 1],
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

    const autoOpenedFullscreenSessions = new Set();

    function detectDshFullscreen() {
      try {
        if (typeof window === 'undefined') return false;
        return BOARD_LAYOUT_HELPERS.isHostFullscreenLike({
          outerWidth: window.outerWidth,
          outerHeight: window.outerHeight,
          innerWidth: window.innerWidth,
          innerHeight: window.innerHeight,
          screenWidth: window.screen && window.screen.width,
          screenAvailWidth: window.screen && window.screen.availWidth,
          screenHeight: window.screen && window.screen.height,
          screenAvailHeight: window.screen && window.screen.availHeight,
          fullscreenElement: typeof document !== 'undefined' && Boolean(document.fullscreenElement),
          mediaFullscreen: Boolean(
            typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: fullscreen)').matches
          )
        });
      } catch {
        return false;
      }
    }

    const BOARD_EDGE_DASH = new Set(['pivots_to', 'revises', 'branches_to', 'raises', 'ref_handoff', 'parallel_explore']);
    const BOARD_PHASE_ZH = { explore: '探索', hypothesize: '假设', pivot: '转向', build: '实现', verify: '验证', decide: '定论' };
    const BOARD_PHASE_EN = { explore: 'Explore', hypothesize: 'Hypothesize', pivot: 'Pivot', build: 'Build', verify: 'Verify', decide: 'Decide' };
    const BOARD_STEP_ZH = { goal: '目标', question: '提问', hypothesis: '假设', finding: '发现', pivot: '转向', decision: '定论', action: '行动', blocker: '阻塞' };
    const BOARD_STEP_EN = { goal: 'Goal', question: 'Question', hypothesis: 'Hypothesis', finding: 'Finding', pivot: 'Pivot', decision: 'Decision', action: 'Action', blocker: 'Blocker' };

    function ThoughtBoard({
      board,
      sessionId,
      lang,
      i18n,
      sessionTitle,
      nodesCount,
      isFilterActive,
      matchesCard,
      isRefining,
      canGlobalRefine = false,
      isStreamingPreview,
      drillContext = null,
      onDrillSession = null,
      onExitDrill = null,
      onOpenConversation = null,
      onQuoteNode,
      onRevealInTree,
      onDoubleClickNode,
      onOpenFile,
      onOpenBranch,
      onCopyMermaid,
      onCopyHandoff,
      onCopyOutcome,
      onRenameBlock,
      onOpenExport,
      fitTrigger,
      boardApiRef
    }) {
      const vpRef = useRef(null);
      const [cam, setCam] = useState({ x: 24, y: 24, zoom: 1 });
      const [vpSize, setVpSize] = useState({ w: 380, h: 480 });
      const [modeOverride, setModeOverride] = useState('');
      const [detailModeOverride, setDetailModeOverride] = useState('');
      const [expandedClusters, setExpandedClusters] = useState(() => new Set());
      const [collapsedBlockIds, setCollapsedBlockIds] = useState(() => new Set());
      const [selectedId, setSelectedId] = useState(null);
      const [hoveredId, setHoveredId] = useState(null);
      const [scrubHoverIdx, setScrubHoverIdx] = useState(-1);
      const [overviewSheetOpen, setOverviewSheetOpen] = useState(false);
      const [focusedBlockId, setFocusedBlockId] = useState(null);
      const [railTopPx, setRailTopPx] = useState(12);
      const [hoveredRailItem, setHoveredRailItem] = useState(null);
      const [railCompact, setRailCompact] = useState(false);
      const [railPos, setRailPos] = useState(null);
      const [foldedRailIds, setFoldedRailIds] = useState(() => new Set());
      const railPosRef = useRef(null);
      const railDragRef = useRef(null);
      const railDragCleanupRef = useRef(null);
      const railSuppressClickUntilRef = useRef(0);
      railPosRef.current = railPos;
      useEffect(() => () => {
        if (railDragCleanupRef.current) railDragCleanupRef.current();
      }, []);
      const [narrativeCollapsed, setNarrativeCollapsed] = useState(false);
      const [overviewListFilter, setOverviewListFilter] = useState('all');
      const [zoomPopOpen, setZoomPopOpen] = useState(false);
      const [editingBlockId, setEditingBlockId] = useState('');
      const [editingBlockValue, setEditingBlockValue] = useState('');
      const blockEditCommittedRef = useRef(false);
      const boardSoundRef = useRef(null);
      if (!boardSoundRef.current && typeof createBoardZoomSoundController === 'function') {
        boardSoundRef.current = createBoardZoomSoundController({
          storage: typeof localStorage !== 'undefined' ? localStorage : null
        });
      }
      const [zoomSoundEnabled, setZoomSoundEnabled] = useState(() => (boardSoundRef.current ? boardSoundRef.current.isEnabled() : false));
      useEffect(() => () => {
        if (boardSoundRef.current) boardSoundRef.current.dispose();
      }, []);
      const [topHudRevealed, setTopHudRevealed] = useState(false);
      const [dockRevealed, setDockRevealed] = useState(false);
      const ticksTrackRef = useRef(null);
      const scrubDragRef = useRef(null);
      const railRef = useRef(null);
      const overviewSheetOpenRef = useRef(false);
      const topHudRevealedRef = useRef(false);
      const topHandleRef = useRef(false);
      const topHoverRef = useRef(false);
      const topFocusRef = useRef(false);
      const topHideTimerRef = useRef(null);
      const dockRevealedRef = useRef(false);
      const dockHandleRef = useRef(false);
      const dockHoverRef = useRef(false);
      const dockFocusRef = useRef(false);
      const scrubDraggingRef = useRef(false);
      const zoomPopOpenRef = useRef(false);
      const dockHideTimerRef = useRef(null);
      overviewSheetOpenRef.current = Boolean(overviewSheetOpen);
      topHudRevealedRef.current = topHudRevealed;
      dockRevealedRef.current = dockRevealed;
      zoomPopOpenRef.current = zoomPopOpen;
      const [isPanning, setIsPanning] = useState(false);
      const [camAnimating, setCamAnimating] = useState(false);
      const [pulseTarget, setPulseTarget] = useState({ blockId: null, cardId: null });
      const camRef = useRef(cam);
      const layoutRef = useRef(null);
      const boardRef = useRef(board);
      const fittedOnceRef = useRef(false);
      const userAdjustedCamRef = useRef(false);
      const panDragRef = useRef(null);
      const suppressClickUntilRef = useRef(0);
      const pendingFocusIdRef = useRef(null);
      const pendingFocusBlockIdRef = useRef(null);
      const pendingCurrentRef = useRef(false);
      const prevLayoutModeRef = useRef('');
      const lastFocusedBlockIdRef = useRef(null);
      const attentionIdxRef = useRef(0);
      const pivotIdxRef = useRef(0);
      const goalIdxRef = useRef(0);
      const camAnimTimerRef = useRef(null);
      const pulseTimerRef = useRef(null);
      camRef.current = cam;
      boardRef.current = board;

      const stopCamAnim = useCallback(() => {
        if (camAnimTimerRef.current) {
          clearTimeout(camAnimTimerRef.current);
          camAnimTimerRef.current = null;
        }
        setCamAnimating(false);
      }, []);

      const triggerPulse = useCallback((blockId, cardId) => {
        if (pulseTimerRef.current) {
          clearTimeout(pulseTimerRef.current);
          pulseTimerRef.current = null;
        }
        setPulseTarget({ blockId: blockId || null, cardId: cardId || null });
        pulseTimerRef.current = setTimeout(() => {
          pulseTimerRef.current = null;
          setPulseTarget({ blockId: null, cardId: null });
        }, 920);
      }, []);

      const applyCam = useCallback((nextCam, optsTx = {}) => {
        const lay = layoutRef.current;
        const w = (vpRef.current && vpRef.current.clientWidth) || vpSize.w || 380;
        const h = (vpRef.current && vpRef.current.clientHeight) || vpSize.h || 480;
        const bounded = optsTx.clamp !== false && lay
          ? BOARD_LAYOUT_HELPERS.clampCamera(nextCam, { width: lay.width, height: lay.height }, w, h)
          : nextCam;
        if (optsTx.animate) {
          setCamAnimating(true);
          if (camAnimTimerRef.current) clearTimeout(camAnimTimerRef.current);
          camAnimTimerRef.current = setTimeout(() => {
            camAnimTimerRef.current = null;
            setCamAnimating(false);
          }, 240);
        }
        camRef.current = bounded;
        setCam(bounded);
        if (boardSoundRef.current && typeof BOARD_LAYOUT_HELPERS.getSemanticZoomStep === 'function') {
          if (optsTx.userZoom) boardSoundRef.current.onUserZoom(bounded.zoom, BOARD_LAYOUT_HELPERS.getSemanticZoomStep);
          else boardSoundRef.current.syncStep(bounded.zoom, BOARD_LAYOUT_HELPERS.getSemanticZoomStep);
        }
      }, [vpSize.w, vpSize.h]);

      const syncDockVisibility = useCallback((optsVis = {}) => {
        const show = computeDockRevealState({
          handleHovered: dockHandleRef.current,
          hoveringDock: dockHoverRef.current,
          focusWithin: dockFocusRef.current,
          scrubDragging: scrubDraggingRef.current,
          zoomPopOpen: zoomPopOpenRef.current
        });
        if (dockHideTimerRef.current) {
          clearTimeout(dockHideTimerRef.current);
          dockHideTimerRef.current = null;
        }
        if (show) {
          dockRevealedRef.current = true;
          setDockRevealed(true);
        } else if (optsVis.immediate) {
          dockRevealedRef.current = false;
          setDockRevealed(false);
        } else {
          dockHideTimerRef.current = setTimeout(() => {
            dockHideTimerRef.current = null;
            const stillShow = computeDockRevealState({
              handleHovered: dockHandleRef.current,
              hoveringDock: dockHoverRef.current,
              focusWithin: dockFocusRef.current,
              scrubDragging: scrubDraggingRef.current,
              zoomPopOpen: zoomPopOpenRef.current
            });
            if (!stillShow) {
              dockRevealedRef.current = false;
              setDockRevealed(false);
            }
          }, DOCK_HIDE_DELAY_MS);
        }
      }, []);

      const syncTopHudVisibility = useCallback((optsVis = {}) => {
        const show = computeTopHudRevealState({
          handleHovered: topHandleRef.current,
          hoveringTop: topHoverRef.current,
          focusWithin: topFocusRef.current,
          overviewSheetOpen: overviewSheetOpenRef.current
        });
        if (topHideTimerRef.current) {
          clearTimeout(topHideTimerRef.current);
          topHideTimerRef.current = null;
        }
        if (show) {
          topHudRevealedRef.current = true;
          setTopHudRevealed(true);
        } else if (optsVis.immediate) {
          topHudRevealedRef.current = false;
          setTopHudRevealed(false);
        } else {
          topHideTimerRef.current = setTimeout(() => {
            topHideTimerRef.current = null;
            const stillShow = computeTopHudRevealState({
              handleHovered: topHandleRef.current,
              hoveringTop: topHoverRef.current,
              focusWithin: topFocusRef.current,
              overviewSheetOpen: overviewSheetOpenRef.current
            });
            if (!stillShow) {
              topHudRevealedRef.current = false;
              setTopHudRevealed(false);
            }
          }, DOCK_HIDE_DELAY_MS);
        }
      }, []);

      useEffect(() => {
        overviewSheetOpenRef.current = Boolean(overviewSheetOpen);
        syncTopHudVisibility();
      }, [overviewSheetOpen, syncTopHudVisibility]);

      useEffect(() => {
        zoomPopOpenRef.current = zoomPopOpen;
        syncDockVisibility();
      }, [zoomPopOpen, syncDockVisibility]);

      useEffect(() => () => {
        if (camAnimTimerRef.current) clearTimeout(camAnimTimerRef.current);
        if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
        if (topHideTimerRef.current) clearTimeout(topHideTimerRef.current);
        if (dockHideTimerRef.current) clearTimeout(dockHideTimerRef.current);
      }, []);

      useEffect(() => {
        fittedOnceRef.current = false;
        userAdjustedCamRef.current = false;
        prevLayoutModeRef.current = '';
        pendingFocusIdRef.current = null;
        pendingFocusBlockIdRef.current = null;
        pendingCurrentRef.current = false;
        panDragRef.current = null;
        setIsPanning(false);
        stopCamAnim();
        if (pulseTimerRef.current) {
          clearTimeout(pulseTimerRef.current);
          pulseTimerRef.current = null;
        }
        setSelectedId(null);
        setHoveredId(null);
        setScrubHoverIdx(-1);
        setOverviewSheetOpen(false);
        overviewSheetOpenRef.current = false;
        setFocusedBlockId(null);
        setHoveredRailItem(null);
        setFoldedRailIds(new Set());
        setNarrativeCollapsed(false);
        setOverviewListFilter('all');
        setZoomPopOpen(false);
        setEditingBlockId('');
        setEditingBlockValue('');
        blockEditCommittedRef.current = false;
        if (boardSoundRef.current) boardSoundRef.current.reset();
        topHandleRef.current = false;
        topHoverRef.current = false;
        topFocusRef.current = false;
        if (topHideTimerRef.current) {
          clearTimeout(topHideTimerRef.current);
          topHideTimerRef.current = null;
        }
        topHudRevealedRef.current = false;
        setTopHudRevealed(false);
        dockHandleRef.current = false;
        dockHoverRef.current = false;
        dockFocusRef.current = false;
        scrubDraggingRef.current = false;
        if (dockHideTimerRef.current) {
          clearTimeout(dockHideTimerRef.current);
          dockHideTimerRef.current = null;
        }
        dockRevealedRef.current = false;
        setDockRevealed(false);
        setModeOverride('');
        setDetailModeOverride('');
        setExpandedClusters(new Set());
        setCollapsedBlockIds(new Set());
        setFoldedRailIds(new Set());
        lastFocusedBlockIdRef.current = null;
        attentionIdxRef.current = 0;
        pivotIdxRef.current = 0;
        goalIdxRef.current = 0;
        setPulseTarget({ blockId: null, cardId: null });
      }, [sessionId, stopCamAnim]);

      useEffect(() => {
        const el = vpRef.current;
        if (!el || typeof ResizeObserver !== 'function') return undefined;
        const measure = () => {
          const w = el.clientWidth || 0;
          const h = el.clientHeight || 0;
          if (w > 20 && h > 20) setVpSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
        };
        measure();
        const ro = new ResizeObserver(measure);
        ro.observe(el);
        return () => ro.disconnect();
      }, []);

      const effectiveDetailMode = useMemo(() => {
        if (detailModeOverride === 'spine' || detailModeOverride === 'full') return detailModeOverride;
        const stats = board && board.spineStats;
        if (stats && (stats.routineCount >= 2 || stats.branchCount >= 1)) return 'spine';
        return 'full';
      }, [detailModeOverride, board]);

      const matchSet = useMemo(() => {
        const s = new Set();
        if (!isFilterActive || !board || !Array.isArray(board.cards)) return s;
        for (const c of board.cards) {
          if (matchesCard(c)) s.add(c.id);
        }
        return s;
      }, [isFilterActive, board, matchesCard]);

      const layout = useMemo(() => {
        if (!board || !Array.isArray(board.cards) || board.cards.length === 0) return null;
        return BOARD_LAYOUT_HELPERS.computeBoardLayout(board, {
          mode: modeOverride || 'auto',
          viewportW: vpSize.w > 40 ? vpSize.w : 380,
          viewportH: vpSize.h > 40 ? vpSize.h : 0,
          detailMode: effectiveDetailMode,
          expandedClusters,
          collapsedBlockIds,
          forceExpandCardIds: isFilterActive ? matchSet : null,
          includeOutcome: true
        });
      }, [board, modeOverride, vpSize.w, vpSize.h, effectiveDetailMode, expandedClusters, collapsedBlockIds, isFilterActive, matchSet]);
      layoutRef.current = layout;

      const getHudSafeInsets = useCallback((w, h) => {
        const fallbackTop = 22;
        const fallbackBot = 22;
        const sidePad = w > 420 ? 16 : 12;
        const railVisible = !overviewSheetOpenRef.current && !railPosRef.current;
        const vp = vpRef.current;
        if (!vp || typeof vp.getBoundingClientRect !== 'function') {
          return { top: fallbackTop, bottom: fallbackBot, left: railVisible ? computeLeftRailClearance(w, 0) : sidePad, right: sidePad };
        }
        const vpRect = vp.getBoundingClientRect();
        if (!vpRect || vpRect.width < 40 || vpRect.height < 40) {
          return { top: fallbackTop, bottom: fallbackBot, left: railVisible ? computeLeftRailClearance(w, 0) : sidePad, right: sidePad };
        }
        let top = 0;
        if (topHudRevealedRef.current) {
          for (const sel of ['.dsh-ol-board-cmdbar', '.dsh-ol-board-dpill']) {
            const el = vp.querySelector(sel);
            if (!el || typeof el.getBoundingClientRect !== 'function') continue;
            const r = el.getBoundingClientRect();
            if (r.width > 0 && r.height > 0 && r.bottom > vpRect.top) {
              top = Math.max(top, Math.ceil(r.bottom - vpRect.top + 10));
            }
          }
        }
        let bottom = 0;
        if (dockRevealedRef.current) {
          const dockEl = vp.querySelector('.dsh-ol-board-dock');
          if (dockEl && typeof dockEl.getBoundingClientRect === 'function') {
            const dr = dockEl.getBoundingClientRect();
            if (dr.width > 0 && dr.height > 0 && dr.top < vpRect.bottom) {
              bottom = Math.max(bottom, Math.ceil(vpRect.bottom - dr.top + 10));
            }
          }
        }
        let left = sidePad;
        if (railVisible) {
          let measuredRight = 0;
          const rEl = railRef.current;
          if (rEl && typeof rEl.getBoundingClientRect === 'function') {
            const rr = rEl.getBoundingClientRect();
            if (rr.width > 0 && rr.right > vpRect.left) measuredRight = rr.right - vpRect.left;
          }
          left = Math.max(sidePad, computeLeftRailClearance(w, measuredRight));
        }
        return {
          top: Math.min(Math.round(h * 0.28), top > 0 ? top : fallbackTop),
          bottom: Math.min(Math.round(h * 0.22), bottom > 0 ? bottom : fallbackBot),
          left,
          right: sidePad
        };
      }, []);

      const fitCamera = useCallback((lay) => {
        const target = lay || layoutRef.current;
        const el = vpRef.current;
        if (!target || !el) return;
        const w = el.clientWidth || 0;
        const h = el.clientHeight || 0;
        if (w < 40 || h < 40) return;
        const nextCam = BOARD_LAYOUT_HELPERS.fitBoardCamera(target, w, h, {
          insets: getHudSafeInsets(w, h),
          isGlobal: Boolean(boardRef.current && boardRef.current.boardKind === 'global')
        });
        fittedOnceRef.current = true;
        applyCam(nextCam, { animate: false, clamp: true });
      }, [applyCam, getHudSafeInsets]);

      useEffect(() => {
        if (!layout) return;
        if (!fittedOnceRef.current || !userAdjustedCamRef.current || (prevLayoutModeRef.current && prevLayoutModeRef.current !== layout.mode)) {
          prevLayoutModeRef.current = layout.mode;
          fitCamera(layout);
          return;
        }
        prevLayoutModeRef.current = layout.mode;
        const el = vpRef.current;
        const w = (el && el.clientWidth) || 0;
        const h = (el && el.clientHeight) || 0;
        if (w >= 40 && h >= 40) {
          const cur = camRef.current;
          const clamped = BOARD_LAYOUT_HELPERS.clampCamera(cur, { width: layout.width, height: layout.height }, w, h);
          if (Math.abs(clamped.x - cur.x) > 0.5 || Math.abs(clamped.y - cur.y) > 0.5 || Math.abs(clamped.zoom - cur.zoom) > 0.0001) {
            camRef.current = clamped;
            setCam(clamped);
          }
        }
      }, [layout, vpSize.w, vpSize.h, fitCamera]);

      useEffect(() => {
        if (fitTrigger > 0) {
          userAdjustedCamRef.current = false;
          fitCamera();
        }
      }, [fitTrigger, fitCamera]);

      useEffect(() => {
        if (!selectedId || typeof window === 'undefined') return undefined;
        const onEsc = (e) => {
          if (e.key === 'Escape') setSelectedId(null);
        };
        window.addEventListener('keydown', onEsc);
        return () => window.removeEventListener('keydown', onEsc);
      }, [selectedId]);

      useEffect(() => {
        const vp = vpRef.current;
        if (!vp) return undefined;
        const onWheel = (e) => {
          if (e.target && e.target.closest && e.target.closest('.dsh-ol-board-swpop, .dsh-ol-board-zpop, .dsh-ol-board-lrail')) return;
          const lay = layoutRef.current;
          if (!lay) return;
          stopCamAnim();
          userAdjustedCamRef.current = true;
          e.preventDefault();
          const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 120 : 1;
          const dx = (Number(e.deltaX) || 0) * scale;
          const dy = (Number(e.deltaY) || 0) * scale;
          const rect = vp.getBoundingClientRect();
          const sx = e.clientX - rect.left;
          const sy = e.clientY - rect.top;
          const cur = camRef.current;
          if (e.metaKey || e.ctrlKey) {
            const delta = Math.max(-120, Math.min(120, dy));
            applyCam(BOARD_LAYOUT_HELPERS.zoomedAt(cur, sx, sy, Math.exp(-delta * 0.004)), { userZoom: true });
            return;
          }
          const worldPt = BOARD_LAYOUT_HELPERS.boardPoint(cur, sx, sy);
          const onBoard = BOARD_LAYOUT_HELPERS.isPointOnBoardContent(lay, worldPt.x, worldPt.y);
          if (onBoard) {
            if (Math.abs(dy) > 0) {
              const delta = Math.max(-120, Math.min(120, dy));
              applyCam(BOARD_LAYOUT_HELPERS.zoomedAt(cur, sx, sy, Math.exp(-delta * 0.0035)), { userZoom: true });
            } else if (dx !== 0) {
              applyCam(BOARD_LAYOUT_HELPERS.panned(cur, -dx, 0));
            }
          } else {
            applyCam(BOARD_LAYOUT_HELPERS.panned(cur, -dx, -dy));
          }
        };
        vp.addEventListener('wheel', onWheel, { passive: false });
        return () => vp.removeEventListener('wheel', onWheel);
      }, [applyCam, stopCamAnim]);

      const handlePointerDown = (e) => {
        if (e.button !== 0) return;
        stopCamAnim();
        if (e.target && e.target.closest && e.target.closest('.dsh-ol-board-ctrls, .dsh-ol-board-dockwrap, .dsh-ol-board-dhandle, .dsh-ol-board-thandle, .dsh-ol-board-lrail, .dsh-ol-board-hudbar, .dsh-ol-board-cmdbar, .dsh-ol-board-swpop, .dsh-ol-board-bcopy, .dsh-ol-board-bfold, .dsh-ol-board-bedit, .dsh-ol-board-bdrill, .dsh-ol-board-bopen, .dsh-ol-board-binput, .dsh-ol-board-bgoal, .dsh-ol-board-ocopy')) return;
        const startedOnCard = Boolean(
          e.target && e.target.closest && e.target.closest('[data-dsh-board-card], .dsh-ol-board-fpill, .dsh-ol-board-bcluster, .dsh-ol-board-ochip, .dsh-ol-board-oitem')
        );
        const startedOnBlock = Boolean(e.target && e.target.closest && e.target.closest('.dsh-ol-board-blk'));
        panDragRef.current = {
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          lastX: e.clientX,
          lastY: e.clientY,
          moved: false,
          captured: false,
          startedOnCard,
          startedOnBlock
        };
      };

      const handlePointerMove = (e) => {
        const drag = panDragRef.current;
        if (!drag || e.pointerId !== drag.pointerId) {
          if (!topHandleRef.current && !topHoverRef.current && !dockHandleRef.current && !dockHoverRef.current) return;
          const vp = vpRef.current;
          if (vp && typeof vp.getBoundingClientRect === 'function') {
            const rect = vp.getBoundingClientRect();
            if (rect && rect.height >= 40) {
              const target = e.target && typeof e.target.closest === 'function' ? e.target : null;
              if (topHandleRef.current || topHoverRef.current) {
                const inTop = Boolean((target && target.closest('.dsh-ol-board-tophud, .dsh-ol-board-thandle')) || isPointInHandleZone(rect, e.clientX, e.clientY, 'top'));
                if (!inTop) {
                  topHandleRef.current = false;
                  topHoverRef.current = false;
                  syncTopHudVisibility();
                }
              }
              if (dockHandleRef.current || dockHoverRef.current) {
                const inDock = Boolean((target && target.closest('.dsh-ol-board-dockwrap, .dsh-ol-board-dhandle')) || isPointInHandleZone(rect, e.clientX, e.clientY, 'bottom'));
                if (!inDock) {
                  dockHandleRef.current = false;
                  dockHoverRef.current = false;
                  syncDockVisibility();
                }
              }
            }
          }
          return;
        }
        if (!drag.moved) {
          if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 4) return;
          drag.moved = true;
          setIsPanning(true);
          try {
            if (vpRef.current && typeof vpRef.current.setPointerCapture === 'function') {
              vpRef.current.setPointerCapture(e.pointerId);
              drag.captured = true;
            }
          } catch {}
        }
        const dx = e.clientX - drag.lastX;
        const dy = e.clientY - drag.lastY;
        drag.lastX = e.clientX;
        drag.lastY = e.clientY;
        userAdjustedCamRef.current = true;
        applyCam(BOARD_LAYOUT_HELPERS.panned(camRef.current, dx, dy));
      };

      const handlePointerUp = (e) => {
        const drag = panDragRef.current;
        if (!drag || (e && e.pointerId !== drag.pointerId)) return;
        panDragRef.current = null;
        setIsPanning(false);
        if (drag.captured && vpRef.current) {
          try {
            if (typeof vpRef.current.releasePointerCapture === 'function') {
              vpRef.current.releasePointerCapture(drag.pointerId);
            }
          } catch {}
        }
        if (drag.moved) {
          suppressClickUntilRef.current = Date.now() + 250;
          return;
        }
        setOverviewSheetOpen(false);
        setZoomPopOpen(false);
        if (!drag.startedOnCard && !drag.startedOnBlock && selectedId) {
          setSelectedId(null);
        }
      };

      const centerAndSelectCard = useCallback((lay, nodeId) => {
        if (!lay || !lay.cardMap || !lay.cardMap[nodeId]) return;
        const rect = lay.cardMap[nodeId];
        const w = (vpRef.current && vpRef.current.clientWidth) || vpSize.w || 380;
        const h = (vpRef.current && vpRef.current.clientHeight) || vpSize.h || 480;
        const targetZoom = Math.max(camRef.current.zoom, Math.min(1.0, lay.mode === 'vertical' ? 0.92 : 0.9));
        const insets = getHudSafeInsets(w, h);
        const availW = Math.max(120, w - insets.left - insets.right);
        userAdjustedCamRef.current = true;
        applyCam({
          x: insets.left + availW / 2 - (rect.x + rect.w / 2) * targetZoom,
          y: h / 2 - (rect.y + rect.h / 2) * targetZoom,
          zoom: targetZoom
        }, { animate: true });
        setSelectedId(nodeId);
        setOverviewSheetOpen(false);
        lastFocusedBlockIdRef.current = rect.blockId || lastFocusedBlockIdRef.current;
        if (rect.blockId) setFocusedBlockId(rect.blockId);
        triggerPulse(null, nodeId);
      }, [vpSize.w, vpSize.h, applyCam, triggerPulse, getHudSafeInsets]);

      const selectActiveBlock = useCallback((blockId) => {
        if (!blockId) return;
        const lay = layoutRef.current;
        lastFocusedBlockIdRef.current = blockId;
        setFocusedBlockId(blockId);
        setSelectedId((cur) => {
          if (!cur) return cur;
          const owner = lay && lay.cardMap && lay.cardMap[cur] ? lay.cardMap[cur].blockId : '';
          return owner === blockId ? cur : null;
        });
      }, []);

      const centerBlock = useCallback((lay, blockId) => {
        const blkRect = lay && lay.blockMap && lay.blockMap[blockId];
        if (!blkRect) return;
        const w = (vpRef.current && vpRef.current.clientWidth) || vpSize.w || 380;
        const h = (vpRef.current && vpRef.current.clientHeight) || vpSize.h || 480;
        if (w < 40 || h < 40) return;
        lastFocusedBlockIdRef.current = blockId;
        setFocusedBlockId(blockId);
        setSelectedId((cur) => {
          if (!cur) return cur;
          const owner = lay && lay.cardMap && lay.cardMap[cur] ? lay.cardMap[cur].blockId : '';
          return owner === blockId ? cur : null;
        });
        const insets = getHudSafeInsets(w, h);
        const availW = Math.max(120, w - insets.left - insets.right);
        const availH = Math.max(80, h - insets.top - insets.bottom);
        setOverviewSheetOpen(false);
        userAdjustedCamRef.current = true;
        const nc = BOARD_LAYOUT_HELPERS.focusRect(blkRect, availW, availH, { pad: 24, minZoom: 0.55, maxZoom: 1.0 });
        applyCam({ x: insets.left + nc.x, y: insets.top + nc.y, zoom: nc.zoom }, { animate: true });
        triggerPulse(blockId, null);
      }, [vpSize.w, vpSize.h, applyCam, triggerPulse, getHudSafeInsets]);

      const centerCurrent = useCallback((lay) => {
        const curBoard = boardRef.current;
        if (!lay || !curBoard) return;
        const targetBlkId = curBoard.activeBlockId || lay.activeBlockId;
        const targetCardId = curBoard.activeCardId || lay.activeCardId;
        const blkRect = targetBlkId && lay.blockMap ? lay.blockMap[targetBlkId] : null;
        const cardRect = targetCardId && lay.cardMap ? lay.cardMap[targetCardId] : null;
        const w = (vpRef.current && vpRef.current.clientWidth) || vpSize.w || 380;
        const h = (vpRef.current && vpRef.current.clientHeight) || vpSize.h || 480;
        if (w < 40 || h < 40) return;
        const insets = getHudSafeInsets(w, h);
        const availW = Math.max(120, w - insets.left - insets.right);
        const availH = Math.max(80, h - insets.top - insets.bottom);
        userAdjustedCamRef.current = true;
        if (blkRect && blkRect.h <= availH * 1.15) {
          const nc = BOARD_LAYOUT_HELPERS.focusRect(blkRect, availW, availH, { pad: 24, minZoom: 0.58, maxZoom: 1.0 });
          applyCam({ x: insets.left + nc.x, y: insets.top + nc.y, zoom: nc.zoom }, { animate: true });
        } else if (cardRect) {
          const nc = BOARD_LAYOUT_HELPERS.focusRect(cardRect, availW, availH, { pad: 44, minZoom: 0.85, maxZoom: 1.0, preferZoom: 0.92 });
          applyCam({ x: insets.left + nc.x, y: insets.top + nc.y, zoom: nc.zoom }, { animate: true });
        } else if (blkRect) {
          const nc = BOARD_LAYOUT_HELPERS.focusRect(blkRect, availW, availH, { pad: 24, minZoom: 0.55, maxZoom: 1.0 });
          applyCam({ x: insets.left + nc.x, y: insets.top + nc.y, zoom: nc.zoom }, { animate: true });
        }
        lastFocusedBlockIdRef.current = targetBlkId || lastFocusedBlockIdRef.current;
        if (targetBlkId) setFocusedBlockId(targetBlkId);
        setOverviewSheetOpen(false);
        triggerPulse(targetBlkId, targetCardId);
      }, [vpSize.w, vpSize.h, applyCam, triggerPulse, getHudSafeInsets]);

      useEffect(() => {
        if (!layout) return;
        if (pendingFocusIdRef.current) {
          const tid = pendingFocusIdRef.current;
          if (layout.cardMap && layout.cardMap[tid]) {
            pendingFocusIdRef.current = null;
            centerAndSelectCard(layout, tid);
          } else {
            const hitPill = (layout.foldPills || []).find((p) => (p.hiddenCardIds || []).includes(tid));
            const hitCluster = !hitPill
              ? (layout.branchClusters || []).find((cl) => (cl.branches || []).some((b) => b.id === tid))
              : null;
            const hit = hitPill || hitCluster;
            if (hit && hit.id) {
              setExpandedClusters((cur) => {
                if (cur.has(hit.id)) return cur;
                const next = new Set(cur);
                next.add(hit.id);
                return next;
              });
            } else {
              pendingFocusIdRef.current = null;
            }
          }
        }
        if (pendingFocusBlockIdRef.current) {
          const bid = pendingFocusBlockIdRef.current;
          pendingFocusBlockIdRef.current = null;
          if (layout.blockMap && layout.blockMap[bid]) {
            centerBlock(layout, bid);
          }
        }
        if (pendingCurrentRef.current) {
          const curBoard = boardRef.current;
          const targetCardId = (curBoard && curBoard.activeCardId) || layout.activeCardId;
          if (targetCardId && layout.cardMap && !layout.cardMap[targetCardId]) {
            const hitPill = (layout.foldPills || []).find((p) => (p.hiddenCardIds || []).includes(targetCardId));
            const hitCluster = !hitPill
              ? (layout.branchClusters || []).find((cl) => (cl.branches || []).some((b) => b.id === targetCardId))
              : null;
            const hit = hitPill || hitCluster;
            if (hit && hit.id) {
              setExpandedClusters((cur) => {
                if (cur.has(hit.id)) return cur;
                const next = new Set(cur);
                next.add(hit.id);
                return next;
              });
              return;
            }
          }
          pendingCurrentRef.current = false;
          centerCurrent(layout);
        }
      }, [layout, centerAndSelectCard, centerBlock, centerCurrent]);

      const focusCard = useCallback((nodeId) => {
        const lay = layoutRef.current;
        const curBoard = boardRef.current;
        if (!lay || !lay.cardMap) return;
        pendingFocusBlockIdRef.current = null;
        pendingCurrentRef.current = false;
        if (!lay.cardMap[nodeId]) {
          const ownerBlk = (curBoard && Array.isArray(curBoard.blocks) ? curBoard.blocks : []).find((b) =>
            (b.stepIds || []).includes(nodeId)
          );
          let changed = false;
          if (ownerBlk && lay.blockMap && lay.blockMap[ownerBlk.id] && lay.blockMap[ownerBlk.id].isCollapsed) {
            setCollapsedBlockIds((cur) => {
              if (!cur.has(ownerBlk.id)) return cur;
              const next = new Set(cur);
              next.delete(ownerBlk.id);
              return next;
            });
            changed = true;
          }
          const hitPill = (lay.foldPills || []).find((p) => (p.hiddenCardIds || []).includes(nodeId));
          const hitCluster = !hitPill
            ? (lay.branchClusters || []).find((cl) => (cl.branches || []).some((b) => b.id === nodeId))
            : null;
          const hit = hitPill || hitCluster;
          if (hit && hit.id) {
            setExpandedClusters((cur) => {
              if (cur.has(hit.id)) return cur;
              const next = new Set(cur);
              next.add(hit.id);
              return next;
            });
            changed = true;
          }
          if (changed) pendingFocusIdRef.current = nodeId;
          return;
        }
        pendingFocusIdRef.current = null;
        centerAndSelectCard(lay, nodeId);
      }, [centerAndSelectCard]);

      const focusBlock = useCallback((blockId) => {
        const lay = layoutRef.current;
        if (!blockId || !lay) return;
        pendingFocusIdRef.current = null;
        pendingCurrentRef.current = false;
        const blkRect = lay.blockMap && lay.blockMap[blockId];
        if (blkRect && blkRect.isCollapsed) {
          pendingFocusBlockIdRef.current = blockId;
          setCollapsedBlockIds((cur) => {
            if (!cur.has(blockId)) return cur;
            const next = new Set(cur);
            next.delete(blockId);
            return next;
          });
          return;
        }
        pendingFocusBlockIdRef.current = null;
        centerBlock(lay, blockId);
      }, [centerBlock]);

      const focusCurrent = useCallback(() => {
        const curBoard = boardRef.current;
        const lay = layoutRef.current;
        if (!curBoard || !lay) return;
        pendingFocusIdRef.current = null;
        pendingFocusBlockIdRef.current = null;
        const targetBlkId = curBoard.activeBlockId || lay.activeBlockId;
        const targetCardId = curBoard.activeCardId || lay.activeCardId;
        let needWait = false;
        if (targetBlkId && lay.blockMap && lay.blockMap[targetBlkId] && lay.blockMap[targetBlkId].isCollapsed) {
          setCollapsedBlockIds((cur) => {
            if (!cur.has(targetBlkId)) return cur;
            const next = new Set(cur);
            next.delete(targetBlkId);
            return next;
          });
          needWait = true;
        }
        if (targetCardId && lay.cardMap && !lay.cardMap[targetCardId]) {
          const hitPill = (lay.foldPills || []).find((p) => (p.hiddenCardIds || []).includes(targetCardId));
          const hitCluster = !hitPill
            ? (lay.branchClusters || []).find((cl) => (cl.branches || []).some((b) => b.id === targetCardId))
            : null;
          const hit = hitPill || hitCluster;
          if (hit && hit.id) {
            setExpandedClusters((cur) => {
              if (cur.has(hit.id)) return cur;
              const next = new Set(cur);
              next.add(hit.id);
              return next;
            });
            needWait = true;
          }
        }
        if (needWait) {
          pendingCurrentRef.current = true;
          return;
        }
        pendingCurrentRef.current = false;
        centerCurrent(lay);
      }, [centerCurrent]);

      const focusNextAttention = useCallback(() => {
        const curBoard = boardRef.current;
        const ids = (curBoard && Array.isArray(curBoard.attentionCardIds) && curBoard.attentionCardIds) || [];
        if (ids.length === 0) return;
        const targetId = ids[attentionIdxRef.current % ids.length];
        attentionIdxRef.current = (attentionIdxRef.current + 1) % ids.length;
        focusCard(targetId);
      }, [focusCard]);

      const focusNextGoal = useCallback(() => {
        const curBoard = boardRef.current;
        const ids = (curBoard && Array.isArray(curBoard.goalCardIds) && curBoard.goalCardIds) || [];
        if (ids.length === 0) return;
        setOverviewSheetOpen(false);
        const targetId = ids[goalIdxRef.current % ids.length];
        goalIdxRef.current = (goalIdxRef.current + 1) % ids.length;
        focusCard(targetId);
      }, [focusCard]);

      const focusNextPivot = useCallback(() => {
        const curBoard = boardRef.current;
        const list = (curBoard && Array.isArray(curBoard.pivots) && curBoard.pivots) || [];
        if (list.length === 0) return;
        setOverviewSheetOpen(false);
        const target = list[pivotIdxRef.current % list.length];
        pivotIdxRef.current = (pivotIdxRef.current + 1) % list.length;
        focusCard(target.nodeId);
      }, [focusCard]);

      const focusAdjacentBlock = useCallback((delta) => {
        const curBoard = boardRef.current;
        const blocks = (curBoard && Array.isArray(curBoard.blocks) && curBoard.blocks) || [];
        if (blocks.length === 0) return;
        const curId = lastFocusedBlockIdRef.current || curBoard.activeBlockId || blocks[0].id;
        const curIdx = Math.max(0, blocks.findIndex((b) => b.id === curId));
        const nextIdx = (curIdx + delta + blocks.length) % blocks.length;
        focusBlock(blocks[nextIdx].id);
      }, [focusBlock]);

      const toggleCollapseOthers = () => {
        const blocks = (board && Array.isArray(board.blocks) && board.blocks) || [];
        if (blocks.length < 2) return;
        const activeId = board.activeBlockId || blocks[blocks.length - 1].id;
        const hasExpandedOther = blocks.some((b) => b.id !== activeId && !collapsedBlockIds.has(b.id));
        fittedOnceRef.current = false;
        userAdjustedCamRef.current = false;
        if (hasExpandedOther) {
          const next = new Set(blocks.filter((b) => b.id !== activeId).map((b) => b.id));
          next.delete(activeId);
          setCollapsedBlockIds(next);
        } else {
          setCollapsedBlockIds(new Set());
        }
      };

      const toggleBlockFold = (bid) => {
        setCollapsedBlockIds((cur) => {
          const next = new Set(cur);
          if (next.has(bid)) next.delete(bid);
          else next.add(bid);
          return next;
        });
      };

      const phaseMap = localeDictStore.getDomain(lang, 'phase') || (lang === 'zh' ? BOARD_PHASE_ZH : BOARD_PHASE_EN);
      const stepMap = localeDictStore.getDomain(lang, 'step') || (lang === 'zh' ? BOARD_STEP_ZH : BOARD_STEP_EN);
      const pivots = (board && Array.isArray(board.pivots) && board.pivots) || [];
      const summary = String((board && board.summary) || '').trim();
      const hasSel = Boolean(selectedId && layout && layout.cardMap && layout.cardMap[selectedId]);
      const hasHover = !hasSel && Boolean(hoveredId && layout && layout.cardMap && layout.cardMap[hoveredId]);

      const lineage = useMemo(() => {
        const target = hasSel ? selectedId : hasHover ? hoveredId : '';
        return BOARD_LAYOUT_HELPERS.computeLineageGraph(layout ? layout.lineageEdges : [], target);
      }, [hasSel, hasHover, selectedId, hoveredId, layout]);

      const ticks = useMemo(() => {
        if (!layout) return [];
        return BOARD_LAYOUT_HELPERS.buildScrubberTicks(layout, board);
      }, [layout, board]);

      const focusedTickIdx = useMemo(() => {
        if (!selectedId || !ticks.length) return -1;
        return ticks.findIndex((tk) => tk.cardId === selectedId);
      }, [selectedId, ticks]);

      useEffect(() => {
        if (focusedTickIdx < 0 || !ticksTrackRef.current) return;
        const tr = ticksTrackRef.current;
        const actEl = tr.querySelector(`[data-dsh-tick-idx="${focusedTickIdx}"]`);
        if (actEl && typeof actEl.offsetLeft === 'number') {
          const left = actEl.offsetLeft;
          const right = left + (actEl.offsetWidth || 4);
          if (left < tr.scrollLeft) tr.scrollLeft = left;
          else if (right > tr.scrollLeft + tr.clientWidth) tr.scrollLeft = right - tr.clientWidth;
        }
      }, [focusedTickIdx, ticks.length]);

      const pickTickIndex = useCallback((clientX) => {
        const tr = ticksTrackRef.current;
        if (!tr || !ticks.length) return -1;
        const els = tr.querySelectorAll('[data-dsh-tick-idx]');
        if (!els.length) return -1;
        let bestIdx = 0;
        let bestDist = Infinity;
        for (let i = 0; i < els.length; i += 1) {
          const r = els[i].getBoundingClientRect();
          const dist = Math.abs(clientX - (r.left + r.width / 2));
          if (dist < bestDist) {
            bestDist = dist;
            bestIdx = Number(els[i].getAttribute('data-dsh-tick-idx'));
          }
        }
        return Number.isFinite(bestIdx) ? bestIdx : -1;
      }, [ticks.length]);

      const stepCard = useCallback((delta) => {
        if (!ticks.length) return;
        const len = ticks.length;
        const nextIdx = focusedTickIdx < 0 ? (delta >= 0 ? 0 : len - 1) : (focusedTickIdx + delta + len) % len;
        const tk = ticks[nextIdx];
        if (tk && tk.cardId) focusCard(tk.cardId);
      }, [ticks, focusedTickIdx, focusCard]);

      const isSheetOpenNow = Boolean(overviewSheetOpen);

      const closePopovers = useCallback(() => {
        const had = Boolean(isSheetOpenNow || zoomPopOpen || scrubHoverIdx >= 0);
        setOverviewSheetOpen(false);
        setZoomPopOpen(false);
        setScrubHoverIdx(-1);
        return had;
      }, [isSheetOpenNow, zoomPopOpen, scrubHoverIdx]);

      const focusOutcome = useCallback(() => {
        const lay = layoutRef.current;
        if (!lay || !lay.outcomeRect) return;
        const r = lay.outcomeRect;
        const w = (vpRef.current && vpRef.current.clientWidth) || vpSize.w || 380;
        const h = (vpRef.current && vpRef.current.clientHeight) || vpSize.h || 480;
        const insets = getHudSafeInsets(w, h);
        const availW = Math.max(120, w - insets.left - insets.right);
        const availH = Math.max(80, h - insets.top - insets.bottom);
        setOverviewSheetOpen(false);
        userAdjustedCamRef.current = true;
        const nc = BOARD_LAYOUT_HELPERS.focusRect(r, availW, availH, { pad: 24, minZoom: 0.65, maxZoom: 1.0 });
        applyCam({ x: insets.left + nc.x, y: insets.top + nc.y, zoom: nc.zoom }, { animate: true });
      }, [vpSize.w, vpSize.h, applyCam, getHudSafeInsets]);

      useEffect(() => {
        if (!boardApiRef) return undefined;
        boardApiRef.current = {
          fitView: () => { userAdjustedCamRef.current = false; setSelectedId(null); setOverviewSheetOpen(false); setZoomPopOpen(false); fitCamera(); },
          focusCurrent,
          focusNextAttention,
          focusNextGoal,
          focusNextPivot,
          focusOutcome,
          focusBlock,
          focusAdjacentBlock,
          stepCard,
          closePopovers,
          hasPopoverOpen: () => Boolean(isSheetOpenNow || zoomPopOpen),
          closeInspector: () => { if (!selectedId) return false; setSelectedId(null); return true; },
          getExportContext: () => ({ layout: layoutRef.current, boardVm: boardRef.current, sessionTitle, lang })
        };
        return () => { boardApiRef.current = null; };
      }, [boardApiRef, fitCamera, focusCurrent, focusNextAttention, focusNextGoal, focusNextPivot, focusOutcome, focusBlock, focusAdjacentBlock, stepCard, closePopovers, isSheetOpenNow, zoomPopOpen, selectedId, sessionTitle, lang]);

      const toggleCluster = (cid) => {
        setExpandedClusters((cur) => {
          const next = new Set(cur);
          if (next.has(cid)) next.delete(cid);
          else next.add(cid);
          return next;
        });
      };

      const gridStep = Math.max(10, Math.round(20 * cam.zoom));
      const selCard = hasSel ? layout.cardMap[selectedId] : null;
      const orderedEdges = layout
        ? [...layout.edges.filter((e) => !e.isSemantic), ...layout.edges.filter((e) => e.isSemantic)]
        : [];
      const connectorPaths = layout
        ? [
            ...(layout.branchClusters || []).filter((cl) => cl.connectorPath).map((cl) => cl.connectorPath),
            ...layout.cards.filter((c) => c.connectorPath).map((c) => c.connectorPath)
          ]
        : [];
      const hasRealPivot = Boolean(summary || pivots.length > 0);
      const blocksList = (board && Array.isArray(board.blocks) && board.blocks) || [];
      const attentionIds = (board && Array.isArray(board.attentionCardIds) && board.attentionCardIds) || [];
      const goalIds = (board && Array.isArray(board.goalCardIds) && board.goalCardIds.filter(Boolean)) || [];
      const isLive = Boolean(board && board.hasRunningTask);
      const isGlobalBoard = Boolean(board && board.boardKind === 'global');
      const isSheetOpen = isSheetOpenNow;
      const zoomTier = BOARD_LAYOUT_HELPERS.getZoomTier(cam.zoom);
      const blkLayMap = (layout && layout.blockMap) || {};
      const canToggleDetail = Boolean(
        board && board.spineStats && (board.spineStats.routineCount > 0 || board.spineStats.branchCount > 0)
      );
      const hasOutcome = Boolean(board && board.outcome);
      const curBlkId = (selCard && selCard.blockId) || focusedBlockId || lastFocusedBlockIdRef.current || (board && board.activeBlockId) || (blocksList[0] && blocksList[0].id);
      const curBlkIdx = Math.max(0, blocksList.findIndex((b) => b.id === curBlkId));
      const curBlk = blocksList[curBlkIdx] || null;
      const curBlkTitle = curBlk
        ? (String(curBlk.title || '').trim() || i18n.boardStageFallback(curBlk.fallbackStageIndex > 0 ? curBlk.fallbackStageIndex : curBlkIdx + 1))
        : '';
      const switcherGroups = useMemo(() => {
        if (!layout) return [];
        return BOARD_LAYOUT_HELPERS.buildSwitcherGroups(layout, board);
      }, [layout, board]);
      const clampRailPos = useCallback((x, y) => {
        const vp = vpRef.current;
        const rail = railRef.current;
        if (!vp || !rail) return { x: Math.max(0, x), y: Math.max(0, y) };
        const vw = vp.clientWidth || 0;
        const vh = vp.clientHeight || 0;
        const rw = rail.offsetWidth || 0;
        const rh = rail.offsetHeight || 0;
        return {
          x: Math.max(0, Math.min(Math.max(0, vw - rw), Math.round(x))),
          y: Math.max(0, Math.min(Math.max(0, vh - rh), Math.round(y)))
        };
      }, []);

      useEffect(() => {
        if (!railPosRef.current) return;
        const clamped = clampRailPos(railPosRef.current.x, railPosRef.current.y);
        if (clamped.x !== railPosRef.current.x || clamped.y !== railPosRef.current.y) {
          setRailPos(clamped);
        }
      }, [vpSize.w, vpSize.h, railCompact, foldedRailIds, clampRailPos]);

      const startRailDrag = useCallback((ev) => {
        if (ev.button !== 0) return;
        const isLauncher = Boolean(ev.currentTarget && ev.currentTarget.classList && ev.currentTarget.classList.contains('dsh-ol-board-rlaunch'));
        if (!isLauncher && ev.target && ev.target.closest && ev.target.closest('button')) return;
        const rail = railRef.current;
        if (!rail) return;
        ev.preventDefault();
        ev.stopPropagation();
        const origin = railPosRef.current || { x: rail.offsetLeft, y: rail.offsetTop };
        const drag = { startX: ev.clientX, startY: ev.clientY, origX: origin.x, origY: origin.y, moved: false };
        if (railDragCleanupRef.current) railDragCleanupRef.current();
        railDragRef.current = drag;
        const onMove = (me) => {
          if (railDragRef.current !== drag) return;
          const dx = me.clientX - drag.startX;
          const dy = me.clientY - drag.startY;
          if (!drag.moved && Math.hypot(dx, dy) < 4) return;
          drag.moved = true;
          setHoveredRailItem(null);
          const next = clampRailPos(drag.origX + dx, drag.origY + dy);
          if (railRef.current) {
            railRef.current.classList.add('floating');
            railRef.current.style.left = `${next.x}px`;
            railRef.current.style.top = `${next.y}px`;
          }
          drag.last = next;
        };
        const cleanup = () => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onEnd);
          window.removeEventListener('pointercancel', onEnd);
          if (railDragCleanupRef.current === cleanup) railDragCleanupRef.current = null;
        };
        const onEnd = () => {
          cleanup();
          if (railDragRef.current !== drag) return;
          railDragRef.current = null;
          if (drag.moved && drag.last) {
            railSuppressClickUntilRef.current = Date.now() + 200;
            railPosRef.current = drag.last;
            setRailPos(drag.last);
          }
        };
        railDragCleanupRef.current = cleanup;
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onEnd);
        window.addEventListener('pointercancel', onEnd);
      }, [clampRailPos]);

      useEffect(() => {
        if (isSheetOpen) {
          setHoveredRailItem(null);
          return;
        }
        if (railPosRef.current) return;
        const vp = vpRef.current;
        if (vp) {
          vp.scrollTop = 0;
          const vw = vp.clientWidth || vpSize.w || 0;
          const cmdEl = vp.querySelector('.dsh-ol-board-cmdbar');
          const cmdWidth = cmdEl && cmdEl.offsetWidth > 0 ? cmdEl.offsetWidth : 0;
          const cmdHeight = cmdEl && cmdEl.offsetHeight > 0 ? cmdEl.offsetHeight : 0;
          setRailTopPx(computeLeftRailTopOffset({ viewportW: vw, topHudRevealed, cmdWidth, cmdHeight }));
        }
        const railEl = railRef.current;
        const listEl = railEl && railEl.querySelector('.dsh-ol-board-lraillist');
        const curItem = railEl && railEl.querySelector('.dsh-ol-board-lrailitem.current');
        if (listEl && curItem && typeof curItem.offsetTop === 'number') {
          const top = curItem.offsetTop;
          const bottom = top + (curItem.offsetHeight || 54);
          if (top < listEl.scrollTop) listEl.scrollTop = top;
          else if (bottom > listEl.scrollTop + listEl.clientHeight) listEl.scrollTop = bottom - listEl.clientHeight;
        }
      }, [topHudRevealed, isSheetOpen, vpSize.w, vpSize.h, curBlkId, selectedId, railCompact]);
      const renderMiniThumb = (g) => {
        const spark = buildTrajectorySparklineModel(g, { selectedCardId: selectedId, formatTurn, isZh: lang !== 'en' });
        return h('svg', { width: spark.width, height: spark.height, viewBox: `0 0 ${spark.width} ${spark.height}`, role: spark.hasInteractiveBeat ? 'group' : undefined, 'aria-hidden': spark.hasInteractiveBeat ? undefined : 'true', style: { display: 'block' } },
          spark.polyPath ? h('path', { d: spark.polyPath, fill: 'none', stroke: 'rgba(244,243,238,0.24)', strokeWidth: 1.35, strokeLinejoin: 'round', strokeLinecap: 'round' }) : null,
          spark.pts.map(({ beat: b, x, y, color: col, isSelected, tip, branchX, branchY }, j) => {
            const nodeEl = b.kind === 'goal'
              ? h('g', null,
                  h('circle', { cx: x, cy: y, r: 4.3, fill: 'rgba(106,194,198,0.22)', stroke: '#6ac2c6', strokeWidth: 1.05 }),
                  h('circle', { cx: x, cy: y, r: 1.75, fill: '#d8f3f4' })
                )
              : b.kind === 'question'
              ? h('circle', { cx: x, cy: y, r: 2.6, fill: '#1e1e1c', stroke: col, strokeWidth: 1.35 })
              : b.kind === 'pivot'
                ? h('polygon', { points: `${x.toFixed(1)},${(y - 3.5).toFixed(1)} ${(x + 3.5).toFixed(1)},${y.toFixed(1)} ${x.toFixed(1)},${(y + 3.5).toFixed(1)} ${(x - 3.5).toFixed(1)},${y.toFixed(1)}`, fill: '#e2a86b' })
                : b.kind === 'decision'
                  ? h('rect', { x: x - 2.6, y: y - 2.6, width: 5.2, height: 5.2, rx: 1.2, fill: col })
                  : b.kind === 'blocker'
                    ? h('g', null,
                        h('circle', { cx: x, cy: y, r: 4.2, fill: 'rgba(220,130,126,0.24)', stroke: '#dc827e', strokeWidth: 0.85 }),
                        h('circle', { cx: x, cy: y, r: 1.9, fill: '#dc827e' })
                      )
                    : h('circle', { cx: x, cy: y, r: 2.4, fill: col });
            const visualEl = !b.branch
              ? nodeEl
              : h('g', null,
                  nodeEl,
                  h('path', { d: `M ${x.toFixed(1)} ${(y - 2.2).toFixed(1)} Q ${x.toFixed(1)} ${(branchY + 1.8).toFixed(1)}, ${branchX.toFixed(1)} ${branchY.toFixed(1)}`, fill: 'none', stroke: '#80a9d8', strokeWidth: 1.15, strokeLinecap: 'round' }),
                  h('circle', { cx: branchX, cy: branchY, r: 1.45, fill: '#80a9d8' })
                );
            if (!b.cardId) return h('g', { key: j }, visualEl);
            const jumpBeat = (ev) => {
              ev.stopPropagation();
              setOverviewSheetOpen(false);
              focusCard(b.cardId);
            };
            return h('g', {
              key: j,
              className: `dsh-ol-board-beat${isSelected ? ' sel' : ''}`,
              'data-dsh-beat-card': b.cardId,
              role: 'button',
              tabIndex: 0,
              'aria-label': tip,
              onClick: jumpBeat,
              onKeyDown: (ev) => {
                if (ev.key === 'Enter' || ev.key === ' ') {
                  ev.preventDefault();
                  jumpBeat(ev);
                }
              }
            },
              h('title', null, tip),
              h('circle', { cx: x, cy: y, r: spark.hitR, fill: 'transparent' }),
              h('circle', { className: 'dsh-ol-board-beat-ring', cx: x, cy: y, r: 5.4 }),
              visualEl
            );
          }),
          h('rect', { x: 6, y: 42, width: 68, height: 2, rx: 1, fill: 'rgba(255,255,255,0.08)' }),
          h('rect', { x: 6, y: 42, width: spark.depthW, height: 2, rx: 1, fill: spark.barColor, fillOpacity: 0.88 }),
          spark.depthLabel
            ? h('text', { x: 74, y: 39.5, textAnchor: 'end', fill: 'rgba(244,243,238,0.72)', fontSize: 10, fontFamily: 'var(--dsh-ol-font-mono)', fontWeight: 600 }, spark.depthLabel)
            : null
        );
      };
      const formatThumbTip = (g) => formatTrajectoryThumbTitle(g, lang !== 'en');
      const branchClusterText = (cl) =>
        cl.expanded
          ? i18n.branchClusterExpanded(cl.count)
          : i18n.branchClusterCollapsed(cl.count, cl.doneCount, cl.errorCount, cl.activeCount);

      return h(
        'div',
        { className: `dsh-ol-board-stage${isRefining && !isStreamingPreview ? ' is-refining' : ''}` },
        h('div', {
          ref: vpRef,
          className: `dsh-ol-board-vp zoom-${zoomTier}${cam.zoom < 0.48 ? ' zoom-macro' : ''}${isPanning ? ' panning' : ''}`,
          style: {
            backgroundSize: `${gridStep}px ${gridStep}px`,
            backgroundPosition: `${Math.round(cam.x)}px ${Math.round(cam.y)}px`,
            '--board-zoom': cam.zoom.toFixed(4)
          },
          onPointerDown: handlePointerDown,
          onPointerMove: handlePointerMove,
          onPointerUp: handlePointerUp,
          onPointerCancel: handlePointerUp,
          onPointerLeave: () => {
            if (topHandleRef.current || topHoverRef.current) {
              topHandleRef.current = false;
              topHoverRef.current = false;
              syncTopHudVisibility();
            }
            if (dockHandleRef.current || dockHoverRef.current) {
              dockHandleRef.current = false;
              dockHoverRef.current = false;
              syncDockVisibility();
            }
          }
        },
          !layout
            ? h('div', { className: 'dsh-ol-board-empty' }, board && board.boardKind === 'global' ? i18n.globalEmpty : i18n.boardEmptyWait)
            : h('div', {
                className: `dsh-ol-board-world${camAnimating ? ' cam-anim' : ''}`,
                style: {
                  width: `${layout.width}px`,
                  height: `${layout.height}px`,
                  transform: `translate3d(${cam.x.toFixed(1)}px, ${cam.y.toFixed(1)}px, 0) scale(${cam.zoom.toFixed(4)})`
                }
              },
                h('svg', {
                  className: 'dsh-ol-board-svg',
                  width: layout.width,
                  height: layout.height,
                  viewBox: `0 0 ${layout.width} ${layout.height}`
                },
                  connectorPaths.map((d, idx) =>
                    h('path', { key: `rail-${idx}`, className: 'dsh-ol-board-brail', d, fill: 'none' })
                  ),
                  orderedEdges.map((e) => {
                    const fDim = isFilterActive && !matchSet.has(e.fromNodeId) && !matchSet.has(e.toNodeId);
                    const nAct = hasSel && lineage.activeEdgeIds.has(e.id);
                    const nUp = hasSel && lineage.upstreamEdgeIds.has(e.id);
                    const nDown = hasSel && lineage.downstreamEdgeIds.has(e.id) && !nUp;
                    const hAct = hasHover && lineage.activeEdgeIds.has(e.id);
                    const nDim = hasSel && !nAct;
                    const cls = [
                      'dsh-ol-board-edge',
                      `e-${e.type}`,
                      e.isSemantic ? 'semantic' : 'backbone',
                      nAct ? 'active' : '',
                      nUp ? 'lineage-up' : '',
                      nDown ? 'lineage-down' : '',
                      hAct ? 'hover-lineage' : '',
                      fDim || nDim ? 'dim' : ''
                    ].filter(Boolean).join(' ');
                    return h('g', { key: e.id, className: cls },
                      h('path', {
                        className: 'dsh-ol-board-eline',
                        d: e.path,
                        fill: 'none',
                        strokeDasharray: BOARD_EDGE_DASH.has(e.type) ? '5 3.5' : undefined
                      }),
                      h('path', { className: 'dsh-ol-board-earrow', d: e.arrowPath })
                    );
                  })
                ),
                h('div', { className: 'dsh-ol-board-blocks' },
                  layout.blocks.map((blk, blkIdx) => {
                    const isGlobalBlk = Boolean(board && board.boardKind === 'global');
                    const globalWs = isGlobalBlk ? String(blk.workspaceName || blk.summary || '').trim() : '';
                    const stageNum = blk.fallbackStageIndex > 0 ? blk.fallbackStageIndex : blkIdx + 1;
                    const idxBadge = blkIdx + 1 < 10 ? `0${blkIdx + 1}` : String(blkIdx + 1);
                    const blkTitle = String(blk.title || '').trim() || i18n.boardStageFallback(stageNum);
                    const isCol = Boolean(blk.isCollapsed);
                    const isPulse = pulseTarget.blockId === blk.id;
                    const cls = `dsh-ol-board-blk dsh-ol-c-${blk.colorKey || 'gray'}${isGlobalBlk ? ' global' : ''}${blk.isSynthetic ? ' synthetic' : ''}${blk.isActive ? ' active' : ''}${isCol ? ' collapsed' : ''}${isPulse ? ' dsh-ol-locate-pulse' : ''}`;
                    if (isCol) {
                      const meta = i18n.boardCollapsedSummary(blk.cardCount || 0, blk.decisionCount || 0, blk.pivotCount || 0);
                      const isEditableBlk = Boolean(onRenameBlock && (isGlobalBlk ? blk.sourceSessionId : blk.rootNodeId));
                      const isEditingBlk = Boolean(isEditableBlk && editingBlockId === blk.id);
                      const commitBlkEdit = (save) => {
                        if (blockEditCommittedRef.current) return;
                        blockEditCommittedRef.current = true;
                        const nextVal = editingBlockValue;
                        setEditingBlockId('');
                        setEditingBlockValue('');
                        if (save && onRenameBlock) {
                          onRenameBlock({
                            blockId: blk.id,
                            rootNodeId: blk.rootNodeId || '',
                            sourceSessionId: blk.sourceSessionId || '',
                            isGlobal: isGlobalBlk,
                            title: nextVal,
                            prevTitle: blk.title || ''
                          });
                        }
                      };
                      const blkTitleEl = isEditingBlk
                        ? h('input', {
                            type: 'text',
                            className: 'dsh-ol-board-binput',
                            autoFocus: true,
                            maxLength: 60,
                            value: editingBlockValue,
                            placeholder: i18n.renameTitlePlaceholder,
                            'aria-label': isGlobalBlk ? i18n.renameSessionTip : i18n.renameBlockTip,
                            onClick: (ev) => ev.stopPropagation(),
                            onChange: (ev) => setEditingBlockValue(ev.target.value),
                            onKeyDown: (ev) => {
                              if (ev.nativeEvent && ev.nativeEvent.isComposing) return;
                              ev.stopPropagation();
                              if (ev.key === 'Enter') { ev.preventDefault(); commitBlkEdit(true); }
                              else if (ev.key === 'Escape') { ev.preventDefault(); commitBlkEdit(false); }
                            },
                            onBlur: () => commitBlkEdit(true)
                          })
                        : h('span', {
                            className: 'dsh-ol-board-btitle',
                            title: blkTitle,
                            onDoubleClick: isEditableBlk && !isGlobalBlk
                              ? (ev) => {
                                  ev.stopPropagation();
                                  blockEditCommittedRef.current = false;
                                  setEditingBlockValue(blkTitle);
                                  setEditingBlockId(blk.id);
                                }
                              : undefined
                          }, blkTitle);
                      const blkEditBtn = isEditableBlk && !isEditingBlk
                        ? h('button', {
                            type: 'button',
                            className: 'dsh-ol-board-bedit',
                            title: isGlobalBlk ? i18n.renameSessionTip : i18n.renameBlockTip,
                            'aria-label': isGlobalBlk ? i18n.renameSessionTip : i18n.renameBlockTip,
                            onClick: (ev) => {
                              ev.stopPropagation();
                              blockEditCommittedRef.current = false;
                              setEditingBlockValue(blkTitle);
                              setEditingBlockId(blk.id);
                            }
                          }, ICON_EDIT())
                        : null;
                      const globalStatusText = isGlobalBlk
                        ? (blk.bucket === 'active' || blk.hasDoing
                            ? i18n.boardStageActiveBadge
                            : blk.isActive
                              ? i18n.boardStageCurrentBadge
                              : (lang === 'zh' ? (blk.statusLabelZh || '') : (blk.statusLabelEn || '')))
                        : '';
                      const blkFoldBtnCol = h('button', {
                        type: 'button',
                        className: 'dsh-ol-board-bfold',
                        title: i18n.boardExpandBlock,
                        'aria-label': i18n.boardExpandBlock,
                        onClick: (ev) => {
                          ev.stopPropagation();
                          toggleBlockFold(blk.id);
                        }
                      }, CHEVRON_RIGHT());
                      if (isGlobalBlk) {
                        const blkDrillBtnCol = onDrillSession && blk.sourceSessionId
                          ? h('button', {
                              type: 'button',
                              className: 'dsh-ol-board-bdrill',
                              title: i18n.boardDrillSession,
                              'aria-label': i18n.boardDrillSession,
                              onClick: (ev) => { ev.stopPropagation(); onDrillSession(blk.sourceSessionId); }
                            }, ICON_DRILL_BOARD())
                          : null;
                        const blkOpenBtnCol = onOpenConversation && blk.sourceSessionId
                          ? h('button', {
                              type: 'button',
                              className: 'dsh-ol-board-bopen',
                              title: i18n.globalOpenSession,
                              'aria-label': i18n.globalOpenSession,
                              onClick: (ev) => { ev.stopPropagation(); onOpenConversation(blk.sourceSessionId); }
                            }, ICON_EXTERNAL())
                          : null;
                        return h('div', {
                          key: blk.id,
                          className: cls,
                          style: { left: `${blk.x}px`, top: `${blk.y}px`, width: `${blk.w}px`, height: `${blk.h}px` },
                          onClick: (ev) => {
                            if (Date.now() < suppressClickUntilRef.current) return;
                            ev.stopPropagation();
                            focusBlock(blk.id);
                          }
                        },
                          h('div', { className: 'dsh-ol-board-bhead global' }, blkTitleEl),
                          h('div', { className: 'dsh-ol-board-bsubbar' },
                            globalWs ? h('span', { className: 'dsh-ol-board-bws', title: globalWs }, globalWs) : null,
                            globalStatusText ? h('span', { className: `dsh-ol-board-bstatus${blk.isActive ? ' active' : ''}` }, globalStatusText) : null,
                            h('span', { className: 'dsh-ol-board-bspacer' }),
                            blkEditBtn,
                            blkDrillBtnCol,
                            blkOpenBtnCol,
                            blkFoldBtnCol
                          ),
                          h('div', { className: 'dsh-ol-board-bcmeta' }, meta)
                        );
                      }
                      return h('div', {
                        key: blk.id,
                        className: cls,
                        style: { left: `${blk.x}px`, top: `${blk.y}px`, width: `${blk.w}px`, height: `${blk.h}px` },
                        onClick: (ev) => {
                          if (Date.now() < suppressClickUntilRef.current) return;
                          ev.stopPropagation();
                          focusBlock(blk.id);
                        }
                      },
                        h('div', { className: 'dsh-ol-board-bhead' },
                          h('span', { className: 'dsh-ol-board-bidx' }, idxBadge),
                          blk.phase ? h('span', { className: `dsh-ol-b-pill dsh-ol-c-${blk.colorKey || 'gray'}` }, phaseMap[blk.phase] || '') : null,
                          blkTitleEl,
                          blk.isActive ? h('span', { className: 'dsh-ol-board-bact' }, blk.hasDoing ? i18n.boardStageActiveBadge : i18n.boardStageCurrentBadge) : null,
                          blk.turnRange ? h('span', { className: 'dsh-ol-board-brange' }, blk.turnRange) : null,
                          blkEditBtn,
                          blkFoldBtnCol
                        ),
                        h('div', { className: 'dsh-ol-board-bcmeta' }, `${meta}${blk.summary ? ` · ${blk.summary}` : ''}`)
                      );
                    }
                    const isEditableBlkExp = Boolean(onRenameBlock && (isGlobalBlk ? blk.sourceSessionId : blk.rootNodeId));
                    const isEditingBlkExp = Boolean(isEditableBlkExp && editingBlockId === blk.id);
                    const commitBlkEditExp = (save) => {
                      if (blockEditCommittedRef.current) return;
                      blockEditCommittedRef.current = true;
                      const nextVal = editingBlockValue;
                      setEditingBlockId('');
                      setEditingBlockValue('');
                      if (save && onRenameBlock) {
                        onRenameBlock({
                          blockId: blk.id,
                          rootNodeId: blk.rootNodeId || '',
                          sourceSessionId: blk.sourceSessionId || '',
                          isGlobal: isGlobalBlk,
                          title: nextVal,
                          prevTitle: blk.title || ''
                        });
                      }
                    };
                    const blkTitleExpEl = isEditingBlkExp
                      ? h('input', {
                          type: 'text',
                          className: 'dsh-ol-board-binput',
                          autoFocus: true,
                          maxLength: 60,
                          value: editingBlockValue,
                          placeholder: i18n.renameTitlePlaceholder,
                          'aria-label': isGlobalBlk ? i18n.renameSessionTip : i18n.renameBlockTip,
                          onClick: (ev) => ev.stopPropagation(),
                          onChange: (ev) => setEditingBlockValue(ev.target.value),
                          onKeyDown: (ev) => {
                            if (ev.nativeEvent && ev.nativeEvent.isComposing) return;
                            ev.stopPropagation();
                            if (ev.key === 'Enter') { ev.preventDefault(); commitBlkEditExp(true); }
                            else if (ev.key === 'Escape') { ev.preventDefault(); commitBlkEditExp(false); }
                          },
                          onBlur: () => commitBlkEditExp(true)
                        })
                      : h('span', {
                          className: 'dsh-ol-board-btitle',
                          title: blkTitle,
                          onDoubleClick: isEditableBlkExp && !isGlobalBlk
                            ? (ev) => {
                                ev.stopPropagation();
                                blockEditCommittedRef.current = false;
                                setEditingBlockValue(blkTitle);
                                setEditingBlockId(blk.id);
                              }
                            : undefined
                        }, blkTitle);
                    const blkEditExpBtn = isEditableBlkExp && !isEditingBlkExp
                      ? h('button', {
                          type: 'button',
                          className: 'dsh-ol-board-bedit',
                          title: isGlobalBlk ? i18n.renameSessionTip : i18n.renameBlockTip,
                          'aria-label': isGlobalBlk ? i18n.renameSessionTip : i18n.renameBlockTip,
                          onClick: (ev) => {
                            ev.stopPropagation();
                            blockEditCommittedRef.current = false;
                            setEditingBlockValue(blkTitle);
                            setEditingBlockId(blk.id);
                          }
                        }, ICON_EDIT())
                      : null;
                    if (isGlobalBlk) {
                      const gStatusText = blk.bucket === 'active' || blk.hasDoing
                        ? i18n.boardStageActiveBadge
                        : blk.isActive
                          ? i18n.boardStageCurrentBadge
                          : (lang === 'zh' ? (blk.statusLabelZh || '') : (blk.statusLabelEn || ''));
                      const gGoal = BOARD_LAYOUT_HELPERS.getDistinctBlockGoal(blk);
                      return h('div', {
                        key: blk.id,
                        className: cls,
                        style: { left: `${blk.x}px`, top: `${blk.y}px`, width: `${blk.w}px`, height: `${blk.h}px` },
                        onClick: (ev) => {
                          if (Date.now() < suppressClickUntilRef.current) return;
                          ev.stopPropagation();
                          selectActiveBlock(blk.id);
                        }
                      },
                        h('div', {
                          className: 'dsh-ol-board-bhead global',
                          title: i18n.boardLocateStageTip,
                          onClick: (ev) => {
                            if (Date.now() < suppressClickUntilRef.current) return;
                            ev.stopPropagation();
                            focusBlock(blk.id);
                          }
                        }, blkTitleExpEl),
                        h('div', { className: 'dsh-ol-board-bsubbar' },
                          globalWs ? h('span', { className: 'dsh-ol-board-bws', title: globalWs }, globalWs) : null,
                          gStatusText ? h('span', { className: `dsh-ol-board-bstatus${blk.isActive ? ' active' : ''}` }, gStatusText) : null,
                          h('span', { className: 'dsh-ol-board-bspacer' }),
                          blkEditExpBtn,
                          onDrillSession && blk.sourceSessionId
                            ? h('button', {
                                type: 'button',
                                className: 'dsh-ol-board-bdrill',
                                title: i18n.boardDrillSession,
                                'aria-label': i18n.boardDrillSession,
                                onClick: (ev) => { ev.stopPropagation(); onDrillSession(blk.sourceSessionId); }
                              }, ICON_DRILL_BOARD())
                            : null,
                          onOpenConversation && blk.sourceSessionId
                            ? h('button', {
                                type: 'button',
                                className: 'dsh-ol-board-bopen',
                                title: i18n.globalOpenSession,
                                'aria-label': i18n.globalOpenSession,
                                onClick: (ev) => { ev.stopPropagation(); onOpenConversation(blk.sourceSessionId); }
                              }, ICON_EXTERNAL())
                            : null,
                          h('button', {
                            type: 'button',
                            className: 'dsh-ol-board-bfold',
                            title: i18n.boardCollapseBlock,
                            'aria-label': i18n.boardCollapseBlock,
                            onClick: (ev) => {
                              ev.stopPropagation();
                              toggleBlockFold(blk.id);
                            }
                          }, CHEVRON_DOWN())
                        ),
                        gGoal
                          ? h('button', {
                              type: 'button',
                              className: 'dsh-ol-board-bgoal',
                              title: `${i18n.boardGoalLabel}: ${gGoal}`,
                              onClick: (ev) => {
                                if (Date.now() < suppressClickUntilRef.current) return;
                                ev.stopPropagation();
                                if (blk.goalCardId) focusCard(blk.goalCardId);
                              }
                            },
                              h('span', { 'aria-hidden': 'true', style: { flexShrink: 0, fontWeight: 600 } }, '◎'),
                              h('span', { className: 'dsh-ol-board-bgoal-txt' }, gGoal)
                            )
                          : null
                      );
                    }
                    return h('div', {
                      key: blk.id,
                      className: cls,
                      style: { left: `${blk.x}px`, top: `${blk.y}px`, width: `${blk.w}px`, height: `${blk.h}px` },
                      onClick: (ev) => {
                        if (Date.now() < suppressClickUntilRef.current) return;
                        ev.stopPropagation();
                        selectActiveBlock(blk.id);
                      }
                    },
                      h('div', {
                        className: 'dsh-ol-board-bhead',
                        title: i18n.boardLocateStageTip,
                        onClick: (ev) => {
                          if (Date.now() < suppressClickUntilRef.current) return;
                          ev.stopPropagation();
                          focusBlock(blk.id);
                        }
                      },
                        h('span', { className: 'dsh-ol-board-bidx' }, idxBadge),
                        blk.phase ? h('span', { className: `dsh-ol-b-pill dsh-ol-c-${blk.colorKey || 'gray'}` }, phaseMap[blk.phase] || '') : null,
                        blkTitleExpEl,
                        blk.isActive ? h('span', { className: 'dsh-ol-board-bact' }, blk.hasDoing ? i18n.boardStageActiveBadge : i18n.boardStageCurrentBadge) : null,
                        blk.turnRange ? h('span', { className: 'dsh-ol-board-brange' }, blk.turnRange) : null,
                        blkEditExpBtn,
                        h('button', {
                          type: 'button',
                          className: 'dsh-ol-board-bfold',
                          title: i18n.boardCollapseBlock,
                          'aria-label': i18n.boardCollapseBlock,
                          onClick: (ev) => {
                            ev.stopPropagation();
                            toggleBlockFold(blk.id);
                          }
                        }, CHEVRON_DOWN()),
                        h('button', {
                          type: 'button',
                          className: 'dsh-ol-board-bcopy',
                          title: i18n.boardCopyStage,
                          'aria-label': i18n.boardCopyStage,
                          onClick: (ev) => {
                            ev.stopPropagation();
                            if (onCopyHandoff && typeof BOARD_LAYOUT_HELPERS.blockToHandoffMarkdown === 'function') {
                              onCopyHandoff(BOARD_LAYOUT_HELPERS.blockToHandoffMarkdown(board, blk.id, lang));
                            }
                          }
                        }, ICON_COPY())
                      ),
                      blk.summary ? h('div', { className: 'dsh-ol-board-bsum', title: blk.summary }, blk.summary) : null
                    );
                  })
                ),
                h('div', { className: 'dsh-ol-board-elabels' },
                  orderedEdges.filter((e) => e.isSemantic && e.label).map((e) => {
                    const fDim = isFilterActive && !matchSet.has(e.fromNodeId) && !matchSet.has(e.toNodeId);
                    const nAct = hasSel && lineage.activeEdgeIds.has(e.id);
                    const nDim = hasSel && !nAct;
                    return h('span', {
                      key: e.id,
                      className: `dsh-ol-board-elabel${e.lane >= 0 ? ' detour' : ''}${nAct ? ' active' : ''}${fDim || nDim ? ' dim' : ''}`,
                      style: { left: `${e.labelPos.x}px`, top: `${e.labelPos.y}px` }
                    }, e.label);
                  })
                ),
                h('div', { className: 'dsh-ol-board-cards' },
                  layout.cards.map((c) => {
                    const stMeta = getStatusMeta(c.effectiveStatus);
                    const roleLbl = c.isBranch ? (lang === 'zh' ? c.branchRoleZh : c.branchRoleEn) : '';
                    const stepLbl = c.stepKind ? (stepMap[c.stepKind] || '') : roleLbl;
                    const isMatch = !isFilterActive || matchSet.has(c.id);
                    const isSel = hasSel && c.id === selectedId;
                    const isUp = hasSel && lineage.upstreamNodes.has(c.id);
                    const isDown = hasSel && lineage.downstreamNodes.has(c.id);
                    const isLin = hasSel && lineage.lineageNodes.has(c.id);
                    const isHovLin = hasHover && lineage.lineageNodes.has(c.id) && c.id !== hoveredId;
                    const isNb = isLin && !isSel;
                    const firstDc = !c.isCompact && !c.isMiniBranch && Array.isArray(c.decisionChoices)
                      ? c.decisionChoices.find((dc) => dc && dc.chosen)
                      : null;
                    const dcRejText = firstDc && Array.isArray(firstDc.rejected) && firstDc.rejected[0] ? String(firstDc.rejected[0]).trim() : '';
                    const cueText = !c.isCompact && !c.isMiniBranch && !(firstDc && c.whyIsAutoDecision) ? (c.why || '') : '';
                    const isGoalCard = c.stepKind === 'goal';
                    const stepChipText = isGoalCard && stepLbl ? `◎ ${stepLbl}` : stepLbl;
                    const cls = [
                      'dsh-ol-board-card',
                      `dsh-ol-c-${c.stepColorKey || 'gray'}`,
                      isGoalCard ? 'goal-card' : '',
                      c.isBranch ? 'branch' : '',
                      c.isMiniBranch ? 'mini-branch' : '',
                      c.salience === 'spine' ? 'spine' : '',
                      c.isCompact ? 'compact' : '',
                      c.h < 78 ? 'short-card' : '',
                      c.isSuperseded ? 'superseded' : '',
                      c.isTailUnrefined ? 'tail' : '',
                      c.isStale ? 'stale' : '',
                      isSel ? 'selected' : '',
                      pulseTarget.cardId === c.id ? 'dsh-ol-locate-pulse' : '',
                      isNb ? 'neighbor' : '',
                      isUp ? 'lineage-up' : '',
                      isDown ? 'lineage-down' : '',
                      isHovLin ? 'hover-lineage' : '',
                      isFilterActive ? (isMatch ? 'spotlit' : 'dim') : '',
                      hasSel && !isLin ? (isFilterActive && isMatch ? 'nbdim' : 'dim') : ''
                    ].filter(Boolean).join(' ');
                    return h('div', {
                      key: c.id,
                      'data-dsh-board-card': c.id,
                      className: cls,
                      style: { left: `${c.x}px`, top: `${c.y}px`, width: `${c.w}px`, height: `${c.h}px`, '--card-st-color': stMeta.color },
                      role: 'button',
                      tabIndex: 0,
                      onMouseEnter: () => { if (!hasSel) setHoveredId(c.id); },
                      onMouseLeave: () => { if (!hasSel) setHoveredId((cur) => (cur === c.id ? null : cur)); },
                      onClick: (ev) => {
                        if (Date.now() < suppressClickUntilRef.current) return;
                        ev.stopPropagation();
                        setHoveredId(null);
                        if (c.blockId) {
                          lastFocusedBlockIdRef.current = c.blockId;
                          setFocusedBlockId(c.blockId);
                        }
                        setSelectedId((cur) => (cur === c.id ? null : c.id));
                      },
                      onDoubleClick: (ev) => {
                        ev.preventDefault();
                        ev.stopPropagation();
                        if (onDoubleClickNode) onDoubleClickNode(c.id);
                      },
                      onKeyDown: (ev) => {
                        if (ev.target !== ev.currentTarget || ev.isComposing || (ev.key !== 'Enter' && ev.key !== ' ')) return;
                        ev.preventDefault();
                        ev.stopPropagation();
                        if (c.blockId) {
                          lastFocusedBlockIdRef.current = c.blockId;
                          setFocusedBlockId(c.blockId);
                        }
                        setSelectedId((cur) => (cur === c.id ? null : c.id));
                      }
                    },
                      h('div', { className: 'dsh-ol-board-chead' },
                        h('span', { style: { color: stMeta.color, display: 'inline-flex', flexShrink: 0 } }, renderStatusSvgEl(c.effectiveStatus, false, 12)),
                        c.isBranch
                          ? h('span', { className: 'dsh-ol-board-cturn' }, c.kind === 'swarm' ? ICON_SWARM() : ICON_SUBAGENT())
                          : c.turn > 0
                            ? h('span', { className: 'dsh-ol-board-cturn' }, formatTurn(c.turn))
                            : null,
                        stepChipText ? h('span', { className: `dsh-ol-b-pill dsh-ol-c-${c.stepColorKey || 'gray'}` }, stepChipText) : null,
                        h('span', { style: { flex: 1 } }),
                        c.isSuperseded ? h('span', { className: 'dsh-ol-board-suptag' }, i18n.boardSupersededTag) : null,
                        c.isTailUnrefined ? h('span', { className: 'dsh-ol-board-tailtag' }, i18n.boardTailTag) : null,
                        c.pinned ? h('span', { style: { color: 'var(--dsh-ol-warn)', display: 'inline-flex' } }, ICON_PIN_FILLED(9)) : null,
                        c.isStale ? h('span', { style: { color: 'var(--dsh-ol-warn)', display: 'inline-flex' } }, ICON_STALE()) : null
                      ),
                      h('div', { className: 'dsh-ol-board-ctitle' }, c.title),
                      c.conclusion ? h('div', { className: 'dsh-ol-board-cconc' }, c.conclusion) : null,
                      firstDc
                        ? h('div', { className: 'dsh-ol-board-cdc' },
                            h('div', { className: 'dsh-ol-board-cdc-row chosen' },
                              h('span', { className: 'dsh-ol-board-cdc-mark' }, '✓'),
                              h('span', null, firstDc.chosen)
                            ),
                            dcRejText
                              ? h('div', { className: 'dsh-ol-board-cdc-row rejected' },
                                  h('span', { className: 'dsh-ol-board-cdc-mark' }, '✕'),
                                  h('span', null, dcRejText)
                                )
                              : null
                          )
                        : null,
                      cueText ? h('div', { className: `dsh-ol-board-ccue ${c.why ? 'why' : 'thinking'}` }, cueText) : null,
                      ((c.reasoningPreview && c.reasoningPreview !== c.why) || (Array.isArray(c.openItems) && c.openItems.length > 0) || (Array.isArray(c.touchedFiles) && c.touchedFiles.length > 0))
                        ? h('div', { className: 'dsh-ol-board-closeup' },
                            c.reasoningPreview && c.reasoningPreview !== c.why
                              ? h('div', { className: 'dsh-ol-board-creason' }, c.reasoningPreview)
                              : null,
                            Array.isArray(c.openItems) && c.openItems.length > 0
                              ? c.openItems.slice(0, 2).map((oi, oiIdx) =>
                                  h('div', { key: oiIdx, className: 'dsh-ol-board-copen' },
                                    h('span', { className: 'dsh-ol-board-copendot' }),
                                    h('span', { className: 'dsh-ol-board-copentxt' }, oi)
                                  )
                                )
                              : null,
                            Array.isArray(c.touchedFiles) && c.touchedFiles.length > 0
                              ? h('div', { className: 'dsh-ol-board-cfiles' },
                                  c.touchedFiles.slice(0, 2).map((fp) =>
                                    h('button', {
                                      key: fp,
                                      type: 'button',
                                      className: 'dsh-ol-board-cfile',
                                      title: fp,
                                      onClick: (ev) => {
                                        ev.stopPropagation();
                                        if (onOpenFile) onOpenFile(fp);
                                      }
                                    }, ICON_FILE(), h('span', null, String(fp).split(/[\\/]/).pop() || String(fp)))
                                  ),
                                  c.touchedFiles.length > 2
                                    ? h('span', { className: 'dsh-ol-board-cmore' }, `+${c.touchedFiles.length - 2}`)
                                    : null
                                )
                              : null
                          )
                        : null,
                      !c.isCompact && !c.isMiniBranch && (c.isBranch || c.verifiedByCommand || (c.touchedFiles && c.touchedFiles.length > 0) || (c.openItems && c.openItems.length > 0))
                        ? h('div', { className: 'dsh-ol-board-cfoot' },
                            c.isBranch ? h('span', null, c.kind === 'swarm' ? i18n.swarm : i18n.sub) : null,
                            c.verifiedByCommand && !c.isStale ? h('span', { style: { color: 'var(--dsh-ol-ok)', fontWeight: 600 } }, '✓') : null,
                            c.touchedFiles && c.touchedFiles.length > 0 ? h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '2px' } }, ICON_FILE(), h('span', null, c.touchedFiles.length)) : null,
                            c.openItems && c.openItems.length > 0 ? h('span', { style: { color: 'var(--dsh-ol-warn)' } }, i18n.openCountLabel(c.openItems.length)) : null
                          )
                        : null
                    );
                  }),
                  (layout.foldPills || []).map((p) =>
                    h('button', {
                      key: p.id,
                      type: 'button',
                      className: 'dsh-ol-board-fpill',
                      style: { left: `${p.x}px`, top: `${p.y}px`, width: `${p.w}px`, height: `${p.h}px` },
                      title: (p.titles || []).join(' · '),
                      onClick: (ev) => {
                        if (Date.now() < suppressClickUntilRef.current) return;
                        ev.stopPropagation();
                        toggleCluster(p.id);
                      }
                    },
                      h('span', { className: 'dsh-ol-board-fpill-cnt' }, i18n.foldRoutine(p.count)),
                      (p.titles || []).length > 0
                        ? h('span', { className: 'dsh-ol-board-fpill-prev' }, (p.titles || []).slice(0, 2).join(' / '))
                        : null
                    )
                  ),
                  (layout.compactionDividers || []).map((cd) =>
                    h('div', {
                      key: cd.id,
                      className: 'dsh-ol-board-cpdiv',
                      style: { left: `${cd.x}px`, top: `${cd.y}px`, width: `${cd.w}px` }
                    },
                      h('span', null, `${i18n.compactedTag} #${cd.compactionIndex || 1}`)
                    )
                  ),
                  (layout.branchClusters || []).map((cl) =>
                    h('button', {
                      key: cl.id,
                      type: 'button',
                      className: `dsh-ol-board-bcluster${cl.expanded ? ' expanded' : ''}${cl.errorCount > 0 ? ' warn' : ''}`,
                      style: { left: `${cl.x}px`, top: `${cl.y}px`, width: `${cl.w}px`, height: `${cl.h}px` },
                      onClick: (ev) => {
                        if (Date.now() < suppressClickUntilRef.current) return;
                        ev.stopPropagation();
                        toggleCluster(cl.id);
                      }
                    },
                      h('span', { style: { display: 'inline-flex', flexShrink: 0 } }, ICON_SUBAGENT()),
                      h('span', null, branchClusterText(cl))
                    )
                  ),
                  layout.outcomeRect && board && board.outcome
                    ? (() => {
                        const out = board.outcome;
                        const r = layout.outcomeRect;
                        const hasDeliv = (out.deliverableRefs || []).length > 0 || (out.artifacts || []).length > 0 || (out.files || []).length > 0;
                        return h('div', {
                          className: 'dsh-ol-board-outcome',
                          style: { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` }
                        },
                          h('div', { className: 'dsh-ol-board-ohead' },
                            h('span', { className: 'dsh-ol-board-otitle' }, i18n.boardOutcomeTitle),
                            out.verifiedCount > 0 ? h('span', { className: 'dsh-ol-board-ook' }, `${out.verifiedCount} ✓`) : null,
                            out.staleCount > 0 ? h('span', { className: 'dsh-ol-board-ostale' }, `${out.staleCount} ${i18n.stale}`) : null,
                            h('span', { style: { flex: 1 } }),
                            h('button', {
                              type: 'button',
                              className: 'dsh-ol-board-ocopy',
                              onClick: (ev) => {
                                ev.stopPropagation();
                                if (onCopyOutcome && typeof BOARD_LAYOUT_HELPERS.sessionOutcomeToMarkdown === 'function') {
                                  onCopyOutcome(BOARD_LAYOUT_HELPERS.sessionOutcomeToMarkdown(board, sessionTitle || '', lang));
                                }
                              }
                            }, ICON_COPY(), h('span', null, i18n.boardCopyOutcome))
                          ),
                          out.goal
                            ? h('div', { className: 'dsh-ol-board-osec osec-goal' },
                                h('div', { className: 'dsh-ol-board-osect' }, i18n.boardOutcomeGoal),
                                h('button', {
                                  type: 'button',
                                  className: 'dsh-ol-board-oitem goal',
                                  onClick: (ev) => {
                                    if (Date.now() < suppressClickUntilRef.current) return;
                                    ev.stopPropagation();
                                    if (out.goalCardId) focusCard(out.goalCardId);
                                  }
                                },
                                  h('span', { className: 'dsh-ol-board-oturn', 'aria-hidden': 'true' }, '◎'),
                                  h('span', { className: 'dsh-ol-board-otext' }, out.goal)
                                )
                              )
                            : null,
                          (out.decisions || []).length > 0
                            ? h('div', { className: 'dsh-ol-board-osec osec-decisions' },
                                h('div', { className: 'dsh-ol-board-osect' }, i18n.boardOutcomeDecisions),
                                out.decisions.map((d, idx) =>
                                  h('button', {
                                    key: `${d.nodeId}-${idx}`,
                                    type: 'button',
                                    className: 'dsh-ol-board-oitem',
                                    onClick: (ev) => {
                                      if (Date.now() < suppressClickUntilRef.current) return;
                                      ev.stopPropagation();
                                      focusCard(d.nodeId);
                                    }
                                  },
                                    h('span', { className: 'dsh-ol-board-oturn' }, d.turn > 0 ? formatTurn(d.turn) : '•'),
                                    h('span', { className: 'dsh-ol-board-otext' }, d.title)
                                  )
                                )
                              )
                            : null,
                          hasDeliv
                            ? h('div', { className: 'dsh-ol-board-osec osec-deliv' },
                                h('div', { className: 'dsh-ol-board-osect' }, i18n.boardOutcomeDeliverables),
                                h('div', { className: 'dsh-ol-board-ochips' },
                                  (out.deliverableRefs || []).map((ref) =>
                                    h('span', { key: ref, className: 'dsh-ol-board-oref' }, ref)
                                  ),
                                  (out.artifacts || []).map((a, idx) =>
                                    a.path
                                      ? h('button', {
                                          key: `a-${idx}-${a.label}`,
                                          type: 'button',
                                          className: 'dsh-ol-board-ochip',
                                          onClick: (ev) => {
                                            if (Date.now() < suppressClickUntilRef.current) return;
                                            ev.stopPropagation();
                                            if (onOpenFile) onOpenFile(a.path);
                                          }
                                        }, a.label)
                                      : h('span', { key: `a-${idx}-${a.label}`, className: 'dsh-ol-board-otag' }, a.label)
                                  ),
                                  (out.files || []).slice(0, 6).map((f) =>
                                    h('button', {
                                      key: f,
                                      type: 'button',
                                      className: 'dsh-ol-board-ochip',
                                      onClick: (ev) => {
                                        if (Date.now() < suppressClickUntilRef.current) return;
                                        ev.stopPropagation();
                                        if (onOpenFile) onOpenFile(f);
                                      }
                                    }, String(f).split(/[\\/]/).pop())
                                  ),
                                  out.totalFilesCount > 6 ? h('span', { className: 'dsh-ol-board-omore' }, `+${out.totalFilesCount - 6}`) : null
                                )
                              )
                            : null,
                          (out.openItems || []).length > 0
                            ? h('div', { className: 'dsh-ol-board-osec osec-open' },
                                h('div', { className: 'dsh-ol-board-osect' }, i18n.boardOutcomeOpen),
                                out.openItems.slice(0, 4).map((o, idx) =>
                                  h('button', {
                                    key: `o-${o.nodeId}-${idx}`,
                                    type: 'button',
                                    className: 'dsh-ol-board-oitem open',
                                    onClick: (ev) => {
                                      if (Date.now() < suppressClickUntilRef.current) return;
                                      ev.stopPropagation();
                                      focusCard(o.nodeId);
                                    }
                                  },
                                    h('span', { className: 'dsh-ol-board-oturn' }, o.turn > 0 ? formatTurn(o.turn) : '○'),
                                    h('span', { className: 'dsh-ol-board-otext' }, o.text)
                                  )
                                )
                              )
                            : null
                        );
                      })()
                    : null
                )
              ),
          layout && nodesCount > 0
            ? h('button', {
                type: 'button',
                className: `dsh-ol-board-thandle${topHudRevealed ? ' faded' : ''}`,
                title: i18n.boardTopRevealTip,
                'aria-label': i18n.boardTopRevealTip,
                onPointerEnter: () => { topHandleRef.current = true; syncTopHudVisibility(); },
                onFocus: () => { topHandleRef.current = true; syncTopHudVisibility(); },
                onBlur: () => { topHandleRef.current = false; syncTopHudVisibility(); },
                onClick: (ev) => { ev.stopPropagation(); topHandleRef.current = true; syncTopHudVisibility(); }
              }, h('span', { className: 'dsh-ol-board-thpill', 'aria-hidden': 'true' }))
            : null,
          layout && nodesCount > 0
            ? (() => {
                const toggleSheet = (ev) => {
                  ev.stopPropagation();
                  const next = !isSheetOpen;
                  setOverviewSheetOpen(next);
                  if (next) {
                    setHoveredRailItem(null);
                    setZoomPopOpen(false);
                  }
                };
                const { pivotsByBlockId, unmappedPivots, groupsWithPivotsCount, effectiveFilter: effFilter, visibleGroups } =
                  isSheetOpen
                    ? buildOverviewPivotIndex({ groups: switcherGroups, pivots, layout, boardVm: board, isGlobal: isGlobalBoard, filter: overviewListFilter })
                    : { pivotsByBlockId: new Map(), unmappedPivots: [], groupsWithPivotsCount: 0, effectiveFilter: 'all', visibleGroups: switcherGroups };
                const overviewTitle = isGlobalBoard ? i18n.globalEvolutionTitle : i18n.boardPivotsTitle;
                const overviewChipLabel = isGlobalBoard ? i18n.boardOverviewEvoShort : i18n.boardPivotsTitle;
                const sectionLabel = isGlobalBoard ? i18n.boardOverviewSessions : i18n.boardOverviewStages;
                const hasAnyChip = goalIds.length > 0 || blocksList.length > 0 || attentionIds.length > 0 || hasRealPivot || hasOutcome;
                const activeBlockFallbackId = (board && board.activeBlockId) || (blocksList.length > 0 ? blocksList[blocksList.length - 1].id : '');
                const hasExpandedOther = blocksList.some((b) => b.id !== activeBlockFallbackId && !collapsedBlockIds.has(b.id));
                const footHint = pivots.length > 0
                  ? (isGlobalBoard ? i18n.boardOverviewFootStats(switcherGroups.length, pivots.length) : i18n.boardOverviewStageFootStats(switcherGroups.length, pivots.length))
                  : '';

                return h('div', { className: `dsh-ol-board-hudbar${topHudRevealed ? ' revealed' : ''}` },
                  h('div', {
                    className: 'dsh-ol-board-tophud',
                    onPointerEnter: () => { topHoverRef.current = true; syncTopHudVisibility(); },
                    onPointerLeave: () => { topHoverRef.current = false; syncTopHudVisibility(); },
                    onFocus: (ev) => {
                      let isVis = true;
                      try {
                        isVis = Boolean(ev && ev.target && typeof ev.target.matches === 'function' && ev.target.matches(':focus-visible'));
                      } catch {}
                      if (isVis) {
                        topFocusRef.current = true;
                        syncTopHudVisibility();
                      }
                    },
                    onBlur: (ev) => {
                      const next = ev && ev.relatedTarget;
                      if (!ev.currentTarget || !next || !ev.currentTarget.contains(next)) {
                        topFocusRef.current = false;
                        syncTopHudVisibility();
                      }
                    }
                  },
                    h('div', { className: `dsh-ol-board-cmdbar${isSheetOpen ? ' open' : ''}` },
                      h('button', {
                        type: 'button',
                        className: `dsh-ol-board-crumb${isSheetOpen ? ' open' : ''}`,
                        title: i18n.boardSwitcherTip,
                        'aria-expanded': isSheetOpen ? 'true' : 'false',
                        onClick: toggleSheet
                      },
                        h('span', { className: 'dsh-ol-board-ctrail' },
                          drillContext && drillContext.rootLabel
                            ? h('span', { className: 'dsh-ol-board-cseg root' }, drillContext.rootLabel)
                            : h('span', { className: 'dsh-ol-board-cseg root' }, isGlobalBoard ? i18n.boardGlobalRoot : (sessionTitle || i18n.defaultTitle)),
                          drillContext && drillContext.sessionTitle
                            ? h('span', { className: 'dsh-ol-board-csep2' }, '/')
                            : null,
                          drillContext && drillContext.sessionTitle
                            ? h('span', { className: 'dsh-ol-board-cseg' }, drillContext.sessionTitle)
                            : null,
                          curBlkTitle ? h('span', { className: 'dsh-ol-board-csep2' }, '/') : null,
                          curBlkTitle ? h('span', { className: 'dsh-ol-board-cseg' }, curBlkTitle) : null,
                          selCard ? h('span', { className: 'dsh-ol-board-csep2' }, '/') : null,
                          selCard ? h('span', { className: 'dsh-ol-board-cseg leaf' }, selCard.turn > 0 ? formatTurn(selCard.turn) : selCard.title) : null
                        ),
                        isSheetOpen ? ICON_CHEVRON_UP() : CHEVRON_DOWN()
                      ),
                      hasAnyChip ? h('span', { className: 'dsh-ol-board-vdiv', 'aria-hidden': 'true' }) : null,
                      hasAnyChip
                        ? h('div', { className: 'dsh-ol-board-chips' },
                            goalIds.length > 0
                              ? h('button', { type: 'button', className: 'dsh-ol-board-hudchip goal', title: i18n.boardLocateGoalTip, onClick: (ev) => { ev.stopPropagation(); focusNextGoal(); } },
                                  h('span', { 'aria-hidden': 'true' }, '◎'),
                                  h('span', null, i18n.boardLocateGoal),
                                  goalIds.length > 1 ? h('span', { className: 'dsh-ol-board-loccnt' }, goalIds.length) : null
                                )
                              : null,
                            blocksList.length > 0
                              ? h('button', { type: 'button', className: `dsh-ol-board-hudchip current${isLive ? ' live' : ''}`, title: i18n.boardLocateCurrentTip, onClick: (ev) => { ev.stopPropagation(); focusCurrent(); } },
                                  isLive ? h('span', { className: 'dsh-ol-board-livedot' }) : ICON_TARGET(),
                                  h('span', null, isLive ? i18n.boardLocateCurrentLive : i18n.boardLocateCurrent)
                                )
                              : null,
                            attentionIds.length > 0
                              ? h('button', { type: 'button', className: 'dsh-ol-board-hudchip attention', title: i18n.boardLocateAttentionTip, onClick: (ev) => { ev.stopPropagation(); focusNextAttention(); } },
                                  h('span', null, i18n.boardLocateAttention),
                                  h('span', { className: 'dsh-ol-board-loccnt' }, attentionIds.length)
                                )
                              : null,
                            hasRealPivot
                              ? h('button', { type: 'button', className: `dsh-ol-board-hudchip pivots${isSheetOpen ? ' open' : ''}`, 'aria-expanded': isSheetOpen ? 'true' : 'false', onClick: toggleSheet },
                                  h('span', null, `${overviewChipLabel}${pivots.length > 0 ? ` · ${pivots.length}` : ''}`)
                                )
                              : null,
                            hasOutcome
                              ? h('button', { type: 'button', className: 'dsh-ol-board-hudchip outcome', onClick: (ev) => { ev.stopPropagation(); focusOutcome(); } }, i18n.boardOutcomeJump)
                              : null
                          )
                        : null
                    ),
                    isSheetOpen
                      ? h('div', { className: 'dsh-ol-board-swpop', role: 'dialog', onClick: (ev) => ev.stopPropagation() },
                          hasRealPivot
                            ? h('div', { className: 'dsh-ol-board-ovhead' },
                                h('span', { className: 'dsh-ol-board-ovtitle' }, overviewTitle),
                                isGlobalBoard && board && board.synthesisStale ? h('span', { className: 'dsh-ol-board-ovstale' }, i18n.globalSynthesisStale) : null,
                                h('div', { className: 'dsh-ol-board-ovacts' },
                                  summary ? h('button', { type: 'button', className: 'dsh-ol-board-ovghost', onClick: () => setNarrativeCollapsed((v) => !v) }, narrativeCollapsed ? i18n.boardOverviewShowSummary : i18n.boardOverviewHideSummary) : null,
                                  h('button', { type: 'button', className: 'dsh-ol-board-ovclose', 'aria-label': i18n.boardCollapse, onClick: () => setOverviewSheetOpen(false) }, '×')
                                )
                              )
                            : h('div', { className: 'dsh-ol-board-ovsub top' },
                                h('span', { className: 'dsh-ol-board-ovlbl' }, `${sectionLabel} · ${switcherGroups.length}`),
                                h('button', { type: 'button', className: 'dsh-ol-board-ovclose', 'aria-label': i18n.boardCollapse, onClick: () => setOverviewSheetOpen(false) }, '×')
                              ),
                          board && board.goal
                            ? h('button', {
                                type: 'button',
                                className: 'dsh-ol-board-ovgoal',
                                onClick: () => { setOverviewSheetOpen(false); if (board.goalCardId) focusCard(board.goalCardId); }
                              },
                                h('span', { className: 'dsh-ol-board-ovgoal-lbl' }, `◎ ${isGlobalBoard ? i18n.boardGlobalGoalLabel : i18n.boardSessionGoalLabel}`),
                                h('span', { className: 'dsh-ol-board-ovgoal-txt' }, board.goal)
                              )
                            : null,
                          hasRealPivot && summary && !narrativeCollapsed
                            ? h('div', { className: 'dsh-ol-board-ovnarr' }, h('p', { className: 'dsh-ol-board-ovsum' }, summary))
                            : null,
                          hasRealPivot && unmappedPivots.length > 0 && !narrativeCollapsed
                            ? h('div', { className: 'dsh-ol-board-ovunmap' },
                                unmappedPivots.map((p, idx) => {
                                  const arrow = p.from && p.to ? `${p.from} → ${p.to}` : p.to || p.from || p.reason;
                                  const prefix = isGlobalBoard && p.sessionTitle ? `${p.sessionTitle} · ` : '';
                                  return h('button', {
                                    key: `un-${p.nodeId}-${idx}`,
                                    type: 'button',
                                    className: `dsh-ol-board-ipivot${selectedId === p.nodeId ? ' active' : ''}`,
                                    title: p.reason || arrow,
                                    onClick: () => { setOverviewSheetOpen(false); focusCard(p.nodeId); }
                                  }, `↳ ${prefix}${arrow}`);
                                })
                              )
                            : null,
                          hasRealPivot && switcherGroups.length > 0
                            ? h('div', { className: 'dsh-ol-board-ovsub' },
                                h('span', { className: 'dsh-ol-board-ovlbl' }, `${sectionLabel} · ${switcherGroups.length}`),
                                groupsWithPivotsCount > 0 && groupsWithPivotsCount < switcherGroups.length
                                  ? h('div', { className: 'dsh-ol-board-ovfilt', role: 'tablist' },
                                      h('button', { type: 'button', role: 'tab', 'aria-selected': effFilter === 'all' ? 'true' : 'false', className: `dsh-ol-board-ovfbtn${effFilter === 'all' ? ' active' : ''}`, onClick: () => setOverviewListFilter('all') }, i18n.boardOverviewAllCount(switcherGroups.length)),
                                      h('button', { type: 'button', role: 'tab', 'aria-selected': effFilter === 'pivots' ? 'true' : 'false', className: `dsh-ol-board-ovfbtn${effFilter === 'pivots' ? ' active' : ''}`, onClick: () => setOverviewListFilter('pivots') }, i18n.boardOverviewPivotsOnly(groupsWithPivotsCount))
                                    )
                                  : null
                              )
                            : null,
                          h('div', { className: 'dsh-ol-board-swlist' },
                            visibleGroups.map((g) => {
                              const title = g.title || i18n.boardStageFallback(g.index + 1);
                              const stats = [i18n.boardCardCount(g.cardCount)];
                              if (g.doneCount > 0) stats.push(i18n.boardStatusDoneCount(g.doneCount));
                              if (g.attentionCount > 0) stats.push(i18n.boardStatusAttentionCount(g.attentionCount));
                              if (g.activeCount > 0) stats.push(i18n.boardStatusActiveCount(g.activeCount));
                              if (g.openCount > 0) stats.push(i18n.boardStatusOpenCount(g.openCount));
                              const rowPivots = pivotsByBlockId.get(g.blockId) || [];
                              return h('div', {
                                key: g.blockId,
                                className: `dsh-ol-board-swrow${g.blockId === curBlkId ? ' current' : ''}`,
                                role: 'button',
                                tabIndex: 0,
                                onClick: () => { setOverviewSheetOpen(false); focusBlock(g.blockId); },
                                onKeyDown: (ev) => {
                                  if (ev.target && ev.target.closest && ev.target.closest('button, [data-dsh-beat-card]')) return;
                                  if (ev.key === 'Enter' || ev.key === ' ') {
                                    ev.preventDefault();
                                    setOverviewSheetOpen(false);
                                    focusBlock(g.blockId);
                                  }
                                }
                              },
                                h('div', { className: 'dsh-ol-board-swthumb', title: formatThumbTip(g) || undefined }, renderMiniThumb(g)),
                                h('div', { className: 'dsh-ol-board-swmeta' },
                                  h('div', { className: 'dsh-ol-board-swtitle' }, title),
                                  h('div', { className: 'dsh-ol-board-swsub' },
                                    isGlobalBoard && g.workspaceName ? h('span', { className: 'dsh-ol-board-swws' }, g.workspaceName) : null,
                                    isGlobalBoard && g.workspaceName ? h('span', { className: 'dsh-ol-board-swsep', 'aria-hidden': 'true' }, '·') : null,
                                    h('span', null, stats.join(' · '))
                                  ),
                                  BOARD_LAYOUT_HELPERS.getDistinctBlockGoal(g)
                                    ? h('button', {
                                        type: 'button',
                                        className: 'dsh-ol-board-igoal',
                                        title: `${i18n.boardGoalLabel}: ${BOARD_LAYOUT_HELPERS.getDistinctBlockGoal(g)}`,
                                        onClick: (ev) => { ev.stopPropagation(); setOverviewSheetOpen(false); if (g.goalCardId) focusCard(g.goalCardId); }
                                      }, `◎ ${BOARD_LAYOUT_HELPERS.getDistinctBlockGoal(g)}`)
                                    : null,
                                  rowPivots.map((p, pidx) => {
                                    const arrow = p.from && p.to ? `${p.from} → ${p.to}` : p.to || p.from || p.reason;
                                    return h('button', {
                                      key: `${p.nodeId}-${pidx}`,
                                      type: 'button',
                                      className: `dsh-ol-board-ipivot${selectedId === p.nodeId ? ' active' : ''}`,
                                      title: p.reason || arrow,
                                      onClick: (ev) => { ev.stopPropagation(); setOverviewSheetOpen(false); focusCard(p.nodeId); }
                                    }, `↳ ${arrow}`);
                                  })
                                ),
                                isGlobalBoard && onDrillSession && g.sourceSessionId
                                  ? h('button', {
                                      type: 'button',
                                      className: 'dsh-ol-board-swdrill',
                                      title: i18n.boardDrillSession,
                                      'aria-label': i18n.boardDrillSession,
                                      onClick: (ev) => { ev.stopPropagation(); setOverviewSheetOpen(false); onDrillSession(g.sourceSessionId); }
                                    }, ICON_DRILL_BOARD())
                                  : null
                              );
                            })
                          ),
                          blocksList.length >= 2 || (drillContext && onExitDrill) || footHint
                            ? h('div', { className: 'dsh-ol-board-swfoot' },
                                h('div', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } },
                                  blocksList.length >= 2
                                    ? h('button', {
                                        type: 'button',
                                        className: 'dsh-ol-board-swfbtn',
                                        onClick: () => { setOverviewSheetOpen(false); toggleCollapseOthers(); }
                                      }, hasExpandedOther ? i18n.boardCollapseOthers : i18n.boardExpandAllBlocks)
                                    : null,
                                  drillContext && onExitDrill
                                    ? h('button', {
                                        type: 'button',
                                        className: 'dsh-ol-board-swfbtn',
                                        onClick: () => { setOverviewSheetOpen(false); onExitDrill(); }
                                      }, `← ${i18n.boardBackToGlobal}`)
                                    : null
                                ),
                                footHint ? h('span', { className: 'dsh-ol-board-swfh' }, footHint) : null
                              )
                            : null
                        )
                      : null,
                    !isSheetOpen && !hasRealPivot && isGlobalBoard && canGlobalRefine && !isRefining
                      ? h('div', { className: 'dsh-ol-board-dpill' }, i18n.globalDraftBadge)
                      : !isSheetOpen && !hasRealPivot && board && board.isFallback && board.boardKind !== 'global'
                        ? h('div', { className: 'dsh-ol-board-dpill' }, isRefining ? i18n.boardDraftRefiningHint : i18n.boardDraftHint)
                        : null
                  )
                );
              })()
            : null,
          layout && nodesCount > 0 && !isSheetOpen && switcherGroups.length > 0
            ? (() => {
                const isZhRail = lang !== 'en';
                const railToggleTip = `${railCompact ? (isZhRail ? '展开' : 'Expand') : (isZhRail ? '收起' : 'Collapse')} ${i18n.boardRailTitle}`;
                const railDragTip = isZhRail ? '拖动思维链' : 'Drag chains';
                const activeRailPos = (railDragRef.current && railDragRef.current.last) || railPos;
                return h('div', {
                  ref: railRef,
                  className: `dsh-ol-board-lrail${activeRailPos ? ' floating' : ''}${railCompact ? ' compact' : ''}`,
                  style: activeRailPos ? { left: `${activeRailPos.x}px`, top: `${activeRailPos.y}px` } : { '--dsh-ol-rail-top': `${railTopPx}px` },
                  onClick: (ev) => ev.stopPropagation(),
                  onPointerDown: (ev) => ev.stopPropagation(),
                  onMouseLeave: () => setHoveredRailItem(null),
                  onBlur: (ev) => {
                    const next = ev && ev.relatedTarget;
                    if (!railRef.current || !next || !railRef.current.contains(next)) {
                      setHoveredRailItem(null);
                    }
                  }
                },
                  railCompact
                    ? h('button', {
                        type: 'button',
                        className: 'dsh-ol-board-rlaunch',
                        'data-dsh-rail-toggle': '1',
                        'aria-expanded': 'false',
                        'aria-label': railToggleTip,
                        title: `${railToggleTip} · ${railDragTip}`,
                        onPointerDown: startRailDrag,
                        onClick: () => {
                          if (Date.now() < railSuppressClickUntilRef.current) return;
                          setRailCompact(false);
                        }
                      }, svgIcon(22, '0 0 24 24', [
                        h('path', { key: 'a', d: 'M2 13h5l3-9 4 16 3-10 2 3h3', stroke: 'currentColor', strokeWidth: 1.8, strokeLinejoin: 'round', strokeLinecap: 'round' })
                      ]))
                    : [
                        h('div', {
                          key: 'head',
                          className: 'dsh-ol-board-lrailhead draggable',
                          'data-dsh-rail-handle': '1',
                          title: railDragTip,
                          onPointerDown: startRailDrag
                        },
                          h('span', { className: 'dsh-ol-board-lrailtitle' }, i18n.boardRailTitle),
                          h('div', { className: 'dsh-ol-board-lrailacts' },
                            h('button', {
                              type: 'button',
                              className: 'dsh-ol-board-lrailbtn',
                              'data-dsh-rail-toggle': '1',
                              'aria-expanded': 'true',
                              title: railToggleTip,
                              'aria-label': railToggleTip,
                              onClick: () => {
                                setHoveredRailItem(null);
                                setRailCompact(true);
                              }
                            }, ICON_MINUS()),
                            h('button', {
                              type: 'button',
                              className: 'dsh-ol-board-lrailbtn',
                              title: i18n.boardRailExpandTip,
                              'aria-label': i18n.boardRailExpandTip,
                              onClick: () => {
                                setHoveredRailItem(null);
                                setOverviewSheetOpen(true);
                                setZoomPopOpen(false);
                              }
                            }, ICON_OVERVIEW_EXPAND())
                          )
                        ),
                        h('div', { key: 'list', className: 'dsh-ol-board-lraillist' },
                          switcherGroups.map((g) => {
                            const gTitle = g.title || i18n.boardStageFallback(g.index + 1);
                            const gWs = isGlobalBoard ? String(g.workspaceName || g.summary || '').trim() : '';
                            const gGoal = BOARD_LAYOUT_HELPERS.getDistinctBlockGoal(g);
                            const subParts = [i18n.boardCardCount(g.cardCount)];
                            if (g.attentionCount > 0) subParts.push(i18n.boardStatusAttentionCount(g.attentionCount));
                            else if (g.activeCount > 0) subParts.push(i18n.boardStatusActiveCount(g.activeCount));
                            else if (g.doneCount > 0) subParts.push(i18n.boardStatusDoneCount(g.doneCount));
                            const gSub = subParts.join(' · ');
                            const folded = foldedRailIds.has(g.blockId);
                            const barLabel = `${isGlobalBoard ? (isZhRail ? '会话' : 'Session') : (isZhRail ? '阶段' : 'Stage')} ${g.index + 1}`;
                            const showTip = (ev) => {
                              const railEl = railRef.current;
                              const itemEl = ev.currentTarget;
                              let top = 32;
                              let flip = false;
                              let maxWidth = 0;
                              if (railEl && itemEl && typeof railEl.getBoundingClientRect === 'function' && typeof itemEl.getBoundingClientRect === 'function') {
                                const rr = railEl.getBoundingClientRect();
                                const ir = itemEl.getBoundingClientRect();
                                if (rr.height > 0) {
                                  const cy = ir.top + ir.height / 2 - rr.top;
                                  top = Math.round(Math.max(8, Math.min(Math.max(8, rr.height - 46), cy - 20)));
                                }
                                const vpEl = vpRef.current;
                                if (railPosRef.current && vpEl && typeof vpEl.getBoundingClientRect === 'function') {
                                  const vr = vpEl.getBoundingClientRect();
                                  const leftSpace = rr.left - vr.left;
                                  const rightSpace = vr.right - rr.right;
                                  flip = leftSpace > rightSpace;
                                  maxWidth = Math.min(240, Math.max(80, Math.round(Math.max(leftSpace, rightSpace) - 12)));
                                }
                              }
                              setHoveredRailItem({ blockId: g.blockId, title: gTitle, ws: gWs, goal: gGoal, sub: gSub, top, flip, maxWidth });
                            };
                            return h('div', {
                              key: g.blockId,
                              className: `dsh-ol-board-lrailitem${g.blockId === curBlkId ? ' current' : ''}`,
                              onMouseEnter: showTip,
                              onFocus: showTip
                            },
                              h('button', {
                                type: 'button',
                                className: 'dsh-ol-board-rbar',
                                'data-dsh-rail-fold': g.blockId,
                                'aria-expanded': folded ? 'false' : 'true',
                                'aria-label': gTitle,
                                onClick: (ev) => {
                                  ev.stopPropagation();
                                  setFoldedRailIds((prev) => {
                                    const next = new Set(prev);
                                    if (next.has(g.blockId)) next.delete(g.blockId);
                                    else next.add(g.blockId);
                                    return next;
                                  });
                                }
                              }, h('span', null, barLabel), CHEVRON_DOWN()),
                              !folded
                                ? h('div', {
                                    className: 'dsh-ol-board-swthumb',
                                    role: 'button',
                                    tabIndex: 0,
                                    'aria-label': gTitle,
                                    title: formatThumbTip(g) || undefined,
                                    onClick: () => focusBlock(g.blockId),
                                    onKeyDown: (ev) => {
                                      if (ev.target && ev.target.closest && ev.target.closest('button, [data-dsh-beat-card]')) return;
                                      if (ev.key === 'Enter' || ev.key === ' ') {
                                        ev.preventDefault();
                                        focusBlock(g.blockId);
                                      }
                                    }
                                  }, renderMiniThumb(g))
                                : null
                            );
                          })
                        ),
                        hoveredRailItem
                          ? h('div', {
                              key: 'tip',
                              className: 'dsh-ol-board-rtip',
                              role: 'tooltip',
                              style: {
                                top: `${hoveredRailItem.top}px`,
                                ...(hoveredRailItem.flip ? { left: 'auto', right: 'calc(100% + 8px)' } : {}),
                                ...(hoveredRailItem.maxWidth ? { maxWidth: `${hoveredRailItem.maxWidth}px` } : {})
                              }
                            },
                              h('div', { className: 'dsh-ol-board-rtiptitle' }, hoveredRailItem.title),
                              hoveredRailItem.ws ? h('div', { className: 'dsh-ol-board-rtipws' }, hoveredRailItem.ws) : null,
                              hoveredRailItem.goal ? h('div', { className: 'dsh-ol-board-rtipgoal' }, `◎ ${hoveredRailItem.goal}`) : null,
                              hoveredRailItem.sub ? h('div', { className: 'dsh-ol-board-rtipsub' }, hoveredRailItem.sub) : null
                            )
                          : null
                      ]
                );
              })()
            : null,
          layout
            ? h('button', {
                type: 'button',
                className: `dsh-ol-board-dhandle${dockRevealed ? ' faded' : ''}`,
                title: i18n.boardDockRevealTip,
                'aria-label': i18n.boardDockRevealTip,
                onPointerEnter: () => { dockHandleRef.current = true; syncDockVisibility(); },
                onFocus: () => { dockHandleRef.current = true; syncDockVisibility(); },
                onBlur: () => { dockHandleRef.current = false; syncDockVisibility(); },
                onClick: (ev) => { ev.stopPropagation(); dockHandleRef.current = true; syncDockVisibility(); }
              }, h('span', { className: 'dsh-ol-board-dhpill', 'aria-hidden': 'true' }))
            : null,
          layout
            ? (() => {
                const hovTk = scrubHoverIdx >= 0 && scrubHoverIdx < ticks.length && !zoomPopOpen ? ticks[scrubHoverIdx] : null;
                return h('div', {
                  className: `dsh-ol-board-dockwrap${dockRevealed ? ' revealed' : ''}`,
                  onClick: (ev) => ev.stopPropagation(),
                  onPointerEnter: () => { dockHoverRef.current = true; syncDockVisibility(); },
                  onPointerLeave: () => { dockHoverRef.current = false; syncDockVisibility(); },
                  onFocus: (ev) => {
                    let isVis = true;
                    try {
                      isVis = Boolean(ev && ev.target && typeof ev.target.matches === 'function' && ev.target.matches(':focus-visible'));
                    } catch {}
                    if (isVis) {
                      dockFocusRef.current = true;
                      syncDockVisibility();
                    }
                  },
                  onBlur: (ev) => {
                    const next = ev && ev.relatedTarget;
                    if (!ev.currentTarget || !next || !ev.currentTarget.contains(next)) {
                      dockFocusRef.current = false;
                      syncDockVisibility();
                    }
                  }
                },
                  hovTk
                    ? (() => {
                        const stMeta = getStatusMeta(hovTk.effectiveStatus);
                        const turnText = hovTk.isBranch ? '↳' : hovTk.turn > 0 ? formatTurn(hovTk.turn) : '';
                        const stLabel = lang === 'zh' ? (stMeta.zhLabel || stMeta.label) : stMeta.label;
                        return h('div', { className: 'dsh-ol-board-scrub' },
                          h('div', { className: `dsh-ol-board-scrubbody dsh-ol-c-${hovTk.stepColorKey || hovTk.blockColorKey || 'gray'}` },
                            h('div', { className: 'dsh-ol-board-scrubhead' },
                              h('span', { style: { color: stMeta.color, display: 'inline-flex', flexShrink: 0 } }, renderStatusSvgEl(hovTk.effectiveStatus, false, 11)),
                              turnText ? h('span', { className: 'dsh-ol-board-cturn' }, turnText) : null,
                              hovTk.stepKind ? h('span', { className: `dsh-ol-b-pill dsh-ol-c-${hovTk.stepColorKey || 'gray'}` }, stepMap[hovTk.stepKind] || '') : null
                            ),
                            h('div', { className: 'dsh-ol-board-scrubtitle' }, hovTk.title),
                            hovTk.conclusion || hovTk.why ? h('div', { className: 'dsh-ol-board-scrubdesc' }, hovTk.conclusion || hovTk.why) : null
                          ),
                          h('div', { className: 'dsh-ol-board-scrubfoot' },
                            h('span', { className: 'dsh-ol-board-scrubfootl' }, `${turnText ? `${turnText} · ` : ''}${hovTk.blockTitle || hovTk.title}`),
                            h('span', { style: { color: stMeta.color, fontWeight: 600, fontSize: '9px', flexShrink: 0 } }, stLabel)
                          )
                        );
                      })()
                    : null,
                  zoomPopOpen
                    ? h('div', { className: 'dsh-ol-board-zpop' },
                        h('div', { className: 'dsh-ol-board-zprow' },
                          h('button', { type: 'button', className: 'dsh-ol-board-zpbtn', title: i18n.boardZoomOut, onClick: () => { stopCamAnim(); userAdjustedCamRef.current = true; const w = (vpRef.current && vpRef.current.clientWidth) || vpSize.w; const hh = (vpRef.current && vpRef.current.clientHeight) || vpSize.h; applyCam(BOARD_LAYOUT_HELPERS.zoomedAt(camRef.current, w / 2, hh / 2, 0.84), { userZoom: true }); } }, ICON_MINUS()),
                          h('button', { type: 'button', className: 'dsh-ol-board-zppct', title: i18n.boardZoomReset, onClick: () => { stopCamAnim(); userAdjustedCamRef.current = true; const w = (vpRef.current && vpRef.current.clientWidth) || vpSize.w; const hh = (vpRef.current && vpRef.current.clientHeight) || vpSize.h; applyCam(BOARD_LAYOUT_HELPERS.zoomedAt(camRef.current, w / 2, hh / 2, 1 / camRef.current.zoom), { animate: true, userZoom: true }); } }, `${Math.round(cam.zoom * 100)}%`),
                          h('button', { type: 'button', className: 'dsh-ol-board-zpbtn', title: i18n.boardZoomIn, onClick: () => { stopCamAnim(); userAdjustedCamRef.current = true; const w = (vpRef.current && vpRef.current.clientWidth) || vpSize.w; const hh = (vpRef.current && vpRef.current.clientHeight) || vpSize.h; applyCam(BOARD_LAYOUT_HELPERS.zoomedAt(camRef.current, w / 2, hh / 2, 1.19), { userZoom: true }); } }, ICON_PLUS())
                        ),
                        h('div', { className: 'dsh-ol-board-zppresets' },
                          [0.5, 0.75, 1, 1.5].map((p) =>
                            h('button', {
                              key: p,
                              type: 'button',
                              className: `dsh-ol-board-zppreset${Math.abs(cam.zoom - p) < 0.04 ? ' active' : ''}`,
                              onClick: () => { stopCamAnim(); userAdjustedCamRef.current = true; const w = (vpRef.current && vpRef.current.clientWidth) || vpSize.w; const hh = (vpRef.current && vpRef.current.clientHeight) || vpSize.h; applyCam(BOARD_LAYOUT_HELPERS.zoomedAt(camRef.current, w / 2, hh / 2, p / camRef.current.zoom), { animate: true, userZoom: true }); }
                            }, `${Math.round(p * 100)}%`)
                          )
                        ),
                        canToggleDetail
                          ? h('div', { className: 'dsh-ol-board-zpseg', role: 'tablist' },
                              h('button', { type: 'button', className: `dsh-ol-board-zpsegbtn${effectiveDetailMode === 'spine' ? ' active' : ''}`, onClick: () => { setZoomPopOpen(false); userAdjustedCamRef.current = false; fittedOnceRef.current = false; setDetailModeOverride('spine'); } }, i18n.boardModeSpine),
                              h('button', { type: 'button', className: `dsh-ol-board-zpsegbtn${effectiveDetailMode === 'full' ? ' active' : ''}`, onClick: () => { setZoomPopOpen(false); userAdjustedCamRef.current = false; fittedOnceRef.current = false; setDetailModeOverride('full'); } }, i18n.boardModeFull)
                            )
                          : null,
                        h('div', { className: 'dsh-ol-board-zpacts' },
                          h('button', { type: 'button', className: 'dsh-ol-board-zpitem', onClick: () => { setZoomPopOpen(false); userAdjustedCamRef.current = false; setSelectedId(null); fitCamera(); } }, ICON_FIT_VIEW(), h('span', null, i18n.boardFit)),
                          h('button', {
                            type: 'button',
                            className: `dsh-ol-board-zpitem${zoomSoundEnabled ? ' active' : ''}`,
                            'aria-pressed': zoomSoundEnabled ? 'true' : 'false',
                            title: i18n.boardZoomSoundTip,
                            onClick: () => {
                              if (boardSoundRef.current) {
                                const next = boardSoundRef.current.setEnabled(!boardSoundRef.current.isEnabled());
                                setZoomSoundEnabled(next);
                                if (next && typeof BOARD_LAYOUT_HELPERS.getSemanticZoomStep === 'function') {
                                  boardSoundRef.current.playGearClick(BOARD_LAYOUT_HELPERS.getSemanticZoomStep(camRef.current.zoom, -1), 1);
                                }
                              }
                            }
                          }, zoomSoundEnabled ? ICON_SOUND_ON() : ICON_SOUND_OFF(), h('span', null, zoomSoundEnabled ? i18n.boardZoomSoundOn : i18n.boardZoomSoundOff)),
                          onOpenExport
                            ? h('button', { type: 'button', className: 'dsh-ol-board-zpitem', onClick: () => { setZoomPopOpen(false); onOpenExport(); } }, ICON_EXPORT(), h('span', null, i18n.exportBoard))
                            : null,
                          h('button', { type: 'button', className: 'dsh-ol-board-zpitem', onClick: () => { setZoomPopOpen(false); if (onCopyMermaid) onCopyMermaid(BOARD_LAYOUT_HELPERS.boardToMermaid(board, lang)); } }, ICON_MERMAID(), h('span', null, i18n.boardCopyMermaid))
                        )
                      )
                    : null,
                  h('div', { className: 'dsh-ol-board-dock' },
                    h('button', { type: 'button', className: 'dsh-ol-board-dbtn', title: i18n.boardStepPrev, disabled: !ticks.length, onClick: () => stepCard(-1) }, ICON_CHEVRON_LEFT()),
                    h('div', {
                      ref: ticksTrackRef,
                      className: 'dsh-ol-board-ticks',
                      role: 'slider',
                      tabIndex: 0,
                      onPointerMove: (ev) => { const idx = pickTickIndex(ev.clientX); if (idx >= 0) setScrubHoverIdx(idx); },
                      onPointerLeave: () => { if (scrubDragRef.current === null) setScrubHoverIdx(-1); },
                      onPointerDown: (ev) => {
                        if (ev.button !== 0 || !ticks.length) return;
                        ev.stopPropagation();
                        scrubDragRef.current = ev.pointerId;
                        scrubDraggingRef.current = true;
                        syncDockVisibility();
                        try {
                          if (ev.currentTarget && typeof ev.currentTarget.setPointerCapture === 'function') {
                            ev.currentTarget.setPointerCapture(ev.pointerId);
                          }
                        } catch {}
                        setZoomPopOpen(false);
                        const idx = pickTickIndex(ev.clientX);
                        if (idx >= 0) setScrubHoverIdx(idx);
                      },
                      onPointerUp: (ev) => {
                        if (scrubDragRef.current === null || ev.pointerId !== scrubDragRef.current) return;
                        scrubDragRef.current = null;
                        scrubDraggingRef.current = false;
                        syncDockVisibility();
                        try {
                          if (ev.currentTarget && typeof ev.currentTarget.releasePointerCapture === 'function') {
                            ev.currentTarget.releasePointerCapture(ev.pointerId);
                          }
                        } catch {}
                        const idx = pickTickIndex(ev.clientX);
                        setScrubHoverIdx(-1);
                        if (idx >= 0 && ticks[idx]) focusCard(ticks[idx].cardId);
                      },
                      onPointerCancel: (ev) => {
                        if (scrubDragRef.current !== null && ev && ev.currentTarget && typeof ev.currentTarget.releasePointerCapture === 'function') {
                          try { ev.currentTarget.releasePointerCapture(ev.pointerId); } catch {}
                        }
                        scrubDragRef.current = null;
                        scrubDraggingRef.current = false;
                        syncDockVisibility();
                        setScrubHoverIdx(-1);
                      }
                    },
                      ticks.map((tk, idx) =>
                        h('button', {
                          key: tk.cardId,
                          type: 'button',
                          'data-dsh-tick-idx': idx,
                          className: `dsh-ol-board-tick ${tk.tone || 'neutral'}${tk.isGoal ? ' goal' : ''}${idx === focusedTickIdx ? ' sel' : ''}${idx === scrubHoverIdx ? ' hover' : ''}`,
                          title: `${tk.turn > 0 ? `${formatTurn(tk.turn)} ` : ''}${tk.title}`,
                          onClick: (ev) => { ev.stopPropagation(); if (ev.detail === 0) focusCard(tk.cardId); }
                        })
                      )
                    ),
                    h('button', {
                      type: 'button',
                      className: 'dsh-ol-board-dcount',
                      title: i18n.boardFit,
                      onClick: () => { userAdjustedCamRef.current = false; setSelectedId(null); setOverviewSheetOpen(false); setZoomPopOpen(false); fitCamera(); }
                    }, focusedTickIdx >= 0 && ticks.length > 0 ? `${focusedTickIdx + 1}/${ticks.length}` : i18n.boardCardCount(ticks.length)),
                    h('button', { type: 'button', className: 'dsh-ol-board-dbtn', title: i18n.boardStepNext, disabled: !ticks.length, onClick: () => stepCard(1) }, CHEVRON_RIGHT()),
                    h('span', { className: 'dsh-ol-board-dsep' }),
                    h('button', {
                      type: 'button',
                      className: 'dsh-ol-board-dbtn',
                      title: layout.mode === 'vertical' ? i18n.boardToHorizontal : i18n.boardToVertical,
                      onClick: () => { userAdjustedCamRef.current = false; fittedOnceRef.current = false; setModeOverride(layout.mode === 'vertical' ? 'spatial' : 'vertical'); }
                    }, layout.mode === 'vertical' ? ICON_ORIENT_HORIZONTAL() : ICON_ORIENT_VERTICAL()),
                    h('button', {
                      type: 'button',
                      className: 'dsh-ol-board-dbtn',
                      title: i18n.boardFit,
                      onClick: () => { userAdjustedCamRef.current = false; setSelectedId(null); setOverviewSheetOpen(false); setZoomPopOpen(false); fitCamera(); }
                    }, ICON_OVERVIEW_EXPAND()),
                    h('span', { className: 'dsh-ol-board-dsep' }),
                    h('button', {
                      type: 'button',
                      className: `dsh-ol-board-zbtn${zoomPopOpen ? ' open' : ''}`,
                      title: i18n.boardZoomMenuTip,
                      onClick: () => setZoomPopOpen((cur) => { const next = !cur; if (next) { setOverviewSheetOpen(false); setScrubHoverIdx(-1); } return next; })
                    }, h('span', null, `${Math.round(cam.zoom * 100)}%`), zoomPopOpen ? CHEVRON_DOWN() : ICON_CHEVRON_UP())
                  )
                );
              })()
            : null
        ),
        selCard
          ? h('div', { className: 'dsh-ol-board-insp' },
              h('div', { className: 'dsh-ol-board-ihead' },
                h('span', { className: 'dsh-ol-board-ititlewrap' },
                  h('span', { style: { color: getStatusMeta(selCard.effectiveStatus).color, display: 'inline-flex', flexShrink: 0 } }, renderStatusSvgEl(selCard.effectiveStatus, false, 13)),
                  selCard.turn > 0 && !selCard.isBranch ? h('span', { className: 'dsh-ol-board-cturn' }, formatTurn(selCard.turn)) : null,
                  selCard.stepKind ? h('span', { className: `dsh-ol-b-pill dsh-ol-c-${selCard.stepColorKey || 'gray'}` }, stepMap[selCard.stepKind] || '') : null,
                  h('span', { className: 'dsh-ol-board-ititle' }, selCard.title)
                ),
                h('button', { type: 'button', className: 'dsh-ol-board-iclose', 'aria-label': i18n.close, onClick: () => setSelectedId(null) }, '×')
              ),
              (selCard.stepKind === 'goal' && selCard.goalPrompt && selCard.goalPrompt !== selCard.title) || selCard.conclusion || (Array.isArray(selCard.decisionChoices) && selCard.decisionChoices.length > 0) || selCard.why || selCard.reasoningPreview
                ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: '3px' } },
                    selCard.stepKind === 'goal' && selCard.goalPrompt && selCard.goalPrompt !== selCard.title
                      ? h('div', { className: 'dsh-ol-board-iline goal' }, h('span', { className: 'dsh-ol-board-ikey' }, i18n.boardGoalRawLabel), h('span', { className: 'dsh-ol-board-ival' }, selCard.goalPrompt))
                      : null,
                    selCard.conclusion ? h('div', { className: 'dsh-ol-board-iline' }, h('span', { className: 'dsh-ol-board-ikey' }, i18n.boardConcLabel), h('span', { className: 'dsh-ol-board-ival' }, selCard.conclusion)) : null,
                    ...(Array.isArray(selCard.decisionChoices)
                      ? selCard.decisionChoices.slice(0, 2).flatMap((dc, dci) => {
                          if (!dc || !dc.chosen) return [];
                          const rows = [
                            h('div', { key: `dc-c-${dci}`, className: 'dsh-ol-board-iline' }, h('span', { className: 'dsh-ol-board-ikey' }, i18n.isZh ? '拍板' : 'Chosen'), h('span', { className: 'dsh-ol-board-ival' }, dc.chosen))
                          ];
                          if (Array.isArray(dc.rejected) && dc.rejected.length > 0) {
                            rows.push(
                              h('div', { key: `dc-r-${dci}`, className: 'dsh-ol-board-iline why' }, h('span', { className: 'dsh-ol-board-ikey' }, i18n.isZh ? '否决' : 'Rejected'), h('span', { className: 'dsh-ol-board-ival' }, dc.rejected.join(' / ')))
                            );
                          }
                          return rows;
                        })
                      : []),
                    selCard.why
                      ? (!(Array.isArray(selCard.decisionChoices) && selCard.decisionChoices.some((dc) => dc && dc.chosen) && selCard.whyIsAutoDecision)
                          ? h('div', { className: 'dsh-ol-board-iline why' }, h('span', { className: 'dsh-ol-board-ikey' }, i18n.boardWhyLabel), h('span', { className: 'dsh-ol-board-ival' }, selCard.why))
                          : null)
                      : selCard.reasoningPreview
                        ? h('div', { className: 'dsh-ol-board-iline' }, h('span', { className: 'dsh-ol-board-ikey' }, i18n.boardThinkingLabel), h('span', { className: 'dsh-ol-board-ival' }, selCard.reasoningPreview))
                        : null
                  )
                : null,
              h('div', { className: 'dsh-ol-board-iacts' },
                h('button', { type: 'button', className: 'dsh-ol-board-ibtn', onClick: () => onQuoteNode && onQuoteNode(selCard.id) }, ICON_QUOTE(), h('span', null, board && board.boardKind === 'global' ? i18n.globalQuoteToCurrent : i18n.quote)),
                board && board.boardKind === 'global' && onDrillSession && selCard.sourceSessionId
                  ? h('button', { type: 'button', className: 'dsh-ol-board-ibtn', onClick: () => onDrillSession(selCard.sourceSessionId) }, ICON_DRILL_BOARD(), h('span', null, i18n.boardDrillSession))
                  : null,
                !(board && board.boardKind === 'global' && selCard.sourceSessionId && selCard.sourceSessionId !== sessionId)
                  ? h('button', { type: 'button', className: 'dsh-ol-board-ibtn', onClick: () => onRevealInTree && onRevealInTree(selCard.id) }, i18n.boardReveal)
                  : null,
                selCard.touchedFiles && selCard.touchedFiles[0] ? h('button', { type: 'button', className: 'dsh-ol-board-ibtn', onClick: () => onOpenFile && onOpenFile(selCard.touchedFiles[0]) }, ICON_FILE(), h('span', null, i18n.boardOpenFile)) : null,
                board && board.boardKind === 'global' && onOpenConversation && selCard.sourceSessionId
                  ? h('button', { type: 'button', className: 'dsh-ol-board-ibtn', onClick: () => onOpenConversation(selCard.sourceSessionId) }, ICON_EXTERNAL(), h('span', null, i18n.globalOpenSession))
                  : selCard.isBranch && selCard.branchMeta && (selCard.branchMeta.sessionId || selCard.branchMeta.conversationId) ? h('button', { type: 'button', className: 'dsh-ol-board-ibtn', onClick: () => onOpenBranch && onOpenBranch(selCard.branchMeta) }, ICON_EXTERNAL(), h('span', null, i18n.boardOpenChat)) : null
              )
            )
          : null
      );
    }

    const ALWAYS_MATCH_CARD = () => true;
    function OutlinePanelInner(props) {
      const { sessionId, getSidebarRight, getHostCtx } = props;
      const standaloneGlobal = Boolean(props && props.standaloneGlobal);
      const sidNorm = sessionId || '';
      const [hostLangInfo, setHostLangInfo] = useState(() => readHostLangInfo(typeof getHostCtx === 'function' ? getHostCtx() : null));
      const [langPref, setLangPref] = useState(() => loadLangPref());
      const [dictVer, setDictVer] = useState(() => localeDictStore.version());

      const cachedHit = useMemo(() => (sessionId ? readOutlineCache(sessionId) : null), [sessionId]);
      const [payload, setPayload] = useState(
        cachedHit
          ? cachedHit.payload
          : { title: '', workspace: '', updatedAt: 0, refined: false, hasUnrefinedTurns: false, parentSession: null, compactions: [], contextUsage: null, branchFileConflicts: {}, nodes: [], resumeBanner: null }
      );
      const contentLocale = useMemo(() => detectContentLocale(payload.nodes, payload.title), [payload.nodes, payload.title]);
      const lang = useMemo(
        () => resolveUiLocale({
          pref: langPref,
          hostLocale: hostLangInfo.locale,
          hostExplicit: hostLangInfo.explicit,
          contentLocale,
          systemLocale: detectSystemLang()
        }),
        [langPref, hostLangInfo, contentLocale]
      );
      const i18n = useMemo(() => buildCopy(lang), [lang, dictVer]);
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
      const [viewMode, setViewMode] = useState(() => (standaloneGlobal ? 'global' : (detectDshFullscreen() ? 'board' : 'tree')));
      const [boardFitTrigger, setBoardFitTrigger] = useState(0);
      const boardApiRef = useRef(null);
      const [toast, setToast] = useState('');
      const [toastAction, setToastAction] = useState(null);
      const [menu, setMenu] = useState(null);
      const [statusPicker, setStatusPicker] = useState(null);
      const [busy, setBusy] = useState(false);
      const [refining, setRefining] = useState(false);
      const [refineStartedAt, setRefineStartedAt] = useState(0);
      const [refineElapsedSec, setRefineElapsedSec] = useState('0.0');
      const [refineProgress, setRefineProgress] = useState(null);
      const [forceTheme, setForceTheme] = useState('');
      const [updateInfo, setUpdateInfo] = useState(null);
      const [dismissedUpdateInfo, setDismissedUpdateInfo] = useState(null);
      const [dismissedUpdateVer, setDismissedUpdateVer] = useState('');
      const [updatePopoverOpen, setUpdatePopoverOpen] = useState(false);
      const [updateChecking, setUpdateChecking] = useState(false);
      const [updateCheckStatus, setUpdateCheckStatus] = useState('');
      const [railOpen, setRailOpen] = useState(false);
      const [globalScope, setGlobalScope] = useState(() => (standaloneGlobal ? 'all' : 'workspace'));
      const [globalTimeWindow, setGlobalTimeWindow] = useState('today');
      const [globalFilter, setGlobalFilter] = useState('all');
      const [globalIncludeChores, setGlobalIncludeChores] = useState(false);
      const [globalBoard, setGlobalBoard] = useState(null);
      const [globalMarkdown, setGlobalMarkdown] = useState('');
      const [globalCustomTitle, setGlobalCustomTitle] = useState('');
      const [globalPartialSync, setGlobalPartialSync] = useState(false);
      const [globalHasSynthesis, setGlobalHasSynthesis] = useState(false);
      const [globalCanSynthesize, setGlobalCanSynthesize] = useState(true);
      const [globalLoading, setGlobalLoading] = useState(false);
      const [globalSynthesizing, setGlobalSynthesizing] = useState(false);
      const [globalSynthStartedAt, setGlobalSynthStartedAt] = useState(0);
      const [globalSynthElapsedSec, setGlobalSynthElapsedSec] = useState('0.0');
      const [drilledSessionId, setDrilledSessionId] = useState('');
      const [drilledPayload, setDrilledPayload] = useState(null);
      const drilledReqRef = useRef(0);
      const userChoseGlobalScopeRef = useRef(standaloneGlobal);
      const autoExpandedGlobalScopeRef = useRef(false);
      const pendingGlobalAutoRefineRef = useRef(false);
      const wasHiddenInGlobalRef = useRef(false);
      const globalSynthesizingRef = useRef(false);
      const globalBoardRef = useRef(null);
      const globalCanSynthesizeRef = useRef(true);
      globalSynthesizingRef.current = globalSynthesizing;
      globalBoardRef.current = globalBoard;
      globalCanSynthesizeRef.current = globalCanSynthesize;
      const [exportPopoverOpen, setExportPopoverOpen] = useState(false);
      const [exportingFormat, setExportingFormat] = useState('');
      const [editingTitle, setEditingTitle] = useState(false);
      const [editingTitleValue, setEditingTitleValue] = useState('');
      const titleCommitRef = useRef(false);

      const detail = densityState.detail;
      const rootRef = useRef(null);
      const scrollRef = useRef(null);
      const toastTimerRef = useRef(null);
      const clickTimerRef = useRef({ timer: null, id: null });
      const idleStreakRef = useRef(0);
      const updatedAtRef = useRef((cachedHit && cachedHit.payload && cachedHit.payload.updatedAt) || 0);
      const lastCachedAtRef = useRef((cachedHit && cachedHit.payload && cachedHit.payload.updatedAt) || 0);
      const isPanelVisibleRef = useRef(typeof IntersectionObserver !== 'function');
      const autoStartRef = useRef(null);
      const lastLiveTurnRef = useRef(null);
      const viewModeRef = useRef(viewMode);
      viewModeRef.current = viewMode;
      const boardAutoRefineRef = useRef(null);
      if (!boardAutoRefineRef.current) {
        boardAutoRefineRef.current = createBoardAutoRefineController({
          storage: typeof localStorage !== 'undefined' ? localStorage : null
        });
      }
      const livePanelRef = useRef(null);
      if (!livePanelRef.current) {
        livePanelRef.current = createLivePanel({
          visible: () => aliveRef.current && isPanelVisibleRef.current && document.visibilityState === 'visible',
          busy: () => busyRef.current || refiningRef.current,
          refine: (auto) => {
            if (sidRef.current && auto && Number.isInteger(auto.turn)) {
              boardAutoRefineRef.current.markSingleBoardAttempted(sidRef.current, auto.turn);
            }
            return autoStartRef.current(false, auto);
          },
          control: (sessionId, auto, cancel) => {
            void fetch(apiUrl('/action'), {
              method: 'POST', keepalive: cancel, headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'auto_refine_control', sessionId, auto, cancel })
            }).catch(() => {});
          }
        });
      }
      const livePanel = livePanelRef.current;
      const observeLiveWithBoardPolicy = useCallback((sid, live, mode) => {
        if (!sid || !live) return;
        const decision = boardAutoRefineRef.current.evaluateSingleBoard({
          sessionId: sid,
          viewMode: mode,
          visible: aliveRef.current && isPanelVisibleRef.current && document.visibilityState === 'visible',
          refining: refiningRef.current,
          liveTurn: live
        });
        livePanel.observe(sid, live, decision.shouldRefine ? { allowExisting: true } : undefined);
      }, [livePanel]);
      useEffect(() => {
        window.addEventListener('pagehide', livePanel.stop);
        return () => {
          window.removeEventListener('pagehide', livePanel.stop);
          livePanel.stop();
        };
      }, [sessionId, livePanel]);
      const eventDrivenRef = useRef(false);
      const hostEventDrivenRef = useRef(false);
      const sseHealthyRef = useRef(false);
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
      const sidRef = useRef(sidNorm);
      const wakeupMapRef = useRef(loadWakeupReadMap(sessionId));
      const dismissedUpdateVerRef = useRef('');

      busyRef.current = busy;
      refiningRef.current = refining;
      sidRef.current = sidNorm;

      useEffect(() => {
        wakeupMapRef.current = loadWakeupReadMap(sessionId);
        lastLiveTurnRef.current = null;
        hasAdaptiveInitRef.current = false;
        prevStatusMapRef.current = new Map();
        const isFull = detectDshFullscreen();
        setViewMode(standaloneGlobal ? 'global' : (isFull ? 'board' : 'tree'));
        setDrilledSessionId('');
        setDrilledPayload(null);
        if (standaloneGlobal) {
          setGlobalScope('all');
          userChoseGlobalScopeRef.current = true;
        } else {
          userChoseGlobalScopeRef.current = false;
        }
        autoExpandedGlobalScopeRef.current = false;
        pendingGlobalAutoRefineRef.current = false;
        setFileFilter('');
        setHoveredFile('');
        setHoveredNodeId(null);
        setLongTextExpanded({});
        setDensityState(DENSITY_HELPERS.createDensityState(1));
        setRefining(false);
        setRefineProgress(null);
        setRefineStartedAt(0);
        if (toastTimerRef.current) {
          clearTimeout(toastTimerRef.current);
          toastTimerRef.current = null;
        }
        setToast('');
        setToastAction(null);
        if (!standaloneGlobal && isFull && sessionId && !autoOpenedFullscreenSessions.has(sessionId)) {
          autoOpenedFullscreenSessions.add(sessionId);
          const sr = typeof getSidebarRight === 'function' ? getSidebarRight() : null;
          if (sr && typeof sr.isExpanded === 'function' && !sr.isExpanded()) {
            try {
              if (typeof sr.openTabIn === 'function') sr.openTabIn(sessionId, 'outline');
              else if (typeof sr.openTab === 'function') sr.openTab('outline');
              if (typeof sr.toggleExpanded === 'function') sr.toggleExpanded();
            } catch {}
          }
        }
      }, [sessionId, getSidebarRight, standaloneGlobal]);

      useEffect(() => {
        const wake = (event) => {
          if (event && event.detail !== sessionId) return;
          const view = requestedViews.get(sessionId);
          if (!view) return;
          requestedViews.delete(sessionId);
          if (view === 'global' || view === 'global:all') {
            if (view === 'global:all') {
              setGlobalScope('all');
              userChoseGlobalScopeRef.current = true;
            }
            setRailOpen(true);
            setDrilledSessionId('');
            setDrilledPayload(null);
            pendingGlobalAutoRefineRef.current = true;
            setViewMode('global');
            return;
          }
          setDrilledSessionId('');
          setDrilledPayload(null);
          setViewMode(view);
        };
        wake();
        window.addEventListener('outline-wake', wake);
        return () => window.removeEventListener('outline-wake', wake);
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
        const syncLang = () => setHostLangInfo((cur) => {
          const next = readHostLangInfo(hostCtx);
          return cur.locale === next.locale && cur.explicit === next.explicit ? cur : next;
        });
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

      const showNotice = useCallback((msg, action = null) => {
        setToast(msg);
        setToastAction(action);
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => {
          if (aliveRef.current) {
            setToast('');
            setToastAction(null);
          }
          toastTimerRef.current = null;
        }, action ? 4200 : 1800);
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
          const nextUp = next.updateInfo || null;
          setUpdateInfo(nextUp && nextUp.latestVersion && nextUp.latestVersion !== dismissedUpdateVerRef.current ? nextUp : null);
          if (nextUp && nextUp.latestVersion && nextUp.latestVersion !== dismissedUpdateVerRef.current) setDismissedUpdateInfo(null);
        }
        if (Object.prototype.hasOwnProperty.call(next, 'dismissedUpdate')) {
          setDismissedUpdateInfo(next.dismissedUpdate || null);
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
          if (useSince && livePanel.bound(sessionId) && updatedAtRef.current > 0) qs.set('since', String(updatedAtRef.current));
          const res = await fetch(apiUrl(`/outline?${qs.toString()}`), { cache: 'no-store' });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data.ok) {
            if (!silent) showNotice(data.error || i18n.failed);
            return null;
          }
          if (!aliveRef.current || sidRef.current !== sessionId) return null;
          if (Object.prototype.hasOwnProperty.call(data, 'refineProgress')) {
            setRefineProgress(data.refineProgress || null);
          }
          if (data.unchanged) {
            idleStreakRef.current += 1;
            if (Object.prototype.hasOwnProperty.call(data, 'updateInfo')) {
              const nextUp = data.updateInfo || null;
              setUpdateInfo((cur) => {
                const prevVer = (cur && cur.latestVersion) || '';
                const nextVer = nextUp && nextUp.latestVersion && nextUp.latestVersion !== dismissedUpdateVerRef.current ? nextUp.latestVersion : '';
                return prevVer === nextVer ? cur : (nextVer ? nextUp : null);
              });
              if (nextUp && nextUp.latestVersion && nextUp.latestVersion !== dismissedUpdateVerRef.current) setDismissedUpdateInfo(null);
            }
            if (Object.prototype.hasOwnProperty.call(data, 'dismissedUpdate')) {
              setDismissedUpdateInfo(data.dismissedUpdate || null);
            }
            return null;
          }
          idleStreakRef.current = 0;
          lastLiveTurnRef.current = data.value?.liveTurn || null;
          observeLiveWithBoardPolicy(sessionId, lastLiveTurnRef.current, viewModeRef.current);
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
            if (!visible) {
              if (viewModeRef.current === 'global') wasHiddenInGlobalRef.current = true;
              livePanel.stop();
            }
            if (visible && !wasVisible && document.visibilityState === 'visible') {
              if (viewModeRef.current === 'global') {
                if (wasHiddenInGlobalRef.current) {
                  wasHiddenInGlobalRef.current = false;
                  pendingGlobalAutoRefineRef.current = true;
                  void fetchGlobalOutline();
                } else if (pendingGlobalAutoRefineRef.current && globalBoardRef.current) {
                  pendingGlobalAutoRefineRef.current = false;
                  maybeAutoRefineGlobalEntry();
                }
              } else if (viewModeRef.current === 'board' && lastLiveTurnRef.current) {
                observeLiveWithBoardPolicy(sidRef.current, lastLiveTurnRef.current, 'board');
              }
              idleStreakRef.current = 0;
              void fetchOutline(true, { useSince: true });
            }
          },
          { threshold: 0 }
        );
        io.observe(el);
        return () => io.disconnect();
      }, [fetchOutline]);

      // Event-driven instant sync (SSE sync:* + running / turnOutline / agentTeam / sessions.list) with 250ms debounce
      useEffect(() => {
        if (!sessionId) return undefined;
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
        const syncEventDrivenFlag = () => {
          eventDrivenRef.current = hostEventDrivenRef.current || sseHealthyRef.current;
        };
        unsubs.push(
          subscribeCommandStream(
            sessionId,
            (data) => {
              if (typeof data === 'string' && data.startsWith('sync:')) {
                scheduleSync();
              }
            },
            (healthy) => {
              sseHealthyRef.current = Boolean(healthy);
              syncEventDrivenFlag();
            }
          )
        );
        const hostCtx = typeof getHostCtx === 'function' ? getHostCtx() : null;
        const sessionsSvc = readHostSvc(hostCtx, 'sessions');
        if (sessionsSvc) {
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
              hostEventDrivenRef.current = true;
              syncEventDrivenFlag();
            }
            if (sess && sess.projections && typeof sess.projections.faceOf === 'function') {
              for (const key of ['turnOutline', 'agentTeam']) {
                const face = sess.projections.faceOf(key);
                if (face && typeof face.subscribe === 'function') {
                  unsubs.push(face.subscribe(scheduleSync));
                  hostEventDrivenRef.current = true;
                  syncEventDrivenFlag();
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
        }
        return () => {
          hostEventDrivenRef.current = false;
          sseHealthyRef.current = false;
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
            livePanel.stop();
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

      const prevViewModeRef = useRef(viewMode);
      useEffect(() => {
        const prevMode = prevViewModeRef.current;
        prevViewModeRef.current = viewMode;
        if (prevMode === 'board' && viewMode !== 'board') {
          livePanel.cancelPending();
        } else if (viewMode === 'board' && sessionId && lastLiveTurnRef.current) {
          observeLiveWithBoardPolicy(sessionId, lastLiveTurnRef.current, 'board');
        }
        if (prevMode !== 'global' && viewMode === 'global') {
          pendingGlobalAutoRefineRef.current = true;
        } else if (viewMode !== 'global') {
          pendingGlobalAutoRefineRef.current = false;
        }
      }, [viewMode, sessionId, livePanel, observeLiveWithBoardPolicy]);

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
          lastLiveTurnRef.current = data.value?.liveTurn || null;
          observeLiveWithBoardPolicy(sessionId, lastLiveTurnRef.current, viewModeRef.current);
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

      useEffect(() => {
        if (!refining || !sessionId) return undefined;
        const tickId = setInterval(() => {
          if (!aliveRef.current) return;
          setRefineElapsedSec(Math.max(0, (Date.now() - (refineStartedAt || Date.now())) / 1000).toFixed(1));
        }, 200);
        let cancelled = false;
        let pollTimer = null;
        const poll = async () => {
          if (cancelled || !aliveRef.current) return;
          try {
            const qs = new URLSearchParams({ sessionId, sync: '0' });
            if (updatedAtRef.current > 0) qs.set('since', String(updatedAtRef.current));
            const res = await fetch(apiUrl(`/outline?${qs.toString()}`), { cache: 'no-store' });
            const data = await res.json().catch(() => ({}));
            if (!cancelled && aliveRef.current && data && data.ok && data.refineProgress) {
              setRefineProgress(data.refineProgress);
            }
          } catch {}
          if (!cancelled) pollTimer = setTimeout(poll, 450);
        };
        pollTimer = setTimeout(poll, 450);
        return () => {
          cancelled = true;
          clearInterval(tickId);
          if (pollTimer) clearTimeout(pollTimer);
        };
      }, [refining, sessionId, refineStartedAt]);

      const handleRefine = useCallback(async (forceFull = false, auto = null) => {
        if (!sessionId || refining || busy) return;
        const reqSessionId = sessionId;
        clearPendingClick();
        setRefining(true);
        setRefineStartedAt(Date.now());
        setRefineElapsedSec('0.0');
        setRefineProgress({
          active: true,
          stage: 'preparing',
          incremental: Boolean(!forceFull && payload.refined && payload.hasUnrefinedTurns),
          totalTurns: (payload.stats && payload.stats.totalTurns) || (payload.nodes || []).length,
          parsedTopicsCount: 0,
          parsedTurnsCount: 0,
          sessionTitle: '',
          topicTitles: [],
          previewPayload: null
        });
        userSelectedRef.current = false;
        scrollRulerEndRef.current = true;
        try {
          const val = await postAction('refine', auto ? { auto } : forceFull ? { forceFull: true } : {});
          if (!aliveRef.current || sidRef.current !== reqSessionId) return;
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
          if (auto) return;
          showNotice(i18n.refineDone, {
            label: i18n.refineDoneBoardAction,
            onClick: () => {
              setViewMode('board');
              setBoardFitTrigger((v) => v + 1);
            }
          });
        } catch (err) {
          if (!aliveRef.current || sidRef.current !== reqSessionId) return;
          const isAborted = /abort/i.test(String((err && err.message) || err || ''));
          if (!auto || (isPanelVisibleRef.current && !isAborted)) showNotice((err && err.message) || i18n.refineFail);
        } finally {
          if (aliveRef.current && sidRef.current === reqSessionId) {
            setRefining(false);
            setRefineStartedAt(0);
            setRefineProgress(null);
          }
        }
      }, [sessionId, refining, busy, clearPendingClick, postAction, payload.nodes, payload.stats, payload.refined, payload.hasUnrefinedTurns, showNotice, i18n]);

      autoStartRef.current = handleRefine;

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
        let hostId = '';
        try {
          const hostCtx = typeof getHostCtx === 'function' ? getHostCtx() : null;
          const sessionsSvc = readHostSvc(hostCtx, 'sessions');
          const binding =
            sessionsSvc && sessionId && typeof sessionsSvc.binding === 'function'
              ? sessionsSvc.binding(sessionId)
              : undefined;
          const hostFace =
            binding &&
            binding.session &&
            binding.session.projections &&
            typeof binding.session.projections.faceOf === 'function'
              ? binding.session.projections.faceOf('workingDirectoryHost')
              : undefined;
          const hostSnap = hostFace && typeof hostFace.getSnapshot === 'function' ? hostFace.getSnapshot() : null;
          if (hostSnap && typeof hostSnap.id === 'string' && hostSnap.id.trim()) hostId = hostSnap.id.trim();
        } catch {}
        const addr = resolveFileAddress(sessionId, payload.workspace, raw, hostId);
        if (right && typeof right.openResource === 'function' && addr) {
          try {
            right.openResource(addr);
            showNotice(i18n.openedFile(base));
            return;
          } catch {}
        }
        copyTextFallback(raw);
        showNotice(i18n.copiedFile);
      }, [sessionId, payload.workspace, getSidebarRight, getHostCtx, showNotice, i18n]);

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
        if ((!menu && !statusPicker && !updatePopoverOpen && !exportPopoverOpen) || typeof window === 'undefined') return undefined;
        const close = (e) => {
          if (exportPopoverOpen && !(e && e.target && e.target.closest && e.target.closest('.dsh-ol-expop, .dsh-ol-expbtn-trigger'))) {
            setExportPopoverOpen(false);
          }
          if (updatePopoverOpen && !(e && e.target && e.target.closest && e.target.closest('.dsh-ol-updatepop, .dsh-ol-updatebtn-trigger'))) {
            setUpdatePopoverOpen(false);
          }
          if (menu && !(e && e.target && e.target.closest && e.target.closest('.dsh-ol-actionbar, .dsh-ol-morebtn'))) {
            setMenu(null);
          }
          if (statusPicker && !(e && e.target && e.target.closest && e.target.closest('.dsh-ol-statuspicker, .dsh-ol-stbtn'))) {
            setStatusPicker(null);
          }
        };
        const onKey = (e) => {
          if (e.key === 'Escape') {
            setExportPopoverOpen(false);
            setUpdatePopoverOpen(false);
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
      }, [menu, statusPicker, updatePopoverOpen, exportPopoverOpen]);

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
          if (lens === 'conclusions') return isKeyConclusionNode(node);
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
        if (!sidNorm) {
          copyTextFallback(text);
          showNotice(i18n.toastZipperQuoted);
          return;
        }
        prefillDshComposer(text, sidNorm, getHostCtx, {
          label: i18n.prefix,
          title: i18n.zipperInfo(cp.index, cp.compactedTurns),
          body: text
        });
        showNotice(i18n.toastZipperQuoted);
      }, [lang, sidNorm, getHostCtx, showNotice, i18n]);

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
          if (!sidNorm) {
            copyTextFallback(anchor);
            showNotice(i18n.quotedMsg);
            return;
          }
          prefillDshComposer(anchor, sidNorm, getHostCtx, quoteMeta);
          showNotice(i18n.quotedMsg);
        },
        [nodeById, i18n, showNotice, sidNorm, getHostCtx]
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
            const extra = openCntK ? ` · ${i18n.openShort(openCntK)}` : (hasStickyK ? ' · ★' : '');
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
                const gap = prevKidEnd && range.startMs ? formatTimeGap(prevKidEnd, range.startMs, i18n) : '';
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
                        'aria-label': i18n.close,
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
                            title: lbl,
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
      const concCnt = countableNodes.filter(isKeyConclusionNode).length;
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
        const gap = prevRootEnd && range.startMs ? formatTimeGap(prevRootEnd, range.startMs, i18n) : '';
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

      useEffect(() => {
        if (typeof window === 'undefined') return undefined;
        const onKey = (e) => {
          if (e.isComposing || e.defaultPrevented) return;
          const activeEl = document.activeElement;
          const tag = activeEl && activeEl.tagName;
          if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (activeEl && activeEl.isContentEditable)) return;
          if (!rootRef.current || rootRef.current.offsetParent === null || !rootRef.current.contains(activeEl)) return;
          if ((e.key === 'b' || e.key === 'B') && !e.metaKey && !e.ctrlKey && !e.altKey) {
            e.preventDefault();
            const next = viewMode === 'board' ? 'tree' : 'board';
            setViewMode(next);
            if (next === 'board') setBoardFitTrigger((v) => v + 1);
          } else if (viewMode === 'board' && !e.metaKey && !e.ctrlKey && !e.altKey) {
            const api = boardApiRef.current;
            if (e.key === 'Escape' && api) {
              if (api.closePopovers && api.closePopovers()) { e.preventDefault(); return; }
              if (api.closeInspector && api.closeInspector()) { e.preventDefault(); return; }
            } else if (e.key === 'ArrowLeft') {
              e.preventDefault();
              if (api && api.stepCard) api.stepCard(-1);
            } else if (e.key === 'ArrowRight') {
              e.preventDefault();
              if (api && api.stepCard) api.stepCard(1);
            } else if (e.key === '0' || e.key === 'f' || e.key === 'F') {
              e.preventDefault();
              setBoardFitTrigger((v) => v + 1);
            } else if (e.key === 'g' || e.key === 'G' || e.key === 'c' || e.key === 'C') {
              e.preventDefault();
              if (api && api.focusCurrent) api.focusCurrent();
            } else if (e.key === 'p' || e.key === 'P') {
              e.preventDefault();
              if (api && api.focusNextPivot) api.focusNextPivot();
            } else if (e.key === 'a' || e.key === 'A' || e.key === '!') {
              e.preventDefault();
              if (api && api.focusNextAttention) api.focusNextAttention();
            } else if (e.key === 'o' || e.key === 'O') {
              e.preventDefault();
              if (api && api.focusOutcome) api.focusOutcome();
            } else if (e.key === '[') {
              e.preventDefault();
              if (api && api.focusAdjacentBlock) api.focusAdjacentBlock(-1);
            } else if (e.key === ']') {
              e.preventDefault();
              if (api && api.focusAdjacentBlock) api.focusAdjacentBlock(1);
            }
          }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
      }, [viewMode]);

      const openSessionInDsh = useCallback((targetSid) => {
        const clean = String(targetSid || '').trim();
        if (!clean) return;
        const hostCtx = typeof getHostCtx === 'function' ? getHostCtx() : null;
        const uiWorkspace = readHostSvc(hostCtx, 'uiWorkspace');
        try {
          if (uiWorkspace && typeof uiWorkspace.openSession === 'function') {
            uiWorkspace.openSession(clean);
            return;
          }
        } catch {}
        const sessionsSvc = readHostSvc(hostCtx, 'sessions');
        try {
          if (sessionsSvc && typeof sessionsSvc.select === 'function') {
            sessionsSvc.select(clean);
            return;
          }
          if (sessionsSvc && typeof sessionsSvc.activate === 'function') {
            sessionsSvc.activate(clean);
            return;
          }
          if (sessionsSvc && typeof sessionsSvc.open === 'function') {
            sessionsSvc.open(clean);
            return;
          }
        } catch {}
        copyTextFallback(clean);
        showNotice(i18n.copiedConvId);
      }, [getHostCtx, showNotice, i18n]);

      const globalCacheRef = useRef(new Map());
      const globalRequest = useRef(0);
      const handleGlobalSynthesizeRef = useRef(null);

      const maybeAutoRefineGlobalEntry = useCallback(() => {
        if (viewModeRef.current !== 'global' || !isPanelVisibleRef.current || document.visibilityState !== 'visible') return false;
        const totalSessions =
          (globalBoardRef.current && globalBoardRef.current.globalStats && globalBoardRef.current.globalStats.totalSessions) || 0;
        const canSyn = Boolean(globalCanSynthesizeRef.current) && totalSessions >= 2;
        const decision = boardAutoRefineRef.current.consumeGlobalEntryAutoRefine({
          canSynthesize: canSyn,
          isSynthesizing: globalSynthesizingRef.current
        });
        if (!decision.shouldRefine) return false;
        if (typeof handleGlobalSynthesizeRef.current === 'function') {
          void handleGlobalSynthesizeRef.current({ auto: true });
        }
        return true;
      }, []);

      const fetchGlobalOutline = useCallback(async (opts = {}) => {
        if (!sidNorm && !standaloneGlobal) return;
        const request = ++globalRequest.current;
        const sc = opts.scope || globalScope;
        const tw = opts.timeWindow || globalTimeWindow;
        const fl = opts.filter || globalFilter;
        const ic = opts.includeChores !== undefined ? Boolean(opts.includeChores) : globalIncludeChores;
        const ws = (payload && payload.workspace) || '';
        const gKey = `${sidNorm}:${sc}:${tw}:${fl}:${ic ? 1 : 0}:${lang}:${ws}`;
        const cached = globalCacheRef.current.get(gKey);
        const restoredSig = cached && cached.board && cached.sig ? cached.sig : '';
        if (!opts.quiet && cached && cached.board) {
          globalCacheRef.current.delete(gKey);
          globalCacheRef.current.set(gKey, cached);
          setGlobalBoard(cached.board);
          setGlobalMarkdown(cached.markdown || '');
          setGlobalCustomTitle(cached.customBoardTitle || '');
          setGlobalPartialSync(Boolean(cached.partialSync));
          setGlobalHasSynthesis(Boolean(cached.hasSynthesis));
          setGlobalCanSynthesize(cached.canSynthesize !== undefined ? Boolean(cached.canSynthesize) : true);
        }
        if (!opts.quiet) setGlobalLoading(true);
        let didAutoExpand = false;
        let fetchOk = false;
        try {
          const qs = new URLSearchParams({
            scope: sc,
            timeWindow: tw,
            filter: fl,
            lang
          });
          if (sidNorm) qs.set('sessionId', sidNorm);
          if (ic) qs.set('includeChores', '1');
          if (ws) qs.set('workspace', ws);
          if (restoredSig) qs.set('sinceSig', restoredSig);
          const res = await fetch(apiUrl(`/global-outline?${qs.toString()}`), { cache: 'no-store' });
          const data = await res.json();
          if (request !== globalRequest.current || sidRef.current !== sidNorm) return;
          if (data && data.ok && data.unchanged) {
            fetchOk = true;
            if (cached && data.globalSig) cached.sig = data.globalSig;
            return;
          }
          if (data && data.ok && data.value && aliveRef.current) {
            fetchOk = true;
            const val = data.value;
            const totalSess = (val.board && val.board.globalStats && val.board.globalStats.totalSessions) || 0;
            if (
              !userChoseGlobalScopeRef.current &&
              !autoExpandedGlobalScopeRef.current &&
              sc === 'workspace' &&
              viewModeRef.current === 'global' &&
              totalSess < 3
            ) {
              autoExpandedGlobalScopeRef.current = true;
              didAutoExpand = true;
              setGlobalScope('all');
              showNotice(i18n.globalAutoExpandedAll);
              return;
            }
            const entry = {
              sig: val.globalSig || '',
              board: val.board || null,
              markdown: val.markdown || '',
              customBoardTitle: typeof val.customBoardTitle === 'string' ? val.customBoardTitle : '',
              partialSync: Boolean(val.partialSync),
              hasSynthesis: Boolean(val.hasSynthesis),
              canSynthesize: val.canSynthesize !== undefined ? Boolean(val.canSynthesize) : true
            };
            const map = globalCacheRef.current;
            if (map.has(gKey)) map.delete(gKey);
            else if (map.size >= 8) {
              const oldest = map.keys().next().value;
              if (oldest !== undefined) map.delete(oldest);
            }
            map.set(gKey, entry);
            globalBoardRef.current = entry.board;
            globalCanSynthesizeRef.current = entry.canSynthesize;
            setGlobalBoard(entry.board);
            setGlobalMarkdown(entry.markdown);
            setGlobalCustomTitle(entry.customBoardTitle);
            setGlobalPartialSync(entry.partialSync);
            setGlobalHasSynthesis(entry.hasSynthesis);
            setGlobalCanSynthesize(entry.canSynthesize);
          }
        } catch {}
        finally {
          if (aliveRef.current && request === globalRequest.current) {
            setGlobalLoading(false);
            if (!didAutoExpand && pendingGlobalAutoRefineRef.current) {
              if (!fetchOk || viewModeRef.current !== 'global') {
                pendingGlobalAutoRefineRef.current = false;
              } else if (isPanelVisibleRef.current && document.visibilityState === 'visible') {
                pendingGlobalAutoRefineRef.current = false;
                maybeAutoRefineGlobalEntry();
              }
            }
          }
        }
      }, [sidNorm, standaloneGlobal, globalScope, globalTimeWindow, globalFilter, globalIncludeChores, lang, payload && payload.workspace, showNotice, i18n, maybeAutoRefineGlobalEntry]);

      useEffect(() => {
        if (!globalSynthesizing) return undefined;
        const tickId = setInterval(() => {
          if (!aliveRef.current) return;
          setGlobalSynthElapsedSec(Math.max(0, (Date.now() - (globalSynthStartedAt || Date.now())) / 1000).toFixed(1));
        }, 250);
        return () => clearInterval(tickId);
      }, [globalSynthesizing, globalSynthStartedAt]);

      const handleGlobalSynthesize = useCallback(async ({ auto = false } = {}) => {
        if (globalSynthesizingRef.current || !globalCanSynthesizeRef.current) return;
        if (!auto) boardAutoRefineRef.current.recordGlobalRefine();
        globalSynthesizingRef.current = true;
        setGlobalSynthesizing(true);
        setGlobalSynthStartedAt(Date.now());
        setGlobalSynthElapsedSec('0.0');
        try {
          const res = await fetch(apiUrl('/global-action'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'synthesize',
              ...(auto ? { auto: true } : {}),
              sessionId: sessionId || '',
              workspace: (payload && payload.workspace) || '',
              scope: globalScope,
              timeWindow: globalTimeWindow,
              filter: globalFilter,
              includeChores: globalIncludeChores,
              lang
            })
          });
          const data = await res.json().catch(() => ({}));
          if (!aliveRef.current || sidRef.current !== sidNorm) return;
          if (res.ok && data && data.ok && data.value) {
            const val = data.value;
            globalCacheRef.current.clear();
            const entry = {
              sig: val.globalSig || '',
              board: val.board || null,
              markdown: val.markdown || '',
              customBoardTitle: typeof val.customBoardTitle === 'string' ? val.customBoardTitle : globalCustomTitle,
              partialSync: Boolean(val.partialSync),
              hasSynthesis: Boolean(val.hasSynthesis),
              canSynthesize: val.canSynthesize !== undefined ? Boolean(val.canSynthesize) : true
            };
            const gKey = `${sidNorm}:${globalScope}:${globalTimeWindow}:${globalFilter}:${globalIncludeChores ? 1 : 0}:${lang}:${(payload && payload.workspace) || ''}`;
            globalCacheRef.current.set(gKey, entry);
            globalBoardRef.current = entry.board;
            globalCanSynthesizeRef.current = entry.canSynthesize;
            setGlobalBoard(entry.board);
            setGlobalMarkdown(entry.markdown);
            setGlobalCustomTitle(entry.customBoardTitle);
            setGlobalPartialSync(entry.partialSync);
            setGlobalHasSynthesis(entry.hasSynthesis);
            setGlobalCanSynthesize(entry.canSynthesize);
            if (!auto) showNotice(i18n.globalSynthesized);
          } else if (!auto || isPanelVisibleRef.current) {
            showNotice((data && data.error) || i18n.failed);
          }
        } catch (err) {
          if (!auto || isPanelVisibleRef.current) showNotice((err && err.message) || i18n.failed);
        } finally {
          globalSynthesizingRef.current = false;
          if (aliveRef.current) {
            setGlobalSynthesizing(false);
            setGlobalSynthStartedAt(0);
          }
        }
      }, [sessionId, globalScope, globalTimeWindow, globalFilter, globalIncludeChores, globalCustomTitle, lang, payload && payload.workspace, showNotice, i18n]);
      handleGlobalSynthesizeRef.current = handleGlobalSynthesize;

      const enterDrilledSession = useCallback(async (targetSid) => {
        const clean = String(targetSid || '').trim();
        if (!clean) return;
        if (clean === sessionId) {
          drilledReqRef.current += 1;
          setDrilledSessionId('');
          setDrilledPayload(null);
          setViewMode('board');
          setBoardFitTrigger((v) => v + 1);
          return;
        }
        const reqId = ++drilledReqRef.current;
        setDrilledSessionId(clean);
        setDrilledPayload(null);
        setViewMode('global');
        setBoardFitTrigger((v) => v + 1);
        try {
          const res = await fetch(apiUrl(`/outline?sessionId=${encodeURIComponent(clean)}&sync=1`), { cache: 'no-store' });
          const data = await res.json().catch(() => ({}));
          if (aliveRef.current && reqId === drilledReqRef.current && res.ok && data && data.ok && data.value) {
            setDrilledPayload(data.value);
          }
        } catch {}
      }, [sessionId]);

      const exitDrilledSession = useCallback(() => {
        drilledReqRef.current += 1;
        setDrilledSessionId('');
        setDrilledPayload(null);
        setViewMode('global');
        setBoardFitTrigger((v) => v + 1);
        void fetchGlobalOutline({ quiet: true });
      }, [fetchGlobalOutline]);

      useEffect(() => {
        if (viewMode !== 'global' && !railOpen) return undefined;
        void fetchGlobalOutline();
        const timer = setInterval(() => {
          if (isPanelVisibleRef.current && document.visibilityState === 'visible' && !globalSynthesizingRef.current) {
            void fetchGlobalOutline({ quiet: true });
          }
        }, 6000);
        return () => clearInterval(timer);
      }, [viewMode, railOpen, globalScope, globalTimeWindow, globalFilter, globalIncludeChores, sessionId, fetchGlobalOutline, payload.refinedAt]);

      const isGlobal = viewMode === 'global';
      const isDrilled = Boolean(isGlobal && drilledSessionId);
      const isBoard = viewMode === 'board' || isGlobal;
      const livePreview = refining && refineProgress && refineProgress.previewPayload ? refineProgress.previewPayload : null;
      const effectiveBoard = livePreview && livePreview.board ? livePreview.board : payload.board;
      const effectiveHeaderTitle = isDrilled
        ? String((drilledPayload && drilledPayload.title) || drilledSessionId.slice(0, 12)).replace(/`/g, '')
        : isGlobal
          ? String(globalCustomTitle || i18n.boardGlobalRoot).trim()
          : String(
              (livePreview && livePreview.title) ||
              (refining && refineProgress && refineProgress.sessionTitle) ||
              payload.title ||
              i18n.defaultTitle
            ).replace(/`/g, '');

      const handleRenameTitle = async (rawTitle) => {
        const clean = String(rawTitle || '').replace(/`/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);
        setEditingTitle(false);
        setEditingTitleValue('');
        if (isDrilled) {
          const currentDrilledTitle = String((drilledPayload && drilledPayload.title) || '').trim();
          if (clean && clean === currentDrilledTitle) return;
          try {
            const res = await fetch(apiUrl('/action'), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'rename', targetSessionId: drilledSessionId, sessionId: drilledSessionId, title: clean })
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || !json.ok) throw new Error((json && json.error) || i18n.failed);
            if (json.value) {
              setDrilledPayload(json.value);
              if (drilledSessionId === sessionId) applyPayload(json.value);
            }
            globalCacheRef.current.clear();
            showNotice(clean ? i18n.toastTitleSaved : i18n.toastTitleReset);
          } catch (err) {
            showNotice((err && err.message) || i18n.failed);
          }
          return;
        }
        if (isGlobal) {
          const scopeKey = (globalBoard && globalBoard.scopeKey) || `${globalScope}:${globalTimeWindow}:*`;
          if (clean === globalCustomTitle) return;
          setGlobalCustomTitle(clean);
          try {
            const res = await fetch(apiUrl('/action'), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'rename', target: 'global_board', scopeKey, title: clean })
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || !json.ok) throw new Error((json && json.error) || i18n.failed);
            globalCacheRef.current.clear();
            showNotice(clean ? i18n.toastTitleSaved : i18n.toastTitleReset);
          } catch (err) {
            showNotice((err && err.message) || i18n.failed);
            void fetchGlobalOutline({ quiet: true });
          }
          return;
        }
        if (!sessionId || (clean && clean === payload.title)) return;
        try {
          const res = await fetch(apiUrl('/action'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'rename', sessionId, title: clean })
          });
          const json = await res.json().catch(() => ({}));
          if (!res.ok || !json.ok) throw new Error((json && json.error) || i18n.failed);
          if (json.value) applyPayload(json.value);
          globalCacheRef.current.clear();
          showNotice(clean ? i18n.toastTitleSaved : i18n.toastTitleReset);
        } catch (err) {
          showNotice((err && err.message) || i18n.failed);
        }
      };

      const handleRenameBlock = async (info) => {
        if (!info) return;
        const clean = String(info.title || '').replace(/`/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);
        if (clean && clean === String(info.prevTitle || '').trim()) return;
        try {
          if (info.isGlobal && info.sourceSessionId) {
            const res = await fetch(apiUrl('/action'), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'rename', targetSessionId: info.sourceSessionId, sessionId: info.sourceSessionId, title: clean })
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || !json.ok) throw new Error((json && json.error) || i18n.failed);
            globalCacheRef.current.clear();
            showNotice(clean ? i18n.toastTitleSaved : i18n.toastTitleReset);
            await fetchGlobalOutline({ quiet: true });
          } else if (info.rootNodeId) {
            const targetSid = isDrilled ? drilledSessionId : sessionId;
            if (!targetSid) return;
            const res = await fetch(apiUrl('/action'), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'rename', sessionId: targetSid, nodeId: info.rootNodeId, title: clean })
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || !json.ok) throw new Error((json && json.error) || i18n.failed);
            if (json.value) {
              if (isDrilled) {
                setDrilledPayload(json.value);
                if (targetSid === sessionId) applyPayload(json.value);
                globalCacheRef.current.clear();
              } else {
                applyPayload(json.value);
              }
            }
            showNotice(clean ? i18n.toastTitleSaved : i18n.toastTitleReset);
          }
        } catch (err) {
          showNotice((err && err.message) || i18n.failed);
        }
      };

      const saveDshBoardExport = async ({ filename, format, content, encoding, toastMessage }) => {
        try {
          const res = await fetch(apiUrl('/action'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'export_board', sessionId: (isDrilled ? drilledSessionId : sessionId) || '', filename, format, content, encoding })
          });
          const json = await res.json().catch(() => ({}));
          if (res.ok && json.ok && json.value) {
            showNotice(toastMessage || i18n.toastExportSaved(json.value.filename || filename));
            return true;
          }
        } catch {}
        try {
          let blob;
          if (format === 'png') {
            const bin = atob(content);
            const arr = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i += 1) arr[i] = bin.charCodeAt(i);
            blob = new Blob([arr], { type: 'image/png' });
          } else {
            blob = new Blob([content], { type: format === 'svg' ? 'image/svg+xml;charset=utf-8' : 'text/plain;charset=utf-8' });
          }
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          showNotice(toastMessage || i18n.toastExportSaved(filename));
          return true;
        } catch {
          return false;
        }
      };

      const handleBoardExport = async (format, mode = 'save') => {
        const ctx = boardApiRef.current && typeof boardApiRef.current.getExportContext === 'function'
          ? boardApiRef.current.getExportContext()
          : null;
        if (!ctx || !ctx.boardVm) {
          showNotice(i18n.toastExportFailed);
          return;
        }
        const boardTitle = effectiveHeaderTitle;
        const mermaidText = BOARD_LAYOUT_HELPERS.boardToMermaid(ctx.boardVm, lang);
        setExportingFormat(format);
        try {
          if (format === 'mmd') {
            if (mode === 'copy') {
              copyTextFallback(mermaidText);
              showNotice(i18n.toastMermaidCopied);
            } else {
              await saveDshBoardExport({ filename: buildExportFilename(boardTitle, 'mmd'), format: 'mmd', content: mermaidText, encoding: 'utf8' });
            }
          } else if (format === 'md') {
            const md = boardToFullMarkdown(ctx.boardVm, {
              title: boardTitle,
              lang,
              mermaidText,
              globalMarkdown,
              phaseLabel: (k) => ((localeDictStore.getDomain(lang, 'phase') || {})[k] || '')
            });
            if (mode === 'copy') {
              copyTextFallback(md);
              showNotice(i18n.toastExportMdCopied);
            } else {
              await saveDshBoardExport({ filename: buildExportFilename(boardTitle, 'md'), format: 'md', content: md, encoding: 'utf8' });
            }
          } else if ((format === 'svg' || format === 'png') && ctx.layout) {
            const isDark = forceTheme === 'dark' || (!forceTheme && typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
            const rendered = renderBoardToSvg(ctx.layout, ctx.boardVm, {
              title: boardTitle,
              lang,
              theme: isDark ? 'dark' : 'light',
              formatTurn,
              phaseLabel: (k) => ((localeDictStore.getDomain(lang, 'phase') || {})[k] || ''),
              stepLabel: (k) => ((localeDictStore.getDomain(lang, 'step') || {})[k] || '')
            });
            if (format === 'svg') {
              await saveDshBoardExport({ filename: buildExportFilename(boardTitle, 'svg'), format: 'svg', content: rendered.svg, encoding: 'utf8' });
            } else {
              const png = await svgToPngData(rendered.svg, rendered.width, rendered.height, { scale: 2 });
              if (mode === 'copy') {
                let copied = false;
                try {
                  if (png.blob && typeof ClipboardItem === 'function' && navigator.clipboard && typeof navigator.clipboard.write === 'function') {
                    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png.blob })]);
                    copied = true;
                  }
                } catch { copied = false; }
                if (copied) {
                  showNotice(i18n.toastExportPngCopied);
                } else {
                  await saveDshBoardExport({
                    filename: buildExportFilename(boardTitle, 'png'),
                    format: 'png',
                    content: png.base64,
                    encoding: 'base64',
                    toastMessage: i18n.toastExportPngCopyUnsupported
                  });
                }
              } else {
                await saveDshBoardExport({ filename: buildExportFilename(boardTitle, 'png'), format: 'png', content: png.base64, encoding: 'base64' });
              }
            }
          } else {
            showNotice(i18n.toastExportFailed);
          }
          setExportPopoverOpen(false);
        } catch (err) {
          showNotice((err && err.message) || i18n.toastExportFailed);
        } finally {
          setExportingFormat('');
        }
      };

      const refineProgressBarEl = isGlobal && !isDrilled && globalSynthesizing
        ? h('div', { className: 'dsh-ol-refinebar' },
            h('div', { className: 'dsh-ol-refinehead' },
              h('span', { className: 'dsh-ol-refinestage' },
                h('span', { className: 'dsh-ol-refinedot', 'aria-hidden': 'true' }),
                h('span', null, i18n.globalSynthesizing)
              ),
              h('span', { className: 'dsh-ol-refinetime' }, `${globalSynthElapsedSec}s`)
            ),
            h('div', { className: 'dsh-ol-refinetrack' },
              h('div', { className: 'dsh-ol-refinefill indeterminate' })
            )
          )
        : refining
        ? (() => {
            const prog = refineProgress || {};
            const stageMap = {
              preparing: i18n.refineStagePreparing,
              analyzing: i18n.refineStageAnalyzing,
              streaming: i18n.refineStageStreaming,
              linking: i18n.refineStageLinking,
              applying: i18n.refineStageApplying
            };
            let stageText = stageMap[prog.stage] || i18n.refineStageAnalyzing;
            const total = Number(prog.totalTurns) || 0;
            const parsedTurns = Number(prog.parsedTurnsCount) || 0;
            const parsedTopics = Number(prog.parsedTopicsCount) || 0;
            if (prog.stage === 'streaming' && parsedTopics > 0) {
              stageText = i18n.refineStreamTopics(parsedTopics, parsedTurns, total, Boolean(prog.incremental));
            } else if (prog.incremental && (prog.stage === 'preparing' || prog.stage === 'analyzing')) {
              stageText = i18n.refineStreamIncStart(prog.newTurnsCount || total);
            }
            const pct = prog.stage === 'applying'
              ? 96
              : prog.stage === 'linking'
                ? 84
                : total > 0 && parsedTurns > 0
                  ? Math.max(12, Math.min(80, Math.round((parsedTurns / total) * 80)))
                  : 0;
            return h('div', { className: 'dsh-ol-refinebar' },
              h('div', { className: 'dsh-ol-refinehead' },
                h('span', { className: 'dsh-ol-refinestage' },
                  h('span', { className: 'dsh-ol-refinedot', 'aria-hidden': 'true' }),
                  h('span', null, stageText)
                ),
                h('span', { className: 'dsh-ol-refinetime' }, `${refineElapsedSec}s`)
              ),
              h('div', { className: 'dsh-ol-refinetrack' },
                h('div', {
                  className: `dsh-ol-refinefill${pct > 0 ? '' : ' indeterminate'}`,
                  style: pct > 0 ? { width: `${pct}%` } : undefined
                })
              ),
              Array.isArray(prog.topicTitles) && prog.topicTitles.length > 0
                ? h('div', { className: 'dsh-ol-refinechips' },
                    prog.topicTitles.slice(0, 6).map((tt, idx) =>
                      h('span', { key: `${idx}-${tt}`, className: 'dsh-ol-refinechip' }, tt)
                    )
                  )
                : null
            );
          })()
        : null;

      const mainPanel = h(
        'div',
        {
          className: `dsh-outline-root${isBoard ? ' is-board' : ''}${isGlobal ? ' is-global' : ''}`,
          ref: rootRef,
          'data-force-theme': forceTheme || undefined,
          style: { position: 'relative' }
        },
        h('div', { className: 'dsh-ol-top' },
          h('div', { className: 'dsh-ol-titlebar' },
            h('div', { className: 'dsh-ol-title-wrap' },
              editingTitle
                ? h('input', {
                    type: 'text',
                    className: 'dsh-ol-title-input',
                    autoFocus: true,
                    maxLength: 60,
                    value: editingTitleValue,
                    placeholder: i18n.renameTitlePlaceholder,
                    'aria-label': i18n.renameTitleTip,
                    onChange: (ev) => setEditingTitleValue(ev.target.value),
                    onKeyDown: (ev) => {
                      if (ev.nativeEvent && ev.nativeEvent.isComposing) return;
                      ev.stopPropagation();
                      if (ev.key === 'Enter') {
                        ev.preventDefault();
                        if (!titleCommitRef.current) {
                          titleCommitRef.current = true;
                          void handleRenameTitle(editingTitleValue);
                        }
                      } else if (ev.key === 'Escape') {
                        ev.preventDefault();
                        titleCommitRef.current = true;
                        setEditingTitle(false);
                        setEditingTitleValue('');
                      }
                    },
                    onBlur: () => {
                      if (!titleCommitRef.current) {
                        titleCommitRef.current = true;
                        void handleRenameTitle(editingTitleValue);
                      }
                    }
                  })
                : h('div', {
                    className: 'dsh-ol-title',
                    onDoubleClick: () => {
                      if (isGlobal || sessionId) {
                        titleCommitRef.current = false;
                        setEditingTitleValue(isDrilled ? ((drilledPayload && drilledPayload.title) || '') : isGlobal ? globalCustomTitle : (payload.title || ''));
                        setEditingTitle(true);
                      }
                    }
                  }, effectiveHeaderTitle),
              !editingTitle && (isGlobal || sessionId)
                ? h('button', {
                    type: 'button',
                    className: 'dsh-ol-ibtn dsh-ol-title-edit',
                    title: i18n.renameTitleTip,
                    'aria-label': i18n.renameTitleTip,
                    onClick: () => {
                      titleCommitRef.current = false;
                      setEditingTitleValue(isDrilled ? ((drilledPayload && drilledPayload.title) || '') : isGlobal ? globalCustomTitle : (payload.title || ''));
                      setEditingTitle(true);
                    }
                  }, ICON_EDIT())
                : null
            ),
            h('div', { className: 'dsh-ol-viewtoggle', role: 'tablist', 'aria-label': i18n.viewModeLabel },
              !standaloneGlobal
                ? h('button', {
                    type: 'button',
                    className: `dsh-ol-viewbtn${viewMode === 'tree' ? ' active' : ''}`,
                    role: 'tab',
                    'aria-selected': viewMode === 'tree',
                    title: i18n.viewTreeTip,
                    onClick: () => { drilledReqRef.current += 1; setDrilledSessionId(''); setDrilledPayload(null); setViewMode('tree'); }
                  }, i18n.viewTree)
                : null,
              !standaloneGlobal
                ? h('button', {
                    type: 'button',
                    className: `dsh-ol-viewbtn${viewMode === 'board' ? ' active' : ''}`,
                    role: 'tab',
                    'aria-selected': viewMode === 'board',
                    title: i18n.viewBoardTip,
                    onClick: () => {
                      drilledReqRef.current += 1;
                      setDrilledSessionId('');
                      setDrilledPayload(null);
                      setViewMode('board');
                      setBoardFitTrigger((v) => v + 1);
                    }
                  }, i18n.viewBoard)
                : null,
              h('button', {
                type: 'button',
                className: `dsh-ol-viewbtn${isGlobal ? ' active' : ''}`,
                role: 'tab',
                'aria-selected': isGlobal,
                title: i18n.viewGlobalTip,
                onClick: () => {
                  if (isDrilled) {
                    exitDrilledSession();
                    return;
                  }
                  setRailOpen(true);
                  setViewMode('global');
                  setBoardFitTrigger((v) => v + 1);
                }
              }, i18n.viewGlobal)
            ),
            h('div', { className: 'dsh-ol-actions' },
              h('button', {
                type: 'button',
                className: `dsh-ol-langbtn${langPref !== 'auto' ? ' is-locked' : ''}`,
                title: i18n.langSwitchTip(langPref),
                'aria-label': i18n.langSwitchTip(langPref),
                onClick: () => {
                  const autoLang = resolveUiLocale({
                    pref: 'auto',
                    hostLocale: hostLangInfo.locale,
                    hostExplicit: hostLangInfo.explicit,
                    contentLocale,
                    systemLocale: detectSystemLang()
                  });
                  const next = nextLangPref(langPref, lang, autoLang);
                  setLangPref(next);
                  saveLangPref(next);
                }
              }, i18n.langBtnLabel),
              h('button', {
                className: `dsh-ol-ibtn${busy ? ' busy' : ''}`,
                title: i18n.refresh,
                'aria-label': i18n.refresh,
                disabled: (!isGlobal && !sessionId) || busy,
                onClick: () => isDrilled ? void enterDrilledSession(drilledSessionId) : isGlobal ? void fetchGlobalOutline() : void handleRefresh()
              }, ICON_REFRESH()),
              isGlobal && !isDrilled && globalCanSynthesize && (((globalBoard && globalBoard.globalStats && globalBoard.globalStats.totalSessions) || 0) >= 2)
                ? h('button', {
                    className: `dsh-ol-ibtn${globalSynthesizing ? ' refining' : ''}${!globalHasSynthesis || Boolean(globalBoard && globalBoard.synthesisStale) ? ' accent' : ''}`,
                    title: globalSynthesizing ? i18n.globalSynthesizing : i18n.globalRefineTip,
                    'aria-label': globalSynthesizing ? i18n.globalSynthesizing : i18n.globalRefineTip,
                    disabled: globalSynthesizing,
                    onClick: () => void handleGlobalSynthesize()
                  }, ICON_REFINE())
                : !isGlobal && sessionId && nodes.length > 0
                  ? h('button', {
                      className: `dsh-ol-ibtn${refining ? ' refining' : ''}${!payload.refined || payload.hasUnrefinedTurns ? ' accent' : ''}`,
                      title: (refining
                        ? i18n.refining
                        : payload.refined && payload.hasUnrefinedTurns
                          ? i18n.refineIncrementalTip
                          : i18n.refine) + ' · ' + i18n.autoRefineTip,
                      'aria-label': (refining ? i18n.refining : i18n.refine) + ' · ' + i18n.autoRefineTip,
                      disabled: busy || refining,
                      onClick: (e) => void handleRefine(Boolean(e && e.shiftKey))
                    }, ICON_REFINE())
                  : null,
              h('button', {
                className: 'dsh-ol-ibtn dsh-ol-expbtn-trigger',
                title: isBoard ? i18n.exportBoard : i18n.copyMd,
                'aria-label': isBoard ? i18n.exportBoard : i18n.copyMd,
                'aria-expanded': isBoard ? exportPopoverOpen : undefined,
                onClick: () => {
                  if (isBoard) {
                    setExportPopoverOpen((v) => {
                      const next = !v;
                      if (next) setUpdatePopoverOpen(false);
                      return next;
                    });
                    return;
                  }
                  copyTextFallback(buildLocalMarkdown(payload, lens, query, i18n));
                  showNotice(i18n.copiedMd);
                }
              }, isBoard ? ICON_EXPORT() : ICON_MD()),
              !isBoard
                ? h('button', {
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
                : null,
              (() => {
                const activeUp = updateInfo && updateInfo.latestVersion && updateInfo.latestVersion !== dismissedUpdateVer ? updateInfo : null;
                const dismissedUp = !activeUp && dismissedUpdateInfo && dismissedUpdateInfo.latestVersion ? dismissedUpdateInfo : null;
                const tip = activeUp
                  ? i18n.updateBtnNewTip(activeUp.latestVersion)
                  : dismissedUp
                    ? i18n.updateBtnDismissedTip(dismissedUp.latestVersion)
                    : i18n.updateBtnTip(CLIENT_BUILD);
                return h('button', {
                  type: 'button',
                  className: `dsh-ol-ibtn dsh-ol-updatebtn-trigger${activeUp ? ' has-update' : ''}${dismissedUp ? ' has-dismissed-update' : ''}${updateChecking ? ' checking' : ''}`,
                  title: tip,
                  'aria-label': tip,
                  'aria-expanded': updatePopoverOpen,
                  onClick: () => setUpdatePopoverOpen((v) => !v)
                }, ICON_UPDATE());
              })()
            )
          ),
          updatePopoverOpen
            ? (() => {
                const activeUp = updateInfo && updateInfo.latestVersion && updateInfo.latestVersion !== dismissedUpdateVer ? updateInfo : null;
                const dismissedUp = !activeUp && dismissedUpdateInfo && dismissedUpdateInfo.latestVersion ? dismissedUpdateInfo : null;
                const candidate = activeUp || dismissedUp;
                const hlItems = candidate && Array.isArray(candidate.releaseHighlights) ? candidate.releaseHighlights.slice(0, 3) : [];
                let titleText = i18n.updateUpToDate(CLIENT_BUILD);
                let titleCls = 'dsh-ol-uptitle';
                let subText = '';
                if (updateChecking) {
                  titleText = i18n.updateChecking;
                } else if (candidate) {
                  titleText = i18n.updateAvailable(candidate.latestVersion);
                  titleCls = 'dsh-ol-uptitle avail';
                  subText = i18n.updateVersionDiff(candidate.currentVersion || CLIENT_BUILD, candidate.latestVersion);
                } else if (updateCheckStatus === 'error') {
                  titleText = i18n.updateCheckFailed;
                  titleCls = 'dsh-ol-uptitle err';
                } else if (updateCheckStatus === 'disabled') {
                  titleText = i18n.updateCheckDisabled;
                }
                const runCheckUpdate = async () => {
                  if (updateChecking) return;
                  setUpdateChecking(true);
                  setUpdateCheckStatus('');
                  try {
                    const res = await fetch(apiUrl('/action'), {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ action: 'check_update', sessionId: sessionId || '', force: true, ignoreDismissed: true })
                    });
                    const data = await res.json().catch(() => ({}));
                    if (!res.ok || !data.ok || !data.value) {
                      setUpdateCheckStatus('error');
                      showNotice(i18n.updateCheckFailed);
                      return;
                    }
                    const r = data.value;
                    setUpdateCheckStatus(r.status || 'up_to_date');
                    if (r.status === 'available' && r.updateInfo && r.updateInfo.latestVersion) {
                      if (r.updateInfo.dismissed || r.updateInfo.latestVersion === dismissedUpdateVerRef.current) {
                        setDismissedUpdateInfo({ ...r.updateInfo, dismissed: true });
                        setUpdateInfo(null);
                      } else {
                        setUpdateInfo(r.updateInfo);
                        setDismissedUpdateInfo(null);
                      }
                      showNotice(i18n.updateAvailable(r.updateInfo.latestVersion));
                    } else if (r.status === 'up_to_date') {
                      setUpdateInfo(null);
                      setDismissedUpdateInfo(null);
                      showNotice(i18n.updateUpToDate(r.currentVersion || CLIENT_BUILD));
                    } else if (r.status === 'disabled') {
                      showNotice(i18n.updateCheckDisabled);
                    } else if (r.status === 'error') {
                      showNotice(i18n.updateCheckFailed);
                    }
                  } catch {
                    setUpdateCheckStatus('error');
                    showNotice(i18n.updateCheckFailed);
                  } finally {
                    setUpdateChecking(false);
                  }
                };
                const openReleasePage = (url) => {
                  let opened = false;
                  if (url) {
                    try {
                      if (typeof window !== 'undefined' && typeof window.open === 'function') {
                        const win = window.open(url, '_blank', 'noopener,noreferrer');
                        opened = Boolean(win);
                      }
                    } catch {}
                  }
                  if (!opened) {
                    void fetch(apiUrl('/action'), {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ action: 'open_release', sessionId: sessionId || '', url: url || '' })
                    }).catch(() => {});
                  }
                  showNotice(i18n.updateOpened);
                };
                const insertPrompt = (up) => {
                  if (!up) return;
                  const promptText = lang === 'zh'
                    ? (up.upgradePromptZh || up.upgradePromptEn || '')
                    : (up.upgradePromptEn || up.upgradePromptZh || '');
                  if (!promptText) return;
                  const inserted = prefillDshComposer(promptText, sessionId, getHostCtx, {
                    label: i18n.prefix,
                    title: i18n.updateAvailable(up.latestVersion || ''),
                    body: promptText
                  });
                  showNotice(inserted ? i18n.updatePromptInserted : i18n.updatePromptCopied);
                };
                const recheckLabel = updateChecking
                  ? i18n.updateChecking
                  : (candidate || updateCheckStatus ? i18n.updateRecheckBtn : i18n.updateCheckBtn);
                return h('div', { className: 'dsh-ol-updatepop', role: 'dialog' },
                  h('div', { className: 'dsh-ol-uphead' },
                    h('div', { className: 'dsh-ol-uptitles' },
                      h('div', { className: titleCls }, titleText),
                      subText ? h('div', { className: 'dsh-ol-upsub' }, subText) : null
                    ),
                    h('button', {
                      type: 'button',
                      className: 'dsh-ol-upclose',
                      'aria-label': i18n.close,
                      onClick: () => setUpdatePopoverOpen(false)
                    }, '×')
                  ),
                  hlItems.length > 0
                    ? h('div', { className: 'dsh-ol-uphl' },
                        h('div', { className: 'dsh-ol-uphl-title' }, i18n.updateHighlightsTitle),
                        h('ul', { className: 'dsh-ol-uphl-list' },
                          hlItems.map((line, idx) => h('li', { key: idx }, line))
                        )
                      )
                    : null,
                  h('div', { className: 'dsh-ol-upacts' },
                    candidate
                      ? h('button', {
                          type: 'button',
                          className: 'dsh-ol-upbtn primary',
                          onClick: () => insertPrompt(candidate)
                        }, i18n.updateInsertPrompt)
                      : null,
                    candidate
                      ? h('button', {
                          type: 'button',
                          className: 'dsh-ol-upbtn',
                          onClick: () => openReleasePage(candidate.releaseUrl)
                        }, i18n.updateNotesLabel)
                      : null,
                    h('button', {
                      type: 'button',
                      className: 'dsh-ol-upbtn',
                      disabled: updateChecking,
                      onClick: () => void runCheckUpdate()
                    }, recheckLabel),
                    !candidate
                      ? h('button', {
                          type: 'button',
                          className: 'dsh-ol-upbtn',
                          onClick: () => openReleasePage('')
                        }, i18n.updateNotesLabel)
                      : null,
                    activeUp
                      ? h('button', {
                          type: 'button',
                          className: 'dsh-ol-upbtn quiet',
                          onClick: () => {
                            const ver = activeUp.latestVersion;
                            dismissedUpdateVerRef.current = ver;
                            setDismissedUpdateVer(ver);
                            setDismissedUpdateInfo({ ...activeUp, dismissed: true });
                            setUpdateInfo(null);
                            void fetch(apiUrl('/action'), {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ action: 'dismiss_update', sessionId: sessionId || '', version: ver })
                            }).catch(() => {});
                          }
                        }, i18n.updateDismiss)
                      : null
                  )
                );
              })()
            : null,
          isBoard && exportPopoverOpen
            ? h('div', { className: 'dsh-ol-expop', role: 'dialog' },
                h('div', { className: 'dsh-ol-exhead' },
                  h('span', { className: 'dsh-ol-extitle' }, i18n.exportBoardTitle),
                  h('button', { type: 'button', className: 'dsh-ol-upclose', 'aria-label': i18n.close, onClick: () => setExportPopoverOpen(false) }, '×')
                ),
                h('div', { className: 'dsh-ol-exrow' },
                  h('span', { className: 'dsh-ol-exlabel' }, i18n.exportPng),
                  h('button', { type: 'button', className: 'dsh-ol-exbtn', disabled: Boolean(exportingFormat), onClick: () => void handleBoardExport('png', 'copy') }, i18n.exportCopyShort),
                  h('button', { type: 'button', className: 'dsh-ol-exbtn primary', disabled: Boolean(exportingFormat), onClick: () => void handleBoardExport('png', 'save') }, i18n.exportSaveShort)
                ),
                h('div', { className: 'dsh-ol-exrow' },
                  h('span', { className: 'dsh-ol-exlabel' }, i18n.exportSvg),
                  h('button', { type: 'button', className: 'dsh-ol-exbtn primary', disabled: Boolean(exportingFormat), onClick: () => void handleBoardExport('svg', 'save') }, i18n.exportSaveShort)
                ),
                h('div', { className: 'dsh-ol-exrow' },
                  h('span', { className: 'dsh-ol-exlabel' }, i18n.exportMd),
                  h('button', { type: 'button', className: 'dsh-ol-exbtn', disabled: Boolean(exportingFormat), onClick: () => void handleBoardExport('md', 'copy') }, i18n.exportCopyShort),
                  h('button', { type: 'button', className: 'dsh-ol-exbtn primary', disabled: Boolean(exportingFormat), onClick: () => void handleBoardExport('md', 'save') }, i18n.exportSaveShort)
                ),
                h('div', { className: 'dsh-ol-exrow' },
                  h('span', { className: 'dsh-ol-exlabel' }, i18n.exportMmd),
                  h('button', { type: 'button', className: 'dsh-ol-exbtn', disabled: Boolean(exportingFormat), onClick: () => void handleBoardExport('mmd', 'copy') }, i18n.exportCopyShort),
                  h('button', { type: 'button', className: 'dsh-ol-exbtn primary', disabled: Boolean(exportingFormat), onClick: () => void handleBoardExport('mmd', 'save') }, i18n.exportSaveShort)
                )
              )
            : null,
          refineProgressBarEl,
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
                    title: i18n.updateInsertPrompt,
                    onClick: () => {
                      const promptText = lang === 'zh'
                        ? (updateInfo.upgradePromptZh || updateInfo.upgradePromptEn || '')
                        : (updateInfo.upgradePromptEn || updateInfo.upgradePromptZh || '');
                      if (!promptText) return;
                      const inserted = prefillDshComposer(promptText, sessionId, getHostCtx, {
                        label: i18n.prefix,
                        title: i18n.updateAvailable(updateInfo.latestVersion || ''),
                        body: promptText
                      });
                      showNotice(inserted ? i18n.updatePromptInserted : i18n.updatePromptCopied);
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
                      if (!opened) {
                        void fetch(apiUrl('/action'), {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ action: 'open_release', sessionId: sessionId || '', url: updateInfo.releaseUrl })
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
                      dismissedUpdateVerRef.current = ver;
                      setDismissedUpdateVer(ver);
                      setDismissedUpdateInfo({ ...updateInfo, dismissed: true });
                      setUpdateInfo(null);
                      void fetch(apiUrl('/action'), {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ action: 'dismiss_update', sessionId: sessionId || '', version: ver })
                      }).catch(() => {});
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
          !isBoard && resumeRows.length > 0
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
                'aria-label': i18n.search,
                onChange: (e) => setRawQuery(e.target.value || '')
              })
            )
          ),
          fileFilter
            ? h('div', { className: 'dsh-ol-ffbar' },
                h('span', null, `${i18n.filterFilePrefix}${fileFilter} (${(indexes.fileToNodes.get(fileFilter) || []).length})`),
                h('button', { type: 'button', 'aria-label': i18n.clearFileFilter, onClick: () => setFileFilter('') }, '×')
              )
            : null,
          isDrilled
            ? h('div', { className: 'dsh-ol-gbar' },
                h('button', {
                  type: 'button',
                  className: 'dsh-ol-gact',
                  onClick: () => exitDrilledSession()
                }, `← ${i18n.boardBackToGlobal}`),
                h('span', { className: 'dsh-ol-gstat' }, (drilledPayload && drilledPayload.title) || drilledSessionId.slice(0, 12)),
                h('span', { style: { flex: 1, minWidth: '2px' } }),
                h('button', {
                  type: 'button',
                  className: 'dsh-ol-gact',
                  onClick: () => openSessionInDsh(drilledSessionId)
                }, ICON_EXTERNAL(), h('span', null, i18n.globalOpenSession))
              )
            : isGlobal
              ? (() => {
                  const st = (globalBoard && globalBoard.globalStats) || {};
                  const canSyn = globalCanSynthesize && (st.totalSessions || 0) >= 2;
                  return h('div', { className: 'dsh-ol-gbar' },
                    h('div', { className: 'dsh-ol-ggroup' },
                      h('button', { type: 'button', className: `dsh-ol-gbtn${globalScope === 'workspace' ? ' active' : ''}`, onClick: () => { userChoseGlobalScopeRef.current = true; setGlobalScope('workspace'); } }, i18n.globalScopeWorkspace),
                      h('button', { type: 'button', className: `dsh-ol-gbtn${globalScope === 'all' ? ' active' : ''}`, onClick: () => { userChoseGlobalScopeRef.current = true; setGlobalScope('all'); } }, i18n.globalScopeAll)
                    ),
                    h('div', { className: 'dsh-ol-ggroup' },
                      h('button', { type: 'button', className: `dsh-ol-gbtn${globalTimeWindow === 'today' ? ' active' : ''}`, onClick: () => setGlobalTimeWindow('today') }, i18n.globalTimeToday),
                      h('button', { type: 'button', className: `dsh-ol-gbtn${globalTimeWindow === '7d' ? ' active' : ''}`, onClick: () => setGlobalTimeWindow('7d') }, i18n.globalTime7d)
                    ),
                    h('div', { className: 'dsh-ol-ggroup' },
                      h('button', { type: 'button', className: `dsh-ol-gbtn${globalFilter === 'all' ? ' active' : ''}`, onClick: () => setGlobalFilter('all') }, i18n.globalFilterAll),
                      h('button', { type: 'button', className: `dsh-ol-gbtn warn${globalFilter === 'attention' ? ' active' : ''}`, onClick: () => setGlobalFilter('attention') }, `${i18n.globalFilterAttention}${st.attentionCount ? ` ${st.attentionCount}` : ''}`)
                    ),
                    st.choreCount > 0 && globalFilter === 'all'
                      ? h('button', {
                          type: 'button',
                          className: `dsh-ol-gbtn${globalIncludeChores ? ' active' : ''}`,
                          onClick: () => setGlobalIncludeChores((v) => !v)
                        }, `${i18n.globalChoresToggle} ${st.choreCount}`)
                      : null,
                    h('span', { className: 'dsh-ol-gstat' }, i18n.globalSessionsCount(st.totalSessions || 0)),
                    globalPartialSync ? h('span', { className: 'dsh-ol-gpartial' }, i18n.globalPartialSync) : null,
                    h('span', { style: { flex: 1, minWidth: '2px' } }),
                    sessionId
                      ? h('button', {
                          type: 'button',
                          className: 'dsh-ol-gact',
                          title: i18n.globalFocusCurrent,
                          onClick: () => {
                            if (boardApiRef.current && boardApiRef.current.focusCurrent) boardApiRef.current.focusCurrent();
                          }
                        }, ICON_TARGET(), h('span', null, i18n.globalFocusCurrent))
                      : null,
                    canSyn
                      ? h('button', {
                          type: 'button',
                          className: 'dsh-ol-gact',
                          disabled: globalSynthesizing,
                          title: i18n.globalRefineTip,
                          onClick: () => void handleGlobalSynthesize()
                        }, ICON_REFINE(), h('span', null, globalSynthesizing ? i18n.globalSynthesizing : i18n.globalSynthesizeBtn))
                      : null,
                    h('button', {
                      type: 'button',
                      className: 'dsh-ol-gact',
                      title: i18n.globalCopyMd,
                      onClick: () => {
                        if (globalMarkdown) {
                          copyTextFallback(globalMarkdown);
                          showNotice(i18n.globalCopiedMd);
                        }
                      }
                    }, ICON_COPY())
                  );
                })()
              : null
        ),
        isDrilled
          ? h(ThoughtBoard, {
              board: drilledPayload && drilledPayload.board ? drilledPayload.board : null,
              sessionId: drilledSessionId,
              sessionTitle: (drilledPayload && drilledPayload.title) || drilledSessionId.slice(0, 12),
              lang,
              i18n,
              nodesCount: drilledPayload && Array.isArray(drilledPayload.nodes) ? drilledPayload.nodes.length : 0,
              isFilterActive: false,
              matchesCard: ALWAYS_MATCH_CARD,
              isRefining: false,
              isStreamingPreview: false,
              drillContext: {
                rootLabel: i18n.boardGlobalRoot,
                sessionTitle: (drilledPayload && drilledPayload.title) || drilledSessionId.slice(0, 12)
              },
              onExitDrill: exitDrilledSession,
              onOpenConversation: openSessionInDsh,
              fitTrigger: boardFitTrigger,
              boardApiRef,
              onQuoteNode: (nodeId) => {
                const dn = drilledPayload && Array.isArray(drilledPayload.nodes)
                  ? drilledPayload.nodes.find((n) => n && n.id === nodeId)
                  : null;
                if (!dn) return;
                const text = `${dn.turn > 0 ? `#${dn.turn} ` : ''}${dn.title || ''}${dn.conclusion ? ` — ${dn.conclusion}` : ''}`;
                if (sidNorm) {
                  prefillDshComposer(text, sidNorm, getHostCtx, {
                    title: dn.title || '',
                    turn: dn.turn || 0,
                    conclusion: dn.conclusion || ''
                  });
                }
                copyTextFallback(text);
                showNotice(i18n.quotedMsg);
              },
              onRevealInTree: () => {},
              onDoubleClickNode: () => {},
              onOpenFile: openFileInDsh,
              onOpenBranch: openSubagentInDsh,
              onCopyMermaid: (mmd) => {
                copyTextFallback(mmd);
                showNotice(i18n.toastMermaidCopied);
              },
              onCopyHandoff: (md) => {
                if (!md) return;
                copyTextFallback(md);
                showNotice(i18n.toastStageCopied);
              },
              onCopyOutcome: (md) => {
                if (!md) return;
                copyTextFallback(md);
                showNotice(i18n.toastOutcomeCopied);
              },
              onRenameBlock: (info) => void handleRenameBlock(info),
              onOpenExport: () => { setExportPopoverOpen(true); setUpdatePopoverOpen(false); }
            })
          : isGlobal
            ? h(ThoughtBoard, {
                board: globalBoard,
                sessionId: `global:${sessionId || ''}:${globalScope}:${globalTimeWindow}:${globalFilter}:${globalIncludeChores ? 1 : 0}`,
                sessionTitle: i18n.viewGlobalTip,
                lang,
                i18n,
                nodesCount: globalBoard && Array.isArray(globalBoard.cards) ? globalBoard.cards.length : 0,
                isFilterActive: false,
                matchesCard: ALWAYS_MATCH_CARD,
                isRefining: globalSynthesizing,
                canGlobalRefine: globalCanSynthesize && ((globalBoard && globalBoard.globalStats && globalBoard.globalStats.totalSessions) || 0) >= 2,
                isStreamingPreview: false,
                onDrillSession: enterDrilledSession,
                onOpenConversation: openSessionInDsh,
                fitTrigger: boardFitTrigger,
                boardApiRef,
              onQuoteNode: (nodeId) => {
                const gc = globalBoard && Array.isArray(globalBoard.cards)
                  ? globalBoard.cards.find((c) => c.id === nodeId)
                  : null;
                if (!gc) return;
                const prefix = gc.sourceSessionTitle ? `[${gc.sourceSessionTitle}] ` : '';
                const text = `${prefix}${gc.turn > 0 ? `#${gc.turn} ` : ''}${gc.title || ''}${gc.conclusion ? ` — ${gc.conclusion}` : ''}`;
                if (sidNorm) {
                  prefillDshComposer(text, sidNorm, getHostCtx, {
                    title: gc.title || '',
                    turn: gc.turn || 0,
                    conclusion: gc.conclusion || ''
                  });
                }
                copyTextFallback(text);
                showNotice(i18n.quotedMsg);
              },
              onRevealInTree: () => {},
              onDoubleClickNode: () => {},
              onOpenFile: openFileInDsh,
              onOpenBranch: openSubagentInDsh,
              onCopyMermaid: (mmd) => {
                copyTextFallback(mmd);
                showNotice(i18n.toastMermaidCopied);
              },
              onCopyHandoff: (md) => {
                if (!md) return;
                copyTextFallback(md);
                showNotice(i18n.toastStageCopied);
              },
              onCopyOutcome: (md) => {
                if (!md) return;
                copyTextFallback(md);
                showNotice(i18n.toastOutcomeCopied);
              },
              onRenameBlock: (info) => void handleRenameBlock(info),
              onOpenExport: () => { setExportPopoverOpen(true); setUpdatePopoverOpen(false); }
            })
          : isBoard
          ? h(ThoughtBoard, {
              board: effectiveBoard,
              sessionId,
              sessionTitle: effectiveHeaderTitle,
              lang,
              i18n,
              nodesCount: nodes.length,
              isFilterActive: Boolean(lens !== 'all' || query.trim() || fileFilter),
              matchesCard: matchesNode,
              isRefining: refining,
              isStreamingPreview: Boolean(livePreview),
              fitTrigger: boardFitTrigger,
              boardApiRef,
              onQuoteNode: (nodeId) => {
                const n = nodeById.get(nodeId);
                if (!n) return;
                handleQuote(n, n.why ? i18n.boardWhyLabel : '', n.why || '');
              },
              onRevealInTree: (nodeId) => {
                setViewMode('tree');
                jumpTo(nodeId);
              },
              onDoubleClickNode: (nodeId) => {
                const n = nodeById.get(nodeId);
                if (!n) return;
                setViewMode('tree');
                void handleDoubleClickNode(n);
              },
              onOpenFile: openFileInDsh,
              onOpenBranch: openSubagentInDsh,
              onCopyMermaid: (mmd) => {
                copyTextFallback(mmd);
                showNotice(i18n.toastMermaidCopied);
              },
              onCopyHandoff: (md) => {
                if (!md) return;
                copyTextFallback(md);
                showNotice(i18n.toastStageCopied);
              },
              onCopyOutcome: (md) => {
                if (!md) return;
                copyTextFallback(md);
                showNotice(i18n.toastOutcomeCopied);
              },
              onRenameBlock: (info) => void handleRenameBlock(info),
              onOpenExport: () => { setExportPopoverOpen(true); setUpdatePopoverOpen(false); }
            })
          : h('div', { className: 'dsh-ol-scroll', ref: scrollRef, onMouseLeave: () => { setHoveredFile(''); setHoveredNodeId(null); } },
              nodes.length === 0
                ? h('div', { className: 'dsh-ol-empty' }, i18n.empty)
                : roots.length === 0
                  ? h('div', { className: 'dsh-ol-empty' }, lens === 'qa' && !query.trim() && !fileFilter ? i18n.qaEmpty : i18n.noMatch)
                  : rootEls
            ),
        !isBoard
          ? h(AttentionRuler, {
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
            })
          : null,
        toast
          ? h('div', { className: `dsh-ol-toast${toastAction ? ' has-action' : ''}` },
              h('span', null, toast),
              toastAction
                ? h('button', {
                    type: 'button',
                    className: 'dsh-ol-toast-action',
                    onClick: () => {
                      if (toastTimerRef.current) {
                        clearTimeout(toastTimerRef.current);
                        toastTimerRef.current = null;
                      }
                      const fn = toastAction.onClick;
                      setToast('');
                      setToastAction(null);
                      if (typeof fn === 'function') fn();
                    }
                  }, toastAction.label)
                : null
            )
          : null
      );
      const rail = railOpen && globalBoard?.blocks?.length
        ? h('nav', { className: 'dsh-ol-sessions', 'aria-label': i18n.boardGlobalRoot },
            h('button', { type: 'button', title: i18n.close, 'aria-label': i18n.close, onClick: () => setRailOpen(false) },
              h('b', null, '‹'), h('span', null, i18n.boardGlobalRoot)),
            globalBoard.blocks.map((b, index) => {
              const title = b.title + ' · ' + b.keyPoint;
              return h('button', {
                key: b.id, type: 'button', title, 'aria-label': title,
                'aria-current': b.sourceSessionId === sessionId, 'data-bucket': b.bucket,
                onClick: () => {
                  if (drilledSessionId) {
                    drilledReqRef.current += 1;
                    setDrilledSessionId('');
                    setDrilledPayload(null);
                  }
                  setViewMode('global');
                  requestAnimationFrame(() => boardApiRef.current?.focusBlock(b.id));
                }
              }, h('b', null, String(index + 1)),
              h('span', null, b.title, h('small', null, b.keyPoint)));
            }))
        : null;
      return h('div', { className: 'dsh-outline-root dsh-ol-workspace', 'data-force-theme': forceTheme || undefined }, rail, mainPanel);
    }

    const GLOBAL_PANEL_ID = 'outline-sidebar-global';

    function OutlineGlobalPanelIcon(iconProps) {
      const sz = (iconProps && Number(iconProps.size)) || 16;
      return h(
        'svg',
        { width: sz, height: sz, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' },
        h('rect', { x: 2, y: 2, width: 5, height: 5, rx: 1 }),
        h('rect', { x: 9, y: 2, width: 5, height: 5, rx: 1 }),
        h('rect', { x: 2, y: 9, width: 5, height: 5, rx: 1 }),
        h('rect', { x: 9, y: 9, width: 5, height: 5, rx: 1 })
      );
    }

    function SafeOutlineTab(props) {
      const key = (props && props.sessionId) || (props && props.standaloneGlobal ? 'standalone-global' : 'default');
      return h(OutlineErrorBoundary, { key }, h(OutlinePanelInner, props));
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

    const requestedViews = new Map();
    const commandStreamHub = new Map();
    function subscribeCommandStream(sid, onMessage, onHealthChange) {
      if (!sid || typeof EventSource !== 'function') return () => {};
      let entry = commandStreamHub.get(sid);
      const notifyHealth = (nextHealthy) => {
        entry.healthy = nextHealthy;
        for (const fn of entry.healthListeners) {
          try { fn(nextHealthy); } catch {}
        }
      };
      const connect = () => {
        if (commandStreamHub.get(sid) !== entry || (entry.listeners.size === 0 && entry.healthListeners.size === 0)) return;
        const es = new EventSource(apiUrl('/commands?sessionId=' + encodeURIComponent(sid)));
        entry.es = es;
        es.onopen = () => {
          if (commandStreamHub.get(sid) !== entry || entry.es !== es) return;
          entry.attempt = 0;
          notifyHealth(true);
        };
        es.onmessage = (ev) => {
          if (commandStreamHub.get(sid) !== entry || entry.es !== es) return;
          if (!entry.healthy) {
            entry.attempt = 0;
            notifyHealth(true);
          }
          const data = ev && ev.data;
          for (const fn of entry.listeners) {
            try { fn(data); } catch {}
          }
        };
        es.onerror = () => {
          if (commandStreamHub.get(sid) !== entry || entry.es !== es) return;
          notifyHealth(false);
          if (
            es.readyState === 2 &&
            commandStreamHub.get(sid) === entry &&
            entry.es === es &&
            (entry.listeners.size > 0 || entry.healthListeners.size > 0) &&
            !entry.retryTimer
          ) {
            const delay = Math.min(20000, 1000 * Math.pow(2, entry.attempt));
            entry.attempt += 1;
            entry.retryTimer = setTimeout(() => {
              entry.retryTimer = null;
              connect();
            }, delay);
          }
        };
      };
      if (!entry) {
        entry = {
          es: null,
          listeners: new Set(),
          healthListeners: new Set(),
          healthy: false,
          attempt: 0,
          retryTimer: null
        };
        commandStreamHub.set(sid, entry);
      }
      if (typeof onMessage === 'function') entry.listeners.add(onMessage);
      if (typeof onHealthChange === 'function') {
        entry.healthListeners.add(onHealthChange);
        try { onHealthChange(entry.healthy); } catch {}
      }
      if (!entry.es && !entry.retryTimer) {
        connect();
      }
      let subscribed = true;
      return () => {
        if (!subscribed) return;
        subscribed = false;
        if (typeof onMessage === 'function') entry.listeners.delete(onMessage);
        if (typeof onHealthChange === 'function') entry.healthListeners.delete(onHealthChange);
        if (entry.listeners.size === 0 && entry.healthListeners.size === 0) {
          if (entry.retryTimer) {
            clearTimeout(entry.retryTimer);
            entry.retryTimer = null;
          }
          if (entry.es) {
            try { entry.es.close(); } catch {}
            entry.es = null;
          }
          commandStreamHub.delete(sid);
        }
      };
    }

    function OutlineHeaderButton(props) {
      const sid = props && props.sessionId;
      useEffect(() => {
        if (!sid) return undefined;
        return subscribeCommandStream(sid, (data) => {
          if (data !== 'global' && data !== 'global:all' && data !== 'board' && data !== 'tree') return;
          requestedViews.set(sid, data);
          props.onToggle(sid, true);
          window.dispatchEvent(new CustomEvent('outline-wake', { detail: sid }));
        });
      }, [sid, props.onToggle]);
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

      const toggleOutlineTab = (targetOrSessionId, wake = false) => {
        const sr = getSidebarRight();
        if (!sr) return;
        try {
          const expanded = typeof sr.isExpanded === 'function' ? Boolean(sr.isExpanded()) : false;
          const active = typeof sr.active === 'function' ? sr.active() : undefined;
          if (!wake && active && active.kind === 'outline') {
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

      ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register(
        {
          name: 'sidebar.panellist',
          id: GLOBAL_PANEL_ID,
          order: 90,
          label: () => buildCopy(readHostLang(ctx)).viewGlobalTip
        },
        OutlineGlobalPanelIcon
      )));

      ctx.effect(() => ctx.slots.inject('main', () => ctx.slots.register(
        {
          name: 'main',
          key: GLOBAL_PANEL_ID,
          scope: 'root',
          inject: () => ({ sessionId: '', standaloneGlobal: true, getSidebarRight, getHostCtx: () => ctx })
        },
        SafeOutlineTab
      )));
    }

    return {
      name: PLUGIN_ID,
      inject,
      apply,
      SafeOutlineTab,
      COPY_STRINGS,
      DENSITY_HELPERS,
      BOARD_LAYOUT_HELPERS,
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
