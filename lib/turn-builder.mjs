import { normalizeRelPath } from './fs-utils.mjs';
import {
  clearReverifiedStaleness,
  flagStaleNodesForFile,
  isVerificationCommand,
  upsertCommandEvidence
} from './evidence.mjs';
import { normalizeArtifacts } from './harness-signals.mjs';
import {
  extractLogOrStackTitle,
  extractScoredThinkingCues,
  extractTurnMilestones,
  isPoliteOfferQuestion
} from './extraction-signals.mjs';

const FILLER_USER_TITLE_RE =
  /^(?:好|好的|好了|行|行了|可以|嗯|继续|继续吧|开始|干完|改吧|做吧|去做吧|执行吧|搞定了|完成了|我已经允许了|允许了|已确认|确认|按你说的办|按这个做|ok|okay|yes|yep|sure|done|go|go ahead|continue|proceed|do it|好[，,。！!]?\s*(?:就按(?:照)?你说[的得](?:来)?(?:改|做|办)?吧?|开始吧?|继续吧?|改吧?|执行吧?|可以)|\d{1,2}|\[图片\/媒体附件\])[。.!！~～]*$/i;

const WAITING_STUB_RE =
  /(?:正在等待|继续等待|等待(?:完成|结果|回报|结束|校验|CI|合并)|正在(?:执行|运行|推送|上传|构建|测试|打包|同步|后台)|已派发|待其回报|等待完成|waiting for|running in background|dispatched|will report back)/i;

const IMPLICIT_USER_QUESTION_RE =
  /^(?:为什么|为何|请问|解释一下|讲一下|说明一下|怎么(?:回事|工作|运作|触发|判断|实现|理解)|如何(?:工作|运作|触发|判断|理解)|什么(?:是|原因|意思|区别)|why\b|how\s+(?:does|do|is|are)\b|what(?:'s|\s+is|\s+are|\s+does)\b|which\s+(?:one|is|are)\b|when\s+(?:does|do|is)\b|where\s+(?:does|do|is)\b|can\s+you\s+explain\b)/i;

const INLINE_CN_QUESTION_RE =
  /(?:有什么区别|区别是什么|原理是什么|是什么原因|为什么会|怎么回事|是怎么(?:实现|工作|触发|判断)的)/;

const BARE_OUTLINE_OPEN_RE =
  /^\s*\/(?:outline-sidebar:)?(?:outline(?:\s+(?:open|global))?|whiteboard(?:\s+(?:open|single|split|global|outline))?)\s*$/i;
const LEADING_URI_RE = /^(?:https?:\/\/|codex:\/\/)/i;
const SHORT_STEERING_RE =
  /^(?:继续(?:啊|吧)?|好了没|好了吗(?:[？?]\s*做完)?|检查一下(?:都好了没)?|应该好了|全部都合掉|都?按(?:照)?你推荐的(?:来|做|办)?|两个问题|三(?:个决策|项)(?:再发(?:给我)?看下)?|还有这个(?:呢)?|好[，,。]?\s*问题都修掉|开始吧|问题全都?解决掉(?:直到发版)?|全都处理完了[？?]?|所以你的活都干完了吗|都做完了[？?]?\s*零\s*pr|都做完了之后实际测试效果[，,]?\s*确保都没问题)[。.!！?？~～]*$/i;
const GENERIC_HEADING_RE =
  /^(?:总结|结论|结果|小结|要点|说明|概述|详情|方案|下一步|本次改动(?:内容|清单)?|修改内容|改动说明|变更摘要|核心改动|验证结果|执行结果|当前状态|summary|conclusion|result|results|overview|notes|next\s+steps?|changes|what\s+changed|modifications)$/i;
const TOOL_PREFACE_RE =
  /^(?:已通过\s*(?:Ego\s*Lite|ego-lite|浏览器|脚本)\s*(?:完整)?(?:阅读|看完|查看)(?:了)?(?:推文指向的原文|原帖|三条推文|帖子)?\s*)/i;
const USER_TRANSITION_PREFIX_RE =
  /^(?:好了(?:之后|你就自己?)?|好[，,]\s*(?:你来)?|都做完了之后|另外帮我把)\s*/;
const CN_SECTION_PREFIX_RE = /^[一二三四五六七八九十]+[、.]\s*/;

export function isNeedsSubstantiveTitle(title) {
  const clean = String(title || '').replace(/\s+/g, ' ').trim();
  if (!clean) return true;
  if (FILLER_USER_TITLE_RE.test(clean)) return true;
  if (LEADING_URI_RE.test(clean)) return true;
  if (clean.length <= 28 && SHORT_STEERING_RE.test(clean)) return true;
  return false;
}

export function formatDecisionChoicesWhy(choices, maxChars = 80) {
  if (!Array.isArray(choices) || choices.length === 0) return '';
  const c = choices.find((x) => x && typeof x === 'object' && String(x.chosen || '').trim());
  if (!c) return '';
  const chosen = String(c.chosen || '').replace(/\s+/g, ' ').trim();
  const rejected = Array.isArray(c.rejected)
    ? c.rejected.map((r) => String(r || '').replace(/\s+/g, ' ').trim()).filter(Boolean)
    : [];
  const hasCjk = /[\u3400-\u9fff]/.test(chosen) || rejected.some((r) => /[\u3400-\u9fff]/.test(r));
  if (rejected.length > 0) {
    const raw = hasCjk
      ? `选「${clipTitleAtBoundary(chosen, 30)}」，否决「${clipTitleAtBoundary(rejected[0], 30)}」`
      : `Chose "${clipTitleAtBoundary(chosen, 30)}" over "${clipTitleAtBoundary(rejected[0], 30)}"`;
    return clipTitleAtBoundary(raw, maxChars);
  }
  return clipTitleAtBoundary(hasCjk ? `拍板：${chosen}` : `Decided: ${chosen}`, maxChars);
}

export function clipTitleAtBoundary(text, maxLen = 60) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  if (s.length <= maxLen) return s;
  const slice = s.slice(0, maxLen);
  const minSentenceIdx = Math.min(10, maxLen);
  let lastSentenceEnd = -1;
  for (let i = slice.length - 1; i >= minSentenceIdx - 1; i -= 1) {
    if (/[。！？!?]/.test(slice[i])) {
      lastSentenceEnd = i;
      break;
    }
  }
  if (lastSentenceEnd >= minSentenceIdx - 1) {
    return slice.slice(0, lastSentenceEnd + 1).trim();
  }
  const minBreakIdx = Math.floor(maxLen * 0.55);
  let lastBreakIdx = -1;
  for (let i = slice.length - 1; i >= minBreakIdx; i -= 1) {
    if (/[，,；;：:、\s]/.test(slice[i])) {
      lastBreakIdx = i;
      break;
    }
  }
  if (lastBreakIdx >= minBreakIdx) {
    return slice.slice(0, lastBreakIdx).replace(/[，,；;：:、\s]+$/, '').trim();
  }
  return slice.trim();
}

export function isUserQuestionNode(node) {
  return Boolean(node && !node.isTopicGroup && String(node.question || '').trim());
}

export function isBareOutlineOpenText(text) {
  return BARE_OUTLINE_OPEN_RE.test(String(text || ''));
}

function isBareOutlineOpenTurn(turn) {
  if (!turn?.isPaneOpen) return false;
  const ev = turn.evidence || {};
  const hasWorkEvidence =
    (ev.touchedFiles && ev.touchedFiles.length > 0) ||
    (ev.commands && ev.commands.length > 0) ||
    (ev.subagentCalls && ev.subagentCalls.length > 0) ||
    (ev.swarmAdds && ev.swarmAdds.length > 0);
  return !hasWorkEvidence;
}

export function blankNode(seq, parentId, kind) {
  return {
    id: `t${seq}`,
    turn: seq,
    parentId: parentId || null,
    kind: kind || 'turn',
    title: '',
    question: '',
    conclusion: '',
    status: '',
    isStatusManual: false,
    statusAt: 0,
    openItems: [],
    touchedFiles: [],
    commands: [],
    subagents: [],
    verifiedByCommand: false,
    isStale: false,
    staleFiles: [],
    pinned: false,
    importance: 0,
    createdAt: Date.now()
  };
}

export function stripMarkdownNoise(text) {
  return String(text || '')
    .replace(/&#x20;|&#32;|&nbsp;|&#160;/gi, ' ')
    .replace(/```[\s\S]*?```/g, '\n')
    .replace(/\[[^\]]*\]\(sidecar:\/\/outline-sidebar\/[^)]*\)/gi, '')
    .replace(/^\s*\|.*\|\s*$/gm, '')
    .replace(/^\s*[-*_]{3,}\s*$/gm, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/(^|[^\w])__([^_\n]+)__(?!\w)/g, '$1$2')
    .replace(/(^|[^\w])_([^_\n]+)_(?!\w)/g, '$1$2')
    .replace(/[`*~]/g, '');
}

function stripListPrefix(line) {
  return String(line || '')
    .replace(/^\s*(?:(?:#{1,6}\s+)|(?:[-*•>]+|\d+[.)、])\s*)/, '')
    .trim();
}

function sentenceChunks(text) {
  return (text || '')
    .split(/(?<=[。！？!?])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function extractMessageText(message) {
  if (!message) return '';
  const content = message.content;
  if (typeof content === 'string') return content.trim();
  if (Array.isArray(content)) {
    return content
      .filter((b) => b && (b.type === 'text' || b.type === 'input_text'))
      .map((b) => (typeof b.text === 'string' ? b.text : ''))
      .filter(Boolean)
      .join('\n')
      .trim();
  }
  return '';
}

export function isRealUserMessage(message) {
  if (!message || message.role !== 'user') return false;
  if (message.source && typeof message.source === 'object' && message.source.kind !== undefined) {
    return message.source.kind === 'user';
  }
  const text = extractMessageText(message);
  if (!text) return false;
  if (/^\s*<system-reminder>[\s\S]*<\/system-reminder>\s*$/i.test(text)) return false;
  if (/^\s*Time sampled while preparing turn\b/i.test(text)) return false;
  if (/^\s*(?:常驻个人画像与偏好|相关长期记忆)（/.test(text)) return false;
  return true;
}

function extractUserSummary(userText, seq) {
  const cleaned = stripMarkdownNoise(userText);
  const lines = cleaned
    .split(/\r?\n+/)
    .map((l) => stripListPrefix(l).replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  const firstLine = lines[0] || '';
  const logTitle = extractLogOrStackTitle(userText);
  let baseTitle = logTitle || clipTitleAtBoundary(firstLine, 60) || `Turn #${seq}`;
  if (!logTitle && !isNeedsSubstantiveTitle(baseTitle)) {
    const stripped = baseTitle.replace(USER_TRANSITION_PREFIX_RE, '').replace(/^[，,。：:；;\s]+/, '').trim();
    if (stripped.length >= 8 && stripped.length < baseTitle.length) {
      baseTitle = clipTitleAtBoundary(stripped, 60);
    }
  }
  const title = baseTitle;

  const qSentences = sentenceChunks(lines.join(' ')).filter((s) => /[?？]\s*$/.test(s));
  let question = '';
  if (qSentences.length > 0) {
    question = qSentences
      .slice(0, 2)
      .reduce((acc, s) => (!acc ? s : /[？。！]\s*$/.test(acc) ? `${acc}${s}` : `${acc} ${s}`), '')
      .slice(0, 120);
  } else if (!FILLER_USER_TITLE_RE.test(firstLine)) {
    const allSentences = sentenceChunks(lines.join(' '));
    const implicit =
      lines.find((l) => IMPLICIT_USER_QUESTION_RE.test(l) || INLINE_CN_QUESTION_RE.test(l)) ||
      allSentences.find((s) => IMPLICIT_USER_QUESTION_RE.test(s) || INLINE_CN_QUESTION_RE.test(s)) ||
      '';
    if (implicit) {
      question = implicit.slice(0, 120);
    }
  }
  return { title, question };
}

export function buildTextPreview(raw, maxLen) {
  const cleaned = stripMarkdownNoise(raw)
    .split(/\r?\n+/)
    .map((l) => l.trim())
    .filter(Boolean)
    .join('\n')
    .trim();
  if (!cleaned) return '';
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen)}…` : cleaned;
}

export function summarizeSubagentContent(raw) {
  const { conclusion } = extractAssistantSemantics([String(raw || '')]);
  return conclusion || buildTextPreview(raw, 220);
}

const PREFACE_PARA_RE =
  /^(?:好的[，,。！!]?\s*(?:我先|让我|先来|我来)|我先(?:看|查|检查|读取|排查|分析|确认)|让我(?:先)?(?:看|查|检查|读取|排查)|先(?:看|查|检查)一下|(?:sure|okay|ok)[,!]?\s*(?:let me|i['’]?ll|i will)\s+(?:check|look|inspect|read|review|start)|let me\s+(?:first\s+)?(?:check|look|inspect|read|examine)|i['’]?ll\s+(?:first\s+)?(?:check|look|inspect|read|examine))/i;

const SUMMARY_HEADING_RE = /^(?:总结|结论|结果|小结|要点|summary|conclusion|result|takeaways?|tl;?dr)\b/i;
const WRAP_UP_PARA_RE = /^(?:综上|总之|总结|已完成|已修复|in\s+summary|overall[,:]|done[,.:!]|fixed[,.:!])/i;

export function extractAssistantSemantics(assistantTexts) {
  const list = Array.isArray(assistantTexts) ? assistantTexts.filter((s) => String(s || '').trim()) : [];
  if (list.length === 0) return { conclusion: '', openItems: [], firstHeading: '' };
  const lastRaw = list[list.length - 1];
  const cleaned = stripMarkdownNoise(lastRaw);

  let firstHeading = '';
  let summarySectionText = '';
  let inSummarySection = false;
  const summaryLines = [];
  for (const rawLine of cleaned.split(/\r?\n+/)) {
    const hMatch = rawLine.trim().match(/^#{1,6}\s+(.+)$/);
    if (hMatch) {
      const hClean = stripListPrefix(hMatch[1]).replace(CN_SECTION_PREFIX_RE, '').replace(/\s+/g, ' ').trim();
      if (!firstHeading && hClean) firstHeading = clipTitleAtBoundary(hClean, 48);
      if (inSummarySection && summaryLines.length > 0) {
        break;
      }
      inSummarySection = SUMMARY_HEADING_RE.test(hClean);
      continue;
    }
    if (inSummarySection && rawLine.trim()) {
      const ln = stripListPrefix(rawLine).replace(/\s+/g, ' ').trim();
      if (ln && !/[?？]\s*$/.test(ln)) summaryLines.push(ln);
    }
  }
  if (summaryLines.length > 0) {
    summarySectionText = summaryLines.join(' ').replace(/\s+/g, ' ').trim();
  }

  const paragraphs = cleaned
    .split(/\r?\n\s*\r?\n+/)
    .map((p) =>
      p
        .split(/\r?\n+/)
        .map((l) => l.trim())
        .filter((l) => l && !/^#{1,6}\s/.test(l))
        .map(stripListPrefix)
        .filter(Boolean)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
    )
    .filter(Boolean);

  let conclusion = '';
  if (summarySectionText.length >= 8) {
    conclusion = summarySectionText.slice(0, 260);
  }
  if (!conclusion) {
    const firstNonQIdx = paragraphs.findIndex((p) => p.length >= 8 && !/[?？]\s*$/.test(p));
    const isPrefaceAt = (idx) => idx >= 0 && paragraphs[idx].length < 120 && PREFACE_PARA_RE.test(paragraphs[idx]);
    if (firstNonQIdx !== -1 && isPrefaceAt(firstNonQIdx)) {
      const wrapIdx = [...paragraphs].map((p, idx) => ({ p, idx })).reverse()
        .find(({ p, idx }) => idx > firstNonQIdx && p.length >= 8 && !/[?？]\s*$/.test(p) && WRAP_UP_PARA_RE.test(p));
      if (wrapIdx) {
        conclusion = wrapIdx.p.slice(0, 260);
      }
    }
    if (!conclusion) {
      for (let i = 0; i < paragraphs.length; i += 1) {
        const para = paragraphs[i];
        if (para.length < 8 || /[?？]\s*$/.test(para)) continue;
        if (isPrefaceAt(i) && paragraphs.slice(i + 1).some((p) => p.length >= 8 && !/[?？]\s*$/.test(p))) {
          continue;
        }
        if (/[:：]\s*$/.test(para) && i + 1 < paragraphs.length && !/[?？]\s*$/.test(paragraphs[i + 1])) {
          conclusion = `${para} ${paragraphs[i + 1]}`.slice(0, 260);
        } else {
          conclusion = para.slice(0, 260);
        }
        break;
      }
    }
  }
  if (!conclusion) {
    const fallbackLines = cleaned
      .split(/\r?\n+/)
      .map((l) => stripListPrefix(l).replace(/\s+/g, ' ').trim())
      .filter((l) => l && !/^#{1,6}\s/.test(l));
    const nonQuestions = sentenceChunks(fallbackLines.join(' ')).filter((s) => !/[?？]\s*$/.test(s));
    if (nonQuestions.length > 0) {
      conclusion = nonQuestions[nonQuestions.length - 1].slice(0, 260);
    } else if (fallbackLines.length > 0) {
      conclusion = fallbackLines[0].slice(0, 260);
    }
  }

  const seenOpen = new Set();
  const openItems = [];
  const rawParagraphs = cleaned
    .split(/\r?\n\s*\r?\n+/)
    .map((p) =>
      p
        .split(/\r?\n+/)
        .map((l) => l.trim())
        .filter((l) => l && !/^#{1,6}\s/.test(l))
    )
    .filter((lines) => lines.length > 0);
  if (rawParagraphs.length > 0) {
    const collectParagraphSentences = (lines) => {
      const out = [];
      for (const rawLine of lines) {
        const line = stripListPrefix(rawLine).replace(/\s+/g, ' ').trim();
        if (!line) continue;
        for (const chunk of sentenceChunks(line)) {
          const s = stripListPrefix(chunk);
          if (s) out.push(s);
        }
      }
      return out;
    };
    const lastIdx = rawParagraphs.length - 1;
    const candidateParagraphs = [rawParagraphs[lastIdx]];
    const lastSents = collectParagraphSentences(rawParagraphs[lastIdx]);
    const lastEndsWithQ = lastSents.length > 0 && /[?？]\s*$/.test(lastSents[lastSents.length - 1]);
    if (lastEndsWithQ && lastIdx >= 1) {
      const prevSents = collectParagraphSentences(rawParagraphs[lastIdx - 1]);
      if (prevSents.length > 0 && /[?？:：]\s*$/.test(prevSents[prevSents.length - 1])) {
        candidateParagraphs.unshift(rawParagraphs[lastIdx - 1]);
      }
    }
    const collected = [];
    for (let pi = candidateParagraphs.length - 1; pi >= 0; pi -= 1) {
      const sents = collectParagraphSentences(candidateParagraphs[pi]);
      let foundNonQ = false;
      for (let si = sents.length - 1; si >= 0; si -= 1) {
        const s = sents[si];
        if (/[?？]\s*$/.test(s)) {
          if (s.length >= 4 && !isPoliteOfferQuestion(s)) {
            const clipped = s.slice(0, 140);
            if (!seenOpen.has(clipped)) {
              seenOpen.add(clipped);
              collected.unshift(clipped);
              if (collected.length >= 6) break;
            }
          }
        } else if (pi === candidateParagraphs.length - 1 || !/:$|：$/.test(s)) {
          foundNonQ = true;
          break;
        }
      }
      if (foundNonQ || collected.length >= 6) break;
    }
    openItems.push(...collected.slice(0, 6));
  }

  return { conclusion, openItems, firstHeading };
}

/** Group derived messages into conversation turns: a real user message plus the assistant text and tool evidence that follow it. */
export function groupConversationTurns(messages = []) {
  const turns = [];
  let cur = null;
  for (const m of Array.isArray(messages) ? messages : []) {
    if (!m) continue;
    if (m.role === 'user') {
      if (!isRealUserMessage(m)) continue;
      const userText = extractMessageText(m);
      const nextIsBare = m.isPaneOpen || isBareOutlineOpenText(userText);
      const curIsEmpty =
        cur &&
        cur.assistant.length === 0 &&
        cur.evidence.touchedFiles.length === 0 &&
        cur.evidence.commands.length === 0 &&
        cur.evidence.subagentCalls.length === 0 &&
        cur.evidence.swarmAdds.length === 0 &&
        (!cur.evidence.artifacts || cur.evidence.artifacts.length === 0) &&
        (!cur.evidence.decisionChoices || cur.evidence.decisionChoices.length === 0);
      if (curIsEmpty) {
        if (cur.isPaneOpen && !nextIsBare) {
          delete cur.isPaneOpen;
          cur.user = userText;
          if (Number.isFinite(m.createdAt)) cur.createdAt = m.createdAt;
          if (Number.isFinite(m.turnSeq)) cur.turnSeq = m.turnSeq;
        } else if (userText && !nextIsBare) {
          cur.user = cur.user ? `${cur.user}\n${userText}` : userText;
        }
        continue;
      }
      if (cur) turns.push(cur);
      cur = {
        user: userText,
        ...(nextIsBare && { isPaneOpen: true }),
        createdAt: Number.isFinite(m.createdAt) ? m.createdAt : undefined,
        turnSeq: Number.isFinite(m.turnSeq) ? m.turnSeq : undefined,
        turnStatus: '',
        gateReason: '',
        assistant: [],
        mainAssistant: [],
        wakeupAssistant: [],
        reasoningBlocks: [],
        toolBatches: 0,
        sawFailedCommand: false,
        evidence: { touchedFiles: [], commands: [], subagents: [], subagentCalls: [], swarmAdds: [], artifacts: [], decisionChoices: [] }
      };
    } else if (m.role === 'assistant' && cur) {
      if (!m.isWakeup && typeof m.finalReply === 'boolean') cur.finalReply = m.finalReply;
      if (m.reasoningPreview && cur.reasoningBlocks.length < 24) {
        const cue = String(m.reasoningPreview).trim();
        if (cue) cur.reasoningBlocks.push(cue);
      }
      if (m.turnStatus) {
        cur.turnStatus = String(m.turnStatus);
        if (cur.turnStatus === 'NEEDOK' || cur.turnStatus === 'ERRORED') {
          if (m.gateReason) cur.gateReason = String(m.gateReason).trim().slice(0, 140);
        } else {
          cur.gateReason = '';
        }
      } else if (m.clearTurnStatus) {
        cur.turnStatus = '';
        cur.gateReason = '';
      } else if (m.gateReason) {
        cur.gateReason = String(m.gateReason).trim().slice(0, 140);
      }
      const text = extractMessageText(m);
      if (text) {
        cur.assistant.push(text);
        if (m.isWakeup) cur.wakeupAssistant.push(text);
        else cur.mainAssistant.push(text);
      }
      if (m.evidence && typeof m.evidence === 'object') {
        const hasBatchEv =
          (m.evidence.touchedFiles && m.evidence.touchedFiles.length > 0) ||
          (m.evidence.commands && m.evidence.commands.length > 0) ||
          (m.evidence.artifacts && m.evidence.artifacts.length > 0) ||
          (m.evidence.subagentCalls && m.evidence.subagentCalls.length > 0);
        if (hasBatchEv) cur.toolBatches += 1;
        for (const f of m.evidence.touchedFiles || []) {
          if (f && !cur.evidence.touchedFiles.includes(f)) {
            cur.evidence.touchedFiles.push(f);
          }
        }
        for (const cmd of m.evidence.commands || []) {
          if (!cmd || !cmd.command) continue;
          if (!cmd.isOk) cur.sawFailedCommand = true;
          const entry = upsertCommandEvidence(cur.evidence.commands, cmd.command, cmd.isOk, {
            failureHint: cmd.failureHint,
            recoveredFromError: cmd.recoveredFromError
          });
          if (entry) {
            if (cmd.verified) entry.verified = true;
            if (Number.isFinite(cmd.at)) entry.at = cmd.at;
          }
        }
        for (const sub of m.evidence.subagents || []) {
          if (sub && !cur.evidence.subagents.includes(sub) && cur.evidence.subagents.length < 5) {
            cur.evidence.subagents.push(sub);
          }
        }
        for (const sc of m.evidence.subagentCalls || []) {
          if (!sc) continue;
          const exists = sc.conversationId
            ? cur.evidence.subagentCalls.some((x) => x.conversationId === sc.conversationId)
            : false;
          if (!exists) cur.evidence.subagentCalls.push(sc);
        }
        for (const sw of m.evidence.swarmAdds || []) {
          if (!sw || !sw.name) continue;
          cur.evidence.swarmAdds.push(sw);
        }
        for (const art of m.evidence.artifacts || []) {
          if (art && typeof art === 'object') {
            cur.evidence.artifacts.push(art);
          }
        }
        for (const dc of m.evidence.decisionChoices || []) {
          if (!dc || typeof dc !== 'object' || !dc.chosen) continue;
          const dup = cur.evidence.decisionChoices.some((x) => x.question === dc.question && x.chosen === dc.chosen);
          if (!dup && cur.evidence.decisionChoices.length < 4) {
            cur.evidence.decisionChoices.push(dc);
          }
        }
      }
    }
  }
  if (cur) turns.push(cur);
  return turns.filter(
    (t) =>
      !isBareOutlineOpenTurn(t) &&
      (t.user ||
        t.assistant.length > 0 ||
        t.evidence.touchedFiles.length > 0 ||
        t.evidence.commands.length > 0 ||
        t.evidence.subagentCalls.length > 0 ||
        t.evidence.swarmAdds.length > 0 ||
        (t.evidence.artifacts && t.evidence.artifacts.length > 0) ||
        (t.evidence.decisionChoices && t.evidence.decisionChoices.length > 0))
  );
}

/** B: build flat turn nodes — one node per real conversation turn (user message + main assistant reply + tool evidence). */
export function buildNodesFromMessages(messages = [], workspaceRoots = []) {
  const roots = Array.isArray(workspaceRoots) ? workspaceRoots.filter(Boolean) : [];
  const builtNodes = [];
  const turns = groupConversationTurns(messages);
  for (let i = 0; i < turns.length; i += 1) {
    const t = turns[i];
    const seq = i + 1;
    const node = blankNode(seq, null, 'turn');
    const { title, question } = extractUserSummary(t.user, seq);

    let chosenAssistant = t.assistant || [];
    if (Array.isArray(t.mainAssistant) && t.mainAssistant.length > 0) {
      const lastMain = t.mainAssistant[t.mainAssistant.length - 1];
      const hasWakeup = Array.isArray(t.wakeupAssistant) && t.wakeupAssistant.length > 0;
      const lastWakeup = hasWakeup ? t.wakeupAssistant[t.wakeupAssistant.length - 1] : '';
      const mainIsInterim =
        lastMain.length < 260 &&
        (WAITING_STUB_RE.test(lastMain) ||
          (hasWakeup && lastMain.length < 180 && lastWakeup.length >= Math.max(220, lastMain.length * 2)));
      chosenAssistant = hasWakeup && mainIsInterim ? t.wakeupAssistant : t.mainAssistant;
    } else if (Array.isArray(t.wakeupAssistant) && t.wakeupAssistant.length > 0) {
      chosenAssistant = t.wakeupAssistant;
    }

    const { conclusion, openItems, firstHeading } = extractAssistantSemantics(chosenAssistant);

    const ev = t.evidence || { touchedFiles: [], commands: [], subagents: [], subagentCalls: [], swarmAdds: [], artifacts: [], decisionChoices: [] };
    const isShortWaitingConclusion = Boolean(conclusion && conclusion.length < 180 && WAITING_STUB_RE.test(conclusion));
    let finalTitle = title;
    if (isNeedsSubstantiveTitle(title)) {
      let candidate = '';
      if (!isShortWaitingConclusion && (firstHeading || conclusion)) {
        if (firstHeading && !GENERIC_HEADING_RE.test(firstHeading) && firstHeading.length >= 4) {
          candidate = firstHeading;
        } else if (conclusion) {
          const firstClause = conclusion.split(/[。！？；\n]/)[0].trim();
          const stripped = firstClause.replace(TOOL_PREFACE_RE, '').trim();
          candidate = stripped.length >= 8 ? stripped : firstClause;
        }
      }
      if ((!candidate || isNeedsSubstantiveTitle(candidate)) && Array.isArray(ev.decisionChoices) && ev.decisionChoices.length > 0) {
        candidate = formatDecisionChoicesWhy(ev.decisionChoices, 48);
      }
      candidate = clipTitleAtBoundary(candidate, 48);
      if (candidate) finalTitle = candidate;
    }

    node.title = finalTitle;
    node.question = question;
    node.conclusion = conclusion;
    node.openItems = openItems;
    node.userPreview = buildTextPreview(t.user, 400);
    node.replyPreview =
      chosenAssistant.length > 0
        ? buildTextPreview(chosenAssistant[chosenAssistant.length - 1], 600)
        : '';
    if (Array.isArray(t.reasoningBlocks) && t.reasoningBlocks.length > 0) {
      const mergedCue = extractScoredThinkingCues(t.reasoningBlocks, { maxCues: 2, maxChars: 260 });
      if (mergedCue) node.reasoningPreview = mergedCue;
    }
    if (t.finalReply === true && !t.turnStatus) node.finalReply = true;
    if (t.turnStatus) {
      node.status = t.turnStatus;
    }
    if (t.gateReason) {
      node.gateReason = t.gateReason;
    }
    if (Number.isFinite(t.createdAt)) {
      node.createdAt = t.createdAt;
    }
    if (Number.isFinite(t.turnSeq)) {
      node.turnSeq = t.turnSeq;
    }

    if (Array.isArray(ev.decisionChoices) && ev.decisionChoices.length > 0) {
      node.decisionChoices = ev.decisionChoices.slice(0, 4);
    }
    node.touchedFiles = Array.from(
      new Set(
        (ev.touchedFiles || [])
          .map((f) => normalizeRelPath(String(f), roots[0] || '', roots))
          .filter(Boolean)
      )
    );
    const artifacts = normalizeArtifacts(ev.artifacts || []);
    if (artifacts.length > 0) {
      node.artifacts = artifacts;
    }
    node.commands = Array.isArray(ev.commands) ? ev.commands.slice(-12) : [];
    node.subagents = Array.isArray(ev.subagents) ? ev.subagents.slice(0, 5) : [];
    node.verifiedByCommand = node.commands.some(
      (c) => c && c.isOk && (c.verified || isVerificationCommand(c.command))
    );
    const hasRecoveredCmd = node.commands.some((c) => c && c.recoveredFromError);
    if (hasRecoveredCmd || (t.sawFailedCommand && node.verifiedByCommand)) {
      node.recoveredFromError = true;
    }
    let latestHint = '';
    for (let ci = node.commands.length - 1; ci >= 0; ci -= 1) {
      const c = node.commands[ci];
      if (c && c.failureHint) {
        latestHint = String(c.failureHint).trim().slice(0, 90);
        break;
      }
    }
    if (latestHint) {
      node.failureHint = latestHint;
    }
    const milestones = extractTurnMilestones(t, node);
    if (milestones.length >= 2) {
      node.milestones = milestones;
    }
    const lastAssistantText = chosenAssistant.length > 0 ? String(chosenAssistant[chosenAssistant.length - 1] || '').trim() : '';
    if (
      lastAssistantText &&
      lastAssistantText.length < 260 &&
      WAITING_STUB_RE.test(lastAssistantText) &&
      !(node.decisionChoices && node.decisionChoices.length > 0) &&
      !(node.openItems && node.openItems.length > 0) &&
      !node.verifiedByCommand &&
      node.touchedFiles.length === 0
    ) {
      node.isWaitingStub = true;
    }

    if (Array.isArray(ev.subagentCalls) && ev.subagentCalls.length > 0) {
      node._subagentCalls = ev.subagentCalls;
    }
    if (Array.isArray(ev.swarmAdds) && ev.swarmAdds.length > 0) {
      node._swarmAdds = ev.swarmAdds;
    }

    for (const rel of node.touchedFiles) {
      flagStaleNodesForFile(builtNodes, rel);
    }
    if (node.commands.length > 0) {
      clearReverifiedStaleness(builtNodes, node.commands);
    }
    builtNodes.push(node);
  }
  return builtNodes;
}
