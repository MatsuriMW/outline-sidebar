import { normalizeRelPath } from '../fs-utils.mjs';
import { upsertCommandEvidence } from '../evidence.mjs';

const CODEX_BOILERPLATE_PREFIX_RE =
  /^\s*(?:#\s*AGENTS\.md instructions for\b|<environment_context\b|<app-context\b|<collaboration_mode\b|<turn_aborted\b|<INSTRUCTIONS\b|<permissions instructions\b|<skill\b|<system-reminder\b|<developer_instructions\b)/i;

const CODEX_LIMIT_ERROR_RE =
  /usage limit|rate[_\s-]?limit|session_budget_exceeded|agent_limit_reached|hit your .* limit|quota/i;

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
