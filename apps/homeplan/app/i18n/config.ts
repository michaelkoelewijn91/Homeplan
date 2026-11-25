export const locales = ["nl", "en"] as const;
export type Locale = (typeof locales)[number];

/** Served at `/`; every other locale lives under `/<locale>`. */
export const defaultLocale: Locale = "nl";

/** BCP 47 tag for Intl formatting per locale. */
export const intlLocale: Record<Locale, string> = { nl: "nl-NL", en: "en-GB" };

export const isLocale = (value: unknown): value is Locale => locales.includes(value as Locale);

/** Path of the planner in a locale: "/" for the default locale, "/en" for English. */
export const localePath = (locale: Locale) => (locale === defaultLocale ? "/" : `/${locale}`);

/** Locale from a URL path ("/en/…" → "en"), the default locale otherwise. */
export function localeFromPath(pathname: string): Locale {
  const segment = pathname.split("/")[1];
  return isLocale(segment) ? segment : defaultLocale;
}
