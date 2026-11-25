import { z } from "zod";

export const MAX_RECORDING_BYTES = 100 * 1024 * 1024;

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

export const planOutlineSchema = z.object({
  days: z.array(z.object({
    day_number: z.number().int().min(1).max(30),
    title: z.string().min(1),
    goal: z.string().min(1),
  })).length(30).refine(
    (days) => days.every((day, index) => day.day_number === index + 1),
    "Days must be numbered 1 to 30 in order",
  ),
});

export const scriptSchema = z.object({ script: z.string().min(1) });

export const feedbackSchema = z.object({
  summary: z.string(),
  strengths: z.array(z.string()).min(2).max(3),
  improvements: z.array(z.object({
    title: z.string(),
    detail: z.string(),
    drill: z.string(),
  })).length(3),
  next_focus: z.string(),
});

export const requestPlanSchema = z.object({
  language: z.string().trim().min(2).max(35),
  timezone: z.string().trim().min(1).max(80),
  days: planOutlineSchema.shape.days,
});

export const recordingCreateSchema = z.object({
  day_number: z.number().int().min(1).max(30),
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
