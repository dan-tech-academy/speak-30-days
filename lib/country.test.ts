import { describe, expect, it } from "vitest";
import { requestCountry, vietQrAvailable } from "./country";

const headers = (country?: string) => new Headers(country === undefined ? {} : { "cf-ipcountry": country });

describe("visitor country", () => {
  it("reads Cloudflare's country header", () => {
    expect(requestCountry(headers("VN"), {})).toBe("VN");
    expect(requestCountry(headers("us"), { APP_ENV: "production" })).toBe("US");
  });

  it("treats a missing, unknown or Tor country as unknown", () => {
    expect(requestCountry(headers(), {})).toBeNull();
    expect(requestCountry(headers("XX"), {})).toBeNull();
    expect(requestCountry(headers("T1"), {})).toBeNull();
    expect(requestCountry(headers("Vietnam"), {})).toBeNull();
  });

  it("lets DEV_COUNTRY stand in for the header in development only", () => {
    expect(requestCountry(headers("US"), { APP_ENV: "development", DEV_COUNTRY: "vn" })).toBe("VN");
    expect(requestCountry(headers("US"), { APP_ENV: "production", DEV_COUNTRY: "VN" })).toBe("US");
    expect(requestCountry(headers("US"), { APP_ENV: "development" })).toBe("US");
    expect(requestCountry(headers("US"), { APP_ENV: "development", DEV_COUNTRY: " " })).toBe("US");
  });
});

describe("VietQR availability", () => {
  it("is offered to visitors in Vietnam only", () => {
    expect(vietQrAvailable("VN")).toBe(true);
    expect(vietQrAvailable("US")).toBe(false);
    expect(vietQrAvailable(null)).toBe(false);
  });
});
