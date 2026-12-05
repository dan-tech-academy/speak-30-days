# Board styles for PR 1: Me, its dialog, and setup's About, Goal and Journey steps

Status: done. The approved kit is copied. Six screen files hold the approved boards' own rules, scoped to their root. Thirteen replaced files are deleted, and `app/globals.css` imports the new set. No build, `vitest` or `tsc` was run, as instructed.

## Files

Modified:
- `app/styles/kit.css`: now the approved `kit.css`, byte for byte (`cmp` clean). The only change is the `.picks` and `.pick` block (10 lines after `.option.is-on .box`).
- `app/globals.css`: the screen imports only. 13 removed and 6 added, keeping the block's order (C byte order of file names, one import per screen file). 87 screen imports became 80.

Created in `app/styles/screens/`, each with the usual two-line header:

| File | Board | Rules |
|---|---|---|
| `me-profile.css` | `MeProfile.dc.html` | 32, `.s30.phone` |
| `desk-me-profile.css` | `DeskMeProfile.dc.html` | 36, `.s30:not(.phone)` |
| `desk-onb-about-picks.css` | `DeskOnbAboutPicks.dc.html` | 14, `.s30:not(.phone)` |
| `desk-onb-goal-more.css` | `DeskOnbGoalMore.dc.html` | 14, `.s30:not(.phone)` |
| `onb-setup-style.css` | `OnbSetupStyle.dc.html` | 5, `.s30.phone` |
| `desk-onb-setup-style.css` | `DeskOnbSetupStyle.dc.html` | 19, `.s30:not(.phone)` |

Not created: `onb-about-picks.css` and `onb-goal-more.css`. Their boards hold only frame rules (`body{margin:0}`, `.s30.phone{min-height:100vh}`). The MeProfileEdit*, DeskMeProfileEdit* and *DeleteAccount boards only import Me and hold `body{margin:0}`. `MeProfileVi`'s rules are a subset of `MeProfile`'s (it lacks the two time-sheet rules), so phase 7 needs no screen file for it.

Deleted from `app/styles/screens/`:
- `me.css`, `me-free.css`, `me-edit-profile.css`, `me-edit-profile-error.css`, `me-reminder-time.css`, `me-reminder-time-error.css` and `desk-me.css`;
- `desk-onb-about.css`, `desk-onb-goal.css`, `onb-setup.css` and `desk-onb-setup.css`;
- `new-setup.css` and `desk-new-setup.css`. At HEAD they differ from `onb-setup.css` and `desk-onb-setup.css` only in the header line, so NewSetup has no rules of its own. Its "‹ Today" bar uses `.sessionbar` and `.btn` from the kit on the phone, and `.btn` inside `.ob-top` on desk. Every rule is now in `onb-setup-style.css` and `desk-onb-setup-style.css`.

## How it was done and checked

- A script copied each board's `<style>` lines byte for byte and replaced each selector's leading `.s30 ` with the root scope. It failed on any excluded rule that did not match a board line exactly, and on any selector not starting with `.s30 `, so no frame rule can slip in unscoped. Script: `/private/tmp/claude-501/s/167050572263/scratchpad/port-board-css/port_board_css.py`.
- Before deleting, a second script keyed every rule of the 13 files by its `@container` context and its selector without the scope. It then checked each root the rule covered (a plain `.s30` rule covers phone and desk) against the new files. Script: `/private/tmp/claude-501/s/167050572263/scratchpad/port-board-css/compare_rules.py`. Result: every rule is carried unchanged except those listed in the next two sections.
- A script checked `globals.css`: all 90 `@import` paths exist, the screen block is in byte order, and every screen file is imported.
- `grep -n "me-kv\|me-out" app/styles/screens/*.css` finds only `me-profile.css` and `desk-me-profile.css`.
- `web.css`, `app.css`, `motion.css` and `adapt/` are untouched. Branch: `feat/richer-speaker-profile`.

## Rules dropped, with reasons

1. `.s30.phone .me-out{background:var(--surface)}`, from all six phone Me files. The filled Sign out button at the end of Me is gone (owner decision 6). The icon button beside the email takes `.btn.me-out{margin:-14px 0 -14px -6px;color:var(--ink-2)}`.
2. `.s30:not(.phone) .me-out{align-self:flex-start;background:var(--surface)}`, from `desk-me.css`. Same reason.
3. `@container (max-width: 900px){.s30:not(.phone) .me-out{align-self:stretch}}`, from `desk-me.css`. Same reason.

Changed by the boards (kept with the board's values):
- `.me-kv`: the 96px label column grid becomes the label above the value (`display:flex;flex-direction:column;gap:2px`), as approved in owner decision 8.
- `@container (min-width: 901px)` `.me-page` and `.ob-page`: `min-height:900px` becomes `min-height:100vh`.

Scope narrowed, not dropped: the desk onboarding files were plain `.s30`, so their `.ob-*` rules also reached phone roots. They are now `.s30:not(.phone)`. No phone markup uses `.ob-*`: every `ob-page`, `ob-main`, `ob-cols`, `ob-head` and `ob-title` sits in an `s30 only-desk` root, and `ob-top` and `ob-step` come only from `SetupTop`, which renders only in desk roots. The scope adds one class of specificity. `motion.css` only animates these selectors (animation, transition, filter, scale, translate), and no `adapt/` rule targets them. The plain `.ob-*` rules left in `desk-onb-check*.css` carry the same values. Nothing changes.

## Left out of the new files

- **Frame:**
  - `body{margin:0}` (every board).
  - `.s30.phone{min-height:100vh}` (MeProfile, OnbAboutPicks, OnbGoalMore, OnbSetupStyle). It would override `app.css`'s `100dvh`.
  - `.s30.phone.is-sheet{height:100vh;min-height:0;overflow:hidden}` (MeProfile) and `.s30 .me-page.is-sheet{height:100vh;min-height:0;overflow:hidden}` (DeskMeProfile). These clip the board to its frame so the kit's `position:absolute` overlay covers it. `app.css` already makes `.confirm` `position:fixed` over the viewport.
- **Language:** none. The section uses only shared classes (`me-sec`, `me-h`, `card`, `seg`), so no rule belongs to it alone.
- **Danger zone:**
  - `.s30 .btn.me-del{background:color-mix(in srgb, var(--rec) 12%, transparent);color:var(--rec-text)}` (both boards).
  - `.s30 .me-sec > .me-del{align-self:flex-start}` and, in `@container (max-width: 900px)`, `.s30 .me-sec > .me-del{align-self:stretch}` (desk).
  - The delete dialog has no other rules of its own; its `.lg-alert` and `.confirm-tile` rules are shared with the profile dialog and are kept.

## For the component work (phases 3 and 4)

- **Rows:**
  - `<div class="me-kv"><dt>…</dt><dd>…</dd></div>` now stacks the label above the value.
  - An empty row is `<dd class="me-none">Not added yet</dd>` (normal weight, `--ink-3`).
- **Chips:**
  - Audience and Goal are `<dd><ul class="me-tags"><li class="chip">…</li></ul><p>…</p></dd>`. `.me-tags .chip` wraps, unlike the kit's `nowrap` chip.
  - `.me-tags + p` puts 8px above the needs text.
  - The Other text is one more `li.chip` (owner decision 9).
- **Three lines and Show more:**
  - The clamp is `p.me-story.is-shut` (`-webkit-line-clamp:3`); removing `is-shut` opens it.
  - The toggle is `button.btn.btn-quiet.btn-sm.me-more` with `aria-controls` and `aria-expanded`.
  - The board draws it on Story only. Reusing `me-story` on the other long rows needs no new rule.
  - Phone and desk markup render together, so the `aria-controls` ids must differ per layout.
- **Email row and Sign out:**
  - The markup is `<div class="row" style="--gap: 0"><p class="caption me-mail">…</p><button class="btn btn-icon me-out" aria-label="Sign out">…</button></div>`, inside the name's `.stack`.
  - `MeSignOut` today renders `btn btn-block me-out` (phone) and `btn me-out` (desk). Those now get only the negative margins and the `--ink-2` color, so they must become `btn btn-icon me-out` with the `ic is-s` icon.
  - `motion.css`'s `main:has(> .me-out)`, `.me-grid ~ .me-out` and `.avatar + .stack > .caption` no longer match the new structure. This is already a phase 3 task.
- **Dialog:**
  - The tile is `confirm-tile pf-sheet`. `ui/dialog.tsx` accepts `tileClassName`, as the coach sheet passes `ps-sheet`.
  - The tile holds the `h2`, then `div.pf-body` (the only scrolling part: `flex:1 1 auto;min-height:0;overflow-y:auto`, with -22px/22px side margin and padding so nothing is clipped at the tile's edge), then the `.stack` with the failed line, Save and Cancel, which stay pinned.
  - The phone uses `.confirm` (bottom sheet) and desk `.confirm.is-center`. `.pf-sheet{max-height:100%}` keeps the tile inside the fixed overlay. Desk adds `max-width:640px`.
- **Text boxes:**
  - `.pf-sheet textarea.input{field-sizing:content}` applies only inside the dialog. The About step's text boxes get no such rule from its boards, so a `GrowText` reused there grows only through its script fallback.
  - The count is `p.caption.pf-count` (right-aligned), referenced by the field's `aria-describedby`.
- **Board-only classes:**
  - `.pf-body.is-end` draws the "scrolled to its end" board. The app must never set `is-end`; it would reverse the body's order.
  - `.me-top-end` is carried, unused, as it was before.
- **Picks:**
  - `.picks` and `.pick` (with `is-on` and the check `svg.ic.is-s` first) come from the kit.
  - Off picks are `--surface` on the page (About's audience), and `--track` inside a `.card` or `.fold` (kit) or a `.confirm-tile` (the new Me rules). The speaking style card is `section.card.field`.
  - The Goal step keeps single-choice `.option` tiles; seven of them need no new rule.
- **Shared rules:** `.confirm-tile .input`, `.confirm-tile .scale > :not(.is-on)`, `.appbar a.chip`, `.appbar a.chip::after`, `.appbar a.brand` and `.rt-hours` exist only in the Me files. They reach every screen of their root, such as the rename dialog and the phone app bars, as before, so they stay in `me-profile.css` and `desk-me-profile.css`.

## Decisions for the orchestrator to confirm

1. **`.ob-page` and `.me-page`: `900px` became `100vh`, as the boards draw them.** In a window, these desk pages are now at least the window's height, not 900px. A window shorter than 900px no longer scrolls past short content. Comparisons at 1440 by 900 are unaffected. Two side effects:
   - The rules are scoped by root, not by screen, so the last equal rule wins. `desk-onb-setup-style.css` loads after `desk-onb-ready.css`, so the desk Ready page also gets `100vh`, though `DeskOnbReady` still draws `900px`.
   - `app.css` uses `100dvh` for its frames; the boards use `100vh`. The two differ only where a browser bar resizes the viewport, such as on a tablet.

   Recommendation: accept both effects, which keep the setup flow consistent.
2. **NewSetup's two files are deleted.** They held no rules of their own; see "Files". Keeping them would only add plain-scope duplicates, which the scoped rules override anyway.
3. **The two desk onboarding files carry the "App only" header, as instructed.** These are `desk-onb-about-picks.css` and `desk-onb-goal-more.css`. Strictly, their `.ob-*` selectors are not shared with a phone board. The scope is correct either way; only the header's reason is loose.
