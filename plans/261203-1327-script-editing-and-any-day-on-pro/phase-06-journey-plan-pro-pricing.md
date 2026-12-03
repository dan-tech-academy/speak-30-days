---
phase: 6
title: "Journey plan, Today on Pro, Pro page and pricing"
status: completed
priority: P2
effort: "4h"
dependencies: [3]
---

# Phase 6: Journey plan, Today on Pro, Pro page and pricing

<!-- Updated: Red Team Review - the pricing comparison table and the landing page's Pro list added; journey components' call sites listed; journey board styles in their own generated files; depends on phase 3 only -->
<!-- Updated: Validation Session 1 - Today on Pro links the next day instead of counting down to it; the landing Pro card gains both items -->

## Goal

Every day of a journey's plan opens its Prep, drawn locked on Free and open on Pro; Today on Pro offers the next day at once instead of counting down to it; and every list of Pro benefits in the app (the Pro page, both lists on pricing, and the landing page) names the two new ones.

## Context

- Boards: JourneyFree, JourneyPro, DeskJourneyFree, DeskJourneyPro (the plan's week strip and current week), read by file name from the live canvas; Pro, DeskPro, Pricing, PricingVietnam, and Landing and LandingMobile, as phase 1 updates them. When phase 1 has not run yet, the rows follow the owner's decision as worded in phase 1.
- Today a locked day is a plain `<span class="cell is-locked">` (`app/components/journeys-plan.tsx:33`), and the current week's rows link only recorded days and today's day; "Opens at midnight" shows on the next day (`journeys-plan.tsx:89`, caption at `:96`, `app/components/journeys-desk.tsx:54`).
- On the boards: Free keeps the locked look (muted names, lock icon, "Opens at midnight" on the next day) but every locked cell and row links to that day's Prep, labelled "Day N, not open yet"; Pro drops the lock, the muted names and the caption, links every day, and shows a chevron.
- Where `isPro` must reach: `DayCell` (`journeys-plan.tsx:14`, called at `:47`), `WeekStrip` (`:40`, called at `journeys-plan.tsx:127`, `:171` and `journeys-desk.tsx:162`), `DayRow` (`journeys-plan.tsx:58`, called at `:174`), `DeskDayRow` (`journeys-desk.tsx:16`, called at `:170`). The pages need no change: `JourneyView.is_pro` (`lib/journeys.ts:275`) already reaches the components.
- Lists of Pro benefits: `COMPARISON` in `app/components/pro-screen.tsx:19` (the Pro page); `PRO_FEATURES` in `app/components/pricing-plans.tsx:24` (the pricing cards); `COMPARISON` in `app/components/pricing.tsx:9` ("AI coach feedback" row, rendered at `:45-50`); `PRO_FEATURES` in `app/components/landing.tsx:55` (no "Everything in Free" item, rendered at `:264`).
- Board styles live one file per board under `app/styles/screens/`, generated from the canvas and never edited by hand (phase 5, step 15).
- Today: a journey recorded today shows "Day 9 done" and the countdown "Day 10 opens in 5 h 12 min" (`OpensIn`, `app/components/today-actions.tsx:108`) in `LaterTile` (`app/components/today.tsx:75`, called at `:169` and `:255`) and `DeskLaterTile` (`:122`, called at `:214` and `:282`); the same tiles count down before a start date. `TodayView.is_pro` and each journey's `next_day_number` already reach the page (`lib/journeys.ts:186-209`). Copy helpers (`recordLabel`, `doneLine`, `opensLine`) live in `app/components/today-view.ts` with tests in `today-view.test.ts`. No board draws Today on Pro; the owner chose its link at validation.

## Files to Create / Modify

- Modify: `app/components/journeys-plan.tsx`, `app/components/journeys-desk.tsx` (the components and call sites above)
- Create: one generated style file per journey board that adds rules for linked locked cells, imported in order in `app/globals.css`; `journey.css` and `desk-journey.css` stay as generated
- Modify: `app/components/today.tsx`, `app/components/today-view.ts`, `app/components/today-view.test.ts` (Today on Pro)
- Modify: `app/components/pro-screen.tsx`, `app/components/pricing-plans.tsx`, `app/components/pricing.tsx`, `app/components/landing.tsx`

## Tasks & Steps

1. Week strip cells: a locked or midnight day becomes a `Link` to its Prep; on Free it keeps `cell is-locked` and the aria label "Day N, not open yet"; on Pro it is a plain `cell` with "Day N". Recorded days and today's day are unchanged.
2. Current week rows (phone and desk): locked and midnight rows become links to Prep. Free keeps the muted name, the lock icon and "Opens at midnight" on the next day; Pro shows the name unmuted, no caption and the chevron, as JourneyPro draws.
3. Pro page: the two rows exactly as on the boards, with the phone line breaks the board uses.
4. Pricing cards: the two items in `PRO_FEATURES`, in the order of the boards.
5. Pricing comparison (`pricing.tsx`): "Record any day" (Free "Day by day", Pro "Yes") after "A script every day for 30, 60 or 90 days", and "AI help with your script" (Free "No", Pro "Yes") after "Timeline marked with fillers and pauses", as on the Pricing boards.
6. Landing page Pro card (`PRO_FEATURES` in `landing.tsx`): "Record any day" first, and "AI help with your script" after "AI coach on every take", as on the Landing boards.
7. Today on Pro: `LaterTile` and `DeskLaterTile` take `isPro` from their four call sites. On Pro, the countdown's place holds a link "Record Day {next} now" (a new `recordNowLabel` in `today-view.ts`, tested with the other copy) followed by `ChevronRightIcon` (`app/components/ui/icons.tsx:84`), to that day's Prep (`prepHref`), in the countdown's text style with the tile's link look ("Watch today's take"). "Day 9 done" and "Watch today's take" stay as they are; Free keeps the countdown.
8. Journey board styles: synced into their own files, as in phase 5.
9. The onboarding plan preview (`app/components/onboarding-ready.tsx:68`) stays a non-interactive picture.

## Todo

- [x] Week strip cells link on Free (locked look) and Pro (open look)
- [x] Current week rows link, phone and desk
- [x] Pro comparison rows
- [x] Pricing card items and pricing comparison rows
- [x] Landing Pro card with both items
- [x] Today on Pro links the next day; Free keeps the countdown
- [x] Journey board styles in their own files
- [x] Onboarding preview unchanged

## Outcome

- Every day of the plan opens its Prep. On Free the cells and rows of days not open yet keep the locked look and read "Day N, not open yet"; on Pro they look open, the rows with the chevron, as JourneyPro and DeskJourneyPro draw.
- Today on Pro shows "Record Day {n} now" with a chevron, to that day's Prep, in place of the countdown on the phone and large-screen tiles; Free keeps the countdown. The same holds on a tile counting down to a journey's start date, since Pro may record any day (`canRecordDay`).
- The two new benefits are on the Pro page, the pricing cards and comparison table, and the landing Pro card.
- No journey style files were added: the CSS generated from JourneyFree, JourneyPro, DeskJourneyFree and DeskJourneyPro equals `journey.css` and `desk-journey.css`, whose `.jr-day` rule already styles a link (`color: var(--ink); text-decoration: none`), and the kit gives a linked cell its hit area (`.s30 a.cell::after`).
- `npx tsc --noEmit` passes; `npx vitest run app/components`: 16 files, 168 tests pass.

## Verification

- `npx tsc --noEmit` and `npx vitest run app/components` pass.
- `grep -rn "Record any day\|AI help with your script" app/components` finds `pro-screen.tsx`, `pricing-plans.tsx`, `pricing.tsx` and `landing.tsx`.
- In local dev (phase 7): tapping Day 12 on Free opens its Prep with the locked Record; on Pro it opens a Prep that records; after a recording, Today on Pro shows "Record Day 10 now" linking Day 10's Prep and Free shows the countdown; the four journey boards, Pro, pricing and landing match at 390 by 844 and 1440 by 900.

## Risks

- A screen reader hears 30 links in the strip where it heard text before. The labels say the state ("not open yet"), and the strip is already a list of links for recorded days.
