// Zero-import pure SVG/PNG/Markdown board exporter.
// Shared across AGY, Codex, WorkBuddy (wrapped as window.__OUTLINE_BOARD_EXPORT__) and mirrored verbatim in dsh/dsh-client.js.

export function sanitizeExportBaseName(title, fallback = 'outline-board') {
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

export function buildExportFilename(title, ext, now = new Date()) {
  const safeExt = String(ext || 'md').toLowerCase().replace(/[^a-z0-9]/g, '') || 'md';
  const d = now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();
  const pad2 = (n) => (n < 10 ? `0${n}` : String(n));
  const stamp = `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${pad2(d.getHours())}${pad2(d.getMinutes())}`;
  return `${sanitizeExportBaseName(title)}-${stamp}.${safeExt}`;
}

export function boardToFullMarkdown(boardVm, opts = {}) {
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

export function renderBoardToSvg(layout, boardVm, opts = {}) {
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

export function svgToPngData(svgString, width, height, { scale = 2, maxDim = 8192 } = {}) {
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
