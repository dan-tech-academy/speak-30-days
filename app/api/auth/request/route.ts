import { appEnv, json, sha256 } from "@/lib/server";
import { buildSignInEmail } from "@/lib/sign-in-email";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { email?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "invalid_email" }, 400);

  const bindings = appEnv();
  const now = Date.now();
  const previous = await bindings.DB.prepare("SELECT created_at FROM otp_codes WHERE email = ?")
    .bind(email).first<{ created_at: number }>();
  if (previous && now - previous.created_at < 30_000) {
    // The seconds until a new code may be asked for, for the sign-in screen's "Try again in N seconds".
    return json({ error: "rate_limited", retry_after: Math.ceil((30_000 - (now - previous.created_at)) / 1000) }, 429);
  }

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
      const mail = buildSignInEmail(code);
      await bindings.EMAIL.send({
        from: namedSender ? { name: namedSender[1].trim(), email: namedSender[2].trim() } : sender,
        to: email,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
      });
    } catch {
      return json({ error: "email_unavailable" }, 503);
    }
  }
  return json({ ok: true });
}
