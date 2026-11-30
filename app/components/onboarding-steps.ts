/**
 * Server side of journey setup (server only: the pages under app/onboarding and app/journeys/new
 * import it, never a client component). Each step checks who may see it and loads what it shows.
 */
import { redirect } from "next/navigation";
import { FREE_AI_RECORDINGS } from "@/lib/billing/plans";
import { loadJourney, loadMe, loadToday, type JourneyView } from "@/lib/journeys";
import {
  firstMissingAnswer, parseProfileText, stepPath, type AboutAnswers, type FlowStep, type JourneyFlow,
} from "@/lib/onboarding-flow";
import { appEnv, currentJourney, freeAiUsage, requireCurrentUser, type AppUser } from "@/lib/server";

/** The stored speaker profile, as the setup steps need it. */
export type StoredProfile = {
  /** The text the profile was made from; unchanged answers are not sent to the AI again. */
  text: string;
  /** The name in the profile, for the line read during the device check. */
  name: string | null;
  /** The About answers to show again: read back from the text, or else taken from the profile. */
  answers: AboutAnswers;
};

function plainText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

async function loadProfile(userId: string): Promise<StoredProfile | null> {
  const row = await appEnv().DB.prepare("SELECT raw_text, profile_json FROM personas WHERE user_id = ?")
    .bind(userId).first<{ raw_text: string; profile_json: string }>();
  if (!row) return null;
  let persona: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(row.profile_json);
    if (parsed && typeof parsed === "object") persona = parsed as Record<string, unknown>;
  } catch {
    // A profile that does not parse still has its text; the answers then come from that text alone.
  }
  const firstItem = (value: unknown) => (Array.isArray(value) ? plainText(value[0]) : "");
  const fromText = parseProfileText(row.raw_text);
  const answers = firstMissingAnswer(fromText) === null ? fromText : {
    name: plainText(persona.display_name),
    work: plainText(persona.current_work) || plainText(persona.profession),
    audience: plainText(persona.audience),
    story: firstItem(persona.stories),
    opinion: firstItem(persona.opinions),
  };
  return { text: row.raw_text, name: plainText(persona.display_name) || null, answers };
}

/**
 * Opens Goal, About, Setup or the device check, or sends the person where they belong instead:
 * the first journey's setup is over once a journey runs (Today); a later journey needs the speaker
 * profile, which the first journey's setup asks for, and on Free a free slot (the upgrade screen).
 */
export async function openSetupStep(flow: JourneyFlow, step: Exclude<FlowStep, "ready">): Promise<{ user: AppUser; profile: StoredProfile | null }> {
  const user = await requireCurrentUser(stepPath(flow, step));
  const profile = await loadProfile(user.id);
  if (flow === "first") {
    if (await currentJourney(user.id)) redirect("/today");
  } else {
    if (!profile) redirect(stepPath("first", "goal"));
    if (!(await loadToday(user)).can_start_journey) redirect("/pro");
  }
  return { user, profile };
}

export type ReadyView = {
  journey: JourneyView["journey"];
  weeks: Array<{ week_number: number; title: string; days: Array<{ day_number: number; title: string; open: boolean }> }>;
  profile: { work: string; audience: string; goal: string } | null;
  /** "Your first take gets AI feedback, free." holds for Pro and for Free until its free analysis is used. */
  first_take_free: boolean;
};

/**
 * Ready shows the journey just written: the newest running journey, while nothing is recorded on it.
 * Without one it returns to the start of setup; once a day is recorded the journey lives on Today.
 */
export async function openReadyStep(flow: JourneyFlow): Promise<ReadyView> {
  const user = await requireCurrentUser(stepPath(flow, "ready"));
  const newest = await currentJourney(user.id);
  if (!newest) redirect(stepPath(flow, "goal"));
  const [view, me] = await Promise.all([loadJourney(user, newest.id), loadMe(user)]);
  if (!view || view.recorded_days > 0) redirect("/today");
  const firstTakeFree = view.is_pro || (await freeAiUsage(user.id)) < FREE_AI_RECORDINGS;
  return {
    journey: view.journey,
    weeks: view.weeks.map((week) => ({
      week_number: week.week_number,
      title: week.title,
      days: week.days.map((day) => ({ day_number: day.day_number, title: day.title, open: day.state === "today" })),
    })),
    profile: me.profile,
    first_take_free: firstTakeFree,
  };
}
