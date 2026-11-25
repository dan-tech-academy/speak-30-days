export type PolarServer = "production" | "sandbox";

export type PolarApiConfig = {
  accessToken: string;
  server: PolarServer;
};

export type PolarCheckoutConfig = PolarApiConfig & {
  webhookSecret: string;
  products: Record<"monthly" | "yearly", string>;
};

export type SePayConfig = {
  webhookSecret: string;
  bankId: string;
  accountNumber: string;
  accountName: string;
};

export type BillingEnvironment = {
  POLAR_ACCESS_TOKEN?: string;
  POLAR_WEBHOOK_SECRET?: string;
  POLAR_SERVER?: string;
  POLAR_PRODUCT_MONTHLY_ID?: string;
  POLAR_PRODUCT_YEARLY_ID?: string;
  SEPAY_WEBHOOK_SECRET?: string;
  VIETQR_BANK_ID?: string;
  VIETQR_ACCOUNT_NUMBER?: string;
  VIETQR_ACCOUNT_NAME?: string;
};

export function polarApiConfig(env: BillingEnvironment): PolarApiConfig | null {
  const accessToken = env.POLAR_ACCESS_TOKEN?.trim();
  if (!accessToken) return null;
  return {
    accessToken,
    server: env.POLAR_SERVER?.trim() === "production" ? "production" : "sandbox",
  };
}

export function polarWebhookSecret(env: BillingEnvironment): string | null {
  return env.POLAR_WEBHOOK_SECRET?.trim() || null;
}

export function polarCheckoutConfig(env: BillingEnvironment): PolarCheckoutConfig | null {
  const api = polarApiConfig(env);
  const webhookSecret = polarWebhookSecret(env);
  const monthly = env.POLAR_PRODUCT_MONTHLY_ID?.trim();
  const yearly = env.POLAR_PRODUCT_YEARLY_ID?.trim();
  if (!api || !webhookSecret || !monthly || !yearly) return null;
  return { ...api, webhookSecret, products: { monthly, yearly } };
}

export function sepayConfig(env: BillingEnvironment): SePayConfig | null {
  const webhookSecret = env.SEPAY_WEBHOOK_SECRET?.trim();
  const bankId = env.VIETQR_BANK_ID?.trim();
  const accountNumber = env.VIETQR_ACCOUNT_NUMBER?.trim();
  const accountName = env.VIETQR_ACCOUNT_NAME?.trim();
  if (!webhookSecret || !bankId || !accountNumber || !accountName) return null;
  return { webhookSecret, bankId, accountNumber, accountName };
}
