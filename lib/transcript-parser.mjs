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
        turnStatus: '',
        assistant: [],
        mainAssistant: [],
        wakeupAssistant: [],
        evidence: { touchedFiles: [], commands: [], subagents: [], subagentCalls: [], swarmAdds: [] }
      };
    } else if (m.role === 'assistant' && cur) {
      if (m.turnStatus) cur.turnStatus = String(m.turnStatus);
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
    if (t.turnStatus) {
      node.status = t.turnStatus;
    }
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

const CODEX_BOILERPLATE_PREFIX_RE =
  /^\s*(?:#\s*AGENTS\.md instructions for\b|<environment_context\b|<app-context\b|<collaboration_mode\b|<turn_aborted\b|<INSTRUCTIONS\b|<permissions instructions\b|<skill\b|<system-reminder\b|<developer_instructions\b)/i;

export function unwrapShellCommand(rawCmd) {
  let s = String(rawCmd || '').trim();
  const m = s.match(/^(?:\/bin\/|\/usr\/bin\/)?(?:zsh|bash|sh)\s+-[a-z]*c\s+([\s\S]+)$/);
  if (m) {
    const inner = m[1].trim();
    if (inner.length >= 2 && inner.startsWith("'") && inner.endsWith("'")) {
      s = inner.slice(1, -1).replace(/'\\''/g, "'");
    } else if (inner.length >= 2 && inner.startsWith('"') && inner.endsWith('"')) {
      s = inner.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, '\\');
    } else {
      s = inner;
    }
  }
  return s.trim();
}

export function isCodexBoilerplateUserText(text) {
  const s = String(text || '').trim();
  if (!s) return true;
  if (CODEX_BOILERPLATE_PREFIX_RE.test(s)) return true;
  if (/^\s*<recommended_skills\b/i.test(s)) return true;
  return false;
}

const CODEX_LIMIT_ERROR_RE =
  /usage limit|rate[_\s-]?limit|session_budget_exceeded|agent_limit_reached|hit your .* limit|quota/i;

export function mapCodexTurnStatus(rawStatus, errorJson = null) {
  const s = String(rawStatus || '').trim().toLowerCase();
  if (!s || s === 'completed' || s === 'done') return '';
  if (s === 'inprogress' || s === 'in_progress' || s === 'running') return 'DOING';
  if (s === 'interrupted' || s === 'aborted' || s === 'cancelled' || s === 'canceled') return 'PAUSED';
  if (s === 'failed' || s === 'error') {
    const errText =
      typeof errorJson === 'string'
        ? errorJson
        : errorJson && typeof errorJson === 'object'
          ? JSON.stringify(errorJson)
          : '';
    return CODEX_LIMIT_ERROR_RE.test(errText) ? 'HITLIMIT' : 'ERRORED';
  }
  return '';
}

function normalizeCodexItemType(rawType) {
  const t = String(rawType || '').trim();
  if (!t) return '';
  const map = {
    UserMessage: 'userMessage',
    AgentMessage: 'agentMessage',
    FileChange: 'fileChange',
    CommandExecution: 'commandExecution',
    McpToolCall: 'mcpToolCall',
    CollabAgentToolCall: 'collabAgentToolCall',
    collab_agent_tool_call: 'collabAgentToolCall',
    SubAgentActivity: 'subAgentActivity',
    sub_agent_activity: 'subAgentActivity',
    Plan: 'plan',
    EnteredReviewMode: 'enteredReviewMode',
    ExitedReviewMode: 'exitedReviewMode'
  };
  return map[t] || t;
}

function upsertSubagentCall(list, patch) {
  if (!patch || !patch.conversationId) return;
  const cid = String(patch.conversationId).trim();
  if (!cid) return;
  let existing = list.find((x) => x && x.conversationId === cid);
  if (!existing) {
    existing = { conversationId: cid };
    list.push(existing);
  }
  if (patch.tool && !existing.tool) existing.tool = String(patch.tool).trim();
  if (patch.brief && !existing.brief) existing.brief = String(patch.brief).trim().slice(0, 260);
  if (patch.agentPath && !existing.agentPath) existing.agentPath = String(patch.agentPath).trim();
  if (patch.agentStatus) existing.agentStatus = String(patch.agentStatus).trim();
  if (patch.agentSummary) existing.agentSummary = String(patch.agentSummary).trim().slice(0, 220);
}

function extractCodexContentText(content) {
  if (typeof content === 'string') return { text: content.trim(), hasMedia: false };
  if (!Array.isArray(content)) return { text: '', hasMedia: false };
  const parts = [];
  let hasMedia = false;
  for (const block of content) {
    if (!block || typeof block !== 'object') continue;
    const bt = String(block.type || '');
    if (bt === 'text' || bt === 'input_text' || bt === 'output_text') {
      const txt = typeof block.text === 'string' ? block.text.trim() : '';
      if (txt && !isCodexBoilerplateUserText(txt)) parts.push(txt);
    } else if (bt === 'image' || bt === 'input_image' || bt === 'local_image' || bt === 'localImage') {
      hasMedia = true;
    }
  }
  return { text: parts.join('\n').trim(), hasMedia };
}

function parseMaybeJson(val) {
  if (val && typeof val === 'object') return val;
  if (typeof val !== 'string') return null;
  try {
    return JSON.parse(val);
  } catch {
    return null;
  }
}

function collectPatchPaths(rawPatch) {
  const paths = [];
  const text = String(rawPatch || '');
  const re = /^\*\*\*\s+(?:Add|Update|Delete)\s+File:\s+(.+?)\s*$/gm;
  let m;
  while ((m = re.exec(text)) !== null) {
    if (m[1]) paths.push(m[1].trim());
  }
  return paths;
}

export function cleanCodexUserText(raw) {
  let s = String(raw || '');
  if (!s.trim()) return '';

  // Convert interactive question-reply XML blocks to concise human-readable answers
  s = s.replace(
    /<send_user_message_question_reply>([\s\S]*?)<\/send_user_message_question_reply>/gi,
    (_m, inner) => {
      const trimmed = String(inner || '').trim();
      if (!trimmed) return '';
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          const answers = [];
          for (const item of parsed) {
            if (!item || typeof item !== 'object') continue;
            let ans = '';
            if (typeof item.answer === 'string') {
              ans = item.answer.trim();
            } else if (Array.isArray(item.answer)) {
              ans = item.answer.map((x) => String(x || '').trim()).filter(Boolean).join('、');
            }
            if (!ans && typeof item.question === 'string') {
              ans = item.question.trim();
            }
            if (ans) answers.push(ans);
          }
          return answers.join('；');
        }
      } catch {
        // Fall through to tag stripping
      }
      return trimmed.replace(/\s+/g, ' ');
    }
  );

  // Strip Codex file/image attachment wrapper, keeping any prefix text + "## My request:" body
  const reqMatch = s.match(
    /^([\s\S]*?)(?:^|\n)#\s*Files mentioned by the user:[\s\S]*?\n##\s*My request:\s*\n?([\s\S]*)$/i
  );
  if (reqMatch) {
    const before = String(reqMatch[1] || '').trim();
    const after = String(reqMatch[2] || '').trim();
    s = [before, after].filter(Boolean).join('\n');
  }

  // Remove any leftover stray tags
  s = s.replace(/<\/?send_user_message_question_reply>/gi, '');
  return s.trim();
}

/**
 * Parse ordered Codex `thread_items` rows (from `thread_history_1.sqlite` or normalized `item_completed` events)
 * into standard Outline Sidebar messages compatible with `buildNodesFromMessages`.
 */
export function parseCodexThreadItems(rows = [], workspaceRoots = [], turnStatusMap = null) {
  const roots = Array.isArray(workspaceRoots) ? workspaceRoots.filter(Boolean) : [];
  const list = Array.isArray(rows) ? rows : [];
  if (list.length === 0) return [];

  const segments = [];
  let curSeg = null;

  for (const row of list) {
    if (!row || typeof row !== 'object') continue;
    const item = parseMaybeJson(row.item ?? row.item_json);
    if (!item || typeof item !== 'object') continue;
    const itemType = normalizeCodexItemType(row.itemType || row.item_type || item.type);
    if (!itemType) continue;

    const turnId = String(row.turnId || row.turn_id || '').trim();
    const createdAtMs = Number(row.createdAtMs ?? row.created_at_ms);
    if (itemType === 'userMessage') {
      const { text, hasMedia } = extractCodexContentText(item.content);
      const cleaned = cleanCodexUserText(text);
      const hadImageWrapper = /Image attachment:\s*true/i.test(text);
      const resolved = cleaned || (hasMedia || hadImageWrapper ? '[图片/媒体附件]' : '');
      if (!resolved || isCodexBoilerplateUserText(resolved)) continue;
      curSeg = {
        turnId,
        userText: resolved,
        userAt: Number.isFinite(createdAtMs) ? createdAtMs : undefined,
        commentaryTexts: [],
        planTexts: [],
        finalTexts: [],
        evidence: {
          touchedFiles: [],
          commands: [],
          subagents: [],
          subagentCalls: [],
          swarmAdds: []
        }
      };
      segments.push(curSeg);
      continue;
    }

    if (!curSeg) continue;
    if (turnId && !curSeg.turnId) curSeg.turnId = turnId;
    const evidence = curSeg.evidence;

    if (itemType === 'agentMessage') {
      const rawText = typeof item.text === 'string'
        ? item.text.trim()
        : extractCodexContentText(item.content).text;
      if (!rawText) continue;
      if (item.phase === 'commentary') curSeg.commentaryTexts.push(rawText);
      else curSeg.finalTexts.push(rawText);
    } else if (itemType === 'plan') {
      const planText = typeof item.text === 'string'
        ? item.text.trim()
        : typeof item.plan === 'string'
          ? item.plan.trim()
          : extractCodexContentText(item.content).text;
      if (planText) curSeg.planTexts.push(planText);
    } else if (itemType === 'exitedReviewMode') {
      const revText = typeof item.review === 'string'
        ? item.review.trim()
        : typeof item.text === 'string'
          ? item.text.trim()
          : '';
      if (revText) curSeg.finalTexts.push(revText);
    } else if (itemType === 'fileChange') {
      const st = String(item.status || '').toLowerCase();
      if (st === 'failed' || st === 'declined' || st === 'error') continue;
      const changes = Array.isArray(item.changes) ? item.changes : [];
      for (const c of changes) {
        const rawPath = (c && (c.path || c.move_path || c.movePath)) || '';
        if (!rawPath) continue;
        const rel = normalizeRelPath(String(rawPath), roots[0] || '', roots);
        if (rel && !evidence.touchedFiles.includes(rel)) {
          evidence.touchedFiles.push(rel);
        }
      }
    } else if (itemType === 'commandExecution') {
      const cmd = unwrapShellCommand(item.command || '');
      if (!cmd) continue;
      const st = String(item.status || '').toLowerCase();
      const exitCode = item.exitCode ?? item.exit_code;
      const isOk =
        st !== 'failed' &&
        st !== 'error' &&
        st !== 'declined' &&
        (exitCode === 0 || exitCode === null || exitCode === undefined);
      const cmdEntry = upsertCommandEvidence(evidence.commands, cmd, isOk);
      if (cmdEntry && Number.isFinite(createdAtMs)) cmdEntry.at = createdAtMs;
    } else if (itemType === 'collabAgentToolCall') {
      const tool = String(item.tool || '').trim();
      const prompt = String(item.prompt || '').trim().slice(0, 260);
      const rawReceivers = Array.isArray(item.receiverThreadIds)
        ? item.receiverThreadIds
        : Array.isArray(item.receiver_thread_ids)
          ? item.receiver_thread_ids
          : [];
      const agentsStates =
        item.agentsStates && typeof item.agentsStates === 'object'
          ? item.agentsStates
          : item.agents_states && typeof item.agents_states === 'object'
            ? item.agents_states
            : {};
      const ids = Array.from(new Set([...rawReceivers, ...Object.keys(agentsStates)].map((x) => String(x || '').trim()).filter(Boolean)));
      for (const cid of ids) {
        const stRaw = agentsStates[cid];
        const agentStatus =
          typeof stRaw === 'string'
            ? stRaw
            : stRaw && typeof stRaw === 'object'
              ? String(stRaw.status || stRaw.state || '')
              : '';
        const agentSummary =
          stRaw && typeof stRaw === 'object'
            ? String(stRaw.message || stRaw.summary || stRaw.output || '').trim().slice(0, 220)
            : '';
        upsertSubagentCall(evidence.subagentCalls, {
          conversationId: cid,
          tool,
          brief: prompt,
          agentStatus,
          agentSummary
        });
        const label = String(tool || cid.slice(0, 8)).slice(0, 48);
        if (label && !evidence.subagents.includes(label) && evidence.subagents.length < 5) {
          evidence.subagents.push(label);
        }
      }
    } else if (itemType === 'subAgentActivity') {
      const cid = String(item.agentThreadId || item.agent_thread_id || '').trim();
      const agentPath = String(item.agentPath || item.agent_path || '').trim();
      if (cid) {
        upsertSubagentCall(evidence.subagentCalls, { conversationId: cid, agentPath });
        const label = (agentPath.split('/').filter(Boolean).pop() || cid.slice(0, 8)).slice(0, 48);
        if (label && !evidence.subagents.includes(label) && evidence.subagents.length < 5) {
          evidence.subagents.push(label);
        }
      }
    } else if (itemType === 'mcpToolCall') {
      const srv = String(item.server || '');
      const tool = String(item.tool || '');
      if (srv === 'outline-sidebar' || tool.startsWith('outline_')) continue;
      if (/spawn_agent|invoke_subagent/i.test(tool)) {
        const args = item.arguments && typeof item.arguments === 'object' ? item.arguments : {};
        const role = String(args.role || args.Role || args.nickname || args.agent_type || tool).slice(0, 48);
        if (role && !evidence.subagents.includes(role) && evidence.subagents.length < 5) {
          evidence.subagents.push(role);
        }
      }
    }
  }

  // Only the LAST segment sharing a Codex turn_id owns the turn's terminal/live status
  const lastIdxByTurnId = new Map();
  if (turnStatusMap) {
    for (let i = 0; i < segments.length; i += 1) {
      if (segments[i].turnId) lastIdxByTurnId.set(segments[i].turnId, i);
    }
  }

  const getTurnStatus = (tid) => {
    if (!turnStatusMap || !tid) return '';
    const entry =
      turnStatusMap instanceof Map ? turnStatusMap.get(tid) : turnStatusMap[tid];
    if (!entry) return '';
    if (typeof entry === 'string') return mapCodexTurnStatus(entry) || entry;
    return mapCodexTurnStatus(entry.status, entry.errorJson ?? entry.error_json);
  };

  const messages = [];
  for (let sIdx = 0; sIdx < segments.length; sIdx += 1) {
    const seg = segments[sIdx];
    const userMsg = { role: 'user', source: { kind: 'user' }, content: seg.userText };
    if (Number.isFinite(seg.userAt)) userMsg.createdAt = seg.userAt;
    messages.push(userMsg);

    const hasEvidence =
      seg.evidence.touchedFiles.length > 0 ||
      seg.evidence.commands.length > 0 ||
      seg.evidence.subagents.length > 0 ||
      seg.evidence.subagentCalls.length > 0;

    const turnStatus =
      seg.turnId && lastIdxByTurnId.get(seg.turnId) === sIdx ? getTurnStatus(seg.turnId) : '';

    // Emit commentary -> plan -> final_answer so final_answer wins when present,
    // and plan turns without a separate final_answer retain their plan summary.
    const orderedReplies = [...seg.commentaryTexts, ...seg.planTexts, ...seg.finalTexts];
    if (orderedReplies.length === 0) {
      if (hasEvidence || turnStatus) {
        const msg = { role: 'assistant', source: { kind: 'model' }, content: '' };
        if (hasEvidence) msg.evidence = seg.evidence;
        if (turnStatus) msg.turnStatus = turnStatus;
        messages.push(msg);
      }
    } else {
      for (let i = 0; i < orderedReplies.length; i += 1) {
        const msg = { role: 'assistant', source: { kind: 'model' }, content: orderedReplies[i] };
        if (i === orderedReplies.length - 1) {
          if (hasEvidence) msg.evidence = seg.evidence;
          if (turnStatus) msg.turnStatus = turnStatus;
        }
        messages.push(msg);
      }
    }
  }

  return messages;
}

/**
 * Parse a Codex `sessions/<date>/rollout-*.jsonl` file into standard Outline Sidebar messages.
 * Prefers structured `event_msg:item_completed` records; falls back to legacy `response_item` records.
 */
export function parseCodexRolloutJsonl(jsonlText, workspaceRoots = []) {
  const roots = Array.isArray(workspaceRoots) ? workspaceRoots.filter(Boolean) : [];
  const rawLines = String(jsonlText || '').split(/\r?\n/);
  const completedRows = [];
  const parsedEntries = [];

  for (const rawLine of rawLines) {
    const line = rawLine.trim();
    if (!line) continue;
    let obj;
    try {
      obj = JSON.parse(line);
    } catch {
      continue;
    }
    if (!obj || typeof obj !== 'object') continue;
    parsedEntries.push(obj);
    if (obj.type === 'event_msg' && obj.payload && obj.payload.type === 'item_completed' && obj.payload.item) {
      const it = obj.payload.item;
      const itemType = normalizeCodexItemType(it.type);
      if (
        [
          'userMessage',
          'agentMessage',
          'fileChange',
          'commandExecution',
          'mcpToolCall',
          'collabAgentToolCall',
          'subAgentActivity',
          'plan',
          'exitedReviewMode'
        ].includes(itemType)
      ) {
        completedRows.push({
          turnId: obj.payload.turn_id || '',
          itemType,
          item: it,
          createdAtMs: Number(obj.payload.started_at_ms ?? obj.payload.completed_at_ms) || (obj.timestamp ? Date.parse(obj.timestamp) : undefined)
        });
      }
    }
  }

  if (completedRows.length > 0) {
    return parseCodexThreadItems(completedRows, roots);
  }

  // Legacy rollout fallback (no event_msg:item_completed records)
  const messages = [];
  const toolOutputs = new Map();
  for (const obj of parsedEntries) {
    if (obj.type === 'response_item' && obj.payload && (obj.payload.type === 'custom_tool_call_output' || obj.payload.type === 'function_call_output')) {
      const cid = String(obj.payload.call_id || '');
      if (cid) toolOutputs.set(cid, String(obj.payload.output || ''));
    }
  }

  for (const obj of parsedEntries) {
    if (obj.type !== 'response_item' || !obj.payload) continue;
    const p = obj.payload;
    const ts = obj.timestamp ? Date.parse(obj.timestamp) : NaN;
    if (p.type === 'message' && p.role === 'user') {
      const { text, hasMedia } = extractCodexContentText(p.content);
      const cleaned = cleanCodexUserText(text);
      const hadImageWrapper = /Image attachment:\s*true/i.test(text);
      const resolved = cleaned || (hasMedia || hadImageWrapper ? '[图片/媒体附件]' : '');
      if (resolved && !isCodexBoilerplateUserText(resolved)) {
        const msg = { role: 'user', source: { kind: 'user' }, content: resolved };
        if (Number.isFinite(ts)) msg.createdAt = ts;
        messages.push(msg);
      }
    } else if (p.type === 'message' && p.role === 'assistant') {
      const { text } = extractCodexContentText(p.content);
      if (text) {
        messages.push({ role: 'assistant', source: { kind: 'model' }, content: text });
      }
    } else if (p.type === 'custom_tool_call') {
      const name = String(p.name || '');
      const input = String(p.input || '');
      const out = toolOutputs.get(String(p.call_id || '')) || '';
      const isOk = !/exit(?:ed with)?\s+code\s*(?::|=)?\s*(?:[1-9]\d*|-\d+)/i.test(out);
      if (name === 'apply_patch') {
        const files = collectPatchPaths(input)
          .map((fp) => normalizeRelPath(fp, roots[0] || '', roots))
          .filter(Boolean);
        if (files.length > 0 && isOk) {
          messages.push({
            role: 'assistant',
            source: { kind: 'model' },
            content: '',
            evidence: { touchedFiles: files, commands: [], subagents: [] }
          });
        }
      } else if (name === 'exec' && input.trim()) {
        const cmds = [];
        const cmdEntry = upsertCommandEvidence(cmds, unwrapShellCommand(input), isOk);
        if (cmdEntry && Number.isFinite(ts)) cmdEntry.at = ts;
        if (cmds.length > 0) {
          messages.push({
            role: 'assistant',
            source: { kind: 'model' },
            content: '',
            evidence: { touchedFiles: [], commands: cmds, subagents: [] }
          });
        }
      }
    }
  }
  return messages;
}
