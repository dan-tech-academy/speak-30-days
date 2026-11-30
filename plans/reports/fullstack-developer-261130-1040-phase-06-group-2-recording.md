# Phase 6, group 2 report: prep, recording and review

All fifteen boards of the group are ported, and the phone Prep, Studio and Review boards still match. The six screens without live media match their boards at 0.00%: Prep, DeskPrep, PrepLocked, DeskPrepLocked, StudioBlocked and DeskStudioBlocked. The screens with the live camera differ only where live media sits. Outside the camera frame, the eight Review screens differ by 0 pixels, and the large-screen studio differs only in its counting clock and length meter. With an audio-only take, all eight Review screens match their boards at 0.00% over the whole screen.

The flows pass 77 of 77 checks with Chromium's fake camera and microphone: Prep, record, Review and save on both layouts, the settings and the scroll speed, the locked day, a refused camera, a failed save, a full storage, the 10-second question, the 5-minute cap and a recorder that stops by itself. `npx tsc --noEmit`, `npx vitest run` (45 files, 354 tests) and `npm run build` pass.

## Phase Implementation Report

### Executed Phase
- Phase: phase-06-approved-gaps, group 2 (prep, recording and review)
- Plan: `plans/261130-0605-port-redesign-to-web`
- Branch: `worktree-agent-a002718288789cca2`, fast-forwarded to `b177252`, with three code commits and this report on top. Nothing is pushed or merged.
- Status: completed, with questions for the owner at the end.

### Screens

`$S` is the session scratchpad. The entries are in `$S/port/screens-p6-2.json`: 28 of them, the 18 boards and screens plus 10 audio-only variants.

| Board | Route | Components | Difference |
|---|---|---|---|
| Prep | `/journeys/<id>/day/<n>/prep`, below 900px | `prep/page.tsx`, `session-prep.tsx` | 0.00% |
| DeskPrep | the same route from 900px | `session-prep.tsx` | 0.00% |
| PrepLocked | the Prep route of a day that opens at midnight (dan, day 10) | `prep/page.tsx`, `session-prep-locked.tsx` | 0.00% |
| DeskPrepLocked | the same, from 900px | `session-prep-locked.tsx` | 0.00% |
| Studio | `/journeys/<id>/day/<n>/record` | `record/page.tsx`, `recorder.tsx`, `session-studio.tsx` (`SessionStudio`), `voice-waveform.tsx` | 98.12%, live |
| StudioSettings | the same, after "Teleprompter settings" | `SessionStudio` with the shared `Dialog`, `teleprompter-settings.ts` | 45.75%, live |
| StudioBlocked | the same, when the browser refuses the camera | `SessionStudioBlocked`, `recording-icons.tsx` | 0.00% |
| DeskStudio, DeskStudioSettings | the record route from 900px (the two boards are now identical) | `SessionDeskStudio` | 61.66% and 61.65%, live |
| DeskStudioBlocked | the same, when refused | `SessionDeskStudioBlocked` | 0.00% |
| Review | the record route after "Stop recording" | `session-review.tsx` (`SessionReview`), `session-player.ts` | 46.58%, live |
| ReviewSaving | after "Save this take" | `SessionReview`, `session-upload.ts` | 52.96%, live |
| ReviewSaveFailed | after an upload that failed | `SessionReview` | 48.81%, live |
| ReviewStorageFull | Free, after a full storage | `SessionReview` | 46.58%, live |
| DeskReview, DeskReviewSaving, DeskReviewSaveFailed, DeskReviewStorageFull | the same from 900px | `SessionDeskReview` | 61.43% each, live |

**The live screens, measured apart.** The tools are `$S/port/g2-boxes.cjs`, which measures the boards' boxes, plus `g2-outside.py` and `g2-breakdown.py`.
- **Review, all eight screens.** 0 pixels differ outside the camera frame. The saving and failed states differ more in total because their camera frame is taller: their dock and tile are shorter.
- **DeskStudio and DeskStudioSettings.** Outside the stage, 3,685 pixels differ (0.74% of that area). All of them are in the counting clock (00:02 against 00:44) and the length meter. On the phone, the camera frame fills the whole screen.
- **StudioSettings.** No pixel differs inside the sheet's tile. 1,298 pixels differ on its rounded corners and its anti-aliased bottom row, where the live camera shows through the backdrop.
- **Audio-only takes** (`?kind=audio`), which keep the drawn figure:
  - The eight Review screens match at 0.00% over the whole screen.
  - Studio differs by 8.43%: the prompter 7.93%, the wave 0.24%, the meter 0.20% and the clock 0.05%. 0 pixels differ elsewhere.
  - DeskStudio differs by 2.84%: the prompter 2.50%, the clock 0.21%, the meter 0.07% and the wave 0.06%. 0 pixels differ elsewhere.

**How the comparison reaches each state.** Each entry uses an init script, as `compare.cjs` allows:
- **Review entries** freeze the page clock 88 seconds after recording starts, so the take reads 01:28 without the 87-second wait of phase 4.
- **Saving.**
  - The upload is held at 64.5% sent.
  - The recorder of the sound alone is turned off, so the total is the take itself and the button reads "Saving 64%".
  - The upload slot request is stubbed, so the database is untouched.
- **Save failed.** The upload gets no answer.
- **Storage full.** free@'s upload slot request answers 413 `quota_exceeded`. The flow walk uses the real path instead: it raises free@'s used storage to its quota in the local database, then restores it.
- **Blocked.** `getUserMedia` refuses with `NotAllowedError`.

### What the app cannot show as drawn
1. **The live camera** fills every camera frame: Studio, StudioSettings, DeskStudio and every Review screen of a video take.
2. **The take in progress.** Studio and DeskStudio draw a take at 00:44, mid-script, with the "said" and "now" marks of voice following. The app counts from 00:00, starts the script at its top and draws the wave from the microphone.
3. **"Saving 64%"** is the share of the save sent so far, so it changes as the upload goes. The comparison holds it at 64%.

### Markup additions (no new visible element)
- **Settings buttons.**
  - Studio's settings button carries `aria-haspopup="dialog"` and `aria-expanded`, as StudioSettings draws it.
  - The deck's "Text size" carries `aria-haspopup="dialog"`, because it opens the same sheet.
- **The settings themselves** follow the phase 4 port:
  - The "Scroll with" options are buttons inside the drawn `span.seg`.
  - The drawn switch answers to a click, Space and Enter.
  - "Pause text" carries `aria-pressed`.
- **The sheet** is the shared `Dialog`:
  - Focus moves to its first control.
  - Tab stays inside the sheet, and Escape closes it.
  - Focus then returns to the button that opened it.
- **Review's actions.** "Save this take" and "Retake" are buttons; the boards draw them as links. "See Pro" carries `target="_blank" rel="noopener"`.
- **One app-only rule**, in `app/styles/adapt/recording.css`. On a day without a coach note, DeskPrep's lone skill tile gets the plain tile corners, as the phone's Prep does in `app.css`.

### Files outside my ownership
- **`app/components/ui/dialog.tsx`** (commit `2dbec1d`, a commit of its own).
  - It gains an optional `label` prop, which names a dialog through `aria-label` when it has no title to point to. The StudioSettings board names its sheet that way.
  - `labelledBy` became optional. No existing call changes.
- **The icons.** The boards draw two icons the shared set lacks: the crossed-out camera and the alert circle.
  - They are in my own `app/components/recording-icons.tsx`, so this branch does not collide with groups 1 and 3, which draw the same icons.
  - They can move to `ui/icons.tsx` at the merge.
- **Left unchanged.** `use-voice-follow.ts`, `voice-waveform.tsx` and `session-prefetch.ts` have no diff since `b177252`, so `onboarding-check.tsx` (group 1) keeps its `useVoiceFollow` call, and Feedback keeps its prefetch.
- **Not edited.** I did not touch `session-parts.tsx` (the screen-reader messages) or `session-player.ts`, which are not on my list, or the plan files.

### Behaviours I decided
1. **Scroll speed.**
   - It starts at 140 wpm, as drawn, and runs from 70 to 280 in steps of 10. That is the old 0.5× to 2× span around 140.
   - In Time mode the text moves through the script at that many words a minute, counted in the prompter's words.
   - Voice mode, when it cannot follow words and the person is speaking, moves the text at the same speed. It used the take-length pace before.
2. **Script languages other than English.**
   - The speed is set in English words.
   - It is scaled by the language's natural pace against English (`lib/speaking-rate.ts`). So 140 wpm reads at a comparable pace in Vietnamese (syllables) or Japanese (characters).
   - The setting belongs to the browser and is shared by every journey, whatever its language.
3. **Text size on the phone.**
   - It is its own setting: 24px by default, as StudioSettings draws it, from 16 to 36 in steps of 2.
   - The large screen keeps its 30px, from 15 to 42.
   - Both are kept with the speed, the mode and the mirror in the browser's `s30_teleprompter` setting.
4. **The deck's "Text size"** opens the same sheet, which holds the text size.
5. **The sheet closes** when the take stops, whether by Stop or by the 5-minute cap.
6. **The locked day.**
   - PrepLocked shows for a day that opens at midnight.
   - "Record Day N" goes to the day before it. That is today's day, or the day recorded today, which still takes more takes.
   - A day further ahead, and day 1 of a journey that starts tomorrow, open the plan as before.
   - The Record route of a locked day goes to its Prep.
7. **The blocked camera.**
   - The board shows when the browser refuses (`NotAllowedError`, `SecurityError`). That includes an audio-only take whose microphone is refused.
   - A missing or busy camera keeps the earlier behaviour: the studio, with a line for screen readers only.
   - "Try again" keeps the board up while the browser answers, so a refusal the browser remembers does not flash the studio.
   - Once the browser allows the camera, recording starts at once, as it does from Prep.
8. **"Saving N%".**
   - It counts every byte the save sends: the take, then the sound alone for the analysis.
   - It shows whole percents from 0, and never 100 before the server has answered.
9. **A retried save.**
   - "Save this take" after a failure reuses the upload the server already opened, so a save whose answer was lost does not become a second take.
   - An `already_uploaded` answer counts as saved.
   - Retake drops the opened upload.
10. **Storage full for a Pro member** is not drawn. The length tile stays, and the screen-reader line gives the reason, as before.
11. **"See Pro"** opens `/pro` in a new tab. The brief calls it "Go Pro"; the boards write "See Pro".
12. **Errors no board draws** keep the screen-reader line: a script that cannot be written, a browser that cannot record, a missing camera.

### Tasks Completed
- [x] Fast-forwarded to `b177252`. Set up the local stack: `npm ci`, workers types, the placeholder `.dev.vars`, the migrations and the seed. Ran the dev server on 5177.
- [x] DeskPrep from 900px. The skill and coach tiles, the mode switch and Record sit in the sticky column.
- [x] PrepLocked and DeskPrepLocked instead of the redirect, with "Record Day N" to the open day.
- [x] StudioBlocked and DeskStudioBlocked, with "Try again" asking the browser again.
- [x] The StudioSettings sheet on the phone, and DeskStudio's column with Scroll speed. The speed is in words a minute and replaces the multiplier. The settings are kept.
- [x] DeskReview. "Saving N%" follows the real upload, and Retake is hidden while saving. A failed save and a full storage show their tiles; Save retries, and "See Pro" opens in a new tab.
- [x] Kept as they worked:
  - the script claim and prefetch;
  - Record waiting for the script;
  - voice following;
  - the upload with `plan_id` and the sound alone for the analysis;
  - the 10-second question and the 5-minute cap;
  - the measured length of a take that stops by itself.
- [x] Unit tests for the new pure modules (15 tests).

### Tests Status
- **Type check:** pass (`npx tsc --noEmit`).
- **Unit tests:** pass (`npx vitest run`: 45 files, 354 tests). The new tests:
  - `app/components/teleprompter-settings.test.ts` (8): defaults, reading back, older stored values, malformed values, ranges, steps, the language scaling.
  - `app/components/session-upload.test.ts` (7): progress, the server's codes, a missing answer, the percentage.
- **Build:** pass (`npm run build`, run once).
- **Flows:** `$S/port/g2-flows.cjs` passes 77 of 77 checks on the final code; the log is `$S/port/g2-flows.log`. The measured results:
  - **Phone.**
    - The sheet opens at 140 wpm and 24.
    - Faster twice and Larger text give 160 wpm and a 26px prompter.
    - Time hides "Following your voice".
    - Done and Escape close the sheet, and focus returns to the opener.
    - "Text size" opens the same sheet.
  - **Saving on a 96 KB/s uplink.** The button reads "Saving 0%", "10%", "21%", "32%" … "92%", and Retake stays hidden.
    - The save opens the take's step.
    - The calls are `POST /api/recordings 201`, `PUT …/upload?duration_ms=61000 200` and `PUT …/analysis-audio 200`.
    - The stored row: `dev-dan-explain`, day 9, 61000 ms, with its sound for the analysis.
  - **Kept settings.** They survive a reload. The large screen shows the same speed with its own 30.
  - **Time mode on a large screen.** It scrolls at 12.3 px/s against 12.3 expected at 160 wpm, and at 21.7 against 21.5 at 280. Faster stops at 280.
  - **Large screen.**
    - DeskPrep shows and the phone Prep is hidden.
    - An audio take shows no video.
    - Slower steps by 10, and Mirror text works.
    - A 6-second take asks "Recording under 10 seconds", and "Keep this take" keeps it.
    - DeskReview plays the take back and saves it.
  - **Locked.**
    - Day 10 on both layouts shows its title and "Opens at midnight.", with no script and no rundown. "Record Day 9" opens day 9.
    - Day 10's Record route goes to its Prep, and day 11 opens the plan.
    - dan-after's day 10 offers day 9 again.
  - **Blocked.** On both layouts, "Try again" asks the browser again and stays blocked. When the browser then allows the camera, recording starts.
  - **Failed save.** On both layouts the tile replaces the length. Save tries again with the same upload: one `POST`, then `PUT …/upload 200`.
  - **Full storage.**
    - On Free, both layouts show the tile.
    - "See Pro" opens `/pro` in a new tab while the take stays on Review.
    - Once room is made, Save saves.
    - A Pro member keeps the length tile, with the reason for screen readers only.
  - **Limits.**
    - The take stops at 05:00 by itself.
    - A take whose tracks end reads 00:42 and asks nothing.
    - Record stays `aria-disabled` on a day without a script.
- **Local data.** The local database was re-seeded with a copy of the seed (`seed-dev-g2-2.sql`) after the walks. free@'s storage was restored. My dev server on 5177 is stopped.

### Issues Encountered
- **A stale dev server.** After the shared `dialog.tsx` changed, the running dev server served two copies of the confirm context ("useConfirm must be used within ConfirmProvider"). Restarting the server fixed it. The production build is not affected.
- **Querying the local database.** The `cf` CLI has no local query command. The dev server's local explorer (`/cdn-cgi/local/explorer/api/d1/database/<id>/raw`) takes SQL with string parameters, and the flow script uses it.

### Next Steps
- The orchestrator merges this branch, including the `dialog.tsx` commit. It can move `CameraOffIcon` and `AlertIcon` into `ui/icons.tsx` once groups 1 and 3 land theirs.
- The phase file's status is the orchestrator's to update.

### Unresolved questions
1. **Scroll speed range.** Is 70 to 280 wpm in steps of 10 right? For other script languages, the speed is set in English words and scaled by each language's natural pace; is that acceptable?
2. **The speed in voice mode.** It also drives voice mode while words cannot be followed. Should it apply to Time mode only?
3. **Days further ahead.** A day more than one ahead, and day 1 of a journey that starts tomorrow, still open the plan, because "Opens at midnight." would be false. Should they get their own locked state?
4. **Other camera failures.** A missing or busy camera shows no visible message. An audio-only take whose microphone is refused shows "Camera and mic are blocked.". Should a missing or busy camera use the blocked board too, and does the audio-only case need its own line?
5. **Storage full for a Pro member** (50 GB) is not drawn. The screen-reader line reads "Storage is full. Delete older takes or upgrade to Pro.", which is wrong for Pro. That copy lives in `session-parts.tsx`, which is not on my list.
6. **"Text size" on the phone** opens the settings sheet. Is that the intended action?
7. **"Saving N%"** carries `aria-live="polite"`, as drawn, so a screen reader hears each percent. Should it announce less often?

Status: DONE_WITH_CONCERNS
Summary: All fifteen boards are ported. Non-live screens match at 0.00%; live screens differ by 0 pixels outside the camera frame, except DeskStudio's clock and meter, and audio-only takes match the Review boards at 0.00%. The flows pass 77 of 77, and tsc, vitest and the build pass.
Concerns/Blockers: one small shared change in `app/components/ui/dialog.tsx` (its own commit); seven owner questions above.
