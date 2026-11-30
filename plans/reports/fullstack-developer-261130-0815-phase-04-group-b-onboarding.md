# Phase 4, group B report: sign-in and journey setup

Sign-in and journey setup now render their artboards at `/login`, `/onboarding/goal`, `/about`, `/setup`, `/check` and `/ready`, and the second-journey flow uses the same screens at `/journeys/new/goal`, `/setup`, `/check` and `/ready`. Nine of the eleven comparisons are under 0.1% of pixels, seven of them at 0.00%. The two device checks differ by 57.54%, and every differing pixel lies inside the live camera frame. The flows work end to end on the local stack (40 of 40 checks). Journey creation stops at the 503 `ai_unavailable` the empty AI key gives, and returns to Setup with every answer kept. `npx tsc --noEmit`, `npx vitest run` (37 files, 259 tests) and `npm run build` pass.

## Phase Implementation Report

### Executed Phase
- Phase: phase-04-screens, group B (sign-in and onboarding), port 5177
- Plan: `plans/261130-0605-port-redesign-to-web`
- Status: completed
- Worktree branch `worktree-agent-a7a2c7b597b7a47ec`, fast-forwarded to `8dca817` before any work, then four commits. It is not pushed, and it merges into `claude/friendly-einstein-y2swef` (checked at `a0a0bc2` with `git merge-tree`) without a conflict.

### Screens

| Artboard | Route | Components | Compared | What the app cannot show as drawn |
|---|---|---|---|---|
| Login, email step | `/login` | `login-form.tsx` (`LoginForm`) | 0.00% | The address is typed by the person; the comparison types dan@example.com. |
| Login, code step | `/login` after "Send sign-in code" | same | 0.00% | The countdown starts at 30 seconds; the comparison waits until it reads "Resend in 24 seconds". The canvas runtime cannot open this step from a URL, so `$S/port/tools-b/login-code.cjs` presses "Send sign-in code" on the artboard and types 4, 8, 1, 9 in the app. It is not in `screens-b.json`. |
| OnbGoal | `/onboarding/goal`, `/journeys/new/goal` | `onboarding-goal.tsx` | 0.00%, 0.00% | No goal is chosen at first. The drawn "Build a personal brand" is Dan's choice, so the comparison clicks it. |
| OnbAbout | `/onboarding/about` | `onboarding-about.tsx` | 0.09% | Measured with the stored profile of `dev-session-empty`. The remaining 0.09% is rounding: the artboard's content is 1048.69 px tall, the window 1049 px, and the phone root fills the window (`app.css`), so the dock sits 0.31 px lower. |
| OnbSetup | `/onboarding/setup`, `/journeys/new/setup` | `onboarding-setup.tsx`, `onboarding-setup-page.tsx` | 0.02%, 0.02% | The focus field is typed by the person; the comparison types Dan's focus. The reminder select is as wide as its longest option. With all 24 hours it is 1 px wider than with the artboard's four sample hours, which is the 0.02%. |
| OnbCheck | `/onboarding/check`, `/journeys/new/check` | `onboarding-check.tsx` | 57.54%, 57.54% | All differing pixels are inside the camera frame (350 by 550 px, 0 px outside): the live camera replaces the drawn figure, under the translucent line and checklist. The clock and bar read "00:24" and 40% because the comparison waits for 00:24. In Audio-only mode, where the drawn figure stays, the difference is 5.49%, all device state: the current word of the line ("Hello," until the person speaks; the artboard shows two words read), the camera mark (no camera in that mode) and the mode switch. |
| OnbReady | `/onboarding/ready`, `/journeys/new/ready` | `onboarding-ready.tsx` (server component) | 0.00%, 0.00% | Measured with `dev-session-fresh`. "Rename" does nothing yet (see below). |

Shared blocks used: `AppBar`/`Brand`, `Rundown` with `SETUP_STEPS`, `Seg` (sliding on Setup, plain on About and Check), `Switch`, `Fold`, `Chip`, `Meter` and the icons. Every root carries `phone-column`. At 1440 by 900 the screens sit in the centred 390 px column (x 525) with no horizontal overflow. Labels that mix words and numbers ("Week 1: …", "Writing your journey 40%", "Record Day 1", "Create my 30-day journey") are one string each: rendered as separate text nodes, they shifted a few glyphs by a sub-pixel against the artboard.

The comparison entries are in `$S/port/screens-b.json`. The second-journey entries are named `NewGoal`, `NewSetup`, `NewCheck` and `NewReady`. The extra tools are in `$S/port/tools-b/`: `login-code.cjs`, `walk.cjs` (the flows), `diff_boxes.py` (differences per band, and inside or outside a box), `crop_pair.py`, `measure.cjs`, and `canvas-route.cjs` (a copy of `serveCanvas`, so nothing needs the stopped preview server).

### How the flows work
- **Sign-in.** It uses `POST /api/auth/request` and then `POST /api/auth/verify`. The routing of the verify answer is unchanged: with a running journey, `next` or `/today`; otherwise `/onboarding/goal`.
- **Setup steps.** The choices travel between the steps in the tab's session storage (`onboarding-draft.ts`), so a reload keeps them. A successful sign-in clears it, so another account in the same tab starts afresh.
- **Device check.** OnbCheck sends the same three calls as the earlier onboarding, chained while the check runs:
  - `POST /api/persona/normalize` and `PUT /api/persona`, on the first journey and only when the About answers differ from the stored profile text;
  - `POST /api/journeys` with the goals, days, take length, language, focus, reminder and the browser's time zone;
  - day 1's script asked for ahead with `prefetch=1`, as before.
  
  It then replaces itself with Ready. Verified with the journey API stubbed in the browser, because the local AI key is empty.
- **Ready.** It shows the newest running journey, with its profile summary from `loadMe` and its weeks and days from `loadJourney`.
- **Guards** (`onboarding-steps.ts`):
  - the first journey's steps send an account with a running journey to `/today`;
  - a new journey without a speaker profile goes to `/onboarding/goal`;
  - Free without a free slot goes from `/journeys/new/goal`, `/setup` and `/check` to `/pro` (`loadToday(user).can_start_journey`);
  - Ready sends an account to `/today` once a day of the newest journey is recorded, and to its goal step when no journey runs.
  - `/onboarding` (old links) opens `/onboarding/goal`, `/onboarding?new=1` opens `/journeys/new/goal`, and `/journeys/new` opens its goal.

### Files Modified
- `app/components/login-form.tsx`: rewritten (233 lines).
- `app/components/onboarding-goal.tsx` (66), `onboarding-about.tsx` (109), `onboarding-setup.tsx` (161), `onboarding-setup-page.tsx` (19), `onboarding-check.tsx` (292), `onboarding-ready.tsx` (92), `onboarding-draft.ts` (69), `onboarding-steps.ts` (96): new.
- `app/onboarding/page.tsx` now redirects. New pages: `app/onboarding/{goal,about,setup,check,ready}/page.tsx` and `app/journeys/new/{,goal,setup,check,ready}/page.tsx`.
- `app/components/onboarding.tsx` is deleted. Only the old `/onboarding` page imported it.

### Files outside my ownership
- `lib/onboarding-flow.ts` (284 lines) and `lib/onboarding-flow.test.ts` (238 lines, 30 tests): new files in a commit of their own (`ab3601b`). They hold the pure rules of these screens: the About questions and the profile text, the draft, the step a failure returns to, `safeNextPath` and `pathAfterSignIn`, how code digits fill the boxes, and the 20 script languages. They are in `lib/` because, on this branch, vitest only runs tests under `lib/`. The shared branch now also runs `app/**/*.test.ts`, so they could move next to the screens.
- No shared file was edited. `onboarding-check.tsx` imports `useVoiceFollow` from group C's `use-voice-follow.ts` without changing it, so a change to that hook's options would need the same change here.

### Inputs from the coordinator (groups A and E)
1. **Codes written "481 902".** The code boxes drop anything that is not a digit before applying the 6-digit limit.
   - A whole code fills all six boxes from the first, whichever box it lands in.
   - It arrives by paste, by one-time-code autofill, or by a keyboard's clipboard suggestion.
   - The boxes no longer have the artboard's `maxLength="1"`, which would cut autofilled or inserted text to its first digit. Nothing changes visually.
   - `autocomplete="one-time-code"` stays on the first box, as drawn.
   - Tested in unit tests and in the browser (pasted into the third box, and filled into the first box).
2. **`next` for payment pages.** `/pro` and everything under it (`/pro?plan=yearly`, `/pro/vietqr?plan=yearly`) follow `next` for an account without a journey, as `/billing` and `/pricing` already did. The match is segment-aware, so `/progress` and `/products` do not count, and `safeNextPath`'s checks are unchanged. Tested, including a new account signing in from `/login?next=/pro/vietqr?plan=yearly` and landing there.

### Behaviours the design does not draw, decided for now (the owner decides)
- **Sign-in errors** (a refused address, a wrong or expired code, too many requests, no connection, mail not sent). The screen stays as it is.
  - A wrong code keeps its digits, with the cursor in the last box. After a server error the same code can be sent again.
  - An invalid address meets the browser's own check (`type="email"` and `required`, as in the old form).
  - A code asked for again within 30 seconds still opens the code step, as before.
- **After the countdown,** the resend button reads "Resend code", the old screen's English copy. The artboard draws only "Resend in N seconds" (and "1 second" in the singular).
- **"Send sign-in code" waits for the page to be interactive.** It is disabled until then, which the kit draws unchanged. Otherwise an early Enter submitted the form natively, put the address in the URL and lost `next`.
- **The tinted code box** is the box with focus, or the next empty box while none has focus.
- **Goal.** "Continue" without a goal stays on the screen and puts focus on the first option.
- **About.**
  - The answers of a stored profile are filled in again: read back from its text, or else taken from the profile's fields.
  - A missing answer, or a text under the API's 200 characters, keeps the screen and puts the cursor in the field to complete. The old screen showed a character counter.
  - The goals picked on Goal open the profile text ("What do you want to be on camera for?"), so the AI can fill the profile's goal, which Ready shows.
  - "Paste from your AI" is drawn without its state, so it does nothing.
- **Setup.**
  - It starts at 30 days, 90 s, English, an empty focus and the account's reminder.
  - The language select offers the code's 20 languages, English first, and no "Other language" (owner decision 5).
  - The reminder select offers every hour of the day.
  - The time stays selectable while the switch is off.
  - The focus is capped at the API's 500 characters.
- **Device check, writing.**
  - The journey is written when the tab's draft holds a goal, the setup choices and, on the first journey, the About answers or a stored profile.
  - A draft left half done goes back to the step it misses.
  - With no draft at all (the address opened on its own) the device check runs and the clock counts, but nothing is written. This also makes the screen comparable.
  - The bar fills over a minute and waits at 92%, as the old generating screen did. "Writing your journey N%" stays disabled, and the screen moves on to Ready by itself.
  - A failed call returns to Setup, without a message, with every answer kept. The exceptions: answers the profile API refuses go back to About, and the Free journey limit opens `/pro`.
  - Leaving the screen does not cancel the request.
- **Device check, devices.**
  - Audio only stops the camera, and its check waits.
  - A blocked or missing camera or microphone leaves its checks waiting.
  - The live camera is mirrored and covers the drawn figure.
  - "Mic is clear" turns on at the first voice the microphone hears.
  - The line "Hello, I'm <name>. This is my first day on camera." follows the voice, with speech recognition (English) where the browser has it. Elsewhere (Safari, iOS) it moves on one word per 0.4 s of voice, as the teleprompter does by volume.
- **Ready.**
  - "Rename" is inert until the rename dialog is approved.
  - Profile rows with an empty value are left out.
  - "Your first take gets AI feedback, free." is hidden only for a Free account whose free analysis is already used, where it would be false.
  - Days 2 and 3 are drawn locked, as on the artboard, although the journey view calls day 2 "Opens at midnight".
  - "Edit profile" opens `/me`, and "Record Day 1" opens `/journeys/<id>/day/1/prep`.

### Tests Status
- Type check: pass (`npx tsc --noEmit`).
- Unit tests: pass (`npx vitest run`, 37 files, 259 tests). They include 30 new tests: the profile text both ways, the draft, the missing step, the request body accepted by `journeyCreateSchema`, failure routing, `safeNextPath` and `pathAfterSignIn` (payment paths), and code entry (typed, pasted, spaced, into any box).
- Build: pass (`npm run build`). All nine setup routes, `/journeys/new` and `/login` are in the route list.
- Flows: 40 of 40 checks on the local stack (`$S/port/tools-b/walk.cjs`):
  - sign-in by the dev code, pasted as "xxx xxx";
  - onboarding to the failed creation, with the choices kept across a reload and after the failure;
  - About filled in from the stored profile;
  - the second journey without About, failing with 503 `ai_unavailable` and returning to Setup;
  - the Free redirect to `/pro`;
  - the guards and old addresses;
  - the order of the profile and journey calls (stubbed);
  - the written journey reaching Ready with the request body, day 1 prefetch and cleared draft (stubbed);
  - a payment `next` kept after sign-in.
- The dev server on 5177 is stopped, and every browser the tools opened is closed.

### Issues Encountered
- The preview server on 4731 stopped during the work. My own scripts now serve the canvas the way `compare.cjs` does.
- Clicks made before a fresh page hydrates are plain link clicks. A goal tapped too early is lost, and a Continue tapped too early navigates without saving. The device check then sends the person back to the missing step, so nothing breaks, but such a tap does nothing.

### Next Steps
- Today, Journeys and Complete already link "New journey" to `/journeys/new/goal` or `/pro`, and `/today` sends an account with no profile and no journey to `/onboarding/goal`, so the hand-offs match.
- Phase 6 can replace the decisions above with the approved boards: `LoginCodeError`, `OnbCheckFailed`, `OnbCheckBlocked`, `MainRename`, and the large-screen `Desk*` versions of these screens.

### Unresolved questions
1. The box being typed in is drawn as "a tint and a caret, never a ring". In a browser it has focus, so the kit's `:focus-visible` ring is drawn around it, and the browser's caret blinks next to the drawn one. Should `app.css` hide both on code boxes, for example `.s30 .otp > input:focus-visible { outline: none; caret-color: transparent }`?
2. On the black device-check screen, an overscroll past the end shows the light page colour. `app.css` now has a white rule for marketing pages; should black screens get the same?
3. If the speaker profile has no name, the check line reads "Hello. This is my first day on camera." Is that acceptable, or should the line have no name part at all?
4. Opening `/onboarding/check` directly with nothing set up runs the device check without writing. Should it go to the goal step instead, once the comparison no longer needs that state?
5. The reminder select offers all 24 hours where the artboard shows four. "Other language" is gone from the language select. "Resend code" is reused from the old screen. Please confirm, or draw the intended lists and label.
6. Should Free also be stopped at `/journeys/new/ready`? It now shows the journey just written, which on Free is always the only one running.

Status: DONE_WITH_CONCERNS
Summary: Login, OnbGoal, OnbAbout, OnbSetup, OnbCheck and OnbReady are ported for both flows, match their artboards (the device check differs only inside the live camera frame), and the flows, tsc, vitest and the build pass.
Concerns/Blockers: The undrawn states (sign-in errors, failed writing, blocked devices, rename) keep the closest behaviour without UI and wait for the owner; the questions above are open.
