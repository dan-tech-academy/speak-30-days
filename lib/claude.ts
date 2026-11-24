import Anthropic from "@anthropic-ai/sdk";
import { DAY_SCRIPT_SYSTEM, PERSONA_NORMALIZE_SYSTEM, PLAN_OUTLINE_SYSTEM, scriptLengthHint } from "./prompts";
import { personaSchema, planOutlineSchema, scriptSchema } from "./schemas";
import type { z } from "zod";
import { anthropicKey, appEnv } from "./server";

type StructuredSpec<T extends z.ZodType> = {
  name: string;
  schema: T;
  input_schema: Record<string, unknown>;
  system: string;
  user: string;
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
});

async function runStructured<T extends z.ZodType>(spec: StructuredSpec<T>): Promise<z.infer<T>> {
  const bindings = appEnv();
  const key = anthropicKey();
  if (!key) throw new Response(JSON.stringify({ error: "ai_unavailable" }), { status: 503 });

  let validationError = "";
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const client = new Anthropic({ apiKey: key });
    const response = await client.messages.stream({
      model: bindings.ANTHROPIC_MODEL || "claude-opus-5-5",
      max_tokens: 32000,
      system: spec.system,
      messages: [{ role: "user", content: `${spec.user}${validationError ? `\n\nFix previous output validation issue: ${validationError}` : ""}` }],
      output_config: {
        effort: "high",
        format: { type: "json_schema", schema: spec.input_schema },
      },
    }).finalMessage();
    if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens") {
      throw new Error(`Claude stopped with ${response.stop_reason}`);
    }

    let output: unknown;
    const text = response.content.find((block) => block.type === "text")?.text;
    try {
      if (text === undefined) throw new Error("Claude returned no text content block");
      output = JSON.parse(text);
    } catch (error) {
      validationError = error instanceof Error ? error.message : String(error);
      continue;
    }

    const parsed = spec.schema.safeParse(output);
    if (parsed.success) return parsed.data;
    validationError = parsed.error.message;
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
