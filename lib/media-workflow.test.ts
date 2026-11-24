import { describe, expect, it } from "vitest";
import { shouldMarkWorkflowLost } from "./media-workflow-decision";

const now = 1_800_000_000_000;
const active = { status: "processing", updated_at: now - 1_000 };

describe("shouldMarkWorkflowLost", () => {
  it("does not fail a recent active workflow when no binding is available", () => {
    expect(shouldMarkWorkflowLost(active, undefined, false, now)).toBe(false);
  });

  it("fails an active workflow older than 30 minutes", () => {
    expect(shouldMarkWorkflowLost({ ...active, updated_at: now - 30 * 60 * 1000 - 1 }, undefined, false, now)).toBe(true);
  });

  it.each(["errored", "terminated", "complete"])("fails when workflow status is %s", (status) => {
    expect(shouldMarkWorkflowLost(active, status, false, now)).toBe(true);
  });

  it("fails when the workflow instance is missing", () => {
    expect(shouldMarkWorkflowLost(active, undefined, true, now)).toBe(true);
  });

  it("does not reconcile terminal database rows", () => {
    expect(shouldMarkWorkflowLost({ status: "ready", updated_at: 1 }, "errored", true, now)).toBe(false);
  });
});
