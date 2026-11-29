import { describe, expect, it } from "vitest";
import { countSpokenUnits, estimateSeconds, reviewScriptLength, scriptStats, scriptTarget, speakingRate } from "./speaking-rate";

describe("speaking rate", () => {
  it("counts Vietnamese syllables as space-separated words", () => {
    expect(countSpokenUnits("Xin chào, tôi là Mai.", "vi")).toBe(5);
  });

  it("counts letters only for character scripts", () => {
    expect(countSpokenUnits("你好，世界！", "zh")).toBe(4);
    expect(countSpokenUnits("こんにちは。", "ja-JP")).toBe(5);
  });

  it("derives a per-minute pace band from the 90-second script length", () => {
    expect(speakingRate("en")).toEqual({ unit: "word", min: 133, max: 153 });
    expect(speakingRate("vi")).toEqual({ unit: "word", min: 157, max: 180 });
    expect(scriptTarget("vi")).toMatchObject({ min: 235, max: 270 });
  });

  it("estimates duration at the middle of the natural pace", () => {
    expect(estimateSeconds(252, "vi")).toBe(90);
    expect(scriptStats("word ".repeat(215), "en")).toEqual({ units: 215, unit: "word", seconds: 90 });
  });

  it("accepts scripts within twelve percent of the target range", () => {
    expect(reviewScriptLength("tiếng ".repeat(250), "vi")).toBeNull();
    expect(reviewScriptLength("tiếng ".repeat(210), "vi")).toBeNull();
  });

  it("asks for a rewrite with the real deviation when a script is too short or too long", () => {
    const short = reviewScriptLength("word ".repeat(150), "en");
    expect(short?.issue).toContain("Expand it");
    expect(short?.distance).toBe(26);
    const long = reviewScriptLength("word ".repeat(300), "en");
    expect(long?.issue).toContain("Shorten it");
    expect(long?.distance).toBe(42);
  });
});
