# Code review: v1 completion (92a81f8..1208a94) and resolutions

Independent review run on 2026-11-29. The reviewer could not write files, so its findings are summarised here with how each was handled. `tsc --noEmit` and `vitest` passed on 1208a94.

## Findings and resolutions

| # | Severity | Finding | Resolution |
|---|---|---|---|
| 1 | High | An interrupted first analysis (tab closed, Worker cancelled) left the lifetime `coaching_usage` row in place, so the free account was locked out of its only review for good. | Fixed. Analyses are bound to a recording (migration `0008_coaching_recording.sql`); a retry on the same recording reuses the binding. |
| 2 | Medium | The free-tier gate ran before Whisper but the atomic claim ran after it, so parallel requests got free transcription and metrics on extra recordings. | Fixed. The binding is claimed atomically before any AI work and released only when nothing was produced. |
| 3 | Medium | Timestamps were formatted without a time zone, so server (UTC) and browser HTML differed and every Day and Library page with takes re-rendered on hydration. | Fixed. Dates use the user's time zone everywhere and tolerate ICU wording differences. |
| 4 | Medium | `users.ui_locale` defaults to `vi` and outranked `Accept-Language`, so English visitors switched to Vietnamese after sign-up, and coaching language ignored a pre-sign-in toggle. | Fixed. New accounts take the cookie or browser language; a locale cookie also updates existing accounts at sign-in. |
| 5 | Low | Login could not resubmit the same code after a network error, and 5xx responses read as "wrong code". | Fixed. |
| 6 | Low | With server-side fallback, a mid-stream decline splits the JSON across text blocks; only the first was parsed. A failed length rewrite also discarded a usable first script. | Fixed. Text blocks are joined; the closest earlier attempt is returned when a rewrite fails. |
| 7 | Low | A script rewrite could land after a take started on the old script. | Fixed. The rewrite is refused once a take exists, and Start recording is disabled while rewriting. |
| 8 | Low | The script claim had no liveness signal: slow generations could be taken over and abandoned claims blocked others. | Fixed. The generating request heartbeats every 15 s and claims go stale after 60 s. |
| 9 | Low | VietQR orders created at old prices can still be paid later at the old amount. | Open: business decision for the owner. |
| 10 | Low | Take counts used a correlated subquery that scanned all recordings for each of the 30 days. | Fixed. Scoped by `user_id` so the existing index applies. |

Also resolved: an account whose Pro lapsed got one extra free analysis, because Pro analyses were not recorded. They now are.

## Checked and found sound by the reviewer

- Coaching cannot be granted twice; deleting a take or starting a new plan does not refund the free analysis.
- Prefetch only writes day N+1 after day N is completed; locked days further ahead are never generated.
- No cross-request leakage: React `cache()` is per request; every loader query is scoped to the signed-in user; recording summaries omit R2 keys; login `next` handling rejects off-site redirects.
- Download filenames are sanitised; the container busy-flag change is safe.

## Open questions

- Should pending VietQR orders created at the old prices still be honoured (finding 9)?
- The Polar monthly product must be priced at $19 outside the code; nothing checks it automatically.
