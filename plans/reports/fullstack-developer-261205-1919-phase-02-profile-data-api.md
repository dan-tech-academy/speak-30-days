# Phase 2: Profile data and API — implementation report

- Plan: `plans/261205-0636-richer-profile-and-vietnamese/`, phase `phase-02-profile-data-and-api.md`
- Branch: `feat/richer-speaker-profile` (nothing committed)
- Status: completed. All Tasks & Steps and Verification items are done. The phase file's Todo boxes are left unticked, because the brief forbids editing plan files.

## Tests and type check

- `npx vitest run`: 85 files passed, 1 skipped (86). 820 tests passed, 3 skipped. Baseline was 84 files, 767 passed, 3 skipped. The new file is `lib/profile-rules.test.ts`.
- `npx tsc --noEmit`: exit 0. `npx cf workers types` was not needed.
- I checked that each of the three AI-input tests fails when `profileForAi` is removed from its call site. The sources were restored afterwards.

## Files changed

Source:
- `lib/journey-rules.ts`: adds the goal keys `pitch`, `teach` and `job_interviews` with their Words-table labels.
- `app/components/landing-goals.tsx`: keeps its own list of the four goals it has samples for (`LANDING_GOALS`).
- `lib/profile-rules.ts`: sets the limits (80, 500, and 32,000 for the stored JSON) and adds `AUDIENCE_KEYS`/`AUDIENCES`, the types, `readProfile` (the one reader), `derivedAudience`/`derivedGoals`, `profileForAi`, `profileSummary`, `profileLines`, `trimProfile`, `profileChanges`, `profileProblems`, `PROFILE_PARTS` and `PROFILE_REFUSALS`.
- `lib/schemas.ts`: `personaUpdateSchema` now takes the groups. Adds `personaCreateSchema` (PUT) and `profileRefusal`. `personaSchema` is unchanged apart from a doc comment. Removes the `PersonaUpdate` type and the re-exported limits.
- `lib/persona-update.ts`: `profileKeys` (the group keys plus derived keys) and `updatePersona`, which is now one `json_set` UPDATE with no `raw_text` rewrite and no compare-and-set.
- `app/api/persona/route.ts`: PUT writes only a first profile, and answers 409 `persona_exists` if one exists. PUT and PATCH refusals answer 400 with `field` and `reason`.
- `lib/journeys.ts`: `loadSpeakerProfile` is one query that also reads the journeys' goal keys. `MeView.profile` is now a `SpeakerProfile`.
- `app/components/onboarding-steps.ts`: `loadProfile` and `openReadyStep` now go through the reader.
- `app/components/me-view.ts`: `MeProfile = SpeakerProfile`. Adds `PROFILE_FIELDS` per part (label and max), `problemMessage` (the Words-table lines) and `refusedProblem`.
- `lib/onboarding-flow.ts`: `AboutAnswers` has the new shape and `ABOUT_QUESTIONS` gains a needs question. Updates `composeProfileText`, `firstMissingAnswer`, `parseDraft` (old and new shapes) and `missingStep`. Adds `aboutAnswers`, `aboutChanges`, `aboutProblem` and `firstProfileBody`. Removes `parseProfileText`, `readProfileText` and `withProfileAnswers`.
- `app/components/onboarding-check.tsx` (save step only): with no profile, it composes the text, normalizes it and PUTs with the picks, and a 409 carries on. With a stored profile, it PATCHes only the changed groups, or sends nothing.
- `lib/day-script.ts`, `lib/script-edit.ts`, `lib/journey-create.ts`: the profile goes to the AI through `profileForAi`.
- `scripts/seed-dev.sql`: adds `profile@example.com` / `dev-session-profile` (Pro, no journey) with the MeProfile board's sample in the new shape, plus a header line and entries in the DELETE lists. Dan keeps the older shape.

Minimal changes so the code compiles (no CSS, no visual redesign):
- `app/components/me-screen.tsx`: the Work, Audience and Goal rows go through `profileSummary`.
- `app/components/me-profile-dialog.tsx`: edits the text parts only (the picks are kept as stored). It sends only changed groups and shows the server's refusal line under the matching field.
- `app/components/onboarding-about.tsx`: the audience is typed as its Other, and there is a new needs textarea. Field caps are 80 and 500. Continue is held back for anything a save would refuse.

Other callers updated, because the `StoredProfile` shape changed (one line each):
- `app/onboarding/about/page.tsx`
- `app/onboarding/check/page.tsx`
- `app/journeys/new/check/page.tsx`
- `app/components/onboarding-ready.tsx` needed no change, because `ReadyView.profile` keeps its shape.

Tests:
- `lib/profile-rules.test.ts` (new) covers:
  - The reader: the new shape, Dan's older shape, Work's fallback, and the needs fallback, which is keyed on `audience_needs` and not on the picks.
  - Older goals matched case-insensitively, and goal picks taking over once they are stored.
  - Wrong types read as empty.
  - The derived keys pinned, including the spec example, needs alone, and no double full stop.
  - `profileForAi`, the summary, `trimProfile`, `profileChanges` (an untouched long older text is not sent) and `profileProblems`.
- `lib/schemas.test.ts`: each refusal reason with its part, the dialog-order rule, malformed bodies without a part, and the PUT body checks.
- `lib/persona-update.test.ts` (rewritten):
  - A Work-only save leaves `audience`, `goals`, the arrays and `raw_text` unchanged.
  - Group writes, lists split by lines, two concurrent saves, other people's profiles, a missing profile, and an empty call.
- `app/api/persona/route.test.ts`:
  - PATCH refusals with field and reason, and nothing changed.
  - Malformed and older bodies.
  - The returning-person rule: Me saves first, then About changes only the work, so only `{ profession }` is sent and `profile_json` stays byte for byte except the two work keys.
  - PUT: a first write with the derived keys, the 409 that changes nothing (also on a seeded profile), the refusal with a part, and too-long or older bodies.
- `lib/onboarding-flow.test.ts`:
  - `composeProfileText` (new format) and `firstMissingAnswer` (needs alone is not an audience).
  - `aboutAnswers`/`aboutChanges` (only changed groups, null when nothing changed, an untouched long older answer not sent) and `aboutProblem`.
  - `firstProfileBody` passes `personaCreateSchema`.
  - `parseDraft` in both shapes (the old audience text becomes the needs, the old `opinion` becomes the belief).
  - `missingStep`.
- `lib/journeys.test.ts`:
  - Dan's older profile is read in full (his audience text becomes the needs, "Personal brand, tech videos" becomes Other, and his journeys' goals become picks).
  - `profile@example.com` signs in with its seeded session and loads the board's data.
  - The seeded derived keys equal `profileKeys`.
- `app/components/me-view.test.ts`: the view model, the labels and limits, the problem lines, and `refusedProblem`.
- `lib/journey-create.test.ts`, `app/api/journeys/[id]/days/[n]/script/route.test.ts` and `.../script/review/route.test.ts`: the AI gets no pick keys and does get the derived audience and goals.

## Choices the spec left open

1. **Where the shared rule lives.** `trimProfile`, `profileChanges` and `profileProblems` are in `lib/profile-rules.ts`, not `me-view.ts`. Me's dialog, the device check (`aboutChanges`) and the server's zod checks share one rule, and `lib/` must not import from `app/components`. `me-view.ts` keeps the labels, the lines and reading a refusal.
2. **Refusal answer shape.** The answer is `{ error: "invalid_persona", field, reason }`. `field` is a dotted part from `PROFILE_PARTS`: `display_name`, `profession`, `audience`, `audience.other`, `audience.needs`, `goal`, `goal.other`, `story`, `belief`, `improve`. PUT names `about`'s parts the same way PATCH does. A body that is malformed (unknown key or pick, repeated pick, wrong type, empty, not JSON) answers `{ error: "invalid_persona" }` with no field.
3. **The name's over-limit line.** It reads "Shorten this to 80 characters, then save." The Words table gives only the 500 line.
4. **Reading older profiles.**
   - An older goal matches a label case-insensitively after trimming.
   - The derived `audience` adds no full stop after an Other that already ends in `.`, `!`, `?` or `…`.
   - The reader puts a stored list item that contains line breaks on one line, so the reader's output is already in canonical form and untouched groups are never sent.
5. **Stored picks.** Picks are stored in the order shown. A repeated or unknown pick makes the body malformed.
6. **PUT details.** `raw_text` is now required and at most 30,000 characters (before, it was optional). A stored JSON over 32,000 characters answers 400 with no field. The insert uses `ON CONFLICT DO NOTHING` and then checks the changes count, so the 409 is atomic.
7. **`AboutAnswers` naming.** The belief field is now named `belief`, matching Me; an old draft's `opinion` is read as `belief`.
8. **`composeProfileText` order.** Goals, name, work, "Who are you talking to?" (labels and Other), "What do they need from you?", story, belief.
9. **`missingStep` with a stored profile.** If the draft carries About answers that are incomplete, `missingStep` now returns `about`, because the device check would send them.
10. **Unparseable `profile_json`.** `loadSpeakerProfile` reads it as an empty profile and logs the account id. Before, `loadMe` gave `null`, which made Me's Edit lead to setup. App writes always produce valid JSON, so this only matters for hand-edited data.
11. **Legacy profiles on About.** A legacy profile has no picks and no Other, so About holds Continue until an audience is typed (as Other, until the picks are drawn). This follows the rule "a pick or Other is required". It applies, for example, to `dev-session-empty` in the first flow.
12. **Minimal dialog labels.** The Other fields are labelled "Your own audience" and "Your own goal" for now. A no_pick line shows under the Other field.
13. **Seeded account details.** `dev-profile` is Pro with polar customer 9, storage 0, no journeys, and the name Dan. Its `raw_text` is what `composeProfileText` writes for the board's answers.
14. **Goal step.** The Goal step (`onboarding-goal.tsx`) now lists seven goals in the current layout until the OnbGoalMore board is drawn.

## Not done

- The README's sample-account row for `profile@example.com` and the release notes for older tabs. Both belong to the release-and-verify phase. I did not touch the README.
- I did not run the dev server, apply migrations or seeds, run anything remote, or commit, per the brief.

## Concerns

- If a PATCH answers 404 at the device check (the profile was deleted between page load and save), the check offers "Try again" and fails again until a reload. This is rare.
- Tabs opened before the deploy get 400 (old PATCH or PUT body) or 409 (old PUT with a stored profile) until they reload. No data is replaced.
- A first-flow PUT that answers 409 keeps the profile already stored, possibly written from another tab, and drops this tab's About answers. This is the agreed rule.

## Unresolved questions

1. Final labels for the dialog's Other fields: "Your own audience" and "Your own goal", or just the Words table's placeholder "Your own"? Phase 3 decides from the boards.
2. A body that is malformed and also contains a refused part currently answers with that part. No client of ours sends such a body. Should it answer without a field instead?
