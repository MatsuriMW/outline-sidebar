---
name: verify
description: Project verification entry for outline-sidebar using diff-routed npm run verify:fast (inner loop) and npm run verify:full (closure), plus conditional multi-host plugin validation.
---

# Outline Sidebar Verify Skill

This repository has zero build steps and zero runtime dependencies. Use `verify-loop.mjs` as the default verification workflow:

```sh
# 1. Inner loop: diff-routed fast verification (lint-arch + relevant tests/suites, plus staged-size & conditional agy plugin validate)
npm run verify:fast

# 2. Closure before commit/PR ready: ci.yml gates (lint + verify) + fuzz + conditional agy plugin validate + local git diff --check
npm run verify:full

# Optional: inspect planned routing without running steps
node ./scripts/verify-loop.mjs --dry-run --json

# Optional: deterministic or custom-iteration core fuzzing
FUZZ_SEED=424242 FUZZ_ITERS=500 npm run test:fuzz
```

Direct gate commands (preserved for CI parity with `.github/workflows/ci.yml`):

- `npm run lint`: static syntax + architecture + version parity + zero-external-link + zero-deps + stdin-error-guard + directives + `dsh-client.js` verbatim mirrors (`live-panel`, `board-hud-model`, `board-auto-refine`) + typography discipline (`[ui-no-title-truncation]`).
- `npm run verify`: full cross-host unit & integration suite (Part A-N), automatically triggered when contract docs (`rules/outline-sync.md`, `*/skills/**`) change in `fast` mode.
- `npm run verify:e2e` / `node ./scripts/verify-loop.mjs --mode full --e2e`: opt-in headless Chrome CDP smoke check (global 3-min cooldown, HUD handle `blur` collapse, persistent left rail, non-truncated workspace/goal rendering, drill-down, and AGY/DSH 3 vs 4 turn auto-refine; requires Node 22+ and Chrome/Chromium or `CHROME_BIN`).
- `verify-loop.mjs`: skips duplicate full-repo `node --check` sweep inside `test-lint-arch` once `lint-arch` passes (standalone `npm run lint` still runs full syntax checks), routes `.github/workflows/ci.yml` & `lefthook.yml` to `test-verify-loop` + `git-diff-check`, runs `git-diff-check` on dirty worktrees in `fast` mode, and checks both manifest version and `SYNC_MAP` file drift in `full` mode.
- `git diff --no-ext-diff --check`: local whitespace & conflict-marker check (`staged-size` via `scripts/check-staged-files.mjs` also runs automatically when files are staged; `lefthook.yml` runs `git diff --cached --check` on pre-commit).
- `agy plugin validate .`: runs automatically when the `agy` CLI is available (in `full` mode or when AGY-installed files change in `fast` mode).

## Pre-PR Re-anchor (Long Sessions)

Before `gh pr ready` on multi-file (`>= 5` files) or UI/HUD changes, re-read `CONTRIBUTING.md` (`Hard Invariants`, `Design Trade-offs & North Star Metrics`, `Review Focus`) and local `AGENTS.md` (if present) to verify zero scope creep or host drift.

## Conditional Host Sync & Validation

Only run host sync commands when modifying files installed into a local host runtime:

- **Antigravity**: `npm run sync:agy` (or `npm run sync:agy -- --restart` to reload Sidecar), then `agy plugin validate .` and `agy plugin validate --strict ~/.gemini/config/plugins/outline-sidebar`.
- **Codex Desktop**: `npm run sync:codex`.
- **WorkBuddy**: `npm run sync:workbuddy`.
- **DSH Desktop**: package via `npm pack --pack-destination ./dist`; never modify `~/.dsh/profiles/desktop/package.json` without backing it up to `~/Backups/` and getting explicit confirmation.
