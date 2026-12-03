---
title: "Edit a day's script with AI on Pro, and record any day on Pro"
description: "Everyone edits a day's script by hand; Pro asks AI to review it or change it; every take keeps its own script; Pro records any day of a journey and Free gets a Pro dialog on days not open yet."
status: pending
priority: P1
effort: 30h
branch: claude/friendly-einstein-y2swef
tags: [feature, frontend, backend, database, api]
blockedBy: []
blocks: []
created: 2026-12-03
---

# Edit a day's script with AI on Pro, and record any day on Pro

## Overview

Everyone edits a day's script by hand; Pro asks AI to review it or change it; every take keeps its own script; Pro records any day of a journey and Free gets a Pro dialog on days not open yet. Contract (outcome, constraints, non-goals, acceptance criteria): `plans/reports/brainstorm-261203-0812-script-editing-with-ai.md`. Design: the 36 boards drawn on the canvas page "To approve", version 47 (https://claude.ai/artifact/UEr6Hr8uNeLaxPmEvbQRsn, private to the owner).

## Owner decisions

1. 2026-12-03, brainstorm: a script changes at any time and each take keeps its own; editing by hand and Rewrite for everyone, AI review and edits on Pro; a review plus a request box, every AI change a proposal (Apply or Discard), no chat; boards before code; Pro records any day, Free gets a Pro dialog on Record, every day's script is open to everyone.
2. 2026-12-03, on the boards ("Ok chốt hết theo đề xuất"): each suggestion's button is "Try it", which opens the proposal, and the proposal's Apply saves it; the AI opens from a "Coach" button and sheet on phones and a side card on large screens; quick requests "Shorter", "Simpler words", "Stronger opening", "Sound more like me"; on a script changed elsewhere the screen offers "Save my draft" and "Use the newer one"; the locked-day dialog reads as drawn; the Pro page and pricing gain "AI help with your script" and "Record any day".
3. No separate daily cap for script AI: it shares the 40 calls a day.

Decision 2 relaxes one constraint of the contract: a save made from an outdated script is still refused (`409 script_changed`, with the newer text), and the person may then save their draft over the newer version they were told about.

## Phases

| Phase | Name | Status |
|-------|------|--------|
| 1 | [Boards on their pages, Pro and pricing rows](./phase-01-canvas-boards.md) | Pending |
| 2 | [Each take keeps its script, Rewrite on days with takes](./phase-02-takes-keep-their-script.md) | Pending |
| 3 | [Who may record a day](./phase-03-who-may-record.md) | Pending |
| 4 | [Save, review and edit endpoints](./phase-04-script-save-review-edit-api.md) | Pending |
| 5 | [Prep from the approved boards](./phase-05-prep-screens.md) | Pending |
| 6 | [Journey plan, Pro page and pricing](./phase-06-journey-plan-pro-pricing.md) | Pending |
| 7 | [Verification, docs and release](./phase-07-verify-docs-release.md) | Pending |

Phases run in order. Phases 2 to 4 are server work and leave today's screens working; phase 5 needs 2 to 4; phase 6 needs 1 and 3.

## Success criteria

- [ ] The brainstorm's acceptance criteria 2 to 13 hold, with criterion 3 as relaxed above and criterion 4's "each with Apply" read as "each with Try it".
- [ ] Prep, the journey plan, the Pro page and pricing match their boards at 390 by 844 and 1440 by 900.
- [ ] `npx vitest run`, `npx tsc --noEmit` and `npm run build` pass.
- [ ] Migration `0012_recording_script.sql` applies locally; production gets it only after a D1 Time Travel bookmark and the owner's go-ahead to release.

## Dependencies

- Earlier plans: `plans/261130-0605-port-redesign-to-web/plan.md` (the artboard markup is the contract) and `plans/261202-1425-gif-take-previews/plan.md` (migration 0011 is the latest).
- No cross-plan blockers.

## Unresolved questions

1. Today on Pro: after today's day is recorded, Today says "Day 10 opens in 5 h", which a Pro account no longer has to wait for.
2. Words for states the boards do not draw: the Free dialog on a day further ahead than tomorrow or when no day is open, and a failed save.
3. Effort for review and edits: `medium` needs a measured sample with an API key, or `high` like the scripts.
