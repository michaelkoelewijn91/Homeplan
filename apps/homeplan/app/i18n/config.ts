import { defaultLocale, isLocale, type Locale } from "@sustainability/tenants";

// The locale list is shared with the tenant schema, so it lives in the tenants package.
export { defaultLocale, isLocale, locales, type Locale } from "@sustainability/tenants";

/** BCP 47 tag for Intl formatting per locale. */
export const intlLocale: Record<Locale, string> = { nl: "nl-NL", en: "en-GB" };

/** Path of the planner in a locale: "/" for the default locale, "/en" for English. */
export const localePath = (locale: Locale) => (locale === defaultLocale ? "/" : `/${locale}`);

/** Locale from a URL path ("/en/…" → "en"), the default locale otherwise. */
export function localeFromPath(pathname: string): Locale {
  const segment = pathname.split("/")[1];
  return isLocale(segment) ? segment : defaultLocale;
}
