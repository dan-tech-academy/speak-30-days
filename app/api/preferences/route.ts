import { getUserFromRequest, appEnv, json, todayForUser } from "@/lib/server";

export async function POST(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body || typeof body !== "object" || Array.isArray(body)) return json({ error: "invalid_preferences" }, 400);

  const updates: Array<{ column: string; value: number | string }> = [];
  if ("reminder_enabled" in body) {
    if (typeof body.reminder_enabled !== "boolean") return json({ error: "invalid_reminder_enabled" }, 400);
    updates.push({ column: "reminder_enabled", value: Number(body.reminder_enabled) });
  }
  if ("reminder_hour" in body) {
    if (typeof body.reminder_hour !== "number" || !Number.isInteger(body.reminder_hour)
      || body.reminder_hour < 0 || body.reminder_hour > 23) {
      return json({ error: "invalid_reminder_hour" }, 400);
    }
    updates.push({ column: "reminder_hour", value: body.reminder_hour });
  }
  if (updates.length === 0) return json({ error: "invalid_preferences" }, 400);
  // A reminder that stopped after a week without a recorded day starts again (lib/reminders.ts).
  if (body.reminder_enabled === true || "reminder_hour" in body) updates.push({ column: "reminder_set_date", value: todayForUser(user) });

  const assignments = updates.map(({ column }) => `${column} = ?`).join(", ");
  await appEnv().DB.prepare(`UPDATE users SET ${assignments} WHERE id = ?`)
    .bind(...updates.map(({ value }) => value), user.id).run();
  return json({ ok: true });
}
