import { getUserFromRequest, json } from "@/lib/server";
import { loadProgress } from "@/lib/practice-data";

export async function GET(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  return json(await loadProgress(user));
}
