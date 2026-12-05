# Simplify the branch's TypeScript: feat/richer-speaker-profile

Branch `feat/richer-speaker-profile` at `0c33b32`, against `main`. The edits are uncommitted in the working tree.

## Scope

The pathspec in the brief, `lib/**/*.ts`, matches nothing at the top of `lib/` in git's pathspec glob, because `**/` there needs at least one more directory. Run as written, it lists only the 18 `app/` files. The brief asks to simplify "the TypeScript this branch changed", so the changed non-test `lib/*.ts` files were treated as in scope too.

The branch's code is already tight. Six small edits, all behavior-preserving. Each one replaces an inline "keys in the order shown" filter with the helper that already does it, or removes a no-op.

## Changes

| File | What | Why |
|---|---|---|
| `lib/profile-rules.ts` | `knownKeys` is now exported. `audienceWords` and `derivedGoals` call `knownKeys(KEYS, picks)` instead of inlining `KEYS.filter((key) => picks.includes(key))`. | `trimProfile` and `readProfile` in the same module already use `knownKeys` for the same job. Now the module says it one way. |
| `lib/persona-update.ts` | `profileKeys` writes `audience_picks` and `goal_picks` with `knownKeys(...)`. | It is the same filter `knownKeys` does, on schema-checked arrays, so the output is the same. |
| `lib/onboarding-flow.ts` | `draftAudience` returns `knownKeys(AUDIENCE_KEYS, record.picks)`. The temporary `const picks: unknown[]` is gone. | The temporary only existed to keep a narrowed array inside the filter's callback. `knownKeys` takes `unknown`. The `Array.isArray(record.picks)` guard stays, so a draft whose picks are not a list is still dropped. |
| `lib/journey-rules.ts` | `speakingStyleWords` maps `speakingStylePicks(picks)` instead of repeating its filter. | It reuses the module's own helper, which states this rule ("the keys it knows, once each and in the order shown"). |
| `app/components/me-profile-dialog.tsx` | `edit` clears the edited place's lines with `setProblems((current) => current.filter(...))`. The branch that returned the old array when nothing was removed is gone. | That branch saved nothing. `setValues(change)` always produces a new object, so the dialog renders either way, and `problems` is read only during render. The one effect depends on `attempt`. |

No exported name was renamed or removed; `knownKeys` is a new export. No API shape, status code, error string, SQL, migration, class name, id, aria attribute or copy changed, and no test file was edited.

## Checks

| Check | Before | After |
|---|---|---|
| `npx vitest run` | 85 files passed, 1 skipped; 848 passed, 3 skipped | 85 files passed, 1 skipped; 848 passed, 3 skipped |
| `npx tsc --noEmit` | exit 0 | exit 0 |

Tests already cover every edited path with picks given out of order:

- `lib/persona-update.test.ts`: `["customers", "social_media"]` is written as `["social_media", "customers"]`.
- `lib/claude.test.ts`: `["storytelling", "friendly"]` reads "Friendly, Storytelling, ...".
- `lib/onboarding-flow.test.ts`: unknown and repeated picks, and picks that are not a list.

Smoke test with read-only GETs on the dev server already running on 5187 (nothing started or stopped):

- `/me` as `dev-session-dan` and `dev-session-profile`: 200. The audience chips (Social media viewers, Customers) and goal chips (Build a personal brand, Create content) render in both markups.
- `/journeys/new/setup`: 200, with the Speaking style picks.
- `/onboarding/about` as dan: 307, as expected for an account with a running journey.

## Considered, left alone

- **`MeView.name` (`lib/journeys.ts`).** No app code reads it any more, because Me takes the name from `profile`. But this branch's tests assert it on purpose (`lib/journeys.test.ts`, and the `DAN` fixture and `{ ...DAN, name: null }` spreads in `app/components/me-view.test.ts`). Removing it would change a view type and two test files. That is the owner's decision, not a simplification.
- **The second `asRecord`** in `lib/profile-rules.ts`, beside the one in `lib/onboarding-flow.ts`. The repo keeps a local record guard in each module (`pro-billing.ts`, `session-prep-draft.ts` and `api/preferences` have their own), and there is no shared module for it. `profile-rules` also cannot import `onboarding-flow` without an import cycle.
- **One helper for "labels of the picks, then Other"** (`audienceWords`, `derivedGoals`, `speakingStyleWords`). It would add a generic helper to replace one-liners. `speakingStyleWords` also cleans Other differently (it collapses white space; the others trim).
- **`speakingStylePicks` as `knownKeys(SPEAKING_STYLE_KEYS, ...)`.** `journey-rules` cannot import `profile-rules`, which imports it. This would mean moving `knownKeys` down a module.
- **Lines the branch did not change:**
  - The `parseDraft` goals filter could be `knownKeys(JOURNEY_GOAL_KEYS, record.goals)`.
  - `QUESTION` in `onboarding-goal.tsx` duplicates `GOAL_QUESTION`.
  - `journeyCreateSchema.goals` could use `picksOf`, but its message "Goals must not repeat" differs.
- **`loadProfile` in `onboarding-steps.ts`.** It is a two-line wrapper used once, but it names the conversion to `StoredProfile`. Inlining it leaves `openSetupStep` with two variables called profile.
- **The audience and goal `<Picks>` blocks in the dialog.** A shared helper needs generics over two key types, which is more than the duplication costs.
- **`RowText` and `GrowText`** use the same ResizeObserver, animation frame and fonts.ready pattern, but `GrowText` refits only on a new width. A shared hook would be a new abstraction across two files.
- **`EMPTY_ANSWERS` as `aboutAnswers(EMPTY_PROFILE)`.** The literal is explicit, is typed as `AboutAnswers`, and does not share the nested audience object with `EMPTY_PROFILE`.
- **`GrowText`'s object-ref branch.** Today only callback refs are passed, but the props type accepts both.
- **The `MeProfile` alias**, used in five files including tests.
- **The inline profile prop type of `OnbCheckScreen`.** `StoredProfile` lives in a server-only module whose header says no client component imports it.

## Notes

- `README.md`, `phase-03-profile-screens.md` and `phase-04-speaking-style-per-journey.md` became modified in the working tree while this ran; `phase-02` and `plan.md` were already modified at the start. None of those changes are from this work, and they were left alone.
- The local D1 differs from the seed: `profile@example.com` has text under To improve, so its row shows no "Not added yet". This has nothing to do with these edits.

## Unresolved questions

- Should `MeView.name` go? It is unread by the app, but this branch's tests assert it.
- Was leaving out the top-level `lib/*.ts` files intended? They were treated as in scope.
