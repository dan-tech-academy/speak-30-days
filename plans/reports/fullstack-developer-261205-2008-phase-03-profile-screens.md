# Phase implementation report: profile screens (Me, its dialog, About, Goal)

## Executed phase
- Phase: `phase-03-profile-screens.md`, the component part. The board styles were already committed in 20633d5.
- Plan: `plans/261205-0636-richer-profile-and-vietnamese/`
- Status: completed. I checked the markup against the boards with static renders, and the behaviour in headless Chrome with the built CSS. The running app with the seeded accounts is left for the orchestrator, as briefed.
- Branch: `feat/richer-speaker-profile`. Nothing is committed.

## Files changed

### New
- `app/components/ui/picks.tsx` (123 lines): a group of picks that take several answers, with Other and its one-line field.
- `app/components/ui/grow-text.tsx` (99 lines): a `textarea.input` that grows with its text. It has a `maxLength` and shows the count `pf-count` from 400 characters, and also when the text is over the limit.

### Modified (changed lines from `git diff --stat`)
- `app/components/me-screen.tsx` (133):
  - the board's rows;
  - Show more and Show less;
  - the email and Sign out under the name;
  - no Sign out at the end of the page.
- `app/components/me-actions.tsx` (25): `MeSignOut({ email })` draws the email row with the icon button, and the failure line under it.
- `app/components/me-profile-dialog.tsx` (223):
  - the board's fields: Name, Work, Audience picks plus Other, needs, Goal picks plus Other, Story, Belief, To improve;
  - a pinned title, a scrolling `pf-body`, and a pinned footer;
  - phase 2's save logic, unchanged.
- `app/components/onboarding-about.tsx` (81): built from OnbAboutPicks.
  - Fields: Name (80 characters), Work, the audience picks plus Other, needs, and the fold with story and belief.
  - Each text takes 500 characters, grows with its text, and shows the count.
  - Continue puts the cursor in the first missing answer.
- `app/components/onboarding-goal.tsx` (4): doc comment only. It already renders the seven goals from `JOURNEY_GOAL_KEYS`, and NewGoal shares it.
- `app/components/me-view.ts` (30) and `me-view.test.ts` (70): `meRows(profile)` with `MeRow` and `MeRowKey`, and six tests.
- `lib/profile-rules.ts` (12) and `profile-rules.test.ts` (20): `textCount(length, max)`, and three tests.
- `app/styles/motion.css` (17):
  - the email row's fade-in;
  - the sign-out step-back, written for the button's new place;
  - the rule for the removed end-of-page button is gone.

### Unchanged
- `app/components/ui/dialog.tsx`: no footer slot was needed. The title, `pf-body` and the footer stack are children of the tile, and the board's `.pf-sheet` and `.pf-body` rules pin them.
- No screen CSS, page component, or backend file was touched.

## Departures from the boards, and why
1. **Me text rows:** every text row is a `p.me-story` with an id, not only Story. That covers Work, the needs under the Audience chips, Story, Belief and To improve.
   - Why: the decision is that any row over three lines clamps, and the clamp rule sits on `.me-story.is-shut`.
   - Short rows still look like the board's plain `dd` text.
   - The needs `p` keeps the `.me-tags + p` spacing.
2. **Ids:** phone text ids are `me-<row>`, so Story keeps the board's `me-story`. Desk ids are `dme-<row>`, because both markups are on the same page.
3. **Show more / Show less:** one button switches its words and `aria-expanded`, where the board has two conditional buttons. The markup in each state is the board's.
4. **Dialog text boxes:** they render `rows="1"`, not the board's sample rows (2, 9, 3, 13).
   - With `field-sizing: content`, rows do not size the box.
   - The board's empty boxes are `rows="1"`.
   - The script fallback treats rows as the least height.
5. **`.pf-body.is-end` is not used.** It is the board's device for drawing MeProfileEditMore scrolled to its end. The app's body really scrolls.
6. **Sign-out failure line:** it sits in a wrapper with `padding-top: 12px` under the email row.
   - No board draws this state.
   - The negative margins let the icon button's touch area reach 12.5px below the email, and the gap keeps the line clear of it.
7. **Other's states:** no board draws these.
   - Pressing Other on puts the cursor in its field.
   - After a press or typing, Other stays on even with its words deleted, until it is pressed off.
   - Turning it off empties its words, and turning it on again brings them back.
8. **Refused Save:** a Save stopped by the checks or by a 400 scrolls the first field with a line into view inside `pf-body` (`block: "nearest"`), because Save is pinned. Lines are still announced by `role="alert"`, as before.
9. **About's text boxes:** they grow with their text, with the board's rows as the least height.
   - The growing runs through the script, since setup has no `field-sizing` rule.
   - They take `maxLength` 500 (the name 80) and show the same count from 400.
   - The board's About boxes have no limit or count; the phase asks for both.
10. **`aria-describedby`:**
    - A text box names its error line and its count.
    - The picks group names its line when the line is about the picks (no pick and no Other).
    - The Other field names the line, with `aria-invalid`, when the line is about its words (over 500).
11. **Language and Danger zone** are left out, as decided for PR 1.

These match the boards and are not departures:
- the footer: the failed line, Save and Cancel in `stack --gap 10px`;
- the picks markup;
- `pf-count` with the id `<box>-count`;
- About's belief field, `about-opinion` / `opinion`;
- `p.caption.me-mail` plus `btn btn-icon me-out` with `ic is-s`.

## CSS fixes
None. The ported board rules needed no correction. `app/styles/adapt/*.css` and `app.css` hold no stale Me selectors.

## Tests and build
- `npx vitest run`: 85 files passed and 1 skipped (86). 829 tests passed and 3 skipped (832). The baseline was 820; the 9 new tests are `textCount` ×3 and `meRows` ×6.
- `npx tsc --noEmit`: exit 0, no output.
- `npm run build`: exit 0, "Build complete."
  - Only the framework's existing warnings remain: SOURCEMAP_BROKEN from the rsc plugins, and INEFFECTIVE_DYNAMIC_IMPORT for layout, not-found and the vinext shims.
  - The built CSS keeps the new `:is(main, main :has(.me-out))` selectors.
- Other checks, run without the dev server:
  - Static renders of Me (phone and desk), the dialog, About and Goal, compared with the boards.
  - Headless Chrome, using the built CSS:
    - At 390px only the long Story gets Show more, and the hidden desk markup is skipped.
    - The dialog tile fits the overlay, and its body scrolls (506 of 1517px).
    - The dialog's boxes grow through `field-sizing`.
    - About's boxes grow through the script (100px to 196px, and back).
    - While signing out, the avatar, name, email and sections step back, and the button does not.

## What to check in the running app
1. **Me with `dev-session-profile`:**
   - The phone at 390×844 against MeProfile, and the desk at 1440×900 against DeskMeProfile, leaving out Language and the Danger zone.
   - Story clamps with Show more, then Show less.
   - Resize across 900px: the markup that comes into view measures itself.
2. **The edit dialog:**
   - At 390×844 and 390×664: the sheet sits near the top, the title is pinned, the body scrolls, and Save and Cancel stay pinned.
   - At 1440×900: centred, about 640px wide.
   - Name takes focus, Tab stays inside the dialog, and Escape closes it.
3. **Lines and the count:**
   - An empty Work shows its line.
   - Every audience pick off, with Other off, shows a line under the picks.
   - The first line scrolls into view, and editing that field clears it.
   - Past 400 characters the count shows, and 500 is the limit.
   - Offline, the failed line shows above Save.
4. **Other:**
   - A press shows the field with the cursor in it.
   - Off, then on again, brings the words back.
   - Once saved, Me shows it as the last chip.
5. **`dev-session-dan` (older profile):** the old audience text shows as the needs, and the goals as picks or Other. Edit, save and reload.
6. **`dev-session-free`:** the Free state, and the reminder time sheet.
7. **`dev-session-empty`:**
   - About needs a name, a work, and a pick or Other.
   - Continue puts the cursor in the first pick, or in the Other field when it is on.
   - Me then shows the picks.
8. **`dev-session-done`:** About shows what Me shows. Change only Work and finish setup; Me keeps every other field.
9. **Sign out:**
   - The icon sits right of the email and fades in with it.
   - The page steps back while signing out, and the button does not.
   - With the network off, the failure line shows 12px under the email row.
10. **Goal step and NewGoal:** both show seven goals.
11. **iOS Simulator Safari, phone sheet:** focus a field near the bottom. Save and Cancel stay in view, or the field scrolls above the keyboard.
12. **A browser without `field-sizing: content`:** the dialog's boxes grow through the script and show one line when empty.

## Unresolved questions
1. Is the 12px gap above the sign-out failure line right? No board draws that state.
2. Should the needs paragraph under the Audience chips clamp at three lines with Show more, as the other text rows do? It clamps now; the board draws a plain `p`.
3. `plan.md` and `phase-02-profile-data-and-api.md` show as modified in the working tree. I did not edit them.
4. The phase file's Todo and status are not updated. The phase file was not in my file list, and its last box, comparing the running app with the boards, is the orchestrator's.
