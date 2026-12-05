---
phase: 5
title: "Verify and release the profile"
status: pending
priority: P1
effort: "2h"
dependencies: [2, 3, 4]
---

# Phase 5: Verify and release the profile

## Goal

PR 1 (profile, picks, speaking style) is tested, reviewed, documented and merged with the owner's go-ahead, with migration `0015` applied behind a D1 Time Travel bookmark.

## Files to Create / Modify

- Modify: `README.md`:
  - Features: the richer profile on Me, the picks in setup, the speaking style.
  - Deploy: migration `0015` and its code-only rollback.
  - Release notes: a tab opened before the deploy gets refusals on Me and at the device check until it reloads, and its device check can no longer replace a stored profile (PUT answers 409). A profile edited during a code-only rollback keeps its older picks once the code rolls forward.
  - The seeded account `profile@example.com` in the list of sample accounts.
- Modify: this plan's `plan.md` and phase files (status, outcome).

## Tasks & Steps

1. `npx vitest run`, `npx cf workers types`, `npx tsc --noEmit`, `npm run build`.
2. Walk through with the seeded accounts at both sizes: Me (Pro and Free), the dialog, a new journey's setup with the style, a first journey's setup from `dev-session-empty`, and a returning person's setup from `dev-session-done` that leaves Me's fields as they were.
3. Code review of the branch (the installed review skill); fix what it finds.
4. Commit on `feat/richer-speaker-profile` (conventional commits, no AI or plan references in messages), push, open the PR.
5. Tell the owner what changes for users and ask for the go-ahead. Before merging: record a D1 Time Travel bookmark of the production database and note it here.
6. After the merge, the deploy workflow applies `0015`; check `/`, `/login`, `/me` answer, and that Me loads for an existing account.

## Todo

- [ ] Tests, types and build pass
- [ ] Walk-through at both sizes
- [ ] Review findings fixed
- [ ] README updated
- [ ] PR opened, owner's go-ahead, bookmark recorded
- [ ] Merged and checked live

## Verification

- CI green on the PR; the deploy run's checks pass.
- An existing account's Me shows its old audience text and goals.

## Risks

- A production profile in a shape no test covered. Signal: Me fails to load. Response: `loadMe` falls back to empty fields for any value it cannot read, and the log names the account; roll back code-only.
