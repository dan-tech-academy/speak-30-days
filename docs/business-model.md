# Business model

Decided by the owner on 2026-11-29. Research behind it: `plans/reports/researcher-261129-1025-business-model-benchmarks.md`.

## Packaging

| | Free | Pro |
|---|---|---|
| 30-day plan and a personal script every day | Yes | Yes |
| Edit a day's script (by hand, Rewrite) | Yes | Yes |
| AI help with your script (review and edits) | No | Yes |
| Record any day of a journey | Day by day | Yes |
| Voice-following teleprompter, video or audio recording | Yes | Yes |
| AI feedback (transcription, pace, fillers, pauses, coverage, coaching) | First recording only, lifetime | Every recording, regenerate any time |
| Progress charts and day 1 vs latest comparison | Needs AI analysis, so effectively Pro | Yes |
| Storage | 100 MB | Unlimited |
| Recording clean-up (silences, fillers, noise) | No | Yes, once the media stack is enabled |
| Email reminders, streaks, downloads | Yes | Yes |

- Storage set on 2026-12-04. Before that, Free had 1 GB and Pro 50 GB. A Free account past 100 MB keeps its takes and saves new ones only after it deletes some or goes Pro. A video take is about 20 MB, so Free holds about four.

## Prices

| Period | VietQR (SePay, prepaid, stacks) | Card (Polar, auto-renews) |
|---|---|---|
| Monthly | 500,000 VND | $19 |
| Yearly | 2,499,000 VND (save 58%) | $99 (save 57%) |

- Set on 2026-11-29. Before that, VietQR charged 299,000 VND monthly and 1,499,000 VND yearly. Card prices were already $19 and $99 and do not change.
- The app shows prices from `lib/billing/plans.ts`. VietQR orders charge that amount; card charges come from the Polar products, so they must stay at $19 monthly and $99 yearly.
- A pending VietQR order is reused for 24 hours only while its amount matches the current price.

## Where the rules live

- `lib/billing/plans.ts`: prices, storage quotas, `FREE_AI_RECORDINGS`.
- `lib/billing/ai-access.ts`: who may run AI feedback. A free account may retry its one analysed recording (for example after an interrupted analysis) until coaching succeeds, but cannot regenerate it or analyse another recording. The check runs before transcription, so locked requests cost nothing.
- `lib/coaching-usage.ts`: binds the analysis to the recording in `coaching_usage` atomically before Whisper runs, so parallel requests cannot analyse extra recordings. The binding is given back when an attempt produces nothing (missing audio, no speech, transcription error) and the recording has no saved results; a coaching failure keeps it so the user retries on the same recording. Deleting a recording gives the analysis back only if it never had results, so deleting an analysed take never frees another analysis. Pro analyses are recorded too, so an account whose Pro lapses has no free analysis left.
- `lib/progress.ts` (`canRecordDay`) and `lib/server.ts` (`mayRecordDay`): who may record a day. Pro records any day of a journey. Free records the days it has recorded and the open day: the first day not yet recorded, from the journey's start date and on a date after its latest new day was recorded. Every day's script is open to everyone. The upload checks again, so a take started before Pro lapsed cannot land on a day Free has not opened.
- `lib/server.ts` (`reserveAiCall`): 40 AI calls per account per day, shared by every Claude call (journey setup, the speaker profile, scripts and Rewrite, script review and edits, coaching). Script review and edits have no allowance of their own.
- `app/api/recordings/route.ts` (`MAX_TAKES_PER_DAY`): at most 200 takes per account in any 24 hours, counting takes still uploading, so recording any day cannot fill the database.
- Upgrade prompts: feedback panel, day page, dashboard stat, progress page, storage at 80% and above, the clean-up button, the Coach on Prep (a link with the Pro chip on phones, the coach card on large screens) and the dialog behind Record on a day Free has not opened.

## Unit economics (estimates, to be replaced by measurements)

- Claude Opus 5.5 costs $4 per million input tokens and $20 per million output tokens, and thinking tokens bill as output. At high effort, one script costs about $0.05–0.10 and one coaching session about $0.06–0.10.
- Whisper on Workers AI costs $0.0005 per audio minute, and R2 storage costs $0.015 per GB-month. Neither is a material cost.
- One AI review of a script or one AI edit costs about $0.02–0.06 at high effort (an estimate: nothing was measured before release). The worst case, two attempts that both stop at the output limit, is about $0.32 for a review (8,000 output tokens) and $0.64 for an edit (16,000). The 40 AI calls a day bound one account at about $26 a day even if every call were an edit at its worst.
- A free user who finishes all 30 days costs roughly $2–3, almost all of it script generation, plus one coaching session.
- Every day's script is open to everyone, so a Free account can have scripts written for days it has not opened yet. Each day's script is still written once, so a finished journey costs the same; an account that stops early may leave scripts written for days it never records, and each Rewrite writes a new one.
- A Pro user coached daily costs roughly $4–6 a month in AI. Against $19 a month, Polar keeps about 8%, and VietQR has no percentage fee. A yearly subscriber who practises daily all year would cost roughly $50–70 in AI against $99, so the yearly margin is thin only for the heaviest users.
- Every Claude call logs `{"event":"claude_usage", task, user_id, attempt, stop_reason, input_tokens, output_tokens}` to Workers logs. Aggregate it by task to replace these estimates with real numbers; script review and edits log as `review_script` and `revise_script`, and their figures decide whether they keep high effort.

## Not done yet

- Affiliate program: the owner wants it later.
- Funnel instrumentation: sign-up, first take, free AI used, paywall viewed, purchase by rail, day 30.
- Cost levers to decide with data: lower `effort` for scripts, or stop generating scripts for free users after a set day.
- E-wallets (MoMo, ZaloPay) for Vietnam, and account deletion, which first needs a decision on how long billing records are kept.
