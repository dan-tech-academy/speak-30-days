# Speak 30 Days

Speak 30 Days helps you practise speaking on camera for 30 consecutive days, with scripts targeted for 90 seconds at a natural pace. It is Vietnamese-first with an English toggle; scripts can be generated in any language and are read verbatim.

## Features

- Email one-time-code sign-in and an editable persona created from a self-description.
- Claude-generated 30-day speaking plan and scripts, generated only when a day is opened.
- Audio or camera recording with a teleprompter, timed scroll controls, and local review.
- Private recording playback through the Worker, with R2 storage and a 1 GB free quota.
- Daily unlocks, completion tracking, streaks, a recording library, and day-one/latest comparison.
- “Pro · coming soon” is displayed but disabled; no AI media processing is included.

## Architecture

| Component | Cloudflare service / package | Responsibility |
| --- | --- | --- |
| Web app and API | vinext App Router on Workers | Pages, email OTP, upload and streaming API |
| User and practice data | D1 | Users, OTP/session hashes, persona, plan, recordings metadata |
| User media | R2 | Private audio/video objects, streamed via authenticated Worker routes |
| Script generation | Anthropic Claude | Persona normalization, plan outline, daily verbatim scripts |
| Local runtime | Vite + `@cloudflare/vite-plugin` | Executes application routes in workerd |

There is no Supabase dependency. Cloudflare bindings are declared in `cloudflare.config.ts` and accessed in server code with `import { env } from "cloudflare:workers"`.

## Local development

Requirements: Node.js, npm, and the Cloudflare `cf` CLI distributed as the project dependency.

```sh
npm install
npx cf d1 migrations apply 00000000-0000-4000-8000-000000000001 --local
npm run dev
```

The dev script sets `APP_ENV=development` and binds D1 to a stable local-only ID; request a sign-in code and read the `[dev-otp]` line in the Vite server log. The local D1/R2 state is stored under `.cloudflare/state/` and is ignored by git.

To seed a ready-to-record demo plan after applying the migration:

```sh
npx cf d1 migrations apply 00000000-0000-4000-8000-000000000001 --local --dir scripts --pattern scripts/seed-dev.sql
```

Sign in as `dev@speak30.test` to use the dev-only seeded plan. For Claude calls, add `ANTHROPIC_API_KEY=...` to the ignored `.dev.vars`; without a key the AI endpoints return `503 {"error":"ai_unavailable"}`. Do not commit `.dev.vars`.

## Tests and build

```sh
npx vitest run
npx cf workers types
npx tsc --noEmit
npm run build
```

## Deploy

Authenticate with `npx cf auth login`, then create the production resources once:

```sh
npx cf d1 create --name speak-30-days
npx cf r2 buckets create --name speak-30-days-recordings
D1_DATABASE_ID=your-database-uuid
npx cf d1 migrations apply "$D1_DATABASE_ID"
npx cf workers secrets update ANTHROPIC_API_KEY --worker speak-30-days --text '<ANTHROPIC_API_KEY>'
npm run deploy
```

Media cleaning is enabled by default in development and disabled by default in production. To deploy the media stack, the Cloudflare account must be on Workers Paid; build/deploy with `ENABLE_MEDIA=1`. The media worker and container deploy with the main app's build. Apply migration `0003_recording_versions.sql` to the remote D1 database before deploying.

Configure the D1 and R2 bindings using the names in `cloudflare.config.ts`. Add the production sender address in `EMAIL_FROM` and bind Cloudflare Email Service as `EMAIL`; verify/configure the sender in the Cloudflare dashboard first. `APP_ENV` defaults to `production`, where email OTP delivery is enabled. Claude defaults to `claude-opus-5-5` with high reasoning effort; set `ANTHROPIC_MODEL` as a Worker text binding to override the model.

For a build-time sender override, run deploy with `EMAIL_FROM='Speak 30 Days <verified-sender@example.com>' npm run deploy`, or change the binding value in `cloudflare.config.ts`. The email sender domain must be onboarded and verified with Cloudflare Email Sending.

## Billing setup

The public `/pricing` page enables a payment method only when its required bindings are configured. Keep development credentials in the ignored `.dev.vars`. Configure deployed values in the Cloudflare dashboard under **Workers & Pages → speak-30-days → Settings → Variables and Secrets**.

### Polar card subscriptions

Create two recurring Polar products: monthly at `$19` and yearly at `$99`. Configure these bindings:

- Secrets: `POLAR_ACCESS_TOKEN`, `POLAR_WEBHOOK_SECRET`, `POLAR_PRODUCT_MONTHLY_ID`, `POLAR_PRODUCT_YEARLY_ID`
- Variable: `POLAR_SERVER` (`production` or `sandbox`; defaults by environment)

The access token needs the `checkouts:write` and `customer_sessions:write` scopes. Configure the Polar webhook URL as `https://speak-30-days.dan-tran.workers.dev/api/webhooks/polar` and subscribe to `subscription.created`, `subscription.updated`, `subscription.active`, `subscription.uncanceled`, `subscription.canceled`, and `subscription.revoked`.

### SePay VietQR

Configure these secrets: `SEPAY_WEBHOOK_SECRET`, `VIETQR_BANK_ID`, `VIETQR_ACCOUNT_NUMBER`, and `VIETQR_ACCOUNT_NAME`. Set the SePay webhook URL to `https://speak-30-days.dan-tran.workers.dev/api/webhooks/sepay` and configure API-key authentication with the `SEPAY_WEBHOOK_SECRET`. The transfer reference must remain in the incoming transfer content so it can be matched to the order. SePay purchases are prepaid; each paid period stacks on the later of the current Pro expiry and the payment time.

## Data and privacy

Recordings are private objects in R2; the app does not generate public or presigned media URLs. Authenticated media requests support byte ranges for seeking. The free storage cap is 1 GiB per user. Users should only include personal details they are comfortable using to personalize their practice plan.
