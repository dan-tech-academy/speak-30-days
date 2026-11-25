import { getUserFromRequest, json } from "@/lib/server";
import { isPro, proSource, proUntil } from "@/lib/entitlements";

export async function GET(request: Request) {
  const user = await getUserFromRequest(request);
  return user ? json({
    user: {
      ...user,
      is_pro: isPro(user),
      pro_until: proUntil(user),
      pro_source: proSource(user),
    },
  }) : json({ error: "unauthorized" }, 401);
}
