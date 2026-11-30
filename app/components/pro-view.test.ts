import { describe, expect, it } from "vitest";
import type { ProView } from "@/lib/journeys";
import {
  legacyBillingPath,
  planFromQuery,
  polarCheckoutConfirmed,
  portalFailedFromQuery,
  PRO_AFTER_PORTAL_FAILURE,
  proPlanCopy,
  vietQrShown,
  vietQrTerm,
  withoutPortalFailure,
} from "./pro-view";

const PRICES: ProView["prices"] = { monthly: { usd: 19, vnd: 500_000 }, yearly: { usd: 99, vnd: 2_499_000 } };
const MEMBER: NonNullable<ProView["membership"]> = { is_pro: false, pro_until: null, source: null, polar_subscription_active: false };

describe("proPlanCopy", () => {
  it("prints the Pro artboard's copy for both periods", () => {
    expect(proPlanCopy(PRICES, false)).toEqual({
      yearly: { price: "$99", period: "a year", vietqr: "or 2,499,000₫ by VietQR", terms: "Renews every year. Cancel any time." },
      monthly: { price: "$19", period: "a month", vietqr: "or 500,000₫ by VietQR", terms: "Renews every month. Cancel any time." },
    });
  });

  it("adds the prepaid sentence where VietQR is offered, as ProVietnam does", () => {
    const copy = proPlanCopy(PRICES, true);
    expect(copy.yearly.terms).toBe("Renews every year. Cancel any time. VietQR is prepaid and never renews.");
    expect(copy.monthly.terms).toBe("Renews every month. Cancel any time. VietQR is prepaid and never renews.");
  });
});

describe("vietQrShown", () => {
  it("offers VietQR to a visitor the loader allows it for", () => {
    expect(vietQrShown({ vietqr: true, membership: MEMBER })).toBe(true);
    expect(vietQrShown({ vietqr: true, membership: null })).toBe(true);
  });

  it("hides VietQR outside Vietnam and during a card subscription, which the order route refuses", () => {
    expect(vietQrShown({ vietqr: false, membership: MEMBER })).toBe(false);
    expect(vietQrShown({ vietqr: true, membership: { ...MEMBER, is_pro: true, source: "polar", polar_subscription_active: true } })).toBe(false);
  });
});

describe("vietQrTerm", () => {
  it("names the months a payment buys", () => {
    expect(vietQrTerm("yearly")).toBe("Pro for 12 months");
    expect(vietQrTerm("monthly")).toBe("Pro for 1 month");
  });
});

describe("planFromQuery", () => {
  it("accepts only the two billing periods", () => {
    expect(planFromQuery("yearly")).toBe("yearly");
    expect(planFromQuery(["monthly", "yearly"])).toBe("monthly");
    expect(planFromQuery("weekly")).toBeNull();
    expect(planFromQuery(undefined)).toBeNull();
  });
});

describe("legacyBillingPath", () => {
  it("opens the VietQR payment an old link asked for", () => {
    expect(legacyBillingPath({ pay: "sepay", plan: "monthly" })).toBe("/pro/vietqr?plan=monthly");
    expect(legacyBillingPath({ pay: "sepay", plan: "yearly" })).toBe("/pro/vietqr?plan=yearly");
  });

  it("waits on Pro for a card payment Polar returns from", () => {
    expect(legacyBillingPath({ provider: "polar", checkout_id: "chk_123" })).toBe("/pro?provider=polar");
  });

  it("opens Pro for anything else, and never builds a path from a raw query value", () => {
    expect(legacyBillingPath({})).toBe("/pro");
    expect(legacyBillingPath({ plan: "yearly" })).toBe("/pro");
    expect(legacyBillingPath({ pay: "sepay", plan: "//evil.example" })).toBe("/pro");
    expect(legacyBillingPath({ pay: "sepay" })).toBe("/pro");
  });
});

describe("the billing portal failure that Me passes to Pro", () => {
  const query = (path: string) => Object.fromEntries(new URL(path, "https://30speaks.app").searchParams);

  it("is the address Me opens, and Pro reads it back", () => {
    expect(PRO_AFTER_PORTAL_FAILURE).toBe("/pro?portal=failed");
    expect(new URL(PRO_AFTER_PORTAL_FAILURE, "https://30speaks.app").pathname).toBe("/pro");
    expect(portalFailedFromQuery(query(PRO_AFTER_PORTAL_FAILURE))).toBe(true);
  });

  it("is read from the first value only, and from no other value", () => {
    expect(portalFailedFromQuery({ portal: ["failed", "x"] })).toBe(true);
    expect(portalFailedFromQuery({ portal: ["x", "failed"] })).toBe(false);
    expect(portalFailedFromQuery({ portal: "ok" })).toBe(false);
    expect(portalFailedFromQuery({ portal: "" })).toBe(false);
    expect(portalFailedFromQuery({ portal: undefined })).toBe(false);
    expect(portalFailedFromQuery({})).toBe(false);
  });

  it("is not shown on a Pro that a pricing page or a Polar return opened", () => {
    expect(portalFailedFromQuery(query("/pro"))).toBe(false);
    expect(portalFailedFromQuery(query("/pro?provider=polar"))).toBe(false);
  });

  it("leaves the address once read, keeping the path, the rest of the query and the hash", () => {
    expect(withoutPortalFailure("https://30speaks.app/pro?portal=failed")).toBe("/pro");
    expect(withoutPortalFailure("https://30speaks.app/pro?portal=failed&provider=polar#faq")).toBe("/pro?provider=polar#faq");
    expect(withoutPortalFailure("https://30speaks.app/pro?portal=failed&portal=x")).toBe("/pro");
  });

  it("leaves an address without it alone", () => {
    expect(withoutPortalFailure("https://30speaks.app/pro")).toBeNull();
    expect(withoutPortalFailure("https://30speaks.app/pro?provider=polar")).toBeNull();
  });
});

describe("polarCheckoutConfirmed", () => {
  const now = Date.UTC(2026, 10, 29);

  it("is confirmed once the subscription runs past now or Pro comes from Polar", () => {
    expect(polarCheckoutConfirmed({ polar_subscription_id: "sub_1", polar_pro_until: now + 1, pro_source: null }, now)).toBe(true);
    expect(polarCheckoutConfirmed({ polar_subscription_id: null, polar_pro_until: null, pro_source: "polar" }, now)).toBe(true);
    expect(polarCheckoutConfirmed({ pro_source: "polar+sepay" }, now)).toBe(true);
  });

  it("is not confirmed for an ended subscription or Pro paid by VietQR only", () => {
    expect(polarCheckoutConfirmed({ polar_subscription_id: "sub_1", polar_pro_until: now - 1, pro_source: null }, now)).toBe(false);
    expect(polarCheckoutConfirmed({ polar_subscription_id: null, polar_pro_until: null, pro_source: "sepay" }, now)).toBe(false);
    expect(polarCheckoutConfirmed({}, now)).toBe(false);
  });
});
