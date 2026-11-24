import { describe, expect, it, vi } from "vitest";
import { advanceCursor, tokenizeScript, tokenizeSpoken } from "./script-align";

describe("script alignment", () => {
  it("advances to the end of each three-word chunk", () => {
    const alphabet = "abcdefghijklmnopqrstuvwxyz";
    const words = Array.from({ length: 40 }, (_, index) => {
      const pair = `${alphabet[index % alphabet.length]}${alphabet[Math.floor(index / alphabet.length)]}`;
      return `word${pair}${pair}`;
    });
    const tokens = tokenizeScript(words.join(" "), "en").map((token) => token.norm);
    let cursor = 0;
    for (let offset = 0; offset < words.length; offset += 3) {
      const spoken = tokenizeSpoken(words.slice(0, offset + 3).join(" "), "en");
      cursor = advanceCursor(tokens, cursor, spoken, "en");
      expect(cursor).toBe(Math.min(words.length, offset + 3));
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
    const words = ["start", "here", ...Array.from({ length: 40 }, (_, index) => `middle${index}`), "distant", "phrase"];
    const script = tokenizeScript(words.join(" "), "en").map((token) => token.norm);
    const spoken = tokenizeSpoken("distant phrase", "en");
    expect(advanceCursor(script, 0, spoken, "en")).toBe(0);
  });

  it("limits interim alignment while keeping the full window for final results", () => {
    const alphabet = "abcdefghijklmnopqrstuvwxyz";
    const words = Array.from({ length: 40 }, (_, index) => {
      const pair = `${alphabet[index % alphabet.length]}${alphabet[Math.floor(index / alphabet.length)]}`;
      return `word${pair}${pair}`;
    });
    const script = tokenizeScript(words.join(" "), "en").map((token) => token.norm);
    const spoken = tokenizeSpoken(words.slice(20, 26).join(" "), "en");
    expect(advanceCursor(script, 0, spoken, "en", 8)).toBe(0);
    expect(advanceCursor(script, 0, spoken, "en")).toBe(26);
  });

  it("keeps final matches when the following interim pass uses a narrow window", () => {
    const alphabet = "abcdefghijklmnopqrstuvwxyz";
    const words = Array.from({ length: 40 }, (_, index) => {
      const pair = `${alphabet[index % alphabet.length]}${alphabet[Math.floor(index / alphabet.length)]}`;
      return `word${pair}${pair}`;
    });
    const script = tokenizeScript(words.join(" "), "en").map((token) => token.norm);
    const finalText = words.slice(20, 26).join(" ");
    const finalCursor = advanceCursor(script, 0, tokenizeSpoken(finalText, "en"), "en");
    const interimCursor = advanceCursor(
      script,
      finalCursor,
      tokenizeSpoken(`${finalText} completely unrelated`, "en"),
      "en",
      8,
    );
    expect(finalCursor).toBe(26);
    expect(interimCursor).toBe(finalCursor);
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
