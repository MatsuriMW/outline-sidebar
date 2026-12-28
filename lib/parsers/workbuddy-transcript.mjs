import { normalizeRelPath } from '../fs-utils.mjs';
import { upsertCommandEvidence } from '../evidence.mjs';
import { extractCommandFailureHint, extractScoredThinkingCues, extractStructuredQuestionDecisions } from '../extraction-signals.mjs';

const WORKBUDDY_BOILERPLATE_PREFIX_RE =
  /^\s*(?:<system-reminder\b|<current_time\b|<identity_context\b|<user_info\b|<environment_context\b|<image_local_path\b|<attached_files\b|<user_references\b|<tencent_docs_local_document_context\b|<manually_attached_skills\b|<memory_system\b|<user_instructions\b|<conversation_history_summary\b|<task-notification\b|#\s*AGENTS\.md instructions for\b|<command-name\b|<command-message\b|<local-command-stdout\b|<developer_instructions\b|Please continue with the conversation based on the summarized context above\b|\[Outline Refine\](?:\s|$))/i;

const WORKBUDDY_META_TURN_RE = /^\s*\[Outline Refine\](?:\s|$)/i;

const HOST_XML_BLOCK_NAMES = [
  'system-reminder',
  'current_time',
  'identity_context',
  'user_info',
  'environment_context',
  'image_local_path',
  'attached_files',
  'user_references',
  'tencent_docs_local_document_context',
  'manually_attached_skills',
  'memory_system',
  'user_instructions'
];
const HOST_XML_BLOCK_RE = new RegExp(
  `<(${HOST_XML_BLOCK_NAMES.join('|')})\\b[^>]*>[\\s\\S]*?<\\/\\1>`,
  'gi'
);
const USER_QUERY_CLOSED_RE = /<user_query\b[^>]*>([\s\S]*?)<\/user_query>/gi;
const USER_QUERY_OPEN_RE = /<user_query\b[^>]*>/i;
const MESSAGE_QUOTE_BLOCK_RE = /<message_quote\b[^>]*>[\s\S]*?<\/message_quote>/gi;
const OUTLINE_QUOTE_ECHO_RE = /@\[(?:目录|Outline)\s+#[^\]]+\]/gi;
const IMAGE_MENTION_RE = /@image#\d+:(?:"[^"]*"|\S+)/gi;
const LEADING_ABS_FILE_MENTIONS_RE = /^(?:\s*@"(?:\/|[A-Za-z]:[\\/])[^"]+")+\s*(?=\S)/;
const ABS_FILE_MENTION_RE = /@"((?:\/|[A-Za-z]:[\\/])[^"]+)"/g;
const INTERRUPTED_ONLY_RE = /^\s*Interrupted by user\.?\s*$/i;

const FILE_EDIT_TOOL_RE = /^(?:Edit|Write|MultiEdit|NotebookEdit|write_file|edit_file|apply_patch)$/i;
const COMMAND_TOOL_RE = /^(?:Bash|Shell|RunCommand|bash|shell|exec|run_command)$/i;
const SUBAGENT_TOOL_RE = /^(?:Agent|Task|Subagent|invoke_subagent)$/i;
const TERMINAL_TOOL_STATUSES = new Set(['completed', 'done', 'cancelled', 'canceled', 'failed', 'error']);

function parseMaybeJson(val) {
  if (val && typeof val === 'object') return val;
  if (typeof val !== 'string') return null;
  try {
    const parsed = JSON.parse(val);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function firstSnippetLine(raw, maxLen = 80) {
  const s =
    String(raw || '')
      .split(/\r?\n+/)
      .map((l) => l.replace(/^\s*#{1,6}\s+/, '').replace(/\s+/g, ' ').trim())
      .find(Boolean) || '';
  return s.slice(0, maxLen);
}

function basenameOfPath(p) {
  return String(p || '').split(/[\\/]/).pop() || String(p || '');
}

export function isWorkBuddyMetaTurnText(text) {
  return WORKBUDDY_META_TURN_RE.test(String(text || ''));
}

export function cleanWorkBuddyUserText(raw) {
  let s = String(raw || '');
  if (!s.trim()) return '';

  // 1. Extract strictly human-authored <user_query> blocks when present,
  // discarding host context (<system-reminder>, <image_local_path>, etc.).
  const hasUserQuery = USER_QUERY_OPEN_RE.test(s);
  if (hasUserQuery) {
    const matches = [];
    USER_QUERY_CLOSED_RE.lastIndex = 0;
    let m;
    while ((m = USER_QUERY_CLOSED_RE.exec(s)) !== null) {
      if (m[1]) matches.push(m[1]);
    }
    if (matches.length > 0) {
      s = matches.join('\n');
    } else {
      // Truncated preview (e.g. meta lite 64KB slice) without closing </user_query>
      s = s.replace(/<system-reminder\b[^>]*>[\s\S]*?<\/system-reminder>/gi, '');
      const openMatch = s.match(USER_QUERY_OPEN_RE);
      s = openMatch && openMatch.index !== undefined ? s.slice(openMatch.index + openMatch[0].length) : s;
    }
  } else {
    s = s.replace(HOST_XML_BLOCK_RE, '');
    s = s.replace(/<\/?user_query\b[^>]*>/gi, '');
  }

  // 2. De-clutter machine quote/attachment tokens while keeping human meaning.
  const hadMessageQuote = /<message_quote\b/i.test(s);
  const hadImageMention = /@image#\d+:/i.test(s);
  const hadOutlineQuote = /@\[(?:目录|Outline)\s+#[^\]]+\]/i.test(s);

  if (hadMessageQuote) {
    s = s.replace(MESSAGE_QUOTE_BLOCK_RE, ' ');
  }
  if (hadOutlineQuote) {
    s = s.replace(OUTLINE_QUOTE_ECHO_RE, ' ');
  }
  if (hadImageMention) {
    s = s.replace(IMAGE_MENTION_RE, ' ');
  }
  s = s.replace(/^[ \t]+|[ \t]+$/gm, '');
  s = s.trim();

  // Drop leading clusters of absolute path attachments when prose follows.
  s = s.replace(LEADING_ABS_FILE_MENTIONS_RE, '');
  // Shorten any remaining mid-sentence/standalone absolute path attachments to basename.
  s = s.replace(ABS_FILE_MENTION_RE, (_m, p) => basenameOfPath(p));

  // Normalize horizontal whitespace while preserving paragraph breaks.
  s = s
    .split(/\r?\n/)
    .map((line) => line.replace(/[ \t]{2,}/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (!s) {
    if (hadMessageQuote) return '[引用内容]';
    if (hadImageMention) return '[图片附件]';
  }
  return s;
}

export function isWorkBuddyBoilerplateUserText(text) {
  const s = String(text || '').trim();
  if (!s) return true;
  if (WORKBUDDY_BOILERPLATE_PREFIX_RE.test(s)) return true;
  return false;
}

function extractContentBlocks(content, { includeInputText = false } = {}) {
  if (typeof content === 'string') return { text: content.trim(), hasMedia: false };
  if (!Array.isArray(content)) return { text: '', hasMedia: false };
  const parts = [];
  let hasMedia = false;
  for (const block of content) {
    if (!block || typeof block !== 'object') continue;
    const bt = String(block.type || '');
    if (bt === 'text' || bt === 'output_text' || (includeInputText && bt === 'input_text')) {
      const txt = typeof block.text === 'string' ? block.text.trim() : '';
      if (txt) parts.push(txt);
    } else if (bt === 'image' || bt === 'input_image' || bt === 'image_url' || bt === 'local_image') {
      hasMedia = true;
    }
  }
  return { text: parts.join('\n').trim(), hasMedia };
}

function extractOutputText(output) {
  if (typeof output === 'string') return output;
  if (Array.isArray(output)) {
    return output
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object' && typeof item.text === 'string') return item.text;
        return '';
      })
      .filter(Boolean)
      .join('\n');
  }
  if (output && typeof output === 'object') {
    if (typeof output.text === 'string') return output.text;
    if (typeof output.content === 'string') return output.content;
    if (Array.isArray(output.content)) return extractOutputText(output.content);
  }
  return '';
}

function extractUsageTokens(usage) {
  if (!usage || typeof usage !== 'object') return 0;
  const total = Number(usage.totalTokens ?? usage.total_tokens);
  if (Number.isFinite(total) && total > 0) return Math.round(total);
  const input = Number(usage.inputTokens ?? usage.input_tokens) || 0;
  const output = Number(usage.outputTokens ?? usage.output_tokens) || 0;
  const sum = input + output;
  return sum > 0 ? Math.round(sum) : 0;
}

function unwrapToolCall(rawName, rawArgs) {
  let name = String(rawName || '').trim();
  let args = parseMaybeJson(rawArgs) || {};
  if (name === 'DeferExecuteTool' && typeof args.toolName === 'string') {
    name = args.toolName.trim();
    args = parseMaybeJson(args.params) || (args.params && typeof args.params === 'object' ? args.params : {});
  }
  return { name, args };
}

function pushArtifact(evidence, entry) {
  if (!entry || (!entry.path && !entry.label)) return;
  const key = `${entry.kind || 'artifact'}::${entry.path || ''}::${entry.label || ''}`;
  if (!evidence._artifactKeys) evidence._artifactKeys = new Set();
  if (evidence._artifactKeys.has(key)) return;
  evidence._artifactKeys.add(key);
  evidence.artifacts.push({
    kind: entry.kind === 'plan' ? 'plan' : 'artifact',
    label: String(entry.label || basenameOfPath(entry.path) || 'Artifact').slice(0, 48),
    path: String(entry.path || '')
  });
}

function isIgnoredOutlineTool(name) {
  return /^(?:mcp__outline[-_]sidebar__)?outline_/i.test(String(name || ''));
}

function computeToolResultOk(obj) {
  const st = String(obj.status || '').toLowerCase();
  const rawResp = obj.providerData && obj.providerData.toolResult && obj.providerData.toolResult.rawResponse;
  const toolResult = obj.providerData && obj.providerData.toolResult;
  const outputText = extractOutputText(obj.output);

  let exitCode = null;
  if (rawResp && typeof rawResp === 'object') {
    if (typeof rawResp.exitCode === 'number') exitCode = rawResp.exitCode;
    else if (typeof rawResp.exit_code === 'number') exitCode = rawResp.exit_code;
    else if (typeof rawResp.code === 'number') exitCode = rawResp.code;
  }

  const hasRawError = Boolean(
    (rawResp && (rawResp.is_error || rawResp.isError || rawResp.interrupted || rawResp.sandboxDenied)) ||
      (toolResult && (toolResult.is_error || toolResult.isError))
  );

  const isOk =
    st !== 'incomplete' &&
    st !== 'failed' &&
    st !== 'error' &&
    !hasRawError &&
    (exitCode === null || exitCode === 0) &&
    !/exit(?:ed with)?\s+code\s*(?::|=)?\s*(?:[1-9]\d*|-\d+)/i.test(outputText);

  return { isOk, st };
}

/**
 * Parse WorkBuddy JSONL session transcript into standard messages plus Harness signals.
 */
export function parseWorkBuddyTranscriptWithSignals(jsonlText, workspaceRoots = []) {
  const text = String(jsonlText || '');
  if (!text.trim()) {
    return { messages: [], compactions: [], contextUsage: null, aiTitle: '', cwd: '' };
  }

  const baseRoots = Array.isArray(workspaceRoots) ? workspaceRoots.filter(Boolean) : [];
  const segments = [];
  const compactions = [];
  let curSeg = null;
  let aiTitle = '';
  let detectedCwd = '';
  let latestUsedTokens = 0;
  let peakTokensBeforeCompaction = 0;

  const getRoots = (recordCwd) => {
    const out = [];
    for (const r of [recordCwd, detectedCwd, ...baseRoots]) {
      if (r && !out.includes(r)) out.push(r);
    }
    return out;
  };

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line[0] !== '{') continue;
    let obj;
    try {
      obj = JSON.parse(line);
    } catch {
      continue;
    }
    if (!obj || typeof obj !== 'object') continue;

    if (!detectedCwd && typeof obj.cwd === 'string' && obj.cwd.trim()) {
      detectedCwd = obj.cwd.trim();
    }

    const type = String(obj.type || '');
    const subtype = String(obj.subtype || '');
    const ts = Number(obj.timestamp);
    const hasTs = Number.isFinite(ts) && ts > 0;

    if (type === 'ai-title' && typeof obj.aiTitle === 'string' && obj.aiTitle.trim()) {
      aiTitle = obj.aiTitle.trim().slice(0, 48);
      continue;
    }

    if (type === 'compaction' || type === 'compact_boundary' || subtype === 'compact_boundary') {
      if (segments.length > 0) {
        const idx = compactions.length + 1;
        compactions.push({
          id: String(obj.id || `wb-cp-${idx}`),
          index: idx,
          afterTurn: segments.length,
          at: hasTs ? ts : 0,
          compactedTurns: segments.length
        });
        if (latestUsedTokens > peakTokensBeforeCompaction) {
          peakTokensBeforeCompaction = latestUsedTokens;
        }
      }
      continue;
    }

    if (type === 'context-usage') {
      const ctxTokens = Number(obj.contextTokens ?? obj.usedTokens ?? obj.totalTokens);
      if (Number.isFinite(ctxTokens) && ctxTokens > 0) {
        latestUsedTokens = Math.round(ctxTokens);
      }
      continue;
    }

    if (type === 'message' && obj.role === 'user') {
      if (obj.isMeta === true) continue;

      const { text: rawUser, hasMedia } = extractContentBlocks(obj.content, { includeInputText: true });
      const hasUserQuery = USER_QUERY_OPEN_RE.test(rawUser);

      // WorkBuddy marks some real human follow-ups with startsNewUserRequest: false while keeping <user_query>.
      if (obj.providerData && obj.providerData.startsNewUserRequest === false && !hasUserQuery) continue;

      // Synthetic compaction summary injected as a user message — record compaction boundary without clearing curSeg.
      if (!hasUserQuery && /^\s*<conversation_history_summary\b/i.test(rawUser)) {
        if (segments.length > 0) {
          const idx = compactions.length + 1;
          compactions.push({
            id: String(obj.id || `wb-cp-${idx}`),
            index: idx,
            afterTurn: segments.length,
            at: hasTs ? ts : 0,
            compactedTurns: segments.length
          });
          if (latestUsedTokens > peakTokensBeforeCompaction) {
            peakTokensBeforeCompaction = latestUsedTokens;
          }
        }
        continue;
      }

      // Synthetic post-compaction continuation or background task notification — skip without clearing curSeg.
      if (
        !hasUserQuery &&
        (/^\s*Please continue with the conversation based on the summarized context above\b/i.test(rawUser) ||
          /^\s*<task-notification\b/i.test(rawUser))
      ) {
        continue;
      }

      const cleaned = cleanWorkBuddyUserText(rawUser);
      // Internal [Outline Refine] prompt turns must not pollute the outline or merge into the previous turn.
      if (isWorkBuddyMetaTurnText(cleaned)) {
        curSeg = null;
        continue;
      }
      if (isWorkBuddyBoilerplateUserText(cleaned)) {
        if (!hasMedia) continue;
      }
      const finalUser = cleaned && !isWorkBuddyBoilerplateUserText(cleaned) ? cleaned : (hasMedia ? '[图片/媒体附件]' : '');
      if (!finalUser) continue;

      curSeg = {
        userText: finalUser,
        userAt: hasTs ? ts : undefined,
        assistantTexts: [],
        reasoningBlocks: [],
        evidence: {
          touchedFiles: [],
          commands: [],
          subagents: [],
          subagentCalls: [],
          swarmAdds: [],
          artifacts: [],
          decisionChoices: []
        },
        pendingCalls: new Map(),
        pendingAskReason: '',
        lastAssistantIncomplete: false
      };
      segments.push(curSeg);
      continue;
    }

    if ((type === 'thinking' || type === 'reasoning') && curSeg) {
      const rawR = obj.thinking || obj.reasoning || obj.text || obj.summary || obj.content;
      if (rawR && curSeg.reasoningBlocks.length < 16) {
        const cue = extractScoredThinkingCues(rawR, { maxCues: 2, maxChars: 260 });
        if (cue) curSeg.reasoningBlocks.push(cue);
      }
      continue;
    }

    if (type === 'message' && obj.role === 'assistant') {
      const usageTokens = extractUsageTokens(obj.providerData && obj.providerData.usage);
      if (usageTokens > 0) latestUsedTokens = usageTokens;
      if (!curSeg) continue;
      const reasoningRaw = [];
      for (const topKey of ['thinking', 'reasoning', 'reasoning_content']) {
        if (obj[topKey]) reasoningRaw.push(obj[topKey]);
      }
      if (Array.isArray(obj.content)) {
        for (const b of obj.content) {
          if (!b || typeof b !== 'object') continue;
          if (b.type === 'thinking' || b.type === 'reasoning' || b.type === 'reasoning_content') {
            const piece = b.thinking || b.reasoning || b.reasoning_content || b.text || b.summary;
            if (piece) reasoningRaw.push(piece);
          }
        }
      }
      if (reasoningRaw.length > 0 && curSeg.reasoningBlocks.length < 16) {
        const cue = extractScoredThinkingCues(reasoningRaw, { maxCues: 2, maxChars: 260 });
        if (cue) curSeg.reasoningBlocks.push(cue);
      }
      const { text: aText } = extractContentBlocks(obj.content, { includeInputText: false });
      if (aText && !(INTERRUPTED_ONLY_RE.test(aText) && curSeg.assistantTexts.length > 0)) {
        curSeg.assistantTexts.push(aText);
      }
      curSeg.finalReply = Boolean(aText && obj.phase !== 'commentary' && !INTERRUPTED_ONLY_RE.test(aText) &&
        (!obj.status || /^(completed|done)$/i.test(obj.status)));
      curSeg.lastAssistantIncomplete = String(obj.status || '').toLowerCase() === 'incomplete';
      continue;
    }

    if (!curSeg) continue;

    if (type === 'function_call') {
      curSeg.finalReply = false;
      const { name, args } = unwrapToolCall(obj.name, obj.arguments);
      if (!name || isIgnoredOutlineTool(name)) continue;
      const callId = String(obj.callId || obj.id || '');
      const callCwd = typeof obj.cwd === 'string' && obj.cwd.trim() ? obj.cwd.trim() : detectedCwd;
      if (callId) {
        curSeg.pendingCalls.set(callId, {
          name,
          args,
          cwd: callCwd,
          at: hasTs ? ts : 0
        });
      }

      if (/^AskUserQuestion$/i.test(name)) {
        const qs = Array.isArray(args.questions) ? args.questions : [];
        const firstQ =
          qs[0] && (qs[0].question || qs[0].header || qs[0].prompt)
            ? firstSnippetLine(qs[0].question || qs[0].header || qs[0].prompt, 120)
            : '';
        curSeg.pendingAskReason = firstQ || firstSnippetLine(args.question || args.prompt || '', 120) || '等待用户输入';
      } else if (SUBAGENT_TOOL_RE.test(name)) {
        const role = String(args.role || args.Role || args.subagent_type || args.description || name).trim().slice(0, 48);
        if (role && !curSeg.evidence.subagents.includes(role) && curSeg.evidence.subagents.length < 5) {
          curSeg.evidence.subagents.push(role);
        }
      } else if (/^present_files$/i.test(name)) {
        const files = Array.isArray(args.files) ? args.files : [];
        const presCwd = (typeof args.cwd === 'string' && args.cwd.trim()) || callCwd;
        const roots = getRoots(presCwd);
        for (const f of files) {
          const rawPath = typeof f === 'string' ? f : (f && (f.path || f.file_path || f.filePath)) || '';
          const title = f && typeof f === 'object' ? (f.title || f.name || '') : '';
          const rel = rawPath ? normalizeRelPath(String(rawPath), roots[0] || '', roots) : '';
          const label = firstSnippetLine(title || basenameOfPath(rel || rawPath), 48) || 'Artifact';
          pushArtifact(curSeg.evidence, { kind: 'artifact', label, path: rel });
        }
      } else if (/^show_widget$/i.test(name)) {
        pushArtifact(curSeg.evidence, {
          kind: 'artifact',
          label: firstSnippetLine(args.title || 'Widget', 48) || 'Widget',
          path: ''
        });
      } else if (/^(?:ExitPlanMode|EnterPlanMode)$/i.test(name)) {
        const planPath = typeof args.file_path === 'string' ? args.file_path : (typeof args.path === 'string' ? args.path : '');
        const roots = getRoots(callCwd);
        const rel = planPath ? normalizeRelPath(planPath, roots[0] || '', roots) : '';
        const planLabel = firstSnippetLine(args.plan || args.title || basenameOfPath(rel) || 'Plan', 48) || 'Plan';
        if (rel || args.plan || args.title || /^ExitPlanMode$/i.test(name)) {
          pushArtifact(curSeg.evidence, { kind: 'plan', label: planLabel, path: rel });
        }
      }
      continue;
    }

    if (type === 'function_call_result') {
      const callId = String(obj.callId || '');
      const recorded = callId ? curSeg.pendingCalls.get(callId) : null;
      if (callId) curSeg.pendingCalls.delete(callId);
      const name = (recorded && recorded.name) || String(obj.name || '').trim();
      if (!name || isIgnoredOutlineTool(name)) continue;

      const args = (recorded && recorded.args) || {};
      const recordCwd = (recorded && recorded.cwd) || (typeof obj.cwd === 'string' && obj.cwd.trim()) || detectedCwd;
      const { isOk, st } = computeToolResultOk(obj);

      if (/^AskUserQuestion$/i.test(name)) {
        if (TERMINAL_TOOL_STATUSES.has(st)) {
          curSeg.pendingAskReason = '';
        }
        if (isOk && (!st || st === 'completed' || st === 'done')) {
          const qs = Array.isArray(args.questions) ? args.questions : [];
          if (qs.length > 0) {
            const rawResp = obj.providerData && obj.providerData.toolResult && obj.providerData.toolResult.rawResponse;
            const structuredAns =
              (rawResp && typeof rawResp === 'object' ? (rawResp.answers ?? rawResp) : null) ??
              extractOutputText(obj.output);
            let extracted = extractStructuredQuestionDecisions(qs, structuredAns);
            if (extracted.length === 0 && rawResp && obj.output) {
              extracted = extractStructuredQuestionDecisions(qs, extractOutputText(obj.output));
            }
            for (const dc of extracted) {
              if (!dc || !dc.chosen) continue;
              const dup = curSeg.evidence.decisionChoices.some((x) => x.question === dc.question && x.chosen === dc.chosen);
              if (!dup && curSeg.evidence.decisionChoices.length < 4) {
                curSeg.evidence.decisionChoices.push(dc);
              }
            }
          }
        }
      } else if (FILE_EDIT_TOOL_RE.test(name) && isOk) {
        const rawPath = args.file_path || args.path || args.notebook_path || args.Path || '';
        if (rawPath) {
          const roots = getRoots(recordCwd);
          const rel = normalizeRelPath(String(rawPath), roots[0] || '', roots);
          if (rel && !curSeg.evidence.touchedFiles.includes(rel)) {
            curSeg.evidence.touchedFiles.push(rel);
          }
        }
      } else if (COMMAND_TOOL_RE.test(name)) {
        const cmd = String(args.command || args.CommandLine || '').trim();
        if (cmd) {
          const cmdEntry = upsertCommandEvidence(curSeg.evidence.commands, cmd, isOk, {
            failureHint: !isOk ? extractCommandFailureHint(extractOutputText(obj.output)) : ''
          });
          if (cmdEntry && hasTs) cmdEntry.at = ts;
        }
      }
    }
  }

  const messages = [];
  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    delete seg.evidence._artifactKeys;

    const userMsg = { role: 'user', source: { kind: 'user' }, content: seg.userText };
    if (Number.isFinite(seg.userAt)) userMsg.createdAt = seg.userAt;
    messages.push(userMsg);

    const hasEvidence =
      seg.evidence.touchedFiles.length > 0 ||
      seg.evidence.commands.length > 0 ||
      seg.evidence.subagents.length > 0 ||
      seg.evidence.artifacts.length > 0 ||
      seg.evidence.decisionChoices.length > 0;

    let status = '';
    let gateReason = '';
    if (i === segments.length - 1) {
      if (seg.pendingAskReason) {
        status = 'NEEDOK';
        gateReason = seg.pendingAskReason;
      } else if (seg.pendingCalls.size > 0 || (seg.lastAssistantIncomplete && seg.assistantTexts.length === 0)) {
        status = 'DOING';
      }
    }

    const reasoningCue = seg.reasoningBlocks && seg.reasoningBlocks.length > 0
      ? extractScoredThinkingCues(seg.reasoningBlocks, { maxCues: 2, maxChars: 260 })
      : '';
    if (seg.assistantTexts.length > 0) {
      for (let j = 0; j < seg.assistantTexts.length; j += 1) {
        const isLast = j === seg.assistantTexts.length - 1;
        const assistantMsg = {
          role: 'assistant',
          content: seg.assistantTexts[j]
        };
        if (isLast) {
          assistantMsg.finalReply = Boolean(seg.finalReply && !status);
          assistantMsg.evidence = seg.evidence;
          if (reasoningCue) assistantMsg.reasoningPreview = reasoningCue;
          if (status) assistantMsg.turnStatus = status;
          if (gateReason) assistantMsg.gateReason = gateReason;
        }
        messages.push(assistantMsg);
      }
    } else if (hasEvidence || status || reasoningCue) {
      const assistantMsg = {
        role: 'assistant',
        content: '',
        evidence: seg.evidence
      };
      if (reasoningCue) assistantMsg.reasoningPreview = reasoningCue;
      if (status) assistantMsg.turnStatus = status;
      if (gateReason) assistantMsg.gateReason = gateReason;
      messages.push(assistantMsg);
    }
  }

  let contextUsage = null;
  if (latestUsedTokens > 0) {
    if (compactions.length > 0 && peakTokensBeforeCompaction > 0) {
      contextUsage = {
        usedTokens: latestUsedTokens,
        maxTokens: peakTokensBeforeCompaction,
        mode: 'adaptive'
      };
    } else {
      contextUsage = {
        usedTokens: latestUsedTokens,
        maxTokens: 0,
        mode: 'tokens-only'
      };
    }
  }

  return { messages, compactions, contextUsage, aiTitle, cwd: detectedCwd };
}

export function parseWorkBuddyTranscript(jsonlText, workspaceRoots = []) {
  return parseWorkBuddyTranscriptWithSignals(jsonlText, workspaceRoots).messages;
}
