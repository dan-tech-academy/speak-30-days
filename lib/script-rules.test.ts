import { describe, expect, it } from "vitest";
import { joinParagraphs, normalizeScript, paragraphRanges, reviewScriptParagraphs, scriptParagraphs } from "./script-rules";
import { reviewScriptLength } from "./speaking-rate";

describe("a script's text", () => {
  it("saves every line break as a newline, without space around the script", () => {
    expect(normalizeScript("  First line.\r\nSecond line.\rThird line.\n\n  ")).toBe("First line.\nSecond line.\nThird line.");
    expect(normalizeScript("One paragraph.\r\n\r\nAnother.")).toBe("One paragraph.\n\nAnother.");
  });

  it("reads one paragraph per line, whether lines are split by one break or a blank line", () => {
    expect(scriptParagraphs("First.\nSecond.")).toEqual(["First.", "Second."]);
    expect(scriptParagraphs("  First.  \n\n\nSecond.\r\n\r\nThird.\r")).toEqual(["First.", "Second.", "Third."]);
    expect(scriptParagraphs("\n \n")).toEqual([]);
  });

  it("finds where each paragraph sits in the text", () => {
    expect(paragraphRanges("  First.  \r\n\r\nA\n…")).toEqual([{ start: 2, end: 8 }, { start: 14, end: 15 }, { start: 16, end: 17 }]);
  });

  it("joins paragraphs with a blank line, without empty ones or breaks of their own", () => {
    expect(joinParagraphs([" First. ", "", "Second.\r\nThird.\n", "\n"])).toBe("First.\n\nSecond.\n\nThird.");
    expect(joinParagraphs([" ", "\n"])).toBe("");
  });
});

describe("the check on a generated script's paragraphs", () => {
  it("accepts a hook, a body and a closing, and sends back one block or two", () => {
    expect(reviewScriptParagraphs("Hook.\n\nBody.\n\nClosing.")).toBeNull();
    for (const script of ["One block. Nothing splits it.", "Half.\n\nAnd half."]) {
      expect(reviewScriptParagraphs(script)?.issue).toContain("at least 3 paragraphs");
    }
  });

  it("puts one block further off than a split script of any length the app can save", () => {
    const block = reviewScriptParagraphs("One block.")!.distance;
    for (const language of ["en", "ja"]) {
      const longest = language === "ja" ? "あ".repeat(6000) : "a ".repeat(3000);
      expect(reviewScriptLength(longest, language, 60)!.distance).toBeLessThan(block);
      expect(reviewScriptLength("a", language, 120)!.distance).toBeLessThan(block);
    }
  });
});
