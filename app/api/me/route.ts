import { getUserFromRequest, json } from "@/lib/server";

export async function GET(request: Request) {
  const user = await getUserFromRequest(request);
  return user ? json({ user }) : json({ error: "unauthorized" }, 401);
}
