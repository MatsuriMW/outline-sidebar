// DeepSeek Harness (dsh) Browser Client Bundle
// Format: CJS factory inside `window.__ModuleLoader__.load({ id, factory })`
// External dependencies restricted strictly to guaranteed DSH platform seeds (`react`).

(function () {
  const PLUGIN_ID = 'dsh-plugin-outline-sidebar';
    const CLIENT_BUILD = '1.6.1';
  const API_BASE = '/api/dsh-outline-sidebar';
  const MAX_SHOWN = 5;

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
        font-family: -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", "Microsoft YaHei", sans-serif;
        font-size: 13px;
        line-height: 1.55;
        font-feature-settings: "tnum" 1;
        overflow: hidden;
        box-sizing: border-box;
      }
      @media (prefers-color-scheme: dark) {
        html:not([data-theme="light"]):not(.light) .dsh-outline-root {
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
      html[data-theme="dark"] .dsh-outline-root,
      html.dark .dsh-outline-root,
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
      .dsh-ol-top { flex-shrink: 0; padding: 12px 15px 10px; border-bottom: 1px solid var(--dsh-ol-border); }
      .dsh-ol-titlebar { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 9px; }
      .dsh-ol-title { font-size: 13px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .dsh-ol-actions { display: flex; align-items: center; gap: 2px; flex-shrink: 0; }
      .dsh-ol-ibtn { background: transparent; border: none; color: var(--dsh-ol-muted); border-radius: 4px; padding: 2px 6px; font-size: 11px; cursor: pointer; }
      .dsh-ol-ibtn:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-sec); }
      .dsh-ol-ibtn.busy { opacity: 0.45; pointer-events: none; }
      .dsh-ol-ibtn.busy .dsh-ol-spin { display: inline-block; animation: dsh-ol-spin 0.9s linear infinite; }
      @keyframes dsh-ol-spin { to { transform: rotate(360deg); } }
      .dsh-ol-resume { background: var(--dsh-ol-elevated); border: 1px solid var(--dsh-ol-border); border-radius: 5px; padding: 7px 10px; margin-bottom: 10px; display: flex; flex-direction: column; gap: 3px; }
      .dsh-ol-rrow { display: grid; grid-template-columns: 44px minmax(0, 1fr); align-items: baseline; gap: 8px; font-size: 11.5px; cursor: pointer; border-radius: 3px; padding: 1px 4px; margin: 0 -4px; }
      .dsh-ol-rrow:hover { background: var(--dsh-ol-hover); }
      .dsh-ol-rtag { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 10px; color: var(--dsh-ol-muted); }
      .dsh-ol-rtag.warn { color: var(--dsh-ol-warn); }
      .dsh-ol-rval { color: var(--dsh-ol-sec); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .dsh-ol-rval.strong { color: var(--dsh-ol-text); font-weight: 500; }
      .dsh-ol-controls { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .dsh-ol-lenses { display: flex; align-items: center; gap: 2px; flex-shrink: 0; }
      .dsh-ol-lbtn { border: none; background: transparent; color: var(--dsh-ol-muted); font-size: 11.5px; height: 25px; padding: 0 8px; border-radius: 4px; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; }
      .dsh-ol-lbtn.active { background: var(--dsh-ol-elevated); color: var(--dsh-ol-text); font-weight: 500; }
      .dsh-ol-lcnt { font-size: 10px; color: var(--dsh-ol-muted); font-family: ui-monospace, Menlo, monospace; }
      .dsh-ol-search { flex: 1; max-width: 146px; height: 25px; background: transparent; border: 1px solid var(--dsh-ol-border); color: var(--dsh-ol-text); border-radius: 4px; padding: 0 8px; font-size: 11.5px; outline: none; }
      .dsh-ol-search:focus { background: var(--dsh-ol-elevated); border-color: var(--dsh-ol-border-strong); }
      .dsh-ol-scroll { flex: 1; overflow-y: auto; padding: 8px 15px 20px; }
      .dsh-ol-empty { text-align: center; padding: 40px 14px; color: var(--dsh-ol-muted); font-size: 12px; }
      .dsh-ol-nwrap { margin-bottom: 2px; }
      .dsh-ol-nwrap.root { padding-top: 9px; margin-top: 9px; border-top: 1px solid var(--dsh-ol-border); }
      .dsh-ol-nwrap.root:first-child { padding-top: 2px; margin-top: 0; border-top: none; }
      .dsh-ol-kids { margin-left: 8px; padding-left: 12px; border-left: 1px solid var(--dsh-ol-tree); margin-top: 3px; }
      .dsh-ol-ncard { border-radius: 4px; padding: 4px 6px; margin: 0 -6px; transition: background 0.12s ease, opacity 0.14s ease; }
      .dsh-ol-ncard:hover { background: var(--dsh-ol-hover); }
      .dsh-ol-ncard.hi { background: var(--dsh-ol-active); }
      .dsh-ol-ncard.dim { opacity: 0.38; }
      .dsh-ol-ncard.dim:hover { opacity: 0.9; }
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
      .dsh-ol-tnum { margin-top: 2px; font-family: ui-monospace, Menlo, monospace; font-size: 10.5px; color: var(--dsh-ol-muted); flex-shrink: 0; min-width: 18px; }
      .dsh-ol-ntitle { font-size: 12.5px; font-weight: 450; color: var(--dsh-ol-text); flex: 1; min-width: 0; cursor: pointer; line-height: 1.45; word-break: break-word; }
      .dsh-ol-ntitle.root { font-weight: 600; font-size: 13px; }
      .dsh-ol-ntitle.cancelled { text-decoration: line-through; opacity: 0.6; }
      .dsh-ol-badges { display: inline-flex; align-items: center; gap: 5px; flex-shrink: 0; margin-top: 2px; }
      .dsh-ol-fbtn { border: none; background: transparent; color: var(--dsh-ol-muted); font-family: ui-monospace, Menlo, monospace; font-size: 10px; line-height: 1.4; cursor: pointer; padding: 0; max-width: 100%; display: inline-flex; align-items: center; gap: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dsh-ol-fbtn svg { flex-shrink: 0; opacity: 0.8; }
      .dsh-ol-fbtn span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dsh-ol-fbtn:hover { color: var(--dsh-ol-sec); text-decoration: underline; }
      .dsh-ol-mark { font-family: ui-monospace, Menlo, monospace; font-size: 10px; line-height: 1.3; white-space: nowrap; }
      .dsh-ol-mark.ok { color: var(--dsh-ol-ok); }
      .dsh-ol-mark.sub { color: var(--dsh-ol-muted); border: 1px solid var(--dsh-ol-border); padding: 0 4px; border-radius: 3px; }
      .dsh-ol-mark.stale { color: var(--dsh-ol-warn); background: var(--dsh-ol-warn-soft); border: 1px solid var(--dsh-ol-warn-border); padding: 0 5px; border-radius: 3px; }
      .dsh-ol-mark.folded { color: var(--dsh-ol-muted); background: var(--dsh-ol-elevated); border: 1px solid var(--dsh-ol-border); padding: 0 4px; border-radius: 3px; line-height: 1.5; font-size: 9.5px; cursor: pointer; }
      .dsh-ol-mark.folded:hover { border-color: var(--dsh-ol-border-strong); color: var(--dsh-ol-text); }
      .dsh-ol-morebtn { background: transparent; border: none; color: var(--dsh-ol-faint); font-size: 14px; line-height: 1; padding: 0 7px; border-radius: 3px; cursor: pointer; }
      .dsh-ol-morebtn:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-sec); }
      .dsh-ol-ncard.pinned { box-shadow: inset 2px 0 0 var(--dsh-ol-warn); }

      .dsh-ol-actionbar { margin: 6px 0 2px 24px; display: flex; flex-wrap: wrap; align-items: center; gap: 4px; padding: 6px 8px; background: var(--dsh-ol-elevated); border: 1px solid var(--dsh-ol-border-strong); border-radius: 6px; }
      .dsh-ol-statuspicker { margin: 6px 0 2px 24px; padding: 6px 7px; background: var(--dsh-ol-elevated); border: 1px solid var(--dsh-ol-border-strong); border-radius: 6px; display: flex; flex-direction: column; gap: 5px; }
      .dsh-ol-sthead { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
      .dsh-ol-sttitle { font-size: 10.5px; color: var(--dsh-ol-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dsh-ol-strow { display: flex; flex-wrap: wrap; gap: 3px; }
      .dsh-ol-stchip { height: 22px; padding: 0 6px; border-radius: 4px; border: 1px solid var(--dsh-ol-border); background: var(--dsh-ol-bg); color: var(--dsh-ol-sec); font-family: inherit; font-size: 10px; display: inline-flex; align-items: center; gap: 4px; cursor: pointer; }
      .dsh-ol-stchip:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); border-color: var(--dsh-ol-border-strong); }
      .dsh-ol-stchip.on { border-color: var(--dsh-ol-warn); color: var(--dsh-ol-text); background: var(--dsh-ol-active); font-weight: 500; }
      .dsh-ol-ab-title { flex: 1; min-width: 90px; font-size: 10.5px; color: var(--dsh-ol-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dsh-ol-chip { font-size: 10px; line-height: 1; padding: 4px 7px; border-radius: 4px; border: 1px solid var(--dsh-ol-border-strong); background: var(--dsh-ol-elevated); color: var(--dsh-ol-sec); cursor: pointer; }
      .dsh-ol-chip:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-text); }
      .dsh-ol-chip.on { border-color: var(--dsh-ol-warn); color: var(--dsh-ol-warn); background: var(--dsh-ol-active); }
      .dsh-ol-details { margin-left: 24px; margin-top: 3px; display: flex; flex-direction: column; gap: 4px; }
      .dsh-ol-sblock { display: flex; align-items: baseline; justify-content: space-between; gap: 6px; font-size: 11.5px; line-height: 1.5; }
      .dsh-ol-sfiles { display: flex; align-items: center; line-height: 1.35; }
      .dsh-ol-sq { color: var(--dsh-ol-muted); }
      .dsh-ol-sconc { color: var(--dsh-ol-conc); border-left: 1.5px solid var(--dsh-ol-rule); padding-left: 8px; }
      .dsh-ol-sconc.stale { color: var(--dsh-ol-warn); border-left-color: var(--dsh-ol-warn); }
      .dsh-ol-sopen { color: var(--dsh-ol-sec); display: flex; align-items: baseline; gap: 6px; }
      .dsh-ol-evbox { margin: 2px 0; padding: 4px 8px; border-left: 1px solid var(--dsh-ol-border-strong); font-family: ui-monospace, Menlo, monospace; font-size: 10px; color: var(--dsh-ol-muted); display: flex; flex-direction: column; gap: 2px; }
      .dsh-ol-evbox .stale { color: var(--dsh-ol-warn); }
      .dsh-ol-more { margin: 2px 0 4px 18px; border: none; background: transparent; color: var(--dsh-ol-muted); font-family: ui-monospace, Menlo, monospace; font-size: 10.5px; padding: 2px 4px; border-radius: 3px; cursor: pointer; }
      .dsh-ol-more:hover { background: var(--dsh-ol-hover); color: var(--dsh-ol-sec); }
      .dsh-ol-ruler { flex-shrink: 0; border-top: 1px solid var(--dsh-ol-border); padding: 14px 15px 16px; display: flex; align-items: center; gap: 14px; }
      .dsh-ol-ruler__side { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; flex-shrink: 0; }
      .dsh-ol-ruler__name { font-size: 12px; letter-spacing: 0.06em; color: var(--dsh-ol-muted); white-space: nowrap; }
      .dsh-ol-spark { display: flex; align-items: flex-end; gap: 8px; flex: 1; min-width: 0; min-height: 64px; overflow-x: auto; padding: 3px 0; }
      .dsh-ol-scell { width: 20px; height: 44px; border-radius: 5px; background: var(--dsh-ol-border-strong); opacity: 0.45; cursor: pointer; flex-shrink: 0; }
      .dsh-ol-scell:hover { opacity: 0.9; }
      .dsh-ol-scell.conc { background: var(--dsh-ol-sec); opacity: 0.72; }
      .dsh-ol-scell.open { background: var(--dsh-ol-warn); opacity: 0.75; }
      .dsh-ol-scell.stale { background: var(--dsh-ol-warn); opacity: 1; height: 52px; }
      .dsh-ol-scell.pin { background: var(--dsh-ol-warn); opacity: 1; height: 54px; }
      .dsh-ol-scell.active { background: var(--dsh-ol-text); opacity: 1; height: 56px; }
      .dsh-ol-rmeta { font-size: 11px; color: var(--dsh-ol-muted); font-family: ui-monospace, Menlo, monospace; white-space: nowrap; }
      .dsh-ol-toast { position: absolute; bottom: 34px; left: 50%; transform: translateX(-50%); background: var(--dsh-ol-elevated); border: 1px solid var(--dsh-ol-border-strong); color: var(--dsh-ol-text); padding: 4px 11px; border-radius: 5px; font-size: 11px; z-index: 30; pointer-events: none; }
      @keyframes dsh-ol-chat-flash {
        0% { box-shadow: 0 0 0 2px rgba(154, 99, 40, 0.58); border-radius: 6px; }
        100% { box-shadow: 0 0 0 2px rgba(154, 99, 40, 0); border-radius: 6px; }
      }
      .dsh-ol-chat-flash { animation: dsh-ol-chat-flash 1.6s ease-out; }
    `;

    function ensureStylesMounted() {
      if (typeof document === 'undefined') return;
      if (document.getElementById('dsh-outline-sidebar-styles')) return;
      const style = document.createElement('style');
      style.id = 'dsh-outline-sidebar-styles';
      style.textContent = STYLE_CSS;
      document.head.appendChild(style);
    }

    const COPY = {
      zh: {
        defaultTitle: '会话认知目录',
        fold: '收起',
        unfold: '展开',
        all: '全览',
        conc: '结论',
        open: '待定',
        search: '筛选目录…',
        topic: '话题',
        decided: '定论',
        pending: '待决',
        staleTag: '复验',
        sub: '分支',
        stale: '待复验',
        quote: '引用',
        concKind: '结论',
        openKind: '待定',
        prefix: '目录',
        quotedMsg: '已预填至输入框并复制锚点',
        copiedMd: '已复制 Markdown',
        refresh: '刷新',
        pin: '固定',
        unpin: '取消固定',
        importance: '重要度',
        impNone: '无',
        imp1: '1 · 低',
        imp2: '2 · 中',
        imp3: '3 · 高',
        rulerName: '注意力刻度尺',
        moreMenu: '更多（固定 / 重要度 / 引用 / 折叠）',
        loaded: (n) => `已读取概览 · ${n} 轮`,
        detail2: '已展开结论',
        detail3: '已展开全部细节',
        reloaded: (n) => `已重新读取 · ${n} 轮`,
        empty: '点「刷新」读取当前会话的目录：先给一个大概，再点细化细节。',
        noMatch: '无匹配目录项',
        more: (n) => `··· 展开更早 ${n} 轮同话题记录`,
        less: '− 收起早期记录',
        footer: (t, r) => `${t} 话题 / ${r} 轮`,
        backfilled: (n) => `已快速回填 ${n} 轮`,
        refined: (n) => `已精细化 ${n} 轮`,
        titleRowTip: '单击折叠/展开 · 双击跳转到对话原文',
        statusTip: (label) => `${label} · 点击切换状态 · ⇧点击快捷流转`,
        statusAuto: '自动',
        statusPickerTitle: '切换任务状态',
        foldedCountTip: (n) => `已折叠 ${n} 项，点击展开`,
        jumpedChat: '已跳转到对话原文位置',
        jumpFallbackCopied: '当前对话区未找到原文，已复制定位片段（可用 ⌘F 查找）',
        noOriginalText: '该条目暂无原文片段',
        failed: '操作失败，请重试'
      },
      en: {
        defaultTitle: 'Session Outline',
        fold: 'Collapse',
        unfold: 'Expand',
        all: 'All',
        conc: 'Decisions',
        open: 'Open',
        search: 'Filter…',
        topic: 'TOPIC',
        decided: 'DECIDED',
        pending: 'OPEN',
        staleTag: 'STALE',
        sub: 'subagent',
        stale: 'stale',
        quote: 'Quote',
        concKind: 'Decision',
        openKind: 'Open',
        prefix: 'Outline',
        quotedMsg: 'Prefilled composer & copied anchor',
        copiedMd: 'Copied Markdown',
        refresh: 'Refresh',
        pin: 'Pin',
        unpin: 'Unpin',
        importance: 'Importance',
        impNone: 'None',
        imp1: '1 · Low',
        imp2: '2 · Medium',
        imp3: '3 · High',
        rulerName: '注意力刻度尺',
        moreMenu: 'More: pin / importance / quote / fold',
        loaded: (n) => `Overview loaded · ${n} turns`,
        detail2: 'Conclusions shown',
        detail3: 'All details shown',
        reloaded: (n) => `Reloaded · ${n} turns`,
        empty: 'Click Refresh to load this session outline — a rough view first, details on further clicks.',
        noMatch: 'No matching entries',
        more: (n) => `··· Show ${n} earlier sibling turns`,
        less: '− Hide earlier turns',
        footer: (t, r) => `${t} topics / ${r} turns`,
        backfilled: (n) => `Quick-backfilled ${n} turns`,
        refined: (n) => `Refined ${n} turns`,
        titleRowTip: 'Click: fold/unfold · Double-click: jump to original message',
        statusTip: (label) => `${label} · Click to set status · Shift+Click to cycle`,
        statusAuto: 'Auto',
        statusPickerTitle: 'Set status',
        foldedCountTip: (n) => `${n} collapsed — click to expand`,
        jumpedChat: 'Jumped to original message',
        jumpFallbackCopied: 'Message not in current view; copied snippet for Find',
        noOriginalText: 'No original text snippet available',
        failed: 'Action failed, retry'
      }
    };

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
    function getStatusMeta(st) {
      return STATUS_META[st] || STATUS_META.TODO;
    }
    function isOpenStatus(st) {
      return getStatusMeta(st).group !== 'completed';
    }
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

    function stickyNode(node) {
      return Boolean(node && (node.pinned || (node.importance || 0) > 0));
    }

    function pad2(n) {
      return String(n || 0).padStart(2, '0');
    }

    function shortFile(files, cmdLen) {
      if ((!files || !files.length) && !cmdLen) return '';
      if (files && files.length) {
        const base = String(files[0]).split('/').pop();
        return files.length > 1 ? `${base} +${files.length - 1}` : base;
      }
      return `${cmdLen} cmd`;
    }

    /**
     * Prefills DSH's chat composer textarea without auto-sending (respecting one-way non-intrusive quoting),
     * and copies to clipboard as a universal fallback.
     */
    function prefillDshComposer(anchorText) {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(anchorText).catch(() => {});
      }
      if (typeof document === 'undefined') return;
      const candidates = Array.from(document.querySelectorAll('textarea'));
      const composer = candidates.find((el) => !el.disabled && !el.readOnly && el.offsetParent !== null);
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
      }
    }

    const TITLE_CLICK_DELAY_MS = 250;
    const CHAT_EXCLUDED_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION']);

    function copyTextFallback(text) {
      if (!text) return;
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).catch(() => {});
        }
      } catch (_) {}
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
      } catch (_) {}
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
      if (node.title && !/^Turn #\d+$/i.test(String(node.title).trim())) {
        push(node.title, 48);
      }
      const firstReplyLine = String(node.replyPreview || '')
        .split(/\r?\n+/)
        .map((l) => l.trim())
        .find((l) => l.length >= 2);
      if (firstReplyLine) push(firstReplyLine, 48);
      if (node.conclusion) push(node.conclusion, 40);
      return out;
    }

    function scrollDshChatToNode(target, rootEl) {
      if (typeof document === 'undefined' || !document.body || !target) {
        return { found: false, snippet: '' };
      }
      const needles = extractChatNeedles(target);
      const primarySnippet = (needles[0] && needles[0].raw) || '';
      if (!needles.length) return { found: false, snippet: '' };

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
          const inMain = Boolean(el.closest && el.closest('main'));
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
      const fallbackSel = 'p, li, pre, blockquote, h1, h2, h3, h4, article, [data-message-id], [data-role], div';

      for (const needle of needles) {
        let matchedEl = null;

        if (typeof document.createTreeWalker === 'function' && typeof NodeFilter !== 'undefined') {
          const fastCandidates = new Set();
          const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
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
          if (fastCandidates.size > 0) {
            matchedEl = pickBestMatch(fastCandidates);
          }
        }

        if (!matchedEl && typeof document.querySelectorAll === 'function') {
          const fallbackCandidates = [];
          const els = document.querySelectorAll(fallbackSel);
          for (let i = 0; i < els.length; i += 1) {
            const el = els[i];
            if (el === document.body || isExcluded(el) || !isVisible(el)) continue;
            const rawText = el.textContent || '';
            if (rawText.length > 12000) continue;
            if (normalizeSearchText(rawText).includes(needle.norm)) {
              fallbackCandidates.push(el);
            }
          }
          if (fallbackCandidates.length > 0) {
            matchedEl = pickBestMatch(fallbackCandidates);
          }
        }

        if (matchedEl) {
          if (typeof matchedEl.scrollIntoView === 'function') {
            matchedEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          if (matchedEl.classList) {
            matchedEl.classList.remove('dsh-ol-chat-flash');
            void matchedEl.offsetWidth;
            matchedEl.classList.add('dsh-ol-chat-flash');
            if (matchedEl.__dshOlFlashTimer) clearTimeout(matchedEl.__dshOlFlashTimer);
            matchedEl.__dshOlFlashTimer = setTimeout(() => {
              matchedEl.classList.remove('dsh-ol-chat-flash');
              matchedEl.__dshOlFlashTimer = null;
            }, 1600);
          }
          return { found: true, snippet: needle.raw };
        }
      }

      return { found: false, snippet: primarySnippet };
    }

    // ErrorBoundary prevents any unexpected state error from crashing DSH's slot tree (see DSH slot invariant)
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
                className: 'dsh-ol-ibtn',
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
    const CACHE_TTL = 5 * 60 * 1000;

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
        window.localStorage.setItem(CACHE_PREFIX + sessionId, JSON.stringify({ at: Date.now(), payload }));
      } catch {
        // 缓存不可用时静默降级为实时读取
      }
    }

    function OutlinePanelInner(props) {
      useEffect(() => {
        ensureStylesMounted();
      }, []);

      const initialLang =
        typeof navigator !== 'undefined' && /^zh/i.test(navigator.language || '') ? 'zh' : 'en';

      const [lang, setLang] = useState(initialLang);
      const cachedHit = props.sessionId ? readOutlineCache(props.sessionId) : null;
      const [payload, setPayload] = useState(cachedHit ? cachedHit.payload : { title: '', nodes: [], resumeBanner: null, markdown: '' });
      const [lens, setLens] = useState('all');
      const [query, setQuery] = useState('');
      const [collapsed, setCollapsed] = useState({});
      const [expandedMore, setExpandedMore] = useState({});
      const [expandedEv, setExpandedEv] = useState({});
      const [highlightedId, setHighlightedId] = useState(null);
      const [foldAll, setFoldAll] = useState(false);
      const [toast, setToast] = useState('');
      const [menu, setMenu] = useState(null);
      const [statusPicker, setStatusPicker] = useState(null);
      const [nodeDetail, setNodeDetail] = useState({});
      const rootRef = useRef(null);
      const clickTimerRef = useRef({ timer: null, id: null });

      const clearPendingClick = useCallback(() => {
        if (clickTimerRef.current.timer) {
          clearTimeout(clickTimerRef.current.timer);
          clickTimerRef.current.timer = null;
        }
        clickTimerRef.current.id = null;
      }, []);

      useEffect(() => () => clearPendingClick(), [clearPendingClick]);

      const i18n = COPY[lang] || COPY.zh;
      const { sessionId } = props;

      // 把当前可见的聊天会话报给 host：工具的 toolCtx 会话在恢复后会分叉，落库时以这里为准。
      useEffect(() => {
        if (!sessionId) return;
        void fetch(`${API_BASE}/action`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'seen', sessionId })
        }).catch(() => {});
      }, [sessionId]);

      // 打开会话先用本地缓存直接出树；只有缓存超过 5 分钟才静默补一次。
      useEffect(() => {
        if (!sessionId || !cachedHit) return undefined;
        if (Date.now() - cachedHit.at <= CACHE_TTL) return undefined;
        let alive = true;
        void (async () => {
          try {
            const qs = new URLSearchParams({ lens, sessionId });
            const res = await fetch(`${API_BASE}/outline?${qs}`, { cache: 'no-store' });
            if (!res.ok || !alive) return;
            const { value } = await res.json();
            if (alive && value?.sessionId === sessionId && Array.isArray(value.nodes)) {
              setPayload(value);
              writeOutlineCache(sessionId, value);
            }
          } catch {}
        })();
        return () => { alive = false; };
      }, [sessionId, lens]);

      const showNotice = useCallback((msg) => {
        setToast(msg);
        setTimeout(() => setToast(''), 1800);
      }, []);

      const [busy, setBusy] = useState(false);
      const [detail, setDetail] = useState(cachedHit ? 1 : 0);

      const load = useCallback(async (nextDetail) => {
        if (!sessionId) return;
        setBusy(true);
        try {
          const qs = new URLSearchParams({ lens, sessionId });
          const res = await fetch(`${API_BASE}/outline?${qs}`, { cache: 'no-store' });
          if (!res.ok) return;
          const { value } = await res.json();
          if (value?.sessionId === sessionId && Array.isArray(value.nodes)) {
            setPayload(value);
            writeOutlineCache(sessionId, value);
            setDetail(nextDetail);
            setNodeDetail({});
            showNotice(nextDetail >= 3 ? i18n.reloaded(value.nodes.length) : i18n.loaded(value.nodes.length));
          }
        } catch {
          // 网络抖动时保留旧目录，用户可再点一次
        } finally {
          setBusy(false);
        }
      }, [sessionId, lens, i18n, showNotice]);

      // 生成动作：B 回填（无 LLM）/ C 精细化（LLM）。返回 payload 直接替换并落缓存。
      const runAction = useCallback(async (action, doneNotice) => {
        if (!sessionId) return;
        setBusy(true);
        try {
          const res = await fetch(`${API_BASE}/action`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action, sessionId })
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            showNotice(data.error || i18n.failed);
            return;
          }
          if (data.value?.sessionId === sessionId && Array.isArray(data.value.nodes)) {
            setPayload(data.value);
            writeOutlineCache(sessionId, data.value);
            setDetail(1);
            setNodeDetail({});
            showNotice(doneNotice(data.value.nodes.length));
          }
        } catch {
          showNotice(i18n.failed);
        } finally {
          setBusy(false);
        }
      }, [sessionId, i18n, showNotice]);

      // 刷新流程：空 → B 快速回填；未精细化 → C 用 LLM 生成 3 层；已精细化 → 逐级细化 / 重读。
      const manualRefresh = useCallback(() => {
        if (!sessionId || busy) return;
        if ((payload.nodes || []).length === 0) return void runAction('backfill', i18n.backfilled);
        if (!payload.refined) return void runAction('refine', i18n.refined);
        if (detail === 0) return void load(1);
        if (detail === 1) { setNodeDetail({}); setDetail(2); showNotice(i18n.detail2); return; }
        if (detail === 2) { setNodeDetail({}); setDetail(3); showNotice(i18n.detail3); return; }
        return void load(3);
      }, [sessionId, busy, payload, detail, load, runAction, i18n, showNotice]);

      // 侧栏标记：pin 与三档重要度都写回 host，刷新后仍在。
      const markNode = useCallback(async (id, patch) => {
        if (!sessionId) return;
        try {
          const res = await fetch(`${API_BASE}/action`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'mark', sessionId, id, ...patch })
          });
          if (!res.ok) return;
          const { value } = await res.json();
          if (value?.sessionId === sessionId && Array.isArray(value.nodes)) {
            setPayload(value);
            writeOutlineCache(sessionId, value);
          }
        } catch {}
      }, [sessionId]);

      // 目录由手动刷新读取：第一次读概览，之后逐次细化，不再后台轮询。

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
            ]
              .join(' ')
              .toLowerCase();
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
        (node) => {
          if (matchesNode(node)) return true;
          return (childrenMap.get(node.id) || []).some(subtreeHasMatch);
        },
        [matchesNode, childrenMap]
      );

      const jumpTo = useCallback(
        (id) => {
          if (!id) return;
          const byId = new Map(nodes.map((n) => [n.id, n]));
          let cur = byId.get(id);
          const nextCol = { ...collapsed };
          const nextMore = { ...expandedMore };
          while (cur && cur.parentId) {
            delete nextCol[cur.parentId];
            nextMore[cur.parentId] = true;
            cur = byId.get(cur.parentId);
          }
          setCollapsed(nextCol);
          setExpandedMore(nextMore);
          setHighlightedId(id);
          if (typeof document !== 'undefined') {
            setTimeout(() => {
              const el = document.querySelector(`[data-dsh-ol-node="${id}"]`);
              if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }, 20);
          }
        },
        [nodes, collapsed, expandedMore]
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

      const toggleNodeFold = useCallback(
        (node) => {
          if (!node) return;
          const kids = (childrenMap.get(node.id) || []).filter(subtreeHasMatch);
          if (kids.length > 0) {
            const willExpand = Boolean(collapsed[node.id]);
            setCollapsed((p) => ({ ...p, [node.id]: !willExpand }));
            if (!node.isTopicGroup) {
              setNodeDetail((p) => ({ ...p, [node.id]: willExpand ? 'open' : 'closed' }));
            }
          } else {
            const ov = nodeDetail[node.id];
            const showDetail = ov === 'open' ? true : ov === 'closed' ? false : detail >= 2;
            const showFull = ov === 'open' ? true : ov === 'closed' ? false : detail >= 3;
            const heading = lens === 'conclusions' && node.question ? node.question : node.title;
            const hasQ = Boolean(node.question && heading !== node.question && lens !== 'open');
            const hasC = Boolean(node.conclusion && lens !== 'open');
            const hasO = Boolean(Array.isArray(node.openItems) && node.openItems.length > 0 && lens !== 'conclusions');
            const hasEv = Boolean((node.touchedFiles && node.touchedFiles.length) || (node.commands && node.commands.length));
            const hasFileRow = Boolean(shortFile(node.touchedFiles, (node.commands && node.commands.length) || 0) && lens !== 'conclusions');
            const isLeafOpen =
              (showDetail && (hasQ || hasC || hasFileRow)) ||
              (showFull && (hasO || (Boolean(expandedEv[node.id]) && hasEv)));
            if (isLeafOpen) {
              setNodeDetail((p) => ({ ...p, [node.id]: 'closed' }));
              setExpandedEv((p) => ({ ...p, [node.id]: false }));
            } else {
              setNodeDetail((p) => ({ ...p, [node.id]: 'open' }));
              if (!hasQ && !hasC && !hasO && hasEv) {
                setExpandedEv((p) => ({ ...p, [node.id]: true }));
              }
            }
          }
          setHighlightedId(node.id);
        },
        [childrenMap, subtreeHasMatch, collapsed, nodeDetail, detail, lens, expandedEv]
      );

      const handleDoubleClickNode = useCallback(
        (node) => {
          if (!node) return;
          const target = resolveSourceNode(node);
          setHighlightedId(target.id);
          const res = scrollDshChatToNode(target, rootRef.current);
          if (res.found) {
            showNotice(i18n.jumpedChat);
          } else if (res.snippet) {
            copyTextFallback(res.snippet);
            jumpTo(target.id);
            showNotice(i18n.jumpFallbackCopied);
          } else {
            jumpTo(target.id);
            showNotice(i18n.noOriginalText);
          }
        },
        [resolveSourceNode, showNotice, i18n, jumpTo]
      );

      const handleQuote = useCallback(
        (node, kindLabel, detailText) => {
          const byId = new Map(nodes.map((n) => [n.id, n]));
          const trail = [];
          let cur = node;
          const guard = new Set();
          while (cur && !guard.has(cur.id)) {
            guard.add(cur.id);
            trail.unshift(`#${pad2(cur.turn)} ${cur.title}`);
            cur = cur.parentId ? byId.get(cur.parentId) : null;
          }
          const anchor = detailText
            ? `[${i18n.prefix} ${trail.join(' / ')} — ${kindLabel}: ${detailText}]`
            : `[${i18n.prefix} ${trail.join(' / ')}]`;
          prefillDshComposer(anchor);
          showNotice(i18n.quotedMsg);
        },
        [nodes, i18n, showNotice]
      );

      function renderNode(node, depth) {
        const ov = nodeDetail[node.id];
        const showDetail = ov === 'open' ? true : ov === 'closed' ? false : detail >= 2;
        const showFull = ov === 'open' ? true : ov === 'closed' ? false : detail >= 3;
        const kids = (childrenMap.get(node.id) || []).filter(subtreeHasMatch);
        const hasKids = kids.length > 0;
        const isCol = Boolean(collapsed[node.id]);
        const direct = matchesNode(node);
        const dimCls = !direct && (lens !== 'all' || query.trim()) ? ' dim' : '';
        const hiCls = highlightedId === node.id ? ' hi' : '';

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
          badgeEls.push(
            h(
              'button',
              {
                key: 'fc',
                className: 'dsh-ol-mark folded',
                title: i18n.foldedCountTip(hiddenKidsCount),
                onClick: (e) => {
                  e.stopPropagation();
                  clearPendingClick();
                  setCollapsed((p) => ({ ...p, [node.id]: false }));
                },
                onDoubleClick: (e) => {
                  e.stopPropagation();
                  clearPendingClick();
                }
              },
              `+${hiddenKidsCount}`
            )
          );
        }
        if (showDetail) {
          if (node.kind === 'subagent') {
            badgeEls.push(h('span', { key: 'sub', className: 'dsh-ol-mark sub' }, i18n.sub));
          }
          if (node.isStale) {
            badgeEls.push(h('span', { key: 'st', className: 'dsh-ol-mark stale' }, i18n.stale));
          } else if (node.verifiedByCommand) {
            badgeEls.push(h('span', { key: 'ok', className: 'dsh-ol-mark ok' }, '✓'));
          }
        }

        const detailEls = [];
        if (showDetail && fHint && lens !== 'conclusions') {
          detailEls.push(
            h(
              'div',
              { key: 'files', className: 'dsh-ol-sblock dsh-ol-sfiles' },
              h(
                'button',
                {
                  className: 'dsh-ol-fbtn',
                  title: fHint,
                  onClick: (e) => {
                    e.stopPropagation();
                    clearPendingClick();
                    setExpandedEv((p) => ({ ...p, [node.id]: !p[node.id] }));
                  },
                  onDoubleClick: (e) => {
                    e.stopPropagation();
                    clearPendingClick();
                  }
                },
                h(
                  'svg',
                  { width: 10, height: 10, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true' },
                  h('path', { d: 'M9.5 2.2H4.2a1 1 0 0 0-1 1v9.6a1 1 0 0 0 1 1h7.6a1 1 0 0 0 1-1V5.5L9.5 2.2z', stroke: 'currentColor', strokeWidth: 1.35, strokeLinejoin: 'round' }),
                  h('path', { d: 'M9.5 2.2V5.5h3.3', stroke: 'currentColor', strokeWidth: 1.35, strokeLinejoin: 'round' })
                ),
                h('span', null, fHint)
              )
            )
          );
          if (expandedEv[node.id] && ((node.touchedFiles && node.touchedFiles.length) || (node.commands && node.commands.length))) {
            const evRows = [];
            (node.touchedFiles || []).forEach((f) => {
              const isSt = (node.staleFiles || []).includes(f);
              evRows.push(h('div', { key: `f-${f}`, className: isSt ? 'stale' : '' }, `${isSt ? '! ' : ''}${f}`));
            });
            (node.commands || []).forEach((c, idx) => {
              evRows.push(h('div', { key: `c-${idx}` }, `${c.isOk ? '✓' : '×'} $ ${c.command}`));
            });
            detailEls.push(h('div', { key: 'ev', className: 'dsh-ol-evbox' }, evRows));
          }
        }
        if (showDetail && node.question && heading !== node.question && lens !== 'open') {
          detailEls.push(h('div', { key: 'q', className: 'dsh-ol-sblock dsh-ol-sq' }, h('span', null, node.question)));
        }
        if (showDetail && node.conclusion && lens !== 'open') {
          detailEls.push(
            h(
              'div',
              { key: 'c', className: `dsh-ol-sblock dsh-ol-sconc${node.isStale ? ' stale' : ''}` },
              h('span', null, node.conclusion)
            )
          );
        }
        if (showFull && Array.isArray(node.openItems) && node.openItems.length > 0 && lens !== 'conclusions') {
          node.openItems.forEach((item, idx) => {
            detailEls.push(
              h(
                'div',
                { key: `o-${idx}`, className: 'dsh-ol-sblock' },
                h('span', { className: 'dsh-ol-sopen' }, h('span', { style: { color: 'var(--dsh-ol-warn)' } }, '○'), h('span', null, item))
              )
            );
          });
        }

        let kidsBlock = null;
        if (hasKids) {
          const stickyKids = kids.filter(stickyNode);
          const restKids = kids.filter((k) => !stickyNode(k));
          if (isCol) {
            // 折叠只收起普通子块；pin/重要度子块始终露出。
            kidsBlock = stickyKids.length
              ? h('div', { className: 'dsh-ol-kids pinned-only' }, stickyKids.map((k) => renderNode(k, depth + 1)))
              : null;
          } else {
            const showAll = showFull && (Boolean(expandedMore[node.id]) || kids.length <= MAX_SHOWN);
            // 收起时保留时间顺序（sticky 只是「仍然露出」，不提到最前），
            // 这样点「更多」展开更早条目时，已显示条目不会被重排、新条目落回原位。
            const recentRestIds = new Set(restKids.slice(-MAX_SHOWN).map((k) => k.id));
            const visibleKids = showAll ? kids : kids.filter((k) => stickyNode(k) || recentRestIds.has(k.id));
            const hiddenCnt = showFull && !showAll ? kids.length - visibleKids.length : 0;
            kidsBlock = h(
              'div',
              { className: 'dsh-ol-kids' },
              showFull && hiddenCnt > 0
                ? h(
                    'button',
                    {
                      className: 'dsh-ol-more',
                      onClick: () => setExpandedMore((p) => ({ ...p, [node.id]: true }))
                    },
                    i18n.more(hiddenCnt)
                  )
                : showFull && kids.length > MAX_SHOWN && visibleKids.length === kids.length
                  ? h(
                      'button',
                      {
                        className: 'dsh-ol-more',
                        onClick: () => setExpandedMore((p) => ({ ...p, [node.id]: false }))
                      },
                      i18n.less
                    )
                  : null,
              visibleKids.map((k) => renderNode(k, depth + 1))
            );
          }
        }

        return h(
          'div',
          {
            key: node.id,
            'data-dsh-ol-node': node.id,
            className: `dsh-ol-nwrap${depth === 0 ? ' root' : ''}`
          },
          h(
            'div',
            {
              className: `dsh-ol-ncard${dimCls}${hiCls}${stickyNode(node) ? ' pinned' : ''}`,
              onContextMenu: (e) => {
                e.preventDefault();
                e.stopPropagation();
                setMenu({ id: node.id });
              }
            },
            h(
              'div',
              {
                className: 'dsh-ol-nhead',
                title: i18n.titleRowTip,
                onClick: (e) => {
                  if (e.detail >= 2) {
                    clearPendingClick();
                    return;
                  }
                  if (e.detail === 0) {
                    clearPendingClick();
                    toggleNodeFold(node);
                    return;
                  }
                  const prevId = clickTimerRef.current.id;
                  clearPendingClick();
                  if (prevId && prevId !== node.id) {
                    const prevNode = nodes.find((n) => n.id === prevId);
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
              h(
                'button',
                {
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
                  onDoubleClick: (e) => {
                    e.stopPropagation();
                    clearPendingClick();
                  }
                },
                renderStatusSvgEl(nodeStatus, isFire, 14)
              ),
              h('span', { className: 'dsh-ol-tnum' }, pad2(node.turn)),
              h(
                'span',
                { className: `dsh-ol-ntitle${depth === 0 ? ' root' : ''}${nodeStatus === 'CANCELLED' ? ' cancelled' : ''}` },
                heading
              ),
              h('span', { className: 'dsh-ol-badges' }, badgeEls),
              stickyNode(node)
                ? h('span', { className: 'dsh-ol-mark pin', title: node.importance ? `${i18n.importance} ${node.importance}` : i18n.pin }, node.importance ? '★'.repeat(node.importance) : '◉')
                : null,
              h(
                'button',
                {
                  className: 'dsh-ol-morebtn',
                  title: i18n.moreMenu,
                  onClick: (e) => {
                    e.stopPropagation();
                    clearPendingClick();
                    setStatusPicker(null);
                    setMenu((m) => (m && m.id === node.id ? null : { id: node.id }));
                  },
                  onDoubleClick: (e) => {
                    e.stopPropagation();
                    clearPendingClick();
                  }
                },
                '…'
              )
            ),
            statusPicker === node.id
              ? h(
                  'div',
                  { className: 'dsh-ol-statuspicker', onClick: (e) => e.stopPropagation() },
                  h(
                    'div',
                    { className: 'dsh-ol-sthead' },
                    h('span', { className: 'dsh-ol-sttitle' }, `${i18n.statusPickerTitle} · ${stLabel}`),
                    h(
                      'span',
                      { style: { display: 'inline-flex', gap: '4px' } },
                      node.isStatusManual
                        ? h('button', {
                            className: 'dsh-ol-chip',
                            onClick: (e) => {
                              e.stopPropagation();
                              setStatusPicker(null);
                              void markNode(node.id, { status: '' });
                            }
                          }, i18n.statusAuto)
                        : null,
                      h('button', {
                        className: 'dsh-ol-chip',
                        onClick: (e) => { e.stopPropagation(); setStatusPicker(null); }
                      }, '×')
                    )
                  ),
                  STATUS_GROUPS.map((group, gi) =>
                    h(
                      'div',
                      { key: gi, className: 'dsh-ol-strow' },
                      group.map((stKey) => {
                        const meta = getStatusMeta(stKey);
                        const lbl = lang === 'zh' ? meta.zhLabel : meta.label;
                        return h(
                          'button',
                          {
                            key: stKey,
                            className: `dsh-ol-stchip${nodeStatus === stKey ? ' on' : ''}`,
                            title: meta.label,
                            onClick: (e) => {
                              e.stopPropagation();
                              setStatusPicker(null);
                              void markNode(node.id, { status: stKey });
                            }
                          },
                          h('span', { style: { color: meta.color, display: 'inline-flex' } }, renderStatusSvgEl(stKey, false, 12)),
                          h('span', null, lbl)
                        );
                      })
                    )
                  )
                )
              : null,
            menu && menu.id === node.id
              ? (() => {
                  const chip = (key, label, run, active) =>
                    h('button', {
                      key,
                      className: `dsh-ol-chip${active ? ' on' : ''}`,
                      onClick: (e) => { e.stopPropagation(); run(); setMenu(null); }
                    }, label);
                  return h(
                    'div',
                    { className: 'dsh-ol-actionbar', onClick: (e) => e.stopPropagation() },
                    h('span', { className: 'dsh-ol-ab-title' }, `#${pad2(node.turn)} ${node.title}`),
                    chip('status', stLabel, () => setStatusPicker(node.id), false),
                    chip('pin', node.pinned ? i18n.unpin : i18n.pin, () => markNode(node.id, { pinned: !node.pinned }), node.pinned),
                    chip('i0', i18n.impNone, () => markNode(node.id, { importance: 0 }), (node.importance || 0) === 0),
                    chip('i1', i18n.imp1, () => markNode(node.id, { importance: 1 }), node.importance === 1),
                    chip('i2', i18n.imp2, () => markNode(node.id, { importance: 2 }), node.importance === 2),
                    chip('i3', i18n.imp3, () => markNode(node.id, { importance: 3 }), node.importance === 3),
                    chip('quote', i18n.quote, () => handleQuote(node, '', ''), false),
                    hasKids ? chip('fold', collapsed[node.id] ? i18n.unfold : i18n.fold, () => setCollapsed((p) => ({ ...p, [node.id]: !p[node.id] })), false) : null,
                    h('button', { key: 'x', className: 'dsh-ol-chip', onClick: (e) => { e.stopPropagation(); setMenu(null); } }, '×')
                  );
                })()
              : null,
            detailEls.length > 0 ? h('div', { className: 'dsh-ol-details' }, detailEls) : null
          ),
          kidsBlock
        );
      }

      const concCnt = nodes.filter((n) => Boolean(n.question || n.conclusion)).length;
      const openCnt = nodes.filter((n) =>
        Boolean(
          n.isStale ||
            (n.isStatusManual
              ? isOpenStatus(n.status)
              : isOpenStatus(n.status) || (n.openItems && n.openItems.length))
        )
      ).length;
      const roots = (childrenMap.get('__root__') || []).filter(subtreeHasMatch);
      const rb = payload.resumeBanner;

      return h(
        'div',
        { className: 'dsh-outline-root', ref: rootRef, style: { position: 'relative' } },
        h(
          'div',
          { className: 'dsh-ol-top' },
          h(
            'div',
            { className: 'dsh-ol-titlebar' },
            h('div', { className: 'dsh-ol-title' }, payload.title || i18n.defaultTitle),
            h(
              'div',
              { className: 'dsh-ol-actions' },
              h(
                'button',
                {
                  className: `dsh-ol-ibtn${busy ? ' busy' : ''}`,
                  title: `${i18n.refresh} · 回填 → 精细化 → 概览/结论/细节 → 重读`,
                  disabled: busy,
                  onClick: manualRefresh
                },
                h('span', { className: 'dsh-ol-spin' }, busy ? '···' : i18n.refresh)
              ),
              h(
                'button',
                {
                  className: 'dsh-ol-ibtn',
                  onClick: () => {
                    if (typeof navigator !== 'undefined' && navigator.clipboard && payload.markdown) {
                      navigator.clipboard.writeText(payload.markdown).catch(() => {});
                    }
                    showNotice(i18n.copiedMd);
                  }
                },
                'MD'
              ),
              h(
                'button',
                { className: 'dsh-ol-ibtn', onClick: () => setLang((l) => (l === 'zh' ? 'en' : 'zh')) },
                lang === 'zh' ? 'EN' : '中'
              ),
              h(
                'button',
                {
                  className: 'dsh-ol-ibtn',
                  onClick: () => {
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
                },
                foldAll ? i18n.unfold : i18n.fold
              )
            )
          ),
          detail >= 2 && rb && (rb.activeTopic || rb.latestConclusion || rb.openAnchor)
            ? h(
                'div',
                { className: 'dsh-ol-resume' },
                rb.activeTopic
                  ? h(
                      'div',
                      { className: 'dsh-ol-rrow', onClick: () => jumpTo(rb.activeTopic.nodeId) },
                      h('span', { className: 'dsh-ol-rtag' }, i18n.topic),
                      h('span', { className: 'dsh-ol-rval strong' }, `${pad2(rb.activeTopic.turn)}  ${rb.activeTopic.title}`)
                    )
                  : null,
                rb.latestConclusion
                  ? h(
                      'div',
                      { className: 'dsh-ol-rrow', onClick: () => jumpTo(rb.latestConclusion.nodeId) },
                      h('span', { className: 'dsh-ol-rtag' }, i18n.decided),
                      h('span', { className: 'dsh-ol-rval' }, rb.latestConclusion.text)
                    )
                  : null,
                rb.openAnchor
                  ? h(
                      'div',
                      { className: 'dsh-ol-rrow', onClick: () => jumpTo(rb.openAnchor.nodeId) },
                      h('span', { className: `dsh-ol-rtag${rb.openAnchor.kind === 'stale' ? ' warn' : ''}` }, rb.openAnchor.kind === 'stale' ? i18n.staleTag : i18n.pending),
                      h('span', { className: 'dsh-ol-rval' }, `${pad2(rb.openAnchor.turn)}  ${rb.openAnchor.text}`)
                    )
                  : null
              )
            : null,
          h(
            'div',
            { className: 'dsh-ol-controls' },
            h(
              'div',
              { className: 'dsh-ol-lenses' },
              h('button', { className: `dsh-ol-lbtn${lens === 'all' ? ' active' : ''}`, onClick: () => setLens('all') }, i18n.all, h('span', { className: 'dsh-ol-lcnt' }, nodes.length)),
              h('button', { className: `dsh-ol-lbtn${lens === 'conclusions' ? ' active' : ''}`, onClick: () => setLens('conclusions') }, i18n.conc, h('span', { className: 'dsh-ol-lcnt' }, concCnt)),
              h('button', { className: `dsh-ol-lbtn${lens === 'open' ? ' active' : ''}`, onClick: () => setLens('open') }, i18n.open, h('span', { className: 'dsh-ol-lcnt' }, openCnt))
            ),
            h('input', {
              type: 'search',
              className: 'dsh-ol-search',
              value: query,
              placeholder: i18n.search,
              onChange: (e) => setQuery(e.target.value || '')
            })
          )
        ),
        h(
          'div',
          { className: 'dsh-ol-scroll' },
          nodes.length === 0
            ? h('div', { className: 'dsh-ol-empty' }, i18n.empty)
            : roots.length === 0
              ? h('div', { className: 'dsh-ol-empty' }, i18n.noMatch)
              : roots.map((r) => renderNode(r, 0))
        ),
        h(
          'div',
          { className: 'dsh-ol-ruler' },
          h(
            'div',
            { className: 'dsh-ol-spark' },
            nodes.map((n) => {
              const st = n.status || 'TODO';
              const stMeta = getStatusMeta(st);
              const stLbl = lang === 'zh' ? stMeta.zhLabel : stMeta.label;
              let cls = 'dsh-ol-scell';
              if (n.isStale || st === 'ERRORED' || st === 'FAILED' || st === 'HITLIMIT') cls += ' stale';
              else if (isOpenStatus(st)) cls += ' open';
              else if (n.verifiedByCommand || n.conclusion) cls += ' conc';
              if (stickyNode(n)) cls += ' pin';
              if (highlightedId === n.id) cls += ' active';
              const kids = (childrenMap.get(n.id) || []).filter(subtreeHasMatch);
              const hasKids = kids.length > 0;
              return h('div', {
                key: n.id,
                className: cls,
                title: `#${pad2(n.turn)} ${n.title} · ${stLbl}${stickyNode(n) ? (n.importance ? ` · ★${n.importance}` : ' · pinned') : ''} · 点击展开此条`,
                onClick: () => {
                  // 色块点击只做单向展开/逐层显露更多细节，永不收缩。
                  const ov = nodeDetail[n.id];
                  const showDetail = ov === 'open' ? true : ov === 'closed' ? false : detail >= 2;
                  const showFull = ov === 'open' ? true : ov === 'closed' ? false : detail >= 3;
                  const heading = lens === 'conclusions' && n.question ? n.question : n.title;
                  const hasQ = Boolean(n.question && heading !== n.question && lens !== 'open');
                  const hasC = Boolean(n.conclusion && lens !== 'open');
                  const hasO = Boolean(Array.isArray(n.openItems) && n.openItems.length > 0 && lens !== 'conclusions');
                  const hasEv = Boolean(((n.touchedFiles && n.touchedFiles.length) || (n.commands && n.commands.length)) && lens !== 'conclusions');

                  if (hasKids && Boolean(collapsed[n.id])) {
                    setCollapsed((p) => ({ ...p, [n.id]: false }));
                    if (!n.isTopicGroup && !showDetail) {
                      setNodeDetail((p) => ({ ...p, [n.id]: 'open' }));
                    }
                  } else if (!showDetail && !n.isTopicGroup) {
                    setNodeDetail((p) => ({ ...p, [n.id]: 'open' }));
                    if (!hasQ && !hasC && !hasO && hasEv) {
                      setExpandedEv((p) => ({ ...p, [n.id]: true }));
                    }
                  } else if (hasKids && kids.length > MAX_SHOWN && !expandedMore[n.id]) {
                    setNodeDetail((p) => ({ ...p, [n.id]: 'open' }));
                    setExpandedMore((p) => ({ ...p, [n.id]: true }));
                  } else if ((!showFull && hasO) || (hasEv && !expandedEv[n.id])) {
                    setNodeDetail((p) => ({ ...p, [n.id]: 'open' }));
                    if (hasEv) {
                      setExpandedEv((p) => ({ ...p, [n.id]: true }));
                    }
                  }
                  setHighlightedId(n.id);
                  if (typeof document !== 'undefined') {
                    setTimeout(() => {
                      const el = document.querySelector(`[data-dsh-ol-node="${n.id}"]`);
                      if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                    }, 20);
                  }
                  showNotice(`#${pad2(n.turn)} ${n.title}`);
                }
              });
            })
          ),
          h(
            'div',
            { className: 'dsh-ol-ruler__side' },
            h('span', { className: 'dsh-ol-ruler__name' }, `${i18n.rulerName} · v${CLIENT_BUILD}`),
            h('span', { className: 'dsh-ol-rmeta' }, i18n.footer(nodes.filter((n) => !n.parentId).length, nodes.length))
          )
        ),
        toast ? h('div', { className: 'dsh-ol-toast' }, toast) : null
      );
    }

    function SafeOutlineTab(props) {
      return h(OutlineErrorBoundary, { key: props.sessionId }, h(OutlinePanelInner, props));
    }

    // Cordis Browser Plugin Entry
    const inject = ['sidebarRightTabs', 'slots'];

    function apply(ctx) {
      ctx.effect(() => ctx.sidebarRightTabs.register({
        id: PLUGIN_ID,
        kind: 'outline',
        title: () => 'Outline',
        guide: [{
          id: 'outline',
          order: 90,
          title: () => 'Outline',
          description: () => '会话大纲 · Cognitive map'
        }]
      }));

      ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
        {
          name: 'sidebar.right.pane.tab',
          key: PLUGIN_ID,
          inject: (sessionId) => ({ sessionId })
        },
        SafeOutlineTab
      )));
    }

    return {
      name: PLUGIN_ID,
      inject,
      apply,
      SafeOutlineTab,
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
