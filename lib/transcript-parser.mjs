import { normalizeRelPath } from './fs-utils.mjs';
import {
  clearReverifiedStaleness,
  flagStaleNodesForFile,
  isVerificationCommand,
  upsertCommandEvidence
} from './evidence.mjs';

const FILLER_USER_TITLE_RE =
  /^(?:好|好的|好了|行|行了|可以|嗯|继续|继续吧|开始|干完|改吧|做吧|去做吧|执行吧|搞定了|完成了|我已经允许了|允许了|已确认|确认|按你说的办|按这个做|ok|okay|yes|yep|sure|done|go|go ahead|continue|proceed|do it|好[，,。！!]?\s*(?:就按(?:照)?你说的(?:来)?(?:改|做|办)?吧?|开始吧?|继续吧?|改吧?|执行吧?|可以))[。.!！~～]*$/i;

const WAITING_STUB_RE =
  /(?:正在等待|已派发|待其回报|等待完成|正在后台|waiting for|dispatched|will report back)/i;

const BARE_OUTLINE_OPEN_RE = /^\s*\/(?:outline-sidebar:)?outline(?:\s+open)?\s*$/i;

function isBareOutlineOpenText(text) {
  return BARE_OUTLINE_OPEN_RE.test(String(text || ''));
}

function isBareOutlineOpenTurn(turn) {
  if (!turn || !isBareOutlineOpenText(turn.user)) return false;
  const ev = turn.evidence || {};
  const hasWorkEvidence =
    (ev.touchedFiles && ev.touchedFiles.length > 0) ||
    (ev.commands && ev.commands.length > 0) ||
    (ev.subagentCalls && ev.subagentCalls.length > 0) ||
    (ev.swarmAdds && ev.swarmAdds.length > 0);
  return !hasWorkEvidence;
}

const TRACKED_TOOLS = new Set(['write_file', 'edit_file', 'run_command', 'invoke_subagent', 'swarm']);
const KEPT_LINE_RE = /"type"\s*:\s*"(?:USER_INPUT|PLANNER_RESPONSE|SYSTEM_MESSAGE)"/;
const GENERIC_LINE_RE = /"type"\s*:\s*"GENERIC"/;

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
    .replace(/```[\s\S]*?```/g, '\n')
    .replace(/^\s*\|.*\|\s*$/gm, '')
    .replace(/^\s*[-*_]{3,}\s*$/gm, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/(^|[^\w])__([^_\n]+)__(?!\w)/g, '$1$2')
    .replace(/(^|[^\w])_([^_\n]+)_(?!\w)/g, '$1$2')
    .replace(/[`*~]/g, '');
}

function stripListPrefix(line) {
  return String(line || '')
    .replace(/^\s*(?:[-*•>]+|\d+[.)、])\s*/, '')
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
  const title = firstLine.slice(0, 48) || `Turn #${seq}`;

  const qSentences = sentenceChunks(lines.join(' ')).filter((s) => /[?？]\s*$/.test(s));
  let question = '';
  if (qSentences.length > 0) {
    question = qSentences
      .slice(0, 2)
      .reduce((acc, s) => (!acc ? s : /[？。！]\s*$/.test(acc) ? `${acc}${s}` : `${acc} ${s}`), '')
      .slice(0, 80);
  }
  return { title, question };
}

function unwrapTranscriptArg(val) {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (typeof parsed === 'string') return parsed;
    } catch {
      // Fall through to truncated-string cleanup
    }
  }
  if (trimmed.startsWith('"')) {
    let s = trimmed.slice(1);
    if (s.endsWith('"')) s = s.slice(0, -1);
    return s.replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\');
  }
  return trimmed;
}

function buildTextPreview(raw, maxLen) {
  const cleaned = stripMarkdownNoise(raw)
    .split(/\r?\n+/)
    .map((l) => l.trim())
    .filter(Boolean)
    .join('\n')
    .trim();
  if (!cleaned) return '';
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen)}…` : cleaned;
}

function summarizeSubagentContent(raw) {
  const { conclusion } = extractAssistantSemantics([String(raw || '')]);
  return conclusion || buildTextPreview(raw, 220);
}

function extractAssistantSemantics(assistantTexts) {
  const list = Array.isArray(assistantTexts) ? assistantTexts.filter((s) => String(s || '').trim()) : [];
  if (list.length === 0) return { conclusion: '', openItems: [], firstHeading: '' };
  const lastRaw = list[list.length - 1];
  const cleaned = stripMarkdownNoise(lastRaw);

  let firstHeading = '';
  for (const rawLine of cleaned.split(/\r?\n+/)) {
    const hMatch = rawLine.trim().match(/^#{1,6}\s+(.+)$/);
    if (hMatch) {
      firstHeading = stripListPrefix(hMatch[1]).replace(/\s+/g, ' ').trim().slice(0, 42);
      if (firstHeading) break;
    }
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
  for (let i = 0; i < paragraphs.length; i += 1) {
    const para = paragraphs[i];
    if (para.length >= 8 && !/[?？]\s*$/.test(para)) {
      if (/[:：]\s*$/.test(para) && i + 1 < paragraphs.length && !/[?？]\s*$/.test(paragraphs[i + 1])) {
        conclusion = `${para} ${paragraphs[i + 1]}`.slice(0, 220);
      } else {
        conclusion = para.slice(0, 220);
      }
      break;
    }
  }
  if (!conclusion) {
    const fallbackLines = cleaned
      .split(/\r?\n+/)
      .map((l) => stripListPrefix(l).replace(/\s+/g, ' ').trim())
      .filter((l) => l && !/^#{1,6}\s/.test(l));
    const nonQuestions = sentenceChunks(fallbackLines.join(' ')).filter((s) => !/[?？]\s*$/.test(s));
    if (nonQuestions.length > 0) {
      conclusion = nonQuestions[nonQuestions.length - 1].slice(0, 220);
    } else if (fallbackLines.length > 0) {
      conclusion = fallbackLines[0].slice(0, 220);
    }
  }

  const seenOpen = new Set();
  const openItems = [];
  const rawLines = cleaned.split(/\r?\n+/);
  for (const rawLine of rawLines) {
    if (/^#{1,6}\s/.test(rawLine.trim())) continue;
    const line = stripListPrefix(rawLine).replace(/\s+/g, ' ').trim();
    if (!line) continue;
    for (const chunk of sentenceChunks(line)) {
      const q = stripListPrefix(chunk);
      if (q.length >= 4 && /[?？]\s*$/.test(q)) {
        const clipped = q.slice(0, 140);
        if (!seenOpen.has(clipped)) {
          seenOpen.add(clipped);
          openItems.push(clipped);
          if (openItems.length >= 6) break;
        }
      }
    }
    if (openItems.length >= 6) break;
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
      const curIsEmpty =
        cur &&
        cur.assistant.length === 0 &&
        cur.evidence.touchedFiles.length === 0 &&
        cur.evidence.commands.length === 0 &&
        cur.evidence.subagentCalls.length === 0 &&
        cur.evidence.swarmAdds.length === 0;
      if (curIsEmpty) {
        const curIsBare = isBareOutlineOpenText(cur.user);
        const nextIsBare = isBareOutlineOpenText(userText);
        if (curIsBare && !nextIsBare) {
          cur.user = userText;
          if (Number.isFinite(m.createdAt)) cur.createdAt = m.createdAt;
        } else if (!curIsBare && nextIsBare) {
          // Do not append bare /outline onto an unanswered real prompt
        } else if (userText && !nextIsBare) {
          cur.user = cur.user ? `${cur.user}\n${userText}` : userText;
        }
        continue;
      }
      if (cur) turns.push(cur);
      cur = {
        user: userText,
        createdAt: Number.isFinite(m.createdAt) ? m.createdAt : undefined,
        assistant: [],
        mainAssistant: [],
        wakeupAssistant: [],
        evidence: { touchedFiles: [], commands: [], subagents: [], subagentCalls: [], swarmAdds: [] }
      };
    } else if (m.role === 'assistant' && cur) {
      const text = extractMessageText(m);
      if (text) {
        cur.assistant.push(text);
        if (m.isWakeup) cur.wakeupAssistant.push(text);
        else cur.mainAssistant.push(text);
      }
      if (m.evidence && typeof m.evidence === 'object') {
        for (const f of m.evidence.touchedFiles || []) {
          if (f && !cur.evidence.touchedFiles.includes(f)) {
            cur.evidence.touchedFiles.push(f);
          }
        }
        for (const cmd of m.evidence.commands || []) {
          if (!cmd || !cmd.command) continue;
          const entry = upsertCommandEvidence(cur.evidence.commands, cmd.command, cmd.isOk);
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
        t.evidence.swarmAdds.length > 0)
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
      const mainIsInterim = lastMain.length < 260 && WAITING_STUB_RE.test(lastMain);
      chosenAssistant = hasWakeup && mainIsInterim ? t.wakeupAssistant : t.mainAssistant;
    } else if (Array.isArray(t.wakeupAssistant) && t.wakeupAssistant.length > 0) {
      chosenAssistant = t.wakeupAssistant;
    }

    const { conclusion, openItems, firstHeading } = extractAssistantSemantics(chosenAssistant);

    let finalTitle = title;
    if (FILLER_USER_TITLE_RE.test(title) && (firstHeading || conclusion)) {
      const fromConc = conclusion ? conclusion.split(/[。！？；\n]/)[0].trim() : '';
      const candidate = (firstHeading || fromConc).replace(/\s+/g, ' ').trim().slice(0, 42);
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
    if (Number.isFinite(t.createdAt)) {
      node.createdAt = t.createdAt;
    }

    const ev = t.evidence || { touchedFiles: [], commands: [], subagents: [], subagentCalls: [], swarmAdds: [] };
    node.touchedFiles = Array.from(
      new Set(
        (ev.touchedFiles || [])
          .map((f) => normalizeRelPath(String(f), roots[0] || '', roots))
          .filter(Boolean)
      )
    );
    node.commands = Array.isArray(ev.commands) ? ev.commands.slice(-12) : [];
    node.subagents = Array.isArray(ev.subagents) ? ev.subagents.slice(0, 5) : [];
    node.verifiedByCommand = node.commands.some(
      (c) => c && c.isOk && (c.verified || isVerificationCommand(c.command))
    );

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

/** Parse Antigravity `.system_generated/logs/transcript.jsonl` text into standard message objects with tool evidence & branch metadata. */
export function parseAntigravityTranscript(jsonlText, workspaceRoots = []) {
  const roots = Array.isArray(workspaceRoots) ? workspaceRoots.filter(Boolean) : [];
  const entries = [];
  let trackedToolSlots = null;
  let genericCursor = 0;

  for (const rawLine of String(jsonlText || '').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    if (KEPT_LINE_RE.test(line)) {
      let obj;
      try {
        obj = JSON.parse(line);
      } catch {
        continue;
      }
      if (!obj || typeof obj !== 'object') continue;
      if (obj.type === 'GENERIC') {
        if (trackedToolSlots && trackedToolSlots.has(genericCursor)) {
          entries.push(obj);
        } else if (trackedToolSlots && trackedToolSlots.size > 0) {
          entries.push({ type: 'GENERIC', status: 'DONE', content: '' });
        }
        genericCursor += 1;
        continue;
      }
      entries.push(obj);
      if (obj.type === 'PLANNER_RESPONSE') {
        const tcs = Array.isArray(obj.tool_calls) ? obj.tool_calls : [];
        const slots = new Set();
        for (let k = 0; k < tcs.length; k += 1) {
          if (tcs[k] && TRACKED_TOOLS.has(String(tcs[k].name || ''))) {
            slots.add(k);
          }
        }
        trackedToolSlots = slots.size > 0 ? slots : null;
        genericCursor = 0;
      } else if (obj.type === 'USER_INPUT') {
        trackedToolSlots = null;
        genericCursor = 0;
      }
    } else if (GENERIC_LINE_RE.test(line)) {
      if (trackedToolSlots && trackedToolSlots.has(genericCursor)) {
        try {
          const obj = JSON.parse(line);
          if (obj && typeof obj === 'object') entries.push(obj);
        } catch {
          entries.push({ type: 'GENERIC', status: 'DONE', content: '' });
        }
      } else if (trackedToolSlots && trackedToolSlots.size > 0) {
        entries.push({ type: 'GENERIC', status: 'DONE', content: '' });
      }
      genericCursor += 1;
    }
  }

  // Pre-pass: capture wakeup replies emitted by subagents (sender=<uuid>, excluding task-N)
  const subagentRepliesById = new Map();
  for (const obj of entries) {
    if (obj.type !== 'SYSTEM_MESSAGE' || typeof obj.content !== 'string') continue;
    const m = obj.content.match(/sender=([0-9a-f-]{8,})(?!\S*\/task-\d)[\s\S]*?\bcontent=([\s\S]*?)(?:<\/SYSTEM_MESSAGE>|$)/i);
    if (m && m[1] && m[2]) {
      const summary = summarizeSubagentContent(m[2].trim());
      if (summary) subagentRepliesById.set(m[1], summary);
    }
  }

  const messages = [];
  let hasCompletedMainReply = false;
  let sawPostReplyWakeup = false;

  for (let i = 0; i < entries.length; i += 1) {
    const obj = entries[i];
    if (obj.type === 'SYSTEM_MESSAGE') {
      if (hasCompletedMainReply && /\[Message\]|sender=/i.test(String(obj.content || ''))) {
        sawPostReplyWakeup = true;
      }
      continue;
    }
    if (obj.type === 'USER_INPUT' && obj.source === 'USER_EXPLICIT') {
      let text = typeof obj.content === 'string' ? obj.content : '';
      const reqMatch = text.match(/<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/i);
      if (reqMatch) {
        text = reqMatch[1];
      } else {
        text = text
          .replace(/<ADDITIONAL_METADATA>[\s\S]*?<\/ADDITIONAL_METADATA>/gi, '')
          .replace(/<USER_SETTINGS_CHANGE>[\s\S]*?<\/USER_SETTINGS_CHANGE>/gi, '');
      }
      text = text.trim();
      if (!text && Array.isArray(obj.media) && obj.media.length > 0) {
        text = '[图片/媒体附件]';
      }
      if (text) {
        const msg = { role: 'user', source: { kind: 'user' }, content: text };
        const parsedTs = obj.created_at ? Date.parse(obj.created_at) : NaN;
        if (Number.isFinite(parsedTs)) msg.createdAt = parsedTs;
        messages.push(msg);
        hasCompletedMainReply = false;
        sawPostReplyWakeup = false;
      }
    } else if (obj.type === 'PLANNER_RESPONSE') {
      const text = typeof obj.content === 'string' ? obj.content.trim() : '';
      const evidence = {
        touchedFiles: [],
        commands: [],
        subagents: [],
        subagentCalls: [],
        swarmAdds: []
      };
      const prAt = obj.created_at ? Date.parse(obj.created_at) : NaN;
      const toolCalls = Array.isArray(obj.tool_calls) ? obj.tool_calls : [];

      if (toolCalls.length > 0) {
        const genericSteps = [];
        for (let j = i + 1; j < entries.length; j += 1) {
          const next = entries[j];
          if (next.type === 'PLANNER_RESPONSE' || next.type === 'USER_INPUT') break;
          if (next.type === 'GENERIC') genericSteps.push(next);
        }

        for (let idx = 0; idx < toolCalls.length; idx += 1) {
          const tc = toolCalls[idx];
          if (!tc || typeof tc !== 'object') continue;
          const tcName = String(tc.name || '');
          const args = tc.args && typeof tc.args === 'object' ? tc.args : {};
          const res = genericSteps[idx];
          const resText = String((res && res.content) || '');
          const stepFailed = res && (res.status === 'ERROR' || res.status === 'FAILED');

          if (tcName === 'write_file' || tcName === 'edit_file') {
            const rawPath = unwrapTranscriptArg(args.Path ?? args.path ?? '');
            const isOk = !stepFailed && !/Encountered error/i.test(resText);
            if (rawPath && isOk) {
              const rel = normalizeRelPath(rawPath, roots[0] || '', roots);
              if (rel && !evidence.touchedFiles.includes(rel)) {
                evidence.touchedFiles.push(rel);
              }
            }
          } else if (tcName === 'run_command') {
            const rawCmd = unwrapTranscriptArg(args.CommandLine ?? args.command ?? '');
            const isOk = !stepFailed && !/Command exited with code (?:[1-9]\d*|-\d+)/i.test(resText);
            if (rawCmd) {
              const entry = upsertCommandEvidence(evidence.commands, rawCmd, isOk);
              if (entry && Number.isFinite(prAt)) entry.at = prAt;
            }
          } else if (tcName === 'invoke_subagent') {
            if (Array.isArray(args.Subagents)) {
              for (const s of args.Subagents) {
                const role = String((s && (s.Role || s.TypeName)) || 'Subagent').slice(0, 48);
                if (role && !evidence.subagents.includes(role) && evidence.subagents.length < 5) {
                  evidence.subagents.push(role);
                }
                evidence.subagentCalls.push({
                  conversationId: '',
                  role,
                  typeName: String((s && s.TypeName) || ''),
                  model: String((s && s.Model) || ''),
                  prompt: String((s && s.Prompt) || '').slice(0, 260),
                  resultSummary: '',
                  createdAt: Number.isFinite(prAt) ? prAt : Date.now()
                });
              }
            } else {
              const role = unwrapTranscriptArg(args.Role || args.TypeName || 'Subagent').slice(0, 48);
              const typeName = unwrapTranscriptArg(args.TypeName || '');
              const model = unwrapTranscriptArg(args.Model || '');
              const prompt = unwrapTranscriptArg(args.Prompt || '').slice(0, 260);
              const cidMatch = resText.match(/"conversationId"\s*:\s*"([^"]+)"/);
              const subConvId = cidMatch ? cidMatch[1] : '';
              const resultSummary = subConvId ? subagentRepliesById.get(subConvId) || '' : '';
              if (role && !evidence.subagents.includes(role) && evidence.subagents.length < 5) {
                evidence.subagents.push(role);
              }
              evidence.subagentCalls.push({
                conversationId: subConvId,
                role,
                typeName,
                model,
                prompt,
                resultSummary,
                createdAt: Number.isFinite(prAt) ? prAt : Date.now()
              });
            }
          } else if (tcName === 'swarm') {
            const action = unwrapTranscriptArg(args.action || '');
            if (action === 'add') {
              const baseName = unwrapTranscriptArg(args.name || '');
              const model = unwrapTranscriptArg(args.model || '');
              const brief = unwrapTranscriptArg(args.brief || '').slice(0, 260);
              if (baseName) {
                evidence.swarmAdds.push({
                  name: baseName,
                  model,
                  brief,
                  createdAt: Number.isFinite(prAt) ? prAt : Date.now()
                });
              }
            }
          }
        }
      }

      const isWakeup = sawPostReplyWakeup;
      if (text && toolCalls.length === 0 && !sawPostReplyWakeup) {
        hasCompletedMainReply = true;
      }

      const hasEvidence =
        evidence.touchedFiles.length > 0 ||
        evidence.commands.length > 0 ||
        evidence.subagents.length > 0 ||
        evidence.subagentCalls.length > 0 ||
        evidence.swarmAdds.length > 0;
      if (text || hasEvidence) {
        const msg = { role: 'assistant', source: { kind: 'model' }, content: text };
        if (isWakeup) msg.isWakeup = true;
        if (hasEvidence) msg.evidence = evidence;
        messages.push(msg);
      }
    }
  }
  return messages;
}
