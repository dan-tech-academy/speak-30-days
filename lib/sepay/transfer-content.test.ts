import { describe, expect, it } from "vitest";
import { extractSepayReference } from "./transfer-content";

describe("SePay transfer reference extraction", () => {
  it("finds standalone and embedded S30 references", () => {
    expect(extractSepayReference("S30ABCDEFGHJK")).toBe("S30ABCDEFGHJK");
    expect(extractSepayReference("MBVCB.123456.S30ABCDEFGHJK.CT tu")).toBe("S30ABCDEFGHJK");
    expect(extractSepayReference("MBVCBxxS30ABCDEFGHJKCT tu")).toBe("S30ABCDEFGHJK");
  });

  it("normalizes lowercase references and rejects unrelated content", () => {
    expect(extractSepayReference("thanh toan s30abcdefghjk")).toBe("S30ABCDEFGHJK");
    expect(extractSepayReference("chuyen tien an trua")).toBeNull();
    expect(extractSepayReference("DTAABCDEFGHJK")).toBeNull();
    expect(extractSepayReference("S30ABC")).toBeNull();
  });
});
