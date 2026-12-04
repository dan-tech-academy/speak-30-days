---
phase: 5
title: "Prep from the approved boards"
status: completed
priority: P1
effort: "12h"
dependencies: [2, 3, 4]
---

# Phase 5: Prep from the approved boards

<!-- Updated: Red Team Review - depends on the server phases only; errors mapped by code with ways out; unsaved work kept; marking compares the text as written over the whole script; one paragraph rule shared with Day detail; writing a script by hand on a day without one; the day opening at midnight; one style file per board -->
<!-- Updated: Validation Session 1 - the owner's words for the states the boards do not draw: the locked-day dialog on a day further ahead or with no day open, a failed save, a script being rewritten, a refused Rewrite, leaving with unsaved changes, writing a script by hand -->

## Goal

Prep, on phones and large screens, edits and saves the script, runs the AI coach on Pro, shows proposals with the changed words marked, handles every error in place without losing what the person typed, and on a Free day that is not open yet offers the Pro dialog on Record, exactly as the boards draw it.

## Context

- Boards: PrepScript, PrepScriptEdit, PrepScriptSaved, PrepScriptCoach, PrepScriptReview, PrepScriptWorking, PrepScriptProposal, PrepScriptCurrent, PrepScriptUnavailable, PrepScriptLimit, PrepScriptFailed, PrepScriptChanged, PrepScriptFree, PrepScriptTakes, PrepLockedFree, PrepLockedFreeDialog, PrepAheadPro, and their `Desk*` boards. Read each by file name from the live canvas with the Artifact read action (`path`); file names do not change when phase 1 moves boards, so this phase does not wait for it. PrepScript and DeskPrepScript can be played through to see every transition.
- The board markup is the contract, as for the port (`plans/261130-0605-port-redesign-to-web/plan.md`): the same elements, classes, inline styles and text; sample data becomes real data; `*.dc.html` links become routes (Studio to `/journeys/[id]/day/[n]/record?kind=`, Pro and DeskPro to `/pro`, Main and DeskToday to `/today`, the Journey boards to `/journeys/[id]`, a Prep board to that day's Prep). Anything a board does not draw comes from the owner's words below, or goes to the owner first.
- Today's Prep: `app/components/session-prep.tsx` (one state for both layouts, both mounted at `:192` and `:221`), `SessionBar`, `Rundown`, `Seg`, `useConfirm` (`app/components/confirm-dialog.tsx:102`), `ErrorLine`, `useHeightGlide`, `RevealText`; screen styles in `app/styles/screens/prep.css` and `desk-prep.css`, imported from `app/globals.css`. The locked-day screen (`app/components/session-prep-locked.tsx`, styles imported at `globals.css:31` and `:77`) is retired by PrepLockedFree.
- APIs from phases 2 to 4: `PATCH .../script` (its `200 { script }` is the next `base`), `POST .../script` with `regenerate=1` and `{ base }`, `POST .../script/review`, `POST .../script/revise`, and `loadDay`'s `day.recordable`, `open_day_number`, `day.state`, `takes`, `is_pro`, `opens_in_ms`. Errors carry a code in `error`; two different 409s exist (`script_changed` with `script`, `script_in_progress` without).
- Limits and paragraphs come from `lib/script-rules.ts` (phase 4), which client code may import.
- Marking uses the teleprompter's tokenizer (`tokenizeScript`, `lib/script-align.ts:28`) for token boundaries only: its `norm` lowercases and strips punctuation and combining marks (`lib/fillers.ts:19-22`), which would hide case, punctuation and Hindi or Thai mark changes. Tokens carry their offsets (`ScriptToken { start, end }`, `lib/script-align.ts:4`). Length uses `countSpokenUnits` and `estimateSeconds` (`lib/speaking-rate.ts`).
- Day detail splits paragraphs on blank lines only (`app/components/journeys-day.tsx:13-15`) while Prep splits on any line break; one Enter in the editor makes a single line break.
- The recorder already warns before leaving with unsaved work (`app/components/recorder.tsx:289-299`).
- Board styles live one file per board under `app/styles/screens/`, generated from the canvas by the port's sync script (`/tmp/claude-0/-home-user-speak-30-days/dad4eec4-a19b-543f-aa47-764bf60f53f3/scratchpad/port/sync_screen_css.py`), never edited by hand, and imported in alphabetical order in `globals.css`.
- Words for states the boards do not draw, chosen by the owner at validation:
  - A failed save, draft or proposal kept: "Couldn't save the script. Please retry."
  - A script being rewritten elsewhere: "This script is being rewritten. Try again in a moment."
  - A Rewrite refused because the script changed: "This script changed on another device, so it wasn't rewritten. Here's the newer one." (phase 2 adds it). A review or edit refused for the same reason shows its first and last sentences: "This script changed on another device. Here's the newer one."
  - Leaving with a draft or a proposal open: "Leave without saving?", "Your changes to this script aren't saved.", "Keep editing" and "Leave".
  - Writing the script by hand where it could not be written: "Write my own" next to "Try again".
  - The locked-day dialog on a day further ahead (state `locked`): "On Free, Day {n} opens the day after you record Day {n-1}. Pro opens every day of your journey." On the next day (state `midnight`) it reads as drawn. With no day open (`open_day_number` null) it drops "Record Day {open}" and keeps Go Pro and Not now.

## Files to Create / Modify

- Create: `lib/script-diff.ts` and `lib/script-diff.test.ts` (proposal marking)
- Create: `app/components/session-prep-state.ts` and `app/components/session-prep-state.test.ts` (the screen's states and transitions, pure)
- Create: `app/components/session-prep-draft.ts` and its test (the unsaved draft kept on the device)
- Create: `app/components/session-prep-script.tsx` (script card: reading, editing, proposal; toolbar), `app/components/session-prep-coach.tsx` (the coach, as the phone sheet and the desk card), `app/components/session-prep-dialogs.tsx` (Rewrite and the locked-day dialog)
- Modify: `app/components/session-prep.tsx` (requests, layout, dock and side column)
- Modify: `app/journeys/[id]/day/[n]/prep/page.tsx` (always Prep, with the new props)
- Modify: `app/components/journeys-day.tsx` (shared paragraph rule)
- Create: one style file per new board under `app/styles/screens/`, as the sync script names them; modify `app/globals.css` (their imports in order)
- Delete in the same change as their imports: `app/components/session-prep-locked.tsx`, `app/styles/screens/prep-locked.css`, `app/styles/screens/desk-prep-locked.css` (`globals.css:31`, `:77`)
- Modify: `app/components/session-parts.tsx` and `app/components/session-parts.test.ts` (the new lines join `MESSAGES`)

## Tasks & Steps

1. `lib/script-diff.ts`: `markProposal(current, proposal, language)` returns paragraphs of `{ text, mark }` segments for the Suggested view (new text marked) and the Current view (removed text marked), keeping the original spacing.
   - Tokens: `tokenizeScript` boundaries, compared by their own text in NFC form, case, punctuation and marks kept; punctuation and paragraph breaks are tokens of their own; in character languages tokens are grapheme clusters (`Intl.Segmenter`).
   - Alignment: trim the common prefix and suffix, then one longest-common-subsequence table over the rest of the whole script, so no paragraph pairing is needed. Reuse `lcsAlignment` (`lib/script-align.ts:89`) if its signature fits; the two existing tables stay as they are. Above about 4 million cells, mark each changed paragraph whole instead.
   - Runs of changes separated by one or two unchanged tokens merge into one mark.
   - Tests: an English word change marks that word only; Vietnamese syllables; a Japanese sentence marks changed characters only; Hindi "कम" to "काम" and Thai "ไม่" to "ไม้" are marked; a punctuation-only change (", and" to ". And"); a case-only change; a sentence split into two paragraphs; every paragraph changed by one word marks only those words; a paragraph inserted at the top; an identical proposal marks nothing; a 6,000-character script stays under the cell budget.
2. `session-prep-state.ts`: the states of the boards (reading, editing, saving, saved, changed, coach idle, reviewing, review, working, proposal, and the errors unavailable, limit and failed) and the events between them. Errors are mapped by their `error` code, never by status alone:
   - Save and Apply: `script_changed` gives the changed state with the draft or proposal kept; `script_in_progress` keeps the draft or proposal with the "being rewritten" line; `invalid_script`, a network failure or a 5xx keeps them with the failed-save line.
   - Review and revise: `script_changed` shows the newer script with its line, the coach idle and the request kept; `script_in_progress` keeps the current script with the "being rewritten" line; `ai_rate_limited` the limit state (the coach's actions hide); `ai_unavailable` unavailable; `ai_request_failed`, `invalid_request`, `persona_required` or a network failure failed, with the request kept; `pro_required` the Free view.
   - Rewrite: `script_changed` shows the returned newer script with the refused-Rewrite line; `script_in_progress` the "being rewritten" line. The first writing of a day's script keeps today's lines.
   - After a successful save the returned `script` becomes the base.
   - Tests cover every transition the playable boards show and each code above.
3. Script card and toolbar (`session-prep-script.tsx`): reading view with the units chip and take length; editing as the board's card textarea (label "Your script", `maxLength` from `MAX_SCRIPT_LENGTH`) with the dock's meter, "{estimate} of {take length}", the unit count and the bar; Save disabled while the draft is empty; Edit, Rewrite (now also on days with takes) and Coach in the toolbar; on Free, Coach is the board's link to `/pro` with its Pro chip.
4. Coach (`session-prep-coach.tsx`), one component for the phone sheet (PrepScriptCoach) and the desk card (DeskPrepScript): "Review my script", the review (summary and up to three suggestions, each with "Try it"; the summary alone when there are none), the request box (`maxLength` from `MAX_SCRIPT_REQUEST_LENGTH`) with Send, the four quick requests, the reading and working statuses, the error lines, and on Free the Pro chip and links to `/pro` without the request box (DeskPrepScriptFree). Statuses announce through `aria-live`.
5. Proposal: the Suggested and Current switch, marks from step 1 computed once per proposal, the request quote above the card, the new length in the meter, and Discard and Apply in the dock (phone) or the side card (desk). Apply saves through `PATCH` with the saved script as `base`.
6. Changed: the notice and "Save my draft" (`PATCH` again with the newer text as `base`) or "Use the newer one" (drop the draft, show the newer script).
7. Saved: the "Script saved" chip as drawn, gone after about two seconds; reduced motion shows it without movement.
8. Record: waits while a draft, a save or a proposal is open (the dock shows their actions instead); on a day that is not `recordable` it carries the lock and opens the locked-day dialog (PrepLockedFreeDialog): "Record Day {n} now with Pro", the sentence for the day's state (as drawn on `midnight`, the owner's words above on `locked`), Go Pro to `/pro`, "Record Day {open}" to that day's Prep only when `open_day_number` is set, Not now. On a day whose state is "midnight", a timer at `opens_in_ms` marks the day recordable, so after midnight Record goes to the recorder; the server checks again when the take is created.
9. Rewrite dialog: the board's words; with takes it adds "Your {n} takes keep the script they were recorded with." ("Your take keeps the script it was recorded with." for one). The request sends `{ base }`.
10. Back link: "Today" to `/today` on today's or a recorded day; "Journey" to the journey on a day whose state is `midnight` or `locked` (PrepLockedFree, PrepAheadPro).
11. Unsaved work, kept by `session-prep-draft.ts`:
    - While a draft or a proposal is open, `beforeunload` warns as the recorder does, and the back link and the Free Coach link to `/pro` ask first through `useConfirm`, with the words above.
    - While editing, the draft and its base are kept in `localStorage` per journey and day (every read and write in try/catch; the screen works without storage). On load, a kept draft whose base equals the server's script opens editing with the draft; one whose base differs opens the changed state with the draft. The kept draft is cleared on a save, Cancel, Discard or "Use the newer one". Proposals are not kept. (Changed by owner decision 6: a proposal is kept in the same place until it is applied or discarded.)
12. A day with no script whose writing failed: "Write my own" next to "Try again" opens the editor empty; its save sends `base: null`.
13. Paragraphs: Prep, the diff and Day detail (`journeys-day.tsx:13-15`) use `scriptParagraphs` from `lib/script-rules.ts`.
14. Prep page: always renders `SessionPrep` with `isPro`, `recordable`, `openDayNumber`, `dayState`, `opensInMs` and the takes count; delete `SessionPrepLocked`, its two style files and their two imports in one change.
15. Styles: run the sync script for the new boards, which writes one file per board under `app/styles/screens/` with its rules under `.s30`; import each in `globals.css` in alphabetical order with the others. If the script is gone, extract each board's rules into its own file the same way. Kit classes are reused, nothing in `kit.css` changes, and no generated file is edited by hand.

## Todo

- [x] Proposal marking with tests in five languages and the punctuation, case and paragraph cases
- [x] Screen states with error codes and tests
- [x] Script card, editor, meter and toolbar with length limits
- [x] Coach sheet and card, Free view, zero suggestions
- [x] Proposal with Suggested and Current, Apply and Discard
- [x] Changed, saved and error states
- [x] Record waits; locked-day dialog on Free; midnight opening
- [x] Rewrite dialog with takes, sending `base`
- [x] Back link by day state
- [x] Unsaved work warned about and kept on the device
- [x] Writing a script by hand on a day without one
- [x] One paragraph rule in Prep, the diff and Day detail
- [x] Prep page always Prep; PrepLocked code, styles and imports removed
- [x] One style file per board, synced from the canvas

## Outcome

- Prep is one screen for every day: `SessionPrep` on both sizes, with its state in `session-prep-state.ts` and its drawing in `session-prep-script.tsx`, `session-prep-coach.tsx` and `session-prep-dialogs.tsx`. The words no board draws and the back link live in `session-prep-view.ts`, with a test. `SessionPrepLocked`, its two style files and the lock's motion rule in `motion.css` are gone.
- Styles: the sync script wrote `prep-script.css` and `desk-prep-script.css` and scoped both to their size, since `.ps-edit` differs between them. They replace `prep.css` and `desk-prep.css` (the boards Prep and DeskPrep, which PrepScript and DeskPrepScript supersede; `.dp-side` sits 58px down now, 38px before) and the two PrepLocked files. The canvas held Prep and DeskPrep until owner decision 6 removed them (phase 1's outcome).
- Choices made where the boards are silent:
  - The review stays through Discard and a closed sheet, until the script changes.
  - On a day that opens at midnight the page asks the server again at midnight (`router.refresh()`), since the day opens only once the day before it is recorded; no timer marks it open on the client.
  - A failed request goes back into the request box when the box is empty, so "Send it again" sends it as it was; words typed there and not sent stay. Enter sends; Shift+Enter starts a new line; the Enter that confirms an input method's word does not send.
  - Edit and Rewrite wait while the script is rewritten or the coach works; the coach waits while the script is rewritten.
  - Rewrite is an alert dialog that starts on "Keep it"; the leave question starts on "Keep editing".
  - The editor takes focus when Edit or "Write my own" opens it; a draft restored on load opens without focus.
  - Cancelling "Write my own" (or "Use the newer one" when the newer script is empty) on a day without a script asks for one again, as opening the day does.
  - The coach's bar is an estimate: 20 seconds for a review, 30 for an edit, held at 92% until the answer comes.
  - The large-screen coach card shows from the start, waiting while the day's first script is written, so the side column does not jump.
  - A locked Day 1, which the app cannot produce, would read only "Pro opens every day of your journey."
- Code review (`reports/code-review-prep-screens.md`): one important and eight minor findings. Seven are fixed:
  - A draft is kept on the device, and leaving asks first, only when it differs from the script it started from. An untouched editor kept an old copy that later offered to save the old script over a newer one.
  - A retried save that meets its own text counts as saved.
  - A new script clears the coach's failure notice.
  - On the phone, the coach's sheet opens again for a review or a failure that arrived after it was closed.
  - Focus moves to "Your script", or to the coach's heading, when the focused control goes away.
  - The locked button is named "Locked Record".
  - The proposal's marks are `ins` and `del`.
  - A lone skill tile keeps plain corners at both sizes. The phone's rule moved from `app.css` to `adapt/recording.css`.
- Owner decision 6, after review: a proposal is kept on the device in the day's place, as a draft is, so the browser's Back loses nothing; it opens again only while the saved script is still the one it changes. Sign-out clears every kept draft and proposal once the server confirms it. The journey rename field ignores the Enter that confirms an input method's word, through the coach's rule (`app/components/ui/enter-key.ts`).
- `npx tsc --noEmit` passes. `npx vitest run lib/script-diff.test.ts app/components`: 20 files, 207 tests pass. `npm run build` completes.

## Verification

- `npx vitest run lib/script-diff.test.ts app/components` passes; `npx tsc --noEmit` passes.
- In local dev (phase 7) every Prep board matches at 390 by 844 and 1440 by 900, for Free and Pro.

## Risks

- `session-prep.tsx` grows past easy reading. Response: keep requests and state in `session-prep.tsx` and `session-prep-state.ts`, and the drawing in the three new components, as listed.
- Marking a long proposal costs time on a slow phone. The common prefix and suffix are trimmed first, the table runs once per proposal and is memoised, and the cell budget caps the work. Signal: input lag when switching views. Response: lower the budget.
- A board leaves a case undrawn (for example a script with no paragraphs). Response: ask the owner before adding visible text, as the port did.
