---
phase: 3
title: "Who may record a day"
status: completed
priority: P1
effort: "5h"
dependencies: [2]
---

# Phase 3: Who may record a day

<!-- Updated: Red Team Review - one rule for the open day (only the first day not recorded, the date after the latest new day); the upload checks again who may record; test rewrites and the Pro clock listed -->
<!-- Updated: Validation Session 1 - Complete, the share card and Progress keep comparing days by day number -->

## Goal

A Pro account records any day of a journey right away, a Free account records the day that is open, anyone can open any day and have its script written, the server enforces who may record when the take is created and again when it is uploaded, and Today, the plan, Takes and reminders always name the same open day.

## Context

- Two ideas live in one function today. `getDayAvailability` (`lib/progress.ts:35`) is the journey's rhythm: day 1 on the start date, day N the date after day N-1 is recorded. It drives Today (`loadToday`, `lib/journeys.ts:186`), Takes (`open_day`, `:430`), the plan's day states (`dayStates`, `lib/progress.ts:55`), reminders (`waitingDay`, `lib/reminders.ts:43`) and the next-day prefetch. It also decides who may record (`dayIsAvailable`, `lib/server.ts:183`, used by `POST /api/recordings`) and who may open Prep and Record (`app/journeys/[id]/day/[n]/prep/page.tsx:15-19`, `.../record/page.tsx:23`).
- Today's rule looks only at day N-1. Until now days were recorded in order, so at most one unrecorded day was open. Once Pro records ahead, several can open: with days 1-8 recorded, Day 12 recorded on Monday and Day 9 on Tuesday, on Tuesday Today and the reminder name Day 13 while the plan shows Day 10 "Opens at midnight", and a lapsed account could record Day 13 on Free.
- New rule: a day not yet recorded is "available" only when it is the first day not yet recorded, today is on or after the start date, and every new day of the journey was recorded before today (the latest `completed_local_date` is earlier than today). For a journey recorded in order, which is every existing journey and every Free account, this gives exactly today's answers: each day opens the date after the day before it, and that date is the journey's latest. Recording ahead on Pro then counts as the day's practice, and the next day in order opens the date after.
- `loadToday`, `loadTakes`, `waitingDay` and the prefetch keep their code and now agree with `dayStates` and `open_day_number`. A journey finishes when no day is left unrecorded (`app/api/recordings/[id]/upload/route.ts:69-73`), in any order.
- The take is created at Save (`POST /api/recordings`) and recorded by its upload (`PUT /api/recordings/[id]/upload`, which marks the day recorded at `:64-68`). The upload checks only that the slot is the caller's and pending (`:15-19`), so an account that opened slots on Pro could upload into them after Pro ends.
- The script route refuses locked days (`decideScriptRequest`, `lib/script-claim.ts`) except the prefetch of the day that opens next.
- Pro is `isPro(user, now)` (`lib/entitlements.ts:13`, default `Date.now()`); this plan passes `now().getTime()` (`lib/clock`) everywhere it checks Pro, so `DEV_NOW` and the seeded accounts agree in local dev.

## Files to Create / Modify

- Modify: `lib/progress.ts` (`getDayAvailability`, `dayStates`, `canRecordDay`)
- Modify: `lib/server.ts` (`dayIsAvailable` becomes `mayRecordDay`, plan-aware)
- Modify: `app/api/recordings/route.ts`, `app/api/recordings/[id]/upload/route.ts`
- Modify: `lib/journeys.ts` (`loadDay`: `day.recordable`, `open_day_number`)
- Modify: `app/journeys/[id]/day/[n]/record/page.tsx`, `app/journeys/[id]/day/[n]/prep/page.tsx`
- Modify: `lib/script-claim.ts`, `app/api/journeys/[id]/days/[n]/script/route.ts` (locked days get their script)
- Tests: `lib/progress.test.ts`, `lib/script-claim.test.ts`, `app/api/recordings/route.test.ts`, `app/api/recordings/[id]/upload/route.test.ts`, `lib/journeys.test.ts`, `lib/reminders.test.ts`

## Tasks & Steps

1. `getDayAvailability`: the new rule above, with its doc comment ("only the first day not yet recorded opens, the date after the journey's latest new day"). Recorded days stay "completed" and open for more takes.
2. `dayStates`: the first day not yet recorded is "today" when it is open and "midnight" when it opens tomorrow (as now); when it is "today", the next day not yet recorded after it (not simply the next day number) reads "midnight". Update the doc comment.
3. `canRecordDay(availability: Availability, pro: boolean): boolean` returns `pro || availability !== "locked"`, with a comment that the rhythm functions stay plan-blind on purpose.
4. `lib/server.ts`: rename `dayIsAvailable` to `mayRecordDay(user, journey, dayNumber)`, computing `canRecordDay(getDayAvailability(...), isPro(user, now().getTime()))`.
   - `POST /api/recordings` uses it and still answers `403 day_locked` when it is false; update the route's doc comment.
   - `PUT /api/recordings/[id]/upload` loads the slot's journey with `findJourney(user.id, recording.plan_id)` and checks `mayRecordDay` after finding the slot and before anything is written to R2; when it is false it answers `403 day_locked` and the slot stays pending.
5. `loadDay`: add `day.recordable` (`canRecordDay(availability, is_pro)`) and `open_day_number` on the view, next to `is_pro` (the day whose state is "today", else null), both documented on `DayView`. `availability` and `state` keep their meaning.
6. Record page: redirect to Prep when `!view.day.recordable` (instead of `availability === "locked"`).
7. Prep page: take the locked branch only when `!view.day.recordable`, so a Pro account gets the normal Prep on any day now; Free keeps today's screens until phase 5 replaces them.
8. Script route: `decideScriptRequest` rejects only a prefetch of a locked day whose previous day is not recorded (`403 day_locked`); every other request on a locked day writes or returns its script as on an open day. Update the doc comments ("prefetch writes ahead only the day that opens next; any day someone opens gets its script").
9. Complete, the share card and Progress keep comparing days by day number (`lib/journeys.ts:357`, `:364`, `:661-683`, `lib/progress-summary.ts:122`, `lib/practice-data.ts:104-119`), as the owner decided: a day recorded ahead sits at its own number and "From Day 1 to Day 30" stays true. No change.
10. Tests:
    - `progress.test.ts`: every existing `getDayAvailability` and `dayStates` case passes unchanged. Out of order: days 1-8 recorded on consecutive dates, Day 12 recorded Monday. On Monday Day 9 is locked and reads "midnight". On Tuesday Day 9 is available, Day 13 locked, Day 10 "midnight". After Day 9 is recorded Tuesday, on Wednesday Day 10 is available and Day 13 still locked. `canRecordDay`: Free and Pro against locked, available, completed.
    - `script-claim.test.ts`: the cases at lines 20-26 follow the new rule (an opened locked day generates; a prefetch of a far locked day is refused; a prefetch of the next day still generates).
    - `POST /api/recordings`: Pro on a locked day 201; Free on the same day `403 day_locked`; an account whose Pro ended yesterday by the dev clock `403`; Free on the open day 201; Free on Day 13 of the out-of-order journey after a lapse `403`.
    - Upload: a slot opened on Pro for a locked day, Pro ended, upload `403 day_locked` and the day stays unrecorded; Free uploading into the open day still records it; recording the last missing day when it is not the last day number finishes the journey.
    - `loadDay`: Pro's Day 12 is recordable and Free's is not; `open_day_number` is the open day, and null once a new day was recorded today. `loadToday` and `loadTakes` on the out-of-order journey name Day 9 on Tuesday and the "recorded today" state on Monday.
    - Reminders: no reminder on the Monday Day 12 was recorded ahead; Tuesday's names Day 9; a Pro journey with Day 10 recorded and Day 9 not names Day 9.

## Todo

- [x] One rule for the open day, `dayStates` midnight on the next day not recorded
- [x] `canRecordDay` with tests
- [x] `mayRecordDay` in the create route and the upload, `403 day_locked` for Free only
- [x] `loadDay` exposes `recordable` and `open_day_number`
- [x] Record and Prep pages use `recordable`
- [x] Script route writes locked days' scripts, prefetch rule kept
- [x] Out-of-order tests for Today, Takes, reminders, uploads and finishing

## Verification

- `npx vitest run lib/progress.test.ts lib/script-claim.test.ts lib/journeys.test.ts lib/reminders.test.ts app/api/recordings` passes.
- `npx tsc --noEmit` passes and `grep -rn dayIsAvailable app lib` finds nothing.

## Risks

- A screen still assumes one recorded prefix (the week strip; Complete and Progress order by day number on purpose). Signal: a test above or the phase 7 check shows a wrong "today" or a wrong first-to-last comparison. Response: fix inside this plan with the rule above.
- A Pro account that lapses between opening Record and saving gets `403 day_locked` at Save or at upload. Rare; accepted in the brainstorm, not handled.
- Cost: a Free account opening many days ahead has their scripts written (about $0.05 to $0.10 each), bounded by the journey's length and the 40 calls a day. Watched through `claude_usage`, which names the account (phase 4).
- Security: the plan check runs on the server when the take is created and when it is uploaded; the screens only offer the friendly path.
