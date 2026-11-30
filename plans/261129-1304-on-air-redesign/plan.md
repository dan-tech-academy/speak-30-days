# Speak 30 Days — redesign

Status: redrawn for several journeys at once, without a streak or rest days, with an empty state, journey actions behind a three-dot button and a view of every take (owner, 2026-11-30), approved by the owner on 2026-11-30 with 63 more boards (canvas version 37) and applied to the web app (plan `261130-0605-port-redesign-to-web`); the self-rating is built on every take's feedback, and the 19 boards for the owner's later answers are approved and built (version 40). · Branch: `claude/friendly-einstein-y2swef` · Started 2026-11-29
Canvas: https://claude.ai/artifact/UEr6Hr8uNeLaxPmEvbQRsn (private to the owner)

## Outcome

A completely new UI, UX and content design for Speak 30 Days, presented on a design canvas for the owner to accept before any of it is applied to the web app. The design may drop, merge or add features when that serves the user better.

## Owner decisions (interview, 2026-11-29)

- **Audience**: all four groups at once. Working people building a personal brand, new creators, people practising spoken English, and people who are nervous in meetings, interviews and presentations.
- **Problems to solve thoroughly**: all four. Too long before the first take; the daily loop spans three pages; the Free plan gives no reason to return; feedback is wordy and detached from the video.
- **Features to add**: progress without AI for Free (streak calendar, duration against 90 seconds, a three-question self-check), rest days that keep the streak (2 per plan), a day 1 → day 30 share card (numbers only). **Not chosen**: speaking from bullet points; scripts stay verbatim.
- **Look**: first "Lên sóng" (camera as hero), then rejected in review the same day: one typeface (Be Vietnam Pro), no hairlines, a clean modern look in the manner of Apple's interfaces.
- **Review of the second look (comments on the canvas and one message, 2026-11-29)**: the product is English only and Vietnamese is no longer supported; no eyebrows; no over-explaining; no dot separators; one path on the marketing pages; two exact strings. The rules are written out under "Copy and layout rules".
- **Answers on 2026-11-30**: VietQR is offered only to visitors on a Vietnam IP and everyone else sees dollar prices only, with card payments through Polar; a streak starts with a choice of days (30, 60 or 90), take length (60, 90 or 120 seconds), script language and a free-text focus for the AI; the sample persona is Dan, a software engineer training to become an influencer; the share card carries the placeholder domain 30speaks.app; the landing page shows a mock of the day 1 and day 30 footage until real footage replaces it.
- **Withdrawn on 2026-11-30**: the streak and the rest days. The owner: a person who forgets a day records it later, at any time, and the product has no streak rule. On the same day the owner renamed two headings on the feedback screen ("Your Stats", "Improvements"), removed its "What worked" block and ruled that no tile is taller than its content. See "No streak, no rest days".
- **Asked on 2026-11-30**: what a person with no journey sees, and that a journey can be deleted from the list itself. See "Empty state and deleting a journey".
- **Asked on 2026-11-30, later**: a screen that shows every video recorded for one journey; the two thumbnails in the journey's progress go. See "Takes of a journey".
- **Confirmed on 2026-11-30**: the plan options (days, take length) are open to Free and Pro alike, because Pro only adds the AI features and a larger quota; the time zone is detected, not asked during setup; the landing page headlines are short and go straight to the point.
- **Brand (comment on the canvas, 2026-11-30)**: the wordmark is "30speaks.app" in place of "Speak 30 Days" on every artboard: app bars, navigation, footers, mail sender and subject, the share card. The red dot before it stays. The share card no longer repeats the domain in its corner, since the wordmark is the domain. The repository, the plan folder and this plan keep the working name Speak 30 Days.
- **Buttons (comment on the canvas, 2026-11-30)**: an action button never repeats a price; the price is stated once, above it.
- **Motion (comment on the canvas, 2026-11-30)**: a switch animates. The thumb of a segmented control slides to the new choice, and content that depends on it swaps in place: the outgoing value slides away and fades while the new one slides in. Drawn on the period switch of `Pricing` and `Pro` (price, period, VietQR line, terms) and on the two switches of `OnbSetup`. The kit classes are `seg is-slide` with a `seg-thumb`, and `swap`; both stand still under `prefers-reduced-motion`.
- Kept without asking: the prices and Free/Pro packaging decided on 2026-11-29 (`docs/business-model.md`), phone first. The earlier "Vietnamese first" is superseded by the English-only decision.

## Constraints

- Everything drawn must be buildable on the current stack (vinext on Workers, D1, R2, Workers AI Whisper, Claude) with additive migrations only.
- No fabricated testimonials, user counts or reviews. Missing facts are visible placeholders in square brackets.
- Prices and packaging come from `lib/billing/plans.ts`; the design does not change them. Recording clean-up is listed only when the media stack is enabled.
- The product and the canvas are English only.
- Text contrast at least 4.5:1; touch targets at least 44px; no emoji as UI; no fake status bars.
- One typeface and no borders or hairlines anywhere (owner's rules).
- The look is original work in a clean modern manner; no Apple trademark, typeface, icon set or product screen is copied.

## Non-goals

- Applying the design to the web app before sign-off.
- Speaking from bullet points, social or community features, native apps, payment-provider changes.

## Acceptance criteria

1. Every screen of the product has an artboard: sign-in, onboarding, the daily session, the Free result, completion, share card, journeys, journey plan, progress, day detail, account, upgrade, VietQR, landing (desktop and phone), pricing, four desktop screens, the system sheet and the emails.
2. The first take is reachable after sign-in, one goal tap, three short answers and one setup screen; the AI wait is used for a camera and microphone check.
3. The daily session is one continuous flow: prepare → on air → review → feedback, with no tab bar and no page hopping.
4. A Free account has something to see and a reason to return every day without AI.
5. AI feedback leads with one thing to do tomorrow, pins fillers and long pauses to the timeline, and folds the rest.
6. Each artboard renders locally without errors or horizontal overflow, loads Be Vietnam Pro only and draws no border or hairline.
7. No artboard carries Vietnamese text, an eyebrow, a dot separator, a second path beside a main marketing action, or copy that fails the over-explaining rule.

## Design language

The first look ("Lên sóng": warm charcoal, signal red, a condensed display face, a mono face, hairlines and viewfinder marks) was rejected by the owner on 2026-11-29. Content, flows and features stood; the look was redone under three rules.

**Owner's rules.**
1. One typeface on the whole product: Be Vietnam Pro.
2. Rounded corners are welcome; borders and hairlines are not. No border, outline, divider, ruled row, decorative underline, dashed box or corner mark.
3. A clean, modern look and palette in the manner of Apple's interfaces.

**How it is built.** Surfaces are told apart by tone, spacing and soft shadow, never by a line. App screens are a light gray page with white tiles; marketing pages are white with light gray tiles and alternate with gray and black bands; recording and watching happen in a black room. Tiles have radii of 24 to 32px, buttons are pills, the tab bar is a floating capsule, inputs are filled, lists are separate tiles with a 2px gap, charts carry no grid or axis lines.

**Tokens** live in `project/kit.css` on the canvas (class `.s30`; `.is-white` for white pages, `.is-gray` for gray bands, `.is-studio` for the black room).

| Role | Light | Black room |
|---|---|---|
| bg / surface | `#F5F5F7` / `#FFFFFF` (swapped on white pages) | `#000000` / `#1C1C1E` |
| ink / ink-2 / ink-3 | `#1D1D1F` / `#424245` / `#68686D` | `#F5F5F7` / `#C7C7CC` / `#A1A1A6` |
| tonal fill (`--track`) | ink at 6% | white at 12% |
| accent fill (white text on it) / accent as text | `#0071E3` / `#0066CC` | `#0071E3` / `#5AAEFF` |
| recording dot and button / red as text | `#FF3B30` / `#C00010` | `#FF453A` / `#FF7B74` |
| switch on | `#34C759` | `#34C759` |
| data-1 fillers / data-2 pauses | `#E8590C` / `#5E5CE6` | `#EA7A2A` / `#7D7AFF` |

Both data pairs pass the dataviz validator on every surface they sit on. Every text pair is at least 4.5:1, measured on the rendered artboards; the red and the dark blue used as text were adjusted for that (a red REC chip and a blue chip pass on all three surfaces of their set).

**Type.** Be Vietnam Pro only, weights 400 to 700. Titles are bold with tight tracking (34 / 27 / 21px on the phone, up to 88px on the landing page); text is 16px; labels are 12.5px semibold in sentence case. The face has no tabular figures (measured: "11:11" is 27.7px wide and "00:00" 43.2px at 14px semibold), so a clock that counts puts each digit in an equal cell 0.72em wide (`.digits` in the kit); static times and numbers are set normally.

**Colour meaning.** Blue is the one accent: the main action of a screen, links, selection and today. Black is the strong neutral button and a recorded day. Red is reserved for recording: the dot, the record button and the REC chip, never text on a fill. Green appears only on a switch that is on.

**Where a ring survives.** Nothing on the canvas draws an outline: the code box being typed in is a tinted fill with a caret, a selected option is a tinted tile, the record button is a solid white disc with a red core, and a chart's target is a soft filled track like the meter and gauge tracks. The one ring left in the kit is the keyboard focus indicator (`:focus-visible`), which appears only while someone moves through the page with the keyboard and is required for them to see where they are.

**Voice.** A calm crew member talking to the presenter. Short sentences, concrete numbers, no hype. The app says "you"; scripts say "I".

| Term | Use |
|---|---|
| record | the main action ("Record Day 9") and the second session step |
| take | one recording of a day |
| script | the text of the day; the teleprompter scrolls it |
| AI coach, "Coach" | the voice of the feedback ("Coach: hold a full beat after your opening line.") |
| filler words, long pauses, on script, pace | the four measures; pace is in wpm (words per minute) |
| Today, Journeys, Me | the three tabs |
| Prep, Record, Review, Feedback | the four session steps |

Formats: dates "Nov 28" and "Dec 29, 2026"; clock "8:00 PM"; durations "01:28"; decimals with a point ("2.7"); prices "$99" and "2,499,000₫"; day numbers without a leading zero ("Day 9", "Day 9 of 30"); quoted words in typographic quotes (“um”).

## Information architecture

Three tabs: **Today**, **Journey**, **Me**. Journey merges the old plan grid, Library and Progress (they overlapped: both showed day 1 against the latest take).

The daily session is a full-screen flow with a four-step rundown and no tab bar: **Prep** (script, today's skill, yesterday's coach note, video or audio), **Record** (studio), **Review** (keep or retake), **Feedback** (AI result, or the self-rating on Free). It ends on the Today tab in its done state.

Onboarding: sign in, goal (one tap), about you (three short answers, or paste from your AI), language and reminder, camera and microphone check while the plan is written, plan ready, day 1. The eleven-field profile review becomes a three-line summary with an edit link.

## Copy and layout rules (owner's review, round 3)

Seven instructions from the owner on 2026-11-29. Each applies to every artboard.

1. **English only.** Every string on every artboard is English. Vietnamese is no longer supported: there is no language switch and no Vietnamese sample content.
2. **No eyebrows.** No small line (a label, caption, chip, date, status or step name) sits above a headline, or as the first line of a tile above its title. Information the screen needs moves into the headline, after it, or into the app bar or session bar; the rest is deleted. The name of a group above tiles or a list is a real heading (`title`, 17px semibold in ink), never a small gray label. In a stat tile the value comes first and its name follows. Form field labels, table column headers, chart titles, chips on the camera, the session steps and tab labels are not eyebrows.
3. **No over-explaining.** A block states its value or its action in a headline. A supporting line is allowed only when it gives a fact the person needs to decide or act (a price, a time, a limit, what happens to their data, something that cannot be undone), and it is one short sentence. Deleted: lead paragraphs that restate or elaborate the headline, captions that explain how the interface works, reassurance, descriptions of what the system is doing, tips, second sentences in tiles and option sub-lines. Nothing new is written to replace what is removed.
4. **No dot separators.** The characters "·" and "•" never separate two pieces of text, in copy or in accessibility labels. Two facts are two elements with space between them, or one phrase with a comma or a colon; the second fact is dropped when it is not needed.
5. **One path.** Next to a main action on the marketing pages there is no second link or button leading somewhere else. Navigation and the two payment methods are not second paths.
6. **Hero fact.** The third fact under the landing page's main action reads "Record yourself".
7. **Pricing comparison.** The comparison block on the pricing page is headed "Pro helps you be Pro" and carries no lead.
8. **Tiles keep their own height** (owner, 2026-11-30). A tile is as tall as its content. Nothing is stretched to fill a row or a screen, and no card is left tall and empty in the middle.

## Sample content (use exactly these values)

One persona and one moment in time across every artboard, so the screens read as one account.

**Persona.** Dan, a software engineer of 8 years, training to become a tech influencer. Audience: developers who want to learn faster and build in public. Goal: a personal brand and tech videos. Email dan@example.com. Time zone Asia/Ho Chi Minh. His plan: 30 days, 90-second takes, English, with the focus "Explaining code on camera without sounding like a tutorial."

**Now.** The plan started on Nov 21, 2026. Today is Sunday, Nov 29: day 9 of 30, 8 days recorded, 12 takes, 17 minutes on camera. Reminder at 8:00 PM. Pro until Dec 29, 2026; storage 312 MB of 50 GB.

**Weeks.** Week 1: Introduce yourself (days 1 to 7). Week 2: Tell a story (8 to 14). Week 3: Take a stand (15 to 21). Week 4: Persuade and look back (22 to 30).

**Day titles.** 1 Who I am and why I'm here. 2 A day in my work. 3 The tool I'm building, in 90 seconds. 4 Why I started posting. 5 What I'm best at and where I learned it. 6 Who I want to help. 7 The hello I'll use in every video. 8 The video I deleted after ten views. 9 The demo that broke in front of 40 developers. 10 The first time I said no to a client. 11 The code I deleted after three months. 12 The mentor who taught me to explain. 13 The night before my first launch. 14 A message from a stranger. 30 Day 1 and today: what changed.

**Skills.** Day 1: "Look at the lens and finish your first sentence." Day 8: "Open with a question." Day 9: "Build the tension in the first 15 seconds." Day 10: "Pause one beat before the turn."

**Day 9 script** (210 words, 01:30, so the target pace is 140 wpm):

> Two years ago I stood in front of forty developers, hit run on my demo, and the screen went white.
>
> I'm Dan, a software engineer. That night was my first talk at a meetup, about a tool I had built for eight months.
>
> I had rehearsed every line. I knew every slide and every command. But I had never rehearsed for the moment it all breaks.
>
> I hit run again. Still white. Thirty seconds of silence. I could hear the ceiling fan. Someone in the front row asked, “Did you try turning it off and on again?”
>
> The whole room laughed. And I laughed with them.
>
> I closed the laptop and told them why I built the tool, and what I got wrong along the way. I told them about the three rewrites nobody saw. No slides. No demo.
>
> By the end, twelve people asked for the repo. More than any smooth talk since. Some stayed until the lights went off.
>
> That night taught me more than eight months of writing code. People don't remember how smoothly your demo ran. They remember what you said when it didn't.
>
> Next time everything breaks in front of a crowd, don't apologize for more than three seconds. Tell them why you're standing there.

**Day 9, take 1 (AI result).** Length 01:28. Pace 150 wpm against a target of 140: on target (the gauge dot stays at 58.6%, the zone at 37.5% with a width of 25%). Filler words 4 (2.7 a minute; yesterday 2.0). Long pauses 1 (2.1 s). On script 94%.
Moments on the 88-second timeline (positions 3.4%, 18.2%, 43.2% with a width of 2.4%, 59.1%, 73.9%): 00:03 “um” before “forty”; 00:16 “uh” before “eight months”; 00:38 a 2.1 s pause after “the ceiling fan”; 00:52 “um” mid-sentence; 01:05 “uh” before “twelve”.
Summary: "You tell the story in pictures and hold the pace in the second half."
One thing for tomorrow: "Tomorrow: take a breath before every number instead of saying “um”."
Three fixes (title, what happened, drill):
1. “Um” before numbers. "Three of four fillers fall right before a number: “um forty”, “uh eight months”, “uh twelve”." Drill: "Underline every number. Read the three number sentences twice, breathing in before the number."
2. A 2.1 s pause mid-paragraph. "After “the ceiling fan” you stopped for 2.1 seconds." Drill: "Read those two sentences together three times, eyes half a line ahead."
3. The closing line was skipped. "You skipped “don't apologize for more than three seconds”." Drill: "Read the last paragraph twice before you record."

**Day 8 (yesterday).** Two takes on Nov 28: take 1 01:38 at 8:06 PM; take 2 01:31 at 8:14 PM with 152 wpm, 3 fillers, 96% on script. Its note for the next day: "Hold a full beat after your opening line."

**Day 1.** 01:52, 121 wpm (14% slow), 9 fillers (4.8 a minute), 5 long pauses, 88% on script.

**Series, days 1 to 9.** Filler words a minute 4.8, 4.1, 4.4, 3.6, 3.2, 3.5, 2.9, 2.0, 2.7. Pace 121, 130, 137, 138, 143, 149, 147, 152, 150 (target 140). Long pauses 5, 4, 4, 3, 2, 3, 2, 1, 1. On script 88, 90, 91, 93, 92, 95, 95, 96, 94. Self-rated confidence (1 to 5) 2, 2, 3, 3, 3, 4, 3, 4, 4. Length 01:52, 01:44, 01:39, 01:38, 01:35, 01:30, 01:32, 01:31, 01:28.
On the phone pace chart (y = 80 − (wpm − 100) × 0.7): points 40,65.3 49.59,59 59.17,54.1 68.76,53.4 78.34,49.9 87.93,45.7 97.52,47.1 107.1,43.6 116.69,45; the target track sits at y 49 to 55.

**Day 30 (completion).** 30/30 days, 37 takes, 44 minutes on camera. Filler words 4.8 → 1.2 a minute; pace 14% slow → on target; long pauses 5 → 1; confidence 2 → 4; day 30 take 01:29.

**Prices.** Everyone sees dollar prices: Pro is $19 a month or $99 a year (save 57%), paid by card through Polar; it renews and can be cancelled any time. A visitor on a Vietnam IP also gets a second action, VietQR, at 500,000₫ a month or 2,499,000₫ a year; it is prepaid, never renews, and periods stack. Free is $0: the whole plan and daily scripts, the voice-following teleprompter, video or audio, AI feedback on the first take, self-rating and basic progress, the share card, reminders, 1 GB. Pro adds AI feedback on every take with the marked timeline, three fixes with drills, full progress charts and 50 GB.
Comparison rows (Free, Pro): "A script every day for 30, 60 or 90 days" (Yes, Yes); "Voice-following teleprompter, video or audio" (Yes, Yes); "Self-rating after every take" (Yes, Yes); "AI coach feedback" (First take, Every take); "Timeline marked with fillers and pauses" (First take, Every take); "Progress charts from AI measurements" (Day 1 only, Every day); "Storage" (1 GB, 50 GB).

## Screens

Phone artboards are 390 wide; the height is the viewport (844) or the content. `Main.dc.html` is the reference for structure, head lines, class use and for how little copy a screen carries. The strings below are the copy; nothing is added around them.

Later sections replace parts of these entries: "Several journeys at once" and "No streak, no rest days". Where they differ, the later section is the one to build.

### Start

- **01 `Login`** (interactive, two states). Email step: a black tile with the title "Day 1 starts with an email."; field "Email" holding dan@example.com; main action "Send sign-in code"; three facts with checks: "A plan written for you", "AI feedback on your first take, free", "Private recordings, only you can watch". Code step: back link "Use another email"; title "Check your inbox."; one line "We sent a 6-digit code to dan@example.com. It is valid for 10 minutes."; field "Sign-in code" with six boxes (4, 8, 1, 9 typed, the fifth active); main action "Confirm and continue"; quiet "Resend in 24 seconds".
- **02 `OnbGoal`** (interactive). Three step bars "Goal", "About you", "Schedule"; "Step 1 of 3" beside the brand. Title "What do you want to be on camera for?"; one line "Pick one or more."; four options without sub-lines: "Build a personal brand" (selected), "Create content", "Practice spoken English", "Speak up in meetings"; dock "Continue".
- **03 `OnbAbout`**. "Step 2 of 3". Title "Tell the AI about you."; switch "Quick answers" (on) and "Paste from your AI"; three filled fields: "What should we call you?" with "Dan"; "What do you do, and what are you working on?" with "Software engineer for 8 years, training to become a tech influencer."; "Who are you talking to, and what do they need?" with "Developers who want to learn faster and build in public."; a fold "Add more (optional)" open with two empty fields: "A moment you remember" (placeholder "A failure, a turning point, a lesson.") and "A belief you hold" (placeholder "Something most people in your field get wrong."); dock "Continue".
- **04 `OnbSetup`** (interactive; also the screen behind "New plan" on `Me` and "Start a new plan" on `Complete`). "Step 3 of 3", third step named "Plan". Title "Set up your plan."; a tile with "Days" (30 on, 60, 90) and "Take length" (60 s, 90 s on, 120 s); a tile with "Script language" showing "English"; a tile with "What should the AI focus on?" holding "Explaining code on camera without sounding like a tutorial."; a row "Remind me at" with 8:00 PM and a switch (on); sticky dock "Create my 30-day plan", which follows the chosen number of days.
- **05 `OnbCheck`** (black). "The AI is writing your plan" with the counting clock 00:24 and a progress track at 40%; the camera with the teleprompter line "Hello, I'm Dan. This is my first day on camera." (first words read, one word current); a glass checklist: "Camera is on" (done), "Mic is clear" (done), "Text follows your voice" (pending); switch "Video" (on) and "Audio only"; a disabled button "Writing your plan 40%".
- **06 `OnbReady`**. "Done 3 of 3". A black tile with the title "Dan's 30 days." and the four-row mini sheet of days 1 to 30 (day 1 blue); heading "4 weeks" with four numbered rows ("Week 1: Introduce yourself" and so on); heading "First 3 days" with day 1 (today), day 2 and day 3 (locked); a tile headed "What the AI knows about you" with Work "Software engineer", Audience "Developers who build in public", Goal "Personal brand, tech videos" and the link "Edit profile"; dock "Record Day 1" with one line "Your first take gets AI feedback, free."

### Every day

- **07 `Main`** (the reference for structure, head lines and class use). Its content is the entry under "Several journeys at once".
- **08 `Prep`**. Session bar: back "Today", right "Day 9 of 30"; steps with Prep current. The day 9 title; two tiles: "Today's skill: build the tension in the first 15 seconds." and "Coach: hold a full beat after your opening line."; heading "Your script" with chips "210 words" and "01:30"; the script; quiet "Rewrite"; sticky dock: switch "Video" (on) and "Audio only", main action "Record".
- **09 `Studio`** (black, 390×844). Top: close, "REC" with the counting clock 00:44 and "/ 01:30", settings; a progress track toward 90 seconds; the teleprompter panel with "The whole room laughed. And I laughed with them. I closed the laptop and told" read, "them" current and "why I built the tool, and what I got wrong…" ahead; bottom deck: chip "Following your voice", waveform, "Pause text", the stop button, "Text size".
- **10 `Review`** (black, 390×844). Session bar "Day 9, take 1"; steps with Review current; the paused take with a play button, chip "Not saved", scrubber 00:00 to 01:28; a tile with "01:28", the track against 90 seconds and "Close to 90 seconds"; main action "Save this take"; "Retake"; one line "Unsaved takes are lost when you leave."
- **11 `Feedback`**. Session bar "Day 9, take 1"; steps with Feedback current. The summary sentence as a strong lead; a black tile with "Tomorrow: take a breath before every number instead of saying “um”."; heading "Listen back": the player, the marked timeline, a legend "Filler words 4" and "Long pauses 1", the five moments as rows; heading "Your Stats" as a 2×2 of value-first tiles: "150 wpm" with the gauge and "Pace, on target"; "4" with its marks and "Filler words, 2.7 a minute"; "1" with its mark and "Long pause, 2.1 s"; "94%" with a track and "On script"; heading "Improvements" as three folds, the first open, each with what happened as a quote and the drill in a blue tile; a closed fold "Transcript"; dock "Done for today" and "Record another take".
- **12 `Done`** (390×844). Its content is the entry under "Several journeys at once".

### Free result, completion

- **13 `FreeResult`**. Session bar "Day 2, take 1"; steps with Feedback current. Title "Saved. Rate it in 20 seconds."; three questions: "How confident were you?" (1 to 5, 3 on, ends "Very nervous" and "Very confident"), "How fluent was it?" ("Stumbled a lot", "A few slips" on, "Fluent"), "Eyes on the lens?" ("Rarely", "Sometimes", "Mostly" on); a tile with "01:44", the bar against 90 seconds and "14 seconds over 90"; a black tile with the title "You felt a few slips. The AI coach shows the exact second.", main action "Unlock the AI coach with Pro", one line "$19 a month or $99 a year." and the link "See the AI feedback from Day 1"; dock "Done for today".
- **`RestDay`** (was 14) was removed on 2026-11-30 with the streak and the rest days: a day that was not recorded simply waits, so the product has no missed-day screen.
- **15 `Complete`**. A black tile with "30/30" very large, "You recorded all 30 days." and the 30 ticks; two thumbnails ("Day 1" with "01:52", "Day 30" with "01:29") and "Watch side by side"; heading "From Day 1 to Day 30" over four rows: "Filler words a minute" 4.8 → 1.2, "Pace" 14% slow → on target, "Long pauses" 5 → 1, "Confidence (self-rated)" 2 → 4; two totals, value first: "37" takes and "44" minutes on camera; main action "Make a share card"; "Start a new plan"; tab bar.
- **16 `ShareCard`** (fixed 1080×1350, black). Brand; "30/30" at poster size; "Dan"; 30 day tiles (30 blue); three fact tiles, value first: "44 min" on camera, "4.8 → 1.2" filler words a minute, "2 → 4" confidence; and the line "90 seconds a day."; the wordmark at the top is the domain.

### Journey, account, upgrade

- **17 `Journey`**. Title "Journey"; switch "Plan" (on) and "Progress"; a tile with "8/30" and "days recorded"; four week tiles: "Week 1: Introduce yourself" 7/7; "Week 2: Tell a story" 1/7 with its seven day rows (8 done with "2 takes" and "01:31"; 9 today; 10 "Opens at midnight"; 11 to 14 locked); "Week 3: Take a stand" 0/7; "Week 4: Persuade and look back" 0/9; tab bar.
- **18 `Progress`** (one tweak: plan Free or Pro, default Free). Switch with Progress on; two totals, value first: "12" takes and "17" minutes on camera; heading "How you rate yourself" with the charts "Confidence" (4 of 5) and "Length against 90 seconds" (01:28; target track labelled "90 seconds"); heading "What the AI coach measured" with "Filler words a minute", "Pace against target" (target track labelled "target 140"), "Long pauses" and "On script". On Free only day 1 is plotted and one notice reads "Free measures your first take. Pro measures every take." with the link "See Pro".
- **20 `DayDetail`** (day 8). Session bar: back "Journey", right "Day 8 of 30". Title "The video I deleted after ten views"; heading "2 takes"; the take 2 tile: player, "Take 2" with "01:31" and "Nov 28, 8:14 PM" as separate facts, chips "152 wpm", "3 fillers", "96% on script", an inset "Coach: hold a full beat after your opening line.", actions "See feedback", "Download", "Delete"; the take 1 row "Take 1" with "01:38"; a closed fold "Script for this day"; dock "Record another take".
- **21 `Me`**. Avatar "MA", "Dan", the email. Groups under real headings: "Speaker profile" (rows Work, Audience, Goal; action "Edit"); "Reminder" ("Email at" with 8:00 PM, switch on); "Membership" ("Pro until Dec 29, 2026" with "Manage"; storage "312 MB of 50 GB" with a track); "Plan" ("30 days, 90-second takes, English"; "Started Nov 21, day 9 of 30"; action "New plan", which opens `OnbSetup`); "Sign out"; tab bar. No interface-language control.
- **22 `Pro`** (interactive). Back "Me". Title "The AI coach listens to every take."; period switch "Monthly" and "Yearly" (on) with a chip "Save 57%"; the price "$99" with "a year" (monthly: "$19" with "a month"); the Free against Pro comparison of seven rows; one action "Go Pro" (card through Polar), with no price inside the button; one notice "Renews every year. Cancel any time."; two closed folds: "What happens to my recordings when Pro ends?" and "Are my recordings private?".
- **23 `ProVietnam`** (imports `Pro` with its Vietnam switch on). The same screen as a visitor on a Vietnam IP sees it: the line "or 2,499,000₫ by VietQR" under the price (monthly: 500,000₫), a second action "Pay by VietQR", the notice extended with "VietQR is prepaid and never renews.", and a third fold "What if I pay by VietQR more than once?".
- **24 `VietQR`** (390×844, Vietnam IP only). Back "Pro". Title "Scan to pay."; a white tile holding "[VIETQR CODE]"; "2,499,000₫" with "Pro for 12 months"; a tile "Transfer note" with "S30 8F2K9Q" and "Copy"; "Waiting for payment" with a blue dot; three steps: "Open your banking app and scan the code.", "Check the amount and the note.", "Confirm. Pro turns on in seconds."

### Web, desktop, system

- **`Landing`** (page, 1440, fluid) and **`LandingMobile`** (390, imports `Landing`). Navigation ("How it works", "The plan", "Pricing", "Sign in", "Start free"). Hero: headline "Get confident on camera.", one main action "Start Day 1 free", three facts ("Free, no card", "5 minutes a day", "Record yourself"), then the black stage with the recording mock. Then, each as a short headline with its visual and no lead: "Pick your goal." with the four reasons to be on camera and a sample script per reason; "How it works." in three steps ("Read your script", "Record yourself", "Get one fix"); "One skill a week." with the four weeks; "Know what to fix." with the feedback; "Day 1 vs Day 30." with a mock of the two takes side by side and three before-and-after numbers from the sample persona (to be replaced with real footage before launch); "Private by default."; "Start free." with Free against Pro; "Questions"; the final call "Start today." with the same single action.
- **`Pricing`** (page, 1440, fluid). Headline "Start free.", period switch with the "Save 57%" chip, the two plan tiles (Pro with the single action "Go Pro"), the comparison headed "Pro helps you be Pro", questions. **`PricingVietnam`** imports it with the Vietnam switch on and adds the VietQR action and its fold.
- **`DeskToday`**, **`DeskStudio`**, **`DeskFeedback`**, **`DeskJourney`** (pages, 1440). The same content and strings as `Main`, `Studio`, `Feedback` and `Journey` with `Progress`, in two-column layouts.
- **`System`** (1440). The owner's rules, the three surface sets, colours with roles, the single typeface and its scale, radii and shadows, components, the black room, data marks. Short labels only.
- **`Emails`**. Two mails, each an inbox tile and a body, under the headings "Daily reminder" and "Sign-in code". The daily reminder is the entry under "Several journeys at once", with the footer link "Turn off reminders". The sign-in mail: subject "481 902 is your 30speaks.app sign-in code"; body "Your sign-in code", the code "481 902" and "Valid for 10 minutes."

## Several journeys at once (owner, 2026-11-30)

The product lets a person run several journeys at the same time; the first three passes drew one plan at a time, as the code does today (one `active` row in `plans` per user). The owner's answers:

- **Today lists every running journey.** One card per journey with its name, today's day and title, and its own record action. A journey recorded today shows its done state.
- **No streak and no rest days.** The owner first chose a streak and two rest days for each journey and withdrew both the same day (see "No streak, no rest days").
- **Free runs one journey at a time, Pro any number.** On Free, "New journey" while one is running opens the upgrade screen.
- **The speaker profile is shared.** It is asked once. A new journey asks only for its goal, days, take length, language and focus. The AI names the journey when it writes it; the person can rename it.

What follows from that: the word in the interface is "journey" where it was "plan"; the tab is "Journeys"; the reminder stays one a day for the account and lists the journeys still waiting; a journey can be deleted from its own screen or from the list, which frees the slot on Free.

**Sample journeys (Dan is on Pro).**
1. "Explain code on camera". Goal: build a personal brand. 30 days, 90-second takes, English. Started Nov 21: day 9 of 30, 8 days recorded, 12 takes, 17 minutes. Day 9 is "The demo that broke in front of 40 developers". All sample content above belongs to this journey.
2. "Pitch my side project". Goal: speak up in meetings. 60 days, 60-second takes, English. Started Nov 26: day 4 of 60, 3 days recorded, 3 takes, 3 minutes. Day 4 is "The problem, in one sentence"; its skill is "Say the problem before the product."

**Screens that change** (these entries replace the ones under "Screens" where they differ). Numbering after the two changes of 2026-11-30, `Journeys` added and `RestDay` removed: 14 `Complete`, 15 `ShareCard`, 16 `Journeys`, 17 `Journey`, 18 `Progress`, 19 `Takes` (added later the same day), 20 `DayDetail`, 21 `Me`, 22 `Pro`, 23 `ProVietnam`, 24 `VietQR`.

- **07 `Main`**. "Hi, Dan". One black tile per journey that still waits today, in the order above, each as tall as its content: the journey name as the headline, one line "Day 9 of 30: The demo that broke in front of 40 developers" and the action "Record Day 9"; the second tile reads "Pitch my side project", "Day 4 of 60: The problem, in one sentence" and "Record Day 4". Under them a tonal action "New journey" with a plus icon, linking to `OnbGoal`. No chips, no coach note and no week strip. Tab bar: Today, Journeys, Me.
- **12 `Done`** (390×844). Title "Cut. Nice work, Dan." The first journey as a white tile in its done state: its name, "Day 9 done", "Day 10 opens in 5 h 12 min" and the link "Watch today's take". The second journey as a black tile that still waits, as on `Main`. The switch row "Remind me at 8:00 PM". Tab bar.
- **`RestDay`** is removed.
- **14 `Complete`** (was 15). Under "30/30": "You finished Explain code on camera." The two thumbnails stay and "Watch side by side" is gone. Two totals, value first: "37" takes and "44" minutes on camera. "Start a new journey" links to `OnbGoal`.
- **16 `Journeys`** (new, 390×844). App bar, title "Journeys". One white tile per running journey, linking to `Journey`: the name and "8 of 30 days" over a track; then "Pitch my side project" and "3 of 60 days". A tonal action "New journey" linking to `OnbGoal`. Tab bar with Journeys active.
- **17 `Journey`**. A bar with the back link "Journeys". The title is the journey name. Switch "Plan" (on), "Progress" and "Takes". The summary tile reads "8/30" and "days recorded"; the four week tiles and the day list as before. The bar carries the three-dot button that opens "Rename" and "Delete journey". Tab bar.
- **18 `Progress`** (one tweak: plan Pro or Free, default Pro because Dan is on Pro). The same bar, title and switch with Progress on. Two totals, value first: "12" takes and "17" minutes on camera. All six charts on one screen: "Confidence" and "Length against 90 seconds" under "How you rate yourself"; "Filler words a minute", "Pace against target", "Long pauses" and "On script" under "What the AI coach measured". The x axis of every chart covers the days recorded so far, so the data spans the plot; its ticks are the first day, floor((N+1)/2) and the last recorded day ("Day 1", "4", "8" for Dan). The sample shows the evening of day 9 before it is recorded (owner, 2026-11-30): the series run through day 8, and a day's value is its latest take, so the headers read "4 of 5", "01:31", "2.0", "152 wpm", "1" and "96%". A line is one smooth curve through every daily value (a Catmull-Rom spline), never straight segments. Bars are at most 14 wide with a rounded top. The latest value stands in the tile header and is not repeated on the plot. A target label ("90 seconds", "target 140") sits above the track on the bar chart, and on a line chart on the side of its track that the latest value is not on. On Free only day 1 is plotted in the four AI charts and one notice reads "Free measures your first take. Pro measures every take." with the link "See Pro".
- **20 `DayDetail`**. Back link "Journey".
- **21 `Me`** (390×844). No plan group: journeys are managed under Journeys. "Edit" sits beside the "Speaker profile" heading.
- **22 `Pro`, 23 `ProVietnam`, 24 `VietQR`**. The comparison gains a row "Journeys at the same time" with "1" and "Unlimited", and its third row reads "Self-rating after every take".
- **04 `OnbSetup`**. Title "Set up your journey."; the third step is named "Journey"; the action reads "Create my 30-day journey". A second journey starts at `OnbGoal` and skips `OnbAbout`.
- **05 `OnbCheck`**. "The AI is writing your journey"; the disabled button "Writing your journey 40%".
- **06 `OnbReady`**. The black tile's title is the journey name "Explain code on camera", with a quiet action "Rename".
- **`Login`**. The first fact reads "A journey written for you".
- **`Emails`** (1248 wide). Two mails, each an inbox tile and a body. "Daily reminder": subject "2 takes are waiting today"; the body holds one black tile per waiting journey (its name as the headline and the line "Day 9: …") and the action "Open today". "Sign-in code" as before. There is no streak mail.
- **`Landing`, `Pricing`**. Free lists "Self-rating after every take" and "1 journey at a time"; Pro lists "Unlimited journeys"; the comparison has the rows "Self-rating after every take" and "Journeys at the same time". On the landing page the answer to "What if I miss a day?" is "Nothing is lost. That day waits until you record it."
- **`DeskToday`**. The journey tiles sit side by side at their own height, each with the journey name, the line "Day 9 of 30: …" and its action, and "New journey" under them. **`DeskJourney`** (page title "Journeys"). A row of pills switches the journey ("Explain code on camera" on, "Pitch my side project", "New journey"); the selected journey shows "8/30 days recorded" with the totals "12" takes and "17" minutes on camera; under "Plan" the four week tiles stacked in one column, each as tall as its title and its strip, beside the day list of the current week; under "Progress" all six charts at once, drawn as on `Progress`; under "Takes" every take of the journey, as on `Takes`. No "All 6 charts" link and no "Watch side by side".
- **`Flow`** (new, the first canvas page; the canvas opens on it). Live miniatures of every phone screen, joined in the order a person goes through them, in nine lanes: "First time" (Home, 01 to 06) runs straight into "Every day" (07 to 12, with 11 or 13 after a take); "New journey" (from 07 or 16 to 02, 04, 05 and 06; `OnbAbout` is skipped; on Free with a journey running the upgrade screen opens instead); "Journeys" (16, then 17, 18 and 19 as three views of one journey, then 20); "Account" (21); "Upgrade" (22, or 23 and then 24 for Vietnam IPs); "Last day" (14, then 15 or a new journey); "Delete a journey" (the options and then the confirmation over 07); "No journey" (07 with no journey, then a new journey).

## No streak, no rest days (owner, 2026-11-30)

The owner, translated: "I don't need rest days. A user who forgets to record a day can record it later to fill that day, at any time. No streak rule. Remove the streak from this project."

- **The rule.** A journey has a fixed number of days. A day that was not recorded waits; recording it later costs nothing, and nothing is counted against the person. The design keeps the pacing the code has today: a day opens the day after the previous one was recorded ("Opens at midnight", "Day 10 opens in 5 h 12 min"), so a missed date moves the end of the journey by one day.
- **Gone from every artboard:** the streak chips and totals, "rest days left", the "2 rest days" total on `Complete`, the `RestDay` board, the streak mail, the `is-rest` day cell of the kit, and the words "streak" and "rest days" in the Free lists and in the comparison.
- **In their place:** a tile on Today reads the journey name, one line "Day 9 of 30: …" and its action; a journey's summary is "8 of 30 days" or "8/30 days recorded"; the third comparison row reads "Self-rating after every take".
- **Feedback** (`Feedback`, `DeskFeedback`): the heading over the four figures is "Your Stats", in the owner's wording and capitals; the heading over the three fixes is "Improvements"; the "What worked" block is removed.
- **Tiles keep their own height.** The owner on the stretched week tiles of `DeskJourney`: a card with little in it must not be tall and empty in the middle. The week tiles there now stack in one column beside the day list, and the journey tiles on `Main`, `Done` and `DeskToday` end where their content ends.

## Empty state and deleting a journey (owner, 2026-11-30)

The owner asked what a person with no journey sees, and asked for a journey to be deletable from the list. After seeing a bin on every tile the owner ruled: "Do not show delete this openly. Show three dots; the dialog of choices appears only when the user clicks."

- **No journey.** When no journey is running, `Main` and `Journeys` keep their title and show one black tile: "Start your next journey." with the single action "New journey", linking to `OnbGoal`. The tonal "New journey" under the list is not repeated. A new person never sees this state, because onboarding creates the first journey; it appears after the last journey is finished or deleted. No reminder is sent while no journey is running.
- **Options behind three dots.** Every journey tile on `Main`, `Journeys` and `DeskToday` carries a quiet three-dot button in its top right corner; its accessible name is "Options for" followed by the journey name. It opens a dialog titled with the journey name, with the choices "Rename", "Delete journey" and "Cancel". "Delete journey" then opens the confirmation: "Delete Explain code on camera?", the line "Its 12 takes are deleted too. This can’t be undone.", and the actions "Delete journey" and "Cancel". On a phone both dialogs sit at the bottom; on a large screen they are centred. Red stays reserved for recording, so the confirming action is the black button. No screen shows the word "Delete" before the three dots are used.
- **The same button on the journey itself.** `Journey` and `Progress` carry the three-dot button in their bar, and `DeskJourney` at the end of its pill row. The visible actions "Rename" and "End journey" are gone from those screens.
- **New artboards**, each importing its base board with one switch: `MainEmpty` ("07 Today, no journey"), `MainMenu` ("07 Today, journey options"), `MainDelete` ("07 Today, delete a journey"), `JourneysEmpty` ("16 Journeys, no journey"), `DeskTodayEmpty`, `DeskTodayMenu`, `DeskTodayDelete` and `DeskJourneyEmpty`. On `Main` and `DeskToday` the three dots open the options when clicked, and "Delete journey" there opens the confirmation. `Flow` gains the lanes "Delete a journey" and "No journey".
- **Kit.** `.more` is the quiet three-dot button; `.confirm` and `.confirm-tile` draw both dialogs. `web.css` holds the wide journey tile as `.a-tile`.

## Takes of a journey (owner, 2026-11-30)

The owner: "I need a screen where the user can review every video they recorded for one journey." On the same day, on the two thumbnails in the progress of `DeskJourney`: "Delete these two."

- **A third view.** The switch on the journey screen reads "Plan", "Progress", "Takes". `Takes` (new, "19 Journey takes") has the bar, the journey name and the switch with Takes on, then every take of the journey, newest first, grouped under the name of its week as a heading ("Week 2: Tell a story", "Week 1: Introduce yourself"). Two columns. A take is a 4:5 frame with a chip that holds "Day 8" and its length, then the title of the day and one line "Take 2, Nov 28". A take opens `DayDetail`.
- **No take yet.** `TakesEmpty` ("19 Journey takes, none yet"): one black tile "No takes yet." with the action "Record Day 1".
- **On a large screen** the same list is the third section of `DeskJourney`, headed "Takes", after "Plan" and "Progress": six frames in a row at 16:9.
- **Removed:** the tile "Day 1 and today" on `Progress` and the two thumbnails on `DeskJourney`. `Complete` keeps its two.
- **Sample takes** (12 takes, 17 minutes; day d was recorded on Nov 20 + d). Day 8: take 2 01:31, take 1 01:38. Day 7: 01:32. Day 6: 01:30. Day 5: take 2 01:35, take 1 00:52. Day 4: 01:38. Day 3: take 2 01:39, take 1 00:41. Day 2: 01:44. Day 1: take 2 01:52, take 1 00:48.

## What changes in the product

| Change | Needs |
|---|---|
| One-flow session; three tabs; Hành trình replaces Library and Progress | UI and routing only; loaders exist |
| Shorter onboarding; goal step; profile summary instead of an eleven-field review; device check during the AI wait | UI; the same three API calls chained |
| Yesterday's coach note on Hôm nay and Chuẩn bị | Read the latest `next_focus` already stored in `recording_feedback.feedback_json` |
| Marked timeline | Fillers already carry `start_ms`; add pause positions to the metrics JSON in `lib/speech-metrics.ts` (older analyses show fillers only) |
| Self-check after each take | New table (recording, confidence 1–5, fluency 1–3, eye contact 1–3), one route, progress loader |
| Duration against 90 seconds | `recordings.duration_ms` already stored |
| Share card | Drawn in the browser from progress data; no backend |
| Web fonts | One family, Be Vietnam Pro in weights 400 to 700, self-hosted or from Google Fonts |
| Plan options at the start of a journey | New plan fields for the number of days (30, 60, 90), the take length in seconds (60, 90, 120) and the focus text; the script length, the pace target and the week structure follow them (`lib/speaking-rate.ts` already scales by seconds) |
| VietQR for Vietnam IPs only | Read the visitor's country from the Cloudflare request (`request.cf.country`) on the pricing and upgrade routes; show the VietQR action only for `VN`; cards go through Polar for everyone |
| Several journeys at once | Drop the one-active-plan index on `plans`; give a plan a name, a goal, days, take seconds and a focus; list running plans on Today and under Journeys; let a plan be renamed and deleted; allow one running plan on Free and any number on Pro in `lib/entitlements.ts`; send one reminder a day that lists the plans still waiting |
| Journey charts | Drawing only: the x axis covers the days recorded so far, and each line is a Catmull-Rom curve through the daily values |
| No streak, no rest days | Delete `getCurrentStreak` in `lib/progress.ts` and what uses it: the streak on the dashboard, the `streak_risk` reminder kind in `lib/reminders.ts`, `lib/reminder-email.ts` and `lib/run-reminders.ts` (the daily reminder stays), and the streak copy on the landing page, the pricing page, the README and `docs/business-model.md`. `getDayAvailability` stays as it is, so a day that was not recorded waits. No rest-day table is added |
| Delete a journey | One route behind the confirmation: delete the plan, its days, its recordings (rows and stored files) and their feedback. With no running plan, Today and Journeys show the empty tile and no reminder is sent |
| Takes of a journey | A loader that lists every ready recording of one plan, newest first, with its day number and title, its take number, length and date (`listRecordings` in `lib/practice-data.ts` already lists them for the account); a take opens the recorded day |
| English only | Remove the `vi` locale (`lib/locale.ts`, the locale cookie and the switch), the Vietnamese strings and the Vietnamese reminder mails; the English copy comes from the canvas |

## Canvas authoring rules

- One file per artboard under `project/` in the scratch canvas folder; `project/kit.css` is shared and has one owner. Do not edit it from a parallel task: use inline styles or the artboard's own `<helmet><style>` for one-off needs.
- Copy the head and helmet lines of `Main.dc.html` exactly (support script, kit link, the single Be Vietnam Pro font link, `body{margin:0}`).
- No `border`, `outline` or underline in any artboard; use the kit's tiles, tonal fills and spacing.
- Close every element, including SVG children (`<path ...></path>`); quote every attribute; no `{{` in copy; write `&amp;` for `&`.
- The root is `<div class="s30 phone">` (add `is-studio` for the dark room); `$preview` in `data-props` matches the frame size in `project/canvas.json`.
- Links between artboards are `<a href="Name.dc.html">` styled as the button itself; never a button inside a link.
- Always include the `<script type="text/x-dc" data-dc-script>` block with `class Component extends DCLogic`.
- Check each artboard with the local preview (`preview/shot.cjs Name:390`), which reports its size, overflow, fonts and errors; `preview/verify_all.py` runs it over every board in the index at its indexed size; `preview/check_copy.py` checks the copy rules and `preview/eyebrow-audit.cjs` looks for eyebrows on the rendered boards. Shoot a screen that has a sticky dock at its full height, or the dock is drawn mid-page.
- The scratch canvas folder and its preview scripts live only in the session that drew them; the canvas artifact is the durable copy and can be read back file by file.
- Rules in an artboard's own `<helmet><style>` must start with `.s30 `, or the kit's rules win on specificity. `.s30 .stack` and the other helpers do not match the root element itself.
- Boolean attributes need a hole (`open="{{ true }}"`); a bare `open` is read as false.
- `preview/sync_sizes.py` measures each board's natural height and writes it to the index and to the board; `preview/audit_all.py` runs every check on every board. `preview/journey_charts.py` redraws the six journey charts in `Progress` and `DeskJourney` from one set of series, with the curve from `preview/smooth_path.py`. `preview/build_flow.py` writes `Flow.dc.html` from a list of lanes.

## What was drawn beyond the specs

The entries under "Screens" are the copy. An artboard may carry a few strings that its entry does not list when a control or a figure cannot be read without them: axis ticks under a timeline, the value on a target marker, an inline lead-in such as "Drill:". They are recorded with the verification of the third pass at the end of this plan.

## Phases

| # | Phase | Status |
|---|---|---|
| 1 | Interview, design language, kit, reference screen | done |
| 2 | All artboards on the canvas, each rendered locally with no errors or overflow | done (first look) |
| 2b | Look redone under the owner's three rules on all 31 artboards | done (canvas version 17) |
| 2c | English only, no eyebrows, no over-explaining, no dot separators, one path, on all 31 artboards | done (canvas version 21) |
| 2d | Persona Dan, plan options, VietQR for Vietnam IPs only, share-card domain, proof mock | done (canvas version 22, 33 artboards) |
| 2e | Several journeys at once, the Journeys list, smooth charts, the user-flow board | done (canvas version 28, 35 artboards) |
| 2f | No streak and no rest days; "Your Stats", "Improvements", no "What worked"; tiles at their own height | done (canvas version 29, 34 artboards) |
| 2g | Empty state with no journey; a journey deleted from the list behind one confirmation | done (canvas version 30, 40 artboards) |
| 2h | Journey actions behind a three-dot button and a dialog of choices; no visible delete | done (canvas version 31, 42 artboards) |
| 2i | A view of every take of a journey; the two thumbnails leave the progress | done (canvas version 32, 44 artboards) |
| 3 | Owner review and revisions | done: the 63 large-screen versions and undrawn states approved with every proposal on 2026-11-30 (version 37); the self-rating approved and built; the 19 boards for the owner's later answers approved and built (version 40) |
| 4 | Apply to the web app (tokens, shell, screens, new features with migrations), in the order the owner accepts | done for every approved artboard (plan `261130-0605-port-redesign-to-web`, phases 4 and 6) |

**Verification on 2026-11-29 (canvas version 17).** All 31 artboards were rendered at their indexed size: no script error, no horizontal overflow, and every frame matches the height of its content. Each file carries one font link, and only Be Vietnam Pro appears in computed styles. A computed-style audit of every element found no border, outline, underline, inset ring, dashed stroke, text-transform or emoji. A rendered-contrast audit found no text below 4.5:1. The interactive boards respond to clicks: the landing page's audience tabs, the period switches on `Pricing` and `Pro`, the sign-in code step and the goal options.

**Verification of the third pass on 2026-11-29 (canvas version 21).** All 31 artboards are English only. `preview/check_copy.py` finds no Vietnamese letter and no dot separator, and every file declares `lang="en"`. `preview/eyebrow-audit.cjs` finds no small line above a larger bold one; its only matches are the chips that sit on the camera above the teleprompter text. The render, computed-style and contrast audits of the second pass still pass on every board, and the interactive boards respond to clicks.

Strings on the artboards that the entries do not list: axis ticks and marker values on timelines, tracks and charts; "Drill:" as the lead-in of each blue drill tile; "Today" on the current day in lists; "Upgrade" on the app bar of `Progress` in its Free state; "Storage" beside the storage figure on `Me`; "All 6 charts" on `DeskJourney`; a day 8 script inside the fold on `DayDetail`; the teleprompter settings on `DeskStudio` ("Scroll with", "Voice", "Time", "Text size", "Mirror text", "Pause text"); one line in the sign-in mail ("Didn't ask for it? Ignore this email."); short fold answers on `Pro`, `Pricing` and `Landing`; accessibility names.

Facts that went out with the explanations and that a user may miss: the description of each week; the week and day number inside tiles; the three tips on `Prep`; the rule text for rest days; when a reminder is sent and when a new day opens; the 5-minute maximum on `Studio`; the monthly equivalent of the yearly price; the VietQR stacking rule outside its fold.

Decisions taken in this pass that the owner has not confirmed: the dollar price leads and VietQR stays as the second payment method with its amount in VND; the interface-language control is gone and the script-language field stays, set to English; "Record" is the main verb where the Vietnamese copy said "Lên sóng".

**Verification of the fourth round on 2026-11-30 (canvas version 22).** 33 artboards (the two new ones are `ProVietnam` and `PricingVietnam`, which import `Pro` and `Pricing` with the Vietnam switch on). Every board renders at its indexed size with no error or overflow and matches its content height; the copy check, the computed-style audit, the contrast audit and the eyebrow scan pass on all 33; no string of the previous persona is left. The interactive boards respond: the plan setup changes its action with the chosen days, the VietQR action appears only on the Vietnam boards, and both period switches change the prices.

The owner confirmed on 2026-11-30 that the plan options are open to Free and Pro alike and that the time zone is detected rather than asked. The landing headlines were then shortened (canvas version 23): no headline on the page states a plan length or a take length any more.

**Verification of the fifth round on 2026-11-30 (canvas version 28).** 35 artboards on five pages; the new ones are `Journeys` and `Flow`. `preview/audit_all.py` passes on all 35: each board renders at its indexed size with no error or overflow and matches its content height; no Vietnamese letter and no dot separator; one font and no line, text-transform or emoji in computed styles; no text below 4.5:1. The eyebrow scan matches only the chips that sit on the camera above the teleprompter text, and their miniatures on `Flow`. No source carries a polyline, "Watch side by side" or "All 6 charts". The interactive boards respond: the journey setup changes its action with the chosen days, both period switches slide and swap the prices, and the VietQR action appears only on the Vietnam boards.

Strings of the third pass that are gone: "Upgrade" on the app bar of `Progress`, "All 6 charts" on `DeskJourney`, "Watch side by side", and the value printed beside the last point of a chart.

Decisions taken in this round that the owner has not confirmed: the interface says "journey" where it said "plan", and the tab is "Journeys"; a journey is renamed and ended from its own screen; the daily reminder stays one mail for the account and lists the journeys still waiting; on Free, "New journey" opens the upgrade screen while a journey is running; `Progress` shows the Pro state by default; chart x axes cover the recorded days instead of the whole journey; the desktop Today tiles keep their own height; the canvas opens on the user-flow page.

**Verification of the sixth round on 2026-11-30 (canvas version 29).** 34 artboards; `RestDay` is gone. `preview/audit_all.py` passes on all 34 with the checks of the fifth round, and its source scan now also fails on "streak", "rest day", "Four numbers", "things to fix" and "What worked": none is left on any board or in the kit. The interactive boards respond as before.

Decisions taken in this round that the owner has not confirmed: a day still opens only the day after the previous one was recorded, so catching up takes one date for each missed day; "Your Stats" keeps the owner's capitals although the other headings use sentence case; the Free line that named the streak now reads "Self-rating after every take".

**Verification of the seventh round on 2026-11-30 (canvas version 30).** 40 artboards; the six new ones show a state of an existing screen. `preview/audit_all.py` passes on all 40. `preview/interact.cjs` now also clicks the bin on `Main` and on `DeskToday`: the confirmation opens with the name of the journey whose bin was clicked, and "Cancel" and "Delete journey" both close it.

Decisions taken in this round that the owner has not confirmed: deleting a journey deletes its takes; the bin stands on the tile itself instead of inside a menu; the confirming action is black because red is reserved for recording; the empty headline is "Start your next journey."; a finished journey is not drawn in any list, so whether it stays under Journeys until it is deleted is open.

**Verification of the eighth round on 2026-11-30 (canvas version 31).** 42 artboards; the two new ones show the dialog of choices on a phone and on a large screen. `preview/audit_all.py` passes on all 42. `preview/interact.cjs` clicks the three dots on `Main` and on `DeskToday`: the dialog opens under the name of the journey that was clicked, "Delete journey" leads to the confirmation for that journey, and "Cancel" or the confirming action closes it. No bin is left in any source.

Decisions taken in this round that the owner has not confirmed: the dialog of choices also offers "Rename", for which no screen is drawn; on a large screen the choices open as a centred dialog rather than as a menu beside the button.

**Verification of the ninth round on 2026-11-30 (canvas version 32).** 44 artboards; the new ones are `Takes` and `TakesEmpty`. `preview/audit_all.py` passes on all 44 and the interactive boards respond as before. One list of takes in `preview/round11_edits.py` feeds both `Takes` and the section on `DeskJourney`, so the two cannot differ.

Decisions taken in this round that the owner has not confirmed: on a large screen the takes are a section of the Journeys page and not a page of their own; the view is named "Takes" because a take can be audio only; the takes are grouped by week, newest first; the tile "Day 1 and today" left the phone screen together with the two thumbnails the owner pointed at on the large screen.
