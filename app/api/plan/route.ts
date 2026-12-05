import { createJourney } from "@/lib/journey-create";
import { listApiRecordings, listPlanDays } from "@/lib/practice-data";
import { appEnv, currentJourney, getUserFromRequest, json } from "@/lib/server";
import { isPro, proSource, proUntil } from "@/lib/entitlements";

/** The one-journey screens' view: the most recent running journey, its days and takes. */
export async function GET(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const mediaAvailable = Boolean(appEnv().MEDIA_WORKFLOW);
  // The whole journey row: API clients read fields such as `status` and `created_at`.
  const plan = await currentJourney(user.id);
  const userWithReminders = {
    ...user,
    reminder_enabled: Boolean(user.reminder_enabled),
    is_pro: isPro(user),
    pro_until: proUntil(user),
    pro_source: proSource(user),
  };
  if (!plan) return json({ plan: null, days: [], recordings: [], user: userWithReminders, media_available: mediaAvailable });
  const [days, recordings] = await Promise.all([listPlanDays(plan.id, user.id), listApiRecordings(user, plan.id)]);
  return json({
    plan,
    days,
    // Grouped by day, newest take first, as this endpoint has always listed them.
    recordings: recordings.sort((a, b) => a.day_number - b.day_number || b.created_at - a.created_at),
    media_available: mediaAvailable,
    user: userWithReminders,
  });
}

/**
 * The one-journey onboarding's "create my plan": a 30-day journey with 90-second takes in the chosen
 * language (English by default), without a speaking style. New screens use POST /api/journeys, which also
 * takes goals, focus and the speaking style.
 */
export async function POST(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const body = await request.json().catch(() => null) as { language?: unknown; timezone?: unknown } | null;
  const language = typeof body?.language === "string" && body.language.trim() ? body.language.trim() : "en";
  if (language.length < 2 || language.length > 35) return json({ error: "invalid_language" }, 400);
  const result = await createJourney(user, {
    goals: [],
    days: 30,
    take_seconds: 90,
    language,
    focus: "",
    speaking_style: [],
    speaking_style_other: "",
    timezone: typeof body?.timezone === "string" ? body.timezone : undefined,
  });
  if (!result.ok) return json({ error: result.error }, result.status);
  const { journey } = result;
  const days = await listPlanDays(journey.id, user.id);
  return json({
    plan_id: journey.id,
    name: journey.name,
    start_date: journey.start_date,
    language: journey.language,
    weeks: journey.weeks,
    days: days.map((day) => ({ day_number: day.day_number, title: day.title, week_number: day.week_number, week_title: day.week_title })),
  }, 201);
}
