import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { CompleteView } from "@/lib/journeys";
import { JOURNEY_DAYS } from "@/lib/journey-rules";
import {
  perMinute, rating, shareCardDescription, shareCardFileName, shareCardOf, shareCardSize, type ShareCardSize,
} from "./journeys-share";
import { cornerRadii, graphemes } from "./journeys-share-image";

/** The rules of ShareCard and ShareCardLong, as the app loads them (app/styles/screens/). */
const CARD_CSS = ["share-card.css", "share-card-long.css"]
  .map((file) => readFileSync(new URL(`../styles/screens/${file}`, import.meta.url), "utf8"))
  .join("\n");

/** The declarations of the last rule for exactly this selector, as the cascade applies the later one. */
function declarations(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const rules = Array.from(CARD_CSS.matchAll(new RegExp(`^${escaped}\\{([^}]*)\\}`, "gm")), (match) => match[1]);
  const last = rules.at(-1);
  if (last === undefined) throw new Error(`No rule for ${selector}`);
  return last;
}

/** The tile columns and the title size a card of this size class gets. */
function cardLayout(size: ShareCardSize | null): { columns: number; title: number } {
  const suffix = size ? `.${size}` : "";
  const columns = /grid-template-columns:repeat\((\d+),/.exec(declarations(`.s30 .sc-sheet${suffix}`))?.[1];
  const title = /font-size:(\d+)px/.exec(declarations(`.s30 .sc-num${suffix}`))?.[1];
  return { columns: Number(columns), title: Number(title) };
}

/** The finished journey of the design's sample content (Complete, ShareCard). */
function complete(overrides: Partial<CompleteView> = {}): CompleteView {
  return {
    journey: { id: "dev-done-explain", name: "Explain code on camera", days: 30, take_seconds: 90, language: "en", status: "finished" },
    name: "Dan",
    is_pro: true,
    timezone: "Asia/Ho_Chi_Minh",
    recorded_days: 30,
    takes: 37,
    minutes: 44,
    first_take: { day_number: 1, take_id: "t1", duration_ms: 112_000, has_preview: false },
    last_take: { day_number: 30, take_id: "t30", duration_ms: 89_000, has_preview: false },
    fillers_per_minute: { first: 4.8, last: 1.2 },
    pace: { first: null, last: null },
    long_pauses: { first: 5, last: 1 },
    confidence: { first: 2, last: 4 },
    ...overrides,
  };
}

describe("the share card's data", () => {
  it("takes the card from what Complete loaded", () => {
    const view = complete();
    expect(shareCardOf(view)).toEqual({
      name: "Dan",
      journey: view.journey,
      recorded_days: 30,
      minutes: 44,
      fillers_per_minute: { first: 4.8, last: 1.2 },
      confidence: { first: 2, last: 4 },
    });
  });

  it("writes a missing measure as a dash", () => {
    expect(perMinute(null)).toBe("–");
    expect(perMinute(4)).toBe("4.0");
    expect(rating(null)).toBe("–");
    expect(rating(3)).toBe("3");
  });
});

describe("shareCardDescription", () => {
  it("describes the preview as CompleteShare words it", () => {
    expect(shareCardDescription(shareCardOf(complete()))).toBe(
      "Share card: 30 of 30 days, Dan, 44 minutes on camera, filler words a minute 4.8 to 1.2, confidence 2 to 4",
    );
  });

  it("leaves out a missing name, counts one minute and dashes the missing measures", () => {
    const card = shareCardOf(complete({
      name: null,
      minutes: 1,
      recorded_days: 60,
      journey: { ...complete().journey, days: 60 },
      fillers_per_minute: { first: null, last: 0.5 },
      confidence: { first: 3, last: null },
    }));
    expect(shareCardDescription(card)).toBe(
      "Share card: 60 of 60 days, 1 minute on camera, filler words a minute – to 0.5, confidence 3 to –",
    );
  });
});

describe("the card's layout for each journey length", () => {
  it("keeps the 30-day card as drawn and gives longer journeys ShareCardLong's size classes", () => {
    expect(shareCardSize(30)).toBeNull();
    expect(shareCardSize(60)).toBe("is-60");
    expect(shareCardSize(90)).toBe("is-90");
  });

  it("puts the days in rows of 10, 15 or 18, every row full, so the facts and footer keep their place", () => {
    const rows = JOURNEY_DAYS.map((days) => {
      const { columns } = cardLayout(shareCardSize(days));
      return { days, columns, rows: days / columns };
    });
    expect(rows).toEqual([
      { days: 30, columns: 10, rows: 3 },
      { days: 60, columns: 15, rows: 4 },
      { days: 90, columns: 18, rows: 5 },
    ]);
  });

  it("sets the title at 321 px for 30 days, 314 px for 60 and 312 px for 90", () => {
    expect(JOURNEY_DAYS.map((days) => cardLayout(shareCardSize(days)).title)).toEqual([321, 314, 312]);
  });

  it("gives a length between the three the next larger layout, which holds it", () => {
    expect(shareCardSize(1)).toBeNull();
    expect(shareCardSize(31)).toBe("is-60");
    expect(shareCardSize(61)).toBe("is-90");
  });
});

describe("shareCardFileName", () => {
  it("names the image after the journey", () => {
    expect(shareCardFileName("Explain code on camera")).toBe("30speaks-explain-code-on-camera.png");
  });

  it("drops accents and other signs, so the name is safe on every system", () => {
    expect(shareCardFileName("Thuyết trình: dự án   của tôi!")).toBe("30speaks-thuyet-trinh-du-an-cua-toi.png");
    expect(shareCardFileName("Đi làm / 2026")).toBe("30speaks-di-lam-2026.png");
  });

  it("keeps the name short and falls back when nothing is left", () => {
    expect(shareCardFileName("a".repeat(100))).toBe(`30speaks-${"a".repeat(60)}.png`);
    expect(shareCardFileName("—!?")).toBe("30speaks-share-card.png");
    expect(shareCardFileName(`${"b".repeat(59)} c`)).toBe(`30speaks-${"b".repeat(59)}.png`);
  });
});

describe("cornerRadii", () => {
  it("reads px and % radii, a percentage against the width", () => {
    expect(cornerRadii(["20px", "20px", "20px", "20px"], 83, 88)).toEqual([20, 20, 20, 20]);
    expect(cornerRadii(["50%", "50%", "50%", "50%"], 18, 18)).toEqual([9, 9, 9, 9]);
    expect(cornerRadii(["0px", "6px", "18px 10px", "bad"], 200, 50)).toEqual([0, 6, 18, 0]);
  });

  it("shrinks every corner together when two corners of a side would overlap, as CSS does", () => {
    // 999px pills on a 40 by 20 box: the short side allows 10 per corner.
    expect(cornerRadii(["999px", "999px", "999px", "999px"], 40, 20)).toEqual([10, 10, 10, 10]);
    const [topLeft, topRight, bottomRight, bottomLeft] = cornerRadii(["30px", "10px", "0px", "0px"], 20, 100);
    expect(topLeft + topRight).toBeCloseTo(20);
    expect(topLeft / topRight).toBeCloseTo(3);
    expect([bottomRight, bottomLeft]).toEqual([0, 0]);
  });
});

describe("graphemes", () => {
  it("keeps a letter and its accents together, with their offsets", () => {
    const text = "Dũng 30";
    const decomposed = text.normalize("NFD");
    expect(graphemes(text).map((item) => item.segment)).toEqual(["D", "ũ", "n", "g", " ", "3", "0"]);
    // "u" and the combining tilde are one character on screen, two code units long.
    expect(graphemes(decomposed).map((item) => [item.segment, item.index])).toEqual([
      ["D", 0], ["ũ".normalize("NFD"), 1], ["n", 3], ["g", 4], [" ", 5], ["3", 6], ["0", 7],
    ]);
  });
});
