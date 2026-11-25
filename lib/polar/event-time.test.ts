import { describe, expect, it } from "vitest";
import { polarEventTimestamp } from "./event-time";

describe("polarEventTimestamp", () => {
  it("uses modified_at before created_at", () => {
    expect(polarEventTimestamp("2025-01-02T00:00:00Z", "2025-01-01T00:00:00Z", "100"))
      .toBe(Date.parse("2025-01-02T00:00:00Z"));
  });

  it("falls back to created_at when modified_at is absent", () => {
    expect(polarEventTimestamp(null, "2025-01-01T00:00:00Z", "100"))
      .toBe(Date.parse("2025-01-01T00:00:00Z"));
  });

  it("falls back to the Standard Webhooks timestamp in seconds", () => {
    expect(polarEventTimestamp("invalid", null, "1735689600")).toBe(1_735_689_600_000);
  });

  it("uses the supplied fallback when all timestamps are invalid", () => {
    expect(polarEventTimestamp(null, null, null, 1234)).toBe(1234);
  });
});
