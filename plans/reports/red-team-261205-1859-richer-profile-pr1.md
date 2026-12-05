# Red team: richer profile, PR 1 (phases 2 to 5)

Plan: `plans/261205-0636-richer-profile-and-vietnamese/`. Boards: the approved `*.dc.html` set at canvas version `1796456854-ca5a`. Read-only review on 2026-12-05.

**Verdict.** Do not start phase 2 until finding 1 is settled with the owner and findings 2 to 5 are written into the phases. One path silently replaces the whole profile for returning people, and the legacy reading, the group saves, the Me stylesheets and the style's loaders are each specified in a way that breaks on the current code. Every fix is a change to the plan text; only the over-limit line needs words the boards do not draw.

## Critical

### 1. A returning person's setup replaces the whole profile and loses what they typed on Me

Evidence:
- In the first flow, the device check rebuilds the profile text and, when it differs from the stored `raw_text`, normalizes it again and PUTs the result (`app/components/onboarding-check.tsx:147-153`).
- PUT replaces `profile_json` whole, with no compare-and-set (`app/api/persona/route.ts:20-24`).
- Sign-in sends anyone without a running journey into the first flow (`lib/onboarding-flow.ts:337-340`), and a session lasts 30 days (`app/api/auth/verify/route.ts:41`). Finishing a 30-, 60- or 90-day journey therefore usually leads through Goal, then About (prefilled from the stored profile, `app/onboarding/about/page.tsx`), then this check.
- Normalization keeps "each string short (max ~30 words)" (`lib/prompts.ts:24`), and About's fallback reads only the first story and the first belief (`app/components/onboarding-steps.ts:38-45`).
- Phase 2 changes `composeProfileText` to write new audience blocks, so every legacy `raw_text` will differ and take this path.

Why it matters: To improve and goal Other exist only on Me and are dropped. Story, Belief and Work written at up to 500 characters come back as AI summaries. A Me save made during the minute the AI normalizes is overwritten as well. This breaks the success criterion "Existing profiles keep their words", and the plan only adds the picks to the PUT (phase 2 step 4; phase 3, `onboarding-check.tsx`).

Change: In phases 2 and 3, when a profile already exists, the device check sends About's changes through the PATCH groups (name, work, audience, story, belief) and never normalizes again. Normalize and PUT only write the first profile. If the owner wants the profile normalized again, PUT must instead keep the keys Me owns (`speaking_improvements`, `goal_other`, `stories`, `opinions`, the `audience_*` keys) from the stored row in the same statement. Add a test: a returning person's first-flow setup leaves every Me field byte for byte.

## High

### 2. The legacy audience mapping is defined for Me only, so setup's readers and the raw-text writer will disagree

Evidence:
- `withProfileAnswers` returns the text unchanged when the parsed text lacks a required answer (`lib/onboarding-flow.ts:164-169`, `firstMissingAnswer` at `:171-174`). Phase 2 makes the audience answer "a pick or Other" and reads the old block "Who are you talking to, and what do they need?" (the seed's form, `scripts/seed-dev.sql:37-43`) without saying which key it fills. If it fills the needs, as `loadMe` does, every legacy text lacks the audience answer. From then on, Me's edits to name, work, story and belief never reach `raw_text`, and About always falls back to the stored profile.
- The picks would live in two places, as labels in `raw_text` and as keys in `profile_json`, and they can drift apart.
- "Older profile = no `audience_picks`" flips to the new reading as soon as anything writes `audience_picks: []`, such as a schema default or a PUT without picks. The old audience text then disappears from Me.
- The helper shape "Customers. They need …" applied to a legacy needs text, which usually names the audience ("Developers who build in public"), produces "They need Developers who build in public" in every prompt.
- "Kept and written from the picks on every save" can be read as deriving `audience` and `goals` on a Work save. For a legacy profile that writes empty values, and the AI loses both.

Change: Write one reader for the audience, used by `loadMe`, `loadProfile`, `parseProfileText` and `withProfileAnswers`. The old block becomes the needs, and a needs-only legacy answer satisfies `firstMissingAnswer` until the person picks. Read the picks from `profile_json` only; `raw_text` carries them for normalization and is never parsed back into picks. Fall back to `audience` when `audience_needs` is absent, not when `audience_picks` is. Derive `audience` and `goals` only from a group present in the request. With no picks and no Other, the derived audience is the needs as written, and the helper uses no "They need" lead-in. Keep the stored question strings as fixed English constants, because `readProfileText` matches them exactly (`lib/onboarding-flow.ts:129-156`); phase 7 group B must not translate them. Tests on the seed's dan: saving Work leaves `audience`, `goals` and the text's answers unchanged, and About shows the old answer.

### 3. A group save fails for words the person did not touch, and the dialog calls it a connection problem

Evidence:
- A PATCH group is sent whole (phase 2, "PATCH body"). A pick change resends the needs, and any goal change resends the legacy Other ("the remaining items joined"). The plan's own Risks say joined stories can pass 500 (`plan.md:137`), and the same holds for beliefs and what to improve.
- Setup's About has no length limit (`app/components/onboarding-about.tsx:78-98`), and the OnbAboutPicks board caps only the audience Other, so new profiles can pass 500 as well.
- A legacy audience group has no pick. `clearedProfileFields` flags only a field that was filled and then emptied (`app/components/me-view.ts:88-95`), so a person who edits only the needs gets a request the server refuses.
- The dialog shows "Your profile didn't save. Check your connection" for any refusal (`app/components/me-profile-dialog.tsx:76-81`).

Change: Before sending, the dialog checks every part of each group it sends: a pick or Other, and at most 500 characters per text. A failing part gets its line under the field; "Pick at least one audience, or write your own." is already on the board. The route answers 400 with the failing field, and the dialog never shows the connection line for a refusal. Ask the owner for the words of an over-limit line, since no board draws one, and whether setup's About caps answers at 500, since owner decision 2 says every text field does.

### 4. Old Me stylesheets will override the approved rows and the new sign-out icon

Evidence: `app/styles/screens/me-free.css:5,12`, `me-reminder-time.css:5,12` and `me-reminder-time-error.css:5,12` belong to boards the plan does not replace. Each sets `.s30.phone .me-kv{display:grid;grid-template-columns:96px …}` and `.s30.phone .me-out{background:var(--surface)}`. Copied as drawn, the board's `.s30 .me-kv` (MeProfile, line 19) is less specific and loses. Scoped like the existing files, it still loses on order, because those files are imported after any `me-profile*.css` (`app/globals.css:63-68`). Phones would get the 96px label column back, against owner decision 8, and the icon would get a filled circle, since `.btn` is transparent (`app/styles/kit.css:166`). Phase 3 says "as the port did", but the port's generated CSS came from `port/artboard_to_jsx.py` in a scratch folder (`plans/261130-0605-port-redesign-to-web/plan.md`), which is in neither the repo nor the session scratch folders. The new boards also carry frame-only rules, such as `.s30.phone{min-height:100vh}`, that would override `app/styles/app.css:60-63` (`100dvh`).

Change: Phase 3 lists the files it deletes: `me.css`, `me-free.css`, `me-edit-profile.css`, `me-edit-profile-error.css`, `me-reminder-time.css`, `me-reminder-time-error.css` and `desk-me.css`. MeProfile now draws Free (`free`) and the time sheet (`sheet: time`) and carries the error-line rules. The list also covers the replaced setup files. Phase 3 says how the new rules are scoped (`.s30.phone` and `.s30:not(.phone)`) and which frame rules are left out. Add a check that no other screen file sets `.me-kv` or `.me-out`.

### 5. Phase 4 names the wrong loader, so review and edit can miss the style without any error

Evidence: The script, review and revise paths get their journey from `findJourney` and `currentJourney` (`lib/server.ts:151-180`, `JOURNEY_COLUMNS` at `:166`), through `lib/day-script.ts:119-126` and `answerScriptAi` in `lib/script-edit.ts:96-101`. None of them goes through `lib/journeys.ts`, which phase 4 lists. `.first<JourneyRecord>()` is an unchecked cast: a `speaking_style` added to the type but not to the column list compiles and arrives as `undefined`, so either a `JSON.parse` throws on every script or the prompt says "none". `app/api/plan/route.ts:42-49` is a second caller of `createJourney`. Phase 4's verification checks only the outline and script requests.

Change: Add `lib/server.ts`, `lib/script-edit.ts` and `app/api/plan/route.ts` to phase 4, with tests on the review and revise inputs. Note that putting the column in `JOURNEY_COLUMNS` makes every journey query depend on `0015`, in local databases and tests too. Otherwise, read the style only in the three AI paths.

## Medium

### 6. The Ready screen reads `loadMe().profile`, and the plan does not mention it

Evidence: `openReadyStep` passes `me.profile` to Ready (`app/components/onboarding-steps.ts:70,83-93`), which prints its `work`, `audience` and `goal` strings (`app/components/onboarding-ready.tsx:22-24`). Phase 2 gives `MeView.profile` "every field".

Change: Keep a display string for each of the three on `MeView`, the labels with the needs and the labels with Other, or list Ready in phases 2 and 3. Ready's board does not change.

### 7. PR 1 builds Me from boards that also draw Language and the Danger zone

Evidence: MeProfile draws a Language section between Reminder and Membership (lines 97-105) and the Danger zone (lines 139-142); DeskMeProfile draws both too. Phase 3 defers only the Danger zone.

Change: State that PR 1 leaves out the Language section (phase 6) and the Danger zone (phase 10) with their rules (`.me-del`), and that the walk-through compares Me with the boards without those two sections.

### 8. Me must show values the boards do not draw

Evidence: The boards draw picks as `li.chip` and the needs as a `p`, but no Other text for Audience or Goal. Story is one `p`, while `stories`, `opinions` and `speaking_improvements` are arrays that are saved "split by lines", which also drops blank lines (`lib/persona.ts:44`). "Show more" is drawn only on Story, and no rule says what counts as long. Me renders both markups at once (`app/components/me-screen.tsx:250-255`), so a check for three lines measured on the hidden markup reads zero. Me for an account without a profile is not drawn.

Change: Settle these with the owner and write them into phase 3: Other as one more chip or as a line; arrays shown with line breaks; which rows get Show more, and how length is measured (on the visible markup, again after a resize).

### 9. Phase 4 is not independent of phases 2 and 3

Evidence: `plan.md:105` says phase 4 needs only phase 1. Phase 4 uses `Picks` and the kit's `.picks`, which phase 3 creates and copies. It also edits `lib/onboarding-flow.ts` (`parseDraft`, which phase 2 changes too), `lib/schemas.ts`, `lib/journey-rules.ts` and `app/globals.css`, which phases 2 and 3 also edit.

Change: Run phases 2, 3 and 4 in that order on the one branch, or make phase 4 depend on phase 3 and give `parseDraft` and `schemas.ts` to a single phase.

### 10. PUT /api/persona stores a profile of any size, and every AI call sends it

Evidence: PUT accepts any object that matches `personaSchema` (`app/api/persona/route.ts:13-25`), which sets no maximum on any field (`lib/schemas.ts:12-25`). Every AI call sends `JSON.stringify(persona)` (`lib/claude.ts:101,137,171`), up to 40 times a day per account (`lib/server.ts:52-58`). Phase 2 adds `picks?` and optional keys to PUT without limits, which bypasses every 500-character rule.

Change: Check PUT with a schema for the stored profile: known and unique pick keys, texts of at most 500 characters, bounded arrays, and `raw_text` within `MAX_PERSONA_CHARS`. Keep `personaSchema` as the AI's output schema, because a maximum added there would make normalization fail.

### 11. The AI input changes for existing users, and the style line is plain text

Evidence: The three AI paths pass the stored JSON whole (`lib/day-script.ts:120`, `lib/script-edit.ts:97`, `lib/journey-create.ts:87`). `audience_picks: ["social_media"]`, `goal_other` and the other new keys will therefore appear in every prompt beside the derived `audience` and `goals`, although the plan says "the prompts need no change". The `Speaking style:` line is plain text like `Focus:` (`lib/claude.ts:104,141,175`), so a line break in the style's Other can add a line such as `Take length:`. "Sound more like me" asks for "the persona's communication style" (`lib/prompts.ts:82`), which a journey's style can contradict.

Change: Add one helper that sends the AI the profile without the pick keys, and use it at the three call sites. Collapse line breaks in the style's Other in its schema. State in `SCRIPT_REVISE_SYSTEM` whether the journey's style or "Sound more like me" wins.

### 12. Rollback and the deploy itself are not code-only for open tabs and edited profiles

Evidence: `personaUpdateSchema` and `journeyCreateSchema` are strict (`lib/schemas.ts:41,133`), and PATCH changes `audience` from a string to an object and `goals` to `goal`. A tab opened before the deploy, or after a code-only rollback, gets 400s. On Me these read "didn't save"; at the device check `failureRedirect` returns null for `invalid_journey` (`lib/onboarding-flow.ts:318-323`), so "Try again" fails until a reload. An audience edited while rolled back changes `audience` but not `audience_picks` or `audience_needs`. After rolling forward, Me shows the older picks, and the next audience save drops the edit. A setup draft kept in the tab from before the deploy may fail the new `parseDraft`.

Change: For one release, PATCH accepts the old `audience` and `goals` keys and maps them to the needs and to Other, and `parseDraft` accepts the old About shape. The README's rollback note says that open tabs must reload and that profiles edited during a rollback keep older picks.

### 13. No seeded account shows the new profile, and the legacy test uses up dan's seed

Evidence: Every seeded persona has the old shape (`scripts/seed-dev.sql:36-60`). Phase 2 checks the legacy reading on dan, and phase 3 then edits every field of the same account, and the seed applies only once (README). The boards draw Dan with two audience picks, the needs, a long Story, a Belief and an empty To improve.

Change: Add one seeded account in the new shape with MeProfile's sample data for the board comparison, and keep dan in the old shape for the legacy check.

## Checked and found sound

Every touched route takes the user from the session (`getUserFromRequest`; `findJourney(user.id, id)`), and PR 1 adds no new route. Migration `0015` only adds columns with defaults, and the deploy workflow applies migrations before it publishes, so the old code keeps working while it runs. Adding the three goals reaches every consumer of `JOURNEY_GOAL_KEYS`; phase 2 already handles the landing page's `Record<JourneyGoal, …>`.

## Unresolved questions

1. Should a returning person's setup normalize the profile again at all (finding 1)? The owner chooses between About saving through PATCH and a PUT that keeps Me's fields.
2. What are the words for a field over 500 characters, and does setup's About cap its answers at 500?
3. On Me, does Audience or Goal Other show as a chip or as a line, and which rows get Show more?
4. Where does the failed sign-out line go? Phase 3 puts it under the email row, which no board draws.
5. Is `port/artboard_to_jsx.py` still available? If not, the board CSS has to be scoped by hand.
6. The canvas `web.css` has `.w-weeks` rules that `app/styles/web.css` lacks. Does PR 1 copy it verbatim, as the port rule says, and bring in landing rules unrelated to this work?
7. Who checks the pinned Save under a phone's keyboard on a real device? A phone-sized desktop window has no virtual keyboard, so phase 3's planned check cannot show the problem.
