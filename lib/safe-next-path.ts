/**
 * Returns the same-origin path a sign-in `next` parameter points to, or null. The path is checked again after
 * URL normalisation: dot segments turn "/.//evil.example" into "//evil.example", which a browser navigating to
 * the returned path would read as another host.
 */
export function safeNextPath(value: string | null, origin: string): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return null;
  try {
    const url = new URL(value, origin);
    if (url.origin !== origin || url.pathname.startsWith("//")) return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}
