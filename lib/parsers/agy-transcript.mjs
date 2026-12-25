import { normalizeRelPath } from '../fs-utils.mjs';
import { upsertCommandEvidence } from '../evidence.mjs';
import { extractCommandFailureHint, extractScoredThinkingCues } from '../extraction-signals.mjs';
import { summarizeSubagentContent } from '../turn-builder.mjs';

const TRACKED_TOOLS = new Set(['write_file', 'edit_file', 'run_command', 'invoke_subagent', 'swarm', 'ask_question', 'exit_plan_mode']);
const KEPT_LINE_RE = /"type"\s*:\s*"(?:USER_INPUT|PLANNER_RESPONSE|SYSTEM_MESSAGE|CHECKPOINT|ERROR_MESSAGE)"/;
const GENERIC_LINE_RE = /"type"\s*:\s*"GENERIC"/;

function parseMaybeJsonArg(val) {
  if (val && typeof val === 'object') return val;
  const s = unwrapTranscriptArg(val);
  if (!s) return null;
  try {
    const parsed = JSON.parse(s);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function firstLineSnippet(raw, maxLen = 80) {
  const s = String(raw || '')
    .split(/\r?\n+/)
    .map((l) => l.replace(/^\s*#{1,6}\s+/, '').replace(/\s+/g, ' ').trim())
    .find(Boolean) || '';
  return s.slice(0, maxLen);
}

function basenameOfPath(p) {
  return String(p || '').split(/[\\/]/).pop() || String(p || '');
}

function unwrapErrorText(raw, fallback = '执行出错') {
  const val = raw && typeof raw === 'object' ? (raw.message || raw.error || raw.code || fallback) : raw;
  return firstLineSnippet(val || fallback, 120) || fallback;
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

/** Parse Antigravity `.system_generated/logs/transcript.jsonl` text into messages plus Harness compaction/contextUsage signals. */
export function parseAntigravityTranscriptWithSignals(jsonlText, workspaceRoots = []) {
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
      // NOTE: CHECKPOINT / ERROR_MESSAGE / SYSTEM_MESSAGE intentionally do NOT reset trackedToolSlots/genericCursor
      // so fast-skip alignment with paired GENERIC tool responses stays intact.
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

  // Pre-pass: capture wakeup replies emitted by subagents & index last explicit USER_INPUT / PLANNER_RESPONSE
  const subagentRepliesById = new Map();
  let lastExplicitUserIdx = -1;
  let lastEntryAt = 0;
  for (let i = 0; i < entries.length; i += 1) {
    const obj = entries[i];
    if (obj.created_at) {
      const ts = Date.parse(obj.created_at);
      if (Number.isFinite(ts) && ts > lastEntryAt) lastEntryAt = ts;
    }
    if (obj.type === 'USER_INPUT' && obj.source === 'USER_EXPLICIT') {
      lastExplicitUserIdx = i;
      continue;
    }
    if (obj.type !== 'SYSTEM_MESSAGE' || typeof obj.content !== 'string') continue;
    const m = obj.content.match(/sender=([0-9a-f-]{8,})(?!\S*\/task-\d)[\s\S]*?\bcontent=([\s\S]*?)(?:<\/SYSTEM_MESSAGE>|$)/i);
    if (m && m[1] && m[2]) {
      const summary = summarizeSubagentContent(m[2].trim());
      if (summary) subagentRepliesById.set(m[1], summary);
    }
  }
  let lastPlannerIdxAfterUser = -1;
  for (let i = Math.max(0, lastExplicitUserIdx + 1); i < entries.length; i += 1) {
    if (entries[i] && entries[i].type === 'PLANNER_RESPONSE') lastPlannerIdxAfterUser = i;
  }

  const messages = [];
  const compactions = [];
  let userTurnCount = 0;
  let latestContextTokens = 0;
  let checkpointPeakTokens = 0;
  let hasCompletedMainReply = false;
  let sawPostReplyWakeup = false;
  let tailLiveState = '';

  for (let i = 0; i < entries.length; i += 1) {
    const obj = entries[i];
    if (obj.type === 'CHECKPOINT') {
      const cpTokens = (Number(obj.input_tokens) || 0) + (Number(obj.cache_read_tokens) || 0) || latestContextTokens;
      if (cpTokens > checkpointPeakTokens) checkpointPeakTokens = cpTokens;
      if (userTurnCount > 0) {
        const parsedTs = obj.created_at ? Date.parse(obj.created_at) : NaN;
        const idx = compactions.length + 1;
        compactions.push({
          id: `cp-${idx}`,
          index: idx,
          afterTurn: userTurnCount,
          at: Number.isFinite(parsedTs) ? parsedTs : 0,
          compactedTurns: userTurnCount
        });
      }
      continue;
    }
    if (obj.type === 'ERROR_MESSAGE') {
      const errText = unwrapErrorText(obj.error || obj.error_code || obj.content, '执行出错');
      messages.push({
        role: 'assistant',
        source: { kind: 'model' },
        content: '',
        turnStatus: 'ERRORED',
        gateReason: errText
      });
      tailLiveState = 'ERRORED';
      continue;
    }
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
        if (!/^\s*\/(?:outline-sidebar:)?outline(?:\s+open)?\s*$/i.test(text)) {
          userTurnCount += 1;
          tailLiveState = 'DOING';
        }
        hasCompletedMainReply = false;
        sawPostReplyWakeup = false;
      }
    } else if (obj.type === 'PLANNER_RESPONSE') {
      const ctxTokens = (Number(obj.input_tokens) || 0) + (Number(obj.cache_read_tokens) || 0);
      if (ctxTokens > 0) latestContextTokens = ctxTokens;

      const text = typeof obj.content === 'string' ? obj.content.trim() : '';
      const evidence = {
        touchedFiles: [],
        commands: [],
        subagents: [],
        subagentCalls: [],
        swarmAdds: [],
        artifacts: []
      };
      let turnStatus = '';
      let gateReason = '';
      const prStatus = String(obj.status || '').trim().toUpperCase();
      if (prStatus === 'ERROR' || prStatus === 'FAILED') {
        turnStatus = 'ERRORED';
        gateReason = unwrapErrorText(obj.error || obj.content, '执行出错');
      } else if (prStatus === 'CANCELLED' || prStatus === 'CANCELED') {
        turnStatus = 'PAUSED';
      }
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
            const rel = rawPath ? normalizeRelPath(rawPath, roots[0] || '', roots) : '';
            if (rawPath && isOk && rel && !evidence.touchedFiles.includes(rel)) {
              evidence.touchedFiles.push(rel);
            }
            if (tcName === 'write_file' && isOk && args.ArtifactMetadata) {
              const meta = parseMaybeJsonArg(args.ArtifactMetadata);
              if (meta && meta.UserFacing !== false) {
                const label = firstLineSnippet(meta.Summary, 60) || basenameOfPath(rel || rawPath);
                const isPlan = /plan/i.test(rawPath) || Boolean(meta.RequestFeedback);
                evidence.artifacts.push({
                  kind: isPlan ? 'plan' : 'artifact',
                  label,
                  path: rel || rawPath
                });
                if (!turnStatus && meta.RequestFeedback === true && i === lastPlannerIdxAfterUser) {
                  turnStatus = 'NEEDOK';
                  gateReason = label || '等待确认方案产物';
                }
              }
            }
          } else if (tcName === 'exit_plan_mode') {
            const planText = unwrapTranscriptArg(args.plan || '');
            const label = firstLineSnippet(planText, 42) || '执行方案';
            const isChatter = /^(?:执行状态|状态正常|已完成|已同步|已合并|OK\b|LGTM\b|All\s+checks)/i.test(label);
            if (evidence.artifacts.length === 0 && !isChatter) {
              evidence.artifacts.push({ kind: 'plan', label, path: '' });
            }
          } else if (tcName === 'ask_question') {
            const parsedQs = parseMaybeJsonArg(args.questions);
            const firstQ = Array.isArray(parsedQs) && parsedQs[0] && parsedQs[0].question
              ? firstLineSnippet(parsedQs[0].question, 120)
              : '等待用户回答问题';
            const isUnanswered = !res || (res.status && res.status !== 'DONE') || (i > lastExplicitUserIdx && i === entries.length - 1);
            if (!turnStatus && isUnanswered) {
              turnStatus = 'NEEDOK';
              gateReason = firstQ;
            }
          } else if (tcName === 'run_command') {
            const rawCmd = unwrapTranscriptArg(args.CommandLine ?? args.command ?? '');
            const hasZeroExit = /^Command exited with code 0\b/m.test(resText);
            const hasNonZeroExit = /^Command exited with code (?:[1-9]\d*|-\d+)\b/m.test(resText);
            const isOk = !stepFailed && (hasZeroExit || !hasNonZeroExit);
            if (rawCmd) {
              const failureHint = !isOk ? extractCommandFailureHint(resText) : '';
              const entry = upsertCommandEvidence(evidence.commands, rawCmd, isOk, { failureHint });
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
        evidence.swarmAdds.length > 0 ||
        evidence.artifacts.length > 0;
      if (turnStatus) {
        tailLiveState = turnStatus;
      } else if (toolCalls.length > 0) {
        tailLiveState = 'DOING';
      } else {
        tailLiveState = (prStatus === 'RUNNING' || prStatus === 'IN_PROGRESS') ? 'DOING' : 'DONE';
      }

      if (text || hasEvidence || turnStatus) {
        const msg = { role: 'assistant', source: { kind: 'model' }, content: text };
        if (obj.thinking) {
          const cue = extractScoredThinkingCues(obj.thinking, { maxCues: 2, maxChars: 260 });
          if (cue) msg.reasoningPreview = cue;
        }
        if (isWakeup) msg.isWakeup = true;
        if (hasEvidence) msg.evidence = evidence;
        if (turnStatus) {
          msg.turnStatus = turnStatus;
          if (gateReason) msg.gateReason = gateReason;
        } else {
          msg.clearTurnStatus = true;
        }
        messages.push(msg);
      } else if (obj.thinking) {
        const cue = extractScoredThinkingCues(obj.thinking, { maxCues: 2, maxChars: 260 });
        if (cue) {
          messages.push({ role: 'assistant', source: { kind: 'model' }, content: '', reasoningPreview: cue });
        }
      }
    }
  }

  if (messages.length > 0 && tailLiveState === 'DOING') {
    let targetIdx = messages.length - 1;
    while (
      targetIdx > 0 &&
      messages[targetIdx] &&
      messages[targetIdx].role === 'user' &&
      /^\s*\/(?:outline-sidebar:)?outline(?:\s+open)?\s*$/i.test(String(messages[targetIdx].content || ''))
    ) {
      targetIdx -= 1;
    }
    const targetMsg = messages[targetIdx];
    if (targetMsg && targetMsg.role === 'assistant') {
      targetMsg.turnStatus = 'DOING';
      delete targetMsg.gateReason;
    } else if (targetIdx === messages.length - 1) {
      messages.push({ role: 'assistant', source: { kind: 'model' }, content: '', turnStatus: 'DOING' });
    } else {
      messages.splice(targetIdx + 1, 0, { role: 'assistant', source: { kind: 'model' }, content: '', turnStatus: 'DOING' });
    }
  }

  // Scheme A context usage: tokens-only until at least one CHECKPOINT establishes a real compaction ceiling.
  let contextUsage = null;
  if (latestContextTokens > 0) {
    if (compactions.length > 0 && checkpointPeakTokens > 0) {
      contextUsage = {
        usedTokens: latestContextTokens,
        maxTokens: checkpointPeakTokens,
        mode: 'adaptive'
      };
    } else {
      contextUsage = {
        usedTokens: latestContextTokens,
        maxTokens: 0,
        pct: null,
        mode: 'tokens-only'
      };
    }
  }

  return { messages, compactions, contextUsage, lastEntryAt };
}

/** Parse Antigravity `.system_generated/logs/transcript.jsonl` text into standard message objects with tool evidence & branch metadata. */
export function parseAntigravityTranscript(jsonlText, workspaceRoots = []) {
  return parseAntigravityTranscriptWithSignals(jsonlText, workspaceRoots).messages;
}
