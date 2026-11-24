import { describe, expect, it } from "vitest";
import { isFinalizedOutput } from "./workflow-finalize";

describe("isFinalizedOutput", () => {
  it("recognizes the same ready R2 output without a second quota charge", () => {
    expect(isFinalizedOutput({ status: "ready", r2_key: "cleaned.mp4", size_bytes: 100 }, "cleaned.mp4")).toBe(true);
  });

  it("does not treat another key or an active row as finalized", () => {
    expect(isFinalizedOutput({ status: "ready", r2_key: "old.mp4", size_bytes: 100 }, "cleaned.mp4")).toBe(false);
    expect(isFinalizedOutput({ status: "processing", r2_key: null, size_bytes: 0 }, "cleaned.mp4")).toBe(false);
    expect(isFinalizedOutput(null, "cleaned.mp4")).toBe(false);
  });
});
