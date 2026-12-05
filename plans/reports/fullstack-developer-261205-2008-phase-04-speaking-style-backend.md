# Phase 4 backend: speaking style per journey — implementation report

- Plan: `plans/261205-0636-richer-profile-and-vietnamese/`, phase `phase-04-speaking-style-per-journey.md`, Tasks & Steps 1 to 4.
- Status: completed. Step 5 (the Journey step's card) waits for `Picks`. Step 6 (apply 0015 locally) is left to the orchestrator, as the brief says. No migration was applied and nothing remote was touched.
- The phase file's Todo boxes are left unticked, because the brief forbids editing plan files.

## Worktree, branch and commits

- Worktree: `/Users/dan/Desktop/Development/NodeJS-React/speak-30-days/.claude/worktrees/agent-aa65f82476ac9ddbc`
- Branch: `worktree-agent-aa65f82476ac9ddbc`
- Base: `20633d5`. The worktree was created at `main` (`69cf516`), not at `20633d5`. `20633d5` descends from `69cf516`, so I fast-forwarded my own branch to it before any work (`git merge --ff-only 20633d5`). `main` and `feat/richer-speaker-profile` were not touched.
- Commit: `c74b896` feat(journeys): keep a speaking style per journey and write every script in it. Its parent is `20633d5`. Nothing was pushed.
- This report: the harness keeps this agent out of the main checkout, so the report is written at the same relative path in the worktree. It is committed on the same branch, after the feature commit.

## Files changed

Source:
- `migrations/0015_journey_speaking_style.sql` (new). The two `ALTER TABLE` statements are exactly the spec's. I added a comment header, as every other migration has.
- `lib/journey-rules.ts`: adds `SPEAKING_STYLE_KEYS`, `SpeakingStyle`, `SPEAKING_STYLES` (the English labels from the Words table) and `MAX_SPEAKING_STYLE_OTHER_LENGTH` (500), plus four pure helpers:
  - `speakingStylePicks(value)`: the known keys, once each, in the order shown.
  - `storedSpeakingStyle(text)`: reads the column's JSON; a text that is not a JSON list reads as none.
  - `speakingStyleOther(text)`: every run of white space, line breaks included, becomes one space, then the text is trimmed.
  - `speakingStyleWords(picks, other)`: the labels in the order shown, then Other.
- `lib/onboarding-flow.ts`: `JourneyChoices` gains `speaking_style` and `speaking_style_other`, and `defaultChoices` sets them to `[]` and `""`. `parseDraft` reads a draft without a style, or with a style of the wrong type, as none and keeps the other choices; it keeps known picks once each in the order shown and caps Other at 500. `journeyRequestBody` sends both fields, with the picks once each in the order shown and Other trimmed.
- `lib/schemas.ts`, `journeyCreateSchema`:
  - `speaking_style`: known and unique keys, put in the order shown, default `[]`.
  - `speaking_style_other`: put on one line and trimmed, then at most 500, default `""`.
- `lib/server.ts`: both columns are in `JourneyRecord` and in `JOURNEY_COLUMNS`. A comment on `JOURNEY_COLUMNS` says why the two must stay in step.
- `lib/journey-create.ts`: `JourneyOptions` requires the style. It is passed to `generateJourney` and stored by the `INSERT`.
- `app/api/journeys/route.ts`: only its doc comment changed, because the schema carries the fields through.
- `app/api/plan/route.ts`: passes `speaking_style: []` and `speaking_style_other: ""` explicitly, and its doc comment says so.
- `lib/claude.ts`:
  - `JourneyRequest` and `ScriptJourney` require the style.
  - One internal `speakingStyleLine` writes the line right after `Focus:` in `journeySpec`, `scriptSpec` and `scriptEditContext`, which serves both review and revise.
- `lib/day-script.ts`: adds `scriptJourney(journey: JourneyRecord): ScriptJourney`, which `generateScript` uses. It lives here, not in `claude.ts`, because the route tests mock `@/lib/claude` whole.
- `lib/script-edit.ts`: `answerScriptAi` uses `scriptJourney`, so review and revise get the style.
- `lib/prompts.ts`: the outline, script, review and revise system prompts (wording below).

`app/components/onboarding-setup.tsx` needed no change: it builds choices from `defaultChoices` and partial patches, and it compiles and works as it was.

Tests (19 new, and the existing assertions updated for the new fields):
- `lib/claude.test.ts`:
  - The line in the outline, script, review and revise inputs: its place after `Focus:`, labels in the order shown, then Other, Other alone, and "none".
  - Other kept on one line when the caller passes line breaks.
  - The four system prompts, and the "Sound more like me" wording.
- `lib/journey-create.test.ts`: the style is stored as `'["friendly","storytelling"]'` with its Other, and sent to the outline call. A plain journey stores `'[]'` and `''`. A seeded journey from before the migration reads `'[]'` and `''`.
- `lib/schemas.test.ts`: the defaults, ordering, repeated, unknown and wrong-type picks, Other with line breaks, and the 500 limit counted after the text is put on one line.
- `lib/onboarding-flow.test.ts`:
  - `parseDraft`: a well-formed style, a draft from before the style, unknown and repeated picks, Other capped, and wrong types read as none.
  - `defaultChoices`.
  - `journeyRequestBody`: the order, a repeated pick, Other trimmed, and that the schema accepts the body.
- Route tests for script, review and revise (`app/api/journeys/[id]/days/[n]/script/**/route.test.ts`):
  - Each sets a style on the seeded journey in D1 and checks that it reaches the AI input through `findJourney` and `JOURNEY_COLUMNS`.
  - Each renders the real spec (`vi.importActual("@/lib/claude")`) to check the exact `Speaking style:` line.
  - Review and revise also check a journey without a style ("none"). Review also checks a stored value that is not JSON ("none").
- Mutation check: with the two columns removed from `JOURNEY_COLUMNS` and the type unchanged, the review and revise style tests fail, and so does the existing review test that pins the journey object. The file was restored afterwards.

## The prompt line

The line comes right after `Focus:` in all four inputs. It reads `Speaking style: <labels>`: the English labels of the picks in the order shown, then Other, joined with ", ". With no picks and no Other it reads `Speaking style: none`.

Outline input, with two picks and Other:
```
Goals: Pitch to customers and investors
Focus: Short pitches.
Speaking style: Friendly, Storytelling, Like a late-night host
Output language: vi
```

Script, review and revise input, for a journey set up before the migration:
```
Journey: Explain code on camera
Focus: Explaining code on camera without sounding like a tutorial.
Speaking style: none
Take length: 90 seconds
```

System prompt wording:
- Outline: the Input list gains "the speaking style they picked (may be none)". A new rule reads: "Match the speaking style when one is given, otherwise the persona's communication style, in the topics, the skills the days practise and the wording of the titles."
- Script: "Match the journey's speaking style when one is given, otherwise the persona's communication style." followed by "Speak to the target audience, and serve the journey's focus when one is given." These replace the old combined line.
- Review: the Input list gains "its speaking style (may be none)". The judging rule adds "and for its style: the journey's speaking style when one is given, otherwise the persona's communication style."
- Revise: the Input list gains the same words. The rule for "Sound more like me" now reads "closer to the persona's own words, phrasing and audience, in the journey's speaking style when one is given, otherwise in the persona's communication style." A new rule reads: "Write what you change in the journey's speaking style when one is given, otherwise in the persona's communication style, unless the request asks for another tone."

## Tests, type check and build

- `npx vitest run`: 85 files passed, 1 skipped (86). 839 tests passed, 3 skipped (842). The baseline was 85 files passed, 1 skipped, 820 passed and 3 skipped.
- `npx tsc --noEmit`: exit 0, after `npx cf workers types`.
- `npm run build`: exit 0 ("Build complete.").

## What the setup card will need from the draft API

- The style is in `JourneyChoices`, which the card reads as `draft.choices ?? defaultChoices(reminder)`, as the screen does today:
  - `speaking_style: SpeakingStyle[]`
  - `speaking_style_other: string`
- To change it, call the screen's existing `change(patch)` with `{ speaking_style: picks }` or `{ speaking_style_other: text }`. If `Picks` reports `{ picks, other }`, map `picks` to `speaking_style` and `other` to `speaking_style_other`.
- Import the options from `@/lib/journey-rules`: `SPEAKING_STYLE_KEYS` in the order shown, and `SPEAKING_STYLES` for the English labels. The Vietnamese labels belong to the language phases.
- Give the Other field `maxLength={MAX_SPEAKING_STYLE_OTHER_LENGTH}` (500). The route refuses a longer Other with 400 `invalid_journey`. On the device check that refusal shows "Try again", which fails again until a reload, so the field must hold the limit.
- The order of picks in the draft does not matter. `journeyRequestBody` sends them once each in the order shown, and `parseDraft` reads them back the same way.
- The style is optional. Create needs no new check, and `missingStep` is unchanged.

## Choices the spec left open

1. The body, the draft and the options use the column names flat: `speaking_style` and `speaking_style_other`. That matches "both optional", the columns, and how `JourneyChoices` already mirrors the body (`days`, `focus`).
2. A draft's style of the wrong type reads as none and keeps the other choices, as `goals` does, rather than dropping all the choices.
3. Other's cleanup turns every run of white space into one space, not only line breaks. That also covers tabs and Unicode line separators. The AI line applies the same function again, so it stays one line even for a caller that skips the schema.
4. The style is required in `JourneyOptions`, `JourneyRequest` and `ScriptJourney`, so the compiler makes every caller name it. `/api/plan` names an empty style.
5. A stored style that is not a JSON list reads as none and is not logged, as `storedList` in `lib/journeys.ts` treats journey goals. App writes always store valid JSON.
6. `GET /api/plan` returns the whole journey row, so its `plan` now also has `speaking_style` (JSON text, like `goals`) and `speaking_style_other`.
7. The revise rule's last clause, "unless the request asks for another tone", is my addition. Without it, a typed request such as "make it funnier" on a Professional journey would contradict the system prompt.

## Not done

- The Journey step's card, phone and desk (step 5).
- Applying 0015 locally (step 6). Every journey query now selects the two columns, so a local database without 0015 fails on Today, Journeys, scripts and the rest until it is applied. Tests are unaffected, because they build their database from `migrations/`.
- The README: its features line on setup, and a deploy note that 0015 only adds columns with defaults, so a rollback is code only. These fit the release phase.

## Unresolved questions

1. Keep or drop the revise rule's clause "unless the request asks for another tone"?
2. Should the README's setup line and the 0015 deploy and rollback note be written in the release phase, or now?
3. Both commits sit on `20633d5`. If `feat/richer-speaker-profile` has moved since, they need a merge or cherry-pick rather than a fast-forward. Their files do not overlap the screens phase 3 owns.
