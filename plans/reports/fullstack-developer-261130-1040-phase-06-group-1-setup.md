# Phase 6, group 1 report: sign-in and setup

Sign-in and journey setup now take their large-screen boards from 900px, for the first journey and a later one. Sign-in shows the three code errors, and the device check shows blocked devices and a journey that was not written. Of 32 comparisons, 26 are under 0.1% of pixels, 21 of them at 0.00%. The other six are the live-camera device checks, and every differing pixel lies inside the camera frame. With the picture hidden, the two failed states match at 0.00%. The flows pass 85 of 85 checks on the local stack, with real sign-in codes. `npx tsc --noEmit`, `npx vitest run` (43 files, 348 tests) and `npm run build` pass.

## Phase Implementation Report

### Executed Phase
- Phase: phase-06-approved-gaps, group 1 (sign-in and setup), port 5176
- Plan: `plans/261130-0605-port-redesign-to-web`
- Status: completed
- Worktree branch `worktree-agent-a9f687757a6bf1ab0`, fast-forwarded to `b177252`, then four commits and this report. It is not pushed or merged:
  - `347ce42` feat(auth): say how long to wait before another sign-in code (shared file, its own commit)
  - `178cba5` feat(onboarding): lay out journey setup on large screens
  - `7ea4331` feat(onboarding): show blocked devices and a failed journey on the device check
  - `0849537` feat(login): sign in on large screens and show the code errors

### Screens

All comparisons ran against canvas version 37 with `$S/port/compare.cjs` and `compare_report.py`, from a fresh seed, at the design's moment. The entries are in `$S/port/screens-p6-1.json`, made by `$S/port/tools-g1/make_screens.py`.

| Board | Route | Component | Compared |
|---|---|---|---|
| DeskLogin, email step | `/login` from 900px | `login-form.tsx` (`LoginForm`) | 0.00% |
| DeskLogin, code step while typing | `/login` after "Send sign-in code" | same | 0.00% (DeskLoginCode) |
| DeskLoginCodeError, wrong | `/login` | same | 0.00% |
| DeskLoginCodeError, expired | `/login` | same | 0.00% (DeskLoginCodeExpired, see 3 below) |
| DeskLoginCodeError, limit | `/login` | same | 0.00% (DeskLoginLimit) |
| LoginCodeError, wrong, expired, limit | `/login` below 900px | same | 0.00%, 0.00%, 0.00% |
| DeskOnbGoal | `/onboarding/goal`, `/journeys/new/goal` | `onboarding-goal.tsx` | 0.00%, 0.00% |
| DeskOnbAbout | `/onboarding/about` | `onboarding-about.tsx` | 0.00% |
| DeskOnbSetup | `/onboarding/setup`, `/journeys/new/setup` | `onboarding-setup.tsx` | 0.01%, 0.01% |
| DeskOnbCheck | `/onboarding/check`, `/journeys/new/check` | `onboarding-check.tsx` | 61.25%, 61.25%: all inside the camera frame; 0.59% with the picture hidden |
| DeskOnbCheckBlocked | `/onboarding/check`, camera refused | same | 0.00% |
| DeskOnbCheckFailed | `/onboarding/check`, journey not written | same | 61.48%: all inside the camera frame; 0.00% with the picture hidden |
| OnbCheckBlocked | `/onboarding/check` below 900px | same | 0.00% |
| OnbCheckFailed | `/onboarding/check` below 900px | same | 56.16%: all inside the camera frame; 0.00% with the picture hidden |
| DeskOnbReady | `/onboarding/ready`, `/journeys/new/ready` | `onboarding-ready.tsx` | 0.00%, 0.00% |

The phone boards of phase 4 still match, with the same figures as phase 5:

| Board | Compared |
|---|---|
| Login | 0.00% |
| Login, code step | 0.00% |
| OnbGoal | 0.00% |
| NewGoal | 0.00% |
| OnbAbout | 0.09% |
| OnbSetup | 0.02% |
| NewSetup | 0.02% |
| OnbCheck | 57.54%, all inside the camera frame |
| NewCheck | 57.54%, all inside the camera frame |
| OnbReady | 0.00% |
| NewReady | 0.00% |

The new shared piece is `onboarding-layout.tsx`:
- `useWideLayout` and `byWidth` pick the markup;
- `PhoneOrDesk` is the same switch for the server-rendered Ready;
- `SetupTop` draws the large-screen setup bar: the brand, the steps centred, and "Step x of 3".

**How a screen picks its markup.** The server cannot see the window, so it sends both markups and CSS shows one (`only-phone`, `only-desk`). After hydration only the markup shown stays, as the recorder does. Its ids, labels, refs and the camera therefore belong to one layout. The kept markup is keyed, so an address typed before the page was interactive survives the switch. Each screen subscribes to the width itself: a ref object shared by both markups would be cleared when the other markup goes. So the screens use callback refs, or find elements from the event.

**Tools** (in `$S/port/tools-g1/`):
- `login-code.cjs`: the code step while typing, at both sizes. compare.cjs cannot do it: the board needs a click.
- `outside_cam.py` with `cam-boxes.cjs`: the differences inside and outside the camera frame.
- `make_nopicture.py`: the device checks with the `<video>` hidden.
- `walk.cjs`: the flows.
- `sizes.cjs`: in-between window sizes.

### Where the app cannot show the board
1. **Live camera.** The picture replaces the drawn figure in the camera frame; 0 px differ outside it in all six live comparisons. With the picture hidden, the writing state still differs by 0.59% on a large screen and 0.98% on the phone. That is only the prompter's reading position: the board's sample has "Hello, I'm" read and "Dan." current at 00:24, while the app shows where the voice is.
2. **Reminder select.** It is as wide as the longest of all 24 hours, 1 px wider than with the board's four sample hours (DeskOnbSetup and its twin, 0.01%), as on the phone.
3. **DeskLoginCodeError, expired.** The comparison uses the DeskLogin board with `error: "expired"`, the board DeskLoginCodeError imports. On the wrapper, props set after it has drawn leave the boxes' first digits (4 8 1 9 2 0, the wrong code's) under the expired note. That is a canvas runtime artefact: its DCLogic gives 4 8 1 9 0 2. DeskLogin in that state matches the app pixel for pixel. The phone board does not have the problem.
4. **Samples.** The "24 seconds" of "Too many requests" is the server's wait, and the resend countdown starts at 30. The comparisons stub the routes (`init`) and wait for 24. Addresses and codes are typed by the comparisons.

### Files outside my ownership
- `app/api/auth/request/route.ts`, in commit `347ce42` on its own. The `rate_limited` answer (429) now also carries `retry_after`, the seconds left of the 30-second interval. Without it, the screen could not say how long to wait when the last code was asked for in another tab or before a reload. It is additive and nothing else reads the answer.
- No other shared file. `onboarding-layout.tsx` is new and named for these screens. `onboarding-draft.ts` and `onboarding-steps.ts` are unchanged.

### Behaviours I had to decide
**Sign-in**
- **Error codes.**
  - `invalid_code` shows "That code isn’t right." with the digits kept.
  - `code_expired` shows "This code no longer works.", and "Send a new code" replaces "Confirm and continue" and the resend line. It covers a code past its 10 minutes, one a newer code replaced, and one whose tries are spent.
  - `rate_limited` shows "Too many requests. Try again in N seconds." on the email step, between the field and the action.
- **Five wrong tries.** The route only answers `code_expired` on the sixth try. The screen counts the `invalid_code` answers to the current code and shows the expired state on the fifth (`CODE_TRIES`, `refusedCode` in `lib/onboarding-flow.ts`). Tries made in another tab are counted by the server, whose `code_expired` then shows the same state.
- **After a refusal.**
  - Focus leaves the boxes and none is tinted, as drawn; a box chosen to fix the code is tinted again.
  - Changing a digit removes the notice.
  - An expired code's boxes are read-only.
  - Confirm on the unchanged refused code sends nothing and puts the cursor in the first box.
- **When a code is sent.** A code goes to the server at once only when it fills its last empty box, or arrives whole (pasted or filled in from the mail). Before, every complete code was sent. A digit changed in a full code now waits for Confirm, so fixing a refused code does not spend a try on every keystroke (`sendsAtOnce`).
- **Too many requests.**
  - It also answers "Resend code" and "Send a new code" when the server refuses them; both return to the email step with the address kept.
  - The line shows the server's figure at the time of the answer and goes once the wait is over. It does not count down: as `role="alert"` it would be read out again every second.
  - It reads "1 second" in the singular and keeps the board's non-breaking space.
- **Other answers are not drawn and the screen stays as it is, as in phase 4:**
  - an address the server refuses (`invalid_email`, for example "dan@example", which the browser accepts);
  - a mail that could not be sent (`email_unavailable`);
  - no connection.
- **Countdowns** read the clock on every tick, so a throttled background tab still shows the right number.

**Device check**
- **Blocked.** It shows for a refusal only (`NotAllowedError`, `SecurityError`). A missing or busy device has no board and keeps its checks waiting, as before.
  - Writing goes on, as drawn.
  - "Try again" asks the browser again for the current mode; switching to Audio only asks again too.
- **Failed.**
  - **What shows it.** Any write failure except the kept redirects (refused profile answers to About, 402 to `/pro`), including no connection. The AI step of the profile counts too: with the local key empty, the first journey fails at `/api/persona/normalize`.
  - **During the failure.** The clock and bar stop, the device check goes on, and the checklist keeps its live marks.
  - **Try again.** It restarts the progress line at 00:00 and sends the request again with the draft's `request_id`. Profile answers this screen already saved are not sent to the AI again.
- **401 while writing** returns to Setup, whose page asks to sign in, as the old routing did; a retry could not succeed.
- **Blocked and failed at once** is not drawn as a combination. It shows the failure line, the blocked panel and two "Try again" buttons.
- **The room's height.** On a large screen the black room fills the window instead of the board's 900px frame (`app/styles/adapt/setup.css`), as `app.css` does for the studio.

**Ready**
- "Rename" stays inert. No setup board draws its dialog, and the rename dialog of group 4 is not on this branch.

### Tests Status
- Type check: pass (`npx tsc --noEmit`). The trees after the second and third commits were also typechecked on their own; the first commit only adds a field to one route.
- Unit tests: pass (`npx vitest run`, 43 files, 348 tests). `lib/onboarding-flow.test.ts` has 40 tests. They cover:
  - `failureRedirect`: About, `/pro`, Setup on 401, and staying for everything else;
  - `refusedCode`, including the fifth try;
  - `retryAfterSeconds`, including malformed answers;
  - `sendsAtOnce`.
- Build: pass (`npm run build`). The setup routes and `/login` are in the route list.
- Flows: 85 of 85 checks on the local stack (`$S/port/tools-g1/walk.cjs`, log `walk-final.log`). They were walked with real sign-in codes from the `[dev-otp]` log and the browser's fake camera:
  - **Large-screen sign-in.** Wrong code kept; the fixed digit waits for Confirm; the same code is not sent again; the fifth wrong try gives "This code no longer works."; "Send a new code" within 30 seconds gives too many requests with the address kept; the notice goes after the wait; the new code signs in to `/onboarding/goal`.
  - **Phone sign-in.** "Use another email" and the same address within 30 seconds; the notice's place in the form; a whole code pasted over a refused one signs in and follows `next=/pro`.
  - **Expired code.** The code was expired in the worktree's local D1 file. The right digits get "This code no longer works.", and a new code after 30 seconds signs in.
  - **First journey on a large screen.** Goal without a choice keeps focus; About is filled in from the stored profile; labels focus their fields. The write fails (503), and the check stays with "Your answers are saved."; Try again restarts and fails again; the answers stay in the tab.
  - **Later-journey retry.** Two journey requests carry the same `request_id`, the second stubbed as a success; Ready opens, the draft is cleared, day 1's script is asked for ahead, and "Record Day 1" opens Prep.
  - **Redirects.** Refused profile answers go to About; a 402 goes to `/pro`; Free is sent to `/pro` before setup.
  - **Blocked, at both sizes.** "Try again" asks the browser again, then the camera opens and checks.
  - **Resize across 900px.** The choices and the typed address are kept, and no id is duplicated.
- Processes: the dev server on 5176 that I started is stopped (port free), and every browser the tools opened is closed. The local D1 of this worktree holds extra sign-in test accounts (`walk-*@example.com`); the seeded accounts are unchanged.

### Issues Encountered
- `npx cf d1 query --local` has no local equivalent. The expired-code walk therefore updates the worktree's local D1 file with Python's `sqlite3`.
- The harness refuses compound git commands, so each commit was staged with plain commands. The intermediate version of `lib/onboarding-flow.ts` was built in the scratch folder.

### Next Steps
- The orchestrator can merge `screens-p6-1.json` (30 entries), plus LoginCode and DeskLoginCode from `tools-g1/login-code.cjs`.
- The approved boards settle the phase 4 report's undrawn sign-in errors, failed write and blocked devices. Its first question, the ring and caret on the code boxes, was already handled in `app.css`.

### Unresolved questions
1. Should Ready's "Rename" open the rename dialog of MainRename and DeskTodayRename once group 4's dialog is merged?
2. A missing or busy camera or microphone (`NotFoundError`, `NotReadableError`) has no board and keeps its checks waiting. Should it use the blocked state, with other words?
3. Should "Too many requests. Try again in N seconds." count down every second? As an alert it would then be read out every second.
4. An address the server refuses but the browser accepts ("dan@example"), and a mail that could not be sent, still show nothing. Should they be drawn?
5. When the devices are blocked and the journey failed at once, the screen has two "Try again" buttons. Should that combination be drawn?
6. The canvas runtime keeps an input's first value when a wrapper board's props are set after drawing (DeskLoginCodeError, expired). Should compare.cjs entries for wrapper boards point at the imported board, as this report's do?
7. The later journey's step bar still names "About you", which that flow skips. This is unchanged from the phone boards of phase 4.
