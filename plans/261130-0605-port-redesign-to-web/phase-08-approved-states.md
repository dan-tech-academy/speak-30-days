---
phase: 8
title: Port the states the owner approved in round 13
status: done
---

# Phase 8: Port the approved states

## Owner's decision (2026-11-30)

The owner wrote "Đồng ý hết, làm tiếp cho xong em nhé". That approves:
- the 19 boards of canvas version 39;
- the six proposals sent with them.

The proposals are now on the boards (canvas version 40, pages "Phone app" and "Large screens", rows "Later states"):
- **Full storage on Pro:** "Delete older takes to save this one." is followed by "See takes". It opens the journey's takes in a new tab, so the unsaved take stays on Review.
- **A later journey's setup:** "‹ Today" takes the brand's place in the bar (NewGoal, NewSetup, DeskNewSetup). The large-screen Goal of a later journey follows the same rule.
- **The device check of a later journey:**
  - Its bar has two steps, and Ready reads "Done 2 of 2".
  - The sample sentence is "Hello, I'm Dan. This is day 1 of my new journey."; the first journey keeps "This is my first day on camera."
- **A missing or busy microphone:** the no-device boards take a `device` prop (camera or microphone) with "No microphone found." and "Your microphone is in use."
- **An empty field:** Save stays enabled and shows the error line, as drawn.
- **"Manage" on Me:** when the billing portal cannot open, Me sends the person to Pro, which shows the same error line as ProError.

## Shared work (done before the groups start)

- **Screen styles.** The new boards' rules are in `app/styles/screens/` (18 files, synced from the canvas). No selector clashes with an existing screen.
- **`app/components/ui/error-line.tsx`.** `ErrorLine` is the one error line: LoginCodeError's notice with the boards' alert icon. Sign-in already uses it. Every group draws its error lines with it.
- **`app/components/media-device-error.ts`.** It has a test.
  - `deviceProblem(error, video, inputs)` tells a refusal (`blocked`) from a missing or busy device, and the camera from the microphone. `inputs` are the kinds from `enumerateDevices()`.
  - `DEVICE_WORDS` holds the boards' words, by device and reason; `deviceWords(problem)` picks them.
  - Groups 1 and 2 use both instead of their own lists.
- **Starting points.** `$S/port/gen/<Board>.tsx` exist for the 19 boards.

## Groups

Each group follows the method of phase 4 (`phase-04-screens.md`, "Method") in its own worktree, from `claude/friendly-einstein-y2swef`.

| Group | Port | Boards and behaviours | Owns |
|---|---|---|---|
| 1. Sign-in and setup | 5176 | LoginEmailError, DeskLoginEmailError (`reason` invalid: the server's `invalid_email`; unsent: `email_unavailable`); NewGoal, NewSetup, DeskNewSetup and the large-screen Goal of a later journey; the later journey's device check and Ready (two steps, "Done 2 of 2", the sample sentence); OnbCheckNoDevice, DeskOnbCheckNoDevice (`reason`, `device`) | `app/login/**`, `app/onboarding/**`, `app/journeys/new/**`, `login-form.tsx`, `onboarding*.tsx`, `lib/onboarding-flow.ts`, `app/components/ui/rundown.tsx` (a later journey's steps), `app/styles/adapt/setup.css` |
| 2. Recording | 5177 | StudioNoDevice, DeskStudioNoDevice (`reason`, `device`); ReviewStorageFullPro, DeskReviewStorageFullPro with "See takes" in a new tab; the screen-reader line for full storage on Pro | `recorder.tsx`, `session-studio.tsx`, `session-review.tsx`, `session-parts.tsx`, `session-upload.ts`, `app/journeys/[id]/day/[n]/record/**`, `app/styles/adapt/recording.css` |
| 3. Share card and journey dialogs | 5178 | ShareCardLong (`days` 60 or 90), in the share sheet, the share-card page and the saved PNG; MainRenameError (`reason` empty, failed); MainDeleteError; a seeded finished 60-day journey with the board's sample values | `journeys-share-*.ts(x)`, `app/journeys/[id]/share-card/**`, `app/journeys/[id]/complete/**`, `journey-dialogs.tsx`, `journey-dialogs-view.ts`, `scripts/seed-dev.sql` (additive), `app/styles/adapt/journeys.css`, `app/styles/adapt/today.css` |
| 4. Me, Pro and VietQR | 5180 | MeEditProfileError (`reason` empty, failed); MeReminderTimeError (also on Done, which opens the same dialog); ProError, DeskProError, and Pro after "Manage" could not open the portal; VietQRError with "Try again" | `me-*.tsx`, `me-view.ts`, `reminder-time-dialog.tsx`, `pro-*.ts(x)`, `vietqr-*.tsx`, `app/me/**`, `app/pro/**`, `app/styles/adapt/account.css` |

## Rules

- Phase 4's rules hold: the board's markup is the contract, there are no new visible elements, and server-only modules stay out of client files.
- A file outside a group's list changes only in a commit of its own, and the report names it.
- No group edits the screen styles, `app/globals.css`, `ErrorLine` or `media-device-error.ts`. A needed change goes to the orchestrator.

## Verification

- **Screens:** every board, at every prop value, differs by less than 0.1%, except live media.
- **Flows:** each group's flows, plus every earlier walk (`$S/port/run-all-flows.sh`).
- **Checks:** `npx tsc --noEmit`, `npx vitest run` and `npm run build` pass.
- **Review:** a review of the change set.

## Results (2026-11-30)

All four groups are merged on `claude/friendly-einstein-y2swef`. Their reports are `plans/reports/fullstack-developer-261130-1347-phase-08-group-*.md`.

- **Screens.** 105 comparisons for phase 8 at every prop value (`$S/port/screens-p8-all.json`), plus 141 earlier screens and 16 from Vietnam, at the design's moment with a fresh seed.
  - **Every new board matches:** LoginEmailError, NewGoal, NewSetup, DeskNewSetup, OnbCheckNoDevice, StudioNoDevice, ShareCardLong, MainRenameError, MainDeleteError, MeEditProfileError, MeReminderTimeError, ProError, VietQRError, their large-screen twins, and ReviewStorageFullPro with an audio-only take. Each differs by 0.00% to 0.02%.
  - **Live camera:**
    - The two Pro storage screens with a video take differ only inside the camera frame.
    - So do the earlier device checks, the studio and Review in every state, 20 screens in all.
  - **Still as in phase 6:**
    - the focus ring in the rename and profile dialogs (0.21% to 0.71%);
    - the Free account's data on MeFree (0.35%);
    - the seed's sample text on FeedbackProcessing and FeedbackFailed (0.12%);
    - the clean-up overlay's anchoring (0.33%).
  - **A later journey** is now compared with its own boards: NewGoal 0.00%, NewSetup 0.02%, DeskNewSetup 0.01%. NewReady and the large-screen Goal have no board; they differ from the first journey's boards only in the bar.
  - **From Vietnam:** ProError, DeskProError and VietQRError match at 0.00%, and VietQR matches once the real code and transfer note are masked.
- **Flows.** Every walk passes, each on a fresh seed:
  - the earlier walks: 548 checks;
  - the phase 8 walks: sign-in and setup 191, recording 80, journeys 264, account 88;
  - from Vietnam: Me and Pro 15, marketing 24, account 30.
  - **Stub changes:**
    - three account checks and one recording check now expect the approved lines;
    - the recording walk's stubs now let a microphone-only request through on a video take, as a real browser does when only the camera is held.
- **Checks.** `npx tsc --noEmit`, `npx vitest run` (61 files, 513 tests) and `npm run build` pass.
- **After the merges:**
  - The email field points at either sign-in line, as LoginEmailError draws it.
  - Profile fields stop at the server's lengths, as the rename field does.
  - The device check and the studio find a device problem with one function (`findDeviceProblem`). The studio now also names a busy microphone.
  - Render tests compile JSX with the automatic runtime.
- **Review** (`plans/reports/code-reviewer-261130-1434-phase-07-08-review.md`): no critical or important defect. Four minor findings, all fixed:
  - FreeResult offers only an analysis that is ready, never the take itself;
  - an ended session in Me's dialogs signs in and comes back;
  - Manage and VietQR move nobody after they have left;
  - the blocked words live in one place.
- **Known, not changed:**
  - The microphone probe may prompt again in a browser that asks on every request.
  - An unrecognised failure after "Try again" shows the studio with its screen-reader line, as a first failure does.
  - Back or Forward onto Pro after "Manage" shows ProError's line again.

## The owner's last answers (2026-11-30)

The owner accepted the four proposals of `plan.md`, "Settled after phase 8". Two of them change the app; the other two keep it as built.

- **Sign-in.** Any failure to send the code shows the line of a mail not sent: a server error, an unknown answer and a lost connection alike. A rate limit keeps its countdown. The email field points at the line (`aria-describedby`), and an address the server refused is also marked invalid (`aria-invalid`).
- **A refused microphone.** On an audio-only take, the device check and the studio say "Microphone is blocked." / "Allow it in your browser settings.". A video take keeps "Camera and mic are blocked.". The boards OnbCheckBlocked, StudioBlocked and their large-screen twins take the `device` prop (canvas version 41), and the check boards show the Audio only segment for the microphone.
- **Checks.**
  - Screens: the blocked boards at both prop values, phone and large screen, 8/8 at 0.00%; the sign-in boards with every failure, 8/8.
  - Flows: sign-in and setup 85/85, phase 8 sign-in and setup 191/191, phase 8 recording 80/80, recording 77/77. The recording walk first missed its take-length check by one millisecond (60,999 ms against 61,000 to 62,000), then passed on a rerun.
  - `npx tsc --noEmit`, `npx vitest run` (60 files, 513 tests) and `npm run build` pass.
