---
phase: 2
title: "Each take keeps its script, Rewrite on days with takes"
status: pending
priority: P1
effort: "4h"
dependencies: []
---

# Phase 2: Each take keeps its script, Rewrite on days with takes

## Goal

A take stores the text its teleprompter showed and its feedback is scored against that text, so a day's script can be rewritten or edited after takes without changing what earlier takes measured.

## Context

- Today a take has no script: feedback reads the day's current script when it runs (`getRecording` in `app/api/recordings/[id]/feedback/route.ts:102`, joining `plan_days.script`). That is why Rewrite is refused once a day has takes (`lib/script-claim.ts:33`, the guarded `UPDATE` in `lib/day-script.ts:102`).
- The take's row is created at Save from the recorder (`app/components/recorder.tsx:495`), which holds the exact text it showed (`script` state, line 138).
- `lib/testing/sqlite-d1.ts` applies every file in `migrations/` in order, so route tests see the new column.
- Until now a day's script could not change once it had a take, so backfilling each take from its day's script is right for every existing take (a Rewrite from a second tab landing before Save is the only, rare, exception).

## Files to Create / Modify

- Create: `migrations/0012_recording_script.sql`
- Modify: `lib/schemas.ts` (`MAX_SCRIPT_LENGTH`, `recordingCreateSchema.script`)
- Modify: `app/api/recordings/route.ts` (store the script)
- Modify: `app/components/recorder.tsx` (send the script)
- Modify: `app/api/recordings/[id]/feedback/route.ts` (read the take's script)
- Modify: `lib/script-claim.ts`, `lib/day-script.ts`, `app/api/journeys/[id]/days/[n]/script/route.ts` (Rewrite with takes)
- Modify: `app/components/session-parts.tsx`, `app/components/session-prep.tsx` (drop the `has_recordings` message and code)
- Tests: `lib/script-claim.test.ts`, `app/api/recordings/[id]/feedback/route.test.ts`; create `app/api/recordings/route.test.ts`

## Tasks & Steps

1. Migration `0012_recording_script.sql`, with a comment saying why: `ALTER TABLE recordings ADD COLUMN script TEXT;` then `UPDATE recordings SET script = (SELECT d.script FROM plan_days d WHERE d.plan_id = recordings.plan_id AND d.day_number = recordings.day_number) WHERE script IS NULL;`.
2. `lib/schemas.ts`: export `MAX_SCRIPT_LENGTH = 6000` (characters; a 120-second script is under 2,000 in any of the 20 languages) and add `script: z.string().trim().min(1).max(MAX_SCRIPT_LENGTH).optional()` to `recordingCreateSchema`.
3. `POST /api/recordings`: insert `script` as `COALESCE(?, (SELECT script FROM plan_days WHERE plan_id = ? AND day_number = ?))`, so a client that sends no script (a page opened before the deploy) stores the day's script at that moment, as the contract requires. Update the route's doc comment.
4. Recorder: add `script` to the create body at `recorder.tsx:498`.
5. Feedback: `getRecording` selects `COALESCE(r.script, d.script) AS script`; nothing else in the route changes.
6. Rewrite on days with takes: `decideScriptRequest` loses `hasRecordings` and the `has_recordings` branch; `writeDayScript` drops the recordings lookup, the `NOT EXISTS` guard of its final `UPDATE` and the `has_recordings` 409; the claim lock and `script_in_progress` stay. Update the doc comments of `writeDayScript`, the journey script route and `decideScriptRequest`.
7. Remove `has_recordings` from `SCRIPT_ERRORS` (`session-prep.tsx:21`) and `MESSAGES` (`session-parts.tsx:36`). Prep keeps hiding Rewrite on days with takes until phase 5 draws its new dialog text.
8. Tests:
   - `script-claim.test.ts`: a regenerate on a day with takes generates; the case at line 30 is replaced.
   - `app/api/recordings/route.test.ts` (new, same setup as `upload/route.test.ts`): a create with `script` stores it; a create without it stores the day's script; a script over the cap answers `400 invalid_recording`.
   - `feedback/route.test.ts`: after the day's script changes, a take's metrics and the coach input use the take's own script; a take whose `script` is NULL falls back to the day's.

## Todo

- [ ] Migration 0012 with backfill
- [ ] Schema cap and optional `script` on create
- [ ] Create route stores the script or the day's script
- [ ] Recorder sends its script
- [ ] Feedback reads `COALESCE(r.script, d.script)`
- [ ] Rewrite allowed on days with takes, claim lock kept
- [ ] `has_recordings` gone from client code
- [ ] Tests added and updated

## Verification

- `npx vitest run lib/script-claim.test.ts app/api/recordings` passes.
- `npx tsc --noEmit` passes.
- `grep -rn has_recordings app lib` finds nothing.

## Risks

- A page opened before the deploy creates a take without a script after the day's script was edited in another tab: that take stores the newer text. Rare, and no worse than today; the fallback is the stated contract.
- The backfill touches every recording row once. Small table; it runs inside the migration, after a D1 Time Travel bookmark (phase 7).
- Security: the stored script is the account's own text, capped, and only used to score that account's own take.
