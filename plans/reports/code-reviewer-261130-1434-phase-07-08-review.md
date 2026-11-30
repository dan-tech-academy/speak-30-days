# Code review: phases 7 and 8 of the port (c6e3876..41a5cd9)

Branch `claude/friendly-einstein-y2swef`, 39 commits.

**Scope**
- Code, tests and styles: 60 files, +1782/−409. This excludes `plans/`, the screen styles and the seed.
- The seed and the 21 screen-style files add 1122 lines.

**Checks**
- `npx tsc --noEmit` passes.
- `npx vitest run` passes: 61 files, 512 tests. The project has no lint script.
- I did not run a build or start a server. I sent one read-only GET to the dev server on port 5173 (see `?portal=failed` below).

## Findings

### Critical
None found.

### Important
None found.

### Minor

**1. FreeResult can link to itself for a former Pro member**

If a former Pro member's earliest analysed take failed, that take now opens FreeResult. Its "See the AI feedback from Day 1" link points back to the same take.

- **Where:**
  - `lib/journeys.ts:604` sets the mode.
  - `lib/journeys.ts:587-591` builds `freeTake` from the earliest `coaching_usage` row, whatever that analysis became.
  - `app/components/session-free-result.tsx:51-53` builds the link without comparing it to the take on screen.
- **Scenario:** Pro analyses are recorded in `coaching_usage` (`reserveCoaching`, `lib/server.ts:82-99`). I reproduced it on the seed:
  1. Make `dev-dan-after`'s Pro end.
  2. Mark its earliest analysed take, `dev-dan-after-explain-d01-t2`, as `failed`.
  3. Call `loadTake` on that take. It returns `mode: "self_rating"` and `free_feedback_take.id === "dev-dan-after-explain-d01-t2"`.

  The page offers "See the AI feedback from Day 1", which reloads the same FreeResult. Every other FreeResult of that account links to the same take, and that take has no AI feedback.

  Before phase 7 the take showed FeedbackFailed. The link to a failed take is older; the link to itself is new.
- **Repro:** `/tmp/claude-0/-home-user-speak-30-days/dad4eec4-a19b-543f-aa47-764bf60f53f3/scratchpad/review/vt/lapsed-pro.test.ts`. Run `npx vitest run --config /tmp/claude-0/-home-user-speak-30-days/dad4eec4-a19b-543f-aa47-764bf60f53f3/scratchpad/review/vt/vitest.scratch.config.mjs` from the repo. The repo stays untouched.
- **Smallest fix:** choose the free take among finished analyses. Add `JOIN recording_feedback f ON f.recording_id = r.id AND f.status = 'ready'` to the `freeTake` query. Also, or instead, set `freeFeedback` to null when `freeTake.id === view.take.id`.

**2. An ended session in Me's dialogs blames the connection, and no retry can succeed**

- **Where:**
  - `app/components/me-profile-dialog.tsx:65-70` and `app/components/reminder-time-dialog.tsx:51-55` treat any non-2xx answer, 401 included, as the failed line.
  - The journey dialogs send a 401 to sign-in (`app/components/journey-dialogs.tsx:115-117`). Pro and VietQR do the same through `signInAndReturn`.
- **Scenario:**
  1. Sign out in another tab, or let the session expire.
  2. Press Save in "Speaker profile" or "Remind me at".
  3. `PATCH /api/persona` or `POST /api/preferences` answers 401.
  4. The line says "Check your connection, then try again." Every retry gets the same 401, and nothing leads to sign-in.
- **Smallest fix:** on `response.status === 401`, call `signInAndReturn("/me")`. That loses the edit, which is the owner's choice (group 4's question 2). This is a product decision more than a code defect.

**3. Navigation can still happen after the person has left**

This pattern is older than phase 8, but it now sits on the new error path.

- **Manage on Me** (`app/components/me-actions.tsx:34-36`): `router.push(PRO_AFTER_PORTAL_FAILURE)` runs after `await openPolarPortal()`, with no mounted check.
  - Scenario: a card member taps Manage, then taps Today before the portal request fails. They are moved from Today to Pro, with ProError's line.
  - On success, `window.location.assign` in `pro-billing.ts` sends them to Polar after they left.
  - Before phase 8, this path pushed `/pro`.
- **VietQR** (`app/components/vietqr-payment.tsx:69-77`): `mounted` is checked, but then `await response.body?.cancel()` runs before `router.replace("/pro")` or `signInAndReturn`. An unmount during that await still navigates. The window is tiny and the code is older.
- **Smallest fix:**
  - In `MeManageLink`, add a `mounted` ref as in `journey-dialogs.tsx:59-65` and check it before `router.push`.
  - In VietQR, check `mounted.current` again after the `cancel()` await, or don't await it.

**4. StudioBlocked's text is defined twice**

- **Where:** `app/components/session-studio.tsx:333` (`BLOCKED_WORDS`) and `app/components/onboarding-devices.ts:5` both hold "Camera and mic are blocked." and "Allow them in your browser settings." The no-device text exists once, in `NO_DEVICE_WORDS`. A change to one board's text would miss the other.
- **Smallest fix:** export one `BLOCKED_WORDS` from `media-device-error.ts`, next to `NO_DEVICE_WORDS`, or move `problemWords` there. Use it on both screens.

## Checked and sound

**Retry, Try again and error paths**
- **Device check and studio** (`onboarding-check.tsx:202-231`, `recorder.tsx:218-247`):
  - An attempt that has been replaced never sets state, and its probe still stops its tracks.
  - The board stays up until the browser answers again.
  - Repeated "Try again" starts new requests. Every replaced stream that opens is stopped (`onboarding-check.tsx:211`, `recorder.tsx:232`).
- **Rename and delete:**
  - `send` removes the line when a request starts. A failure draws a new keyed line, which a screen reader announces again.
  - `ShownError.step` keeps a line inside the dialog that drew it.
  - The dialogs unmount on close, so no line survives a reopen.
- **Profile, reminder, Pro and VietQR:** each failure draws a new keyed line. VietQR's "Try again" sends one request at a time (`creating`).
- **Login:**
  - The rate-limit branch and the refusal branch each remove the other's line.
  - A refused resend goes back to the email step. That is correct: the route stores the new code before it sends the mail (`app/api/auth/request/route.ts:19-25`), so the old code is gone.

**Double submits**
- Guarded by refs or state: `sending` (journey dialogs, plus the early return in `rename()`), `saving` (profile, reminder), `checkingOut` (Pro), `creating` (VietQR), `busy` (login).
- Self-rating saves run one after another, so the last answer is the one stored.

**Navigation after unmount**
- `JourneyDialogs` checks `mounted` before `router.push`, `replace` and `refresh`.
- `OnbCheckScreen`'s writing flow is unchanged.
- The two exceptions are in finding 3.

**Stale state across prop changes**
- `SessionFeedback` is keyed by take id (`take/[takeId]/page.tsx:23`), so `useSelfRating` starts again for each take.
- FreeResult is not keyed, but no link goes from one FreeResult to another without leaving the page.
- Me's dialogs, the reminder dialog and the journey dialogs are mounted only while open.
- `ProPeriod`'s `failures` is set from `portalFailed` once. The query changes only through a new navigation.

**ARIA references**

Every `aria-describedby` and `aria-labelledby` added in this range points at an element rendered under the same condition:
- `email-error`: `login-form.tsx:272` and `:282`.
- `ren-error`: `journey-dialogs.tsx:197` and `:205`.
- `pf-<key>-error`: `me-profile-dialog.tsx:96` and `:103`.
- `chk-` and `oc-` with `blocked` or `nodevice`: `onboarding-check.tsx:346`.
- The `sb`, `sn`, `dsb` and `dsn` ids in `session-studio.tsx:335-337`.
- `rate-title`, `df-rate` and `<ids>-confidence|fluency|eyes`.

**Duplicate ids**
- **Feedback** always renders both markups. The phone uses `rate-title` and `q-*`, the large screen `df-rate` and `dfq-*`. No other id on that page repeats.
- **Studio boards** render both markups while `wide === null`. The phone uses `sb-*` or `sn-*`, the large screen `dsb-*` or `dsn-*`.
- **Device check and login** use `byWidth`, so one markup remains after hydration. The device states only appear after an effect.
- **Me** opens a dialog in one markup only (`me-screen.tsx:221`).
- **Pro and VietQR** render their error lines in both markups, without an id.

**Client and server boundary**
- None of the 19 changed `"use client"` files imports `@/lib/server`, `cloudflare:workers` or `next/headers`. They import `@/lib/journeys` only as `import type`, and none reads `process.env` or `import.meta.env`.
- The modules they reach have no server code: `media-device-error`, `onboarding-devices`, `vietqr-order`, `journey-dialogs-view`, `me-view`, `pro-view`, `lib/onboarding-flow`, `lib/persona`, `lib/profile-rules` and `lib/billing/plans`.
- `MAX_PROFILE_*` moved from `lib/schemas.ts` to `lib/profile-rules.ts` and is re-exported, so server imports still work.

**Device probe**
- `findDeviceProblem` (`media-device-error.ts:45-61`) asks for the microphone alone only after a busy video request. It stops every track of that stream, even when the attempt that started it has been replaced.
- A refusal returns before any probe.
- If `enumerateDevices` throws or rejects, the error alone decides. Both cases are tested.
- The main requests stop their stream when a newer attempt replaces them (`onboarding-check.tsx:211`, `recorder.tsx:232`) and on unmount (`onboarding-check.tsx:227`, `recorder.tsx:258`).

**`?portal=failed`**
- The value is only compared with the literal `failed`. It turns on a fixed sentence and is never echoed back.
- `withoutPortalFailure` builds a path on the current origin. The dev server answers `//pro?portal=failed` with a 308 to `/pro?portal=failed`, so `replaceState` never receives a protocol-relative address.
- vinext's patched `replaceState` keeps the router's history state (`createExternalHistoryStatePreservingMetadata`), as the code comment says. Group 4 saw the address read `/pro` afterwards.

**Seed**
- **Size:** `scripts/seed-dev.sql` has 40 statements. The largest is 88,843 bytes (the 90-day account's `recording_feedback` insert), under D1's 100,000-byte limit. The old seed's largest was 77,878 bytes.
- **Existing accounts:** I built fresh databases from the migrations with the old and the new seed (Python sqlite3, `foreign_keys=ON`).
  - Every row of every table is identical for the seven existing accounts, including `coaching_usage` ids 1 to 78.
  - All 150 added rows in each of `plan_days`, `recordings`, `recording_feedback`, `self_ratings` and `coaching_usage` belong to `dev-sixty` or `dev-ninety`.
- **Reseeding:** applying the new seed over the old one, or twice, works. Only `coaching_usage`'s autoincrement ids change, as they did with the old seed.
- **New accounts:** their `storage_used_bytes` equals the sum of their ready recordings.

**Styles**
- I parsed every file in `app/styles/screens/`, including `@container` blocks. No new selector is declared elsewhere with different declarations.
- Against `kit.css`, `web.css`, `app.css` and `adapt/*.css`, the only shared selector is `.s30 .fold > summary`, and `desk-feedback.css` already had the same declarations.
- Every `.lg-alert` rule has the same declarations.
- The overlay change (`app.css:68-85`) puts auto margins on the vertical axis of the kit's row flex container (`kit.css:334`). A taller tile therefore starts at the top and scrolls, and a shorter one stays where it was drawn.

**`loadTake` (phase 7)**
- The free analysis is bound to its take before any AI work (`reserveCoaching`) and returned when there is no speech (`releaseCoaching`).
- So a Free take that still holds its binding can be analysed and keeps "Try again". Only a take that can no longer be analysed moves to FreeResult.
- The take page is the only reader of `mode`.

**Tests**
- I read every new or changed test. Each assertion matches the code and the boards' text, non-breaking spaces included.
- `journeys-share.test.ts` reads the real CSS.
- `journeys-long-share-card.test.ts` checks that the reminder run sends to someone before it asserts that the two long accounts get nothing.

**Plan claims checked**
- `setupBar`'s overloads reject `("new", "about")` at compile time. A later journey's device check and Ready show two steps done.
- The phase 8 file's "no selector clashes" claim holds.
- Correction: the `@/` alias in `vitest.config.ts` predates this range (`c7d4e5c`). Phase 7's `10a399d` only moved three imports onto it.

## Open questions

1. **The microphone-only probe may ask for permission again (unverified)**
   - In Chrome and Safari, permission granted for the failed request should cover the probe. A browser that asks on every call would show a second prompt.
   - Refusing it returns `{ reason: "blocked" }` for a busy camera (`media-device-error.ts:58-59`): `?? problem` only falls back on null. Ignoring the prompt leaves no board at all.
   - No test covers a refused probe.
   - Option: fall back to the original busy problem when the probe is refused as well.
2. **An unrecognised failure after "Try again" removes the board and its button**
   - Studio: `recorder.tsx:243-246` clears `device` and sets `camera_unavailable`, which only screen readers hear.
   - Device check: `setProblem(null)` leaves the checks waiting.
   - The only way to retry is a reload, or the mode switch on the device check. This is group 2's question 2. Should the last board stay up instead?
3. **Back or Forward to Pro shows ProError's line again** (group 4's question 4). The address no longer has the query; the router restores its saved history entry. Is that acceptable?
4. **iOS: two captures at once (unverified)**
   - On iOS a newer capture of a device can mute an older one.
   - A probe from an attempt that was already replaced could open after the next attempt's stream: a double tap on "Try again", or a mode switch during the probe.
   - The live microphone track could then go silent. If iOS matters, test this once on a device.

**Plan follow-up:** all four phase 8 groups and the final media refactor are merged. Nothing here blocks phase 8. It can be marked done after the orchestrator's browser checks and a decision on findings 1 and 2.
