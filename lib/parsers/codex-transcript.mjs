import { normalizeRelPath } from '../fs-utils.mjs';
import { upsertCommandEvidence } from '../evidence.mjs';
import { extractCommandFailureHint, extractScoredThinkingCues, extractStructuredQuestionDecisions } from '../extraction-signals.mjs';

const CODEX_BOILERPLATE_PREFIX_RE =
  /^\s*(?:#\s*AGENTS\.md instructions for\b|<environment_context\b|<app-context\b|<collaboration_mode\b|<turn_aborted\b|<INSTRUCTIONS\b|<permissions instructions\b|<skill\b|<system-reminder\b|<developer_instructions\b)/i;

const TERMINAL_INPUT_STATUSES = new Set(['completed', 'done', 'failed', 'error', 'cancelled', 'canceled', 'declined']);
const COMPLETED_INPUT_STATUSES = new Set(['completed', 'done']);

function appendDedupDecisions(targetList, extracted) {
  if (!Array.isArray(targetList) || !Array.isArray(extracted)) return;
  for (const dc of extracted) {
    if (!dc || !dc.chosen) continue;
    const dup = targetList.some((x) => x.question === dc.question && x.chosen === dc.chosen);
    if (!dup && targetList.length < 4) targetList.push(dc);
  }
}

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

function evidenceCommand(raw, isOk) {
  const cmd = unwrapShellCommand(raw);
  // Reading the plugin's own skill can otherwise turn a bare wake command into a work turn.
  if (isOk && /^cat\s+["']?[^;&|<>\r\n]*\/outline-sidebar\/(?:[^/;&|<>\r\n]+\/)?skills\/(?:outline|whiteboard)\/SKILL\.md["']?$/i.test(cmd.replace(/\\/g, '/'))) return '';
  return cmd;
}

export function isCodexBoilerplateUserText(text) {
  const s = String(text || '').trim();
  if (!s) return true;
  if (CODEX_BOILERPLATE_PREFIX_RE.test(s)) return true;
  if (/^\s*<recommended_skills\b/i.test(s)) return true;
  return false;
}

export function mapCodexTurnStatus(rawStatus, _errorJson = null) {
  const s = String(rawStatus || '').trim().toLowerCase();
  if (!s || s === 'completed' || s === 'done') return '';
  if (s === 'inprogress' || s === 'in_progress' || s === 'running') return 'DOING';
  if (s === 'interrupted' || s === 'aborted' || s === 'cancelled' || s === 'canceled') return 'PAUSED';
  if (s === 'failed' || s === 'error') {
    return 'ERRORED';
  }
  return '';
}

function normalizeCodexItemType(rawType) {
  const t = String(rawType || '').trim();
  if (!t) return '';
  const map = {
    UserMessage: 'userMessage',
    AgentMessage: 'agentMessage',
    Reasoning: 'reasoning',
    FileChange: 'fileChange',
    CommandExecution: 'commandExecution',
    McpToolCall: 'mcpToolCall',
    CollabAgentToolCall: 'collabAgentToolCall',
    collab_agent_tool_call: 'collabAgentToolCall',
    SubAgentActivity: 'subAgentActivity',
    sub_agent_activity: 'subAgentActivity',
    Plan: 'plan',
    EnteredReviewMode: 'enteredReviewMode',
    ExitedReviewMode: 'exitedReviewMode',
    ContextCompaction: 'contextCompaction',
    context_compaction: 'contextCompaction'
  };
  return map[t] || t;
}

function firstSnippetLine(raw, maxLen = 48) {
  const s = String(raw || '')
    .split(/\r?\n+/)
    .map((l) => l.replace(/^\s*#{1,6}\s+/, '').replace(/\s+/g, ' ').trim())
    .find(Boolean) || '';
  return s.slice(0, maxLen);
}

function extractTokenUsageFromEvent(obj) {
  if (!obj || obj.type !== 'event_msg' || !obj.payload || obj.payload.type !== 'token_count') {
    return null;
  }
  const info = obj.payload.info;
  if (!info || typeof info !== 'object') return null;
  const last = info.last_token_usage && typeof info.last_token_usage === 'object' ? info.last_token_usage : null;
  if (!last) return null;
  const usedTokens =
    Math.max(0, Math.round(Number(last.total_tokens) || 0)) ||
    Math.max(0, Math.round((Number(last.input_tokens) || 0) + (Number(last.output_tokens) || 0)));
  const maxTokens = Math.max(0, Math.round(Number(info.model_context_window) || 0));
  if (usedTokens <= 0 && maxTokens <= 0) return null;
  return {
    usedTokens,
    maxTokens,
    mode: maxTokens > 0 ? 'exact' : 'tokens-only'
  };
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
  mergeCodexAgentCall(existing, patch);
}

export function normalizeCodexAgentStatus(rawStatus, hasConclusion) {
  const s = String(rawStatus || '').trim().toLowerCase();
  if (/error|fail/.test(s)) return 'error';
  if (/kill|cancel|abort|shutdown/.test(s)) return 'killed';
  if (/wait|idle|pause|interrupt/.test(s)) return 'waiting';
  if (/complete|done|finish|closed|resolved/.test(s)) return 'done';
  if (/run|active|work|open|pending|start|in_?progress/.test(s)) return 'running';
  return hasConclusion ? 'done' : 'running';
}

export function mergeCodexAgentCall(existing, patch) {
  if (patch.tool && !existing.tool) existing.tool = String(patch.tool).trim();
  if (patch.brief && !existing.brief) existing.brief = String(patch.brief).trim().slice(0, 260);
  if (patch.agentPath && !existing.agentPath) existing.agentPath = String(patch.agentPath).trim();
  if (patch.agentStatus) {
    existing.agentStatus = String(patch.agentStatus).trim();
    if (patch.restarted || normalizeCodexAgentStatus(existing.agentStatus, true) === 'running') {
      existing.restarted = true;
      delete existing.agentSummary;
      delete existing.reportAt;
    }
  }
  if (patch.agentSummary) {
    existing.agentSummary = String(patch.agentSummary).trim().slice(0, 220);
    existing.reportAt = patch.reportAt || 0;
  }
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
 * Parse ordered Codex `thread_items` rows into standard messages plus compaction/artifact/gate signals.
 */
export function parseCodexThreadItemsWithSignals(rows = [], workspaceRoots = [], turnStatusMap = null) {
  const roots = Array.isArray(workspaceRoots) ? workspaceRoots.filter(Boolean) : [];
  const list = Array.isArray(rows) ? rows : [];
  if (list.length === 0) return { messages: [], compactions: [], contextUsage: null };

  const segments = [];
  const compactions = [];
  let curSeg = null;

  for (const row of list) {
    if (!row || typeof row !== 'object') continue;
    const item = parseMaybeJson(row.item ?? row.item_json);
    if (!item || typeof item !== 'object') continue;
    const itemType = normalizeCodexItemType(row.itemType || row.item_type || item.type);
    if (!itemType) continue;

    const turnId = String(row.turnId || row.turn_id || '').trim();
    const createdAtMs = Number(row.createdAtMs ?? row.created_at_ms);

    if (itemType === 'contextCompaction') {
      if (segments.length > 0) {
        const idx = compactions.length + 1;
        compactions.push({
          id: String(item.id || `cp-${idx}`),
          index: idx,
          afterTurn: segments.length,
          at: Number.isFinite(createdAtMs) && createdAtMs > 0 ? createdAtMs : 0,
          compactedTurns: segments.length
        });
      }
      continue;
    }

    if (itemType === 'userMessage') {
      const { text, hasMedia } = extractCodexContentText(item.content);
      const qReplyMatch = text.match(/<send_user_message_question_reply>([\s\S]*?)<\/send_user_message_question_reply>/i);
      if (qReplyMatch && qReplyMatch[1] && segments.length > 0) {
        const prevSeg = segments[segments.length - 1];
        const prevQs = Array.isArray(prevSeg.pendingAskQuestions) ? prevSeg.pendingAskQuestions : [];
        if (prevQs.length > 0) {
          try {
            const parsedReply = JSON.parse(qReplyMatch[1].trim());
            appendDedupDecisions(prevSeg.evidence.decisionChoices, extractStructuredQuestionDecisions(prevQs, parsedReply));
          } catch {
            // Non-JSON reply fallback ignored for decision triples
          }
        }
      }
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
        reasoningBlocks: [],
        pendingUserInputReason: '',
        pendingAskQuestions: null,
        evidence: {
          touchedFiles: [],
          commands: [],
          subagents: [],
          subagentCalls: [],
          swarmAdds: [],
          artifacts: [],
          decisionChoices: []
        }
      };
      segments.push(curSeg);
      continue;
    }

    if (!curSeg) continue;
    if (turnId && !curSeg.turnId) curSeg.turnId = turnId;
    const evidence = curSeg.evidence;

    if (itemType === 'reasoning') {
      // Only read `summary` — never touch `encrypted_content`.
      const cue = item.summary ? extractScoredThinkingCues(item.summary, { maxCues: 2, maxChars: 260 }) : '';
      if (cue && curSeg.reasoningBlocks.length < 16) {
        curSeg.reasoningBlocks.push(cue);
      }
    } else if (itemType === 'agentMessage') {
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
      if (planText) {
        curSeg.planTexts.push(planText);
        evidence.artifacts.push({
          kind: 'plan',
          label: firstSnippetLine(planText, 48) || 'Plan',
          path: ''
        });
      }
    } else if (itemType === 'exitedReviewMode') {
      const revText = typeof item.review === 'string'
        ? item.review.trim()
        : typeof item.text === 'string'
          ? item.text.trim()
          : '';
      if (revText) {
        curSeg.finalTexts.push(revText);
        evidence.artifacts.push({
          kind: 'artifact',
          label: firstSnippetLine(revText, 48) || 'Review Summary',
          path: ''
        });
      }
    } else if (/request_user_input/i.test(itemType)) {
      const st = String(item.status || '').toLowerCase();
      const qs = Array.isArray(item.questions) ? item.questions : [];
      if (qs.length > 0) curSeg.pendingAskQuestions = qs;
      if (TERMINAL_INPUT_STATUSES.has(st)) {
        curSeg.pendingUserInputReason = '';
        if (COMPLETED_INPUT_STATUSES.has(st) && qs.length > 0) {
          const rawAns = item.answers ?? item.result ?? item.response ?? item.output;
          appendDedupDecisions(evidence.decisionChoices, extractStructuredQuestionDecisions(qs, rawAns));
        }
      } else {
        const firstQ = qs[0] && (qs[0].question || qs[0].prompt || qs[0].header)
          ? firstSnippetLine(qs[0].question || qs[0].prompt || qs[0].header, 120)
          : '';
        curSeg.pendingUserInputReason = firstQ || firstSnippetLine(item.prompt || item.question || '', 120) || '等待用户输入';
      }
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
      const st = String(item.status || '').toLowerCase();
      const exitCode = item.exitCode ?? item.exit_code;
      const isOk =
        st !== 'failed' &&
        st !== 'error' &&
        st !== 'declined' &&
        (exitCode === 0 || exitCode === null || exitCode === undefined);
      const cmd = evidenceCommand(item.command, isOk);
      if (!cmd) continue;
      const cmdEntry = upsertCommandEvidence(evidence.commands, cmd, isOk, {
        failureHint: !isOk
          ? extractCommandFailureHint(item.failureOutput || item.aggregatedOutput || item.stderr || item.output || '')
          : ''
      });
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
          agentSummary,
          reportAt: createdAtMs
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
        const agentStatus = item.kind === 'interacted' ? 'running' : item.kind;
        upsertSubagentCall(evidence.subagentCalls, { conversationId: cid, agentPath, agentStatus });
        const label = (agentPath.split('/').filter(Boolean).pop() || cid.slice(0, 8)).slice(0, 48);
        if (label && !evidence.subagents.includes(label) && evidence.subagents.length < 5) {
          evidence.subagents.push(label);
        }
      }
    } else if (itemType === 'mcpToolCall') {
      const srv = String(item.server || '');
      const tool = String(item.tool || '');
      if (srv === 'outline-sidebar' || tool.startsWith('outline_')) continue;
      if (/request_user_input/i.test(tool)) {
        const st = String(item.status || '').toLowerCase();
        const args = parseMaybeJson(item.arguments) || {};
        const qs = Array.isArray(args.questions) ? args.questions : [];
        if (qs.length > 0) curSeg.pendingAskQuestions = qs;
        if (TERMINAL_INPUT_STATUSES.has(st)) {
          curSeg.pendingUserInputReason = '';
          if (COMPLETED_INPUT_STATUSES.has(st) && qs.length > 0) {
            const rawAns = item.answers ?? item.result ?? item.response ?? item.output;
            appendDedupDecisions(evidence.decisionChoices, extractStructuredQuestionDecisions(qs, rawAns));
          }
        } else {
          const firstQ = qs[0] && (qs[0].question || qs[0].prompt || qs[0].header)
            ? firstSnippetLine(qs[0].question || qs[0].prompt || qs[0].header, 120)
            : '';
          curSeg.pendingUserInputReason = firstQ || '等待用户输入';
        }
        continue;
      }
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
      seg.evidence.subagentCalls.length > 0 ||
      seg.evidence.artifacts.length > 0 ||
      seg.evidence.decisionChoices.length > 0;

    let turnStatus =
      seg.turnId && lastIdxByTurnId.get(seg.turnId) === sIdx ? getTurnStatus(seg.turnId) : '';
    let gateReason = '';
    if ((!turnStatus || turnStatus === 'DOING') && sIdx === segments.length - 1 && seg.pendingUserInputReason) {
      turnStatus = 'NEEDOK';
      gateReason = seg.pendingUserInputReason;
    }

    const reasoningCue = seg.reasoningBlocks.length > 0
      ? extractScoredThinkingCues(seg.reasoningBlocks, { maxCues: 2, maxChars: 260 })
      : '';
    // Emit commentary -> plan -> final_answer so final_answer wins when present,
    // and plan turns without a separate final_answer retain their plan summary.
    const orderedReplies = [...seg.commentaryTexts, ...seg.planTexts, ...seg.finalTexts];
    if (orderedReplies.length === 0) {
      if (hasEvidence || turnStatus || reasoningCue) {
        const msg = { role: 'assistant', source: { kind: 'model' }, content: '' };
        if (reasoningCue) msg.reasoningPreview = reasoningCue;
        if (hasEvidence) msg.evidence = seg.evidence;
        if (turnStatus) msg.turnStatus = turnStatus;
        if (gateReason) msg.gateReason = gateReason;
        messages.push(msg);
      }
    } else {
      for (let i = 0; i < orderedReplies.length; i += 1) {
        const msg = { role: 'assistant', source: { kind: 'model' }, content: orderedReplies[i] };
        if (i === orderedReplies.length - 1) {
          msg.finalReply = seg.finalTexts.length > 0 && !turnStatus;
          if (reasoningCue) msg.reasoningPreview = reasoningCue;
          if (hasEvidence) msg.evidence = seg.evidence;
          if (turnStatus) msg.turnStatus = turnStatus;
          if (gateReason) msg.gateReason = gateReason;
        }
        messages.push(msg);
      }
    }
  }

  return { messages, compactions, contextUsage: null };
}

/**
 * Parse ordered Codex `thread_items` rows (from `thread_history_1.sqlite` or normalized `item_completed` events)
 * into standard Whiteboard messages compatible with `buildNodesFromMessages`.
 */
export function parseCodexThreadItems(rows = [], workspaceRoots = [], turnStatusMap = null) {
  return parseCodexThreadItemsWithSignals(rows, workspaceRoots, turnStatusMap).messages;
}

function rolloutSpawnCall(payload, toolOutputs) {
  if (payload?.name !== 'spawn_agent' || !['function_call', 'custom_tool_call'].includes(payload.type)) return null;
  const output = parseMaybeJson(toolOutputs.get(String(payload.call_id || '')));
  const id = typeof output?.agent_id === 'string' ? output.agent_id.trim() : '';
  if (!id) return null;
  const args = parseMaybeJson(payload.arguments ?? payload.input);
  // Desktop may store an opaque message alongside a readable task name.
  const message = payload.encrypted_content ? '' : args?.message;
  const brief = String(message || args?.task_name || '').trim().slice(0, 260);
  return { conversationId: id, tool: payload.name, brief };
}

/**
 * Parse a Codex `sessions/<date>/rollout-*.jsonl` file into standard messages plus compaction & token_count signals.
 */
export function parseCodexRolloutJsonlWithSignals(jsonlText, workspaceRoots = []) {
  const roots = Array.isArray(workspaceRoots) ? workspaceRoots.filter(Boolean) : [];
  const rawLines = String(jsonlText || '').split(/\r?\n/);
  const completedRows = [];
  const parsedEntries = [];
  const toolOutputs = new Map();
  let contextUsage = null;
  const legacyCompactions = [];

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
    const p = obj.payload;
    if (obj.type === 'response_item' && p?.call_id && (p.type === 'custom_tool_call_output' || p.type === 'function_call_output')) {
      toolOutputs.set(String(p.call_id), p.output);
    }
  }

  // Attach late results at the launch position, even when the rollout also contains completed items.
  for (const obj of parsedEntries) {
    if (obj.type === 'response_item' && completedRows.length > 0) {
      const call = rolloutSpawnCall(obj.payload, toolOutputs);
      if (call) {
        completedRows.push({
          itemType: 'collabAgentToolCall',
          item: { tool: call.tool, receiverThreadIds: [call.conversationId], prompt: call.brief }
        });
      }
      continue;
    }
    const tok = extractTokenUsageFromEvent(obj);
    if (tok) contextUsage = tok;

    if (obj.type === 'compacted' || (obj.type === 'event_msg' && obj.payload && obj.payload.type === 'context_compacted')) {
      const ts = obj.timestamp ? Date.parse(obj.timestamp) : NaN;
      if (completedRows.length > 0) {
        const idx = legacyCompactions.length + 1;
        completedRows.push({
          turnId: (obj.payload && obj.payload.turn_id) || '',
          itemType: 'contextCompaction',
          item: { type: 'contextCompaction', id: (obj.payload && obj.payload.window_id) || `cp-rollout-${idx}` },
          createdAtMs: Number.isFinite(ts) ? ts : undefined
        });
        legacyCompactions.push({ idx, at: Number.isFinite(ts) ? ts : 0 });
      }
      continue;
    }

    if (obj.type === 'event_msg' && obj.payload && obj.payload.type === 'item_completed' && obj.payload.item) {
      const it = obj.payload.item;
      const itemType = normalizeCodexItemType(it.type);
      if (
        [
          'userMessage',
          'agentMessage',
          'reasoning',
          'fileChange',
          'commandExecution',
          'mcpToolCall',
          'collabAgentToolCall',
          'subAgentActivity',
          'plan',
          'exitedReviewMode',
          'contextCompaction'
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
    const res = parseCodexThreadItemsWithSignals(completedRows, roots);
    return { messages: res.messages, compactions: res.compactions, contextUsage };
  }

  // Legacy rollout fallback (no event_msg:item_completed records)
  const messages = [];
  const compactions = [];
  let userTurnCount = 0;

  for (const obj of parsedEntries) {
    const ts = obj.timestamp ? Date.parse(obj.timestamp) : NaN;
    if (obj.type === 'compacted' || (obj.type === 'event_msg' && obj.payload && obj.payload.type === 'context_compacted')) {
      if (userTurnCount > 0) {
        const idx = compactions.length + 1;
        compactions.push({
          id: (obj.payload && obj.payload.window_id) || `cp-rollout-${idx}`,
          index: idx,
          afterTurn: userTurnCount,
          at: Number.isFinite(ts) ? ts : 0,
          compactedTurns: userTurnCount
        });
      }
      continue;
    }
    if (obj.type !== 'response_item' || !obj.payload) continue;
    const p = obj.payload;
    if (p.type === 'message' && p.role === 'user') {
      const { text, hasMedia } = extractCodexContentText(p.content);
      const cleaned = cleanCodexUserText(text);
      const hadImageWrapper = /Image attachment:\s*true/i.test(text);
      const resolved = cleaned || (hasMedia || hadImageWrapper ? '[图片/媒体附件]' : '');
      if (resolved && !isCodexBoilerplateUserText(resolved)) {
        const msg = { role: 'user', source: { kind: 'user' }, content: resolved };
        if (Number.isFinite(ts)) msg.createdAt = ts;
        messages.push(msg);
        userTurnCount += 1;
      }
    } else if (p.type === 'reasoning') {
      // Only read `summary` — never touch `encrypted_content`.
      const cue = p.summary ? extractScoredThinkingCues(p.summary, { maxCues: 2, maxChars: 260 }) : '';
      if (cue) {
        messages.push({ role: 'assistant', source: { kind: 'model' }, content: '', reasoningPreview: cue });
      }
    } else if (p.type === 'message' && p.role === 'assistant') {
      const { text } = extractCodexContentText(p.content);
      if (text) {
        messages.push({ role: 'assistant', source: { kind: 'model' }, content: text, finalReply: p.phase !== 'commentary' });
      }
    } else if (p.type === 'custom_tool_call' || p.type === 'function_call') {
      const name = String(p.name || '');
      const input = String(p.input || p.arguments || '');
      const out = String(toolOutputs.get(String(p.call_id || '')) || '');
      const spawn = rolloutSpawnCall(p, toolOutputs);
      if (spawn) {
        messages.push({
          role: 'assistant', source: { kind: 'model' }, content: '', finalReply: false,
          evidence: { subagents: [name], subagentCalls: [spawn] }
        });
        continue;
      }
      const isOk = !/exit(?:ed with)?\s+code\s*(?::|=)?\s*(?:[1-9]\d*|-\d+)/i.test(out);
      let pushedEvidence = false;
      if (name === 'apply_patch') {
        const files = collectPatchPaths(input)
          .map((fp) => normalizeRelPath(fp, roots[0] || '', roots))
          .filter(Boolean);
        if (files.length > 0 && isOk) {
          messages.push({
            role: 'assistant',
            source: { kind: 'model' },
            content: '',
            finalReply: false,
            evidence: { touchedFiles: files, commands: [], subagents: [] }
          });
          pushedEvidence = true;
        }
      } else if (name === 'exec' && input.trim()) {
        const cmds = [];
        const cmdEntry = upsertCommandEvidence(cmds, evidenceCommand(input, isOk), isOk, {
          failureHint: !isOk ? extractCommandFailureHint(out) : ''
        });
        if (cmdEntry && Number.isFinite(ts)) cmdEntry.at = ts;
        if (cmds.length > 0) {
          messages.push({
            role: 'assistant',
            source: { kind: 'model' },
            content: '',
            finalReply: false,
            evidence: { touchedFiles: [], commands: cmds, subagents: [] }
          });
          pushedEvidence = true;
        }
      }
      if (!pushedEvidence) {
        messages.push({ role: 'assistant', source: { kind: 'model' }, content: '', finalReply: false });
      }
    }
  }
  return { messages, compactions, contextUsage };
}

/**
 * Parse a Codex `sessions/<date>/rollout-*.jsonl` file into standard Whiteboard messages.
 * Prefers structured `event_msg:item_completed` records; falls back to legacy `response_item` records.
 */
export function parseCodexRolloutJsonl(jsonlText, workspaceRoots = []) {
  return parseCodexRolloutJsonlWithSignals(jsonlText, workspaceRoots).messages;
}
