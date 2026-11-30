# Phase 4, group F report: Journeys

All eleven Journeys artboards are ported. All 15 comparison entries are under 0.1% of pixels: 14 differ by 0.00%, and the Free state of Progress differs by 0.08% because of the seed data. The charts are a TypeScript port of the canvas scripts, and their SVG paths equal the artboards' paths number for number (unit tests). `npx tsc --noEmit`, `npx vitest run` (37 files, 251 tests) and `npm run build` pass. A 60-check walk of the flows passed on the local stack.

## Phase Implementation Report

### Executed Phase
- Phase: phase-04-screens, group F (Journeys)
- Plan: `plans/261130-0605-port-redesign-to-web`
- Worktree `/home/user/speak-30-days/.claude/worktrees/agent-a1607503d769f8bc7`, branch `worktree-agent-a1607503d769f8bc7`. I fast-forwarded it to `8dca817` and added 6 code commits plus this report. Nothing is pushed or merged.
- Status: completed

### Screens

The comparison entries are in `$S/port/screens-f.json`.

| Artboard | Route (account) | Components | Diff |
|---|---|---|---|
| Journeys | `/journeys` (dan) | `JourneysListScreen` (`journeys-list.tsx`), `JourneyOptions` | 0.00% |
| JourneysEmpty | `/journeys` (empty) | same | 0.00% |
| Journey | `/journeys/<id>` (dan) | `JourneyPlanScreen` (`journeys-plan.tsx`), `JourneyBar`/`JourneyTitle` (`journeys-head.tsx`) | 0.00% |
| Progress, Pro | `/journeys/<id>/progress` (dan) | `JourneyProgressScreen`, `JourneyChart` and `progressCharts` (`journeys-chart.tsx`), `lib/journey-charts.ts` | 0.00% |
| Progress, Free | `/journeys/dev-free-explain/progress` (free) | same | 0.08% |
| Takes | `/journeys/<id>/takes` (dan) | `JourneyTakesScreen`, `TakeTile` (`journeys-takes.tsx`) | 0.00% |
| TakesEmpty | `/journeys/dev-fresh-explain/takes` (fresh) | `NoTakes` | 0.00% |
| DeskJourney | `/journeys`, `/journeys/<id>`, `.../progress` and `.../takes` at 1440 (dan) | `DeskJourneyScreen` (`journeys-desk.tsx`), `DeskJourneyPills` | 0.00% on each of the 4 routes |
| DeskJourneyEmpty | `/journeys` at 1440×900 (empty) | same | 0.00% |
| DayDetail | `/journeys/<id>/day/8` (dan) | `DayDetailScreen` (`journeys-day.tsx`), `DayTakes` (`journeys-day-takes.tsx`) | 0.00% |
| Complete | `/journeys/dev-done-explain/complete` (done) | `CompleteScreen` (`journeys-complete.tsx`) | 0.00% |
| ShareCard | `/journeys/dev-done-explain/share-card` at 1080×1350 (done) | `ShareCardScreen` (`journeys-share-card.tsx`) | 0.00% |

The routes have these other parts:
- Every page is a server component. Only three things are client components: the three-dot button with its dialogs (`journeys-options.tsx`), the journey pills (`journeys-desk-pills.tsx`) and the takes of a day (`journeys-day-takes.tsx`). Dates are formatted on the server in the account's time zone.
- Shared helpers: `journeys-data.ts` (server only: the four loaders of a journey), `journeys-text.ts` (copy and routes), `journeys-cam.tsx` (the camera stand-in).
- DayDetail and Complete sit in `phone-column` on large screens.
- `/progress` redirects to `/journeys/<most recent running journey>/progress` (`currentJourney`), or to `/journeys` when none runs. `/library` redirects to `/journeys`.
- The old `app/components/progress.tsx` and `library.tsx` are deleted, with their `useT` calls and Vietnamese strings.

#### Where the app cannot show what the artboard shows
- **Progress, Free (0.08%).** The seeded Free account has no day 2 rating: phase 2 left the FreeResult take unrated. Its confidence curve therefore runs from day 1 straight to day 3. Everything else is identical.
- **Video frames.** Take tiles (Takes, DeskJourney), the take rows and player of DayDetail, and the two thumbnails of Complete show the artboards' camera stand-in, not a frame of the video. The app has no poster frames, and seeded takes have no media files.
- **Playback.** "Play take N" puts the take's `<video>` with the browser's own controls into the frame (`<audio>` for an audio take). The old player did the same. The artboard draws only the play button. Locally the seeded takes cannot play or download, because their files do not exist.

#### How I compared
- **Long phone screens use a 390×844 viewport.** Journey, Progress, Takes and Complete have no sticky dock, so I compared them at a phone viewport with a full-page capture. The reason: the app's phone root has `min-height: 100dvh` (`app.css`), while an artboard is exactly its content height (Progress is 1662.55 px). With a viewport as tall as the artboard, the root grew by the missing fraction of a pixel and moved the tab bar 0.45 px. At 844 px the app takes its natural height, as the artboard does. DayDetail keeps its 930 px viewport because its dock is sticky.
- **`compare.cjs` does not apply `props`.** It sends them as a query string, but the canvas runtime renders a board's defaults plus `window.__dcSetProps` overrides. The design shot of "ProgressFree" was therefore the Pro state. I retook it with `$S/port/f-tools/design-props.cjs`, which calls `__dcSetProps(__dcRootName(), props)`, and then ran `compare_report.py`. `compare.cjs` could do the same after loading the board. Every entry whose state comes only from `props` is affected.

### Files outside my ownership
- `lib/journey-charts.ts` and `lib/journey-charts.test.ts` are new files, in commits `0623ad0` and `18fb5f2`. The task asks for unit tests of the chart geometry, and `vitest.config.ts` only runs `lib/**/*.test.ts`. The module is pure and imports nothing, so it is safe on the server and in the browser. It formats numbers exactly as Python's `:g`, `.2f` and `round()` do, ties included, and matched Python on 12,000 values. No existing shared file is changed.

### Behaviours the design does not draw, and what I chose
1. **Rename** closes the dialog, as the Main artboard's "Rename" does. There is no rename screen until MainRename and DeskTodayRename are approved; `PATCH /api/journeys/<id>` exists.
2. **Delete a journey.**
   - The confirmation line follows the count: "Its 1 take is deleted too." and "Its 0 takes are deleted too."
   - While the request runs, the confirming button is disabled; the kit draws no disabled look.
   - A failure keeps the confirmation open so the person can try again (the route is safe to retry). A 404 counts as deleted.
   - From the list, the list reloads. From a journey's own screen, the app goes to `/journeys`.
3. **Finished journeys.**
   - In the list they use the approved row ("30 of 30 days", a full meter) and keep the three dots.
   - The plan shows the real numbers (30/30, every day recorded, the day list of the last week).
   - On a large screen they get a pill.
   - Nothing marks them as finished until JourneysFinished and JourneyFinished are approved.
   - The list shows the list state, with the tonal "New journey", whenever any journey exists, running or finished. "Start your next journey." shows only when there is no journey at all.
4. **Large screens.**
   - `/journeys` selects the first journey of the list (the oldest running one).
   - A pill opens the other journey and keeps the view (`/progress`, `/takes`).
   - The four journey routes render the same page, with no scroll to a section.
   - A journey with no take shows the phone's approved "No takes yet." tile under "Takes".
   - On Free, the AI charts plot day 1 only, but the Free notice is not shown, because DeskJourney draws no Free state.
5. **Charts.**
   - The x axis ends at the last day that has a value in any of the six charts.
   - A single day sits at the start of the axis, with one tick.
   - With no data a chart shows no day ticks and no marks, and its header reads "–".
   - A value beyond the drawn scale is drawn at the scale's edge. The scales are the artboard's: length 0 to 02:00 for every take length, pace 100 to 200.
   - A bar shorter than its corner radius gets a flat top.
   - Scripts that are not in English keep the existing units ("syllables/min", "chars/min").
6. **Free pace target label.** On Free it stays below the track, as the Free state of the Progress artboard draws it. The written rule ("the side the latest value is not on") would put it above, because day 1 (121) is under the target and no curve ends beside the label. Pro follows the rule.
7. **DayDetail.**
   - A day without takes (today, locked, or every take deleted) redirects to its Prep. A day outside the journey, or another person's journey, gives 404.
   - One take is open at a time, the newest first.
   - Download fetches `/api/recordings/<id>/media?download=1`.
   - Delete asks with the old player's English copy ("Delete this take?", "The take and its AI feedback are deleted permanently to free storage. The practice day stays completed.", "Delete", "Cancel"). Deleting the last take returns to the plan, and the day stays recorded.
   - The chips, the coach note and the script fold appear only when the data exists. Seeded days 1 to 7 have no script.
8. **Complete and ShareCard** need a finished journey: a running one redirects to its plan, and an unknown one gives 404.
   - A missing measure reads "–".
   - The share card's arrow reads "to" when both values are equal or missing, "down to" or "up to" otherwise.
   - The name is left out when the profile has none.
   - The card keeps its fixed 1080×1350 size, so it overflows a phone window. Saving it (CompleteShare) waits for approval.
9. **Week headers on the phone.** The artboard aligns the count to the first line of the title only for "Week 4: Persuade and look back". The app does that for titles of 28 characters or more, which wrap on a 360 px phone, and centres the count otherwise.
10. **Week strips on a large screen.** Weeks that are not 7 days long are set on one row, as week 4 is (for example, 11 days on 60-day journeys).
11. **Plurals** for a count of one: "1 take", "1 filler", "take" and "minute on camera".
12. **The Pro chip** shows for Free users too, because the Free app bar waits for approval.
13. **Complete** marks Today in its tab bar, as drawn.
14. **A take tile** opens DayDetail, as the Takes artboard links it. "See feedback" opens `/journeys/<id>/day/<n>/take/<takeId>`.

### Tasks Completed
- [x] Journeys, JourneysEmpty, Journey, Progress (Pro and Free), Takes, TakesEmpty, DeskJourney (4 routes), DeskJourneyEmpty, DayDetail, Complete and ShareCard, each compared with its artboard.
- [x] The chart logic ported to TypeScript with unit tests (22 tests, including every artboard path).
- [x] The three-dot dialogs (options, then delete), the pills, and the take actions (open, play, download, delete).
- [x] `/progress` and `/library` redirects. The old Progress and Library components and their Vietnamese strings are removed.
- [x] Links to other groups: the tab bar goes to `/today`, `/journeys` and `/me`. "New journey" goes to `/journeys/new/goal`, or to `/pro` when `can_start_journey` is false. "Record" goes to `.../day/<n>/prep`, and a take's feedback to `.../take/<id>`.

### Tests Status
- Type check: `npx tsc --noEmit` passes.
- Unit tests: `npx vitest run` passes, 37 files and 251 tests; 22 of them are new in `lib/journey-charts.test.ts`.
- Build: `npm run build` passes and lists every route of the group. The browser assets contain none of the server's SQL.
- Flows: `$S/port/f-tools/flows.cjs` passed 60 checks on the local stack. They cover:
  - sign-in redirect, tab bar, app bar and "New journey" links;
  - the options and delete dialogs: Escape, Cancel, focus back on the three dots, the confirmation starting on Cancel;
  - the Plan, Progress and Takes switch, the day cells and rows, and take tiles opening their day;
  - DayDetail: open a take, play, download, the script fold;
  - the redirects and 404s;
  - the Free, empty, fresh and finished accounts;
  - large screens: the phone column, the pills keeping the view, the centred dialog;
  - deleting a take, the last take, a journey from its own screen, and the last journey from the list.

  The deleting checks ran on `dan-after` in this worktree's own local D1, which I re-seeded afterwards.
- No route renders the same `id` twice, although each renders both layouts.
- The dev server on 5181 is stopped and no browser is left open.

### Issues Encountered
- In one test run the delete check clicked before hydration. The test now waits for the network to settle; the app was fine.
- My first screen commit also took the staged deletion of the old components, so it would not have built on its own. I regrouped my unpushed local commits so that each one builds.

### Next Steps
- Merge this branch. Phase 6 can build the rename screen, the finished-journey look, the Free app bar, the share card saving flow and the video clean-up on top of `JourneyOptions`, `DayTakes` and the chart module.

### Unresolved questions
1. On Free, should the pace target label follow the artboard (below the track, as built) or the written rule (above it)?
2. "Rename" only closes the dialog until a rename screen is approved. Is that acceptable for now?
3. The take delete confirmation is not drawn. Keep the old copy?
4. Is playback with the browser's own controls inside the frame acceptable? Should take tiles show a video frame instead of the stand-in figure?
5. On a large screen, should `/journeys/<id>/progress` and `/takes` scroll to their section?
6. On large screens, a 60- or 90-day plan stretches its day list to the height of the week column, because of the artboard's own flex rules. That conflicts with "tiles keep their own height". Which wins?
7. The share card overflows a phone window until CompleteShare is approved.
8. The seed: should the Free account rate its day 2 take, so that Free Progress matches the artboard exactly?

Status: DONE_WITH_CONCERNS
Summary: All 11 Journeys artboards are ported and every comparison entry is under 0.1% (14 of 15 at 0.00%). The charts equal the artboards number for number, and tsc, vitest, the build and a 60-check flow walk pass.
Concerns/Blockers: Owner decisions are pending on the Free pace label side, Rename, the take delete copy, playback controls and the large-screen plan for 60- and 90-day journeys. `compare.cjs` does not apply `props` to artboards.
