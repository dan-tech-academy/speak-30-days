---
phase: 1
title: "Boards to approve"
status: completed
priority: P1
effort: "4h"
dependencies: []
---

# Phase 1: Boards to approve

## Goal

The canvas page "To approve" shows the new Me, its dialog, setup's About, Goal and Journey steps, and Me in Vietnamese, for the owner to approve before any code is written.

## Context

- Canvas: https://claude.ai/artifact/UEr6Hr8uNeLaxPmEvbQRsn, slug `dc95aa96-f405-48bf-9f71-e56662072df9`. It is a Design artifact made from a type. Boards are `project/*.dc.html`, the index is `project/canvas.json`, and the tokens are in `project/kit.css` and `project/web.css`. Version `1796400331-7098` when this plan was written.
- Read the type's instructions (`SKILL.md`, via read_file) before changing anything, and follow them. Earlier plans followed this rule: do not render or screenshot boards to check them unless the owner asks.
- Boards this phase starts from: `Me`, `MeEditProfile`, `MeEditProfileError`, `DeskMe`, `DeskMeEditProfile`, `OnbAbout`, `DeskOnbAbout`, `OnbGoal`, `DeskOnbGoal`, `NewGoal`, `OnbSetup`, `DeskOnbSetup`, `NewSetup`, `DeskNewSetup`. None of them is changed; the new boards are new files.
- Rules: "Copy and layout rules" in `plans/261129-1304-on-air-redesign/plan.md` (no eyebrows, no over-explaining, no dot separators, tiles keep their own height), its Constraints (one typeface, no borders or hairlines, text contrast 4.5:1, touch targets 44px) and "Where a ring survives" (a selected option is a tinted tile; no outlines besides keyboard focus). Rule 1 there (English only) is superseded by this plan. Words: this plan's "Words" section.
- Sample person, as on the existing boards: Dan, a software engineer training to become an influencer, on Pro.

## Boards

All on the page "To approve" (`review`), in three rows with a note each, laid out like version 47's rows. Phone boards are 390 wide; desk boards are sized and set to fill like the desk boards they come from. A board is as tall as its content.

Row 1, Me on the phone:

1. `MeProfile`, from `Me`. Speaker profile card rows, in order: Work, Audience, Goal, Story, Belief, To improve.
   - Audience shows its picks as small tags (Social media viewers, Customers) with the needs text under them.
   - Goal shows its picks as tags (Build a personal brand, Create content).
   - A long value shows three lines and "Show more". Draw Story that way.
   - An empty optional row shows "Not added yet" in the muted text color. Draw To improve that way.
   - After Reminder, a new "Language" section: a segmented control "English" and "Tiếng Việt", English on. Then Membership and Sign out, as today.
2. `MeProfileEdit`, from `MeEditProfile`: the sheet over Me as it opens, with its body at the top.
   - Fields: Name (one line), Work (a text box grown to its two lines), Audience as picks (two on, "Other" off), "What do they need from you?" (a text box with two lines).
   - Save and Cancel stay pinned at the foot of the sheet; the body scrolls under them. The sheet reaches near the top of the screen.
3. `MeProfileEditMore`: the same sheet scrolled to its end.
   - Goal picks: seven, two on, plus Other on with its field reading "Grow my YouTube channel".
   - "A moment you remember", "A belief you hold" and "What you want to improve", the last with a count "460/500" under it. The count appears only from 400 characters, since it states a limit.
4. `MeProfileEditError`, from `MeEditProfileError`, with the same states it draws, in the new fields:
   - Work emptied: "Work is empty. Fill it in, then save."
   - Audience with every pick off and Other empty: "Pick at least one audience, or write your own."
   - The failed-save line above Save, if the old board shows it.
5. `MeProfileVi`: `MeProfile` for an account set to Vietnamese, in the Vietnamese of the Words table.
   - Times use 24 hours ("Email lúc 20:00"); dates read "29/12/2026".
   - Tab labels: Hôm nay, Hành trình, Tôi. Sign out reads "Đăng xuất".
   - Dan's answers are in Vietnamese, as a Vietnamese speaker would write them.
6. `MeProfileEditVi`: `MeProfileEdit` in Vietnamese. Save reads "Lưu", Cancel "Hủy".

Row 2, setup on the phone:

7. `OnbAboutPicks`, from `OnbAbout`.
   - The audience question becomes "Who are you talking to?" with the audience picks and Other, followed by "What do they need from you?" as a text box.
   - Name, Work and the optional fold (a moment, a belief) stay as they are.
8. `OnbGoalMore`, from `OnbGoal`: the seven goals, two on. The note says `NewGoal` takes the same list.
9. `OnbSetupStyle`, from `OnbSetup`.
   - A "Speaking style" card after Script language and before the focus box, with the picks and Other; Friendly and Direct and concise on.
   - The note says `NewSetup` gets the same card and that the style is optional.

Row 3, large screens: `DeskMeProfile`, `DeskMeProfileEdit` (a centred dialog about 640 wide, its body scrolling and its buttons pinned; draw a second board `DeskMeProfileEditMore` only if the fields do not fit at 900 high), `DeskOnbAboutPicks`, `DeskOnbGoalMore`, `DeskOnbSetupStyle`. Each follows its phone board above, laid out as its desk board does today. Language sits in the right-hand column of `DeskMeProfile`, between Reminder and Membership.

Picks: a tonal pill per option, wrapping over as many lines as they need. A pick that is on is tinted with a check, following the kit's selected `option` tile. Each pick is a 44px touch target. Other is a pick: turning it on shows a one-line field under the picks, with the placeholder "Your own". If the kit has no style for this, add one to `project/kit.css` and say so in the report, since `app/styles/kit.css` copies that file unchanged.

## Files to Create / Modify

On the canvas artifact only, never in the repository:
- Create: `project/MeProfile.dc.html`, `project/MeProfileEdit.dc.html`, `project/MeProfileEditMore.dc.html`, `project/MeProfileEditError.dc.html`, `project/MeProfileVi.dc.html`, `project/MeProfileEditVi.dc.html`, `project/OnbAboutPicks.dc.html`, `project/OnbGoalMore.dc.html`, `project/OnbSetupStyle.dc.html`, `project/DeskMeProfile.dc.html`, `project/DeskMeProfileEdit.dc.html` (and `project/DeskMeProfileEditMore.dc.html` if needed), `project/DeskOnbAboutPicks.dc.html`, `project/DeskOnbGoalMore.dc.html`, `project/DeskOnbSetupStyle.dc.html`.
- Modify: `project/canvas.json` (the boards and three row notes on `review`).
- Modify only if needed: `project/kit.css` (the picks).

## Tasks & Steps

1. Call list_files on the canvas and read `SKILL.md`, the live `project/canvas.json`, `project/kit.css`, `project/web.css` and every board listed under Context. If the version moved past `1796400331-7098`, read what changed and build on it.
2. Draw the boards from the boards they come from: same classes, structure and spacing, with the changes above only.
3. Add them to `project/canvas.json` on `review`, in their three rows with a note per row. The notes say what each row shows and what the owner is asked to approve.
4. Check the copy: every label from the Words table appears exactly as written; no "·" or "•"; no new line that only explains the interface.
5. Publish once with publish_files (mode patch, base_version the version read), sending only the new boards, `canvas.json`, and `kit.css` if it changed.
6. Report to the owner: the link, the boards, what each shows, any kit change, and every question the drawing raised.

## Todo

- [x] Live canvas, type instructions and source boards read
- [x] Six phone Me boards drawn, two of them in Vietnamese
- [x] Three phone setup boards drawn
- [x] Desk boards drawn
- [x] `canvas.json` updated with three rows and notes on "To approve"
- [x] Published and reported to the owner
- [x] Owner's approval or changes recorded under Owner decisions in `plan.md`

## Outcome

Published as canvas version `1796454729-e0a7` (2026-12-05), on top of `1796400331-7098` without a conflict. The index lists 175 boards: the 160 earlier ones unchanged and 15 new ones on "To approve", checked by script against the published `canvas.json`.

- Row 1 (y 0): `MeProfile` 390×1380, `MeProfileEdit` 390×844, `MeProfileEditMore` 390×1532, `MeProfileEditError` 390×844 (prop `reason`: `empty` draws the Work and Audience lines, `failed` the line above Save), `MeProfileVi` 390×1380, `MeProfileEditVi` 390×844.
- Row 2 (y 2232): `OnbAboutPicks` 390×1310, `OnbGoalMore` 390×890, `OnbSetupStyle` 390×1160; a sticky note says `NewGoal` and `NewSetup` take the same list and card, and that the style is optional.
- Row 3 (y 4242): `DeskMeProfile`, `DeskMeProfileEdit`, `DeskMeProfileEditMore` (the fields do not fit at 900 high), `DeskOnbGoalMore`, all 1440×900; `DeskOnbAboutPicks` 1440×1190; `DeskOnbSetupStyle` 1440×1020.
- `project/kit.css` gained `.picks` and `.pick` (with `.pick.is-on`, `.pick > .ic` for the check, `.pick::after` for the 44px target, and tonal picks inside `.card` and `.fold`), right after `.option.is-on .box`. Phase 3 copies the file to `app/styles/kit.css`.
- Choices the drawing made, for the owner to confirm:
  - The profile rows stack, the label above the value, instead of today's 96px label column, which would leave long answers 202px to wrap in. Phase 3 changes `.me-kv` if approved.
  - The phone sheet rises to 12px below the top of the screen, its title pinned at the top, Save and Cancel full width and pinned at the foot.
  - A pick is a 36px pill with a 44px touch target. On: the accent's soft fill and an accent check (contrast 4.83:1). Off: white on the page, the track color inside a card or dialog.
  - Vietnamese words beyond the Words table: Hồ sơ người nói, Sửa, Chưa có, Nhắc nhở, Email lúc 20:00, Gói thành viên, Pro đến 29/12/2026, Quản lý, Dung lượng, Đăng xuất, Lưu, Hủy.
- Noted, not changed: the storage line reads "312 MB of 50 GB" as on the older `Me` board, drawn before Pro storage became unlimited; the app keeps showing the real amount. The Script language list copied from `OnbSetup` lacks Vietnamese, as the older board does; the app's list has it.

Changes from the owner's comments:
- Version `1796455492-bc0f` (owner decision 6): on `MeProfile`, `MeProfileVi` and `DeskMeProfile`, Sign out is a 44px icon button (`btn btn-icon me-out`, a 16px icon in `--ink-2`, `aria-label` "Sign out" or "Đăng xuất") in a row with the email under the name, and the Sign out button at the end of Me is gone. The two phone boards are now 390×1306. The dialog boards import these, so they follow; `Me` and `DeskMe` are unchanged.
- Version `1796456854-ca5a` (owner decision 7): a Danger zone ends Me on `MeProfile`, `MeProfileVi` and `DeskMeProfile`, with a Delete account button tinted with `--rec` and written in `--rec-text` (contrast 5.1:1 on the page, 5.5:1 in the dialog). Three new boards open on its alertdialog, drawn like the journey delete: `MeDeleteAccount` (390×844, prop `reason`: `failed` draws the failed line), `MeDeleteAccountVi` (390×844) and `DeskMeDeleteAccount` (1440×900). The phone Me boards are now 390×1413, and the row titles widened to 3680 and 10560.

## Verification

- The published `canvas.json` lists every new board on `review`, and every board that was there before keeps its page, position and size. Compare the board lists before and after with a short script.
- grep on the new boards: each Words label appears where it is drawn, and "·" and "•" appear nowhere.

## Risks

- The owner edits the canvas while this phase runs. Signal: a newer version at publish (conflict). Response: list and read again, merge onto the live files, never publish a copy that drops the owner's change.
- The picks need a kit style that the app does not have yet. Response: the kit change is reported, and phase 3 copies `kit.css` as it always has.
