/**
 * Rules of the speaker profile, shared by Me, journey setup, the profile API and the AI calls: the limits of
 * its texts, the audiences a person can pick, the reader that turns a stored profile into what the screens
 * show, the keys a save derives for the AI, and which groups a save sends. Pure functions; the profile is
 * stored as JSON in personas.profile_json, and nothing here touches the network or the database.
 */
import { JOURNEY_GOAL_KEYS, JOURNEY_GOALS, type JourneyGoal } from "./journey-rules";

/**
 * The longest name, and the longest of every other text, that a person can give the speaker profile. The
 * profile dialog and setup's About step cap their fields at these, and the profile API refuses anything longer.
 */
export const MAX_PROFILE_NAME_LENGTH = 80;
export const MAX_PROFILE_TEXT_LENGTH = 500;

/** The longest stored profile, as JSON, that the profile API writes: far above what normalization writes. */
export const MAX_PROFILE_JSON_LENGTH = 32_000;

/** How few characters a text box has left before its limit when it starts showing its count: from 400 of 500. */
const COUNT_LEFT = 100;

/**
 * The count under a text box of the profile, "460/500", or null while the box does not show it. It shows once 100
 * characters or fewer are left, since only then does the limit it states matter, and so also under an older text
 * that is over the limit ("620/500").
 */
export function textCount(length: number, max: number): string | null {
  return max - length <= COUNT_LEFT ? `${length}/${max}` : null;
}

/** The audiences offered on Me and in setup's About step, in the order they are shown. */
export const AUDIENCE_KEYS = ["social_media", "customers", "colleagues", "investors", "students", "recruiters", "peers"] as const;
export type AudienceKey = (typeof AUDIENCE_KEYS)[number];

/** The words shown for each audience, which the AI also reads. */
export const AUDIENCES: Record<AudienceKey, string> = {
  social_media: "Social media viewers",
  customers: "Customers",
  colleagues: "Colleagues and managers",
  investors: "Investors and partners",
  students: "Students",
  recruiters: "Recruiters",
  peers: "Peers in my field",
};

/** Who the person speaks to: the audiences picked, their own words (Other), and what those people need from them. */
export type AudienceAnswer = { picks: AudienceKey[]; other: string; needs: string };

/** What the person is on camera for: the goals picked, and their own words (Other), which only Me asks for. */
export type GoalAnswer = { picks: JourneyGoal[]; other: string };

/**
 * The speaker profile as Me, setup's About step and Ready show it. The story, the belief and what to improve
 * are lists in the stored profile, shown as one text with an item per line.
 */
export type SpeakerProfile = {
  name: string;
  work: string;
  audience: AudienceAnswer;
  goal: GoalAnswer;
  story: string;
  belief: string;
  improve: string;
};

export const EMPTY_PROFILE: SpeakerProfile = {
  name: "",
  work: "",
  audience: { picks: [], other: "", needs: "" },
  goal: { picks: [], other: "" },
  story: "",
  belief: "",
  improve: "",
};

// ---------------------------------------------------------------- Reading a stored profile

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** A stored list as one text, an item per line: an item's own line breaks become spaces, and blank items go. */
function listText(value: unknown): string {
  if (!Array.isArray(value)) return "";
  return value.map((item) => text(item).replace(/\s*[\r\n]+\s*/g, " ")).filter(Boolean).join("\n");
}

/** The keys of `known` that `value` holds, once each and in the order of `known`; anything but an array holds none. */
function knownKeys<K extends string>(known: readonly K[], value: unknown): K[] {
  return Array.isArray(value) ? known.filter((key) => value.includes(key)) : [];
}

/**
 * The goal of a profile written before the goal picks: an item of its `goals` that reads as a goal's words
 * becomes that pick, as does every goal of the person's journeys, and the other items are Other, joined
 * with ", ".
 */
function olderGoal(goals: unknown, journeyGoals: readonly unknown[]): GoalAnswer {
  const byWords = new Map(JOURNEY_GOAL_KEYS.map((key) => [JOURNEY_GOALS[key].toLowerCase(), key]));
  const picked = new Set<unknown>(journeyGoals);
  const rest: string[] = [];
  for (const item of Array.isArray(goals) ? goals.map(text).filter(Boolean) : []) {
    const key = byWords.get(item.toLowerCase());
    if (key) picked.add(key);
    else rest.push(item);
  }
  return { picks: JOURNEY_GOAL_KEYS.filter((key) => picked.has(key)), other: rest.join(", ") };
}

/**
 * The speaker profile a stored one holds (the parsed personas.profile_json), with the goal keys of the
 * person's journeys (plans.goals), which a profile written before the goal picks reads as its picks. A
 * value of the wrong type reads as empty, so a profile in an unexpected shape still loads.
 *
 * Work is the person's own sentence (`current_work`), else the profession. The needs are `audience_needs`
 * when it is text; a profile written before the audience picks has none, and its one `audience` text is
 * what its audience needs. The goal picks and Other are `goal_picks` and `goal_other` once `goal_picks` is
 * a list; before that, `goals` is read as the picks it names and Other.
 */
export function readProfile(stored: unknown, journeyGoals: readonly unknown[] = []): SpeakerProfile {
  const profile = asRecord(stored) ?? {};
  return {
    name: text(profile.display_name),
    work: text(profile.current_work) || text(profile.profession),
    audience: {
      picks: knownKeys(AUDIENCE_KEYS, profile.audience_picks),
      other: text(profile.audience_other),
      needs: typeof profile.audience_needs === "string" ? profile.audience_needs.trim() : text(profile.audience),
    },
    goal: Array.isArray(profile.goal_picks)
      ? { picks: knownKeys(JOURNEY_GOAL_KEYS, profile.goal_picks), other: text(profile.goal_other) }
      : olderGoal(profile.goals, journeyGoals),
    story: listText(profile.stories),
    belief: listText(profile.opinions),
    improve: listText(profile.speaking_improvements),
  };
}

// ---------------------------------------------------------------- What the AI reads

/** The words of the audiences picked, in the order they are shown, then Other. */
export function audienceWords(audience: Pick<AudienceAnswer, "picks" | "other">): string[] {
  const other = audience.other.trim();
  return [...AUDIENCE_KEYS.filter((key) => audience.picks.includes(key)).map((key) => AUDIENCES[key]), ...(other ? [other] : [])];
}

/**
 * The profile's `audience`, which the AI reads: the words of the audiences picked and Other, joined with ", "
 * and ended with a full stop, then the needs as written: "Social media viewers, Customers. Developers who want
 * to grow online, and parents of young readers." With no pick and no Other it is the needs alone.
 */
export function derivedAudience(audience: AudienceAnswer): string {
  const who = audienceWords(audience).join(", ");
  const needs = audience.needs.trim();
  if (!who) return needs;
  // Other may end a sentence of its own already.
  const sentence = /[.!?…]$/.test(who) ? who : `${who}.`;
  return needs ? `${sentence} ${needs}` : sentence;
}

/** The profile's `goals`, which the AI reads: the words of the goals picked, in the order they are shown, then Other. */
export function derivedGoals(goal: GoalAnswer): string[] {
  const other = goal.other.trim();
  return [...JOURNEY_GOAL_KEYS.filter((key) => goal.picks.includes(key)).map((key) => JOURNEY_GOALS[key]), ...(other ? [other] : [])];
}

/** The keys that hold the picks and their texts. The AI reads them through `audience` and `goals`, in English. */
const PICK_KEYS: readonly string[] = ["audience_picks", "audience_other", "audience_needs", "goal_picks", "goal_other"];

/**
 * The stored profile as the AI receives it: without the picks and their texts, whose words the derived
 * `audience` and `goals` already carry. Anything that is not a profile object is passed on as it is.
 */
export function profileForAi(stored: unknown): unknown {
  const profile = asRecord(stored);
  return profile ? Object.fromEntries(Object.entries(profile).filter(([key]) => !PICK_KEYS.includes(key))) : stored;
}

/**
 * Work, Audience and Goal as Ready prints them under "What the AI knows about you": the work; the words of
 * the audiences picked and Other, or the needs when there is neither; the words of the goals picked and Other.
 */
export function profileSummary(profile: SpeakerProfile): { work: string; audience: string; goal: string } {
  return {
    work: profile.work,
    audience: audienceWords(profile.audience).join(", ") || profile.audience.needs,
    goal: derivedGoals(profile.goal).join(", "),
  };
}

// ---------------------------------------------------------------- Saving

/** The items of a list written as one text: a line each, trimmed, without the blank lines. */
export function profileLines(value: string): string[] {
  return value.split(/\r\n?|\n/).map((line) => line.trim()).filter(Boolean);
}

/**
 * The body of PATCH /api/persona: one or more groups of the speaker profile, each replacing what it names
 * while the rest is kept. `profession` is the Work. The story, the belief and what to improve are lists,
 * written as one text with an item per line.
 */
export type ProfileUpdate = {
  display_name?: string;
  profession?: string;
  audience?: AudienceAnswer;
  goal?: GoalAnswer;
  story?: string;
  belief?: string;
  improve?: string;
};

/** The parts of the profile a save checks, named by their place in the body: a group, or a text inside one. */
export const PROFILE_PARTS = [
  "display_name", "profession", "audience", "audience.other", "audience.needs", "goal", "goal.other", "story", "belief", "improve",
] as const;
export type ProfilePart = (typeof PROFILE_PARTS)[number];

/** Why a save refuses a part: a required text emptied, a group without a pick or Other, or a text over its limit. */
export const PROFILE_REFUSALS = ["empty", "no_pick", "too_long"] as const;
export type ProfileRefusal = (typeof PROFILE_REFUSALS)[number];

export type ProfileProblem = { field: ProfilePart; reason: ProfileRefusal };

/** The profile as a save stores it: texts trimmed, lists a line per item without blank lines, picks once each in the order shown. */
export function trimProfile(profile: SpeakerProfile): SpeakerProfile {
  const lines = (value: string) => profileLines(value).join("\n");
  return {
    name: profile.name.trim(),
    work: profile.work.trim(),
    audience: {
      picks: knownKeys(AUDIENCE_KEYS, profile.audience.picks),
      other: profile.audience.other.trim(),
      needs: profile.audience.needs.trim(),
    },
    goal: { picks: knownKeys(JOURNEY_GOAL_KEYS, profile.goal.picks), other: profile.goal.other.trim() },
    story: lines(profile.story),
    belief: lines(profile.belief),
    improve: lines(profile.improve),
  };
}

/**
 * The body of PATCH /api/persona for the groups that differ between the profile as saved and as edited,
 * compared as a save would store them, or null when none does. A group is sent whole, and a group nobody
 * changed is not sent, so an older text that is longer than a save allows stays as it is until it is edited.
 * Me's dialog saves by this rule, and so does setup's About step once a profile is stored.
 */
export function profileChanges(saved: SpeakerProfile, edited: SpeakerProfile): ProfileUpdate | null {
  const before = trimProfile(saved);
  const next = trimProfile(edited);
  const differs = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b);
  const changes: ProfileUpdate = {};
  if (next.name !== before.name) changes.display_name = next.name;
  if (next.work !== before.work) changes.profession = next.work;
  if (differs(next.audience, before.audience)) changes.audience = next.audience;
  if (differs(next.goal, before.goal)) changes.goal = next.goal;
  if (next.story !== before.story) changes.story = next.story;
  if (next.belief !== before.belief) changes.belief = next.belief;
  if (next.improve !== before.improve) changes.improve = next.improve;
  return Object.keys(changes).length > 0 ? changes : null;
}

/**
 * What a save of this body refuses, in the order the profile dialog shows the parts: a name or work left
 * empty, an audience or goal group with no pick and no Other, and a text over its limit (the name's 80, any
 * other's 500). The profile API answers with the first; the dialog and setup check before they send.
 */
export function profileProblems(update: ProfileUpdate): ProfileProblem[] {
  const problems: ProfileProblem[] = [];
  const check = (field: ProfilePart, value: string | undefined, max: number, required: boolean) => {
    if (value === undefined) return;
    const trimmed = value.trim();
    if (required && !trimmed) problems.push({ field, reason: "empty" });
    else if (trimmed.length > max) problems.push({ field, reason: "too_long" });
  };
  const picked = (field: "audience" | "goal", group: { picks: readonly string[]; other: string } | undefined) => {
    if (group && group.picks.length === 0 && !group.other.trim()) problems.push({ field, reason: "no_pick" });
  };
  check("display_name", update.display_name, MAX_PROFILE_NAME_LENGTH, true);
  check("profession", update.profession, MAX_PROFILE_TEXT_LENGTH, true);
  picked("audience", update.audience);
  check("audience.other", update.audience?.other, MAX_PROFILE_TEXT_LENGTH, false);
  check("audience.needs", update.audience?.needs, MAX_PROFILE_TEXT_LENGTH, false);
  picked("goal", update.goal);
  check("goal.other", update.goal?.other, MAX_PROFILE_TEXT_LENGTH, false);
  check("story", update.story, MAX_PROFILE_TEXT_LENGTH, false);
  check("belief", update.belief, MAX_PROFILE_TEXT_LENGTH, false);
  check("improve", update.improve, MAX_PROFILE_TEXT_LENGTH, false);
  return problems;
}
