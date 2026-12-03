---
phase: 6
title: "Journey plan, Pro page and pricing"
status: pending
priority: P2
effort: "3h"
dependencies: [1, 3]
---

# Phase 6: Journey plan, Pro page and pricing

## Goal

Every day of a journey's plan opens its Prep, drawn locked on Free and open on Pro, and the Pro page and pricing list the two new Pro benefits.

## Context

- Boards: JourneyFree, JourneyPro, DeskJourneyFree, DeskJourneyPro (the plan's week strip and current week); Pro, DeskPro, Pricing, PricingVietnam as updated in phase 1.
- Today a locked day is a plain `<span class="cell is-locked">` (`app/components/journeys-plan.tsx:33`), and the current week's rows link only recorded days and today's day; "Opens at midnight" shows on the next day (`journeys-plan.tsx:89`, `app/components/journeys-desk.tsx:54`).
- On the boards: Free keeps the locked look (muted names, lock icon, "Opens at midnight" on the next day) but every locked cell and row links to that day's Prep, labelled "Day N, not open yet"; Pro drops the lock, the muted names and the caption, links every day, and shows a chevron.
- The comparison table is `COMPARISON` in `app/components/pro-screen.tsx:19`; the pricing lists are `FREE_FEATURES` and `PRO_FEATURES` in `app/components/pricing-plans.tsx:14`.

## Files to Create / Modify

- Modify: `app/components/journeys-plan.tsx`, `app/components/journeys-desk.tsx` (and their callers, to pass `isPro` from `JourneyView.is_pro`)
- Modify: the journey screen styles only where the boards add rules for linked locked cells
- Modify: `app/components/pro-screen.tsx`, `app/components/pricing-plans.tsx`

## Tasks & Steps

1. Week strip cells: a locked or midnight day becomes a `Link` to its Prep; on Free it keeps `cell is-locked` and the aria label "Day N, not open yet"; on Pro it is a plain `cell` with "Day N". Recorded days and today's day are unchanged.
2. Current week rows (phone and desk): locked and midnight rows become links to Prep. Free keeps the muted name, the lock icon and "Opens at midnight" on the next day; Pro shows the name unmuted, no caption and the chevron, as JourneyPro draws.
3. Pro page: the two rows exactly as on the phase 1 boards, with the phone line breaks the board uses.
4. Pricing: the two items in `PRO_FEATURES`, in the order of the phase 1 boards.
5. Check the onboarding plan preview (`app/components/onboarding-ready.tsx:68`): it stays a non-interactive picture.

## Todo

- [ ] Week strip cells link on Free (locked look) and Pro (open look)
- [ ] Current week rows link, phone and desk
- [ ] Pro comparison rows
- [ ] Pricing items
- [ ] Onboarding preview unchanged

## Verification

- `npx tsc --noEmit` and `npx vitest run app/components` pass.
- In local dev (phase 7): tapping Day 12 on Free opens its Prep with the locked Record; on Pro it opens a Prep that records; the four boards match at 390 by 844 and 1440 by 900.

## Risks

- A screen reader hears 30 links in the strip where it heard text before. The labels say the state ("not open yet"), and the strip is already a list of links for recorded days.
