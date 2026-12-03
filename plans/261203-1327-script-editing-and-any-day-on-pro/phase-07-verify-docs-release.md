---
phase: 7
title: "Verification, docs and release"
status: pending
priority: P1
effort: "4h"
dependencies: [1, 5, 6]
---

# Phase 7: Verification, docs and release

<!-- Updated: Red Team Review - no backfill to check; rollback is code-only; checks for days recorded out of order, unsaved work, the two 409s and every Pro list; AI cost watched per account -->
<!-- Updated: Validation Session 1 - effort settled at high; Today on Pro and the owner's words for undrawn states added to the checks -->

## Goal

The whole change is proven in tests and in the running app at both sizes, the docs say what changed, and production gets it only after a database bookmark and the owner's go-ahead, with a rollback that keeps every take and payment written after release.

## Context

- Commands: `npx vitest run`, `npx tsc --noEmit`, `npm run build`; local dev per the README ("Local development": apply migrations with `--local`, seed the design's sample accounts, `npm run dev`; `DEV_NOW` fixes the server clock).
- This container has no Anthropic key, so the AI routes answer `503 ai_unavailable` locally; that state is checked live.
- Every push to `main` deploys and applies pending D1 migrations before the deploy step (`.github/workflows/deploy.yml:52-55`); D1 Time Travel restores the database. The README's general rollback recipe restores the database too (`README.md:105`), which would drop every take, script edit and payment written after the bookmark.
- Migration 0012 only adds a column, and the old code never reads it (phase 2).
- Docs that describe this: `docs/business-model.md` (packaging, upgrade prompts, costs) and `README.md` (Features, Deploy).

## Files to Create / Modify

- Modify: `docs/business-model.md`, `README.md`
- Modify: `plans/reports/brainstorm-261203-0812-script-editing-with-ai.md` (status line points at this plan)
- Scratch only (never committed): the browser check script and its screenshots

## Tasks & Steps

1. Run the full suite, the type check and the build; fix failures at their cause.
2. Local dev check. Before starting the dev server, look for one already serving this worktree's port and reuse or stop it; record the command, PID and port, and stop it at the end. With the sample accounts and `DEV_NOW` on a Day 9, check at 390 by 844 and 1440 by 900, against the boards:
   - Free: edit, save, a stale save (two tabs) with both choices, a save while a Rewrite runs in the other tab, leaving with a draft (the warning, then the draft restored after a reload), the Coach link to Pro, Rewrite on a day with takes and a stale Rewrite, Day 10 and Day 12 Prep with the locked Record and its dialog, a "midnight" Prep that records after the open time (`DEV_NOW`), writing a script by hand on a day without one, the journey plan's links, Day detail's paragraphs after an edit with single line breaks.
   - Pro: the coach's unavailable state live; review, a proposal in Suggested and Current, Apply, Discard, the limit, failed and "being rewritten" states by answering the two AI routes from the check script (Playwright `route.fulfill`, shapes as phase 4 returns them); Day 12 recorded ahead, Today then showing "Record Day 9 now" in place of the countdown, and on the next `DEV_NOW` day Today, the plan and Takes all naming Day 9; the Pro page, both pricing lists and the landing page.
   - The undrawn states read with the owner's words from phase 5: the failed save, "being rewritten", the refused Rewrite, the leave confirmation, "Write my own", and the locked-day dialog on Day 12 and with no day open.
   - A take recorded before an edit: after the edit its `script` column holds the old text and its feedback scores against it; a take recorded after the edit keeps `script` NULL.
   - `grep -rn "Record any day\|AI help with your script" app/components` finds every list phase 6 names.
3. Docs:
   - `docs/business-model.md`: packaging rows "Edit a day's script (by hand, Rewrite)" Yes and Yes, "AI help with your script (review and edits)" No and Yes, "Record any day of a journey" Day by day and Yes; upgrade prompts gain the Coach on Prep and the locked-day dialog; costs gain one review or edit (typical and worst case from phase 4, an estimate until `claude_usage` gives a figure) and the scripts Free accounts have written by opening days ahead; the cap of 200 takes per account in 24 hours.
   - `README.md`: Features (editing and the AI coach for scripts, any day on Pro), and in Deploy the new migration `0012_recording_script.sql` (adds `recordings.script`: NULL means the take was recorded with its day's current script; the old text is copied in when the script changes) and the rollback for this release: code only, `wrangler rollback`.
   - The brainstorm report's status line points at this plan.
4. Commit each phase's work with a conventional message and push to `claude/friendly-einstein-y2swef`.
5. Release, only when the owner asks:
   - Record the production D1 Time Travel bookmark, then the push to `main` deploys and applies `0012`.
   - Rollback: `wrangler rollback` to the previous version, code only. While the old code runs, Rewrite is refused again on days with takes and feedback reads the day's current script; copies already kept stay in the column. Restore the bookmark only if the migration step itself fails before the deploy step, never after the new code has served traffic.
   - After release, the owner tries the coach on their account; watch `claude_usage` lines for `review_script` and `revise_script`, per `user_id`, for output tokens near the limits, refusals, retries and the cost per call, which decides whether these two calls keep effort `high`.

## Todo

- [ ] Suite, type check and build green
- [ ] Local dev check, Free and Pro, both sizes; dev server stopped
- [ ] Business model and README updated
- [ ] Work committed and pushed to the branch
- [ ] Release after the owner's go-ahead and a D1 bookmark

## Verification

- The three commands pass.
- Each checked board has a matching screenshot in the scratch folder, listed in the report to the owner.
- After release: CI's checks of `/`, `/login` and `/pricing` pass, and an edit on a day with takes on the owner's account leaves those takes' `script` filled with the old text.

## Risks

- The migration fails in CI. Signal: the deploy run stops at the migration step, before anything goes live. Response: fix the SQL; the bookmark restores the database if a partial change landed.
- The live AI is only tried after release. Signal: the owner's first tries or `claude_usage` show retries, refusals, stops at `max_tokens` or drift. Response: adjust the prompts, effort or `max_tokens` and redeploy; no data depends on them.
