---
phase: 9
title: "Verify, docs and release the language"
status: pending
priority: P1
effort: "3h"
dependencies: [7, 8]
---

# Phase 9: Verify, docs and release the language

## Goal

PR 2 (the language) is tested, reviewed, documented and merged with the owner's go-ahead, with migration `0016` applied in the same release that starts reading `ui_locale`.

## Files to Create / Modify

- Modify: `README.md` (the interface is English and Vietnamese; how the language is chosen; the setting on Me; migration `0016` and its rollback).
- Modify: this plan's `plan.md` and phase files (status, outcome).

## Tasks & Steps

1. `npx vitest run`, `npx cf workers types`, `npx tsc --noEmit`, `npm run build`, and the reminder worker build.
2. Full walk-through in both languages at both sizes, signed in and signed out, including both mails.
3. Code review of the branch; fix what it finds.
4. Commit on `feat/vietnamese-ui`, push, open the PR; send the owner the copy table and what changes for users.
5. Before merging: a D1 Time Travel bookmark of the production database, noted here. The deploy applies `0016` before the new code goes live; the release checks the deploy log for it.
6. After the merge: `/`, `/login`, `/pricing` answer; an existing account reads English; switching to Tiếng Việt on Me works live.

## Todo

- [ ] Tests, types and builds pass
- [ ] Walk-through in both languages
- [ ] Review findings fixed
- [ ] README updated
- [ ] PR opened, owner's go-ahead, bookmark recorded
- [ ] Merged and checked live

## Verification

- CI green; the deploy run applies `0016` and its checks pass.

## Risks

- Rollback: the previous code never reads `ui_locale`, so rolling back is code only; the English reset stays and is harmless. Roll back both Workers (`speak-30-days` and `speak-30-days-reminders`), since the reminder worker sends by language.
