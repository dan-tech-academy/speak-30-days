import { describe, expect, it } from "vitest";
import { decideScriptRequest } from "./script-claim";

const base = { availability: "available" as const, previousCompleted: true, hasScript: false, regenerate: false, prefetch: false };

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

  it("never prefetches a day further ahead than the one that opens next", () => {
    expect(decideScriptRequest({ ...base, availability: "locked", previousCompleted: false, prefetch: true }))
      .toEqual({ action: "reject", error: "day_locked", status: 403 });
    expect(decideScriptRequest({ ...base, availability: "locked", previousCompleted: false, hasScript: true, prefetch: true }))
      .toEqual({ action: "reject", error: "day_locked", status: 403 });
  });

  it("writes, returns and rewrites the script of a locked day someone opened", () => {
    const opened = { ...base, availability: "locked" as const, previousCompleted: false };
    expect(decideScriptRequest(opened)).toEqual({ action: "generate" });
    expect(decideScriptRequest({ ...opened, hasScript: true })).toEqual({ action: "return_existing" });
    expect(decideScriptRequest({ ...opened, hasScript: true, regenerate: true })).toEqual({ action: "generate" });
  });

  it("rewrites an existing script on request, on a day with takes too", () => {
    expect(decideScriptRequest({ ...base, hasScript: true, regenerate: true })).toEqual({ action: "generate" });
  });
});
