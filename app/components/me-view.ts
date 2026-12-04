import type { MeView } from "@/lib/journeys";
import type { PersonaUpdate } from "@/lib/schemas";
import { isUnlimitedQuota } from "@/lib/billing/plans";
import { formatBytes, formatLongDate } from "@/lib/format";
import { MAX_PROFILE_NAME_LENGTH, MAX_PROFILE_TEXT_LENGTH } from "@/lib/profile-rules";

/** The speaker profile as Me shows it and its dialog edits it; a field the profile lacks is empty. */
export type MeProfile = { name: string; work: string; audience: string; goal: string };

/** The fields of the profile dialog, in the order it shows them, with their labels. */
export const PROFILE_FIELDS: ReadonlyArray<{ key: keyof MeProfile; label: string; max: number }> = [
  { key: "name", label: "Name", max: MAX_PROFILE_NAME_LENGTH },
  { key: "work", label: "Work", max: MAX_PROFILE_TEXT_LENGTH },
  { key: "audience", label: "Audience", max: MAX_PROFILE_TEXT_LENGTH },
  { key: "goal", label: "Goal", max: MAX_PROFILE_TEXT_LENGTH },
];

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
    profile: { name: me.name ?? "", ...(me.profile ?? { work: "", audience: "", goal: "" }) },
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

/** The values the profile dialog saves: each field trimmed, as the server stores it. */
export function trimProfile(profile: MeProfile): MeProfile {
  return {
    name: profile.name.trim(),
    work: profile.work.trim(),
    audience: profile.audience.trim(),
    goal: profile.goal.trim(),
  };
}

/**
 * The fields the person cleared, in the dialog's order: those Save would send empty, which the server
 * refuses. A field that was already empty and stays so is not sent, so it is not one of them.
 */
export function clearedProfileFields(saved: MeProfile, edited: MeProfile): Array<keyof MeProfile> {
  const next = trimProfile(edited);
  return PROFILE_FIELDS.map(({ key }) => key).filter((key) => next[key] === "" && saved[key] !== "");
}

/** The line under a cleared field, as MeEditProfileError words it: "Work is empty. Fill it in, then save." */
export function emptyFieldMessage(label: string): string {
  return `${label} is empty. Fill it in, then save.`;
}

/**
 * The body of PATCH /api/persona for the fields the dialog changed, or null when it changed none. The
 * Goal line becomes the profile's only goal; an unchanged line keeps the stored goals as they are.
 */
export function profileChanges(saved: MeProfile, edited: MeProfile): PersonaUpdate | null {
  const next = trimProfile(edited);
  const changes: PersonaUpdate = {};
  if (next.name !== saved.name) changes.display_name = next.name;
  if (next.work !== saved.work) changes.profession = next.work;
  if (next.audience !== saved.audience) changes.audience = next.audience;
  if (next.goal !== saved.goal) changes.goals = [next.goal];
  return Object.keys(changes).length > 0 ? changes : null;
}
