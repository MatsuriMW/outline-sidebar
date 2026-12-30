# Contributing to Whiteboard Sidebar

Thanks for contributing! This guide summarizes the repository layout, public architecture invariants, and pull request workflow for both human and AI contributors.

## Architecture Overview

- **Shared pure-ESM core**: All modules under `lib/` (with zero-import HTML-inlined modules under `lib/browser/`), enforced automatically by `scripts/lint-arch.mjs` with zero manual exclusion lists.
- **Zero runtime dependencies & zero build steps**: Active modules use pure ESM JavaScript (`"type": "module"`) targeting Node.js 18+ (Antigravity / WorkBuddy) / 20+ (DeepSeek Harness) / 22+ (Codex Desktop).
- **Four active hosts**: DeepSeek Harness (`dsh/`), Google Antigravity (`agy/`, `sidecars/outline_pane/`), OpenAI Codex Desktop (`codex/`), and WorkBuddy Desktop (`workbuddy/`).
- **Global whiteboard**: Host adapters bind the active session and supply the model callback. Only `agy/agy-split-layout.mjs` reads Antigravity's layout. In `lib/`, `global-discovery.mjs` finds and syncs candidates, `global-board-core.mjs` builds the view model, `global-board-service.mjs` handles conditional reads, titles and actions, and `global-synthesis.mjs` persists synthesis by scope. A split's membership identifies its scope. Focus and pane order affect the response signature.
- **Repository tooling & verification**: `scripts/` holds only repo-level verification, lint, and fuzz suites.
- **Frozen legacy files**: Claude Code v0.15.0 files (`.claude-plugin/`, `hooks/`, `fonts/`, `tools/`, `tests/`, `types/`, `tsconfig.json`) are retained for compatibility only. Do not add new features there; keep `scripts/verify-all.mjs` Part A passing.

## Hard Invariants

1. **Strict single-session isolation**: Views, HTTP APIs, Sidecars, and MCP tools must never fall back to a global `latest` session when a session ID is missing. Return HTTP `400` or MCP `isError: true` instead.
2. **No external runtime URLs or unauthorized remote model calls**: Sidecar UI (`sidecars/outline_pane/`) must not load external `http://` or `https://` resources. Only explicit user-triggered or host-configured local CLI refinement (`agy/agy-refine-llm.mjs`, `codex/codex-refine-llm.mjs`, `workbuddy/workbuddy-refine-llm.mjs`) is allowed; never perform unauthorized remote LLM calls or read OAuth credentials.
3. **Four-platform version sync**: Keep versions synchronized across manifests and client/server constants checked by `scripts/lint-arch.mjs`.
4. **Cross-platform path safety**: Respect `.gitattributes` (`eol=lf` for source/JSON/Markdown), use explicit `path.win32` / `path.posix` in platform-parameterized helpers, and wrap dynamic local ESM imports with `pathToFileURL(...).href`.
5. **No personal paths or secrets**: Public tracked files must not contain personal usernames, absolute home paths, or tokens.

## Design Trade-offs & North Star Metrics

1. **Shared zero-dependency `lib/` core > per-host reimplementation** (Revisit if a host diverges structurally enough that forcing shared code leaks host branches into `lib/`)
2. **Fail-closed session isolation > convenient `latest` fallback** (Revisit if an explicit host protocol guarantees unambiguous single-session binding)
3. **Non-truncated cognitive readability > dense chrome** (Revisit if narrow viewports overflow horizontally despite wrapping)
4. **Read-only board & one-way insertion > intrusive automation** (Revisit if users explicitly opt into a gated multi-step workflow)
5. **Progressive zoom/collapse > first-screen sprawl** (Revisit if core goals or active decisions require more than one click to locate)

- **North Star Metrics**: 4-host parity (`agy` / `codex` / `workbuddy` / `dsh`) with 0 build steps and 0 runtime deps; `verify:full` + `test:fuzz` + `agy plugin validate` 100% green; new board/HUD iterations require zero follow-up density/truncation rollback PRs.

## Local Verification

Run the full verification loop before marking a PR ready (or run `npm run lint` + `npm run verify` directly):

```sh
npm run verify:full
```

## Pull Request Workflow

- Open single-topic, structurally complete PRs against `main` (for larger iterations or UX refactors, complete the cohesive design, clean up superseded paths, and verify on one feature branch rather than splitting half-finished work for a smaller diff; e.g. `gh pr create --draft` while local checks are pending, then `gh pr ready` once green).
- Describe the scope of the change and list the exact verification commands you ran in the PR body.
- Address review feedback with follow-up commits on the same branch (briefly explain any unaddressed suggestion). Do not push directly to `main` or self-merge without explicit approval.

## Review Focus

- **Shared-core blast radius**: Changes under `lib/` (including zero-import `lib/browser/`) affect all four hosts (`dsh`, `agy`, `codex`, `workbuddy`) — verify caller assumptions and keep zero runtime dependencies.
- **Session isolation (fail-closed)**: Views, HTTP APIs, Sidecars, and MCP tools must reject a missing session ID with HTTP `400` or MCP `isError: true`, never falling back to a global `latest` session.
- **Security & cross-platform edges**: Sidecar UI (`sidecars/outline_pane/`) must not load external `http://`/`https://` resources; no unauthorized remote LLM calls or OAuth credential reads; keep `eol=lf`, `path.win32`/`path.posix`, `pathToFileURL()`, and `${PLUGIN_ROOT}` manifest paths.
- **Skip during review**: Frozen legacy Claude Code v0.15.0 files (`.claude-plugin/`, `hooks/`, `fonts/`, `tools/`, `tests/`, `types/`, `tsconfig.json`) and binary showcase screenshots (`docs/**/*.webp`, `docs/**/*.png`).
