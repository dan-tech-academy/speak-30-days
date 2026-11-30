---
phase: 8
title: Port the states the owner approved in round 13
status: in progress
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
  - `NO_DEVICE_WORDS` holds the boards' words.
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
