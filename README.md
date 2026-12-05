# 30speaks.app

30speaks.app helps people get confident on camera: a journey of 30, 60 or 90 days, one script a day sized to a 60, 90 or 120 second take, a teleprompter that follows the voice, and AI feedback. The interface is English only; scripts can be written in 20 languages and are read verbatim. The screens follow the design on the canvas (see `plans/261129-1304-on-air-redesign/plan.md` and `plans/261130-0605-port-redesign-to-web/plan.md`).

## Features

- Email one-time-code sign-in. Setting up a journey asks for the goals, a speaker profile shared by every journey, the journey's length, take length, script language, speaking style, focus and reminder, then runs a device check while Claude writes the plan.
- The speaker profile: name, work, audience (picks from a list, the person's own words under Other, and what the audience needs), goals (the setup goals, with Other), a story, a belief and what to improve. Me shows it and edits it in a dialog that saves only the parts that changed; a returning person's setup saves its About answers the same way, without asking the AI again. Every journey's outline, scripts and coach read it. Each journey also keeps its own speaking style (optional picks, with Other), which its outline, scripts, script review and AI edits follow; a journey set up before styles existed follows the profile's communication style.
- Several journeys at once: Free runs one at a time, Pro any number. Each journey has its plan in weeks of 7 days (the last week takes the remaining days), its progress charts and all its takes; a journey can be deleted from Today or Journeys.
- Free opens one new day a day: the first day not yet recorded, on a date after the latest new day was recorded. Pro records any day of a journey, and once a day is recorded today, Today on Pro links the first day not yet recorded ("Record Day 10 now") instead of counting down to it. Every day's script is open to everyone; on Free, Record on a day not open yet offers Pro.
- Each day's script is written on demand in short paragraphs, sized to the language's natural speaking pace (`lib/speaking-rate.ts`), and retried once when its length misses the target or it has fewer than three paragraphs. Today prefetches scripts, and a claim lock in D1 makes concurrent requests wait instead of generating twice.
- On Prep, everyone can edit a day's script by hand or have AI rewrite it. On Pro, the AI coach reviews the script with up to three suggestions, each with "Try it", and changes it on request: Shorter, Simpler words, Stronger opening, Sound more like me, or the person's own words. Every AI change is a proposal shown beside the current text, to apply or discard; the coach is a sheet on phones and a card on large screens. A save made from an outdated script is refused with the newer text, and the person saves their draft over it or takes the newer one. Unsaved changes and the coach's proposals stay on the device until they are saved or discarded, and signing out clears them. Each take keeps the script it was recorded with, so its feedback scores it against the text it was read from.
- Camera or audio recording with a voice-following teleprompter that keeps the script's paragraphs, and a review step before a take is saved.
- Every video take gets a moving thumbnail: a GIF of three seconds from its second second, made in the browser while recording (`lib/take-preview.ts`). Takes, Journeys, Day detail, Complete and the Feedback player show its first frame; the GIF plays while the pointer is over the take or it has the keyboard's focus, or on a touch screen while the take crosses the middle of the screen, and never with reduced motion. Audio takes, and takes recorded before thumbnails existed, keep the camera figure.
- AI feedback: Whisper transcription, pace against the target, fillers, long pauses, script coverage and Claude coaching. Free gets AI feedback on its first take and rates later takes itself; Pro gets AI feedback on every take. Storage is 100 MB on Free and unlimited on Pro. See [docs/business-model.md](docs/business-model.md).
- Pro by card through Polar, or by VietQR bank transfer for visitors from Vietnam.
- A daily reminder email at the hour the person picks, listing the journeys that still wait for a take today. It stops after seven days in a row without a recorded day, and goes on once the person records a day, starts a journey, turns the reminder on or changes its time (`lib/reminders.ts`).
- Pages render their data on the server, in the account's time zone. There is no streak, no rest day and no dark theme.

## Architecture

| Component | Cloudflare service / package | Responsibility |
| --- | --- | --- |
| Web app and API | vinext App Router on Workers | Pages, email OTP, upload and streaming API |
| User and practice data | D1 | Users, OTP/session hashes, persona, plan, recordings metadata |
| User media | R2 | Private audio/video objects, streamed via authenticated Worker routes |
| Script generation | Anthropic Claude | Persona normalization, plan outline, daily verbatim scripts, script review and edits |
| Local runtime | Vite + `@cloudflare/vite-plugin` | Executes application routes in workerd |

There is no Supabase dependency. Cloudflare bindings are declared in `cloudflare.config.ts` and accessed in server code with `import { env } from "cloudflare:workers"`.

## Local development

Requirements: Node.js, npm, and the Cloudflare `cf` CLI distributed as the project dependency.

```sh
npm install
npx cf d1 migrations apply 00000000-0000-4000-8000-000000000001 --local
npm run dev
```

The dev script sets `APP_ENV=development` and binds D1 to a stable local-only ID; request a sign-in code and read the `[dev-otp]` line in the Vite server log. The limits on sign-in codes (see Deploy) apply here too, with all local requests counted as one network. The local D1/R2 state is stored under `.cloudflare/state/` and is ignored by git.

To seed the design's sample accounts after applying the migrations:

```sh
npx cf d1 migrations apply 00000000-0000-4000-8000-000000000001 --local --dir scripts --pattern scripts/seed-dev.sql
```

The migrations runner records the seed once. To seed a used database again, apply a copy of `scripts/seed-dev.sql` under another file name; the seed replaces its own accounts.

Sign in as a seeded account by setting the cookie `s30_session` to its token:

| Account | Token | State |
| --- | --- | --- |
| dan@example.com | `dev-session-dan` | Pro, two journeys waiting on the evening of day 9 |
| dan.after@example.com | `dev-session-dan-after` | Pro, day 9 recorded |
| done@example.com | `dev-session-done` | Pro, a finished journey |
| finished@example.com | `dev-session-finished` | Pro, a finished journey beside a running one |
| sixty@example.com | `dev-session-sixty` | Pro, a finished 60-day journey |
| ninety@example.com | `dev-session-ninety` | Pro, a finished 90-day journey |
| free@example.com | `dev-session-free` | Free |
| empty@example.com | `dev-session-empty` | No journey |
| fresh@example.com | `dev-session-fresh` | A journey that starts today |
| profile@example.com | `dev-session-profile` | Pro, the full speaker profile and no journey |

In development the server's clock stands still at the moment the design draws (Sunday, Nov 29, 2026, 6:48 PM in Ho Chi Minh City), so the seeded screens look as designed. Sign-in codes and sessions keep the real clock.

```sh
CF_REMOTE_BINDINGS=0 ENABLE_MEDIA=0 npm run dev                                   # the design's moment
DEV_NOW= CF_REMOTE_BINDINGS=0 ENABLE_MEDIA=0 npm run dev                          # the real clock
DEV_NOW=2026-11-29T20:05:00+07:00 CF_REMOTE_BINDINGS=0 ENABLE_MEDIA=0 npm run dev  # any moment
DEV_COUNTRY=VN CF_REMOTE_BINDINGS=0 ENABLE_MEDIA=0 npm run dev                    # a visitor from Vietnam (VietQR)
```

The Workers AI binding runs remotely in dev, which needs Cloudflare credentials; `CF_REMOTE_BINDINGS=0` works fully offline, and AI feedback then fails gracefully. `ENABLE_MEDIA=0` leaves out the media container, which needs Docker. For Claude calls, add `ANTHROPIC_API_KEY=...` to the ignored `.dev.vars`; without a key the AI endpoints return `503 {"error":"ai_unavailable"}`. The server also needs the billing names listed under Billing setup in `.dev.vars`, with placeholder values when billing is not being tested. Do not commit `.dev.vars`.

## Tests and build

```sh
npx vitest run
npx cf workers types
npx tsc --noEmit
npm run build
```

## Deploy

Every push to `main` deploys by itself (`.github/workflows/deploy.yml`): the tests run, pending D1 migrations apply, the app is built and published at `https://30speaks.app`, the reminder worker is published, and the run checks that `/`, `/login` and `/pricing` answer 200. A failed step stops the run before anything after it goes live. The workflow can also be started by hand from the Actions tab ("Run workflow"). The app step runs what `npm run deploy` runs (`npm run build`, then `cf deploy --prebuilt`) with `--force` added. Without it, `cf deploy` in CI stops whenever the Worker was last changed on the dashboard, even when only a secret was saved there, because the configuration it reads back never matches `cloudflare.config.ts` (it has no D1 database name). The deploy keeps the secrets and resets everything else to `cloudflare.config.ts`.

The workflow needs one repository secret, `CLOUDFLARE_API_TOKEN` (GitHub: Settings, Secrets and variables, Actions). Create it in the Cloudflare dashboard (My Profile, API Tokens) from the "Edit Cloudflare Workers" template, add the account permission "D1: Edit", and limit its zone resources to `30speaks.app`. The zone permission is used only when a deploy adds or removes a domain in `domains`. If a run stops on a permission, Cloudflare's error names the one to add.

To deploy by hand, authenticate with `npx cf auth login`, then create the production resources once:

```sh
npx cf d1 create --name speak-30-days
npx cf r2 buckets create --name speak-30-days-recordings
D1_DATABASE_ID=your-database-uuid
npx cf d1 migrations apply "$D1_DATABASE_ID"
npx cf workers secrets update ANTHROPIC_API_KEY --worker speak-30-days --text '<ANTHROPIC_API_KEY>'
npm run deploy
```

Media cleaning is enabled by default in development and disabled by default in production. To deploy the media stack, the Cloudflare account must be on Workers Paid; build/deploy with `ENABLE_MEDIA=1`. The media worker and container deploy with the main app's build. Apply migration `0003_recording_versions.sql` to the remote D1 database before deploying.

Before deploying this version, apply `0007_script_generation.sql` (adds `plan_days.script_started_at`, used by the script claim lock), `0008_coaching_recording.sql` (binds each AI analysis to its recording for the free-plan rule), `0009_journeys.sql` (several journeys per person, their length and take length, week titles and self-ratings) and `0010_journey_request.sql` (a repeated journey request returns the journey already written). `npx cf d1 migrations apply "$D1_DATABASE_ID"` applies only the missing ones. D1 Time Travel can restore the database if anything goes wrong.

Script editing and recording any day on Pro add `0012_recording_script.sql`, which adds `recordings.script`. NULL means the take was recorded with its day's current script; every write that replaces a day's script first copies the old text into that day's takes that have none, so takes recorded before the column existed need no backfill. Record a D1 Time Travel bookmark before the push to `main`. Roll this release back with code only (`npx wrangler rollback <version-id> --name speak-30-days`, as below, without the database restore): the old code never reads the column, and restoring the database once the new code has served traffic would drop every take, script edit and payment written since. Restore the bookmark only if the migration step itself fails before the deploy step.

The limits on sign-in codes add the table `otp_sends` (`0013_otp_sends.sql`), and the reminder that stops adds `users.reminder_set_date` (`0014_reminder_set_date.sql`). Both only add to the schema, and the version before them never reads either, so this release also rolls back with code only. Roll back both Workers (`--name speak-30-days` and `--name speak-30-days-reminders`): the newer reminder counts its seven days from a date that the older app does not write.

The speaking style adds `plans.speaking_style` and `plans.speaking_style_other` (`0015_journey_speaking_style.sql`); the profile's new parts are keys of `personas.profile_json` and need no migration. Record a D1 Time Travel bookmark before the push to `main`. From this release `PUT /api/persona` writes only a first profile and answers 409 `persona_exists` after it. Until it reloads, a tab opened before the deploy is refused when its device check saves the profile and when it saves the audience or goals on Me; its saves of only the name or the work go through.

The migration only adds to the schema and the version before it never reads the columns, so this release rolls back with code only (`npx wrangler rollback <version-id> --name speak-30-days`, without the database restore). Saves on Me no longer rewrite `personas.raw_text`, which the older code reads, so a rollback has two effects on profiles edited after the deploy. During the rollback, a person who reaches setup's About with a stored profile sees their older answers there, and changing them rewrites the whole profile from that older text, which drops the picks. Once the code rolls forward, an audience or goal edited on Me during the rollback shows its earlier picks and needs while the AI reads the newer text, until that part is saved again.

The app is published at `https://30speaks.app` (`domains` in `cloudflare.config.ts`). The domain is registered at Namecheap and uses Cloudflare's nameservers (`galilea.ns.cloudflare.com`, `noel.ns.cloudflare.com`); its zone is in the same Cloudflare account. Two redirect rules answer 301 and keep the path and query: `www.30speaks.app` goes to the apex (a rule in the `30speaks.app` zone), and the old address `30s.dantech.app`, which links in reminder emails sent before the move still use, goes to `https://30speaks.app` (a rule in the `dantech.app` zone). Each host has a proxied placeholder record (`AAAA 100::`), because a rule only runs on a proxied host. The payment webhooks use `https://30speaks.app` (see Billing setup); `workersDev` is still on, so the app also answers at `speak-30-days.dan-tran.workers.dev`. The reminder worker deploys on its own with `npx wrangler deploy -c reminders/wrangler.jsonc`; its `APP_URL` sets the links in reminder emails.

A network proxy that rewrites the `Authorization` header of requests to `api.cloudflare.com` breaks the static asset upload: `/workers/assets/upload` takes only the upload session's token and answers 401 to any other. Behind such a proxy, run `npm run build`, upload the files of `.cloudflare/output/v1/workers/default/assets` from a runner that sets its own header (an upload session for `speak-30-days`, each file under the CLI's hash: the first 32 hex digits of the blake3 of its base64 content followed by its extension), then run `npx vinext-cloudflare deploy --skip-build`, which finds nothing left to upload. To roll back, promote the previous version (`npx wrangler deployments list --name speak-30-days`, then `npx wrangler rollback <version-id> --name speak-30-days`) and restore the database with D1 Time Travel.

Configure the D1 and R2 bindings using the names in `cloudflare.config.ts`. Mail goes out through Cloudflare Email Service, bound as `EMAIL`: sign-in codes from `noreply@30speaks.app` (`EMAIL_FROM` in `cloudflare.config.ts`) and reminders from `noreply@remind.30speaks.app` (`EMAIL_FROM` in `reminders/wrangler.jsonc`). Cloudflare stops all mail from a domain to an address that marked its mail as spam, so a reminder marked as spam leaves that person's sign-in codes alone (unless Cloudflare cannot tell which domain the mail came from: it then blocks the address for the whole account). Both domains are onboarded for Email Sending in the zone `30speaks.app`, which holds the records each needs: the bounce MX and SPF at `cf-bounce.<domain>`, the DKIM key at `cf-bounce._domainkey.<domain>`, and DMARC `p=reject` at `_dmarc.<domain>`, whose reports go to DMARC Management in the same zone. Email Routing in the same zone receives mail for the apex (its MX and SPF records at `30speaks.app`, its DKIM key at `cf2024-1._domainkey.30speaks.app`): `hello@30speaks.app` forwards to the owner's mailbox, and app mail names it as the Reply-To (`EMAIL_REPLY_TO`, beside `EMAIL_FROM` in both places), since `noreply@` receives nothing. The previous sender domain, `speak.dantech.app`, is no longer onboarded, so a version deployed before the move cannot send sign-in codes; onboard it again before rolling back that far. Its DMARC record (`p=reject`) stays, so mail forged from it is refused. `APP_ENV` defaults to `production`, where email OTP delivery is enabled. Claude defaults to `claude-opus-5-5` with high reasoning effort; set `ANTHROPIC_MODEL` as a Worker text binding to override the model.

Google Postmaster Tools shows how Gmail takes the mail of both domains (spam rate, authentication, delivery errors) once they send enough of it. The owner's Google account holds them there, verified by the `google-site-verification` TXT record at `30speaks.app`, which has to stay. Cloudflare's daily sending quota belongs to the account, so every domain in it shares one.

Anyone can ask for a sign-in code for any address, and codes nobody asked for cost the domain its reputation, so `POST /api/auth/request` limits them (`lib/sign-in-limits.ts`): one address gets a code every 30 seconds and five an hour, and one network (an IPv4 address or an IPv6 /64) fifty an hour and a hundred a day. The limits sit in the app because requests to its `workers.dev` address never pass the zone's firewall rules. A mail Cloudflare did not take is logged as `Sign-in mail failed` with its error code; it counts for the network but not for the address, and its code is not kept.

For a build-time sender override, run deploy with `EMAIL_FROM='30speaks.app <verified-sender@example.com>' npm run deploy` (and `EMAIL_REPLY_TO` for the reply address), or change the binding values in `cloudflare.config.ts`. The email sender domain must be onboarded and verified with Cloudflare Email Sending.

## Billing setup

The public `/pricing` page and the `/pro` screen enable a payment method only when its required bindings are configured, and offer VietQR only to visitors from Vietnam (the `cf-ipcountry` header). Keep development credentials in the ignored `.dev.vars`. Configure deployed secrets in the Cloudflare dashboard under **Workers & Pages → speak-30-days → Settings → Variables and Secrets**. Keep Text values in `cloudflare.config.ts`: each deploy resets the Worker to that file and keeps only the secrets, so a Text variable added on the dashboard is lost at the next deploy.

### Polar card subscriptions

Card payments go through the Polar organization `30speaks`, which holds two recurring products: `30speaks Pro Monthly` at `$19` and `30speaks Pro Yearly` at `$99`. The prices the app displays, and the VietQR amounts (500,000 VND monthly, 2,499,000 VND yearly), live in `lib/billing/plans.ts`; keep the Polar products in step with them. Configure these bindings:

- Secrets: `POLAR_ACCESS_TOKEN`, `POLAR_WEBHOOK_SECRET`, `POLAR_PRODUCT_MONTHLY_ID`, `POLAR_PRODUCT_YEARLY_ID`
- Variable: `POLAR_SERVER` (`production` or `sandbox`; defaults by environment)

The access token needs the `checkouts:write` and `customer_sessions:write` scopes. The organization's webhook endpoint is `https://30speaks.app/api/webhooks/polar` (raw format, API version `2027-01`), and `POLAR_WEBHOOK_SECRET` holds its signing secret. Until that secret is set, the route answers 503 and Polar's deliveries fail. The endpoint is subscribed to `subscription.created`, `subscription.updated`, `subscription.active`, `subscription.uncanceled`, `subscription.canceled`, and `subscription.revoked`.

### SePay VietQR

`SEPAY_WEBHOOK_SECRET` is a secret. The account that receives the transfers is not, since every payment QR code shows it, so `cloudflare.config.ts` sets it as text: `VIETQR_BANK_ID` (the bank's code or BIN as img.vietqr.io knows it, `MB` or `970422` for MB Bank), `VIETQR_ACCOUNT_NUMBER`, and `VIETQR_ACCOUNT_NAME`. VietQR is offered only when all four are set, and until `SEPAY_WEBHOOK_SECRET` is set the webhook route answers 503. In SePay, add a webhook for incoming transfers to the linked bank account with the URL `https://30speaks.app/api/webhooks/sepay` and API-key authentication using the value of `SEPAY_WEBHOOK_SECRET`. The transfer reference (`S30` followed by ten letters or digits) must remain in the incoming transfer content so it can be matched to the order. SePay purchases are prepaid; each paid period stacks on the later of the current Pro expiry and the payment time.

## Data and privacy

Recordings and their GIF thumbnails are private objects in R2; the app does not generate public or presigned media URLs, and a thumbnail counts in its owner's storage and is deleted with its take. Authenticated media requests support byte ranges for seeking. Free accounts can store 100 MB; Pro storage has no cap. For the limits on sign-in codes, the app keeps the address each code went to and the network that asked for it; the first code sent after a day deletes them. Users should only include personal details they are comfortable using to personalize their practice plan.
