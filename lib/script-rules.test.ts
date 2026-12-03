import { describe, expect, it } from "vitest";
import { normalizeScript, scriptParagraphs } from "./script-rules";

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
});
