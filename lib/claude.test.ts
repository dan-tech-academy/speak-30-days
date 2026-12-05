import { describe, expect, it, vi } from "vitest";

const sdk = vi.hoisted(() => ({ key: null as string | null, stream: vi.fn() }));
vi.mock("./server", () => ({ anthropicKey: () => sdk.key, appEnv: () => ({}) }));
vi.mock("@anthropic-ai/sdk", () => ({ default: class { beta = { messages: { stream: sdk.stream } }; } }));

import {
  feedbackSpec, generateScript, journeySpec, personaSpec, reviewScript, reviewScriptSpec, reviseScriptSpec, scriptSpec, type ScriptEditInput,
} from "./claude";
import { DAY_SCRIPT_SYSTEM, JOURNEY_OUTLINE_SYSTEM, SCRIPT_REVIEW_SYSTEM, SCRIPT_REVISE_SYSTEM } from "./prompts";
import { scriptLengthHint } from "./speaking-rate";
import type { SpeechMetrics, Word } from "./speech-metrics";

/** A journey without a speaking style, as every journey set up before the style has. */
const noStyle = { speaking_style: [], speaking_style_other: "" };

const metrics: SpeechMetrics = {
  duration_ms: 0,
  speaking_ms: 0,
  rate: 0,
  rate_unit: "wpm",
  target_rate: 0,
  natural_rate: { min: 133, max: 153 },
  fillers: [],
  filler_count: 0,
  pauses: [],
  long_pauses: 0,
  longest_pause_ms: 0,
  script_coverage: 0,
  extra_words: [],
  word_count: 0,
};

function unsupportedConstraints(schema: unknown): string[] {
  const unsupported: string[] = [];
  const visit = (value: unknown, path: string) => {
    if (Array.isArray(value)) {
      value.forEach((item, index) => visit(item, `${path}[${index}]`));
      return;
    }
    if (value === null || typeof value !== "object") return;
    const record = value as Record<string, unknown>;
    if (typeof record.minItems === "number" && record.minItems > 1) unsupported.push(`${path}.minItems`);
    for (const keyword of ["maxItems", "minLength", "maxLength", "minimum", "maximum"]) {
      if (keyword in record) unsupported.push(`${path}.${keyword}`);
    }
    Object.entries(record).forEach(([key, item]) => visit(item, `${path}.${key}`));
  };
  visit(schema, "input_schema");
  return unsupported;
}

const words = (texts: string[], start = 0, spacing = 400): Word[] =>
  texts.map((text, index) => ({ text, start_ms: start + index * spacing, end_ms: start + index * spacing + 300 }));

describe("feedback wire schema", () => {
  it("uses no unsupported array length constraints", () => {
    const schema = feedbackSpec({
      day: { day_number: 1, title: "Day one", goal: "Practice" },
      takeSeconds: 90,
      script: "Practice speaking.",
      transcript: "Practice speaking.",
      words: [],
      metrics,
    }).input_schema;
    expect(unsupportedConstraints(schema)).toEqual([]);
    const properties = (schema as { properties: Record<string, { description?: string }> }).properties;
    expect(properties.strengths.description).toBe("2 or 3 items");
    expect(properties.improvements.description).toBe("exactly 3 items");
    expect(properties.moments.description).toBe("exactly 0 items, one label per mark in order");
  });

  it("asks for one moment label per filler and long pause, in time order, in English", () => {
    const transcriptWords = [
      ...words(["I", "stood", "in", "front", "of", "um", "forty", "developers"]),
      ...words(["the", "fan."], 3200),
      ...words(["Someone", "asked"], 6000),
    ];
    const spec = feedbackSpec({
      day: { day_number: 9, title: "The demo", goal: "Build the tension." },
      takeSeconds: 60,
      script: "I stood in front of forty developers the fan. Someone asked",
      transcript: "",
      words: transcriptWords,
      metrics: {
        ...metrics,
        fillers: [{ text: "um", start_ms: 2000 }],
        pauses: [{ start_ms: 3900, duration_ms: 2100 }],
      },
    });
    expect(spec.user).toContain("Take length: 60 seconds");
    expect(spec.user).toContain("Marks:\n1. 00:02 filler “um”, after “stood in front of”, before “forty developers the fan.”\n"
      + "2. 00:04 2.1 s pause, after “forty developers the fan.”, before “Someone asked”\n");
    expect(spec.user).not.toContain("Feedback language");
    expect(spec.system).toContain("Write every field in English");
    const review = spec.review!;
    const base = { summary: "s", strengths: ["a", "b"], improvements: [], next_focus: "n" };
    expect(review({ ...base, moments: ["one", "two"] })).toBeNull();
    expect(review({ ...base, moments: ["one"] })).toMatchObject({ distance: 1 });
  });
});

describe("journey wire schema", () => {
  it("asks for a name, one title per week and every day, sized to the journey", () => {
    const spec = journeySpec({ display_name: "Dan" }, {
      goals: ["personal_brand", "speak_up_in_meetings"],
      focus: "Explaining code on camera without sounding like a tutorial.",
      ...noStyle,
      language: "en",
      days: 60,
      take_seconds: 120,
    });
    expect(unsupportedConstraints(spec.input_schema)).toEqual([]);
    const properties = (spec.input_schema as { properties: Record<string, { description?: string }> }).properties;
    expect(properties.weeks.description).toBe("exactly 8 items, one per week in order");
    expect(properties.days.description).toBe("exactly 60 items, day_number 1 to 60 in order");
    expect(spec.user).toContain("Goals: Build a personal brand; Speak up in meetings");
    expect(spec.user).toContain("Focus: Explaining code on camera without sounding like a tutorial.");
    expect(spec.user).toContain("Take length: 120 seconds");
    expect(spec.user).toContain("week 7: days 43-49; week 8: days 50-60");
  });

  it("checks the outline against the journey's length", () => {
    const spec = journeySpec({}, { goals: [], focus: "", ...noStyle, language: "en", days: 30, take_seconds: 90 });
    const outline = {
      name: "Explain code on camera",
      weeks: [{ title: "Introduce yourself" }, { title: "Tell a story" }, { title: "Take a stand" }, { title: "Persuade and look back" }],
      days: Array.from({ length: 30 }, (_, index) => ({ day_number: index + 1, title: `Day ${index + 1}`, goal: "Skill." })),
    };
    expect(spec.schema.safeParse(outline).success).toBe(true);
    expect(spec.schema.safeParse({ ...outline, weeks: outline.weeks.slice(0, 3) }).success).toBe(false);
    expect(spec.user).toContain("Goals: none");
    expect(spec.user).toContain("Focus: none\nSpeaking style: none\nOutput language: en");
  });

  it("gives the speaking style beside the focus: the English words of the picks in the order shown, then Other", () => {
    const spec = journeySpec({}, {
      goals: ["pitch"], focus: "Short pitches.", speaking_style: ["storytelling", "friendly"], speaking_style_other: "Like a late-night host",
      language: "vi", days: 30, take_seconds: 90,
    });
    expect(spec.user).toContain("Focus: Short pitches.\nSpeaking style: Friendly, Storytelling, Like a late-night host\nOutput language: vi");
    const otherOnly = journeySpec({}, { goals: [], focus: "", speaking_style: [], speaking_style_other: " Calm ", language: "en", days: 30, take_seconds: 90 });
    expect(otherOnly.user).toContain("Focus: none\nSpeaking style: Calm\nOutput language: en");
  });
});

const editInput: ScriptEditInput = {
  persona: { display_name: "Dan" },
  language: "vi",
  journey: { name: "Explain code on camera", focus: "", ...noStyle, take_seconds: 120 },
  day: { day_number: 9, week_title: "Tell a story", title: "The demo that broke", goal: "Build the tension in the first 15 seconds." },
  script: "Hai năm trước, bản demo của tôi hỏng trước bốn mươi lập trình viên.",
};

describe("wire schemas the API accepts", () => {
  it("finds the length and range keywords structured outputs refuses", () => {
    expect(unsupportedConstraints({
      type: "object",
      properties: { name: { type: "string", minLength: 1, maxLength: 9 }, count: { type: "integer", minimum: 0, maximum: 3 } },
    })).toEqual([
      "input_schema.properties.name.minLength", "input_schema.properties.name.maxLength",
      "input_schema.properties.count.minimum", "input_schema.properties.count.maximum",
    ]);
  });

  it("keeps every spec's limits out of its JSON schema", () => {
    const specs = [
      personaSpec("I build developer tools."),
      journeySpec({}, { goals: [], focus: "", ...noStyle, language: "en", days: 30, take_seconds: 90 }),
      scriptSpec({}, "en", editInput.journey, editInput.day, []),
      feedbackSpec({ day: editInput.day, takeSeconds: 90, script: "s", transcript: "s", words: [], metrics }),
      reviewScriptSpec(editInput),
      reviseScriptSpec(editInput, "Shorter"),
    ];
    for (const spec of specs) expect(unsupportedConstraints(spec.input_schema), spec.name).toEqual([]);
  });
});

describe("a day's script", () => {
  const journey = { name: "Explain code on camera", focus: "", ...noStyle, take_seconds: 90 };
  // The target for 90 seconds of English is around 210 words.
  const sentences = (count: number) => Array.from({ length: count }, () => "I hit run on it.").join(" ");
  const fitting = [sentences(10), sentences(20), sentences(12)];
  const spec = scriptSpec({}, "en", journey, editInput.day, []);

  it("is written from the journey's speaking style, beside its focus, or none", () => {
    expect(spec.user).toContain("Focus: none\nSpeaking style: none\nTake length: 90 seconds");
    const styled = scriptSpec({}, "en", { ...journey, speaking_style: ["direct", "calm"], speaking_style_other: "" }, editInput.day, []);
    expect(styled.user).toContain("Focus: none\nSpeaking style: Calm and clear, Direct and concise\nTake length: 90 seconds");
  });

  it("comes as paragraphs and is kept as one text, a blank line between two", () => {
    expect(spec.input_schema).toMatchObject({ properties: { paragraphs: { type: "array", items: { type: "string" } } }, required: ["paragraphs"] });
    expect(spec.schema.parse({ paragraphs: [" The hook. ", "A beat.\nIts turn.", "", "The closing line."] }))
      .toEqual({ script: "The hook.\n\nA beat.\n\nIts turn.\n\nThe closing line." });
    for (const empty of [{ paragraphs: [] }, { paragraphs: [" ", "\n"] }, { script: "One block." }]) {
      expect(spec.schema.safeParse(empty).success).toBe(false);
    }
  });

  it("is sent back for one block, for its length and for both at once", () => {
    const review = (paragraphs: string[]) => spec.review!(spec.schema.parse({ paragraphs }));
    expect(review(fitting)).toBeNull();
    const block = review([fitting.join(" ")])!;
    expect(block.issue).toMatch(/^The script must be split into at least 3 paragraphs/);
    expect(block.issue).not.toContain("words");
    const short = review(["One.", "Two.", "Three."])!;
    expect(short.issue).toMatch(/^The script has 3 words/);
    const both = review(["One. Two. Three."])!;
    expect(both.issue).toBe(`${block.issue} ${short.issue}`);
    expect(both.distance).toBe(block.distance + short.distance);
  });

  /** Answers the calls with these paragraphs, in order, and returns the text each call was sent. */
  const write = async (...answers: string[][]) => {
    sdk.key = "sk-ant-test";
    sdk.stream.mockReset();
    for (const paragraphs of answers) {
      sdk.stream.mockReturnValueOnce({
        finalMessage: async () => ({
          model: "test-model", stop_reason: "end_turn", usage: { input_tokens: 900, output_tokens: 400 },
          content: [{ type: "text", text: JSON.stringify({ paragraphs }) }],
        }),
      });
    }
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    try {
      const result = await generateScript({}, "en", journey, editInput.day, [], "6f1c2a9e-1d4b-4c55-9a3e-2b7d8f0c4e11");
      return { ...result, sent: sdk.stream.mock.calls.map(([request]) => request.messages[0].content as string) };
    } finally {
      log.mockRestore();
      warn.mockRestore();
      sdk.key = null;
    }
  };

  it("is asked for again when it comes as one block", async () => {
    const { script, sent } = await write([fitting.join(" ")], fitting);
    expect(script).toBe(fitting.join("\n\n"));
    expect(sent).toHaveLength(2);
    expect(sent[0]).not.toContain("Fix this issue");
    expect(sent[1]).toContain("Fix this issue with your previous output: The script must be split into at least 3 paragraphs");
  });

  it("keeps the split one of two tries, even when the block is the right length", async () => {
    const tooShort = [sentences(4), sentences(8), sentences(4)];
    expect((await write(tooShort, [fitting.join(" ")])).script).toBe(tooShort.join("\n\n"));
    expect((await write([fitting.join(" ")], tooShort)).script).toBe(tooShort.join("\n\n"));
  });
});

describe("script review and edit specs", () => {
  it("reviews with its own prompt and a smaller token cap, from the script's context and length", () => {
    const spec = reviewScriptSpec(editInput);
    expect([spec.name, spec.system, spec.max_tokens]).toEqual(["review_script", SCRIPT_REVIEW_SYSTEM, 8000]);
    expect(spec.user).toContain("Output language: vi");
    expect(spec.user).toContain("Take length: 120 seconds");
    expect(spec.user).toContain(`Target length: ${scriptLengthHint("vi", 120)}`);
    expect(spec.user).toContain("Current length: 14 syllables, about 5 seconds at a natural pace");
    expect(spec.user).toContain(`<current_script>\n${editInput.script}\n</current_script>`);
    const properties = (spec.input_schema as { properties: Record<string, { description?: string }> }).properties;
    expect(properties.suggestions.description).toBe("0 to 3 items, most useful first; none when the script is ready to record");
    expect(journeySpec({}, { goals: [], focus: "", ...noStyle, language: "en", days: 30, take_seconds: 90 }).max_tokens).toBeUndefined();
  });

  it("edits with its own prompt, the request last", () => {
    const spec = reviseScriptSpec(editInput, "Sound more like me");
    expect([spec.name, spec.system, spec.max_tokens]).toEqual(["revise_script", SCRIPT_REVISE_SYSTEM, 16000]);
    expect(spec.user).toContain(`Target length: ${scriptLengthHint("vi", 120)}`);
    expect(spec.user.endsWith("</current_script>\n\n<request>\nSound more like me\n</request>")).toBe(true);
  });

  it("reviews and edits in the journey's speaking style, beside its focus, or none", () => {
    const styled: ScriptEditInput = {
      ...editInput,
      journey: { ...editInput.journey, speaking_style: ["humorous", "inspiring"], speaking_style_other: "Like a podcast host" },
    };
    const line = "Focus: none\nSpeaking style: Inspiring, Humorous, Like a podcast host\nTake length: 120 seconds";
    expect(reviewScriptSpec(styled).user).toContain(line);
    expect(reviseScriptSpec(styled, "Shorter").user).toContain(line);
    expect(reviewScriptSpec(editInput).user).toContain("Focus: none\nSpeaking style: none\nTake length: 120 seconds");
    expect(reviseScriptSpec(editInput, "Shorter").user).toContain("Focus: none\nSpeaking style: none\nTake length: 120 seconds");
  });

  it("keeps the speaking style on one line, whatever line breaks its Other holds", () => {
    const spec = reviseScriptSpec({ ...editInput, journey: { ...editInput.journey, speaking_style_other: "Warm,\nlike a podcast\r\n\r\n host " } }, "Shorter");
    expect(spec.user).toContain("Speaking style: Warm, like a podcast host\nTake length: 120 seconds");
  });
});

describe("the speaking style in the system prompts", () => {
  it("asks for the journey's speaking style when one is given, otherwise the persona's communication style", () => {
    for (const system of [JOURNEY_OUTLINE_SYSTEM, DAY_SCRIPT_SYSTEM, SCRIPT_REVIEW_SYSTEM, SCRIPT_REVISE_SYSTEM]) {
      expect(system).toMatch(/speaking style when one is given, otherwise (in )?the persona's communication style/);
    }
    for (const system of [JOURNEY_OUTLINE_SYSTEM, SCRIPT_REVIEW_SYSTEM, SCRIPT_REVISE_SYSTEM]) {
      expect(system).toMatch(/^Input: .*speaking style( they picked)? \(may be none\)/m);
    }
    expect(DAY_SCRIPT_SYSTEM).not.toContain("Match the persona's communication style");
  });

  it("keeps the journey's speaking style for \"Sound more like me\", in the person's own words and phrasing", () => {
    expect(SCRIPT_REVISE_SYSTEM).toContain(
      "\"Sound more like me\": closer to the persona's own words, phrasing and audience, in the journey's speaking style when one is given, otherwise in the persona's communication style.",
    );
  });

  it("refuses a proposal over the script limit and a review with a fourth suggestion", () => {
    const revise = reviseScriptSpec(editInput, "Longer").schema;
    expect(revise.safeParse({ script: "a".repeat(6000) }).success).toBe(true);
    expect(revise.safeParse({ script: "a".repeat(6001) }).success).toBe(false);
    expect(revise.safeParse({ script: " \n " }).success).toBe(false);
    const review = reviewScriptSpec(editInput).schema;
    expect(review.safeParse({ summary: "Ready to record.", suggestions: [] }).success).toBe(true);
    expect(review.safeParse({ summary: "Almost.", suggestions: ["One.", "Two.", "Three."] }).success).toBe(true);
    expect(review.safeParse({ summary: "Almost.", suggestions: ["One.", "Two.", "Three.", "Four."] }).success).toBe(false);
    expect(review.safeParse({ summary: "Almost.", suggestions: ["a".repeat(501)] }).success).toBe(false);
  });
});

describe("the account behind each call", () => {
  it("sends the account's id with the request and logs it", async () => {
    const account = "6f1c2a9e-1d4b-4c55-9a3e-2b7d8f0c4e11";
    sdk.key = "sk-ant-test";
    sdk.stream.mockReturnValue({
      finalMessage: async () => ({
        model: "test-model",
        stop_reason: "end_turn",
        usage: { input_tokens: 900, output_tokens: 60 },
        content: [{ type: "text", text: JSON.stringify({ summary: "Ready to record.", suggestions: [] }) }],
      }),
    });
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    try {
      expect(await reviewScript(editInput, account)).toEqual({ summary: "Ready to record.", suggestions: [] });
      expect(sdk.stream).toHaveBeenCalledWith(expect.objectContaining({ metadata: { user_id: account }, max_tokens: 8000 }));
      expect(JSON.parse(String(log.mock.calls[0][0]))).toMatchObject({ event: "claude_usage", task: "review_script", user_id: account });
    } finally {
      log.mockRestore();
      sdk.key = null;
    }
  });
});
