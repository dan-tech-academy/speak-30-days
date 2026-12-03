import { describe, expect, it } from "vitest";
import { markProposal, type MarkedParagraph } from "./script-diff";
import { scriptParagraphs } from "./script-rules";

/** The marked text of each paragraph, for short expectations. */
const marked = (paragraphs: MarkedParagraph[]) => paragraphs.flatMap((runs) => runs.filter((run) => run.mark).map((run) => run.text));
const text = (paragraphs: MarkedParagraph[]) => paragraphs.map((runs) => runs.map((run) => run.text).join(""));

describe("markProposal", () => {
  it("marks a changed English word only, in both readings", () => {
    const result = markProposal("I stood in front of forty developers.", "I stood in front of fifty developers.", "en");
    expect(result.suggested).toEqual([[
      { text: "I stood in front of ", mark: false },
      { text: "fifty", mark: true },
      { text: " developers.", mark: false },
    ]]);
    expect(marked(result.current)).toEqual(["forty"]);
  });

  it("marks Vietnamese by syllable", () => {
    const result = markProposal("Hai năm trước, bản demo của tôi hỏng.", "Ba năm trước, bản demo của tôi hỏng.", "vi");
    expect(marked(result.suggested)).toEqual(["Ba"]);
    expect(marked(result.current)).toEqual(["Hai"]);
  });

  it("marks only the changed characters of a Japanese sentence", () => {
    const result = markProposal("二年前、デモが壊れました。", "三年前、デモが壊れました。", "ja");
    expect(result.suggested).toEqual([[{ text: "三", mark: true }, { text: "年前、デモが壊れました。", mark: false }]]);
    expect(marked(result.current)).toEqual(["二"]);
  });

  it("marks a Hindi vowel sign and a Thai tone mark", () => {
    expect(marked(markProposal("मुझे कम समय मिला।", "मुझे काम समय मिला।", "hi").suggested)).toEqual(["काम"]);
    const thai = markProposal("ผมไม่รู้", "ผมไม้รู้", "th");
    expect(thai.suggested).toEqual([[{ text: "ผมไ", mark: false }, { text: "ม้", mark: true }, { text: "รู้", mark: false }]]);
    expect(marked(thai.current)).toEqual(["ม่"]);
  });

  it("marks a change of punctuation, and of case alone", () => {
    expect(markProposal("I laughed, and they laughed.", "I laughed. And they laughed.", "en").suggested).toEqual([[
      { text: "I laughed", mark: false },
      { text: ". And", mark: true },
      { text: " they laughed.", mark: false },
    ]]);
    expect(marked(markProposal("the screen went white.", "The screen went white.", "en").suggested)).toEqual(["The"]);
  });

  it("joins changes one or two unchanged words apart into one mark", () => {
    expect(marked(markProposal("a b c d e", "x b y d e", "en").suggested)).toEqual(["x b y"]);
    expect(marked(markProposal("a b c d e f", "x b c y e f", "en").suggested)).toEqual(["x b c y"]);
    expect(marked(markProposal("a b c d e f g", "x b c d y f g", "en").suggested)).toEqual(["x", "y"]);
  });

  it("marks nothing when a sentence only moves to a paragraph of its own", () => {
    const result = markProposal("I hit run again. Still white.", "I hit run again.\nStill white.", "en");
    expect(text(result.suggested)).toEqual(["I hit run again.", "Still white."]);
    expect(marked(result.suggested)).toEqual([]);
    expect(marked(result.current)).toEqual([]);
  });

  it("marks one word in each paragraph without pairing paragraphs", () => {
    const current = "One small step.\nTwo big steps.\nThree quick steps.";
    const result = markProposal(current, "One tiny step.\nTwo huge steps.\nThree slow steps.", "en");
    expect(marked(result.suggested)).toEqual(["tiny", "huge", "slow"]);
    expect(marked(result.current)).toEqual(["small", "big", "quick"]);
  });

  it("marks a paragraph added at the top whole and nothing below it", () => {
    const current = "Two years ago I stood in front of forty developers.\nThe screen went white.";
    const result = markProposal(current, `The screen went white, and I froze.\n${current}`, "en");
    expect(result.suggested[0]).toEqual([{ text: "The screen went white, and I froze.", mark: true }]);
    expect(marked(result.suggested.slice(1))).toEqual([]);
    expect(marked(result.current)).toEqual([]);
  });

  it("marks nothing in an identical proposal and keeps each reading's paragraphs as written", () => {
    const script = "  First line, with  two spaces.\r\n\r\nSecond line.  ";
    const result = markProposal(script, script, "en");
    expect(marked(result.suggested)).toEqual([]);
    expect(text(result.suggested)).toEqual(scriptParagraphs(script));
    expect(text(result.current)).toEqual(scriptParagraphs(script));
  });

  it("marks words in a 6,000-character script, and whole paragraphs past the budget", () => {
    const paragraph = "I closed the laptop and told them why I built the tool, and what I got wrong along the way. ".repeat(6).trim();
    const current = Array.from({ length: 11 }, () => paragraph).join("\n").slice(0, 6000);
    const proposal = `We${current.slice(1, -10)}${current.slice(-10).replace("along", "beside")}`;
    const words = markProposal(current, proposal, "en");
    expect(text(words.suggested)).toEqual(scriptParagraphs(proposal));
    expect(marked(words.suggested)[0]).toBe("We");
    const whole = markProposal("Same.\nOld line.", "Same.\nNew line.", "en", 1);
    expect(whole.suggested).toEqual([[{ text: "Same.", mark: false }], [{ text: "New line.", mark: true }]]);
    expect(whole.current).toEqual([[{ text: "Same.", mark: false }], [{ text: "Old line.", mark: true }]]);
  });
});
