import { sepayConfig } from "@/lib/billing/config";
import { isBillingPlan, PLANS } from "@/lib/billing/plans";
import { requestCountry, vietQrAvailable } from "@/lib/country";
import { generateVietQRUrl } from "@/lib/orders/vietqr";
import { appEnv, getUserFromRequest, json } from "@/lib/server";

const ORDER_REUSE_MS = 24 * 60 * 60 * 1000;
const REFERENCE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function createReference(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return `S30${Array.from(bytes, (byte) => REFERENCE_ALPHABET[byte % REFERENCE_ALPHABET.length]).join("")}`;
}

type OrderRow = {
  id: string;
  reference: string;
  amount_vnd: number;
};

function orderResponse(order: OrderRow, config: NonNullable<ReturnType<typeof sepayConfig>>) {
  return {
    ...order,
    qr_url: generateVietQRUrl(order.amount_vnd, order.reference, {
      bankId: config.bankId,
      accountNumber: config.accountNumber,
      accountName: config.accountName,
    }),
  };
}

/**
 * Creates (or reuses) a VietQR order for Pro. Only visitors in Vietnam may pay by VietQR; everyone else
 * gets 403 vietqr_unavailable and pays by card.
 */
export async function POST(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);
  if (!vietQrAvailable(requestCountry(request.headers, appEnv()))) return json({ error: "vietqr_unavailable" }, 403);

  const body = await request.json().catch(() => null) as { plan?: unknown } | null;
  const plan = body?.plan;
  if (!isBillingPlan(plan)) return json({ error: "invalid_plan" }, 400);
  const now = Date.now();
  if (user.polar_subscription_id && (user.polar_pro_until ?? 0) > now) {
    return json({ error: "polar_subscription_active" }, 409);
  }
  const config = sepayConfig(appEnv());
  if (!config) return json({ error: "sepay_unavailable" }, 503);
  const db = appEnv().DB;
  try {
    // Reuse a recent pending order only while its amount still matches the current price.
    const existing = await db.prepare(
      `SELECT id, reference, amount_vnd FROM billing_orders
       WHERE user_id = ? AND plan = ? AND status = 'pending' AND created_at > ? AND amount_vnd = ?
       ORDER BY created_at DESC LIMIT 1`,
    ).bind(user.id, plan, now - ORDER_REUSE_MS, PLANS[plan].vnd).first<OrderRow>();
    if (existing) return json(orderResponse(existing, config));

    const id = crypto.randomUUID();
    const reference = createReference();
    const amountVnd = PLANS[plan].vnd;
    await db.prepare(
      `INSERT INTO billing_orders(id, user_id, plan, amount_vnd, reference, status, created_at)
       VALUES(?, ?, ?, ?, ?, 'pending', ?)`,
    ).bind(id, user.id, plan, amountVnd, reference, now).run();
    return json(orderResponse({ id, reference, amount_vnd: amountVnd }, config), 201);
  } catch (error) {
    console.error("SePay order creation failed", error);
    return json({ error: "sepay_order_failed" }, 500);
  }
}
