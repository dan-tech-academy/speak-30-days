import { describe, expect, it } from "vitest";
import { sepayBatchAlreadyCredited } from "./webhook-race";

describe("sepayBatchAlreadyCredited", () => {
  it("acknowledges only when the paid order has this transaction id", () => {
    expect(sepayBatchAlreadyCredited({ status: "paid", sepay_transaction_id: 42 }, 42)).toBe(true);
    expect(sepayBatchAlreadyCredited({ status: "paid", sepay_transaction_id: 41 }, 42)).toBe(false);
    expect(sepayBatchAlreadyCredited({ status: "pending", sepay_transaction_id: null }, 42)).toBe(false);
    expect(sepayBatchAlreadyCredited(null, 42)).toBe(false);
  });
});
