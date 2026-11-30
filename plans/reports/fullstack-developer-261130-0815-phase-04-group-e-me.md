# Phase 4, group E report: Me and upgrade

Me, Pro, ProVietnam and VietQR are ported to `/me`, `/pro` and `/pro/vietqr`, with the artboards' markup fed by `loadMe` and `loadPro`.
- Me, Pro and ProVietnam match their artboards at 0.00%.
- VietQR differs by 4.82%, all of it the live QR image and the order's real transfer note. With those two masked, it matches at 0.00%.
- `/account` redirects to `/me`, and `/billing` redirects to the Pro screens.
- The unsubscribe page is English only.
- `npx tsc --noEmit`, `npx vitest run` (38 files, 249 tests, 20 new) and `npm run build` pass.

## Phase Implementation Report

### Executed Phase
- Phase: phase-04-screens, group E (port 5180)
- Plan: `plans/261130-0605-port-redesign-to-web`
- Branch: `worktree-agent-aa5aaab80aceba2d8`, fast-forwarded to `8dca817` before any work; not pushed, not merged
- Status: completed

### Screens

**Me** (`/me`, 390×844, `dev-session-dan`): **0.00%**
- Components:
  - `app/me/page.tsx` is the server page: `loadMe`, then `meScreenView`.
  - `app/components/me-screen.tsx` is the markup.
  - `app/components/me-actions.tsx` is the client part: `MeReminderSwitch`, `MeManageLink` and `MeSignOut`.
  - `app/components/me-view.ts` formats the strings on the server in the account's time zone and has tests.
  - Shared blocks: `AppBar`, `ProChip`, `Meter`, `Switch`, `TabBar` and the icons.
- What the app cannot show as drawn:
  - "Edit" and "8:00 PM" render as drawn but do nothing, because their dialogs (MeEditProfile, MeReminderTime) wait for the owner. The time link keeps the artboard's `href="#me-remind"`, which jumps to the Reminder heading.
  - A member who is not on Pro has no end date. The "Pro until …" row and "Manage" are left out, and the Pro chip stays as drawn on Me, because the MeFree board waits for the owner.
  - Before onboarding there is no speaker profile. The heading falls back to "Your account" (the old account page's copy), the avatar letter comes from the email, and the three rows are empty.

**Pro** (`/pro`, 390×1198, `dev-session-free`, no country): **0.00%**
**ProVietnam** (`/pro`, 390×1395, `dev-session-free`, `DEV_COUNTRY=VN`): **0.00%**
- Components:
  - `app/pro/page.tsx` is the server page: `loadPro(user, await headers())`.
  - `app/components/pro-screen.tsx` holds the markup, the comparison table and the folds.
  - `app/components/pro-plans.tsx` is the client part: the period switch (`Seg`, `Swap`, `Chip`), the actions and the terms.
  - `app/components/pro-view.ts` holds the copy and the rules, with tests.
  - `app/components/pro-billing.ts` makes the checkout and portal calls.
- The comparison has the artboard's eight rows. The design plan's prose says seven, but its "Several journeys at once" section adds an eighth, so the artboard is right.
- I compared both variants with the Free account, which the seed names for the upgrade screen. Dan has an active Polar subscription, so he does not see VietQR (see the decisions below).

**VietQR** (`/pro/vietqr?plan=yearly`, 390×844, `dev-session-free`, `DEV_COUNTRY=VN`): **4.82%**. With the two live values masked: **0.00%**.
- Components:
  - `app/pro/vietqr/page.tsx` is the server page: the period from the query, `loadPro` and the country check.
  - `app/components/vietqr-screen.tsx` is the markup.
  - `app/components/vietqr-payment.tsx` is the client part: it creates and checks the order and copies the note.
- The masked check lives in `$S/port/screens-e-masked.json`, not in `screens-e.json`. It puts the artboard's "[VIETQR CODE]" and "S30 8F2K9Q" in place of the live values.
- What the app cannot show as drawn:
  - **The code.** The tile holds the real image from img.vietqr.io where the artboard draws a placeholder. The image is the `compact2` template that `lib/orders/vietqr.ts` builds: a portrait image with the bank, the account name and the amount printed under the code. It is fitted inside the 256px square tile, and the tile's accessible name is "VietQR code"; the artboard's "Placeholder for the VietQR code" names the placeholder.
  - **The transfer note.** The app shows the order's real reference: "S30" and 10 characters with no space, for example "S30BLRLV7WMSM". The artboard's "S30 8F2K9Q" has a space and 6 characters, and the SePay webhook only matches `S30[A-Z0-9]{10}` (`lib/sepay/transfer-content.ts`). A note copied or typed with a space would not be credited.
  - **Before the order arrives** (a moment locally), the tile is empty and the note line is blank. A no-break space keeps the note line's height.

### Behaviours the design does not draw that I had to decide
None of these adds visible UI. Each keeps the closest existing behaviour or the artboard's link.
1. **Reminder switch.** It saves at once (`POST /api/preferences {reminder_enabled}`), one save at a time, and turns back if the save fails. The old page showed "Couldn't save".
2. **Manage.** For an account with a Polar customer it calls `POST /api/billing/polar/portal` and goes to the portal. Otherwise (Pro paid by VietQR only), and whenever the portal cannot be opened, it follows the artboard's link to `/pro`. A click with a modifier key keeps the link's own behaviour.
3. **Sign out** has no confirmation; the old page asked "Sign out?", and no artboard draws that. It calls `POST /api/auth/logout`, then opens `/`. If the logout fails, it stays on Me; the old page went home even then.
4. **Go Pro.**
   - It sends `POST /api/billing/polar/checkout {plan}` for the chosen period and goes only to an https URL.
   - 409 (a card subscription is in force) opens the customer portal, as before. 401 sends the person to sign in and come back.
   - A failure is only logged. The old page showed "Could not start card checkout" and changed the button's label to "Opening…"; the button now just ignores clicks while a request is out.
5. **VietQR is offered** only when `loadPro().vietqr` is true (Vietnam and SePay configured) and no card subscription is in force. The order route refuses VietQR during a card subscription (409), and the old billing page hid it then too. `/pro/vietqr` sends to `/pro` anyone outside Vietnam, a card subscriber, or an address without a valid period.
6. **Back from a Polar checkout.**
   - Polar still returns to `/billing?provider=polar`, which redirects to `/pro?provider=polar`.
   - Pro then checks `/api/me` every 5 s, up to 24 times as before, and opens Me once the subscription is confirmed.
   - The old "Confirming your card payment…" and "Payment confirmed" lines are not shown. If the checks run out, Pro stays as it is.
7. **VietQR order.**
   - It is created once per visit; a pending order is reused by the route.
   - 401 leads to sign-in, and 403 or 409 to `/pro`. Other failures are logged with nothing shown; the old page showed "Could not create a VietQR order".
   - The order is checked every 5 s while the page is open. When it is paid, the page opens Me, which shows the new end date; the old "Payment received" line is not shown.
   - Copy puts the note on the clipboard without the old "Copied" label.
8. **Monthly VietQR** shows "500,000₫" and "Pro for 1 month": the drawn sentence with the month count in the singular.
9. **Back links** go where the artboards point: Pro to `/me`, and VietQR to `/pro`, where the period starts again on Yearly.
10. **Page titles** come from the artboards' `<title>`: "Me", "Upgrade to Pro" and "Pay by VietQR".
11. **Redirects.**
    - `/account` goes to `/me`.
    - `/billing` goes to `/pro`.
    - `/billing?pay=sepay&plan=monthly|yearly` goes to `/pro/vietqr?plan=…`.
    - `/billing?provider=polar…` goes to `/pro?provider=polar`. The `checkout_id` was never read, so it is dropped.
12. **Unsubscribe** keeps its old markup and behaviour with the English copy only. Its CSS went in phase 1, so it is unstyled until the Unsubscribe board is approved.

### Files Modified
- New:
  - Pages: `app/me/page.tsx`, `app/pro/page.tsx`, `app/pro/vietqr/page.tsx`.
  - Components in `app/components/`: `me-screen.tsx`, `me-actions.tsx`, `me-view.ts`, `me-view.test.ts`, `pro-screen.tsx`, `pro-plans.tsx`, `pro-view.ts`, `pro-view.test.ts`, `pro-billing.ts`, `vietqr-screen.tsx`, `vietqr-payment.tsx`.
- Rewritten: `app/account/page.tsx` and `app/billing/page.tsx` (both now redirects), and `app/unsubscribe/page.tsx` (English only).
- Deleted: `app/components/account.tsx` and `app/components/billing.tsx`. Only my two pages imported them.
- Kept unchanged: `app/components/persona-fields.tsx`. `onboarding.tsx` still imports it, and it has no locale code.

### Files outside my ownership
- `vitest.config.ts` (commit `7ab53ff`, one line). It adds `"app/**/*.test.ts"` to `include`, so the two new view-model test files run with `npx vitest run`; before, only `lib/` and `media/` were collected. They are node tests with no DOM.
- vitest does not resolve the `@/` alias, so `me-view.ts` and `pro-view.ts` import `lib/` by relative path. A comment in each says why.

### Tasks Completed
- [x] Fast-forward to `8dca817`; local stack with placeholder `.dev.vars`, migrations and seed
- [x] Me, Pro, ProVietnam and VietQR ported from the generated markup with the shared blocks; phone-only, in `phone-column`
- [x] Reminder switch, Manage (portal), Sign out, period switch, Go Pro (Polar checkout), VietQR order and checks
- [x] `/account` and `/billing` redirects; old components removed; unsubscribe English only; no `useT`/`useLocale` or Vietnamese strings left in my files
- [x] Comparison entries in `$S/port/screens-e.json`; screenshots and diffs in `$S/port/shots-e/`
- [x] Unit tests for the new rules; tsc, vitest and build pass

### Tests Status
- Type check: pass (`npx tsc --noEmit`).
- Unit tests: pass (`npx vitest run`: 38 files, 249 tests). The 20 new tests cover:
  - the Me strings for the seed, and the end date in the account's time zone;
  - a Free or lapsed member, no profile, and the storage share bounds;
  - the Pro copy with and without VietQR, and when VietQR is shown;
  - the VietQR term, the period parsing and the `/billing` mapping (including a raw query value that must not become a path);
  - the Polar confirmation.
- Build: pass (`npm run build`).
- Flows on the local stack, in Chromium with the seed:
  - Reminder switch (Dan): off, then on; each save answered 200 and survived a reload.
  - Sign out (the done account): logout answered 200 and the window went to `/`. `/me` then led to `/login?next=%2Fme`.
  - Card checkout (Free): the request went out as `{"plan":"yearly"}` and then `{"plan":"monthly"}`. Each answered 502 `polar_checkout_failed`, because the local Polar values are placeholders; the page stayed and logged the error.
  - Dan: Go Pro got 409, then the portal answered 502. Manage got a portal 502, then went to `/pro`.
  - Polar return: `/billing?provider=polar&checkout_id=…` led to `/pro?provider=polar`, then `/api/me` (200), then `/me`.
  - VietQR with `DEV_COUNTRY=VN` (Free account):
    - The link follows the period: `?plan=yearly` or `?plan=monthly`.
    - The order was created (201, then 200 when reused) and checked every 5 s. Copy put the note on the clipboard.
    - A SePay webhook call for that note, with the placeholder key, made the page open `/me`, which showed "Pro until Nov 30, 2027".
    - Dan sees no VietQR link, and `/pro/vietqr` sends him to `/pro`.
  - VietQR with the `cf-ipcountry: VN` header on a server without `DEV_COUNTRY`: the link shows, the order is created (201) and checked.
  - Without Vietnam: no VietQR link, line or fold. The order route answers 403, and `/pro/vietqr` leads to `/pro`.
  - At 1440×900, `/me` and `/pro` sit in the centred 390px column (x = 525).
  - Unsubscribe: confirming turns reminders off ("Practice reminders are off"), and without a token the button is disabled.

### Issues Encountered
- **The QR overflowed its tile.** The `compact2` image is portrait, about 540×640, and the tile's grid row grew to its height. It now takes the tile's width with `aspect-ratio: 1` and `object-fit: contain`, so it stays inside.
- **The dev watcher missed a route.** vinext's watcher in development did not pick up the new nested folder `app/pro/vietqr/`, which answered 404, until I touched the page file. A restarted server sees it at once. Other groups adding nested routes may hit this.
- **Local data was restored.** The flows changed my local database (a payment, a reminder toggle, a deleted session). I re-applied the seed from renamed copies (`seed-dev-e1.sql`, `seed-dev-e2.sql` in the scratch folder), as the phase 2 report describes.
- **Processes.** I restarted my dev server on 5180 three times, to switch `DEV_COUNTRY` and back. It is stopped, and no browser of mine is running.

### Next Steps
- The orchestrator can merge this branch. It shares no file with the other groups except the one-line `vitest.config.ts` include, which other groups may add the same way.
- Phase 6 can attach the MeEditProfile and MeReminderTime dialogs to "Edit" and the time link in `me-screen.tsx`, and the MeFree state to `me-view.ts` (`proUntil` is null for Free).

### Unresolved questions
1. **Free member's Me.** The "Pro until" row and "Manage" are left out, and the Pro chip stays as drawn, until the MeFree board is approved. Is that acceptable in the meantime?
2. **QR template.** Should the QR stay on img.vietqr.io's `compact2` template (portrait, with bank, account name and amount printed under the code)? Or should `lib/orders/vietqr.ts` (orchestrator) switch to a square template (`compact` or `qr_only`) that fits the drawn tile?
3. **Transfer note format.** The artboard shows "S30 8F2K9Q", but the app must show the 13-character reference without a space for the webhook to credit it. Should the canvas sample change?
4. **VietQR for card subscribers.** Should a card subscriber on a Vietnam IP see "Pay by VietQR"? It is hidden now, because the order route refuses it.
5. **Missing states.** No states are drawn for:
   - Go Pro, Manage or the VietQR order failing;
   - waiting for a card payment to be confirmed;
   - the paid state.
   Today failures are only logged, and a confirmed payment opens Me.
6. **Sign-out confirmation.** Sign out no longer asks for confirmation. Is that intended?
7. **Sign-in target.** For a person without a journey, the sign-in form (`app/components/login-form.tsx`, group B) only honours a `next` under `/billing` or `/pricing`. A signed-out visitor sent to `/login?next=/pro…` without a journey therefore lands on onboarding. Should `/pro` be added there?
8. **Page titles.** Pages take the artboard titles ("Me", "Upgrade to Pro", "Pay by VietQR"), but the root layout has no title template. Should titles carry the brand?

Status: DONE_WITH_CONCERNS
Summary: Me, Pro, ProVietnam and VietQR are ported and their flows work on the local stack. Me, Pro and ProVietnam match at 0.00%; VietQR's 4.82% is entirely the live QR image and transfer note (0.00% when masked).
Concerns/Blockers: One line in `vitest.config.ts` is outside my ownership. Several undrawn states (Free member's Me, payment errors and confirmation, the QR template and the note format) wait for the owner's decision.
