import { appEnv, json } from "@/lib/server";

export async function POST(request: Request) {
  const token = new URL(request.url).searchParams.get("token");
  if (token) {
    await appEnv().DB.prepare("UPDATE users SET reminder_enabled = 0 WHERE reminder_token = ?")
      .bind(token).run();
  }
  return json({ ok: true });
}
