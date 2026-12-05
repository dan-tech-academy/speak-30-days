/**
 * Why Cloudflare Email Service did not take a mail, such as "E_RECIPIENT_SUPPRESSED" or
 * "E_DAILY_LIMIT_EXCEEDED"; null for an error that did not come from it.
 */
export function mailErrorCode(error: unknown): string | null {
  const code = error instanceof Error && "code" in error ? error.code : null;
  return typeof code === "string" ? code : null;
}
