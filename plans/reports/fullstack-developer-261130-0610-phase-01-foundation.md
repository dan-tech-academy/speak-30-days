# Phase 1 report: foundation (kit styles, font, shell, English only)

The app now loads the canvas kit and Be Vietnam Pro exactly as the artboards do, with no Tailwind, no dark theme and no UI locale. It also has the shared blocks the screen ports need. I rendered every block with an artboard's values and compared its DOM with the same element on the artboard: all 38 instances are identical. `npx tsc --noEmit`, `npm run build` and `npx vitest run` (143 tests) pass. `/` renders only Be Vietnam Pro and no request fails. `/login` does too, except for one "←" glyph in its old copy (see Verification).

## Phase Implementation Report

### Executed Phase
- Phase: phase-01-foundation
- Plan: `plans/261130-0605-port-redesign-to-web`
- Status: completed
- Worktree `/home/user/speak-30-days/.claude/worktrees/agent-a9afa36360b485442`, branch `worktree-agent-a9afa36360b485442`. It has three code commits and this report on top of `5e4679a` and is not pushed.

The worktree started at `64a84f3`, before the plan commits. I fast-forwarded my own branch to `5e4679a`, the head of `claude/friendly-einstein-y2swef`, so the plan files here come from the branch's own commits and match the main checkout. I edited none of them, and merging this branch into `claude/friendly-einstein-y2swef` is a fast-forward.

### Files Modified
Created:
- `app/styles/kit.css` (336 lines) and `app/styles/web.css` (146): copies of `$S/canvas/project/kit.css` and `web.css`, checked with `cmp`.
- `app/styles/screens/*.css`: the 29 files of `$S/port/gen`, under the same names, still identical to the source when committed.
- `app/styles/app.css` (57): the adaptations for a real window, each with a comment.
- `app/components/ui/`: `app-bar.tsx` (31), `nav-tabs.ts` (17), `tab-bar.tsx` (24), `top-nav.tsx` (33), `session-bar.tsx` (37), `rundown.tsx` (23), `seg.tsx` (69), `swap.tsx` (34), `switch.tsx` (8), `fold.tsx` (35), `chip.tsx` (43), `meter.tsx` (65), `dialog.tsx` (123), `icons.tsx` (283).
- `app/react-css.d.ts` (8): lets inline styles carry CSS custom properties such as `--gap`.

Modified:
- `app/globals.css` imports `kit.css`, `web.css`, `app.css` and then the 29 artboard files in alphabetical order.
- `app/layout.tsx`, `app/not-found.tsx`, `app/components/app-providers.tsx` and `app/components/confirm-dialog.tsx`.
- `app/components/icons.tsx` gained a header comment only.
- `package.json` and `package-lock.json` drop `tailwindcss` and `@tailwindcss/postcss`. The lockfile loses those packages' 24 entries and no other version changes.

Deleted: `app/styles/base.css`, `practice.css`, `marketing.css`, `account.css`, `postcss.config.mjs` and `app/components/site-nav.tsx`.

Outside my list, with the smallest edit that keeps it compiling: in `app/components/account.tsx` I removed `useSetLocale`, the "Interface language" section (the EN/VI switch) and the `GlobeIcon` import that then went unused.

### Tasks Completed
- [x] Styles copied byte for byte and imported in the specified order. Tailwind, its PostCSS config and the four old stylesheets are removed.
- [x] `app/styles/app.css` holds the specified adaptations, plus three more listed under "Kit items that could not be used as is".
- [x] The Be Vietnam Pro link is in the layout head, with preconnects to fonts.googleapis.com and fonts.gstatic.com.
- [x] The layout has `<html lang="en">`, title "30speaks.app", the given description and `themeColor` "#F5F5F7" only. It no longer renders `SiteNav`.
- [x] English only: `useSession` stays, `useLocale` and `useT` remain as deprecated English shims, the EN/VI switch is gone, and none of my files imports `lib/locale.ts`.
- [x] Shared blocks and icon set (listed below).
- [x] CSS custom properties are allowed in `style`.
- [x] `app/not-found.tsx` is a minimal page in the kit.

### Shared blocks (`app/components/ui/`)

| Block | Props | Emits |
|---|---|---|
| `Brand` (app-bar.tsx) | `href?` | `a.brand` with `span.tally` and "30speaks.app"; a `span.brand` when there is no `href` (onboarding) |
| `AppBar` (app-bar.tsx) | `brandHref?`, `children?` (right side) | `header.appbar` |
| `ProChip` (chip.tsx) | none | `a.chip.chip-ink` "Pro" linking to `/pro` |
| `TabBar` | `active: "today" \| "journeys" \| "me"`, `current?: "page" \| "true"` (default "page"; pass "true" on a journey's Plan, Progress and Takes, as those artboards do) | `nav.tabbar` with three `a.tab` links to `/today`, `/journeys`, `/me`; the active tab has `is-active` and `aria-current` |
| `TopNav` | `active`, `current?`, `children?` (right side; the artboards put `<ProChip />`) | `header.a-top` with the brand linking to `/today` and `nav.a-tabs` |
| `SessionBar` | `backHref`, `backLabel`, `onBack?` (runs before the back link navigates), `label?`, `children?` (e.g. the three-dot button) | `header.sessionbar` with the quiet back link and the right label |
| `Rundown` | `steps`, `current` (index of the step in progress; steps before it are done; `steps.length` marks all done), `label`; constants `SESSION_STEPS` and `SETUP_STEPS` | `ol.rundown`; a three-step list carries the inline grid style the setup artboards use |
| `Seg<T>` | `options: { value, label, href? }[]`, `value`, `onChange?`, `slide?: "2-3" \| "3"`, `label?`, `labelledBy?`, `style?` | `div.seg[role=group]`; options are buttons with `aria-pressed`, or links with `aria-current="page"` when they have an `href`; `slide` adds `is-slide is-N at-N` and the `seg-thumb` |
| `Swap` | `as?: "p" \| "span"`, `className?`, `style?`, `showFirst`, `first`, `second` | `.swap` with two faces; the outgoing face is `is-out is-up` (first) or `is-out is-down` (second) and is `aria-hidden` |
| `Switch` | `on` | the decorative `span.switch[aria-hidden]`; the button or label around it carries the role, as on Done, Me and OnbSetup |
| `Fold` | `summary`, `open?`, `className?`, `chevronClassName?`, `style?`, `children` (the `.fold-body` element) | `details.fold`, with the chevron as the summary's last child |
| `Chip` | `tone?: "ink" \| "accent" \| "signal" \| "over"`, `href?`, `className?`, `style?`, `children` | `span.chip`, or a link when it has an `href` |
| `Meter` | `value` (percent, written as given), `as?`, `className?`, `style?`, `fillStyle?`, `label?`, `progress?: { now, max }`, `hidden?` | `.meter > i`; a `progressbar` with `label` and `progress`, an `img` with `label` alone, `aria-hidden` with `hidden`, otherwise no role, as on the artboards |
| `Dialog` | `onClose` (called on Escape), `role?: "dialog" \| "alertdialog"`, `labelledBy`, `describedBy?`, `center?`, `children` | `div.confirm[aria-modal] > div.confirm-tile`; `center` adds `is-center` (large screen). Render it only while open |
| Icons (icons.tsx) | `className?` (after `ic`), `style?`, `label?` (gives `role="img"`; without it the icon is `aria-hidden`) | 27 icons: `TodayIcon`, `JourneysIcon`, `MeIcon`, `MoreIcon`, `ChevronLeftIcon`, `ChevronRightIcon`, `ChevronDownIcon`, `ArrowRightIcon`, `CheckIcon`, `LockIcon`, `PlusIcon`, `PlayIcon`, `PauseIcon` (both add `is-fill`), `VideoIcon`, `MicIcon`, `RefreshIcon`, `CloseIcon`, `SettingsIcon`, `WaveIcon`, `BellIcon`, `ClockIcon`, `ShareIcon`, `DownloadIcon`, `CopyIcon`, `SignOutIcon`, `GlobeIcon`, `ShieldIcon` |

Focus handling in `Dialog`:
- When it opens, it moves focus to a control marked `autoFocus`, or else to the first control.
- Tab and Shift+Tab stay inside the tile, and Escape calls `onClose`.
- On close, focus returns to the element that opened it. The confirmation that "Delete journey" opens from the dialog of choices returns focus to that first dialog's opener.
- A dialog inside a layout the window hides ignores the keys, so a screen that renders both its phone and large-screen markup does not trap Tab twice.

Compatibility kept for screens not yet ported:
- `useConfirm()` keeps its API and now draws the artboards' confirmation tile: the title, an optional line, the action in ink and Cancel.
- `useLocale()` always returns "en". It is typed `LegacyLocale = "vi" | "en"` so that old `locale === "vi"` checks still compile.
- `useT()` returns its English argument.

### Tests Status
- Type check: pass. `npx cf workers types`, then `npx tsc --noEmit` (TypeScript 7.0.2).
- Build: pass. `npm run build` produces one stylesheet of 52 KB (10.3 KB gzipped), with no `prefers-color-scheme` and no Tailwind rules.
- Unit tests: pass. `npx vitest run`: 27 files, 143 tests, the same as before the change.
- `grep -R "prefers-color-scheme\|tailwind" app/` finds nothing.

### Verification
- **Fonts and requests.** I loaded `/` and `/login` on port 5174 in Chromium through the agent proxy, at 390x844 and 1440x900, and asked Chromium which platform font rendered each text node.
  - `/` renders only Be Vietnam Pro.
  - `/login` renders Be Vietnam Pro except one glyph: the "←" of the old link "← Back to home" (`app/components/login-form.tsx:169`). U+2190 is not in Google's subsets of Be Vietnam Pro, so Chromium takes it from a system font. The Login artboard has no such link, so it goes when Login is ported.
  - Every response was 200 (the app, fonts.googleapis.com, fonts.gstatic.com), with no failed request and no console or page error.
- **Served head.** `<html lang="en">`, the title, the description, Open Graph tags, a single `theme-color` of `#F5F5F7`, both preconnects and the font stylesheet.
- **Markup.** A temporary route rendered each block with an artboard's values, and I compared its DOM with the element the canvas server (:4731) renders. Before comparing, the tool sorted attributes, classes and inline styles, removed the canvas runtime's `data-dc-tpl` stamps and `sc-interp` wrappers, and mapped artboard links to app routes. All 38 instances are identical:
  - app bars of Main, OnbGoal and OnbCheck; tab bars of Main, Journey, Journeys and Me; session bars of Prep, Pro and Journey;
  - rundowns of Prep, Feedback, OnbAbout and OnbReady; segs of OnbSetup, Pro, Journey and Prep; the two swaps of Pro; the switch of Done;
  - folds of Pro, DayDetail and Feedback; the chip of Prep; meters of Me, OnbCheck, Journeys, Feedback and Review; three labelled or sized icons;
  - the dialogs of MainMenu, MainDelete and DeskTodayMenu; the top bars of DeskToday and DeskJourney.
- **Icons.** The 44 approved artboards draw 28 distinct icons. All 27 in the app set appear on artboards; the one left out is the connector arrow of the Flow diagram board.
- **Behaviour.** 27 of 27 checks pass in Chromium:
  - The phone root is the window's width and at least its height.
  - `only-phone` and `only-desk` switch at 900px and override a kit `display` rule.
  - A phone-only screen sits in a centred 390px column at 1440px.
  - The overlay covers the viewport with the page scrolled to 1500px, and on a phone the tile sits at the bottom.
  - In the dialog, Tab and Shift+Tab wrap, Escape closes, and focus returns to the three-dot button. In the options-then-confirmation flow, the confirmation starts on Cancel and focus still returns to the three-dot button.
  - `useConfirm` is labelled and described, starts on Cancel for a "danger" confirmation, answers false on Escape and true on confirm, and returns focus to the button that asked.
- **Unported screens.** With a local session for the seeded user, `/dashboard`, `/day/1`, `/progress`, `/library`, `/account`, `/pricing`, `/billing`, `/onboarding?new=1` and `/unsubscribe` load with status 200 and no runtime error. They are unstyled, as expected.
- **Cleanup.** I deleted the temporary check routes before committing, and the dev server is stopped.

### Kit items that could not be used as is
1. **Phone frame.** `.s30.phone` is a fixed 390 by 844 frame. `app.css` makes it fill the window, as specified.
2. **Dialog overlay.** `.s30 .confirm` is `position: absolute`, so in a scrolling window the bottom tile would land at the end of a long page. `app.css` makes it `position: fixed`; Chromium 158 places a fixed child of the `.s30` size container against the viewport. This rule is not in the phase's list. I added it, with a comment.
3. **Text outside a screen root.** Kit styles apply only inside `.s30`, so the screens not ported yet and their form controls fell back to the browser's fonts (a serif, and Liberation Sans on controls). That fails the font check on `/login`. `app.css` therefore sets the kit's font stack on `html, body` and `font-family: inherit` on `button`, `input`, `select` and `textarea`. These are type values beyond the listed rules. They change no pixel inside a `.s30` root, because the kit sets the font there with higher specificity. Without them, `/` and `/login` fail the font check until they are ported.
4. **Selectors that apply everywhere.** Importing every artboard's CSS globally, as specified, makes a few artboard selectors apply on every screen because they use only kit classes. None changes a pixel:
   - `journey.css` adds `font-variant-numeric: tabular-nums` to `.jr-no` over `desk-journey.css`'s rule, but the face has no tabular figures.
   - `me.css` sets every app bar's `.appbar a.chip::after` touch area to `-9px -6px` instead of the kit's `-9px -8px`.
   - `desk-feedback.css` repeats the kit's `.fold > summary` values, and Pro's own fold padding still wins.
   - `progress.css` gives `.chart text` tabular figures and every `.notice .link` a larger touch area.
   - `flow.css`, `system.css` and `emails.css` style design boards that have no app screen.
5. **Tab bar.** `.tabbar` floats at the end of the content (`margin: auto 16px 16px`), so on a long page it is out of view until the person scrolls to the end. The artboards cannot show scrolling. I left it as drawn.
6. **Safe areas.** The kit has no `env(safe-area-inset-*)` padding, so the layout no longer sets `viewportFit: "cover"`, which only served the old CSS's padded tab bar. iOS then keeps content clear of the notch and the home indicator on its own.
7. **Tailwind's reset.** It is gone, and the kit resets only inside `.s30`. It also set `-webkit-text-size-adjust: 100%` and `-webkit-tap-highlight-color: transparent`, which I did not re-add because the design does not cover them.
8. **DeskStudio's switch.** It is drawn as a static `span.switch[role=switch]`. The shared `Switch` is the decorative span, so that screen's port wraps it in a button, as Me does.
9. **Backdrop click.** `Dialog` closes on Escape and on its own actions, not on a click on the backdrop, because neither the artboards nor the phase ask for that.
10. **Old icon file.** `app/components/icons.tsx` stays, with a note, because 10 components not yet ported import it. The canvas set is in `app/components/ui/icons.tsx`.
11. **Not-found page.** It keeps the existing English headline "This page doesn't exist" and the action "Back to my plan" (to `/dashboard`, which the plan keeps as a redirect to `/today`) or "Back to home" (to `/`). The old "404" marker and its explanatory line are left out under the kit's rules against eyebrows and over-explaining, and no copy is new.

### Issues Encountered
- **The canvas changed during this phase.** Phase 3 kept adding state boards to the canvas while this phase ran (99 boards at 07:38). `kit.css`, `web.css` and all 29 `port/gen` CSS files were still identical to my copies when I committed. The new boards draw icons that are not in the set (an alert circle, a crossed-out camera, a sparkle); they can be added in phase 6 if the owner approves those boards.
- **Unit tests.** The new blocks have no committed tests, because `vitest.config.ts` (not mine) only includes `lib/**` and `media/**`, and component tests need a DOM environment. The DOM comparison and browser checks above verified them instead. Adding `app/**/*.test.tsx` to vitest's include, with a DOM environment, would let the screen phases keep such checks.

### Next Steps
- Screen ports can import from `app/components/ui/*`. On a screen with both artboards, put `only-phone` and `only-desk` on its two roots; on a phone-only screen, put `phone-column` on its root.
- Delete `useLocale`, `useT`, `LegacyLocale`, the old `icons.tsx` and `not-found-view.tsx` together with their last callers.
- Phase 2 can delete `lib/locale.ts`: none of this phase's files imports it. `app/api/auth/verify/route.ts`, which phase 2 owns, still does.

### Unresolved questions
1. Should the font rules for text and form controls outside a screen root stay in `app.css`, although they go beyond the listed rules?
2. Should the tab bar stay at the end of a long page, as the kit places it, or stick to the bottom of the window?
3. Should `-webkit-text-size-adjust` and `-webkit-tap-highlight-color`, which Tailwind's reset used to set, come back?
4. Should a click on the dialog's backdrop close it?

Status: DONE_WITH_CONCERNS
Summary: The kit styles, the font, the English-only shell and the shared blocks are in place, and tsc, the build and vitest pass. The work is in worktree `/home/user/speak-30-days/.claude/worktrees/agent-a9afa36360b485442` on branch `worktree-agent-a9afa36360b485442`.
Concerns/Blockers: `app.css` has three rules beyond the listed ones (the fixed overlay and the two font rules), and `/login` still draws one "←" from a system font until Login is ported.
