---
phase: 2
title: Data and API for journeys
status: pending
---

# Phase 2: Data and API for journeys

## Goal

The server can hold and serve everything the artboards show: several journeys per person with their options, weeks named by the AI, self-ratings, pause positions, the takes of a journey, rename and delete, VietQR by country, one daily reminder listing the waiting journeys, English only, no streak. The seed reproduces the design's sample content exactly.

## Files owned

`migrations/**` (new files), `lib/**` (except nothing in `app/`), `app/api/**`, `reminders/**`, `scripts/seed-dev.sql`, `lib/**/*.test.ts`. Page files under `app/**/page.tsx` and components belong to phases 1 and 4: do not edit them, except to keep the build compiling where a lib signature changes (keep such edits minimal and list them).

## Data model (migration `0009_journeys.sql`; development data need not survive)

- `plans`: add `name TEXT NOT NULL`, `goals TEXT NOT NULL DEFAULT '[]'` (JSON array of the goal keys picked on OnbGoal: `personal_brand`, `create_content`, `spoken_english`, `speak_up_in_meetings`), `days INTEGER NOT NULL CHECK (days IN (30, 60, 90))`, `take_seconds INTEGER NOT NULL CHECK (take_seconds IN (60, 90, 120))`, `focus TEXT NOT NULL DEFAULT ''`, `finished_at INTEGER`. Status becomes `('active', 'finished')`. Drop `plans_one_active_per_user`.
- `plan_days`: `day_number BETWEEN 1 AND 90`; replace the fixed `week_theme` with `week_number INTEGER NOT NULL` and `week_title TEXT NOT NULL` (shown as "Week 2: Tell a story"); keep `title`, `goal` (the day's skill), `script`, `script_started_at`, `completed_at`, `completed_local_date`.
- `self_ratings`: `recording_id` primary key referencing `recordings` on delete cascade, `user_id`, `confidence` 1 to 5, `fluency` 1 to 3, `eye_contact` 1 to 3, `created_at`.
- `users.reminder_hour` default 20 (the design's 8:00 PM). `users.ui_locale` and `recording_feedback.ui_locale` stay unused.

## Rules

- Week split: 7-day weeks, the last week takes the remainder (30: 7, 7, 7, 9; 60: 7 x 7 and 11; 90: 7 x 11 and 13). One pure function with tests.
- Plan generation (`lib/claude.ts`, `lib/prompts.ts`, `lib/schemas.ts`): one call returns the journey name (short, title case, like "Explain code on camera"), the title of every week and, for every day, its title and skill, sized to `days`, written from the persona, the goals, the focus and the language. Scripts use `take_seconds` for their length (`scriptTarget(language, seconds)`) and for the pace target in feedback (`computeMetrics`, feedback prompt). Feedback is written in English whatever the script language.
- Free runs one active journey; Pro any number (`lib/entitlements.ts`). Creating a second journey on Free returns 402 `journey_limit`.
- A journey becomes `finished` when its last day is recorded; finished journeys are listed and can be opened and deleted.
- Deleting a journey removes each of its recordings through the existing per-recording path (R2 object, analysis sidecar, cleaned copy, storage refund), then the plan; it never refunds the free AI analysis.
- Day availability stays sequential (a day opens the day after the previous one was recorded). No streak: delete `getCurrentStreak`, the `streak_risk` reminder kind and their tests.
- Pause positions: `computeMetrics` stores every long pause as `{ start_ms, duration_ms }` next to the fillers, for the marked timeline.
- VietQR: shown and accepted only when the request's country is VN (`cf-ipcountry` header, read in one helper; in development `DEV_COUNTRY` overrides it). `POST /api/billing/sepay/order` refuses other countries with 403 `vietqr_unavailable`.
- Reminders: at most one mail a day per person, sent when at least one active journey still waits today; it lists every waiting journey (name and "Day 9: <title>"). Subject "N takes are waiting today" (the design shows "2 takes are waiting today"; one journey reads "1 take is waiting today"). Copy is English only and follows the `Emails` artboard; phase 4 restyles the HTML, this phase provides the data and the text.
- English only on the server: delete `lib/locale.ts` and its test and every `vi` UI branch in `lib/format.ts`, `lib/persona.ts`, `lib/reminder-email.ts`, `app/unsubscribe` excluded (phase 4). Vietnamese stays supported as a script language (fillers, syllables, Whisper hint, recognition locale).
- Development clock: `lib/clock.ts` exports `now()`; in development it returns `DEV_NOW` when set (an ISO time). Every server path that decides "today", unlocks, countdowns or reminders uses it.

## API (all journey routes take the journey id; keep existing ones working or redirect)

- `POST /api/journeys` (create; body: goals, days, take_seconds, language, focus, reminder_enabled, reminder_hour; persona required; Free limit) and `PATCH /api/journeys/[id]` (rename) and `DELETE /api/journeys/[id]`.
- `POST /api/journeys/[id]/days/[n]/script` (write or rewrite a day's script, with the existing claim lock and prefetch rules).
- `POST /api/recordings` takes `plan_id`; `POST /api/recordings/[id]/self-rating`.
- Loaders in `lib/journeys.ts` (server only), typed and documented, returning exactly what the artboards display: `loadToday`, `listJourneys`, `loadJourney` (weeks, days with state done, today, opens at midnight or locked, takes count and length), `loadProgress` (six series over recorded days: confidence, length, fillers a minute, pace, long pauses, on script; Free gets day 1 only for the four AI series), `loadTakes` (grouped by week, newest first), `loadDay` (Prep: script, words, target seconds, today's skill, yesterday's coach note; DayDetail: takes with their chips and coach note), `loadTake` (Feedback: summary, tomorrow's tip, timeline marks, moments, stats, improvements, transcript; or the self-rating form on Free), `loadComplete`, `loadShareCard`, `loadMe`, and the Pro page data (prices, country, membership).

## Seed (`scripts/seed-dev.sql`)

The design's sample content, exactly: plan `261129-1304-on-air-redesign` sections "Sample content", "Several journeys at once" and "Takes of a journey"; the chart series in `$S/preview/journey_charts.py` (`CHARTS`); the takes in `$S/preview/round11_edits.py` (`WEEKS`); the strings on the artboards in `$S/canvas/project/*.dc.html`. Dan (`dan@example.com`), Pro until Dec 29, 2026 (Polar), reminder 8:00 PM, time zone Asia/Ho_Chi_Minh, persona (Software engineer; Developers who build in public; Personal brand, tech videos). Journey 1 "Explain code on camera" (30 days, 90 s, English, started 2026-11-21, days 1 to 8 recorded, day 9 today) with its 30 day titles, week titles, day 9 script, 12 takes with lengths and dates, feedback for day 9 take 1 and the chart series. Journey 2 "Pitch my side project" (60 days, 60 s, started 2026-11-26, days 1 to 3 recorded, 3 takes). A session row whose token is `dev-session-dan`. Also a Free user `free@example.com` with one journey, for the Free states.

## Validation

- New and changed rules have unit tests (week split, journey limit, deletion plan, availability, reminder listing and subject, country check, metrics pauses); `npx vitest run` passes; `npx tsc --noEmit` passes; `npm run build` passes.
- With the seed and `DEV_NOW=2026-11-29T18:48:00+07:00`, `loadToday` returns both journeys waiting with "Day 9 of 30" and "Day 4 of 60".

## Report

The final schema, every loader's return type, every route with its request and response, the files changed outside your ownership, and the commands you ran.
