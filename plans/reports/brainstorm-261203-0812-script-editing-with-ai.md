# Brainstorm: editing a day's script, with AI review and AI edits

Date: 2026-12-03 · Status: direction accepted by the owner (four answers, 2026-12-03) · Next: plan, then build

## Request

"tính năng cho phép chỉnh sửa script của từng ngày (Có sử dụng AI để nhận feedback, và chỉnh sửa theo yêu cầu)":
a feature to edit each day's script, using AI to get feedback on it and to change it on request.

## What the app does today (evidence)

- Claude writes a day's script on demand, sized to the take length; a claim lock keeps concurrent requests
  from paying twice (`lib/day-script.ts`, `lib/script-claim.ts`).
- Prep shows the script with a quiet "Rewrite" that asks Claude for a whole new script on the same topic,
  after a confirm (`app/components/session-prep.tsx`). Rewrite is hidden once the day has takes, and the
  server refuses it with `409 has_recordings` (`lib/script-claim.ts`, the guarded `UPDATE` in
  `lib/day-script.ts`).
- The reason for that lock: a take does not store its script. AI feedback reads the day's current script at
  analysis time (`app/api/recordings/[id]/feedback/route.ts`, `getRecording` joins `plan_days.script`), so a
  script changed after a take would make that take's coverage and coaching wrong, also on a Pro regenerate.
- A take's row is created at Save, from the recorder, without the script (`app/components/recorder.tsx:495`).
  The recorder holds the exact text its teleprompter showed.
- All Claude calls share 40 calls per person per day (`reserveAiCall`, `lib/server.ts`) and go through
  `runStructured` with JSON-schema output, effort `high`, server-side fallbacks and a `claude_usage` log line
  per task (`lib/claude.ts`). Pro gating elsewhere uses `isPro(user)` and `402 pro_required`.
- Day detail shows the script read-only and links to Prep for another take (`app/components/journeys-day.tsx`).

## Owner decisions (2026-12-03)

1. A script can be changed at any time, also after takes. Each take keeps the script it was recorded with,
   and Rewrite is no longer blocked by takes.
2. Editing by hand (and Rewrite) stays open to Free and Pro. AI review and AI edits are Pro only.
3. The AI works as a review (a summary and up to three suggestions, each with Apply) plus a request box with
   quick requests. Each AI change is a proposal: Apply saves it, Discard drops it. No chat.
4. The new Prep states are drawn as boards on the design canvas and approved before any code.

## Contract

### Outcome

On Prep, a person changes the day's script before or after recording. Anyone edits it by hand and saves it.
On Pro, the person asks AI to review the saved script or to change it as they ask; every AI change arrives as
a proposal with the changed words marked and its new length, and nothing is saved without Apply. Every take
keeps the script it was recorded with, so its feedback and "on script" figure stay right after the script
changes. Rewrite stays available to everyone, also on a day with takes.

### Constraints

- Boards first: phone and desk boards for every new Prep state, approved by the owner, before the screen changes.
- The owner's design rules hold: one typeface, no borders or hairlines, no eyebrows, no over-explaining, no dot
  separators, English-only interface, 44px touch targets, 4.5:1 contrast, motion from the existing kit with
  reduced motion respected.
- Scripts stay plain text read verbatim, in paragraphs. AI output follows the generated scripts' style rules (no
  headings, bullets, emojis or stage directions). A person's own edits are saved as typed, within a size cap.
- The script stays in the journey's language (20 languages, including character-rate ones such as Japanese).
  The person may write a request in any language. Review text is in English, like take feedback.
- The AI never invents facts: it uses the persona, the current script and the person's request only.
- AI review and edits answer `402 pro_required` to Free before any AI work, count against the existing 40 calls a
  day, and log `claude_usage` under their own task names.
- Model and effort: the existing `runStructured` path and model setting (`ANTHROPIC_MODEL`, default
  `claude-opus-5-5`) with fallbacks. Effort becomes a per-task setting: script writing stays `high`; review and
  edits start at `medium` and keep it only if a small measured sample holds quality (the sample needs an API key
  and costs a few cents, so it runs with the owner's approval).
- Data changes are additive: one column on `recordings` plus a backfill, with a D1 Time Travel bookmark before
  the release (a push to `main` applies pending migrations by itself).
- A save never overwrites a version the person did not see (compare-and-set on the text they edited, else
  `409 script_changed`) and never lands during a script generation (`409 script_in_progress`). A take is never
  recorded on a script the person did not see: Record waits while a draft or a proposal is open.
- Existing contracts hold: the script route's write, prefetch and claim behaviour; the feedback API's shape; a
  client that creates a take without a script still works (the day's script is used, as today).

### Non-goals

- A chat with the AI, or stored review or chat history.
- Version history of a script, or restoring an older version after saving.
- Editing locked days ahead, day titles and goals, week titles, or the plan itself.
- Editing from Day detail (it already links to Prep).
- Streaming AI text into the screen, fast mode, another model for edits, prompt caching.
- Showing each take's own script on its pages (Day detail keeps showing the current script).
- A separate daily cap for script AI (it shares the 40 calls a day).
- Funnel measurement of the new Pro prompt (already listed as not done in `docs/business-model.md`).

### Acceptance criteria

1. The owner approves phone and desk boards for: editing, saving, AI review results, the request box with quick
   requests, AI at work, a proposal with changed words marked, errors (AI unavailable, limit reached, script
   changed elsewhere, request failed), the AI actions on a Free account, and Edit and Rewrite on a day with takes.
2. Anyone can edit and save the script of an open or recorded day on Prep, seeing its length and estimated time
   against the take length while typing. After a reload the saved text shows, and Record uses it. A locked day
   refuses with `403 day_locked`.
3. A save made from an outdated script is refused with `409 script_changed` and the screen says so without
   losing the draft. A save during a generation is refused with `409 script_in_progress`.
4. On Pro, Review returns one summary sentence and at most three suggestions, in English, each with Apply. A typed
   request, in any language and within a length cap, or a quick request returns a proposal in the journey's
   language.
5. A proposal marks the changed words (characters for character-rate languages) with the teleprompter's own
   tokenizer and shows the new length. Apply saves it through the same compare-and-set; Discard leaves the
   script as it was.
6. On Free, the AI actions show as Pro and lead to `/pro`; the AI endpoints answer `402 pro_required` before any
   AI work; editing by hand and Rewrite still work.
7. Each new take stores the script its teleprompter showed. A take's AI feedback, first run and regenerate, is
   computed against its own script, also after the day's script changed. Existing takes are backfilled from
   their day's script, which matches what was recorded because until now a day's script could not change once
   it had a take (a Rewrite from a second tab landing before Save is the only, rare, exception).
8. Rewrite works on a day with takes, and changing the script leaves the figures of earlier takes as they were.
9. AI review and edit failures leave the script unchanged (`429 ai_rate_limited`, `502 ai_request_failed`,
   `503 ai_unavailable`), each shown in place on the screen.
10. `npx vitest run`, `npx tsc --noEmit` and `npm run build` pass, with new tests for the save rules and
    conflicts, the Pro gate, the prompt specs, the proposal marking on English, Vietnamese and Japanese, the
    take's stored script and the feedback's use of it. The screens are checked in local dev at phone and desk
    sizes.
11. `docs/business-model.md` (packaging row, upgrade prompts, cost note) and the README (features, the new
    migration in the deploy notes) describe the feature.

## Chosen direction (sketch for the plan)

- Data: `recordings.script` (nullable) and a backfill from `plan_days`; the recorder sends its teleprompter text
  when it creates the take; the feedback route reads `COALESCE(r.script, d.script)`; the generate route drops its
  `has_recordings` guard for Rewrite and keeps its claim lock.
- API: `PATCH /api/journeys/[id]/days/[n]/script` with `{ script, base }` for everyone;
  `POST .../script/review` and `POST .../script/revise` with `{ instruction, base }` for Pro. Review and edits act
  on the saved script; while a draft is open the AI actions wait for Save or Cancel. Nothing the AI returns is
  stored until Apply.
- AI: two prompt specs beside the existing ones (`lib/prompts.ts`, `lib/claude.ts`). An edit changes only what
  was asked and keeps the length within the take's target unless the request asks otherwise; the screen's length
  figure shows any drift, so no automatic length retry fights the person's request. Each review suggestion
  carries the exact instruction its Apply sends.
- Screen: Prep gains editing, review, proposal and their waiting and error states, as approved on the boards;
  the proposal marking is a small token diff over `tokenizeScript`.

## Trade-offs

- **When a script may change.** Chosen: any time, each take keeping its script. It depends most on the take
  carrying the exact text its teleprompter showed; it fails first when a page opened before a deploy saves a take
  without that text, and the day's script changed in between (the fallback is today's behaviour). Rejected:
  only before the first take. It depends on nobody needing a change after reading the script aloud, and fails
  first when someone stumbles on a line during a take and wants to reword it for the retake, the likeliest
  moment to find a bad line.
- **Who gets the AI.** Chosen: AI on Pro, editing by hand for everyone. It depends on Free accounts finding
  editing and Rewrite enough to keep practising; it fails first if Free accounts give up on scripts they dislike
  instead of upgrading, which cannot be measured yet. Rejected: AI for everyone, which fails first on cost. An
  estimated $0.02 to $0.06 per AI call means a person using it three to five times a day adds about $2 to $9 a
  month, beside the $4 to $6 a daily Pro user costs today; `claude_usage` will replace the estimate.
- **How the AI works.** Chosen: review plus request box, each call independent. It depends on most requests being
  one step ("shorter", "a stronger opening", "add my 2019 launch story"); it fails first when a person refines
  across several exchanges, because the AI does not remember the previous request, so they apply one step at a
  time. Rejected: a chat, which fails first on cost (the history is sent every turn), phone space and stored
  history.
- **Effort.** `medium` for review and edits depends on it following a short instruction as well as `high`; it fails
  first if proposals drift from the request or miss the length, and that task then moves to `high` (one setting).
- **Second case.** The same proposal marking and length figure must serve English (words), Vietnamese (syllables
  between spaces) and Japanese (characters without spaces). Reusing `tokenizeScript` and `countSpokenUnits` keeps
  one path for all three; a split on spaces would mark a whole Japanese paragraph as changed.

Better approaches: none. The requested direction holds (it maps onto the script route, `runStructured`, Prep's
script card and the `isPro` gate); the one addition, each take keeping its script, was proposed and accepted.

## Risks

- A production migration with a backfill: small and additive, with a bookmark taken before release.
- Cost for heavy Pro users: watched through `claude_usage`; the shared 40-call limit bounds the worst case.
- A script and a request are text the person writes into a prompt. They only affect that person's own script;
  the output is schema-checked plain text rendered as text, and both inputs are size-capped.
- The canvas (`plans/261129-1304-on-air-redesign/plan.md` links it) must be editable from the session; if it is
  not, the boards go to a separate artifact for review.

## Handoff

Plan with the installed plan skill, then build with `/ak-cook`. Suggested phases: boards and the owner's approval;
each take keeps its script (migration, recorder, feedback) and Rewrite on days with takes; the save, review and
edit endpoints with their prompts and tests; the Prep screen from the approved boards; verification, docs and
release.

## Unresolved questions

1. Should script AI get its own daily cap inside the 40 calls, so heavy editing can never use up the calls a
   take's feedback needs? The default is no separate cap.
2. Which quick requests to offer: proposed on the boards for the owner to pick (for example "Shorter",
   "Simpler words", "Stronger opening", "Sound more like me").
