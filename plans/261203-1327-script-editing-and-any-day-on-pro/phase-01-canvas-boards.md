---
phase: 1
title: "Boards on their pages, Pro and pricing rows"
status: completed
priority: P1
effort: "2h"
dependencies: []
---

# Phase 1: Boards on their pages, Pro and pricing rows

<!-- Updated: Red Team Review - the pricing comparison tables and the landing Pro card added; this phase blocks no other phase -->
<!-- Updated: Validation Session 1 - the landing Pro card gains both items: "Record any day" first, "AI help with your script" after "AI coach on every take" -->

## Goal

The canvas shows what will be built: the approved boards sit on "Phone app" and "Large screens", the Pro page, pricing and landing boards carry the two new rows, and the boards this work replaces are retired. No other phase waits for this one: the code phases read boards by file name, which moving them does not change.

## Context

- Canvas: https://claude.ai/artifact/UEr6Hr8uNeLaxPmEvbQRsn (a Design artifact; boards are `project/*.dc.html`, the index is `project/canvas.json`). Version 47 added 36 boards on the page "To approve" (`review`), in six rows with notes `rowScriptPro`, `rowScriptStates`, `rowScriptAhead`, `rowDeskScriptPro`, `rowDeskScriptStates`, `rowDeskScriptAhead`.
- The owner approved every board and proposal on 2026-12-03 ("Ok chốt hết theo đề xuất").
- Earlier approvals moved boards from "To approve" to their pages the same way (`plans/261130-0605-port-redesign-to-web/phase-06-approved-gaps.md`).
- The canvas type's rule: do not render or screenshot boards to check them unless the owner asks.

## Files to Create / Modify

All on the canvas artifact, never in the repository:
- Modify: `project/canvas.json`
- Modify: `project/Pro.dc.html`, `project/DeskPro.dc.html`, `project/Pricing.dc.html`, `project/PricingVietnam.dc.html`
- Modify: `project/Landing.dc.html`, `project/LandingMobile.dc.html`
- Modify when it names PrepLocked: `project/Flow.dc.html`

## Tasks & Steps

1. Read the live `project/canvas.json` and every board this phase edits with the Artifact read action (never a copy from an earlier session); stop and ask if the version moved past 47 with changes to these boards.
2. Move the 19 phone boards (`PrepScript*`, `PrepLockedFree*`, `PrepAheadPro`, `JourneyFree`, `JourneyPro`) to the page `app`, in their three rows with their notes, below the page's last row (bottom at y 17789): note at the row's y minus 300, rows 700 apart, columns 470 apart. Move the 17 desk boards (`DeskPrepScript*`, `DeskPrepLockedFree*`, `DeskPrepAheadPro`, `DeskJourneyFree`, `DeskJourneyPro`) to `desktop` the same way below y 20187, columns 1520 apart. Keep `expand: "fill"` on desk boards and `is_interactive: true` on PrepScript and DeskPrepScript. The page "To approve" ends empty.
3. Retire `PrepLocked.dc.html` and `DeskPrepLocked.dc.html`: remove their entries from `boards` and `order` (the files stay in the artifact, so this can be undone) and close the gaps in their rows by moving the boards to their right one column left. PrepLockedFree and DeskPrepLockedFree replace them.
4. If `Flow.dc.html` names or links PrepLocked, point it at PrepLockedFree with the same wording the flow uses for Prep.
5. Pro and DeskPro comparison tables, in the row markup they already use:
   - after "A script every day for 30, 60 or 90 days": "Record any day", Free "Day by day", Pro the check mark;
   - after "Timeline marked with fillers and pauses": "AI help with your script", Free "No", Pro the check mark.
   On the phone board break a feature over two lines only where the existing rows do it for the same width.
6. Pricing and PricingVietnam:
   - Pro list: "Record any day" after "Everything in Free", and "AI help with your script" after "AI coach on every take".
   - Comparison table ("Pro helps you be Pro"), in its row markup: "Record any day" (Free "Day by day", Pro "Yes") after "A script every day for 30, 60 or 90 days", and "AI help with your script" (Free "No", Pro "Yes") after "Timeline marked with fillers and pauses".
7. Landing and LandingMobile, Pro card (their list has no "Everything in Free"), in the list's item markup: "Record any day" first, and "AI help with your script" after "AI coach on every take".
8. Search every board for "AI coach on every take" and "AI coach feedback" and report any other copy of a Pro list to the owner.
9. Publish once (Artifact publish with `url`, `root` at the folder holding `project/`, the edited files in `files`). Tell the owner what moved and link the two pages.

## Todo

- [x] Live canvas and boards read
- [x] 36 boards moved to `app` and `desktop` with their notes; "To approve" empty
- [x] PrepLocked and DeskPrepLocked retired, gaps closed, User flow checked
- [x] Two rows on Pro and DeskPro
- [x] Two items and two comparison rows on Pricing and PricingVietnam
- [x] Two items on Landing and LandingMobile; other copies of a Pro list reported
- [x] Published and reported to the owner

## Outcome

Published as canvas version 49 (2026-12-03):
- The 19 phone boards sit on "Phone app" in three rows from y 18601 (700 below ProError, which grew), the 17 desk boards on "Large screens" from y 20887; "To approve" is empty; the index lists 162 boards.
- PrepLocked and DeskPrepLocked left the index (their files stay); the seven boards after PrepLocked moved one column left.
- 2026-12-04, owner decision 6: the Design type shows every board file whether the index lists it or not, so a board leaves the canvas only with its file.
  - Version 51: Prep and DeskPrep left the index, and the boards after them moved one column left (Studio, Review, Feedback and Done; DeskReview).
  - The User flow's "08 Prep" shows PrepScript.
  - 45 links in 33 boards that opened Prep or DeskPrep now open PrepScript or DeskPrepScript, or PrepScriptFree or DeskPrepScriptFree on Free boards.
  - Version 52: with nothing left pointing at them, the files of Prep, DeskPrep, PrepLocked and DeskPrepLocked were removed. Version 51 and earlier still hold them.
  - The canvas lists 160 boards. Nothing was rendered to check this; the edits were checked by diff and grep.
- The two rows are on Pro and DeskPro, and also on ProError and DeskProError, which carry their own copy of the same table (the app draws both states from one component). Phone Pro boards grew by 112 px (Pro 1310, ProVietnam 1507, ProError 1394); desk boards keep 900.
- Pricing gained both items and both rows (Pricing 2779, PricingVietnam 2969); the landing Pro card both items (Landing 7219, LandingMobile 8222). Heights are estimates from the row metrics, not measured renders.
- No other board carries a Pro list; Flow does not name PrepLocked.

## Verification

- The published `canvas.json` lists 162 boards, none on `review`, and every moved board keeps its width, height, `expand` and `is_interactive` values (compare the board list before and after with a short script).
- `grep` on the published Pro, DeskPro, Pricing, PricingVietnam, Landing and LandingMobile boards finds "Record any day" and "AI help with your script" once per table or list.

## Risks

- The canvas changed since version 47 (the owner edits boards too). Signal: a newer version on read. Response: merge onto the live files; never publish a copy that drops someone's change.
- Moving boards breaks a `#artboard-` link the owner saved. Low impact; links by file name keep working since files keep their names.
