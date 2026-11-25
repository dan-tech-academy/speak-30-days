import { describe, expect, it } from "vitest";
import { generateVietQRUrl } from "./vietqr";

describe("VietQR URL generation", () => {
  it("includes the amount, transfer reference, and configured account name", () => {
    expect(generateVietQRUrl(299_000, "S30ABCDEFGHJK", {
      bankId: "970436",
      accountNumber: "0123456789",
      accountName: "SPEAK 30 DAYS",
    })).toBe("https://img.vietqr.io/image/970436-0123456789-compact2.png?amount=299000&addInfo=S30ABCDEFGHJK&accountName=SPEAK+30+DAYS");
  });
});
