import { describe, expect, it } from "vitest";
import { shouldMarkWorkflowLost } from "./media-workflow-decision";

const now = 1_800_000_000_000;
const active = { status: "processing", updated_at: now - 1_000 };

describe("shouldMarkWorkflowLost", () => {
  it("does not fail an active job older than two hours when its workflow is live", () => {
    expect(shouldMarkWorkflowLost({ ...active, updated_at: 1 }, { kind: "status", status: "running" }, now)).toBe(false);
  });

  it("fails an active workflow older than two hours when no binding is available", () => {
    expect(shouldMarkWorkflowLost({ ...active, updated_at: now - 2 * 60 * 60 * 1000 - 1 }, { kind: "unavailable" }, now)).toBe(true);
  });

  it("applies the age rule when status lookup fails", () => {
    expect(shouldMarkWorkflowLost({ ...active, updated_at: now - 2 * 60 * 60 * 1000 - 1 }, { kind: "status-error" }, now)).toBe(true);
  });

  it.each(["errored", "terminated", "complete"])("fails when workflow status is %s", (status) => {
    expect(shouldMarkWorkflowLost(active, { kind: "status", status }, now)).toBe(true);
  });

  it("fails when the workflow instance is missing", () => {
    expect(shouldMarkWorkflowLost(active, { kind: "not-found" }, now)).toBe(true);
  });

  it("does not apply age fallback to a non-not-found get error", () => {
    expect(shouldMarkWorkflowLost({ ...active, updated_at: 1 }, { kind: "get-error" }, now)).toBe(false);
  });

  it("does not reconcile terminal database rows", () => {
    expect(shouldMarkWorkflowLost({ status: "ready", updated_at: 1 }, { kind: "not-found" }, now)).toBe(false);
  });
});
