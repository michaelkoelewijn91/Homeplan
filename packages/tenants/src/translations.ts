import { hasLocale, locales, type Localized } from "./i18n";
import type { BaseTenant } from "./schema";

export type TextEntry = [path: string, value: Localized | null | undefined];

/** Every translatable base text of a tenant, with its path. The brand name is a name and is not translated. */
function baseTexts(t: BaseTenant): TextEntry[] {
  return [
    ["brand.logo.alt", t.brand.logo?.alt],
    ["meta.title", t.meta.title],
    ["meta.description", t.meta.description],
    ["copy.help.title", t.copy.help?.title],
    ["copy.help.text", t.copy.help?.text],
    ["copy.help.link.label", t.copy.help?.link.label],
    ["copy.footer.text", t.copy.footer.text],
    ...t.copy.footer.links.map((l, i): TextEntry => [`copy.footer.links[${i}].label`, l.label]),
  ];
}

/**
 * Texts without a translation for one of the tenant's locales (they show in Dutch), as "path (locale)".
 * `extraTexts` adds the app's own translatable fields.
 */
export function missingTranslations(tenant: BaseTenant, extraTexts: TextEntry[] = []): string[] {
  const texts = [...baseTexts(tenant), ...extraTexts].filter(
    (entry): entry is [string, Localized] => entry[1] != null && entry[1] !== "",
  );
  return locales
    .filter((locale) => tenant.locales.includes(locale))
    .flatMap((locale) => texts.filter(([, value]) => !hasLocale(value, locale)).map(([path]) => `${path} (${locale})`));
}
