---
title: Give the web app smooth, light motion
status: done
created: 2026-12-01
branch: claude/friendly-einstein-y2swef
---

# Smooth, light motion for the web app

## Outcome

Every change a person causes or waits for moves: a press answers at once, a dialog rises and sinks, a fold
opens, a choice slides, a page cross-fades, a bar fills smoothly, and anything that waits on the network
shows that it is working. Nothing on screen jumps or freezes without a sign that the app is running.

## Decisions (owner, 2026-12-01)

1. Motion is required: the web is made for people. The audit found three moving rules in the whole app
   (`seg-thumb`, `swap`, the feedback chevron); the canvas kit has no more than the web.
2. Waiting, success and failure states use one common style that follows the design language:
   Apple-like, no borders or hairlines, little text, no explanations. A busy control shows a small activity
   indicator in place of its label; a failure that showed nothing gets the app's one error line, right above
   the action that tries again (the owner's rule of 2026-11-30).
3. Motion is smooth and light only: short fades, small slides, eased fills. No showy effects.

## Constraints

- `kit.css`, `web.css` and `screens/*.css` stay byte-for-byte copies of the canvas. Motion lives in its own
  web layer, `app/styles/motion.css`, imported last.
- No border, outline ring or hairline is introduced; states are told apart by tone, scale and opacity.
- Every motion stands still under `prefers-reduced-motion: reduce`.
- Markup and copy of the approved boards do not change, except a busy control hiding its label behind the
  spinner and the Copy button confirming a copy.

## Non-goals

- New screens, new copy explaining states, celebrations with particles or sound, count-up numbers.

## Acceptance criteria

- Buttons, links, tiles, rows, cells, tabs, chips and segments answer hover (pointer devices) and press.
- Disabled controls look disabled; busy controls show the spinner until their work or navigation ends.
- A link that navigates keeps its pressed look or spinner until the next page is in; pages cross-fade.
- Dialogs fade their scrim and rise (bottom) or scale (centre) in, and leave the same way.
- Folds open and close by height; chevrons turn smoothly everywhere.
- Every segmented control slides its thumb; switches slide their knob.
- Meters, timelines and progress bars fill smoothly instead of stepping each second.
- Errors and status lines fade in; content that swaps in place fades in.
- The studio's REC dot breathes, the record button morphs, the teleprompter word highlight fades and the
  voice wave moves every frame; the OTP caret blinks.
- Prep's script and the VietQR code show a soft placeholder while they load.
- Failures that showed nothing (Prep's script, the self-rating save, sign out, turning off reminders, the
  share image, a refused clean-up) show the error line above the action that tries again.
- `npx vitest run`, `npx tsc --noEmit` and `npm run build` pass.

## Phases

| Phase | Scope | Status |
| --- | --- | --- |
| 1 | Motion layer CSS (`app/styles/motion.css`) | done |
| 2 | Dialogs, folds, page cross-fade, pending links, sliding segments | done |
| 3 | Busy, placeholder, success and removal states in the screens | done |
| 4 | Verification in the browser, tests, typecheck, build | done |

## Verification (2026-12-01)

`npx tsc --noEmit`, `npx vitest run` (513 tests) and `npm run build` pass. In Chromium against the dev server
with the seeded accounts: tab and view changes run a view transition and mark the tapped link pending; the
Plan/Progress/Takes thumb starts where the last page left it and slides; dialogs rise, a replacing dialog keeps
the scrim still, and a closing one leaves a copy that fades and removes itself; folds ease from 72 to 153 px
and back; the switch knob slides; Prep breathes while its script is written and shows the error line with
Try again when writing fails; with reduced motion, dialogs open in 1 ms and leave no copy; no console errors
beyond the offline AI's 503s.

## Deploy (2026-12-01)

The owner asked to deploy and to deploy every push to main from now on ("deploy lên 30s.dantech.app đi, cho
tự động, push lên master / main là tự deploy").

- **Merge.** Main's PR #9 (five fixes from 2026-11-29 that this branch lacked) is merged onto the journeys
  model; 537 tests pass.
- **Automatic deploy.** `.github/workflows/deploy.yml` deploys every push to main. It needs the repository
  secret `CLOUDFLARE_API_TOKEN`, which this session cannot set (the proxy refuses the Actions secrets API);
  README, "Deploy", says how to create it.
- **This deploy, by hand from the session.**
  - D1: no migration was pending.
  - App: version `c428d62b-9ec1-4f9d-84b6-142677f23605` serves both addresses with its nine secrets;
    the version before is `1a4c8b6e-88a5-42a0-b69c-67aa53186cee`.
  - Reminder worker: version `89d57400-13b4-404e-aa69-ce5dadd46ef7`; the version before is
    `b6ea80b1-25d9-473c-b85c-7a267fb97ce3`.
  - Assets went up as last time: staged in a temporary R2 bucket (deleted), uploaded under the CLI's hashes
    from the Cloudflare MCP sandbox, then `vinext-cloudflare deploy --skip-build`. The cf and wrangler CLIs
    reach the API through the session's proxy only with `NODE_USE_ENV_PROXY=1`. The sandbox reads a JSON
    object back as data, so `vinext-client-entry-manifest.json` went up re-serialised; vinext skips that
    build file and never serves it.
  - Checks: `/`, `/login` and `/pricing` answer 200, `/today` sends a visitor to sign in, an unknown page
    answers 404, the CSS and two JS chunks match the build byte for byte and carry their types.

## Arrival pass (2026-12-01)

The owner found the first pass too faint ("Hiệu ứng chuyển trang 0.3S fade khó thấy, nhưng hiệu ứng enter page
thì phải có chứ!"; effects must sell Pro). Added: every page's main blocks and the landing hero arrive in
order; the landing stage grows in and plays a take (REC clock, teleprompter word by word, flowing wave);
same-page section links glide; marketing blocks rise into view; tiles lift under the pointer; the tab bar and
top bar keep one highlight that slides between pages; figures count up. Deployed by hand as version
`a2d776fd-5e92-40ff-8139-9d199170cdda` (before it, `c428d62b-9ec1-4f9d-84b6-142677f23605`); checked on the live
site: the hero arrives in order, 31 blocks wait to reveal, the stage plays, a section link glides.

## App pass (2026-12-01)

The owner asked for the same care inside the app ("làm tiếp hiệu ứng cho các màn trong app"). Added: rows,
tiles, figures, choices and the plan's days follow one another in, and day strips ripple; cards, rows and take
tiles below the window rise in as they scroll into view, with their charts drawing only then; chart bars rise
in turn, the pace dot glides, timeline marks land one by one; the arriving tab bounces; Today's day breathes;
a new script comes in by paragraph; the AI coach's writing shimmers; a save fills its button (which keeps its
tone instead of the disabled dim); a day done draws its check; the ways to Pro catch the light; a finished
journey gets a short burst of confetti. Deployed by hand as version `51f8526b-d7d8-453b-8815-c03965577711`
(before it, `a2d776fd-5e92-40ff-8139-9d199170cdda`).

## Studio, Review and Feedback pass (2026-12-01)

The owner asked for the same in the three session screens ("làm tiếp hiệu ứng cho Studio, Review và Feedback").
Added: a count of three drawn large on the camera before each take, including retakes (a change to the flow:
recording now starts three seconds after the camera opens; the REC dot waits for the take); the clock rolls
the digit that changes; the teleprompter's last line fades at the window's edge; mirroring flips the text over;
the take lands on Review and its save swaps in; on Feedback the coach's words come into focus one after
another, the moments follow one another in and the pace gauge's target band opens. Checked in Chromium with
its fake camera and microphone: count 3, 2, 1, then recording, stop, Review, and a ready Feedback. Deployed by
hand as version `8b53094e-c74d-40a1-8e00-c204b0fc95d9` (before it, `51f8526b-d7d8-453b-8815-c03965577711`).

## Sign-in and setup pass (2026-12-01)

The owner asked for the same in onboarding and sign-in ("làm tiếp hiệu ứng cho các màn onboarding và login").
Added: a field's focus ring settles in; each typed code digit pops its box, a code being checked ripples along
the boxes and a refused code shakes the row; a goal taken springs its circle (so does a self-rating answer);
the setup action rolls in its new number of days; a passed device test lands and draws its check, and the
journey being written shimmers; on Ready the name comes into focus word by word, the plan sheet ripples in
and "Record Day 1" catches the light. Checked on the dev server with the code requests answered by the test
(a refused code shakes) and Chromium's fake camera on the device check. Deployed by hand as version
`9267780c-1001-466f-ab32-254c6b548426` (before it, `8b53094e-c74d-40a1-8e00-c204b0fc95d9`).

## Me, Pro and VietQR pass (2026-12-01)

The owner asked for the same in Me, Pro and VietQR ("làm tiếp hiệu ứng cho các màn Me, Pro và VietQR"). Added:
the member's initial springs into its circle and the profile's lines follow one another in; free and Pro
compared come in row by row with the Pro column a beat later; the saving springs when yearly is chosen; the
VietQR code prints in from the top and its tile glows softly while the transfer is awaited (the code itself
stays still for the banking app); "Waiting for payment" shimmers; Copy rolls in "Copied"; a paid order draws
its check under a short burst of confetti, and "Paid" now shows for 2.2 seconds (was 0.9) before Me opens.
Checked on the dev server as a visitor from Vietnam, with the order and its checks answered by the test.
Deployed by hand as version `e1044c83-c30b-4abe-bc37-49784e1132ea` (before it,
`9267780c-1001-466f-ab32-254c6b548426`).

## Journeys and the day pass (2026-12-01)

The owner asked for the same in Journeys and the day ("làm tiếp hiệu ứng cho các màn Journeys và Day detail").
Added: each journey's card follows the one above it in and its bar fills once the card has landed; on a large
screen one ink pill slides to the journey picked, at the click rather than when its page is in; today's row
nudges toward its take now and then; take tiles follow one another in and, under a pointer, a take's picture
leans in; on the day the take opened lands, the other takes rise in as rows, a cleaned copy's switch springs in
and the player fades in. Fixed on the way: the scroll reveal adds classes, which broke the take tiles' suffix
selector (`[class$="-take"]`), so a revealed tile rose a second time right after the first; tiles are now named
by class. Checked on the dev server at both sizes, with the next journey's page held back 1.5 s (the pill moves
within 250 ms). Deployed by hand as version `67e8c0c4-0fd5-4ffe-8815-78db4d7111f0` (before it,
`e1044c83-c30b-4abe-bc37-49784e1132ea`).

## Today and Progress pass (2026-12-01)

The owner asked for the same in Today and Progress ("làm tiếp hiệu ứng cho màn Today và Progress"). Today: the
greeting comes into focus word by word (headings now take their words 110 ms apart, so Ready's name does too),
the journeys land one after another, the black tile of a journey that waits has a soft studio light drifting
across it and "Record Day N" catches the light now and then, and the countdown rolls in a number that changes.
Done: "Cut. Nice work" comes into focus word by word under a short burst of confetti, and turning the reminder
on rings its bell. Progress: a chart sets its first point, draws its line from it and lands its latest point at
its end, where the point breathes; a target band is drawn across from the left. Figures count up in all their
forms (2.3, 96%, 01:31; the landing's 94% and Review's length too) and also as their block scrolls into view; a
count lets go when the page rewrites its figure, and stopping one no longer writes an old figure back. Checked
on the dev server at both sizes and with reduced motion (nothing moves, no confetti); every figure ends on the
server's text. Deployed by hand as version `da742c96-708a-4da9-bc95-e3694e82d4df` (before it,
`67e8c0c4-0fd5-4ffe-8815-78db4d7111f0`); on the live landing the 94% counts up as its block comes into view.

## Automatic deploy (2026-12-01)

The owner added the repository secret `CLOUDFLARE_API_TOKEN`. The workflow's first run with it (run
46598426945, started by hand at 07:26 UTC on `b208d5d`) passed every step in about 70 seconds: tests, migrations
(none pending), the app deployed as version `aa27999f-0fd8-4f58-871f-3bf0e1931c12` and the reminder worker as
`39e66051-6a2c-47d2-95bd-330fd085dea0`, then the site check. The app keeps its nine secrets and the reminder
worker its 15-minute schedule; the live CSS is the same file as the hand-made build. Every push to main now
deploys by itself; README keeps the hand route for a network that rewrites the Cloudflare API's Authorization
header.

## Prep pass (2026-12-01)

The owner asked for the same in Prep ("làm tiếp hiệu ứng cho màn Prep"). The day's title comes into focus word
by word (headings now take 100 ms a word, and a long title is in within a second); today's skill and yesterday's
coach note follow one another in and the coach's words come into focus; while the AI writes, a light runs along
the placeholder lines one after another; the script card eases to the height of what comes in instead of
jumping (`useHeightGlide`), the paragraphs come into focus one by one and the chips pop in; a rewrite lets the
old script step back until the new one comes in, and the new word count rolls in; Record catches the light only
once there is a script; the chosen recording mode springs its icon and the phone's dock rises in. A day that
opens at midnight gets the studio light on its tile, a shackle that drops shut and the Record sheen. Checked on
the dev server at both sizes with the script requests answered by the test (writing, arrival, rewrite) and with
reduced motion. Shipped by pushing to main, which the Deploy workflow publishes.

## Studio pass (2026-12-01)

The owner asked for the same in the Studio ("làm tiếp hiệu ứng cho màn Studio"). The studio settles in like a
camera: the top controls drop into place, the deck rises and the large screen's rail follows in. The camera is
dimmed while it counts and brightens as the take starts; the REC dot pops on, the stop button glows red in time
with it and the "Following your voice" microphone breathes. A word just read settles back into the read part; at
the take's length the bar glows once and "/ 01:30" lights up. Pause text keeps a pressed tone, the settings'
values roll in and a new text size eases in. Without a camera, the line across the camera draws itself. Fixed on
the way: the REC dot showed live while the camera opened, before the count; the studio now gets `recording` from
the recorder. Checked on the dev server at both sizes with Chromium's fake camera and microphone (the page's
clock moved on to reach the take's length, a refused camera for the blocked board) and with reduced motion.
Shipped by pushing to main, which the Deploy workflow publishes.

## Review pass (2026-12-01)

The owner asked for the same in Review ("làm tiếp hiệu ứng cho màn Review"). The take lands, then its "Not saved"
chip drops in; the length fills its bar as its figure counts up, the target mark pops in and its time follows; the
play button springs back in when the take pauses or ends (also on the day's takes), and the scrubber rolls the
digit that changes; "Save this take" catches the light now and then; while the take saves, the phone's dock eases
to its new height (`useHeightGlide`), so the take grows into the room instead of jumping 30 px; a save that went
through turns the button green with "Saved" and a drawn check while the take's page loads (new `saved` state in
the recorder, no added wait); a save that did not go through shakes its sign once. Checked on the dev server at
both sizes with Chromium's fake camera and the saves answered by the test (saved, failed, storage full). Shipped
by pushing to main, which the Deploy workflow publishes.

## Feedback pass (2026-12-01)

The owner asked for the same in Feedback ("làm tiếp hiệu ứng cho màn Feedback"). Tomorrow's tip comes into focus
word by word once the coach's summary has, under the studio light; the light also falls on the tile where the
coach writes and on the way to Pro on the free result, and is now one class, `m-lit`, which Today and the locked
day use too. Each filler counted rises in as a tick and each long pause as a block, one after another (waiting
until their tile has risen into view). Opening an improvement springs its number and lights its drill; opening
the transcript marks its fillers and pauses in turn, like a highlighter. "Done for today" catches the light now
and then (not on the free result, where the way to Pro keeps the only sheen). On the free result the heading
comes into focus word by word, the length fills its bar and the target mark pops in. Checked on the dev server
with the seeded ready takes and the free result at both sizes, and with reduced motion. The writing state was
not seen in the browser: no seeded take is still being written; it carries the same `m-lit` and sheen classes.
Shipped by pushing to main, which the Deploy workflow publishes.

## Day detail pass (2026-12-01)

The owner asked for more on the day ("làm tiếp hiệu ứng cho màn Day detail"). The day's title comes into focus
word by word; the take opened brings its line, figures, coach's note and actions in one after another, its
figures popping one by one and the coach's words coming into focus; "Clean up" sparkles now and then, and while a
take is cleaned a soft light runs across its picture; Download nudges its arrow into the tray as the file leaves
(a mark the button holds for 0.7 s); the script comes into focus paragraph by paragraph as its fold opens (on a
large screen it is open, so at once). Checked on the dev server at both sizes with the clean-up answered by the
test (available, cleaning, cleaned) and a download answered as an attachment. Shipped by pushing to main, which
the Deploy workflow publishes.

## Journey complete pass (2026-12-01)

The owner asked for more on a finished journey ("làm tiếp hiệu ứng cho màn Journey complete"). The black tile is
under the studio light and its title comes into focus word by word, the journey's name kept on one line
(`RevealText` takes `start`); the days rise one after another across the journey's length (`--i` of `--n`, so 60
and 90 days take as long as 30) and the last day springs; Day 1 comes in from the left and the last day from the
right; the table goes row by row, each arrow moving on and the new figure springing in; "Make a share card"
catches the light; the burst is bigger than a day's (90 pieces, `Celebrate` takes `pieces`). Below the window
the table and the totals wait for the scroll (`m-scroll`, an opt-in to the reveal for blocks of main) and rise
with their figures counting up; found on the way and fixed: such a block played its own arrival again once the
reveal's classes went, so the reveal now leaves a lasting `data-reveal` mark. The share card preview stays
still, since Save image paints the PNG from its boxes. Checked on the dev server with the finished 30-day and
60-day journeys at both sizes and with reduced motion. Shipped by pushing to main, which the Deploy workflow
publishes.

## Share card pass (2026-12-01)

The owner asked for motion on the share card ("làm tiếp hiệu ứng cho màn Share card"). The card lands in its
sheet; its figure counts up (`countUpWithin`), its name comes into focus, the days pop in one after another across
the journey's length and the last one springs, the facts rise in turn and the line at its foot follows, all in by
1.5 s; "Save image" says "Saved" with a check; the share card page plays the same arrival. Save image paints the
card from where its boxes stand (journeys-share-image.ts), so the painter now brings the card to rest first
(`settle`: counts show their own text, animations finish), and the sheet draws its image once the card has landed
(1.5 s) instead of as it opens; a tap before then draws it at once. Checked on the dev server: an image saved
250 ms after opening is byte for byte the image saved at rest. Shipped by pushing to main, which the Deploy
workflow publishes.

## Pricing pass (2026-12-01)

The owner asked for more on Pricing ("làm tiếp hiệu ứng cho màn Pricing"). The headline comes into focus word by
word, its gray half continuing; the two plans land one after the other, Pro under the studio light (`m-lit`,
also on the landing's Pro plan); each feature comes in with its check drawing itself (`--k`), Pro's a beat after
Free's; the comparison goes row by row once the table is in view (`--r`), the Pro column answering each a beat
later. Lists and rows below the window wait for their block to rise into view. Checked on the dev server at both
sizes, signed out and as a visitor from Vietnam, and on the landing's plans. Shipped by pushing to main, which the
Deploy workflow publishes.

## Landing pass (2026-12-01)

The owner asked for more on the landing ("làm tiếp hiệu ứng cho màn Landing"). The hero's headline comes into
focus word by word, its facts follow one another in and "Start Day 1 free" catches the light; the goals share one
ink pill that slides to the goal chosen (`ActivePill`; the journey pills' rules now serve every `.w-tabs`); the REC
dot of "How it works" breathes; each week's strip ripples in as it rises into view (the app's strip ripple now
covers `.w-week`); the feedback points come in with their checks drawing themselves, beside the Tomorrow tile
under the studio light; Day 1 comes in from the left and Day 30 from the right; the final tile is under the light,
its heading comes into focus and its action catches the light. Strips, points and words in a block below the
window wait until the block has risen into view, in the app as well. Checked on the dev server at both sizes (the
pill crosses a wrapped row on a phone), the large screen's journey pills still slide, and with reduced motion
nothing waits. Shipped by pushing to main, which the Deploy workflow publishes.

## Me pass (2026-12-01)

The owner asked for more on Me ("làm tiếp hiệu ứng cho màn Me"). The member's initial lands in its circle out of
focus and sharpens, the name's words come into focus and the email follows; each value of the speaker profile comes
into focus after its label; on a large screen the profile, the reminder and the membership follow one another in and
Sign out comes last. The storage bar fills once its card is in while the amount used counts up (`m-count` joins the
figures that count). Every switch (Me, Done, setup) now stretches its knob under a finger, as on a phone, and paints
its green behind the knob as it slides. A new reminder time rolls into the time button, and a saved name or value
arrives again, alone. In the time dialog the twelve hours ripple in, and again when AM or PM is chosen; the profile
dialog's fields follow one another in. "Go Pro" catches the light across its letters now and then. Signing out, the
account steps back (a filter fade, since the arrival holds the blocks' opacity) and comes forward with the error
line if the session could not end. Checked on the dev server at both sizes, Pro and Free, with saves and a failing
and a passing sign-out (local data put back after), and with reduced motion nothing waits. Shipped by pushing to
main, which the Deploy workflow publishes.

## Onboarding pass (2026-12-01)

The owner asked for more on onboarding ("làm tiếp hiệu ứng cho màn Onboarding"). Each step's question comes into
focus word by word and its hint follows; the phone's dock rises in under the step (`m-dock`), and on a large screen
the answers follow the question in, the action last. A Continue without a goal shakes the goals, and an About answer
that holds Continue back shakes as a refused code does (`shakeStyle` in motion.ts); Continue catches the light once
it can go on, and "Create my N-day journey" always does. About's answers follow one another in, the optional ones
last. In the device check the rail and the three checks follow one another in, a light runs along the microphone's
wave while it waits for a voice and the wave springs once it hears one, the line across a missing camera draws
itself, and the titles come into focus; a journey that could not be written brings its failure in at once and the
progress comes back on "Try again". Ready has the studio light on its tile, its days now ripple in week by week
(per-week and per-day order from the markup, since its rows hold up to nine days, which the seven-day rule
misordered), the open day springs once they are in, what the AI knows comes into focus and the free line follows
Record. Checked on the dev server at both sizes with the AI's answers stubbed in the browser (failure, retry and
success; nothing written to the local database), with a blocked camera, and with reduced motion nothing waits.
Shipped by pushing to main, which the Deploy workflow publishes.

## Login pass (2026-12-02)

The owner asked for more on sign-in ("làm tiếp hiệu ứng cho màn Login"). Each step's black tile has the studio
light and its title comes into focus word by word; the field, the action and the facts follow one another in, each
fact's tick drawing itself, and "Send sign-in code" catches the light (no `m-sheen` now plays on a disabled control).
An address refused as invalid shakes its field (`shakeStyle`). On the code step "Use another email" comes in from
the side, the six boxes pop in one after another, and the resend count rolls each second. A code that goes through
turns the boxes green in a wave; the form holds that for 0.4 s before the next page opens (none under reduced
motion), since a warm page replaced it before the wave could be seen. Checked on the dev server at both sizes with
the sign-in calls answered in the browser (no code mailed): a refused address, a wrong code, a code that goes
through to Today, and with reduced motion nothing waits. Shipped by pushing to main, which the Deploy workflow
publishes.

## Pro pass (2026-12-02)

The owner asked for more on Pro ("làm tiếp hiệu ứng cho màn Pro"). Pro's headline comes into focus word by word and
the price comes into focus in its card, the VietQR price following; on a large screen the price and the actions
follow the headline in, then the comparison and the questions. In the comparison the ticks draw themselves, Free's
then Pro's, rows below the window rise in as they scroll into view (`.pr-cmp` rows joined the scroll reveal), and the
Pro column's name catches the light now and then (`m-shine`). On VietQR the headline comes into focus, the amount
follows the code, the large screen's note, status and steps follow one another, each step's number pops in, a code
that could not be made has its line drawn across it, and once paid the tile springs in a green glow while the code
steps back. Checked on the dev server at both sizes as a Free member in Vietnam (test VietQR settings in the dev
server's process only), with the order, its code and its payment answered in the browser; one recording first ran
without those answers and stored a pending order in the local database, which was deleted (the local order table
is empty again). With reduced motion nothing waits. Shipped by pushing to main, which the Deploy workflow publishes.

## Progress pass, further (2026-12-02)

The owner asked for more on Progress ("làm tiếp hiệu ứng cho màn Progress"). Each line is now drawn at a pen's pace
(`--m-pen`, 1.2 s) by a point in the accent that rides the line's own path (`ch-pen`, CSS `offset-path`) and fades as
the latest dot lands at its end; the length chart's latest bar rises with a small spring, the axes' numbers fade in
once the plot is drawn, and the tile's latest value lights up in the accent for a moment as the latest dot lands.
On the phone the two headings come into focus word by word, the AI's wave draws itself bar by bar and its heading
waits for the scroll (it joined the scroll reveal), and Free's "See Pro" catches the light (`m-shine`, which now
hides its text while pending only on buttons). Anything inside a block that waits for the scroll, icon strokes and
figures included, waits with it. Checked on the dev server at both sizes, Pro and Free, and with reduced motion
nothing waits. Shipped by pushing to main, which the Deploy workflow publishes.

## Takes pass, further (2026-12-02)

The owner asked for more on Takes ("làm tiếp hiệu ứng cho màn Takes"). Each take's picture comes into focus as its
tile arrives, as a camera finds its focus; its chip rises in after it and its length counts up (`m-count`). Week
names come into focus word by word as they scroll into view (they joined the scroll reveal). On a pointer, the
picture of the take under it lifts and a play button comes up in its middle. A journey without takes has the studio
light on its tile, its words come into focus and Record catches the light. The scroll reveal now restarts what moves
inside a block as the block rises, since those animations can begin at the first paint before the block is marked to
wait (seen on the large screen's takes and charts). Checked on the dev server at both sizes, with takes and without,
and with reduced motion nothing waits. Shipped by pushing to main, which the Deploy workflow publishes.

## Journeys pass, further (2026-12-02)

The owner asked for more on Journeys ("làm tiếp hiệu ứng cho màn Journeys"). The page's title comes into focus word
by word, and each journey's count of days recorded counts up as its track fills (`m-count`). The weeks' days now
ripple in one week after another (`--w` on the strip) and each week from its first day to its last (`--c` from the
markup, so a nine-day week, here and on the landing, keeps its order; seven-day strips without it take their place
from `nth-child`); each recorded day draws its tick once it has landed. On the phone a week card below the window
rises in as it scrolls into view, its days rippling in then (`m-scroll`). With no journey, the tile has the studio
light, its words come into focus and "New journey" catches the light. Checked on the dev server at both sizes, with
two journeys, with none, and with reduced motion nothing waits. Shipped by pushing to main, which the Deploy
workflow publishes.

## Day detail pass, further (2026-12-02)

The owner asked for more on Day detail ("làm tiếp hiệu ứng cho màn Day detail"). The open take's picture and the
other takes' thumbnails come into focus as they arrive (`m-develop`, as on Takes); the take's length and its chips'
figures count up (`m-count`), again whenever another take opens from its row (`countUpWithin` on the take's card).
Until the take is played, its play button glows softly now and then and its triangle beats with it, inviting a
tap (a first, fainter glow went unnoticed in the recordings). On a pointer, another take's row nudges its arrow down,
the way it opens. On a large screen the record action follows the day's title in, and the script follows the takes.
Checked on the dev server at both sizes, and with reduced motion nothing waits; the clean-up status check's 404 for a
take without a cleaned copy is the same as before. Shipped by pushing to main, which the Deploy workflow publishes.

## Feedback pass, further (2026-12-02)

The owner asked for more on Feedback ("làm tiếp hiệu ứng cho màn Feedback"). The AI's scan runs along the take's
timeline once, and each filler and long pause lands as the scan passes its place (`--x` on each mark, a share of the
take); the legend's counts count up (`m-count`). An improvement opened brings what happened into focus before its
drill lights up. The self-rating's questions rise in as they scroll into view (they joined the scroll reveal) and
their choices ripple in; the chosen one springs without the others playing their arrival again (each choice keeps
its arrival first in its animation list). On a large screen the actions follow the coach's summary in, and the
right column follows the player. Checked on the dev server at both sizes, with the self-rating's save answered in the
browser so the seeded take keeps its rating, and with reduced motion nothing waits; the take's media 404 and the next
script's prefetch 503 are local limits, the same as before. Shipped by pushing to main, which the Deploy workflow
publishes.

## Review pass, further (2026-12-02)

The owner asked for more on Review ("làm tiếp hiệu ứng cho màn Review"). The take just recorded comes into focus as
it lands (`m-develop`), its "Not saved" dot breathes while it waits, and its play button invites a tap now and then,
as on the day (the 9y rule now covers `.m-take`). Its length counts up as its tile appears: Review opens in place of
the studio, not as a new page, so the page's own count never reached it (`countUpWithin` on the length tile); the
note follows. "Save this take" nudges its arrow now and then, and on a pointer Retake's arrow turns as the pointer
reaches it. Checked on the dev server at both sizes with Chromium's fake camera and every write answered by the
script, and with reduced motion nothing waits. Shipped by pushing to main, which the Deploy workflow publishes.

## Unsubscribe and not found pass (2026-12-02)

The owner asked for motion on the last two screens without a pass of their own ("làm tiếp hiệu ứng cho màn
Unsubscribe và 404"). Each page's black tile has the studio light (`m-lit`) and its title comes into focus word by
word (`RevealText`). On a missing page the way home catches the light (`m-sheen`); "Turn off reminders" does not, so
nothing invites it, and a failed try keeps the error line's rise. Once reminders are off, a light shines over the
tile once and goes out (`m-dim`) as its words come into focus; a first version faded the usual faint studio light and
went unnoticed on the small tile, so the light now sits over the middle of the tile, brighter, before it fades.
Checked on the dev server at both sizes, signed out and signed in (the way home reads "Go to 30speaks.app" or "Go to
Today"), with the unsubscribe request answered in the browser so no account's reminders changed, and with reduced
motion the light is already out and the words already in; the missing page's own 404 status is the console's only
error, as expected. Shipped by pushing to main, which the Deploy workflow publishes.

## Consistency pass (2026-12-02)

The owner asked to go over all the motion so that it is even ("rà lại toàn bộ hiệu ứng cho đồng đều", in rhythm
and in strength), and answered the open questions: no pause after the right sign-in code, confetti every day (as
it already was), the coach's wait made easier where that helps, nothing yet for Share on iOS, and no glint on
"Turn off reminders".

Pass by pass, each kind of motion had drifted to several values: a row following in took .45 s to .7 s, siblings
followed 40 to 140 ms apart, a dot breathed at 1.6, 1.8, 2 or 2.4 s, an invitation came round every 2.4, 3.2, 3.6 or
5 s, a running light took 1.4 or 1.8 s, a bar filled in .8 to 1.1 s, focus started 6 or 8 px out, and a lift or a
nudge went 2 to 6 px. `motion.css` now holds one token per kind (section 1) and every rule uses them:

| Kind | Value |
|---|---|
| A block, a tile or a take lands | `--m-block` .8 s |
| A row, field, fact, caption or column follows | `--m-item` .6 s |
| A dot, chip, cell or choice springs | `--m-pop` .45 s |
| Words, a figure or a letter come into focus | `--m-focus` .7 s |
| A tick draws itself / a large check or a line across | `--m-draw` .5 s / `--m-line` .7 s |
| A bar fills (its figure counts up as long, `motion.ts`) | `--m-fill` 1 s |
| The first part after its block / siblings / a second tile or column | `--m-after` .12 s / `--m-step` 60 ms / `--m-pair` 120 ms |
| Cells rippling / a heading's words | `--m-tick` 40 ms / `--m-word` 90 ms |
| An invitation (glint, nudge, glow, sparkle) | every `--m-again` 5 s, first at `--m-first` 1.4 s |
| A dot breathing while work goes on / where something waits | `--m-pulse` 1.6 s / `--m-wait` 2.4 s |
| A light running across work in progress | `--m-run` 1.8 s |

Every invitation now moves at the start of its cycle, so they come round together instead of at four rhythms.
The distances are even as well: a block rises 24 px (the scroll reveal rose 36 px), a row 14 px, a side comes in
28 px (the landing's Day 1 and Day 30 came 40 px), a tile lifts 4 px toward a pointer (marketing tiles lifted
6 px), an arrow nudges 3 px, focus starts 8 px out and a spring peaks 22% larger. Choreographies of their own keep
their timing: the chart's pen, the AI's scan, the countdown, the confetti, and the share card, still in by 1.5 s.

Found on the way: a script being rewritten on Prep dropped to its dim at once, since its arrival's fill holds its
opacity; it now steps back through a filter over .5 s, as the account does while signing out.

The coach's wait: the line's light crossed it about every 1.3 s (its gradient repeated), busy beside the bar's own
light and the counting clock. It now runs one pass every 1.8 s together with the bar's light, so the tile rests
between passes, and the take's play button invites listening back now and then (`m-replay`), as on the day,
giving the wait something to do. A take in the seed that has no analysis yet showed the state, its request held
open in the browser, so no data had to be added.

Sign-in: the code's boxes still turn green, and the next page now opens at once (`login-form.tsx`).

Checked on the dev server: every animation, delay, transition and timing property of the layer, applied in the
browser with its tokens filled in (385 declarations, none dropped); the earlier probes of every screen re-run at
both sizes and with reduced motion (VietQR with its local test settings), with no new console errors (the
clean-up status 404, the take's media 404, the next script's prefetch 503 and the stubbed sign-out failure are as
before); and a tour of the main screens recorded at both sizes. Shipped by pushing to main, which the Deploy
workflow publishes.
