---
phase: 7
title: Build the owner's answers to the phase 6 questions
status: done
---

# Phase 7: The owner's answers

## Owner's decision (2026-11-30)

The owner replied "làm tiếp cho xong em nhé" to the 13 questions of `plan.md`, each of which carried a proposal. That reply is taken as approval of every proposal.

New states still follow owner decision 2 of the port: they are drawn on the canvas first and built only after approval.

## Built

| # | Question | What the app does now |
|---|---|---|
| 1 | Self-rating on Pro | The ready feedback ends with "Rate it in 20 seconds" (FeedbackRating, DeskFeedbackRating). The plans promise "Self-rating after every take" on Free and Pro, so it shows on every take's feedback. The questions and their saving are one module shared with FreeResult (`app/components/session-self-rating.tsx`). |
| 3 | Dialogs on a short phone window | The overlay scrolls. Auto margins keep every tile where the boards draw it whenever it fits (`app/styles/app.css`). |
| 6 | A Free take whose analysis failed after the free analysis went to another take | It shows FreeResult, because its analysis cannot be asked for again (`loadTake` in `lib/journeys.ts`). |
| 8 | Editing a profile that does not exist yet | Edit on Me links to setup. Setup starts at Goal, and About is its second step; the device check would send a person without goals back to Goal anyway. |

## Kept as built

Days further ahead (7), Back while the AI writes (9), focus in the rename and profile dialogs (11), and the scroll speed (13).

## Drawn for approval

The boards below were drawn on the canvas page "To approve" (version 39) and approved on 2026-11-30; phase 8 builds them. The reports are `plans/reports/ui-ux-designer-261130-1228-long-card-pro-storage-step-bar.md` and `plans/reports/ui-ux-designer-261130-1228-device-states-error-line.md`.

| # | Answer | Boards |
|---|---|---|
| 2 | A share card for long journeys: 60 days in rows of 15 and 90 days in rows of 18, so the facts and the footer sit where they do on the 30-day card | ShareCardLong (`days` 60 or 90) |
| 5 | Full storage on Pro: "Delete older takes to save this one.", with no Pro offer | ReviewStorageFullPro, DeskReviewStorageFullPro |
| 12 | A later journey shows only its two steps ("Step 1 of 2", "Step 2 of 2"; Ready then reads "Done 2 of 2") | NewGoal, NewSetup, DeskNewSetup |
| 4 | A missing or busy camera: "No camera found." or "Your camera is in use.", with the blocked boards' actions | OnbCheckNoDevice, DeskOnbCheckNoDevice, StudioNoDevice, DeskStudioNoDevice (`reason` missing or busy) |
| 10 | One error line, LoginCodeError's alert, under the field it concerns or above the action that retries | LoginEmailError, DeskLoginEmailError, MainRenameError, MeEditProfileError, MainDeleteError, MeReminderTimeError, ProError, DeskProError, VietQRError |

FeedbackRating and DeskFeedbackRating, now built, moved to the pages "Phone app" and "Large screens".

Questions the drawings raised, each with a proposal (in brackets):
1. **Full storage on Pro.** The line has no link, and leaving Review loses the unsaved take. (Add "See takes", opening the journey's takes in a new tab, as "See Pro" does on Free.)
2. **A later journey's setup** has no way back to Today. (Add a back link to Today in its bar.)
3. **The device check's sample sentence** reads "This is my first day on camera." on a later journey too. (Keep it for the first journey; a later journey reads "This is day 1 of my new journey.")
4. **A missing or busy microphone** is not drawn. (The same boards with "No microphone found." and "Your microphone is in use.")
5. **An empty field.** As drawn, Save stays enabled and shows the error line. (Keep as drawn.)
6. **"Manage" on Me** falls back to Pro when the billing portal cannot open. (Show the same error line on Pro.)

## Verification

- **Screens:**
  - FeedbackRating and DeskFeedbackRating, rated and not rated yet, differ by 0.07% and 0.00%. On the phone, the dock's label sits 1 px lower.
  - FreeResult and DeskFreeResult still match at 0.00%.
  - All 23 dialog comparisons give the same results as before the overlay change.
- **Behaviour:**
  - On a 600 px window, the share sheet scrolls to its top and to its last action. At 844 px it sits at the bottom, as drawn.
  - The rating walk passes 12 of 12 on both sizes: two answers save nothing, the third saves, and a reload shows the answers.
  - Me without a profile passes 6 of 6: Edit is a link to setup that looks exactly like the button.
- **The whole walk** passes again: 548 checks.
- **Checks:** `npx tsc --noEmit`, `npx vitest run` (54 files, 433 tests) and `npm run build` pass.
