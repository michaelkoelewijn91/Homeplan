import { locales } from "~/i18n/config";
import { hasLocale, type Localized } from "~/i18n/localized";
import type { Tenant } from "./schema";

/** Every translatable text of a tenant, with its path. The brand name is a name and is not translated. */
function texts(t: Tenant): [string, Localized][] {
  const list: [string, Localized | null | undefined][] = [
    ["brand.logo.alt", t.brand.logo?.alt],
    ["meta.title", t.meta.title],
    ["meta.description", t.meta.description],
    ["copy.homeIntro", t.copy.homeIntro],
    ["copy.wozHint", t.copy.wozHint],
    ["copy.disclaimer", t.copy.disclaimer],
    ["copy.help.title", t.copy.help?.title],
    ["copy.help.text", t.copy.help?.text],
    ["copy.help.link.label", t.copy.help?.link.label],
    ["copy.footer.text", t.copy.footer.text],
    ...t.copy.footer.links.map((l, i): [string, Localized] => [`copy.footer.links[${i}].label`, l.label]),
    ...t.schemes.flatMap((s, i): [string, Localized][] => [
      [`schemes[${i}].name`, s.name],
      [`schemes[${i}].description`, s.description],
    ]),
    ...t.packages.flatMap((p, i): [string, Localized][] => [
      [`packages[${i}].name`, p.name],
      [`packages[${i}].description`, p.description],
    ]),
  ];
  return list.filter((entry): entry is [string, Localized] => entry[1] != null && entry[1] !== "");
}

/** Texts without a translation for one of the tenant's locales (they show in Dutch), as "path (locale)". */
export function missingTranslations(tenant: Tenant): string[] {
  return locales
    .filter((locale) => tenant.locales.includes(locale))
    .flatMap((locale) => texts(tenant).filter(([, value]) => !hasLocale(value, locale)).map(([path]) => `${path} (${locale})`));
}
