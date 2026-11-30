import { describe, expect, it } from "vitest";
import { MAX_JOURNEY_NAME_LENGTH } from "../../lib/journey-rules";
import { journeyRenameSchema } from "../../lib/schemas";
import {
  DELETE_FAILED, RENAME_ERRORS, errorAfterAnswer, errorAfterTyping, errorOnSave, journeyAnswer, renameStep,
} from "./journey-dialogs-view";

const CURRENT = "Explain code on camera";

describe("renameStep", () => {
  it("sends a new name, trimmed", () => {
    expect(renameStep("Explain code to my team", CURRENT)).toEqual({ kind: "save", name: "Explain code to my team" });
    expect(renameStep("  Pitch on camera \n", CURRENT)).toEqual({ kind: "save", name: "Pitch on camera" });
  });

  it("closes without a request when the name stays the same", () => {
    expect(renameStep(CURRENT, CURRENT)).toEqual({ kind: "unchanged" });
    expect(renameStep(`  ${CURRENT}  `, CURRENT)).toEqual({ kind: "unchanged" });
  });

  it("finds an empty name, spaces included", () => {
    expect(renameStep("", CURRENT)).toEqual({ kind: "empty" });
    expect(renameStep("   \t ", CURRENT)).toEqual({ kind: "empty" });
  });

  it("refuses a name longer than 80 characters, as the rename route does", () => {
    expect(renameStep("a".repeat(MAX_JOURNEY_NAME_LENGTH + 1), CURRENT)).toEqual({ kind: "too-long" });
    expect(journeyRenameSchema.safeParse({ name: "a".repeat(MAX_JOURNEY_NAME_LENGTH + 1) }).success).toBe(false);
  });

  it("accepts 1 and 80 characters, as the rename route does", () => {
    for (const name of ["a", "a".repeat(MAX_JOURNEY_NAME_LENGTH), ` ${"b".repeat(MAX_JOURNEY_NAME_LENGTH)} `]) {
      const step = renameStep(name, CURRENT);
      expect(step.kind).toBe("save");
      if (step.kind === "save") expect(journeyRenameSchema.safeParse({ name: step.name }).success).toBe(true);
    }
    expect(MAX_JOURNEY_NAME_LENGTH).toBe(80);
  });
});

describe("journeyAnswer", () => {
  it("reads 200 as saved and 404 as a journey that is gone", () => {
    expect(journeyAnswer(200)).toBe("done");
    expect(journeyAnswer(204)).toBe("done");
    expect(journeyAnswer(404)).toBe("gone");
  });

  it("sends a signed-out person to sign in", () => {
    expect(journeyAnswer(401)).toBe("sign-in");
  });

  it("keeps the dialog open on a refused name and on any other failure", () => {
    expect(journeyAnswer(400)).toBe("failed");
    expect(journeyAnswer(500)).toBe("failed");
    expect(journeyAnswer(503)).toBe("failed");
    expect(journeyAnswer(302)).toBe("failed");
  });
});

describe("the dialogs' error lines", () => {
  it("shows the empty line when Save finds no name, and the failed line for a name the route refuses", () => {
    expect(errorOnSave(renameStep("  ", CURRENT))).toBe("empty");
    expect(errorOnSave(renameStep("a".repeat(MAX_JOURNEY_NAME_LENGTH + 1), CURRENT))).toBe("failed");
  });

  it("takes the line away as a new name is sent or the dialog closes on the same name", () => {
    expect(errorOnSave(renameStep("Pitch on camera", CURRENT))).toBeNull();
    expect(errorOnSave(renameStep(CURRENT, CURRENT))).toBeNull();
  });

  it("shows the failed line for a refused name, a server error and no connection, and none otherwise", () => {
    // No connection reaches the dialog as "failed", like any answer outside 2xx, 401 and 404.
    for (const status of [400, 500, 502, 503]) expect(errorAfterAnswer(journeyAnswer(status))).toBe("failed");
    // A save, a journey that is gone and a signed-out person leave the dialog instead.
    for (const status of [200, 204, 404, 401]) expect(errorAfterAnswer(journeyAnswer(status))).toBeNull();
  });

  it("lets typing remove the empty line but keeps a failed save's line until the next Save", () => {
    expect(errorAfterTyping("empty")).toBeNull();
    expect(errorAfterTyping("failed")).toBe("failed");
    expect(errorAfterTyping(null)).toBeNull();
  });

  it("words the lines as MainRenameError and MainDeleteError do, keeping the last words of each together", () => {
    expect(RENAME_ERRORS.empty).toBe("The name is empty. Type one, then save.");
    expect(RENAME_ERRORS.failed).toBe("The new name didn’t save. Check your connection, then try again.");
    expect(DELETE_FAILED).toBe("We couldn’t delete the journey. Check your connection, then try again.");
  });
});
