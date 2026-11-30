---
phase: 1
title: Foundation - kit styles, font, shell, English only
status: pending
---

# Phase 1: Foundation

## Goal

The app loads the design's CSS and font exactly as the canvas does, has the shared building blocks every screen needs, no dark theme and no UI locale. Old screens may look unstyled after this phase; phase 4 rewrites them.

## Files owned

`app/globals.css`, `app/styles/**`, `app/layout.tsx`, `app/not-found.tsx`, `app/components/app-providers.tsx`, `app/components/site-nav.tsx`, `app/components/icons.tsx`, `app/components/confirm-dialog.tsx`, new `app/components/ui/**`, `app/react-css.d.ts` (or similar type file), `package.json`, `package-lock.json`, `postcss.config.mjs`. Do not touch `lib/**`, `app/api/**`, `migrations/**` (phase 2 owns them) or screen components other than keeping them compiling.

## Steps

1. Styles. Copy `$S/canvas/project/kit.css` to `app/styles/kit.css` and `$S/canvas/project/web.css` to `app/styles/web.css` byte for byte. Copy every `$S/port/gen/*.css` (the rules of each artboard) into `app/styles/screens/` with the same names. `app/globals.css` imports `kit.css`, `web.css`, `app.css` and every file in `screens/`, in that order. Remove the Tailwind import, `@tailwindcss/postcss`, `tailwindcss` and `postcss.config.mjs` (no component uses a utility class), and delete `base.css`, `practice.css`, `marketing.css`, `account.css`.
2. `app/styles/app.css`: the only adaptations for a real window, each commented. `html, body { margin: 0; background: #F5F5F7 }`; `.s30.phone { width: 100%; min-height: 100dvh }` (the kit draws a 390 by 844 frame); below 900px `.only-desk { display: none }`, from 900px `.only-phone { display: none }`; from 900px a phone-only screen sits in a centred 390px column (`.phone-column`). No colour, spacing or type values beyond these.
3. Font. In `app/layout.tsx` head, the same Google Fonts link the artboards use: `https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&display=swap` (plus preconnect to fonts.googleapis.com and fonts.gstatic.com). No other font.
4. Layout. `<html lang="en">`; metadata title "30speaks.app" with the description "Get confident on camera. A script a day, a voice-following teleprompter and AI feedback."; `themeColor` "#F5F5F7" only; no dark-mode colour; no `prefers-color-scheme` anywhere. The layout no longer renders `SiteNav`: each screen renders its own app bar, tab bar or top navigation as its artboard shows.
5. English only on the client. `app-providers.tsx` keeps `useSession`; `useLocale` and `useT` stay only as a compatibility shim that returns English (`t(vi, en) => en`) so untouched screens compile, marked for deletion in phase 4. Remove the EN/VI switch. Do not import `lib/locale.ts` anywhere in your files (phase 2 deletes it).
6. Shared blocks in `app/components/ui/`, each emitting exactly the artboards' markup and classes: `AppBar` (brand with the red tally and "30speaks.app", optional right side), `TabBar` (Today, Journeys, Me; the active tab; `aria-current`), `TopNav` (the `.a-top` bar of the large-screen pages with Today, Journeys, Me and the Pro chip), `SessionBar` (back link and right label), `Rundown` (step list), `Seg` (the sliding switch with `seg-thumb`, `is-2-3`/`is-3`, `at-N`), `Swap` (the two-face text swap), `Switch`, `Fold` (`details.fold`), `Chip`, `Meter`, `Dialog` (the `.confirm` overlay and `.confirm-tile`, bottom on a phone and `is-center` on a large screen, focus trapped, Escape closes), and the icon set used on the artboards (copy the SVG paths from the artboards; `icons.tsx` may be replaced). Copy markup from `$S/port/gen/*.tsx` and `$S/canvas/project/System.dc.html`.
7. Types. Allow CSS custom properties in `style` (a `react` module augmentation for `--${string}` keys).
8. `app/not-found.tsx`: keep a minimal page in the new kit until the owner approves its design (phase 3); no new copy beyond the current English text.

## Validation

- `npx tsc --noEmit` passes (generate types with `npx cf workers types` first) and `npm run build` passes.
- Start the app on your port and load `/` and `/login`: the only font in use is "Be Vietnam Pro" and no request fails.
- `grep -R "prefers-color-scheme\|tailwind" app/` finds nothing.

## Report

List every shared block with its props, the exact files created, and anything in the kit that could not be used as is.
