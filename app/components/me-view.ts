import type { MeView } from "@/lib/journeys";
// A relative path: the unit tests run under vitest, which does not resolve the "@/" alias.
import { formatBytes, formatHour, formatLongDate } from "../../lib/format";

/** What the Me screen prints, formatted on the server in the account's time zone. */
export type MeScreenView = {
  /** The heading: the speaker's name. */
  name: string;
  /** The avatar letter. */
  initial: string;
  email: string;
  /** The "Work", "Audience" and "Goal" rows of the speaker profile. */
  profile: { work: string; audience: string; goal: string };
  /** "Email at 8:00 PM" and its switch. */
  reminder: { on: boolean; time: string };
  /** "Pro until Dec 29, 2026"; null when the account is not on Pro, which only the unapproved MeFree board draws. */
  proUntil: string | null;
  /** "Manage" opens the Polar customer portal when the account has a Polar customer; otherwise it links to Pro. */
  portal: boolean;
  /** "312 MB of 50 GB" and the share of the track it fills, in whole percent. */
  storage: { label: string; percent: number };
};

// The heading the account page has always shown before a speaker profile names the person.
const UNNAMED = "Your account";

function firstLetter(text: string): string {
  return (Array.from(text.trim())[0] ?? "").toUpperCase();
}

/** Share of the quota in use, in whole percent from 0 to 100; 0 when there is no quota. */
export function storagePercent(usedBytes: number, quotaBytes: number): number {
  if (!(quotaBytes > 0) || !Number.isFinite(usedBytes)) return 0;
  return Math.min(100, Math.max(0, Math.round((usedBytes / quotaBytes) * 100)));
}

export function meScreenView(me: MeView): MeScreenView {
  const { membership, storage } = me;
  return {
    name: me.name ?? UNNAMED,
    initial: firstLetter(me.name ?? me.email),
    email: me.email,
    profile: me.profile ?? { work: "", audience: "", goal: "" },
    reminder: { on: me.reminder.enabled, time: formatHour(me.reminder.hour) },
    proUntil: membership.is_pro && membership.pro_until !== null
      ? `Pro until ${formatLongDate(membership.pro_until, me.timezone)}`
      : null,
    portal: membership.polar_customer,
    storage: {
      label: `${formatBytes(storage.used_bytes)} of ${formatBytes(storage.quota_bytes)}`,
      percent: storagePercent(storage.used_bytes, storage.quota_bytes),
    },
  };
}
