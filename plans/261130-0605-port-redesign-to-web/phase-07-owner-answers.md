---
phase: 7
title: Build the owner's answers to the phase 6 questions
status: in progress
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

Two designers are drawing these on the page "To approve":
- the share card of a long journey (2);
- a missing or busy camera or microphone (4);
- full storage on Pro (5);
- the shared error line (10);
- the later journey's step bar (12).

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
- **Checks:** `npx tsc --noEmit` and `npx vitest run` (54 files, 433 tests) pass.
