import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { tokenizeScript } from "@/lib/script-align";
import { scriptParagraphs } from "@/lib/script-rules";
import { pacedOffset, renderPrompter, restingOffset, wordsPerParagraph } from "./session-prompter";

const SCRIPT = "“Two years ago,” I said.\r\n\r\nSilence.\n…\n  Then one laughed. I did too!  ";

const markup = (script: string, cursor: number | null, language = "en") =>
  renderToStaticMarkup(React.createElement(React.Fragment, null, renderPrompter(script, tokenizeScript(script, language), cursor, null)));
const plain = (html: string) => html.replace(/<[^>]+>/g, "");
const paragraphs = (html: string) => html.split("</p>").slice(0, -1);
const said = (html: string) => paragraphs(html).map((paragraph) =>
  plain(paragraph.match(/<span class="said">((?:<span>[^<]*<\/span>|[^<])*)<\/span>/)?.[1] ?? ""));
const now = (html: string) => html.match(/<span class="now">([^<]*)<\/span>/g)?.map(plain) ?? [];

describe("the script in the teleprompter", () => {
  it("keeps the paragraphs Prep shows, with every word and sign, wherever the voice is", () => {
    const words = tokenizeScript(SCRIPT, "en").length;
    expect(words).toBe(12);
    for (const cursor of [null, ...Array.from({ length: words + 1 }, (_, index) => index)]) {
      expect(paragraphs(markup(SCRIPT, cursor)).map(plain), `cursor ${cursor}`).toEqual(scriptParagraphs(SCRIPT));
    }
    expect(paragraphs(markup("一つ目。\n\n二つ目。", 4, "ja")).map(plain)).toEqual(["一つ目。", "二つ目。"]);
    expect(markup("", null)).toBe("");
  });

  it("marks nothing until the voice is followed", () => {
    expect(markup(SCRIPT, null)).not.toContain("class=");
  });

  it("dims what is said and marks the current word across paragraphs", () => {
    expect([said(markup(SCRIPT, 0)), now(markup(SCRIPT, 0))]).toEqual([["", "", "", ""], ["Two"]]);
    expect([said(markup(SCRIPT, 4)), now(markup(SCRIPT, 4))]).toEqual([["“Two years ago,” I", "", "", ""], ["said"]]);
    // A finished paragraph is dimmed to its last sign, and the next one starts at its first word.
    expect([said(markup(SCRIPT, 5)), now(markup(SCRIPT, 5))]).toEqual([["“Two years ago,” I said.", "", "", ""], ["Silence"]]);
    expect([said(markup(SCRIPT, 7)), now(markup(SCRIPT, 7))]).toEqual([["“Two years ago,” I said.", "Silence.", "", "Then"], ["one"]]);
    expect([said(markup(SCRIPT, 12)), now(markup(SCRIPT, 12))]).toEqual([["“Two years ago,” I said.", "Silence.", "", "Then one laughed. I did too!"], []]);
  });

  it("counts the words of each paragraph", () => {
    expect(wordsPerParagraph(SCRIPT, tokenizeScript(SCRIPT, "en"))).toEqual([5, 1, 0, 6]);
    expect(wordsPerParagraph("", [])).toEqual([]);
  });
});

/** Paragraphs of so many lines, laid out with a space between two. */
const laidOut = (lines: number[], lineHeight: number, gap: number) => {
  let top = 0;
  return lines.map((count) => {
    const paragraph = { top, height: count * lineHeight };
    top += paragraph.height + gap;
    return paragraph;
  });
};

describe("where the text rests while the voice is followed", () => {
  // The large screen's window: three lines of 42 and one space of 15.
  const rest = (lines: number[], wordTop: number) => restingOffset(laidOut(lines, 42, 15), wordTop, 42, 141);

  it("keeps the line before the one being read above it", () => {
    expect([0, 42, 84, 126].map((wordTop) => rest([6], wordTop))).toEqual([0, 0, 42, 84]);
    // A word's box may start a little above or below its line.
    expect([rest([6], 81), rest([6], 88)]).toEqual([42, 42]);
  });

  it("keeps the next line in the window over a space between paragraphs", () => {
    // The last line of a paragraph, then the first of the next one.
    expect([rest([3, 3], 84), rest([3, 3], 141)]).toEqual([42, 84]);
    // A paragraph of one line has a space on both sides, so its own line comes to the top.
    expect(rest([2, 1, 2], 99)).toBe(99);
  });

  it("rests on the last lines at the end, and at the top without text", () => {
    expect(rest([2, 2], 141)).toBe(99);
    expect(restingOffset([], 0, 42, 141)).toBe(0);
  });
});

describe("where the text stands at the scroll speed", () => {
  const words = [20, 3, 23, 1, 31, 9, 40, 22];
  const wordsPerLine = 8;
  const windowHeight = 141;
  const layout = laidOut(words.map((count) => Math.ceil(count / wordsPerLine)), 42, 15).map((paragraph, index) => ({ ...paragraph, words: words[index] }));
  const last = layout[layout.length - 1];

  it("waits until the place being read is in the middle of the window", () => {
    expect([0, 1, 10].map((read) => pacedOffset(layout, read, windowHeight))).toEqual([0, 0, 0]);
    expect(pacedOffset(layout, 15, windowHeight)).toBeCloseTo(141 * 15 / 20 - 70.5);
  });

  it("crosses a paragraph in the time of its words, whatever its height", () => {
    // The second paragraph is one line of 3 words, the third three lines of 23.
    expect([20, 23, 46].map((read) => pacedOffset(layout, read, windowHeight))).toEqual([141 - 70.5, 198 - 70.5, 339 - 70.5]);
    const wordless = [{ top: 0, height: 84, words: 4 }, { top: 99, height: 42, words: 0 }, { top: 156, height: 84, words: 8 }];
    expect([4, 8].map((read) => pacedOffset(wordless, read, windowHeight))).toEqual([156 - 70.5, 156 + 42 - 70.5]);
  });

  it("stops at the end of the text, also past the last word", () => {
    const total = words.reduce((sum, count) => sum + count, 0);
    expect([total, total + 50].map((read) => pacedOffset(layout, read, windowHeight))).toEqual([last.top + last.height - 70.5, last.top + last.height - 70.5]);
    expect(pacedOffset([], 5, windowHeight)).toBe(0);
  });

  it("keeps the line being read in the window from the first word to the last", () => {
    const maxScroll = last.top + last.height - windowHeight;
    let read = 0;
    for (const { top, words: count } of layout) {
      for (let word = 0; word < count; word += 1, read += 1) {
        const line = top + Math.floor(word / wordsPerLine) * 42 - Math.min(maxScroll, pacedOffset(layout, read, windowHeight));
        const shown = Math.min(windowHeight, line + 42) - Math.max(0, line);
        expect(shown, `word ${read}`).toBeGreaterThan(21);
      }
    }
  });
});
