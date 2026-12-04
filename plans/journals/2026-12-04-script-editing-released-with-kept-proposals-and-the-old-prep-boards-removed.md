---
title: "Script editing released, with kept proposals and the old Prep boards removed"
date: 2026-12-04
summary: "The owner left five open questions to the best option; proposals now survive Back, sign-out clears kept scripts, the rename field keeps the IME Enter, the old Prep boards left the canvas, and the release went out behind a D1 bookmark"
---

# Script editing released, with kept proposals and the old Prep boards removed

## What happened

The owner answered the five questions left after the code review with "làm cách tốt nhất đi" (do it the best way). The answers became owner decision 6 in `plans/261203-1327-script-editing-and-any-day-on-pro/plan.md`.

- **Kept proposals.** A coach proposal is kept on the device in the draft's place (`s30_prep_draft:{journey}:{day}`), so the browser's Back no longer loses it. It opens again only while the saved script is still the one it changes. Otherwise Apply would put a revision of an older script over the newer one, so the proposal is dropped. One rule (`keptOf`) decides both what is kept and when leaving asks first.
- **Sign-out** clears every kept draft and proposal once the server confirms the session ended. A failed sign-out keeps them.
- **The journey rename field** now uses the coach's Enter rule (`isSubmitEnter`), so Safari's input-method Enter no longer saves a half-typed name.
- **Canvas.** Removing Prep and DeskPrep from the index was not enough: the Design type shows every board file, listed or not.
  - The User flow and 45 links in 33 boards now open the PrepScript boards, or the PrepScriptFree boards on Free boards.
  - The files of Prep, DeskPrep, PrepLocked and DeskPrepLocked were removed (version 52).
  - PrepLocked and DeskPrepLocked had been "retired" in phase 1 the same index-only way, so they had probably stayed visible since.
- **Release.** Bookmark `00000382-00000000-00005137-c9d1433662e871f19b2b796846129ed6`, then `main` fast-forwarded to `23eeee0`. Deploy run 47235459855 passed every step. `0012` is in production, and the new routes answer 401 without a session.

## What we learned

- On this canvas the index places boards; it does not hide them. Retiring a board means re-pointing what links to it, then removing its file, which version history can bring back.
- The browser check first missed the Back case because it opened Prep with a full page load. That made Back a full navigation, which fires `beforeunload`. Arriving through Today's link, as a person does, made Back an in-app navigation, the case the change was for.
- The first push to `main` was refused until the owner confirmed it in so many words. A delegated "do it the best way" was not taken as approval to deploy.

## Next

- The owner tries the coach on their own account. The first `claude_usage` lines for `review_script` and `revise_script` decide whether effort stays `high`.
