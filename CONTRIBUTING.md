# Contributing to Outline Sidebar

Thanks for contributing! This guide summarizes the repository layout, public architecture invariants, and pull request workflow for both human and AI contributors.

## Architecture Overview

- **Shared pure-ESM core**: 10 isolated modules under `lib/` enforced by `CORE_FILES` in `scripts/lint-arch.mjs`: `lib/outline-core.mjs`, `lib/refine-core.mjs`, `lib/board-core.mjs`, `lib/board-layout.mjs`, `lib/fs-utils.mjs`, `lib/evidence.mjs`, `lib/status.mjs`, `lib/density-model.mjs`, `lib/ruler.mjs`, and `lib/turn-builder.mjs`.
- **Zero runtime dependencies & zero build steps**: Active modules use pure ESM JavaScript (`"type": "module"`) targeting Node.js 18+ (Antigravity) / 20+ (DeepSeek Harness).
- **Four active hosts**: DeepSeek Harness (`index.js`, `client.js`, `lib/store.js`), Google Antigravity (`sidecars/outline_pane/`, `scripts/mcp-server.mjs`), OpenAI Codex Desktop (`codex/`), and WorkBuddy Desktop (`workbuddy/`).
- **Frozen legacy files**: Claude Code v0.15.0 files (`.claude-plugin/`, `hooks/`, `fonts/`, `tools/`, `tests/`, `types/`, `tsconfig.json`) are retained for compatibility only. Do not add new features there; keep `scripts/verify-all.mjs` Part A passing.

## Hard Invariants

1. **Strict single-session isolation**: Views, HTTP APIs, Sidecars, and MCP tools must never fall back to a global `latest` session when a session ID is missing. Return HTTP `400` or MCP `isError: true` instead.
2. **No external runtime URLs or unauthorized remote model calls**: Sidecar UI (`sidecars/outline_pane/`) must not load external `http://` or `https://` resources. Only explicit user-triggered or host-configured local CLI refinement (`scripts/refine-llm.mjs`, `codex/codex-refine-llm.mjs`) is allowed; never perform unauthorized remote LLM calls or read OAuth credentials.
3. **Four-platform version sync**: Keep versions synchronized across manifests and client/server constants checked by `scripts/lint-arch.mjs`.
4. **Cross-platform path safety**: Respect `.gitattributes` (`eol=lf` for source/JSON/Markdown), use explicit `path.win32` / `path.posix` in platform-parameterized helpers, and wrap dynamic local ESM imports with `pathToFileURL(...).href`.
5. **No personal paths or secrets**: Public tracked files must not contain personal usernames, absolute home paths, or tokens.

## Local Verification

Run both checks before marking a PR ready:

```sh
npm run lint
npm run verify
```

## Pull Request Workflow

- Open single-topic, structurally complete PRs against `main` (for larger iterations or UX refactors, complete the cohesive design, clean up superseded paths, and verify on one feature branch rather than splitting half-finished work for a smaller diff; e.g. `gh pr create --draft` while local checks are pending, then `gh pr ready` once green).
- Describe the scope of the change and list the exact verification commands you ran in the PR body.
- Address review feedback with follow-up commits on the same branch (briefly explain any unaddressed suggestion). Do not push directly to `main` or self-merge without explicit approval.

## Review Focus

- **Shared-core blast radius**: Changes to the 10 `CORE_FILES` under `lib/` affect all four hosts (`dsh`, `agy`, `codex`, `workbuddy`) — verify caller assumptions and keep zero runtime dependencies.
- **Session isolation (fail-closed)**: Views, HTTP APIs, Sidecars, and MCP tools must reject a missing session ID with HTTP `400` or MCP `isError: true`, never falling back to a global `latest` session.
- **Security & cross-platform edges**: Sidecar UI (`sidecars/outline_pane/`) must not load external `http://`/`https://` resources; no unauthorized remote LLM calls or OAuth credential reads; keep `eol=lf`, `path.win32`/`path.posix`, `pathToFileURL()`, and `${PLUGIN_ROOT}` manifest paths.
- **Skip during review**: Frozen legacy Claude Code v0.15.0 files (`.claude-plugin/`, `hooks/`, `fonts/`, `tools/`, `tests/`, `types/`, `tsconfig.json`) and binary showcase screenshots (`docs/**/*.webp`, `docs/**/*.png`).
