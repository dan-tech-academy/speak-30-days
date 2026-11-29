import { describe, expect, it } from "vitest";
import { decideScriptRequest } from "./script-claim";

const base = { availability: "available" as const, previousCompleted: true, hasScript: false, hasRecordings: false, regenerate: false, prefetch: false };

describe("decideScriptRequest", () => {
  it("generates a missing script for an open day", () => {
    expect(decideScriptRequest(base)).toEqual({ action: "generate" });
  });

  it("returns an existing script instead of paying again", () => {
    expect(decideScriptRequest({ ...base, hasScript: true })).toEqual({ action: "return_existing" });
    expect(decideScriptRequest({ ...base, hasScript: true, prefetch: true })).toEqual({ action: "return_existing" });
  });

  it("lets prefetch write tomorrow's script once today's practice is done", () => {
    expect(decideScriptRequest({ ...base, availability: "locked", prefetch: true })).toEqual({ action: "generate" });
  });

  it("never generates days further ahead or without prefetch", () => {
    expect(decideScriptRequest({ ...base, availability: "locked", previousCompleted: false, prefetch: true }))
      .toEqual({ action: "reject", error: "day_locked", status: 403 });
    expect(decideScriptRequest({ ...base, availability: "locked" })).toEqual({ action: "reject", error: "day_locked", status: 403 });
    expect(decideScriptRequest({ ...base, availability: "locked", prefetch: true, regenerate: true }))
      .toEqual({ action: "reject", error: "day_locked", status: 403 });
  });

  it("refuses to rewrite a script that already has takes", () => {
    expect(decideScriptRequest({ ...base, hasScript: true, hasRecordings: true, regenerate: true }))
      .toEqual({ action: "reject", error: "has_recordings", status: 409 });
  });
});
