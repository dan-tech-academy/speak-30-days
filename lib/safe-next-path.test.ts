import { describe, expect, it } from "vitest";
import { safeNextPath } from "./safe-next-path";

const origin = "https://speak.example";

describe("safeNextPath", () => {
  it("keeps same-origin paths with their query and hash", () => {
    expect(safeNextPath("/day/3", origin)).toBe("/day/3");
    expect(safeNextPath("/billing?pay=sepay&plan=yearly#qr", origin)).toBe("/billing?pay=sepay&plan=yearly#qr");
  });

  it("rejects values that are not a path on this site", () => {
    for (const value of [null, "", "dashboard", "https://evil.example/", "//evil.example", "/\\evil.example", "/\t/evil.example"]) {
      expect(safeNextPath(value, origin)).toBeNull();
    }
  });

  it("rejects paths that normalise into another host", () => {
    for (const value of ["/.//evil.example", "/..//evil.example", "/%2e//evil.example", "/day/..//evil.example"]) {
      expect(safeNextPath(value, origin)).toBeNull();
    }
  });
});
