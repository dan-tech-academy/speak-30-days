import { z } from "zod";
import { JOURNEY_DAYS, JOURNEY_GOAL_KEYS, MAX_FOCUS_LENGTH, MAX_JOURNEY_NAME_LENGTH, TAKE_SECONDS, weekLengths } from "./journey-rules";
import { MAX_PROFILE_NAME_LENGTH, MAX_PROFILE_TEXT_LENGTH } from "./profile-rules";

export { MAX_PROFILE_NAME_LENGTH, MAX_PROFILE_TEXT_LENGTH };

export const MAX_RECORDING_BYTES = 100 * 1024 * 1024;
/** The longest journey has 90 days. */
export const MAX_JOURNEY_DAYS = 90;

export const personaSchema = z.object({
  display_name: z.string(),
  detected_language: z.string(),
  profession: z.string(),
  current_work: z.string(),
  expertise: z.array(z.string()),
  goals: z.array(z.string()),
  audience: z.string(),
  stories: z.array(z.string()),
  opinions: z.array(z.string()),
  interests: z.array(z.string()),
  communication_style: z.string(),
  speaking_improvements: z.array(z.string()),
});

const trimmedText = (max: number) => z.string().trim().min(1).max(max);

const MAX_PROFILE_GOALS = 10;

/**
 * Body of PATCH /api/persona: one or more of the speaker profile fields that Me shows (the name, the
 * work, the audience and the goals), each replacing the stored value. The profile's other fields keep
 * theirs. Every value is required to be non-empty, as the setup questions that first ask for them are.
 */
export const personaUpdateSchema = z.object({
  display_name: trimmedText(MAX_PROFILE_NAME_LENGTH),
  profession: trimmedText(MAX_PROFILE_TEXT_LENGTH),
  audience: trimmedText(MAX_PROFILE_TEXT_LENGTH),
  goals: z.array(trimmedText(MAX_PROFILE_TEXT_LENGTH)).min(1).max(MAX_PROFILE_GOALS),
}).partial().strict().refine((fields) => Object.keys(fields).length > 0, "Name at least one field to change");
export type PersonaUpdate = z.infer<typeof personaUpdateSchema>;

/**
 * What the AI returns for a new journey: its name, a title for each week and a title and skill for each
 * day, sized to the journey's length.
 */
export function journeyOutlineSchema(days: number) {
  const weeks = weekLengths(days).length;
  return z.object({
    name: trimmedText(MAX_JOURNEY_NAME_LENGTH),
    weeks: z.array(z.object({ title: trimmedText(80) })).length(weeks),
    days: z.array(z.object({
      day_number: z.number().int().min(1).max(days),
      title: trimmedText(160),
      goal: trimmedText(300),
    })).length(days).refine(
      (items) => items.every((day, index) => day.day_number === index + 1),
      `Days must be numbered 1 to ${days} in order`,
    ),
  });
}
export type JourneyOutline = z.infer<ReturnType<typeof journeyOutlineSchema>>;

export const scriptSchema = z.object({ script: z.string().min(1) });

/**
 * Body of a Rewrite (`POST .../script?regenerate=1`): `base` is the script the page shows, echoed as the
 * server sent it and compared byte for byte, so a Rewrite never replaces a script the person did not see.
 */
export const scriptBaseRequestSchema = z.object({ base: z.string().max(100_000) });

export const feedbackSchema = z.object({
  summary: z.string(),
  strengths: z.array(z.string()).min(2).max(3),
  improvements: z.array(z.object({
    title: z.string(),
    detail: z.string(),
    drill: z.string(),
  })).length(3),
  next_focus: z.string(),
  /** One label per marked filler and long pause, in timeline order. */
  moments: z.array(z.string()),
});

/** Body of POST /api/journeys. The time zone is the one the browser detected; it is optional. */
export const journeyCreateSchema = z.object({
  goals: z.array(z.enum(JOURNEY_GOAL_KEYS)).min(1).max(JOURNEY_GOAL_KEYS.length)
    .refine((goals) => new Set(goals).size === goals.length, "Goals must not repeat"),
  days: z.literal(JOURNEY_DAYS),
  take_seconds: z.literal(TAKE_SECONDS),
  language: z.string().trim().min(2).max(35).default("en"),
  focus: z.string().trim().max(MAX_FOCUS_LENGTH).default(""),
  reminder_enabled: z.boolean().optional(),
  reminder_hour: z.number().int().min(0).max(23).optional(),
  timezone: z.string().trim().min(1).max(80).optional(),
  request_id: z.string().uuid().optional(),
}).strict();
export type JourneyCreateInput = z.infer<typeof journeyCreateSchema>;

/** Body of PATCH /api/journeys/[id]. */
export const journeyRenameSchema = z.object({ name: trimmedText(MAX_JOURNEY_NAME_LENGTH) }).strict();

/** Body of POST /api/recordings/[id]/self-rating. */
export const selfRatingSchema = z.object({
  confidence: z.number().int().min(1).max(5),
  fluency: z.number().int().min(1).max(3),
  eye_contact: z.number().int().min(1).max(3),
}).strict();
export type SelfRatingInput = z.infer<typeof selfRatingSchema>;

/**
 * Body of POST /api/recordings. `plan_id` names the journey; without it the take goes to the person's
 * most recent running journey, which keeps the one-journey recorder working.
 */
export const recordingCreateSchema = z.object({
  plan_id: z.string().trim().min(1).max(64).optional(),
  day_number: z.number().int().min(1).max(MAX_JOURNEY_DAYS),
  kind: z.enum(["audio", "video"]),
  mime_type: z.string().max(160).regex(/^(audio|video)\/(mp4|webm|ogg)(\s*;.*)?$/i),
  size_bytes: z.number().int().positive().max(MAX_RECORDING_BYTES),
}).refine((recording) => recording.mime_type.toLowerCase().startsWith(`${recording.kind}/`), {
  message: "Recording kind and MIME type must match",
  path: ["mime_type"],
});

export const recordingCleanOptionsSchema = z.object({
  denoise: z.boolean(),
  cut_silence: z.boolean(),
  cut_fillers: z.boolean(),
}).strict().refine(
  (options) => options.denoise || options.cut_silence || options.cut_fillers,
  "At least one clean-up option must be enabled",
);

export function isWithinStorageQuota(usedBytes: number, quotaBytes: number, nextBytes: number): boolean {
  return nextBytes >= 0 && usedBytes + nextBytes <= quotaBytes;
}
