import { appEnv, json, sha256 } from "@/lib/server";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { email?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "invalid_email" }, 400);

  const bindings = appEnv();
  const now = Date.now();
  const previous = await bindings.DB.prepare("SELECT created_at FROM otp_codes WHERE email = ?")
    .bind(email).first<{ created_at: number }>();
  if (previous && now - previous.created_at < 30_000) return json({ error: "rate_limited" }, 429);

  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");
  await bindings.DB.prepare(
    `INSERT INTO otp_codes(email, code_hash, expires_at, attempts, created_at)
     VALUES(?, ?, ?, 0, ?)
     ON CONFLICT(email) DO UPDATE SET code_hash = excluded.code_hash,
       expires_at = excluded.expires_at, attempts = 0, created_at = excluded.created_at`,
  ).bind(email, await sha256(code), now + 10 * 60_000, now).run();

  if (bindings.APP_ENV === "development") {
    console.log("[dev-otp]", email, code);
  } else {
    if (!bindings.EMAIL) return json({ error: "email_unavailable" }, 503);
    try {
      const sender = bindings.EMAIL_FROM || "hello@example.com";
      const namedSender = /^(.+?)\s*<([^>]+)>$/.exec(sender);
      await bindings.EMAIL.send({
        from: namedSender ? { name: namedSender[1].trim(), email: namedSender[2].trim() } : sender,
        to: email,
        subject: "Your Speak 30 Days sign-in code",
        text: `Your sign-in code is ${code}. It expires in 10 minutes.`,
        html: `<p>Your Speak 30 Days sign-in code is <strong>${code}</strong>.</p><p>It expires in 10 minutes.</p>`,
      });
    } catch {
      return json({ error: "email_unavailable" }, 503);
    }
  }
  return json({ ok: true });
}
