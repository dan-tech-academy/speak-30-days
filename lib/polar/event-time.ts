export function polarEventTimestamp(
  modifiedAt: unknown,
  createdAt: unknown,
  webhookTimestamp: string | null,
  fallback = Date.now(),
): number {
  const providerTimestamp = modifiedAt ?? createdAt;
  const parsed = typeof providerTimestamp === "string" ? Date.parse(providerTimestamp) : Number.NaN;
  if (Number.isFinite(parsed)) return parsed;

  const seconds = webhookTimestamp?.trim() ? Number(webhookTimestamp) : Number.NaN;
  return Number.isFinite(seconds) ? seconds * 1000 : fallback;
}
