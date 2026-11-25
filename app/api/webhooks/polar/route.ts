import { polarWebhookSecret } from "@/lib/billing/config";
import { isPro, polarProUntilFromStatus } from "@/lib/entitlements";
import { PRO_QUOTA_BYTES } from "@/lib/billing/plans";
import { verifyPolarWebhookSignature } from "@/lib/polar/webhook-signature";
import { polarEventTimestamp } from "@/lib/polar/event-time";
import { appEnv, json } from "@/lib/server";

const SUBSCRIPTION_EVENTS = new Set([
  "subscription.created",
  "subscription.updated",
  "subscription.active",
  "subscription.uncanceled",
  "subscription.canceled",
  "subscription.revoked",
]);

type PolarSubscriptionEvent = {
  type?: unknown;
  data?: {
    id?: unknown;
    status?: unknown;
    current_period_end?: unknown;
    modified_at?: unknown;
    created_at?: unknown;
    customer?: { id?: unknown; external_id?: unknown } | null;
    customer_id?: unknown;
    metadata?: { user_id?: unknown } | null;
  };
};

function stringValue(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}

export async function POST(request: Request) {
  const secret = polarWebhookSecret(appEnv());
  if (!secret) return json({ error: "polar_webhook_unavailable" }, 503);

  const payload = await request.text();
  const signature = await verifyPolarWebhookSignature({
    payload,
    headers: request.headers,
    secret,
  });
  if (!signature.ok) return json({ error: "invalid_signature" }, 401);

  let event: PolarSubscriptionEvent;
  try {
    event = JSON.parse(payload) as PolarSubscriptionEvent;
  } catch {
    return json({ error: "invalid_payload" }, 400);
  }

  const eventType = stringValue(event.type);
  if (!eventType || !SUBSCRIPTION_EVENTS.has(eventType)) return json({ success: true });
  const eventId = request.headers.get("webhook-id");
  if (!eventId) return json({ error: "missing_event_id" }, 401);

  const data = event.data ?? {};
  const userId = stringValue(data.customer?.external_id) ?? stringValue(data.metadata?.user_id);
  if (!userId) {
    console.warn("Polar subscription event has no user id", { eventId, eventType });
    return json({ success: true });
  }
  const now = Date.now();
  const eventAt = polarEventTimestamp(
    data.modified_at,
    data.created_at,
    request.headers.get("webhook-timestamp"),
    now,
  );
  const status = eventType === "subscription.revoked" ? "revoked" : stringValue(data.status) ?? "";
  const until = polarProUntilFromStatus(
    status,
    typeof data.current_period_end === "string" || typeof data.current_period_end === "number"
      ? data.current_period_end
      : null,
    now,
  );
  const customerId = stringValue(data.customer?.id) ?? stringValue(data.customer_id);
  const subscriptionId = stringValue(data.id);
  const db = appEnv().DB;

  try {
    const previous = await db.prepare(
      "SELECT event_id FROM billing_events WHERE provider = 'polar' AND event_id = ?",
    ).bind(eventId).first<{ event_id: string }>();
    if (previous) return json({ success: true });

    const user = await db.prepare(
      "SELECT polar_pro_until, sepay_pro_until, polar_event_at FROM users WHERE id = ?",
    ).bind(userId).first<{
      polar_pro_until: number | null;
      sepay_pro_until: number | null;
      polar_event_at: number | null;
    }>();
    if (!user) {
      console.warn("Polar subscription event refers to an unknown user", { eventId, userId });
      return json({ success: true });
    }
    const pro = isPro({ ...user, polar_pro_until: until }, now);
    const results = await db.batch([
      db.prepare(
        `UPDATE users SET polar_pro_until = ?, polar_event_at = ?,
           polar_customer_id = COALESCE(?, polar_customer_id),
           polar_subscription_id = COALESCE(?, polar_subscription_id),
           storage_quota_bytes = CASE WHEN ? = 1 THEN ? ELSE storage_quota_bytes END
         WHERE id = ? AND NOT EXISTS (
           SELECT 1 FROM billing_events WHERE provider = 'polar' AND event_id = ?
         ) AND (polar_event_at IS NULL OR polar_event_at <= ?)`,
      ).bind(until, eventAt, customerId, subscriptionId, pro ? 1 : 0, PRO_QUOTA_BYTES, userId, eventId, eventAt),
      db.prepare(
        `INSERT OR IGNORE INTO billing_events(provider, event_id, received_at)
         SELECT 'polar', ?, ? WHERE changes() = 1`,
      ).bind(eventId, now),
    ]);
    if (results[0]?.meta.changes !== 1) return json({ success: true });
    return json({ success: true });
  } catch (error) {
    console.error("Polar webhook database processing failed", error);
    return json({ success: false }, 500);
  }
}
