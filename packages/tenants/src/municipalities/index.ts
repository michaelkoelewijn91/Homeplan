import type { App, Municipality } from "../municipality";
import type { AppTenantConfig } from "../schema";
import { kaagEnBraassem } from "./kaag-en-braassem";
import { waddinxveen } from "./waddinxveen";
import { zoeterwoude } from "./zoeterwoude";

/** All municipalities. Add one by creating municipalities/<slug>.ts and listing it here. */
export const municipalities: Municipality[] = [kaagEnBraassem, waddinxveen, zoeterwoude];

export const municipalitiesBySlug = new Map(municipalities.map((m) => [m.slug, m]));

/** One app's settings for every municipality that offers it, with the slug; pass each to the app's `defineTenant`. */
export function appTenantConfigs(app: App): (AppTenantConfig & { slug: string })[] {
  return municipalities.flatMap((m) => {
    const config = m[app];
    return config ? [{ ...config, slug: m.slug }] : [];
  });
}
