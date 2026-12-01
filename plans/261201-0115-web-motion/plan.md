---
title: Give the web app smooth, light motion
status: done
created: 2026-12-01
branch: claude/friendly-einstein-y2swef
---

# Smooth, light motion for the web app

## Outcome

Every change a person causes or waits for moves: a press answers at once, a dialog rises and sinks, a fold
opens, a choice slides, a page cross-fades, a bar fills smoothly, and anything that waits on the network
shows that it is working. Nothing on screen jumps or freezes without a sign that the app is running.

## Decisions (owner, 2026-12-01)

1. Motion is required: the web is made for people. The audit found three moving rules in the whole app
   (`seg-thumb`, `swap`, the feedback chevron); the canvas kit has no more than the web.
2. Waiting, success and failure states use one common style that follows the design language:
   Apple-like, no borders or hairlines, little text, no explanations. A busy control shows a small activity
   indicator in place of its label; a failure that showed nothing gets the app's one error line, right above
   the action that tries again (the owner's rule of 2026-11-30).
3. Motion is smooth and light only: short fades, small slides, eased fills. No showy effects.

## Constraints

- `kit.css`, `web.css` and `screens/*.css` stay byte-for-byte copies of the canvas. Motion lives in its own
  web layer, `app/styles/motion.css`, imported last.
- No border, outline ring or hairline is introduced; states are told apart by tone, scale and opacity.
- Every motion stands still under `prefers-reduced-motion: reduce`.
- Markup and copy of the approved boards do not change, except a busy control hiding its label behind the
  spinner and the Copy button confirming a copy.

## Non-goals

- New screens, new copy explaining states, celebrations with particles or sound, count-up numbers.

## Acceptance criteria

- Buttons, links, tiles, rows, cells, tabs, chips and segments answer hover (pointer devices) and press.
- Disabled controls look disabled; busy controls show the spinner until their work or navigation ends.
- A link that navigates keeps its pressed look or spinner until the next page is in; pages cross-fade.
- Dialogs fade their scrim and rise (bottom) or scale (centre) in, and leave the same way.
- Folds open and close by height; chevrons turn smoothly everywhere.
- Every segmented control slides its thumb; switches slide their knob.
- Meters, timelines and progress bars fill smoothly instead of stepping each second.
- Errors and status lines fade in; content that swaps in place fades in.
- The studio's REC dot breathes, the record button morphs, the teleprompter word highlight fades and the
  voice wave moves every frame; the OTP caret blinks.
- Prep's script and the VietQR code show a soft placeholder while they load.
- Failures that showed nothing (Prep's script, the self-rating save, sign out, turning off reminders, the
  share image, a refused clean-up) show the error line above the action that tries again.
- `npx vitest run`, `npx tsc --noEmit` and `npm run build` pass.

## Phases

| Phase | Scope | Status |
| --- | --- | --- |
| 1 | Motion layer CSS (`app/styles/motion.css`) | done |
| 2 | Dialogs, folds, page cross-fade, pending links, sliding segments | done |
| 3 | Busy, placeholder, success and removal states in the screens | done |
| 4 | Verification in the browser, tests, typecheck, build | done |

## Verification (2026-12-01)

`npx tsc --noEmit`, `npx vitest run` (513 tests) and `npm run build` pass. In Chromium against the dev server
with the seeded accounts: tab and view changes run a view transition and mark the tapped link pending; the
Plan/Progress/Takes thumb starts where the last page left it and slides; dialogs rise, a replacing dialog keeps
the scrim still, and a closing one leaves a copy that fades and removes itself; folds ease from 72 to 153 px
and back; the switch knob slides; Prep breathes while its script is written and shows the error line with
Try again when writing fails; with reduced motion, dialogs open in 1 ms and leave no copy; no console errors
beyond the offline AI's 503s.
