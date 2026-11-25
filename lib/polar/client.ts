import { z } from "zod";
import type { PolarApiConfig } from "@/lib/billing/config";

const API_BASE_URL = {
  production: "https://api.polar.sh",
  sandbox: "https://sandbox-api.polar.sh",
} as const;
const REQUEST_TIMEOUT_MS = 10_000;

export class PolarApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "PolarApiError";
  }
}

const secureUrl = z.string().url().refine((value) => new URL(value).protocol === "https:");
const checkoutResponse = z.object({ url: secureUrl });
const portalResponse = z.object({ customer_portal_url: secureUrl });

function errorMessage(status: number, body: unknown): string {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (typeof detail === "string") return `Polar API ${status}: ${detail}`;
  if (Array.isArray(detail)) {
    const messages = detail.map((item) => {
      const issue = item && typeof item === "object" ? item as { loc?: unknown; msg?: unknown } : {};
      const location = Array.isArray(issue.loc) ? issue.loc.join(".") : "";
      const message = typeof issue.msg === "string" ? issue.msg : "invalid";
      return `${location}: ${message}`;
    });
    return `Polar API ${status}: ${messages.join("; ")}`;
  }
  return `Polar API ${status}`;
}

async function polarRequest<T>(
  config: PolarApiConfig,
  path: string,
  body: unknown,
  schema: z.ZodType<T>,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response: Response;
  let result: unknown;
  try {
    response = await fetch(`${API_BASE_URL[config.server]}${path}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
      cache: "no-store",
    });
    result = await response.json().catch(() => null);
  } catch (error) {
    const reason = error instanceof Error && error.name === "AbortError" ? "timed out" : "failed";
    throw new PolarApiError(`Polar API request ${reason}: ${path}`, 0);
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) throw new PolarApiError(errorMessage(response.status, result), response.status);
  const parsed = schema.safeParse(result);
  if (!parsed.success) throw new PolarApiError(`Unexpected Polar API response for ${path}`, response.status);
  return parsed.data;
}

export async function createPolarCheckout(
  config: PolarApiConfig,
  input: {
    productId: string;
    customerEmail: string;
    userId: string;
    plan: "monthly" | "yearly";
    successUrl: string;
  },
): Promise<string> {
  const result = await polarRequest(config, "/v1/checkouts/", {
    products: [input.productId],
    customer_email: input.customerEmail,
    external_customer_id: input.userId,
    metadata: { user_id: input.userId, plan: input.plan },
    success_url: input.successUrl,
  }, checkoutResponse);
  return result.url;
}

export async function createPolarCustomerSession(config: PolarApiConfig, userId: string): Promise<string> {
  const result = await polarRequest(config, "/v1/customer-sessions/", {
    external_customer_id: userId,
  }, portalResponse);
  return result.customer_portal_url;
}
