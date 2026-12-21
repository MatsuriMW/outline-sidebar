import {
  extractMessageText,
  normalizeRelPath,
  upsertCommandEvidence
} from '../outline-core.mjs';

const FILE_EDIT_TOOL_RE = /^(write|edit|multi_edit|apply_patch|write_file|edit_file)$/i;
const SHELL_TOOL_RE = /^(bash|shell|run_command|exec)$/i;
const SUBAGENT_TOOL_RE = /^(subagent|task|delegate|invoke_subagent|agent_team)$/i;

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

/**
 * Parse DSH derived messages (plus optional snapshotEvents for timestamps & tool results)
 * into standard message objects carrying `evidence` for `buildNodesFromMessages`.
 */
export function parseDshMessages(messages = [], workspaceRoots = [], events = []) {
  const roots = Array.isArray(workspaceRoots) ? workspaceRoots.filter(Boolean) : [];
  const toolResults = new Map();
  const userTimes = new Map();
  const assistantTimes = new Map();

  if (Array.isArray(events)) {
    for (const ev of events) {
      if (!ev || typeof ev !== 'object') continue;
      const evTime = Number.isFinite(ev.time) ? ev.time : NaN;
      if (ev.type === 'tool/result' && ev.data && typeof ev.data === 'object') {
        const msg = ev.data.message && typeof ev.data.message === 'object' ? ev.data.message : {};
        const cid = msg.toolCallId || (msg.source && msg.source.callId) || ev.data.callId || '';
        if (cid) {
          toolResults.set(String(cid), {
            isError: Boolean(ev.data.isError || msg.isError),
            text: extractMessageText(msg),
            time: evTime
          });
        }
      } else if (ev.type === 'user/message' && ev.data && ev.data.id && Number.isFinite(evTime)) {
        userTimes.set(String(ev.data.id), evTime);
      } else if (
        ev.type === 'assistant/message' &&
        ev.data &&
        ev.data.message &&
        ev.data.message.id &&
        Number.isFinite(evTime)
      ) {
        assistantTimes.set(String(ev.data.message.id), evTime);
      }
    }
  }

  for (const m of Array.isArray(messages) ? messages : []) {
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

  const out = [];
  for (const m of Array.isArray(messages) ? messages : []) {
    if (!m || typeof m !== 'object') continue;
    if (m.role === 'user') {
      const ts = (m.id && userTimes.get(String(m.id))) || (Number.isFinite(m.createdAt) ? m.createdAt : NaN);
      out.push(Number.isFinite(ts) ? { ...m, createdAt: ts } : m);
      continue;
    }
    if (m.role !== 'assistant') continue;

    const text = extractMessageText(m);
    const ts =
      (m.id && assistantTimes.get(String(m.id))) || (Number.isFinite(m.createdAt) ? m.createdAt : NaN);
    const toolBlocks = [];
    if (Array.isArray(m.content)) {
      for (const b of m.content) {
        if (b && (b.type === 'tool-call' || b.type === 'tool_use')) {
          toolBlocks.push(b);
        }
      }
    }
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
      swarmAdds: []
    };

    for (const tc of toolBlocks) {
      const tcName = String(tc.name || '');
      if (!tcName || tcName.startsWith('outline_')) continue;
      const args = parseToolArgs(tc.arguments ?? tc.input ?? tc.args);
      const cid = String(tc.id || tc.callId || '');
      const res = cid ? toolResults.get(cid) : undefined;
      const isOk = !(res && res.isError);

      if (FILE_EDIT_TOOL_RE.test(tcName)) {
        const rawPath = args.file_path || args.filePath || args.path || args.Path || '';
        if (rawPath && isOk) {
          const rel = normalizeRelPath(String(rawPath), roots[0] || '', roots);
          if (rel && !evidence.touchedFiles.includes(rel)) {
            evidence.touchedFiles.push(rel);
          }
        }
      } else if (SHELL_TOOL_RE.test(tcName)) {
        const rawCmd = args.command || args.CommandLine || args.cmd || '';
        if (rawCmd) {
          const cmdOk =
            isOk && !/exit(?:ed)? with code (?:[1-9]\d*|-\d+)/i.test((res && res.text) || '');
          const entry = upsertCommandEvidence(evidence.commands, rawCmd, cmdOk);
          if (entry && res && Number.isFinite(res.time)) entry.at = res.time;
          else if (entry && Number.isFinite(ts)) entry.at = ts;
        }
      } else if (SUBAGENT_TOOL_RE.test(tcName)) {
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
      evidence.subagentCalls.length > 0;
    if (text || hasEvidence) {
      const msg = { role: 'assistant', source: m.source || { kind: 'model' }, content: text };
      if (hasEvidence) msg.evidence = evidence;
      out.push(msg);
    }
  }

  return out;
}
