---
phase: 7
title: "Verification, docs and release"
status: pending
priority: P1
effort: "3h"
dependencies: [5, 6]
---

# Phase 7: Verification, docs and release

## Goal

The whole change is proven in tests and in the running app at both sizes, the docs say what changed, and production gets it only after a database bookmark and the owner's go-ahead.

## Context

- Commands: `npx vitest run`, `npx tsc --noEmit`, `npm run build`; local dev per the README ("Local development": apply migrations with `--local`, seed the design's sample accounts, `npm run dev`; `DEV_NOW` fixes the server clock).
- This container has no Anthropic key, so the AI routes answer `503 ai_unavailable` locally; that state is checked live.
- Every push to `main` deploys and applies pending D1 migrations by itself (README "Deploy"); D1 Time Travel restores the database.
- Docs that describe this: `docs/business-model.md` (packaging, upgrade prompts, costs) and `README.md` (Features, Deploy).

## Files to Create / Modify

- Modify: `docs/business-model.md`, `README.md`
- Modify: `plans/reports/brainstorm-261203-0812-script-editing-with-ai.md` (status line points at this plan)
- Scratch only (never committed): the browser check script and its screenshots

## Tasks & Steps

1. Run the full suite, the type check and the build; fix failures at their cause.
2. Local dev check. Before starting the dev server, look for one already serving this worktree's port and reuse or stop it; record the command, PID and port, and stop it at the end. With the sample accounts and `DEV_NOW` on a Day 9, check at 390 by 844 and 1440 by 900, against the boards:
   - Free: edit, save, a stale save (two tabs) with both choices, the Coach link to Pro, Rewrite on a day with takes, Day 10 and Day 12 Prep with the locked Record and its dialog, the journey plan's links.
   - Pro: the coach's unavailable state live; review, a proposal in Suggested and Current, Apply, Discard, the limit and failed states by answering the two AI routes from the check script (Playwright `route.fulfill`, shapes as phase 4 returns them); Day 12 recorded ahead and Today still on Day 9; the Pro page and pricing rows.
   - A take recorded after an edit: its feedback scores against its own script (the take's `script` column equals what the teleprompter showed).
3. Effort for review and edits, as decided at validation.
4. Docs:
   - `docs/business-model.md`: packaging rows "Edit a day's script (by hand, Rewrite)" Yes and Yes, "AI help with your script (review and edits)" No and Yes, "Record any day of a journey" Day by day and Yes; upgrade prompts gain the Coach on Prep and the locked-day dialog; costs gain one review or edit (estimate until `claude_usage` gives a figure) and the scripts Free accounts have written by opening days ahead.
   - `README.md`: Features (editing and the AI coach for scripts, any day on Pro), and in Deploy the new migration `0012_recording_script.sql` (adds `recordings.script` and fills it from each take's day).
   - The brainstorm report's status line points at this plan.
5. Commit each phase's work with a conventional message and push to `claude/friendly-einstein-y2swef`.
6. Release, only when the owner asks: record the production D1 Time Travel bookmark, then the push to `main` deploys and applies `0012`. After it, the owner tries the coach on their account; watch `claude_usage` lines for `review_script` and `revise_script`.

## Todo

- [ ] Suite, type check and build green
- [ ] Local dev check, Free and Pro, both sizes; dev server stopped
- [ ] Effort settled
- [ ] Business model and README updated
- [ ] Work committed and pushed to the branch
- [ ] Release after the owner's go-ahead and a D1 bookmark

## Verification

- The three commands pass.
- Each checked board has a matching screenshot in the scratch folder, listed in the report to the owner.
- After release: CI's checks of `/`, `/login` and `/pricing` pass, and `SELECT COUNT(*) FROM recordings WHERE script IS NULL` on production is 0 for takes whose day has a script.

## Risks

- The migration fails in CI. Signal: the deploy run stops at the migration step, before anything goes live. Response: fix the SQL; the bookmark restores the database if a partial change landed.
- The live AI is only tried after release. Signal: the owner's first tries or `claude_usage` show retries, refusals or drift. Response: adjust the prompts or effort and redeploy; no data depends on them.
