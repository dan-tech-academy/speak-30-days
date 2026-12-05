---
phase: 4
title: "Speaking style per journey"
status: completed
priority: P1
effort: "4h"
dependencies: [1, 2, 3]
---

# Phase 4: Speaking style per journey

## Goal

Setup's Journey step offers the speaking style picks with Other. The journey stores them, and the outline, every daily script, the coach's review and its edits are written in that style.

## Context

- Setup: `app/components/onboarding-setup.tsx` (days, take length, script language, focus, reminder), its draft in `lib/onboarding-flow.ts` (`JourneyChoices`, `defaultChoices`, `parseDraft`, `journeyRequestBody`). Phases 2 and 3 changed this file and `lib/schemas.ts` before this phase, and phase 3 made `Picks`.
- Creation: `lib/schemas.ts` `journeyCreateSchema`, `app/api/journeys/route.ts` and `app/api/plan/route.ts` (a second caller of `createJourney`, which sends no style), `lib/journey-create.ts` (`INSERT INTO plans`, and the outline call).
- Where the AI calls read the journey: the outline in `lib/journey-create.ts`; the daily script in `lib/day-script.ts`, and the review and edits in `lib/script-edit.ts` (`answerScriptAi`), which both get the journey from `findJourney` or `currentJourney` in `lib/server.ts`. Those select `JOURNEY_COLUMNS` into `JourneyRecord` with an unchecked cast, so a field added to the type but not to the column list compiles and arrives as `undefined`.
- AI: `lib/claude.ts` (`journeySpec`, `scriptSpec`, the review and revise input with `Focus:` lines), `lib/prompts.ts` ("Match the persona's communication style", and "Sound more like me", which asks for the persona's communication style).
- Board: the approved `OnbSetupStyle` and `DeskOnbSetupStyle`; `NewSetup` and `DeskNewSetup` share the component.

## Files to Create / Modify

- Create: `migrations/0015_journey_speaking_style.sql`:
  ```sql
  ALTER TABLE plans ADD COLUMN speaking_style TEXT NOT NULL DEFAULT '[]';
  ALTER TABLE plans ADD COLUMN speaking_style_other TEXT NOT NULL DEFAULT '';
  ```
- Modify: `lib/journey-rules.ts` (`SPEAKING_STYLE_KEYS` and English labels).
- Modify: `lib/onboarding-flow.ts`, `lib/schemas.ts`, `lib/journey-create.ts`, `app/api/journeys/route.ts`, `app/api/plan/route.ts`.
- Modify: `lib/server.ts` (the two columns in `JourneyRecord` and `JOURNEY_COLUMNS`). Every journey query then needs `0015`. The deploy applies migrations before it publishes the code; local databases apply it in step 6.
- Modify: `lib/claude.ts`, `lib/prompts.ts`, `lib/day-script.ts`, `lib/script-edit.ts`.
- Modify: `app/components/onboarding-setup.tsx` (the card with `Picks`).
- Create: `app/styles/screens/onb-setup-style.css` and its desk file from the boards, if they add rules, and drop the setup files they replace, as phase 3 did.
- Tests: `lib/onboarding-flow.test.ts`, `lib/schemas.test.ts`, `lib/journey-create.test.ts`, `lib/claude.test.ts`, and the review and revise inputs (`lib/script-edit.test.ts` or the route tests).

## Tasks & Steps

1. Migration, keys and labels.
2. Draft, request body and schema: picks unique and known, Other 0 to 500 with its line breaks turned into spaces (the style is one line of the prompt), both optional. A draft without a style reads as none.
3. Store the style on the journey and read it through `JOURNEY_COLUMNS`, so the outline, script, review and edit calls all get it.
4. Prompts: a `Speaking style:` line beside `Focus:` in the outline, script, review and revise inputs, with the English labels and Other, or "none". The system prompts say to match the journey's speaking style when one is given, otherwise the persona's communication style. With a style, "Sound more like me" keeps the style and uses the person's own words and phrasing.
5. The Journey step's card, phone and desk.
6. Apply the migration locally: `npx cf d1 migrations apply 00000000-0000-4000-8000-000000000001 --local`.

## Todo

- [x] Migration applied locally
- [x] Draft, schema, creation
- [x] Style read for every AI call of the journey
- [x] Prompts and their tests
- [x] Setup card, phone and desk

## Verification

- `npx vitest run`, `npx tsc --noEmit`, `npm run build`.
- A journey set up with two styles and Other stores them (`SELECT speaking_style, speaking_style_other FROM plans`), and the outline, script, review and revise requests carry the `Speaking style:` line (the fake Claude from memory "Local Studio testing" shows the request).
- A journey created before the migration reads `[]` and `''`, and its prompts say "none".

## Risks

- An older client posts a body without the style. Response: both fields default to empty.
- A line break in Other adds a line such as `Take length:` to the prompt. Response: the schema turns line breaks into spaces.
- Rollback: the old code never reads the two columns, so rolling back is code only.

## Outcome

Done on 2026-12-05 on `feat/richer-speaker-profile`: the migration, draft, schema, creation and prompts in `7ada543`, and the Journey step's card in `4ea620c`. Report: `plans/reports/fullstack-developer-261205-2008-phase-04-speaking-style-backend.md`. Migration `0015` is applied to the local database.

- The route tests set a style on a seeded journey and check that the outline, script, review and revise inputs carry the `Speaking style:` line through `findJourney` and `JOURNEY_COLUMNS`. With the two columns removed from `JOURNEY_COLUMNS`, those tests fail.
- The setup card matches `OnbSetupStyle` and `DeskOnbSetupStyle`, and the draft keeps the picks and Other from step to step.
- Not run: the request against the fake Claude. Without an Anthropic key the local journey request answers 503 before it writes anything, so the stored style was checked by the tests only.
