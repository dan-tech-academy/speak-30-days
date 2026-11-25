import { appEnv, getUserFromRequest, json } from "@/lib/server";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  const { id } = await context.params;
  const order = await appEnv().DB.prepare(
    "SELECT id, plan, amount_vnd, status, created_at, paid_at FROM billing_orders WHERE id = ? AND user_id = ?",
  ).bind(id, user.id).first<{
    id: string;
    plan: "monthly" | "yearly";
    amount_vnd: number;
    status: "pending" | "paid";
    created_at: number;
    paid_at: number | null;
  }>();
  return order ? json(order) : json({ error: "order_not_found" }, 404);
}
