# Speak 30 Days: current web app inventory

Scope: every file under `app/`, `lib/`, `migrations/`, `reminders/`, `media/` (media/src and media/container read in full or by their constants), `scripts/seed-dev.sql`, `README.md`, `docs/business-model.md`, plus the redesign spec `plans/261129-1304-on-air-redesign/plan.md`. Git HEAD `9e850ba`, working tree clean at the time of reading. Generated folders (`.next`, `.vinext`, `dist`, `.cloudflare`) and `node_modules` were not read. Shorthand: "design" means the redesign spec sections and artboard names listed in that plan.

---

## 1. Routes

### 1a. Pages (`app/**/page.tsx`)

- `/` - `app/page.tsx` (server) renders `Landing` from `app/components/landing.tsx` (client). No data loads. Uses `PLANS`/`formatUsd`/`formatVnd` (`lib/billing/plans.ts`) and `WEEK_THEMES` (`lib/format.ts`). No DB.
- `/login` - `app/login/page.tsx` renders `LoginForm` (`app/components/login-form.tsx`). Calls `POST /api/auth/request` and `POST /api/auth/verify`. After verify it goes to `?next=` (only if the plan exists or the path starts with `/billing` or `/pricing`), else `/dashboard` when `has_plan`, else `/onboarding`. Tables: none directly.
- `/onboarding` - `app/onboarding/page.tsx` (server) renders `Onboarding` (`app/components/onboarding.tsx`). Loads `getActivePlan` (`lib/practice-data.ts`) and `personas`. Redirects to `/dashboard` when a plan exists unless `?new=1`. Client calls: `POST /api/persona/normalize`, `PUT /api/persona`, `POST /api/preferences`, `POST /api/plan`, `POST /api/plan/days/1/script?prefetch=1`. Tables: `plans`, `plan_days` (via `getActivePlan` only), `personas`, `users` (reminder fields, timezone via API).
- `/dashboard` - `app/dashboard/page.tsx` (server, `force-dynamic`) renders `Dashboard` (`app/components/dashboard.tsx`, with `TodayCard`, `DayCell`, `UnlockCountdown`, `ProgressRing`). `loadDashboard` (`lib/practice-data.ts`): `getActivePlan`, `listPlanDays`, `coachingStatus`, persona `display_name` via `json_extract`, `getCurrentStreak` and `getDayAvailability` (`lib/progress.ts`). Redirects to `/onboarding` when no plan. Tables: `plans`, `plan_days`, `personas`, `coaching_usage`, `users`.
- `/day/[n]` - `app/day/[n]/page.tsx` renders `DayView` (`app/components/day-view.tsx`, also contains `LockedDay`). Validates n 1..30 (`notFound()` otherwise). `loadDay` (`lib/practice-data.ts`): `getActivePlan`, `listPlanDays`, `plan_days.script`, `listDayRecordings`, `coachingStatus`. Query `?feedback=<recordingId>` auto-opens that take's feedback. The client requests `POST /api/plan/days/[n]/script` when the script is missing, and calls `router.refresh()` after a delete. Tables: `plans`, `plan_days`, `recordings`, `recording_versions`, `recording_feedback`, `coaching_usage`, `users`.
- `/record` - `app/record/page.tsx` renders `Recorder` (`app/components/recorder.tsx`). Query `day` (1..30, else redirect `/dashboard`), `kind` (`audio` or anything else = video). Redirects to `/day/N` when the day is locked. `loadDay` for script and language. Client calls: `POST /api/plan/days/[n]/script` (if no script), `getUserMedia`, `POST /api/recordings`, `PUT /api/recordings/[id]/upload?duration_ms=`, `PUT /api/recordings/[id]/analysis-audio`, then `router.push('/day/N?feedback=<id>')`. Tables: `plans`, `plan_days`.
- `/progress` - `app/progress/page.tsx` renders `Progress` (`app/components/progress.tsx`). `loadProgress` (`lib/practice-data.ts`) reads `plan_days`, ready `recordings` joined to `recording_feedback` (status ready, metrics not null), and the count of ready recordings; `coachingStatus` gives `aiLocked`. Redirects to `/onboarding` when there is no plan. Uses `buildPoints` and `compareMetrics` (`lib/progress-summary.ts`). Tables: `plans`, `plan_days`, `recordings`, `recording_feedback`, `coaching_usage`.
- `/library` - `app/library/page.tsx` renders `Library` (`app/components/library.tsx`) with `RecordingPlayer` for each take. `listRecordings` (all plans, `status='ready'`), `coachingStatus`, `user.storage_used_bytes`/`storage_quota_bytes`. Splits takes into current (`plan_status='active'`) and "Previous plans" (`<details>`). Tables: `recordings`, `plans`, `plan_days`, `recording_versions`, `recording_feedback`, `coaching_usage`, `users`.
- `/account` - `app/account/page.tsx` renders `Account` (`app/components/account.tsx`). `getActivePlan`, `plan_days` COUNT for completed/total, `personas`, `coachingStatus`, `viewerSummary`. Client calls: `POST /api/preferences` (reminder and `ui_locale`), `PUT /api/persona` (profile edit), `POST /api/auth/logout`. Tables: `plans`, `plan_days`, `personas`, `coaching_usage`, `sessions` (logout), `users`.
- `/pricing` - `app/pricing/page.tsx` renders `Pricing` (`app/components/pricing.tsx`) and `PricingFaq` (same file). Server passes `polarEnabled` (`polarCheckoutConfig`), `sepayEnabled` (`sepayConfig`), `mediaAvailable` (`env.MEDIA_WORKFLOW` present). No country check. Client calls `POST /api/billing/polar/checkout`; the VietQR action is a link to `/billing?pay=sepay&plan=...`. No DB.
- `/billing` - `app/billing/page.tsx` renders `Billing` (`app/components/billing.tsx`). Requires a session (`requireCurrentUser('/billing...')`). Query: `pay=sepay` plus `plan` (auto-creates a VietQR order), `provider=polar` plus `checkout_id` (polls for Pro). Client calls: `GET /api/me`, `POST /api/billing/sepay/order`, `GET /api/billing/orders/[id]` (every 5 s), `POST /api/billing/polar/checkout`, `POST /api/billing/polar/portal`. Tables: `users`, `billing_orders` (through API).
- `/unsubscribe` - `app/unsubscribe/page.tsx` (client page, no server load). Reads `?token=` from `window.location` and calls `POST /api/reminders/unsubscribe?token=`. Uses `useLocale` (vi or en copy). Tables: `users` (through API).
- Not found - `app/not-found.tsx` renders `NotFoundView` (`app/components/not-found-view.tsx`). Static.
- Root layout - `app/layout.tsx` (server). `generateMetadata` picks title and description by locale; `cookies()` and `headers()` read the `s30_locale` cookie and `Accept-Language`; `getCurrentUser()` reads the session. Wraps `AppProviders` (`app/components/app-providers.tsx`), `ConfirmProvider` (`app/components/confirm-dialog.tsx`) and `SiteNav` (`app/components/site-nav.tsx`). Sets `<html lang>` and `viewport` (themeColor light `#f5f7f2`, dark `#0e1712`).

### 1b. API routes (`app/api/**/route.ts`)

Auth
- `POST /api/auth/request` - `app/api/auth/request/route.ts`. Validates email with `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`. Rate limit: 30 s per email (`otp_codes.created_at`), otherwise 429 `rate_limited`. Stores SHA-256 of a 6-digit code with `expires_at` now+10 min and `attempts=0`. Sends mail through the `EMAIL` binding unless `APP_ENV=development` (then logs `[dev-otp]`). Tables: `otp_codes`. Lib: `lib/server.ts` (`appEnv`, `sha256`, `json`).
- `POST /api/auth/verify` - `app/api/auth/verify/route.ts`. Atomic `UPDATE otp_codes SET attempts = attempts + 1 WHERE attempts < 5 AND expires_at > now`, constant-time compare, `INSERT users ... ON CONFLICT(email) DO NOTHING` (new users get `ui_locale` from the `s30_locale` cookie or `Accept-Language`), `INSERT sessions` (30 days), deletes `otp_codes` row. Sets cookie `s30_session` (HttpOnly, Secure outside development, SameSite=Lax, Max-Age 2592000). Returns `{ok, has_plan}`. Tables: `otp_codes`, `users`, `sessions`, `plans`.
- `POST /api/auth/logout` - `app/api/auth/logout/route.ts`. Deletes the session row, clears the cookie. Tables: `sessions`.

Account and profile
- `GET /api/me` - `app/api/me/route.ts`. Returns the user with `is_pro`, `pro_until`, `pro_source` (`lib/entitlements.ts`). Client: `billing.tsx` (`refreshUser`). Tables: `users`, `sessions`.
- `POST /api/preferences` - `app/api/preferences/route.ts`. Accepts `ui_locale` (`vi`|`en`), `reminder_enabled` (boolean), `reminder_hour` (integer 0..23). Writes `users`. Clients: `account.tsx`, `onboarding.tsx`, `app-providers.tsx` (locale). Note: `GET` not exported.
- `GET /api/persona`, `PUT /api/persona` - `app/api/persona/route.ts`. PUT validates with `personaSchema` (`lib/schemas.ts`) and upserts `personas`. Client: PUT from `onboarding.tsx` and `account.tsx`. GET has no in-app caller. Tables: `personas`.
- `POST /api/persona/normalize` - `app/api/persona/normalize/route.ts`. `raw_text` length 200..30000 characters; then `reserveAiCall` and `normalizePersona` (`lib/claude.ts`, Claude structured output `save_persona`). Returns `{persona}`; does not write. Client: `onboarding.tsx` (`organize`). Tables: `ai_usage`.

Plan
- `GET /api/plan` - `app/api/plan/route.ts`. Returns active plan, days (`listPlanDays`), plan recordings, user (with `reminder_enabled` as boolean, `is_pro`, `pro_until`, `pro_source`), `media_available`. No in-app caller. Tables: `plans`, `plan_days`, `recordings`, `recording_versions`, `recording_feedback`, `users`.
- `POST /api/plan` - same file. Requires a persona (`persona_required` 400). `language` from the body, else `personas.profile_json.detected_language`, else `"vi"` (2..35 chars). `timezone` from body, else `users.timezone`, validated with `Intl.DateTimeFormat`. `generatePlan` (Claude `save_plan`, exactly 30 days). Batch: archive previous active plan, `UPDATE users SET timezone`, `INSERT plans` (status active, `start_date` = local date in timezone), `INSERT plan_days` x30 with `week_theme` from `weekTheme()` (`lib/progress.ts`). Returns 201 with `plan_id`, `start_date`, `language`, `days` (day_number, title, week_theme). Client: `onboarding.tsx`. Tables: `personas`, `ai_usage`, `plans`, `plan_days`, `users`.
- `POST /api/plan/days/[n]/script` - `app/api/plan/days/[n]/script/route.ts`. Uses only the active plan (no plan id in the URL). Query `regenerate=1` (rewrite, refused with 409 `has_recordings` if takes exist) and `prefetch=1` (allowed only for a locked day whose previous day is completed; else 403 `day_locked`). Decision logic `decideScriptRequest` (`lib/script-claim.ts`). Claim: `plan_days.script_started_at` (stale after 60 s, heartbeat every 15 s, waiters poll every 2 s for up to 150 s; 503 `script_in_progress` when they give up; prefetch gets 202 `in_progress`). `generateScript` (`lib/claude.ts`) with `previousTitles` of earlier days; stores with a guard so a rewrite never lands after takes exist (409 `has_recordings`). Errors: `plan_required` 404, `day_not_found` 404, `persona_required` 400, `ai_unavailable` 503, `ai_rate_limited` 429, `ai_request_failed` 502. Clients: `day-view.tsx`, `recorder.tsx`, `use-prefetch-script.ts`, `onboarding.tsx`. Tables: `plans`, `plan_days`, `recordings`, `personas`, `ai_usage`.

Recordings
- `GET /api/recordings` - `app/api/recordings/route.ts`. Returns `listRecordings` (all plans) and `media_available`. No in-app caller.
- `POST /api/recordings` - same file. Body `{day_number, kind, mime_type, size_bytes}` (`recordingCreateSchema`). Requires active plan (`plan_required` 404), `dayIsAvailable` (`day_locked` 403), `isWithinStorageQuota` (`quota_exceeded` 413). Inserts `recordings` with `status='pending'` and `r2_key` `u/{userId}/{planId}/d{NN}/{id}.{ext}`. Client: `recorder.tsx`. Tables: `plans`, `plan_days`, `recordings`, `users`.
- `PUT /api/recordings/[id]/upload?duration_ms=` - `app/api/recordings/[id]/upload/route.ts`. Content-Length required (411), max 100 MiB (`MAX_RECORDING_BYTES`), must be `pending` (409 `already_uploaded`), quota check, streams body to R2 at `r2_key`, reserves `users.storage_used_bytes`, then in one batch sets `recordings.status='ready'`, `size_bytes`, `duration_ms`, and sets `plan_days.completed_at` and `completed_local_date` (today in the user's timezone) when the day is not yet completed. Compensates on failure. Client: `recorder.tsx` (XHR with progress). Tables: `recordings`, `plan_days`, `users`.
- `PUT /api/recordings/[id]/analysis-audio` - `app/api/recordings/[id]/analysis-audio/route.ts`. Audio-only sidecar for a ready video take: `audio/(webm|mp4|ogg)`, Content-Length required, max 10 MiB, one per recording (409 `analysis_audio_conflict`). Stored at `users/{uid}/recordings/{id}/analysis.{ext}`, sets `recordings.analysis_r2_key` and `analysis_size_bytes`, and charges storage. Client: `recorder.tsx` (after the video upload). Tables: `recordings`, `users`.
- `GET /api/recordings/[id]/media` - `app/api/recordings/[id]/media/route.ts`. Streams R2 with byte ranges (`lib/media-stream.ts`, `Cache-Control: private, no-store`, no presigned URLs). `?version=cleaned` serves the cleaned copy (404 `version_not_found`). `?download=1` sets `Content-Disposition` to `speak30-dayNN-YYYY-MM-DD[-cleaned].ext`. Clients: `recording-player.tsx`, `library.tsx`, `progress.tsx`. Tables: `recordings`, `recording_versions`.
- `DELETE /api/recordings/[id]` - `app/api/recordings/[id]/route.ts`. Only DELETE is exported. Deletes the R2 object, the cleaned copy and any `work/{versionId}/` objects, adjusts `storage_used_bytes` (size plus analysis size plus ready version sizes), deletes `recording_feedback` and the `recordings` row, then deletes remaining `users/{uid}/recordings/{id}/` objects. Plan days stay completed. Client: `recording-player.tsx`. Tables: `recordings`, `recording_versions`, `recording_feedback`, `users`.
- `GET|POST|DELETE /api/recordings/[id]/clean` - `app/api/recordings/[id]/clean/route.ts`. Clean-up is Pro only (402 `pro_required` for Free). POST body `{denoise, cut_silence, cut_fillers}` (strict; at least one true) starts the `MEDIA_WORKFLOW` binding (`CleanRecordingWorkflow`) after reserving `media_usage.jobs` (limit 20 per user per day, else 429 `media_rate_limited`) and a quota check (413). Returns 202 with the version. Existing version: 409 `processing_in_progress` while queued or processing. GET reconciles workflow status (`lib/media-workflow.ts`). DELETE removes the cleaned copy (409 while processing). Without the binding: 503 `media_unavailable`. Client: `recording-player.tsx`. Tables: `recording_versions`, `media_usage`, `recordings`, `users`.
- `GET|POST /api/recordings/[id]/feedback` - `app/api/recordings/[id]/feedback/route.ts`. GET returns `{status, metrics, feedback, transcript_text, error, updated_at}`. Failed or interrupted rows are normalised here (processing older than 3 min becomes `feedback_interrupted`). POST (`?regenerate=1` for a rewrite): `feedbackAccess` gate (`lib/billing/ai-access.ts`, 402 `pro_required`), `reserveAiCall`, `reserveCoaching` (binds the analysis to the recording in `coaching_usage`), Workers AI Whisper `@cf/openai/whisper-large-v3-turbo` on `analysis_r2_key` or else `r2_key` (base64 JSON, max 20 MB, else `feedback_source_too_large`), `wordsFromWhisper` and `annotateTranscript` (`lib/speech-metrics.ts`), fewer than 5 words gives `no_speech`, `computeMetrics`, then `generateFeedback` (Claude `speaking_feedback`). Coaching failure stores `coach_unavailable` and keeps metrics. Clients: `feedback-panel.tsx` (GET, POST, polls every 4 s while processing). Tables: `recordings`, `plans`, `plan_days`, `recording_feedback`, `coaching_usage`, `ai_usage`, `users`.

Billing
- `GET /api/billing/orders/[id]` - `app/api/billing/orders/[id]/route.ts`. Returns the user's order (`id, plan, amount_vnd, status, created_at, paid_at`) or 404 `order_not_found`. Client: `billing.tsx` (every 5 s). Tables: `billing_orders`.
- `POST /api/billing/polar/checkout` - `app/api/billing/polar/checkout/route.ts`. Body `{plan}` (`monthly`|`yearly`). 503 `polar_unavailable` when not configured, 409 `polar_subscription_active` when a Polar subscription is still in force. `createPolarCheckout` (`lib/polar/client.ts`) POSTs `/v1/checkouts/` with `external_customer_id` = user id, `metadata.user_id`, `metadata.plan`, and `success_url` `{origin}/billing?provider=polar&checkout_id={CHECKOUT_ID}`. Clients: `pricing.tsx`, `billing.tsx`. Tables: `users` (read).
- `POST /api/billing/polar/portal` - `app/api/billing/polar/portal/route.ts`. Requires `users.polar_customer_id`, then `createPolarCustomerSession` (`/v1/customer-sessions/`). Client: `billing.tsx`.
- `POST /api/billing/sepay/order` - `app/api/billing/sepay/order/route.ts`. Body `{plan}`. 409 `polar_subscription_active` if a Polar subscription is in force, 503 `sepay_unavailable`. Reuses a pending order for this plan created within 24 h with the same amount, else inserts a pending order with reference `S30` + 10 characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`. Returns the order plus `qr_url` from `lib/orders/vietqr.ts` (`https://img.vietqr.io/image/{bank}-{account}-compact2.png?amount&addInfo&accountName`). Client: `billing.tsx`. Tables: `billing_orders`, `users`.
- `POST /api/webhooks/polar` - `app/api/webhooks/polar/route.ts`. Verifies the Standard Webhooks signature (`lib/polar/webhook-signature.ts`, 5-minute tolerance, `webhook-id` required). Handles `subscription.created`, `.updated`, `.active`, `.uncanceled`, `.canceled`, `.revoked` (others return success and are ignored). Sets `users.polar_pro_until` (`polarProUntilFromStatus`: end of period plus 24 h when status is `active` or `trialing`, else now), `polar_event_at`, `polar_customer_id`, `polar_subscription_id`, and `storage_quota_bytes`. Dedupe and ordering through `billing_events` and `polar_event_at`. Tables: `users`, `billing_events`.
- `POST /api/webhooks/sepay` - `app/api/webhooks/sepay/route.ts`. Auth header `Apikey <secret>` or `Bearer <secret>` (`lib/sepay/client.ts`, constant time). Ignores non-`in` transfers. Reference from transfer content (`extractSepayReference` in `lib/sepay/transfer-content.ts`, regex `S30[A-Z0-9]{10}`). Matches a pending order, requires amount >= `amount_vnd`, extends `users.sepay_pro_until` with `sepayProUntil` (`lib/billing/periods.ts`: `addMonths` from the latest of now, SePay end, Polar end), sets storage to Pro quota, and records `billing_events` (provider `sepay`). Replays are accepted with success. Tables: `billing_orders`, `billing_events`, `users`.

Reminders
- `POST /api/reminders/unsubscribe?token=` - `app/api/reminders/unsubscribe/route.ts`. Sets `users.reminder_enabled=0` where `reminder_token` matches. Always returns `{ok:true}`. Called by `unsubscribe/page.tsx` and by the one-click `List-Unsubscribe` header that `lib/run-reminders.ts` sends. Tables: `users`.

Progress
- `GET /api/progress` - `app/api/progress/route.ts`. Returns `loadProgress(user)`. No in-app caller.

Non-HTTP entry
- Reminder cron - `reminders/src/index.ts` with `reminders/wrangler.jsonc` (cron `*/15 * * * *`, `REMINDERS_PER_RUN` "20", `APP_URL` hard-coded to `https://speak-30-days.dan-tran.workers.dev`). Calls `runReminders` (`lib/run-reminders.ts`). Tables: `users`, `plans`, `plan_days`.
- Media worker - `media/src/index.ts` (`CleanRecordingWorkflow`, `MediaContainer`) and `media/container/server.mjs`. Triggered only by `/api/recordings/[id]/clean`.

---

## 2. Data model

### 2a. Tables and columns (migrations 0001 to 0008)

- `users` (0001): `id TEXT PRIMARY KEY`; `email TEXT UNIQUE NOT NULL`; `ui_locale TEXT NOT NULL DEFAULT 'vi'`; `timezone TEXT NOT NULL DEFAULT 'Asia/Ho_Chi_Minh'`; `tier TEXT NOT NULL DEFAULT 'free'`; `storage_quota_bytes INTEGER NOT NULL DEFAULT 1073741824`; `storage_used_bytes INTEGER NOT NULL DEFAULT 0`; `created_at INTEGER NOT NULL`.
  - 0005: `reminder_enabled INTEGER NOT NULL DEFAULT 1`; `reminder_hour INTEGER NOT NULL DEFAULT 19`; `reminder_last_sent_date TEXT`; `reminder_token TEXT`; unique index `users_reminder_token ON users(reminder_token)`.
  - 0006: `polar_pro_until INTEGER`; `sepay_pro_until INTEGER`; `polar_customer_id TEXT`; `polar_subscription_id TEXT`; `polar_event_at INTEGER`.
- `otp_codes` (0001): `email TEXT PRIMARY KEY`; `code_hash TEXT NOT NULL`; `expires_at INTEGER NOT NULL`; `attempts INTEGER NOT NULL DEFAULT 0`; `created_at INTEGER NOT NULL`.
- `sessions` (0001): `token_hash TEXT PRIMARY KEY`; `user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE`; `expires_at INTEGER NOT NULL`.
- `personas` (0001): `user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE`; `raw_text TEXT NOT NULL`; `profile_json TEXT NOT NULL`; `updated_at INTEGER NOT NULL`. One persona per user (shared across all plans).
- `plans` (0001): `id TEXT PRIMARY KEY`; `user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE`; `language TEXT NOT NULL`; `start_date TEXT NOT NULL`; `status TEXT NOT NULL CHECK (status IN ('active', 'archived'))`; `created_at INTEGER NOT NULL`.
  - Index, quoted exactly from `migrations/0001_init.sql`:
    `CREATE UNIQUE INDEX IF NOT EXISTS plans_one_active_per_user`
    `  ON plans(user_id) WHERE status = 'active';`
- `plan_days` (0001): `plan_id TEXT NOT NULL REFERENCES plans(id) ON DELETE CASCADE`; `day_number INTEGER NOT NULL CHECK (day_number BETWEEN 1 AND 30)`; `week_theme TEXT NOT NULL CHECK (week_theme IN ('self', 'story', 'opinion', 'persuade'))`; `title TEXT NOT NULL`; `goal TEXT NOT NULL`; `script TEXT`; `completed_at INTEGER`; `completed_local_date TEXT`; `PRIMARY KEY (plan_id, day_number)`.
  - 0007: `script_started_at INTEGER`.
- `recordings` (0001): `id TEXT PRIMARY KEY`; `user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE`; `plan_id TEXT NOT NULL REFERENCES plans(id) ON DELETE CASCADE`; `day_number INTEGER NOT NULL` (no FK to `plan_days`, no CHECK); `kind TEXT NOT NULL CHECK (kind IN ('audio', 'video'))`; `mime_type TEXT NOT NULL`; `r2_key TEXT NOT NULL`; `size_bytes INTEGER NOT NULL DEFAULT 0`; `duration_ms INTEGER`; `status TEXT NOT NULL CHECK (status IN ('pending', 'ready'))`; `created_at INTEGER NOT NULL`.
  - Index `recordings_by_user_plan_day ON recordings(user_id, plan_id, day_number)`.
  - 0004: `analysis_r2_key TEXT`; `analysis_size_bytes INTEGER NOT NULL DEFAULT 0`.
- `ai_usage` (0002): `user_id TEXT`; `day TEXT`; `calls INTEGER NOT NULL DEFAULT 0`; `PRIMARY KEY(user_id, day)`. No FK, no NOT NULL on the key columns.
- `recording_versions` (0003): `id TEXT PRIMARY KEY`; `recording_id TEXT NOT NULL REFERENCES recordings(id) ON DELETE CASCADE`; `user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE`; `kind TEXT NOT NULL CHECK (kind IN ('cleaned'))`; `status TEXT NOT NULL CHECK (status IN ('queued', 'processing', 'ready', 'failed'))`; `options_json TEXT NOT NULL`; `r2_key TEXT`; `mime_type TEXT`; `size_bytes INTEGER NOT NULL DEFAULT 0`; `duration_ms INTEGER`; `edit_json TEXT`; `error TEXT`; `created_at INTEGER NOT NULL`; `updated_at INTEGER NOT NULL`.
  - Unique index `recording_versions_one_per_kind ON recording_versions(recording_id, kind)`.
- `media_usage` (0003): `user_id TEXT NOT NULL`; `day TEXT NOT NULL`; `jobs INTEGER NOT NULL DEFAULT 0`; `PRIMARY KEY (user_id, day)`. No FK.
- `recording_feedback` (0004): `recording_id TEXT PRIMARY KEY REFERENCES recordings(id) ON DELETE CASCADE`; `user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE`; `status TEXT NOT NULL CHECK (status IN ('processing', 'ready', 'failed'))`; `ui_locale TEXT NOT NULL`; `transcript_json TEXT`; `metrics_json TEXT`; `feedback_json TEXT`; `error TEXT`; `created_at INTEGER NOT NULL`; `updated_at INTEGER NOT NULL`.
  - Index `recording_feedback_by_user ON recording_feedback(user_id, created_at)`.
- `billing_orders` (0006): `id TEXT PRIMARY KEY`; `user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE`; `plan TEXT NOT NULL CHECK(plan IN ('monthly', 'yearly'))`; `amount_vnd INTEGER NOT NULL`; `reference TEXT NOT NULL UNIQUE`; `status TEXT NOT NULL CHECK(status IN ('pending', 'paid'))`; `created_at INTEGER NOT NULL`; `paid_at INTEGER`; `sepay_transaction_id INTEGER UNIQUE`. Index `billing_orders_by_user_created_at ON billing_orders(user_id, created_at)`.
- `billing_events` (0006): `provider TEXT NOT NULL`; `event_id TEXT NOT NULL`; `received_at INTEGER NOT NULL`; `PRIMARY KEY(provider, event_id)`.
- `coaching_usage` (0006): `id INTEGER PRIMARY KEY AUTOINCREMENT`; `user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE`; `created_at INTEGER NOT NULL`. Index `coaching_usage_by_user_created_at ON coaching_usage(user_id, created_at)`.
  - 0008: `recording_id TEXT` (no FK, NULL for rows before 0008); index `coaching_usage_by_user_recording ON coaching_usage(user_id, recording_id)`.

The README "Deploy" section says `0003`, `0007` and `0008` must be applied to the remote D1 before deploying.

### 2b. Who reads and writes each table

- `users`: read in `lib/server.ts` (`userFromToken`, `getUserFromRequest`, `dayIsAvailable`), `lib/practice-data.ts`, `lib/run-reminders.ts`. Written by `app/api/auth/verify/route.ts` (insert, `ui_locale`), `app/api/preferences/route.ts` (`ui_locale`, `reminder_enabled`, `reminder_hour`), `app/api/plan/route.ts` (`timezone`), upload, analysis-audio, delete, clean routes (`storage_used_bytes`), `lib/server.ts` `userFromToken` (`storage_quota_bytes` follows Pro status), both webhooks (`polar_*`, `sepay_pro_until`, `storage_quota_bytes`), `lib/run-reminders.ts` (`reminder_last_sent_date`, `reminder_token`), `media/src/index.ts` (`storage_used_bytes`).
- `otp_codes`: `app/api/auth/request/route.ts` (upsert), `app/api/auth/verify/route.ts` (attempt counter, delete).
- `sessions`: insert in `auth/verify`, delete in `auth/logout`, read in `lib/server.ts`.
- `personas`: read in `app/onboarding/page.tsx`, `app/account/page.tsx`, `app/api/persona/*`, `app/api/plan/route.ts` (POST), `app/api/plan/days/[n]/script/route.ts`, `lib/practice-data.ts` (`loadDashboard` display name via `json_extract`). Written only by `PUT /api/persona`.
- `plans`: read by `getActivePlan` (`lib/practice-data.ts`) and `activePlan` (`lib/server.ts`) and in `app/api/*` (listed in section 1), `lib/run-reminders.ts` (JOIN), `app/api/recordings/[id]/feedback/route.ts` (JOIN), `media/src/index.ts` (JOIN). Written by `app/api/plan/route.ts` (insert, archive). `scripts/seed-dev.sql` writes too.
- `plan_days`: read by `listPlanDays`, `loadDay`, `loadProgress`, the feedback JOIN, `dayIsAvailable`, reminders, and the script route. Written by `app/api/plan/route.ts` (insert 30), `upload` (`completed_at`, `completed_local_date`), script route (`script`, `script_started_at`), seed. `completed_at` is written and never read by app code.
- `recordings`: insert in `POST /api/recordings`; update in upload (status, size, duration) and analysis-audio (`analysis_*`); delete in `DELETE /api/recordings/[id]`. Read by `listRecordings`, `listDayRecordings`, `loadProgress` (count), `/api/plan`, clean, media, feedback, and the media worker.
- `recording_versions`: written by clean route (insert queued, delete), by `media/src/index.ts` (processing, ready, failed), by `lib/media-workflow.ts` (`workflow_lost`). Read by `practice-data.ts` (LEFT JOIN), clean GET, media GET, recording DELETE.
- `recording_feedback`: written by the feedback route (processing, ready, failed; `ui_locale` is written and selected but not used for logic). Read by `practice-data.ts` (`RECORDING_SELECT` status and metrics), `loadProgress` (metrics and feedback JSON, `next_focus`), feedback GET. Deleted by recording DELETE.
- `ai_usage`: `reserveAiCall` in `lib/server.ts` (upsert, `calls < 40` per day). Used by persona normalize, plan POST, script POST, feedback POST.
- `media_usage`: `clean/route.ts` only (`jobs < 20` per day).
- `coaching_usage`: `lib/server.ts` (`reserveCoaching`, `freeAiUsage`, `releaseCoaching`) and `lib/practice-data.ts` (`coachingStatus`). Rows survive recording deletion (no FK to `recordings`).
- `billing_orders`: `api/billing/sepay/order`, `api/billing/orders/[id]`, `api/webhooks/sepay`.
- `billing_events`: `api/webhooks/polar` and `api/webhooks/sepay` (dedupe).
- Columns with no reader or writer in app code: `users.tier` (selected in `lib/server.ts` and typed, never written and never branched on). `plan_days.completed_at` (written only). `recording_feedback.ui_locale` (written and selected only).

### 2c. Seed data

`scripts/seed-dev.sql` creates user `dev-user` (`dev@speak30.test`, `ui_locale` 'vi', timezone Asia/Ho_Chi_Minh, free quota), persona "Mai" (Vietnamese teacher), archives other active plans, creates plan `dev-plan` (language `vi`, start `date('now')`), and 30 `plan_days` with week themes (1-7 self, 8-14 story, 15-21 opinion, 22-30 persuade), titles (days 1, 2 and 30 custom, others "A thought worth sharing N"), and scripts in Vietnamese for days 1 and 2 and in English for the other days. No takes are seeded.

---

## 3. Mapping: design screens to current code

Legend: "Current" is the route and component that does the same job. "Code has, design lacks" and "Design has, code lacks" are the requested gaps.

- 01 Login - Current: `/login`, `LoginForm` (`app/components/login-form.tsx`). Code has: 6-digit single input (`autoComplete="one-time-code"`), 30 s resend cooldown, Spam/Promotions hint, `?next=` handling, error copy for rate limit, invalid code, expired code. Design has: six separate code boxes, the black "Day 1 starts with an email." tile, "Confirm and continue", a "Resend in 24 seconds" label. Design's first fact "A journey written for you" differs from "A 30-day plan written for you" (`login-form.tsx`).
- 02 OnbGoal - Current: none. The goal exists only as a free-text question "Why do you want to be more confident on camera?" (`GUIDED_QUESTIONS`, key `goal`, in `lib/persona.ts`, shown in step 1 of `onboarding.tsx`). Design has: four selectable goals (multi-select, "Pick one or more."), with no stored field. Code has no goal column.
- 03 OnbAbout - Current: `/onboarding` step `about` in `onboarding.tsx`. Code has: seven guided questions (name, work, audience, goal, story, opinion, extra; the first four are required), a 200-character minimum (`MIN_PERSONA_CHARS`), the "Paste from your AI" tab with `PERSONA_EXPORT_PROMPT` and links to ChatGPT, Claude, Gemini, an AI call on "Build my profile", and a separate review step. Design has: three quick answers (name, work, audience) with "Add more (optional)" fold holding "A moment you remember" and "A belief you hold", and no goal question. Design's copy "Tell the AI about you." and "Quick answers" differ from the code labels.
- 04 OnbSetup - Current: step `setup` in `onboarding.tsx`. Code has: a language select with 20 languages plus "Another language…", a time zone select (detected zone preselected, 10 common zones plus `Intl.supportedValuesOf`), reminder switch with an hour select (00:00..23:00), button "Create my 30-day plan" (`Tạo lộ trình 30 ngày`). Design has: Days (30 on, 60, 90), Take length (60 s, 90 s on, 120 s), Script language shown as "English" only, "What should the AI focus on?" text, "Remind me at 8:00 PM" switch, dock that follows the day count. Design has no time-zone field (the owner said detected). Design's title "Set up your journey." and action "Create my 30-day journey". No columns exist for days, take seconds or focus.
- 05 OnbCheck - Current: none. The current wait screen (`generating` step in `onboarding.tsx`) shows rotating tips, an elapsed counter and a meter, with no camera or microphone. Design has: a black room with a counting clock, a camera preview, a teleprompter line, a checklist ("Camera is on", "Mic is clear", "Text follows your voice"), a Video or Audio switch, and a disabled "Writing your plan 40%" button. No device check exists in onboarding; `getUserMedia` is used only in `recorder.tsx`.
- 06 OnbReady - Current: `plan-ready` step in `onboarding.tsx`. Code has: week chips, the first three days as a list, "Start day 1" (goes to `/day/1`), "See the whole plan" (`/dashboard`). Design has: a black tile with the name "Dan's 30 days.", a 30-day mini sheet, four week rows, "First 3 days" with locked states, a "What the AI knows about you" tile (Work, Audience, Goal, "Edit profile"), and the dock "Record Day 1" with "Your first take gets AI feedback, free." Code has no profile summary tile on this step.
- 07 Main / Today - Current: `/dashboard` (`Dashboard`, `TodayCard`). Code has: one plan only, a "Today · Day N" card with week badge, goal, three step bullets, "Start day N" button and "About 5 minutes · 90-second take" hint; stat tiles for streak (`data.streak`, "day streak"), completed ring (x/30), AI quota tile ("1 free review", "Free review used"), reminder link; upsell strip at 80% storage; week `<details>` accordions with day cells showing status and "N takes". The site tab bar (`site-nav.tsx`) has four tabs: Today, Progress, Library, Account. Design has: "Hi, Dan", one black tile per waiting journey (name, "Day 9 of 30: <title>", "Record Day 9"), tonal "New journey" action, no streak, no coach note, no week strip, and three tabs (Today, Journeys, Me). Design's MainEmpty, MainMenu and MainDelete states, and the three-dot button, have no current equivalent (no journey list, no delete).
- 08 Prep - Current: `/day/[n]` (`DayView`). Code has: mode switch (Video or Audio only, saved in localStorage `s30_mode`), "Start recording" link to `/record`, three tip bullets, script with a stats line ("N words · about Ns at a natural pace"), "Rewrite" (only when no takes), the takes list. Design has: session bar with "Today" back link and "Day 9 of 30", four steps (Prep, Record, Review, Feedback), "Today's skill" tile, "Coach: …" tile with yesterday's note, "Your script" heading with "210 words" and "01:30" chips, "Rewrite" always visible, a sticky dock with Video or Audio switch and "Record". Code has no coach note on this screen (the `next_focus` string is stored but not shown here) and no step indicator. Code's eyebrow "Day 09 · Week 2 · Story" is removed by the design rules.
- 09 Studio - Current: `/record` (`Recorder`). Code has: back link "← Day N" with a leave confirmation, a teleprompter with voice tracking (`use-voice-follow.ts`, Web Speech API; disabled on Safari and iOS, which fall back to volume), "● REC" chip (bottom left, on the video), timer, 90 s progress track with an "over-target" class, 3-second countdown, live waveform (`voice-waveform.tsx`), a 5-minute limit with a note in the last 30 s, and a `<details>` settings panel (scroll by Voice or Time, speed 0.5x to 2x, text size 15 to 42 px, mirror text, pause or resume auto-scroll). Design has: a close control, "REC" with counting clock and "/ 01:30", a bottom deck with "Following your voice", waveform, "Pause text" and a stop button, and "Text size". Design has no pause-recording control (code has none either). The code's eyebrow "PRACTICE SESSION" and heading "Speak naturally, one line at a time." are not in the design.
- 10 Review - Current: `phase === 'review'` inside `Recorder`. Code has: a `<video controls>` or `<audio controls>` preview, "Save recording" and "Retake", a confirmation dialog for takes under 10 s ("Recording under 10 seconds"). Design has: a paused take with a play button and "Not saved" chip, a scrubber 00:00 to 01:28, a tile with the length and "Close to 90 seconds", "Save this take", "Retake" and "Unsaved takes are lost when you leave." Code has no length-against-90 tile and no "Not saved" chip.
- 11 Feedback - Current: `/day/[n]?feedback=<id>` (`DayView`, `RecordingPlayer`, `FeedbackPanel`). Code has: `MetricsGrid` with four cards (pace gauge, filler words with per-minute note, long pauses, script coverage), `coach-summary` paragraph, "What worked" (strengths, 2 or 3), "Improve next time" as a numbered list (title, detail, "Drill:"), "Next focus:" line at the bottom, a closed "Transcript" fold with filler marks, "Regenerate" (Pro), the clean-up button and cleaned or original toggle. Design has: a summary lead, a black tile "Tomorrow: take a breath before every number…" as the first thing, "Listen back" with the player and a marked timeline (fillers and pauses positioned by time) with a legend "Filler words 4" and "Long pauses 1", five moment rows, "Your Stats" as a 2x2 of value-first tiles, "Improvements" as three folds with a quoted line and a blue drill tile, a closed "Transcript" fold, and the dock "Done for today" and "Record another take". Code has no timeline and no moment list. Pause positions are not stored (see section 9). The current headings "What worked" and "Improve next time" do not match the design's "Your Stats" and "Improvements".
- 12 Done - Current: `TodayCard` with `completed_today` in `/dashboard`. Code has: "Nice work — see you tomorrow.", "Day N · “title” unlocks at midnight" with a countdown (`msUntilLocalMidnight`), buttons "Review today's take" and "See progress". Design has: "Cut. Nice work, Dan.", a white tile per journey in its done state ("Day 9 done", "Day 10 opens in 5 h 12 min", "Watch today's take"), a black tile for the still-waiting journey, and a "Remind me at 8:00 PM" switch row. Code has no reminder switch on this screen.
- 13 FreeResult - Current: none. Code has no self-rating. On Free, after the first take, the feedback panel shows "Free AI review used" and `ProUpsell`. Design has: three self-rating questions (confidence 1 to 5, fluency, eye contact), a tile "01:44 ... 14 seconds over 90", a black "Unlock the AI coach with Pro" tile, and "Done for today". No table exists for self-ratings.
- 14 Complete - Current: the finished state of `TodayCard` on `/dashboard` (`is-finished`): "You spoke on camera for 30 days.", buttons "Compare day 1 and day 30" (`/progress`) and "Start a new plan" (`/onboarding?new=1`). Code has no 30/30 tile, no ticks, no two thumbnails (Library's compare card shows Day 1 and latest), no total minutes. Design has: a black "30/30" tile with 30 ticks, "You finished Explain code on camera.", two thumbnails (Day 1 "01:52", Day 30 "01:29"), totals "37" takes and "44" minutes, "Start a new journey". Totals could be computed from `recordings`; confidence rows need self-ratings.
- 15 ShareCard - Current: none. No share feature, no image generation. Numbers available from code: first and latest filler rate (`fillers_per_min`), pace, and total duration (`recordings.duration_ms`). Confidence is not available.
- 16 Journeys - Current: none. Closest is `/library` "Previous plans" (`<details>` of archived plans) and nothing lists running plans. Design has: white tiles per running journey with a progress track ("8 of 30 days"), "New journey" tonal action, and an empty state. Code cannot list more than one active plan (unique index).
- 17 Journey (Plan) - Current: nearest is `/dashboard` (week accordions, day cells). Code has: week `<details>` with "done/total" count, day cells (title, status, "N takes"). Design has: switch "Plan", "Progress", "Takes", a summary tile "8/30 days recorded", four week tiles with day rows ("2 takes" and "01:31", "Opens at midnight", locked days), and a three-dot button in the bar with Rename and Delete. Code has no plan name, no per-day duration, no "Opens at midnight" text (only aria labels), no rename or delete.
- 18 Progress - Current: `/progress` (`Progress`, `ProgressChart`). Code has: day 1 vs latest comparison with video players and direction labels, four AI charts (pace with target line, fillers per minute, long pauses, script coverage), straight-segment polylines, x ticks at 1, 10, 20, 30, a "Final day" badge on day 30, a "NEXT FOCUS" card, and a Free upsell when fewer than 2 points. Design has: six charts on one screen (adds "Confidence" and "Length against 90 seconds", both values from self-ratings or `duration_ms`), Catmull-Rom smooth curves, x axis covering recorded days only, bars at most 14 wide, the latest value in the tile header, and on Free only day 1 is plotted with the notice "Free measures your first take. Pro measures every take." Code has no confidence chart; it has the comparison columns, which the design removes. Code's copy "How far you've come." and eyebrow "PROGRESS" differ.
- 19 Takes - Current: none as a screen. Nearest is `/library` (all takes, grouped by day, newest first, with inline players and feedback). Design has: all takes of one journey, grouped under week headings ("Week 2: Tell a story"), a 4:5 frame with a "Day 8" chip, length, title and "Take 2, Nov 28", two columns, and a "TakesEmpty" state ("No takes yet." with "Record Day 1"). Code has no per-journey list and no week grouping.
- 20 DayDetail - Current: `/day/[n]` with takes. Code has: "Take N" headings (numbered from the newest, computed in `day-view.tsx`), the player, one line with `formatDateTime` (date and time together), duration, "Download", "Delete", "Clean up" (Pro), and a feedback panel that opens collapsed with chips (pace, filler count, coverage). The script is always visible (not in a fold). Design has: the take with player and separate facts ("Take 2", "01:31", "Nov 28, 8:14 PM"), three chips ("152 wpm", "3 fillers", "96% on script"), an inset coach note, actions "See feedback", "Download", "Delete", a "Take 1" row, a closed "Script for this day" fold, and "Record another take". Code has no coach note on the take.
- 21 Me - Current: `/account` (`Account`). Code has: name (`persona.display_name`) and email header, membership tile (Free or Pro with until date, storage meter), reminders section, "Interface language" with "Tiếng Việt" and "English" buttons, "Speaking profile" with profession, audience, goals summary and full edit form (11 fields), "Plan" section (language, start date, completed x/30, "New plan" link), "Sign out". Design has: avatar "MA", groups "Speaker profile" (Work, Audience, Goal, "Edit"), "Reminder" ("Email at 8:00 PM"), "Membership" ("Pro until Dec 29, 2026", "Manage", storage "312 MB of 50 GB"), "Plan" ("30 days, 90-second takes, English", "Started Nov 21, day 9 of 30", "New plan" opening OnbSetup), "Sign out". No interface-language control. Code shows "completed/total", not "day N of 30". Code's profile lists "Profession", not "Work"; and no take length or days appear.
- 22 Pro - Current: `/billing` (`Billing`, for a signed-in user) and `/pricing` (`Pricing`, public). Code has: period buttons "1 month"/"12 months" with "Save N%" chips and both prices (VND and USD) on each, buttons "Pay by card · $19" and "Create VietQR · 500,000₫", a membership card, and `PricingFaq` (6 folds). Design has: period switch "Monthly" and "Yearly" (Yearly on) with "Save 57%", price "$99" with "a year", a seven-row Free against Pro comparison, one action "Go Pro" with no price in the button, notice "Renews every year. Cancel any time.", and two folds. Code's Pricing button repeats the price ("Pay by card · $99"). Code has no comparison table.
- 23 ProVietnam - Current: none. `/pricing` and `/billing` show the VietQR action to every visitor whenever SePay is configured (`sepayEnabled`). No `request.cf.country` or IP check exists anywhere in `app/` or `lib/`.
- 24 VietQR - Current: `/billing?pay=sepay&plan=` (`Billing`, order card). Code has: a QR image from `img.vietqr.io`, the amount, "Transfer reference" with the code and "Copy", "Payment status is checked every 5 seconds.", status "Pro has been activated.", and "Prepaid time stacks on top of your current plan.". Design has: heading "Scan to pay.", a white tile with the code, "2,499,000₫" with "Pro for 12 months", a "Transfer note" tile with "Copy", "Waiting for payment" with a blue dot, and three numbered steps. Design's sample note "S30 8F2K9Q" has six characters after the prefix. Code generates ten (`createReference` in `api/billing/sepay/order/route.ts`) and the webhook regex requires ten (`lib/sepay/transfer-content.ts`).
- Landing (desktop and phone) - Current: `/` (`Landing`, `HeroPreview`, `LandingFaq`). Code has: eyebrow "The 30-day on-camera challenge", headline "90 seconds a day. In 30 days, you'll speak on camera with confidence.", two CTAs ("Start free" and a second link "See how it works" to `#how-it-works`), three trust items ("Free, no card needed", "5 minutes a day", "Video or audio only"), a hero mock with a sample name "Alex", three steps, four stages, four features, a pricing teaser (Free $0; Pro $19 a month, and in English "Or $99/year"), FAQ of six (the miss-a-day answer says "only your streak restarts"), final section, footer. Design has: "Get confident on camera.", one action "Start Day 1 free", facts "Free, no card", "5 minutes a day", "Record yourself", sections "Pick your goal." (four reasons, a sample script each), "How it works." (Read your script, Record yourself, Get one fix), "One skill a week.", "Know what to fix.", "Day 1 vs Day 30." (mock with three before and after numbers), "Private by default.", "Start free." (Free against Pro), "Questions", "Start today.". Code has no goal section, no Day 1 vs Day 30 section, and the "See how it works" link is a second path (rule 5). Mobile: same component, responsive CSS only.
- Pricing - Current: `/pricing`. Code has: header "Start free. Upgrade when you want AI coaching every day.", period switch "Monthly"/"Yearly" with "Save 57%", Free card ("forever", 5 features including "Email reminders and streaks"), Pro card with price and "≈ $8.25/month · or 2,499,000₫" (EN shows VND as the second price to everyone), buttons "Pay by card · $99" and "VietQR transfer · 2,499,000₫" (second action, visible to all), an "AI Pro Video" notice when the media stack is off, `PricingFaq`. Design has: headline "Start free.", switch with "Save 57%" chip, Free and Pro tiles with the single action "Go Pro", comparison headed "Pro helps you be Pro", questions. Design's PricingVietnam adds VietQR only for Vietnam IPs.
- DeskToday - Current: `/dashboard` at desktop width (CSS `dash-grid` two columns). Design: journey tiles side by side at their own height, "New journey" below. Code: one plan only.
- DeskStudio - Current: `/record` at desktop width (`camera-stage` and `recorder-controls` grid). Design: same content as Studio with teleprompter settings listed ("Scroll with", "Voice", "Time", "Text size", "Mirror text", "Pause text").
- DeskFeedback - Current: `/day/[n]?feedback=` at desktop width. Design: same content as Feedback in two columns.
- DeskJourney - Current: none. Nearest: `/dashboard` (weeks), `/progress` (charts), `/library` (takes). Design has one page with pills to switch journeys, "Plan", "Progress" (all six charts) and "Takes" sections.
- Emails - Current: the sign-in mail is plain text plus a minimal HTML line in `app/api/auth/request/route.ts` (subject "Your Speak 30 Days sign-in code", body "Your sign-in code is {code}. It expires in 10 minutes."). The daily reminder is in `lib/reminder-email.ts` (table layout with an `<h1>` "Speak 30 Days", a CTA button, footer "Change the reminder time on your account page.", and "Turn off practice reminders"). Design: subject "481 902 is your 30speaks.app sign-in code" with body "Your sign-in code", "Valid for 10 minutes.", "Didn't ask for it? Ignore this email."; reminder subject "2 takes are waiting today", with one black tile per waiting journey and "Open today". Code has no journey list and a streak variant.
- System and Flow boards - Current: none (design-only).
- Empty and state artboards (MainEmpty, JourneysEmpty, TakesEmpty, DeskTodayEmpty, DeskJourneyEmpty): Current: none as screens. A user with no plan is redirected to `/onboarding` by `/dashboard` and `/progress`, and `/library` shows "No recordings yet" (`library.tsx`).

Current pages with no design artboard: `/library` (partly covered by Takes), `/unsubscribe`, `/billing` for signed-in members (partly covered by Pro and VietQR), the 404 page, the locked day view (`LockedDay` in `day-view.tsx`).

---

## 4. Features in the code with no screen in the design

- Library (`/library`, `app/components/library.tsx`). Lists ready takes grouped by day (newest day first), with a "Day 1 vs your latest take" compare card (two inline players), a storage meter (`formatBytes`), and a "Previous plans (N takes)" fold for archived plans. Used by the site tab bar (`site-nav.tsx`), by `progress.tsx` (empty state link "Open Library"), and by the recorder error for quota ("Delete older takes in the Library"). If the UI went away: nothing lists takes across plans, archived takes become unreachable, storage is only visible on Account, and the Day 1 vs latest compare card disappears. The `/api/recordings` GET and the media route still work.
- Recording clean-up (`app/components/recording-player.tsx` dialog, `/api/recordings/[id]/clean`, `media/src/*`, `media/container/server.mjs`, `lib/media-config.ts`). Options: "Denoise and enhance audio", "Cut long silences", "Cut filler words (uh, um…)". Shows "Original" or "Cleaned" toggle and "Cut N parts · Xs shorter". Pro only (402 leads to a confirm dialog "Clean-up is a Pro feature" and a link to `/pricing`). Enabled only when `MEDIA_WORKFLOW` is bound (`ENABLE_MEDIA=1`, or by default in development). If its UI went away: the workflow, container, `recording_versions` rows and cleaned R2 objects stay, and users lose a Pro benefit listed on the pricing page when media is available (`pricing.tsx`). Deleting a take still removes the cleaned copy (route DELETE).
- Analysis audio sidecar (`PUT /api/recordings/[id]/analysis-audio`, uploaded from `recorder.tsx` after a video upload). Gives Whisper an audio-only file for video takes. Feedback reads `analysis_r2_key || r2_key` (`api/recordings/[id]/feedback/route.ts`). If it went away: video takes would be analysed from the video file, which fails above 20 MB (`feedback_source_too_large`). No UI shows it.
- Persona normalize (`POST /api/persona/normalize`, `lib/claude.ts` `normalizePersona`). Turns guided answers or pasted text into the 12-field persona (`personaSchema`). Used by `onboarding.tsx` "Build my profile". If its UI went away: onboarding cannot build a profile, and plans cannot be generated (plan POST requires a stored persona).
- Persona editor (`/account` "Edit", `persona-fields.tsx`, `PUT /api/persona`). Lets the user change any of 11 fields; `raw_text` is kept as the source. If its UI went away: profile changes are impossible after onboarding.
- Recording versions (`recording_versions`, kind 'cleaned' only). Covered in clean-up above.
- Unsubscribe page (`/unsubscribe`) and `POST /api/reminders/unsubscribe`. The page is linked from the reminder email footer ("Turn off practice reminders"). The one-click `List-Unsubscribe` header calls the API directly. If the page went away: the email link is broken; the header still works for one-click clients.
- Billing page (`/billing`, `app/components/billing.tsx`). Membership state, the Polar customer portal (`/api/billing/polar/portal`), the Polar checkout return polling (`provider=polar`), VietQR order creation and polling (`/api/billing/sepay/order`, `/api/billing/orders/[id]`). If its UI went away: card customers cannot reach the Polar portal to cancel from the app, and VietQR payments cannot be started or confirmed in the UI (webhooks still credit Pro).
- Locale switch (`app/components/site-nav.tsx` EN/VI button, `account.tsx` "Interface language", `app-providers.tsx`, `POST /api/preferences` with `ui_locale`). See section 7.
- Prefetch of the next script (`use-prefetch-script.ts`, `?prefetch=1`). Writes tomorrow's script after today's take, and day 1 after onboarding. If it went away: the day page waits 20 to 40 s (the copy in `day-view.tsx`) for the first script.
- Script rewrite (`?regenerate=1`, "Rewrite" button in `day-view.tsx`, confirm dialog "Rewrite the script?"). Blocked once takes exist.
- Feedback regeneration (Pro, "Regenerate" button in `feedback-panel.tsx`, `?regenerate=1`). Replaces a ready analysis; keeps the old one if the coach fails ("regenerate_error").
- Take delete (`recording-player.tsx`, `DELETE /api/recordings/[id]`) with the dialog "The take and its AI feedback are deleted permanently to free storage. The practice day stays completed." The design's DayDetail "Delete" covers this.
- Teleprompter settings and voice following (`recorder.tsx` `<details>`, `use-voice-follow.ts`, `lib/script-align.ts`, `voice-waveform.tsx`). Settings are saved in localStorage `s30_teleprompter` (speed, fontSize, mirrorText, scrollMode). If voice following went away: the teleprompter would scroll by time or volume only.
- Under-10-second confirm and 5-minute cap (`recorder.tsx`, `MAX_RECORDING_SECONDS = 300`, `TARGET_SECONDS = 90`). No design artboard shows either.
- Locked day page (`LockedDay` in `day-view.tsx`): "Day N is locked" with the unlock wording by case. Design has no locked-day artboard (the Journey view shows "Opens at midnight").
- 404 page (`app/components/not-found-view.tsx`). No design.
- Archived plans and `plans.status='archived'`. Created by a new plan (`app/api/plan/route.ts`) and by onboarding's confirm "Your current plan will be archived; older takes stay in the Library." The design has no archived concept.
- Feedback interruption handling (`INTERRUPT_AFTER_MS = 3 min`, `feedback_interrupted`) and the retry for a free account on its one analysed take (`lib/billing/ai-access.ts`). No design state.
- Progress API `GET /api/progress` and `GET /api/plan`, `GET /api/recordings`, `GET /api/persona`: no in-app callers.
- Reminder runner (`lib/run-reminders.ts`, cron worker). No design screen; the daily reminder email is designed.
- Sign-out (`/api/auth/logout`): design has the row "Sign out" on Me.
- Time zone select (onboarding `timezone`). The design says detected, not asked.

---

## 5. Business rules as coded

### 5a. Entitlements (`lib/entitlements.ts`, `lib/billing/plans.ts`, `lib/billing/ai-access.ts`, `lib/server.ts`)

- Pro is active when `max(polar_pro_until, sepay_pro_until) > now` (`isPro`). `proSource` returns `polar`, `sepay`, `polar+sepay`, or null.
- Storage quota: Free `FREE_QUOTA_BYTES = 1_073_741_824` (1 GiB); Pro `PRO_QUOTA_BYTES = 53_687_091_200` (50 GiB). `userFromToken` (`lib/server.ts`) rewrites `storage_quota_bytes` on each request to match Pro status.
- Max recording upload: `MAX_RECORDING_BYTES = 100 * 1024 * 1024` (`lib/schemas.ts`). Analysis audio sidecar: 10 MiB (`analysis-audio/route.ts`). Whisper source limit: 20 MB (`MAX_ORIGINAL_BYTES` in `feedback/route.ts`).
- AI feedback (Free): `FREE_AI_RECORDINGS = 1`, lifetime, bound to one recording in `coaching_usage` (`reserveCoaching`). A free account may retry that recording until coaching succeeds; it cannot regenerate, and cannot analyse another recording (402 `pro_required`). Pro: every recording and regeneration.
- AI calls per user per day: 40 (`reserveAiCall`, `calls < 40`). Clean-up jobs per user per day: 20 (`media_usage`).
- Clean-up: Pro only (`isPro` check, 402 `pro_required`).
- Storage check on upload: `storage_used_bytes + size <= storage_quota_bytes` (`isWithinStorageQuota`, `upload` route).

### 5b. Prices and periods

- Plans (`lib/billing/plans.ts`): `monthly: { usd: 19, vnd: 500_000, months: 1 }`, `yearly: { usd: 99, vnd: 2_499_000, months: 12 }`.
- Displayed savings: `yearlySavingsPercent("usd")` = 57, `yearlySavingsPercent("vnd")` = 58 (rounded from 1 - yearly / (monthly x 12)).
- USD formatting: `formatUsd` (`$19`, `$99`, `$8.25` for monthly-equivalent yearly). VND formatting: `formatVnd` (`500,000₫`, `2,499,000₫`; vi uses `vi-VN` grouping).
- Polar card: monthly `$19`, yearly `$99`, recurring. Polar product IDs come from `POLAR_PRODUCT_MONTHLY_ID` and `POLAR_PRODUCT_YEARLY_ID`. Polar webhook extends by period end plus 24 h when active.
- SePay VietQR: prepaid, `addMonths` stacking from the latest of now, SePay end, Polar end (`lib/billing/periods.ts`). Underpaid transfers (amount < `amount_vnd`) are ignored. Pending order reused for 24 h if amount still matches. Reference prefix `S30`.
- Button copy: pricing.tsx "Pay by card · $99" and "VietQR transfer · 2,499,000₫"; billing.tsx "Pay by card · $19" and "Create VietQR · 500,000₫". Pricing note: "Card: renews automatically, cancel any time. VietQR: prepaid, never auto-renews, periods stack."
- Pro checkout blocked when a Polar subscription is still in force (409 on both checkout routes).
- No country or IP gating anywhere.

### 5c. Day availability and unlock (`lib/progress.ts`, `lib/server.ts`)

- `getDayAvailability(day, startDate, completions, today)`: `completed` when the day has `completed_local_date`; `locked` if today < start date or day outside 1..30; day 1 is `available` from the start date; day N is `available` only when day N-1 has a `completed_local_date` and today is after that date; otherwise `locked`.
- A day is completed when its first ready take is uploaded (`upload/route.ts` sets `completed_local_date` in the user's timezone). Later takes do not change it. A missed day blocks later days until it is recorded (days are sequential, the next day unlocks the day after).
- Plan `start_date` = local date at plan creation in the chosen timezone (`plan/route.ts`).
- Timezone default `Asia/Ho_Chi_Minh` (`users.timezone`); the plan POST can change it.
- Unlock time shown as local midnight (`msUntilLocalMidnight`, `lib/format.ts`).
- Uploads to a locked day return 403 `day_locked` (`recordings/route.ts`).

### 5d. Streak (`lib/progress.ts` `getCurrentStreak`)

- Consecutive completed days ending today or yesterday (local date). Used in: `loadDashboard` (`streak`, shown as "day streak" with a flame icon in `dashboard.tsx`), `lib/reminders.ts` (`kind: streak_risk` when streak > 0), `lib/reminder-email.ts` (streak subject and copy), landing FAQ ("only your streak restarts"), pricing Free list ("Email reminders and streaks"), and the reminder tests (`lib/reminders.test.ts`).

### 5e. Reminders (`lib/reminders.ts`, `lib/run-reminders.ts`, `lib/reminder-email.ts`, `reminders/wrangler.jsonc`)

- Cron every 15 minutes (`*/15 * * * *`). Users are eligible when `reminder_enabled = 1`, they have an active plan, and at least one day is not completed.
- Window: local hour from `reminder_hour` through `min(reminder_hour + 2, 23)` (default `reminder_hour` 19, so 19:00 to 21:00 local). Default from migration 0005. The design's "8:00 PM" is the same idea.
- Not sent if already sent today (`reminder_last_sent_date`), if today's day is completed, or if no day is available.
- Batch limit: `REMINDERS_PER_RUN` default 20 per run.
- Send claim: `reminder_last_sent_date` set first; on send failure the previous date is restored.
- Token: `reminder_token` (64 hex chars, random) used in the unsubscribe URL `{APP_URL}/unsubscribe?token=` and the one-click API URL.
- Copy (en; `ui_locale` other than `en` gets vi copy): daily subject `Day {n}: {title} — your 90 seconds today`; streak subject `Keep your {streak}-day streak alive` followed by a fire emoji; message `Day {n}: {title} is ready. Spend 90 seconds today to keep your plan moving.`; streak message `Day {n}: {title}. You have a {streak}-day streak. Practice today to keep it going.`; CTA `Start practicing` to `/day/{n}`; footer `Change the reminder time on your account page.`; unsubscribe `Turn off practice reminders`.
- Sign-in code mail (`app/api/auth/request/route.ts`): subject `Your Speak 30 Days sign-in code`, text `Your sign-in code is {code}. It expires in 10 minutes.`. Sender: `EMAIL_FROM` (default `Speak 30 Days <noreply@speak.dantech.app>` in `cloudflare.config.ts`, fallback `hello@example.com` in the route).

### 5f. Sign-in (`app/api/auth/*`)

- 6-digit code, SHA-256 stored, valid 10 minutes, 5 attempts, 30 s between requests per email. Session 30 days, cookie `s30_session`. Dev only: `[dev-otp]` log line.

### 5g. Plan generation (`app/api/plan/route.ts`, `lib/prompts.ts`, `lib/schemas.ts`, `lib/progress.ts`)

- Exactly 30 days (`planOutlineSchema` `.length(30)`, `day_number` 1 to 30 in order, `requestPlanSchema` day max 30).
- Week themes: `weekTheme(d)`: d 1 to 7 `self`, 8 to 14 `story`, 15 to 21 `opinion`, 22 to 30 `persuade`. Labels in `lib/format.ts` `WEEK_THEMES`: "Introduce yourself" (week 1), "Storytelling" (week 2), "Your point of view" (week 3), "Persuade & reflect" (week 4). Hint texts in the same file. Note the design's week names differ ("Tell a story", "Take a stand", "Persuade and look back").
- Title: max 8 words; goal: one sentence. Topics and stories must not repeat across days (prompt rule "No two days may share the same topic or the same story"). Day 30 is "a reflective 'where I was on day 1 vs today' talk" (prompt).
- Language: request body `language`, else persona `detected_language`, else `"vi"`. Output language is passed to Claude as `Output language: {language}`.
- Claude model: `ANTHROPIC_MODEL` default `claude-opus-5-5` (`cloudflare.config.ts`), `effort: "high"`, `max_tokens: 32000`, two attempts (`runStructured` in `lib/claude.ts`).

### 5h. Script generation (`app/api/plan/days/[n]/script/route.ts`, `lib/speaking-rate.ts`, `lib/prompts.ts`)

- Target 90 seconds (`SCRIPT_SECONDS = 90`, constant; `scriptTarget` accepts seconds but no caller passes another value).
- Length bands for 90 s (`NINETY_SECOND_LENGTHS`): en 200 to 230 words; vi 235 to 270 syllables; es 170 to 200; fr 180 to 210; de 150 to 175; pt 170 to 195; id 145 to 165; ms 145 to 165; it 160 to 180; ru 165 to 190; tr 145 to 170; pl 150 to 170; nl 180 to 205; sv 175 to 200; ar 125 to 145; hi 200 to 230; ja 350 to 400 characters; zh 240 to 275; ko 320 to 370; th 490 to 565. Other word languages 170 to 200 words; other character languages 320 to 370.
- Per-minute pace targets: `Math.round(min / 1.5)` to `Math.round(max / 1.5)`. For English 133 to 153 wpm.
- Length check: accepted when units are within `floor(min x 0.88)` to `ceil(max x 1.12)` (`LENGTH_TOLERANCE = 0.12`). Otherwise a rewrite is requested with the real deviation.
- Units: words (`WORD_PATTERN`), Vietnamese counted as syllables, character languages count letters and digits only.
- Claim lock: stale after 60 s, heartbeat 15 s, wait up to 150 s with 2 s steps.
- Prompt rules (`DAY_SCRIPT_SYSTEM`): first person, no headings, bullets, emojis, stage directions or hashtags; hook, body, closing line; use only persona facts.
- Rewrite blocked when takes exist (409 `has_recordings`).
- Script is read verbatim; there is no bullet-point mode.

### 5i. Speech metrics and feedback (`lib/speech-metrics.ts`, `lib/pace.ts`, `lib/fillers.ts`, `lib/progress-summary.ts`, `lib/prompts.ts`)

- Fillers: universal list `um, umm, uh, uhh, uhm, hm, hmm, mm, ah, ahh, aa, er, erm, eh`. For Vietnamese plans also `ờ, ừ, ừm, ừmm, ơ, ê, ể, à, ạ, a`. A filler is not counted when its word is aligned to the script (LCS alignment). `normalizeFiller` collapses repeated letters to two.
- Long pause: gap between words >= 1500 ms (`long_pauses`); `longest_pause_ms` stored. Transcript annotation marks pauses >= 1000 ms as `[pause X.Xs]`.
- Pace: `rate = round(units x 60000 / speaking_ms)` where `speaking_ms` runs from first to last word; `target_rate = round(script_units / 1.5)`. Units: wpm (or cpm for character languages).
- On pace: within 10% of target (`PACE_TOLERANCE = 0.1`). Fast or slow otherwise; the UI shows the percent.
- Pace gauge range in UI: target x 0.6 to target x 1.4 (`feedback-panel.tsx`).
- Coverage: `round(LCS matched / script units, 2)`, shown as a percent.
- Fillers per minute in UI: `filler_count / (speaking_ms or duration)`, rounded to 0.1 (`progress-summary.ts` uses `speaking_ms`, at least 1000 ms).
- UI colour thresholds: fillers per minute `<= 2` good, `<= 5` ok, else watch (`feedback-panel.tsx`); long pauses `<= 2` good, `<= 5` ok; coverage `>= 90` good, `>= 75` ok.
- Progress comparison thresholds (`compareMetrics`): pace error change 0.05, filler rate change 0.3, coverage change 0.03; long pauses use 0.
- Feedback output (`feedbackSchema`): `summary`, `strengths` 2 to 3, `improvements` exactly 3 (`title`, `detail`, `drill`), `next_focus`. Language: `Vietnamese` when `ui_locale` is vi, else `English`.
- Minimum words for a valid take: 5 (`no_speech`).

### 5j. Recording limits (`recorder.tsx`)

- Target 90 s; progress track full at 90 s; hard stop at 300 s (5 minutes); warning shown when 30 s or less remain.
- Countdown 3 s. Under 10 s prompts a retake confirm.
- Video bitrate 1.5 Mbit/s; audio 64 kbit/s. Preferred MIME types: `video/mp4;codecs=avc1,mp4a`, `video/mp4`, `video/webm;codecs=vp9,opus`, `video/webm;codecs=vp8,opus`, `video/webm`; audio `audio/mp4`, `audio/webm;codecs=opus`, `audio/webm`.
- Chunks every 1000 ms.

### 5k. Pro stacking and grace

- Polar grace: one day after the period end, only for `active` or `trialing` status.
- SePay stacking: new period starts from the latest of now, current SePay end, Polar end (`sepayProUntil`).

---

## 6. Styling

- Global entry: `app/globals.css` imports `tailwindcss`, then `app/styles/base.css`, `practice.css`, `marketing.css`, `account.css` in that order.
- Tailwind: `@tailwindcss/postcss` in `postcss.config.mjs` and `tailwindcss` in devDependencies, but no component uses Tailwind utility class names (checked across `app/components`). Effectively the app is hand-written CSS; Tailwind contributes its reset and theme variables only; no utility class names are used in the components.
- `app/styles/base.css` (221 lines): design tokens in `:root` (colours `--bg #f5f7f2`, `--surface #ffffff`, `--brand #176e43`, `--flame #d4621f`, `--danger #b0362f`, etc.; radii `--radius-sm 10px`, `--radius 14px`, `--radius-lg 20px`, `--radius-xl 28px`; shadows; `--topbar-h 64px`, `--tabbar-h 62px`), dark theme in `@media (prefers-color-scheme: dark)` (`--bg #0e1712`, `--surface #141f19`, `--brand #25804c`). No manual theme toggle; `color-scheme` follows the OS. Primitives: `.button` (+ `-primary`, `-secondary`, `-quiet`, `-danger`, `-sm`, `-lg`, `-block`), `.card` (1px border `var(--line)`), `.badge`, `.segmented`, `.switch`, `.meter`, `.progress-track`, `.eyebrow` (uppercase 12px), `.section-title`, `.muted`, `.faint`, `.chip`, the `<dialog>` used by `confirm-dialog.tsx`. App shell: `.topbar`, `.nav-links`, `.tabbar` (bottom bar, hidden on record, onboarding and login paths in `site-nav.tsx`), state pages.
- `app/styles/practice.css` (320 lines): dashboard (`.dash-grid`, `.today-card`, `.week`, `.day-cell`), day page (`.day-layout`, `.practice-card`, `.script-card`), takes and feedback (`.take`, `.feedback`, `.metric-grid`, `.pace-track`, `.coach`, `.transcript`, `.upsell-card`), library (`.library-day`, `.compare-grid`), recorder (`.recorder-page`, `.camera-stage`, `.teleprompter`, `.recorder-controls`, always dark), progress (`.progress-chart`, `.progress-compare-grid`).
- `app/styles/marketing.css` (74 lines): landing (`.landing-hero`, `.hero-preview`, `.landing-steps`, `.journey`, `.landing-features`, `.landing-footer`).
- `app/styles/account.css` (170 lines): auth (`.auth-card`), onboarding (`.onboarding-card`, `.stepper`, `.generating`), account (`.account-section`), pricing (`.pricing-grid`, `.pricing-card`), billing (`.billing-*`, `.sepay-qr`, `.transfer-reference`), unsubscribe.
- Media queries: `base.css` at 480, 760, 360 px; `practice.css` at 920, 900, 760, 640 px; `marketing.css` at 900 and 560 px; `account.css` at 640, 560, 760, 480 px.
- Reduced motion: `base.css` line 98 sets animations and transitions to near zero under `prefers-reduced-motion: reduce`.
- Focus ring: `:focus-visible` outline `2.5px solid var(--focus)` (`base.css`).
- Fonts: no web font loaded. `--font` is the system stack (`ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, ...`). No `@font-face`, no `next/font`, no Google Fonts link. Design requires Be Vietnam Pro.
- Inline styles: 21 `style={{...}}` occurrences across `app/components`, mostly in `recorder.tsx` (layout, teleprompter, REC chip with `background: #b63131`, countdown font 100px).
- Shared UI primitives: `app/components/icons.tsx` (SVG icons, 30 exports), `confirm-dialog.tsx` (`ConfirmProvider`, `useConfirm`, `<dialog>`), `persona-fields.tsx`, `voice-waveform.tsx`, `recording-player.tsx` (`RecordingPlayer`, used by day page and library), `feedback-panel.tsx`, `app-providers.tsx` (`useT`, `useLocale`, `useSession`).
- Borders: `.card`, `.badge`, `.button` (transparent 1px), `.button-secondary`, `.card` in `base.css` use borders. Design forbids borders; this is a fact for porting.
- Viewport: `app/layout.tsx` `viewportFit: "cover"`, `themeColor` light and dark.

---

## 7. Locale (everything tied to `vi`)

UI locale (`s30_locale` cookie, `users.ui_locale`, `Accept-Language`):

- `lib/locale.ts` - `Locale = "vi" | "en"`, `LOCALE_COOKIE = "s30_locale"`, `isLocale`, `resolveLocale` (cookie, then user, then `Accept-Language` by quality, default `"vi"`). Test: `lib/locale.test.ts` (3 cases).
- `app/layout.tsx` - `requestLocale()`, `generateMetadata` strings (vi title "Speak 30 Days — Tự tin nói trước camera trong 30 ngày" and vi description), `<html lang>`, `openGraph.locale` `vi_VN`.
- `app/components/app-providers.tsx` - `locale` state, default `"vi"` in `useLocale()`, `setLocale` writes the cookie (Max-Age 31536000) and calls `POST /api/preferences` for signed-in users; `useT()` returns `t(vi, en)`.
- `app/components/site-nav.tsx` - "EN"/"VI" toggle button (`nav-lang`), tab labels.
- `app/components/account.tsx` - "Interface language" section with buttons "Tiếng Việt" and "English".
- `app/api/preferences/route.ts` - accepts `ui_locale` `vi` or `en`.
- `app/api/auth/verify/route.ts` - sets `users.ui_locale` at signup from cookie or `Accept-Language`, and updates the user when the cookie is valid.
- `migrations/0001_init.sql` - `users.ui_locale TEXT NOT NULL DEFAULT 'vi'`.
- `lib/server.ts` (`AppUser.ui_locale`), `lib/practice-data.ts` (`ViewerSummary.ui_locale`).
- `app/api/recordings/[id]/feedback/route.ts` - feedback language `user.ui_locale === "vi" ? "Vietnamese" : "English"`; `recording_feedback.ui_locale` written from the user.
- `lib/run-reminders.ts` - `locale: user.ui_locale === "en" ? "en" : "vi"`; `lib/reminder-email.ts` - full vi and en copy.
- `lib/prompts.ts` - `UiLocale` type; `PERSONA_EXPORT_PROMPT` (vi and en prompts for the ChatGPT/Claude paste); `DISFLUENT_TRANSCRIBE_HINT` is keyed by the plan language (`vi`, `en`), not the UI.
- `lib/persona.ts` - `PERSONA_FIELDS` (vi and en labels), `GUIDED_QUESTIONS` (vi and en question and hint text), `composeGuidedAnswers(answers, locale)`.
- `lib/format.ts` - `WEEK_THEMES` (vi and en names and hints), `languageName`, `rateUnitLabel` (vi units "tiếng/phút", "ký tự/phút", "từ/phút"), `formatCountdown` (vi "giờ"/"phút"), `formatDateTime` (`vi-VN`), `formatBytes` (`vi-VN` number format).
- `lib/billing/plans.ts` - `formatVnd(amount, locale)` uses `vi-VN` grouping when vi.
- `app/unsubscribe/page.tsx` - vi strings (for example "Đã tắt email nhắc tập").
- Every component under `app/components/` contains `t("vi", "en")` pairs. Counts of matching lines (`t(` calls or vi/en pairs): onboarding 67, progress 66, landing 58, recorder 56, billing 55, feedback-panel 53, day-view 50, dashboard 47, recording-player 45, pricing 44, account 43, login-form 32, site-nav 16, library 17, not-found-view, confirm-dialog. `recorder.tsx` also has inline `vi ?` ternaries.
- `app/components/landing.tsx` and `pricing.tsx` embed Vietnamese FAQ text and bilingual price formats.
- `app/components/pricing.tsx` - `PricingFaq` (six items with vi and en Q and A), and `primaryPrice` / `secondaryPrice` depend on locale (vi shows VND first, en shows USD first).
- `app/components/progress.tsx`, `library.tsx`, `day-view.tsx`, `feedback-panel.tsx` - bilingual strings and `rateUnitLabel(…, locale)`.
- `app/components/dashboard.tsx` - greeting name order: `plan.language` starting with `vi` takes the last name token; other languages take the first.
- Tests: `lib/locale.test.ts` ("defaults to Vietnamese without any signal").

Plan and script language (separate from UI, relevant for "vi" support):

- `app/components/onboarding.tsx` `LANGUAGES` list starts with `["vi", "Tiếng Việt", "Vietnamese"]`; onboarding's default language is the persona's `detected_language`, else the UI locale (`onboarding.tsx` `useState(initialPersona?.detected_language || locale)`).
- `app/api/plan/route.ts` default language `"vi"`. `scripts/seed-dev.sql` uses language `vi`.
- `lib/fillers.ts` - `VIETNAMESE_FILLERS`, `fillersFor("vi")`.
- `lib/speaking-rate.ts` - Vietnamese length band 235 to 270 syllables; `baseLanguage === "vi"` uses "syllables" wording.
- `lib/speech-metrics.ts`, `lib/script-align.ts`, `media/src/edit-plan.ts` (FILLERS import) - Vietnamese-aware fillers and alignment.
- `lib/prompts.ts` - `DISFLUENT_TRANSCRIBE_HINT.vi` used as Whisper `initial_prompt`; `app/api/recordings/[id]/feedback/route.ts` sends `language` and the hint for `vi` and `en` only.
- `app/components/use-voice-follow.ts` - `DEFAULT_RECOGNITION_LOCALES.vi = "vi-VN"`.
- `app/components/day-view.tsx` - "tiếng" versus "từ" in the script stats line for Vietnamese plans.
- `lib/format.ts` - `rateUnitLabel` uses "syllables/min" for vi plans.

---

## 8. Tests and scripts

Commands (`package.json`):
- `npm test` = `vitest run`. Also `npx vitest run` (README).
- `npm run build` = `vite build`. `npm run dev` = `APP_ENV=development vite dev`. `npm start` = `vite preview`. `npm run deploy` = `vinext-cloudflare deploy`.
- Typecheck: no package script. README "Tests and build" lists `npx tsc --noEmit` and `npx cf workers types`. `tsconfig.json` has `strict: true`, `noEmit`, `incremental`, and `types: ["vinext/types", "node"]`.
- Lint: no script, no ESLint or Biome config present in the repo root.
- `vitest.config.ts` includes only `lib/**/*.test.ts`, `media/src/**/*.test.ts`, `media/container/**/*.test.ts`. No component, route or browser test. `environment: "node"`.

Test files (27) and what they cover:
- `lib/billing/ai-access.test.ts` (7 cases) - `feedbackAccess` and `aiLockedFor`: Pro, first recording, retry, regenerate rules.
- `lib/billing/config.test.ts` (2) - Polar checkout and SePay configuration presence.
- `lib/billing/periods.test.ts` (3) - `addMonths` clamp and UTC; `sepayProUntil` stacking.
- `lib/billing/plans.test.ts` (3) - price constants, savings percent in both currencies, `isBillingPlan`.
- `lib/claude.test.ts` (1) - feedback wire schema has no unsupported array length constraints.
- `lib/entitlements.test.ts` (2) - later of Polar or SePay; one-day grace for active or trialing.
- `lib/locale.test.ts` (3) - `resolveLocale` priority, Accept-Language quality, vi default.
- `lib/media-workflow.test.ts` (6) - `shouldMarkWorkflowLost` rules.
- `lib/orders/vietqr.test.ts` (1) - QR URL includes amount.
- `lib/pace.test.ts` (3) - 10% band, out-of-band reporting, zero target.
- `lib/polar/client.test.ts` (2) - checkout and customer session request shape.
- `lib/polar/event-time.test.ts` (4) - timestamp fallbacks.
- `lib/polar/webhook-signature.test.ts` (5) - signature verification, rotation, tolerance.
- `lib/progress-summary.test.ts` (8) - `buildPoints` dedupe and fillers per minute; `compareMetrics` thresholds.
- `lib/progress.test.ts` (9) - calendar and unlock rules, streak, schema validation (`recordingCreateSchema`, `planOutlineSchema`, persona), storage quota, MIME types, script-length guidance (file name is misleading; it covers more than progress).
- `lib/reminder-email.test.ts` (2) - HTML escaping, unsubscribe URL in text and HTML.
- `lib/reminders.test.ts` (13) - send window, double-send guard, completed or finished plan, streak variants, DST and timezone cases.
- `lib/script-align.test.ts` (11) - transcript-to-script cursor advance, Vietnamese fillers, Japanese characters, window limits.
- `lib/script-claim.test.ts` (5) - `decideScriptRequest` (generate, return existing, prefetch rules, rewrite with takes).
- `lib/sepay/client.test.ts` (1) - webhook auth header.
- `lib/sepay/transfer-content.test.ts` (2) - S30 reference extraction.
- `lib/sepay/webhook-race.test.ts` (1) - replay acknowledgement.
- `lib/speaking-rate.test.ts` (6) - word and syllable counting, pace band, rewrite messages.
- `lib/speech-metrics.test.ts` (14) - Whisper timestamp conversion, pace, Japanese, Hindi, contractions, filler rules, pauses, coverage, annotations, improvements count.
- `media/src/edit-plan.test.ts` (10) - cut plan: fillers, silences, padding, segment cap of 400.
- `media/src/workflow-finalize.test.ts` (2) - finalized output detection.
- `media/container/server.test.ts` (one `describe` with `it.skipIf(!ffmpegAvailable).each(...)` plus one `it`) - spawns `media/container/server.mjs` and checks upload format handling; needs ffmpeg.

Static count of `it(` cases in lib tests: 126. Not covered by any test: all `app/` pages and routes, `app/components/*`, `lib/server.ts`, `lib/practice-data.ts`, `lib/run-reminders.ts`, `lib/schemas.ts` (indirectly), `lib/media-stream.ts`, `lib/persona.ts`, `lib/format.ts`, `lib/fillers.ts` (indirect), `reminders/src/index.ts`, `media/src/index.ts`.

Seed: `scripts/seed-dev.sql` (dev only, run with `cf d1 migrations apply ... --pattern scripts/seed-dev.sql`, per README).

---

## 9. Risks for a port

- Server and client boundary. Every interactive screen is a `"use client"` component under `app/components/`, fed by server-page props (`DashboardData`, `DayData`, `ProgressData`, etc.). Client components import only pure modules (`lib/format.ts`, `lib/persona.ts`, `lib/billing/plans.ts`, `lib/speaking-rate.ts`, `lib/speech-metrics.ts`, `lib/script-align.ts`, `lib/progress.ts`, `lib/pace.ts`, `lib/fillers.ts`, `lib/billing/ai-access.ts`). Importing `lib/server.ts`, `lib/practice-data.ts`, `lib/claude.ts` or `lib/media-stream.ts` into a client file would break the build, because `lib/server.ts` imports `cloudflare:workers` and `next/headers`.
- Single active plan is assumed in at least nine loaders and routes: `getActivePlan` (`lib/practice-data.ts`, called from `day/[n]/page.tsx`, `account/page.tsx`, `onboarding/page.tsx`, `loadDashboard`, `loadDay`, `loadProgress`), `activePlan` (`lib/server.ts`, used by `POST /api/recordings`), the `status = 'active'` SQL in `api/plan/days/[n]/script`, `api/auth/verify`, `lib/run-reminders.ts`, and the unique index `plans_one_active_per_user`. Routes take no plan id: `POST /api/recordings` (body has `day_number` only), `POST /api/plan/days/[n]/script`, `/day/[n]`, `/record?day=`. A multi-journey port needs a plan id on each of these.
- Reminder runner with several active plans: `lib/run-reminders.ts` joins `users` to `plans` and claims `reminder_last_sent_date` per user. A user with two active plans would appear twice and only the first claim would send. The design's "one reminder listing waiting journeys" needs a per-user aggregation.
- Hard-coded 30 days in code paths and data: `plan_days` `CHECK (day_number BETWEEN 1 AND 30)`; `planOutlineSchema` `.length(30)`; `requestPlanSchema` day max 30; `lib/progress.ts` `getDayAvailability` `dayNumber > 30`; `lib/practice-data.ts` `loadDay` range check; `app/day/[n]/page.tsx`, `app/record/page.tsx`, `app/api/plan/days/[n]/script/route.ts` range checks; `lib/prompts.ts` `PLAN_OUTLINE_SYSTEM` "exactly 30 days"; `lib/progress.ts` `weekTheme` fixed to 7-day weeks and four themes; `lib/format.ts` `WEEK_THEMES` four weeks; `progress.tsx` `(day - 1) / 29` and `points.length}/30`, tick list `[1, 10, 20, 30]`, `day_number === 30` badge; `dashboard.tsx` `|| 30` fallbacks; `account/page.tsx` `total ?? 30`; `api/plan` creates 30 rows.
- No columns for days (30, 60, 90), take length (60, 120 s) or focus text. The 90-second target is a constant (`SCRIPT_SECONDS` in `lib/speaking-rate.ts`, used by `lib/speech-metrics.ts` `target_rate`, prompts "fits the whole script into 90 seconds" and "in exactly 90 seconds"). `scriptTarget(language, seconds)` already accepts seconds, so length can scale, but the feedback prompt and `computeMetrics` do not.
- Streak removal touches `lib/progress.ts` (`getCurrentStreak`), `lib/reminders.ts` (`ReminderDecision.kind 'streak_risk'`, `streak` field), `lib/reminder-email.ts` (`ReminderEmailKind`, streak copy), `lib/run-reminders.ts` (passes `streak`), `dashboard.tsx` (stat tile), `landing.tsx` and `pricing.tsx` copy, and tests in `lib/reminders.test.ts` and `lib/progress.test.ts`.
- Missing data for the design: self-rating (confidence, fluency, eye contact) has no table; pause positions are not stored (only `long_pauses` count and `longest_pause_ms` in `metrics_json`; fillers have `start_ms`, so the timeline can show fillers only, as the design notes); journey name, goal, days, take length, focus and per-journey rename have no columns; "Coach note" (`next_focus`) is stored in `recording_feedback.feedback_json` but not displayed on the day page; `duration_ms` for "Length against 90 seconds" exists (set from the client's `elapsedMsRef`, not from the file).
- Deleting a journey: `plan_days`, `recordings`, `recording_versions`, `recording_feedback` cascade in D1 when a `plans` row is deleted, but R2 objects do not. Storage (`users.storage_used_bytes`) is not refunded by a plan cascade. Use the per-recording delete path (which handles R2 keys, analysis sidecar, cleaned copy, storage). `coaching_usage` rows have no FK, so they survive; by design the free analysis is not refunded (`docs/business-model.md`).
- Day unlock is sequential. A missed day blocks later days until it is recorded (`getDayAvailability`). This matches the design's "a day that was not recorded simply waits", but the copy differs on the locked screen.
- Client state and polling: several components poll (`feedback-panel.tsx` every 4 s while `processing`; `billing.tsx` every 5 s for orders and every 5 s for Polar return up to 24 polls; `recording-player.tsx` every 4 s while cleaning; `use-voice-follow.ts` checks following every 500 ms). Preserve these when moving to new screens.
- Recorder platform limits: `beforeunload` guard, `MediaRecorder` MIME detection, Web Speech API (Chrome and Edge only; disabled on Safari and iOS in `use-voice-follow.ts`), `getUserMedia` constraints (1280x720 ideal, `facingMode: "user"`). Teleprompter scroll runs in `requestAnimationFrame`.
- Large base64 payload to Whisper: `feedback/route.ts` sends the audio as base64 inside JSON (`Buffer.from(buffer).toString("base64")`, up to 20 MB), and `media/src/index.ts` sends base64 mp3 chunks. Memory and request size are the constraints.
- Media stack optional: `cloudflare.config.ts` and `vite.config.ts` add the container and auxiliary worker only when `mediaEnabled` (`ENABLE_MEDIA=1`, or development by default). The Dockerfile downloads an RNNoise model at build time with a SHA-256 check (`media/container/Dockerfile`). A port that drops the stack must also drop the `MEDIA_WORKFLOW` binding handling (`api/recordings/[id]/clean`, `lib/media-workflow.ts`, `practice-data.ts` reconciliation).
- vinext specifics visible in code (verify on the port target): `next` is not in `package.json` dependencies, yet `next.config.ts` imports the `NextConfig` type from `next` and app code imports `next/headers`, `next/navigation`, `next/link`; `cookies()` and `headers()` in `app/layout.tsx` make every page dynamic; `params` and `searchParams` are Promises (`app/day/[n]/page.tsx`, `app/billing/page.tsx`, route handlers); `redirect()` is thrown from helpers (`requireCurrentUser`, `lib/server.ts`) and caught by the framework; `React.cache` is used for `getCurrentUser`; `export const metadata` in `app/billing/page.tsx`; `generateMetadata` in `app/layout.tsx`; `cloudflare:workers` `env` is read at call time (`appEnv()`); `wrangler`-style config is in `cloudflare.config.ts` (`compatibilityDate` `2026-11-24`, `nodejs_compat`, assets `runWorkerFirst`), and `reminders/wrangler.jsonc` is a separate worker.
- Dynamic rendering: all pages that read the user set `export const dynamic = "force-dynamic"`. `app/page.tsx` and `app/pricing/page.tsx` read env only. Plan for this when moving to static marketing pages.
- Config drift: `EMAIL_FROM` default `Speak 30 Days <noreply@speak.dantech.app>` is repeated in `cloudflare.config.ts`, `reminders/wrangler.jsonc`, `lib/run-reminders.ts`. The fallback in `app/api/auth/request/route.ts` is `hello@example.com`. `APP_URL` in `reminders/wrangler.jsonc` points to the workers.dev host, and `docs/business-model.md` and README use the same host for webhooks.
- SePay reference format: generated references are `S30` plus 10 characters (`app/api/billing/sepay/order/route.ts`); the design's sample "S30 8F2K9Q" has 6 characters. `extractSepayReference` requires exactly 10 (`lib/sepay/transfer-content.ts`). Any port of the VietQR artboard must keep 10.
- Country gating: `request.cf.country` is not read anywhere. VietQR is offered to every visitor when SePay env vars are set (`pricing.tsx`, `billing.tsx`).
- Dead UI branch: `feedback-panel.tsx` checks `data.error === "coaching_limit"`, which no server route returns.
- Unused columns and endpoints (above): `users.tier`, `plan_days.completed_at`, `recording_feedback.ui_locale`, GET `/api/progress`, `/api/plan`, `/api/recordings`, `/api/persona`.
- Brand strings: "Speak 30 Days" appears in `app/layout.tsx` metadata, `site-nav.tsx`, `landing.tsx` footer and copyright, `lib/reminder-email.ts` heading, sign-in mail subject and text, `billing.tsx` alt text, `billing/page.tsx` metadata title, `app/unsubscribe`. The design renames the wordmark to "30speaks.app".
- Styling against the design rules: `.card` and `.badge` and `.button` in `base.css` use borders; `:focus-visible` uses an outline (design keeps it for keyboard focus); eyebrows (`.eyebrow`) are used on nearly every page (design forbids them); system font stack instead of Be Vietnam Pro.
- Locale removal touches shared components: `app-providers.tsx` (`useLocale`, `useT`) is imported by almost every component, so removing `vi` changes every `t(...)` call site. Vietnamese plan and script support (fillers, syllable counts, Whisper hints, plan default language `vi`) is a separate code path from UI locale; the design keeps "Script language" set to English, so these paths still exist after UI removal.
- Test coverage gap: no test covers `app/api/**` routes, pages, or components. Changes to auth, billing webhooks, upload finalisation or the script claim lock rely on manual testing except where `lib/` helpers are tested.
- Design decisions with no code yet: the dialog of choices offers "Rename" (no screen drawn, no rename API), and the design deletes a journey's takes with it (no journey concept exists; deletion is per recording).

Status: DONE
Summary: Full inventory of routes, schema, design mapping, feature gaps, business rules, styling, locale, tests and risks for the current web app, with file paths and exact values.
