---
phase: 3
title: "Who may record a day"
status: pending
priority: P1
effort: "4h"
dependencies: [2]
---

# Phase 3: Who may record a day

## Goal

A Pro account records any day of a journey right away, a Free account records the days that are open as today, and anyone can open any day and have its script written; the server enforces who may record.

## Context

- Two ideas live in one function today. `getDayAvailability` (`lib/progress.ts:35`) is the journey's rhythm: day 1 on the start date, day N the date after day N-1 is recorded. It drives Today (`loadToday`, `lib/journeys.ts:158`), the plan's day states (`dayStates`), reminders (`waitingDay`, `lib/reminders.ts:43`) and the next-day prefetch. It also decides who may record (`dayIsAvailable`, `lib/server.ts:183`, used by `POST /api/recordings`) and who may open Prep and Record (`app/journeys/[id]/day/[n]/prep/page.tsx`, `.../record/page.tsx`).
- This phase separates them: the rhythm stays exactly as it is for everyone; recording becomes plan-aware.
- A journey finishes when no day is left unrecorded (`app/api/recordings/[id]/upload/route.ts:70`), in any order. Reminders name the first open day not recorded. Neither changes.
- The script route refuses locked days (`decideScriptRequest`, `lib/script-claim.ts`) except the prefetch of the day that opens next.

## Files to Create / Modify

- Modify: `lib/progress.ts` (`canRecordDay`)
- Modify: `lib/server.ts` (`dayIsAvailable` becomes `mayRecordDay`, plan-aware)
- Modify: `app/api/recordings/route.ts`
- Modify: `lib/journeys.ts` (`loadDay`: `recordable`, `open_day_number`)
- Modify: `app/journeys/[id]/day/[n]/record/page.tsx`, `app/journeys/[id]/day/[n]/prep/page.tsx`
- Modify: `lib/script-claim.ts`, `lib/day-script.ts`, `app/api/journeys/[id]/days/[n]/script/route.ts` (locked days get their script)
- Tests: `lib/progress.test.ts`, `lib/script-claim.test.ts`, `app/api/recordings/route.test.ts`, `lib/journeys.test.ts`, `lib/reminders.test.ts`, `app/api/recordings/[id]/upload/route.test.ts`

## Tasks & Steps

1. `lib/progress.ts`: `export function canRecordDay(availability: Availability, pro: boolean): boolean` returns `pro || availability !== "locked"`, with a comment that the rhythm functions above stay plan-blind on purpose.
2. `lib/server.ts`: rename `dayIsAvailable` to `mayRecordDay(user, journey, dayNumber)`, computing `canRecordDay(getDayAvailability(...), isPro(user, now().getTime()))`. `POST /api/recordings` uses it and still answers `403 day_locked` when it is false; update the route's doc comment.
3. `loadDay`: add `day.recordable` (`canRecordDay(availability, is_pro)`) and `open_day_number` (the day whose state is "today", else null), documented on `DayView`. `availability` and `state` keep their meaning.
4. Record page: redirect to Prep when `!view.day.recordable` (instead of `availability === "locked"`).
5. Prep page: take the locked branch only when `!view.day.recordable`, so a Pro account gets the normal Prep on any day now; Free keeps today's screens until phase 5 replaces them.
6. Script route: `decideScriptRequest` rejects only a prefetch of a locked day whose previous day is not recorded (`403 day_locked`); every other request on a locked day writes or returns its script as on an open day. Update the doc comments ("prefetch writes ahead only the day that opens next; any day someone opens gets its script").
7. Tests:
   - `canRecordDay`: Free and Pro against locked, available, completed.
   - `decideScriptRequest`: an opened locked day generates; a prefetch of a far locked day is refused; a prefetch of the next day still generates.
   - `POST /api/recordings`: Pro on a locked day 201; Free on the same day `403 day_locked`; an account whose Pro ended yesterday `403`; Free on today's day 201.
   - `loadDay`: Pro's day 12 is recordable and Free's is not; `open_day_number` is today's day, and null once today's day is recorded.
   - Reminders: a Pro journey with day 10 recorded and day 9 not still names day 9.
   - Upload: recording the last missing day when it is not the last day number finishes the journey.

## Todo

- [ ] `canRecordDay` with tests
- [ ] `mayRecordDay` in the create route, `403 day_locked` for Free only
- [ ] `loadDay` exposes `recordable` and `open_day_number`
- [ ] Record and Prep pages use `recordable`
- [ ] Script route writes locked days' scripts, prefetch rule kept
- [ ] Reminder and finishing tests for days recorded out of order

## Verification

- `npx vitest run lib/progress.test.ts lib/script-claim.test.ts lib/journeys.test.ts lib/reminders.test.ts app/api/recordings` passes.
- `npx tsc --noEmit` passes and `grep -rn dayIsAvailable app lib` finds nothing.

## Risks

- A screen assumes one open day and misreads days recorded out of order on Pro (Today, the plan's week strip, the prefetch). Signal: a test above or the phase 7 check shows a wrong "today" or a gap. Response: fix inside this plan; the rhythm functions do not change.
- A Pro account that lapses between opening Record and saving gets `403 day_locked` at Save. Rare; accepted in the brainstorm, not handled.
- Cost: a Free account opening many days ahead has their scripts written (about $0.05 to $0.10 each), bounded by the journey's length and the 40 calls a day. Watched through `claude_usage`.
- Security: the plan check runs on the server at take creation; the screens only offer the friendly path.
