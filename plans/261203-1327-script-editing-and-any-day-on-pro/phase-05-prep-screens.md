---
phase: 5
title: "Prep from the approved boards"
status: pending
priority: P1
effort: "10h"
dependencies: [1, 2, 3, 4]
---

# Phase 5: Prep from the approved boards

## Goal

Prep, on phones and large screens, edits and saves the script, runs the AI coach on Pro, shows proposals with the changed words marked, handles every error in place, and on a Free day that is not open yet offers the Pro dialog on Record, exactly as the boards draw it.

## Context

- Boards (canvas, pages "Phone app" and "Large screens" after phase 1): PrepScript, PrepScriptEdit, PrepScriptSaved, PrepScriptCoach, PrepScriptReview, PrepScriptWorking, PrepScriptProposal, PrepScriptCurrent, PrepScriptUnavailable, PrepScriptLimit, PrepScriptFailed, PrepScriptChanged, PrepScriptFree, PrepScriptTakes, PrepLockedFree, PrepLockedFreeDialog, PrepAheadPro, and their `Desk*` boards. Read each from the canvas (Artifact read with `path`); PrepScript and DeskPrepScript can be played through to see every transition.
- The board markup is the contract, as for the port (`plans/261130-0605-port-redesign-to-web/plan.md`): the same elements, classes, inline styles and text; sample data becomes real data; `*.dc.html` links become routes (Studio to `/journeys/[id]/day/[n]/record?kind=`, Pro and DeskPro to `/pro`, Main and DeskToday to `/today`, the Journey boards to `/journeys/[id]`, a Prep board to that day's Prep). Anything a board does not draw comes from the validation answers in `plan.md`, or goes to the owner first.
- Today's Prep: `app/components/session-prep.tsx` (one state for both layouts), `SessionBar`, `Rundown`, `Seg`, `useConfirm`, `ErrorLine`, `useHeightGlide`, `RevealText`; screen styles in `app/styles/screens/prep.css` and `desk-prep.css`, imported from `app/globals.css`. The locked-day screen (`app/components/session-prep-locked.tsx`) is retired by PrepLockedFree.
- APIs from phases 2 to 4: `PATCH .../script`, `POST .../script/review`, `POST .../script/revise`, and `loadDay`'s `recordable`, `open_day_number`, `state`, `takes`, `is_pro`.
- Marking uses the teleprompter's tokenizer (`tokenizeScript`, `lib/script-align.ts:28`) so English (words), Vietnamese (syllables) and Japanese (characters) mark alike; length uses `countSpokenUnits` and `estimateSeconds` (`lib/speaking-rate.ts`).

## Files to Create / Modify

- Create: `lib/script-diff.ts` and `lib/script-diff.test.ts` (proposal marking)
- Create: `app/components/session-prep-state.ts` and `app/components/session-prep-state.test.ts` (the screen's states and transitions, pure)
- Create: `app/components/session-prep-script.tsx` (script card: reading, editing, proposal; toolbar), `app/components/session-prep-coach.tsx` (the coach, as the phone sheet and the desk card), `app/components/session-prep-dialogs.tsx` (Rewrite and the locked-day dialog)
- Modify: `app/components/session-prep.tsx` (requests, layout, dock and side column)
- Modify: `app/journeys/[id]/day/[n]/prep/page.tsx` (always Prep, with the new props)
- Create: `app/styles/screens/prep-script.css`, `app/styles/screens/desk-prep-script.css`; modify `app/globals.css`
- Delete once unused: `app/components/session-prep-locked.tsx`, `app/styles/screens/prep-locked.css`, `app/styles/screens/desk-prep-locked.css`
- Modify if messages change: `app/components/session-parts.tsx`, `app/components/session-parts.test.ts`

## Tasks & Steps

1. `lib/script-diff.ts`: `markProposal(current, proposal, language)` returns paragraphs of `{ text, mark }` segments for the Suggested view (new text marked) and the Current view (removed text marked), keeping the original spacing. Paragraphs are aligned first, then tokens inside each pair by longest common subsequence over `tokenizeScript` norms; runs of changes separated by one or two unchanged tokens merge into one mark. Tests: an English word change marks that word only; Vietnamese syllables; a Japanese sentence marks changed characters only; an added and a removed paragraph; an identical proposal marks nothing.
2. `session-prep-state.ts`: the states of the boards (reading, editing, saving, saved, changed, coach idle, reviewing, review, working, proposal, and the errors unavailable, limit and failed) and the events that move between them, with the error mapping: `429` limit (the coach's actions hide), `503` unavailable, `502` or a network failure failed (the request stays in the box), `402` the Free view, `409 script_changed` on Save or Apply the changed state with the draft or proposal kept, `409` on review or revise the newer script shown and the coach idle with the request kept. Tests cover every transition the playable boards show.
3. Script card and toolbar (`session-prep-script.tsx`): reading view with the units chip and take length; editing as the board's card textarea (label "Your script") with the dock's meter, "{estimate} of {take length}", the unit count and the bar; Edit, Rewrite (now also on days with takes) and Coach in the toolbar; on Free, Coach is the board's link to `/pro` with its Pro chip.
4. Coach (`session-prep-coach.tsx`), one component for the phone sheet (PrepScriptCoach) and the desk card (DeskPrepScript): "Review my script", the review (summary and up to three suggestions, each with "Try it"), the request box with Send, the four quick requests, the reading and working statuses, the three error lines, and on Free the Pro chip and links to `/pro` without the request box (DeskPrepScriptFree). Statuses announce through `aria-live`.
5. Proposal: the Suggested and Current switch, marks from step 1, the request quote above the card, the new length in the meter, and Discard and Apply in the dock (phone) or the side card (desk). Apply saves through `PATCH` with the saved script as `base`.
6. Changed: the notice and "Save my draft" (`PATCH` again with the newer text as `base`) or "Use the newer one" (drop the draft, show the newer script).
7. Saved: the "Script saved" chip as drawn, gone after about two seconds; reduced motion shows it without movement.
8. Record: waits while a draft, a save or a proposal is open (the dock shows their actions instead); on a day that is not `recordable` it carries the lock and opens the locked-day dialog (PrepLockedFreeDialog): "Record Day {n} now with Pro", the sentence for the day's state from the boards or the validation answer, Go Pro to `/pro`, "Record Day {open}" to that day's Prep only when `open_day_number` is set, Not now.
9. Rewrite dialog: the board's words; with takes it adds "Your {n} takes keep the script they were recorded with." ("Your take keeps the script it was recorded with." for one).
10. Back link: "Today" to `/today` on today's or a recorded day; "Journey" to the journey on a day whose state is `midnight` or `locked` (PrepLockedFree, PrepAheadPro).
11. Prep page: always renders `SessionPrep` with `isPro`, `recordable`, `openDayNumber`, `dayState` and the takes count; delete `SessionPrepLocked` and its two style files once nothing imports them.
12. Styles: the boards' new rules go into `prep-script.css` and `desk-prep-script.css` under `.s30`, imported after `prep.css` and `desk-prep.css`; kit classes are reused, nothing in `kit.css` changes.

## Todo

- [ ] Proposal marking with tests in three languages
- [ ] Screen states with tests
- [ ] Script card, editor, meter and toolbar
- [ ] Coach sheet and card, Free view
- [ ] Proposal with Suggested and Current, Apply and Discard
- [ ] Changed, saved and error states
- [ ] Record waits; locked-day dialog on Free
- [ ] Rewrite dialog with takes
- [ ] Back link by day state
- [ ] Prep page always Prep; PrepLocked code and styles removed
- [ ] Board styles ported

## Verification

- `npx vitest run lib/script-diff.test.ts app/components` passes; `npx tsc --noEmit` passes.
- In local dev (phase 7) every Prep board matches at 390 by 844 and 1440 by 900, for Free and Pro.

## Risks

- `session-prep.tsx` grows past easy reading. Response: keep requests and state in `session-prep.tsx` and the drawing in the three new components, as listed.
- Marking a long proposal costs time on a slow phone (the subsequence table is paragraph by paragraph, at most a few hundred tokens each). Signal: input lag when switching views. Response: compute once per proposal and memoise.
- A board leaves a case undrawn (for example a script with no paragraphs). Response: ask the owner before adding visible text, as the port did.
