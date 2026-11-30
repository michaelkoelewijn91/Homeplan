import type { App, Municipality } from "../municipality";
import type { AppTenantConfig } from "../schema";
import { hillegom } from "./hillegom";
import { kaagEnBraassem } from "./kaag-en-braassem";
import { waddinxveen } from "./waddinxveen";

/** All municipalities. Add one by creating municipalities/<slug>.ts and listing it here. */
export const municipalities: Municipality[] = [hillegom, kaagEnBraassem, waddinxveen];

export const municipalitiesBySlug = new Map(municipalities.map((m) => [m.slug, m]));

/** One app's settings for every municipality that offers it, with the slug; pass each to the app's `defineTenant`. */
export function appTenantConfigs(app: App): (AppTenantConfig & { slug: string })[] {
  return municipalities.flatMap((m) => {
    const config = m[app];
    return config ? [{ ...config, slug: m.slug }] : [];
  });
}
