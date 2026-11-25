import { describe, expect, it } from "vitest";
import { polarApiConfig, polarCheckoutConfig, polarWebhookSecret, sepayConfig } from "./config";

describe("billing configuration", () => {
  it("enables Polar checkout only when both products and webhook verification are configured", () => {
    const base = {
      POLAR_ACCESS_TOKEN: "token",
      POLAR_SERVER: "production",
      POLAR_WEBHOOK_SECRET: "whsec_secret",
      POLAR_PRODUCT_MONTHLY_ID: "monthly-product",
      POLAR_PRODUCT_YEARLY_ID: "yearly-product",
    };
    expect(polarCheckoutConfig(base)).toEqual({
      accessToken: "token",
      server: "production",
      webhookSecret: "whsec_secret",
      products: { monthly: "monthly-product", yearly: "yearly-product" },
    });
    expect(polarCheckoutConfig({ ...base, POLAR_PRODUCT_YEARLY_ID: "" })).toBeNull();
    expect(polarCheckoutConfig({ ...base, POLAR_WEBHOOK_SECRET: "" })).toBeNull();
    expect(polarApiConfig({ POLAR_ACCESS_TOKEN: " token " })).toEqual({ accessToken: "token", server: "sandbox" });
    expect(polarWebhookSecret({ POLAR_WEBHOOK_SECRET: " " })).toBeNull();
  });

  it("enables SePay only when the webhook secret and all bank settings are present", () => {
    const config = {
      SEPAY_WEBHOOK_SECRET: "secret",
      VIETQR_BANK_ID: "970436",
      VIETQR_ACCOUNT_NUMBER: "123456789",
      VIETQR_ACCOUNT_NAME: "Speak 30 Days",
    };
    expect(sepayConfig(config)).toEqual({
      webhookSecret: "secret",
      bankId: "970436",
      accountNumber: "123456789",
      accountName: "Speak 30 Days",
    });
    expect(sepayConfig({ ...config, VIETQR_ACCOUNT_NAME: "" })).toBeNull();
  });
});
