# Phase 8, group 4 report: Me, Pro and VietQR

All five boards of the group are ported at every prop value, and every comparison of a new board is at 0.00%.
- The earlier screens of the area give the same figures as in phase 6. The five that differ do so only by the app's state: the focus ring, the Free account's data and the live code. Their variants are at 0.00%.
- Every line is drawn with `ErrorLine`. No file outside my list changed.
- The new flows pass: 88 of 88 without a country, and 30 of 30 with `DEV_COUNTRY=VN`.
- The earlier walk `flows-g6.cjs` passes: 81 of 81, and 15 of 15 with VN. Three of its checks asserted the old silent failures, so I updated them (see "Earlier walk").
- `npx tsc --noEmit`, `npx vitest run` (56 files, 457 tests) and `npm run build` pass.

## Phase Implementation Report

### Executed Phase
- Phase: phase-08-approved-states, group 4 (port 5180)
- Plan: `plans/261130-0605-port-redesign-to-web`
- Branch: `worktree-agent-abb2e3737c4b9059a`. It started at `64a84f3`, an ancestor of `556168b`, so I fast-forwarded it to `556168b` before any work. It is not pushed or merged.
- Last feature commit: `84abd1c`. The commit of this report follows it.
- Status: completed

### Commits
1. `cca6c0a` feat(me): ask for a cleared profile field and show a failed save
2. `d8feb69` feat(me): show when the reminder time did not save
3. `f19b7cf` feat(pro): show when the payment page could not open
4. `84abd1c` feat(vietqr): offer Try again when the order cannot be created
5. docs(plans): this report

### What I built
**The profile dialog** (`me-profile-dialog.tsx`, with its rules in `me-view.ts`) draws MeEditProfileError on Me and DeskMe.
- **A cleared field:**
  - Save sends nothing. It draws "Name is empty. Fill it in, then save." (or Work, Audience, Goal) right under the field.
  - The field gets `aria-invalid="true"` and `aria-describedby="pf-<field>-error"`.
  - Typing in the field removes its line and both attributes.
- **A failed save:** the dialog stays open with what was typed, and "Your profile didn’t save. …" sits above Save.
- New rules in `me-view.ts`: `PROFILE_FIELDS` (the keys and labels in order), `clearedProfileFields(saved, edited)` and `emptyFieldMessage(label)`.

**The reminder time dialog** (`reminder-time-dialog.tsx`)
- A failed save keeps the dialog open on the picked hour, with "The new time didn’t save. …" above Save.
- Me, DeskMe, Done and DeskDone open this same dialog, so all four show the line. `today-actions.tsx` is unchanged.

**Pro** (`pro-plans.tsx`, `pro-screen.tsx`, `app/pro/page.tsx`, `pro-view.ts`)
- ProError and DeskProError, with and without `vietnam`: "We couldn’t open the payment page. …" sits above Go Pro (and Pay by VietQR) in both sizes when either of these cannot open:
  - the card checkout;
  - for a card subscriber, the billing portal that Go Pro opens after the checkout answers 409.
- **"Manage" on Me** (`me-actions.tsx`) now falls back to `/pro?portal=failed`.
  - The Pro page reads the query on the server (`portalFailedFromQuery`).
  - `ProPeriod` shows the line at once and takes the query out of the address with `history.replaceState`, using `withoutPortalFailure`. vinext patches this call as Next.js does and keeps its router state.
- **Pricing** is unchanged. A failed checkout there still opens plain `/pro`, which shows no line.

**VietQR** (`vietqr-payment.tsx`, `vietqr-screen.tsx`, the new `vietqr-order.ts`)
- When the order cannot be created, the tile becomes "No VietQR code" with VietQRError's crossed-out glyph. The amount and the term stay.
- The line and a blue "Try again" (`btn-air`) take the place of the transfer note, the waiting status and the steps.
- "Try again" asks for the order again, one request at a time. Once an order arrives, the screen shows the code, the note, the status and the steps as before.
- `vietqr-order.ts` holds `asOrder`, which moved from `vietqr-payment.tsx`, and the new `orderExit(status)`.
- `app/styles/adapt/account.css` gives the glyph its 44px size on the large screen (see decision 9).

### Screens
Comparisons use `$S/port/compare.cjs` and my list `$S/port/screens-p8-g4.json`, which has 32 entries.
- Failures come from `init` stubs on `fetch`.
- The entries marked `"vn": true` need a server started with `DEV_COUNTRY=VN`. I ran them by name on that server and the others on a server without a country.
- All figures below come from the committed code.

**New boards**

| Board, props | Route, account, how the state is reached | Result |
|---|---|---|
| MeEditProfileError, `reason` empty | `/me`, dan: Edit, Work cleared, Save | 0.00% |
| MeEditProfileError, `reason` failed | `/me`, dan, PATCH `/api/persona` stubbed to 500: Name changed, Save, Name typed back to "Dan" | 0.00% |
| MeReminderTimeError | `/me`, dan, POST `/api/preferences` stubbed to 500: time button, 9:00, Save | 0.00% |
| ProError, `vietnam` false | `/pro`, free, checkout stubbed to 502: Go Pro | 0.00% |
| DeskProError, `vietnam` false | the same at 1440 | 0.00% |
| ProError, after "Manage" on Me | `/me`, dan, portal stubbed to 502: Manage, which leads to Pro | 0.00% |
| DeskProError, after "Manage" on Me | the same at 1440 | 0.00% |
| ProError, `vietnam` true (VN) | `/pro`, free, checkout stubbed to 502: Go Pro (390×1479, the board's height) | 0.00% |
| DeskProError, `vietnam` true (VN) | the same at 1440 | 0.00% |
| VietQRError (VN) | `/pro/vietqr?plan=yearly`, free, order stubbed to 500 | 0.00% |

**Earlier screens of the area.** The figures are the same as in phase 6 and as my baseline before any change.

| Board | Result |
|---|---|
| Me, MeReminderTime, DeskMe, DeskMeReminderTime | 0.00% each |
| MeEditProfile / DeskMeEditProfile | 0.71% / 0.21%: the focus ring on Name; 0.00% / 0.00% without it |
| MeFree / DeskMeFree | 0.35% / 0.09%: the Free account's data; 0.00% / 0.00% with the board's sample values |
| Pro, DeskPro | 0.00% each |
| Done, DeskDone (the reminder row) | 0.00% each |
| ProVietnam, DeskProVietnam (VN) | 0.00% each |
| VietQR / DeskVietQR (VN) | 0.79% / 0.23%: the live code and note; 0.00% / 0.00% masked, as before |

The board-less large-screen error state of VietQR is in `$S/port/shots-p8-g4/DeskVietQRError-undrawn.app.png` (1440) and `…-undrawn-900.app.png` (900).

### Flows
**`$S/port/flows-p8-g4.cjs`, without a country: 88 of 88.**
- **Profile on the phone:**
  - A cleared Work sends no request. Its line is right under the field, with the board's words, `role="alert"` and the `notice lg-alert` classes, and it describes the field.
  - Typing removes the line and the attributes.
  - Name, Audience (spaces only) and Goal cleared together give three lines, each under its own field. Typing in Name removes only Name's line.
  - With every field back as saved, Save closes the dialog without a request.
  - With PATCH failing, the request is sent once, the line sits above Save, the dialog keeps the typed name, and Me keeps "Dan".
  - Typing keeps the failed line. A failed retry sends one more request and keeps one line.
  - A later Save with a cleared field shows that field's line instead.
  - Once the save goes through, the dialog closes. The seed's name was then restored.
- **Profile on the large screen:** the dialog is centred, and a cleared Goal gets its line with no request. Cancel drops the line.
- **Time on Me and on Done, at both sizes:**
  - A failed save shows the line above Save, keeps PM and 9:00 picked, and leaves the time behind at 8:00 PM.
  - Picking another hour keeps the line. A failed retry keeps one line.
  - Cancel closes the dialog, and a reopened dialog has no line.
  - On Me, a save that goes through closes the dialog, and 8:00 PM was restored.
- **Pro on the phone and the large screen (free):** there is no line before Go Pro. After it, the line sits above Go Pro, one checkout request is sent and the page stays on `/pro`. A retry keeps one line, and the other size shows the line too.
- **Pro for a card subscriber (dan):** the checkout answers 409, the portal is asked for once and fails, and the line shows.
- **Manage, at both sizes:**
  - The portal is asked for once. Pro then opens with the line above Go Pro, and the address reads `/pro`.
  - A reload shows Pro without the line. Back leads to Me.
- **Pricing:** a failed checkout opens `/pro` without the line.

**`flows-p8-g4.cjs` with `VN=1`: 30 of 30.**
- **ProError with VietQR, at both sizes:** the line sits above Go Pro and Pay by VietQR.
- **VietQRError, on the phone (a 500) and the large screen (a dropped connection):**
  - One order request is sent. The tile becomes "No VietQR code" with a 44px glyph in its middle. The amount and the term stay.
  - The line comes first, then a blue Try again. There is no note, status or steps.
  - On the large screen, the code (320px) is on the left, and the line and Try again are at the top of the right column.
  - Three quick clicks on Try again, with an 800 ms answer, send one request, and the error stays.
  - A retry that goes through shows the code image, the note, "Waiting for payment" and the three steps.

**Earlier walk.** `flows-g6.cjs` passes 81 of 81 without a country and 15 of 15 with VN. Before the run without a country, I reseeded with a renamed copy of the seed and set the fresh account's `reminder_token` to `g6-flow-token`.
- Three of its checks asserted the behaviour that this phase replaces: the dialogs failing "with no message", and a cleared field sent and refused with a 400. I changed only those three checks, so that they assert the approved lines instead:
  - profile: "a cleared field is not sent, and the dialog stays open with the line under it";
  - profile: "a failed save keeps the dialog open, with the line above Save";
  - time: "a failed save keeps the dialog open on the picked hour, with the line above Save".
- The original is in `$S/port/p8-g4-tools/flows-g6.before-p8-g4.cjs`, and the diff in `$S/port/p8-g4-tools/flows-g6.p8-g4.diff`.

### Files outside my list
None. `vietqr-order.ts` and its test match `vietqr-*.ts(x)`. `pro-billing.ts` (only its header comment changed) matches `pro-*.ts(x)`. I did not change the screen styles, `globals.css`, `ErrorLine`, `today-actions.tsx` or the canvas. I left the phase file alone, because the other groups share it.

The scratch files I wrote or changed:
- `$S/port/screens-p8-g4.json`, generated by `$S/port/p8-g4-tools/make-screens.py`;
- `$S/port/flows-p8-g4.cjs`;
- `$S/port/flows-g6.cjs`, the three checks above;
- in `$S/port/p8-g4-tools/`: `board-height.cjs`, `shoot-desk-vietqr-error.cjs` and `manage-history.cjs`.

### Behaviours I had to decide
1. **Which field is empty.**
   - A field counts as empty when its trimmed value is empty and the saved value was not. These are exactly the fields Save would send empty, which the server refuses.
   - Spaces alone count as empty.
   - A field that was already empty and stays so is not sent, so it gets no line.
   - Every cleared field gets its own line, not only the first.
2. **Focus.** After a Save with a cleared field, focus stays on Save. Moving it to the field would draw the field's focus ring, which the board does not show. The line's `role="alert"` and the field's `aria-describedby` tell a screen reader.
3. **What removes a line.**
   - Typing removes an empty field's line.
   - A failed line stays while the person types or picks another hour, as the boards' logic keeps it, until Save succeeds or the dialog closes.
   - A later Save that finds a cleared field shows that field's line instead of the failed line.
4. **A repeated failure.** Each failed retry draws the line afresh, so that a screen reader announces it again. The line is keyed by a counter, and nothing changes on screen.
5. **What counts as a failure on Pro.**
   - Any checkout answer that does not lead away from the page shows the line: a server error, a network error, an unusable address, or 503 when Polar is not configured.
   - For a card subscriber, the checkout answers 409 and the portal that Go Pro then opens fails, which shows the line too.
   - 401 still sends the person to sign in.
6. **The query from Manage.**
   - Manage now opens `/pro?portal=failed`, which Pro reads on the server and then removes from the address.
   - A reload or a new visit shows Pro without the line.
   - Back and Forward restore the screen as it was, line included, because the router restores its history entries. I checked this with `manage-history.cjs`.
7. **What counts as a failure on VietQR.** Any answer without an order is a failure, except these, which keep their old behaviour:
   - 401 still leads to sign-in;
   - 403 and 409 still lead back to Pro.

   This includes 400, 500, 503 (SePay not configured), a dropped connection and a body without an order.
8. **Try again while a request is out.** The error state stays as drawn, with no busy state, and further clicks do nothing. A failed retry keeps the error.
9. **VietQR on a large screen (no board).**
   - Where DeskVietQR has the note, the status and the steps (the top of the right column), it now has the line and "Try again". The code tile, with the glyph, and the amount stay on the left.
   - At 900px and below, the large-screen layout has one column, so the line follows the amount as on the phone.
   - The glyph has no large-screen rule among the screen styles, so it would be a 20px icon. `account.css` gives it the phone's 44px size, colour and stroke.
10. **Ids.** The board's input id `pf-work-empty` only switches its own state. The app keeps `pf-work` and uses the board's `pf-work-error` for the line, with the same pattern for every field.

### Tests Status
- Type check: pass (`npx tsc --noEmit`).
- Unit tests: pass (`npx vitest run`: 56 files, 457 tests). New tests:
  - `me-view.test.ts`, 7 new (24 in the file): which field is empty, spaces, several fields, fields already empty, agreement with `profileChanges`, and the wording of every field's line;
  - `pro-view.test.ts`, 5 new (16 in the file): the address Me opens, reading the query (first value only), no line for pricing or a Polar return, and removing the query while keeping the path, the rest of the query and the hash;
  - `vietqr-order.test.ts`, 6 tests in a new file: reading an order, refusing a code that is not https or an answer without an order, and which statuses lead to sign-in, to Pro or to VietQRError.
- Build: pass (`npm run build`). It gave only the framework's sourcemap notices.

### Issues Encountered
- The worktree started on `64a84f3` instead of `556168b`. Its branch was an ancestor, so a fast-forward was enough.
- The compare log lists the stubbed failures' own `console.error` lines and Done's script prefetch 503s (there is no AI key). Both are expected.
- Processes:
  - Only my dev server ran on 5180, from this worktree.
  - I restarted it for `DEV_COUNTRY=VN` and back, and once more with VN for the large-screen screenshot.
  - It is stopped now, with no process of mine left.
- The local database was reseeded twice from renamed copies of the seed. The copies were deleted.

### Next Steps
- The orchestrator can merge this branch. No shared file changed.
- `run-all-flows.sh` runs the updated `flows-g6.cjs`. On a merged app that includes this branch it should pass. Before the merge, its three updated checks will fail.

### Unresolved questions
1. **Over-long profile values.** The server refuses a Name over 80 characters and a Work, Audience or Goal over 300. The dialog then shows "Your profile didn’t save. Check your connection, then try again.", which blames the connection. Should the fields get an invisible `maxLength`, or should a drawn state say "too long"?
2. **A session that ended in Me's dialogs.** A 401 shows the failed line. Pro and VietQR send the person to sign in instead. Should the dialogs do the same, which would lose the edit?
3. **VietQR on a large screen.** Is the line with "Try again" at the top of the right column right, or should DeskVietQR get its own error board?
4. **Back and Forward after Manage.** Forward to Pro shows the line again (a router restore). Is that acceptable, or should the line be shown only once per visit, whatever the history does?

Status: DONE_WITH_CONCERNS
Summary: MeEditProfileError (empty, failed), MeReminderTimeError (on Me, DeskMe, Done and DeskDone), ProError and DeskProError (with and without VietQR, and after Manage on Me) and VietQRError with Try again are ported. All ten new comparisons are at 0.00%, and the earlier screens of the area match as before. The new flows (88/88, 30/30), the earlier walk (81/81, 15/15), tsc, vitest and the build pass.
Concerns/Blockers: Three checks of `flows-g6.cjs` asserted the replaced silent failures, so I updated them. The board-less large-screen VietQR error layout and four smaller behaviours are open questions.
