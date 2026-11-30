import { env } from "cloudflare:workers";

/** The environment values that decide the server's clock. */
export type ClockEnv = { APP_ENV?: string; DEV_NOW?: string };

let warnedInvalidDevNow = false;

/**
 * Milliseconds since the epoch for this environment. In development, DEV_NOW (an ISO time such as
 * 2026-11-29T18:48:00+07:00) fixes the clock so the seeded screens match the design. Outside
 * development, or when DEV_NOW is unset, it is the real clock.
 */
export function clockTime(source: ClockEnv, realTime: number = Date.now()): number {
  if (source.APP_ENV !== "development") return realTime;
  const fixed = source.DEV_NOW?.trim();
  if (!fixed) return realTime;
  const parsed = Date.parse(fixed);
  if (Number.isFinite(parsed)) return parsed;
  if (!warnedInvalidDevNow) {
    warnedInvalidDevNow = true;
    console.warn(`DEV_NOW "${fixed}" is not an ISO time; using the real clock.`);
  }
  return realTime;
}

/**
 * The server's current time. Every path that decides "today", unlocks a day, counts down to midnight,
 * stamps a take or sends a reminder reads it, so development can run at a fixed moment.
 */
export function now(): Date {
  const source: ClockEnv = env;
  return new Date(clockTime(source));
}
