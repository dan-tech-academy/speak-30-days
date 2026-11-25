import { sepayConfig } from "@/lib/billing/config";
import { planMonths } from "@/lib/entitlements";
import { PRO_QUOTA_BYTES } from "@/lib/billing/plans";
import { sepayProUntil } from "@/lib/billing/periods";
import { appEnv, json } from "@/lib/server";
import { extractSepayReference } from "@/lib/sepay/transfer-content";
import { verifySepayWebhook } from "@/lib/sepay/client";
import { sepayBatchAlreadyCredited } from "@/lib/sepay/webhook-race";

type SepayPayload = {
  id?: unknown;
  content?: unknown;
  transferType?: unknown;
  transferAmount?: unknown;
};

type OrderRow = {
  id: string;
  user_id: string;
  plan: "monthly" | "yearly";
  amount_vnd: number;
  sepay_pro_until: number | null;
  polar_pro_until: number | null;
};

function success() {
  return json({ success: true });
}

export async function POST(request: Request) {
  const config = sepayConfig(appEnv());
  if (!config) return json({ success: false, error: "sepay_unavailable" }, 503);
  if (!verifySepayWebhook(request.headers.get("authorization"), config.webhookSecret)) {
    return json({ success: false }, 401);
  }

  const payload = await request.json().catch(() => null) as SepayPayload | null;
  if (!payload || typeof payload !== "object") return json({ success: false }, 400);
  if (payload.transferType !== "in") return success();
  const transactionId = payload.id;
  const amount = payload.transferAmount;
  const reference = typeof payload.content === "string" ? extractSepayReference(payload.content) : null;
  if (typeof transactionId !== "number" || !Number.isSafeInteger(transactionId) || transactionId <= 0
    || typeof amount !== "number" || !Number.isSafeInteger(amount) || amount <= 0) {
    console.warn("Ignoring SePay transfer with invalid id or amount");
    return success();
  }
  if (!reference) {
    console.warn("Ignoring SePay transfer without a Speak 30 Days reference", { transactionId });
    return success();
  }

  const db = appEnv().DB;
  const eventId = String(transactionId);
  const now = Date.now();
  try {
    const seen = await db.prepare(
      "SELECT event_id FROM billing_events WHERE provider = 'sepay' AND event_id = ?",
    ).bind(eventId).first<{ event_id: string }>();
    if (seen) return success();
    const duplicate = await db.prepare(
      "SELECT id FROM billing_orders WHERE sepay_transaction_id = ?",
    ).bind(transactionId).first<{ id: string }>();
    if (duplicate) return success();

    const order = await db.prepare(
      `SELECT o.id, o.user_id, o.plan, o.amount_vnd, u.sepay_pro_until, u.polar_pro_until
       FROM billing_orders o JOIN users u ON u.id = o.user_id
       WHERE o.reference = ? AND o.status = 'pending'`,
    ).bind(reference).first<OrderRow>();
    if (!order) {
      console.warn("Ignoring unmatched SePay transfer", { transactionId, reference });
      return success();
    }
    if (amount < order.amount_vnd) {
      console.warn("Ignoring underpaid SePay transfer", { transactionId, reference, amount });
      return success();
    }

    const nextUntil = sepayProUntil(now, order.sepay_pro_until, order.polar_pro_until, planMonths(order.plan));
    const results = await db.batch([
      db.prepare(
        `UPDATE billing_orders SET status = 'paid', paid_at = ?, sepay_transaction_id = ?
         WHERE id = ? AND user_id = ? AND status = 'pending'
           AND NOT EXISTS (SELECT 1 FROM billing_events WHERE provider = 'sepay' AND event_id = ?)
           AND NOT EXISTS (SELECT 1 FROM billing_orders WHERE sepay_transaction_id = ?)
           AND EXISTS (
             SELECT 1 FROM users WHERE id = ? AND COALESCE(sepay_pro_until, 0) = ?
               AND COALESCE(polar_pro_until, 0) = ?
           )`,
      ).bind(
        now, transactionId, order.id, order.user_id, eventId, transactionId,
        order.user_id, order.sepay_pro_until ?? 0, order.polar_pro_until ?? 0,
      ),
      db.prepare(
        `UPDATE users SET sepay_pro_until = ?, storage_quota_bytes = ?
         WHERE id = ? AND changes() = 1
           AND EXISTS (
             SELECT 1 FROM billing_orders WHERE id = ? AND status = 'paid'
               AND sepay_transaction_id = ? AND paid_at = ?
           )`,
      ).bind(nextUntil, PRO_QUOTA_BYTES, order.user_id, order.id, transactionId, now),
      db.prepare(
        `INSERT OR IGNORE INTO billing_events(provider, event_id, received_at)
         SELECT 'sepay', ?, ? WHERE changes() = 1`,
      ).bind(eventId, now),
    ]);
    if (results[0]?.meta.changes !== 1) {
      const currentOrder = await db.prepare(
        "SELECT status, sepay_transaction_id FROM billing_orders WHERE id = ?",
      ).bind(order.id).first<{ status: string; sepay_transaction_id: number | null }>();
      if (sepayBatchAlreadyCredited(currentOrder, transactionId)) return success();
      console.warn("SePay transfer was not applied; requesting retry", { transactionId, reference });
      return json({ success: false }, 503);
    }
    return success();
  } catch (error) {
    console.error("SePay webhook database processing failed", error);
    return json({ success: false }, 500);
  }
}
