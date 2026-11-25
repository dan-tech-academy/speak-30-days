import { createHmac, timingSafeEqual } from "node:crypto";

const TOLERANCE_SECONDS = 5 * 60;
const SECRET_PREFIX = "whsec_";
const BASE64_REGEX = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

export type WebhookSignatureCheck =
  | { ok: true }
  | { ok: false; reason: "missing-headers" | "invalid-timestamp" | "timestamp-out-of-tolerance" | "no-matching-signature" };

type HeaderSource = { get(name: string): string | null };

export function signingKeys(secret: string): Buffer[] {
  const keys = [Buffer.from(secret, "utf8")];
  if (secret.startsWith(SECRET_PREFIX)) {
    const encoded = secret.slice(SECRET_PREFIX.length);
    if (encoded && BASE64_REGEX.test(encoded)) keys.unshift(Buffer.from(encoded, "base64"));
  }
  return keys;
}

export function signPayload(key: Buffer, id: string, timestamp: number, payload: string): string {
  return createHmac("sha256", key).update(`${id}.${timestamp}.${payload}`).digest("base64");
}

export async function verifyPolarWebhookSignature({
  payload,
  headers,
  secret,
  nowSeconds = Math.floor(Date.now() / 1000),
}: {
  payload: string;
  headers: HeaderSource;
  secret: string;
  nowSeconds?: number;
}): Promise<WebhookSignatureCheck> {
  const id = headers.get("webhook-id");
  const timestampHeader = headers.get("webhook-timestamp");
  const signatureHeader = headers.get("webhook-signature");
  if (!id || !timestampHeader || !signatureHeader) return { ok: false, reason: "missing-headers" };
  if (!/^\d{1,12}$/.test(timestampHeader)) return { ok: false, reason: "invalid-timestamp" };

  const timestamp = Number(timestampHeader);
  if (Math.abs(nowSeconds - timestamp) > TOLERANCE_SECONDS) {
    return { ok: false, reason: "timestamp-out-of-tolerance" };
  }

  const expected = signingKeys(secret)
    .map((key) => Buffer.from(signPayload(key, id, timestamp, payload), "base64"));

  for (const versioned of signatureHeader.split(" ")) {
    const [version, signature] = versioned.split(",");
    if (version !== "v1" || !signature) continue;
    let received: Buffer;
    try {
      received = Buffer.from(signature, "base64");
    } catch {
      continue;
    }
    if (expected.some((candidate) => candidate.length === received.length && timingSafeEqual(candidate, received))) {
      return { ok: true };
    }
  }
  return { ok: false, reason: "no-matching-signature" };
}
