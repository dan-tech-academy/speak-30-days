# Phase 2 report: data and API for journeys

## Phase Implementation Report

### Executed Phase
- Phase: phase-02-data (Data and API for journeys)
- Plan: plans/261130-0605-port-redesign-to-web
- Branch: `worktree-agent-abb0a4eaeb10a4d01`, fast-forwarded to `claude/friendly-einstein-y2swef` (5e4679a) before any work, as the coordinator confirmed
- Status: completed

The server now holds several journeys per person with their options, AI-written week titles, self-ratings, pause positions, the takes of a journey, rename and delete, VietQR by country, one daily reminder listing the waiting journeys, English only, no streak, and a development clock. `loadToday` on the seed at `DEV_NOW=2026-11-29T18:48:00+07:00` returns both of Dan's journeys waiting, "Day 9 of 30" and "Day 4 of 60" (unit test on the real migrations and seed, and on the local dev stack).

## Final schema (migration `0009_journeys.sql`)

`plans` and `users` are changed column by column, not rebuilt: D1 enforces foreign keys, and dropping a table that others reference deletes their rows (recordings, feedback) by `ON DELETE CASCADE`. Verified on local D1 with data: every recording, feedback, version and coaching row survived, the foreign key check is clean. Consequence: the new `plans` columns carry defaults (`ALTER TABLE ADD COLUMN ... NOT NULL` needs one); the app always writes them.

- `plans`: `id`, `user_id`, `language`, `start_date`, `created_at`, `status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','finished'))`, `finished_at INTEGER`, `name TEXT NOT NULL DEFAULT ''`, `goals TEXT NOT NULL DEFAULT '[]'` (JSON array of `personal_brand`, `create_content`, `spoken_english`, `speak_up_in_meetings`), `days INTEGER NOT NULL DEFAULT 30 CHECK (days IN (30,60,90))`, `take_seconds INTEGER NOT NULL DEFAULT 90 CHECK (take_seconds IN (60,90,120))`, `focus TEXT NOT NULL DEFAULT ''`. Index `plans_by_user_status(user_id, status, created_at)`. `plans_one_active_per_user` is dropped. Existing rows: archived became finished (`finished_at` = last day recorded), names became "30-day journey".
- `plan_days` (rebuilt; nothing references it): `plan_id`, `day_number CHECK (1..90)`, `week_number CHECK (1..12)`, `week_title`, `title`, `goal` (the day's skill), `script`, `script_started_at`, `completed_at`, `completed_local_date`, primary key `(plan_id, day_number)`. Old `week_theme` rows map to week 1 to 4 and the design's week names.
- `self_ratings`: `recording_id` primary key → `recordings` on delete cascade, `user_id` → `users` on delete cascade, `confidence 1..5`, `fluency 1..3`, `eye_contact 1..3`, `created_at`.
- `users.reminder_hour` defaults to 20 (renamed, re-added, copied, dropped; existing choices kept). `users.ui_locale` and `recording_feedback.ui_locale` are no longer read; the feedback route writes the constant `'en'` into the NOT NULL column.
- `recording_feedback.metrics_json` gains `pauses: [{ start_ms, duration_ms }]`; `feedback_json` gains `moments: [{ kind, at_ms, label }]`. Older rows without them still load (pauses are found again from the transcript words; moments fall back to "“um”" or "2.1 s pause").

## Rules (where they live)

- Week split: `weekLengths`, `weekRanges`, `weekOfDay` in `lib/journey-rules.ts` (30: 7,7,7,9; 60: 7×7 and 11; 90: 7×11 and 13), with the options `JOURNEY_DAYS`, `TAKE_SECONDS`, `JOURNEY_GOAL_KEYS`, `JOURNEY_GOALS`.
- Journey writing: `generateJourney` (`lib/claude.ts`, prompt `JOURNEY_OUTLINE_SYSTEM`, schema `journeyOutlineSchema(days)`) returns the name, one title per week and a title and skill per day in one call, from persona, goals, focus and language. Scripts get the journey name, focus and take length (`scriptLengthHint`/`reviewScriptLength` with `take_seconds`). `computeMetrics({..., takeSeconds})` sets the pace target. Feedback is always English, its summary one sentence, and the coach labels every marked filler and long pause (`moments`, checked for count with a retry).
- Free runs one journey, Pro any number: `FREE_ACTIVE_JOURNEYS`, `activeJourneyLimit`, `canStartJourney` (`lib/entitlements.ts`). Checked before the AI call and again atomically in the insert (a race returns 402 and stores nothing).
- Finishing: the upload batch sets `status='finished', finished_at` when no day is left unrecorded.
- Deletion: `deleteRecording` and `deleteJourney` in `lib/recording-delete.ts`. The journey path deletes each ready take through the take path (file, analysis sidecar, cleaned copy, work files, storage refund), removes files of unfinished uploads, then the plan. `coaching_usage` is never touched, so the free analysis stays used.
- Availability stays sequential: `getDayAvailability(day, start, completions, today, totalDays)`. `dayStates` gives the plan view's `done | today | midnight | locked` (as on the Journey artboard, the day after today's day reads "Opens at midnight"). `getCurrentStreak`, the `streak_risk` kind and their tests are gone.
- Pause positions: `computeMetrics` stores every pause of 1.5 s or more; `timelineMarks`, `pairMomentLabels`, `fallbackMomentLabel`, `markContext`, `transcriptPieces`, `parseStoredMetrics` in `lib/speech-metrics.ts`.
- VietQR: `requestCountry(headers, env)` reads `cf-ipcountry` (XX and T1 count as unknown; `DEV_COUNTRY` overrides it in development) and `vietQrAvailable(country)` (`lib/country.ts`).
- Reminders: `reminderDecision` (one decision per person over all running journeys), `buildReminderEmail` and `reminderSubject` ("2 takes are waiting today", "1 take is waiting today"; one block per journey "Name" and "Day 9: <title>", "Open today" to `/today`, "Turn off reminders"), `runReminders` (one claim and one mail per person). The reminder sender is now "30speaks.app".
- English only: `lib/format.ts`, `lib/persona.ts`, `lib/reminder-email.ts`, `PERSONA_EXPORT_PROMPT` and `formatVnd` have no Vietnamese branch. Vietnamese stays a script language (fillers, syllables, Whisper hint, rate unit).
- Clock: `lib/clock.ts` exports `now()` and the pure `clockTime(env, real)`. Used for "today", availability, countdowns, reminders, membership checks and the timestamps of takes, days and journeys. Sign-in, sessions, OTP, script claims and feedback timeouts stay on the real clock.

## Loaders (`lib/journeys.ts`, server only; types exported for `import type`)

Every loader that takes a journey id looks it up with the signed-in user and returns `null` for someone else's journey or take. Times are epoch ms, lengths ms unless named otherwise; `lib/format.ts` makes the design's strings: `formatDuration` "01:31", `formatDateTime` "Nov 28, 8:14 PM", `formatShortDate` "Nov 28", `formatLongDate` "Dec 29, 2026", `formatHour` "8:00 PM", `formatCountdown` "5 h 12 min", `formatBytes` "312 MB", `withLabel("Coach", note)` "Coach: hold a full beat…".

| Loader | Returns |
|---|---|
| `loadToday(user): TodayView` | `name`, `is_pro`, `journeys[]` (running, oldest first; each `id, name, days, takes` and `state: "waiting"` with `day_number, day_title`, or `"done"` with `day_number, take_id, next_day_number, opens_in_ms`, or the edge `"opens"` with `next_day_number, opens_in_ms`), `reminder {enabled, hour}`, `can_start_journey` |
| `listJourneys(user): JourneysView` | `is_pro`, `journeys[]` (`id, name, days, recorded_days, takes, status, finished_at`; running first, then finished), `can_start_journey` |
| `loadJourney(user, id): JourneyView` | `journey` header (`id, name, days, take_seconds, language, status`), `is_pro`, `recorded_days`, `takes`, `minutes`, `weeks[]` (`week_number, title, recorded, days[]` with `day_number, title, state, takes, length_ms`), `current_week` |
| `loadProgress(user, id): ProgressView` | `journey`, `is_pro`, `takes`, `minutes`, charts `confidence`, `length` (+`target` = take seconds), `fillers`, `pace` (+`target`, `unit`), `long_pauses`, `on_script`, each `{ points: [{day_number, value}], latest }` from each day's latest take; `ai_first_take_only` (Free: the four AI charts hold day 1 only) |
| `loadTakes(user, id): TakesView` | `journey`, `timezone`, `weeks[]` newest first (`week_number, title, takes[]` newest first: `id, day_number, day_title, take_number, recorded_at, duration_ms, kind`), `open_day` (for "Record Day 1") |
| `loadDay(user, id, n): DayView` | `journey`, `timezone`, `day` (`day_number, title, skill, week_number, week_title, state, availability, script, script_units, script_unit "word"/"syllable"/"char"`), `coach_note` (previous day's latest note), `takes[]` newest first (`id, take_number, kind, mime_type, duration_ms, recorded_at, feedback, chips {rate, rate_unit, fillers, on_script}, coach_note`), `opens_in_ms`, `is_pro`, `media_available` |
| `loadTake(user, id, takeId): TakeView` | `journey`, `timezone`, `day {day_number, title}`, `take {id, take_number, kind, mime_type, duration_ms, recorded_at}`, `mode "feedback" / "self_rating"`, `feedback` (`none`, `processing`, `failed {error}`, or `ready {coach {summary, tip, improvements}, error, duration_ms, marks[] {kind, start_ms, text or duration_ms, label}, stats {rate, rate_unit, target_rate, pace, fillers, fillers_per_minute, long_pauses, longest_pause_ms, on_script}, transcript[] {text, filler, pause}}`), `self_rating`, `free_feedback_take` (Free: the take with the free analysis), `is_pro`, `media_available` |
| `loadComplete(user, id): CompleteView` (finished journeys only) | `journey`, `name`, `is_pro`, `timezone`, `recorded_days`, `takes`, `minutes`, `first_take`, `last_take` (`day_number, take_id, duration_ms`), `fillers_per_minute`, `pace` (verdicts), `long_pauses`, `confidence` as `{first, last}` |
| `loadShareCard(user, id): ShareCardView` | `name`, `journey` (its `take_seconds` gives "90 seconds a day."), `recorded_days`, `minutes`, `fillers_per_minute`, `confidence` |
| `loadMe(user): MeView` | `name`, `email`, `timezone`, `profile {work, audience, goal}`, `reminder`, `membership {is_pro, pro_until, source, polar_customer}`, `storage {used_bytes, quota_bytes}` |
| `loadPro(user or null, headers): ProView` | `prices`, `yearly_savings_percent` (57), `country`, `vietqr` (Vietnam and SePay configured), `card` (Polar configured), `membership` (`is_pro, pro_until, source, polar_subscription_active`) or null |

Pure builders: `takeFeedback`, `coachNote`, `parseStoredFeedback` (`lib/feedback-view.ts`); `fillersPerMinute` (`lib/progress-summary.ts`).

## Routes

All need the session cookie (401 `unauthorized` otherwise) and check that the journey or take belongs to the user (404).

| Route | Request | Response |
|---|---|---|
| `POST /api/journeys` (new) | `{ goals: goal[] (1+), days: 30/60/90, take_seconds: 60/90/120, language? = "en", focus? = "", reminder_enabled?, reminder_hour? 0..23, timezone? }` | 201 `{ journey: { id, name, start_date, days, take_seconds, language, weeks[{week_number, title, first_day, last_day}] } }`; 400 `invalid_journey`, `invalid_timezone`, `persona_required`; 402 `journey_limit`; 429 `ai_rate_limited`; 502 `ai_request_failed`; 503 `ai_unavailable` |
| `PATCH /api/journeys/[id]` (new) | `{ name }` (1 to 80 characters, trimmed) | 200 `{ ok, name }`; 400 `invalid_name`; 404 `journey_not_found` |
| `DELETE /api/journeys/[id]` (new) | none | 200 `{ ok }`; 404 `journey_not_found`; 500 `journey_delete_failed` (safe to retry) |
| `POST /api/journeys/[id]/days/[n]/script` (new) | query `regenerate=1`, `prefetch=1` | as before: 200 `{ script }`, 202 `{ status: "in_progress" }`, 400 `invalid_day`/`persona_required`, 403 `day_locked`, 404 `journey_not_found`/`day_not_found`, 409 `has_recordings`/`script_in_progress`, 429, 502, 503 |
| `POST /api/recordings/[id]/self-rating` (new) | `{ confidence 1..5, fluency 1..3, eye_contact 1..3 }` | 200 `{ self_rating }` (rating again replaces it); 400 `invalid_self_rating`; 404 `recording_not_found` |
| `POST /api/recordings` (changed) | adds `plan_id` (without it: the most recent running journey); `day_number` up to 90 | 201 `{ id }`; 400 `invalid_recording`/`invalid_day`; 403 `day_locked`; 404 `journey_not_found`/`plan_required`; 413 `quota_exceeded` |
| `PUT /api/recordings/[id]/upload` (changed) | unchanged | the last day recorded finishes the journey |
| `POST /api/recordings/[id]/feedback` (changed) | unchanged | English feedback, take length target, `moments` stored |
| `DELETE /api/recordings/[id]` (changed) | unchanged | goes through `deleteRecording` |
| `POST /api/billing/sepay/order` (changed) | unchanged | 403 `vietqr_unavailable` outside Vietnam, before anything else |
| `POST /api/plan`, `GET /api/plan`, `POST /api/plan/days/[n]/script` (kept for the old screens) | unchanged | act on the most recent running journey; `POST /api/plan` creates a 30-day, 90-second journey through `createJourney` and returns `{ plan_id, name, start_date, language, weeks, days }` |
| `POST /api/auth/verify`, `POST /api/preferences` (changed) | `ui_locale` no longer read or accepted | `has_plan` means a running journey |

## Seed (`scripts/seed-dev.sql`)

Generated from the design's content and checked by the generator (day 8 and day 9 scripts verbatim from DayDetail and Prep, day 9 script 210 words, Takes and OnbReady titles, 12 takes and 17 minutes, 312 MB, 37 takes and 44 minutes). Re-running it replaces these accounts and removes the old `dev-user`. Sign in by setting the cookie `s30_session` to the token.

| Account | Session token | Plan | For |
|---|---|---|---|
| dan@example.com | `dev-session-dan` | Pro until Dec 29, 2026 (Polar) | Dan before day 9 is recorded: Main, Journeys, Journey, Progress (series through day 8), Takes, DayDetail (day 8), Prep (day 9), Me, the reminder mail, DeskToday, DeskJourney |
| dan.after@example.com | `dev-session-dan-after` | Pro | Same data plus day 9, take 1 recorded at 6:46 PM with its AI result: Feedback, DeskFeedback, Done |
| done@example.com | `dev-session-done` | Pro | A finished "Explain code on camera" (30/30, 37 takes, 44 minutes): Complete, ShareCard |
| free@example.com | `dev-session-free` | Free | Dan's first journey on Free (AI on day 1 only; day 2, take 1 not rated): FreeResult, the Free Progress state, the upgrade screen |
| empty@example.com | `dev-session-empty` | Pro | No journey: MainEmpty, JourneysEmpty, DeskTodayEmpty, DeskJourneyEmpty |
| fresh@example.com | `dev-session-fresh` | Pro | "Explain code on camera" started on Nov 29, day 1 open, no takes: TakesEmpty, OnbReady |

All accounts: display name "Dan", Dan's persona, Asia/Ho_Chi_Minh, reminder 8:00 PM on. Journey 1 has all 30 titles (days 15 to 29 and most skills invented), its four week titles and the scripts of days 8 and 9; journey 2 has 60 titles and skills and 8 week titles (only day 4 is from the design). Seeded takes have no media files in local R2, so players cannot play them locally.

## Development commands

The dev server reads `DEV_NOW` and `DEV_COUNTRY` from the shell (declared in `cloudflare.config.ts` for development only; production gets neither binding).

- Design moment (default, Sun Nov 29, 2026, 6:48 PM in Ho Chi Minh City): `CF_REMOTE_BINDINGS=0 ENABLE_MEDIA=0 APP_ENV=development npx vite dev --port 5173 --strictPort`
- Real clock: `DEV_NOW= CF_REMOTE_BINDINGS=0 ENABLE_MEDIA=0 APP_ENV=development npx vite dev --port 5173 --strictPort`
- Vietnam visitor (VietQR shown and accepted): `DEV_COUNTRY=VN CF_REMOTE_BINDINGS=0 ENABLE_MEDIA=0 APP_ENV=development npx vite dev --port 5173 --strictPort`
- Any other moment: `DEV_NOW=2026-11-29T20:05:00+07:00 ...` (ISO time).

Local D1: `npx cf d1 migrations apply 00000000-0000-4000-8000-000000000001 --local`, then `--dir scripts --pattern scripts/seed-dev.sql`. The migrations runner records the seed as applied once; to re-seed a used database, apply a copy of the file under another name (the file is idempotent).

## Files changed outside my list

- `cloudflare.config.ts`: the development-only `DEV_NOW` and `DEV_COUNTRY` bindings (approved by the coordinator).
- Compile-only edits after lib signature changes, no new copy: `app/components/dashboard.tsx` (weeks from `week_number`/`week_title`, streak tile removed, `getDayAvailability` with the journey's days, formatter calls), `day-view.tsx` (week line, `formatCountdown`), `onboarding.tsx` (week chips from the `POST /api/plan` response, `GUIDED_QUESTIONS` fields, `composeGuidedAnswers`, `PERSONA_EXPORT_PROMPT`), `landing.tsx` (its four English week names moved into the file unchanged, `formatVnd`), `account.tsx`, `billing.tsx`, `library.tsx`, `pricing.tsx` (`formatBytes`, `formatVnd`, `languageName`), `feedback-panel.tsx`, `progress.tsx` (`rateUnitLabel`), `recording-player.tsx` (`formatDateTime`), `persona-fields.tsx` (`label`). Unused `useLocale`/`useT` lines left by these edits were removed. Not touched: `app/layout.tsx`, `app-providers.tsx` and the other phase 1 files.

## Tests and commands

- `npx vitest run`: 37 files, 232 tests pass. New: `clock`, `country`, `journey-rules`, `format`, `schemas`, `feedback-view`, `journeys` (loaders on the real migrations and seed), `journey-create`, `recording-delete`, `run-reminders`; rewritten: `progress`, `reminders`, `reminder-email`, `claude`; extended: `speech-metrics`, `entitlements`, `billing/plans`. `lib/testing/sqlite-d1.ts` runs the migrations and seed in Node's SQLite with a D1-shaped adapter and an in-memory bucket (test only, absent from the bundle).
- `npx tsc --noEmit` and `npx tsc --noEmit -p reminders/tsconfig.json`: pass. `npm run build`: passes; the new routes are in the route list.
- Other commands: `npm ci`, `npx cf workers types`, `npx cf d1 migrations apply ... --local` (0009 first on a scratch state with the old seed and extra rows, then on the worktree's state), the seed apply, and the dev server on port 5175 (`CF_REMOTE_BINDINGS=0 ENABLE_MEDIA=0 APP_ENV=development npx vite dev --port 5175 --strictPort`), stopped after the checks.
- Local stack checks through a temporary route (deleted, never committed) and plain requests: Dan both waiting (Day 9 of 30, Day 4 of 60); dan.after day 9 done, day 10 opens in 18,720,000 ms (5 h 12 min); real clock with `DEV_NOW=` shows day 10 waiting; journey creation 402 on Free and 503 without an AI key; rename, delete, self-rating, script, recording and VietQR routes give the codes above (VietQR 201 from Vietnam, 403 otherwise); the old pages (`/dashboard`, `/day/4`, `/record?day=4`, `/progress`, `/library`, `/account`, `/billing`, `/pricing`, `/`) render with no server error. The local database was re-seeded afterwards.

## Decisions and notes for the orchestrator and phase 4

1. `lib/locale.ts` and its test stay until phase 1 is merged (coordinator's decision); no file of mine imports it. `AppUser.ui_locale` is the constant `"en"` only because `app/layout.tsx` still reads it; drop the field once the layout no longer does.
2. Moment labels come from the coach (`moments`), with plain fallbacks; the seed stores the design's five labels. Phase 4 positions marks with `start_ms / duration_ms`.
3. Coach notes and skills are stored as sentences ("Hold a full beat after your opening line."); `withLabel("Coach", ...)`, `withLabel("Today's skill", ...)` and `withLabel("Tomorrow", ...)` give the design's lines.
4. `POST /api/journeys` also accepts `timezone`, outside the listed body: the design detects the time zone without asking, and only the browser can tell it. Without it the account's zone is kept.
5. Today has a third state, `opens`, for a journey with nothing open and nothing recorded today (only after a time zone change moves today before its start date). No artboard draws it.
6. Free Progress: the confidence chart of free@example.com has no day 2 point, because the FreeResult take (day 2, take 1) must stay unrated.
7. The fresh account's titles use straight apostrophes, as OnbReady does; the other accounts use typographic ones, as Takes does.
8. The finished journey's figures cannot all be physically consistent (37 takes in 44 minutes with about 90-second takes): days 2 to 29 have invented latest takes of 74 to 100 seconds plus seven false starts of 10 to 18 seconds, and day 30's analysis counts 1 filler over 48 seconds of speech in its 89-second take so it reads 1.2 a minute. No screen shows these internals.
9. The old one-journey screens and routes act on the most recent running journey; `app/day/[n]` and `app/record` still accept days 1 to 30 only (phase 4 replaces them).
10. Takes may still be recorded on a finished journey's days, as on any recorded day; no rule was added.
11. The sign-in mail (subject "Your Speak 30 Days sign-in code") and the default `EMAIL_FROM` in `cloudflare.config.ts` still say "Speak 30 Days"; the Emails artboard wants "30speaks.app" (phase 4 group A and the config owner). The reminder worker's sender is already "30speaks.app".
12. The reminder worker's development vars have no `DEV_NOW`: a clock fixed at 6:48 PM would never reach the 8:00 PM window. Its code honours `DEV_NOW` if one is added.

## Unresolved questions

- None blocking. Points 4, 5 and 10 are behaviours the design does not draw; confirm them with the owner when convenient.
