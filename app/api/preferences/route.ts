import { getUserFromRequest, appEnv, json } from "@/lib/server";

export async function POST(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const body = await request.json().catch(() => null) as { ui_locale?: string } | null;
  if (body?.ui_locale !== "vi" && body?.ui_locale !== "en") return json({ error: "invalid_locale" }, 400);
  await appEnv().DB.prepare("UPDATE users SET ui_locale = ? WHERE id = ?").bind(body.ui_locale, user.id).run();
  return json({ ok: true });
}
