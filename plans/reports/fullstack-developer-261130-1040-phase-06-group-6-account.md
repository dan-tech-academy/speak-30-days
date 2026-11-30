# Phase 6, group 6 report: Me, Pro and the rest

Every board of the group is ported, and the four screens of phase 4 still match.
- Of the 22 comparisons of boards and states, 17 are below 0.1%: 16 at 0.00% and DeskMeFree at 0.09%.
- The other five differ only by the app's state, not the markup:
  - **Edit profile (phone and large screen):** the focus ring on Name.
  - **Free Me (phone):** the Free account's own email and storage figures.
  - **VietQR (both sizes):** the live code and transfer note.
- Six more entries set those values to the board's (no focus, the board's sample values, or the masked code). All six, including DeskMeFree's, are at 0.00%.
- The speaker profile needed one additive API change, in its own commit: `PATCH /api/persona` saves the fields one by one.
- The flows pass: 81 of 81 checks without a country and 15 of 15 with `DEV_COUNTRY=VN`.
- `npx tsc --noEmit`, `npx vitest run` (45 files, 357 tests) and `npm run build` pass.

## Phase Implementation Report

### Executed Phase
- Phase: phase-06-approved-gaps, group 6 (port 5180)
- Plan: `plans/261130-0605-port-redesign-to-web`
- Branch: `worktree-agent-a98906594315fe443`, fast-forwarded to `b177252` before any work. It is not pushed or merged.
- Status: completed

### Commits
1. `56dc6c6` feat(api): change speaker profile fields one by one with PATCH /api/persona (outside my ownership, see below)
2. `f8b618a` feat(me): add the reminder time dialog of MeReminderTime
3. `4d8c163` feat(me): port DeskMe, the profile and time dialogs and the Free membership
4. `242de34` feat(pro): port DeskPro, DeskProVietnam and DeskVietQR
5. `2946b2f` feat: port NotFound and DeskNotFound to the 404 page
6. `41b996b` feat(unsubscribe): port Unsubscribe and DeskUnsubscribe

### Screens
Comparisons were made against canvas version 37 with `$S/port/compare.cjs`, using my entries in `$S/port/screens-p6-6.json`.

| Board | Route, account | Result |
|---|---|---|
| Me | `/me`, dan | 0.00% |
| MeEditProfile | `/me` after "Edit", dan | 0.71%; 0.00% without the focus ring |
| MeReminderTime | `/me` after the time button, dan | 0.00% |
| MeFree | `/me`, free | 0.35%; 0.00% with the board's email and storage |
| DeskMe | `/me` at 1440, dan | 0.00% |
| DeskMeEditProfile | `/me` at 1440 after "Edit", dan | 0.21%; 0.00% without the focus ring |
| DeskMeReminderTime | `/me` at 1440 after the time button, dan | 0.00% |
| DeskMeFree | `/me` at 1440, free | 0.09%; 0.00% with the board's email and storage |
| Pro | `/pro`, free | 0.00% |
| DeskPro | `/pro` at 1440, free | 0.00% |
| ProVietnam (`DEV_COUNTRY=VN`) | `/pro`, free | 0.00% |
| DeskProVietnam (`DEV_COUNTRY=VN`) | `/pro` at 1440, free | 0.00% |
| VietQR (`DEV_COUNTRY=VN`) | `/pro/vietqr?plan=yearly`, free | 10.12%; 0.00% masked |
| DeskVietQR (`DEV_COUNTRY=VN`) | `/pro/vietqr?plan=yearly` at 1440, free | 3.91%; 0.00% masked |
| NotFound, signed in and signed out | any unknown address | 0.00% and 0.00% |
| DeskNotFound, signed in and signed out | any unknown address at 1440 | 0.00% and 0.00% |
| Unsubscribe, asking and done | `/unsubscribe?token=…` | 0.00% and 0.00% |
| DeskUnsubscribe, asking and done | `/unsubscribe?token=…` at 1440 | 0.00% and 0.00% |

The variants without the focus ring (`-nofocus`), with the board's sample values (`-sample`) and masked (`-masked`) are separate entries in the same file. The Vietnam entries need a server started with `DEV_COUNTRY=VN`.

**Me** (`/me`)
- Components:
  - `app/me/page.tsx` is unchanged: `loadMe`, then `meScreenView`.
  - `app/components/me-screen.tsx` is now one client component. It holds the profile, the reminder hour, the switch and the open dialog, and renders the phone markup (`only-phone`) and DeskMe (`only-desk`).
  - `me-profile-dialog.tsx` is the speaker profile dialog.
  - `me-actions.tsx` holds the switch, Manage and Sign out.
  - `me-view.ts` holds the strings, which are formatted on the server, the heading, and the PATCH body. It has tests.
- Shared blocks: `AppBar`, `TopNav`, `TabBar`, `ProChip` (it reads the session), `Meter`, `Dialog` and the icons.
- **Edit** opens the speaker profile dialog. **The time button** opens `ReminderTimeDialog`.
  - Each dialog opens in the markup whose button was pressed: at the bottom on the phone, in the middle on a large screen.
  - A saved profile or hour shows at once in both sizes.
- **Free:** "Free" with "Go Pro" (a link to `/pro`), the 1 GB quota, and no chip in the bar.

**The reminder time dialog** (`app/components/reminder-time-dialog.tsx`, with `reminder-time.ts` and its tests)
- It has exactly the agreed interface: `<ReminderTimeDialog hour center onClose onSaved />`, a named export.
- It draws "Remind me at", the AM/PM `Seg` and the twelve hours in `.scale.rt-hours`, with Save and Cancel.
- Save sends `POST /api/preferences { reminder_hour }`, then calls `onSaved(hour)`; the caller closes the dialog.
- A failed save keeps the dialog open, with no message.
- Its `.rt-hours` and `.confirm-tile .scale` rules are in `me-*.css` and `desk-me.css`. Those files are scoped to `.s30.phone` and `.s30:not(.phone)`, which together cover every screen root, so Done gets the rules too.

**Pro** (`/pro`)
- Components:
  - `pro-screen.tsx` (server) holds both markups, the comparison of each size and the questions.
  - `pro-plans.tsx` (client) has three parts:
    - `ProPeriod` holds the period, the Polar return check and Go Pro, once for both sizes.
    - `ProPrice` draws the price for each size.
    - `ProActions` draws the actions and the terms.
- From 900px:
  - The title, switch, price, actions and terms are on the left; the comparison and questions are on the right.
  - The bar has the back link to Me and no tabs.
  - The comparison has no line breaks and wider columns, as DeskPro draws it.

**VietQR** (`/pro/vietqr`)
- Components:
  - `vietqr-screen.tsx` (server) holds both markups.
  - `vietqr-payment.tsx` (client) has three parts:
    - `VietQrPayment` creates the order once for both sizes and checks it every 5 s.
    - `VietQrCode` is the code tile.
    - `VietQrNote` is the transfer note of each size.
- From 900px, the code (320px) and the amount are on the left. The transfer note, the waiting status and the steps are on the right.

**404** (`app/not-found.tsx`)
- It is a server component and reads the session.
- It shows the black tile under a bar with only the brand, and one action:
  - signed in: "Go to Today", to `/today`;
  - signed out: "Go to 30speaks.app", to `/`.
- There is no 404 figure. The status is 404, and the title "Page not found".

**Unsubscribe** (`/unsubscribe`)
- `app/unsubscribe/page.tsx` reads the token on the server. `unsubscribe-screen.tsx` (client) holds both markups.
- It asks "Turn off reminders?" first. The button sends the same request as before: `POST /api/reminders/unsubscribe?token=…`.
- The page then shows "Reminders are off." alone (`role="status"`), without the address.

### Where the app cannot show the board
1. **Focus in the profile dialog.** The shared `Dialog` moves focus to the first control on opening, as a modal dialog must. In the profile dialog that is the Name field, and the kit draws its focus ring there; the board shows no focus. This is all of the 0.71% (phone) and 0.21% (large screen). The time dialog focuses AM, which shows no ring after a click.
2. **Free Me with the Free account.** The seeded Free account has its own data:
   - its email is free@example.com;
   - it has 12 takes: 265.4 MB of 1 GB, a 26% fill.

   The board shows Dan's dan@example.com and "312 MB of 1 GB" at 31%. With those two values set to the board's, MeFree and DeskMeFree are at 0.00%.
3. **VietQR.**
   - The tile holds the live code from img.vietqr.io, now the square `qr_only` image.
   - The note is the order's real reference ("S30" and 10 characters).
4. **States no board draws.** None of them adds UI, and each is listed under the decisions below:
   - a refused or failed profile save;
   - a person without a speaker profile;
   - a failed reminder time save;
   - a failed unsubscribe;
   - an unsubscribe address without a token.

### Files outside my ownership
All of these are in commit `56dc6c6`, which holds only this change.
- `app/api/persona/route.ts`: a new `PATCH` handler.
  - Body: one or more of `{ display_name, profession, audience, goals }`.
  - Answers: 200 `{ ok }`; 400 `invalid_persona`; 401 `unauthorized`; 404 `persona_not_found` when setup has not written a profile yet.
  - `GET` and `PUT` are unchanged.
- `lib/schemas.ts`: `personaUpdateSchema`, `PersonaUpdate`, `MAX_PROFILE_NAME_LENGTH` (80) and `MAX_PROFILE_TEXT_LENGTH` (300).
  - The schema is strict and partial, needs at least one field, and trims every value.
  - A value must not be empty, and there can be 1 to 10 goals.
- `lib/persona-update.ts` (new): `updatePersona(db, userId, fields, at)`. It runs one `UPDATE … json_set(…)` that changes only the given fields of `profile_json` and leaves the rest of the profile and `raw_text` alone. It returns false without a profile.
- Tests:
  - `lib/schemas.test.ts`: 2 new tests.
  - `lib/persona-update.test.ts` (new): 5 tests, on the real migrations and seed.
- **Why:** `PUT /api/persona` replaces the whole profile and needs all 12 fields. The dialog edits four of them, which `loadMe` reads:
  - Name is `display_name`;
  - Work is `profession`;
  - Audience is `audience`;
  - Goal is the `goals` list, joined with ", ".

No other shared file changed: no style, `ui/` block, layout, package or script. `app/styles/adapt/account.css` needed no rule.

### Behaviours I had to decide
1. **Fields of the profile dialog.**
   - Save sends only the fields that changed, trimmed. With nothing changed, it closes without a request.
   - A changed Goal line becomes the profile's only goal. An unchanged line keeps the stored list as it is, for example a profile with two goals.
   - The text that the profile was made from (`raw_text`) is kept.
2. **Empty or over-long values.**
   - The server refuses an empty Name, Work, Audience or Goal, because setup requires these answers. It also refuses values longer than 80 or 300 characters.
   - The dialog then stays open with no message, as for any failed save, because no board draws a validation state.
3. **No profile yet.** This happens to someone who left setup before it wrote the profile.
   - Me shows "Your account" and empty rows, as before.
   - Edit opens empty fields, and a save answers 404 and leaves the dialog open.
   - The old account page linked such a person to setup instead.
4. **The time dialog's Save** always sends the hour, even when it is unchanged. The interface promises a save before `onSaved`.
5. **Both sizes share their state:**
   - the profile, the hour and the switch on Me;
   - the period on Pro;
   - the order on VietQR.

   A resize across 900px shows the same state, and the order is created once. A dialog opens in the markup whose button was pressed.
6. **Unique ids.** Both markups are on the same page, so the large-screen ids get a prefix:
   - DeskMe: `dme-profile`, `dme-remind` and `dme-plan`;
   - DeskNotFound: `dnf-title`;
   - DeskUnsubscribe: `dun-title` and `dun-done`.

   The boards repeat the phone ids, and the phone markup keeps them.
7. **Storage fill.**
   - The share now rounds up: 31% for 312 MB of 1 GB, as MeFree draws it. Pro's 1% is unchanged.
   - The Free fill has no 6px minimum, as MeFree draws it; Pro keeps its minimum.
8. **Free.** Any account that is not on Pro gets the Free membership, including a member whose Pro has ended.
9. **Unsubscribe.**
   - Without a token the button is disabled, as before; the kit draws a disabled button the same.
   - While a request is out, more clicks are ignored, and the old "Updating…" label is gone.
   - A failed request keeps the question, with no message.
   - The token is now read on the server, not in the browser after the page loads.
10. **Titles.** The 404 page is "Page not found", and Unsubscribe "Turn off reminders"; each comes from its board's `<title>`.
11. **Reminder time label.** After a change, the client writes the label with the pure `formatHour`. It is the hour of the day in the account's zone, so no conversion is needed.

### Tasks Completed
- [x] Fast-forward to `b177252`; local stack with the placeholder `.dev.vars`, the migrations and the seed
- [x] Reminder time dialog with the fixed interface
- [x] Edit profile dialog, with the additive `PATCH /api/persona` and its tests in their own commit
- [x] DeskMe, DeskMeEditProfile, DeskMeReminderTime, DeskMeFree, MeEditProfile, MeReminderTime, MeFree and Me's buttons
- [x] DeskPro, DeskProVietnam, DeskVietQR; Me, Pro, ProVietnam and VietQR still match
- [x] NotFound and DeskNotFound in `app/not-found.tsx`
- [x] Unsubscribe and DeskUnsubscribe, with the confirmation first and the old token logic
- [x] Comparisons, flows, tsc, vitest and build

### Tests Status
- Type check: pass (`npx tsc --noEmit`).
- Unit tests: pass (`npx vitest run`: 45 files, 357 tests). New or rewritten:
  - `lib/persona-update.test.ts` (5) and `lib/schemas.test.ts` (2 new);
  - `app/components/reminder-time.test.ts` (3);
  - `app/components/me-view.test.ts` (17, rewritten for the new view).
- Build: pass (`npm run build`).
- Flows: `$S/port/flows-g6.cjs`, in Chromium on the local stack.
  - **Without a country: 81 of 81.**
    - Editing the profile on the phone:
      - the fields start from the saved values, and focus is on Name;
      - Cancel and Escape close it;
      - Save sends `{"display_name":"Daniel","goals":["Product demos"]}`, the screen updates at once, and a reload keeps the change;
      - a cleared field gets a 400, and a 500 is simulated; in both cases the dialog stays open, with no message;
      - the seed's values were then restored.
    - The time dialog, on the phone and on a large screen:
      - it opens at the bottom or in the middle;
      - it shows PM and 8:00, with 12 hours;
      - AM and 7:00 send `{"reminder_hour":7}`, and the label reads "7:00 AM" in both sizes and after a reload;
      - a simulated 500 keeps it open;
      - 8:00 PM was then restored.
    - DeskMe:
      - the column positions are right;
      - Save with no change sends no request;
      - the switch is shared by both sizes.
    - Free Me at both sizes: "Free", Go Pro to `/pro`, no chip, "of 1 GB", no stub.
    - Pro on a large screen:
      - the columns are right, with the back link only;
      - there is no VietQR;
      - Monthly switches the price and the terms;
      - Go Pro sends `{"plan":"monthly"}`;
      - `/pro/vietqr` leads to `/pro`.
    - 404, signed in and signed out at both sizes: status 404, the brand only, the action and its target.
    - Unsubscribe:
      - it asks first;
      - a simulated failure keeps the question;
      - the button sends the token, then "Reminders are off." appears and the account's reminders are off;
      - the large screen behaves the same;
      - without a token the button is disabled.
  - **With `DEV_COUNTRY=VN`: 15 of 15.**
    - The Pay by VietQR link follows the period.
    - The VietQR price, the prepaid sentence and the question show.
    - One order request serves both sizes.
    - The large-screen columns are right, and the code tile is 320px.
    - The monthly amount and term are "500,000₫" and "Pro for 1 month".
    - Copy puts the note on the clipboard, and the order is checked.
    - The back link leads to Pro.
    - The phone shows the yearly order.
    - Dan, a card subscriber, gets no VietQR, and `/pro/vietqr` sends him to `/pro`.

### Issues Encountered
- `cf d1 query --local` has no local mode. For the unsubscribe flow I set a known reminder token on the fresh account with a one-off SQL file, applied like the seed. I then re-applied a renamed copy of the seed, so my local data matches the seed again.
- The 404 entries log the page's own 404 status as a console line; that is expected.
- Processes: only my dev server ran on 5180. I restarted it once for `DEV_COUNTRY=VN` and once back, and stopped it before this report. No browser of mine is left running.

### Next Steps
- The orchestrator can merge this branch.
  - The only shared files are in commit `56dc6c6`.
  - `reminder-time-dialog.tsx` replaces group 4's placeholder; its import is `{ ReminderTimeDialog }` from `./reminder-time-dialog`.
- `$S/port/screens-p6-6.json` holds 28 entries. ProVietnam, DeskProVietnam and the VietQR entries need a server started with `DEV_COUNTRY=VN`.

### Unresolved questions
1. **Free seed.** Should the seeded Free account match the MeFree board, so that MeFree compares at 0.00% without the sample entry? The board draws dan@example.com and 312 MB; the account has free@example.com and 265.4 MB. Or should the board use the Free account's values?
2. **Empty profile fields.** Should a cleared or over-long field show a message? It needs a drawn state; for now the dialog stays open silently.
3. **No profile yet.** For a person without a speaker profile, should Me send them to setup? Or should `PATCH /api/persona` create the profile from the four fields, which would let them skip setup's About step?
4. **Goal.** Is it right that one Goal line saves as one goal, when the profile stores a list?
5. **Ids.** Are the prefixed ids of the large-screen markups (`dme-`, `dnf-`, `dun-`) acceptable? The boards repeat the phone ids, which cannot both be on one page.
6. **Storage fill.** Is rounding the storage share up acceptable? It is the rule that gives both drawn fills: 1% for 312 MB of 50 GB, and 31% for 312 MB of 1 GB.

Status: DONE_WITH_CONCERNS
Summary: All 15 boards of group 6 are ported, and Me, Pro, ProVietnam and VietQR still match. 17 of 22 comparisons are below 0.1%; the other five differ only by the focus ring, the Free account's data and the live QR (0.00% once set to the board's values). The flows, tsc, vitest and the build pass.
Concerns/Blockers: One additive API change outside my ownership (`PATCH /api/persona`, commit `56dc6c6`). Several undrawn states and the Free seed's sample data are listed as questions.
