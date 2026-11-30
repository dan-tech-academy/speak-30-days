# Phase 6, group 4 report: Today

Rename, the Free Today, DeskDone and Done's new reminder row are ported. Twelve of my fourteen boards and earlier screens match at 0 pixels, and MainEmpty matches at 7 pixels, as in phase 4.

MainRename (0.71%) and DeskTodayRename (0.21%) differ only by the kit's focus ring. The dialog moves focus into the name field, and no static board can show that ring. With focus moved off the field, they differ by 0 and 5 pixels.

The flows pass on the local stack: 93 checks in Chromium. `npx tsc --noEmit`, `npx vitest run` (44 files, 347 tests) and `npm run build` pass.

## Phase Implementation Report

### Executed Phase
- Phase: phase-06-approved-gaps, group 4 (Today), port 5179.
- Plan: `plans/261130-0605-port-redesign-to-web`.
- Status: completed.
- Branch: `worktree-agent-a15fc8949ea528d8d`, fast-forwarded to `b177252` before any work. It is not pushed and not merged.

Commits:
- `2449e53` feat(journeys): rename a journey from its options dialog.
- `3534ee3` chore(today): add a stand-in reminder time dialog.
- `cdb2cd8` feat(today): port DeskDone and the reminder time button of Done.
- This report.

### Files Modified
- `app/components/journey-dialogs.tsx` (160 lines). The options dialog gains a `"rename"` step and the rename dialog of MainRename and DeskTodayRename.
  - Rename and delete now share one request helper.
  - Journeys gets the dialog through its existing `onStep={setStep}`; none of group 5's files changed.
- `app/components/journey-dialogs-view.ts` (new, 35 lines). It holds `renameStep`, the 1-to-80-character rule of the rename route, and `journeyAnswer`, which says what a status means to the dialogs. Its tests are in `journey-dialogs-view.test.ts` (new, 52 lines, 7 tests).
- `app/components/today.tsx` (298 lines). Its new parts:
  - `DeskDoneScreen`;
  - `DeskWaitingTile` and `DeskLaterTile` (DeskDone's white tile);
  - `/today` always renders two roots: Main and DeskToday, or Done and DeskDone.
- `app/components/today-actions.tsx` (194 lines).
  - `ReminderSettings`, one switch position and hour shared by Done and DeskDone, and `ReminderRow`, with the time button, the switch and the dialog. They replace `ReminderSwitch`.
  - `OpensIn` takes its class: `muted` on the phone, `lead` on large screens.
- `app/components/today-view.ts` (81 lines). `todayLayout` returns `"today"` or `"done"`, and `reminderTime` and `reminderTimeLabel` are new. `today-view.test.ts` (147 lines) has 13 tests.
- `app/components/reminder-time-dialog.tsx` (new, 59 lines). This is the placeholder at group 6's path, as instructed (see "Files outside my ownership").
- `app/styles/adapt/today.css` is unchanged, because no app-only rule was needed.

### Tasks Completed
- [x] Rename (MainRename, DeskTodayRename): "Rename" opens the dialog with a blue Save and Cancel. It sits at the bottom on a phone and in the centre from 900px.
  - It saves with `PATCH /api/journeys/[id] { name }`, trimmed and 1 to 80 characters, and the screen then shows the new name.
  - Journeys uses the same dialog: its list, a journey's page and the large-screen Journeys.
- [x] Free (MainFree, DeskTodayFree): checked against the boards. There is no Pro chip, and "New journey" leads to `/pro`, which opens "Upgrade to Pro".
- [x] DeskDone renders `/today?done=<id>` from 900px instead of the centred phone column.
- [x] The reminder row of Done and DeskDone has the time button: "8:00 PM" with a chevron, named "Change reminder time, now 8:00 PM".
  - It opens the reminder time dialog: `center={false}` on Done and `center` on DeskDone.
  - The switch works on its own through `useReminderSetting`.
  - The shown hour changes as soon as a save succeeds.
- [x] A journey recorded today on a large screen gets DeskDone's white tile in DeskToday.
- [x] Placeholder `reminder-time-dialog.tsx` with the fixed interface and the required first-line comment.

## Screens

The comparisons ran on 5179 with `$S/port/screens-p6-4.json`, with the shots in `$S/port/shots-p6-4`. `$S` is `/tmp/claude-0/-home-user-speak-30-days/dad4eec4-a19b-543f-aa47-764bf60f53f3/scratchpad`.

The file has 16 entries: the 14 screens and the two rename boards with focus moved off the field. A pixel differs when any channel is off by more than 8.

| Board | Route, account, steps | Components | Differing pixels |
|---|---|---|---|
| Main | `/today`, dev-session-dan, 390×844 | `MainScreen`, `WaitingTile` | 0 (0.00%) |
| MainEmpty | `/today`, dev-session-empty | `MainScreen` | 7 (0.002%) |
| MainMenu | `/today`, "Options for Explain code on camera" | `JourneyOptions`, `JourneyDialogs` | 0 |
| MainDelete | as MainMenu, then "Delete journey" | `JourneyDialogs` (delete) | 0 |
| MainRename | as MainMenu, then "Rename" | `JourneyDialogs` (rename) | 2,328 (0.71%), the focus ring; 0 unfocused |
| MainFree | `/today`, dev-session-free | `MainScreen`, `ProChip` (hidden on Free) | 0 |
| DeskToday | `/today`, dev-session-dan, 1440×900 | `DeskTodayScreen`, `DeskWaitingTile` | 0 |
| DeskTodayEmpty | `/today`, dev-session-empty | `DeskTodayScreen` | 0 |
| DeskTodayMenu | as DeskToday, "Options for Explain code on camera" | `JourneyOptions center` | 0 |
| DeskTodayDelete | as DeskTodayMenu, then "Delete journey" | `JourneyDialogs center` (delete) | 0 |
| DeskTodayRename | as DeskTodayMenu, then "Rename" | `JourneyDialogs center` (rename) | 2,777 (0.21%), the focus ring; 5 unfocused |
| DeskTodayFree | `/today`, dev-session-free, 1440×900 | `DeskTodayScreen` | 0 |
| Done | `/today?done=dev-dan-after-explain`, dev-session-dan-after, 390×844 | `DoneScreen`, `LaterTile`, `ReminderRow` | 0 (1.25% before the change) |
| DeskDone | the same, 1440×900 | `DeskDoneScreen`, `DeskLaterTile`, `DeskWaitingTile`, `ReminderRow center` | 0 (34.26% before) |

Below 900px, `/today` renders `s30 phone only-phone` (Main or Done). From 900px it renders `s30 only-desk` (DeskToday or DeskDone). Today no longer uses `phone-column`.

### Where the app does not show exactly what the board shows
- **The focus ring on the rename field (MainRename 0.71%, DeskTodayRename 0.21%).**
  - The shared `Dialog` moves focus to its first control, which in this dialog is the name field. A focused text field always matches `:focus-visible`, so the kit's ring (`.s30 :focus-visible`, 3px accent at 55%) is drawn around it.
  - The board is static and shows the field unfocused. With focus moved off the field (entries `MainRename-unfocused` and `DeskTodayRename-unfocused`), the screens differ by 0 and 5 pixels.
  - The 5 pixels are anti-aliased edge pixels at a corner of the centred tile, 10 to 14 levels apart.
  - The caret is hidden in screenshots. It sits at the end of the name, with nothing selected.
- **MainEmpty, 7 pixels.** These are the same corner pixels of the black tile that phase 4 reported.
- **Ids.** DeskDone's sample ids `ddn-code` and `ddn-pitch` become `ddn-1` and `ddn-2` by position, as phase 4 did with `dt-code` and `dt-pitch`.
- **Links.**
  - DeskDone's "Watch today's take" (`DeskDayDetail.dc.html` on the board) opens the take, or the day when the take is gone, as Done's link does.
  - "Record Day 4" opens Prep.
  - The tabs lead to `/today`, `/journeys` and `/me`, and the chip to `/pro`. DeskTodayFree's Me tab (`DeskMeFree.dc.html`) is `/me`.
- **The reminder time dialog** is the placeholder. It matches no board; group 6's file replaces it at merge.

## Files outside my ownership
- `app/components/reminder-time-dialog.tsx` is group 6's path. I created the placeholder there as instructed: it has the first-line comment, the interface `{ hour, center, onClose, onSaved }` as a named export `ReminderTimeDialog`, and it saves `reminder_hour` itself. Keep group 6's file at merge.
- No shared file changed: none in `lib/**`, `app/api/**`, `app/components/ui/**`, `app/styles/**`, `app/layout.tsx`, `app/globals.css`, `package.json` or `scripts/**`. I added no layout file and no dependency.

## Behaviours I had to decide (no board draws them)
1. **Opening the rename dialog.** Focus goes into the name field (the shared `Dialog`'s first-control rule), so the name can be typed at once.
   - The caret sits at the end of the name.
   - Enter saves, except while an input method is composing.
   - The field takes 80 characters at most (`maxLength`), as the route allows.
   - `autoComplete="off"` keeps the browser's suggestion list, which no board draws, from appearing.
2. **What Save does.**
   - The same name, ignoring surrounding spaces, closes the dialog without a request.
   - An empty name keeps the dialog open and sends nothing, because no error is drawn.
   - 400 `invalid_name`, a 5xx and a network failure keep the dialog open and log to the console, as a failed delete does.
   - 404 (the journey was deleted elsewhere) closes the dialog and leaves the journey as after a delete: Today reloads, and a journey's own screen goes to `/journeys`. Retrying could never succeed.
   - 401 leads to `/login?next=<current path>`.
   - A second Save while a request runs is ignored.
   - Escape and Cancel close the dialog, and focus returns to the three dots.
3. **After a rename** the screen reloads its data (`router.refresh()`), so every place shows the new name: both Today drawings, the options title, the Journeys list, a journey's page and the large-screen Journeys.
4. **A journey recorded today on a large screen** gets DeskDone's white tile in DeskToday.
   - The tile has no three dots, as DeskDone and Main draw that tile.
   - The waiting journeys keep their three dots, and "New journey" stays.
   - The rare "opens" state (a time zone moved before the start date) uses the same tile with the countdown alone, as the phone does. I checked it by moving the fresh account to UTC−12 locally and then re-seeded.
   - Screenshots: `$S/port/tools-g4/shots/recorded-desktoday-1440.png` and `$S/port/tools-g4/shots/opens-1440.png`.
5. **The reminder row.**
   - Done and DeskDone both render, so they share one switch position and one hour. Widening the window keeps what was changed.
   - The dialog opens at the end of the screen root, where the boards place dialogs.
   - After `onSaved(hour)` the row shows the hour and closes the dialog itself, so the real dialog may or may not call `onClose` as well.
   - The time button works while reminders are off.
   - The shown hour after a save comes from `formatHour`, a pure function with no time zone in it. The server formats the first render.
6. **DeskDone** draws its waiting tile without three dots and has no "New journey", as the board does, and so does Done.

## Tests Status
- Type check: pass (`npx tsc --noEmit`).
- Unit tests: pass (`npx vitest run`: 44 files, 347 tests).
  - `journey-dialogs-view.test.ts` (7 tests) covers the rename rule: trimming, the same name, empty, 81 characters, and agreement with `journeyRenameSchema`. It also covers the meaning of 200, 404, 401, 400 and 5xx.
  - `today-view.test.ts` covers the two layouts, every ignored `?done=` value and the time button's text and name.
- Build: pass (`npm run build`, with `/today` in the route list). The browser chunks with the rename dialog and the reminder row contain no SQL, environment access or secrets.
- Flows: `$S/port/tools-g4/flows-g4.cjs` ran 93 checks in Chromium, all passing (37, 53 and 3 in three runs).
  - **Rename on Today, at 390 and 1440.**
    - The dialog sits at the bottom on the phone and in the centre at 1440. The field holds the name, has focus with the caret at the end, and allows 80 characters. Save is the `btn-air`.
    - Escape and Cancel close it.
    - An empty name and the same name send nothing.
    - A mocked 400 and 500 keep the dialog and the old name.
    - Enter saved the trimmed name (200): both drawings and the options title showed it, and it was renamed back with Save.
    - A mocked 404 closed the dialog and reloaded Today, and a mocked 401 went to `/login?next=%2Ftoday`.
    - A second Save during a slow request was ignored.
  - **Rename from Journeys.** The list and a journey's page at 390, and the large-screen Journeys with a centred dialog, all saved and showed the new name. Each was renamed back.
  - **Free Today.** At both sizes there is no Pro chip and one journey, and "New journey" leads to `/pro` ("Upgrade to Pro"). Rename opens on Free too.
  - **Done and DeskDone.**
    - Each renders in its own root.
    - The time button reads "8:00 PM" with its name, and the switch is "Email reminder", on.
    - The dialog opens at the bottom (phone) or in the centre (DeskDone). Saving 9:00 PM sent `{"reminder_hour":21}` and showed "9:00 PM" at once and after a reload, with focus back on the time button.
    - Cancel and Escape save nothing.
    - The switch saves `{"reminder_enabled":false}`, the large-screen drawing keeps the same state after widening, and a mocked failed save flips it back.
    - The countdown and "Watch today's take" are right. The hour was restored to 8:00 PM.
  - **DeskToday with a journey recorded today.** It shows the white tile without dots, the black tile with dots and "New journey". Main at 390 keeps Done's white tile.
  - **Delete (regression of the shared request code).** The confirmation starts on Cancel, a mocked 500 keeps it open, and a real delete removed the tile.
- Local database: I re-seeded it after the delete and the time zone check, from a copy in `$S/port/reseed-g4`. Names, reminder hour and switch match the seed again.
- Processes: my dev server (PID 26354 on 5179) is stopped and the port is free. No browser of mine is left running.

## Issues Encountered
- The local D1 has no query command (`cf d1 query --local` is not implemented). One-off SQL went through `cf d1 migrations apply --dir … --pattern …`, the same way as the seed.
- Nothing else blocked the work.

## Next Steps
- At merge, keep group 6's `app/components/reminder-time-dialog.tsx`, then open Done's time button once more against group 6's dialog. If group 6 exports `ReminderTimeDialog` other than by name, the import in `today-actions.tsx` changes by one line.
- Journeys (group 5) needs no change: its `JourneyOptions` passes `setStep`, typed by `JourneyDialogStep`, which now includes `"rename"`.

## Unresolved questions
1. Should the rename dialog keep focusing the name field? That shows the kit's focus ring (0.71% and 0.21%). The alternative is to start on Save (`autoFocus`, one attribute), which matches the boards exactly but costs a tap before typing.
2. A journey recorded today still has no three dots on Today, on the phone or now on a large screen, as Done and DeskDone draw that tile. Is that right, given that renaming or deleting it then goes through Journeys until midnight?
3. Is DeskDone's white tile with the countdown alone right for the "opens" state on a large screen?
4. Is it right that a rename answered with 404 closes the dialog and leaves the journey, as a delete does, rather than staying open?
5. An empty name keeps the dialog open with no message. Should an error state be drawn?

Status: DONE_WITH_CONCERNS
Summary: Rename (shared with Journeys), the Free Today, DeskDone and Done's reminder time button are ported. Every screen matches at 0 to 7 pixels except the two rename boards, which differ only by the focus ring of the focused field, and the flows, tsc, vitest and the build pass.
Concerns/Blockers: The rename boards are above 0.1% because of the focus ring (question 1). `reminder-time-dialog.tsx` is a placeholder that group 6's file must replace at merge.
