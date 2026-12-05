---
phase: 7
title: "Vietnamese for every screen"
status: pending
priority: P1
effort: "14h"
dependencies: [6]
---

# Phase 7: Vietnamese for every screen

## Goal

Every screen reads from the dictionaries, and the Vietnamese dictionary is complete: marketing, sign-in, setup, Today, journeys, the session (prep, studio, review, feedback), progress, Me, Pro, billing, VietQR, unsubscribe and not found.

## Context

- About 540 lines of text in the 65 components of `app/components`, plus the view builders listed in phase 6 and page titles (`metadata` in `app/**/page.tsx`).
- Phase 6 settled the pattern on Me; this phase applies it everywhere.
- The copy and layout rules apply to Vietnamese: no eyebrows, no over-explaining, no dot separators, the same exact strings where the rules fix them (their Vietnamese is decided with the owner).
- `MeProfileVi` and `MeProfileEditVi` are the approved Vietnamese boards; for every other screen the Vietnamese is reviewed in the running app and in a copy table.

## Groups

The groups own disjoint files and can run in parallel:

| Group | Files |
|---|---|
| A, marketing and sign-in | `landing*.tsx`, `pricing*.tsx`, `login-form.tsx`, `app/not-found.tsx`, their pages' titles |
| B, setup | `onboarding-*.tsx`, `onboarding-*.ts`, `lib/onboarding-flow.ts` questions, goal, audience and style labels in `lib/journey-rules.ts` and `lib/profile-rules.ts` |
| C, Today and journeys | `today*.tsx`, `today-view.ts`, `journeys-*.tsx`, `journeys-*.ts`, `journey-*.tsx`, `journey-dialogs-view.ts`, `lib/progress-summary.ts` |
| D, the session | `session-*.tsx`, `session-*.ts`, `recorder.tsx`, `take-preview*.tsx`, `voice-waveform.tsx`, `lib/feedback-view.ts`, `lib/session-format.ts`, `media-device-error.ts` |
| E, account and payment | `me-*.tsx`, `reminder-time*.tsx`, `pro-*.tsx`, `pro-*.ts`, `vietqr-*.tsx`, `unsubscribe-screen.tsx`, `lib/billing/plans.ts` text |
| F, shared | `ui/*.tsx`, `confirm-dialog.tsx`, `celebrate.tsx`, `page-transition.tsx`, the tab bar and top navigation |

Each group adds its own top-level section to `lib/i18n/en.ts` and `lib/i18n/vi.ts`; the sections are merged once at the end, so no two groups edit the same lines.

Group B translates the questions as the screens show them, not the text sent to the AI: `composeProfileText` keeps its English questions and English labels, because the AI reads that text (phase 2).

## Files to Create / Modify

- Modify: every file in the groups above.
- Modify: `lib/i18n/en.ts`, `lib/i18n/vi.ts`.
- Create: `scripts/copy-table.ts` (prints the English and Vietnamese of every key, for the owner's review) and its output in this plan's `reports/` folder.
- Tests: the existing view tests run in both languages where they assert text; a test that `vi` has every key of `en` and no empty string.

## Tasks & Steps

1. Per group: move every visible string, `aria-label`, `alt` and title into the dictionary; pass the locale to the view builders; write the Vietnamese.
2. Merge the sections; type check proves `vi` complete.
3. Generate the copy table; send it to the owner with the screens that changed most in length.
4. Walk every screen in Vietnamese at 390 by 844 and 1440 by 900 with the seeded accounts; fix wrapping.

## Todo

- [ ] Group A
- [ ] Group B
- [ ] Group C
- [ ] Group D
- [ ] Group E
- [ ] Group F
- [ ] Dictionaries merged, `vi` complete by type
- [ ] Copy table to the owner
- [ ] Walk-through in Vietnamese at both sizes

## Verification

- `npx vitest run`, `npx tsc --noEmit`, `npm run build`.
- grep finds no English sentence left in JSX text of `app/components` outside the dictionaries (a short script lists capitalised text nodes).
- The English walk-through matches the boards as before: switching the source of the words changes nothing an English account sees.

## Risks

- A string built by concatenation reads wrong in Vietnamese. Response: whole sentences with slots, never fragments joined in code.
- Vietnamese plural and number forms. Response: `format` handles counts; numbers and dates go through `lib/format.ts`.
