import Anthropic from "@anthropic-ai/sdk";
import { DAY_SCRIPT_SYSTEM, FEEDBACK_SYSTEM, JOURNEY_OUTLINE_SYSTEM, PERSONA_NORMALIZE_SYSTEM } from "./prompts";
import { reviewScriptLength, scriptLengthHint } from "./speaking-rate";
import { feedbackSchema, journeyOutlineSchema, personaSchema, scriptSchema } from "./schemas";
import { markContext, timelineMarks, type SpeechMetrics, type Word } from "./speech-metrics";
import { JOURNEY_GOALS, weekRanges, type JourneyGoal } from "./journey-rules";
import { formatDuration } from "./format";
import type { z } from "zod";
import { anthropicKey, appEnv } from "./server";

type StructuredSpec<T extends z.ZodType> = {
  name: string;
  schema: T;
  input_schema: Record<string, unknown>;
  system: string;
  user: string;
  /**
   * Soft check run after schema validation: returns an instruction for a retry, or null when the
   * output is acceptable. When retries run out the closest attempt is still returned.
   */
  review?: (data: z.infer<T>) => { issue: string; distance: number } | null;
};

const personaSpec = (raw: string): StructuredSpec<typeof personaSchema> => ({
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
  language: string;
  days: number;
  take_seconds: number;
};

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
      `Output language: ${request.language}`,
      `Days: ${request.days}`,
      `Take length: ${request.take_seconds} seconds`,
      `Weeks: ${weeks.map((week) => `week ${week.week_number}: days ${week.first_day}-${week.last_day}`).join("; ")}`,
    ].join("\n"),
  };
};

/** The journey a script is written for. */
export type ScriptJourney = { name: string; focus: string; take_seconds: number };
/** The day a script is written for. */
export type ScriptDay = { day_number: number; week_title: string; title: string; goal: string };

const scriptSpec = (
  persona: unknown,
  language: string,
  journey: ScriptJourney,
  day: ScriptDay,
  previousTitles: string[],
): StructuredSpec<typeof scriptSchema> => ({
  name: "save_script",
  schema: scriptSchema,
  input_schema: { type: "object", properties: { script: { type: "string" } }, required: ["script"], additionalProperties: false },
  system: DAY_SCRIPT_SYSTEM,
  user: [
    JSON.stringify(persona),
    "",
    `Output language: ${language}`,
    `Journey: ${journey.name}`,
    `Focus: ${journey.focus.trim() || "none"}`,
    `Take length: ${journey.take_seconds} seconds`,
    `Day: ${day.day_number}`,
    `Week: ${day.week_title}`,
    `Title: ${day.title}`,
    `Goal: ${day.goal}`,
    `Length: ${scriptLengthHint(language, journey.take_seconds)}`,
    `Previous days: ${previousTitles.join("; ")}`,
  ].join("\n"),
  review: (data) => reviewScriptLength(data.script, language, journey.take_seconds),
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

async function runStructured<T extends z.ZodType>(spec: StructuredSpec<T>): Promise<z.infer<T>> {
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
        max_tokens: 32000,
        system: spec.system,
        messages: [{ role: "user", content: `${spec.user}${validationError ? `\n\nFix this issue with your previous output: ${validationError}` : ""}` }],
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
    console.warn(JSON.stringify({ event: "claude_soft_review_failed", task: spec.name, issue: validationError }));
    return closest.data;
  }
  throw new Error(`Claude returned invalid ${spec.name} data: ${validationError}`);
}

export async function normalizePersona(raw: string) {
  return runStructured(personaSpec(raw));
}

/** Writes a journey's name, week titles and day titles and skills in one call. */
export async function generateJourney(persona: unknown, request: JourneyRequest) {
  return runStructured(journeySpec(persona, request));
}

export async function generateScript(
  persona: unknown,
  language: string,
  journey: ScriptJourney,
  day: ScriptDay,
  previousTitles: string[],
) {
  return runStructured(scriptSpec(persona, language, journey, day, previousTitles));
}

export async function generateFeedback(input: Parameters<typeof feedbackSpec>[0]) {
  return runStructured(feedbackSpec(input));
}
