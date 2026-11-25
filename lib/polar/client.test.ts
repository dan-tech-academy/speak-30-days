import { afterEach, describe, expect, it, vi } from "vitest";
import { createPolarCheckout, createPolarCustomerSession } from "./client";

const config = { accessToken: "polar-test-token", server: "sandbox" as const };

afterEach(() => vi.unstubAllGlobals());

describe("Polar API client", () => {
  it("creates a checkout with the selected product, customer, metadata, and success URL", async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => Response.json({ url: "https://checkout.polar.sh/session/1" }));
    vi.stubGlobal("fetch", fetchMock);
    const url = await createPolarCheckout(config, {
      productId: "product-monthly",
      customerEmail: "speaker@example.test",
      userId: "user-1",
      plan: "monthly",
      successUrl: "https://speak.example/billing?provider=polar&checkout_id={CHECKOUT_ID}",
    });
    expect(url).toBe("https://checkout.polar.sh/session/1");
    expect(fetchMock).toHaveBeenCalledOnce();
    const [requestUrl, init] = fetchMock.mock.calls[0];
    expect(requestUrl).toBe("https://sandbox-api.polar.sh/v1/checkouts/");
    expect(JSON.parse(String(init?.body))).toEqual({
      products: ["product-monthly"],
      customer_email: "speaker@example.test",
      external_customer_id: "user-1",
      metadata: { user_id: "user-1", plan: "monthly" },
      success_url: "https://speak.example/billing?provider=polar&checkout_id={CHECKOUT_ID}",
    });
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer polar-test-token");
  });

  it("creates a customer session for the external user id", async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => Response.json({ customer_portal_url: "https://polar.sh/portal/session/1" }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(createPolarCustomerSession(config, "user-2")).resolves.toBe("https://polar.sh/portal/session/1");
    const [, init] = fetchMock.mock.calls[0];
    expect(JSON.parse(String(init?.body))).toEqual({ external_customer_id: "user-2" });
  });
});
