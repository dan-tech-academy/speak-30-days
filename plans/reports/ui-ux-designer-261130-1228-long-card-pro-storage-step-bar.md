# Long share card, full storage on Pro, step bar of a later journey

Six new artboards are drawn for the owner to approve. They are in the scratch canvas folder `/tmp/claude-0/-home-user-speak-30-days/dad4eec4-a19b-543f-aa47-764bf60f53f3/scratchpad/canvas/project/`. Every board passes the copy check, the rules audit (one font, no line), the contrast audit and the eyebrow audit. Each renders at its `$preview` size with no horizontal overflow and no page error. For the share card, the facts and the footer sit at the same place as on the 30-day card for both prop values: facts at 1027 to 1190 px, footer at 1238 to 1286 px, 64 px from the bottom. No existing board, kit file, index or repository file was changed.

## Boards

| File | Size | Props | Screen and state | Strings the design plan does not list |
|---|---|---|---|---|
| `ShareCardLong.dc.html` | 1080×1350 | `days`: "60" (default) or "90" | 15 Share card for a finished long journey: Dan's "Pitch my side project", every day recorded | "60/60" and "90/90"; "63 min" ("94 min" at 90); "3.6 → 0.8"; "3 → 5"; "60 seconds a day."; day numbers 31 to 90; accessible names "60 day tiles, all 60 days recorded" and "90 day tiles, all 90 days recorded" |
| `ReviewStorageFullPro.dc.html` | 390×844 | none | 10 Review, storage full, Pro member | "Delete older takes to save this one." |
| `DeskReviewStorageFullPro.dc.html` | 1440×900, fluid | none | Review on a large screen, storage full, Pro member | "Delete older takes to save this one." |
| `NewGoal.dc.html` | 390×844 | none (goal options toggle, as on `OnbGoal`) | 02 Goal of a later journey | "Step 1 of 2" (the visible label and the bar's accessible name) |
| `NewSetup.dc.html` | 390×895 | none (days and take length slide, as on `OnbSetup`) | 04 Setup of a later journey | "Step 2 of 2" |
| `DeskNewSetup.dc.html` | 1440×900, fluid | none (interactive, as on `DeskOnbSetup`) | Setup of a later journey on a large screen | "Step 2 of 2" |

**What changed against the source boards.** I checked this with a diff of the rendered text, labels and links.
- **Pro storage boards.** They change only the line under "Your storage is full.", and the "See Pro" link goes with it. They are complete copies of the full state of `ReviewSaving` and `DeskReview`, because a new state cannot be added to those boards. On the phone the alert tile loses one line, so the camera frame grows by that line, as the flexible layout intends.
- **The three step-bar boards.** "About you" is gone and the bar now holds two equal segments. The labels read "Step 1 of 2" or "Step 2 of 2". On `NewGoal`, "Continue" now opens `NewSetup` because About is skipped. Both setup boards still lead to `OnbCheck` and `DeskOnbCheck`. On the large screen the two segments fill the same 520 px as the three did, and the bar stays centred.

**How the long card fits.** The 30-day card holds 30 tiles in 3 rows of 10. The long card holds 60 tiles in 4 rows of 15 and 90 tiles in 5 rows of 18. Every row is full, and the sheet stays about as tall as on the 30-day card: 257 px for 60 days and 270 px for 90, against 287 px.
- Each tile is shrunk in the same proportion as the card. For 60 and 90 days it is 55 and 46 px wide (83 px on the 30-day card), with gaps of 8 and 6 px (12), corners of 13 and 11 px (20) and day numbers of 19 and 16 px (28).
- The title, "Dan", the three fact tiles, the footer and every spacing are the same as on `ShareCard`.
- I checked the card at the share-sheet scales: 0.296 on `CompleteShare`, and 0.367 and 0.278 on `DeskCompleteShare`. Both versions read as the same card. At those scales the day numbers become texture, but the grid, the blue last day, the facts and the footer stay clear. The comparison images are `/tmp/claude-0/-home-user-speak-30-days/dad4eec4-a19b-543f-aa47-764bf60f53f3/scratchpad/d1228/scaled/compare-phone.png`, `/tmp/claude-0/-home-user-speak-30-days/dad4eec4-a19b-543f-aa47-764bf60f53f3/scratchpad/d1228/scaled/compare-desk.png` and `/tmp/claude-0/-home-user-speak-30-days/dad4eec4-a19b-543f-aa47-764bf60f53f3/scratchpad/d1228/scaled/compare-narrow.png`.

**Device check and Ready under the same rule (not drawn).**
- **Device check** (`OnbCheck`, `OnbCheckBlocked`, `OnbCheckFailed` and their `Desk*` versions). The bar becomes two segments, "Goal" and "Journey", both done. There is still no visible step label: the phone board shows none, and the large-screen board keeps an empty, hidden slot. The bar's accessible name "All 3 setup steps done" becomes "Both setup steps done".
- **Ready** (`OnbReady`, `DeskOnbReady`). The label "Done 3 of 3" becomes "Done 2 of 2", with the same two done segments, and the accessible name becomes "Both setup steps done".
- **Why they are not drawn.** A done segment has the same style `NewSetup` already shows on "Goal", and "Done 2 of 2" follows the pattern of "Step 2 of 2". Nothing in the bar is new on those screens.
- **For the builder.** These screens are shared by the first journey and later ones, so each one needs to know which kind of journey it shows to draw 3 steps or 2.

## Decisions for the owner to confirm

1. **Tile layout.** Rows of 10, 15 or 18 for 30, 60 or 90 days. The tile shrinks so the sheet keeps its height, and every tile keeps its day number. The alternative is to drop the numbers on the 90-day card, where they are only texture at the share-sheet scale.
2. **Title size.** The large title is 314 px for "60/60" and 312 px for "90/90", instead of 321 px. The digits 6 and 9 are wider than 3, so at 321 px the title would run 20 and 28 px into the right margin. At the new sizes its right edge lines up with the tiles within 1 px, as "30/30" does. All other type on the card is unchanged.
3. **Sample facts.** The plan gives no figures for this journey, so these are mine: 63 minutes on camera, filler words 3.6 → 0.8 a minute, and confidence 3 → 5. The footer reads "60 seconds a day." because this journey uses 60-second takes. The 90 value changes only the minutes, to 94.
4. **Pro storage line.** It is the brief's example, "Delete older takes to save this one.", with no link. Leaving Review loses the unsaved take; that is why the built app opens "See Pro" in a new tab. A Pro member therefore cannot reach older takes from this screen without losing this one. The options are (a) keep it as drawn, or (b) add a link such as "See takes" that opens the journey's takes in a new tab.
5. **Sample choices on the later-journey boards.** They keep the first journey's choices: "Build a personal brand", 30 days, 90 s and the first journey's focus. That way the bar is the only difference from the first-journey boards.
6. **No way back on a later journey.** A later journey's goal and setup screens have no way back to Today. They inherit this from the first journey, which has nowhere to go back to. I did not draw one.

## Commands and results

- **Preview server.** Nothing answered on 4731, so I started `cd $S/preview && PORT=4731 node server.mjs` in the background (PID 10946) and stopped it with SIGTERM at the end. I did not touch 4732.
- **Screenshots:** `OUT=$S/d1228/shots node $S/port/shot-boards.cjs ShareCardLong 'ShareCardLong:1080:{"days":"90"}' ReviewStorageFullPro DeskReviewStorageFullPro NewGoal NewSetup DeskNewSetup`. Every board rendered at its `$preview` size, including both card values, with no page error. I looked at every screenshot.
- **Render check:** `PORT=4731 node $S/preview/shot.cjs` with `ShareCardLong:1080:1350`, `ReviewStorageFullPro:390:844`, `DeskReviewStorageFullPro:1440:900`, `NewGoal:390:844`, `NewSetup:390:895` and `DeskNewSetup:1440:900`. No horizontal overflow, Be Vietnam Pro only, no error.
- **Narrow widths:** the same tool at 768 and 390 for the two large-screen boards. `DeskReviewStorageFullPro` fits at both widths. `DeskNewSetup` fits at 768 but overflows at 390, exactly as `DeskOnbSetup` does (see the questions below).
- **Copy check:** `python3 -I $S/preview/check_copy.py` on the six names gave 6 files and 0 issues.
- **Rules audit:** `PORT=4731 node $S/forkE/rules.cjs` on each board at its width found one font, no line, no text-transform and no emoji. The only red is the brand dot before the wordmark.
- **Contrast audit:** `PORT=4731 node $S/forkE/contrast.cjs` on the same list. All text is at 4.5:1 or more on all six boards.
- **Eyebrow audit:** `PORT=4731 node $S/preview/eyebrow-audit.cjs` on the same list gave 6 boards and 0 candidates.
- **The 90-day value.** The four checks render default props only. I made prop-aware copies of the rules, contrast and eyebrow tools in `/tmp/claude-0/-home-user-speak-30-days/dad4eec4-a19b-543f-aa47-764bf60f53f3/scratchpad/d1228/tools/`; they set the props after load, as `shot-boards.cjs` does. The originals are untouched. On `days=90` the results match the default.
- **Card measurements:** `/tmp/claude-0/-home-user-speak-30-days/dad4eec4-a19b-543f-aa47-764bf60f53f3/scratchpad/d1228/tools/card-check.cjs`. It confirmed the positions above, the tile counts (60 and 90) and the title's right edge (1010.5 and 1012.0 px, against 1011.5 px for "30/30"). It also wrote the scaled previews.
- **Source scan.** I applied the patterns of `audit_all.py` to the six sources, together with the authoring rules: Main's head lines, one font link, `.s30`-scoped styles, closed tags, no button inside a link. There were no matches. I did not run `audit_all.py` itself, because it reads only boards listed in `canvas.json`.

## Unresolved questions

- **`DeskNewGoal`.** It was not drawn because it was not requested. The large-screen goal step of a later journey would carry the same "Step 1 of 2" bar. Should it be drawn?
- **Links on existing boards.** `Main`, `Journeys`, `Complete` and their large-screen versions send "New journey" to `OnbGoal`. Should they, and the "New journey" lane of `Flow`, point to `NewGoal`? The orchestrator also needs to add index entries for the six boards. Suggested titles: "15 Share card, 60 or 90 days"; "Review, storage full on Pro"; "Review, storage full on Pro, large screen"; "02 Goal, later journey"; "04 Journey setup, later journey"; "Journey setup, later journey, large screen".
- **Teleprompter line on the device check.** "Hello, I'm Dan. This is my first day on camera." does not fit a later journey.
- **Existing board: `DeskOnbSetup`, and so `DeskNewSetup`.** Both overflow below about 485 px wide. The board's rule `.s30 .a-cols.ob-cols{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}` outranks the single-column narrow rule in `web.css`. The fix is one line inside the board's `@container (max-width: 900px)` block: `.s30 .a-cols.ob-cols{grid-template-columns:minmax(0,1fr)}`. `DeskOnbGoal` and `DeskOnbAbout` share the rule; they stay two-column at phone width but do not overflow. I kept `DeskNewSetup` identical to its source apart from the bar.
