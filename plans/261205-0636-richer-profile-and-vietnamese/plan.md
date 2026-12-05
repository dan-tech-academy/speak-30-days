---
title: "A richer speaker profile, a speaking style per journey, and the app in Vietnamese"
description: "Me's profile takes long answers, picks for audience and goal, a story, a belief and what to improve; each journey gets a speaking style; the whole app, its mail and its AI follow an English or Vietnamese setting."
status: in-progress
priority: P1
effort: 53h
branch: feat/richer-speaker-profile (phases 1 to 5), then feat/vietnamese-ui (phases 6 to 9); feat/delete-account (phase 10)
tags: [feature, frontend, backend, database, api]
blockedBy: []
blocks: []
created: 2026-12-05
---

# A richer speaker profile, a speaking style per journey, and the app in Vietnamese

## Overview

Me's speaker profile takes long answers and more of them: Work; Audience and Goal as picks with an Other field; what the audience needs; a moment the person remembers; a belief they hold; what they want to improve. Each journey gets a speaking style, picked at setup and used by every AI call for that journey. Then the app, its mail and its AI follow a language setting on Me, English or Vietnamese, with room for more languages later. The design is drawn on the canvas and approved before any code. The work ships as two pull requests: the profile and speaking style first, the language second. Me also gets a Danger zone that deletes the account, which ships in a third pull request of its own once the first is merged.

## Owner decisions

1. 2026-12-05, request: redesign Me so a person can enter more. The profile dialog takes large text instead of one line. Audience and Goal become options to pick, several at once. A language option, Vietnamese and English first, that the app follows. Every step is confirmed with the owner before it is done ("LUÔN LUÔN confirm em hiểu ý anh trước khi làm gì").
2. 2026-12-05, first answers: the dialog gains "What you want to improve" besides the story and the belief. The speaking style is not in the dialog; it is chosen when a journey is set up. Vietnamese covers every screen, including landing, pricing and sign-in, both mails, and the AI feedback and coach ("CÓ"). Every text field takes 500 characters; Name keeps 80.
3. 2026-12-05, second answers, each as proposed: the seven audiences below; Goal gains three options, shared with setup's Goal step; setup's About step asks the audience with the same picks; the speaking style belongs to each journey.
4. Proposed in the same summary and not objected to: boards before code; two pull requests, the language one last, its switch shipped only when every screen is translated; never pushing to `main`, which deploys; existing accounts set to English; signed-out visitors follow the browser's language; a new journey's script language defaults to the app's language; the story and belief that setup already asks become editable on Me.
5. 2026-12-05: the landing page's "Pick your goal." keeps its four tabs and sample scripts; only setup and Me get the three new goals ("Giữ 4 tab").
6. 2026-12-05, comment on `DeskMeProfile`: Sign out is an icon only, right beside the email under the name ("Để nút sign out chỉ là 1 icon thôi. Ngay bên cạnh email bên dưới tên."). The Sign out button at the end of Me goes. Drawn on `MeProfile`, `MeProfileVi` and `DeskMeProfile`. The same comment narrows decision 1: a clear request is done and reported; the owner is asked first only when what to do is unclear.
7. 2026-12-05: Me gets a Danger zone with Delete account ("Cần có option xóa account nữa. xóa Account thì nằm trong danger zone."). Answers, each as recommended: the account is deleted at once and for good; one confirmation, as for deleting a journey; a Pro subscription at Polar is revoked, and the time left is not refunded. The payment history goes with the account, as `billing_orders` cascades today; Polar and the bank keep their own records ("ok").
8. 2026-12-05: every board on "To approve" is approved as drawn at canvas version `1796456854-ca5a` ("Duyệt, làm đi"), with the choices phase 1 listed: profile rows with the label above the value, the phone sheet rising near the top with Save and Cancel pinned, 36px picks, and the Vietnamese words.
9. 2026-12-05, answers to the red-team review (`plans/reports/red-team-261205-1859-richer-profile-pr1.md`), each as recommended:
   - A person who already has a profile and sets up a journey again (the first flow, after their journeys end) saves About's changes the way Me's dialog does, group by group. The AI does not normalize the profile again; only the first profile is normalized.
   - A text over 500 characters, which only a profile written before this plan can hold, gets the line "Shorten this to 500 characters, then save." under its field. Setup's About fields take 500 characters, as the dialog's do.
   - On Me, the Other text of Audience and Goal shows as one more chip after the picks.

This supersedes rule 1 of "Copy and layout rules" in `plans/261129-1304-on-air-redesign/plan.md` (English only) and the README line "The interface is English only". The other copy and layout rules stand, and they apply to the Vietnamese copy too.

## Words

Keys are stored. Labels are shown in the app's language; the AI reads the English label.

**Audience** (Me and setup's About step, several at once, plus Other)

| Key | English | Tiếng Việt |
|---|---|---|
| `social_media` | Social media viewers | Người xem mạng xã hội |
| `customers` | Customers | Khách hàng |
| `colleagues` | Colleagues and managers | Đồng nghiệp và cấp trên |
| `investors` | Investors and partners | Nhà đầu tư và đối tác |
| `students` | Students | Học viên |
| `recruiters` | Recruiters | Nhà tuyển dụng |
| `peers` | Peers in my field | Cộng đồng trong ngành |

**Goal** (Me and setup's Goal step; Other on Me only)

| Key | English | Tiếng Việt |
|---|---|---|
| `personal_brand` | Build a personal brand | Xây dựng thương hiệu cá nhân |
| `create_content` | Create content | Làm nội dung |
| `spoken_english` | Practice spoken English | Luyện nói tiếng Anh |
| `speak_up_in_meetings` | Speak up in meetings | Tự tin phát biểu trong cuộc họp |
| `pitch` (new) | Pitch to customers and investors | Thuyết trình bán hàng, gọi vốn |
| `teach` (new) | Teach and train | Giảng dạy, đào tạo |
| `job_interviews` (new) | Job interviews | Phỏng vấn xin việc |

**Speaking style** (setup's Journey step, several at once, plus Other, optional)

| Key | English | Tiếng Việt |
|---|---|---|
| `friendly` | Friendly | Thân thiện |
| `professional` | Professional | Chuyên nghiệp |
| `inspiring` | Inspiring | Truyền cảm hứng |
| `calm` | Calm and clear | Điềm tĩnh và rõ ràng |
| `humorous` | Humorous | Hài hước |
| `direct` | Direct and concise | Ngắn gọn và thẳng thắn |
| `storytelling` | Storytelling | Kể chuyện |

**Profile fields**

| Row on Me | Field in the dialog | Tiếng Việt (row / field) | Rule |
|---|---|---|---|
| (heading) | Name | Tên | required, 80 |
| Work | Work | Công việc | required, 500 |
| Audience | Audience (picks, Other) | Người nghe | at least one pick or Other, Other 500 |
| (under Audience) | What do they need from you? | Họ cần gì từ bạn? | optional, 500 |
| Goal | Goal (picks, Other) | Mục tiêu | at least one pick or Other, Other 500 |
| Story | A moment you remember | Câu chuyện / Một khoảnh khắc đáng nhớ | optional, 500 |
| Belief | A belief you hold | Quan điểm / Một quan điểm bạn tin | optional, 500 |
| To improve | What you want to improve | Cần cải thiện / Điều bạn muốn cải thiện | optional, 500 |

Other words: Other (Khác), its field's placeholder Your own (Tự ghi), Show more (Xem thêm), Show less (Thu gọn), Language (Ngôn ngữ) with the choices "English" and "Tiếng Việt", each written in its own language, Speaking style (Phong cách nói).

A required field the person empties keeps today's line: "Work is empty. Fill it in, then save." Audience and Goal with no pick and no Other: "Pick at least one audience, or write your own." and "Pick at least one goal, or write your own." An optional field may be emptied. A text over 500 characters (only an older profile holds one): "Shorten this to 500 characters, then save."

## Phases

| Phase | Name | Status | Ships in |
|---|---|---|---|
| 1 | [Boards to approve](./phase-01-boards-to-approve.md) | Done (approved at canvas version `1796456854-ca5a`) | the canvas |
| 2 | [Profile data and API](./phase-02-profile-data-and-api.md) | Done (`68c3c8e`) | PR 1 |
| 3 | [Profile screens: Me, its dialog, About and Goal](./phase-03-profile-screens.md) | Done (`20633d5`, `babd075`, `0c33b32`) | PR 1 |
| 4 | [Speaking style per journey](./phase-04-speaking-style-per-journey.md) | Done (`7ada543`, `4ea620c`) | PR 1 |
| 5 | [Verify and release the profile](./phase-05-verify-release-profile.md) | In progress ([#13](https://github.com/dan-tech-academy/speak-30-days/pull/13), go-ahead given, bookmark taken before the merge) | PR 1 |
| 6 | [Language foundation and the setting on Me](./phase-06-language-foundation.md) | Pending | PR 2 |
| 7 | [Vietnamese for every screen](./phase-07-vietnamese-for-every-screen.md) | Pending | PR 2 |
| 8 | [Mail and AI in the person's language](./phase-08-mail-and-ai-language.md) | Pending | PR 2 |
| 9 | [Verify, docs and release the language](./phase-09-verify-docs-release-language.md) | Pending | PR 2 |
| 10 | [Delete the account](./phase-10-delete-account.md) | Pending | PR 3 |

Phase 1 blocks all code. Phases 2, 3 and 4 run in that order on one branch: phase 3 builds on phase 2's API, and phase 4 uses phase 3's `Picks` and edits `lib/onboarding-flow.ts`, `lib/schemas.ts`, `lib/journey-rules.ts` and `app/globals.css` after them. Phase 5 needs 2 to 4. Phase 6 starts from `main` once PR 1 is merged; phases 7 and 8 need 6; phase 9 needs 7 and 8. Phase 10 starts from `main` once PR 1 is merged and does not wait for PR 2. The red-team review against the approved boards is done (`plans/reports/red-team-261205-1859-richer-profile-pr1.md`), and its findings are written into phases 2 to 5.

## Success criteria

- [x] The owner approves the boards on the canvas page "To approve".
- [ ] Me shows and saves every profile field. A text field holds 500 characters (Name 80) and grows as it is typed in. The dialog scrolls with Save and Cancel always in view, at 390 by 844 and 1440 by 900.
- [ ] Audience and Goal are picked, several at once, with Other. Existing profiles keep their words: the old audience text appears in "What do they need from you?", goals that match a label become picks, and the rest goes to Other.
- [ ] A person who sets up a journey again keeps every field written on Me: their setup saves only what they changed on About, and nothing is normalized again.
- [ ] Setup's About step picks the audience; the Goal step offers seven goals; the Journey step offers the speaking style, which is stored per journey and sent to the outline, script, review and edit calls.
- [ ] For an account set to Vietnamese, every screen, both mails and the AI feedback and coach read in Vietnamese. An account set to English sees nothing change besides the new features.
- [ ] Delete account on Me removes the person's rows, files and Polar subscription and signs them out; a failure leaves an account that can try again.
- [ ] Existing accounts read in English after release. Signed-out visitors get Vietnamese when their browser's preferred language is Vietnamese.
- [ ] `npx vitest run`, `npx tsc --noEmit` and `npm run build` pass on both branches. Each migration applies locally, and in production only after a D1 Time Travel bookmark and the owner's go-ahead.

## Dependencies

- Canvas: https://claude.ai/artifact/UEr6Hr8uNeLaxPmEvbQRsn (a Design artifact, private to the owner), version `1796400331-7098` when this plan was written.
- Latest migration: `0014_reminder_set_date.sql`. This plan adds `0015` (speaking style) and `0016` (accounts to English).
- The locale module removed in `192fda0` (`lib/locale.ts`) is the starting point for choosing a visitor's language.
- No cross-plan blockers.

## Non-goals

- Changing a journey's speaking style after setup.
- Languages besides English and Vietnamese. The structure takes more; none is added.
- Drawing every board in Vietnamese. Only Me and its dialog are drawn in Vietnamese; the other screens' Vietnamese is reviewed in the running app and in a copy table.
- Changing what persona normalization extracts, beyond carrying the picks.

## Risks

- `users.ui_locale` defaults to `'vi'` since `0001_init.sql`, so every existing account holds `'vi'` today. Reading it as is would switch everyone to Vietnamese. Migration `0016` sets every account to `'en'` in the release that starts reading it, and sign-up writes the language explicitly.
- The volume of copy: about 540 lines of text in 65 components, plus text built in `lib/`. One typed dictionary per language makes a missing Vietnamese string a type error; the work is split by area with disjoint files.
- Vietnamese runs longer than English. Me and its dialog are drawn in Vietnamese to check the fit, and text wraps rather than being cut.
- A profile normalized from a long pasted text can hold more than 500 characters of stories. Me shows it in full; the dialog sends a group only when something in it changed, so an untouched long field is kept. A group it sends must fit: the dialog checks each of its parts first and shows "Shorten this to 500 characters, then save." under a part that is too long.
- Re-normalizing a returning person's profile would replace what they wrote on Me (red-team finding 1). Owner decision 9: after the first profile, setup saves through the same groups as Me, and PUT writes only a first profile.