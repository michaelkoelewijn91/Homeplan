import { z } from "zod";

export const locales = ["nl", "en"] as const;
export type Locale = (typeof locales)[number];

/** Served at `/`; every other locale lives under `/<locale>`. Always on for every tenant. */
export const defaultLocale: Locale = "nl";

export const isLocale = (value: unknown): value is Locale => locales.includes(value as Locale);

/**
 * Tenant text: a plain string (Dutch) or one text per locale. Dutch is required; a missing locale
 * falls back to Dutch.
 */
export const localized = <T extends z.ZodString>(text: T) =>
  z.union([text, z.strictObject({ nl: text, en: text.optional() })]);

export type Localized = string | { nl: string; en?: string };

export function pickLocalized(value: Localized, locale: Locale): string {
  if (typeof value === "string") return value;
  return value[locale] || value.nl;
}

/** True for `{ nl, en? }`: merged as one value, so a tenant's `{ nl }` never picks up the default tenant's `en`. */
export function isLocalizedObject(value: unknown): value is Exclude<Localized, string> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const keys = Object.keys(value);
  return keys.includes(defaultLocale) && keys.every((key) => locales.includes(key as Locale));
}

/** False when the text has no translation for this locale (it then shows the Dutch text). */
export const hasLocale = (value: Localized, locale: Locale) =>
  locale === defaultLocale || (typeof value === "object" && !!value[locale]);
