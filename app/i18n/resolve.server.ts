import { data, redirect } from "react-router";

import type { Tenant } from "~/tenants/schema";
import { defaultLocale, isLocale, localePath, type Locale } from "./config";

/**
 * Picks the locale for a request:
 * 1. `LOCALE=<locale>` env forces one (static export of a single language).
 * 2. The `:lang` path segment: none = Dutch, `en` = English.
 * `/nl` redirects to `/`; an unknown segment or a locale the tenant has switched off is a 404.
 */
export function resolveLocale(request: Request, lang: string | undefined, tenant: Tenant): Locale {
  const forced = process.env.LOCALE;
  if (forced) {
    if (!isLocale(forced)) throw new Error(`LOCALE="${forced}" is not one of the supported locales.`);
    return forced;
  }

  if (lang === undefined) return defaultLocale;
  if (lang === defaultLocale) throw redirect(localePath(defaultLocale) + new URL(request.url).search);
  if (!isLocale(lang) || !tenant.locales.includes(lang)) throw data("Not found", { status: 404 });
  return lang;
}
