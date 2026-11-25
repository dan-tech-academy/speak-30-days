import { createHmac, randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { signPayload, signingKeys, verifyPolarWebhookSignature } from "./webhook-signature";

const NOW = 1_790_000_000;
const payload = JSON.stringify({ type: "subscription.active", data: { id: "sub-1" } });
const keyBytes = randomBytes(32);
const standardSecret = `whsec_${keyBytes.toString("base64")}`;
const legacySecret = "whsec_4uS1c7Lr0kQ9mYb2Xe8TzWvN3pHa6JgDfK5iE0s1o3y";

function headersFor(signature: string, { id = "msg_1", timestamp = NOW } = {}) {
  return new Headers({ "webhook-id": id, "webhook-timestamp": String(timestamp), "webhook-signature": signature });
}

function referenceSignature(key: Buffer, id = "msg_1", timestamp = NOW, body = payload) {
  return `v1,${createHmac("sha256", key).update(`${id}.${timestamp}.${body}`).digest("base64")}`;
}

describe("Polar webhook signatures", () => {
  it("verifies deliveries signed with standard and legacy secrets", async () => {
    expect(await verifyPolarWebhookSignature({
      payload,
      headers: headersFor(referenceSignature(keyBytes)),
      secret: standardSecret,
      nowSeconds: NOW,
    })).toEqual({ ok: true });

    expect(await verifyPolarWebhookSignature({
      payload,
      headers: headersFor(referenceSignature(Buffer.from(legacySecret, "utf8"))),
      secret: legacySecret,
      nowSeconds: NOW,
    })).toEqual({ ok: true });
  });

  it("accepts any matching signature in a rotated header", async () => {
    const headers = headersFor(`v1,bm90LXRoaXMtb25l v2,ignored ${referenceSignature(keyBytes)}`);
    expect((await verifyPolarWebhookSignature({ payload, headers, secret: standardSecret, nowSeconds: NOW })).ok).toBe(true);
  });

  it("rejects changed body, id, timestamp, or secret", async () => {
    const signature = referenceSignature(keyBytes);
    const check = (args: Partial<Parameters<typeof verifyPolarWebhookSignature>[0]>) =>
      verifyPolarWebhookSignature({
        payload,
        headers: headersFor(signature),
        secret: standardSecret,
        nowSeconds: NOW,
        ...args,
      });
    expect(await check({ payload: payload.replace("sub-1", "sub-2") })).toEqual({ ok: false, reason: "no-matching-signature" });
    expect(await check({ headers: headersFor(signature, { id: "msg_2" }) })).toEqual({ ok: false, reason: "no-matching-signature" });
    expect(await check({ headers: headersFor(signature, { timestamp: NOW + 1 }) })).toEqual({ ok: false, reason: "no-matching-signature" });
    expect(await check({ secret: `whsec_${randomBytes(32).toString("base64")}` })).toEqual({ ok: false, reason: "no-matching-signature" });
  });

  it("rejects stale/future deliveries and missing or malformed headers", async () => {
    for (const timestamp of [NOW - 301, NOW + 301]) {
      expect(await verifyPolarWebhookSignature({
        payload,
        headers: headersFor(referenceSignature(keyBytes, "msg_1", timestamp), { timestamp }),
        secret: standardSecret,
        nowSeconds: NOW,
      })).toEqual({ ok: false, reason: "timestamp-out-of-tolerance" });
    }
    expect(await verifyPolarWebhookSignature({
      payload,
      headers: new Headers(),
      secret: standardSecret,
      nowSeconds: NOW,
    })).toEqual({ ok: false, reason: "missing-headers" });
    expect(await verifyPolarWebhookSignature({
      payload,
      headers: new Headers({ "webhook-id": "msg_1", "webhook-timestamp": "yesterday", "webhook-signature": "v1,x" }),
      secret: standardSecret,
      nowSeconds: NOW,
    })).toEqual({ ok: false, reason: "invalid-timestamp" });
  });

  it("tries the decoded standard key before the legacy secret bytes", () => {
    const keys = signingKeys(standardSecret);
    expect(keys).toHaveLength(2);
    expect(keys[0].equals(keyBytes)).toBe(true);
    expect(keys[1].equals(Buffer.from(standardSecret, "utf8"))).toBe(true);
    expect(signingKeys("whsec_abc")).toHaveLength(1);
    expect(signingKeys("polar_whs_abc")).toHaveLength(1);
    expect(`v1,${signPayload(keyBytes, "msg_1", NOW, payload)}`).toBe(referenceSignature(keyBytes));
  });
});
