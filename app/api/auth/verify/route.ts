import { LOCALE_COOKIE, isLocale, resolveLocale } from "@/lib/locale";
import { appEnv, json, sha256 } from "@/lib/server";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { email?: unknown; code?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const code = typeof body?.code === "string" ? body.code.trim() : "";
  if (!email || !/^\d{6}$/.test(code || "")) return json({ error: "invalid_code" }, 400);

  const bindings = appEnv();
  const row = await bindings.DB.prepare(
    `UPDATE otp_codes SET attempts = attempts + 1
     WHERE email = ? AND attempts < 5 AND expires_at > ?
     RETURNING code_hash`,
  ).bind(email, Date.now()).first<{ code_hash: string }>();
  if (!row) return json({ error: "code_expired" }, 400);
  const actual = await sha256(code!);
  const a = new TextEncoder().encode(row.code_hash);
  const b = new TextEncoder().encode(actual);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  if (diff !== 0) return json({ error: "invalid_code" }, 400);

  const now = Date.now();
  const userId = crypto.randomUUID();
  // New accounts start in the language the visitor was already using; an explicit choice made before
  // signing in (the locale cookie) also updates existing accounts so coaching matches the interface.
  const cookieLocale = request.headers.get("cookie")?.split(";").map((part) => part.trim())
    .find((part) => part.startsWith(`${LOCALE_COOKIE}=`))?.slice(LOCALE_COOKIE.length + 1);
  const locale = resolveLocale({ cookie: cookieLocale, acceptLanguage: request.headers.get("accept-language") });
  await bindings.DB.prepare(
    `INSERT INTO users(id, email, created_at, ui_locale) VALUES(?, ?, ?, ?)
     ON CONFLICT(email) DO NOTHING`,
  ).bind(userId, email, now, locale).run();
  if (isLocale(cookieLocale)) {
    await bindings.DB.prepare("UPDATE users SET ui_locale = ? WHERE email = ?").bind(cookieLocale, email).run();
  }
  const user = await bindings.DB.prepare("SELECT id FROM users WHERE email = ?").bind(email).first<{ id: string }>();
  const token = [...crypto.getRandomValues(new Uint8Array(32))]
    .map((byte) => byte.toString(16).padStart(2, "0")).join("");
  await bindings.DB.prepare("INSERT INTO sessions(token_hash, user_id, expires_at) VALUES(?, ?, ?)")
    .bind(await sha256(token), user!.id, now + 30 * 24 * 60 * 60_000).run();
  await bindings.DB.prepare("DELETE FROM otp_codes WHERE email = ?").bind(email).run();
  const activePlan = await bindings.DB.prepare("SELECT 1 AS found FROM plans WHERE user_id = ? AND status = 'active'")
    .bind(user!.id).first<{ found: number }>();
  const secure = bindings.APP_ENV === "development" ? "" : "; Secure";
  return new Response(JSON.stringify({ ok: true, has_plan: Boolean(activePlan) }), {
    headers: {
      "content-type": "application/json",
      "set-cookie": `s30_session=${token}; HttpOnly${secure}; SameSite=Lax; Path=/; Max-Age=2592000`,
    },
  });
}
