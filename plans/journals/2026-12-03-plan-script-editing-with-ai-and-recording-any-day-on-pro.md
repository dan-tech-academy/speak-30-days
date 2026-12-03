---
title: Plan script editing with AI and recording any day on Pro
date: 2026-12-03
summary: "Hard-mode plan for script editing, per-take scripts and any-day recording on Pro, hardened by a red-team review and settled by owner validation."
---

# Plan script editing with AI and recording any day on Pro

## What happened

- Drafted a seven-phase plan in `plans/261203-1327-script-editing-and-any-day-on-pro/` from the accepted brainstorm and the 36 boards approved on the canvas (version 47). No code changed.
- Red team: four reviewers (failure modes, scope, assumptions, security) checked the plan against the code. 31 findings merged into 15 (7 High, 8 Medium); the owner accepted all 15.
- The biggest change: a take's script is no longer stored when the take is created. `recordings.script` NULL now means "recorded with the day's current script", and `keepTakeScripts` copies the old text into the day's takes in the same D1 batch as any write that replaces the script. This removed the backfill and the takes left empty during a deploy, and closed a way to refuse takes; together with a cap of 200 takes per account in 24 hours, it also bounds what one account can add to D1 and makes the rollback code-only.
- "The open day" was split between Today, Takes, reminders and the plan once Pro records ahead. There is now one rule: only the first unrecorded day opens, and only on a date after the journey's latest new day. Journeys recorded in order behave exactly as before.
- Other changes:
  - Rewrite compares and sets against `base`, with `409 script_changed` returning the newer script.
  - The upload checks `mayRecordDay` again.
  - AI outputs are bounded, with `max_tokens` set per spec. Length limits live only in zod and the field descriptions, because structured outputs rejects `minLength` and similar keywords.
  - Every Claude call and log line carries the account id.
  - Unsaved drafts are kept and errors are mapped by code.
  - Styles stay one generated file per board.
- Validation: six questions, and the owner chose every recommended answer:
  - Today on Pro links "Record Day N now".
  - Words for the locked-day dialog and for five Prep states no board draws.
  - Effort `high` for review and edits.
  - The landing Pro card gains both new items.
  - Complete and Progress keep day-number order.

## Decision

- Copy-on-change rather than copy-on-create for take scripts: no client-sent script, no migration backfill, safe rollback.
- The rhythm functions stay plan-blind; Pro is decided separately by `canRecordDay`, on the server at take creation and again at upload.
- Review and edits run at effort `high` with no per-spec effort field; `claude_usage` per `user_id` decides later whether to lower it.
- One string was derived, not asked: a review or edit refused because the script changed shows "This script changed on another device. Here's the newer one." (from the approved Rewrite line).

## Next steps

- Implement with `/ak-cook plans/261203-1327-script-editing-and-any-day-on-pro/plan.md` when the owner says go; the canvas phase and the per-take script phase have no dependencies.
- Confirmed only at implementation: the SDK type of `metadata` (type check) and the live canvas state (read before any board edit).
- This container has no Anthropic key, so the AI routes are only tried live after release; watch `claude_usage` for output near the limits, refusals and cost per call.

> Historical work record — not durable authority. Prefer docs/specs/ADRs for current decisions.
