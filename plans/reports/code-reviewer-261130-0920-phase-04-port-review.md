# Phase 4 port review: correctness, security, regressions

Range `8dca817..HEAD` on `claude/friendly-einstein-y2swef`: 47 commits, 130 files, +9,392/−2,964. This was a read-only review and did not check looks.

## Verdict

There is no critical defect. Four important defects should be fixed before landing:
1. an open redirect after sign-in;
2. analyses that can never be retried, which on Free loses the one free analysis;
3. a duplicate journey when the device check is reloaded or revisited;
4. a take analysed against a script that was rewritten while it was recorded.

Authorization, the server-only boundary, uploads, polling and the old routes hold up.

Checks on HEAD:
- `npx tsc --noEmit` passes.
- `npx vitest run` passes (43 files, 336 tests).
- I did not re-run `npm run build`, because it writes output into the worktree.
- There is no lint script.

## Important

### 1. Open redirect after sign-in (security)
- **Where:** `lib/onboarding-flow.ts:240-248` (`safeNextPath`), called at `app/components/login-form.tsx:91-92`.
- **What goes wrong:** the function rejects `//` on the raw value, then normalises it with `new URL` and returns the pathname. Dot segments collapse into a protocol-relative path:
  - `/.//evil.example`, `/..//evil.example`, `/%2e//evil.example` and `/pro/..//evil.example` all come back as `//evil.example`;
  - `window.location.assign("//evil.example")` then opens `https://evil.example/`.
  - I reproduced this with a verbatim copy of the function in Node 22 (`$S/review/safe-next.mjs`).
- **Scenario:**
  - An attacker sends `https://30speaks.app/login?next=/.//evil.example/login`.
  - A returning user with a running journey (`has_plan` true) types the real emailed code.
  - They land on the attacker's page right after a genuine sign-in. That page can ask for anything ("code expired", "confirm your card").
  - Accounts without a running journey are safe, because `PAYMENT_PATH` is tested on the normalised value.
- **History:** the logic predates the range (the old `login-form.tsx` had the same function). This range moved it into the shared module with new tests, which cover only `//x` and `/\x` (`lib/onboarding-flow.test.ts:166-172`).
- **Smallest fix:** check the normalised result, e.g. `const path = …; return url.origin === origin && !path.startsWith("//") ? path : null;`. Add the dot-segment cases to the test.

### 2. A failed or interrupted analysis can never be retried; on Free this loses the one free analysis
- **Where:**
  - `app/components/session-feedback.tsx:51` asks for an analysis only when the status is `none`, and `:66` polls only while it is `processing`.
  - `app/api/recordings/[id]/feedback/route.ts:12, 62-68`: a `processing` row older than 3 minutes becomes `failed: feedback_interrupted`.
  - Same file, `:144-148, 199`: the coaching reservation stays bound to the take, except after transcription failures, which release it.
  - `lib/journeys.ts:580-603`: that take keeps `mode: "feedback"`, and every other take of a Free account turns to `self_rating`.
- **What goes wrong:** the analysis runs inside the POST. Workers cancel a request's work when the client disconnects ([Cloudflare changelog](https://developers.cloudflare.com/changelog/2025-05-22-handle-request-cancellation)). The old panel had a Retry button for `failed` (`feedback-panel.tsx` at 8dca817, lines 264-265). The port leaves the failed state undrawn and never asks again. Its only output is an sr-only "Please retry".
- **Scenario (Free):**
  - After saving Day 1, the person locks the phone during the 30-60 s wait. The request dies.
  - After 3 minutes the row reads `failed`, and the free analysis stays bound to that take.
  - That take's Feedback stays empty forever, and every later take shows the self-rating. The free analysis is spent with no result.
  - Pro takes reach the same dead end on any transient failure (`transcribe_failed`, `ai_rate_limited`, `feedback_interrupted`).
- **Smallest fix (no new UI):** in the first effect, also POST once per visit when `status === "failed"` and the stored error is retryable (`feedback_interrupted`, `transcribe_failed`, `ai_unavailable`, `ai_rate_limited`, `feedback_request_failed`). This needs the owner's nod, since the failed board is pending. Otherwise mark it as blocking in phase 6.

### 3. Reloading or going Back while "The AI is writing your journey" creates a second journey
- **Where:**
  - `app/components/onboarding-check.tsx:83, 131-144`: the only guard is a per-mount ref.
  - `:115` sends the POST, and `:123` clears the draft only after success.
  - Server: `lib/journey-create.ts:58-130` and `app/api/journeys/route.ts:11-19` have no idempotency key.
- **What goes wrong:** the draft stays in session storage for the whole AI call, which can take a minute with no progress shown. Every new mount of the device check with that draft posts again.
- **Scenario (Pro):** the person reloads at 40 s, or presses Back to Setup and taps "Create my 30-day journey" again. They get two journeys and pay for two AI outlines. A changed About text is also normalised again.
- **Scenario (Free):** both requests pass the pre-check, because neither has inserted yet. The atomic insert accepts one and answers 402 to the other. If the visible tab loses, `pathAfterFailure` sends the new user to `/pro` right after their first journey was created.
- **Smallest fix:** an idempotency key.
  - When Setup's "Create" is pressed, store `request_id: crypto.randomUUID()` in the draft and send it with the POST.
  - Keep it on `plans` with a unique index on `(user_id, request_id)` (the plan allows reshaping tables).
  - Return the existing journey when the same key arrives again.
  - A client-only flag cannot tell a slow request from a lost one.

### 4. "Record" stays live during a script rewrite, so the take is analysed against a script the speaker never saw
- **Where:**
  - `app/components/session-prep.tsx:105-114` (Rewrite) and `:168` (the Record link has no guard).
  - `lib/day-script.ts:103-109`: a rewrite lands as long as no recording row exists.
  - `app/api/recordings/[id]/feedback/route.ts:100`: the analysis reads the day's current `d.script`.
- **Scenario:**
  - On Prep, the person taps Rewrite and confirms. The old script stays on screen with no busy state, and they tap Record.
  - The record page renders the old script and recording starts. The rewrite then lands, because no recording row exists until Save.
  - After Save, script coverage and the coach compare the take with the new script. The result is a wrong "% on script", a wrong chart point and wrong coaching, and on Pro a wasted AI call.
- **Regression:** the old day view disabled its record link while `scriptBusy` (`day-view.tsx` at 8dca817, lines 141-145).
- **Smallest fix:** make Record inert without new visuals while `busy` or without a script: `aria-disabled={busy || !script}` and `onClick={(e) => { if (busy || !script) e.preventDefault(); }}`, as the old view did.

## Minor

5. **A recorder that stops by itself is measured as 0 s.** `app/components/recorder.tsx:291-309` against `:351-361`, `:344-348` and `:402`.
   - Only `stopRecording()` measures the take and clears the 200 ms timer.
   - When all recorded tracks end (an external camera unplugged, permission revoked, the OS giving the device to another app), `finishTake` runs with `elapsedMsRef` at 0. Then:
     - "Recording under 10 seconds" is asked about a 3-minute take, and Retake discards it;
     - `duration_ms=0` is sent and stored as NULL (`upload/route.ts:39`);
     - the interval keeps re-rendering Review 5 times a second.
   - This is a regression: the old recorder measured in `onstop`.
   - Fix: make the first line of `finishTake` `if (phaseRef.current === "recording") stopRecording();`.
6. **Done's reminder switch can leave the server on the opposite setting.** `app/components/today-actions.tsx:98-118`.
   - Every tap sends its own POST, with no ordering.
   - A quick off-on double tap sends `false` then `true`. If they apply out of order, the server keeps `false` while the switch shows on, and reminders stop silently.
   - Me's switch already sends one save at a time (`me-actions.tsx:14`).
   - Fix: reuse that guard, or share one switch component.
7. **Async work still navigates after the person has left.**
   - `recorder.tsx:428-429`: Review's "Today" link stays enabled while saving, with no progress shown. A person who taps it is pulled to the take page when the upload finishes.
   - `vietqr-payment.tsx:32-59`: the order request has no cleanup, so a late 401, 403 or 409 still redirects from whatever page the person has moved to.
   - Fix: check an unmounted ref before `router.push` or `replace`, as `onboarding-check.tsx` does with `mounted`.
8. **Confirmations outlive their screen.** `app/components/confirm-dialog.tsx:30-57`.
   - The provider sits in the root layout and never settles on a route change.
   - After stopping a 5 s take and pressing Back, "Recording under 10 seconds" stays over Prep.
   - A "Delete this take?" left open across a Back still deletes on confirm, then refreshes the new page.
   - Fix: `settle(false)` when `usePathname()` changes.
9. **Response bodies are left unread** (the coordinator's own rule).
   - Never read: `journey-dialogs.tsx:46`, `journeys-day-takes.tsx:64`, `today-actions.tsx:107`, `me-actions.tsx:22`, `onboarding-check.tsx:120`, `pro-billing.ts:138-139`, `vietqr-payment.tsx:42-49`.
   - Two polling loops throw on a non-OK answer without reading it: `vietqr-payment.tsx:68` (every 5 s, unbounded) and `pro-plans.tsx:50`.
   - Fix: `await response.body?.cancel()` before returning or throwing.
10. **The pricing page diverges from the Pro screen.** `app/components/pricing.tsx:36, 56`, `pricing-plans.tsx:63-95`.
    - It checks `view.vietqr`, not `vietQrShown(view)`. A card subscriber in Vietnam sees "Pay by VietQR", which bounces from `/pro/vietqr` to `/pro`.
    - It re-implements the checkout call without the https guard of `pro-billing.ts:90-97` (`window.location.assign(reply.url)` at `:76`).
    - Fix: use `vietQrShown` and `startPolarCheckout`.
11. **Dead code the leftovers commit missed.**
    - `app/components/day-view.tsx`, `recording-player.tsx`, `feedback-panel.tsx`, `use-prefetch-script.ts` and the old `app/components/icons.tsx` (with `TrophyIcon`) import only each other.
    - Two of them still call `/api/plan/days/...`, and one formats dates in the browser with `suppressHydrationWarning`.
    - Fix: delete all five.
12. **Redundant queries per request.** They are bounded, not N+1 on user input.
    - Each journey route runs `findJourney` and `listTakes` three times, and `listDayRows` twice (`journeys-data.ts:26-35`).
    - `openSetupStep("new")` runs the whole `loadToday`, with one query per journey recorded today, to read one boolean (`onboarding-steps.ts:62`).
    - Fix: one shared loader, and a `COUNT(*)` for the Free slot.

## Test gaps
- `safeNextPath` has no test for dot-segment inputs (finding 1).
- Journey creation has no idempotency test (finding 3). `lib/journey-create.test.ts` already has the D1 harness.
- These page guards are new rules with no test:
  - `openSetupStep` and `openReadyStep`: Free without a slot goes to `/pro`, no profile goes to the goal step, a running journey goes to Today;
  - `/today?done=` with a finished journey goes to Complete;
  - `/day/<n>`, `/record` and `/progress` go to the current journey.
  - `lib/testing/sqlite-d1.ts` with a mocked `redirect` can cover them.
- The recorder's duration and short-take rule live in the component only (finding 5).

## Checked and sound
- **Authorization.**
  - Every new page calls `requireCurrentUser`.
  - Every loader looks journeys and takes up with the user's id. Someone else's journey, day, take or finished journey gives 404, and loader tests pin that (`lib/journeys.test.ts:106-115`).
  - `?done=` with someone else's id renders Main.
  - The routes the screens call check the session and ownership: journey DELETE and PATCH; recording DELETE, media, feedback and self-rating; `orders/[id]`; the SePay order.
  - `/pro` and `/pro/vietqr` pass only fixed or validated `next` paths, and `legacyBillingPath` never echoes query values.
- **Server-only boundary.** A static walk of value imports from all 35 "use client" files (`$S/review/client-graph.mjs`) reaches none of these: `lib/server.ts`, `practice-data.ts`, `claude.ts`, `media-stream.ts`, `journeys.ts`, `journeys-data.ts` or `onboarding-steps.ts`. The `lib/` modules the client can reach have no env access, and client props carry no secrets.
- **Uploads.** `POST /api/recordings` with `plan_id`, then the PUT upload, then the audio sidecar before navigation. Bodies are read or cancelled, and Save cannot fire twice.
- **Script claim and prefetch.** Prep and the recorder wait on the claim. Today, Feedback, FreeResult and the device check prefetch with `prefetch=1`, which the claim rules accept for an open day.
- **Voice following.** The hook is unchanged and cleans up.
- **Recorder limits.** The 10-second question and the 5-minute cap work, except for finding 5.
- **Camera and microphone stop.** Leaving the studio stops the tracks and closes the AudioContext, and a late `getUserMedia` stops its own stream. The device check does the same on a mode switch and on unmount, and each waveform closes its own context.
- **Feedback polling.** It runs every 4 s and stops on unmount or a status change; the response shape matches.
- **VietQR and Polar.** Poll timers are cleared, and the `active` flag is honoured. The order is created once per mount, and pending orders are reused per plan. Checkout and portal URLs are https-only on Pro and Me.
- **Deletes and rename.**
  - Deleting a journey or a take is owner-scoped and safe to retry. A 404 counts as done, and a second click is ignored.
  - Deleting the last take returns to the plan, and deleting from a journey's own screen goes to `/journeys`.
  - Rename has no UI, by design; PATCH is owner-scoped.
- **Self-rating.** Saves are chained, so the last answer wins. The schema is strict, and the upsert checks the owner.
- **Free journey limit.** It is checked before the AI call and again atomically at insert, and "New journey" on Free leads to `/pro`.
- **Old routes.** All of these redirect: `/dashboard`, `/day/<n>`, `/record`, `/progress`, `/library`, `/account`, `/billing` (including `pay=sepay` and `provider=polar`), `/onboarding` (including `?new=1`) and `/journeys/new`.
- **Hydration.**
  - Dates and hours are formatted on the server in the account's time zone (DayDetail, Takes, Me, Today, the Setup hours), and client islands get strings or deterministic numbers.
  - The recorder picks its layout with `useSyncExternalStore` and a null server snapshot.
  - Drafts and settings are read in effects.
- **Mails.** Journey names and day titles are HTML-escaped, and sign-in codes are zero-padded.

## Unresolved questions
1. Only Free's FreeResult collects self-ratings. Pro users can never rate a take, so these will read "–" on every real Pro journey (the seed hides it):
   - the Confidence chart;
   - Complete's "Confidence (self-rated)" row;
   - the ShareCard's confidence.

   Is that intended?
2. Both setup flows send the browser's time zone, and `createJourney` writes it to `users.timezone`. A second journey created while travelling therefore shifts every journey's day boundary and the reminder hour. Should only the first journey send it?
3. Finding 2: is one automatic retry acceptable until the failed-feedback board is approved?

`$S` is the session scratchpad (`/tmp/claude-0/-home-user-speak-30-days/dad4eec4-a19b-543f-aa47-764bf60f53f3/scratchpad`).
