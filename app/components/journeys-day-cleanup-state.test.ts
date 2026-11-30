import { describe, expect, it } from "vitest";
import { ALL_CLEANUP_OPTIONS, anyCleanupOption, cleanupOptionsFrom, cleanupStateFrom } from "./journeys-day-cleanup-state";

const version = (status: string, options: unknown = ALL_CLEANUP_OPTIONS) => ({
  version: { id: "v1", status, options, size_bytes: 0, duration_ms: null, error: null, stats: null, updated_at: 1 },
  available: true,
});

describe("cleanupStateFrom", () => {
  it("offers the clean-up with every option on when a take has no copy", () => {
    expect(cleanupStateFrom(404, { error: "version_not_found", available: true }))
      .toEqual({ kind: "none", available: true, options: ALL_CLEANUP_OPTIONS });
  });

  it("offers nothing to a Free member or without the media service", () => {
    expect(cleanupStateFrom(404, { error: "version_not_found", available: false }))
      .toEqual({ kind: "none", available: false, options: ALL_CLEANUP_OPTIONS });
    expect(cleanupStateFrom(404, { error: "version_not_found" }))
      .toEqual({ kind: "none", available: false, options: ALL_CLEANUP_OPTIONS });
  });

  it("shows a copy being made as cleaning", () => {
    expect(cleanupStateFrom(200, version("queued"))).toEqual({ kind: "cleaning" });
    expect(cleanupStateFrom(200, version("processing"))).toEqual({ kind: "cleaning" });
  });

  it("shows a finished copy as ready", () => {
    expect(cleanupStateFrom(200, version("ready"))).toEqual({ kind: "ready" });
  });

  it("goes back to the button after a failed clean-up, with the options it was started with", () => {
    expect(cleanupStateFrom(200, version("failed", { denoise: true, cut_silence: false, cut_fillers: true })))
      .toEqual({ kind: "none", available: true, options: { denoise: true, cut_silence: false, cut_fillers: true } });
  });

  it("shows nothing for answers it cannot read", () => {
    expect(cleanupStateFrom(401, { error: "unauthorized" })).toEqual({ kind: "unknown" });
    expect(cleanupStateFrom(500, null)).toEqual({ kind: "unknown" });
    expect(cleanupStateFrom(404, { error: "recording_not_found" })).toEqual({ kind: "unknown" });
    expect(cleanupStateFrom(200, { version: null })).toEqual({ kind: "unknown" });
    expect(cleanupStateFrom(200, version("archived"))).toEqual({ kind: "unknown" });
  });

  it("reads the copy queued by a new clean-up", () => {
    expect(cleanupStateFrom(202, { version: { status: "queued" } })).toEqual({ kind: "cleaning" });
  });
});

describe("cleanupOptionsFrom", () => {
  it("keeps stored options and counts anything unreadable as on", () => {
    expect(cleanupOptionsFrom({ denoise: false, cut_silence: true, cut_fillers: false }))
      .toEqual({ denoise: false, cut_silence: true, cut_fillers: false });
    expect(cleanupOptionsFrom({ denoise: "no" })).toEqual(ALL_CLEANUP_OPTIONS);
    expect(cleanupOptionsFrom(null)).toEqual(ALL_CLEANUP_OPTIONS);
  });
});

describe("anyCleanupOption", () => {
  it("needs one option on at least, as the server does", () => {
    expect(anyCleanupOption(ALL_CLEANUP_OPTIONS)).toBe(true);
    expect(anyCleanupOption({ denoise: false, cut_silence: false, cut_fillers: true })).toBe(true);
    expect(anyCleanupOption({ denoise: false, cut_silence: false, cut_fillers: false })).toBe(false);
  });
});
