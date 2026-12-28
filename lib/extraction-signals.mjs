// Shared zero-dependency signal extraction, redaction, and turn-milestone helpers.

const ANSI_ESCAPE_RE = /\x1B\[[0-9;]*[A-Za-z]/g;
const BASE64_TOKEN_RE = /[A-Za-z0-9+/=_-]{48,}/g;
const SINGLE_CIPHER_BLOB_RE = /^[A-Za-z0-9+/=_-]{64,}$/;

const STRONG_PIVOT_RE =
  /(?:改为|改用|换成|排除|放弃|根因|权衡|决定|原来|因此选|转而|最终选|问题在于|关键在于|核心问题|\b(?:root\s+cause|rule(?:d)?\s+out|switch(?:ed|ing)?\s+to|pivot(?:ed|ing)?|decid(?:e|ed|ing)|abandon(?:ed)?|reject(?:ed)?|trade-?off|turns?\s+out|rather\s+than|instead\s+of|realize[ds]?)\b)/i;

const WEAK_CONTRAST_RE =
  /(?:但是|不过|然而|反而|其实|关键|不如|避免|风险|矛盾|不对|等等|应该改|还是选|实际上|\b(?:actually|however|instead|better\s+to|avoid|conflict|wait,|hold\s+on)\b)/i;

const SPECIFIC_ERROR_LINE_RE =
  /(?:\b(?:AssertionError|SyntaxError|TypeError|ReferenceError|RangeError|URIError|EvalError|ENOENT|EACCES|EPERM|ECONNREFUSED|ETIMEDOUT)\b|\bError:|\bFAIL\b|\bERR!|\bfatal:|\bpanic:)/;

const EXIT_CODE_LINE_RE = /exit(?:ed with)?\s+code\s*(?::|=)?\s*(?:[1-9]\d*|-\d+)/i;

const POLITE_OFFER_RE =
  /(?:需要我(?:帮你|为你|再|继续|顺便|进一步)|要不要我|是否需要我|还有什么(?:其他)?(?:我可以|需要我)|要我(?:顺便|继续|帮你).*吗|如果你需要|随时告诉我|\b(?:would\s+you\s+like\s+me\s+to|do\s+you\s+want\s+me\s+to|shall\s+i\s|should\s+i\s+also|want\s+me\s+to\s|let\s+me\s+know\s+if\s+you|anything\s+else\s+i\s+can\s+help|feel\s+free\s+to\s+ask)\b)/i;

const LOG_STACK_SIGNAL_RE =
  /(?:Traceback\s+\(most recent call last\)|^\s*at\s+\S.*:\d+|\b(?:AssertionError|SyntaxError|TypeError|ReferenceError|RangeError|ENOENT|EACCES|EPERM|ERR!|FAIL\s+\S+|Error:|fatal:|panic:)\b|^\[(?:ERROR|FATAL|WARN)\]|^\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}:\d{2})/im;

const LOG_LINE_PREFIX_RE =
  /^(?:>\s+|\[(?:ERROR|FATAL|WARN|INFO)\]|npm\s+ERR!|FAIL\s+|Traceback\b|(?:Assertion|Syntax|Type|Reference|Range|URI|Eval)?Error:|fatal:|panic:|at\s+\S|\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2})/i;

const THINKING_WINDOW_LEN = 600;
const THINKING_THREE_WINDOW_THRESHOLD = 1800;

function shannonEntropy(str) {
  const s = String(str || '');
  if (!s) return 0;
  const counts = new Map();
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    counts.set(ch, (counts.get(ch) || 0) + 1);
  }
  let ent = 0;
  const len = s.length;
  for (const cnt of counts.values()) {
    const p = cnt / len;
    ent -= p * Math.log2(p);
  }
  return ent;
}

export function isHighEntropyCipherBlob(text) {
  const s = String(text || '').trim();
  if (!s) return false;
  if (!/\s/.test(s) && SINGLE_CIPHER_BLOB_RE.test(s) && shannonEntropy(s) >= 4.0) {
    return true;
  }
  const nonWsLen = s.replace(/\s+/g, '').length;
  if (nonWsLen < 64) return false;
  BASE64_TOKEN_RE.lastIndex = 0;
  let blobChars = 0;
  let m;
  while ((m = BASE64_TOKEN_RE.exec(s)) !== null) {
    const tok = m[0];
    if (shannonEntropy(tok) >= 3.8) {
      blobChars += tok.length;
    }
  }
  return blobChars / nonWsLen > 0.75;
}

function stripInlineCipherBlobs(text) {
  return String(text || '').replace(BASE64_TOKEN_RE, (tok) =>
    shannonEntropy(tok) >= 3.8 ? ' ' : tok
  );
}

function cleanCueSentence(raw) {
  return stripInlineCipherBlobs(String(raw || ''))
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[`*_#]+/g, '')
    .replace(/^\s*(?:[-*•>]+|\d+[.)、])\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const ASCII_WORD_CHAR_RE = /[A-Za-z0-9_-]/;

function snapStartToBoundary(text, start, end) {
  if (start <= 0 || start >= end) return start;
  // Prefer snapping backward to the start of the sentence containing `start` so we keep complete decisions.
  const lookStart = Math.max(0, start - 180);
  const backStr = text.slice(lookStart, start);
  const boundaryRe = /(?:[。！？!?；;]|\.(?=\s)|\r?\n)\s+/g;
  let lastEnd = -1;
  let m;
  while ((m = boundaryRe.exec(backStr))) {
    lastEnd = lookStart + m.index + m[0].length;
  }
  if (lastEnd >= 0 && lastEnd <= start) return lastEnd;
  if (ASCII_WORD_CHAR_RE.test(text[start - 1]) && ASCII_WORD_CHAR_RE.test(text[start])) {
    let s = start;
    while (s < end && ASCII_WORD_CHAR_RE.test(text[s])) s += 1;
    while (s < end && /\s/.test(text[s])) s += 1;
    if (s < end) return s;
  }
  return start;
}

function sliceWordSafe(text, rawStart, rawEnd) {
  let start = snapStartToBoundary(text, Math.max(0, rawStart), Math.min(text.length, rawEnd));
  let end = Math.min(text.length, rawEnd);
  if (end < text.length && end > start && ASCII_WORD_CHAR_RE.test(text[end - 1]) && ASCII_WORD_CHAR_RE.test(text[end])) {
    let e = end;
    while (e > start && ASCII_WORD_CHAR_RE.test(text[e - 1])) e -= 1;
    while (e > start && /\s/.test(text[e - 1])) e -= 1;
    if (e > start) end = e;
  }
  return text.slice(start, end);
}

function sampleThreeWindows(raw) {
  const text = String(raw || '').trim();
  if (!text) return '';
  if (text.length <= THINKING_THREE_WINDOW_THRESHOLD) return text;
  const head = sliceWordSafe(text, 0, THINKING_WINDOW_LEN);
  const midStart = Math.max(0, Math.floor(text.length / 2) - Math.floor(THINKING_WINDOW_LEN / 2));
  const mid = sliceWordSafe(text, midStart, midStart + THINKING_WINDOW_LEN);
  const tail = sliceWordSafe(text, text.length - THINKING_WINDOW_LEN, text.length);
  return `${head}\n${mid}\n${tail}`;
}

function extractThinkingText(rawBlock) {
  if (typeof rawBlock === 'string') return rawBlock;
  if (!rawBlock || typeof rawBlock !== 'object') return '';
  if (typeof rawBlock.text === 'string') return rawBlock.text;
  if (typeof rawBlock.thinking === 'string') return rawBlock.thinking;
  if (typeof rawBlock.reasoning === 'string') return rawBlock.reasoning;
  if (Array.isArray(rawBlock.summary)) {
    return rawBlock.summary.map(extractThinkingText).filter(Boolean).join('\n');
  }
  if (typeof rawBlock.summary === 'string') return rawBlock.summary;
  return '';
}

function scoreThinkingSentence(sent) {
  let score = 0;
  if (STRONG_PIVOT_RE.test(sent)) score += 3;
  if (WEAK_CONTRAST_RE.test(sent)) score += 1;
  return score;
}

/**
 * Score pivot/decision cues across head/middle/tail windows, skipping high-entropy cipher blobs.
 * Equal scores prefer later sentences (final settled decision over early abandoned thoughts).
 */
export function extractScoredThinkingCues(thinkingBlocks, { maxCues = 2, maxChars = 260 } = {}) {
  const cueCap = Number.isFinite(Number(maxCues)) && Number(maxCues) > 0 ? Math.floor(Number(maxCues)) : 2;
  const charCap = Number.isFinite(Number(maxChars)) && Number(maxChars) > 0 ? Math.floor(Number(maxChars)) : 260;
  const list = Array.isArray(thinkingBlocks)
    ? thinkingBlocks
    : thinkingBlocks !== null && thinkingBlocks !== undefined
      ? [thinkingBlocks]
      : [];
  if (list.length === 0) return '';

  const candidates = [];
  let order = 0;
  for (const rawBlock of list) {
    const rawText = extractThinkingText(rawBlock).trim();
    if (!rawText || isHighEntropyCipherBlob(rawText)) continue;
    const sampled = sampleThreeWindows(rawText);
    const sentences = sampled.split(/(?<=[。！？!?；;]|\.(?=\s|$))\s*|\r?\n+/);
    for (const rawSent of sentences) {
      const sent = cleanCueSentence(rawSent);
      if (sent.length < 10) continue;
      const score = scoreThinkingSentence(sent);
      if (score <= 0) continue;
      candidates.push({ sent, score, order, key: sent.toLowerCase().slice(0, 32) });
      order += 1;
    }
  }
  if (candidates.length === 0) return '';

  candidates.sort((a, b) => b.score - a.score || b.order - a.order);
  const picked = [];
  const seen = new Set();
  for (const item of candidates) {
    if (seen.has(item.key)) continue;
    seen.add(item.key);
    picked.push(item);
    if (picked.length >= cueCap) break;
  }
  picked.sort((a, b) => a.order - b.order);
  const joined = picked.map((p) => p.sent).join(' · ');
  return joined.length > charCap ? `${joined.slice(0, Math.max(1, charCap - 1)).trimEnd()}…` : joined;
}

export function redactSensitiveText(text) {
  return String(text || '')
    .replace(ANSI_ESCAPE_RE, '')
    .replace(/\bsk-[A-Za-z0-9_-]{8,}\b/g, '[REDACTED]')
    .replace(/\bAIza[0-9A-Za-z_-]{12,}\b/g, '[REDACTED]')
    .replace(/\b(?:ghp|gho|ghu|ghs)_[A-Za-z0-9]{12,}\b/g, '[REDACTED]')
    .replace(/\bgithub_pat_[A-Za-z0-9_]{12,}\b/g, '[REDACTED]')
    .replace(/\b(Bearer)\s+[A-Za-z0-9._~+/=-]{8,}/gi, '$1 [REDACTED]')
    .replace(
      /(\b(?:api[_-]?key|access[_-]?token|auth[_-]?token|secret|password|passwd|token|key)\s*[:=]\s*["']?)([^\s"'&;,]{4,})(["']?)/gi,
      '$1[REDACTED]$3'
    );
}

export function extractCommandFailureHint(outputText, maxChars = 90) {
  const cap = Number.isFinite(Number(maxChars)) && Number(maxChars) > 0 ? Math.floor(Number(maxChars)) : 90;
  const raw = String(outputText || '');
  if (!raw.trim()) return '';
  const lines = raw
    .replace(ANSI_ESCAPE_RE, '')
    .split(/\r?\n+/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  let specific = '';
  let exitLine = '';
  for (const line of lines) {
    if (!specific && SPECIFIC_ERROR_LINE_RE.test(line)) {
      specific = line;
      break;
    }
    if (!exitLine && EXIT_CODE_LINE_RE.test(line)) {
      exitLine = line;
    }
  }
  const chosen = specific || exitLine;
  if (!chosen) return '';
  const redacted = redactSensitiveText(chosen).replace(/\s+/g, ' ').trim();
  if (!redacted) return '';
  return redacted.length > cap ? `${redacted.slice(0, Math.max(1, cap - 1)).trimEnd()}…` : redacted;
}

export function isPoliteOfferQuestion(text) {
  const s = String(text || '').trim();
  if (!s) return false;
  return POLITE_OFFER_RE.test(s);
}

export function extractLogOrStackTitle(userText) {
  const raw = String(userText || '').trim();
  if (!raw || !LOG_STACK_SIGNAL_RE.test(raw)) return '';
  const lines = raw
    .replace(ANSI_ESCAPE_RE, '')
    .split(/\r?\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return '';

  // Keep normal natural-language prompts whose line 1 isn't a log/stack line
  const first = lines[0];
  const looksLikePastedLog =
    LOG_LINE_PREFIX_RE.test(first) ||
    (lines.length >= 2 && lines.some((l) => /^\s*at\s+\S.*:\d+/.test(l) || /^Traceback\b/.test(l)));
  if (!looksLikePastedLog) return '';

  let best = '';
  for (const line of lines) {
    if (/^(?:AssertionError|SyntaxError|TypeError|ReferenceError|RangeError|URIError|EvalError)\b/.test(line)) {
      best = line;
      break;
    }
    if (!best && /\b(?:Error:|fatal:|panic:|FAIL\s+\S+|ERR!\s+\S+)/.test(line)) {
      best = line.replace(/^npm\s+/i, '');
    }
  }
  if (!best) {
    best = lines.find((l) => LOG_LINE_PREFIX_RE.test(l)) || first;
  }
  const clean = redactSensitiveText(best)
    .replace(/^>\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return '';
  return clean.length > 48 ? `${clean.slice(0, 47).trimEnd()}…` : clean;
}

function snippetOf(raw, maxLen = 48) {
  const first = String(raw || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .split(/\r?\n+/)
    .map((l) => l.replace(/^\s*(?:#{1,6}\s+|[-*•>]\s+|\d+[.)、]\s*)/, '').replace(/\s+/g, ' ').trim())
    .find(Boolean) || '';
  return first.length > maxLen ? `${first.slice(0, maxLen - 1).trimEnd()}…` : first;
}

/**
 * Extract 2..4 concise chronological internal milestones for multi-step mega-turns.
 */
export function extractTurnMilestones(turn, node) {
  if (!turn || !node) return [];
  const assistantList = Array.isArray(turn.assistant)
    ? turn.assistant.map((s) => String(s || '').trim()).filter(Boolean)
    : [];
  if (assistantList.length < 3) return [];

  const artifacts = Array.isArray(node.artifacts) ? node.artifacts : [];
  const hasPlanArtifact = artifacts.some((a) => a && a.kind === 'plan');
  const touchedCount = Array.isArray(node.touchedFiles) ? node.touchedFiles.length : 0;
  const cmdList = Array.isArray(node.commands) ? node.commands : [];
  const qualifies =
    hasPlanArtifact ||
    Boolean(node.recoveredFromError) ||
    (Number(turn.toolBatches) || 0) >= 3 ||
    touchedCount + cmdList.length >= 4;
  if (!qualifies) return [];

  const out = [];
  const seen = new Set();
  const push = (raw) => {
    const clean = String(raw || '').replace(/\s+/g, ' ').trim();
    if (!clean || clean.length < 4) return;
    const clipped = clean.length > 60 ? `${clean.slice(0, 59).trimEnd()}…` : clean;
    const key = clipped.toLowerCase().slice(0, 28);
    if (seen.has(key) || out.length >= 4) return;
    seen.add(key);
    out.push(clipped);
  };

  if (hasPlanArtifact) {
    const plan = artifacts.find((a) => a && a.kind === 'plan');
    if (plan && plan.label) push(`方案: ${plan.label}`);
  }

  for (let i = 0; i < assistantList.length && out.length < 3; i += 1) {
    const text = assistantList[i];
    const headingMatch = text.match(/^\s*#{1,6}\s+(.+)$/m);
    const stepText = headingMatch ? snippetOf(headingMatch[1], 44) : snippetOf(text, 44);
    if (stepText && stepText.length >= 6) push(stepText);
  }

  if (node.recoveredFromError) {
    push(node.failureHint ? `遇错恢复: ${node.failureHint}` : '遇错恢复');
  }

  const verifiedCmd = cmdList.find((c) => c && c.isOk && c.verified);
  if (verifiedCmd && verifiedCmd.command) {
    push(`验证通过: ${verifiedCmd.command}`);
  }

  return out.length >= 2 ? out.slice(0, 4) : [];
}

function stripRecommendedLabel(s) {
  return String(s || '').replace(/^\s*\(Recommended\)\s*/i, '').replace(/\s+/g, ' ').trim();
}

function escapeRegExpToken(s) {
  return String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeQuestionOptionLabel(rawOpt) {
  if (typeof rawOpt === 'string') return stripRecommendedLabel(rawOpt);
  if (rawOpt && typeof rawOpt === 'object') {
    const val = rawOpt.label ?? rawOpt.text ?? rawOpt.title ?? rawOpt.value ?? '';
    return stripRecommendedLabel(val);
  }
  return '';
}

function normalizeAnswerValueToList(val) {
  if (typeof val === 'string') {
    const t = val.trim();
    return t ? [t] : [];
  }
  if (Array.isArray(val)) {
    return val.map((x) => (typeof x === 'string' ? x.trim() : '')).filter(Boolean);
  }
  if (val && typeof val === 'object') {
    if (Array.isArray(val.answers)) return normalizeAnswerValueToList(val.answers);
    if (typeof val.answer === 'string' || Array.isArray(val.answer)) return normalizeAnswerValueToList(val.answer);
    if (typeof val.value === 'string' || Array.isArray(val.value)) return normalizeAnswerValueToList(val.value);
    if (typeof val.label === 'string') return normalizeAnswerValueToList(val.label);
  }
  return [];
}

function matchChosenOptions(optionLabels, chosenRawList, isMulti) {
  const chosenSet = new Set();
  const cleanedInputs = chosenRawList.map((s) => stripRecommendedLabel(s)).filter(Boolean);
  if (cleanedInputs.length === 0 || optionLabels.length === 0) return chosenSet;

  if (!isMulti && cleanedInputs.length === 1 && !cleanedInputs[0].includes('\n')) {
    const single = cleanedInputs[0];
    for (const opt of optionLabels) {
      if (opt && single === opt) chosenSet.add(opt);
    }
    if (chosenSet.size > 0) return chosenSet;
  }

  for (const input of cleanedInputs) {
    let exact = false;
    for (const opt of optionLabels) {
      if (opt && input === opt) {
        chosenSet.add(opt);
        exact = true;
      }
    }
    if (exact) continue;
    let remaining = input
      .split(/(\n|,\s*|;\s*|、)/)
      .map((part) => (part === '\n' || /^(?:,\s*|;\s*|、)$/.test(part) ? part : stripRecommendedLabel(part)))
      .join('')
      .trim();
    const sorted = optionLabels.slice().sort((a, b) => b.length - a.length);
    for (const opt of sorted) {
      if (!opt || chosenSet.has(opt)) continue;
      const re = new RegExp(`(?:^|,\\s*|;\\s*|\\n\\s*|、)${escapeRegExpToken(opt)}(?=$|,\\s*|;\\s*|\\n|、)`);
      if (re.test(remaining)) {
        chosenSet.add(opt);
        remaining = remaining.replace(re, ',').trim();
      }
    }
  }
  return chosenSet;
}

function parseQuotedAnswerPairs(text) {
  const map = new Map();
  const re = /"([^"\r\n]{1,200})"\s*=\s*"([^"]*)"/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const k = m[1].trim();
    const v = m[2].trim();
    if (k && v) map.set(k, v);
  }
  return map;
}

function parseNumberedAnswerLines(text) {
  const map = new Map();
  const re = /(?:^|\n)A(\d+):\s*([\s\S]*?)(?=\nA\d+:|$)/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const v = m[2].trim();
    if (v) map.set(Number(m[1]), v);
  }
  return map;
}

const NON_ANSWER_TEXT_RE = /^(?:cancelled|canceled|declined|aborted|error|failed|timeout|timed out|user (?:cancelled|canceled|declined|rejected))\b/i;

/**
 * Extract structured `{ question, chosen, rejected }` decision triples across Codex
 * `request_user_input` / `<send_user_message_question_reply>` and WorkBuddy `AskUserQuestion` formats.
 */
export function extractStructuredQuestionDecisions(questions, rawAnswerData) {
  if (!Array.isArray(questions) || questions.length === 0) return [];
  if (rawAnswerData === null || rawAnswerData === undefined) return [];

  let answerObj = null;
  let answerArr = null;
  let answerText = '';
  if (Array.isArray(rawAnswerData)) {
    answerArr = rawAnswerData;
  } else if (typeof rawAnswerData === 'object') {
    answerObj = rawAnswerData;
    if (typeof rawAnswerData.text === 'string') answerText = rawAnswerData.text.trim();
    if (answerObj.answers && typeof answerObj.answers === 'object' && !Array.isArray(answerObj.answers)) {
      answerObj = answerObj.answers;
    } else if (Array.isArray(answerObj.answers)) {
      answerArr = answerObj.answers;
    } else if (Array.isArray(answerObj.content)) {
      const joined = answerObj.content
        .map((c) => (typeof c === 'string' ? c : c && typeof c.text === 'string' ? c.text : ''))
        .filter(Boolean)
        .join('\n')
        .trim();
      if (joined) answerText = joined;
    }
  } else if (typeof rawAnswerData === 'string') {
    const trimmed = rawAnswerData.trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed && typeof parsed === 'object') {
          return extractStructuredQuestionDecisions(questions, parsed);
        }
      } catch {
        // Fall through to text parsing
      }
    }
    answerText = trimmed;
  }

  const cleanedText = answerText
    .replace(/^(?:Created At|Completed At|Duration):[^\n]*\n?/gm, '')
    .trim();
  const quotedPairs = cleanedText ? parseQuotedAnswerPairs(cleanedText) : new Map();
  const numberedLines = cleanedText ? parseNumberedAnswerLines(cleanedText) : new Map();

  const out = [];
  for (let idx = 0; idx < questions.length && out.length < 4; idx += 1) {
    const q = questions[idx];
    if (!q || typeof q !== 'object') continue;
    const qText = String(q.question || q.prompt || q.header || '').replace(/\s+/g, ' ').trim();
    const qHeader = String(q.header || '').replace(/\s+/g, ' ').trim();
    const qId = String(q.id || '').trim();
    const optionLabels = Array.isArray(q.options)
      ? q.options.map(normalizeQuestionOptionLabel).filter(Boolean)
      : [];

    let chosenList = [];
    if (answerObj && typeof answerObj === 'object') {
      for (const k of [qId, qText, qHeader, String(idx), String(idx + 1)]) {
        if (!k) continue;
        if (Object.prototype.hasOwnProperty.call(answerObj, k)) {
          chosenList = normalizeAnswerValueToList(answerObj[k]);
          if (chosenList.length > 0) break;
        }
      }
    }
    if (chosenList.length === 0 && answerArr) {
      const hit = answerArr.find((item) => {
        if (!item || typeof item !== 'object') return false;
        const iq = String(item.question || item.header || item.id || '').trim();
        if (!iq) return false;
        return (qId && iq === qId) || (qText && iq === qText) || (qHeader && iq === qHeader);
      }) || (answerArr.length === questions.length ? answerArr[idx] : null);
      if (hit && typeof hit === 'object') {
        chosenList = normalizeAnswerValueToList(hit.answer ?? hit.answers ?? hit.value ?? hit.label);
      } else if (typeof hit === 'string') {
        chosenList = normalizeAnswerValueToList(hit);
      }
    }
    if (chosenList.length === 0 && quotedPairs.size > 0) {
      for (const k of [qText, qHeader, qId]) {
        if (k && quotedPairs.has(k)) {
          chosenList = normalizeAnswerValueToList(quotedPairs.get(k));
          break;
        }
      }
    }
    if (chosenList.length === 0 && numberedLines.has(idx + 1)) {
      chosenList = normalizeAnswerValueToList(numberedLines.get(idx + 1));
    }
    if (
      chosenList.length === 0 &&
      questions.length === 1 &&
      cleanedText &&
      cleanedText.length <= 200 &&
      !NON_ANSWER_TEXT_RE.test(cleanedText) &&
      !cleanedText.startsWith('{') &&
      !cleanedText.startsWith('[')
    ) {
      chosenList = [cleanedText];
    }

    const chosenCleanParts = chosenList.map((s) => stripRecommendedLabel(s)).filter(Boolean);
    if (chosenCleanParts.length === 0) continue;
    const isMulti = Boolean(q.is_multi_select || q.multiSelect || q.multi_select || chosenCleanParts.length > 1 || chosenCleanParts[0].includes('\n'));
    const chosenSet = matchChosenOptions(optionLabels, chosenCleanParts, isMulti);
    const rejected = [];
    for (const opt of optionLabels) {
      if (!opt || chosenSet.has(opt)) continue;
      const snip = opt.slice(0, 100);
      if (snip && !rejected.includes(snip) && rejected.length < 3) {
        rejected.push(snip);
      }
    }
    const chosenDisplay = chosenCleanParts.join('、').replace(/\s+/g, ' ').trim().slice(0, 120);
    if (!chosenDisplay) continue;
    out.push({
      question: qText.slice(0, 100),
      chosen: chosenDisplay,
      rejected
    });
  }
  return out;
}
