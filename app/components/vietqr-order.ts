/** A pending VietQR order, as POST /api/billing/sepay/order returns it. */
export type VietQrOrder = { id: string; reference: string; qr_url: string };

/** The order in the route's answer, accepted only with an https code image; null for anything else. */
export function asOrder(data: unknown): VietQrOrder | null {
  if (data === null || typeof data !== "object") return null;
  const { id, reference, qr_url: qrUrl } = data as Record<string, unknown>;
  if (typeof id !== "string" || typeof reference !== "string" || typeof qrUrl !== "string") return null;
  return qrUrl.startsWith("https://") ? { id, reference, qr_url: qrUrl } : null;
}

/**
 * Where the screen goes instead of showing a code, by the status of the order request: to sign in when
 * the session has ended (401), back to Pro when VietQR is not offered here (403) or a card subscription
 * is in force (409). Null for any other status: an answer without an order then shows VietQRError.
 */
export function orderExit(status: number): "sign_in" | "pro" | null {
  if (status === 401) return "sign_in";
  if (status === 403 || status === 409) return "pro";
  return null;
}
