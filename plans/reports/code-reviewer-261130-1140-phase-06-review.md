# Phase 6 port review: correctness, security, regressions

Range `b177252..HEAD` on `claude/friendly-einstein-y2swef`: 45 commits, 92 files, +7,230/−1,474. Read-only review; looks were not checked. The orchestrator's own changes that landed just before `b177252` (Pro chip for Free `25acdf4`, time zone `1b7dcf2`, old files `31bec0f`, style sync and scoping `0d7d745`, `09e6141`) were read as context, and their CSS is covered in section 5 of "Checked and sound".

## Verdict

- **Critical:** none.
- **Important:** one. Profile edits made on Me are silently reverted by the next first-journey setup.
- **Minor:** seven, listed by severity. The most serious minor one is a narrow race in the new upload retry that can delete a saved take's file.
- **Sound:** authorization on the new and changed routes, and the server-only boundary.

Checks on HEAD:
- `npx tsc --noEmit` passes.
- `npx vitest run` passes (51 files, 420 tests).
- `npm run build` was not run, because it writes into the worktree.
- There is no lint script.

## Important

### 1. Profile edits on Me are reverted by the next first-journey setup
- **Where:**
  - `lib/persona-update.ts:18-27`: PATCH changes `profile_json` only; `raw_text` and `current_work` keep the old answers.
  - `app/components/onboarding-steps.ts:39-47`: `loadProfile` takes About's answers from `raw_text` first.
  - `app/components/onboarding-check.tsx:141-150`: when the composed text differs from `raw_text`, it normalizes again and `PUT`s a whole new profile.
  - `app/api/auth/verify/route.ts:35-38` with `lib/onboarding-flow.ts:266`: an account without an *active* journey signs in to `/onboarding/goal`, the first flow.
- **What goes wrong:** `raw_text` stays the source of truth for setup, so it overwrites what PATCH wrote.
- **Scenario:**
  1. Dan renames himself "Daniel" and changes Work on Me (PATCH succeeds).
  2. His journeys finish. He signs in later, on a new device or after the 30-day session ends, and lands on the first flow.
  3. About is pre-filled with "Dan" and the old work, and the device check says "Hello, I'm Dan".
  4. He picks different goals for the new journey, so `composeProfileText(goals, about)` differs from `raw_text`.
  5. `/api/persona/normalize` and `PUT /api/persona` replace the profile from the old answers. Me shows "Dan" and the old Work, Audience and Goal again, and nothing says so.
- **Second effect, with no setup at all:**
  - Editing Work changes `profession` but leaves `current_work`.
  - The whole persona JSON goes into every script and outline prompt (`lib/day-script.ts:95`, `lib/claude.ts:87,116`).
  - New scripts therefore keep describing the old job.
- **Smallest fix:**
  - In the same `UPDATE`, have PATCH also rewrite the matching answer blocks of `raw_text` (Name, Work, Audience), with `parseProfileText` and the question headings of `composeProfileText`.
  - Set `$.current_work` to the new Work, or remove it.
  - About then shows the edited values, and an unchanged About no longer re-normalizes.
  - Add a test: PATCH, then `loadProfile` returns the edited answers.

## Minor

### 2. The journey request key survives changed setup choices, so the person gets the earlier journey
- **Where:**
  - `app/components/onboarding-check.tsx:129`: an existing `request_id` is always reused.
  - `app/components/onboarding-check.tsx:162`: `clear()` runs before the `mounted` check, so a request that ends after the person left still wipes the draft.
  - `app/components/onboarding-setup.tsx:56-58`: "Create" keeps the key.
  - `lib/journey-create.ts:78-81`: the server returns the journey already written for the key and ignores the body.
- **Scenario (Pro, a later journey):**
  1. The person presses "Create my 30-day journey", then Back while the AI writes. The SPA navigation does not abort the fetch.
  2. On Setup they switch to 60 days and press Create again. The device check posts `{days: 60, request_id: R}`.
  3. The first request commits the 30-day journey, and the second gets it back. Ready shows "30 days"; the 60-day choice is dropped.
  4. Until the first request commits, each repeat also pays for another AI outline, since nothing claims the key.
- **Smallest fix:**
  - Store a fingerprint of `journeyRequestBody(...)` with the key, and mint a new key when the fingerprint differs.
  - Clear the draft only when it still carries the key that was sent.
  - If the owner prefers, the server can instead answer 409 when a key arrives with different options.

### 3. Upload retry: a lost race deletes the saved take's file
- **Where:**
  - `app/components/recorder.tsx:439-467`: the opened slot is reused, and `already_uploaded` counts as saved.
  - `app/api/recordings/[id]/upload/route.ts`:
    - `:19` checks that the slot is pending;
    - `:23` writes the same `r2_key` on every attempt;
    - `:71-78` deletes `recording.r2_key` when the attempt's `UPDATE … WHERE status='pending'` changed no row;
    - `:61-69` deletes it too when finalizing fails.
- **Scenario:**
  1. PUT1's whole body arrives, but the phone switches network before the answer. The browser fails the XHR, while the edge has not yet seen the disconnect.
  2. The person taps "Save this take". PUT2 passes the pending check before PUT1's batch commits.
  3. Both write the same key. PUT1 marks the take `ready`.
  4. PUT2's batch changes 0 rows, so PUT2 deletes the object.
  5. The take is `ready` with no file: playback fails and the analysis reads `transcribe_failed`. The client navigates as if it were saved.
- **Likelihood:** the window is sub-second, so this is rare. Workers cancel a request's work when its client disconnects, which narrows it further. Before this range a retry opened a new slot and key, so it could not happen.
- **Smallest fix (server):** in the `!readyChanges` branch, skip the R2 delete when the row is now `ready`. The key is the row's own, and the bytes are the same take. Still release this attempt's reservation.

### 4. "Try again" spends the daily AI budget on analyses that cannot succeed
- **Where:**
  - `app/components/session-feedback-pending.tsx:90,168` and `session-feedback-progress.ts:86,144`: each press is a fresh POST.
  - `app/api/recordings/[id]/feedback/route.ts:141`: `reserveAiCall` runs before the deterministic failures at `:159-160` (`feedback_source_too_large`) and `:189` (`no_speech`).
  - `lib/server.ts:51-58`: the budget is 40 calls a day, shared with `lib/day-script.ts:85` and `lib/journey-create.ts:98`.
- **Scenario:** a silent take, or a video over 20 MB whose sound-only sidecar failed to upload.
  - Every press spends a call: Whisper runs again for `no_speech`, and nothing runs at all for the size case.
  - A frustrated person pressing it repeatedly can exhaust the day and get `ai_rate_limited` on the next day's script.
- **Smallest fix (no UI change):**
  - When the stored failure is `no_speech` or `feedback_source_too_large`, return it without reserving.
  - Move the size pre-check above `reserveAiCall`.

### 5. Journey dialogs still navigate after the person has left
- **Where:** `app/components/journey-dialogs.tsx:53-73,75-78,96-101`. This holds the new rename path and the shared delete.
- **Scenario:**
  - On a journey's page the person deletes it on a slow connection, then taps Today. When the DELETE answers, `router.replace("/journeys")` pulls them off Today.
  - A rename answered with 401 after leaving pushes `/login?next=<old path>`.
- **Smallest fix:** check a `mounted` ref before every `router.*` call, as `onboarding-check.tsx` and `vietqr-payment.tsx` do.

### 6. Share card: a second tap on Share downloads the PNG; Save image has no guard
- **Where:** `app/components/journeys-share-sheet.tsx:133-153` (share) and `:124-131` (save).
- **Scenario:**
  - A double tap on Share: the first `navigator.share()` opens the system sheet.
  - The second call rejects with `InvalidStateError`, because a share is already in progress. That is not an `AbortError`, so the code falls back to `download(file)`. The person gets a download or preview behind the share sheet.
  - Two clicks on "Save image" save two files.
- **Smallest fix:** add a `busy` ref around `save()` and `share()`, and treat `InvalidStateError` like `AbortError`.

### 7. DeskFreeResult never announces a failed self-rating save
- **Where:** `app/components/session-free-result.tsx:91`: the `SessionAlert` goes to `PhoneFreeResult` only; `DeskFreeResult` (`:125`) has none.
- **Scenario:**
  - From 900px the phone root is `display: none`, so its `role="alert"` is not exposed.
  - A save that fails, for example offline, is silent for screen-reader users on large screens.
  - Before this range, large screens showed the phone column, alert included.
- **Smallest fix:** render the same alert in `DeskFreeResult`, as the Feedback screens do.

### 8. New response bodies are left unread (phase 4 finding 9 is back)
- **Where:**
  - `app/components/reminder-time-dialog.tsx:39-45`;
  - `app/components/me-profile-dialog.tsx:49-55`;
  - `app/components/unsubscribe-screen.tsx:22-23`;
  - `app/components/journey-dialogs.tsx:57-67`: the new PATCH path; the DELETE path was never fixed.
  - Also still unread from before the range: `use-reminder-setting.ts:20-25`.
- **Smallest fix:** `await response.body?.cancel()` (or `.text()`) before returning or throwing, as `session-free-result.tsx` and `journeys-day-takes.tsx` now do.

## Tests: new rules with no test

- **Upload retry decisions.** Reuse the slot, treat `already_uploaded` as saved, drop the slot on 404, and drop it on Retake. All of this lives in `recorder.tsx`. A pure `afterUpload(status, error)` helper would make it testable. Also missing: a D1 test of two PUTs to one slot (finding 3).
- **Routes.** No route-level test covers:
  - `PATCH /api/persona`: 401, 400, 404 and another user's row;
  - the `retry_after` value;
  - the clean GET's `available` for Pro, Free and no media service.
  - `lib/testing/sqlite-d1.ts` can drive them.
- **Profile edit round trip.** PATCH, then `loadProfile` (finding 1).
- **Prep routing for locked days:**
  - `midnight` and not day 1 gives PrepLocked;
  - otherwise the plan;
  - Record on a locked day goes to its Prep.
- **Only the first flow sends the time zone.** The rule is inline at `onboarding-check.tsx:153`; `journeyRequestBody` is tested but not the choice.
- **Key fingerprint.** The `request_id` fingerprint, once added (finding 2).
- **Share fallback.** Share answered `AbortError` or `InvalidStateError`, then the download fallback.

## Not reported again

These are open owner questions or decided behaviour:
- 60- and 90-day share cards overflow the 1350px card (group 5, question 1).
- A Free take whose free analysis went elsewhere loops: "Try again", then 402, then FeedbackFailed (group 3, question 3).
- The undrawn error states (empty name, refused profile field, failed reminder or unsubscribe) show nothing, by decision.

## Checked and sound

1. **Authorization.**
   - `PATCH /api/persona`:
     - it checks the session and validates a strict, trimmed, non-empty schema;
     - it updates `WHERE user_id = ?`, and JSON paths are constants with bound values;
     - it answers 404 without a profile;
     - CSRF is covered by `SameSite=Lax` and a non-simple method.
   - `retry_after` is 1 to 30 s and discloses nothing the 429 did not already.
   - The clean GET's `available` exposes only the caller's own entitlement and a deployment flag; ownership is checked in `findVersion`.
   - Rename (`PATCH /api/journeys/[id]`, unchanged) updates only the owner's row and takes 1 to 80 characters after trimming.
   - `media?version=cleaned` is owner-scoped.
2. **Server-only boundary.**
   - A static walk of value imports from every `"use client"` file (`$S/review/client-graph.mjs`, re-run on HEAD) reaches none of:
     - `lib/server.ts`, `practice-data.ts`, `claude.ts`, `media-stream.ts`, `journeys.ts`;
     - nor `journeys-data.ts`, `onboarding-steps.ts`, `persona-update.ts`.
   - No client-reachable module reads the environment.
   - Me receives `portal: boolean`, not the Polar id.
   - The share card is server-rendered and passed in as children.
3. **Data flows.**
   - **Rename:** trimmed; the same name closes the dialog; 404 leaves; 401 goes to sign-in; one request at a time; Ready refreshes.
   - **Reminder:** one switch state and one hour for Done and DeskDone through `ReminderSettings`. The preferences route updates only the columns it is given. One switch save runs at a time, and the time dialog's Save is guarded.
   - **Self-rating on large screens:** one set of answers for both markups, saves chained, ids prefixed.
   - **Journey write:**
     - the server is idempotent per key (unique index, `NOT EXISTS`, re-read);
     - Try again reuses the key;
     - only the first flow sends the time zone.
   - **Upload retry:** it never makes a second take, the XHR body is read, and "Saving N%" never shows 100 early.
   - **Clean-up:**
     - one provider serves both markups, with one GET per take;
     - it polls only while a copy is being made and clears the poll on unmount;
     - Start closes the dialog before the POST;
     - a refusal goes back to the button and re-reads the state.
   - **Feedback:** one POST at a time, no automatic retry, a 4 s poll only while writing, `mounted` checks, and the redraw waits for playback.
   - **Unsubscribe:** the token is read from `searchParams` on a dynamic page and sent only to the API, one request at a time.
4. **Client behaviour.**
   - **Timers and media:**
     - every interval, timeout and animation frame is cleared;
     - the recorder and the device check stop their tracks and close their AudioContexts;
     - a late stream from the blocked "Try again" is stopped.
   - **Teleprompter:**
     - functional state updates;
     - the scroll loop reads refs set by an effect declared before it;
     - the speed's units match tokenization (characters for zh, ja, ko and th).
   - **Dialogs:**
     - every new dialog uses the shared `Dialog`: focus moves in, Tab stays inside, Escape closes, and focus returns;
     - the clean-up dialog renders in both markups safely, because the hidden one ignores keys and takes no focus;
     - the union type enforces exactly one name.
   - **Hydration:**
     - strings on both-markup screens are deterministic (`formatHour`, `formatCountdown`, dates formatted on the server);
     - `byWidth`, `PhoneOrDesk` and the recorder use `useSyncExternalStore` with a null server snapshot.
   - **Ids:**
     - pages that keep both markups prefix the large-screen ids (`dme-`, `dnf-`, `dun-`, `ddd-`, `dfr-`, `dcp-`, `dj-`, `dp-`, `dpl-`, `dfp-`);
     - Login and Ready repeat ids only until hydration drops one markup.
5. **CSS.**
   - The scoped pairs (`.s30.phone` and `.s30:not(.phone)`) never apply to the same root.
   - A programmatic comparison of all 69 screen files found no selector defined twice with different values across files.
   - The adapt rules win:
     - `.dj-plan.is-long` at (0,5,0) beats `.a-cols.dj-plan` at (0,4,0);
     - `.dp-pair > .card:only-child` and `.dd-acts .btn-quiet` tie on specificity and win by import order.
   - The kit-level selectors in the Me files (`.appbar a.chip`, `.confirm-tile .input`, `.confirm-tile .scale`) apply to every screen of their size, by design; Done's time dialog relies on them.
   - **Two notes for later:**
     - Scoped rules carry one more class than kit and adapt rules, so a future adapt rule for a class in a scoped file must be scoped too.
     - Nested `.s30` roots match `.s30:not(.phone)` even inside a phone root. These are the share card and the global confirm's root. No class they use is in a scoped file today.

## Unresolved questions

1. **Pro chip after an upgrade in the same tab** (the pre-range change `25acdf4`).
   - `ProChip` reads `isPro` from the root layout's session.
   - After VietQR or Polar confirms, `router.replace("/me")` runs. If vinext keeps the root layout across client navigations, as Next.js does, Me shows "Pro until …" with no chip until a reload.
   - This needs a runtime check on vinext.
2. **Finding 2:** which trade-off does the owner want?
   - a new key when the choices change, which risks two journeys while the first is still being written;
   - a 409 for a key with different options;
   - or today's behaviour.
3. **Finding 1:** should Work replace `current_work`, or should the dialog leave the AI-written description alone?

Source for the cancellation behaviour: [Cloudflare changelog, request cancellation](https://developers.cloudflare.com/changelog/2025-05-22-handle-request-cancellation).

`$S` is the session scratchpad (`/tmp/claude-0/-home-user-speak-30-days/dad4eec4-a19b-543f-aa47-764bf60f53f3/scratchpad`).
