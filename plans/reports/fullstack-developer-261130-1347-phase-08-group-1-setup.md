# Phase 8, group 1 report: sign-in and setup

Sign-in now says why no code was sent, a later journey has its own two-step bar with "‹ Today", and the device check shows a missing or busy camera or microphone. All 15 comparisons of the new boards match, 13 of them at 0.00%. The earlier screens of this area keep their phase 6 figures. The only differences are the four live-camera device checks, and none of their differing pixels is outside the camera frame. The flows pass 191 of 191 checks, and the phase 6 walk passes 85 of 85. `npx tsc --noEmit`, `npx vitest run` (56 files, 459 tests) and `npm run build` pass.

## Phase Implementation Report

### Executed Phase
- Phase: phase-08-approved-states, group 1 (sign-in and setup), port 5176
- Plan: `plans/261130-0605-port-redesign-to-web`
- Status: completed
- Branch `worktree-agent-a2a001f94cae0b49b`. The worktree was created at `64a84f3` (main), so I fast-forwarded it to `556168b` before starting. Three commits follow, then this report. The branch is not pushed or merged.
  - `37bd3d7` feat(login): say why no code was sent under the address
  - `6fb9bd5` feat(onboarding): give a later journey its two-step bar and line
  - `fda73b9` feat(onboarding): show a missing or busy camera or microphone on the device check
- Each commit's tree was typechecked and unit-tested on its own: 442, 449 and 459 tests.

### What I built
**Sign-in (LoginEmailError, DeskLoginEmailError).** `login-form.tsx` reads the request route's refusals with `refusedEmail` (`lib/onboarding-flow.ts`):
- `invalid_email` shows "That email address isn’t valid. Check it, then try again."
- `email_unavailable` shows "We couldn’t send the code. Try again in a minute."

The line is an `ErrorLine` under the Email field, above "Send sign-in code", at both sizes, with the board's non-breaking spaces. On `invalid` the field gets `aria-invalid="true"` and `aria-describedby="email-error"`. Editing the address removes the line and the field's error.

**A later journey (`/journeys/new/*`).** `setupBar(flow, step)` in `lib/onboarding-flow.ts` gives each setup screen its bar: the steps, the step in progress, the label, the bar's accessible name, and whether "‹ Today" replaces the brand. Two new pieces in `onboarding-layout.tsx` draw it:
- `SetupPhoneTop` draws the phone bar. On a later journey's Goal and Setup it is Prep's `SessionBar` ("‹ Today" to `/today`, "Step 1 of 2" or "Step 2 of 2"). Otherwise it is the app bar with the brand.
- `SetupTop` draws the large-screen bar. On a later journey's Goal and Setup, "‹ Today" is the first item of the top bar.

The later journey's screens:
- **Goal and Setup.** Two steps, "Goal" and "Journey", at both sizes. The large-screen Goal has no board; it uses DeskOnbGoal's markup with DeskNewSetup's bar.
- **Device check.** Both steps are done, and the bar's accessible name is "Both setup steps done". `checkLine` writes the line: "Hello, I'm Dan. This is day 1 of my new journey." The first journey keeps "This is my first day on camera."
- **Ready.** "Done 2 of 2" with both steps done; `OnbReadyScreen` now takes the flow from its page.
- **The first journey** is unchanged: three steps, the same labels and the same line.

The setup step names moved from `SETUP_STEPS` in `ui/rundown.tsx` into `setupBar`, so the rules are in one tested place.

**No camera or microphone (OnbCheckNoDevice, DeskOnbCheckNoDevice).** The device check classifies a failed request with `checkProblem` (new `app/components/onboarding-devices.ts`). It calls `deviceProblem(error, video, inputs)`, with `inputs` the kinds from `enumerateDevices()`. The screen's own `REFUSALS` list is gone.
- `blocked` keeps the blocked state.
- `missing` and `busy` show the NoDevice board with `NO_DEVICE_WORDS`, under the boards' ids (`chk-nodevice`, `oc-nodevice`). Its "Try again" asks the browser again, and the Video and Audio only choice stays where the board draws it.
- Any other failure still has no board, and its checks wait.

### Behaviours I had to decide
**Sign-in**
- **Which attributes the field gets.** The field gets `aria-invalid` and `aria-describedby` only on `invalid`, as the task says and `ErrorLine` describes: a mail not sent is not the field's error. The board also points the field at the line on `unsent`, with `aria-invalid="false"`. Neither attribute is visible.
- **A new code refused from the code step.** If the server refuses "Resend code" or "Send a new code" with `invalid_email` or `email_unavailable`, the screen returns to the email step. The address is kept and the line shows, as "Too many requests" already does.
- **One line at a time.** Each answer replaces the last answer's line: a refused address removes "Too many requests", and the reverse.
- **Sending the same address again** asks the server again, and the line stays while it refuses.
- **Other failures still show nothing, as in phases 4 and 6.** That covers no connection and server errors other than `email_unavailable`.

**A later journey**
- **"‹ Today" on Goal and Setup only.** The device check and Ready keep the brand. The approved rule names Goal and Setup, the device check is writing the journey, and Ready leads on to Prep.
- **The large-screen bar.** I followed DeskNewSetup, and the flow checks that the positions equal the board's, within 0.6 px. At 1440 px, "‹ Today" sits at x 32, and the steps start right after it, at x 156.8 (520 px wide). They are not centred: the board's `.ob-top > .brand` rule gives the brand a flexible column, and the button does not get it. See question 1.
- **The large-screen Goal** is DeskOnbGoal with the later journey's bar: "‹ Today", the two steps with Goal in progress, and "Step 1 of 2".
- **No name.** Without a name in the profile, the line reads "Hello. This is day 1 of my new journey.", as the first journey reads "Hello. This is my first day on camera.".

**No camera or microphone**
- **A busy device on a video check.** On a video take, `deviceProblem` names the camera for any busy device. So `checkProblem` then asks for the microphone alone:
  - If it opens, the camera is in use, and the microphone is let go at once.
  - If it fails, its own error, read by `deviceProblem`, names the microphone.

  Without this step, a person whose microphone another app holds would be told to close the camera app. The busy-microphone board, drawn with Video on, could not be reached either. It is the only extra request, and it is made only after a failure.
- **"Audio only" in the no-device state** asks for the microphone alone, so a missing or busy camera can be bypassed, as the board's switch suggests.
- **The latest answer decides.** A retry that fails for a reason with no board removes the panel, and the checks wait, as for any failure without a board.
- **Blocked or missing with a failed write** shows both, as phase 6 does for blocked.

### Screens
All comparisons ran against canvas version 40 with `$S/port/compare.cjs` and `compare_report.py`, on the seeded local stack at the design's moment. The list is `$S/port/screens-p8-g1.json`: 15 new entries and 22 earlier ones, made by `$S/port/tools-p8g1/make_screens.py`. The shots are in `$S/port/shots-p8-g1`.

The `init` scripts put the app in each state:
- The sign-in errors stub `/api/auth/request` with `invalid_email` (400) or `email_unavailable` (503).
- The no-device states make `getUserMedia` reject with `NotFoundError` and `enumerateDevices` list one kind, for a missing device. For a busy one, the camera request rejects with `NotReadableError`, and so does the microphone request when the microphone is the busy device.

**New boards**

| Board | Props | Route | Compared |
|---|---|---|---|
| LoginEmailError | `reason` invalid | `/login` | 0.00% |
| LoginEmailError | `reason` unsent | `/login` | 0.00% |
| DeskLoginEmailError | `reason` invalid | `/login` from 900px | 0.00% |
| DeskLoginEmailError | `reason` unsent | `/login` from 900px | 0.00% |
| NewGoal | none | `/journeys/new/goal` | 0.00% |
| NewSetup | none | `/journeys/new/setup` | 0.02% |
| DeskNewSetup | none | `/journeys/new/setup` from 900px | 0.01% |
| OnbCheckNoDevice | missing, camera | `/onboarding/check` | 0.00% |
| OnbCheckNoDevice | missing, microphone | `/onboarding/check` | 0.00% |
| OnbCheckNoDevice | busy, camera | `/onboarding/check` | 0.00% |
| OnbCheckNoDevice | busy, microphone | `/onboarding/check` | 0.00% |
| DeskOnbCheckNoDevice | missing, camera | `/onboarding/check` from 900px | 0.00% |
| DeskOnbCheckNoDevice | missing, microphone | `/onboarding/check` from 900px | 0.00% |
| DeskOnbCheckNoDevice | busy, camera | `/onboarding/check` from 900px | 0.00% |
| DeskOnbCheckNoDevice | busy, microphone | `/onboarding/check` from 900px | 0.00% |

NewSetup and DeskNewSetup differ only by the reminder select. It is 1 px wider than on the board because it holds all 24 hours, as on OnbSetup since phase 6.

**Earlier screens of this area**

| Board | Compared |
|---|---|
| Login | 0.00% |
| Login, code step while typing (`$S/port/tools-g1/login-code.cjs`) | 0.00% |
| DeskLogin, code step while typing | 0.00% |
| LoginCodeError: wrong, expired, limit | 0.00%, 0.00%, 0.00% |
| DeskLogin | 0.00% |
| DeskLoginCodeError: wrong, expired, limit | 0.00%, 0.00%, 0.00% |
| OnbGoal, DeskOnbGoal | 0.00%, 0.00% |
| OnbAbout, DeskOnbAbout | 0.09%, 0.00% |
| OnbSetup, DeskOnbSetup | 0.02%, 0.01% |
| OnbCheckBlocked, DeskOnbCheckBlocked | 0.00%, 0.00% |
| OnbReady, DeskOnbReady | 0.00%, 0.00% |
| OnbCheck, DeskOnbCheck | 57.54%, 61.25% |
| OnbCheckFailed, DeskOnbCheckFailed | 56.16%, 61.48% |

The four live-camera states have the same figures as in phase 6. `$S/port/tools-g1/outside_cam.py` finds 0 differing pixels outside the camera frame in each of them.

Phase 6's list also compared the later journey with the first journey's boards (NewGoal, NewSetup, NewDeskGoal, NewDeskSetup, NewCheck, NewDeskCheck, NewReady, NewDeskReady). Those screens now differ from those boards in the bar, by design. So NewGoal, NewSetup and DeskNewSetup are compared with their own boards above.

**Later-journey screens without a board.** These are compared with the first journey's board (`$S/port/tools-p8g1/screens-later.json`, shots in `$S/port/shots-p8-g1-later`). `$S/port/tools-p8g1/outside_bar.py` then counts the differing pixels below the bar. Every difference is in the bar, which the flows check element by element.

| Screen | Board | Compared | Below the bar |
|---|---|---|---|
| Goal, large screen | DeskOnbGoal | 0.41% | 0 px |
| Ready, phone | OnbReady | 0.21% | 0 px |
| Ready, large screen | DeskOnbReady | 0.08% | 0 px |
| Device check without a camera, phone | OnbCheckNoDevice | 0.25% | 0 px |
| Device check without a camera, large screen | DeskOnbCheckNoDevice | 0.06% | 0 px |

### Flows
`$S/port/flows-p8-g1.cjs` passes 191 of 191 checks on the committed tree (log `$S/port/tools-p8g1/flows-final.log`). It runs at 1440×900 and 390×844, with the browser's fake camera and microphone:
- **Refused address, at both sizes.** It uses the real route.
  - The browser accepts "dan@example", and the route answers `invalid_email`.
  - The line reads as drawn, with its non-breaking spaces, and is drawn by `ErrorLine`. The form's order is field, line, button, facts.
  - The field has `aria-invalid="true"` and `aria-describedby="email-error"`, and the address is kept.
  - Sending again keeps a single line.
  - Editing the address removes the line and both attributes.
  - A valid address then opens the code step.
- **Mail not sent, at both sizes.** The route is stubbed with 503 `email_unavailable`. The line shows, the field has no error attributes, the address is kept, and editing removes the line.
- **A new code not sent.** "Send a new code", refused with `email_unavailable`, returns to the email step with the address and the line.
- **A later journey's Goal and Setup, at both sizes.**
  - "‹ Today" replaces the brand, with "Step 1 of 2" and "Step 2 of 2".
  - The two steps are in the right states.
  - On a large screen, the bar sits where DeskNewSetup draws it, within 0.6 px, and the rest of the Goal is DeskOnbGoal's.
  - "‹ Today" opens `/today`.
- **The device check, at both sizes.**
  - The later journey reads "Hello, I'm Dan. This is day 1 of my new journey." under "Both setup steps done".
  - The first journey reads "Hello, I'm Dan. This is my first day on camera." under "All 3 setup steps done".
  - Both keep the brand.
- **Ready, at both sizes.** The later journey shows "Done 2 of 2" with "Both setup steps done"; the first journey shows "Done 3 of 3".
- **No device: four states at two sizes.** Each run checks:
  - the words and the panel's ids;
  - the crossed-out camera, and that the blocked state is not shown;
  - that writing goes on;
  - Video and Audio only, with Video on;
  - the microphone-alone request on busy states.

  Then "Try again" asks again. After that, either "Audio only" bypasses a missing or busy camera, or, once the device is back, "Try again" opens the camera and "Camera is on" checks.
- **Audio only with the microphone in use.** "Your microphone is in use." shows at once, without a second request.

The phase 6 walk, `$S/port/tools-g1/walk.cjs`, passes 85 of 85 (log `$S/port/tools-p8g1/walk-run1.log`). That covers sign-in at both sizes with real codes, the expired code, both journeys' setup, the retry with the same `request_id`, the redirects, the blocked state and the resize.

### Tests Status
- **Type check.** `npx tsc --noEmit` passes, on the final tree and on each commit's tree.
- **Unit tests.** `npx vitest run` passes: 56 files, 459 tests. The new ones:
  - `lib/onboarding-flow.test.ts` (50 tests, 10 new) covers `setupBar` for every screen of both flows (steps, step in progress, label, accessible name, "‹ Today"), `checkLine` (both flows, with and without a name), and `refusedEmail`.
  - `app/components/onboarding-devices.test.ts` (10 tests) covers `checkProblem`:
    - a refusal, with no second request;
    - a missing camera or microphone, by the kinds listed, and with no list;
    - an audio-only check;
    - a busy device on a video check, when the microphone opens, when it fails the same way, and when it fails otherwise;
    - any other failure.

    It also covers `problemWords`.
- **Build.** `npm run build` passes, and `/login`, `/onboarding/*` and `/journeys/new/*` are in the route list.
- **Processes.** I stopped the dev server I started on 5176 and closed every browser the tools opened. The local D1 of this worktree now holds extra sign-in accounts (`walk-*@example.com`) from the walks; the seeded accounts are unchanged.

### Files Modified
14 files, 408 lines added and 96 removed, plus this report:

| File | Change |
|---|---|
| `app/components/login-form.tsx` | +42 −10: the email refusal line and the field's attributes |
| `app/components/onboarding-check.tsx` | +44 −36: the step bar, the line, and the no-device state |
| `app/components/onboarding-devices.ts` (new) | 41 lines: `checkProblem`, `problemWords` |
| `app/components/onboarding-devices.test.ts` (new) | 80 lines |
| `app/components/onboarding-layout.tsx` | +36 −8: `SetupPhoneTop`, and `SetupTop` taking a `SetupBar` |
| `app/components/onboarding-goal.tsx`, `onboarding-about.tsx`, `onboarding-setup.tsx`, `onboarding-ready.tsx` | 62 lines changed: the bar from `setupBar` |
| `app/components/ui/rundown.tsx` | `SETUP_STEPS` removed; the step names live in `setupBar` |
| `app/onboarding/ready/page.tsx`, `app/journeys/new/ready/page.tsx` | pass the flow to Ready |
| `lib/onboarding-flow.ts` | +68: `setupBar`, `checkLine`, `refusedEmail` |
| `lib/onboarding-flow.test.ts` | +61 −3 |

### Files outside my list
None. Every change is in the list above, inside `app/login/**`, `app/onboarding/**`, `app/journeys/new/**`, `login-form.tsx`, `onboarding*.ts(x)`, `ui/rundown.tsx` and `lib/onboarding-flow.ts` with its test. `app/styles/`, `app/globals.css`, `ErrorLine`, `media-device-error.ts` and the canvas are unchanged. `app/styles/adapt/setup.css` needed no change.

### Issues Encountered
- **The worktree's starting point.** The worktree was created from `main` (`64a84f3`), not from `556168b`. My branch had no commits, so I fast-forwarded it to `556168b` before any change.
- **A stuck baseline run.** My first comparison of the phase 6 list ran while I was editing the device check. One page loaded half-edited, and compare.cjs waited for 00:24 forever. I stopped only that run (my port, my list); group 2's compare on 5177 was left alone. The final runs are all on the finished code.
- **Shared files between commits.** Three files carry changes for two commits each. I built each commit's state from HEAD copies and a backup of the final files, typechecked and tested it, and committed it. The final tree is byte-identical to the one compared, walked and built.

### Next Steps
- The orchestrator can merge `$S/port/screens-p8-g1.json` (37 entries). `$S/port/tools-p8g1/screens-later.json` holds the five later-journey screens without a board; read them with `outside_bar.py` rather than as matches.
- `$S/port/flows-p8-g1.cjs` can join `$S/port/run-all-flows.sh`. It needs only `APP`.

### Unresolved questions
1. **The large-screen bar of a later journey is not centred.** On DeskNewSetup, the steps start right after "‹ Today" (x 157 at 1440 px, against 460 on the first journey), although the designer's report says the bar stays centred. The cause is the board's rule `.ob-top > .brand, .ob-top > .ob-step { flex: 1 1 0 }`, which does not reach the button. The app follows the board. Should the board give "‹ Today" a column as wide as the brand's, so that the steps stay centred?
2. **A busy microphone on a video take.** The device check now asks for the microphone alone to name the busy device. Group 2's studio uses the same `deviceProblem`. Should it do the same, and should that step move into `media-device-error.ts` for both screens?
3. **Other sign-in failures.** No connection, or a server error other than `email_unavailable`, still shows nothing on the email step. Should "We couldn’t send the code." cover these, or should a connection line be drawn?
4. **The field's attributes on `unsent`.** The board points the field at the line on `unsent` too (`aria-describedby`, `aria-invalid="false"`). The app follows the task and does so only on `invalid`. Please confirm.

```text
Status: DONE
Summary: The sign-in email errors, a later journey's two-step bar, line and Ready, and the device check's no-device state are built. All 15 new comparisons match, the earlier screens keep their figures, and the flows (191 of 191), the walk (85 of 85) and tsc, vitest and the build pass.
Concerns/Blockers: The large-screen bar of a later journey follows DeskNewSetup, which does not centre the steps (question 1). The microphone-alone request on a busy video check is my addition (question 2).
```
