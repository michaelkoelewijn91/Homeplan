import type { AppTenantConfig, BaseTenant, ThemeColors } from "./schema";

/** The apps that read tenant settings from a municipality file. */
export const apps = ["homeplan", "ecoscope"] as const;
export type App = (typeof apps)[number];

/**
 * All configuration of one municipality, for every app.
 *
 * - Root level: what every app shows the same (logo, favicon, house style, energy desk, footer, consent).
 *   Assets live in packages/tenants/assets/<slug>/ and are served at /tenants/<slug>/ (see `tenantAssets()`).
 * - `homeplan` / `ecoscope`: that app's own settings (hosts, name, meta, app-only fields); leave one out and the
 *   municipality is not offered in that app.
 *
 * `createDefineTenant` merges: the app's default tenant → the root level → the app's section.
 */
export type Municipality = {
  slug: string;
  /** display name, e.g. "Kaag en Braassem" */
  name: string;
  /** CBS gemeentecode without "GM", e.g. "0627"; Ecoscope's energielabel import selects the panden within this gemeente */
  gemeentecode: string;
  brand: Pick<BaseTenant["brand"], "logo" | "favicon">;
  /** colours not listed (danger, notice) keep the default theme */
  theme: { colors: Partial<ThemeColors>; fonts: BaseTenant["theme"]["fonts"] };
  copy: Partial<BaseTenant["copy"]>;
} & { [A in App]?: AppTenantConfig };
