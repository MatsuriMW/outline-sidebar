---
name: verify
description: Project verification entry for outline-sidebar using diff-routed npm run verify:fast (inner loop) and npm run verify:full (closure), plus conditional multi-host plugin validation.
---

# Outline Sidebar Verify Skill

This repository has zero build steps and zero runtime dependencies. Use `verify-loop.mjs` as the default verification workflow:

```sh
# 1. Inner loop: diff-routed fast verification (lint-arch + relevant tests/suites)
npm run verify:fast

# 2. Closure before commit/PR ready: full suite + fuzz + git diff --check (matches .github/workflows/ci.yml)
npm run verify:full

# Optional: inspect planned routing without running steps
node ./scripts/verify-loop.mjs --dry-run --json

# Optional: deterministic or custom-iteration core fuzzing
FUZZ_SEED=424242 FUZZ_ITERS=500 npm run test:fuzz
```

Direct gate commands (preserved for CI parity with `.github/workflows/ci.yml`):

- `npm run lint`: static syntax + architecture + version parity + zero-external-link + zero-deps lint.
- `npm run verify`: full cross-host unit & integration suite (Part A-H).
- `git diff --no-ext-diff --check`: local whitespace & conflict-marker check (`lefthook.yml` runs `git diff --cached --check` on pre-commit).

## Conditional Host Sync & Validation

Only run host sync commands when modifying files installed into a local host runtime:

- **Antigravity**: `npm run sync:agy` (or `npm run sync:agy -- --restart` to reload Sidecar), then `agy plugin validate .` and `agy plugin validate --strict ~/.gemini/config/plugins/outline-sidebar`.
- **Codex Desktop**: `npm run sync:codex`.
- **WorkBuddy**: `npm run sync:workbuddy`.
- **DSH Desktop**: package via `npm pack --pack-destination ./dist`; never modify `~/.dsh/profiles/desktop/package.json` without backing it up to `~/Backups/` and getting explicit confirmation.
