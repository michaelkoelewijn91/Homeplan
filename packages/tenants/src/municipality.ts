import type { BaseTenant, ThemeColors } from "./schema";

/**
 * What every app shows the same for a municipality: logo, favicon, house style, energy desk and footer.
 * Assets live in packages/tenants/assets/<slug>/ and are served at /tenants/<slug>/ (see `tenantAssets()`).
 * `createDefineTenant` merges it between the app's default tenant and the app's own tenant file (same slug).
 */
export type Municipality = {
  slug: string;
  /** display name, e.g. "Kaag en Braassem" */
  name: string;
  brand: Pick<BaseTenant["brand"], "logo" | "favicon">;
  /** colours not listed (danger, notice) keep the default theme */
  theme: { colors: Partial<ThemeColors>; fonts: BaseTenant["theme"]["fonts"] };
  copy: Partial<BaseTenant["copy"]>;
};
