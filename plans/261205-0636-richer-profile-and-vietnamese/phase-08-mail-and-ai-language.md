---
phase: 8
title: "Mail and AI in the person's language"
status: pending
priority: P1
effort: "4h"
dependencies: [6]
---

# Phase 8: Mail and AI in the person's language

## Goal

The sign-in mail, the reminder mail and its unsubscribe page, the AI feedback on a take and the coach's review are written in the person's language. A new journey's script language starts on the app's language.

## Context

- Mail: `lib/sign-in-email.ts` (sent by `app/api/auth/request`), `lib/reminder-email.ts` and `lib/run-reminders.ts` (run by the reminder worker `reminders/src/index.ts`), the board `Emails`.
- AI: `lib/prompts.ts` says "Write every field in English" for feedback and "Write the summary and the suggestions in English" for the coach's review; `lib/claude.ts` builds their inputs; `app/api/recordings/[id]/feedback/route.ts` writes `recording_feedback.ui_locale = 'en'`; the review and edit route is `app/api/plan/days/[n]/script/route.ts`.
- Script language: `defaultChoices` in `lib/onboarding-flow.ts` starts on English.

## Files to Create / Modify

- Modify: `lib/sign-in-email.ts`, `app/api/auth/request/route.ts` (the account's language if the address has one, else the request's).
- Modify: `lib/reminder-email.ts`, `lib/run-reminders.ts` (each account's `ui_locale`), `app/unsubscribe` and `unsubscribe-screen.tsx` (the language of the account the link names).
- Modify: `lib/prompts.ts`, `lib/claude.ts` (an output language for feedback and review, from the account), the feedback route (writes the language it used), the script route.
- Modify: `lib/onboarding-flow.ts` `defaultChoices` (the script language starts on the app's language).
- Tests: `lib/sign-in-email.test.ts`, `lib/reminder-email.test.ts`, `lib/run-reminders.test.ts`, `lib/claude.test.ts`, the feedback route test.

## Tasks & Steps

1. Both mails in both languages: subject, body, plain text, unsubscribe line.
2. Feedback and review prompts take the output language; the scoring rules stay the same.
3. The feedback row records the language used; feedback already written stays as it is.
4. Default script language.
5. Run the mail code locally without sending (memory: mail testing in workerd) for one account in each language.

## Todo

- [ ] Sign-in mail
- [ ] Reminder mail and unsubscribe
- [ ] Feedback and review in the person's language
- [ ] Default script language
- [ ] Local mail run in both languages

## Verification

- `npx vitest run`, `npx tsc --noEmit`, `npm run build`, and the reminder worker's types.
- The fake Claude shows the feedback and review requests asking for Vietnamese for a Vietnamese account.

## Risks

- A reminder sent while the account's language changes. Harmless: the next one uses the new language.
- Mail clients and Vietnamese diacritics. Response: the mail is UTF-8 already; the test checks the encoded subject.
