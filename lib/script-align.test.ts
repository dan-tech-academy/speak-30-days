import { describe, expect, it, vi } from "vitest";
import { advanceCursor, followResults, tokenizeScript, tokenizeSpoken } from "./script-align";
import { isCharacterRate } from "./speech-metrics";

describe("script alignment", () => {
  const alphabet = "abcdefghijklmnopqrstuvwxyz";
  const distinctWords = Array.from({ length: 40 }, (_, index) => {
    const pair = `${alphabet[index % alphabet.length]}${alphabet[Math.floor(index / alphabet.length)]}`;
    return `word${pair}${pair}`;
  });

  it("advances to the end of each three-word chunk", () => {
    const tokens = tokenizeScript(distinctWords.join(" "), "en").map((token) => token.norm);
    let cursor = 0;
    for (let offset = 0; offset < distinctWords.length; offset += 3) {
      const spoken = tokenizeSpoken(distinctWords.slice(0, offset + 3).join(" "), "en");
      cursor = advanceCursor(tokens, cursor, spoken, "en");
      expect(cursor).toBe(Math.min(distinctWords.length, offset + 3));
    }
  });

  it("advances when one recognized word differs by one character", () => {
    const script = tokenizeScript("receive phrase", "en").map((token) => token.norm);
    const spoken = tokenizeSpoken("receivd phrase", "en");
    expect(advanceCursor(script, 0, spoken, "en")).toBe(2);
  });

  it("ignores Vietnamese fillers unless they are in the script", () => {
    const script = tokenizeScript("xin chào cảm ơn", "vi").map((token) => token.norm);
    const spoken = tokenizeSpoken("xin chào ừm cảm ơn", "vi");
    expect(advanceCursor(script, 0, spoken, "vi")).toBe(4);

    const scriptWithA = tokenizeScript("mình à đây", "vi").map((token) => token.norm);
    const spokenWithA = tokenizeSpoken("mình à đây", "vi");
    expect(advanceCursor(scriptWithA, 0, spokenWithA, "vi")).toBe(3);
  });

  it("does not move backward when an earlier sentence is repeated", () => {
    const script = tokenizeScript("first thought ends next idea begins", "en").map((token) => token.norm);
    const spoken = tokenizeSpoken("first thought ends", "en");
    expect(advanceCursor(script, 3, spoken, "en")).toBe(3);
  });

  it("does not match a phrase outside the forward window", () => {
    const phrase = "one very distant phrase to skip to";
    const words = [...Array.from({ length: 70 }, (_, index) => `middle${index}`), phrase];
    const script = tokenizeScript(words.join(" "), "en").map((token) => token.norm);
    const spoken = tokenizeSpoken(phrase, "en");
    expect(advanceCursor(script, 0, spoken, "en")).toBe(0);
    expect(advanceCursor(script, 20, spoken, "en")).toBe(77);
  });

  it("skips ahead only where nearly all of the newest words fit", () => {
    const script = tokenizeSpoken(distinctWords.join(" "), "en");
    const skipTo = (spoken: string[]) => advanceCursor(script, 0, spoken, "en");
    expect(skipTo(script.slice(20, 26))).toBe(26);
    expect(skipTo([...script.slice(20, 25), "something"])).toBe(25);
    expect(skipTo([...script.slice(20, 24), "something", "else"])).toBe(0);
  });

  it("does not move ahead for words that fit better where they were read", () => {
    const text = "we met on the first day at work and it was long so on the last day at work we left";
    const hear = (spoken: string) => advanceCursor(tokenizeSpoken(text, "en"), 12, tokenizeSpoken(spoken, "en"), "en");
    expect(hear("we met on the first day at work")).toBe(12);
    expect(hear("it was long so on the last day at work")).toBe(19);
  });

  it("chooses the nearest repeated phrase", () => {
    const script = tokenizeScript("open now pause open now finish", "en").map((token) => token.norm);
    const spoken = tokenizeSpoken("open now", "en");
    expect(advanceCursor(script, 0, spoken, "en")).toBe(2);
  });

  it("advances through Japanese character tokens", () => {
    const script = tokenizeScript("今日は晴れ", "ja").map((token) => token.norm);
    const spoken = tokenizeSpoken("今日は晴", "ja");
    expect(advanceCursor(script, 0, spoken, "ja")).toBe(4);
  });

  it("does not advance on a single matching word", () => {
    const script = tokenizeScript("hello there", "en").map((token) => token.norm);
    const spoken = tokenizeSpoken("hello", "en");
    expect(advanceCursor(script, 0, spoken, "en")).toBe(0);
  });

  it.each([
    ["vi", "Mình đang nói tự nhiên."],
    ["en", "I'm speaking naturally."],
    ["ja", "今日は晴れです。"],
  ])("keeps exact source offsets for %s script tokens", (language, script) => {
    expect(tokenizeScript(script, language).every((token) =>
      script.slice(token.start, token.end) === token.text)).toBe(true);
  });

  it("preserves word tokens and offsets without Intl.Segmenter", () => {
    const originalIntl = Intl;
    vi.stubGlobal("Intl", new Proxy(originalIntl, {
      get(target, property, receiver) {
        return property === "Segmenter" ? undefined : Reflect.get(target, property, receiver);
      },
    }));
    try {
      const script = "नमस्ते don't stop";
      const tokens = tokenizeScript(script, "en");
      expect(tokens.map(({ text, start, end }) => ({ text, start, end }))).toEqual([
        { text: "नमस्ते", start: 0, end: 6 },
        { text: "don't", start: 7, end: 12 },
        { text: "stop", start: 13, end: 17 },
      ]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

/** Scripts with the same words over and over, as people talk, and something a speaker says that is not in them. */
const speakers = [
  {
    language: "en",
    tokensPerWord: 1,
    sentences: [
      "I want to tell you about the first time I asked for help at work.",
      "I was new, and I was the only person on the team who did not know the system.",
      "So I stayed late, and I read the code at night.",
      "I told myself that I would ask the next day, and the next day I told myself the same thing.",
      "Then one day my manager asked me how it was going.",
      "I said it was going well, and it was not going well.",
      "The next morning I took a list to the person who sat next to me, and I asked how it all works.",
      "It took her ten minutes to show me what I could not find in two weeks.",
    ],
    aside: "So yeah, you know, I was really not sure what to say to all of them at that point.",
  },
  {
    language: "vi",
    tokensPerWord: 1,
    sentences: [
      "Mình từng nghĩ là mình không có gì để nói trước camera.",
      "Mỗi ngày mình ngồi trước màn hình tám tiếng, viết code, sửa lỗi, rồi đi ngủ.",
      "Rồi một hôm, có một bạn mới vào nhóm hỏi mình một câu rất đơn giản.",
      "Bạn ấy hỏi là làm sao mình biết phải bắt đầu từ đâu.",
      "Mình mất gần mười phút để trả lời, và khi nói xong, mình mới nhận ra là mình đã có một cách làm.",
      "Nếu mình không viết được một câu về việc mình làm, thì mình chưa hiểu việc đó.",
      "Từ hôm đó, mình quay một video ngắn mỗi ngày, để biết là mình thật sự nghĩ gì.",
      "Nếu bạn cũng thấy mình không có gì để nói, thì hãy trả lời một câu mà người khác hay hỏi bạn.",
    ],
    aside: "À mà nói thật là lúc đó mình cũng không biết có ai thèm nghe hay không nữa.",
  },
  {
    language: "ja",
    tokensPerWord: 2,
    sentences: [
      "二年前、私は四十人の前でデモに失敗しました。",
      "画面が真っ白になって、何も動きませんでした。",
      "私は全部のスライドを覚えていました。",
      "でも、うまくいかない時の練習は、一度もしていませんでした。",
      "それから私は、画面を使わずに、言葉だけで説明しました。",
      "なぜこのツールを作ったのか、誰のために作ったのかを話しました。",
      "あの日から、私は毎回、画面なしで一度練習します。",
      "次の発表の前に、一度だけ画面を消して話してみてください。",
    ],
    aside: "まあ、正直に言うと、その時はどうすればいいのか全然分からなかったんですよね。",
  },
];

describe.each(speakers)("following a speaker in $language", ({ language, tokensPerWord, sentences, aside }) => {
  const words = (text: string) => tokenizeScript(text, language).map((token) => token.text);
  const script = tokenizeSpoken(sentences.join(" "), language);
  const result = (heard: string[], isFinal: boolean) =>
    ({ isFinal, 0: { transcript: heard.join(isCharacterRate(language) ? "" : " ") } });
  type Report = (finals: string[][], interim: string[]) => ReturnType<typeof result>[];
  const chrome: Report = (finals, interim) => [
    ...finals.map((sentence) => result(sentence, true)),
    ...(interim.length ? [result(interim, false)] : []),
  ];

  /**
   * Says sentences of the script, given by number, and the aside. The browser reports every word as it hears it, and
   * the sentence once more when it is over. Returns, for each sentence said, how far the cursor stood past the last
   * word read after each report.
   */
  function take(said: (number | "aside")[], report = chrome) {
    const finals: string[][] = [];
    let cursor = 0;
    let read = 0;
    return said.map((sentence) => {
      const spoken = words(sentence === "aside" ? aside : sentences[sentence]);
      const start = sentence === "aside" ? -Infinity : words(sentences.slice(0, sentence).join(" ")).length;
      const lead = (results: ReturnType<Report>) => {
        cursor = followResults(script, cursor, results, language);
        return (cursor - read) / tokensPerWord;
      };
      const leads = spoken.map((_, index) => {
        read = Math.max(read, start + index + 1);
        return lead(report(finals, spoken.slice(0, index + 1)));
      });
      finals.push(spoken);
      return [...leads, lead(report(finals, []))];
    });
  }

  function expectWithin(distance: number, leads: number[]) {
    expect(Math.max(...leads)).toBeLessThanOrEqual(distance);
    expect(Math.min(...leads)).toBeGreaterThanOrEqual(-distance);
  }

  it("stays with the word being read", () => {
    expectWithin(3, take([0, 1, 2, 3, 4, 5, 6, 7]).flat());
  });

  it("stays with it when every fourth word is misheard until the sentence is over", () => {
    const [wrong] = words(sentences[7]);
    const misheard: Report = (finals, interim) =>
      chrome(finals, interim.map((word, index) => index % 4 === 3 ? wrong : word));
    expectWithin(3, take([0, 1, 2, 3, 4, 5, 6, 7], misheard).flat());
  });

  it("waits while a sentence is read again", () => {
    expectWithin(5, take([0, 1, 1, 2, 3, 4, 4, 5, 6, 7]).flat());
  });

  it("waits while the speaker goes two sentences back", () => {
    expectWithin(5, take([0, 1, 2, 3, 2, 3, 4, 5, 4, 5, 6, 7]).flat());
  });

  it("waits while the speaker says something that is not in the script", () => {
    expectWithin(5, take([0, 1, 2, "aside", 3, 4, 5, "aside", 6, 7]).flat());
  });

  it("catches up with a speaker who skips a sentence, within six words", () => {
    const [, , , afterSkip, next] = take([0, 1, 2, 4, 5]);
    expectWithin(3, [...afterSkip.slice(6 * tokensPerWord), ...next]);
  });

  it("goes on when the recogniser starts again after every second sentence, with nothing heard yet", () => {
    const restarted: Report = (finals, interim) => chrome(finals.length % 2 ? finals.slice(-1) : [], interim);
    expectWithin(3, take([0, 1, 2, 3, 4, 5, 6, 7], restarted).flat());
  });

  it("follows Chrome on Android, which adds a final result with the words so far for every word", () => {
    const android: Report = (finals, interim) => [...finals, interim].flatMap((sentence) =>
      sentence.map((_, index) => result(sentence.slice(0, index + 1), true)));
    expectWithin(3, take([0, 1, 2, 3, 4, 5, 6, 7], android).flat());
  });
});
