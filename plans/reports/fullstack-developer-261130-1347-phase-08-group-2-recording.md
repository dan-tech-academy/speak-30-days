# Phase 8, group 2 report: recording

The four boards are ported at every prop value. The eight no-device screens (StudioNoDevice and DeskStudioNoDevice, for a missing or busy camera or microphone) match their boards at 0 pixels. The two Pro storage screens differ only inside the live camera frame: 0 pixels differ outside it, and with an audio-only take both match at 0.00% over the whole screen. The earlier recording screens still match as in phase 6.

My flows pass 80 of 80 checks. The earlier recording walk passes 77 of 77 after one update: its check that a Pro member gets no storage tile now checks the approved Pro tile. `npx tsc --noEmit`, `npx vitest run` (59 files, 466 tests) and `npm run build` pass.

## Phase Implementation Report

### Executed Phase
- Phase: phase-08-approved-states, group 2 (recording)
- Plan: `plans/261130-0605-port-redesign-to-web`
- Branch: `worktree-agent-a5fde3fd8be307571`. The worktree was created at `64a84f3`, an ancestor of `556168b`; I fast-forwarded it to `556168b` before starting. Two code commits (`dc1c5f5`, `d09c088`) and this report are on top. Nothing is pushed or merged.
- Status: completed, with questions for the owner at the end.

### What I built
1. **The no-device boards.**
   - The recorder classifies a failed camera or microphone request with `deviceProblem(error, video, inputs)`. `inputs` are the kinds `navigator.mediaDevices.enumerateDevices()` lists. This replaces the recorder's own `cameraError` rules.
   - A refusal keeps StudioBlocked and DeskStudioBlocked.
   - A missing or busy device shows StudioNoDevice or DeskStudioNoDevice, with the words of `NO_DEVICE_WORDS` and the boards' own ids (`sn-title`, `sn-note`; `dsn-title`, `dsn-line`).
   - "Try again" works as on the blocked board: it asks the browser again, and the board stays up until the browser answers. Once the device opens, recording starts.
   - Any other failure keeps its line for screen readers.
   - In `session-studio.tsx`, `SessionStudioDeviceProblem` and `SessionDeskStudioDeviceProblem` replace the two blocked components. They draw the blocked board or the no-device board from the problem, with the same markup.
2. **The Pro storage tile.**
   - When a Pro member's save is refused with `quota_exceeded`, Review and DeskReview show the storage tile with "Your storage is full." and "Delete older takes to save this one. See takes".
   - "See takes" opens `/journeys/<id>/takes` in a new tab (`target="_blank" rel="noopener"`), so the unsaved take stays on Review. Once there is room, "Save this take" saves the same take.
   - Free keeps its tile and "See Pro".
   - `saveProblem(error, isPro)` in `session-review.tsx` now decides which tile a save error shows (`failed`, `full` or `full-pro`).
3. **The line for screen readers.**
   - For a full storage, a Pro member's line no longer offers Pro. It says what the tile says: "Your storage is full. Delete older takes to save this one."
   - `sessionErrorMessage` and `SessionAlert` take an optional `pro` flag, which the recorder passes. Free's line is unchanged.

### Behaviours I decided
1. **Device problems are kept apart from the recorder's other errors.** A board replaces the studio while there is a problem. Each answer of the browser replaces the problem: a missing camera, then a refusal, shows the blocked board.
2. **A failure no board names** (for example `InvalidStateError`) keeps the studio with the existing line, word for word: "Couldn't open your microphone or camera. Close other apps using them and reload." The same happens when such a failure answers "Try again" on a board, as it does on a first try.
3. **The device list.** It is asked after every failure. When the browser cannot list its devices, the list is empty and the error alone decides: a missing device on a video take is then the camera.
4. **A busy microphone** reads "Your microphone is in use." only on an audio-only take. On a video take, `deviceProblem` names the camera for any busy device, because the browser does not say which one is held. The comparison reaches the busy microphone board with `?kind=audio`.
5. **Unused lines removed.** The recorder no longer produces `camera_permission_denied` or `camera_not_found`, so their screen-reader lines are gone from `session-parts.tsx`. No other file used them.
6. **The storage line is a fallback.** Both storage tiles carry `role="alert"`, so a full storage never shows the separate screen-reader line, on Free as before and now on Pro. The plan-aware line covers any other place that shows it.
7. **"See takes" on a large screen.** The board links to DeskJourney. The app opens `/journeys/<id>/takes`, as the brief asks, which on a large screen is the Journeys page with the journey's takes.

### Compare
`$S` is the session scratchpad. The entries are in `$S/port/screens-p8-g2.json` (12 entries), written by `$S/port/p8-g2-tools/make-screens.py`. The shots are in `$S/port/shots-p8-g2`.

How each state is reached (init stubs):
- **No-device entries.** `getUserMedia` rejects with `new DOMException("", "NotFoundError")` or `"NotReadableError"`, and `enumerateDevices` lists chosen kinds.
- **Review entries.** The page clock is frozen 88 seconds into the take. dan's (Pro) upload slot request answers 413 `quota_exceeded`, so the database is untouched.

| Entry | Board, props | How | Difference |
|---|---|---|---|
| StudioNoDevice-missing-camera | StudioNoDevice, missing, camera | NotFoundError, lists a microphone only | 0.00% (0 px) |
| StudioNoDevice-busy-camera | StudioNoDevice, busy, camera | NotReadableError, lists both | 0.00% (0 px) |
| StudioNoDevice-missing-microphone | StudioNoDevice, missing, microphone | NotFoundError, lists a camera only | 0.00% (0 px) |
| StudioNoDevice-busy-microphone | StudioNoDevice, busy, microphone | `?kind=audio`, NotReadableError | 0.00% (0 px) |
| DeskStudioNoDevice-missing-camera | DeskStudioNoDevice, missing, camera | as on the phone | 0.00% (0 px) |
| DeskStudioNoDevice-busy-camera | DeskStudioNoDevice, busy, camera | as on the phone | 0.00% (0 px) |
| DeskStudioNoDevice-missing-microphone | DeskStudioNoDevice, missing, microphone | as on the phone | 0.00% (0 px) |
| DeskStudioNoDevice-busy-microphone | DeskStudioNoDevice, busy, microphone | as on the phone | 0.00% (0 px) |
| ReviewStorageFullPro | ReviewStorageFullPro | dan, 88 s video take, Save, 413 | 48.81%, live; 0 of 167,460 px differ outside the camera frame |
| ReviewStorageFullPro-audio | ReviewStorageFullPro | the same, `?kind=audio` | 0.00% (12 px, see below) |
| DeskReviewStorageFullPro | DeskReviewStorageFullPro | dan, 88 s video take, Save, 413 | 61.43%, live; 0 of 498,432 px differ outside the camera frame |
| DeskReviewStorageFullPro-audio | DeskReviewStorageFullPro | the same, `?kind=audio` | 0.00% (0 px) |

**The 12 pixels.** They are the anti-aliased corners of the scrubber's thumb, inside the camera frame (x 102 to 115, y 515 to 531). They come and go between runs on every phone audio Review entry of phase 6 too, so they predate this change.

**Outside the camera frame.** The measuring tools of phase 6 (`g2-boxes.cjs`, `g2-outside.py`, `g2-breakdown.py`) gave the numbers above. `$S/port/p8-g2-tools/exact-diff.py` counts the exact pixels.

**The earlier recording screens** were rerun from `$S/port/screens-p6-2.json` (28 entries) into `$S/port/shots-p8-g2-earlier`. 14 of 28 match, as in phase 6, and every other difference is live media:
- **0.00% (0 px):** Prep, DeskPrep, PrepLocked, DeskPrepLocked, StudioBlocked and DeskStudioBlocked.
- **The eight audio Review screens:** 0.00%, with 0 to 12 px on the scrubber's thumb.
- **The live Review screens:** Review 46.58%, ReviewSaving 52.96%, ReviewSaveFailed 48.81%, ReviewStorageFull 46.58% and the four DeskReview screens 61.43%. 0 px differ outside the camera frame on all eight.
- **Studio 98.11%.** The camera frame fills the screen.
- **StudioSettings 45.85%.** 1,297 px differ in the sheet's tile, on its corners, where the camera shows through; phase 6 measured 1,298.
- **DeskStudio 61.65% and DeskStudioSettings 61.66%.** Outside the stage, 3,685 px differ: 2,763 in the counting clock and 922 in the length meter, as in phase 6.
- **Studio-audio 8.32%.** The prompter, the wave, the meter and the clock; 0 px elsewhere.
- **DeskStudio-audio 2.84%.** The prompter, the wave, the meter and the clock; 0 px elsewhere.

### Flows
**My walk: `$S/port/flows-p8-g2.cjs`, 80 of 80 checks pass** (log: `$S/port/flows-p8-g2.log`). Each of the following runs on a phone and on a large screen.
- **The no-device board, five cases:** a missing camera, a busy camera, a missing microphone on a video take, a missing microphone on an audio take, and a busy microphone. Each case checks:
  - the board's title, line and ids;
  - that there is no studio and no screen-reader line;
  - that "Try again" asks the browser a second time while the board stays.
- **The way out:** the cross goes to Prep on a phone, and "Today" goes to `/today` on a large screen.
- **Try again while the device frees up.** The board stays while the browser takes 1.5 s to answer, then the camera opens and recording starts.
- **A new answer after Try again:** a missing camera, then a refusal, shows the blocked board with its ids.
- **A browser that cannot list its devices:** a missing device on a video take reads "No camera found."
- **Any other failure** keeps the line for screen readers and shows no board.
- **Pro with a full storage.** dan's used storage is raised to his quota in the local database, then restored. The checks:
  - The server answers `POST /api/recordings 413`.
  - The Pro tile replaces the length, and nothing offers Pro, on screen or to screen readers.
  - "See takes" has `href="/journeys/dev-dan-explain/takes"`, `target="_blank"` and `rel="noopener"`.
  - The new tab shows the journey's takes, while Review keeps the same unsaved take (the same blob URL, "Not saved", Save and Retake).
  - Once there is room, Save saves the take: `POST 201`, `PUT …/upload?duration_ms=45000 200` and `PUT …/analysis-audio 200`.

**The earlier walk: `$S/port/g2-flows.cjs`, 77 of 77 checks pass** (log: `$S/port/p8-g2-tools/g2-flows-final.log`).
- Unmodified, it passed 76 of 77. The one failure was "full Pro: no tile, the length stays and the reason is announced", which checked the phase 6 behaviour that the approved ReviewStorageFullPro board replaces.
- I updated that one check to the approved behaviour: the Pro tile, "See takes" to the journey's takes, and no Pro offer anywhere. The original walk is kept at `$S/port/p8-g2-tools/g2-flows.before-p8.cjs`.
- **Mind the timing:** the updated walk fails on a tree that does not have this branch yet.
- Free's storage tile, "See Pro" in a new tab and the blocked board all pass unchanged.

### Tests Status
- **Type check:** pass (`npx tsc --noEmit`).
- **Unit tests:** pass (`npx vitest run`: 59 files, 466 tests). The four new files hold 27 tests:
  - `app/components/recorder.test.ts` (5): the device classification with the browser's device list, a missing list, and other failures.
  - `app/components/session-studio.test.ts` (10): both layouts render the blocked board and the four no-device boards with their words and ids.
  - `app/components/session-review.test.ts` (8): `saveProblem`; the Pro tile with "See takes" in a new tab; Free's line unchanged.
  - `app/components/session-parts.test.ts` (4): the Pro member's line, Free's line, and the lines of the errors no board draws.
- **Build:** pass (`npm run build`).
- **The test setup for rendering.** The rendering tests mock `next/link` (and `next/navigation` for the recorder), which only the app's bundler provides. They also set a global `React`, because vitest compiles JSX with the classic runtime: `tsconfig.json` keeps JSX for the bundler.

### Files outside my list
- **Repository:** none.
- **Scratchpad:** one check of the earlier walk `$S/port/g2-flows.cjs` (see Flows). My own tools are in `$S/port/p8-g2-tools/`.

### Local stack
- **Setup:** `npm ci`, a `.dev.vars` with placeholder values only, `npx cf workers types`, the migrations and the seed.
- **Reseeding:** after the walks, the database was reseeded with copies of the seed, applied from the scratchpad and then deleted. dan's and free@'s used storage are back to the seeded values.
- **Dev server:** the one on port 5177 is stopped.

### Next Steps
- The orchestrator merges this branch. After the merge, `run-all-flows.sh` runs the updated g2 walk.
- The phase file's status is the orchestrator's to update.

### Unresolved questions
1. **A busy microphone on a video take.** It reads "Your camera is in use.", because a busy video request names the camera (`media-device-error.ts`). Should the studio ask for the camera and the microphone separately to tell them apart? That would change the shared module.
2. **A failure no board names, after "Try again".** The board gives way to the studio with the screen-reader line, as on a first try. Should the board stay instead?
3. **Refused microphone on an audio-only take.** It still reads "Camera and mic are blocked."; the canvas has no microphone-only blocked board. This is phase 6's question 4, still open.
4. **Free's screen-reader line for a full storage** stays "Storage is full. Delete older takes or upgrade to Pro.", as instructed. Should it also take its tile's words ("Your storage is full. Delete older takes or go Pro for 50 GB.")? Neither line is heard while the tiles show.
5. **The test setup for rendering.** Setting the automatic JSX runtime in `vitest.config.ts` would remove the global-`React` line from the rendering tests. That file is not on my list.

Status: DONE_WITH_CONCERNS
Summary: The four boards are ported at every prop value. The no-device screens match at 0 px, and the Pro storage screens differ by 0 px outside the live camera frame, or not at all with an audio take. The earlier recording screens still match, the flows pass (80 of 80, and 77 of 77 for the earlier walk), and tsc, vitest and the build pass.
Concerns/Blockers: one check of the earlier walk `g2-flows.cjs` was updated to the approved Pro tile, so it fails on a tree without this branch; five owner questions above.
