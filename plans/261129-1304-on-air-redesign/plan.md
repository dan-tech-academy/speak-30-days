# Speak 30 Days — redesign

Status: look redone under the owner's three rules on all 31 artboards (canvas version 17, 2026-11-29); waiting for the owner's review · Branch: `claude/friendly-einstein-y2swef` · Started 2026-11-29
Canvas: https://claude.ai/artifact/UEr6Hr8uNeLaxPmEvbQRsn (private to the owner)

## Outcome

A completely new UI, UX and content design for Speak 30 Days, presented on a design canvas for the owner to accept before any of it is applied to the web app. The design may drop, merge or add features when that serves the user better.

## Owner decisions (interview, 2026-11-29)

- **Audience**: all four groups at once. Working people building a personal brand, new creators, people practising spoken English, and people who are nervous in meetings, interviews and presentations.
- **Problems to solve thoroughly**: all four. Too long before the first take; the daily loop spans three pages; the Free plan gives no reason to return; feedback is wordy and detached from the video.
- **Features to add**: progress without AI for Free (streak calendar, duration against 90 seconds, a three-question self-check), rest days that keep the streak (2 per plan), a day 1 → day 30 share card (numbers only). **Not chosen**: speaking from bullet points; scripts stay verbatim.
- **Look**: first "Lên sóng" (camera as hero), then rejected in review the same day: one typeface (Be Vietnam Pro), no hairlines, a clean modern look in the manner of Apple's interfaces.
- Kept without asking: the name Speak 30 Days, the prices and Free/Pro packaging decided on 2026-11-29 (`docs/business-model.md`), Vietnamese first with English to follow, phone first.

## Constraints

- Everything drawn must be buildable on the current stack (vinext on Workers, D1, R2, Workers AI Whisper, Claude) with additive migrations only.
- No fabricated testimonials, user counts or reviews. Missing facts are visible placeholders in square brackets.
- Prices and packaging come from `lib/billing/plans.ts`; the design does not change them. Recording clean-up is listed only when the media stack is enabled.
- Every string will need an English version at implementation; the canvas is drawn in Vietnamese.
- Text contrast at least 4.5:1; touch targets at least 44px; no emoji as UI; no fake status bars.
- One typeface and no borders or hairlines anywhere (owner's rules).
- The look is original work in a clean modern manner; no Apple trademark, typeface, icon set or product screen is copied.

## Non-goals

- Applying the design to the web app before sign-off.
- Speaking from bullet points, social or community features, native apps, payment-provider changes.

## Acceptance criteria

1. Every screen of the product has an artboard: sign-in, onboarding, the daily session, the Free result, rest day, completion, share card, journey, progress, day detail, account, upgrade, VietQR, landing (desktop and phone), pricing, four desktop screens, the system sheet and the emails.
2. The first take is reachable after sign-in, one goal tap, three short answers and one setup screen; the AI wait is used for a camera and microphone check.
3. The daily session is one continuous flow: prepare → on air → review → feedback, with no tab bar and no page hopping.
4. A Free account has something to see and a reason to return every day without AI.
5. AI feedback leads with one thing to do tomorrow, pins fillers and long pauses to the timeline, and folds the rest.
6. Each artboard renders locally without errors or horizontal overflow, loads Be Vietnam Pro only and draws no border or hairline.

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

**Voice.** A calm crew member talking to the presenter. Short sentences, concrete numbers, no hype, no exclamation chains. The app says "bạn"; scripts say "tôi".

| Term | Meaning |
|---|---|
| lên sóng | to record a take ("go on air") |
| lần ghi | a take |
| kịch bản | the script |
| máy nhắc chữ | the teleprompter (say "máy nhắc chữ (teleprompter)" once on the landing page) |
| HLV AI | the AI coach; "nhận xét" is its feedback |
| từ đệm / khoảng lặng dài / bám kịch bản / tốc độ | fillers / long pauses / script coverage / pace |
| chuỗi N ngày liên tiếp | the streak |
| ngày nghỉ | a rest day that keeps the streak |
| Hành trình | the journey tab (plan, recordings and progress) |

Formats: dates "Chủ nhật, 29 tháng 11"; clock "20:00"; durations "01:28"; decimals with a comma ("2,7").

## Information architecture

Three tabs instead of four: **Hôm nay** · **Hành trình** · **Tôi**. Hành trình merges the old plan grid, Library and Progress (they overlapped: both showed day 1 against the latest take).

The daily session is a full-screen flow with a four-step rundown and no tab bar: **Chuẩn bị** (script, today's skill, yesterday's coach note, video or audio) → **Lên sóng** (studio) → **Xem lại** (keep or retake) → **Nhận xét** (AI result, or the self-check on Free). It ends on the Hôm nay tab in its done state.

Onboarding: sign in → goal (one tap) → about you (three short answers, or paste from your AI) → language and reminder → camera and microphone check while the plan is written → plan ready → day 1. The eleven-field profile review becomes a three-line summary with an edit link.

## Sample content (use exactly these values)

**Persona.** Minh Anh, a software engineer of 5 years and a mother, building an app that teaches children aged 6 to 10 to read English. Audience: parents of 6 to 10 year olds. Goal: product videos and a personal channel. Email `minhanh@example.com`, time zone Asia/Ho_Chi_Minh, reminder 20:00, scripts in Vietnamese, Pro until 29 tháng 12, 2026.

**Timeline.** Plan started 21/11/2026. Days 1 to 8 recorded on 21 to 28/11. Today is Chủ nhật, 29 tháng 11: day 9, week 2 (Kể chuyện). Streak 8. Rest days left 2/2. Totals: 12 takes, 17 minutes on air, 312 MB stored.

**Weeks.** Tuần 1 · Giới thiệu bản thân ("Bạn là ai, làm gì và vì sao.") days 1–7. Tuần 2 · Kể chuyện ("Tình huống, nút thắt, bước ngoặt, bài học.") days 8–14. Tuần 3 · Nêu quan điểm ("Chọn một lập trường và bảo vệ nó.") days 15–21. Tuần 4 · Thuyết phục và nhìn lại ("Kêu gọi hành động; Ngày 30 nhìn lại hành trình.") days 22–30.

**Day titles.** 01 Tôi là ai và vì sao tôi ở đây · 02 Một ngày làm việc của tôi · 03 Ứng dụng tôi đang xây, nói trong 90 giây · 04 Vì sao tôi chọn làm cho trẻ em · 05 Điều tôi giỏi nhất và học nó từ đâu · 06 Người tôi muốn giúp là ai · 07 Lời chào tôi sẽ dùng cho mọi video · 08 Vì sao con gái tôi ghét đọc sách · 09 Buổi demo hỏng trước 40 phụ huynh · 10 Lần đầu tôi nói «không» với khách hàng · 11 Dòng code tôi xoá sau ba tháng viết · 12 Người thầy dạy tôi cách giải thích · 13 Đêm trước ngày ra mắt · 14 Bức thư từ một phụ huynh · 15 Trẻ không lười đọc, sách chọn sai · 30 Ngày 1 và hôm nay: tôi đã thay đổi gì.

**Skills.** Day 1: "Nhìn ống kính và nói trọn câu đầu tiên." Day 8: "Mở đầu bằng một câu hỏi." Day 9: "Dựng nút thắt trong 15 giây đầu." Day 10: "Dừng một nhịp trước bước ngoặt."

**Day 9 script** (240 tiếng, about 01:30, target 160 tiếng/phút):

> Hai năm trước, tôi đứng trước bốn mươi phụ huynh, bấm nút mở ứng dụng, và màn hình trắng xoá.
>
> Tôi là Minh Anh, kỹ sư phần mềm. Hôm đó là buổi ra mắt đầu tiên của ứng dụng dạy trẻ đọc tiếng Anh mà nhóm tôi làm suốt tám tháng.
>
> Tôi đã tập bài nói rất kỹ. Tôi thuộc từng câu, từng nút bấm. Nhưng tôi chưa từng tập cho lúc mọi thứ hỏng.
>
> Tôi bấm lại. Vẫn trắng. Ba mươi giây im lặng. Tôi nghe rõ tiếng quạt trần. Một bé gái ở hàng đầu hỏi: «Cô ơi, máy cô bị ốm à?»
>
> Cả phòng bật cười. Và tôi cười theo.
>
> Tôi gập máy lại, kể cho các phụ huynh nghe vì sao con gái tôi ghét đọc sách, và vì sao tôi làm ứng dụng này. Tôi kể về những buổi tối hai mẹ con giằng co vì một trang sách. Không slide. Không demo.
>
> Cuối buổi, mười hai gia đình đăng ký dùng thử. Nhiều hơn mọi buổi demo trơn tru sau đó. Có người ở lại hỏi chuyện đến tận lúc tắt đèn.
>
> Buổi hôm đó dạy tôi nhiều hơn tám tháng viết code. Người ta không nhớ sản phẩm chạy mượt thế nào. Người ta nhớ bạn đã nói gì khi nó không chạy.
>
> Lần tới, khi mọi thứ hỏng trước đám đông, đừng xin lỗi quá ba giây. Hãy kể lý do bạn đứng ở đó.

**Day 9, take 1 (AI result).** Duration 01:28. Pace 171 tiếng/phút against a target of 160: "Đúng nhịp". Fillers 4 (2,7 mỗi phút). Long pauses 1 (longest 2,1 giây). Coverage 94%.
Moments on the 88-second timeline: 00:03 «ờ» trước «bốn mươi» · 00:16 «ờ» trước «tám tháng» · 00:38 lặng 2,1 giây sau «tiếng quạt trần» · 00:52 «ừm» giữa câu · 01:05 «ờ» trước «mười hai».
Summary: "Bạn kể chuyện có hình ảnh và giữ nhịp tốt ở nửa sau. Nửa đầu còn vội, nhất là câu mở."
One thing for tomorrow: "Hít một hơi trước mỗi con số thay vì nói «ờ»."
Worked well: "Bạn dừng hơn một giây sau «màn hình trắng xoá», đúng như lời dặn hôm qua." · "Câu hỏi của bé gái được đọc chậm và rõ, tạo đúng nút thắt."
Three fixes (title · what happened · drill):
1. «Ờ» trước các con số · "Ba trong bốn từ đệm rơi ngay trước con số: «ờ bốn mươi», «ờ tám tháng», «ờ mười hai»." · "Gạch chân mọi con số trong kịch bản. Đọc riêng ba câu có số, mỗi câu hai lần, hít vào trước con số."
2. Khoảng lặng 2,1 giây giữa đoạn · "Sau «tiếng quạt trần» bạn ngừng 2,1 giây rồi mới đọc tiếp. Nghe như quên chữ." · "Đọc nối hai câu đó ba lần, mắt đi trước miệng nửa dòng."
3. Bỏ sót câu chốt · "Bạn bỏ qua «đừng xin lỗi quá ba giây», nên phần kết thiếu lời khuyên chính." · "Đọc riêng đoạn kết hai lần trước khi ghi."

**Day 8 (yesterday).** Two takes on 28/11: lần 1 01:38 at 20:06, lần 2 01:31 at 20:14 with 174 tiếng/phút, 3 từ đệm, 96%. Its note for the next day: "Dừng trọn một nhịp sau câu mở rồi mới nói tiếp."

**Day 1.** 01:52, 138 tiếng/phút (chậm hơn mục tiêu 16%), 9 từ đệm (4,8 mỗi phút), 5 khoảng lặng dài, 88%.

**Series, days 1 to 9.** Fillers per minute 4,8 · 4,1 · 4,4 · 3,6 · 3,2 · 3,5 · 2,9 · 2,0 · 2,7. Pace 138 · 149 · 156 · 158 · 163 · 170 · 168 · 174 · 171 (target about 160 to 165). Long pauses 5 · 4 · 4 · 3 · 2 · 3 · 2 · 1 · 1. Coverage 88 · 90 · 91 · 93 · 92 · 95 · 95 · 96 · 94. Self-rated confidence (1 to 5) 2 · 2 · 3 · 3 · 3 · 4 · 3 · 4 · 4. Duration 01:52 · 01:44 · 01:39 · 01:38 · 01:35 · 01:30 · 01:32 · 01:31 · 01:28.

**Day 30 (completion).** 30/30 days, 37 takes, 44 minutes on air, 2 rest days used. Fillers 4,8 → 1,2 mỗi phút; pace chậm 16% → đúng nhịp; long pauses 5 → 1; confidence 2 → 4; day 30 take 01:29.

**Prices.** Written with the "₫" sign, as `formatVnd` in `lib/billing/plans.ts` does (Be Vietnam Pro has the glyph). Pro 500.000₫ mỗi tháng or 2.499.000₫ mỗi năm (tiết kiệm 58%, about 208.000₫ mỗi tháng); by card $19 or $99 (tiết kiệm 57%). VietQR is prepaid, never renews by itself, and periods stack; cards renew and can be cancelled any time. Free: the whole 30-day plan and daily scripts, the voice-following teleprompter, video or audio, AI feedback on the first take, self-check and basic progress, 2 rest days, the share card, reminders, 1 GB. Pro adds AI feedback on every take with the marked timeline, three fixes with drills, full progress charts, and 50 GB.

## Screens

Phone artboards are 390 wide; the height is the viewport (844) or the content. Every artboard starts from `Main.dc.html` as the reference for structure, head lines and class use.

These specs fix the content, order and behaviour of each screen. Their style words date from the first look and read as follows in the second direction: an *ink* or *signal* button is the screen's blue main action (black or white only for a second strong action); a *line* button is a tonal gray pill; a *studio slate* is a black rounded tile; *frames* and calendar cells are rounded day tiles; a *tally* is the red recording dot; rules, dashed cells and grids are gone, replaced by tone, spacing and soft tracks.

### Bắt đầu

- **01 `Login`** (interactive, two states). Email step: label "Bắt đầu miễn phí", title "Ngày 1 bắt đầu bằng một email.", text "Nhập email để nhận mã đăng nhập 6 số. Không mật khẩu, không cần thẻ.", field "Địa chỉ email", ink button "Gửi mã đăng nhập", three facts with check icons ("Lộ trình 30 ngày viết riêng cho bạn", "AI nhận xét bản ghi đầu tiên, miễn phí", "Bản ghi riêng tư, chỉ bạn xem được"). Code step: "Dùng email khác" back link, title "Kiểm tra hộp thư.", text "Mã 6 số đã gửi tới minhanh@example.com. Mã có hiệu lực 10 phút. Không thấy thì xem mục Spam hoặc Quảng cáo.", six code boxes, ink button "Xác nhận và tiếp tục", quiet "Gửi lại mã sau 24 giây".
- **02 `OnbGoal`**. Step 1 of 3. Title "Bạn muốn lên hình để làm gì?", hint "Chọn một hoặc nhiều. Lộ trình và ví dụ sẽ theo mục tiêu này." Four option cards: "Xây thương hiệu cá nhân" / "Video sản phẩm, chia sẻ nghề, gọi vốn." (selected) · "Làm nội dung" / "TikTok, Reels, YouTube." · "Luyện nói tiếng Anh" / "Kịch bản tiếng Anh, nhận xét tiếng Việt." · "Tự tin khi họp và thuyết trình" / "Họp online, phỏng vấn, báo cáo." Dock: ink "Tiếp tục".
- **03 `OnbAbout`**. Step 2 of 3. Title "Kể về bạn, AI viết kịch bản từ đó.", hint "AI chỉ dùng điều bạn kể, không bịa thêm. Càng cụ thể, kịch bản càng giống bạn." Segmented "Trả lời nhanh" (on) / "Dán từ AI của bạn". Three required fields filled with the persona: "Bạn muốn được gọi là gì?", "Bạn làm gì, đang làm dự án nào?", "Bạn muốn nói với ai? Họ cần gì ở bạn?". A fold "Thêm chất liệu (không bắt buộc)" open with two empty fields: "Một trải nghiệm đáng nhớ" (placeholder "Một thất bại, bước ngoặt hay bài học. Càng cụ thể càng tốt.") and "Một quan điểm bạn tin chắc" (placeholder "Điều bạn thấy nhiều người trong nghề hiểu sai."). Dock: a line with a check "Đủ chất liệu để viết kịch bản" and ink "Tiếp tục".
- **04 `OnbSetup`**. Step 3 of 3. Title "Ngôn ngữ và giờ lên sóng." Field "Ngôn ngữ của kịch bản" (select showing "Tiếng Việt"; hint "Bạn đọc nguyên văn kịch bản bằng ngôn ngữ này, khoảng 90 giây mỗi ngày."). Field "Nhắc tôi lên sóng lúc": choices 07:00 · 12:00 · 20:00 (on) · 22:00 · "Giờ khác"; a switch row "Gửi email nhắc mỗi ngày" (on) with hint "Chỉ nhắc khi hôm đó bạn chưa ghi." A row "Múi giờ: Asia/Ho Chi Minh" with a "Đổi" link and hint "Bài mới mở lúc 00:00 theo múi giờ này." Dock: ink "Tạo lộ trình 30 ngày".
- **05 `OnbCheck`** (studio). Top: "AI đang viết lộ trình của bạn" with timecode 00:24 and a thin meter at 40%; caption "Thường mất 30 đến 60 giây. Trong lúc chờ, thử máy nhé." A large camera preview with the prompter line "Xin chào, tôi là Minh Anh. Đây là ngày đầu tiên tôi lên sóng." (first words said, one word current). Checklist: "Camera đã bật" (done) · "Micro nghe rõ" (done) · "Chữ chạy theo giọng bạn" (pending: "Đọc to câu trên để thử"). Segmented Video (on) / Chỉ âm thanh with caption "Không muốn lên hình? Chọn Chỉ âm thanh, đổi lại lúc nào cũng được." A disabled line button "Đang viết lộ trình… 40%".
- **06 `OnbReady`**. Label with tally "Lộ trình đã sẵn sàng", title "30 ngày của Minh Anh.", lead "4 chặng, mỗi ngày một chủ đề từ chính câu chuyện của bạn." The four weeks with their one-line hints. "3 ngày đầu" list (days 1 to 3). Card "AI hiểu về bạn như sau": Nghề nghiệp · Người nghe · Mục tiêu, link "Sửa hồ sơ", caption "Sửa lúc nào cũng được trong mục Tôi. Kịch bản chưa viết sẽ theo hồ sơ mới." Dock: signal "Lên sóng Ngày 1" and caption "Bản ghi đầu tiên được AI nhận xét miễn phí."

### Mỗi ngày

- **07 `Main`** (done; the reference). Hôm nay, ready state.
- **08 `Prep`**. Session bar ("Hôm nay" back link, "Ngày 9/30"), rundown with Chuẩn bị current. Label "Tuần 2 · Kể chuyện", title of day 9. An inset card with "Kỹ năng hôm nay" and, under a rule, "HLV dặn từ hôm qua". Script section: label "Kịch bản của bạn", chip "240 tiếng · 01:30", the full script, a quiet "Viết lại" button, caption "Đọc nguyên văn, không cần học thuộc. Chữ sẽ chạy theo giọng bạn." Three short tips ("Đọc to một lượt trước khi ghi." · "Nhìn ống kính, mỉm cười ở câu đầu." · "Vấp thì nói tiếp. AI nghe cả bài, không bắt từng chữ."). Sticky dock: segmented Video (on) / Chỉ âm thanh, signal "Lên sóng" linking to `Studio`.
- **09 `Studio`** (studio, exactly 390×844). The camera fills the screen. Top overlay: close button, a chip with tally "REC 00:44 / 01:30", settings button; a thin meter toward 90 seconds. Prompter panel at the top near the lens: "Cả phòng bật cười. Và tôi cười theo. Tôi gập máy lại, kể cho" said, "các" current, "phụ huynh nghe vì sao con gái tôi ghét đọc sách…" ahead. Bottom overlay: chip "Chữ đang chạy theo giọng bạn", a waveform, controls row (quiet "Dừng chữ", the stop button linking to `Review`, quiet "Cỡ chữ"), caption "Nói xong thì bấm dừng. Tối đa 5 phút."
- **10 `Review`** (studio, 390×844). Session bar, rundown with Xem lại current. The paused take with a play button, a plain scrubber and 00:00 / 01:28. One instant fact, no AI: "Thời lượng 01:28" with a meter against 90 seconds and "Sát nhịp 90 giây." Dock: ink "Lưu lần ghi này" linking to `Feedback`, line "Ghi lại", caption "Chưa lưu thì bản ghi sẽ mất khi bạn rời trang."
- **11 `Feedback`**. Session bar ("Ngày 9 · Lần 1"), rundown with Nhận xét current. In order: the summary as a strong lead; a studio slate "Một việc cho ngày mai" with the one thing in display type and caption "Lời dặn này sẽ hiện ở phần Chuẩn bị của Ngày 10."; "Nghe lại đúng chỗ": the player, the marked timeline, a legend (Từ đệm · 4, Khoảng lặng dài · 1), the five moments as tappable rows, caption "Chạm vào một mốc để nghe lại đúng giây đó."; "Bốn con số" as a 2×2 of stat cards (Tốc độ with the pace gauge, Từ đệm, Khoảng lặng dài, Bám kịch bản with a meter); "3 việc cần sửa" as three folds, the first open, each with what happened as a quote and "Bài tập 2 phút"; "Bạn làm tốt" with two checks; a closed fold "Bản chép lời". Dock: ink "Xong hôm nay" linking to `Done`, line "Ghi thêm một lần".
- **12 `Done`** (Hôm nay tab, done state, 390×844). Tally off with "Đã lên sóng hôm nay"; title "Cắt. Tốt lắm, Minh Anh."; the streak as a very large 9 with "ngày liên tiếp" and "Hôm qua là 8."; the week strip with 8 and 9 done; a studio slate for tomorrow ("Ngày 10 · mở lúc 00:00", "Còn 5 giờ 12 phút", the day 10 title and skill); a switch row "Nhắc tôi lúc 20:00 mỗi ngày" (on); line "Xem lại lần ghi hôm nay". Tab bar.

### Gói Free, ngày nghỉ, hoàn thành

- **13 `FreeResult`**. The Nhận xét step on a Free account whose first-take AI review is used. Label "Ngày 2 · Lần 1 · 01:44", title "Đã lưu. Giờ tự chấm 20 giây." Three questions: "Bạn tự tin đến đâu?" (scale 1 to 5, 3 selected, ends "Rất run" / "Rất tự tin") · "Nói có trôi chảy không?" (Vấp nhiều / Vài chỗ (on) / Trôi chảy) · "Mắt nhìn ống kính?" (Ít / Lúc có lúc không / Hầu hết (on)). Card "Thời lượng": 01:44 with a bar against 90 seconds and "Dài hơn nhịp 90 giây 14 giây." A studio slate, the honest upgrade moment: label "HLV AI chưa nghe lần ghi này", title "Bạn tự thấy vài chỗ vấp. AI chỉ ra đúng giây nào.", three lines ("Tốc độ và từ đệm, đánh dấu ngay trên video" · "3 việc cần sửa kèm bài tập 2 phút" · "Một việc cần nhớ cho ngày mai"), signal "Mở HLV AI với Pro" linking to `Pro`, caption "500.000₫ mỗi tháng hoặc 2.499.000₫ mỗi năm.", link "Xem lại nhận xét AI của Ngày 1". Dock: ink "Xong hôm nay".
- **14 `RestDay`** (Hôm nay tab, 390×844). Label "Thứ Hai, 30 tháng 11". Title "Hôm qua bạn vắng mặt." Lead "Chuỗi 8 ngày vẫn giữ được nếu bạn dùng một ngày nghỉ." "7 ngày gần đây" as seven calendar cells (24 to 28 done, 29 unfilled with "Vắng", 30 today). A card "Ngày nghỉ còn lại 2/2" with caption "Mỗi lộ trình có 2 ngày nghỉ. Ngày nghỉ giữ chuỗi, không bỏ bài: Ngày 9 vẫn là bài tiếp theo." Ink "Dùng 1 ngày nghỉ, giữ chuỗi 8 ngày"; quiet "Bắt đầu chuỗi mới từ hôm nay". A compact studio slate "Ngày 9 vẫn mở" with the title and signal "Lên sóng Ngày 9". Tab bar.
- **15 `Complete`**. A studio slate: label "Hoàn thành thử thách", the number 30/30 very large, "Bạn đã lên sóng đủ 30 ngày." Two take thumbnails side by side ("Ngày 1 · 01:52", "Ngày 30 · 01:29") and line "Xem hai bản cạnh nhau". "Từ Ngày 1 tới Ngày 30": four rows with before → after. Three totals. Ink "Tạo thẻ chia sẻ" linking to `ShareCard`; line "Bắt đầu lộ trình mới"; caption "Lộ trình mới có 30 chủ đề khác. Bản ghi cũ vẫn nằm trong Hành trình." Tab bar.
- **16 `ShareCard`** (fixed 1080×1350, studio). Numbers only, no face or voice: brand, "30 ngày lên sóng", the number 30/30 at poster size, "Minh Anh", a contact sheet of 30 filled frames, three facts ("44 phút trước camera" · "Từ đệm 4,8 → 1,2 mỗi phút" · "Tự tin 2 → 4"), the line "Mỗi ngày 90 giây." and the placeholder "[TÊN MIỀN]".

### Hành trình, tài khoản, nâng cấp

- **17 `Journey`**. App bar, title "Hành trình", segmented Lộ trình (on) / Tiến bộ (links to `Progress`). Summary: 8/30 large, "ngày đã lên sóng", "8 ngày liên tiếp · còn 2 ngày nghỉ". Four week blocks, each a label, a count and its strip of frames. Week 2 is open with its seven days listed (8 done "2 lần ghi · 01:31" → `DayDetail`; 9 "Hôm nay" → `Prep`; 10 "Mở lúc 00:00"; 11 to 14 locked with titles visible). Week 4 has nine frames. Tab bar with Hành trình active.
- **18 `Progress`** (one tweak: plan Free or Pro, default Free). Segmented with Tiến bộ on. "Ngày 1 và hôm nay": two take thumbnails and line "Xem cạnh nhau". Three totals. "Bạn tự thấy" for everyone: a line chart of self-rated confidence and a bar chart of duration against a 90-second target line. "HLV AI đo được": four small line charts (Từ đệm mỗi phút, Tốc độ so với mục tiêu, Khoảng lặng dài, Bám kịch bản). On Pro all nine days are plotted. On Free only day 1 is plotted and a notice reads "Gói Free: AI đo bản ghi đầu tiên. Pro đo mọi lần ghi và nối thành đường." with a link to `Pro`. Charts follow the dataviz rules with no grid or axis line: 2.5px lines, markers with a surface ring, a soft filled track for a target, labels on the first and the latest point only, text in ink, never in the series colour.
- **19 `DayDetail`** (day 8). Back to Hành trình, "Ngày 8/30". Label "Tuần 2 · Kể chuyện · đã ghi 28/11", the day 8 title and skill. Take 2 as a card: player, "Lần 2 · 01:31 · 28/11 20:14", chips (174 tiếng/phút · 3 từ đệm · 96% kịch bản), an inset "HLV dặn", actions "Xem nhận xét", "Tải xuống", "Xóa". Take 1 as a compact row. A closed fold "Kịch bản của ngày này". Dock: line "Ghi thêm một lần", caption "Ngày đã ghi vẫn mở để bạn tập lại."
- **20 `Me`**. Avatar "MA", name, email, Pro chip. Sections: "Hồ sơ nói" (three rows, caption "AI viết các kịch bản chưa tạo từ hồ sơ này.", line "Sửa") · "Nhắc lên sóng" ("Email lúc 20:00", "Chỉ gửi khi hôm đó bạn chưa ghi · Asia/Ho Chi Minh", switch on) · "Ngôn ngữ giao diện" (Tiếng Việt on / English) · "Gói thành viên" ("Pro · đến 29 tháng 12, 2026", line "Quản lý", storage "312 MB / 50 GB" with a meter) · "Lộ trình" ("Tiếng Việt · bắt đầu 21/11", "8/30 ngày · còn 2 ngày nghỉ", quiet "Lộ trình mới") · quiet "Đăng xuất". Tab bar with Tôi active.
- **21 `Pro`**. Back link. Label "Pro", title "HLV AI nghe mọi lần ghi của bạn.", lead "Gói Free đủ để đi hết 30 ngày. Pro cho bạn biết chính xác cần sửa gì sau mỗi lần lên sóng." Period switch (Theo tháng / Theo năm · tiết kiệm 58%, on). Price 2.499.000₫ with "mỗi năm · khoảng 208.000₫ mỗi tháng · thẻ quốc tế $99". A Free / Pro comparison of seven rows. Ink "Chuyển khoản VietQR · 2.499.000₫" linking to `VietQR`; line "Thanh toán thẻ · $99". A notice with the two payment rules. Three folds: "Hết Pro thì bản ghi ra sao?" · "Thanh toán VietQR nhiều lần thì sao?" · "Bản ghi có riêng tư không?" (answers in `app/components/pricing.tsx`).
- **22 `VietQR`**. Back to Pro. Label "Thanh toán VietQR", title "Quét mã để thanh toán." A framed square placeholder "[MÃ VIETQR]". Amount 2.499.000₫, "Pro 12 tháng". A card with "Nội dung chuyển khoản", the reference "S30 8F2K9Q" and line "Sao chép". Status with tally: "Đang chờ thanh toán. Trang tự kiểm tra mỗi 5 giây." Caption "Thời hạn trả trước được cộng vào sau ngày hết hạn hiện tại." Three steps.

### Web, desktop, system

- **`Landing`** (page, 1440, fluid) and **`LandingMobile`** (390). Hero, "Bạn lên hình để làm gì?" with the four audiences, a five-minute session in three steps, the 30 days in four stages, the feedback you can act on, privacy, Free against Pro, questions, final call. One marked placeholder for real day 1 / day 30 footage.
- **`Pricing`** (page, 1440, fluid). Free against Pro, period switch, both payment rails, questions.
- **`DeskToday`**, **`DeskStudio`**, **`DeskFeedback`**, **`DeskJourney`** (pages, 1440). The same content as the phone screens in two-column layouts.
- **`System`** (1440). The owner's three rules, the three surface sets, colours with roles, the single typeface and its scale, radii and shadows, components, the black room, data marks.
- **`Emails`** (1280). The daily reminder, the streak-at-risk reminder and the sign-in code, restyled; subjects and facts from `lib/reminder-email.ts`. No emoji.

## What changes in the product

| Change | Needs |
|---|---|
| One-flow session; three tabs; Hành trình replaces Library and Progress | UI and routing only; loaders exist |
| Shorter onboarding; goal step; profile summary instead of an eleven-field review; device check during the AI wait | UI; the same three API calls chained |
| Yesterday's coach note on Hôm nay and Chuẩn bị | Read the latest `next_focus` already stored in `recording_feedback.feedback_json` |
| Marked timeline | Fillers already carry `start_ms`; add pause positions to the metrics JSON in `lib/speech-metrics.ts` (older analyses show fillers only) |
| Self-check after each take | New table (recording, confidence 1–5, fluency 1–3, eye contact 1–3), one route, progress loader |
| Duration against 90 seconds | `recordings.duration_ms` already stored |
| Rest days, 2 per plan | New table (plan, local date), streak rule in `lib/progress.ts`, one route |
| Share card | Drawn in the browser from progress data; no backend |
| Web fonts | One family, Be Vietnam Pro in weights 400 to 700, self-hosted or from Google Fonts |

## Canvas authoring rules

- One file per artboard under `project/` in the scratch canvas folder; `project/kit.css` is shared and has one owner. Do not edit it from a parallel task: use inline styles or the artboard's own `<helmet><style>` for one-off needs.
- Copy the head and helmet lines of `Main.dc.html` exactly (support script, kit link, the single Be Vietnam Pro font link, `body{margin:0}`).
- No `border`, `outline` or underline in any artboard; use the kit's tiles, tonal fills and spacing.
- Close every element, including SVG children (`<path ...></path>`); quote every attribute; no `{{` in copy; write `&amp;` for `&`.
- The root is `<div class="s30 phone">` (add `is-studio` for the dark room); `$preview` in `data-props` matches the frame size in `project/canvas.json`.
- Links between artboards are `<a href="Name.dc.html">` styled as the button itself; never a button inside a link.
- Always include the `<script type="text/x-dc" data-dc-script>` block with `class Component extends DCLogic`.
- Check each artboard with the local preview (`preview/shot.cjs Name:390`), which reports its size, overflow, fonts and errors; `preview/verify_all.py` runs it over every board in the index at its indexed size. Shoot a screen that has a sticky dock at its full height, or the dock is drawn mid-page.
- The scratch canvas folder and its preview scripts live only in the session that drew them; the canvas artifact is the durable copy and can be read back file by file.
- Rules in an artboard's own `<helmet><style>` must start with `.s30 `, or the kit's rules win on specificity. `.s30 .stack` and the other helpers do not match the root element itself.
- Boolean attributes need a hole (`open="{{ true }}"`); a bare `open` is read as false.

## What was drawn beyond the specs

Small additions and departures made while drawing, each easy to reverse if the owner prefers the spec as written:

- Day numbers carry no leading zero on any screen ("Ngày 9/30", cells 1 to 30).
- `Login` sits in a black tile with a "Ngày 1/30" label; the code step has a field label "Mã đăng nhập 6 số".
- `OnbGoal` options toggle; the "Dán từ AI của bạn" tab on `OnbAbout` is drawn but its paste state is not.
- `OnbSetup` groups its fields into three white tiles; `OnbCheck` lays the three checks on a glass panel over the camera so the preview stays large; `OnbReady` shows a four-row mini sheet of the 30 days in its black tile.
- `Studio` has its own top overlay (close, REC with timecode, settings) instead of the session bar, so the camera fills the screen; its controls sit on glass.
- `Prep` has a heading over the three numbered tips; `Review` marks the take "Chưa lưu"; `Feedback` repeats the timeline's marks in two stat tiles and tints fillers orange and the long pause indigo in the transcript (the caption says "tô cam" and "tô tím").
- `RestDay` adds a weekday row above the seven day tiles; day 30 on `ShareCard` and on `Complete` is blue.
- `VietQR` shows a blue waiting dot, because red is reserved for recording; `DayDetail` draws "Xóa" in neutral gray for the same reason.
- `Pro` draws its three questions open so the answers can be reviewed and tints the Pro column of the comparison; `Pricing` and `Pro` share one period switch ("Theo năm · tiết kiệm 58%").
- `Progress` defaults to the Free plan (the Pro variant is one tweak away), labels only the first and the latest point, and writes the pace target as 160.
- `Me` makes the reminder time tappable so the hour can still be changed; "Sửa" and "Quản lý" are quiet blue text actions.
- `DayDetail` holds a sample day 8 script; `Emails` shows the three mails at 373px with a one-line caption on when each is sent.
- `DeskStudio` puts the teleprompter settings in a rail beside the camera, with "Cuộn chữ theo" above a full-width switch.
- `LandingMobile` imports `Landing`, so the two share one source and one set of copy.

## Phases

| # | Phase | Status |
|---|---|---|
| 1 | Interview, design language, kit, reference screen | done |
| 2 | All artboards on the canvas, each rendered locally with no errors or overflow | done (first look) |
| 2b | Look redone under the owner's three rules on all 31 artboards | done (canvas version 17) |
| 3 | Owner review and revisions | pending |
| 4 | Apply to the web app (tokens, shell, screens, new features with migrations), in the order the owner accepts | pending |

**Verification on 2026-11-29 (canvas version 17).** All 31 artboards were rendered at their indexed size: no script error, no horizontal overflow, and every frame matches the height of its content. Each file carries one font link, and only Be Vietnam Pro appears in computed styles. A computed-style audit of every element found no border, outline, underline, inset ring, dashed stroke, text-transform or emoji. A rendered-contrast audit found no text below 4.5:1. The interactive boards respond to clicks: the landing page's audience tabs, the period switches on `Pricing` and `Pro`, the sign-in code step and the goal options.
