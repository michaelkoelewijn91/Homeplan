import { useLocation, useRouteLoaderData } from "react-router";

import { formatFor, type Format } from "~/lib/format";
import type { loader as rootLoader } from "~/root";
import { localeFromPath, type Locale } from "./config";
import { pickLocalized, type Localized } from "./localized";
import { messages, type Messages } from "./messages";

/**
 * The current locale, from the root loader. When the root loader failed (error boundary) it falls back
 * to the URL, so a 404 under /en still renders in English.
 */
export function useLocale(): Locale {
  const fromLoader = useRouteLoaderData<typeof rootLoader>("root")?.locale;
  const { pathname } = useLocation();
  return fromLoader ?? localeFromPath(pathname);
}

/** UI text for the current locale: `const t = useT(); t.common.back`. */
export function useT(): Messages {
  return messages[useLocale()];
}

/** Number, date and list formatters for the current locale. */
export function useFormat(): Format {
  return formatFor(useLocale());
}

/** Picks the current locale from a tenant text (`string` or `{ nl, en }`), falling back to Dutch. */
export function useLocalized(): (value: Localized) => string {
  const locale = useLocale();
  return (value) => pickLocalized(value, locale);
}
