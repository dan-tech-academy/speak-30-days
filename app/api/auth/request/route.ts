import { mailAddress } from "@/lib/mail-address";
import { mailErrorCode } from "@/lib/mail-error";
import { appEnv, json, sha256 } from "@/lib/server";
import { buildSignInEmail } from "@/lib/sign-in-email";
import { networkOf, releaseSignInMail, reserveSignInMail } from "@/lib/sign-in-limits";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { email?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "invalid_email" }, 400);

  const bindings = appEnv();
  const now = Date.now();
  const wait = await reserveSignInMail(bindings.DB, email, networkOf(request.headers.get("cf-connecting-ip")), now);
  if (wait) {
    // The sign-in screen opens the boxes of the last code while that one can still be entered, under the same terms as
    // in the verify route; otherwise it says how many seconds to wait.
    const last = await bindings.DB.prepare("SELECT 1 AS found FROM otp_codes WHERE email = ? AND attempts < 5 AND expires_at > ?")
      .bind(email, now).first<{ found: number }>();
    return json({ error: "rate_limited", retry_after: wait, code_valid: Boolean(last) }, 429);
  }

  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");
  if (bindings.APP_ENV === "development") {
    console.log("[dev-otp]", email, code);
  } else {
    if (!bindings.EMAIL) return json({ error: "email_unavailable" }, 503);
    try {
      const mail = buildSignInEmail(code);
      await bindings.EMAIL.send({
        from: mailAddress(bindings.EMAIL_FROM || "hello@example.com"),
        ...(bindings.EMAIL_REPLY_TO ? { replyTo: mailAddress(bindings.EMAIL_REPLY_TO) } : {}),
        to: email,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
      });
    } catch (error) {
      // Cloudflare's code is enough to tell why, and keeps the address out of the log. It names a mail that was
      // never sent, except when the mailbox's own server turned the mail down.
      const reason = mailErrorCode(error);
      console.error("Sign-in mail failed", reason ?? error);
      if (reason && reason !== "E_DELIVERY_FAILED") await releaseSignInMail(bindings.DB, email, now);
      return json({ error: "email_unavailable" }, 503);
    }
  }

  // The code is stored only after its mail has left. Every stored code takes five guesses, and a mail that could not
  // be sent does not count for the address, so storing its code as well would allow guesses without end.
  await bindings.DB.prepare(
    `INSERT INTO otp_codes(email, code_hash, expires_at, attempts, created_at)
     VALUES(?, ?, ?, 0, ?)
     ON CONFLICT(email) DO UPDATE SET code_hash = excluded.code_hash,
       expires_at = excluded.expires_at, attempts = 0, created_at = excluded.created_at`,
  ).bind(email, await sha256(code), now + 10 * 60_000, now).run();
  return json({ ok: true });
}
