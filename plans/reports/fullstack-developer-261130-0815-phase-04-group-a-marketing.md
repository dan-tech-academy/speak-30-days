# Phase 4, group A report: marketing pages and mails

All four marketing screens are ported and match their artboards at 0.00% of pixels. That covers Landing, LandingMobile, Pricing and PricingVietnam, and the interactive states I could reach (the Monthly period and the goal tabs). The one exception is a 25px band of window background in one tab state at 390. The reminder mail and the sign-in mail now follow the Emails artboard in mail-safe HTML. Compared in Chromium at the artboard's 560px column, they look the same as the artboard's mail bodies.

## Phase Implementation Report

### Executed Phase
- Phase: phase-04-screens, group A (marketing and mail)
- Plan: `plans/261130-0605-port-redesign-to-web`
- Status: completed
- Worktree `/home/user/speak-30-days/.claude/worktrees/agent-a103db18246a8aaa0`, branch `worktree-agent-a103db18246a8aaa0`. The branch was fast-forwarded to `8dca817`, and five commits sit on top of it, plus this report. Nothing is pushed or merged.

### Screens

| Artboard | Route | Components | Compared |
|---|---|---|---|
| Landing (1440×7147) | `/` | `app/page.tsx` (server, dynamic), `app/components/landing.tsx` (server), `landing-goals.tsx` (client: the goal tabs), `landing-shell.tsx` (nav, footer, plan list, questions) | 0.00%. After clicking each of the other three goals, also 0.00% against the artboard clicked the same way |
| LandingMobile (390×8150) | `/` | the same markup: web.css lays it out by the width of the `.s30` root, so `/` renders one markup with no `only-phone`/`only-desk` | 0.00%. "Speak up in meetings" clicked: 0.00%. "Create content" clicked: 0.31%, see below |
| Pricing (1440×2578) | `/pricing` | `app/pricing/page.tsx` (server, `loadPro(user, headers())`), `app/components/pricing.tsx` (server), `pricing-plans.tsx` (client: period switch and plan tiles) | 0.00%. Monthly clicked: 0.00% |
| PricingVietnam (1440×2768) | `/pricing` from Vietnam | the same, with `vietqr` true | 0.00%. Monthly clicked: 0.00%. Compared with the server restarted with `DEV_COUNTRY=VN` |
| Emails, daily reminder | `lib/reminder-email.ts`, `lib/mail-layout.ts` | sent by `lib/run-reminders.ts` (unchanged) | compared by eye; pixel figures below |
| Emails, sign-in code | `lib/sign-in-email.ts`, `lib/mail-layout.ts` | sent by `app/api/auth/request/route.ts` (subject, text and HTML only) | compared by eye; pixel figures below |

The compare entries are in `$S/port/screens-a.json`. The shots are in `$S/port/shots-a`, and the clicked states in `$S/port/shots-a-interact` (made by `$S/port/interact-a.cjs`).

**Where the app cannot show what the artboard shows**
- **LandingMobile, "Create content" (0.31%).** The content matches. That sample script wraps to one line fewer, so the page is 25px shorter than the fixed 8150px frame. Below it, the window shows the app's gray page tone (`html, body` in `app.css`), while the canvas page under the artboard is white. A real window shows this only when a marketing page is shorter than the window, and in iOS overscroll. The fix belongs in `app.css`, which is the orchestrator's file (see the questions at the end).
- **PricingVietnam in the merged screens file.** `compare.cjs` cannot send a `cf-ipcountry` header. The PricingVietnam entry therefore matches only against a server started with `DEV_COUNTRY=VN`; against a normal server it shows the non-Vietnam page and differs.
- **Mails.** The artboard's inbox tile (subject, sender, time, "to dan@example.com") is drawn by the mail client from the Subject and From headers. The mail body is the artboard's `em-card`.
  - **Font and Outlook.** The mail loads Be Vietnam Pro with the same Google Fonts link as the artboard. Clients that block web fonts (Gmail, Outlook) fall back to the system sans-serif. Outlook for Windows also ignores `border-radius` and link padding, so its button is a square blue bar.
  - **Things mail cannot carry.** The display style's `text-wrap: balance` does not exist in mail. I left out the artboard's `aria-label` on the code box, because ARIA does not allow naming a paragraph and the visible text reads the same.

**Mail comparison.** I rendered each mail with the artboard's values in Chromium at a 592px viewport, which makes the card 560px wide like the artboard's mail column. I then screenshotted the card and diffed it with the artboard's `.em-card`.
- **Sizes.** The reminder card is 560×439 (artboard 439.06). The sign-in card is 560×320.8 (artboard 321.2), because the title's line height is written as 31px rather than 31.32px.
- **Pixels.** The artboard's card sits at a fractional y, so I aligned the two shots by one pixel before diffing. The reminder then differs by 0.21% and the sign-in mail by 0.02%. What remains is the red dot (the artboard centres it at y 28.5) and "Turn off reminders" one pixel row lower inside its 44px touch area.
- **Tools.** `$S/port/render-mails-a.mts` renders the mails, `mail-measure-a.cjs` measures them and `mail_diff_a.py` diffs them. The side-by-side images are `$S/port/shots-a-mail/reminder.side.png` and `signin.side.png`.

**The mails' copy**
- **Reminder.**
  - Subject: "2 takes are waiting today", or "1 take is waiting today" for one journey, as in the phase 2 plan.
  - Sender: the `EMAIL_FROM` name, already "30speaks.app".
  - Body: the wordmark, then one black tile per waiting journey (its name, then "Day 9: …"), then "Open today" to `/today`, then "Turn off reminders" with the existing unsubscribe link. The text part keeps the same order, with "30speaks.app" first.
- **Sign-in.**
  - Subject: "481 902 is your 30speaks.app sign-in code". The six digits are written in two groups of three, as the artboard draws them.
  - Body: the wordmark, "Your sign-in code", the code, "Valid for 10 minutes." and "Didn't ask for it? Ignore this email."

**What a phone shows for `/pricing`** (no phone artboard; web.css's rules below 900px):
- The nav keeps only the brand and "Start free"; "How it works", "The plan", "Pricing" and "Sign in" are hidden.
- The headline is 42px, the period switch spans the column, and the Free and Pro tiles stack.
- The comparison stays a three-column table at 14px, with feature names on two or three lines.
- "Billing questions" sits above its folds, and the footer wraps.
- There is no horizontal overflow at 320, 390 or 899px, and Be Vietnam Pro is the only font. The screenshot is `$S/port/shots-a-phone/pricing-390.png` (made by `$S/port/phone-a.cjs`).

### Files Modified
- **Rewritten.**
  - `app/page.tsx` (11 lines) and `app/pricing/page.tsx` (12).
  - `app/components/landing.tsx` (289) and `app/components/pricing.tsx` (64), now server components with no `useT`/`useLocale` and no Vietnamese.
  - `lib/reminder-email.ts` (62) and `lib/reminder-email.test.ts` (86).
- **Created.**
  - `app/components/landing-goals.tsx` (51), `landing-shell.tsx` (78) and `pricing-plans.tsx` (141).
  - `lib/mail-layout.ts` (84), `lib/sign-in-email.ts` (36) and `lib/sign-in-email.test.ts` (40).
- **Changed.** `app/api/auth/request/route.ts`: the subject, text and HTML now come from `buildSignInEmail`; the sender, the code and the expiry are untouched.
- **Removed with the old markup.** `PricingFaq` had no other importer. The old landing's `HeroPreview` and `LandingFaq` are gone too.

### Files outside my ownership
- **`lib/run-reminders.test.ts`** (commit `ff2d0bc`, on its own). The task asked for the reminder worker test to expect the new copy. Dan's mail is now checked in full: the whole text, the "Open today" and unsubscribe links in the HTML, and `List-Unsubscribe` with the same token.
- **New files in `lib/` for the Emails screen.** These are `mail-layout.ts`, `sign-in-email.ts` and `sign-in-email.test.ts`, and they edit no shared file. The sign-in mail needs a builder that tests can import without the worker runtime: the route imports `lib/server`, and through it `cloudflare:workers`. The two mails also share one layout.
- Nothing else. `app/styles/**`, `app/components/ui/**`, the layout, `app/globals.css`, `cloudflare.config.ts` and `package.json` are untouched.

### Behaviours the design does not draw that I decided
1. **Signed-in visitors on `/`, and on `/pricing` for consistency.**
   - The page renders as drawn. Every link whose artboard target is Login goes to `/today` instead of `/login`: "Sign in", "Start free", the three "Start Day 1 free" buttons and the footer's "Sign in".
   - This keeps the old behaviour: the old landing sent the start buttons into the app (`/dashboard`, which redirects to `/today` after the merge).
   - It does not keep the old label "Continue practising", which the artboard does not show. The labels stay the artboard's.
   - `/` is now declared dynamic. Otherwise vinext may prerender a route it cannot classify, which would freeze the signed-out links.
2. **Links that point at Landing.dc.html.** On the Pricing nav, "How it works" and "The plan" lead to `/#how` and `/#plan`, the sections they name. The old nav linked to `/#how-it-works`.
3. **"Go Pro" (artboard target: Login).**
   - Signed out, it goes to `/login?next=%2Fpricing`, as before.
   - Signed in, it requests the Polar checkout for the chosen period and opens it, as the old page did.
   - **Checkout answers:**
     - 401: sign-in.
     - 409, when a card subscription is already running: the route's `manage_url`, which is `/billing` and redirects to `/pro` after the merge.
     - Any other failure, or a network error: `/pro`, the app's upgrade screen. The pricing artboard draws no error, and the old error line is not on it.
   - **While a request is pending:**
     - Further clicks are ignored, with no spinner.
     - Ctrl/Cmd-click opens `/pro` in a new tab.
     - The link's href is `/pro`, which is also where a click goes without JavaScript.
4. **"Pay by VietQR" (artboard target: Login).** Signed in, it goes to `/pro/vietqr?plan=<period>`. Signed out, it goes to `/login?next=` with that address.
5. **When VietQR shows.** VietQR, its line under the price, the extended terms, the "How do I pay?" answer and the stacking question show when `loadPro().vietqr` is true: the country is VN and SePay is configured. A Vietnam visitor with SePay unconfigured sees the default page.
6. **Prices.** Prices come from `lib/billing/plans.ts` ("$99", "$19", "2,499,000₫", "500,000₫"), and "Save 57%" from `yearly_savings_percent`. The feature lists, comparison rows and landing mocks are the artboards' copy, verbatim.
7. **Dropped from the old pricing page, because no artboard draws them:**
   - the clean-up feature line and the "Coming soon to Pro" block (the clean-up gets no UI until the owner approves its board);
   - the "Pro payments open soon" notice;
   - the error line.
8. **What stays as before.** The page titles stay the layout's "30speaks.app"; the artboards' `<title>`s are canvas labels. "© 2026" stays static, as drawn.

### Tasks Completed
- [x] Fast-forwarded to `8dca817`, installed, generated types, migrated and seeded the local database.
- [x] Landing and LandingMobile at `/` as one markup, the goal tabs as React state, the weeks mapped from the 30-day split.
- [x] Pricing and PricingVietnam at `/pricing`, with VietQR by country through `loadPro`.
- [x] Both mails in mail-safe HTML and text, with the artboard's subjects and sender name.
- [x] Updated the reminder-email test and the reminder worker test; added a sign-in mail test.
- [x] Compared every screen, the clicked states and the mails; walked the flows.

### Tests Status
- **Type check:** pass (`npx tsc --noEmit`).
- **Unit tests:** pass (`npx vitest run`: 37 files, 234 tests). New: 4 sign-in mail tests and 1 mail-safe structure test; the reminder runner test now checks the full mail.
- **Build:** pass (`npm run build`). `/` and `/pricing` are listed as dynamic. The build ran three times: twice before the last change and once after it.
- **Flows:** `$S/port/flows-a.cjs`, 24 of 24 checks as a Vietnam visitor and 23 of 23 by default, with no page errors.
  - **Landing:** the anchors, a question opening and closing, the goal tabs, "Start Day 1 free" to sign-in, and Pricing.
  - **Pricing:** yearly first, then Monthly swaps the price, period, VietQR amount and terms. The thumb follows, and the hidden faces are `aria-hidden`. VietQR appears only from Vietnam.
  - **Go Pro:** a visitor who is not signed in goes to sign-in. Dan (card subscription) gets a real 409 and lands on `/billing`. Signed-in visitors' links lead to Today.
  - **Free checkout:** success, 502, 401 and network failure, with the answers stubbed in the browser so no request went to Polar. Each sends one request for the monthly plan and lands where described above; Ctrl+click opens a new tab without a request.
- **Signed in:** `/` as Dan and `/pricing` as Free also match the artboards at 0.00%.
- **Sign-in request:** `POST /api/auth/request` answers 200 in development and logs `[dev-otp]`. The sending branch runs only outside development, so the unit tests cover the mail it sends.

### Issues Encountered
- In my worktree, `/today`, `/pro` and `/pro/vietqr` answer 404 until the other groups' routes are merged; the flows checked the addresses. `/billing` and `/dashboard` still exist here.
- Processes: I started only my dev server on 5176. I restarted it once with `DEV_COUNTRY=VN` and once back, and it is stopped now. Every Playwright browser my scripts opened is closed.
- I did not edit the shared phase file, because six groups work from it and its status is the orchestrator's.

### Next Steps
- Merge after groups B, D and E, whose routes `/login`, `/today`, `/pro` and `/pro/vietqr` these pages link to, then re-walk `$S/port/flows-a.cjs` on the merged stack.
- Run the PricingVietnam entry against a server started with `DEV_COUNTRY=VN`.

### Unresolved questions
1. **Signed-in labels.** Signed-in visitors see the artboard's "Start Day 1 free", "Start free" and "Sign in", leading to Today. Should they keep these labels, or get back the old "Continue practising"? Should "Sign in" stay visible for them at all?
2. **Go Pro failures.** A failed card checkout on `/pricing` falls back to the `/pro` screen. Should the pricing page show an error instead? That state would need a drawn board.
3. **The code as "481 902".**
   - **Paste (group B).** The current code field caps input at 6 characters, so pasting "481 902" loses the last digit. The new code boxes must strip the space on paste.
   - **Autofill.** iOS and macOS may not autofill a code that is split by a space. Should the code be written as "481902" instead?
4. **Login's `next` handling (group B).** It honours `/billing` and `/pricing` only for an account with no journey. A new visitor who pays by VietQR therefore passes `next=/pro/vietqr?...` and ends in onboarding. Should `/pro` paths join that list?
5. **White behind white pages (`app.css`).** A marketing page shorter than the window, or the iOS overscroll, shows the gray page tone around a white page. Should `app.css` make the window white behind `.s30.is-white` pages, for example `html:has(.s30.is-white) { background: #FFFFFF; }`? The layout's `themeColor` `#F5F5F7` also tints Safari's bars gray there.
6. **Fallback sender.** When `EMAIL_FROM` is unset, the sign-in route still falls back to an unnamed `hello@example.com`. That line is outside my part of the route.

Status: DONE_WITH_CONCERNS
Summary: Landing, LandingMobile, Pricing and PricingVietnam match their artboards at 0.00%, and both mails follow the Emails artboard in mail-safe HTML with the designed subjects. Typecheck, tests and the build pass.
Concerns/Blockers: The PricingVietnam entry needs a server started with `DEV_COUNTRY=VN`. The grouped code "481 902" needs paste handling in group B's code field. The signed-in link targets and the checkout fallback are my decisions for the owner to confirm.
