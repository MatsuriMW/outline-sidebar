---
name: verify
description: Project verification entry for outline-sidebar wrapping npm run lint, npm run verify, git diff --check, and conditional multi-host plugin validation.
---

# Outline Sidebar Verify Skill

This repository has zero build steps and zero runtime dependencies. The first two gates (`npm run lint` and `npm run verify`) match `.github/workflows/ci.yml`; the third (`git diff --no-ext-diff --check`) is a local whitespace and conflict-marker check (`lefthook.yml` runs `git diff --cached --check` on pre-commit):

```sh
# 1. Dynamic syntax + architecture + version parity + zero-external-link + zero-deps lint
npm run lint

# 2. Full cross-host unit & integration suite (Part A-H)
npm run verify

# 3. Whitespace & conflict marker check
git diff --no-ext-diff --check
```

## Conditional Host Sync & Validation

Only run host sync commands when modifying files installed into a local host runtime:

- **Antigravity**: `npm run sync:agy` (or `npm run sync:agy -- --restart` to reload Sidecar), then `agy plugin validate .` and `agy plugin validate --strict ~/.gemini/config/plugins/outline-sidebar`.
- **Codex Desktop**: `npm run sync:codex`.
- **WorkBuddy**: `npm run sync:workbuddy`.
- **DSH Desktop**: package via `npm pack --pack-destination ./dist`; never modify `~/.dsh/profiles/desktop/package.json` without backing it up to `~/Backups/` and getting explicit confirmation.
