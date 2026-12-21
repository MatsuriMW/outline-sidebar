import { normalizeRelPath } from '../fs-utils.mjs';
import { upsertCommandEvidence } from '../evidence.mjs';
import { summarizeSubagentContent } from '../turn-builder.mjs';

const TRACKED_TOOLS = new Set(['write_file', 'edit_file', 'run_command', 'invoke_subagent', 'swarm']);
const KEPT_LINE_RE = /"type"\s*:\s*"(?:USER_INPUT|PLANNER_RESPONSE|SYSTEM_MESSAGE)"/;
const GENERIC_LINE_RE = /"type"\s*:\s*"GENERIC"/;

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
