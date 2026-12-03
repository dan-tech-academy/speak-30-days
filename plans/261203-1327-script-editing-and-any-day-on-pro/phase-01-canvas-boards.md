---
phase: 1
title: "Boards on their pages, Pro and pricing rows"
status: pending
priority: P1
effort: "2h"
dependencies: []
---

# Phase 1: Boards on their pages, Pro and pricing rows

## Goal

The canvas shows what will be built: the approved boards sit on "Phone app" and "Large screens", the Pro page and pricing boards carry the two new rows, and the boards this work replaces are retired.

## Context

- Canvas: https://claude.ai/artifact/UEr6Hr8uNeLaxPmEvbQRsn (a Design artifact; boards are `project/*.dc.html`, the index is `project/canvas.json`). Version 47 added 36 boards on the page "To approve" (`review`), in six rows with notes `rowScriptPro`, `rowScriptStates`, `rowScriptAhead`, `rowDeskScriptPro`, `rowDeskScriptStates`, `rowDeskScriptAhead`.
- The owner approved every board and proposal on 2026-12-03 ("Ok chốt hết theo đề xuất").
- Earlier approvals moved boards from "To approve" to their pages the same way (`plans/261130-0605-port-redesign-to-web/phase-06-approved-gaps.md`).
- The canvas type's rule: do not render or screenshot boards to check them unless the owner asks.

## Files to Create / Modify

All on the canvas artifact, never in the repository:
- Modify: `project/canvas.json`
- Modify: `project/Pro.dc.html`, `project/DeskPro.dc.html`, `project/Pricing.dc.html`, `project/PricingVietnam.dc.html`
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
6. Pricing and PricingVietnam, Pro list: "Record any day" after "Everything in Free", and "AI help with your script" after "AI coach on every take". Search every board for "AI coach on every take" and update any other copy of the list the same way.
7. Publish once (Artifact publish with `url`, `root` at the folder holding `project/`, the edited files in `files`). Tell the owner what moved and link the two pages.

## Todo

- [ ] Live canvas and boards read
- [ ] 36 boards moved to `app` and `desktop` with their notes; "To approve" empty
- [ ] PrepLocked and DeskPrepLocked retired, gaps closed, User flow checked
- [ ] Two rows on Pro and DeskPro
- [ ] Two items on Pricing and PricingVietnam (and any other copy of the Pro list)
- [ ] Published and reported to the owner

## Verification

- The published `canvas.json` lists 162 boards, none on `review`, and every moved board keeps its width, height, `expand` and `is_interactive` values (compare the board list before and after with a short script).
- `grep` on the published Pro, DeskPro, Pricing and PricingVietnam boards finds "Record any day" and "AI help with your script" once per table or list.

## Risks

- The canvas changed since version 47 (the owner edits boards too). Signal: a newer version on read. Response: merge onto the live files; never publish a copy that drops someone's change.
- Moving boards breaks a `#artboard-` link the owner saved. Low impact; links by file name keep working since files keep their names.
