export const SUITE_TEST_RE =
  /^(?:(?:npx|bunx|pnpm\s+exec|uv\s+run|python3?\s+-m)\s+)?(?:vitest|jest|pytest|mocha|ava|cargo\s+test|go\s+test|(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?(?:test|verify))(?=\s|$)/i;

const VERIFICATION_SEGMENT_RE =
  /^(?:(?:npx|bunx|pnpm\s+exec|uv\s+run)\s+)?(?:(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?(?:test(?::[\w-]+)?|verify(?::[\w-]+)?)|(?:npx|bunx)\s+(?:vitest|jest|mocha|ava|playwright\s+test)|(?:python3?|uv\s+run\s+python3?)\s+(?:-m\s+(?:pytest|unittest)|\S*test[\w-]*\.py)|node\s+\S*verify[\w-]*\.m?js|electron\s+\S*verify[\w-]*\.m?js|pytest|vitest|jest|mocha|ava|cargo\s+test|go\s+test)(?=\s|$)/i;

const SKIP_SEGMENT_RE = /^(?:#|echo\b|printf\b|grep\b|rg\b|cat\b|ls\b|find\b|head\b|tail\b|set\b|export\b|cd\b|mkdir\b|cp\b|mv\b|touch\b|chmod\b|sleep\b)/i;

function splitCommandSegments(rawCmd) {
  return String(rawCmd || '')
    .replace(/\\\r?\n/g, ' ')
    .split(/\r?\n|\s*(?:&&|\|\||;)\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function stripLeadingEnvAssignments(seg) {
  let s = String(seg || '').trim();
  while (/^[A-Za-z_][A-Za-z0-9_]*=(?:"[^"]*"|'[^']*'|\S+)\s+/.test(s)) {
    s = s.replace(/^[A-Za-z_][A-Za-z0-9_]*=(?:"[^"]*"|'[^']*'|\S+)\s+/, '').trim();
  }
  return s;
}

function findVerificationSegment(rawCmd) {
  for (const rawSeg of splitCommandSegments(rawCmd)) {
    const seg = stripLeadingEnvAssignments(rawSeg);
    if (!seg || SKIP_SEGMENT_RE.test(seg)) continue;
    if (SUITE_TEST_RE.test(seg) || VERIFICATION_SEGMENT_RE.test(seg)) {
      return seg.slice(0, 96);
    }
  }
  return '';
}

export function isVerificationCommand(rawCmd) {
  return Boolean(findVerificationSegment(rawCmd));
}

export function flagStaleNodesForFile(nodes, relPath) {
  if (!relPath || !Array.isArray(nodes)) return;
  for (const node of nodes) {
    if (Array.isArray(node.touchedFiles) && node.touchedFiles.includes(relPath)) {
      if (node.verifiedByCommand) {
        node.isStale = true;
        node.staleFiles = Array.from(new Set([...(node.staleFiles || []), relPath]));
      }
    }
  }
}

/**
 * Clears stale flags on earlier nodes when a passing verification command runs,
 * even if the verification command ran in a separate turn with zero new file edits.
 */
export function clearReverifiedStaleness(nodes, commands) {
  if (
    !commands.some(
      (command) => command?.isOk && (command.verified || isVerificationCommand(command.command))
    )
  ) {
    return;
  }
  for (const prev of nodes) {
    if (prev.isStale) {
      prev.staleFiles = [];
      prev.isStale = false;
    }
  }
}

export function upsertCommandEvidence(commandsList, rawCmd, isOk, opts = {}) {
  const full = String(rawCmd || '').trim();
  if (!full) return null;
  const matchedSeg = findVerificationSegment(full);
  const firstLine = full.split(/\r?\n/)[0].trim();
  const cmd = (matchedSeg && (SKIP_SEGMENT_RE.test(firstLine) || /^[A-Za-z_][A-Za-z0-9_]*=/.test(firstLine))
    ? matchedSeg
    : firstLine
  ).slice(0, 96);
  if (!cmd) return null;
  const verified = Boolean(matchedSeg);
  const ok = Boolean(isOk);
  const hint = typeof opts.failureHint === 'string' ? opts.failureHint.trim().slice(0, 90) : '';
  const entry = { command: cmd, isOk: ok, verified, at: Date.now() };
  const idx = commandsList.findIndex((c) => c.command === cmd);
  if (idx !== -1) {
    const prev = commandsList[idx];
    if ((prev.isOk === false || prev.recoveredFromError) && ok) {
      entry.recoveredFromError = true;
      const carryHint = prev.failureHint || hint;
      if (carryHint) entry.failureHint = String(carryHint).trim().slice(0, 90);
    } else if (!ok && hint) {
      entry.failureHint = hint;
    } else if (opts.recoveredFromError) {
      entry.recoveredFromError = true;
      if (hint) entry.failureHint = hint;
    }
    commandsList[idx] = entry;
  } else {
    if (!ok && hint) {
      entry.failureHint = hint;
    } else if (opts.recoveredFromError) {
      entry.recoveredFromError = true;
      if (hint) entry.failureHint = hint;
    }
    commandsList.push(entry);
  }
  return entry;
}
