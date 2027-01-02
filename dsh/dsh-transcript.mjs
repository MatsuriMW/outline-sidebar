import {
  extractMessageText,
  isRealUserMessage,
  normalizeRelPath,
  upsertCommandEvidence
} from '../lib/outline-core.mjs';
import {
  extractCommandFailureHint,
  extractScoredThinkingCues,
  extractStructuredQuestionDecisions
} from '../lib/extraction-signals.mjs';

const FILE_EDIT_TOOL_RE = /^(write|edit|multi_edit|apply_patch|write_file|edit_file)$/i;
const STR_REPLACE_EDITOR_MUTATING_CMDS = new Set(['create', 'str_replace', 'insert']);
const SHELL_TOOL_RE = /^(bash|pwsh|shell|run_command|exec)$/i;
const SUBAGENT_TOOL_RE = /^(subagent|task|delegate|invoke_subagent|agent_team)$/i;

/**
 * Single source of truth for classifying DSH tool calls across transcript parsing
 * and real-time `tools/result` observation.
 */
export function classifyDshToolCall(toolName, rawArgs) {
  const name = String(toolName || '');
  if (!name || name.startsWith('outline_')) return { kind: 'ignore' };
  if (/^str_replace_editor$/i.test(name)) {
    const args = parseToolArgs(rawArgs);
    const editorCmd = String(args.command || '').trim().toLowerCase();
    if (!STR_REPLACE_EDITOR_MUTATING_CMDS.has(editorCmd)) return { kind: 'ignore' };
    return { kind: 'file_edit', filePath: String(args.path || ''), args };
  }
  if (/^ask_user_question$/i.test(name)) {
    return { kind: 'ask_user', args: parseToolArgs(rawArgs) };
  }
  if (FILE_EDIT_TOOL_RE.test(name)) {
    const args = parseToolArgs(rawArgs);
    return {
      kind: 'file_edit',
      filePath: String(args.file_path || args.filePath || args.path || args.Path || ''),
      args
    };
  }
  if (SHELL_TOOL_RE.test(name)) {
    const args = parseToolArgs(rawArgs);
    return {
      kind: 'shell',
      command: String(args.command || args.CommandLine || args.cmd || ''),
      args
    };
  }
  if (SUBAGENT_TOOL_RE.test(name)) {
    return { kind: 'subagent', args: parseToolArgs(rawArgs) };
  }
  return { kind: 'ignore' };
}

function mapDshAnswersForDecisions(answers) {
  if (!Array.isArray(answers)) return [];
  const out = [];
  for (const entry of answers) {
    if (!entry || typeof entry !== 'object') continue;
    const rawSelected = Array.isArray(entry.selected)
      ? entry.selected
      : typeof entry.selected === 'string' && entry.selected.trim()
        ? [entry.selected]
        : [];
    const combined = rawSelected.map((s) => String(s || '').trim()).filter(Boolean);
    const custom = typeof entry.custom === 'string' ? entry.custom.trim() : '';
    if (custom && !combined.includes(custom)) combined.push(custom);
    if (combined.length === 0) continue;
    out.push({
      id: String(entry.id || ''),
      answer: combined.length === 1 ? combined[0] : combined
    });
  }
  return out;
}

function parsePendingQuestionReply(msg) {
  if (!msg || msg.role !== 'user') return null;
  const text = extractMessageText(msg).trim();
  if (!text || (!text.startsWith('{') && !(msg.source && msg.source.kind === 'user-question-reply'))) {
    return null;
  }
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.kind !== 'answer_to_pending_question' || !parsed.callId) return null;
    return {
      callId: String(parsed.callId),
      questions: Array.isArray(parsed.questions) ? parsed.questions : [],
      answers: Array.isArray(parsed.answers) ? parsed.answers : []
    };
  } catch {
    return null;
  }
}

function parseAskUserToolResult(resText) {
  const raw = String(resText || '').trim();
  if (!raw) return { isPending: false, answers: null };
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { isPending: false, answers: null };
    const isPending = Boolean(
      parsed.pending ||
      parsed.pendingNotice ||
      (typeof parsed.message === 'string' &&
        /answer_to_pending_question|No answer batch arrived before the timeout/i.test(parsed.message))
    );
    return {
      isPending,
      answers: Array.isArray(parsed.answers) ? parsed.answers : null
    };
  } catch {
    return { isPending: false, answers: null };
  }
}

function parseToolArgs(raw) {
  if (raw && typeof raw === 'object') return raw;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }
  return {};
}

function basenameOf(p) {
  return String(p || '').split(/[\\/]/).pop() || String(p || '');
}

function extractUsageTokens(usage) {
  if (!usage || typeof usage !== 'object') return 0;
  const total = Number(usage.totalTokens);
  if (Number.isFinite(total) && total > 0) return Math.round(total);
  const sum =
    (Number(usage.inputTokens) || 0) +
    (Number(usage.cacheReadTokens) || 0) +
    (Number(usage.cacheWriteTokens) || 0) +
    (Number(usage.outputTokens) || 0);
  return sum > 0 ? Math.round(sum) : 0;
}

/**
 * Parse DSH derived messages plus optional `snapshotEvents()` into standard messages
 * and Harness signals (`compactions`, `contextUsage`, `pendingGateReason`).
 */
export function parseDshMessagesWithSignals(messages = [], workspaceRoots = [], events = []) {
  const roots = Array.isArray(workspaceRoots) ? workspaceRoots.filter(Boolean) : [];
  const msgList = Array.isArray(messages) ? messages : [];
  const evList = Array.isArray(events) ? events : [];
  const toolResults = new Map();
  const userTimes = new Map();
  const userSeqsById = new Map();
  const assistantTimes = new Map();
  const compactionEvents = [];
  const approvalAsked = [];
  const approvalDecidedIds = new Set();
  const deliverablesEvents = [];
  const todoEvents = [];
  const terminalStateEvents = [];
  const assistantEvSeqs = [];
  let contextWindow = 0;
  let latestUsedTokens = 0;
  let lastEventTime = 0;

  for (const ev of evList) {
    if (!ev || typeof ev !== 'object') continue;
    const evTime = Number.isFinite(ev.time) ? ev.time : NaN;
    if (Number.isFinite(evTime) && evTime > lastEventTime) lastEventTime = evTime;
    const evSeq = Number.isFinite(ev.seq) ? ev.seq : NaN;
    const data = ev.data && typeof ev.data === 'object' ? ev.data : {};

    if (ev.type === 'tool/result') {
      const msg = data.message && typeof data.message === 'object' ? data.message : {};
      const cid = msg.toolCallId || (msg.source && msg.source.callId) || data.callId || '';
      if (cid) {
        toolResults.set(String(cid), {
          isError: Boolean(data.isError || msg.isError),
          text: extractMessageText(msg),
          time: evTime
        });
      }
    } else if (ev.type === 'user/message' && data.id) {
      const uid = String(data.id);
      if (Number.isFinite(evTime)) userTimes.set(uid, evTime);
      if (Number.isFinite(evSeq)) userSeqsById.set(uid, evSeq);
    } else if (ev.type === 'assistant/message') {
      if (data.message && data.message.id && Number.isFinite(evTime)) {
        assistantTimes.set(String(data.message.id), evTime);
      }
      if (Number.isFinite(evSeq)) assistantEvSeqs.push(evSeq);
      const tok = extractUsageTokens(data.usage);
      if (tok > 0) latestUsedTokens = tok;
    } else if (
      ev.type === 'turn/aborted' ||
      ev.type === 'run/aborted' ||
      ev.type === 'turn/cancelled'
    ) {
      terminalStateEvents.push({
        seq: evSeq,
        status: 'PAUSED',
        reason: ''
      });
    } else if (
      ev.type === 'turn/failed' ||
      ev.type === 'turn/error' ||
      ev.type === 'run/error' ||
      ev.type === 'stream/error'
    ) {
      const rawErr = data.error || data.message || data.reason || '执行出错';
      const errStr = typeof rawErr === 'object' ? (rawErr.message || rawErr.code || '执行出错') : String(rawErr);
      terminalStateEvents.push({
        seq: evSeq,
        status: 'ERRORED',
        reason: errStr.split(/\r?\n/)[0].trim().slice(0, 120) || '执行出错'
      });
    } else if (ev.type === 'request/context') {
      const cw = Number(data.contextWindow);
      if (Number.isFinite(cw) && cw > 0) contextWindow = Math.round(cw);
    } else if (ev.type === 'compaction/summary') {
      compactionEvents.push({
        id: String(data.compactionId || `cp-${compactionEvents.length + 1}`),
        seq: evSeq,
        time: evTime,
        shadowedEnd: data.shadowedRange && Number.isFinite(Number(data.shadowedRange.end))
          ? Number(data.shadowedRange.end)
          : NaN
      });
    } else if (ev.type === 'approval/asked' && data.id) {
      approvalAsked.push({
        id: String(data.id),
        toolName: String(data.toolName || ''),
        callId: String(data.callId || ''),
        reason: String(data.reason || '').trim(),
        seq: evSeq,
        time: evTime
      });
    } else if (ev.type === 'approval/decided' && data.id) {
      approvalDecidedIds.add(String(data.id));
    } else if (ev.type === 'deliverables/presented' && Array.isArray(data.files) && data.files.length > 0) {
      deliverablesEvents.push({
        turn: Number(data.turn) || 0,
        seq: evSeq,
        files: data.files
      });
    } else if (ev.type === 'todo/write' && Array.isArray(data.todos) && data.todos.length > 0) {
      todoEvents.push({
        seq: evSeq,
        todos: data.todos
      });
    }
  }

  for (const m of msgList) {
    if (!m || m.role !== 'tool') continue;
    const cid = m.toolCallId || (m.source && m.source.callId) || '';
    if (!cid) continue;
    const prev = toolResults.get(String(cid));
    toolResults.set(String(cid), {
      isError: Boolean(m.isError || (prev && prev.isError)),
      text: extractMessageText(m) || (prev && prev.text) || '',
      time: prev && Number.isFinite(prev.time) ? prev.time : NaN
    });
  }

  // Pre-pass timed ask_user_question follow-up replies keyed by callId
  const pendingQuestionReplies = new Map();
  for (const m of msgList) {
    const reply = parsePendingQuestionReply(m);
    if (reply) pendingQuestionReplies.set(reply.callId, reply);
  }

  // Track real user turns and their event seq for accurate compaction/artifact/approval alignment
  const realUserTurns = [];
  const callIdToTurnIdx = new Map();
  const unresolvedAskUserGates = [];
  const out = [];

  for (const m of msgList) {
    if (!m || typeof m !== 'object') continue;
    if (m.role === 'user') {
      if (parsePendingQuestionReply(m)) continue;
      const ts = (m.id && userTimes.get(String(m.id))) || (Number.isFinite(m.createdAt) ? m.createdAt : NaN);
      const seq = m.id && userSeqsById.has(String(m.id)) ? userSeqsById.get(String(m.id)) : NaN;
      let userObj = m;
      if (Number.isFinite(ts) || Number.isFinite(seq)) {
        userObj = {
          ...m,
          ...(Number.isFinite(ts) ? { createdAt: ts } : {}),
          ...(Number.isFinite(seq) ? { turnSeq: seq } : {})
        };
      }
      out.push(userObj);
      if (isRealUserMessage(userObj)) {
        realUserTurns.push({ turn: realUserTurns.length + 1, seq, msgIdx: out.length - 1 });
      }
      continue;
    }
    if (m.role !== 'assistant') continue;

    const text = extractMessageText(m);
    const ts =
      (m.id && assistantTimes.get(String(m.id))) || (Number.isFinite(m.createdAt) ? m.createdAt : NaN);
    const reasoningRaw = [];
    for (const topKey of ['thinking', 'reasoning', 'reasoning_content']) {
      if (m[topKey]) reasoningRaw.push(m[topKey]);
    }
    const toolBlocks = [];
    if (Array.isArray(m.content)) {
      for (const b of m.content) {
        if (!b || typeof b !== 'object') continue;
        if (b.type === 'tool-call' || b.type === 'tool_use') {
          toolBlocks.push(b);
        } else if (b.type === 'thinking' || b.type === 'reasoning' || b.type === 'reasoning_content') {
          const piece = b.thinking || b.reasoning || b.reasoning_content || b.text || b.summary;
          if (piece) reasoningRaw.push(piece);
        }
      }
    }
    const reasoningPreview = reasoningRaw.length > 0
      ? extractScoredThinkingCues(reasoningRaw, { maxCues: 2, maxChars: 260 })
      : '';
    if (Array.isArray(m.tool_calls)) {
      for (const tc of m.tool_calls) {
        if (tc && typeof tc === 'object') toolBlocks.push(tc);
      }
    }

    const evidence = {
      touchedFiles: [],
      commands: [],
      subagents: [],
      subagentCalls: [],
      swarmAdds: [],
      artifacts: [],
      decisionChoices: []
    };

    for (const tc of toolBlocks) {
      const tcName = String(tc.name || '');
      const classified = classifyDshToolCall(tcName, tc.arguments ?? tc.input ?? tc.args);
      if (classified.kind === 'ignore') continue;
      const args = classified.args;
      const cid = String(tc.id || tc.callId || '');
      const turnIdx = realUserTurns.length - 1;
      if (cid && turnIdx >= 0) {
        callIdToTurnIdx.set(cid, turnIdx);
      }
      const res = cid ? toolResults.get(cid) : undefined;
      const isOk = !(res && res.isError);

      if (classified.kind === 'ask_user') {
        const questions = Array.isArray(args.questions) ? args.questions : [];
        const summary = String(
          (questions[0] && (questions[0].question || questions[0].header)) || '等待用户回答'
        ).trim().slice(0, 120);
        const pushDecisions = (qs, ansList) => {
          const mapped = mapDshAnswersForDecisions(ansList);
          if (mapped.length === 0) return;
          const choices = extractStructuredQuestionDecisions(qs, mapped);
          for (const dc of choices) {
            if (!dc || !dc.chosen) continue;
            const dup = evidence.decisionChoices.some((x) => x.question === dc.question && x.chosen === dc.chosen);
            if (!dup && evidence.decisionChoices.length < 4) {
              evidence.decisionChoices.push(dc);
            }
          }
        };
        if (!res) {
          if (turnIdx >= 0) unresolvedAskUserGates.push({ turnIdx, reason: summary });
        } else if (!res.isError) {
          const parsedRes = parseAskUserToolResult(res.text);
          if (parsedRes.isPending) {
            const reply = cid ? pendingQuestionReplies.get(cid) : null;
            if (reply) {
              pushDecisions(questions.length > 0 ? questions : reply.questions, reply.answers);
            } else if (turnIdx >= 0) {
              unresolvedAskUserGates.push({ turnIdx, reason: summary });
            }
          } else if (Array.isArray(parsedRes.answers)) {
            pushDecisions(questions, parsedRes.answers);
          }
        }
      } else if (classified.kind === 'file_edit') {
        if (classified.filePath && isOk) {
          const rel = normalizeRelPath(classified.filePath, roots[0] || '', roots);
          if (rel && !evidence.touchedFiles.includes(rel)) {
            evidence.touchedFiles.push(rel);
          }
        }
      } else if (classified.kind === 'shell') {
        if (classified.command) {
          const cmdOk =
            isOk && !/exit(?:ed)? with code (?:[1-9]\d*|-\d+)/i.test((res && res.text) || '');
          const entry = upsertCommandEvidence(evidence.commands, classified.command, cmdOk, {
            failureHint: !cmdOk ? extractCommandFailureHint((res && res.text) || '') : ''
          });
          if (entry && res && Number.isFinite(res.time)) entry.at = res.time;
          else if (entry && Number.isFinite(ts)) entry.at = ts;
        }
      } else if (classified.kind === 'subagent') {
        const name = String(args.name || '').trim();
        const role = String(name || args.role || args.description || args.preset || 'subagent').slice(0, 48);
        const prompt = String(args.prompt || args.description || '').slice(0, 260);
        const model = String(args.model || '');
        if (role && !evidence.subagents.includes(role) && evidence.subagents.length < 5) {
          evidence.subagents.push(role);
        }
        evidence.subagentCalls.push({
          sessionId: '',
          conversationId: '',
          name,
          role,
          model,
          prompt,
          resultSummary: '',
          createdAt: Number.isFinite(ts) ? ts : Date.now()
        });
      }
    }

    const hasEvidence =
      evidence.touchedFiles.length > 0 ||
      evidence.commands.length > 0 ||
      evidence.subagents.length > 0 ||
      evidence.subagentCalls.length > 0 ||
      evidence.artifacts.length > 0 ||
      evidence.decisionChoices.length > 0;
    if (text || hasEvidence || reasoningPreview) {
      const msg = { role: 'assistant', source: m.source || { kind: 'model' }, content: text, finalReply: Boolean(text && !toolBlocks.length), clearTurnStatus: true };
      if (reasoningPreview) msg.reasoningPreview = reasoningPreview;
      if (hasEvidence) msg.evidence = evidence;
      out.push(msg);
    }
  }

  // Helper: map event seq to 0-based realUserTurns index
  const findTurnIdxBySeq = (seq) => {
    if (realUserTurns.length === 0) return -1;
    if (!Number.isFinite(seq)) return realUserTurns.length - 1;
    let best = -1;
    for (let i = 0; i < realUserTurns.length; i += 1) {
      if (Number.isFinite(realUserTurns[i].seq) && realUserTurns[i].seq <= seq) {
        best = i;
      }
    }
    return best >= 0 ? best : realUserTurns.length - 1;
  };

  const attachToTurn = (turnIdx, patchFn) => {
    if (turnIdx < 0 || turnIdx >= realUserTurns.length) return;
    const startIdx = realUserTurns[turnIdx].msgIdx;
    const endIdx = turnIdx + 1 < realUserTurns.length ? realUserTurns[turnIdx + 1].msgIdx : out.length;
    let target = null;
    for (let j = endIdx - 1; j > startIdx; j -= 1) {
      if (out[j] && out[j].role === 'assistant') {
        target = out[j];
        break;
      }
    }
    if (!target) {
      target = { role: 'assistant', source: { kind: 'model' }, content: '' };
      out.splice(endIdx, 0, target);
      for (let k = turnIdx + 1; k < realUserTurns.length; k += 1) {
        realUserTurns[k].msgIdx += 1;
      }
    }
    patchFn(target);
  };

  // Deliverables artifacts
  for (const dev of deliverablesEvents) {
    const tIdx =
      dev.turn > 0 && dev.turn <= realUserTurns.length
        ? dev.turn - 1
        : findTurnIdxBySeq(dev.seq);
    if (tIdx < 0) continue;
    attachToTurn(tIdx, (msg) => {
      if (!msg.evidence) {
        msg.evidence = { touchedFiles: [], commands: [], subagents: [], subagentCalls: [], swarmAdds: [], artifacts: [], decisionChoices: [] };
      }
      if (!Array.isArray(msg.evidence.artifacts)) msg.evidence.artifacts = [];
      for (const f of dev.files) {
        if (!f || !f.path) continue;
        const rel = normalizeRelPath(String(f.path), roots[0] || '', roots) || String(f.path);
        const label = String(f.description || '').trim().slice(0, 60) || basenameOf(rel);
        msg.evidence.artifacts.push({ kind: 'artifact', label, path: rel });
      }
    });
  }

  // Todo plans
  for (const te of todoEvents) {
    const tIdx = findTurnIdxBySeq(te.seq);
    if (tIdx < 0) continue;
    const total = te.todos.length;
    const done = te.todos.filter((t) => t && t.status === 'completed').length;
    attachToTurn(tIdx, (msg) => {
      if (!msg.evidence) {
        msg.evidence = { touchedFiles: [], commands: [], subagents: [], subagentCalls: [], swarmAdds: [], artifacts: [], decisionChoices: [] };
      }
      if (!Array.isArray(msg.evidence.artifacts)) msg.evidence.artifacts = [];
      msg.evidence.artifacts.push({
        kind: 'plan',
        label: `任务清单 (${done}/${total})`,
        path: ''
      });
    });
  }

  // Unresolved approval gates
  let pendingGateReason = '';
  let tailHasUnresolvedGate = false;
  for (const ap of approvalAsked) {
    if (approvalDecidedIds.has(ap.id)) continue;
    const reason = (ap.reason || (ap.toolName ? `等待批准执行 ${ap.toolName}` : '等待批准')).slice(0, 120);
    pendingGateReason = reason;
    const tIdx = ap.callId && callIdToTurnIdx.has(ap.callId)
      ? callIdToTurnIdx.get(ap.callId)
      : findTurnIdxBySeq(ap.seq);
    if (tIdx >= 0) {
      if (tIdx === realUserTurns.length - 1) tailHasUnresolvedGate = true;
      attachToTurn(tIdx, (msg) => {
        msg.turnStatus = 'NEEDOK';
        msg.gateReason = reason;
      });
    }
  }
  for (const gate of unresolvedAskUserGates) {
    if (gate.turnIdx >= 0 && gate.turnIdx < realUserTurns.length) {
      pendingGateReason = gate.reason;
      if (gate.turnIdx === realUserTurns.length - 1) tailHasUnresolvedGate = true;
      attachToTurn(gate.turnIdx, (msg) => {
        msg.turnStatus = 'NEEDOK';
        msg.gateReason = gate.reason;
      });
    }
  }

  // Per-turn terminal abort/error events (do not mask earlier turns or block live detection on later turns)
  const lastAssistantSeqByTurn = new Map();
  for (const aSeq of assistantEvSeqs) {
    const ti = findTurnIdxBySeq(aSeq);
    if (ti >= 0) {
      const prev = lastAssistantSeqByTurn.get(ti);
      if (prev === undefined || aSeq > prev) lastAssistantSeqByTurn.set(ti, aSeq);
    }
  }
  let tailTerminalStatus = '';
  if (terminalStateEvents.length > 0 && realUserTurns.length > 0) {
    for (const termEv of terminalStateEvents) {
      const tIdx = findTurnIdxBySeq(termEv.seq);
      if (tIdx < 0) continue;
      const lastASeq = lastAssistantSeqByTurn.get(tIdx);
      const isAfterTurnAssistant =
        !Number.isFinite(termEv.seq) ||
        lastASeq === undefined ||
        termEv.seq >= lastASeq;
      if (!isAfterTurnAssistant) continue;
      if (tIdx === realUserTurns.length - 1) tailTerminalStatus = termEv.status;
      attachToTurn(tIdx, (msg) => {
        msg.turnStatus = termEv.status;
        if (termEv.reason) msg.gateReason = termEv.reason;
        else delete msg.gateReason;
      });
    }
  }

  // Live pending tool execution detection
  if (realUserTurns.length > 0 && !tailHasUnresolvedGate && !tailTerminalStatus) {
    let lastNonSys = null;
    for (let i = msgList.length - 1; i >= 0; i -= 1) {
      const m = msgList[i];
      if (m && m.role && m.role !== 'system') {
        lastNonSys = m;
        break;
      }
    }
    let hasPendingTool = false;
    if (lastNonSys && lastNonSys.role === 'tool') {
      const tName = String(lastNonSys.toolName || lastNonSys.name || '');
      hasPendingTool = !tName.startsWith('outline_');
    } else if (lastNonSys && lastNonSys.role === 'assistant' && (evList.length > 0 || toolResults.size > 0)) {
      const tcs = [];
      if (Array.isArray(lastNonSys.content)) {
        for (const b of lastNonSys.content) {
          if (b && (b.type === 'tool-call' || b.type === 'tool_use')) tcs.push(b);
        }
      }
      if (Array.isArray(lastNonSys.tool_calls)) {
        for (const tc of lastNonSys.tool_calls) {
          if (tc && typeof tc === 'object') tcs.push(tc);
        }
      }
      hasPendingTool = tcs.some((tc) => {
        const tcName = String(tc.name || '');
        if (!tcName || tcName.startsWith('outline_')) return false;
        const cid = String(tc.id || tc.callId || '');
        return !cid || !toolResults.has(cid);
      });
    }
    if (hasPendingTool) {
      attachToTurn(realUserTurns.length - 1, (msg) => {
        if (!msg.turnStatus) msg.turnStatus = 'DOING';
      });
    }
  }

  // Compactions mapped via shadowedRange.end (exact) or event seq fallback
  const compactions = [];
  for (let i = 0; i < compactionEvents.length; i += 1) {
    const cp = compactionEvents[i];
    const cutoffSeq = Number.isFinite(cp.shadowedEnd) ? cp.shadowedEnd : cp.seq;
    let afterTurn = 0;
    if (Number.isFinite(cutoffSeq) && realUserTurns.some((t) => Number.isFinite(t.seq))) {
      afterTurn = realUserTurns.filter((t) => Number.isFinite(t.seq) && t.seq <= cutoffSeq).length;
    } else if (realUserTurns.length > 0) {
      afterTurn = Math.max(0, realUserTurns.length - 1);
    }
    if (afterTurn > 0) {
      const idx = compactions.length + 1;
      compactions.push({
        id: cp.id || `cp-${idx}`,
        index: idx,
        afterTurn,
        at: Number.isFinite(cp.time) && cp.time > 0 ? cp.time : 0,
        compactedTurns: afterTurn
      });
    }
  }

  const contextUsage =
    latestUsedTokens > 0 || contextWindow > 0
      ? {
          usedTokens: latestUsedTokens,
          maxTokens: contextWindow,
          mode: contextWindow > 0 ? 'exact' : 'tokens-only'
        }
      : null;

  return { messages: out, compactions, contextUsage, pendingGateReason, lastEventTime };
}

/**
 * Parse DSH derived messages (plus optional snapshotEvents for timestamps & tool results)
 * into standard message objects carrying `evidence` for `buildNodesFromMessages`.
 */
export function parseDshMessages(messages = [], workspaceRoots = [], events = []) {
  return parseDshMessagesWithSignals(messages, workspaceRoots, events).messages;
}
