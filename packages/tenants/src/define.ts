import type { z } from "zod";

import { isLocalizedObject } from "./i18n";
import { municipalitiesBySlug } from "./municipalities";
import type { BaseTenant, TenantOverride } from "./schema";

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Deep merge: objects merge key by key, arrays and primitives from `override` replace `base`.
 * A text per locale (`{ nl, en }`) replaces as a whole, so a tenant's Dutch text never gets the default's English.
 */
export function deepMerge<T>(base: T, override: unknown): T {
  if (!isPlainObject(base) || !isPlainObject(override) || isLocalizedObject(override)) return (override === undefined ? base : override) as T;
  const out: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(override)) {
    if (value === undefined) continue;
    out[key] = key in base ? deepMerge((base as Record<string, unknown>)[key], value) : value;
  }
  return out as T;
}

/**
 * Returns `defineTenant(override)`: deep-merges `base`, then the shared municipality with the same slug
 * (logo, favicon, theme, help, footer, consent), then the app's override; validates it with `schema`
 * plus `extraIssues` (messages like "calc.x: …"), and throws a readable error when invalid.
 */
export function createDefineTenant<T extends BaseTenant>(
  schema: z.ZodType<T>,
  base: T,
  extraIssues: (tenant: T) => string[] = () => [],
): (override: TenantOverride<T>) => T {
  return (override) => {
    const municipality = municipalitiesBySlug.get(override.slug);
    const shared = municipality ? { brand: municipality.brand, theme: municipality.theme, copy: municipality.copy } : {};
    const result = schema.safeParse(deepMerge(deepMerge(base, shared), override));
    const extra = result.success ? extraIssues(result.data) : [];
    if (!result.success || extra.length) {
      const issues = result.success ? extra : result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
      throw new Error(`Ongeldige tenant "${override.slug}":\n  ${issues.join("\n  ")}`);
    }
    return result.data;
  };
}
