---
phase: 6
title: "Language foundation and the setting on Me"
status: pending
priority: P1
effort: "6h"
dependencies: [5]
---

# Phase 6: Language foundation and the setting on Me

## Goal

Every request knows its language, English or Vietnamese. Server and client code read text from one typed dictionary per language. Dates, times, numbers and money are formatted in that language. Me has the Language setting, and existing accounts are set to English.

## Context

- Branch `feat/vietnamese-ui` from `main` after PR 1 is merged.
- `users.ui_locale` exists with default `'vi'` (`migrations/0001_init.sql`) and nothing reads it. `recording_feedback.ui_locale` is written as `'en'`.
- The locale module removed in `192fda0` (`git show 192fda0^:lib/locale.ts`) chose a language from a cookie, the account and `Accept-Language`, with Vietnamese as the fallback. Here the fallback is English.
- Text today is built in components and in the view builders (`app/components/*-view.ts`, `lib/feedback-view.ts`, `lib/progress-summary.ts`, `lib/session-format.ts`, `lib/format.ts`, `lib/billing/plans.ts`, `lib/onboarding-flow.ts`, `lib/journey-rules.ts`), most of it on the server, in the account's time zone.
- Boards: the approved `MeProfile` and `DeskMeProfile` (the Language section), `MeProfileVi` (24-hour times, dates as 29/12/2026).

## Files to Create / Modify

- Create: `lib/i18n/locale.ts`: `Locale = "en" | "vi"`, `LOCALES`, `isLocale`, `LOCALE_COOKIE = "s30_locale"`, and `resolveLocale({ userLocale, cookie, acceptLanguage })`. The account's setting wins, then the cookie, then the browser's most preferred language (Vietnamese gets `vi`, anything else `en`), then `en`.
- Create: `lib/i18n/en.ts` (the source dictionary, nested by screen), `lib/i18n/vi.ts` (typed as `Messages = typeof en`, filled in phase 7), `lib/i18n/index.ts` (`messages(locale)` and a small `format(text, values)` for `{name}` slots and plural forms).
- Modify: `lib/server.ts` (`requestLocale()` for pages and routes: the signed-in account, else the cookie and `Accept-Language`).
- Modify: `app/layout.tsx` (`<html lang>`, `openGraph.locale`, the locale and its dictionary passed to `AppProviders`).
- Modify: `app/components/app-providers.tsx` (a locale context and `useMessages()` for client components).
- Modify: `lib/format.ts` (every formatter takes the locale: `vi` uses 24-hour times and day/month/year dates), `lib/billing/plans.ts` (prices formatted by locale), and their callers.
- Create: `migrations/0016_accounts_english.sql`: `UPDATE users SET ui_locale = 'en';` (every existing account sees English, as before).
- Modify: `app/api/auth/verify/route.ts` (a new account's `ui_locale` is the language the visitor was using).
- Modify: `app/api/preferences/route.ts` (accepts `ui_locale`, `en` or `vi`; sets the cookie too, so the choice outlives sign-out on that browser).
- Modify: `app/components/me-screen.tsx` and `me-view.ts` (the Language section: the segmented control saves, then the page refreshes in the new language).
- Tests: `lib/i18n/locale.test.ts`, `app/api/preferences/route.test.ts`, `lib/format.test.ts`, `app/api/auth` tests for the new account's language.

## Tasks & Steps

1. Restore and adapt the locale resolution, with tests for each source and the fallback.
2. Dictionary structure and the server and client access. One proof screen (Me) is moved entirely onto it, to settle the pattern before phase 7 copies it.
3. Formatters by locale, every caller passing it.
4. Migration `0016`, applied locally; sign-up writes the language.
5. The setting on Me and the preferences route.

## Todo

- [ ] Locale resolution and tests
- [ ] Dictionaries and access on server and client
- [ ] Formatters by locale
- [ ] `0016` and sign-up language
- [ ] Language setting on Me

## Verification

- `npx vitest run`, `npx tsc --noEmit`, `npm run build`.
- With `dev-session-dan`: switch to Tiếng Việt on Me; Me reloads in Vietnamese (strings as far as phase 7 has them), `<html lang="vi">`; switch back.
- Signed out, with `Accept-Language: vi-VN,vi;q=0.9,en;q=0.8`, the landing page answers `<html lang="vi">`; with `en-US` it answers `en`.

## Risks

- Forgetting `0016` would switch every account to Vietnamese. Response: the migration is in this branch and the release phase checks it ran before the first deploy that reads `ui_locale`.
- Cached pages in the wrong language. Response: pages are already `force-dynamic` per account; marketing pages vary by the cookie and `Accept-Language`, so set `Vary` accordingly or keep them dynamic.
