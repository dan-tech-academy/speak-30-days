# Phase 4, group D report: Today

All nine artboards of group D render at `/today` from the Today loader and match their artboards. Eight screens differ by 0 pixels and MainEmpty by 7 pixels (0.002%). Deleting a journey, the Free "New journey" route, Done with its reminder switch and countdown, and the old `/dashboard` all work on the local stack. `npx tsc --noEmit`, `npx vitest run` (241 tests, 12 of them new) and `npm run build` pass.

## Phase Implementation Report

### Executed Phase
- Phase: phase-04-screens, group D (Today), port 5179
- Plan: `plans/261130-0605-port-redesign-to-web`
- Status: completed
- Branch `worktree-agent-a969d24a840cf90b4`, fast-forwarded to `8dca817` before any work. Not pushed and not merged.

Commits:
- `0d8d8b1` test: run unit tests that live next to app components (`vitest.config.ts` only; see "Files outside my ownership").
- `c567781` feat(today): port Main, DeskToday and Done to /today.
- `83a0293` feat(today): open Complete when Done names a finished journey.
- This report.

### Files Modified
- `app/today/page.tsx` (new, 20 lines). The server page calls `loadToday`, reads `?done=` and renders `Today`.
- `app/components/today.tsx` (new, 218 lines). The server-rendered markup: `MainScreen`, `DeskTodayScreen`, `DoneScreen`, `WaitingTile`, `LaterTile`. It uses `AppBar`, `ProChip`, `TabBar`, `TopNav` and the icons from `app/components/ui/`.
- `app/components/today-actions.tsx` (new, 201 lines). The client islands:
  - `JourneyOptions`, which holds the dialog of choices and the delete confirmation, both built on the shared `Dialog`;
  - `MoreButton`, the three-dot button;
  - `OpensIn`, the countdown;
  - `ReminderSwitch`;
  - `ScriptPrefetches`.
- `app/components/today-view.ts` (new, 99 lines). Pure helpers for the copy, the links, the layout choice and the prefetch targets. `today-view.test.ts` (new, 136 lines) holds 12 tests for them.
- `app/dashboard/page.tsx` now only redirects to `/today` (307).
- `app/components/dashboard.tsx` is deleted. Nothing else imported it, and its `useT` calls and Vietnamese strings went with it.

## Screens

Comparisons ran with `$S/port/screens-d.json`, `compare.cjs` on port 5179 and `compare_report.py`. The exact pixel counts come from the same diff rule (any channel more than 8).

| Artboard | Route, account, steps | Components | Differing pixels |
|---|---|---|---|
| Main | `/today`, dev-session-dan, 390×844 | `MainScreen`, `WaitingTile`, `MoreButton` | 0 (0.00%) |
| MainEmpty | `/today`, dev-session-empty | `MainScreen` | 7 (0.002%) |
| MainMenu | `/today`, click "Options for Explain code on camera" | `JourneyOptions` (dialog of choices) | 0 |
| MainDelete | as MainMenu, then "Delete journey" | `JourneyOptions` (confirmation) | 0 |
| DeskToday | `/today`, dev-session-dan, 1440×900 | `DeskTodayScreen`, `MoreButton` | 0 |
| DeskTodayEmpty | `/today`, dev-session-empty, 1440×900 | `DeskTodayScreen` | 0 |
| DeskTodayMenu | as DeskToday, click "Options for Explain code on camera" | `JourneyOptions center` | 0 |
| DeskTodayDelete | as DeskTodayMenu, then "Delete journey" | `JourneyOptions center` | 0 |
| Done | `/today?done=dev-dan-after-explain`, dev-session-dan-after, 390×844 | `DoneScreen`, `LaterTile`, `OpensIn`, `ReminderSwitch` | 0 |

Below 900px `/today` renders the Main markup in `s30 phone only-phone`, and from 900px the DeskToday markup in `s30 only-desk`. Done renders in `s30 phone phone-column`.

### Where the app does not show exactly what the artboard shows
- **MainEmpty, 7 pixels.** They are edge pixels of the black tile's two lower corner arcs, off by 16 to 31 levels. The tile's position, size and 28px radius are the same as on the artboard to the subpixel, and so are its classes and the kit rule. The canvas draws this board through `dc-import` inside a 390px wrapper, which rasterizes the arc slightly differently.
- **Links.** The artboard links become routes:
  - the brand goes to `/today`, the Pro chip to `/pro`, and the tabs to `/today`, `/journeys` and `/me`;
  - "Record Day N" goes to `/journeys/<id>/day/<n>/prep`;
  - "New journey" goes to `/journeys/new/goal`, or to `/pro` when `can_start_journey` is false;
  - "Watch today's take" goes to `/journeys/<id>/day/<n>/take/<takeId>`, as instructed. The Done artboard links it to DayDetail, so when the take no longer exists the link opens the day, `/journeys/<id>/day/<n>`.
  - These targets belong to groups B, C, E and F, and they return 404 in this worktree until those groups merge.
- **Rename.** It is rendered exactly as drawn and has no action. On the artboard it closes the dialog; in the app a click does nothing, because the MainRename board waits for the owner.
- **Ids.** The phone tiles keep `journey-1` and `journey-2` by position. The desk tiles use `dt-1` and `dt-2` in place of the sample-specific `dt-code` and `dt-pitch`. A dialog renders only in the root (phone or desk) whose button opened it, so `opt-title`, `del-title` and `del-note` stay unique.
- **Interpolated text.** In the confirmation, the journey name and the take count stay separate text nodes. The canvas wraps interpolations in a span, which the browser shapes as a separate text run, and a single text node shifted the following glyphs by a subpixel (0.06% before this change).
- **Removed class.** The artboard's `theme` class on the phone root is dropped, because dark mode is removed.

## Behaviours the design does not draw (decided, for the owner)
1. **A journey recorded today, without `?done=`.** This covers the Today tab later in the evening. Main shows that journey as Done's white tile: its name, "Day 9 done", the countdown and "Watch today's take".
   - The tile has no three dots, as Done draws it; the journeys that wait keep Main's black tile with the three dots.
   - Only phone artboards draw this tile, so large screens show the phone layout in the centred column, as they do for Done, until DeskDone is approved.
   - Screenshot (session only): `$S/port/tools-d/after-1440.png`.
2. **The `opens` state (provisional).** The tile is the white tile with the journey name and the line "Day 1 opens in 12 min" only, in the phone column on large screens. I checked it by moving the fresh account to UTC−12 locally, then restored the seed. Screenshot (session only): `$S/port/tools-d/opens-390.png`.
3. **`?done=`.** Done renders only when the id is one of the person's running journeys recorded today.
   - In every other case (a stale link, a journey that waits, someone else's or an unknown id), Today renders as Main.
   - Done keeps Today's order (oldest first). It does not move the journey that was just recorded to the top.
   - If the id is one of the person's finished journeys (the take of the last day finishes it), `/today?done=<id>` redirects to `/journeys/<id>/complete`.
4. **Deleting a journey.**
   - When the route answers 200, or 404 because the journey is already gone, the dialog closes and the screen reloads its data. If that was the last journey, the empty state appears.
   - On 401 the person goes to `/login?next=/today`.
   - On any other failure the confirmation stays open and the error is logged to the console. No error state is drawn, and the route is safe to retry.
   - A second click while the request runs is ignored, with no busy state.
   - The confirmation starts on Cancel. Escape and the buttons close both dialogs; a click on the backdrop does not, as before.
5. **The delete line with other counts.** The artboard only shows a plural count. With one take the line reads "Its 1 take is deleted too." and with none "Its 0 takes are deleted too."
6. **Done's reminder switch.**
   - It flips at once, saves with `POST /api/preferences` `{ reminder_enabled }`, and flips back if the save fails.
   - The old Account screen showed "Saving…", "Saved" and "Couldn't save"; those texts are not drawn here, so they are left out.
   - The time shown is the account's reminder hour (`formatHour` on the server). The time picker waits for the owner.
7. **The countdown.** It counts down in the browser every 30 seconds from the time the server measured to the account's midnight, as the old dashboard did. When it reaches zero the screen reloads, so the next day shows its record action.
8. **Script prefetch.** Today asks `POST /api/journeys/<id>/days/<n>/script?prefetch=1` for the open day of each journey that waits and for the next day of each journey recorded today. The old dashboard did the same for its one plan.
   - It now reads the response body. Chromium keeps a fetch with an unread body open, which also made the comparison tool's network-idle wait time out.
   - In development without an AI key, the prefetch of a day with no script answers 503 `ai_unavailable`. The browser logs that as the console error listed under "problems" in the comparison output.
9. **No profile name.** The headings become "Hi" and "Cut. Nice work.": only the name is dropped.
   - A signed-in person with no profile and no journey (they left onboarding early) is redirected to `/onboarding/goal`. The old `/dashboard` sent everyone without a plan to `/onboarding`.
   - A person with a profile and no running journey sees the empty state.
10. **Free members.** The app bar keeps the Pro chip, as Main and DeskToday draw it. The Free variants (MainFree, DeskTodayFree) wait for the owner. "New journey" opens `/pro` while a Free member has a journey running.
11. **Dialog position.** The dialog sits at the bottom on the phone and in the centre on DeskToday. In the phone column (a recorded journey on a large screen) it sits at the bottom, as on the phone.
12. **Removed with the old dashboard.** The streak, the stats tiles, the storage upsell strip, the week grid, the finished-plan card (Complete replaces it) and the reminder link. None of them is on the artboards.

## Files outside my ownership
- `vitest.config.ts` (commit `0d8d8b1`, one entry): `"app/**/*.test.ts"` is added to `include`, so the Today helpers' tests run beside the component. `today-view.ts` imports `lib/` with relative paths because vitest has no `@/` alias.

Leftovers for the orchestrator. These have no caller since the old dashboard went, and I did not delete them:
- `loadDashboard` and `DashboardData` in `lib/practice-data.ts`;
- `TrophyIcon` in `app/components/icons.tsx`.

`app/components/use-prefetch-script.ts` stays, because `day-view.tsx` (group C) uses it. It still calls the old `/api/plan/days` route and leaves the body unread, which has the network-idle problem described in point 8.

## Tests Status
- Type check: pass (`npx tsc --noEmit`).
- Unit tests: pass (`npx vitest run`: 37 files, 241 tests). `app/components/today-view.test.ts` covers:
  - the layout choice, including the `?done=` cases;
  - the copy, including no name and 1 or 0 takes;
  - the links, including Free and a deleted take;
  - the prefetch targets.
- Build: pass (`npm run build`, with `/today` in the route list). The browser chunks contain no loader code, SQL or environment access.
- Flows: 60 checks in Chromium on the local stack (`$S/port/tools-d/flows-d.cjs`), at 390 and 1440 wide, all passing:
  - **Dialogs.** The options dialog opens with the right title and placement. Focus moves into it, Rename does nothing, and Escape and Cancel close it. Focus returns to the three dots.
  - **Confirmation.** It is an `alertdialog` with the right title and line, starts on Cancel, and closes on Escape.
  - **Deleting.** A failed delete (a mocked 500) keeps the confirmation and the journey. A real delete of "Pitch my side project" answered 200 and removed the tile.
  - **New journey.** On Free it links to `/pro`; with no journey it links to `/journeys/new/goal`.
  - **Done.**
    - The title and links are right, and no three dots are drawn.
    - The countdown starts at "5 h 12 min" and reads "5 h 11 min" after a simulated minute.
    - The reminder off and on both save with 200, and a mocked failed save flips the switch back.
  - **Recorded journey without `?done=`.** It uses the phone column at both widths.
  - **Ignored `?done=` values.** One naming a waiting journey and one naming another person's journey both show Today.
- Redirects, checked with plain requests: a finished journey goes to Complete, an account without a profile to `/onboarding/goal` (a temporary local account, removed afterwards), `/dashboard` to `/today`, and a signed-out visit to `/login?next=%2Ftoday`.
- Local database: I re-seeded after the delete, after the time zone check and after the temporary account without a profile, using the phase 2 re-seed note (copies in `$S/port/reseed-d`). It holds the seed again.
- Processes: my dev server (PID 20287 on 5179) is stopped, and no browser of mine is left running.

## Unresolved questions
1. Should a journey recorded today carry the three dots on Main? The owner's rule puts them on every Today tile, but Done draws its tiles without them, so the app shows none on the white tile.
2. With a journey recorded today (or opening later), should large screens keep the phone column until DeskDone is approved, as now, or show DeskToday without that journey's tile?
3. Is the provisional `opens` tile right: the white tile with the name and "Day N opens in …" only?
4. A failed delete and a failed reminder save have no drawn state. Should they get one?
5. Is the wording right for one take ("Its 1 take is deleted too.") and for none ("Its 0 takes are deleted too.")?
6. Group C: does "Done for today" on a journey's last day link to `/today?done=<id>` (which now redirects to Complete) or straight to `/journeys/<id>/complete`?
7. Is the development-only console error from the prefetch (503 without an AI key) acceptable in the comparison output?

Status: DONE_WITH_CONCERNS
Summary: Main, MainEmpty, MainMenu, MainDelete, DeskToday and its three states, and Done are ported to /today. They match their artboards (eight at 0 pixels, MainEmpty at 7), the flows work on the local stack, and tsc, vitest and the build pass.
Concerns/Blockers: Rename has no action and the `opens` tile is provisional. Several undrawn behaviours above are mine to confirm with the owner, and `vitest.config.ts` gained one include entry.
