---
phase: 3
title: "Profile screens: Me, its dialog, About and Goal"
status: completed
priority: P1
effort: "8h"
dependencies: [1, 2]
---

# Phase 3: Profile screens: Me, its dialog, About and Goal

## Goal

Me, its profile dialog, setup's About step and the Goal steps match the approved boards and save through phase 2's API and view model.

## Context

- Boards (approved at canvas version `1796456854-ca5a`, copies in the session's `approved-boards/approved/` folder): `MeProfile`, `MeProfileEdit`, `MeProfileEditMore`, `MeProfileEditError`, `OnbAboutPicks`, `OnbGoalMore` and the desk boards `DeskMeProfile`, `DeskMeProfileEdit`, `DeskMeProfileEditMore`, `DeskOnbAboutPicks`, `DeskOnbGoalMore`. The dialog boards import `MeProfile` with a `sheet` prop, so `MeProfile.dc.html` holds the markup and rules of Me, the dialog, the Free state (`free`) and the reminder time sheet (`sheet: time`). The Vietnamese boards are built in phase 7.
- PR 1 leaves out two sections these boards draw: Language (phase 6) and the Danger zone with its dialog and `.me-del` rules (phase 10). The comparison with the boards skips both.
- The port's convention (`plans/261130-0605-port-redesign-to-web/plan.md`): the board markup is the contract, and each board's own rules go into `app/styles/screens/<board>.css`, imported from `app/globals.css`. The script the port used to scope those rules (`port/artboard_to_jsx.py`) is gone, so the rules are scoped by hand: phone boards under `.s30.phone`, desk boards under `.s30:not(.phone)`, as the existing screen files are.
- Today: `app/components/me-screen.tsx` (rows), `app/components/me-profile-dialog.tsx` (one-line inputs), `app/components/ui/dialog.tsx` (the sheet and centred dialog), `app/components/onboarding-about.tsx`, `app/components/onboarding-goal.tsx`. Phase 2 left these compiling on the new view model without their new design.
- Sign out (owner decision 6): an icon button beside the email under the name, in place of the button at the end of Me. Today `MeSignOut` (`app/components/me-actions.tsx`) renders its failure line above a text button, and `app/styles/motion.css` finds it as a direct child of `main` (`main:has(> .me-out)`, `main:has(> .me-out[aria-busy="true"]) > :not(.me-out)`, `.me-grid ~ .me-out`), fades the email in as `.avatar + .stack > .caption`, and nudges `.me-out > svg` on hover.
- Owner decision 9: the Other text of Audience and Goal shows on Me as one more chip; a text over 500 characters gets "Shorten this to 500 characters, then save."

## Styles

- Copy the approved `kit.css` to `app/styles/kit.css`. Its only change is `.picks` and `.pick`.
- Do not copy the canvas `web.css`. It still has the `.w-weeks` rules that commit 3380102 removed with the landing section, and no profile board changed it.
- Create the screen files from the boards' own rules: `me-profile.css` and `desk-me-profile.css`, `onb-about-picks.css` and `desk-onb-about-picks.css`, `onb-goal-more.css` and `desk-onb-goal-more.css`. Leave out rules for the board frame (such as `.s30.phone{min-height:…}`, which would override `app/styles/app.css`'s `100dvh`) and for Language and the Danger zone.
- Delete the files of the boards these replace: `me.css`, `me-free.css`, `me-edit-profile.css`, `me-edit-profile-error.css`, `me-reminder-time.css`, `me-reminder-time-error.css`, `desk-me.css`, and the setup files `OnbAboutPicks` and `OnbGoalMore` replace. Before deleting a setup file, check which screens still use its rules (`NewGoal` shares the Goal step's component). Today's Me files would otherwise override the approved rows: they set `.me-kv` to a 96px label column and give `.me-out` a filled background, and they are imported after any `me-profile*.css`.
- Update `app/globals.css` imports.
- Check: `grep -n "me-kv\|me-out" app/styles/screens/*.css` finds only the new files.

## Files to Create / Modify

- Create: `app/components/ui/picks.tsx` (several-choice picks with Other and its field; a group with a label, `aria-pressed` per pick, the Other field labelled, placeholder "Your own").
- Create: `app/components/ui/grow-text.tsx` (a textarea that grows with its text, as the board's `field-sizing: content`, with a fallback where the browser lacks it; `maxLength`; the count "460/500" from 400 characters, and over the limit for an older value).
- Modify: `app/components/me-screen.tsx`:
  - The rows in the board's order: Work, Audience (chips for the picks and Other, the needs under them), Goal (chips for the picks and Other), Story, Belief, To improve. An empty row reads "Not added yet" in the muted text color. A list keeps one item per line.
  - Any text row longer than three lines shows three and "Show more", then "Show less". Measure on the markup that is visible (Me renders the phone and desk markup at once), and again after a resize.
  - Me without a profile keeps today's behaviour: Edit leads to setup, and the rows read "Not added yet".
  - `AccountHeading` puts the email and `MeSignOut` in one row; the phone and desk layouts drop the Sign out button at their end.
- Modify: `app/components/me-actions.tsx` (`MeSignOut` draws only the icon, labelled "Sign out"; its failure line shows under the email row, since the row has no room for it and no board draws it).
- Modify: `app/styles/motion.css` (the sign-out rules and the email's fade-in select the button and the email where the heading now holds them; the account still steps back while it signs out).
- Modify: `app/components/me-profile-dialog.tsx`:
  - Fields from phase 2's view model: Name, Work, Audience picks with Other, needs, Goal picks with Other, the story, the belief and what to improve.
  - The phone sheet rises near the top with its title pinned; the body scrolls; Save and Cancel stay pinned. The desk dialog is centred, about 640 wide, with the same pinned footer.
  - Before sending, phase 2's checks put a line under each failing field: an emptied Name or Work, a group with no pick and no Other, and a part over 500 characters. A 400 from the server shows the line of the field and reason it names. Any other failure shows the board's failed line above Save. A refusal never shows the connection line.
- Modify: `app/components/ui/dialog.tsx` only if the pinned footer needs a slot.
- Modify: `app/components/onboarding-about.tsx` (name, work, audience picks with Other, "What do they need from you?", and the optional fold with a moment and a belief; texts take 500 characters, the name 80; Continue needs a name, a work and a pick or Other).
- Modify: `app/components/onboarding-goal.tsx` (seven goals; nothing else if the list renders from `JOURNEY_GOAL_KEYS`).
- Tests: `app/components/me-view.test.ts` for what the rows show, the chips for Other, and the lines under fields.

## Tasks & Steps

1. Copy the kit, create the screen files, delete the replaced ones, update the imports, run the grep check.
2. Build `Picks` and `GrowText` from the boards' markup.
3. Me rows and the dialog from the boards, phone and desk. Sign out moves beside the email; a failed sign-out still shows its line, and the page still steps back while it signs out.
4. About's audience and the Goal step's seven goals.
5. Keyboard and screen reader: focus stays in the dialog, the first field takes focus, each error is announced as today, and picks are buttons with `aria-pressed`.
6. Run the app with the seeded accounts (memory: local Studio testing) and compare each screen with its board at 390 by 844, 390 by 664 and 1440 by 900.

## Todo

- [x] Kit copied, screen files created, replaced files deleted, grep check clean
- [x] `Picks` and `GrowText`
- [x] Me rows and dialog, phone and desk
- [x] About and Goal
- [x] Compared with the boards at every size
- [ ] Keyboard checked in the iOS Simulator

## Verification

- `npx vitest run`, `npx tsc --noEmit`, `npm run build`.
- With `dev-session-profile`: Me matches `MeProfile` and `DeskMeProfile` (without Language and the Danger zone), and the dialog matches its boards.
- With `dev-session-dan` (older profile): Me shows the old audience text as the needs and the goals as picks or Other. Edit every field, save, and reload. Empty Work and every audience pick to see both lines. Type past 400 characters to see the count, and check that 500 is the limit.
- With `dev-session-free`: the Free state. Open the reminder time sheet.
- With `dev-session-empty` (no profile): setup's About requires a pick or Other, and Me then shows the picks.
- With `dev-session-done` (a profile and no running journey): About shows what Me shows. Change only Work and finish setup; Me keeps every other field as it was.
- Keyboard: in the iOS Simulator's Safari, on the local server, open the phone sheet and focus a field near the bottom. Save and Cancel stay in view, or the focused field scrolls into view above the keyboard.

## Risks

- A long dialog on a short phone. Response: the body scrolls and the buttons stay pinned, as the boards draw it; checked at 390 by 664 too.
- Mobile keyboards cover the pinned buttons. Response: the check in the iOS Simulator above, where a virtual keyboard appears; a phone-sized desktop window has none.
- A deleted screen file held a rule another screen used. Response: the check before deleting, and the walk-through of every Me state.

## Outcome

Done on 2026-12-05 on `feat/richer-speaker-profile`: the board styles in `20633d5`, Me, its dialog, About and Goal in `babd075`, and a fix found in the walk-through in `0c33b32`. Reports: `plans/reports/fullstack-developer-261205-1919-phase-03-board-styles.md` and `plans/reports/fullstack-developer-261205-2008-phase-03-profile-screens.md`.

Departures from the boards (details in the second report):
- Every text row of Me clamps at three lines with Show more, not only Story, since the clamp rule sits on `.me-story`.
- One Show more button changes its words and `aria-expanded`, where the board has two.
- The dialog's text boxes start at one row and grow; `.pf-body.is-end` is not used, since the body really scrolls.
- A failed sign-out shows its line under the email row, which no board draws.
- Pressing Other on puts the cursor in its field; turning it off empties its words, and turning it on again brings them back.

Walk-through in the running app with the seeded accounts, at 390 by 844, 390 by 664 and 1440 by 900:
- `dev-session-profile`: Me matches `MeProfile` and `DeskMeProfile` without Language and the Danger zone. The dialog matches its boards. Emptied Work and no audience pick show both lines. Past 400 characters the count shows, and 500 is the limit. A save with Students and an Other audience shows them as chips on Me. At 390 by 664 the body scrolls and Save and Cancel stay pinned.
- `dev-session-dan` (older profile): Me shows the old audience text and maps the goals to picks and Other. A save that changes only the belief sends only the belief and keeps every other field.
- `dev-session-free`: the Free state, and the time sheet with four columns; Escape returns focus to the time.
- `dev-session-empty` (an older profile and no journey): About holds Continue until an audience is picked. With a pick, the device check sends only the audience group, with no AI call, and keeps Work, the story and the belief. The journey request then answers 503 locally, since there is no Anthropic key.
- The desk About and Goal match `DeskOnbAboutPicks` and `DeskOnbGoalMore`.

Found and fixed: typing at the end of a long answer let the count slip under the bottom of the dialog's body. `GrowText` now keeps the count in view while the caret is at the end (`0c33b32`).

Not checked: the iOS Simulator keyboard (the last Todo).
