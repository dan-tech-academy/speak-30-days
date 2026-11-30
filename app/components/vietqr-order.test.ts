import { describe, expect, it } from "vitest";
import { asOrder, orderExit } from "./vietqr-order";

const ORDER = { id: "ord_1", reference: "S30ABCDEFGHJK", qr_url: "https://img.vietqr.io/image/970436-0123-qr_only.png" };

describe("asOrder", () => {
  it("reads the order that the route returns", () => {
    expect(asOrder({ ...ORDER, amount_vnd: 2_499_000 })).toEqual(ORDER);
  });

  it("refuses a code that is not an https image", () => {
    expect(asOrder({ ...ORDER, qr_url: "http://img.vietqr.io/image/x.png" })).toBeNull();
    expect(asOrder({ ...ORDER, qr_url: "javascript:alert(1)" })).toBeNull();
  });

  it("refuses an answer without an order, which shows VietQRError", () => {
    expect(asOrder(null)).toBeNull();
    expect(asOrder("S30ABCDEFGHJK")).toBeNull();
    expect(asOrder({ error: "sepay_order_failed" })).toBeNull();
    expect(asOrder({ ...ORDER, id: 1 })).toBeNull();
    expect(asOrder({ id: ORDER.id, qr_url: ORDER.qr_url })).toBeNull();
  });
});

describe("orderExit", () => {
  it("sends an ended session to sign in", () => {
    expect(orderExit(401)).toBe("sign_in");
  });

  it("sends the person back to Pro where VietQR is refused", () => {
    expect(orderExit(403)).toBe("pro");
    expect(orderExit(409)).toBe("pro");
  });

  it("stays on the screen for any other answer: the order, or VietQRError with Try again", () => {
    for (const status of [200, 201, 400, 404, 429, 500, 502, 503]) expect(orderExit(status)).toBeNull();
  });
});
