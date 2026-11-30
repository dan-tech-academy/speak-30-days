import { describe, expect, it, vi } from "vitest";

const workerEnv = vi.hoisted(() => ({ APP_ENV: "development", DEV_NOW: "2026-11-29T18:48:00+07:00" } as Record<string, string | undefined>));
vi.mock("cloudflare:workers", () => ({ env: workerEnv }));

import { clockTime, now } from "./clock";

const REAL = Date.parse("2030-01-01T00:00:00Z");

describe("server clock", () => {
  it("is fixed by DEV_NOW in development", () => {
    expect(clockTime({ APP_ENV: "development", DEV_NOW: "2026-11-29T18:48:00+07:00" }, REAL)).toBe(Date.parse("2026-11-29T11:48:00Z"));
  });

  it("is the real clock outside development or without DEV_NOW", () => {
    expect(clockTime({ APP_ENV: "production", DEV_NOW: "2026-11-29T18:48:00+07:00" }, REAL)).toBe(REAL);
    expect(clockTime({ APP_ENV: "development" }, REAL)).toBe(REAL);
    expect(clockTime({ APP_ENV: "development", DEV_NOW: "  " }, REAL)).toBe(REAL);
    expect(clockTime({}, REAL)).toBe(REAL);
  });

  it("ignores a DEV_NOW that is not a time", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(clockTime({ APP_ENV: "development", DEV_NOW: "tomorrow" }, REAL)).toBe(REAL);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it("reads the Worker's environment", () => {
    expect(now().toISOString()).toBe("2026-11-29T11:48:00.000Z");
    workerEnv.APP_ENV = "production";
    expect(Math.abs(now().getTime() - Date.now())).toBeLessThan(1_000);
  });
});
