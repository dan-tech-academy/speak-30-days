import { appEnv, json } from "@/lib/server";

/** The one-click unsubscribe of the reminder's `List-Unsubscribe` header: the mail app posts to it (RFC 8058). */
export async function POST(request: Request) {
  const token = new URL(request.url).searchParams.get("token");
  if (token) {
    await appEnv().DB.prepare("UPDATE users SET reminder_enabled = 0 WHERE reminder_token = ?")
      .bind(token).run();
  }
  return json({ ok: true });
}

/**
 * A mail app without one-click opens the same address as a link. Mail scanners open links too, so this turns
 * nothing off: it leads to the page that asks first.
 */
export function GET(request: Request) {
  return new Response(null, { status: 302, headers: { location: `/unsubscribe${new URL(request.url).search}` } });
}
