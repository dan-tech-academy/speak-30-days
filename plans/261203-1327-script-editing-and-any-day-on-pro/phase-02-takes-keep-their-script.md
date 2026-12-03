---
phase: 2
title: "Each take keeps its script, Rewrite on days with takes"
status: completed
priority: P1
effort: "4h"
dependencies: []
---

# Phase 2: Each take keeps its script, Rewrite on days with takes

<!-- Updated: Red Team Review - takes keep their script by a copy made when the day's script changes (no backfill, no script sent at take creation); Rewrite checks the script it replaces; a cap on takes per account -->
<!-- Updated: Validation Session 1 - a Rewrite refused because the script changed shows the owner's line -->

## Goal

A take's feedback is scored against the text it was recorded with, so a day's script can be rewritten or edited after takes without changing what earlier takes measured, and a Rewrite never replaces a script the person did not see.

## Context

- Today a take has no script: feedback reads the day's current script when it runs (`getRecording` in `app/api/recordings/[id]/feedback/route.ts:102`, joining `plan_days.script`). That is why Rewrite is refused once a day has takes (`lib/script-claim.ts:33`, the guarded `UPDATE` in `lib/day-script.ts:102-109`).
- `lib/day-script.ts:103` is the only statement that writes `plan_days.script`, and it refuses a rewrite once the day has any take, pending or ready. So every existing take was recorded with its day's current script.
- Design: `recordings.script` NULL means "recorded with the day's current script". Every write that replaces a day's script (Rewrite here, the save of phase 4) first copies the current text into that day's takes whose `script` is still NULL, in the same `DB.batch` (one transaction, statements in order). A take gets at most one copy, and only when its day's script changes. Copying the current text is always correct, even when the replacing statement that follows changes nothing.
- Why not store the script when the take is created: takes created by the old Worker while CI deploys (migrations run before the deploy step, `.github/workflows/deploy.yml:52-55`) would stay empty forever; a script over a length cap would make a recorded take unsaveable (`recorder.tsx:501-503`); and the create route would store client-sent text on every call.
- Rewrite today sends no body (`session-prep.tsx:88`) and its claim and final write accept whatever text is stored (`lib/day-script.ts:57-62`, `:103-109`). Once Rewrite is allowed on days with takes it can replace a hand edit made on another device, so it now carries `base`, the script the page shows, and is refused when the stored text differs.
- `POST /api/recordings` has no limit on how many takes an account opens (`app/api/recordings/route.ts:21-41`). With script copies, a row can hold up to `MAX_SCRIPT_LENGTH` characters (phase 4), so the route caps takes per account.
- `lib/testing/sqlite-d1.ts` applies every file in `migrations/` in order, so route tests see the new column.

## Files to Create / Modify

- Create: `migrations/0012_recording_script.sql`
- Modify: `lib/day-script.ts` (Rewrite on days with takes, `base` check, `keepTakeScripts`)
- Modify: `lib/script-claim.ts` (drop `hasRecordings`, the `has_recordings` branch and union member)
- Modify: `app/api/journeys/[id]/days/[n]/script/route.ts` (doc comment)
- Modify: `app/api/recordings/[id]/feedback/route.ts` (read the take's script)
- Modify: `app/api/recordings/route.ts` (cap on takes per account)
- Modify: `app/components/session-parts.tsx`, `app/components/session-prep.tsx` (drop `has_recordings`; Rewrite sends `base`; `script_changed` on Rewrite)
- Tests: `lib/script-claim.test.ts`, `app/api/recordings/[id]/feedback/route.test.ts`; create `app/api/recordings/route.test.ts` and `app/api/journeys/[id]/days/[n]/script/route.test.ts` (Claude mocked)

## Tasks & Steps

1. Migration `0012_recording_script.sql`, one statement with a comment saying what NULL means: `ALTER TABLE recordings ADD COLUMN script TEXT;`. No backfill: NULL already means the day's current script.
2. `lib/day-script.ts`: export `keepTakeScripts(db, planId, dayNumber)`, a prepared statement: `UPDATE recordings SET script = (SELECT script FROM plan_days WHERE plan_id = ? AND day_number = ?) WHERE plan_id = ? AND day_number = ? AND script IS NULL`. Phase 4's save uses it too.
3. Rewrite (`regenerate=1`) on days with takes, with a base check:
   - The request body is `{ base: string }`, the script the page shows; a Rewrite without it answers `400 invalid_request`.
   - The claim becomes `... AND ((? = 0 AND script IS NULL) OR (? = 1 AND script IS ?))` with the claim-age check kept. When a Rewrite's claim fails, read the day: a stored script other than `base` answers `409 script_changed { script }`; otherwise `409 script_in_progress` as today.
   - The final write runs as `DB.batch([keepTakeScripts(...), UPDATE plan_days SET script = ?, script_started_at = NULL WHERE plan_id = ? AND day_number = ? AND (script IS NULL OR (? = 1 AND script IS ?))])`. When a Rewrite's update changes nothing (the script changed while Claude wrote), release the claim and answer `409 script_changed { script }` with the stored text; the generated text is dropped.
   - `decideScriptRequest` loses `hasRecordings`, the `has_recordings` branch and that member of its result union; `writeDayScript` drops the recordings lookup and the `has_recordings` 409. Update the doc comments of `writeDayScript`, the journey script route and `decideScriptRequest`.
4. Feedback: `getRecording` selects `COALESCE(r.script, d.script) AS script`; nothing else in the route changes.
5. Cap on takes: `POST /api/recordings` answers `429 too_many_takes` when the account created 200 or more takes in the last 24 hours (`SELECT COUNT(*) FROM recordings WHERE user_id = ? AND created_at > ?`, `now()` from `lib/clock`). The constant sits in the route with a comment: it bounds the rows, and the script copies, one account can add in a day, far above any real practice. The recorder shows its existing "Couldn't prepare this recording" line for it. Update the route's doc comment.
6. Prep, until phase 5 replaces it: the Rewrite request sends `{ base: script }` as JSON; a `script_changed` answer shows the returned script with the line "This script changed on another device, so it wasn't rewritten. Here's the newer one." (`script_changed` joins `MESSAGES` and `SCRIPT_ERRORS`); remove `has_recordings` from `SCRIPT_ERRORS` (`session-prep.tsx:21`) and `MESSAGES` (`session-parts.tsx:36`). Prep keeps hiding Rewrite on days with takes until phase 5 draws its new dialog text.
7. Tests:
   - `script-claim.test.ts`: the fixture at line 4 drops `hasRecordings`; the regenerate-with-takes case at lines 29-30 becomes "a regenerate on a day with takes generates".
   - `script/route.test.ts` (new, `generateScript` mocked): a Rewrite on a day with two takes replaces the script and both takes keep the old text; a Rewrite whose `base` is not the stored text answers `409 script_changed` with the stored text and changes nothing; a script changed while Claude writes ends in `409 script_changed` and the claim is released; a Rewrite without `base` answers `400`; another account's journey answers `404`.
   - `app/api/recordings/route.test.ts` (new, same setup as `upload/route.test.ts`): the 201st take in 24 hours answers `429 too_many_takes`; takes older than 24 hours do not count; a new take's `script` is NULL.
   - `feedback/route.test.ts`: after the day's script changes through `keepTakeScripts` and an update, a take's metrics and the coach input use its kept text; a take whose `script` is NULL uses the day's script.

## Todo

- [x] Migration 0012 (column only)
- [x] `keepTakeScripts` and Rewrite with `base`, on days with takes
- [x] `has_recordings` gone from server and client code
- [x] Feedback reads `COALESCE(r.script, d.script)`
- [x] Cap of 200 takes per account in 24 hours
- [x] Prep's Rewrite sends `base`
- [x] Tests added and updated

## Verification

- `npx vitest run lib/script-claim.test.ts app/api/recordings "app/api/journeys"` passes.
- `npx tsc --noEmit` passes.
- `grep -rn "has_recordings\|hasRecordings" app lib` finds nothing.

## Risks

- A take saved while its day's script is replaced on another device at that very moment is scored against the newer text. It needs the same person recording on one device while rewriting on another; accepted.
- Rollback: the column is additive and the old code never reads it, so a code-only rollback (`wrangler rollback`) is safe. While the old code runs, Rewrite is refused again on days with takes and feedback reads the day's current script; the kept copies stay for when the new code returns (phase 7).
- Security: copies hold the account's own text and are used only to score that account's own takes. Each take gets at most one copy, and the cap bounds how many takes, and so copies, one account adds in a day.
