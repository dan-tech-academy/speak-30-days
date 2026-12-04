---
title: "Edit a day's script with AI on Pro, and record any day on Pro"
description: "Everyone edits a day's script by hand; Pro asks AI to review it or change it; every take keeps its own script; Pro records any day of a journey and Free gets a Pro dialog on days not open yet."
status: completed
priority: P1
effort: 38h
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
4. 2026-12-03, red team ("Áp dụng cả 15"): all 15 findings below applied, including a cap of 200 takes per account in 24 hours and one rule for the open day.
5. 2026-12-03, validation (every answer as proposed, see the Validation Log): Today on Pro links the next day ("Record Day 10 now") in place of the countdown; the words for the locked-day dialog on a day further ahead or with no day open, a failed save, a script being rewritten, a refused Rewrite, leaving with unsaved changes and "Write my own"; effort `high` for review and edits; the landing Pro card gains both items; Complete, the share card and Progress keep comparing by day number.
6. 2026-12-03, after the code review ("làm cách tốt nhất đi", the owner's open questions left to the best option): a coach proposal is kept on the device like a draft, so the browser's Back loses nothing; signing out clears every kept draft and proposal; the journey rename field ignores the Enter that confirms an input method's word, as the coach does; the boards Prep and DeskPrep leave the canvas, every link to them now opening their PrepScript boards; the release goes out now.

Decision 2 relaxes one constraint of the contract: a save made from an outdated script is still refused (`409 script_changed`, with the newer text), and the person may then save their draft over the newer version they were told about.

## Phases

| Phase | Name | Status |
|-------|------|--------|
| 1 | [Boards on their pages, Pro and pricing rows](./phase-01-canvas-boards.md) | Completed |
| 2 | [Each take keeps its script, Rewrite on days with takes](./phase-02-takes-keep-their-script.md) | Completed |
| 3 | [Who may record a day](./phase-03-who-may-record.md) | Completed |
| 4 | [Save, review and edit endpoints](./phase-04-script-save-review-edit-api.md) | Completed |
| 5 | [Prep from the approved boards](./phase-05-prep-screens.md) | Completed |
| 6 | [Journey plan, Today on Pro, Pro page and pricing](./phase-06-journey-plan-pro-pricing.md) | Completed |
| 7 | [Verification, docs and release](./phase-07-verify-docs-release.md) | Completed (released 2026-12-04) |

Phases run in order. Phase 1 is canvas work and blocks nothing. Phases 2 to 4 are server work and leave today's screens working; phase 5 needs 2 to 4; phase 6 needs 3; phase 7 needs 1, 5 and 6.

## Success criteria

- [x] The brainstorm's acceptance criteria 2 to 13 hold, with criterion 3 as relaxed above and criterion 4's "each with Apply" read as "each with Try it". The live AI's answers can be tried only after release, since there is no key here.
- [x] Prep, the journey plan, the Pro page, both pricing lists and the landing page match their boards at 390 by 844 and 1440 by 900, and the states no board draws use the owner's words (phase 5).
- [x] Today, the plan, Takes and reminders name the same open day when Pro records days out of order, and every journey recorded in order behaves as before; Today on Pro links the next day instead of counting down to it.
- [x] `npx vitest run`, `npx tsc --noEmit` and `npm run build` pass.
- [x] Migration `0012_recording_script.sql` applies locally; production gets it only after a D1 Time Travel bookmark and the owner's go-ahead to release; rollback is code-only. Released 2026-12-04 after bookmark `00000382-00000000-00005137-c9d1433662e871f19b2b796846129ed6` (phase 7).

## Dependencies

- Earlier plans: `plans/261130-0605-port-redesign-to-web/plan.md` (the artboard markup is the contract, one generated style file per board) and `plans/261202-1425-gif-take-previews/plan.md` (migration 0011 is the latest).
- No cross-plan blockers.

## Red Team Review

2026-12-03. Four reviewers, each with one lens (failure modes, scope and complexity, assumptions, security), read the plan and checked it against the code: 31 findings, merged into 15 (7 High, 8 Medium), every one with file:line evidence. All 15 accepted by the owner and applied; the phases carry a `Red Team Review` marker where they changed.

| # | Severity | Finding | Disposition | Applied in |
|---|---|---|---|---|
| 1 | High | Rewrite had no compare-and-set and could replace a hand edit saved on another device. | Accept: Rewrite sends `base`; the claim and the final write check it; `409 script_changed`. | Phases 2, 5 |
| 2 | High | Recording ahead on Pro split "the open day" between Today, Takes, reminders and the plan, and let a lapsed account record past a gap. | Accept: only the first day not recorded opens, the date after the latest new day; identical for journeys recorded in order. Complete and Progress go to validation. | Phase 3 |
| 3 | High | Storing the script when a take is created left takes from the deploy window empty, could refuse a take, let one account fill D1, and the documented rollback would wipe data. | Accept: NULL means the day's current script and the old text is copied in when the script changes; no backfill; 200 takes per account in 24 hours; code-only rollback. | Phases 2, 4, 7 |
| 4 | High | Review and revise had no output bound, and their schema limits could not be sent to Claude as written. | Accept: per-spec `max_tokens`, bounded outputs, 0 to 3 suggestions, limits only in zod and descriptions, guard test extended. | Phase 4 |
| 5 | High | An unsaved draft or proposal was lost on every exit but Record. | Accept: `beforeunload`, a confirm on the back link, the draft kept on the device. | Phase 5 |
| 6 | High | The pricing comparison table and the landing page's Pro list were missing. | Accept: both added, the landing card as decided at validation. | Phases 1, 6, 7 |
| 7 | High | Three phases relied on validation answers the plan did not have. | Accept: the validation session records them before implementation. | plan.md |
| 8 | Medium | Prep mapped errors by status, had no way out of several (a 409 without a script, 400s, a failed save), and offered the Pro dialog after a day opened at midnight. | Accept: errors by code, input kept, length limits on the inputs, the returned script as the next base, a timer at the open time. | Phases 4, 5 |
| 9 | Medium | Marking compared normalised words (no punctuation, case, or Hindi and Thai marks), left paragraph pairing open, and Day detail used another paragraph rule. | Accept: text compared as written, one table over the whole script with a cell budget, one paragraph rule. | Phases 4, 5 |
| 10 | Medium | A day without a script could not be written by hand, and a normalised base would never match a stored `\r\n`. | Accept: a null base with `script IS ?`, the base compared byte for byte, a way to write by hand. | Phases 4, 5 |
| 11 | Medium | The upload did not check again who may record. | Accept: `mayRecordDay` in the upload. | Phase 3 |
| 12 | Medium | The new routes' ownership was unstated and untested. | Accept: `findJourney` first, helpers take the checked journey, tests with another account. | Phases 2, 4 |
| 13 | Medium | AI usage could not be traced to an account. | Accept: `user_id` on log lines and `metadata.user_id` on requests. | Phase 4 |
| 14 | Medium | Two hand-written style files would break the one-file-per-board convention. | Accept: one generated file per board. | Phases 5, 6 |
| 15 | Medium | Phase 1 blocked Prep; call sites, test rewrites, imports, the Pro clock and one line reference were missing or wrong. | Accept: dependencies fixed and the wiring listed. | All phases |

Parts of accepted findings not applied:
- Dropping the lock from the onboarding plan preview for Pro: it pictures the daily rhythm while setting up, mostly before anyone buys Pro; no board draws a change and the owner did not ask (`app/components/onboarding-ready.tsx:60-70`).
- Merging the two existing subsequence tables into one helper: they serve take scoring and the teleprompter (`lib/speech-metrics.ts:63-87`, `lib/script-align.ts:89-114`); the diff reuses one where it fits.
- A cron clean-up of stale upload slots and a Workers rate-limit binding: the cap on takes bounds growth from pending and uploaded takes with one query.
- An age limit on upload slots: the second `mayRecordDay` check closes the lapse path.
- A per-account counter of refusals: the log line with `user_id` and `stop_reason` answers it with a query.

### Whole-Plan Consistency Sweep
- Files reread: plan.md, phase-01-canvas-boards.md, phase-02-takes-keep-their-script.md, phase-03-who-may-record.md, phase-04-script-save-review-edit-api.md, phase-05-prep-screens.md, phase-06-journey-plan-pro-pricing.md, phase-07-verify-docs-release.md
- Decision deltas checked: 9 (no backfill and no script at take creation; Rewrite with `base`; the open-day rule; the take cap; bounded AI calls and `max_tokens`; `lib/script-rules.ts` replacing limits in `lib/schemas.ts`; journey ownership and the account on Claude calls; one style file per board; phase dependencies)
- Reconciled stale references: 7 (the backfill and its production count check; the client-sent take script and its 400; "the rhythm stays exactly as it is"; the `runStructured` line; the dependency sentence in this file; the effort total; the Pro clock in phase 4)
- Unresolved contradictions: 0 (five owner decisions were open, settled in the Validation Log below)

## Validation Log

### Session 1 — 2026-12-03
**Trigger:** the validation gate of this hard-mode plan, after the red-team review, with five owner decisions open: Today on Pro, the words for states no board draws, effort for the AI calls, the landing page's Pro card, and the order Complete and Progress use.
**Questions asked:** 6, in Vietnamese, in two rounds. Each is rendered in English below with every option presented; the chosen label is quoted as the owner picked it.

#### Verification Results
- **Tier:** Full (7 phases). The four red-team reviewers checked the plan's claims against the code; this session re-checked the line references the red-team edits and these answers added.
- **Claims checked:** 24
- **Verified:** 22 | **Failed:** 0 | **Unverified:** 2

#### Failures
None. Unverified: the canvas facts in phase 1 (162 boards at version 47, the Landing board names), since the canvas is private and phase 1 reads it live before any edit; and the SDK type of the request's `metadata`, which `npx tsc --noEmit` confirms in phase 4.

#### Questions & Answers

1. **[Scope]** Today: once a Pro account has recorded a new day today, Today shows the countdown "Day 10 opens in 5 h 12 min", while Pro can record Day 10 right away. How should Today look on Pro?
   - Options: Replace it with a link (Recommended): the "recorded today" card stays, only the countdown line becomes "Record Day 10 now" to Day 10's Prep; Free keeps the countdown; no new board | Keep the countdown for both: Today keeps one day at a time for everyone, and Pro records ahead from the journey page | Draw a board first: a Today board for Pro on the canvas, approved before this part is built
   - **Answer:** "Đổi thành link (Recommended)"
   - **Custom input:** none
   - **Rationale:** the countdown tells a Pro account to wait for a day it can already record.

2. **[Scope]** The locked-day dialog on Free (Record on a day not open yet): the boards draw only the next day, which opens at midnight. On a day further ahead (Day 12 while Day 9 is open), or when no day is open today, what should the dialog say?
   - Options: The proposed sentence (Recommended): a day further ahead says when it opens on Free; with no day open, "Record Day N" is hidden and only Go Pro and Not now stay | One sentence for every locked day: "On Free, days open one at a time. Pro opens every day of your journey." | Draw a board first: both cases on the canvas, approved first
   - **Answer:** "Câu em đề xuất (Recommended)"
   - **Custom input:** none
   - **Rationale:** a sentence about midnight is wrong for a day several days away, and a button to record a day that is not open would fail.

3. **[Scope]** Words for five Prep states the boards do not draw: a failed save; a script being rewritten on another device; a Rewrite refused because the script just changed; leaving with unsaved edits; writing the script by hand when the AI could not write it. Which set?
   - Options: The proposed set (Recommended): the app's existing error line and confirm dialog, the draft always kept, with the exact words shown (phase 5, Context) | Draw a board first: these states on the canvas, approved before code
   - **Answer:** "Bộ câu em đề xuất (Recommended)"
   - **Custom input:** none
   - **Rationale:** each state can happen and each needs a way out that keeps what the person typed.

4. **[Tradeoffs]** Effort for AI review and AI edits on Pro: scripts are written at `high`, and this container has no API key, so nothing was measured. Which level?
   - Options: high like scripts (Recommended): the safest for quality, typically about $0.02 to $0.06 a call; after release the per-account cost log gives the figure to lower it if needed | medium: cheaper and faster but with no measured sample; edits may spread beyond the request and make the marking noisy | medium, measured first: a few calls with the owner's key before release (a few cents), then decide
   - **Answer:** "high như viết script (Recommended)"
   - **Custom input:** none
   - **Rationale:** the quality of proposals matters more than cents until real usage gives a figure.

5. **[Scope]** The landing page's Pro card has six items, starting with "AI coach on every take", and the Pricing boards now add "Record any day" and "AI help with your script". Does the landing card gain them too?
   - Options: Both (Recommended): "Record any day" first, "AI help with your script" right after "AI coach on every take", the same order as Pricing, on Landing and LandingMobile | Only "AI help with your script": "Record any day" means little before someone knows the one-day-at-a-time rhythm, so it stays on the Pro page and Pricing | Leave the landing page as it is
   - **Answer:** "Thêm cả hai (Recommended)"
   - **Custom input:** none
   - **Rationale:** every list of Pro benefits names the same things.

6. **[Assumptions]** When a Pro account records ahead (Day 12 before Day 9), Complete and the share card compare Day 1 with the last day (Day 30) and Progress orders its charts by day number. Keep day-number order, or switch to recording order?
   - Options: By day number as now (Recommended): no code change; a day recorded early sits at its own number; "From Day 1 to Day 30" stays true | By recording order: the first take against the latest take, charts in recording order; new labels on Complete, the share card and Progress, drawn first
   - **Answer:** "Theo số ngày như cũ (Recommended)"
   - **Custom input:** none
   - **Rationale:** recording ahead is the exception, and these screens already label days by number.

#### Confirmed Decisions
- Today on Pro: "Record Day {next} now" with a chevron, linking that day's Prep, in place of the countdown; Free unchanged.
- Locked-day dialog: on a `locked` day "On Free, Day {n} opens the day after you record Day {n-1}. Pro opens every day of your journey."; with no day open, Go Pro and Not now only; on a `midnight` day, as drawn.
- Undrawn Prep states: "Couldn't save the script. Please retry."; "This script is being rewritten. Try again in a moment."; "This script changed on another device, so it wasn't rewritten. Here's the newer one."; "Leave without saving?", "Your changes to this script aren't saved.", "Keep editing", "Leave"; "Write my own" next to "Try again". A review or edit refused because the script changed shows the first and last sentences of the Rewrite line, derived from it rather than asked.
- Effort: `high` for review and edits, like scripts; `StructuredSpec` gains no effort field now, and one is added only if `claude_usage` shows these calls should run lower.
- Landing Pro card: "Record any day" first, "AI help with your script" after "AI coach on every take".
- Complete, the share card and Progress: day-number order, no change.

#### Action Items
- [x] Phase 1: the landing items in step 7, its files and checks.
- [x] Phase 2: the refused-Rewrite line in `MESSAGES`.
- [x] Phase 3: step 9 keeps day-number order, no change.
- [x] Phase 4: `StructuredSpec` gains `max_tokens` only; tests, verification and risks follow.
- [x] Phase 5: the owner's words in Context and steps 2, 8, 11 and 12.
- [x] Phase 6: Today on Pro (step 7), the landing items, the title and the effort.
- [x] Phase 7: the effort step removed; checks for Today on Pro and the undrawn states.
- [x] plan.md: decision 5, success criteria, the phase 6 name, the effort total, open questions cleared.

#### Impact on Phases
- Phase 1: Landing and LandingMobile gain the two items, no longer conditional.
- Phase 2: a Rewrite refused because the script changed shows the owner's line instead of the generic error.
- Phase 3: Complete, the share card and Progress need no code.
- Phase 4: no per-spec effort; review and edits run at `high`.
- Phase 5: every undrawn state has its words; nothing is left to ask before building Prep.
- Phase 6: adds Today on Pro and the landing items (3h to 4h).
- Phase 7: one step fewer; the release watch on `claude_usage` decides whether effort stays `high`.

#### Whole-Plan Consistency Sweep
- Files reread: plan.md, phase-01-canvas-boards.md, phase-02-takes-keep-their-script.md, phase-03-who-may-record.md, phase-04-script-save-review-edit-api.md, phase-05-prep-screens.md, phase-06-journey-plan-pro-pricing.md, phase-07-verify-docs-release.md
- Decision deltas checked: 6 (Today on Pro; the locked-day dialog's words; the words for undrawn Prep states; effort `high` without a per-spec field; the landing items; day-number order kept)
- Reconciled stale references: 31 (every "as decided at validation" and "validation answer" placeholder in phases 1, 3, 5 and 6; the per-spec effort in phase 4's files, steps, tests, todo, verification and risks; phase 2's generic error line for a refused Rewrite; phase 5's "as today" for a Rewrite in progress; phase 7's effort step and todo; the success criteria, the red-team sweep's pointer and the five open questions in this file)
- Unresolved contradictions: 0

## Unresolved questions

None. Validation Session 1 settled the five open questions.
