---
title: Port the 30speaks.app redesign onto the web app
status: in-progress
created: 2026-11-30
branch: claude/friendly-einstein-y2swef
design-plan: plans/261129-1304-on-air-redesign/plan.md
---

# Port the redesign onto the web app

## Outcome

The web app renders every screen exactly as its artboard on the canvas (https://claude.ai/artifact/UEr6Hr8uNeLaxPmEvbQRsn, version 32), with the data, rules and flows the design requires: several journeys at once, journey options (30, 60 or 90 days; 60, 90 or 120 second takes; script language; focus text), no streak and no rest days, self-rating on Free, the takes of a journey, deleting and renaming a journey, VietQR for Vietnam IPs only, English only.

The owner (2026-11-30): "port artifact sang web, đảm bảo match 100% thiết kế. Nếu phải thay đổi gì, phải hỏi ý anh trước, anh đồng ý rồi mới được thay đổi." Nothing may differ from the design without the owner's approval.

## Owner decisions for the port (2026-11-30)

1. **Features the design does not show.** Keep "Clean-up video (Pro)" and "Teleprompter speed"; both get drawn on the canvas for approval before they are built. Remove the UI of the Library and of "Regenerate feedback" (their backend code stays).
2. **States and screens the design does not draw** (rename a journey, edit the profile, pick the reminder time, camera or microphone blocked, upload failed, feedback processing or failed, journey creation failed, locked day, 404, unsubscribe page, Free-user variants of the app bar and of Membership, saving the share card, a finished journey): drawn on the canvas first, built only after the owner approves. Screens that already have artboards are ported in parallel.
3. **Large screens.** Only Today, Record, Feedback and Journeys have large-screen artboards. Every other screen gets a large-screen artboard drawn first and approved by the owner before it is built.
4. **Dark mode.** Removed. The app has the light look only; the black room stays for recording and watching.
5. **Script language.** The select keeps the code's 20 languages (Vietnamese included), defaulting to English, in the designed control.
6. **60 and 90 days.** Weeks of 7 days, the last week takes the remaining days (30: 7, 7, 7, 9; 60: eight weeks, the last of 11; 90: twelve weeks, the last of 13). The AI writes the name and theme of every week from the journey's goal and focus.
7. **Finished journeys** stay under Journeys, marked as finished, can be opened and deleted. The state is drawn on the canvas first.
8. **Existing data.** The app is in development: no data migration, naming or backup of existing plans is needed. Migrations may reshape tables freely.

Earlier decisions that still hold: English only; one font (Be Vietnam Pro); no borders; Free runs 1 journey at a time, Pro any number; the speaker profile is shared by all journeys; Pro only adds AI features and quota; VietQR shows only to Vietnam IPs and cards go through Polar.

## Constraints

- The artboard markup is the contract: the same elements, classes, inline styles and text structure. Generated starting points for every artboard are in the scratch folder (`port/gen/*.tsx` and `port/gen/*.css`, made by `port/artboard_to_jsx.py`). Only sample data is replaced by real data, and `*.dc.html` links by app routes.
- `kit.css` and `web.css` from the canvas are copied verbatim into `app/styles/`. Adaptations for a real browser window (the phone frame fills the window instead of 390 by 844) live in one separate file, `app/styles/app.css`, each with a comment.
- No new visible element, text, colour or behaviour that is not on an artboard. Anything missing is reported to the orchestrator, who asks the owner.
- Server-only modules (`lib/server.ts`, `lib/practice-data.ts`, `lib/claude.ts`, `lib/media-stream.ts`) never get imported into a `"use client"` file.
- Commits follow conventional commits without AI references.

## Non-goals

- Deploying, or applying migrations to the production database.
- Desktop layouts and states the canvas does not draw yet (they wait for the owner's approval, phase 6).
- Changing prices, quotas, payment providers or the AI models.

## Acceptance criteria

1. Every artboard that has an app counterpart renders with the seeded sample data (Dan, his two journeys) at the artboard's size, and its screenshot differs from the artboard's in fewer than 0.1% of pixels (`port/compare.cjs` and `port/compare_report.py`). Any larger difference is explained by real behaviour the artboard cannot show (live camera, video frames) and listed.
2. The flows work end to end on the local stack: sign in, onboarding, creating a second journey, recording a take (with the browser's fake camera), feedback on Pro, self-rating on Free, the takes of a journey, renaming and deleting a journey, upgrading (Polar checkout request; VietQR only with a Vietnam country header).
3. `npx vitest run`, `npx tsc --noEmit` and `npm run build` pass; new rules (journey options, week split, deletion, self-rating, VietQR country check, reminder listing) have unit tests.
4. No Vietnamese UI string, no locale switch, no dark theme, no streak, no rest day, no Library and no feedback regeneration remain in the UI.

## Phases

| # | Phase | Owner | Depends on | Status |
|---|---|---|---|---|
| 1 | [Foundation: kit styles, font, shell, English only](phase-01-foundation.md) | agent | none | done |
| 2 | [Data and API for journeys](phase-02-data.md) | agent | none | done |
| 3 | [Draw the missing desktop screens and states on the canvas](phase-03-design-gaps.md) | agents, orchestrator publishes | none | drawn (canvas version 35, page "To approve"); waiting for the owner |
| 4 | [Port the designed screens](phase-04-screens.md) | six agents | 1, 2 | done |
| 5 | [Verify against the artboards](phase-05-verify.md) | orchestrator | 4 | done |
| 6 | [Port what the owner approves from phase 3](phase-06-approved-gaps.md) | six agents | 3 approved, 4 | in progress (approved 2026-11-30) |

## Shared conventions

**Scratch folder** (session only): `/tmp/claude-0/-home-user-speak-30-days/dad4eec4-a19b-543f-aa47-764bf60f53f3/scratchpad`, written `$S` below. The canvas is `$S/canvas/project/` (artboards, `kit.css`, `web.css`, `canvas.json`); its preview server is `cd $S/preview && PORT=4731 node server.mjs` and serves `http://127.0.0.1:4731/project/<Name>.dc.html`. The port tools are in `$S/port/`.

**Local app.** `CF_REMOTE_BINDINGS=0 ENABLE_MEDIA=0 APP_ENV=development npx vite dev --port <port> --strictPort`, with placeholder values in the ignored `.dev.vars`. Each worktree uses its own port (orchestrator 5173; agents as assigned) and stops its server when done. Local D1: `npx cf d1 migrations apply 00000000-0000-4000-8000-000000000001 --local`, then the seed (`--dir scripts --pattern scripts/seed-dev.sql`).

**Sample data and clock.** `scripts/seed-dev.sql` holds the design's sample content (plan `261129-1304-on-air-redesign`, sections "Sample content", "Several journeys at once", "Takes of a journey"): Dan, Pro until Dec 29, 2026, the journeys "Explain code on camera" (30 days, 90 s, started Nov 21, day 9) and "Pitch my side project" (60 days, 60 s, started Nov 26, day 4), their days, takes and feedback, and a session whose cookie `s30_session=dev-session-dan` signs the browser in. In development only, `DEV_NOW` (an ISO time, default `2026-11-29T18:48:00+07:00`) fixes the server's clock so the seeded screens match the artboards.

**Routes.**

| Artboard | Route |
|---|---|
| Landing, LandingMobile | `/` |
| Pricing, PricingVietnam | `/pricing` (VietQR when the request comes from Vietnam) |
| Login | `/login` |
| OnbGoal, OnbAbout, OnbSetup, OnbCheck, OnbReady | `/onboarding/goal`, `/about`, `/setup`, `/check`, `/ready`; a second journey uses `/journeys/new/goal`, `/setup`, `/check`, `/ready` |
| Main, MainEmpty, MainMenu, MainDelete, DeskToday and its states | `/today` (`/dashboard` redirects here) |
| Done | `/today?done=<journeyId>` after "Done for today" |
| Prep | `/journeys/<id>/day/<n>/prep` |
| Studio, Review, DeskStudio | `/journeys/<id>/day/<n>/record` (review is the step after stopping) |
| Feedback, DeskFeedback, FreeResult | `/journeys/<id>/day/<n>/take/<takeId>` |
| DayDetail | `/journeys/<id>/day/<n>` |
| Journeys, JourneysEmpty | `/journeys` |
| Journey, Progress, Takes, TakesEmpty | `/journeys/<id>`, `/journeys/<id>/progress`, `/journeys/<id>/takes` |
| DeskJourney, DeskJourneyEmpty | the same journey routes on a large screen |
| Complete | `/journeys/<id>/complete` |
| ShareCard | `/journeys/<id>/share-card` |
| Me | `/me` (`/account` redirects here) |
| Pro, ProVietnam | `/pro` (`/billing` redirects here) |
| VietQR | `/pro/vietqr?plan=monthly|yearly` |
| Emails | `lib/reminder-email.ts` and the sign-in mail |

**Phone and large screens.** A screen with both artboards renders the phone markup below 900px and the large-screen markup from 900px (`app/styles/app.css` classes `only-phone` and `only-desk`). The recorder renders one instance and picks the layout with a media query in the client, so the camera opens once. Until phase 6, a screen with a phone artboard only shows the phone layout in a centred 390px column on large screens.

**Verification.** `$S/port/compare.cjs` screenshots each artboard and its route at the artboard's size (`$S/port/screens.json`), and `$S/port/compare_report.py` diffs them (`APP=http://127.0.0.1:<port>`). Each agent runs it for its own screens before reporting.

## Verification on 2026-11-30 (merged branch, fresh seed, the design's moment)

- **Screens.** 50 comparisons, against canvas version 35.
  - 44 differ by less than 0.1% of pixels; 40 of them by 0.00%. The other four:
    - OnbAbout 0.09%: a fractional artboard height.
    - OnbSetup and its second-journey twin 0.02%: the real reminder list is 1 px wider.
    - Free Progress 0.09%: the seed has no day 2 rating.
  - Five carry live media:
    - OnbCheck and its twin 57.54%;
    - Studio 98.11%;
    - Review 46.59%;
    - DeskStudio 61.65%.

    Each differs only inside the camera frame and the live clock, meter, wave and script position.
  - VietQR differs by 10.03% from the real QR code and transfer note; with those two masked, by 0.00%.
  - PricingVietnam and ProVietnam match with `DEV_COUNTRY=VN`.
- **Flows.** The groups' scripts were run on the merged app.
  - Marketing: 24/24 as a visitor from Vietnam, 23/23 otherwise.
  - Sign-in and setup: 39/40.
  - Session with the fake camera: 44/44.
  - Today: 58/60.
  - Me and upgrade: every step as expected, from Vietnam and from elsewhere.
  - Journeys: 60/60.
  - The three misses are expectations the merge changed:
    - `/pro/vietqr` correctly sends a visitor outside Vietnam to `/pro`.
    - Rename now closes its dialog, as the artboards do.
- **Checks.** `npx tsc --noEmit`, `npx vitest run` (43 files, 336 tests) and `npm run build` pass.

## Waiting for the owner

The phase 3 boards on the canvas page "To approve", with the questions sent with them. These are behaviours the port had to choose because no artboard draws them; each keeps the closest drawn behaviour until the owner decides:

1. **Free members.** Until MainFree and MeFree are approved:
   - Free still shows the Pro chip.
   - Me leaves out the "Pro until" row.
2. **Rename and Edit.** Until their dialogs are approved:
   - Rename closes its dialog.
   - Me's "Edit" and reminder time open nothing.
3. **Teleprompter controls.**
   - On the phone, the teleprompter settings and "Text size" open nothing until StudioSettings is approved.
   - Recording starts without a countdown.
   - Leaving the studio with an unsaved take asks nothing.
4. **Today.**
   - A journey recorded today shows Done's white tile without three dots, and large screens then show the phone column.
   - The "opens" state shows only "Day N opens in …".
5. **Delete line.** For one take: "Its 1 take is deleted too."; for none: "Its 0 takes are deleted too."
6. **Undrawn states.** Payment errors, the wait for a card payment and its success, a failed delete or reminder save, and feedback being written or failed show no message.
7. **Playback.** It uses the browser's own controls. Take tiles show the camera stand-in, because no poster frames exist.
8. **Free Progress.** The pace target label follows the artboard (below the track), not the written rule (above).
9. **Long journeys.** On a large screen, a 60- or 90-day plan stretches its day list to the week column, as the artboard's rules do. "Tiles keep their own height" would stop that.
10. **FreeResult.** Its tile has no line for the other self-ratings.
11. **Signed-in visitors.** On the landing and pricing pages they keep the artboard's labels, and those links lead to Today.
12. **Sign-in.** It shows "Resend code" after the countdown, and sign-out asks nothing.
13. **Canvas sample.** The VietQR board's sample note "S30 8F2K9Q" is shorter than a real reference (S30 and 10 characters).
14. **Old files.** `app/components/day-view.tsx`, `recording-player.tsx`, `feedback-panel.tsx`, `use-prefetch-script.ts`, the old `icons.tsx` and the loaders only they use are no longer reached by any screen. The session agent's attempt to delete them was refused, so they wait for the owner's go-ahead.
15. **Self-rating on Pro.** The design gives Pro "Self-rating after every take", and Pro's Confidence chart, Complete and the share card read the self-rated confidence. Only FreeResult draws the rating, though, so a real Pro journey shows "–" there. The seed hides this.
16. **Retrying a failed analysis.** An analysis that failed or was cut off (the phone locked mid-analysis) cannot be asked for again, because its "Try again" waits with the FeedbackFailed board. The server keeps the analysis bound to the take, so a retry costs Free nothing.
17. **Time zone on a later journey.** Every new journey sends the browser's time zone, which moves all of the person's journeys and the reminder hour. A journey started while travelling would therefore move everything.

The review of the port (`plans/reports/code-reviewer-261130-0920-phase-04-port-review.md`) found four important defects. Three are fixed:
- the open redirect after sign-in;
- a second journey written after a reload;
- recording during a script rewrite.

The fourth is question 16. Six of its eight minor findings are fixed. Two are left:
- the old files of question 14;
- the journey routes, which load the journey once per view.
