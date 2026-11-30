---
title: "Phases 7 and 8: the owner's answers and the approved states"
date: 2026-11-30
summary: "Self-rating on every take, a scrollable dialog overlay and two loader rules built; 19 approved states ported by four groups; every board matches, 1,171 flow checks and the Vietnam run pass."
---

# Phases 7 and 8: the owner's answers and the approved states

## What happened

- **Phase 7.** The owner's "làm tiếp cho xong" approved 13 proposals.
  - **Built:**
    - "Rate it in 20 seconds" at the end of every take's feedback, shared with FreeResult;
    - a dialog overlay that scrolls on short phones;
    - FreeResult for a Free take whose analysis cannot be asked for again;
    - Edit on Me leading to setup when no profile exists.
  - **Drawn by two designers:** 19 boards (canvas version 39).
- **Phase 8.** The owner approved the 19 boards and six proposals. The proposals went onto the boards (canvas version 40):
  - "See takes";
  - "‹ Today" on a later journey's setup;
  - microphone words;
  - a sample sentence for a later journey;
  - the empty-field rule;
  - Pro's line after "Manage".

  Shared work came first: the screen styles, `ErrorLine`, and `media-device-error.ts`. Four groups then ported the states in worktrees, and the orchestrator merged them one by one.
- **Results:**
  - Every new board matches at 0.00% to 0.02%.
  - Each of the 141 earlier screens keeps its known cause, if any.
  - 1,171 flow checks and the Vietnam run pass.
  - 513 tests, tsc and the build pass.
  - The review found no critical or important defect; its four minor findings are fixed.

## Root causes worth remembering

- **Later journeys.** The old compare entries matched later-journey screens against the first journey's boards. Once the later journey got its own bar, they had to point at NewGoal, NewSetup and DeskNewSetup.
- **The microphone probe.**
  - The device check asked for the microphone alone to tell which device a busy video take found in use; the studio did not. One shared `findDeviceProblem` now serves both.
  - Stubs that reject every request must let that probe through. A real browser opens the microphone when only the camera is held.
- **The `@/` alias.** Vitest did not resolve it, and the classic JSX runtime needed a global React. `vitest.config.ts` now has the alias and `esbuild.jsx = "automatic"`, so route handlers and components can be tested as written.
- **A failed analysis.** A former Pro member whose earliest analysis failed got a FreeResult that linked to itself. The link now counts only an analysis that is ready.
- **Publishing the canvas.** The artifact service refuses to publish over files this session has not read as published. Read them, compare each with the local backup, then publish.

## Decision

- Kept as the boards draw them:
  - the later journey's large-screen bar, with the steps after "‹ Today";
  - the failed rename line's `aria-describedby`.
- Not changed, and noted in the phase 8 plan:
  - the microphone probe may prompt again in a browser that asks on every request;
  - an unrecognised failure after "Try again" shows the studio with its screen-reader line;
  - Back or Forward onto Pro after "Manage" shows ProError's line again.

## Next steps

- The owner decides the four small questions in `plans/261130-0605-port-redesign-to-web/plan.md` ("Waiting for the owner"):
  - other sign-in failures;
  - a refused microphone on an audio-only take;
  - Complete's strip for a long journey;
  - VietQR's error on a large screen.

> Historical work record — not durable authority. Prefer docs/specs/ADRs for current decisions.
