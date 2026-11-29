# Speak 30 Days: business-model benchmarks

Researched 2026-11-29 (UTC). Every price below was seen on that date unless a different date is given. Claude/Anthropic pricing is out of scope because it is being researched separately.

Contents: 1 Bottom line · 2 Competitors · 3 Vietnam willingness-to-pay · 4 Conversion benchmarks · 5 Infrastructure unit costs · 6 Growth loops · 7 Business-model options · 8 Limitations · 9 Unresolved questions

Source credibility labels: **O** = official vendor page or docs. **AS** = official App Store listing (region-specific, and SKUs are often unlabeled). **F** = regulatory filing or government statistics. **A** = academic or peer-reviewed. **CR** = metric reported by the company itself. **P** = press. **3P** = third party, vendor marketing or reseller (weighted lower). The tag (est.) marks my own calculation or judgment.

## 1. Bottom line

- **The current model sells a subscription to a 30-day program that ends, and gives most of that program away free**. Free users get the full plan, recording, metrics and roughly 13 coached days (3 per rolling week). What Pro adds is extra coaching, storage that one program does not need, and features that are switched off or "coming soon" (est., from the stated packaging).
- **The VND price is high for Vietnam**. 299,000 VND/month is about 2x ELSA Pro monthly (145,000 VND) and 2.3x ChatGPT Go or Google AI Plus (132,000 VND). It is also about 3x the RevenueCat median monthly price for India and Southeast Asia ($3.75). It equals 3.3% of the Q3 2026 average monthly worker income of 9.2 million VND.
- **The VietQR payment rail is prepaid by design, and the market expects that**. VietQR is a push transfer, so it cannot auto-renew. Spotify, ELSA and Prep all sell non-renewing packages in Vietnam. That means the VietQR "monthly plan" already works as a 30-day pass.
- **Benchmarks favour a firmer paywall placed after a real free experience**. In RevenueCat's 2026 data, hard-paywall apps turn 10.7% of downloads into payers by day 35, against 2.1% for freemium apps, and one-year retention on annual plans is almost the same (27% vs 28%). India and Southeast Asia convert much worse: 15.2% trial-to-paid and 0.7–1.4% download-to-paid.
- **Cloudflare costs do not constrain pricing**. Whisper plus R2 storage for a completed 30-day video program costs about $0.03 (est.). Unit economics are driven by Claude coaching and payment fees. Polar keeps about 8–9% of a $19 card payment (est.).
- **Ranked recommendation**:
  1. Hybrid: week 1 free, then a one-time 30-day Program Pass, plus an annual membership for repeat programs. Drop the monthly subscription.
  2. Week 1 free, then the Program Pass only.
  3. Keep freemium, with tighter limits and Vietnamese prices.

## 2. Competitor pricing and packaging (seen 2026-11-29)

| Product | Free tier | Trial | Monthly | Annual | Lifetime / one-time | Gated features | Source (cred.) |
|---|---|---|---|---|---|---|---|
| Yoodli | 5 sessions per lifetime; free-user data may be used for training | Not stated | Not listed (billed yearly only) | Pro $8/mo ($96/yr); Advanced $20/mo ($240/yr) | None | Pro: live AI roleplays, feedback on uploaded recordings. Advanced: unlimited roleplays, data kept out of training | [yoodli.ai/pricing](https://yoodli.ai/pricing) (O) |
| Orai | Free download; whether a free tier exists is disputed | 7 days (3P only) | $12.99 | $49.99 | $99.99 lifetime | Full lessons and feedback | [US App Store](https://apps.apple.com/us/app/orai-improve-public-speaking/id1203178170) (AS) |
| Poised | "Poised Free" (limits not stated) | Yes, length not stated | $19 | $13/mo billed yearly ($156) | None | Real-time meeting feedback, unlimited meetings | [poised.com/pricing](https://poised.com/pricing) (O; the page also contains a placeholder price block) |
| Speeko | "Main features free forever", basic insights | 7 days | $29.99 web; $24.99 App Store | $99.99 ($8.33/mo) | $299.99 lifetime; $99.99 one-year gift | Personalised feedback, real-time guidance, 1,000+ exercises | [speeko.co](https://speeko.co/subscriptions) (O), [App Store](https://apps.apple.com/us/app/speeko-ai-for-public-speaking/id1071468459) (AS) |
| VirtualSpeech | None stated | None for individuals; organisations get 1–2 week pilots | $45 | $399 | None | Everything (the individual plan is the full library plus AI feedback) | [virtualspeech.com](https://virtualspeech.com/pricing) (O) |
| BoldVoice | First lesson only; "limited" practice on your own text | 7 days on yearly | $24.99 | $149.99 | Not listed | Personalised journey, 500+ video lessons, unlimited AI feedback | [start.boldvoice.com](https://start.boldvoice.com/start) (O), [App Store](https://apps.apple.com/us/app/boldvoice-accent-training/id1567841142) (AS) |
| ELSA Speak (Vietnam, VND) | Limited lessons | 7 days (Premium) | Pro 145,000; Premium 635,000 | Pro 1,095,000; Premium 1,590,000–2,745,000 depending on channel | Pro lifetime 2,195,000 (list 4,501,000; code BLACKFRIDAY takes off 1,199K more). Premium lifetime 6,800,000. Prepaid 3-month (365,000) and 6-month (685,000) Pro packs | Pro: full lessons. Premium: AI conversation, speech analyzer, exam prep | [vn.elsaspeak.com](https://vn.elsaspeak.com/homepage) (O), [Thế Giới Di Động](https://www.thegioididong.com/phan-mem-elsa) (retailer), [VN App Store](https://apps.apple.com/vn/app/elsa-speak-english-learning/id1083804886) (AS) |
| Speak (speak.com) | None | 7 days; a payment method is required | Premium $17.99; Premium Plus $39.99 | Premium $83.99; Premium Plus $164.99 (other listed variants $109.99 and $119.99) | None | Everything. Plus adds unlimited personalised lessons and Speak Tutor | [US App Store](https://apps.apple.com/us/app/speak-learn-english/id1286609883) (AS), [help.speak.com](https://help.speak.com/en/articles/5458519-is-a-free-trial-available) (O) |
| Praktika | Free to use, with limits | 7 days (reported from the JP listing; 3P) | $9.99 | $119.99 (variants $59.99–$139.99); 3 months $49.99 | None | Unlimited speaking, all avatars, tutor memory, daily challenges | [US App Store](https://apps.apple.com/us/app/praktika-ai-language-tutor/id1624701477) (AS), [help center](https://intercom.help/praktika-ai/en/articles/11684862-what-subscription-plans-does-praktika-offer-and-what-is-included-in-the-paid-plan) (O) |
| Prep (prepedu.com, Vietnam, VND) | 1 AI-graded Speaking test and 1 Writing test per month; no card needed | None (it uses the free tier instead) | n/a | n/a | Packs that do not renew: IELTS Pro 3 months 599,000; IELTS 90-day test pack 2,000,000; courses 800,000–7,500,000 | Unlimited practice in all 4 skills, AI assistant, video courses | [Prep pricing](https://prepedu.com/vi/ielts/lab/pricing) (O), [VN App Store](https://apps.apple.com/vn/app/prep/id1513736434) (AS) |
| TalkStride (one 60-second prompt a day; pace, pauses, fillers) | Free download | 3 days on weekly | $2.99/week | $89.99 | None | Pro feedback | [App Store](https://apps.apple.com/app/id6785518411) (AS) |
| 75 Hard (official challenge app) | None ("Requires Subscription") | Not stated | $4.99 | $39.99 | Used to be a one-time purchase; users complained when it switched (3P) | The whole program | [US App Store](https://apps.apple.com/us/app/75-hard/id1502228408) (AS) |
| 1 Second Everyday (daily video diary) | Core app free | Yes on yearly, length not stated | $9.99 | $49.99 | One-time add-ons: backup $4.49, watermark removal $4.99 | Unlimited projects and backup, collaboration, no branding | [US App Store](https://apps.apple.com/us/app/1-second-everyday-video-diary/id587823548) (AS) |

What the table shows:
- **Western speech coaches charge about $10–30 a month and $50–160 a year**, with VirtualSpeech an outlier at $45/$399. Their free tiers are thin (5 sessions, the first lesson, basic insights) and their trials last 7 days. Speak 30 Days' $19/$99 is mid-market, but its free tier is more generous than any of them.
- **Lifetime and one-time options are common in this niche**: Orai, Speeko, ELSA, Prep's packs and 1SE's add-ons all have them. In Vietnam, ELSA leads its promotions with lifetime offers.
- **None of the products checked sells a fixed 30-day speaking program as a one-time product**. Voixe ("Build Camera Confidence in 30 days", [Product Hunt](https://www.producthunt.com/p/voixe-the-app)) is the closest in positioning but publishes no pricing.

## 3. Vietnam willingness-to-pay and payment rails

| Reference point | Price (VND) | ≈ USD (est., at 26,100 VND/USD) | Source (cred.) |
|---|---|---|---|
| Spotify Premium | 65,000/mo; prepaid 1, 3, 6 or 12 months (650,000/yr) that do not auto-renew | 2.49 | [spotify.com/vn-vi](https://www.spotify.com/vn-vi/premium/) (O) |
| ChatGPT Go | 132,000/mo including VAT (launched Oct 2025) | 5.06 | [Báo Quốc tế, 15 Oct 2025](https://baoquocte.vn/openai-ban-goi-chatgpt-go-chi-132000-dong-tai-viet-nam-330908.html) (P), [VnExpress, 10 Oct 2025](https://e.vnexpress.net/news/tech/tech-news/openai-s-most-affordable-chatgpt-plan-now-available-in-vietnam-4949761.html) (P) |
| Google AI Plus / AI Pro | 132,000 / 489,000 per month; students get Plus free for one year | 5.06 / 18.74 | [gemini.google/vn](https://gemini.google/vn/subscriptions/?hl=en) (O) |
| ChatGPT Plus | 522,500/mo | 20.0 | [Báo Quốc tế](https://baoquocte.vn/openai-ban-goi-chatgpt-go-chi-132000-dong-tai-viet-nam-330908.html) (P) |
| ELSA Pro | 145,000/mo; 365,000 per 3 months; 1,095,000/yr; 2,195,000 lifetime | 5.56 / 13.98 / 41.95 / 84.10 | See section 2 |
| Prep IELTS Pro | 599,000 per 3 months, no auto-renew | 22.95 | See section 2 |
| RevenueCat India + SE Asia median | $3.75/mo, $18.32/yr | ≈ 98,000 / 478,000 VND | [RevenueCat SOSA 2026](https://www.revenuecat.com/state-of-subscription-apps-2026/) (O, platform dataset) |
| **Speak 30 Days today** | **299,000/mo; 1,499,000/yr** (card price $19/$99) | **11.46 / 57.43**, about 40% below the card price | `lib/billing/plans.ts` |
| Average monthly worker income, Q3 2026 | 9.2 million (urban 10.7M and rural 8.0M are 9-month averages) | — | [NSO, 3 Oct 2026](https://www.nso.gov.vn/tin-tuc-thong-ke/2026/10/thong-cao-bao-chi-ve-tinh-hinh-lao-dong-viec-lam-quy-iii-va-9-thang-nam-2026/) (F) |

Findings:
- **Price band**. Mass-market digital subscriptions in Vietnam cost 65,000–145,000 VND a month, and premium AI tools cost 489,000–522,500. At 299,000, Speak 30 Days sits in the gap between them without the premium tools' brand. For a learning product, Vietnamese buyers will most likely compare against ELSA Pro's 1,095,000 per year and 2,195,000 lifetime (est.).
- **Prepaid is the norm**. Spotify sells non-renewing packs of 1–12 months. ELSA sells prepaid 1/3/6/12-month and lifetime codes in Thế Giới Di Động stores. Prep's Pro plan "does not auto-renew". Monkey Stories sells 6-month, 1-year and lifetime packs ([TGDĐ](https://www.thegioididong.com/game-app/ung-dung-monkey-stories-hoc-tieng-anh-danh-cho-tre-em-220790), retailer). Lifetime deals sold through promotions, like ELSA's Black Friday code, are a strong local habit.
- **Bank transfer and QR are growing fastest; cards are a minority**:
  - VietQR transactions grew 52% in volume and 85% in value (Jan–Oct 2025, year on year). Nearly 90 million mobile-banking accounts scan VietQR codes ([NAPAS](https://en.napas.com.vn/napas-2025-member-organization-conference-184260317124736875.htm), O).
  - Worldpay's 2025 mix for Vietnamese e-commerce is wallets 38%, bank transfer 28% (rising to 35% by 2030), cash on delivery 16%, credit cards 12% (falling to 10%) and debit cards 4% ([Antom citing Worldpay](https://www.antom.com/markets/vietnam), 3P).
  - About 21.1 million credit cards are in circulation ([State Bank official via VnBusiness, 19 Nov 2026](https://vnbusiness.vn/the-tin-dung-noi-dia-tang-63-vi-sao-cong-nhan-van-kho-tiep-can.html), P) for roughly 100 million people.
  - E-wallets are the largest online payment method, but the app currently accepts only cards (Polar) and bank transfer (VietQR).
- **Vietnamese users do pay for AI, but the totals are small**. Through the app stores they spent $7.15M on ChatGPT and $1.71M on Claude in H1 2026, and revenue per download is about one-fifth of the global average ([Sensor Tower via VnExpress, 2 Sep 2026](https://e.vnexpress.net/news/tech/vietnam-innovation/vietnamese-spend-1-7m-on-claude-7-1m-on-chatgpt-5115931.html), P). Web checkouts are not included in those figures.

## 4. Conversion benchmarks

| Metric | Value | Source (cred.) |
|---|---|---|
| Download-to-paid by day 35, hard paywall vs freemium | 10.7% vs 2.1% (the 2025 report had 12.1% for hard paywalls) | RevenueCat SOSA 2026 (published Mar 2026; 2025 data from 115k+ apps) (O) |
| Annual-plan retention after one year, freemium vs hard paywall | 28% vs 27% | RevenueCat SOSA 2026 |
| Trial-to-paid by trial length | 4 days or less 25.5%; 5–9 days 37.4%; 17–32 days 42.5% | RevenueCat SOSA 2026 |
| India + SE Asia (IN/SEA) | Trial-to-paid 15.2%. Day-35 download-to-paid 0.7% (the page also shows 1.4%). Refunds 7.7% (North America 3.4%). First renewal 46% for monthly plans, 22% for yearly | RevenueCat SOSA 2026 |
| Education category | Day-35 download-to-paid 3.1% (iOS). Day-30 download-to-trial 6.5%. Median prices $9.99/mo and $44.99/yr. Annual plans dominate (59–66%, a range shared with Travel and Shopping). 50.3% of trials last 5–9 days | [RevenueCat Education](https://www.revenuecat.com/state-of-subscription-apps-2026-education) (O) |
| Plan mix and retention, all categories | 42% of subscriptions monthly and 34% yearly. After one year, 28% of yearly and 8% of monthly subscribers remain | RevenueCat SOSA 2026 |
| AI apps | 41% more revenue per payer, but they churn 30% faster. One-year retention on monthly plans is 6.1%, vs 9.5% for non-AI apps | RevenueCat SOSA 2026 |
| Education revenue mix | Weekly 52%, annual 22%, one-time 17%, monthly 9%. Trial users bring 50.4% more 12-month LTV than people who buy directly | [Adapty, updated 8 Apr 2026](https://adapty.io/blog/education-app-subscription-benchmarks/) (O, 16k apps) |
| All categories (Adapty) | Install-to-trial 11.2%; trial-to-paid 27.8%. One-time and lifetime purchases were 10.3% of revenue (6.4% in 2023) | [Adapty SOIS 2026](https://adapty.io/state-of-in-app-subscriptions-report/) (O) |
| Duolingo, best-in-class freemium | 13.1M paid subscribers out of 153.1M MAU, which is 8.6% (est., computed). 64.9M DAU, up 29% year on year | [Q3 2026 shareholder letter, SEC 8-K, 3 Nov 2026](https://www.sec.gov/Archives/edgar/data/0001562088/000162828026069474/q3fy26duolingo9-30x26share.htm) (F) |
| Freemium vs trial (mostly B2B SaaS) | Freemium: 3–5% is good, 6–8% great. Trial: 8–12% is good, 15–25% great | [Lenny's Newsletter, 2023](https://www.lennysnewsletter.com/p/what-is-a-good-free-to-paid-conversion) (3P, survey of 1,000+ products) |
| Trials without a card vs card required | Trial-to-paid 18.2% without a card vs 48.8% with one. But 8.5% of visitors start a no-card trial vs 2.5% for a card trial, so per visitor about 1.5% vs 1.2% end up paying (est., computed) | FirstPageSage via [Adapty, 1 Mar 2026](https://adapty.io/blog/trial-conversion-rates-for-in-app-subscriptions/) (3P, 86 SaaS firms, 2022–2025) |
| Completion, paying vs free learners | edX 2017–18: 3.13% of all participants completed, vs 46.02% of learners who paid for the verified track | [Reich & Ruipérez-Valiente, Science 2019, Table S3](https://webs.um.es/jruiperez/papers/journals/2019_Science_MOOCPivot_postprint.pdf) (A; correlation, not cause) |

What this means for Speak 30 Days (est.):
- **These are app-store benchmarks**. A web app with Polar and VietQR checkout has more friction, and IN/SEA results run at roughly one-third to one-half of global medians. A starting assumption to test is that 1–3% of sign-ups pay under freemium, and 3–8% with a paywall at day 8. These are planning ranges, not forecasts.
- **Trial length matters**. Trials of 5–9 days convert much better than trials of 4 days or less. That supports making the whole first week (week 1 of the plan) free rather than handing out 3 free sessions.
- **Card-required trial benchmarks apply only to card payers**. VietQR users cannot start a card-required trial. Per visitor, the SaaS data shows no-card trials doing slightly better anyway.

## 5. Infrastructure unit costs

| Item | Price | Source (page last modified) |
|---|---|---|
| Workers AI `@cf/openai/whisper-large-v3-turbo` | $0.0005 per audio minute (46.63 neurons/min). Neurons cost $0.011 per 1,000 beyond a free 10,000 neurons/day, on both Free and Paid plans | [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/) (O, 2026-11-18) |
| R2 Standard | $0.015/GB-month. Class A operations $4.50 per million, Class B $0.36 per million. Egress free. Free tier: 10 GB-month, 1M Class A, 10M Class B | [R2 pricing](https://developers.cloudflare.com/r2/pricing/) (O, 2026-10-30) |
| R2 Infrequent Access | $0.01/GB-month. Class A $9.00 per million, Class B $0.90 per million. Retrieval $0.01/GB. 30-day minimum storage. No free tier | Same page |
| Workers Paid | $5/month minimum. Includes 10M requests and 30M CPU-ms, then $0.30 per million requests and $0.02 per million CPU-ms. D1 includes 25B rows read, 50M rows written and 5 GB | [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) (O, 2026-11-18) |
| Workers Logs | 20M events included, then $0.60 per million. **Switches to Cloudflare Observability pricing on 1 Dec 2026** | Same page |
| Containers (media clean-up), for context | Memory $0.0000025/GiB-s, CPU $0.000020/vCPU-s, disk $0.00000007/GB-s. Included: 25 GiB-h, 375 vCPU-min, 200 GB-h | [Containers pricing](https://developers.cloudflare.com/containers/pricing/) (O, 2026-11-13) |
| Polar fees, for context | Starter plan: 5% + $0.50. Early Member plan (organisations created before 27 May 2026): 4% + $0.40, plus 0.5% on subscriptions. Non-US cards add 1.5%. $15 per dispute | [Polar pricing](https://polar.sh/resources/pricing) (O) |
| SePay, for context | Free for 50 transactions/month; Startup plan from 120,000 VND/month | [sepay.vn](https://sepay.vn/bang-gia.html) (O) |

Per-user estimates (est.), based on the recorder settings in the repo: 1.5 Mbps video, 64 kbps audio and a 48 kbps analysis track. Media clean-up uses a `standard-1` container.
- **Storage quota**: a 90-second video take is about 18 MB, so 30 takes come to about 0.54 GB. The 1 GiB free quota therefore holds about 59 video takes. A user who records twice a day reaches the quota around day 30, and one who records more often reaches it mid-program.
- **Whisper**: each take costs about $0.00075, so one take a day for 30 days is about $0.02. The free 10,000 neurons/day cover about 140 takes per day across the whole account. Media clean-up runs Whisper a second time and adds roughly $0.002–0.005 of container time per take.
- **R2 storage**: one program's video costs about $0.008/month to store, or about $0.10/year if kept. A Pro user who fills all 50 GiB costs about $0.80/month.
- **Payment fees**: Polar keeps about $1.54 (8.1%) of a $19 monthly payment made with a non-US card on the Early Member plan, or $1.74 (9.1%) on Starter. On a one-time payment of $12.99–14.99, the fixed fee pushes the share to roughly 8–10%. VietQR through SePay has no percentage fee.
- **Vendor and adoption risk**: three changes are coming or possible. Workers Logs pricing changes on 1 Dec 2026. Container snapshot pricing will be set at general availability. Polar's Early Member rate ends if the organisation upgrades to a paid plan.

## 6. Growth loops for a 30-day challenge

| Loop | Comparable example and evidence | Fit (est.) |
|---|---|---|
| Day 1 vs day 30 "transformation" share (a clip or a metrics card) | Spotify Wrapped 2025 had 200M engaged users and 500M shares in its first 24 hours, with shares up 41% on the year before ([TechCrunch](https://techcrunch.com/2025/12/04/spotify-says-wrapped-2025-is-its-biggest-yet-with-200m-users-in-its-first-day), CR). #75Hard passed about 1B TikTok views ([Tom's Guide](https://tomsguide.com/features/what-is-the-75-hard-challenge-heres-everything-you-need-to-know-about-the-trending-lifestyle-rule), P). Thousands of Duolingo users share their streaks every day ([2022](https://blog.duolingo.com/how-duolingo-streak-builds-habit), CR) | High. The day 1 comparison already exists. Default to a metrics-only card, because faces and voices are sensitive |
| Completion certificate with LinkedIn "Add to profile" | LinkedIn says members who list certifications get 6x more profile views ([LinkedIn, 2014](https://blog.linkedin.com/2014/11/20/showcase-your-professional-certifications-on-linkedin-in-one-click); CR, old and self-reported) | Medium-high. Cheap to build, but needs a completion rule (e.g., 24 or more of the 30 days) |
| Two-sided referral rewarded in coaching days | Referred customers are worth at least 16% more, and their retention advantage does not fade ([J. Marketing 2011](https://faculty.wharton.upenn.edu/wp-content/uploads/2012/04/Schmitt-Skiera-vandenBulte-2011-Referral-Programs-Customer-Value.pdf), A). Referred customers also have higher margins and lower churn ([JMR 2018](https://faculty.wharton.upenn.edu/wp-content/uploads/2017/07/VdB-et-al.-JMR-2018.pdf), A). Third-party descriptions say Duolingo rewards referrals with free Super time (3P) | High. The reward only costs Claude usage |
| Cohort start dates and accountability buddies | A study of 397,456 stickK commitments found that 6–8-week commitments with weekly reporting to an external referee, plus money at stake, succeed most often ([Jangra et al., ICWSM 2024](https://ojs.aaai.org/index.php/ICWSM/article/view/31440), A). Duolingo learners with a Friend Streak are 22% more likely to do their daily lesson, and learners with friends are 5.6x more likely to finish a course ([2024](https://blog.duolingo.com/product-lessons-friend-streak/), [2023](https://blog.duolingo.com/friends-social-features/); CR, correlation only). altMBA cohorts report 96–97% completion (self-reported), against 3.13% for MOOCs | Medium. Probably the strongest retention lever, but it needs social features |
| Streak protection (freeze or repair, wager) | Duolingo's Streak Wager raised day-7 retention by 14% ([2017](https://blog.duolingo.com/how-streaks-keep-duolingo-learners-committed-to-their-language-goals)). Learners who reach a 7-day streak are 3.6x more likely to finish a course, and letting users equip two freezes raised daily active learners by 0.38% ([2022](https://blog.duolingo.com/how-duolingo-streak-builds-habit)) (CR) | High. A strict "30 consecutive days" rule needs a forgiving mechanic |

## 7. Business-model options (ranked)

### Option 1 (recommended): Hybrid. Week 1 free, then a one-time 30-day Program Pass, plus an annual membership

- **Packaging**: week 1 (days 1–7, self-introduction) is free and fully coached, so free coaching stops at 7 sessions per user. Days 8–30 need a Pass. The Pass covers coaching, the day-30 reflection, the day 1 vs day 30 report, a certificate, and clean-up once it ships. It is a one-time purchase, valid for about 45 days so missed days are not lost. The annual membership adds further programs (a new level, goal or language), 50 GiB of storage and clean-up. The monthly subscription is dropped because the Pass replaces it, so each payment rail still has two SKUs. If scripts for all 30 days are generated at sign-up, consider generating weeks 2–4 only after purchase.
- **Prices to test (est.)**:
  - Pass: 199,000–249,000 VND by VietQR, or $12.99–14.99 by card. That sits between ELSA Pro's 1-month (145,000) and 3-month (365,000) packs.
  - Annual: 999,000–1,199,000 VND, close to ELSA Pro's 1,095,000, or $79–99 by card.
  - Lifetime: not recommended unless coaching is capped, because every session has an ongoing Claude cost. ELSA can offer lifetime because each extra session costs it very little.
- **Pros**:
  - It suits a program with an end date and a VietQR rail that cannot auto-renew.
  - It matches the prepaid habits shown by Spotify, ELSA and Prep in Vietnam.
  - The paywall comes after a full free week, which is the trial length that converts best.
  - People who pay complete far more often (46% vs 3% on edX, although that is correlation).
  - Day 30 is a natural moment to sell the annual plan.
- **Cons**:
  - Revenue per Pass buyer is capped unless the annual upsell works, and that needs more than one program worth repeating.
  - A low card price loses roughly 10% to Polar fees.
  - Auto-renew revenue from card users goes away.
  - A hard lock at day 8 means fewer free users finish and share. If tests show sign-ups or referrals falling, keep recording and metrics free after day 8 and lock only coaching.
- **Architecture fit is good**: entitlements are already time-boxed (`polar_pro_until`, `sepay_pro_until`), SePay orders are already prepaid, and Polar supports one-time products ([docs](https://polar.sh/docs/features/products)).

### Option 2: Week 1 free, then the Program Pass only

- **Packaging**: the same free week and Pass as Option 1, without the membership. After day 30, users buy another Pass.
- **Pros**:
  - The simplest offer to explain: "one price, one program".
  - The cleanest fit with VietQR.
  - No recurring-billing support load.
- **Cons**:
  - No recurring revenue: LTV is simply the Pass price times how often people buy again.
  - It gives up the annual-plan economics that dominate Education (59–66% of plans are annual).
- **Evidence**:
  - Prepaid norms in Vietnam and Prep's non-renewing Pro.
  - One-time purchases rising to 10.3% of all app revenue, and 17% in Education (Adapty).
  - The backlash when 75 Hard moved from a one-time price to a subscription.

### Option 3: Keep the freemium subscription, with tighter limits and Vietnamese prices

- **Packaging**:
  - Free: keeps the plan, recording and metrics, but coaching becomes 3 sessions in total instead of 3 per rolling week.
  - Pro in Vietnam (est.): 149,000 VND/month prepaid and 990,000 VND/year.
  - Pro by card (est.): $12.99/month or $79/year, with a 7-day card trial on the yearly plan.
- **Pros**:
  - Lowest switching cost.
  - Mirrors the Western competitors.
  - Annual plans are the norm in Education.
- **Cons**:
  - At day 35, freemium converts about 5x worse than a hard paywall.
  - The program ends at day 30, so monthly renewals will probably fall below the 46% first-renewal median for IN/SEA (est.).
  - A VietQR "monthly" plan is still a manual repurchase.
  - An annual plan for a 30-day product only works if there is more than one program.
- **Evidence**: RevenueCat shows 2.1% for freemium overall and 0.7–1.4% for IN/SEA by day 35. Duolingo's 8.6% paid share is the ceiling for a huge freemium habit app, not a target for a new one.

### Trade-off matrix (est.)

| Dimension | Option 1: Hybrid | Option 2: Pass only | Option 3: Freemium subscription |
|---|---|---|---|
| Expected conversion | Medium-high | Medium-high | Low |
| Revenue per payer | High (Pass plus annual upsell) | Medium | Medium (churn at day 30) |
| Fit with VietQR and Vietnamese norms | High | High | Medium |
| Fit with a program that ends at day 30 | High | High | Low |
| Claude cost from free users | Capped at 7 sessions | Capped at 7 sessions | Capped at 3 sessions |
| Build effort | Medium | Low-medium | Low |
| Adoption risk | Medium: the annual upsell needs a second program | Low | Low to build, but high revenue risk |

Next steps, in order:
1. Before changing prices, instrument the funnel: sign-up, day 7 reached, paywall viewed, purchase by payment rail, day 30 completed, share or referral.
2. Launch the Pass on both rails. A/B test 199,000 vs 249,000 VND and $12.99 vs $14.99.
3. Ship the day-30 share card and the certificate together with the Pass.
4. Take disabled and "coming soon" features off the paywall until they ship. Selling them invites refunds and disputes: IN/SEA refunds run at 7.7%, and Polar charges $15 per dispute.

## 8. Limitations

- **Conversion data is mostly from mobile app stores** (RevenueCat, Adapty). None of it covers web-only apps with bank-transfer checkout, and none isolates Vietnam: IN/SEA also includes India.
- **App Store listings show many unlabeled SKUs**: I reported the labeled ones and noted the variants. Prices differ by region.
- **No Vietnamese survey of willingness-to-pay in VND for edtech was found**: the price band is inferred from list prices and wage data.
- **The margin of each option is incomplete** because Claude cost per coaching session was out of scope.
- **VND conversions use about 26,100 VND/USD**: that is the Vietcombank transfer selling rate on 15 Oct 2026, via [Stockbiz](https://stockbiz.vn/ty-gia); the rate for 29 Nov 2026 was not found.
- **Not researched**: Vietnamese tax and business-registration rules for domestic VietQR sales, and adding e-wallet payments (MoMo, ZaloPay).

## 9. Unresolved questions

1. What are the real funnel numbers today: sign-ups, day-7 retention, how often users hit the coaching limit, and paid conversion by payment rail?
2. What does one coaching session cost in Claude usage? That sets the budget for the free week and decides whether a capped lifetime offer could work.
3. Is the Polar organisation on the Early Member fee plan or Starter?
4. Will there be a second program to justify an annual membership (level 2, interview, pitch, or English vs Vietnamese)?
5. Do most users practise in Vietnamese or in English? That decides whether ELSA and Prep or Poised and Yoodli are the right price anchors.
