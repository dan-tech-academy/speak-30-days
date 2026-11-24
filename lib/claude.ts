import Anthropic from "@anthropic-ai/sdk";
import { DAY_SCRIPT_SYSTEM, PERSONA_NORMALIZE_SYSTEM, PLAN_OUTLINE_SYSTEM, scriptLengthHint } from "./prompts";
import { personaSchema, planOutlineSchema, scriptSchema } from "./schemas";
import type { z } from "zod";
import { anthropicKey, appEnv } from "./server";

type ToolSpec<T extends z.ZodType> = {
  name: string;
  description: string;
  schema: T;
  input_schema: Record<string, unknown>;
  system: string;
  user: string;
  max_tokens: number;
};

const personaTool = (raw: string): ToolSpec<typeof personaSchema> => ({
  name: "save_persona",
  description: "Return a structured, factual persona profile",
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
  },
  system: PERSONA_NORMALIZE_SYSTEM,
  user: raw,
  max_tokens: 2000,
});

const planTool = (persona: unknown, language: string): ToolSpec<typeof planOutlineSchema> => ({
  name: "save_plan",
  description: "Return exactly 30 ordered day titles and goals",
  schema: planOutlineSchema,
  input_schema: {
    type: "object",
    properties: { days: { type: "array", minItems: 30, maxItems: 30, items: { type: "object", properties: {
      day_number: { type: "integer", minimum: 1, maximum: 30 }, title: { type: "string" }, goal: { type: "string" },
    }, required: ["day_number", "title", "goal"], additionalProperties: false } } },
    required: ["days"], additionalProperties: false,
  },
  system: PLAN_OUTLINE_SYSTEM,
  user: `${JSON.stringify(persona)}\n\nOutput language: ${language}`,
  max_tokens: 4000,
});

const scriptTool = (
  persona: unknown,
  language: string,
  day: { day_number: number; week_theme: string; title: string; goal: string },
  previousTitles: string[],
): ToolSpec<typeof scriptSchema> => ({
  name: "save_script",
  description: "Return a verbatim speaking script",
  schema: scriptSchema,
  input_schema: { type: "object", properties: { script: { type: "string" } }, required: ["script"], additionalProperties: false },
  system: DAY_SCRIPT_SYSTEM,
  user: `${JSON.stringify(persona)}\n\nOutput language: ${language}\nDay: ${day.day_number}\nWeek theme: ${day.week_theme}\nTitle: ${day.title}\nGoal: ${day.goal}\nLength: ${scriptLengthHint(language)}\nPrevious days: ${previousTitles.join("; ")}`,
  max_tokens: 2000,
});

async function runTool<T extends z.ZodType>(spec: ToolSpec<T>): Promise<z.infer<T>> {
  const bindings = appEnv();
  const key = anthropicKey();
  if (!key) throw new Response(JSON.stringify({ error: "ai_unavailable" }), { status: 503 });

  let validationError = "";
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const client = new Anthropic({ apiKey: key });
    const response = await client.messages.create({
        model: bindings.ANTHROPIC_MODEL || "claude-sonnet-4-5",
        max_tokens: spec.max_tokens,
        system: spec.system,
        messages: [{ role: "user", content: `${spec.user}${validationError ? `\n\nFix previous output validation issue: ${validationError}` : ""}` }],
        tools: [{ name: spec.name, description: spec.description, input_schema: spec.input_schema as Anthropic.Tool.InputSchema }],
        tool_choice: { type: "tool", name: spec.name },
    });
    const tool = response.content.find((block) => block.type === "tool_use" && block.name === spec.name);
    const parsed = spec.schema.safeParse(tool?.type === "tool_use" ? tool.input : undefined);
    if (parsed.success) return parsed.data;
    validationError = parsed.error.message;
  }
  throw new Error(`Claude returned invalid ${spec.name} data: ${validationError}`);
}

export async function normalizePersona(raw: string) {
  return runTool(personaTool(raw));
}

export async function generatePlan(persona: unknown, language: string) {
  return runTool(planTool(persona, language));
}

export async function generateScript(
  persona: unknown,
  language: string,
  day: { day_number: number; week_theme: string; title: string; goal: string },
  previousTitles: string[],
) {
  return runTool(scriptTool(persona, language, day, previousTitles));
}
