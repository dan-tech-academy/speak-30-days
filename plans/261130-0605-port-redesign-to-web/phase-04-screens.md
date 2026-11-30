---
phase: 4
title: Port the designed screens
status: pending
---

# Phase 4: Port the designed screens

## Goal

Every artboard that exists today becomes a working screen at its route (see the route table in `plan.md`), with the artboard's exact markup fed by the loaders and routes of phase 2, and the shared blocks of phase 1.

## Method (every group)

1. Start from `$S/port/gen/<Artboard>.tsx` (the artboard's markup as JSX; its rules are already in `app/styles/screens/`). Keep every element, class, inline style and text node; replace sample values with data, `*.dc.html` links with routes, the artboard's `DCLogic` state with React state, and repeated blocks with maps over data. Use the shared blocks from `app/components/ui/` where the markup is the same.
2. Pages are server components that load data and render a client component only where the screen is interactive.
3. A screen with a large-screen artboard renders both markups with `only-phone` and `only-desk` (the recorder excepted: one instance, layout chosen in the client).
4. Remove the old component when its replacement is done, with its `useT` calls and Vietnamese strings.
5. Compare with the artboard: write entries for your screens (name, artboard, props, url, width, height, auth, session, steps) in a file of your own, `$S/port/screens-<group>.json` (the orchestrator merges them), run `APP=http://127.0.0.1:<your port> SCREENS=$S/port/screens-<group>.json SHOTS=$S/port/shots-<group> node $S/port/compare.cjs` and the same `SCREENS` and `SHOTS` with `python3 -I $S/port/compare_report.py`, and fix every difference that is not live media. Report the remaining percentages.

## Groups and ownership

The Today and journeys group of the first draft is split in two (D and F), because it held 20 artboards; the two share no file. Done renders on `/today`, so it belongs to D.

| Group | Port | Artboards | Owns |
|---|---|---|---|
| A. Marketing and mail | 5176 | Landing, LandingMobile, Pricing, PricingVietnam, Emails | `app/page.tsx`, `app/pricing/**`, `app/components/landing.tsx`, `app/components/pricing.tsx`, `lib/reminder-email.ts` (HTML only), `app/api/auth/request/route.ts` (mail HTML and text only) |
| B. Sign-in and onboarding | 5177 | Login, OnbGoal, OnbAbout, OnbSetup, OnbCheck, OnbReady, and the second-journey flow | `app/login/**`, `app/onboarding/**`, `app/journeys/new/**`, `app/components/login-form.tsx`, `app/components/onboarding*.tsx` |
| C. Practice session | 5178 | Prep, Studio, Review, Feedback, FreeResult, DeskStudio, DeskFeedback | `app/journeys/[id]/day/[n]/prep/**`, `.../record/**`, `.../take/**`, `app/record/**`, `app/day/**`, `app/components/recorder.tsx`, `use-voice-follow.ts`, `voice-waveform.tsx`, `day-view.tsx`, `feedback-panel.tsx`, `recording-player.tsx` |
| D. Today | 5179 | Main, MainEmpty, MainMenu, MainDelete, DeskToday, DeskTodayEmpty, DeskTodayMenu, DeskTodayDelete, Done | `app/today/**`, `app/dashboard/**`, `app/components/dashboard.tsx` |
| E. Me and upgrade | 5180 | Me, Pro, ProVietnam, VietQR | `app/me/**`, `app/account/**`, `app/pro/**`, `app/billing/**`, `app/components/account.tsx`, `billing.tsx`, `persona-fields.tsx`, `app/unsubscribe/**` (English only, no new design) |
| F. Journeys | 5181 | Journeys, JourneysEmpty, Journey, Progress, Takes, TakesEmpty, DayDetail, DeskJourney, DeskJourneyEmpty, Complete, ShareCard | `app/journeys/page.tsx`, `app/journeys/[id]/page.tsx`, `.../progress/**`, `.../takes/**`, `.../complete/**`, `.../share-card/**`, `app/journeys/[id]/day/[n]/page.tsx`, `app/progress/**`, `app/library/**` (removed), `app/components/progress.tsx`, `library.tsx` |

Shared files (`app/styles/**`, `app/components/ui/**`, `lib/**`, `app/api/**`) belong to the orchestrator during this phase: ask for a change in your report instead of editing them, except your own file in `app/styles/screens/` when a rule of your artboard needs it.

## Rules

- No visible element, text or behaviour that is not on the artboard. If the real data or the platform needs something the artboard does not show (an error, a loading state, a missing value), keep the closest existing behaviour without new UI and list it in the report; the owner decides in phase 3 and 6.
- Keep working behaviour that the artboards imply: uploads, the claim lock and prefetch for scripts, voice following, feedback polling, the 10-second confirm and 5-minute cap of the recorder, Polar checkout and portal, VietQR polling.
- Large screens for phone-only screens stay in the centred phone column until phase 6.

## Validation

`npx tsc --noEmit`, `npx vitest run` and `npm run build` pass; each of your screens is compared with its artboard; the flows of your group work on the local stack with the seed.

## Report

Per screen: route, component, the comparison percentage, and every place the app cannot show what the artboard shows. Files outside your ownership that you had to touch.
