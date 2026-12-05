import Anthropic from "@anthropic-ai/sdk";
import {
  DAY_SCRIPT_SYSTEM, FEEDBACK_SYSTEM, JOURNEY_OUTLINE_SYSTEM, PERSONA_NORMALIZE_SYSTEM, SCRIPT_REVIEW_SYSTEM, SCRIPT_REVISE_SYSTEM,
} from "./prompts";
import { countSpokenUnits, estimateSeconds, reviewScriptLength, scriptLengthHint, spokenUnitName } from "./speaking-rate";
import {
  feedbackSchema, journeyOutlineSchema, personaSchema, scriptReviewSchema, scriptReviseSchema, scriptSchema,
} from "./schemas";
import { MAX_SCRIPT_LENGTH, MAX_SCRIPT_REQUEST_LENGTH, MAX_SCRIPT_SUGGESTIONS, reviewScriptParagraphs } from "./script-rules";
import { markContext, timelineMarks, type SpeechMetrics, type Word } from "./speech-metrics";
import { JOURNEY_GOALS, speakingStyleWords, weekRanges, type JourneyGoal, type SpeakingStyle } from "./journey-rules";
import { formatDuration } from "./format";
import type { z } from "zod";
import { anthropicKey, appEnv } from "./server";

/** Most calls may use this many tokens, thinking included; a spec whose answer is short sets fewer. */
const DEFAULT_MAX_TOKENS = 32000;

type StructuredSpec<T extends z.ZodType> = {
  name: string;
  schema: T;
  /**
   * The JSON schema Claude answers in. Structured outputs refuses length and range keywords (minLength,
   * maxLength, minimum, maximum, minItems above 1, maxItems), so limits go into descriptions and `schema`.
   */
  input_schema: Record<string, unknown>;
  system: string;
  user: string;
  /** The cap on thinking and answer together; DEFAULT_MAX_TOKENS when unset. */
  max_tokens?: number;
  /**
   * Soft check run after schema validation: returns an instruction for a retry, or null when the
   * output is acceptable. When retries run out the closest attempt is still returned.
   */
  review?: (data: z.infer<T>) => { issue: string; distance: number } | null;
};

export const personaSpec = (raw: string): StructuredSpec<typeof personaSchema> => ({
  name: "save_persona",
  schema: personaSchema,
  input_schema: {
    type: "object",
    properties: {
      display_name: { type: "string" }, detected_language: { type: "string" },
      profession: { type: "string" }, current_work: { type: "string" },
      expertise: { type: "array", items: { type: "string" } }, goals: { type: "array", items: { type: "string" } },
      audience: { type: "string" }, stories: { type: "array", items: { type: "string" } },
      opinions: { type: "array", items: { type: "string" } }, interests: { type: "array", items: { type: "string" } },
      communication_style: { type: "string" }, speaking_improvements: { type: "array", items: { type: "string" } },
    },
    required: ["display_name", "detected_language", "profession", "current_work", "expertise", "goals", "audience", "stories", "opinions", "interests", "communication_style", "speaking_improvements"],
    additionalProperties: false,
  },
  system: PERSONA_NORMALIZE_SYSTEM,
  user: raw,
});

/** What a new journey is written from. */
export type JourneyRequest = {
  goals: JourneyGoal[];
  focus: string;
  /** The speaking styles picked; the journey has none when this is empty and Other is too. */
  speaking_style: SpeakingStyle[];
  /** The speaking style in the person's own words (Other). */
  speaking_style_other: string;
  language: string;
  days: number;
  take_seconds: number;
};

/**
 * The line beside `Focus:` that gives the AI a journey's speaking style: the English words of the styles picked,
 * in the order they are shown, then Other, joined with ", ", or "none" for a journey without a style.
 */
function speakingStyleLine(journey: Pick<JourneyRequest, "speaking_style" | "speaking_style_other">): string {
  return `Speaking style: ${speakingStyleWords(journey.speaking_style, journey.speaking_style_other).join(", ") || "none"}`;
}

export const journeySpec = (persona: unknown, request: JourneyRequest): StructuredSpec<ReturnType<typeof journeyOutlineSchema>> => {
  const weeks = weekRanges(request.days);
  return {
    name: "save_journey",
    schema: journeyOutlineSchema(request.days),
    input_schema: {
      type: "object",
      properties: {
        name: { type: "string" },
        weeks: {
          type: "array",
          description: `exactly ${weeks.length} items, one per week in order`,
          items: { type: "object", properties: { title: { type: "string" } }, required: ["title"], additionalProperties: false },
        },
        days: {
          type: "array",
          description: `exactly ${request.days} items, day_number 1 to ${request.days} in order`,
          items: {
            type: "object",
            properties: {
              day_number: { type: "integer" },
              title: { type: "string" },
              goal: { type: "string" },
            },
            required: ["day_number", "title", "goal"],
            additionalProperties: false,
          },
        },
      },
      required: ["name", "weeks", "days"],
      additionalProperties: false,
    },
    system: JOURNEY_OUTLINE_SYSTEM,
    user: [
      JSON.stringify(persona),
      "",
      `Goals: ${request.goals.map((goal) => JOURNEY_GOALS[goal]).join("; ") || "none"}`,
      `Focus: ${request.focus.trim() || "none"}`,
      speakingStyleLine(request),
      `Output language: ${request.language}`,
      `Days: ${request.days}`,
      `Take length: ${request.take_seconds} seconds`,
      `Weeks: ${weeks.map((week) => `week ${week.week_number}: days ${week.first_day}-${week.last_day}`).join("; ")}`,
    ].join("\n"),
  };
};

/** The journey a script is written for, with its speaking style as `JourneyRequest` has it. */
export type ScriptJourney = {
  name: string;
  focus: string;
  speaking_style: SpeakingStyle[];
  speaking_style_other: string;
  take_seconds: number;
};
/** The day a script is written for. */
export type ScriptDay = { day_number: number; week_title: string; title: string; goal: string };

export const scriptSpec = (
  persona: unknown,
  language: string,
  journey: ScriptJourney,
  day: ScriptDay,
  previousTitles: string[],
): StructuredSpec<typeof scriptSchema> => ({
  name: "save_script",
  schema: scriptSchema,
  input_schema: {
    type: "object",
    properties: {
      paragraphs: { type: "array", description: "the whole script in reading order, one paragraph per item", items: { type: "string" } },
    },
    required: ["paragraphs"],
    additionalProperties: false,
  },
  system: DAY_SCRIPT_SYSTEM,
  user: [
    JSON.stringify(persona),
    "",
    `Output language: ${language}`,
    `Journey: ${journey.name}`,
    `Focus: ${journey.focus.trim() || "none"}`,
    speakingStyleLine(journey),
    `Take length: ${journey.take_seconds} seconds`,
    `Day: ${day.day_number}`,
    `Week: ${day.week_title}`,
    `Title: ${day.title}`,
    `Goal: ${day.goal}`,
    `Length: ${scriptLengthHint(language, journey.take_seconds)}`,
    `Previous days: ${previousTitles.join("; ")}`,
  ].join("\n"),
  review: ({ script }) => {
    const misses = [reviewScriptParagraphs(script), reviewScriptLength(script, language, journey.take_seconds)].filter((miss) => miss !== null);
    return misses.length
      ? { issue: misses.map((miss) => miss.issue).join(" "), distance: misses.reduce((sum, miss) => sum + miss.distance, 0) }
      : null;
  },
});

/** A day's saved script and what it was written from, for a review or an edit. */
export type ScriptEditInput = {
  persona: unknown;
  language: string;
  journey: ScriptJourney;
  day: ScriptDay;
  script: string;
};

/** What a review or an edit reads: what the script was written from, its target and current length, the script. */
function scriptEditContext(input: ScriptEditInput): string[] {
  const units = countSpokenUnits(input.script, input.language);
  return [
    JSON.stringify(input.persona),
    "",
    `Output language: ${input.language}`,
    `Journey: ${input.journey.name}`,
    `Focus: ${input.journey.focus.trim() || "none"}`,
    speakingStyleLine(input.journey),
    `Take length: ${input.journey.take_seconds} seconds`,
    `Day: ${input.day.day_number}`,
    `Week: ${input.day.week_title}`,
    `Title: ${input.day.title}`,
    `Goal: ${input.day.goal}`,
    `Target length: ${scriptLengthHint(input.language, input.journey.take_seconds)}`,
    `Current length: ${units} ${spokenUnitName(input.language)}, about ${estimateSeconds(units, input.language)} seconds at a natural pace`,
    "",
    "<current_script>",
    input.script,
    "</current_script>",
  ];
}

export const reviewScriptSpec = (input: ScriptEditInput): StructuredSpec<typeof scriptReviewSchema> => ({
  name: "review_script",
  schema: scriptReviewSchema,
  max_tokens: 8000,
  input_schema: {
    type: "object",
    properties: {
      summary: { type: "string", description: "one sentence, at most 300 characters" },
      suggestions: {
        type: "array",
        description: `0 to ${MAX_SCRIPT_SUGGESTIONS} items, most useful first; none when the script is ready to record`,
        items: { type: "string", description: `one instruction, at most ${MAX_SCRIPT_REQUEST_LENGTH} characters` },
      },
    },
    required: ["summary", "suggestions"],
    additionalProperties: false,
  },
  system: SCRIPT_REVIEW_SYSTEM,
  user: scriptEditContext(input).join("\n"),
});

export const reviseScriptSpec = (input: ScriptEditInput, instruction: string): StructuredSpec<typeof scriptReviseSchema> => ({
  name: "revise_script",
  schema: scriptReviseSchema,
  max_tokens: 16000,
  input_schema: {
    type: "object",
    properties: { script: { type: "string", description: `the whole script, at most ${MAX_SCRIPT_LENGTH} characters` } },
    required: ["script"],
    additionalProperties: false,
  },
  system: SCRIPT_REVISE_SYSTEM,
  user: [...scriptEditContext(input), "", "<request>", instruction, "</request>"].join("\n"),
});

export const feedbackSpec = (input: {
  day: { day_number: number; title: string; goal: string };
  takeSeconds: number;
  script: string;
  transcript: string;
  words: Word[];
  metrics: SpeechMetrics;
}): StructuredSpec<typeof feedbackSchema> => {
  const { fillers, pauses, ...metrics } = input.metrics;
  const fillerList = fillers.map((filler) => `${filler.text}@${(filler.start_ms / 1000).toFixed(1)}s`).join(", ") || "none";
  const marks = timelineMarks({ fillers, pauses }, input.words);
  const markList = marks.map((mark, index) => {
    const context = markContext(input.words, mark);
    const what = mark.kind === "filler" ? `filler “${mark.text}”` : `${(mark.duration_ms / 1000).toFixed(1)} s pause`;
    return `${index + 1}. ${formatDuration(mark.start_ms)} ${what}, after “${context.before}”, before “${context.after}”`;
  }).join("\n") || "none";
  return {
    name: "speaking_feedback",
    schema: feedbackSchema,
    input_schema: {
      type: "object",
      properties: {
        summary: { type: "string" },
        strengths: { type: "array", description: "2 or 3 items", items: { type: "string" } },
        improvements: {
          type: "array",
          description: "exactly 3 items",
          items: {
            type: "object",
            properties: { title: { type: "string" }, detail: { type: "string" }, drill: { type: "string" } },
            required: ["title", "detail", "drill"],
            additionalProperties: false,
          },
        },
        next_focus: { type: "string" },
        moments: { type: "array", description: `exactly ${marks.length} items, one label per mark in order`, items: { type: "string" } },
      },
      required: ["summary", "strengths", "improvements", "next_focus", "moments"],
      additionalProperties: false,
    },
    system: FEEDBACK_SYSTEM,
    user: `Day ${input.day.day_number}: ${input.day.title}\nGoal: ${input.day.goal}\nTake length: ${input.takeSeconds} seconds\nScript:\n${input.script}\nTranscript:\n${input.transcript}\nFillers: ${fillerList}\nMarks:\n${markList}\nMetrics: ${JSON.stringify(metrics)}`,
    review: (data) => data.moments.length === marks.length
      ? null
      : { issue: `Return exactly ${marks.length} moments, one label per mark, in the order listed.`, distance: Math.abs(data.moments.length - marks.length) },
  };
};

const SERVER_FALLBACK_BETA = "server-side-fallback-2026-07-01";

/**
 * One structured call for an account. The account's id, an opaque UUID, goes with the request
 * (`metadata.user_id`) and on every log line, so misuse of the shared key can be traced to one account.
 */
async function runStructured<T extends z.ZodType>(spec: StructuredSpec<T>, userId: string): Promise<z.infer<T>> {
  const bindings = appEnv();
  const key = anthropicKey();
  if (!key) throw new Response(JSON.stringify({ error: "ai_unavailable" }), { status: 503 });
  const client = new Anthropic({ apiKey: key });
  const model = bindings.ANTHROPIC_MODEL || "claude-opus-5-5";

  let validationError = "";
  let closest: { data: z.infer<T>; distance: number } | null = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let response;
    try {
      response = await client.beta.messages.stream({
        model,
        max_tokens: spec.max_tokens ?? DEFAULT_MAX_TOKENS,
        system: spec.system,
        messages: [{ role: "user", content: `${spec.user}${validationError ? `\n\nFix this issue with your previous output: ${validationError}` : ""}` }],
        metadata: { user_id: userId },
        output_config: {
          effort: "high",
          format: { type: "json_schema", schema: spec.input_schema },
        },
        betas: [SERVER_FALLBACK_BETA],
        fallbacks: "default",
      }).finalMessage();
    } catch (error) {
      // A failed rewrite must not throw away a usable earlier attempt.
      if (closest) return closest.data;
      throw error;
    }
    console.log(JSON.stringify({
      event: "claude_usage",
      task: spec.name,
      user_id: userId,
      attempt,
      model: response.model,
      stop_reason: response.stop_reason,
      input_tokens: response.usage.input_tokens,
      output_tokens: response.usage.output_tokens,
    }));
    if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens") {
      if (closest) return closest.data;
      throw new Error(`Claude stopped with ${response.stop_reason}`);
    }

    let output: unknown;
    // A server-side fallback mid-stream splits the answer into text before and after the fallback block.
    const textBlocks = response.content.filter((block) => block.type === "text");
    const text = textBlocks.length ? textBlocks.map((block) => block.text).join("") : undefined;
    try {
      if (text === undefined) throw new Error("Claude returned no text content block");
      output = JSON.parse(text);
    } catch (error) {
      validationError = error instanceof Error ? error.message : String(error);
      continue;
    }

    const parsed = spec.schema.safeParse(output);
    if (!parsed.success) {
      validationError = parsed.error.message;
      continue;
    }
    const review = spec.review?.(parsed.data) ?? null;
    if (!review) return parsed.data;
    if (!closest || review.distance < closest.distance) closest = { data: parsed.data, distance: review.distance };
    validationError = review.issue;
  }
  if (closest) {
    console.warn(JSON.stringify({ event: "claude_soft_review_failed", task: spec.name, user_id: userId, issue: validationError }));
    return closest.data;
  }
  throw new Error(`Claude returned invalid ${spec.name} data: ${validationError}`);
}

// Every call names the account it is made for (`userId`), which the request and the logs carry.

export async function normalizePersona(raw: string, userId: string) {
  return runStructured(personaSpec(raw), userId);
}

/** Writes a journey's name, week titles and day titles and skills in one call. */
export async function generateJourney(persona: unknown, request: JourneyRequest, userId: string) {
  return runStructured(journeySpec(persona, request), userId);
}

export async function generateScript(
  persona: unknown,
  language: string,
  journey: ScriptJourney,
  day: ScriptDay,
  previousTitles: string[],
  userId: string,
) {
  return runStructured(scriptSpec(persona, language, journey, day, previousTitles), userId);
}

export async function generateFeedback(input: Parameters<typeof feedbackSpec>[0], userId: string) {
  return runStructured(feedbackSpec(input), userId);
}

/** Judges a day's saved script: one sentence and up to three changes to try. */
export async function reviewScript(input: ScriptEditInput, userId: string) {
  return runStructured(reviewScriptSpec(input), userId);
}

/**
 * The whole script changed as the request asks: a proposal that nothing stores until the person applies it.
 * No retry for length: the screen shows the proposal's length.
 */
export async function reviseScript(input: ScriptEditInput, instruction: string, userId: string) {
  return runStructured(reviseScriptSpec(input, instruction), userId);
}
