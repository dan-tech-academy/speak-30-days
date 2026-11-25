import { describe, expect, it } from "vitest";
import { verifySepayWebhook } from "./client";

describe("SePay webhook authorization", () => {
  it("accepts the configured API key and rejects malformed or incorrect headers", () => {
    expect(verifySepayWebhook("Apikey correct-key", "correct-key")).toBe(true);
    expect(verifySepayWebhook("apikey correct-key", "correct-key")).toBe(true);
    expect(verifySepayWebhook("Bearer correct-key", "correct-key")).toBe(true);
    expect(verifySepayWebhook("Apikey incorrect-key", "correct-key")).toBe(false);
    expect(verifySepayWebhook("Basic correct-key", "correct-key")).toBe(false);
    expect(verifySepayWebhook("Apikey", "correct-key")).toBe(false);
    expect(verifySepayWebhook(null, "correct-key")).toBe(false);
  });
});
