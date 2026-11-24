import { Link, useLocation, useRouteLoaderData } from "react-router";

import { localePath } from "~/i18n/config";
import { useLocale, useT } from "~/i18n/context";
import type { loader as rootLoader } from "~/root";
import { useTenant } from "~/tenants/context";

/**
 * Links to the planner in the tenant's other languages. Same route, so the answers stay filled in.
 * Hidden in the static export and for tenants with one language.
 */
export function LocaleSwitch() {
  const enabled = useRouteLoaderData<typeof rootLoader>("root")?.localeSwitch ?? false;
  const { locales } = useTenant();
  const current = useLocale();
  const t = useT();
  // Keeps ?tenant= while previewing in dev.
  const { search } = useLocation();
  if (!enabled) return null;

  return (
    <nav aria-label={t.common.language} className="flex items-center rounded-full border border-line p-0.5 text-xs font-semibold">
      {locales.map((locale) =>
        locale === current ? (
          <span key={locale} aria-current="true" className="rounded-full bg-ink px-2.5 py-1.5 text-white uppercase">
            <span aria-hidden>{locale}</span>
            <span className="sr-only">{t.common.languageName[locale]}</span>
          </span>
        ) : (
          <Link
            key={locale}
            to={{ pathname: localePath(locale), search }}
            lang={locale}
            hrefLang={locale}
            preventScrollReset
            className="rounded-full px-2.5 py-1.5 text-muted-strong uppercase transition hover:text-ink focus-visible:outline-2 focus-visible:outline-brand"
          >
            <span aria-hidden>{locale}</span>
            <span className="sr-only">{t.common.languageName[locale]}</span>
          </Link>
        ),
      )}
    </nav>
  );
}
