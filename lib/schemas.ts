import { z } from "zod";
import {
  JOURNEY_DAYS, JOURNEY_GOAL_KEYS, MAX_FOCUS_LENGTH, MAX_JOURNEY_NAME_LENGTH, MAX_SPEAKING_STYLE_OTHER_LENGTH, SPEAKING_STYLE_KEYS, TAKE_SECONDS,
  speakingStyleOther, speakingStylePicks, weekLengths,
} from "./journey-rules";
import { MAX_PERSONA_CHARS } from "./persona";
import {
  AUDIENCE_KEYS, PROFILE_PARTS, PROFILE_REFUSALS, profileProblems, type ProfileProblem, type ProfileUpdate,
} from "./profile-rules";
import { MAX_SCRIPT_LENGTH, MAX_SCRIPT_REQUEST_LENGTH, MAX_SCRIPT_SUGGESTIONS, joinParagraphs, normalizeScript } from "./script-rules";

export const MAX_RECORDING_BYTES = 100 * 1024 * 1024;
/** The longest journey has 90 days. */
export const MAX_JOURNEY_DAYS = 90;

/**
 * The speaker profile the AI writes from a person's text (persona normalization). It sets no maximum on any
 * field, since a maximum here would make normalization fail; PUT /api/persona bounds the profile it stores.
 */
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

/** Picks among `keys`: known keys, none twice. */
function picksOf<const K extends readonly [string, ...string[]]>(keys: K) {
  return z.array(z.enum(keys)).refine((picks) => new Set(picks).size === picks.length, "Picks must not repeat");
}

const audienceGroup = z.object({ picks: picksOf(AUDIENCE_KEYS), other: z.string().trim(), needs: z.string().trim() }).strict();
const goalGroup = z.object({ picks: picksOf(JOURNEY_GOAL_KEYS), other: z.string().trim() }).strict();

/**
 * Adds what a save refuses in a well-formed body (`profileProblems`) as issues, in the order of the profile
 * dialog: each issue's path is the refused part, under `at`, and its message the reason, which
 * `profileRefusal` reads back.
 */
function refuseProblems(update: ProfileUpdate, context: z.RefinementCtx, at: string[] = []) {
  for (const problem of profileProblems(update)) {
    context.addIssue({ code: "custom", path: [...at, ...problem.field.split(".")], message: problem.reason });
  }
}

/**
 * Body of PATCH /api/persona: one or more groups of the speaker profile (`ProfileUpdate`), each replacing
 * what it names while the rest of the profile is kept. Texts are trimmed. The name and the work must not
 * be empty, the audience and the goal need a pick or Other, and every text keeps to its limit.
 */
export const personaUpdateSchema = z.object({
  display_name: z.string().trim(),
  profession: z.string().trim(),
  audience: audienceGroup,
  goal: goalGroup,
  story: z.string().trim(),
  belief: z.string().trim(),
  improve: z.string().trim(),
}).partial().strict()
  .refine((groups) => Object.keys(groups).length > 0, "Name at least one group to change")
  .superRefine((update, context) => refuseProblems(update, context));

/**
 * Body of PUT /api/persona, which writes a person's first speaker profile at the end of their first setup:
 * the text the AI read (`raw_text`), the profile it wrote from it (`persona`) and About's audience with the
 * Goal step's picks (`about`), checked as PATCH checks those groups.
 */
export const personaCreateSchema = z.object({
  raw_text: z.string().max(MAX_PERSONA_CHARS),
  persona: personaSchema,
  about: z.object({ audience: audienceGroup, goal: goalGroup }).strict(),
}).strict().superRefine((body, context) => refuseProblems(body.about, context, ["about"]));

/**
 * The first part a profile save refused, as the profile API answers it: the part (a part of `about` is named
 * as PATCH names it) and the reason. Null when no issue is such a refusal, as for a body that is not an
 * object, names an unknown group or pick, holds a value of the wrong type or names nothing to change.
 */
export function profileRefusal(error: z.ZodError): ProfileProblem | null {
  for (const issue of error.issues) {
    const reason = PROFILE_REFUSALS.find((known) => known === issue.message);
    const field = PROFILE_PARTS.find((part) => part === issue.path.join(".").replace(/^about\./, ""));
    if (reason && field) return { field, reason };
  }
  return null;
}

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

/** What the AI returns for a day's script: its paragraphs in reading order, kept as one text with a blank line between two. */
export const scriptSchema = z.object({ paragraphs: z.array(z.string()) })
  .transform(({ paragraphs }) => ({ script: joinParagraphs(paragraphs) }))
  .pipe(z.object({ script: z.string().min(1) }));

/**
 * The script a request was made from, echoed as the server sent it and compared byte for byte, never
 * normalised, so a change never lands on a script the person did not see. Far longer than any script.
 */
const scriptBase = z.string().max(100_000);
/** A script as it is saved or proposed: normalised (`normalizeScript`), 1 to MAX_SCRIPT_LENGTH characters. */
const scriptText = z.string().overwrite(normalizeScript).min(1).max(MAX_SCRIPT_LENGTH);

/** Body of a Rewrite (`POST .../script?regenerate=1`): `base` is the script the page shows. */
export const scriptBaseRequestSchema = z.object({ base: scriptBase });

/**
 * Body of `PATCH .../script`, the person's own edit: `script` and `base`, the script the page started from,
 * or null on a day that has no script yet.
 */
export const scriptSaveSchema = z.object({ script: scriptText, base: scriptBase.nullable() }).strict();

/** Body of `POST .../script/review`: `base` is the saved script the page shows. */
export const scriptReviewRequestSchema = z.object({ base: scriptBase }).strict();

/**
 * Body of `POST .../script/revise`: what to change, typed or sent by a suggestion's "Try it" or a quick
 * request, and `base`, the saved script it changes.
 */
export const scriptReviseRequestSchema = z.object({ instruction: trimmedText(MAX_SCRIPT_REQUEST_LENGTH), base: scriptBase }).strict();

/**
 * What the AI returns for a review: one sentence and up to three suggestions, each short enough to be sent
 * back as an edit request as written.
 */
export const scriptReviewSchema = z.object({
  summary: trimmedText(300),
  suggestions: z.array(trimmedText(MAX_SCRIPT_REQUEST_LENGTH)).max(MAX_SCRIPT_SUGGESTIONS),
});

/** What the AI returns for an edit: the whole script, changed as asked. */
export const scriptReviseSchema = z.object({ script: scriptText });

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

/**
 * Body of POST /api/journeys. The time zone is the one the browser detected; it is optional. The speaking style
 * is optional too, and none by default: the styles picked, known and none twice, kept in the order shown, and
 * Other, put on one line (`speakingStyleOther`) and then held to its limit.
 */
export const journeyCreateSchema = z.object({
  goals: z.array(z.enum(JOURNEY_GOAL_KEYS)).min(1).max(JOURNEY_GOAL_KEYS.length)
    .refine((goals) => new Set(goals).size === goals.length, "Goals must not repeat"),
  days: z.literal(JOURNEY_DAYS),
  take_seconds: z.literal(TAKE_SECONDS),
  language: z.string().trim().min(2).max(35).default("en"),
  focus: z.string().trim().max(MAX_FOCUS_LENGTH).default(""),
  speaking_style: picksOf(SPEAKING_STYLE_KEYS).overwrite(speakingStylePicks).default([]),
  speaking_style_other: z.string().overwrite(speakingStyleOther).max(MAX_SPEAKING_STYLE_OTHER_LENGTH).default(""),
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
