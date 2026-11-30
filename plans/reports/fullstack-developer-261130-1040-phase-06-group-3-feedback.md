# Phase 6, group 3 report: feedback and a recorded day

All twelve boards of the group are ported, and the four phase 4 screens still match at 0.00%. Of the 22 comparison entries, 19 match. The other three differ for two reasons that the app cannot remove:
- **Sample data.** The seed has no unanalysed "Day 9, take 1" of 01:28. With the board's sample text written in, these screens match at 0.00%.
- **Dialog overlay.** The board's overlay covers a frame of fractional height, and the app's covers the window. With the overlay pinned to the screen root as on the board, these screens match at 0.00%.

The flows work on the local stack: 71 of 71 scripted checks pass. `npx tsc --noEmit`, `npx vitest run` (45 files, 361 tests, 22 of them new) and `npm run build` pass.

## Phase Implementation Report

### Executed Phase
- Phase: phase-06-approved-gaps, group 3 (feedback and a recorded day)
- Plan: `plans/261130-0605-port-redesign-to-web`
- Branch: `worktree-agent-a547eadeea55b6961`, fast-forwarded to `b177252`, then 8 commits and this report. Nothing is pushed or merged.
- Status: completed, with the owner questions below

### Screens

The comparison entries are in `$S/port/screens-p6-3.json`, written by `$S/g3-tools/make_screens.py`.

| Board | Route (account) | Components | Difference |
|---|---|---|---|
| FeedbackProcessing | `/journeys/<id>/day/8/take/<d08-t1>` (dan-after), init: the feedback route answers "being written, begun 12 s ago" | `take/[takeId]/page.tsx`, `session-feedback.tsx`, `session-feedback-pending.tsx`, `session-feedback-progress.ts`, `session-feedback-player.tsx` | 0.12%; 0.00% with the sample |
| FeedbackFailed | same, init: the route answers `failed` | same | 0.12%; 0.00% with the sample |
| DeskFeedbackProcessing | same at 1440×900 | same | 0.09%; 0.00% with the sample |
| DeskFeedbackFailed | same at 1440×900 | same | 0.09%; 0.00% with the sample |
| DeskFreeResult | `/journeys/dev-free-explain/day/2/take/<d02-t1>` (free) at 1440×900, answers 3, "A few slips", "Mostly" | `session-free-result.tsx` | 0.00% |
| DeskDayDetail | `/journeys/dev-dan-explain/day/8` (dan) at 1440×1089 | `[n]/page.tsx`, `journeys-day.tsx`, `journeys-day-takes.tsx`, `journeys-day-cleanup.tsx` | 0.00% |
| DayDetailCleanup | same at 390×930, init: the clean-up route answers "no copy, available"; step: Clean up | same | 0.33%; 0.00% with the overlay pinned to the screen root |
| DayDetailCleaning | same, init: the copy is being made | same | 0.00% |
| DayDetailCleaned | same, init: the copy is ready | same | 0.00% |
| DeskDayDetailCleanup | same at 1440×1089 | same | 0.08%; 0.00% with the overlay pinned |
| DeskDayDetailCleaning | same at 1440×1089 | same | 0.00% |
| DeskDayDetailCleaned | same at 1440×1089 | same | 0.00% |
| Feedback (phase 4) | `/journeys/<id>/day/9/take/<d09-t1>` (dan-after) | `session-feedback.tsx` | 0.00% |
| DeskFeedback (phase 4) | same at 1440×1221 | same | 0.00% |
| FreeResult (phase 4) | the free take at 390×1052 | `session-free-result.tsx` | 0.00% |
| DayDetail (phase 4) | day 8 (dan) at 390×930 | `journeys-day.tsx` | 0.00% |

Shared parts of these screens:
- `session-feedback-state.ts` and `journeys-day-cleanup-state.ts` are pure. They hold what the feedback and clean-up routes' answers mean for the screen, and the estimate of the writing progress. Both have tests.
- `session-feedback-player.tsx` holds the take's player parts. They moved out of `session-feedback.tsx` so the writing and ready layouts share them.
- The clean-up state is held once for both markups of DayDetail, in `DayCleanupProvider`.

### Where the app cannot show the board, and why
- **FeedbackProcessing and FeedbackFailed: 0.12% (phone), 0.09% (large screen).** The boards draw dan-after's "Day 9, take 1" (01:28) just after saving. In the seed that take already has its analysis, and no other unanalysed take is 01:28 on day 9. The entries therefore use dan-after's Day 8, take 1 (01:38), which has no analysis.
  - The only differences are the label ("Day 8") and the times (00:49, 01:38). On the large screen the label's width also moves the centred step list by a sub-pixel.
  - The `-sample` entries write the board's sample over these texts and match at 0.00%. That covers the counting clock at 00:12 and the track at 30%.
- **DayDetailCleanup 0.33%, DeskDayDetailCleanup 0.08%.** The board's dialog overlay covers its frame, which is as tall as its content (930.35 px, 1089.x px). The app's overlay covers the window, as `app/styles/app.css` sets it so that a long page cannot push the tile out of view. So the tile sits 0.35 px higher (half that, centred, on the large screen).
  - The `-frame` entries pin the app's overlay to the screen root, as on the board, and match at 0.00%.
- **Locally, every analysis fails at once.** With no AI binding and no media file, the analysis cannot run locally, so the server stores `transcribe_failed` as soon as it is asked. The writing state therefore lasts only as long as the request. The flows hold the request for 3 s to see it, and use local SQL for a running analysis that becomes ready.
- **Locally, the media service is off (`ENABLE_MEDIA=0`).** The clean-up route says the clean-up is not available, so DayDetail shows no clean-up, as the DayDetail board draws it. The clean-up states are compared and walked with the route stubbed.
- **Video frames.** As in phase 4, players show the camera stand-in, because seeded takes have no media files.

### Files outside my ownership
- **`app/api/recordings/[id]/clean/route.ts`** (shared), in its own commit `f9c24b2`. It is an additive change:
  - `GET` now also answers `available: isPro(user) && Boolean(MEDIA_WORKFLOW)`, both with the copy (200) and without one (404 `version_not_found`).
  - The day screen needs it to show "Clean up" only to Pro members where the media service runs, as the old player did with `media_available`.
  - It is also what lets an init stub reach the clean-up states while the media service is off.
  - No other code reads this route.
- **`app/components/session-free-result.tsx`.** This is FreeResult's component. No group owns it, and DeskFreeResult is my board. It now renders both markups with one set of answers.
- **New files** (named for my screens): `session-feedback-pending.tsx`, `session-feedback-player.tsx`, `session-feedback-progress.ts`, `session-feedback-state.ts` with its test, `journeys-day-cleanup.tsx`, and `journeys-day-cleanup-state.ts` with its test. Vitest already runs `app/**/*.test.ts`, so nothing went into `lib/`.
- `app/styles/adapt/feedback.css` is my own file (one rule, below).

### Behaviours I had to decide
1. **The writing estimate.** The track fills over 40 seconds and waits at 92%, as OnbCheck fills over 60 seconds. 00:12 is 30% on the boards.
2. **The clock's start.**
   - It counts from when the page asked for the analysis.
   - When the page opens on an analysis that is already running (a reload, a second tab), it counts from when the server began it, using `updated_at` from the feedback route.
   - The server draws 00:00 until the browser knows.
3. **Asking and checking.**
   - A take without an analysis asks for one once per visit, as before.
   - While it is written, the page checks every 4 seconds until it is in, then draws the page again from the server.
   - A failure stops the checks.
   - "Try again" sends `POST /api/recordings/[id]/feedback` only from the failed tile, one request at a time. Nothing retries by itself.
4. **Answers the boards do not draw.**
   - `409 feedback_in_progress`: the page follows the analysis that is already running.
   - `402` or `404`: the page shows the failure and is drawn again, so Free without its analysis gets FreeResult and a deleted take gets "not found".
   - A connection lost mid-analysis: the checks decide whether it still finishes, or the server marks it interrupted after 3 minutes.
5. **An analysis that lands while the take plays.** The writing and ready layouts are different trees, so redrawing would stop the playback. The page waits until the take is paused or ends, then shows the analysis.
6. **When the clean-up control appears.** "Clean up" shows only when the route says the member can clean up (Pro, with the media service). The control appears once the open take's clean-up state is read, a moment after the page loads. It is an overlay, so nothing moves.
7. **The options dialog.**
   - It opens with all three options on, as the code defaults.
   - After a failed clean-up it opens with that attempt's options, as the old player did.
   - With no option on, "Clean up" does nothing (`aria-disabled`), because no state is drawn for it.
8. **Starting a clean-up.**
   - "Clean up" closes the dialog and shows "Cleaning up" at once. The page checks every 4 seconds until the copy is ready.
   - The switch starts on "Cleaned", as the board's state does. It picks the file to play (`?version=cleaned`) and to download (`&version=cleaned`).
   - A refused clean-up goes back to the button, and the take's own state then confirms or removes the button.
9. **A copy that becomes ready while the original plays.** The switch shows "Cleaned", so the player loads the cleaned copy, which restarts it.
10. **The control during playback.** The clean-up control stays over the picture while the take plays.
11. **Shared and separate state.** One clean-up state serves both markups. The open take and the playback stay per layout, as in phase 4.
12. **Unique ids.** Where a large-screen board reuses the phone board's ids, the large-screen markup prefixes them (`ddd-takes-title`, `ddd-cu-title`, `dfr-q-*`, `dfr-up-title`), so the page has no duplicate id.
13. **Narrow phones** (app-only rule in `adapt/feedback.css`). DayDetail's take actions overflowed by 7 px at 360 px and by 47 px at 320 px. The overflow was already there in phase 4. Below 390 px, the quiet actions take 8 px of side padding, and the row wraps when that is not enough. From 390 px the board's rules apply unchanged.
14. **A day without a script on a large screen.** The takes column stands alone, and the script column stays empty.
15. **Response bodies.** Deleting a take now cancels the response body, which closes the review's minor finding 9 for `journeys-day-takes.tsx`.

### Tasks Completed
- [x] Fast-forward to `b177252`, local stack (`npm ci`, workers types, placeholder `.dev.vars`, migrations, seed), dev server on 5178
- [x] FeedbackProcessing, FeedbackFailed and their large-screen boards: the counting clock, the estimated track, the take watchable, polling until ready, and "Try again" after a failure only
- [x] DeskFreeResult and DeskDayDetail from 900px, replacing the centred phone column
- [x] The clean-up on Pro: the button on the video's top-right corner, the three options all on, "Cleaning up", the Original/Cleaned switch, using `app/api/recordings/[id]/clean`
- [x] No UI for the undrawn clean-up parts: deleting the cleaned copy, the "Cut N parts" line, a Free view, and a failed clean-up (back to the button)
- [x] Nothing built for the Pro self-rating
- [x] Phase 4 screens still at 0.00%
- [x] Unit tests for the new decision logic (22 tests)

### Tests Status
- Type check: `npx tsc --noEmit` passes.
- Unit tests: `npx vitest run` passes (45 files, 361 tests). New: `app/components/session-feedback-state.test.ts` (13) and `journeys-day-cleanup-state.test.ts` (9).
- Build: `npm run build` passes (run once, at the end).
- Comparison: `APP=http://127.0.0.1:5178 SCREENS=$S/port/screens-p6-3.json SHOTS=$S/port/shots-p6-3 node $S/port/compare.cjs`, then `compare_report.py`. 19 of 22 entries match, as in the table.
- Flows: `$S/g3-tools/flows.cjs` passes 71 of 71 checks on a fresh seed. Flow C runs first, because it needs the Free take unrated.
  - **A: writing, failed, Try again** (dan-after, day 5, take 1, real server, each request held 3 s):
    - the writing tile, the counting clock, the track and the player show;
    - then the failed tile with "Try again" shows, and no second request is sent within 6 s;
    - "Try again" starts again at 00:00 and asks the server again;
    - a reload shows the stored failure.
  - **B: running, then ready** (local SQL):
    - an analysis begun 20 s earlier shows 00:21 on the phone and 00:23 on the large screen, with no new request;
    - once the row turns ready, the page shows "Your Stats" without a reload.
  - **F: watching while it is written:** with playback simulated, the analysis landing does not redraw the page during playback; after a pause it does.
  - **C: the Free result on a large screen:**
    - the large-screen markup shows, not the phone column;
    - nothing is saved before the third answer, then every change is saved;
    - the tile's line follows "A few slips", and the answers stay after a reload and on a phone width;
    - Done, Unlock and the Day 1 analysis links work, and the page has no duplicate id.
  - **D: the clean-up** (route stubbed):
    - the button shows on the open take only, and the dialog is named "Clean up take 2" with all three options on;
    - Escape closes it and returns focus, and an option can be turned off;
    - the options sent are the ones chosen; "Cleaning up" shows, then the switch on "Cleaned";
    - play and download follow the switch;
    - the large screen shares the state, and the dialog sits in the middle and keeps Tab inside;
    - a refusal goes back to the button;
    - nothing shows when the clean-up is not available, or on the real local server.
  - **E: the day on a large screen:** the links, the open script, opening a row, "See feedback", the delete confirmation (cancelled), no duplicate id, and the phone markup below 900px.
- The local database was re-seeded after the walks. My dev server on 5178 is stopped.

### Issues Encountered
- **No local SQL from the CLI.** `cf d1 query --local` is not implemented locally. The flows change local rows by applying SQL files the way the seed is applied, one new file name each time.
- **Shared state between walks.** The comparison's FreeResult entries save a rating, so a walk that expects an unrated take must run on a fresh seed.
- **Hot-update warnings.** After hot updates, the dev server logged "Detected multiple renderers concurrently rendering the same context provider". On a clean start, the full comparison, which renders the new clean-up provider, logged none.

### Next Steps
- Merge this branch. The other groups' files are untouched.
- If the owner wants a 0.00% comparison of the two feedback states with real data, the seed needs an unanalysed "Day 9, take 1" of 01:28 (question 1).

### Unresolved questions
1. **Seed.** Should the seed get an account whose Day 9, take 1 (01:28) has no analysis yet, so that FeedbackProcessing and FeedbackFailed compare at 0.00% without the sample text?
2. **Clean-up route.** Is the additive `available` field on `GET /api/recordings/[id]/clean` acceptable? For a take without a copy the route still answers 404, which browsers log as "Failed to load resource"; it could answer 200 with `version: null` instead.
3. **A Free take that lost its analysis.** Its transcription failed, which gave the binding back, and a later take used the free analysis. Its page still shows FeedbackFailed, because the loader keeps a take with a stored failure in feedback mode, and "Try again" then answers 402. Should such a take show FreeResult instead? That rule is in `lib/journeys.ts`, outside my files.
4. **A copy ready during playback.** When a cleaned copy becomes ready while the original plays, the player switches to the cleaned copy and restarts. Is that right, or should the original keep playing with the switch on "Original"?
5. **When "Clean up" appears.** It appears a moment after the page loads, once the take's clean-up state is read. Should the day loader carry that state instead, a shared `lib/journeys.ts` change, so the server draws it?

Status: DONE_WITH_CONCERNS
Summary: All twelve boards of group 3 are ported and the phase 4 screens still match at 0.00%. 19 of 22 comparison entries match, and the three others differ only by the seed's sample data or by the dialog overlay's anchoring, each shown at 0.00% by a sample or frame entry. The flows (71 of 71 checks), tsc, vitest and the build pass.
Concerns/Blockers: One additive change to the shared clean-up route (`available`), and `session-free-result.tsx` changed outside the listed files; five owner questions above.
