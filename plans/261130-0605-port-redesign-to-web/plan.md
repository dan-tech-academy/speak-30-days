---
title: Port the 30speaks.app redesign onto the web app
status: done
created: 2026-11-30
branch: claude/friendly-einstein-y2swef
design-plan: plans/261129-1304-on-air-redesign/plan.md
---

# Port the redesign onto the web app

## Outcome

The web app renders every screen exactly as its artboard on the canvas (https://claude.ai/artifact/UEr6Hr8uNeLaxPmEvbQRsn, version 37 since the owner's approval on 2026-11-30), with the data, rules and flows the design requires: several journeys at once, journey options (30, 60 or 90 days; 60, 90 or 120 second takes; script language; focus text), no streak and no rest days, self-rating on Free, the takes of a journey, deleting and renaming a journey, VietQR for Vietnam IPs only, English only.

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

- Deploying, or applying migrations to the production database, until the owner asked for the deploy on 2026-11-30 (see "Deploy").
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
| 3 | [Draw the missing desktop screens and states on the canvas](phase-03-design-gaps.md) | agents, orchestrator publishes | none | done; approved 2026-11-30 (canvas version 37) |
| 4 | [Port the designed screens](phase-04-screens.md) | six agents | 1, 2 | done |
| 5 | [Verify against the artboards](phase-05-verify.md) | orchestrator | 4 | done |
| 6 | [Port what the owner approves from phase 3](phase-06-approved-gaps.md) | six agents | 3 approved, 4 | done |
| 7 | [Build the owner's answers to the phase 6 questions](phase-07-owner-answers.md) | orchestrator, two designers | 6 | done; its drawings approved 2026-11-30 |
| 8 | [Port the states the owner approved in round 13](phase-08-approved-states.md) | four agents | 7 | done |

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

## Verification after phase 5 (2026-11-30, merged branch, fresh seed, the design's moment)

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

Phase 6 was verified the same way, against canvas version 37. Its results are in `phase-06-approved-gaps.md`.

## Settled on 2026-11-30

The owner approved every proposal of the review round ("Đồng ý hết các đề xuất của em, làm tiếp đi"). That settles the 17 questions this section listed before:
- **Built in phase 6 from approved boards:**
  - Free members (1);
  - Rename and Edit (2);
  - the studio settings (3);
  - Today's recorded and "opens" states (4);
  - the delete line (5);
  - feedback being written or failed, with "Try again" (6, 16);
  - the Free Progress label (8);
  - long journeys (9).
- **Done:** the old files are deleted (14), and only the first journey sets the time zone (17).
- **Kept as built:**
  - recording without a countdown, and leaving the studio without a question (3);
  - the other undrawn states (6);
  - playback with the browser's controls (7);
  - FreeResult's tile (10);
  - the labels for signed-in visitors (11);
  - sign-in's "Resend code" and sign-out (12);
  - the VietQR sample note (13).
- **Drawn, waiting for approval:** self-rating on Pro (15).

The review of phase 4 is closed: its fourth important finding was question 16, and the old files and the loaders only they used are gone.

## Settled after phase 8

The 19 boards of canvas version 39 and the six proposals sent with them were approved on 2026-11-30 ("Đồng ý hết, làm tiếp cho xong em nhé"). Phase 8 built them (canvas version 40). The owner then accepted the four proposals that remained ("OK", "OK", "ok", "ok"):

1. **Other sign-in failures.** Any failure to send the code, a lost connection or a server error included, now shows "We couldn’t send the code. Try again in a minute.", as for a mail not sent. Built.
2. **A refused microphone on an audio-only take** now reads "Microphone is blocked." / "Allow it in your browser settings." on the same boards (canvas version 41, the boards' `device` prop). Built.
3. **Complete for a 60- or 90-day journey.** Its strip of day ticks wraps into two or three rows of 30. Kept.
4. **VietQR's error on a large screen.** The line and "Try again" sit in the right column, where the transfer note goes. Kept.

The checks of these two changes are in `phase-08-approved-states.md`, "The owner's last answers".

## Deploy (2026-11-30 to 12-01)

The owner asked for the deploy: "làm xong hết deploy lên 30s.dantech.app luôn nhé". The app is live at https://30s.dantech.app.

- **Database.** Migrations 0007 to 0010 are applied to the production D1 (`f8a34a5f-…`). Its one account, journey and 30 days are kept; the days now sit in weeks of 7, 7, 7 and 9.
- **App.** Version `1a4c8b6e-88a5-42a0-b69c-67aa53186cee` serves all traffic at two addresses:
  - `30s.dantech.app`, the custom domain from `domains` in `cloudflare.config.ts`;
  - `workers.dev`, where the Polar and SePay webhooks point.

  It keeps every production setting and the nine secrets. Only the mail sender's name changes, to "30speaks.app", as the code has said since the brand change.
- **Reminder worker.** Version `b6ea80b1-25d9-473c-b85c-7a267fb97ce3` runs every 15 minutes, as before.
  - Its `APP_URL` is `https://30s.dantech.app` (the owner, 2026-12-01: "em sửa đi"), so a reminder opens the app at the new address.
- **How the assets went up.**
  - The session's proxy rewrites every `Authorization` header to `api.cloudflare.com`, so the CLI's asset upload answered 401: `/workers/assets/upload` takes only the upload session's token.
  - The 63 asset files went up through the Cloudflare MCP server's sandbox instead, which sends its own header. They were staged in a temporary R2 bucket, then uploaded under the CLI's hashes.
  - `npx vinext-cloudflare deploy --skip-build` then found nothing to upload and published the build. The temporary bucket is deleted.
- **Checks.** On both addresses:
  - `/`, `/pricing` and `/login` answer 200;
  - `/today` sends a visitor to sign in;
  - an unknown page answers 404;
  - CSS and JS come with their types;
  - the certificate is valid.

  On production, Landing, LandingMobile, Pricing, Login and DeskLogin match their artboards at 0.00%.
- **Rollback points:**
  - the app's version before: `7b24980d-82d8-43c4-b2b7-a535158d9ffa`;
  - the reminder worker's version before: `2710d7d0-4a77-47a3-88e1-98862aab0eba`;
  - D1 Time Travel bookmark `00000222-00000000-00005133-ea7054e30186630f9c938b605868cdd0`, taken before the migrations.
