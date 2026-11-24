import { appEnv, json, sha256 } from "@/lib/server";

export async function POST(request: Request) {
  const token = request.headers.get("cookie")?.split(";").map((part) => part.trim())
    .find((part) => part.startsWith("s30_session="))?.slice("s30_session=".length);
  if (token) await appEnv().DB.prepare("DELETE FROM sessions WHERE token_hash = ?")
    .bind(await sha256(decodeURIComponent(token))).run();
  const secure = appEnv().APP_ENV === "development" ? "" : "; Secure";
  return new Response(JSON.stringify({ ok: true }), {
    headers: {
      "content-type": "application/json",
      "set-cookie": `s30_session=; HttpOnly${secure}; SameSite=Lax; Path=/; Max-Age=0`,
    },
  });
}
