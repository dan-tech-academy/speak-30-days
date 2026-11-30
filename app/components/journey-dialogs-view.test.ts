import { describe, expect, it } from "vitest";
import { MAX_JOURNEY_NAME_LENGTH } from "../../lib/journey-rules";
import { journeyRenameSchema } from "../../lib/schemas";
import { journeyAnswer, renameStep } from "./journey-dialogs-view";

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

  it("refuses an empty name and one longer than 80 characters", () => {
    expect(renameStep("", CURRENT)).toEqual({ kind: "invalid" });
    expect(renameStep("   \t ", CURRENT)).toEqual({ kind: "invalid" });
    expect(renameStep("a".repeat(MAX_JOURNEY_NAME_LENGTH + 1), CURRENT)).toEqual({ kind: "invalid" });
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
