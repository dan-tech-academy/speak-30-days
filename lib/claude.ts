import Anthropic from "@anthropic-ai/sdk";
import { DAY_SCRIPT_SYSTEM, FEEDBACK_SYSTEM, PERSONA_NORMALIZE_SYSTEM, PLAN_OUTLINE_SYSTEM } from "./prompts";
import { reviewScriptLength, scriptLengthHint } from "./speaking-rate";
import { feedbackSchema, personaSchema, planOutlineSchema, scriptSchema } from "./schemas";
import type { SpeechMetrics, Word } from "./speech-metrics";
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

const planSpec = (persona: unknown, language: string): StructuredSpec<typeof planOutlineSchema> => ({
  name: "save_plan",
  schema: planOutlineSchema,
  input_schema: {
    type: "object",
    properties: {
      days: {
        type: "array",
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
    required: ["days"],
    additionalProperties: false,
  },
  system: PLAN_OUTLINE_SYSTEM,
  user: `${JSON.stringify(persona)}\n\nOutput language: ${language}`,
});

const scriptSpec = (
  persona: unknown,
  language: string,
  day: { day_number: number; week_theme: string; title: string; goal: string },
  previousTitles: string[],
): StructuredSpec<typeof scriptSchema> => ({
  name: "save_script",
  schema: scriptSchema,
  input_schema: { type: "object", properties: { script: { type: "string" } }, required: ["script"], additionalProperties: false },
  system: DAY_SCRIPT_SYSTEM,
  user: `${JSON.stringify(persona)}\n\nOutput language: ${language}\nDay: ${day.day_number}\nWeek theme: ${day.week_theme}\nTitle: ${day.title}\nGoal: ${day.goal}\nLength: ${scriptLengthHint(language)}\nPrevious days: ${previousTitles.join("; ")}`,
  review: (data) => reviewScriptLength(data.script, language),
});

export const feedbackSpec = (input: {
  language: "Vietnamese" | "English";
  day: { day_number: number; title: string; goal: string };
  script: string;
  transcript: string;
  words: Word[];
  metrics: SpeechMetrics;
}): StructuredSpec<typeof feedbackSchema> => {
  const { fillers, ...metrics } = input.metrics;
  const fillerList = fillers.map((filler) => `${filler.text}@${(filler.start_ms / 1000).toFixed(1)}s`).join(", ") || "none";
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
      },
      required: ["summary", "strengths", "improvements", "next_focus"],
      additionalProperties: false,
    },
    system: FEEDBACK_SYSTEM,
    user: `Feedback language: ${input.language}\nDay ${input.day.day_number}: ${input.day.title}\nGoal: ${input.day.goal}\nScript:\n${input.script}\nTranscript:\n${input.transcript}\nFillers: ${fillerList}\nMetrics: ${JSON.stringify(metrics)}`,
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

export async function generatePlan(persona: unknown, language: string) {
  return runStructured(planSpec(persona, language));
}

export async function generateScript(
  persona: unknown,
  language: string,
  day: { day_number: number; week_theme: string; title: string; goal: string },
  previousTitles: string[],
) {
  return runStructured(scriptSpec(persona, language, day, previousTitles));
}

export async function generateFeedback(input: Parameters<typeof feedbackSpec>[0]) {
  return runStructured(feedbackSpec(input));
}
