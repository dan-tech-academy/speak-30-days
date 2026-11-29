export type Locale = "vi" | "en";

export const LOCALE_COOKIE = "s30_locale";

export function isLocale(value: unknown): value is Locale {
  return value === "vi" || value === "en";
}

/**
 * Picks the UI locale for a request: explicit cookie first, then the signed-in user's saved preference,
 * then the browser's Accept-Language (Vietnamese browsers get "vi", any other language "en"), else "vi".
 */
export function resolveLocale({
  cookie,
  userLocale,
  acceptLanguage,
}: {
  cookie?: string | null;
  userLocale?: string | null;
  acceptLanguage?: string | null;
}): Locale {
  if (isLocale(cookie)) return cookie;
  if (isLocale(userLocale)) return userLocale;
  const preferred = acceptLanguage
    ?.split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().split(";");
      const quality = params.map((param) => /^q=([\d.]+)$/.exec(param.trim())?.[1]).find(Boolean);
      return { base: tag.trim().toLowerCase().split("-")[0], q: quality === undefined ? 1 : Number(quality) };
    })
    .filter((entry) => entry.base && entry.base !== "*" && Number.isFinite(entry.q) && entry.q > 0)
    .sort((a, b) => b.q - a.q)[0]?.base;
  if (!preferred) return "vi";
  return preferred === "vi" ? "vi" : "en";
}
