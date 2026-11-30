/* The data and copy of the share card (ShareCard, and its preview on CompleteShare). No server imports:
   the share card sheet is a client island. */
import type { CompleteView, ShareCardView } from "@/lib/journeys";
import { countLabel } from "./journeys-text";

/** "–" where the first or last day has no analysis or rating. */
export const UNKNOWN = "–";

/** Filler words a minute with one decimal: "4.8". */
export function perMinute(value: number | null): string {
  return value === null ? UNKNOWN : value.toFixed(1);
}

/** A self-rating: "2", or "–" without one. */
export function rating(value: number | null): string {
  return value === null ? UNKNOWN : String(value);
}

/** The size class of a long journey's card (ShareCardLong): its title and its day tiles. */
export type ShareCardSize = "is-60" | "is-90";

/**
 * How the card fits a journey's days into the same place, so its facts and footer sit where they do on
 * the 30-day card: up to 30 days, ShareCard's tiles in rows of 10 (no size class); up to 60, rows of 15
 * and a 314 px title ("is-60"); longer, rows of 18 and a 312 px title ("is-90"), as ShareCardLong draws.
 */
export function shareCardSize(days: number): ShareCardSize | null {
  if (days <= 30) return null;
  return days <= 60 ? "is-60" : "is-90";
}

/** The share card of a finished journey, from what Complete already loaded. */
export function shareCardOf(view: CompleteView): ShareCardView {
  return {
    name: view.name,
    journey: view.journey,
    recorded_days: view.recorded_days,
    minutes: view.minutes,
    fillers_per_minute: view.fillers_per_minute,
    confidence: view.confidence,
  };
}

/**
 * What the preview of the card says to assistive technology, as CompleteShare words it: "Share card:
 * 30 of 30 days, Dan, 44 minutes on camera, filler words a minute 4.8 to 1.2, confidence 2 to 4".
 */
export function shareCardDescription(card: ShareCardView): string {
  const parts = [
    `${card.recorded_days} of ${card.journey.days} days`,
    ...(card.name ? [card.name] : []),
    `${countLabel(card.minutes, "minute")} on camera`,
    `filler words a minute ${perMinute(card.fillers_per_minute.first)} to ${perMinute(card.fillers_per_minute.last)}`,
    `confidence ${rating(card.confidence.first)} to ${rating(card.confidence.last)}`,
  ];
  return `Share card: ${parts.join(", ")}`;
}

/** The saved image's file name: "30speaks-explain-code-on-camera.png", from the journey's name. */
export function shareCardFileName(journeyName: string): string {
  const slug = journeyName
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
  return slug ? `30speaks-${slug}.png` : "30speaks-share-card.png";
}
