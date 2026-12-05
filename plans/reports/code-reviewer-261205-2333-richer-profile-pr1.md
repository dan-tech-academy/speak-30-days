# Code review: feat/richer-speaker-profile (28cad3a) against main

Date: 2026-12-05, Asia/Singapore. Scope: `git diff main...HEAD -- . ':!plans'`, 64 files, +2,820/−820 lines, much of it CSS. This was a read-only review: no code, plan file or database was changed. Paths are absolute. A path written `main:<path>` is the file as it is on `main` (`git show main:<path>`).

## Outcome

I found no critical or important issues, only three minor ones (A, B and C). All three were verified by reading the code, and A and B were also confirmed with a probe. A is the one I would fix before the PR, because ordinary use can trigger it and the fix is two lines. The test suite gives 848 passed and 3 skipped, which matches the baseline, and `npx tsc --noEmit` exits 0.

## Findings

### A. Minor: the device check overwrites a newly saved first profile with the raw About answers when it mounts again

- **Where:** /Users/dan/Desktop/Development/NodeJS-React/speak-30-days/app/components/onboarding-check.tsx:114 and :148-167. The same path runs through /Users/dan/Desktop/Development/NodeJS-React/speak-30-days/lib/onboarding-flow.ts:154-156 (`aboutChanges`) and :343-348 (`missingStep`).
- **How it happens:**
  1. In the first setup, the check normalizes the About answers, PUTs the first profile and starts the journey write, which takes about a minute of AI work.
  2. The draft is cleared only after the journey POST succeeds (onboarding-check.tsx:180). Until then its `about` still holds the answers as typed.
  3. Suppose the check mounts again before that. Examples: the page is reloaded during the write, the person goes back a step after a failed write and continues, or they return from /pro after a 402.
  4. The page now has a stored profile, so `savedAnswers` starts from the AI-normalized answers (:114). `missingStep` returns null because the draft's About answers are complete.
  5. `aboutChanges(normalized, typed)` then PATCHes every group whose typed text differs from the AI's version.
- **Probe:** I ran this with the repo's own helpers on a typed answer set and a normalized persona. The PATCH body was `{profession, story, belief}`. `display_name` is also included whenever the AI changed the name.
- **Wrong result:** the AI-written `profession`, `current_work`, `stories` and `opinions` are replaced by the raw typed text. This breaks the branch's own rule that the AI writes the first profile and later saves send only changes. `main` did not do this, because it skipped the save when the composed text matched the stored `raw_text`.
- **Related case (verified by reading; needs two tabs):** take a person in the first flow who already has a profile. The check compares About's answers with the profile stored when the check mounts, not the one About started from. Suppose they edit Work on Me in another tab between About and the check. That edit is reverted, because About's untouched Work now differs from what is stored.
- **Fix:** once the profile save is done, drop the answers from the draft. That means a PUT that succeeded or answered 409, a PATCH that succeeded, or nothing to send. Add `update({ about: null })` next to `savedAnswers.current = current.about`.
  - This is safe for three reasons. `missingStep` already accepts `about: null` when a profile is stored (onboarding-flow.ts:345). About then starts from the stored profile (/Users/dan/Desktop/Development/NodeJS-React/speak-30-days/app/components/onboarding-about.tsx:57). `journeyRequestBody` does not read `about`.
  - For the two-tab case, also keep About's starting answers in the draft and compare against those.
  - Add a test that mounts the check again. No test covers the check's save branches today.

### B. Minor: a stored profile that is not a JSON object can no longer be saved over, and setup has no way out

- **Where:** /Users/dan/Desktop/Development/NodeJS-React/speak-30-days/lib/persona-update.ts:50-52 (`json_set(profile_json, …)`). Related code:
  - /Users/dan/Desktop/Development/NodeJS-React/speak-30-days/lib/journeys.ts:772-785 reads an unreadable profile as an empty one.
  - /Users/dan/Desktop/Development/NodeJS-React/speak-30-days/app/api/persona/route.ts:40-44 shows that PUT never replaces a profile.
  - /Users/dan/Desktop/Development/NodeJS-React/speak-30-days/lib/journey-create.ts:90-98.
- **How it happens:** `personas.profile_json` holds something other than a JSON object. That can come from a manual fix, an import or another writer; the app itself always writes an object. Me loads with empty fields, which is phase 05's planned answer to an unreadable profile. What happens next depends on the value:
  - **Malformed JSON:** SQLite's `json_set` throws "malformed JSON", so every Save on Me answers 500 and shows "didn't save". In the first flow, the check's PATCH fails the same way, so every try ends in the failed state. A setup that sends no About answers reaches the journey POST instead. That POST answers `persona_required` and sends the person back to About, which leads to the same failing PATCH.
  - **Valid JSON that is not an object (`null`, `[]` or a string):** `json_set` leaves the value unchanged, and the UPDATE still reports one changed row. So PATCH answers 200 but stores nothing, and the dialog closes showing an edit that is gone on reload.
    - With `null`, the journey POST answers `persona_required` and the person loops as above.
    - With `[]` or a string, `profileForAi` passes the value through (/Users/dan/Desktop/Development/NodeJS-React/speak-30-days/lib/profile-rules.ts:178-181), so the journey is written with no profile.
  - `main` recovered from all of these, because its device check's PUT replaced the whole row.
- **How it was verified:** the `json_set` behavior with a node:sqlite probe (SQLite 3.53.4); the rest by reading the code.
- **Fix:** start from an empty object when the stored value is not an object: `json_set(CASE WHEN json_valid(profile_json) AND json_type(profile_json) = 'object' THEN profile_json ELSE '{}' END, …)`. Add persona-update tests for `'{not json'` and `'null'`.

### C. Minor (release notes): the README's rollback note leaves out how the older code handles profiles edited after the deploy

- **Where:** /Users/dan/Desktop/Development/NodeJS-React/speak-30-days/README.md:112, together with /Users/dan/Desktop/Development/NodeJS-React/speak-30-days/lib/persona-update.ts:38-53.
- **During a rollback (verified by reading main's code):** under owner decision 9, PATCH deliberately no longer rewrites `personas.raw_text` (phase 02). The code that a code-only rollback brings back still reads that text in two places:
  - About shows the answers parsed from `raw_text` whenever they parse completely (main:app/components/onboarding-steps.ts:39-47).
  - The device check normalizes again and replaces the whole profile with an upsert PUT when the composed text differs from `raw_text` (main:app/components/onboarding-check.tsx:146-153 and main:app/api/persona/route.ts:21-25).

  This affects a person in the first flow who has a stored profile and no running journey, and whose Me edits were made on the new code. During the rollback they see their older answers on About. If they change anything there, or pick other goals, the AI rewrites the profile from the older text. That reverts their Me edits and removes `audience_picks`, `audience_needs`, `goal_picks` and `goal_other`.
- **After rolling forward:** suppose a person edits the audience or goal on Me during the rollback. Once the code rolls forward:
  - Me shows the pre-rollback picks and also the pre-rollback needs, because `readProfile` prefers `audience_needs` and `goal_picks` (/Users/dan/Desktop/Development/NodeJS-React/speak-30-days/lib/profile-rules.ts:129-136).
  - The AI still reads the `audience` and `goals` written during the rollback.
  - The next Me save of that group rewrites both values from what Me shows, which discards the edit made during the rollback.

  The README says the newer text is kept "beside the picks", which suggests it stays in use.
- **Also:** "A tab opened before the deploy is refused when it saves the profile on Me" is true only for Audience and Goals. An old tab that saves only the Name (`{display_name}`) or only the Work (`{profession}`) is accepted and written as before, which is harmless.
- **Fix:** reword the release note to cover these three points. Edits would only survive a rollback if PATCH kept `raw_text` in a form that main can parse, as main's `withProfileAnswers` did. That seems like more than a rare rollback warrants.

## Problems already on main (not changed by this branch)

- **Newlines in prompts:** `focus` (/Users/dan/Desktop/Development/NodeJS-React/speak-30-days/lib/schemas.ts:186) and a journey's name (lib/schemas.ts:197) accept newlines. The prompts print them raw in the `Focus:` and `Journey:` lines (/Users/dan/Desktop/Development/NodeJS-React/speak-30-days/lib/claude.ts:116, :159-160 and :194-195), so a person can add lines to their own prompts. Only that person's own scripts are affected. The new `Speaking style:` line stays on one line because `speakingStyleOther` collapses whitespace. It misses U+0085, which is harmless.
- **Cancel during Save:** pressing Cancel or Escape while the profile dialog's Save is in flight does not stop the request. When it finishes, `onSaved` (/Users/dan/Desktop/Development/NodeJS-React/speak-30-days/app/components/me-profile-dialog.tsx:149) calls `setSheet(null)` (/Users/dan/Desktop/Development/NodeJS-React/speak-30-days/app/components/me-screen.tsx:328-331), which closes any sheet opened in the meantime. main behaves the same way.

## Checked with no issues found

- **Injection and access:** the `json_set` paths are fixed keys from `profileKeys`, and every value is bound as JSON, so nothing can be injected. Both routes take the user from the session, and PUT's 409 is atomic.
- **PATCH merge:** it writes only the keys of the groups sent, plus the derived `audience` and `goals`. The test for saves made at the same moment does catch a lost update from read-modify-write.
- **Migration 0015:** it only adds columns with defaults, and `JOURNEY_COLUMNS` feeds both `findJourney` and `currentJourney`. main never reads the new columns, so rolling back with code only is safe for the schema.
- **What the AI receives:** `profileForAi` is applied at all three AI call sites, and the persona reaches the prompt JSON-escaped.
- **Older data:** older drafts, where `audience` is a string and `opinion` is set, and older profile shapes are read correctly.
- **UI and tests:** I found no bugs in Picks, GrowText or the dialog's focus and ARIA wiring. Every CSS class the branch uses is defined, and the tests check what their names claim.

## Checks run

- `npx vitest run`: 85 files passed and 1 skipped; 848 tests passed and 3 skipped, the same as the baseline.
- `npx tsc --noEmit`: exit 0.
- Scratchpad probes, outside the repo:
  - SQLite `json_set` on malformed and non-object JSON.
  - zod's handling of rejected inputs.
  - A remount of the check with a stored first profile (finding A).
- GET /me on the dev server (port 5187) for the seeded accounts: 200.
- Not run: lint and `npm run build`, since they were outside the allowed checks. The iOS keyboard is already known to be unchecked.

## Unresolved questions

1. Should a code-only rollback keep Me edits made after the deploy? That would mean keeping `raw_text` in step. Or is a README warning enough?
2. Should the next save repair an unreadable stored profile (B's fix), or should such rows stay a manual fix?

Status: DONE
Summary: I found no critical or important issues, only three minor ones. A, where a check that mounts again rewrites the new first profile with the raw About answers, is worth fixing before the PR. B covers stored profiles that are not JSON objects and can't be saved over, and C covers gaps in the README's rollback note.
Concerns/Blockers: none. Lint and `npm run build` were not run because they were outside the allowed checks.
