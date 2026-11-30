# Phase 4, group C report: the practice session

The practice session is ported: Prep, Record (Studio and DeskStudio), Review, Feedback, DeskFeedback and FreeResult render the artboards' markup from `loadDay` and `loadTake`. Prep, Feedback, DeskFeedback and FreeResult match their artboards at 0.00%. Studio, Review and DeskStudio differ only where live media sits: outside the camera frames, the counting clock, the length meter, the script's position and the voice wave, zero pixels differ. The flow Prep, record, stop, Review, save works locally on the phone and large layouts with the fake camera, including the upload. Feedback on dan-after and the self-rating on free also work (44 of 44 scripted checks). `npx tsc --noEmit`, `npx vitest run` (247 tests) and `npm run build` pass.

## Phase Implementation Report

### Executed Phase
- Phase: phase-04-screens, group C (practice session)
- Plan: `plans/261130-0605-port-redesign-to-web`
- Branch: `worktree-agent-a758ca002ef6a529a`, fast-forwarded to `8dca817` first; six code commits and this report on top, not pushed or merged
- Status: completed, with questions for the owner below

### Screens

| Artboard | Route | Components | Compared at | Difference |
|---|---|---|---|---|
| Prep | `/journeys/<id>/day/<n>/prep` | `app/journeys/[id]/day/[n]/prep/page.tsx`, `session-prep.tsx` | 390x2022, dan, day 9 | 0.00% |
| Studio | `/journeys/<id>/day/<n>/record` | `record/page.tsx`, `recorder.tsx`, `session-studio.tsx` (`SessionStudio`), `voice-waveform.tsx` | 390x844, dan, day 9 | 98.11%, all live media (below) |
| Review | the same route, after "Stop recording" | `session-review.tsx`, `session-player.ts` | 390x844, an 88-second take | 46.58%, all inside the camera frame |
| DeskStudio | the same route from 900px | `session-studio.tsx` (`SessionDeskStudio`) | 1440x900, dan, day 9 | 61.66%, live media |
| Feedback | `/journeys/<id>/day/<n>/take/<takeId>` | `take/[takeId]/page.tsx`, `session-feedback.tsx` | 390x2065, dan-after, day 9 take 1 | 0.00% |
| DeskFeedback | the same route from 900px | `session-feedback.tsx` | 1440x1221 | 0.00% |
| FreeResult | the same route, Free once the free analysis went to another take | `session-free-result.tsx` | 390x1052, free, day 2 take 1, after choosing 3, "A few slips", "Mostly" | 0.00% |

Shared by these screens: `session-parts.tsx` (camera figure, clock digits, the screen-reader-only error line), `session-player.ts` (play, pause, seek), `session-prefetch.ts` (the next day's script). They use the phase 1 blocks `SessionBar`, `Rundown` with `SESSION_STEPS`, `Seg`, `Fold`, `Meter` and the icon set.

The entries are in `$S/port/screens-c.json`. The Review entry waits 86.8 seconds before it stops, so the take is the artboard's 01:28; that run takes about 90 seconds.

### What the app cannot show as drawn, with each share
- **Studio, 98.11%.** Chromium's fake camera fills the frame under every overlay: the bar, meter and deck over it account for 75.83%, and the prompter over it for 22.28%. Zero pixels differ elsewhere. In audio-only mode the drawn figure stays, and the screen differs by 8.17%: the script's position in the prompter (7.66%), the wave (0.25%), the meter (0.20%) and the clock (0.05%).
- **Review, 46.58%.** All of it is inside the camera frame: the recorded take's first frame under the chip, play button and scrubber. Zero pixels differ elsewhere. In audio-only mode with a 13-second take it is 0.95%: the take's length, note and bar (0.87%), the scrubber's end time (0.07%), and 12 pixels on the antialiased edge of the scrubber thumb.
- **DeskStudio, 61.66%.** The camera stage (camera, prompter position, wave) accounts for 61.37%, and the clock and meter for 0.28%. Zero pixels differ elsewhere. Audio-only: 2.91%.
- **Seeded takes have no media files locally.** Each Feedback player asks for `/api/recordings/<id>/media` and gets 404 (two requests, one per layout), so the drawn figure stays visible. With a file, the video covers it.
- **The pace dot** is computed on a track from 60% to 140% of the target, which puts 150 against 140 at 58.9% where the artboard writes 58.6%. The difference is below a pixel and the screens still match at 0.00%.

### Markup additions the screens need (no new visible element)
- **Camera frames.** A `<video>` (or `<audio>`) element sits inside each `.cam`, after the drawn figure, filling the frame. That is the live camera, mirrored, in the studio, and the take in Review and Feedback.
- **Teleprompter.** The text sits in an unstyled block inside `.prompter`, five lines tall on the phone and three on a large screen, as drawn. The recorder scrolls that block, so a cut line never runs into the prompter's padding. The artboard puts the text straight into `.prompter`.
- **Actions.** Actions the artboards draw as links between boards are buttons: stop (`button.recbtn`), "Save this take" and "Retake". DeskStudio's "Scroll with" options, drawn as spans, are buttons inside the drawn `span.seg`. The drawn `span.switch[role=switch]` for "Mirror text" gets `tabindex="0"` and answers to a click, Space and Enter. The "Pause text" buttons carry `aria-pressed`.
- **Window height.** The Studio and Review roots are one window tall (`100dvh`) where the artboard says `844px`. DeskStudio's shell fills the window instead of 900px, through an app-only rule appended to `app/styles/screens/desk-studio.css`.
- **A lone skill tile.** A day without a coach note shows the skill tile alone. An app-only rule in `app/styles/screens/prep.css` gives it the plain tile corners.
- **Playback.** While a take plays, the timeline shows `.tl-played` (drawn on the System board), the play button hides, and a tap on the video pauses it.
- **Errors.** They are announced to assistive technology only, in a `p.sr-only[role=alert]` inside the screen's root (see the undrawn states below).

### Files outside my ownership
- `lib/session-format.ts` and `lib/session-format.test.ts` (new files, commits `210b03c` and `76be7a9`). These are pure helpers for the session screens: shares written as the artboards write them, spoken lengths, the length note, the pace gauge and its words, captions, the timeline's accessible name, script units, clock digits and the wave path. They live in `lib/` because vitest only runs `lib/**` tests. No existing shared file was changed. `app/styles/screens/prep.css` and `desk-studio.css` are my artboards' own files.

### Old and shared components
- `day-view.tsx` is no longer imported by anything. I tried to delete it, but the session's permission check refused the deletion. It is now English only and marked as superseded, and it still imports `use-prefetch-script.ts` and `recording-player.tsx`, so remove them together.
- `feedback-panel.tsx` and `recording-player.tsx` keep their exports for `library.tsx` (group F). They are English only, without "Regenerate feedback" or the coach-text rewrite (their backend stays), and without "What worked".
- `use-voice-follow.ts` is unchanged since `8dca817` (`git diff 8dca817` is empty), so group B's call in `onboarding-check.tsx` keeps working.
- **Coordinator's note 1.** My screens do not use `use-prefetch-script.ts`. `session-prefetch.ts` calls `POST /api/journeys/[id]/days/[n]/script?prefetch=1` with the journey's id, and every request of my screens reads or cancels its response body: the prefetch, the self-rating, the upload, the analysis sidecar and the feedback poll. Without that, Feedback never reached network idle. Locally the prefetch answers 503, which is expected.
- **Coordinator's note 2.** "Done for today" always links to `/today?done=<journeyId>`, on Feedback, DeskFeedback and FreeResult.

### Behaviours the design does not draw, as decided
1. **Recording start.** Recording starts as soon as the script and the camera are ready, because Prep's "Record" is the start and Studio draws a take in progress. The old 3-second countdown is gone; no countdown is drawn. "Retake" records again at once.
2. **The 10-second question** keeps its existing English copy in the kit's confirmation tile ("Recording under 10 seconds", "Retake for a fuller practice?", "Retake", "Keep this take"). So does the 5-minute cap.
3. **Leaving.** Leaving through the studio's close button or Review's "Today" asks nothing, as Review's own line says ("Unsaved takes are lost when you leave."). The browser's own prompt still guards closing or reloading the tab while recording or saving.
4. **"Rewrite"** asks first, with the existing copy ("Rewrite the script?"). It is hidden once the day has takes, because the server refuses the rewrite then.
5. **States waiting for the owner.** These keep their behaviour with no new UI: camera blocked (StudioBlocked), saving, save failed and storage full (Review boards), feedback being written or failed (Feedback boards), a script that is missing or failed, and a locked day (PrepLocked).
   - The screen keeps its artboard frame. The step after saving keeps its bar, steps and actions without the analysis. Prep keeps an empty script tile without the chips. The studio keeps an empty prompter.
   - The error goes to the screen-reader-only line, with the old English messages. "In the Library" is dropped from the storage message, and "Couldn't save your answers. Please retry." is new, for the self-rating.
   - Feedback asks for an analysis once when the take has none, checks every 4 seconds while it is written, and redraws when it is done. There is no retry action, since none is drawn. Locally, transcription needs the remote AI binding, so a new take's analysis is stored as `transcribe_failed`.
   - While saving, "Save this take" and "Retake" are disabled; upload progress is not shown.
   - A locked day's Prep and Record redirect to the journey's plan.
6. **Teleprompter settings on the phone.** The settings button and "Text size" do nothing until StudioSettings is approved, and the speed stays at its default. On a large screen the drawn controls work, and this browser keeps them (`s30_teleprompter`): "Scroll with" Voice or Time, "Text size" (30px by default, steps of 2 between 15 and 42), "Mirror text" and "Pause text".
7. **The voice chip.** "Following your voice" stays in voice mode, including when the volume drives the scroll; the old "Following your volume" is gone. In Time mode the chip is hidden.
8. **Teleprompter scrolling.** The voice brings the text to rest on whole lines, with the line being read about a third of the way down. Time mode scrolls through the script once over the journey's take length.
9. **Copy for values the artboards do not show.**
   - Length: "N seconds under 90" (the artboards draw "Close to 90 seconds" within 10%, and "14 seconds over 90").
   - Pace: "Pace, 8% fast" (Complete draws "14% slow").
   - Pauses: "Long pauses, longest 2.2 s" for several, "Long pauses" for none.
   - Accessible names for the timeline, the gauge and the length bars, built on the artboards' pattern.
   - The length bars end a third past the take length (02:00 for 90 seconds), so the mark sits at 75% as drawn.
10. **FreeResult's black tile.** It reads "You felt a few slips. The AI coach shows the exact second." only when "A few slips" is chosen, and "The AI coach shows the exact second." otherwise. The answers are saved once all three are given, and again on every change. "See the AI feedback from Day N" shows only while that take exists.
11. **The Feedback screen.**
    - A moment row plays the take from that moment.
    - Filler ticks stop at 12 and pause blocks at 8, as many as a phone tile holds.
    - A take with measurements but no coach text shows Listen back, Your Stats and the transcript, without the lead, the tip or Improvements.
    - "Record another take" leads to Prep.
12. **The next day's script** is requested ahead on the take's step (Feedback or FreeResult), as the old day page did once a day was recorded.
13. **Old routes.** `/day/<n>` redirects to `/journeys/<current>/day/<n>`, and `/record?day=<n>&kind=<k>` to `/journeys/<current>/day/<n>/record?kind=<k>`. Without a running journey, or with an invalid day, both go to `/today`. A take URL with the wrong day redirects to the take's day.

### Tasks Completed
- [x] Fast-forward to `8dca817`, local stack (`npm ci`, workers types, placeholder `.dev.vars`, migrations, seed), dev server on 5178
- [x] Prep, Studio, Review, DeskStudio, Feedback, DeskFeedback and FreeResult at their routes, with the artboards' markup and the loaders' data
- [x] One recorder instance, layout chosen at 900px in the browser; the server sends both layouts and the browser keeps one, so the camera opens once
- [x] Kept: script request with the claim, voice following, upload with `plan_id` then PUT, the analysis sidecar, the 10-second question, the 5-minute cap, feedback polling
- [x] Self-rating posts to `/api/recordings/[id]/self-rating`
- [x] Old `/day/<n>` and `/record` redirect
- [x] No `useT`, `useLocale`, Vietnamese string or regenerate action left in my files
- [x] Comparison entries, comparison under 0.1% everywhere except live media
- [x] Unit tests for the new helpers (18 tests)

### Tests Status
- Type check: pass (`npx tsc --noEmit`).
- Unit tests: pass (`npx vitest run`, 37 files, 247 tests; 18 new in `lib/session-format.test.ts`).
- Build: pass (`npm run build`, run once; the new routes are in its route list).
- Flows: `walk-flows.cjs` passes 44 of 44 checks with Chromium's fake camera and microphone (`$S/c-work/walk-flows.cjs`).
  - On the phone and the large layout: Prep, "Record" with the chosen mode, recording starts by itself, one video element in the page, the short-take question and Retake, "Pause text", stop, Review (in the phone column on a large window), playback and pause, then save.
  - The save ran `POST /api/recordings` 201, `PUT /upload` 200 and `PUT /analysis-audio` 200, and led to the take's step.
  - Feedback (dan-after): summary and tip, five moments, a moment seeks to 00:16, the folds, the transcript marks, "Done for today", "Record another take", no regenerate.
  - Self-rating (free): no save before the third answer, the save, the tile title, the answers kept after a reload, the link to the free analysis, the upgrade link.
- Further checks (`$S/c-work/shoot-states.cjs`, `check-windows.cjs`):
  - Undrawn states: Prep without a script, the rewrite failing locally (the script is kept), Escape closing the dialog.
  - The large-screen controls and their persistence.
  - The studio filling 1440x1000, 1440x760 and 390x700 windows without scrolling.
  - Free's day 1 analysis with fallback moment labels.
- Not exercised: a real analysis (the AI key is empty, and Workers AI needs remote bindings) and the media container (`ENABLE_MEDIA=0`); clean-up has no UI. The local database was re-seeded after the walks, and my dev server is stopped.

### Issues Encountered
- **Dev server routes.** The running vinext dev server did not pick up the new `take/[takeId]` folder: it answered 404 with empty params until I restarted it.
- **Compare side effect.** The FreeResult entry's clicks save a self-rating, so the local database changes with each run (re-seed with a copy of the seed under a new name).
- **Network idle.** The coordinator's unread-body note applied to my own prefetch hook too; Feedback timed out at network idle until every body was read or cancelled.

### Next Steps
- The orchestrator removes `day-view.tsx`, `use-prefetch-script.ts`, `feedback-panel.tsx` and `recording-player.tsx` with the library after the merge.
- Phase 6 can wire the pending boards to the states listed above; the recorder already keeps the upload, camera and feedback states apart.

### Unresolved questions
1. FreeResult's black tile: what does its title say for "Stumbled a lot", "Fluent", or before the fluency question is answered? It now keeps only "The AI coach shows the exact second." for those.
2. Should recording start without a countdown, as the design's flow implies, or should the old 3-second countdown come back (it needs a drawn state)?
3. Leaving the studio or Review no longer asks first in the app (the browser still asks on close or reload). Is that the intended reading of "Unsaved takes are lost when you leave."?
4. The copy for values not drawn: "N seconds under 90", "Pace, 8% fast", "Long pauses, longest 2.2 s", and the new screen-reader-only line "Couldn't save your answers. Please retry."
5. On the phone, the settings button and "Text size" do nothing until StudioSettings is approved. Is that acceptable meanwhile, or should "Text size" step the size as on a large screen?
6. During playback the play button hides (a tap on the video pauses) and the timeline fills with `.tl-played`, as the System board draws it. Is that the intended playing state?

Status: DONE_WITH_CONCERNS
Summary: All seven session artboards are ported and match at 0.00% except where live camera media sits (Studio 98.11%, Review 46.58%, DeskStudio 61.66%, all inside the live regions with zero pixels elsewhere). The record, save, feedback and self-rating flows work locally, and tsc, vitest and the build pass.
Concerns/Blockers: Six owner questions above; `day-view.tsx` could not be deleted (permission refused) and stays as an unused English-only leftover; `lib/session-format.ts` is a new file in the orchestrator's `lib/`.
