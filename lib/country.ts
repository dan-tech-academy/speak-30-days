/** The environment values that decide the visitor's country. */
export type CountryEnv = { APP_ENV?: string; DEV_COUNTRY?: string };

const COUNTRY_CODE = /^[A-Z]{2}$/;
// Cloudflare sends XX when it cannot tell the country and T1 for Tor exit nodes.
const UNKNOWN_COUNTRIES = new Set(["XX", "T1"]);

function normalizeCountry(value: string | null | undefined): string | null {
  const code = value?.trim().toUpperCase() ?? "";
  return COUNTRY_CODE.test(code) && !UNKNOWN_COUNTRIES.has(code) ? code : null;
}

/**
 * The visitor's country as an ISO 3166-1 alpha-2 code, from the `cf-ipcountry` header Cloudflare adds
 * to every request; null when it is unknown. In development, where no such header arrives, DEV_COUNTRY
 * stands in for it.
 */
export function requestCountry(headers: Headers, source: CountryEnv): string | null {
  if (source.APP_ENV === "development" && source.DEV_COUNTRY?.trim()) return normalizeCountry(source.DEV_COUNTRY);
  return normalizeCountry(headers.get("cf-ipcountry"));
}

/** VietQR is offered and accepted only for visitors in Vietnam; everyone else pays by card. */
export function vietQrAvailable(country: string | null): boolean {
  return country === "VN";
}
