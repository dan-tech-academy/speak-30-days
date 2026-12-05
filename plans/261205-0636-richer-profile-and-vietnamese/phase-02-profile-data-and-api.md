---
phase: 2
title: "Profile data and API"
status: completed
priority: P1
effort: "7h"
dependencies: [1]
---

# Phase 2: Profile data and API

## Goal

The stored speaker profile holds the audience and goal picks, their Other texts, what the audience needs, the story, the belief and what to improve. Me, setup's About step and the Ready screen read it through one reader. PATCH `/api/persona` saves it group by group, for Me's dialog and for a returning person's setup alike. PUT writes only a first profile. An older profile is read into the new shape without losing a word.

## Context

- The profile is `personas.profile_json`. The AI receives it whole (`JSON.parse(profile_json)` in `lib/day-script.ts:120`, `lib/script-edit.ts:97` and `lib/journey-create.ts:87`).
- `personas.raw_text` is the text the profile was normalized from. Today two places read it back: setup's About step (`app/components/onboarding-steps.ts` `loadProfile`, through `parseProfileText`) and the device check, which normalizes again and PUTs a whole new profile when About's text differs (`app/components/onboarding-check.tsx:146-154`). `updatePersona` rewrites its answers (`withProfileAnswers`) under a compare-and-set on the text.
- Owner decision 9: after the first profile, setup saves About's changes through the same groups as Me, and nothing is normalized again. So after this phase nothing parses `raw_text` back. It stays the record of the first setup's text.
- Today Me edits four fields (`app/components/me-view.ts` `PROFILE_FIELDS`, `lib/schemas.ts` `personaUpdateSchema`, `lib/persona-update.ts` `FIELD_PATHS`), with text capped at 300 (`lib/profile-rules.ts`). Me's Work reads `profession`; the approved board shows the person's own sentence, which is `current_work`.
- `persona.audience` is one free text from normalization; `persona.goals`, `stories`, `opinions` and `speaking_improvements` are arrays of short strings. Journeys keep their own goal keys in `plans.goals`.
- Ready prints Work, Audience and Goal from `loadMe().profile` (`app/components/onboarding-steps.ts:70-93`, `app/components/onboarding-ready.tsx:22-24`). Its board does not change.
- No migration: the new keys live in `profile_json`.

## Data shape

New keys in `profile_json`, all optional, so profiles written before them still parse:
- `audience_picks: AudienceKey[]`, `audience_other: string`, `audience_needs: string`
- `goal_picks: JourneyGoal[]`, `goal_other: string`

`audience` and `goals` stay, because the prompts read them. They are derived from a group, and written only when the request carries that group:
- `audience`: the English labels of the picks and the Other text, joined with ", " and ended with a full stop, then the needs as written. With no pick and no Other it is the needs alone. Example: "Social media viewers, Customers. Developers who want to grow online, and parents of young readers."
- `goals`: the English labels of the picks, then the Other text as one more item.

Story, belief and what to improve stay the arrays `stories`, `opinions` and `speaking_improvements`. The dialog shows each as one text with an item per line, and saves it back split by lines, with blank lines dropped.

## One reader

One pure function reads a stored profile (and the person's journeys' goal keys) into the fields Me, About and Ready show. `loadMe`, `loadProfile` and `openReadyStep` all use it. A value of the wrong type reads as empty, so a profile in an unexpected shape still loads.
- Name: `display_name`. Work: `current_work`, else `profession`.
- Audience: picks from `audience_picks`, keeping known keys once each, in the order of `AUDIENCE_KEYS`; Other from `audience_other`. The needs come from `audience_needs` when that key holds a string, and otherwise from the older `audience`. The fallback depends on `audience_needs`, never on `audience_picks`, so an empty pick list cannot hide the older text.
- Goal: when `goal_picks` is an array, the picks come from it and Other from `goal_other`. Otherwise (an older profile) the picks are the keys whose English label equals an item of `goals`, plus the keys in the person's journeys (`plans.goals`), and Other is the remaining items joined with ", ".
- Story, belief, to improve: the arrays joined with line breaks.
- For Ready: Work; the audience labels and Other joined with ", ", or the needs when there is neither; the goal labels and Other joined with ", ".

## PATCH body

One or more of these groups. Each replaces what it names; the rest of the profile is kept.
- `display_name`: text 1 to 80.
- `profession`: text 1 to 500. It also sets `current_work`, as today.
- `audience`: `{ picks, other, needs }`. Picks are unique `AudienceKey`s; other and needs are 0 to 500; at least one pick or a non-empty other.
- `goal`: `{ picks, other }`. Picks are unique `JourneyGoal`s; other is 0 to 500; at least one pick or a non-empty other.
- `story`, `belief`, `improve`: text 0 to 500, saved to `stories`, `opinions` and `speaking_improvements`.

Texts are trimmed. A refusal answers 400 with the first failing group in the dialog's order and the reason (`empty`, `no_pick` or `too_long`), so the dialog can put the right line under the right field. `updatePersona` writes a group's keys and its derived key with one `json_set` statement. It no longer rewrites `raw_text`, so the read and compare-and-set loop goes: one `UPDATE` is atomic.

The dialog sends a group only when something in it changed, so an untouched older value longer than 500 is never sent.

## PUT body

PUT writes the first profile, at the end of the first setup: `{ raw_text, persona, about }`, where `about` carries the audience group and the Goal step's picks (goal Other is empty; it exists on Me only).
- The persona is checked with `personaSchema`, which stays the shape the AI returns and gets no maximums, since a maximum there would make normalization fail.
- `about` is checked like the PATCH groups. `raw_text` is at most `MAX_PERSONA_CHARS`, and the stored profile at most 32,000 characters as JSON, far above what normalization writes.
- The picks keys and the derived `audience` and `goals` are written over the normalized values.
- When a profile already exists, PUT answers 409 `persona_exists` and changes nothing. This protects the profile from any client that would replace it.

## Setup's About and the device check

- `AboutAnswers` holds the name, the work, the audience picks, their Other, the needs, a story and a belief. Name, work and a pick or Other are required. Every text takes 500 characters, the name 80 (owner decision 9).
- `composeProfileText` (the first profile only) writes the goals line, then "Who are you talking to?" with the labels and Other, then "What do they need from you?" with the needs, and the other answers. The questions stay in English, since this text is the AI's input.
- `parseProfileText`, `readProfileText` and `withProfileAnswers` are removed with their tests, since nothing reads the text back.
- `parseDraft` reads the new About shape, and the old one too: a draft kept in a tab from before the deploy has its audience text read as the needs, with no pick.
- `loadProfile` takes About's answers from the reader. A returning person's About shows what Me shows.
- The device check's save step (logic only; phase 3 draws the screens):
  - No stored profile: compose the text, normalize it and PUT with the picks. A 409 means the profile is already written, so the check goes on.
  - A stored profile: send the groups whose answers differ from the stored ones, with the rule Me's dialog uses; when none differs nothing is sent. A 400 leads back to About, as a refused profile does today.
  - The Goal step's picks go to the journey only. The profile's goal picks change on Me, as they do for a later journey's setup.

## AI input

One helper gives the AI the stored profile without the five pick keys, since the derived `audience` and `goals` already carry them in English. It is used at the three call sites above.

## Files to Create / Modify

- Modify: `lib/journey-rules.ts` (three goal keys and labels from the Words table).
- Modify: `app/components/landing-goals.tsx` (keeps its own list of the four goals it has sample scripts for, owner decision 5).
- Modify: `lib/profile-rules.ts` (`MAX_PROFILE_TEXT_LENGTH` 500; `AUDIENCE_KEYS` and English labels; the reader; the helpers that derive `audience` and `goals`; the profile for the AI).
- Modify: `lib/schemas.ts` (`personaUpdateSchema` with the groups; the PUT checks; `personaSchema` unchanged).
- Modify: `lib/persona-update.ts` (the groups, the derived keys, the arrays, one `UPDATE`).
- Modify: `app/api/persona/route.ts` (PUT as above; PATCH refusals name the field and reason).
- Modify: `lib/journeys.ts` (`MeView.profile` from the reader, with the journeys' goal keys).
- Modify: `app/components/me-view.ts` (`MeProfile`, the dialog's fields and groups, `trimProfile`, `profileChanges`, the checks before sending, the error words from the Words table).
- Modify: `lib/onboarding-flow.ts` (`AboutAnswers`, `ABOUT_QUESTIONS`, `composeProfileText`, `firstMissingAnswer`, `parseDraft`, `missingStep`; the removals above).
- Modify: `app/components/onboarding-steps.ts` (`loadProfile` and `openReadyStep` from the reader).
- Modify: `app/components/onboarding-check.tsx` (the save step only).
- Modify: `lib/day-script.ts`, `lib/script-edit.ts`, `lib/journey-create.ts` (the profile for the AI).
- Modify: `scripts/seed-dev.sql` (one more account, `profile@example.com` with `dev-session-profile`, in the new shape with `MeProfile`'s sample data: two audience picks and the needs, two goal picks, the long Story, the Belief and no To improve). Dan keeps the older shape for the legacy check.
- Modify, only so the code compiles and keeps working: `app/components/me-screen.tsx`, `app/components/me-profile-dialog.tsx`, `app/components/onboarding-about.tsx`. Phase 3 builds these screens from the boards.
- Tests: `lib/schemas.test.ts`, `lib/persona-update.test.ts`, `app/api/persona/route.test.ts`, `app/components/me-view.test.ts`, `lib/onboarding-flow.test.ts`, `lib/journeys.test.ts`, a test for the reader and the derived keys, and tests for the device check's save rule.

## Tasks & Steps

1. Goal keys and labels; audience keys and labels; the 500 limit.
2. The reader and the derived keys, with tests on Dan's seeded profile: its audience text becomes the needs, "Personal brand, tech videos" becomes Other, and its journeys' goals become picks.
3. Schemas for the PATCH groups and the PUT body, with a test for each refusal and its reason.
4. `updatePersona` and the routes. Tests: saving Work on Dan's profile leaves `audience`, `goals`, the arrays and `raw_text` unchanged; PUT on an existing profile answers 409 and changes nothing.
5. `loadMe`, `loadProfile`, Ready and the Me view model from the reader.
6. About's answers, `composeProfileText`, `parseDraft` in both shapes, and the device check's save rule. Test: a returning person whose setup changes only the work sends only `profession`, and every field written on Me stays byte for byte.
7. The profile for the AI at the three call sites, with a test that the pick keys are not sent.
8. The seeded account in the new shape.
9. `npx vitest run` and `npx tsc --noEmit` pass.

## Todo

- [x] Keys, labels and limits
- [x] The reader and the derived keys
- [x] Schemas and tests
- [x] `updatePersona`, PUT and PATCH, and tests
- [x] `loadMe`, About's loader, Ready and the Me view model
- [x] About's answers, both draft shapes, the device check's save rule
- [x] The profile for the AI
- [x] Seeded account in the new shape

## Verification

- `npx vitest run` and `npx tsc --noEmit` pass.
- Dan's seeded profile (older shape) loads with its audience text as the needs and its goals as picks or Other, and a save of one group leaves everything else as it was.
- `profile@example.com` loads with the board's sample data.

## Risks

- The derived `audience` and `goals` drift from what the AI used to see. Response: the helper writes plain English, which the existing prompts already read; a test pins its output.
- Two saves at once. Response: each group is one `json_set` statement, which D1 runs atomically; two saves of different groups both land, and two saves of one group end with the later one.
- A tab opened before the deploy sends the old PATCH body or the old PUT. Response: it gets a refusal (400 or 409) instead of replacing data, and a reload fixes it; the README's release notes say so (phase 5).

## Outcome

Done on 2026-12-05 in commit `68c3c8e` on `feat/richer-speaker-profile`: `npx vitest run` passes 820 tests (3 skipped) and `npx tsc --noEmit` is clean. Report: `plans/reports/fullstack-developer-261205-1919-phase-02-profile-data-api.md`.

Choices the spec left open:
- The save rule, the checks and the reader live in `lib/profile-rules.ts`, so Me's dialog, the device check and the API share them.
- A refusal names its part with a dotted field (`audience.other`, `audience.needs`, `goal.other`) and its reason. A malformed body answers `invalid_persona` with no field.
- A name over 80 characters gets "Shorten this to 80 characters, then save."
- An older goal matches a label without regard to case.
- PUT requires `raw_text`. The 409 is atomic (`ON CONFLICT DO NOTHING` and the changes count).
- About's answer `opinion` is now `belief`; an old draft's `opinion` is read as the belief.
- `missingStep` sends a draft whose About answers are incomplete back to About, even with a stored profile, since the device check would save them.
- A `profile_json` that does not parse reads as an empty profile and is logged; before, Me treated it as no profile.
- An older profile's About holds Continue until an audience is picked or written, since its audience text is read as the needs.
