---
title: "Script editing with the AI coach and recording any day on Pro, built and verified"
date: 2026-12-03
summary: "All phases of the script editing plan built, reviewed, checked at both sizes and pushed; one important draft bug found in review and fixed; release waits for the owner"
---

# Script editing with the AI coach and recording any day on Pro, built and verified

## What happened

Built the whole plan `plans/261203-1327-script-editing-and-any-day-on-pro/` on `claude/friendly-einstein-y2swef`:

- **Takes keep their script.** Migration `0012` adds `recordings.script`. NULL means the take used its day's current script, and the old text is copied in whenever the day's script changes.
- **Pro records any day**, under one open-day rule.
- **Endpoints** to save, review and revise a script. They share the 40 AI calls a day.
- **Prep rebuilt from the PrepScript and DeskPrepScript boards:**
  - the coach as a sheet on phones and a card on large screens;
  - proposals with Suggested and Current marks;
  - "Save my draft" and "Use the newer one" on a 409;
  - drafts kept on the device;
  - the locked-day dialog.
- **The rest:** the journey plan, Today on Pro, the Pro page, pricing, landing, and the docs.

The code review of Prep found one important bug. An Edit left untouched stored `{draft: S0, base: S0}` in localStorage. Once the script changed on another device, reopening Prep showed the "changed" notice, and its main button, "Save my draft", would have written the old S0 over the newer script. Leaving also asked "Your changes aren't saved" when nothing had changed.

The reviewer also found eight minor issues:

- **Fixed:**
  - a failed quick request erased words typed in the request box;
  - Safari's input-method Enter (`keyCode` 229) sent requests early;
  - a coach failure was invisible once the phone's sheet was closed;
  - a save retried after a lost answer reported a conflict with its own text;
  - a failure notice stayed after a Rewrite;
  - focus was lost when the focused control went away;
  - the locked Record button had no lock in its name;
  - the marks showed by tint only;
  - a lone skill tile on desktop had the pair's corners. The new generated CSS is scoped `.s30:not(.phone)` (specificity 0,5,0), which beat the app's `.s30 .dp-pair > .card:only-child` (0,4,0). The phone had the same problem before this change.
- **Left as planned:** the browser's Back drops an open proposal, because proposals are not kept on the device.

Running the checks again surprised me twice. The dev server's clock was still set to the next morning, so Day 10 was open. The locked button's new name, "Locked Record", broke the old selectors. I backed up the local D1, reseeded, restarted at the design's moment and updated the selectors.

Results:

| Check | Result |
|---|---|
| Free Prep | 61 of 62 (the miss is the check's own selector on a closed fold) |
| Pro Prep | 32 of 32 |
| Review fixes | 46 of 46 |
| Pro page, pricing, landing | 6 of 6 |
| Unit tests | 678 |

`tsc` and the build pass.

## Decision

- **A draft is text that differs from the script it started from** (`draftHasChanges`, after `normalizeScript`). Only such a draft is kept on the device or asks before leaving. `openingCard` ignores a kept draft that is empty, unchanged or equal to the current script.
- **A 409 whose newer script equals the normalised draft counts as saved.** The earlier save went through and only its answer was lost.
- **Focus rescue fires only when the focused element was removed** (`isConnected` is false) and focus fell to the page. Focus then goes to the coach's heading when only the coach changed, otherwise to "Your script", in the layout on screen, with `preventScroll`. A page that opens with nothing focused is left alone, so restoring a draft on load does not steal focus.
- **Proposals stay off the device**, as the plan says. Changing that is the owner's call.

## Next steps

- Release, but only on the owner's word: record the production D1 Time Travel bookmark, push to `main` (which applies `0012`), then watch `claude_usage` for `review_script` and `revise_script` per `user_id`. Roll back with code only.
- Questions for the owner:
  - Should sign-out clear the `s30_prep_draft:*` keys?
  - Should proposals be kept on the device?
  - Should the superseded Prep and DeskPrep boards be retired from the canvas?
- Optional: the rename field in `journey-dialogs.tsx` has the same Safari input-method Enter pattern. It predates this work.

> Historical work record — not durable authority. Prefer docs/specs/ADRs for current decisions.
