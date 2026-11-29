# Read-aloud speaking rates per language for 90-second scripts

Researched 2026-11-29 for script sizing (`lib/prompts.ts:59-65`; draft `lib/speaking-rate.ts`). Units follow the app's counters. "Derived" means I computed the number from cited data. "Estimate" means it is my own judgment.

## Bottom line

- **The single "about 200-230 words" target is wrong in both directions**.
  - It is about 15% too short for Vietnamese.
  - It is too long for nearly every other space-delimited language, because they use longer written words (compounds, agglutination, attached clitics):
    - about 10-20% too long for French, Dutch, Swedish, Spanish, Portuguese and Russian;
    - 25-40% too long for Italian, German, Polish, Turkish, Indonesian and Malay;
    - about 60% too long for Arabic.
- **English stays at 200-230**. That is 133-153 wpm, at the conservative edge of the evidence (140-160 wpm). It is the anchor for every other row. Hindi can share it, with low confidence.
- **Chinese 330-380 is the character target most likely wrong**. Same-text studies put a comfortable 90 s at about 240-275 Han characters (265-300 counting punctuation).
- **Japanese should not share Chinese's target**. It needs about 1.4-1.55 times as many characters for the same time, so use 350-400.
- **Korean and Thai are slightly short**. Korean 280-320 is about 13% short; use 320-370. Thai 450-520 is about 8% short; use 490-565 letters.
- **The draft `lib/speaking-rate.ts` runs fast for most languages**. Its rates are 10-33% above this evidence for vi, ja, zh, es, fr, de, pt, id, ms, it and ar (see the comparison section).
- **The evidence is weakest for th, hi, id, ms, nl and sv, and the CJK sources disagree**. The app already measures each take's rate, so production medians per language are the cheapest way to confirm these rows.

## Method

1. **English anchor**: a natural presentation or narration pace is 140-160 wpm.
   - ACX audiobook narration averages about 9,300 words/hour (155 wpm).
   - BBC radio news is "normal" at 150-170 wpm (Tauroza & Allison 1990, as summarized in Rodero 2012). Rodero 2012 measured the BBC at 167.5 wpm.
   - Utterback (cited in Rodero 2012) calls 150-175 wpm "most comfortable".
   - Faster ceilings: lab oral reading averages 183 wpm (Brysbaert 2019, 77 studies); phone conversation runs 193-214 wpm (Yuan et al. 2006).
2. **Ratio R**: how many of a language's units are spoken in the time one English word takes, in the same style.
   - Same-content studies come first:
     - IReST oral reading (10 matched texts per language, 25 readers each);
     - Coupé et al. 2019 (15 matched texts, 10 speakers, 17 languages; I reanalysed their public CSV);
     - Pellegrino et al. 2011.
   - Native measurements, converted to app units, come second.
   - Syllable-rate ratios are converted at 1.35 syllables per English word. My count on Pellegrino's parallel text is 1.24. Lumley 1933 (via Rodero 2016) has 240 syllables/min at 160 wpm, which is 1.5.
3. **Columns**:
   - Rate is 140×R_low to 160×R_high, showing the evidence spread.
   - Recommended is 200×Rc to 230×Rc, rounded to 5.
   - R values that rest on a single source are widened by ±7%.
4. **Pauses**: the app's rate runs from the first word's start to the last word's end, so internal pauses count (`lib/speech-metrics.ts:110-117`). Pause-free syllable rates (Pellegrino, Coupé "SR") are therefore used only as ratios.

## Table

| Lang | Unit (app) | Presentation pace, units/min | Recommended 90-s length | Conf. | Sources |
|---|---|---|---|---|---|
| en | word | 140-160 | 200-230 (keep) | high | ACX, Rod12, Brys19, Yuan06 |
| vi | word = tiếng (syllable) | 145-210 (center ~175) | **235-270** | medium | Pell11, Coupé19, VNU22 |
| ja | kanji/kana character | 220-300 | **350-400** (370-430 incl. punctuation) | medium | IReST, Pell11, Coupé19, NG |
| zh | Han character | 145-225 (center ~180) | **240-275** (265-300 incl. punctuation) | medium | IReST, Coupé19, Pell11, Yuan06, HSK |
| ko | Hangul syllable block | 195-305 (center ~240) | **320-370** | medium | Coupé19, Shin03 |
| th | `\p{L}\p{N}` letter | 315-435 (≈130-180 syllables) | **490-565** (630-725 code points incl. marks) | low | Coupé19, Thai calc |
| es | word | 105-155 | 170-200 | medium | IReST, sozai, Pell11, Coupé19, Rod12/16 |
| fr | word | 120-155 | 180-210 | medium | IReST, sozai, Pell11, Coupé19, Rod12 |
| de | word | 100-125 | 150-175 | medium | IReST, sozai, Pell11, Coupé19 |
| pt | word | 110-140 | 170-195 | medium | IReST, sozai |
| id | word | 80-125 | 145-165 | low | sozai, Aliyah24 |
| it | word | 105-135 | 160-180 | medium | IReST, Pell11, Coupé19, Rod12 |
| ru | word | 105-140 | 165-190 | medium | IReST, sozai |
| tr | word | 100-125 | 145-170 | medium | IReST, Cangi20 |
| pl | word | 100-130 | 150-170 | medium | IReST, sozai |
| nl | word | 115-150 | 180-205 | low | IReST |
| sv | word | 115-150 | 175-200 | low | IReST |
| ms | word | 80-125 | 145-165 | low | Indonesian used as proxy |
| ar | word | 80-115 | 125-145 | medium | IReST, Marie26, sozai |
| hi | word | 135-175 | 200-230 (keep) | low | sozai |

## Evidence behind the non-obvious numbers

**Coupé et al. 2019, reanalysed (derived)**: computed from `InfoRateData.csv` and `AutomaticSylDetect.csv`. Each language has 10 speakers × 15 texts, read at a "normal rate" after silent and aloud familiarisation. Values are syllables per second.

| | en | vi | zh | ja | ko | th | es | fr | de | it | tr |
|---|---|---|---|---|---|---|---|---|---|---|---|
| pauses >150 ms removed | 6.38 | 5.30 | 5.86 | 8.03 | 7.12 | 4.70 | 7.73 | 6.88 | 6.09 | 7.07 | 7.05 |
| including pauses | 4.70 | 4.36 | 4.63 | 5.67 | 5.72 | 3.70 | 6.15 | 5.05 | 4.39 | 4.91 | 5.55 |
| syllables per matched text | 81.7 | 73.1 | 71.1 | 138.1 | 115.9 | 81.6 | 117.2 | 91.3 | 95.4 | 101.8 | 114.2 |

"Including pauses" divides by whole-file duration, which also counts the silence at the start and end of each file. For en, de and it, only 60, 75 and 54 of the 150 files have automatic durations.

**Pellegrino et al. 2011**. Table 1, pause-free syllables per second:

| en | fr | de | it | ja | zh | es | vi |
|---|---|---|---|---|---|---|---|
| 6.19 | 7.18 | 5.97 | 6.99 | 7.84 | 5.18 | 7.82 | 5.22 |

The same content takes longer than in English by the ratio of information rates:

| fr | de | it | ja | zh | es | vi |
|---|---|---|---|---|---|---|
| 1.09 | 1.20 | 1.125 | 1.46 | 1.15 | 1.10 | 1.08 |

My count of the parallel text P8, excluding punctuation:

| en | fr | it | de | es | ja | zh |
|---|---|---|---|---|---|---|
| 63 words | 67 words | 55 words | 58 words | 52 words | 156 characters | 79 characters |

**IReST oral reading**, in wpm:

| en | es | nl | sv | fr | it | ru | pt | de | pl | tr | ar |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 228 | 218 | 202 | 199 | 195 | 188 | 184 | 181 | 179 | 166 | 166 | 138 |

For zh and ja, IReST reports 255 and 357 characters/min.

- Eleven of these languages are in Brysbaert's 2019 table.
- ar, ru, tr, zh and ja come from a secondary reproduction. It matches Brysbaert exactly on the eleven languages they share.
- IReST instructions stress speed: Morrice 2017 (via Brysbaert) measured 203 wpm with them, against 181 wpm for "read normally". Only IReST ratios are used here.

**R for each language (Rc is the value used)**:

- **vi**: R 1.04-1.30, Rc 1.18.
  - Same content: 1.12 tiếng per English word (at 1.25 syllables per English word in these simple texts), with 0.96-1.08× the English time, gives 1.04-1.17.
  - Syllable-rate ratio: 0.83-0.84 pause-free or 0.93 with pauses, times 1.35, gives 1.12-1.26.
- **ko**: R 1.39-1.90, Rc 1.6.
  - Coupé rate ratio 1.12-1.22, times 1.35, gives 1.51-1.65.
  - Same content: 1.77 syllables per English word over a time ratio of 1.17-1.27 gives 1.39-1.51.
  - Cross-study: Shin & Han 2003 (n=30) measured habitual reading at 348 syllables/min (range 273-426; conversation 265). Over English oral reading at 183 wpm, that is 1.90.
- **zh**: R 1.05-1.40, Rc 1.2.
  - IReST 1.12; Coupé same-content 1.15-1.24; Pellegrino text 1.09.
  - Conversation: 228-247 characters/min against 193-214 wpm (Yuan 2006) gives 1.15-1.18.
  - Pointing higher: HSK advanced listening material is set at 180-260 characters/min (Da 2009), and a popular rule of thumb says "200-250 字/分".
- **ja**: R 1.57-1.88, Rc 1.75.
  - IReST 1.57.
  - Pellegrino text: 2.48 characters per English word over a time ratio of 1.34-1.46 gives 1.70-1.85.
  - The "300文字/分" rule for speeches (Nikkan Gendai, no source given) works out to about 1.88 once punctuation is removed.
- **th**: R 2.25-2.72, Rc 2.45.
  - Coupé syllable-rate ratio 0.74-0.79, times 1.35, gives 1.0-1.07 syllables per English word; same content gives 0.92-0.98.
  - Multiply by 2.45 letters per syllable (derived below).
  - I found no Thai rate study.
- **es**: Rc 0.86. Inputs: IReST 0.96; YouTube 0.83; Pellegrino text 0.75; Coupé combined with IReST 0.78.
  - Spanish radio is unusually fast: RNE reads 210 wpm against the BBC's 168, and Spanish listeners call 170-190 wpm "normal" (Rod12/16). Speakers used to that style may find 170-200 conservative.
- **fr**: Rc 0.91. Inputs: IReST 0.86; YouTube 0.98; Pellegrino text 0.97; Coupé+IReST 0.84; Radio France reads 189 wpm.
- **de**: Rc 0.76. Inputs: IReST 0.79; YouTube 0.77; Pellegrino text 0.77; Coupé+IReST 0.70.
- **it**: Rc 0.79. Inputs: IReST 0.82; Pellegrino text 0.77; Coupé+IReST 0.79. RAI radio reads 192 wpm, which is broadcast style.
- **pt**: Rc 0.84 (IReST 0.79, YouTube 0.89; neither source says which variety).
- **ru**: Rc 0.82 (IReST 0.81, YouTube 0.83).
- **pl**: Rc 0.75 (IReST 0.73, YouTube 0.76).
- **nl** (R 0.89) and **sv** (R 0.87): IReST only.
- **tr**: Rc 0.73.
  - IReST 0.73.
  - Cangi et al. 2020 (n=84) measured habitual reading at 368.5 syllables/min; an earlier study they cite found 334.
  - Dividing by about 2.6 syllables per word gives 128-142 wpm, which over 183 wpm is 0.70-0.77. The 2.6 is my estimate, from IReST's 6.35 letters per word at about 2.4 letters per syllable.
- **ar**: Rc 0.63.
  - IReST 0.61.
  - Marie 2026 (n=65) had Syrian students read Modern Standard Arabic at their habitual rate: 103.8 wpm including pauses (288.7 syllables/min, 2.77 syllables per word). Over 183 wpm that is 0.57.
  - YouTube 0.73.
- **id, ms**: Rc 0.72.
  - YouTube: Indonesian at 129 wpm against English at 168 gives 0.77.
  - Aliyah et al. 2024 (n=63) measured spontaneous speech at 104-119 wpm and 225-259 syllables/min (about 2.2 syllables per word). That gives 0.56-0.68, assuming Indonesian syllables are spoken at 1.0-1.1× the English rate.
  - I found no Malay data, so Malay copies Indonesian as a placeholder.
- **hi**: Rc 1.0. YouTube only: Hindi at 181 wpm against English at 168. Hindi writes postpositions as separate short words, which raises its word count.

**Thai letters per syllable (derived)**: from six BBC Thai news articles (about 15,000 syllables, PyThaiNLP 5.4).
- The `\p{L}\p{N}` count is 2.44-2.46 letters per syllable (han_solo and dict engines).
- All Thai code points, including combining marks, come to 3.15 per syllable.
- Tokenizers can miss syllables whose vowel is not written, so the true figure may be about 5% lower.

## Vietnamese specifically

- **Unit**: the app's Vietnamese word is one tiếng, so tiếng/phút is the right unit.
  - The current 200-230 equals 133-153 tiếng/min, which is the English wpm figure applied unchanged to syllables.
  - Vietnamese web guides make the same move. For example, howmanywords.app/vi gives 120-150 "từ/phút" with no distinction between từ and tiếng and no source.
- **Measured read speech**:
  - Coupé's 10 Vietnamese speakers read rehearsed short texts at 5.30 tiếng/s pause-free, or about 4.36 tiếng/s (about 260 tiếng/min) with pauses.
  - Pellegrino measured 5.22 tiếng/s pause-free.
  - Against English syllable rate, Vietnamese runs at 0.83-0.84 pause-free and 0.93 with pauses.
  - A Vietnamese text-to-speech paper from VLSP 2021 kept 2.9-5.4 tiếng/s (174-324/min, silences trimmed) as its "normal" band.
- **News reading**: I found no VOV, VTV or academic measurement, after searching tiếng/phút, âm tiết/phút and chữ/phút with phát thanh viên, VOV and VTV. Estimate: BBC-style delivery (167.5 wpm) times R gives 175-220 tiếng/min.
- **Presentations**: 145-210 tiếng/min (derived), centred near 175. That gives **235-270 tiếng per 90 s**.
  - Under today's target, a natural 170-175 tiếng/min reads as about 20% faster than target_rate.
  - That is outside the ±10% band, so the app would wrongly tell the speaker to slow down.
- **Dialect**: the corpus speakers' dialect is not documented. Northern and Southern syllable durations differ, so expect about ±10% between speakers (estimate).

## Caveats

- **Untested core assumption**: every language is assumed to slow from read speech to presentation pace by the same proportion. Speakers within one language also vary a lot: Coupé reports a 17% coefficient of variation in syllable rate, larger than many of the gaps between languages.
- **Vendor and popular sources**: each counts as one data point.
  - sozai.app YouTube medians (2026): talks run at 0.94 of each language's median, and English talks at 147 wpm.
  - irisreading's reproduction of the IReST table.
  - Nikkan Gendai.
- **Missing and excluded sources**: no NHK, VOV, VTV or CCTV rate guideline was found in citable form. Subtitle characters-per-second norms measure reading, not speech, so I did not use them.
- **Script style shifts units per content**:
  - the share of kanji versus kana;
  - Indonesian affixes;
  - Arabic attached clitics;
  - numbers written as digits ("2026" is one token but many syllables).
- **Two different character counts in the app**: for zh, ja, ko and th, `target_rate` and the measured rate count every non-whitespace character (`lib/speech-metrics.ts:96-98, 111-113`), including punctuation and Thai combining marks. The figures in this report use `\p{L}\p{N}`. To convert to the target_rate count:
  - ja: ×1.06 (punctuation share in P8);
  - zh: ×1.10 (punctuation share in P8);
  - th: ×1.29 (combining marks).
- **LLMs miscount**: they do not count characters or syllables reliably. Generated scripts need checking with the app's own counter; the draft's `scriptLengthIssue` does this.

## Comparison with the draft `lib/speaking-rate.ts` (untracked, in progress)

- The draft anchors English at 140-160 wpm, which is 210-240 words per 90 s. That is 5% above `prompts.ts`.
- "Suggested" below is 140×Rc to 160×Rc, rounded to 5.
- The draft sits above the evidence range for vi, ja, zh, es, fr, de, pt, id, ms, it and ar. The largest gaps are zh, it and ar. Thai and Hindi sit slightly below the range.

| Lang | Draft units/min | Evidence range | Suggested units/min | Draft vs suggested |
|---|---|---|---|---|
| en | 140-160 | 140-160 | 140-160 | 0% |
| vi | 190-230 | 145-210 | 165-190 | +18% |
| ja | 280-330 | 220-300 | 245-280 | +16% |
| zh | 220-260 | 145-225 | 170-190 | +33% |
| ko | 240-290 | 195-305 | 225-255 | +10% |
| th | 300-360 | 315-435 | 345-390 | −10% |
| es | 140-165 | 105-155 | 120-140 | +17% |
| fr | 140-165 | 120-155 | 125-145 | +13% |
| de | 115-135 | 100-125 | 105-120 | +11% |
| pt | 135-160 | 110-140 | 120-135 | +16% |
| id, ms | 115-140 | 80-125 | 100-115 | +19% |
| it | 140-165 | 105-135 | 110-125 | +30% |
| ru | 110-130 | 105-140 | 115-130 | −2% |
| tr | 100-120 | 100-125 | 100-115 | +2% |
| pl | 110-130 | 100-130 | 105-120 | +7% |
| nl | 130-150 | 115-150 | 125-140 | +6% |
| sv | 130-150 | 115-150 | 120-140 | +8% |
| ar | 110-130 | 80-115 | 90-100 | +26% |
| hi | 130-150 | 135-175 | 140-160 | −7% |

**Pointers (no changes made)**:
- `lib/prompts.ts:59-65` holds the current hints.
- `lib/progress.test.ts:95-99` asserts the old strings, including vi "200-230 words".
- `lib/speech-metrics.ts:96-98` is unchanged in the worktree and still counts punctuation and Thai combining marks.

## Sources

- [ACX] ACX help: "most performers narrate about 9,300 words per hour". https://help.acx.com/s/article/how-long-will-my-narrated-audiobook-be (industry norm)
- [Rod12] Rodero 2012, Text & Talk 32(3):391-411. Bulletin rates: RNE 210, RAI 192, Radio France 189, BBC 168 wpm. Cites the 160-180 wpm radio norm, Tauroza & Allison, and Utterback. http://hdl.handle.net/10230/27802 (peer-reviewed)
- [Rod16] Rodero 2016, Media Psychology. RNE items average 210 wpm; 170-190 wpm judged "normal"; cites Lumley 1933 (240 syllables/min at 160 wpm). https://repositori.upf.edu/server/api/core/bitstreams/4a43adcc-3dc9-4cfd-8c17-7c78f42e30c8/content
- [Brys19] Brysbaert 2019, Journal of Memory and Language 109:104047. Oral reading averages 183 wpm; its table includes the IReST norms. https://doi.org/10.1016/j.jml.2019.104047
- [Yuan06] Yuan, Liberman & Cieri 2006, Interspeech. Conversation: English 193-214 wpm, Mandarin 228-247 characters/min. https://www.ldc.upenn.edu/sites/default/files/interspeech2006-towards-integrated-understanding.pdf
- [IReST] Trauzettel-Klosinski & Dietz 2012, Investigative Ophthalmology & Visual Science 53:5452. 17 languages, matched texts, timed reading aloud. https://doi.org/10.1167/iovs.11-8284 (Europe PMC 22661485). Full table reproduced at https://irisreading.com/?p=114090 (secondary).
- [Coupé19] Coupé, Oh, Dediu & Pellegrino 2019, Science Advances 5:eaaw2594. https://pmc.ncbi.nlm.nih.gov/articles/PMC6984970. Data: https://github.com/keruiduo/SupplMatInfoRate (CC-BY 4.0)
- [Pell11] Pellegrino, Coupé & Marsico 2011, Language 87(3):539-558. https://doi.org/10.1353/lan.2011.0057
- [Shin03] Shin & Han 2003, Speech Sciences 10(2):159-168. Korean reading at 348 syllables/min. https://koreascience.kr/article/JAKO200315637253642.page
- [Cangi20] Cangi et al. 2020, ENT Updates 10(3):381-389. Turkish reading at 368.5 syllables/min. https://doi.org/10.32448/entupdates.769051
- [Marie26] Marie 2026, Journal of Language Teaching and Research 17(1):12-21. Modern Standard Arabic read at 103.8 wpm. https://doi.org/10.17507/jltr.1701.02
- [Aliyah24] Aliyah, Sutanto & Wiliyanto 2024, Jurnal ISO 4(2). Indonesian at 104-119 wpm and 225-259 syllables/min. https://doi.org/10.53697/iso.v4i2.2047
- [VNU22] Le Ba Hoai et al. 2022, VNU Journal of Science: Computer Science and Communication Engineering 38(1):54-60. Normal band 2.9-5.4 tiếng/s. https://jcsce.vnu.edu.vn/index.php/jcsce/article/view/348/140
- [HSK] Da 2009, citing the HSK syllabus. Test speech rates of 120-170, 170-220 and 180-260 characters/min by level. https://lingua.mtsu.edu/academic/09Guilin_DaJun.pdf
- [NG] Nikkan Gendai: "1分間に300文字程度" for speeches, no source given. https://www.nikkan-gendai.com/articles/view/life/380723/2 (popular press)
- [sozai] sozai.app, 2026-10-31. Median wpm from 10,446 YouTube transcripts. https://sozai.app/zh/speaking-rate-by-language/ (vendor, not peer-reviewed)
- [Thai calc] My segmentation of six BBC Thai articles (https://www.bbc.com/thai) with PyThaiNLP 5.4.
- Also consulted: Chiang et al. 2009 (NCTU). A professional Mandarin announcer at a "normal" 3.82 syllables/s; pause handling not stated. https://ir.lib.nycu.edu.tw/handle/11536/14234

## Unresolved questions

1. Should English be 200-230 (prompts.ts) or 210-240 (the draft)? Every other row scales from this choice.
2. Should the character unit include punctuation and Thai marks? The draft hint excludes them, but `target_rate` includes them, a 6-29% difference. Which one is the contract?
3. Are the Vietnamese users mostly Northern or Southern? That could shift the target by an estimated ±10%.
4. Can the app log median measured rate per language (for example, takes with script_coverage ≥ 0.85)? That would allow empirical recalibration of the low-confidence rows (th, hi, id, ms, nl, sv) and the CJK rows.
