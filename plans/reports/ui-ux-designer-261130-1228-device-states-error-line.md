# Device states and the shared error line: 13 new artboards

Date: 2026-11-30. Canvas folder: `$S/canvas/project/` (S = the session scratchpad). Proposals approved by the owner on 2026-11-30; these boards are the drawings to approve before the build.

## Outcome

There are 13 new boards: 4 for a missing or busy camera and 9 for the shared error line. Each one duplicates its existing board with the state added. Every default view passes the copy check, the rules audit, the contrast audit and the eyebrow scan. So does every other prop value, run through the same tools with the props applied. No board overflows, and each `$preview` equals its natural size. The error line has the same computed style in all 11 places it appears, and it matches the original line on `LoginCodeError`.

## Boards

Phone boards are 390 wide; large-screen boards are 1440 wide and fluid. The column "new strings" lists strings that the design plan does not list; everything else is copied from the base board.

| Board file | Size | Props | Screen and state | New strings |
|---|---|---|---|---|
| `OnbCheckNoDevice.dc.html` | 390×844 | `reason`: `missing` (default), `busy` | 05 Device check, from `OnbCheckBlocked`: no camera, or the camera is in use. "Try again" and the Video / Audio only switch are kept. | missing: "No camera found." and "Connect one, then try again."; busy: "Your camera is in use." and "Close the other app, then try again." |
| `DeskOnbCheckNoDevice.dc.html` | 1440×900 | `reason` as above | Device check on a large screen: `DeskOnbCheck` in its blocked state, duplicated, because `DeskOnbCheckBlocked` only imports it | the same four |
| `StudioNoDevice.dc.html` | 390×844 | `reason` as above | 09 Record, from `StudioBlocked`. "Try again" and the close button are kept; there is no audio choice here. | the same four |
| `DeskStudioNoDevice.dc.html` | 1440×900 | `reason` as above | Record on a large screen, from `DeskStudioBlocked` | the same four |
| `LoginEmailError.dc.html` | 390×844 | `reason`: `invalid` (default), `unsent` | 01 Sign in, email step, from `Login`. The line sits under the Email field, above "Send sign-in code". With `invalid` the field holds "dan@example". After a click the board works as `Login`. | "That email address isn’t valid. Check it, then try again."; "We couldn’t send the code. Try again in a minute." |
| `DeskLoginEmailError.dc.html` | 1440×900 | `reason` as above | Sign in on a large screen, from `DeskLogin` | the same two |
| `MainRenameError.dc.html` | 390×844 | `reason`: `empty` (default), `failed` | 07 Today, the rename dialog, from `MainRename`. The line sits under the name field, above Save. | "The name is empty. Type one, then save."; "The new name didn’t save. Check your connection, then try again." |
| `MeEditProfileError.dc.html` | 390×844 | `reason`: `empty` (default), `failed` | 21 Me, the speaker profile dialog, from `MeEditProfile`. `empty` empties Work and puts the line directly under that field; `failed` puts it above Save. | "Work is empty. Fill it in, then save."; "Your profile didn’t save. Check your connection, then try again." |
| `MainDeleteError.dc.html` | 390×844 | none | 07 Today, the delete confirmation, from `MainDelete` (duplicating `Main`, which it imports). The line sits between the note and "Delete journey". | "We couldn’t delete the journey. Check your connection, then try again." |
| `MeReminderTimeError.dc.html` | 390×844 | none | 21 Me, the reminder time dialog, from `MeReminderTime`. 9:00 PM was picked and did not save, so the row behind still reads 8:00 PM. | "The new time didn’t save. Check your connection, then try again." |
| `ProError.dc.html` | 390×**1282** | `vietnam` (boolean, default false, kept from `Pro`) | 22 Upgrade to Pro, from `Pro`: the card checkout or the billing portal did not open. The line sits above "Go Pro". | "We couldn’t open the payment page. Check your connection, then try again." |
| `DeskProError.dc.html` | 1440×900 | `vietnam` as above | Upgrade to Pro on a large screen, from `DeskPro` | the same line |
| `VietQRError.dc.html` | 390×844 | none | 24 VietQR, from `VietQR`: the order could not be created, so there is no code. | "We couldn’t create the code. Check your connection, then try again."; the button "Try again"; the accessible name "No VietQR code" |

Suggested index entries (the orchestrator owns `canvas.json`):

- Titles:
  - "Device check, no camera or camera in use", with ", large screen" for the large board
  - "Record, no camera or camera in use", with ", large screen" for the large board
  - "Sign-in email refused or code not sent", with ", large screen" for the large board
  - "Today, rename a journey, empty or not saved"
  - "Me, speaker profile, empty field or not saved"
  - "Today, delete a journey, failed"
  - "Me, reminder time not saved"
  - "Upgrade to Pro, payment page did not open", with ", large screen" for the large board
  - "VietQR payment, no code"
- Interactive boards: the two sign-in boards, the rename, delete, profile and time boards, and the two Pro boards.
- Height: `ProError` is 1282 tall, against `Pro`'s 1198.

## The shared error line

- **Markup.** It is the line on `LoginCodeError`, unchanged: `<p class="notice lg-alert" role="alert">`, then the alert icon (circle and exclamation mark), then one `<span class="strong">` holding the fact and what to do. Each board carries the same two rules in its own `<style>`, copied from `LoginCodeError`: `.s30 .lg-alert{align-items:flex-start}` and `.s30 .lg-alert .ic{margin-top:1px;color:var(--ink)}`.
- **Same look everywhere.** Display, gap, padding, radius, tonal fill, size, weight, colour, icon and role are identical on all 11 placements, measured against `LoginCodeError`.
- **Placement.** A field error sits directly under its field. Any other failure sits directly above the action that retries it: "Send sign-in code", Save, "Delete journey", "Go Pro" or "Try again". On phone sheets the tile grows upward, so the buttons stay where the thumb is.
- **Wording.** A failed save reads "… didn’t save."; any other failure reads "We couldn’t …". Then comes "Check your connection, then try again." An empty field reads "… is empty." and then what to type.
- **Line breaks.** Non-breaking spaces keep "then try again", "in a minute" and "Type one, then save" together, so no word stands alone on a phone line. `LoginCodeError` does the same with "24 seconds".
- **Accessibility.** An empty or refused field gets `aria-invalid="true"` and `aria-describedby` pointing to the line.

## Decisions the owner should confirm

1. **Camera only.** The device titles name the camera ("No camera found.", "Your camera is in use."). A missing or busy microphone is not drawn. That covers an audio-only take, or a desktop with a camera but no microphone. The proposal is the same boards with "No microphone found." and "Your microphone is in use."; the alternative is a second prop for the device.
2. **No mention of audio only.** "Connect one, then try again." does not mention audio only. On the device check the Video / Audio only switch sits right under the line. The studio has no audio choice; a person without a camera leaves with the close button and picks "Audio only" on Prep.
3. **Sign-in mail not sent.** The line says "Try again in a minute.", not "Check your connection". The mail service failed, not the connection. Also, the server stores the code before it sends the mail, so a retry within 30 seconds meets the rate limit (`app/api/auth/request/route.ts`).
4. **Delete failed.** The line says "We couldn’t delete the journey." and not "Nothing was deleted.". A failure part way can already have deleted some takes (`lib/recording-delete.ts`).
5. **One Pro line for two failures.** "We couldn’t open the payment page." covers both the card checkout and the billing portal, which "Go Pro" opens when a card subscription already exists. When "Manage" on Me cannot open the portal, the app falls back to Pro, and Pro could show this same line on arrival.
6. **VietQR with no order.** The board removes what depends on an order: the transfer note, "Waiting for payment" and the three steps. It keeps the title "Scan to pay." and the amount. The empty code frame shows a crossed-out code glyph, a new icon drawn like the camera-off icon. A blue "Try again" asks for the order again.
7. **Reminder time.** The board draws a pick that did not save: 9:00 PM is selected in the dialog while the row behind still reads 8:00 PM.
8. **Empty name or field.** Save stays enabled, so the line can appear. The alternative, a Save button that is disabled while a field is empty, would make this line unnecessary.
9. **Line and inputs share a fill in dialogs.** Inside a dialog the line has the same tonal fill as the inputs: both use the kit's `--track` on the white tile. It is told apart by the icon and the bold text.
10. **Promote the line to the kit.** The line reuses the class name `lg-alert` from `LoginCodeError`. I propose moving its two rules into `kit.css` (for example as `.notice.is-alert`) and adding an "Error line" entry to `System.dc.html`. I could not edit either file.

## Commands and results

Every tool ran with `PORT=4732`. My server was `cd $S/preview && PORT=4732 node server.mjs`, PID 16796, started because nothing answered on 4732. I stopped it at the end with SIGTERM to that PID only. The server on 4731 (PID 10946) belongs to the other designer. I sent it no signal; it had already exited on its own by the end.

- `python3 -I $S/preview/check_copy.py <13 boards>`: 13 files, 0 issues. One label is flagged for review, "Day 9, take 1" on `DeskStudioNoDevice`; it is the session-bar label, the same as on `DeskStudioBlocked`.
- `node $S/forkE/rules.cjs <13 boards at 390 or 1440>`: Be Vietnam Pro only; no lines, text-transform or emoji. The only red is the wordmark dot (`span.tally`).
- `node $S/forkE/contrast.cjs <13 boards>`: all text at 4.5:1 or more on every board. The error line measures 15:1.
- `node $S/preview/eyebrow-audit.cjs <13 boards>`: 13 boards, 0 candidates.
- **Other prop values.** I ran the same three tools, unchanged, on every non-default prop value: `busy` ×4, `unsent` ×2, `failed` ×2 and `vietnam` ×2. A preload sets the props after the page loads (`$S/devstates-err/props-preload.cjs`; a check showed the busy title in the output). All pass.
- `node $S/preview/shot.cjs Name:w:200:1`, then `Name:w:h:1`: on all 13 boards the natural size, `$preview` and the rendered size are equal. No overflow, Be Vietnam Pro only, no page errors.
- **Screenshots.** I looked at every prop value at its size (`$S/devstates-err/look.cjs`), and at the 4 large-screen boards at 1024 and 768. No overflow. At 768 the sign-in page colour ends at its content height, exactly as on `DeskLogin` and `DeskLoginCodeError`.
- **Click test** (`$S/devstates-err/interact.cjs`): 41 checks pass. The error shows on the first view only. After a click each board works as its base: the code step and back, the three dots, a clean rename or delete, a clean Edit, a later time save, and the period switch on Pro.
- **Same-line check** (`$S/devstates-err/same-line.cjs`): the computed style is the same on all 11 placements and on `LoginCodeError`.
- **Element balance:** every element is closed and every attribute quoted.
- **Untouched files:** `canvas.json`, `kit.css`, `web.css` and every existing board. `git status` in the repository is clean apart from this report.

## Unresolved questions

1. Should a missing or busy microphone get its own wording ("No microphone found.", "Your microphone is in use."), or a `device` prop on these boards?
2. When a name or a profile field is empty, should Save show this line, as drawn, or be disabled instead?
3. When "Manage" on Me cannot open the billing portal and falls back to Pro, should Pro show this error line?
