---
phase: 5
title: "Verify and release the profile"
status: in-progress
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

- [x] Tests, types and build pass
- [x] Walk-through at both sizes
- [x] Review findings fixed
- [x] README updated
- [x] PR opened
- [x] Owner's go-ahead, bookmark recorded
- [ ] Merged and checked live

## Verification

- CI green on the PR; the deploy run's checks pass.
- An existing account's Me shows its old audience text and goals.

## Risks

- A production profile in a shape no test covered. Signal: Me fails to load. Response: `loadMe` falls back to empty fields for any value it cannot read, and the log names the account; roll back code-only.

## Outcome

PR [#13](https://github.com/dan-tech-academy/speak-30-days/pull/13) from `feat/richer-speaker-profile`. The owner gave the go-ahead on 2026-12-06 ("Ghi bookmark rồi merge").

- D1 Time Travel bookmark `00000440-00000000-00005138-78e726b6d319091bd8985c41b3e2322b` (2026-12-05 16:13:41 UTC), taken right before the merge. Restore it only if the migration step fails before the deploy step, never after the new code has served traffic.
- Rollback, code only: `npx wrangler rollback 529649f4-9605-485d-b4a6-4eb4db5b67a0 --name speak-30-days`, the version live before this release. The reminder worker is unchanged by this branch.

- Checks (`plans/reports/tester-261206-pr1-checks.md`): `npx vitest run` gives 849 passed, 3 skipped and 0 failed; `npx tsc --noEmit` is clean; `npm run build` succeeds. `npx cf workers types` was not run, because the branch changes no binding (`cloudflare.config.ts` is as on `main`). The repository runs no checks on pull requests: `deploy.yml` runs the tests on the push to `main`.
- Walk-through: every state in step 2 at 390×844, 390×664 and 1440×900. A first journey from `dev-session-empty`, with the AI's normalization faked in the page, stores the profile once, and a reload of the device check sends no PATCH. The phone sheet with the iOS keyboard was not checked (phase 3).
- Code review (`plans/reports/code-reviewer-261205-2333-richer-profile-pr1.md`), each finding fixed:
  - `23e03fb`: once the first profile is stored, the draft drops About's answers, so the device check no longer saves them as typed over the profile the AI wrote. With the answers put back in the draft, a reload sends the PATCH again, which confirms the cause.
  - `baaca89`: a save over a stored profile that is not a JSON object starts from an empty object. Its test fails on the old SQL.
  - `612623b`: the README's release and rollback notes cover old tabs, saves made during a rollback, and profiles after rolling forward.
- The simplification pass (`plans/reports/code-simplifier-261205-2321-branch-simplify.md`) is `28cad3a`.
- Known and left as is, listed in the PR: with two tabs, a field About also asks, changed on Me between About and the device check, is put back by the check's save. Already on `main`: line breaks in `focus` and a journey's name reach the person's own prompts; Cancel during a profile save closes a sheet opened meanwhile; a setup draft outlives a change of account in the tab.
