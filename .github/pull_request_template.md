## Summary / Intent Contract

- What problem does this change solve and what is the intended behavioral contract?
- Keep changes minimal and scoped to the root cause.

## Host Impact

- [ ] DeepSeek Harness (`dsh/dsh-host.mjs`, `dsh/dsh-client.js`, `dsh/dsh-store.mjs`)
- [ ] Google Antigravity (`sidecars/outline_pane/`, `agy/mcp-server.mjs`)
- [ ] OpenAI Codex Desktop (`codex/`)
- [ ] Shared core (`lib/`)

## Invariants (`CONTRIBUTING.md`)

- [ ] Strict single-session isolation (no fallback to global `latest`; return HTTP `400` / MCP `isError: true`)
- [ ] No external `http://`/`https://` runtime URLs in Sidecar UI; no unauthorized remote LLM calls or OAuth reads
- [ ] Three-platform versions stay synchronized (if bumped)
- [ ] Legacy Claude Code v0.15.0 files remain frozen and `scripts/verify-all.mjs` Part A stays green
- [ ] Cross-platform path safety (`path.win32`/`path.posix`, `pathToFileURL`, LF `.gitattributes`) and zero personal paths/secrets

## Verification

- [ ] `npm run lint`
- [ ] `npm run verify`

## Risk / Notes

- List exact commands run and any platform gaps.
