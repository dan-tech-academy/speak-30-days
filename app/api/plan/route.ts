import { generatePlan } from "@/lib/claude";
import { requestPlanSchema } from "@/lib/schemas";
import { getActivePlan, listPlanDays, listRecordings } from "@/lib/practice-data";
import { anthropicKey, appEnv, getUserFromRequest, json, reserveAiCall } from "@/lib/server";
import { dateInTimezone, weekTheme } from "@/lib/progress";
import { isPro, proSource, proUntil } from "@/lib/entitlements";

export async function GET(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const mediaAvailable = Boolean(appEnv().MEDIA_WORKFLOW);
  const plan = await getActivePlan(user.id);
  const userWithReminders = {
    ...user,
    reminder_enabled: Boolean(user.reminder_enabled),
    is_pro: isPro(user),
    pro_until: proUntil(user),
    pro_source: proSource(user),
  };
  if (!plan) return json({ plan: null, days: [], recordings: [], user: userWithReminders, media_available: mediaAvailable });
  const [days, recordings] = await Promise.all([listPlanDays(plan.id, user.id), listRecordings(user)]);
  return json({
    plan,
    days,
    recordings: recordings.filter((recording) => recording.plan_id === plan.id),
    media_available: mediaAvailable,
    user: userWithReminders,
  });
}

export async function POST(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const body = await request.json().catch(() => null) as { language?: unknown; timezone?: unknown } | null;
  const bindings = appEnv();
  const personaRow = await bindings.DB.prepare("SELECT profile_json FROM personas WHERE user_id = ?")
    .bind(user.id).first<{ profile_json: string }>();
  if (!personaRow) return json({ error: "persona_required" }, 400);
  const language = (typeof body?.language === "string" ? body.language.trim() : "")
    || JSON.parse(personaRow.profile_json).detected_language || "vi";
  if (language.length < 2 || language.length > 35) return json({ error: "invalid_language" }, 400);
  const timezone = typeof body?.timezone === "string" && body.timezone.trim() ? body.timezone.trim() : user.timezone;
  try {
    new Intl.DateTimeFormat("en", { timeZone: timezone });
  } catch {
    return json({ error: "invalid_timezone" }, 400);
  }
  if (!anthropicKey()) return json({ error: "ai_unavailable" }, 503);
  if (!(await reserveAiCall(user))) return json({ error: "ai_rate_limited" }, 429);
  let outline;
  try {
    outline = await generatePlan(JSON.parse(personaRow.profile_json), language);
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("Plan generation failed", error);
    return json({ error: "ai_request_failed" }, 502);
  }
  const validation = requestPlanSchema.safeParse({ language, timezone, days: outline.days });
  if (!validation.success) return json({ error: "invalid_plan" }, 502);

  const now = Date.now();
  const startDate = dateInTimezone(new Date(), validation.data.timezone);
  const planId = crypto.randomUUID();
  await bindings.DB.batch([
    bindings.DB.prepare("UPDATE plans SET status = 'archived' WHERE user_id = ? AND status = 'active'").bind(user.id),
    bindings.DB.prepare("UPDATE users SET timezone = ? WHERE id = ?").bind(validation.data.timezone, user.id),
    bindings.DB.prepare("INSERT INTO plans(id, user_id, language, start_date, status, created_at) VALUES(?, ?, ?, ?, 'active', ?)")
      .bind(planId, user.id, validation.data.language, startDate, now),
    ...outline.days.map((day) => bindings.DB.prepare(
      "INSERT INTO plan_days(plan_id, day_number, week_theme, title, goal) VALUES(?, ?, ?, ?, ?)",
    ).bind(planId, day.day_number, weekTheme(day.day_number), day.title, day.goal)),
  ]);
  return json({
    plan_id: planId,
    start_date: startDate,
    language: validation.data.language,
    days: outline.days.map((day) => ({ day_number: day.day_number, title: day.title, week_theme: weekTheme(day.day_number) })),
  }, 201);
}
