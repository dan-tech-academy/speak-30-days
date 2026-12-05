---
phase: 10
title: "Delete the account"
status: pending
priority: P1
effort: "6h"
dependencies: [1, 3]
---

# Phase 10: Delete the account

## Goal

Me's Danger zone deletes the account for good: everything the person made, their sign-in, and a Pro subscription at Polar. They then land signed out on the home page.

## Context

- Owner decision 7: the account is deleted at once and for good, after one confirmation, as for deleting a journey. A Pro subscription at Polar is revoked, and the time left is not refunded.
- Boards: `MeProfile`, `MeProfileVi` and `DeskMeProfile` draw the Danger zone at the end of Me, with a Delete account button tinted with `--rec` and written in `--rec-text`. `MeDeleteAccount`, `MeDeleteAccountVi` and `DeskMeDeleteAccount` draw the alertdialog, its notes for Pro and Free, and the failed line (prop `reason`).
- Data: in the migrations, each table holding a `user_id` references `users(id) ON DELETE CASCADE`, among them sessions, personas, plans and their days, recordings and their versions, feedback, the usage tables and `billing_orders`. `otp_codes` and `otp_sends` are keyed by email. D1 enforces foreign keys.
- Files in R2: `users/<id>/recordings/...` and `work/<version id>/...`. `lib/recording-delete.ts` already deletes them for one take and for one journey.
- Pro: `users.polar_subscription_id`, called through `lib/polar/client.ts`. SePay Pro is a date (`users.sepay_pro_until`), and its orders are in `billing_orders`. A later Polar webhook for a deleted account already logs "refers to an unknown user" and changes nothing.
- Signing out today: `MeSignOut` in `app/components/me-actions.tsx` posts to `/api/auth/logout`, clears kept drafts (`clearAllKept`) and goes to `/`.

## Files to Create / Modify

- Create: `lib/account-delete.ts` and its test. It revokes the Polar subscription, deletes the person's files in R2, then deletes their rows.
- Create: `app/api/account/route.ts` (DELETE, for the signed-in person only, with no id in the request) and its test.
- Modify: `lib/polar/client.ts` (revoke a subscription now), with a test.
- Modify: `app/components/me-screen.tsx` (the Danger zone section) and `app/components/me-actions.tsx` (`MeDeleteAccount`: the button, the alertdialog and the failed line; after a deletion it clears kept drafts and goes to `/`).
- Modify: the Me screens' CSS, copied from the boards (`me-del` and the dialog).
- If the language pull request is merged first: the new strings in both dictionaries.

## Order of deletion

1. Polar: if the account has a subscription, revoke it now. If Polar refuses, stop. Nothing is deleted, and the dialog shows the failed line.
2. R2: delete every file under the person's prefixes, the versions' work files included. Deleting a file twice is harmless, so a retry after a failure finishes the job.
3. D1, in one batch: the `users` row, which the cascade follows to the rest, and the person's `otp_codes` and `otp_sends` rows by email.
4. The response clears the session cookie. The page clears kept drafts and goes to `/`.

The rows go last, so a failure before them leaves a signed-in account that can try again.

## Tasks & Steps

1. List every table that holds a person's data, and confirm that the cascade reaches it or that it is deleted by email.
2. Revoking at Polar, checked against Polar's current API documentation, with a test that fakes the request.
3. `deleteAccount` and the route, with tests: without a session the route answers 401; a Polar refusal deletes nothing; files go before rows; a second call after a partial failure finishes.
4. The Danger zone and the dialog from the boards, on the phone and the large screen.
5. Run the app locally with a seeded account (memory: local Studio testing). Record a take, delete the account, check that its rows and files are gone, and check that signing in with the same email starts a new account.

## Todo

- [ ] Tables checked against the cascade
- [ ] Revoking at Polar
- [ ] `deleteAccount`, the route and their tests
- [ ] Danger zone and dialog, phone and large screen
- [ ] Local run: rows and files gone, the same email signs up fresh

## Verification

- `npx vitest run`, `npx tsc --noEmit` and `npm run build` pass.
- After the local run, a `SELECT` on each table for the deleted id returns nothing, and listing R2 under its prefixes returns nothing.

## Risks

- Deleting the wrong account. Response: the route takes the id from the session only, and a test pins it.
- A Polar subscription that keeps charging a deleted person. Response: Polar is revoked first, and a refusal stops the deletion.
- The payment history goes with the account, since `billing_orders` cascades; the owner accepted this (owner decision 7). Polar and the bank keep their own record of each payment.
- No recovery for the person. A D1 Time Travel restore brings rows back, but not the files in R2.

Ships in PR 3, on branch `feat/delete-account` from `main` once PR 1 is merged, with a review of its own, since it deletes data.
