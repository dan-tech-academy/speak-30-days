---
phase: 6
title: Port what the owner approved from phase 3
status: done
---

# Phase 6: Port the approved boards

## Owner's decision (2026-11-30)

"Đồng ý hết các đề xuất của em, làm tiếp đi": every proposal of the review round is approved.

- **Approved boards.** The 63 boards of the page "To approve" (canvas version 35), with the design decisions listed with them. They now sit on the pages "Phone app" and "Large screens" (canvas version 37).
- **Changes to approved boards** (canvas version 37):
  - **Me:** "Edit" and the reminder time are buttons that open the profile and time dialogs.
  - **Done and DeskDone:** the reminder row has its own time button beside the switch.
  - **DeskStudio:** its settings column has "Scroll speed" (words per minute, 140 by default), as DeskStudioSettings draws it. On the phone, the settings button of Studio opens the StudioSettings sheet.
  - **Progress, Free:** the pace target label sits above the track, because the plotted value (121) is under the target. This follows the written rule.
- **Behaviours approved:**
  - A journey longer than 30 days keeps the day list of the large-screen plan at its own height (no stretch to the week column).
  - The delete line of a journey with no take reads "This can’t be undone." alone (done).
  - Only the first journey sets the account's time zone (done).
  - A Free member's bars have no Pro chip (done).
  - The old one-journey screens are deleted (done).
  - Today's "opens" state shows "Day N opens in …" (done).
- **Storage full.** "Go Pro" opens the upgrade screen in a new tab, so the unsaved take stays on Review.
- **Failed analysis.** "Try again" on FeedbackFailed asks for the analysis again. No automatic retry, since the approved board gives the person the action.
- **Pro self-rating.** It is being drawn on the page "To approve" (FeedbackRating, DeskFeedbackRating). It is built only after approval.
- **Questions without a proposal keep the current behaviour:**
  - the tab bar sits at the end of the page;
  - a tap outside a dialog does not close it;
  - a finished journey's days can still take new takes;
  - a finished journey offers no share card of its own;
  - the clean-up parts that are not drawn get no UI: deleting the cleaned copy, the "Cut N parts" line, a Free member's view (no clean-up for Free) and a failed clean-up.

## Groups

Each group follows the method of phase 4 (`phase-04-screens.md`) in its own worktree, from `claude/friendly-einstein-y2swef`.

| Group | Port | Boards | Owns |
|---|---|---|---|
| 1. Sign-in and setup | 5176 | DeskLogin, DeskLoginCodeError, LoginCodeError, DeskOnbGoal, DeskOnbAbout, DeskOnbSetup, DeskOnbCheck, DeskOnbCheckBlocked, DeskOnbCheckFailed, OnbCheckBlocked, OnbCheckFailed, DeskOnbReady | `app/login/**`, `app/onboarding/**`, `app/journeys/new/**`, `login-form.tsx`, `onboarding*.tsx`, `lib/onboarding-flow.ts`, `app/styles/adapt/setup.css` |
| 2. Prep, recording and review | 5177 | DeskPrep, PrepLocked, DeskPrepLocked, StudioBlocked, DeskStudioBlocked, StudioSettings, DeskStudioSettings, DeskStudio (Scroll speed), ReviewSaving, ReviewSaveFailed, ReviewStorageFull, DeskReview, DeskReviewSaving, DeskReviewSaveFailed, DeskReviewStorageFull | `app/journeys/[id]/day/[n]/prep/**`, `.../record/**`, `recorder.tsx`, `use-voice-follow.ts`, `voice-waveform.tsx`, `session-prep.tsx`, `session-studio.tsx`, `session-review.tsx`, `session-prefetch.ts`, `app/styles/adapt/recording.css` |
| 3. Feedback and a recorded day | 5178 | FeedbackProcessing, FeedbackFailed, DeskFeedbackProcessing, DeskFeedbackFailed, DeskFreeResult, DeskDayDetail, DayDetailCleanup, DayDetailCleaning, DayDetailCleaned, DeskDayDetailCleanup, DeskDayDetailCleaning, DeskDayDetailCleaned | `.../take/**`, `app/journeys/[id]/day/[n]/page.tsx`, `session-feedback.tsx`, `journeys-day.tsx`, `journeys-day-takes.tsx`, `app/styles/adapt/feedback.css` |
| 4. Today | 5179 | MainRename, DeskTodayRename, MainFree, DeskTodayFree, DeskDone, Done (reminder row) | `app/today/**`, `today*.tsx`, `journey-dialogs.tsx` (the rename dialog serves Journeys too), `app/styles/adapt/today.css` |
| 5. Journeys | 5181 | JourneysFinished, JourneyFinished, DeskJourneyFinished, DeskComplete, CompleteShare, DeskCompleteShare, Progress (Free label), long plans | `app/journeys/page.tsx`, `app/journeys/[id]/page.tsx`, `.../progress/**`, `.../takes/**`, `.../complete/**`, `.../share-card/**`, `journeys-*.tsx` except `journeys-day*.tsx`, `lib/journey-charts.ts`, `app/styles/adapt/journeys.css` |
| 6. Me, Pro and the rest | 5180 | DeskMe, DeskMeEditProfile, DeskMeReminderTime, DeskMeFree, MeEditProfile, MeReminderTime, MeFree, Me (buttons), DeskPro, DeskProVietnam, DeskVietQR, NotFound, DeskNotFound, Unsubscribe, DeskUnsubscribe | `app/me/**`, `app/pro/**`, `app/unsubscribe/**`, `app/not-found.tsx`, `me-*.tsx`, `pro-*.tsx`, `vietqr-*.tsx`, `reminder-time-dialog.tsx` (new, used by Done too), `app/styles/adapt/account.css` |

## Shared work

- **The reminder time dialog.** `app/components/reminder-time-dialog.tsx` belongs to group 6. Its interface is fixed so group 4 can open it from Done:

  ```tsx
  <ReminderTimeDialog hour={20} center={false} onClose={() => {}} onSaved={(hour) => {}} />
  ```

  - It saves with `POST /api/preferences { reminder_hour }`.
  - `center` puts it in the middle of a large screen.
- **Styles.**
  - The artboards' rules are in `app/styles/screens/`. They are generated from the canvas (`$S/port/sync_screen_css.py`) and never edited by hand.
  - A group's app-only rules go in its own file in `app/styles/adapt/`.
- **Comparison tools.** `$S/port/compare.cjs` reads the canvas from disk; the preview server no longer runs. An entry can carry `props` (the board's state) and `init` (a script run before the page loads, for states the seed cannot reach). `$S/port/shot-boards.cjs` screenshots boards.

## Verification

As in phase 5:
- every board compared below 0.1%, except live media;
- the flows walked;
- tests, typecheck and build pass;
- a review of the change set.

## Results (2026-11-30)

All six groups are merged on `claude/friendly-einstein-y2swef`. Their reports are `plans/reports/fullstack-developer-261130-1040-phase-06-group-*.md`.

- **Screens.** 141 comparisons on the merged app, against canvas version 37, at the design's moment with a fresh seed.
  - 113 differ by less than 0.1%.
  - 20 carry live media: the device check, the studio and the review in every state. Outside the camera frame, the clock and the script position, no pixel differs.
  - FeedbackProcessing and FeedbackFailed differ by 0.12%, because of the seed's sample text. Their `-sample` entries match at 0.00%.
  - DayDetailCleanup differs by 0.33%, because of the overlay's anchoring. Its `-frame` entry matches at 0.00%.
  - MainRename and MeEditProfile (0.71%), and DeskTodayRename and DeskMeEditProfile (0.21%), show the focus ring of the focused name field.
  - MeFree differs by 0.35%, because the seeded Free account has its own address and storage.
  - The 404 entries answer 404, as they should.
  - The review fixes came after this comparison. They change no markup a board draws (the large-screen Free result's new alert renders nothing unless a save fails), so it stands.
  - From Vietnam (`DEV_COUNTRY=VN`), after the review fixes:
    - PricingVietnam, ProVietnam and DeskProVietnam match at 0.00%.
    - VietQR (9.93%) and DeskVietQR (3.84%) differ by the real QR code and transfer note. With those masked, both match at 0.00%.
    - The Me and Pro walk (15/15) and the marketing walk (24/24) pass.
    - A paid order opens Me with a full load, with the Pro chip.
- **Flows.** Every group's script walked the merged app, each on a fresh seed (`$S/port/run-all-flows.sh`).
  - In the first walk, three checks failed and two scripts stopped. Each was a script written for the code before the merge:
    - a `select` where the reminder dialog now has hour buttons;
    - `/billing` where a running card subscription now goes to `/pro`;
    - the path of a worktree that no longer exists;
    - two database steps the runner did not do yet.
  - With the scripts fixed, every flow passes:
    - sign-in and setup 85/85;
    - recording 77/77;
    - feedback 71/71;
    - Today 90/90;
    - Journeys 86/86, the share card 29/29, long plans as expected;
    - Me and Pro 81/81;
    - the marketing pages 23/23.
  - After the review fixes, the whole walk passed again: 548 checks, none failed.
- **Checks.** `npx tsc --noEmit`, `npx vitest run` (54 files, 431 tests) and `npm run build` pass.
- **Review.** `plans/reports/code-reviewer-261130-1140-phase-06-review.md` found no critical defect, one important and seven minor.
  - **Fixed, each with a test where a rule changed:**
    - Profile edits from Me now survive a later first-journey setup (finding 1).
    - A late upload retry no longer deletes a saved take's file (3).
    - A take too large to transcribe spends no AI call on "Try again" (4).
    - Journey dialogs no longer navigate after the person has left (5).
    - The share card runs one share or save at a time (6).
    - The large-screen Free result announces a failed save (7).
    - The Pro chip shows right after a payment, because Me then loads in full (the review's open question 1, confirmed on the running app).
  - **Not changed:**
    - The unread bodies of one-off requests (8) hold nothing once the browser collects the response; the earlier fix was for polling loops.
    - Finding 2 is a question for the owner (`plan.md`, "Waiting for the owner").
