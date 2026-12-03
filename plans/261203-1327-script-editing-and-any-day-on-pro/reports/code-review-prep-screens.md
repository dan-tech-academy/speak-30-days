# Code review: Prep screens (script editing, AI coach, draft keeping, locked day)

Date: 2026-12-03 · Reviewer: code-reviewer agent (read-only, no repo edits) · Fixes and checks: the implementing session

## Scope

`app/components/session-prep.tsx`, `session-prep-state.ts`, `session-prep-draft.ts`, `session-prep-coach.tsx`, `session-prep-script.tsx`, `session-prep-dialogs.tsx`, `session-prep-view.ts`, `lib/script-diff.ts`, the generated `prep-script.css` and `desk-prep-script.css`, and the app's own style rules for Prep.

## Result

One important finding and eight minor ones. Seven are fixed and checked in the running app at 390 by 844 and 1440 by 900. One is left unchanged because the plan decided it. One question goes to the owner.

The reviewer also confirmed these parts work as intended:

- Request handling: Edit, Rewrite and the coach block each other, Save cannot run twice, and a late proposal never replaces a draft.
- The `base` sent with every request.
- Effect cleanup.
- The two layouts: hidden dialogs, no duplicated ids, and one action per click.
- Proposal marking: line endings, Unicode normal forms, added or removed paragraphs, Korean, Chinese and Vietnamese, and its cell budget. Two 6,000-character scripts take about 34 ms.

## Findings and what was done

| # | Severity | Finding | Done |
|---|---|---|---|
| 1 | Important | Edit left untouched kept `{draft: S0, base: S0}`. Once the script changed elsewhere, reopening Prep offered "Save my draft", which wrote the old S0 over the newer script. Leaving also asked "Your changes aren't saved" when nothing had changed. "Write my own" left empty kept an empty draft. | Fixed. A draft is kept, and leaving asks first, only when it holds text that differs from its base (`draftHasChanges`). Undoing every change drops the stored draft. On open, `openingCard` ignores a kept draft that is empty, has no changes against its base, or equals the script. |
| 2 | Minor | A quick request or "Try it" that failed put its own words into the request box and erased what the person had typed there without sending. | Fixed. A failed request goes back into the box only when the box is empty. |
| 3 | Minor | In Safari, the Enter that confirms an input method's word sent the request early and spent one of the day's 40 AI calls. | Fixed. Enter with `keyCode` 229 is ignored. The rename field in `journey-dialogs.tsx` has the same pattern; it was there before this change and is left as it is. |
| 4 | Minor | On the phone, if the person closed the coach's sheet while the coach worked and the coach then failed, nothing on the page said so. | Fixed. If the request came from the sheet, the sheet opens again for a review or a failure, unless another dialog is open. A proposal still closes the sheet. |
| 5 | Minor | When a save went through but its answer was lost, retrying it got a 409 carrying the person's own text, and Prep showed "The script changed on another screen". | Fixed. A 409 whose newer script equals the normalised draft or proposal counts as saved. |
| 6 | Minor | After a coach failure, a Rewrite still left "Your script is unchanged. Send it again." on screen. | Fixed. Any new script clears the coach's failure notice and line, as a save already did. If the day's AI calls are used up, the limit stays. |
| 7 | Minor | On a large screen, a skill tile on its own took the pair's corners, because the generated layout-scoped pair rules beat the app's rule for a lone tile. The phone had the same problem before this change. | Fixed. The app's rules for a lone tile now sit in `adapt/recording.css`, with the same scope as the generated rules and loaded after them. The phone rule moved there from `app.css`. |
| 8 | Minor | Accessibility: (a) focus fell to the page when the focused control went away (the proposal closing the sheet, Save, Cancel, Apply, Discard, a coach request starting); (b) the locked Record button's name was only "Record"; (c) the proposal's changes showed by tint alone. | Fixed. (a) Focus moves to the coach's heading if only the coach changed, otherwise to "Your script", in the layout on screen and without scrolling. A page that opens with nothing focused keeps it that way. (b) The lock icon is labelled "Locked", so the name is "Locked Record". (c) Changes are marked with `ins` and `del`, and the browser's underline and strike-through are turned off so the tint stays as the boards draw it. |
| 9 | Minor | The browser's or the system's Back (for example Android's back gesture) drops an open proposal without asking. Only in-app links and closing the page ask first. | Not changed. Phase 5 decided "Proposals are not kept": only the person's own draft stays on the device. Losing a proposal loses one AI call, and the person can ask again. Keeping proposals on the device is the owner's call. |

## Open question for the owner

Drafts stay in `localStorage` (`s30_prep_draft:{journey}:{day}`) after sign-out. The app never shows another account's draft, because each key names its own journey. On a shared browser, though, the text can still be read through the browser's developer tools. Clearing these keys at sign-out would protect a shared device, at the cost of an unsaved draft if someone signs out mid-edit. Sign-out clears no device storage today.

## Verification

- Unit tests added:
  - `session-prep-draft.test.ts`: an untouched or empty draft is not kept.
  - `session-prep-state.test.ts`: a lost answer then a retry counts as saved; failure notices clear after a Rewrite while the AI limit stays; words typed in the box stay after a failed quick request.
  - `npx vitest run app/components lib/script-diff.test.ts`: 207 tests pass. `npx tsc --noEmit` is clean.
- Browser check of the fixes (scratch only): 46 of 46 pass at both sizes, with the server's clock at the design's moment and again on the next morning. It covers:
  - drafts: untouched, changed and then undone, and an old untouched copy left over;
  - leaving with no prompt;
  - focus after Save, a request, a proposal and Discard;
  - a lost answer followed by a retry;
  - the "Locked Record" name;
  - the corners of a lone tile and of a pair;
  - `ins` and `del` with no line;
  - typed words kept;
  - Enter with `keyCode` 229 sending nothing, while a plain Enter sends;
  - no stale notice after a Rewrite;
  - the phone's sheet opening again after a failure.
- The full Prep checks after a reseed:
  - Pro: 32 of 32.
  - Free: 61 of 62. The one miss is the check's own selector: on the phone, Day detail keeps the script in a closed fold, so the selector picks take rows. The separate Day detail check shows the paragraphs split correctly at both sizes.
