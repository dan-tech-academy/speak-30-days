---
phase: 4
title: "Save, review and edit endpoints"
status: pending
priority: P1
effort: "6h"
dependencies: [2, 3]
---

# Phase 4: Save, review and edit endpoints

## Goal

Anyone saves their own edit of a day's script safely against concurrent changes, and a Pro account asks Claude to review the saved script or to change it as asked, getting a proposal that is saved only through the same save.

## Context

- Claude calls go through `runStructured` (`lib/claude.ts:165`): JSON-schema output, two attempts, server-side fallbacks, a `claude_usage` log line named after the spec, effort fixed at `high` today.
- Scripts follow `DAY_SCRIPT_SYSTEM` (`lib/prompts.ts`): first person, spoken, no headings, bullets, emojis or stage directions, only facts from the persona. Length targets come from `scriptLengthHint`, `countSpokenUnits` and `estimateSeconds` (`lib/speaking-rate.ts`).
- Every Claude call reserves one of the 40 calls a day first (`reserveAiCall`, `lib/server.ts:52`); Pro is `isPro(user)` (`lib/entitlements.ts`), and other Pro gates answer `402 pro_required` before any work.
- A generation claims the day with `plan_days.script_started_at` (stale after `SCRIPT_CLAIM_STALE_MS`, `lib/script-claim.ts`).
- Owner decisions: no chat and no stored history; review is one summary sentence and at most three suggestions in English; each suggestion's "Try it" sends that suggestion as the request; quick requests send their label ("Shorter", "Simpler words", "Stronger opening", "Sound more like me"); a stale save is refused with the newer text and the person may then save over it.

## Files to Create / Modify

- Modify: `lib/schemas.ts` (request and output schemas, `MAX_SCRIPT_REQUEST_LENGTH`)
- Create: `lib/script-edit.ts` (save with compare-and-set; the context the AI calls need)
- Modify: `app/api/journeys/[id]/days/[n]/script/route.ts` (add `PATCH`)
- Create: `app/api/journeys/[id]/days/[n]/script/review/route.ts`, `app/api/journeys/[id]/days/[n]/script/revise/route.ts`
- Modify: `lib/prompts.ts` (`SCRIPT_REVIEW_SYSTEM`, `SCRIPT_REVISE_SYSTEM`), `lib/claude.ts` (two specs, per-spec effort)
- Tests: create `lib/script-edit.test.ts`, `app/api/journeys/[id]/days/[n]/script/route.test.ts`, `.../review/route.test.ts`, `.../revise/route.test.ts`; extend `lib/claude.test.ts`

## Tasks & Steps

1. Schemas: `scriptSaveSchema` `{ script: trimmed 1..MAX_SCRIPT_LENGTH, base: string up to MAX_SCRIPT_LENGTH }`; `scriptReviewRequestSchema` `{ base }`; `scriptReviseRequestSchema` `{ instruction: trimmed 1..500, base }`; `scriptReviewSchema` `{ summary: non-empty string, suggestions: 1 to 3 non-empty strings }`. Line endings are normalised to `\n` before comparing or saving.
2. `lib/script-edit.ts`:
   - `saveDayScript(db, journeyId, dayNumber, script, base)`: one `UPDATE plan_days SET script = ? WHERE plan_id = ? AND day_number = ? AND script = ? AND (script_started_at IS NULL OR script_started_at < ?) RETURNING script`. With no row, read the day: a fresh claim gives `script_in_progress`, anything else `script_changed` with the current text (null when the day has none).
   - `scriptForAi(...)`: loads the day, persona and journey for the AI routes and applies the same base check, so review and edits act only on the saved script the person sees.
3. `PATCH /api/journeys/[id]/days/[n]/script`, for every plan: 401, `404 journey_not_found`, `400 invalid_day`, `404 day_not_found`, `400 invalid_script`, `409 script_changed { script }`, `409 script_in_progress`, `200 { script }`. "Save my draft" after a 409 is a second `PATCH` with the newer text as `base`.
4. `POST .../script/review` `{ base }` and `POST .../script/revise` `{ instruction, base }`, checks in this order so nothing costly runs for a request that cannot succeed: 401; 404 journey; 400 or 404 day; `402 pro_required`; `400 invalid_request`; `409 script_changed { script }` or `409 script_in_progress`; `400 persona_required`; `503 ai_unavailable` without a key; `429 ai_rate_limited` when `reserveAiCall` refuses; then Claude, `502 ai_request_failed` on any failure (a thrown `Response` from `runStructured` passes through, as in `writeDayScript`). Review answers `200 { summary, suggestions }`; revise answers `200 { script }`, the proposal, which nothing stores.
5. Prompts, beside `DAY_SCRIPT_SYSTEM` and with its style rules:
   - `SCRIPT_REVIEW_SYSTEM`: judge the script for the day's goal and for reading aloud in one take of the given length; `summary` is one sentence; each suggestion is one instruction under about 20 words that can be sent back as a request as written, quoting at most 8 words of the script, most useful first; never ask for invented facts; mention length only when the script is outside its target; English, second person, no markdown or emojis.
   - `SCRIPT_REVISE_SYSTEM`: return the whole script changed only as the request asks, every other sentence word for word, so the marked changes stay small; the script stays in the output language whatever language the request is in; keep the length within the target unless the request is about length; a fact the request gives may be used as given, no other new facts; paragraphs one per line, as in the input.
   - User content for both: persona JSON, output language, journey name and focus, take length, day title and goal, target length (`scriptLengthHint`), current length (units and estimated seconds), the script; revise adds the request.
6. `lib/claude.ts`: `StructuredSpec` gains `effort?: "medium" | "high"` (default `high`, sent as `output_config.effort`); add `reviewScriptSpec` and `reviseScriptSpec` (spec names `review_script` and `revise_script`, which `claude_usage` logs as the task) and exported `reviewScript` and `reviseScript`. Their effort is set by the validation answer on effort; scripts and feedback stay `high`. No length retry on edits: the screen shows the new length.
7. Tests:
   - `saveDayScript`: saves on a matching base; a stale base gives `script_changed` with the newer text; a fresh claim gives `script_in_progress`; a stale claim saves.
   - `PATCH`: each status above, and a second `PATCH` with the newer base succeeds.
   - Review and revise routes, with `@/lib/claude` mocked: Free gets `402` and no `ai_usage` row is written and no Claude function is called; a stale base `409`; the 41st call of the day `429`; no key `503`; a thrown error `502`; the success shapes; an instruction of 501 characters `400`.
   - `lib/claude.test.ts`: each spec's name, system prompt, effort, and that the user content carries the language, take length, target length and (revise) the request.

## Todo

- [ ] Schemas and line-ending normalisation
- [ ] `saveDayScript` and `scriptForAi`
- [ ] `PATCH` save route
- [ ] Review and revise routes with the check order above
- [ ] Two prompts and two specs, per-spec effort
- [ ] Tests for the save rules, the Pro gate, limits, failures and specs

## Verification

- `npx vitest run lib/script-edit.test.ts lib/claude.test.ts "app/api/journeys"` passes.
- `npx tsc --noEmit` passes (it also confirms the SDK accepts the effort value).

## Risks

- Proposals drift from the request or rewrite too much, which would make the marking noisy. Signal: the phase 7 check or the owner's first tries. Response: tighten the revise prompt; move that spec to `high` (one setting).
- Prompt injection through the script or the request. Both are the account's own text and only change that account's own proposal; output is schema-checked plain text, rendered as text, never stored until the person applies it; inputs are capped.
- Cost: about $0.02 to $0.06 a call at `high`, bounded by the 40 calls a day; `claude_usage` gives the real figure.
