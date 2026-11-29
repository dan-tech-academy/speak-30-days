# Speak 30 Days — MVP to v1 completion

Status: implemented, review fixes applied · Branch: `claude/lucid-hopper-dcjvyu` · Started 2026-11-29

## Outcome

Take the Devin-built MVP to a shippable v1 across five areas the owner named: UI, UX, performance, accuracy and business model, without breaking existing data, payments or API contracts.

## Constraints

- Cloudflare Workers + vinext (App Router), D1, R2, Workers AI Whisper, Claude (`claude-opus-5-5`). No new hosted services.
- Vietnamese-first, English toggle; every user-facing string exists in both languages.
- Keep existing API routes and payment webhooks backward compatible; schema changes only through additive migrations.
- Pricing, free-tier limits and model choice are owner decisions: propose, do not change silently.
- No fabricated testimonials, numbers or reviews in marketing copy.

## Non-goals

- New infrastructure (queues, new Workers) or enabling the media clean-up stack in production.
- Native apps, team/enterprise plans, payment-provider changes.

## Owner decisions (2026-11-29)

- Pricing: monthly 500,000 VND / $19, yearly 2,499,000 VND / $99. The owner first chose 300,000 VND / $11.90 monthly and raised it the same day. Production charged 299,000 VND / $19 monthly and 1,499,000 VND / $99 yearly, so only the VND prices change and the Polar products stay as they are.
- Free tier: AI feedback (transcription, metrics and coaching) only for the first recording, lifetime, plus 1 GB storage. Plan and daily scripts stay free (interpretation to confirm in the final report).
- Growth loops: affiliate program later; no share cards, referrals or streak freeze in this round.
- Speaking-rate targets follow the research table; English anchor stays 200-230 words; character units exclude punctuation and Thai combining marks.

## Acceptance criteria

1. Signed-in pages render their data on the server: no "Loading…" flash, no client fetch waterfall on first paint, no Vietnamese flash for English users.
2. Mobile (390 px) has a usable navigation and every primary action is reachable without scrolling past the plan grid or the script.
3. Dashboard leads with today's practice and shows done-for-today, unlock time and plan-complete states.
4. Onboarding works without an external AI (guided questions), with a timezone picker and a practice-time choice.
5. Script length targets come from a per-language speaking-rate table; generated scripts outside the range are retried once; metrics use consistent units.
6. A script is generated once per day even when the page and a prefetch race (claim lock).
7. Pricing and landing pages explain the product and the Free/Pro difference honestly; upgrade prompts appear at real limits.
8. `vitest`, `tsc --noEmit` and `vite build` pass; visual QA screenshots reviewed on desktop and mobile in vi and en.

## Phases

| # | Phase | Status |
|---|-------|--------|
| 1 | Foundation: tokens, locale provider, session-aware shell, mobile nav, server data loaders | done |
| 2 | Core screens: dashboard, day view, feedback, library, progress | done |
| 3 | Onboarding, login, account page | done |
| 4 | Accuracy: speaking-rate table, script validation, metric units, generation lock, perf fixes | done |
| 5 | Business: model doc, landing, pricing, upgrade moments, owner decisions | done |
| 6 | Verification, review, docs, push | done |

Research inputs: `plans/reports/researcher-261129-1025-speaking-rate-norms.md`, `plans/reports/researcher-261129-1025-business-model-benchmarks.md`.

## Risks

- vinext parity gaps (React `cache`, `not-found`) — verify in dev before relying on them.
- Background generation on Workers is time-limited — prefer client-triggered prefetch with a DB claim lock over `waitUntil`.
- Migrations 0007 and 0008 must be applied before deploy; D1 Time Travel covers rollback.

Review: `plans/reports/code-reviewer-261129-1150-v1-review.md` (9 of 10 findings fixed; VietQR old-price orders await an owner decision).
