import { describe, expect, it } from "vitest";
import { paceVerdict } from "./pace";

describe("paceVerdict", () => {
  it("treats rates within ten percent of the target as on pace", () => {
    expect(paceVerdict(150, 150)).toEqual({ kind: "on_target", percent: 0 });
    expect(paceVerdict(165, 150)).toEqual({ kind: "on_target", percent: 10 });
    expect(paceVerdict(135, 150)).toEqual({ kind: "on_target", percent: 10 });
  });

  it("reports how far outside the target band a take is", () => {
    expect(paceVerdict(180, 150)).toEqual({ kind: "fast", percent: 20 });
    expect(paceVerdict(120, 150)).toEqual({ kind: "slow", percent: 20 });
  });

  it("does not divide by zero for missing targets", () => {
    expect(paceVerdict(140, 0)).toEqual({ kind: "on_target", percent: 0 });
  });
});
