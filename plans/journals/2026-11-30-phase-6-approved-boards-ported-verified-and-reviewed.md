---
title: "Phase 6: approved boards ported, verified and reviewed"
date: 2026-11-30
summary: "Six groups ported the 63 approved boards; 548 flow checks and the Vietnam run pass; the review's important finding is fixed; 13 questions wait for the owner."
---

# Phase 6: approved boards ported, verified and reviewed

## What happened

- Six groups ported the 63 boards the owner approved on 2026-11-30 (canvas version 37), each in its own worktree, and merged them into `claude/friendly-einstein-y2swef`.
- **Screens:** 141 comparisons against the canvas.
  - 113 differ by less than 0.1%.
  - The rest have known causes: live media (20), seed sample text, overlay anchoring, the focus ring of a focused field, the Free account's own data, and the 404 entries.
  - As a visitor from Vietnam, every board matches at 0.00% once the real QR code and transfer note are masked.
- **Flows:**
  - In the first walk, three checks failed and two scripts stopped. All five came from scripts written before the merge: a `select` the reminder dialog replaced with hour buttons, `/billing` (now `/pro`), a removed worktree path, and two database steps the runner skipped.
  - After fixing the scripts and the code, 548 checks pass, and the Vietnam walk passes 15/15 and 24/24.
- **Checks:** 54 test files with 431 tests, the type check and the build pass.
- **Review** (`plans/reports/code-reviewer-261130-1140-phase-06-review.md`): one important and seven minor findings.

## Root causes worth remembering

- **Profile edits lost.** `PATCH /api/persona` changed `profile_json` but not `raw_text`, which setup's About step reads back. A later first-journey setup rebuilt the profile from the old answers.
  - The answers are now rewritten in the text, with a compare-and-swap on the text.
  - `current_work` follows Work.
- **Upload retry.** A retried upload writes the same R2 key as the first attempt. A late attempt deleted a saved take's file; it now deletes only while no attempt has made the take ready.
- **Stale Pro chip.** vinext keeps the root layout across client-side navigations, so the session's `isPro` stays stale until a full load. Payment confirmations now load Me in full.
- **Migration CLI waits.** `cf d1 migrations apply` waits for a confirmation when stdin is an open pipe. Run it with stdin closed.
- **Commit hook.** The flow runner's temporary SQL files in `scripts/` tripped the uncommitted-changes hook; they now live in the scratch folder.
- **Test alias.** Vitest did not resolve the `@/` alias. It is now in `vitest.config.ts`, so route handlers have tests.

## Decision

- Unread bodies of one-off browser requests stay as they are; the earlier fix was for polling loops.
- Reusing the request key after Back during journey writing (review finding 2) is a trade-off for the owner.

## Next steps

- The owner decides the 13 questions in `plans/261130-0605-port-redesign-to-web/plan.md` ("Waiting for the owner"). These include the Pro self-rating boards (canvas version 38).

> Historical work record — not durable authority. Prefer docs/specs/ADRs for current decisions.
