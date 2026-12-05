import type { MeView } from "@/lib/journeys";
import { isUnlimitedQuota } from "@/lib/billing/plans";
import { formatBytes, formatLongDate } from "@/lib/format";
import {
  EMPTY_PROFILE, MAX_PROFILE_NAME_LENGTH, MAX_PROFILE_TEXT_LENGTH, PROFILE_PARTS, PROFILE_REFUSALS, audienceWords, derivedGoals,
  profileLines, type ProfilePart, type ProfileProblem, type SpeakerProfile,
} from "@/lib/profile-rules";

/**
 * The speaker profile as Me shows it and its dialog edits it (lib/profile-rules.ts reads and saves it). The
 * picks of Audience and Goal are apart from their Other texts, which Me shows as one more chip after them.
 * A field the profile lacks is empty.
 */
export type MeProfile = SpeakerProfile;

/**
 * The label of each part of the profile dialog, in the words of the Words table, and the most characters it
 * takes; the picks take none. The dialog shows the parts in the order of PROFILE_PARTS, and each is saved in
 * the group its name starts with (lib/profile-rules.ts `profileChanges`).
 */
export const PROFILE_FIELDS: Record<ProfilePart, { label: string; max: number | null }> = {
  display_name: { label: "Name", max: MAX_PROFILE_NAME_LENGTH },
  profession: { label: "Work", max: MAX_PROFILE_TEXT_LENGTH },
  audience: { label: "Audience", max: null },
  "audience.other": { label: "Your own audience", max: MAX_PROFILE_TEXT_LENGTH },
  "audience.needs": { label: "What do they need from you?", max: MAX_PROFILE_TEXT_LENGTH },
  goal: { label: "Goal", max: null },
  "goal.other": { label: "Your own goal", max: MAX_PROFILE_TEXT_LENGTH },
  story: { label: "A moment you remember", max: MAX_PROFILE_TEXT_LENGTH },
  belief: { label: "A belief you hold", max: MAX_PROFILE_TEXT_LENGTH },
  improve: { label: "What you want to improve", max: MAX_PROFILE_TEXT_LENGTH },
};

/** What the Me screen prints, formatted on the server in the account's time zone. */
export type MeScreenView = {
  email: string;
  profile: MeProfile;
  /** Setup has not written a speaker profile yet: "Edit" leads to setup, which asks for it. */
  profileMissing: boolean;
  /** "Email at 8:00 PM" and its switch; `hour` is 0 to 23. */
  reminder: { on: boolean; hour: number };
  /**
   * Pro: "Pro until Dec 29, 2026" and "Manage", which opens the Polar customer portal when the account
   * has a Polar customer and links to Pro otherwise. Free (MeFree): "Free" and "Go Pro".
   */
  membership: { pro: true; until: string; portal: boolean } | { pro: false };
  /**
   * "31 MB of 100 MB" and the share of the track it fills, in whole percent. Pro's storage has no limit,
   * so it reads "312 MB of unlimited" and has no track (null).
   */
  storage: { label: string; percent: number | null };
};

// The heading the account page has always shown before a speaker profile names the person.
const UNNAMED = "Your account";

function firstLetter(text: string): string {
  return (Array.from(text.trim())[0] ?? "").toUpperCase();
}

/** The heading and the avatar letter: the speaker's name, or the email's first letter before there is a name. */
export function meHeading(profile: MeProfile, email: string): { name: string; initial: string } {
  return { name: profile.name || UNNAMED, initial: firstLetter(profile.name || email) };
}

/** The rows of the speaker profile card on Me. */
export type MeRowKey = "work" | "audience" | "goal" | "story" | "belief" | "improve";

/**
 * A row of the speaker profile card on Me: its label, the chips of the picks with Other as one more after them,
 * and the text under them, a line per item. A row with neither reads "Not added yet".
 */
export type MeRow = { key: MeRowKey; label: string; chips: string[]; lines: string[] };

/**
 * The rows of the speaker profile card, in the order MeProfile draws them: Work; Audience, the picks in the
 * order shown, Other and what those people need; Goal, the picks and Other; Story; Belief; To improve. A text
 * keeps the person's lines and loses its blank ones, so a list shows an item per line.
 */
export function meRows(profile: MeProfile): MeRow[] {
  const text = (key: MeRowKey, label: string, value: string): MeRow => ({ key, label, chips: [], lines: profileLines(value) });
  return [
    text("work", "Work", profile.work),
    { key: "audience", label: "Audience", chips: audienceWords(profile.audience), lines: profileLines(profile.audience.needs) },
    { key: "goal", label: "Goal", chips: derivedGoals(profile.goal), lines: [] },
    text("story", "Story", profile.story),
    text("belief", "Belief", profile.belief),
    text("improve", "To improve", profile.improve),
  ];
}

/**
 * Share of the quota in use, in whole percent from 0 to 100, rounded up so that any use shows (31 MB
 * of 100 MB fills 31%); 0 when there is no quota.
 */
export function storagePercent(usedBytes: number, quotaBytes: number): number {
  if (!(quotaBytes > 0) || !Number.isFinite(usedBytes)) return 0;
  return Math.min(100, Math.max(0, Math.ceil((usedBytes / quotaBytes) * 100)));
}

export function meScreenView(me: MeView): MeScreenView {
  const { membership, storage } = me;
  return {
    email: me.email,
    profile: me.profile ?? EMPTY_PROFILE,
    profileMissing: me.profile === null,
    reminder: { on: me.reminder.enabled, hour: me.reminder.hour },
    membership: membership.is_pro && membership.pro_until !== null
      ? { pro: true, until: `Pro until ${formatLongDate(membership.pro_until, me.timezone)}`, portal: membership.polar_customer }
      : { pro: false },
    storage: isUnlimitedQuota(storage.quota_bytes)
      ? { label: `${formatBytes(storage.used_bytes)} of unlimited`, percent: null }
      : {
        label: `${formatBytes(storage.used_bytes)} of ${formatBytes(storage.quota_bytes)}`,
        percent: storagePercent(storage.used_bytes, storage.quota_bytes),
      },
  };
}

/** The line under a cleared field, as MeEditProfileError words it: "Work is empty. Fill it in, then save." */
export function emptyFieldMessage(label: string): string {
  return `${label} is empty. Fill it in, then save.`;
}

/** The lines under Audience and under Goal when the group has no pick and no Other. */
const NO_PICK_LINES: Record<"audience" | "goal", string> = {
  audience: "Pick at least one audience, or write your own.",
  goal: "Pick at least one goal, or write your own.",
};

/**
 * The line under a part of the dialog that a save refuses (lib/profile-rules.ts `profileProblems`, or the
 * profile API's answer): an emptied Name or Work, a group with no pick and no Other, and a text over its
 * limit, which only a profile written before the limit can hold: "Shorten this to 500 characters, then save."
 */
export function problemMessage(problem: ProfileProblem): string {
  const field = PROFILE_FIELDS[problem.field];
  if (problem.reason === "empty") return emptyFieldMessage(field.label);
  if (problem.reason === "no_pick") return NO_PICK_LINES[problem.field.startsWith("goal") ? "goal" : "audience"];
  return `Shorten this to ${field.max ?? MAX_PROFILE_TEXT_LENGTH} characters, then save.`;
}

/**
 * The refused part a 400 from PATCH /api/persona names, with its reason, or null when the answer names none
 * (a body malformed in a way no line describes).
 */
export function refusedProblem(body: unknown): ProfileProblem | null {
  const answer = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const field = PROFILE_PARTS.find((part) => part === answer.field);
  const reason = PROFILE_REFUSALS.find((known) => known === answer.reason);
  return field && reason ? { field, reason } : null;
}
