import type { z } from "zod";

import { isLocalizedObject } from "./i18n";
import { municipalitiesBySlug } from "./municipalities";
import type { AppTenantConfig, BaseTenant, TenantOverride } from "./schema";

export const isPlainObject = (v: unknown): v is Record<string, unknown> =>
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

/** Keys in `input` the schema dropped from `output` (zod strips unknown keys), e.g. a typo like `copy.homeIntr`. */
export function unknownKeys(input: unknown, output: unknown, path = ""): string[] {
  if (Array.isArray(input) && Array.isArray(output)) return input.flatMap((v, i) => unknownKeys(v, output[i], `${path}[${i}]`));
  if (!isPlainObject(input) || !isPlainObject(output)) return [];
  return Object.entries(input).flatMap(([key, value]) => {
    const at = path ? `${path}.${key}` : key;
    return key in output ? unknownKeys(value, output[key], at) : [at];
  });
}

/**
 * Returns `defineTenant(override)`: deep-merges `base`, then the shared municipality with the same slug
 * (logo, favicon, theme, help, footer, consent), then the app's override; validates it with `schema`
 * plus `extraIssues` (messages like "calc.x: …"), and throws a readable error when invalid or when it
 * contains keys the schema does not know. `override` is a typed override or a municipality's app section (`appTenantConfigs`).
 */
export function createDefineTenant<T extends BaseTenant>(
  schema: z.ZodType<T>,
  base: T,
  extraIssues: (tenant: T) => string[] = () => [],
): (override: TenantOverride<T> | (AppTenantConfig & { slug: string })) => T {
  return (override) => {
    const municipality = municipalitiesBySlug.get(override.slug);
    const shared = municipality ? { brand: municipality.brand, theme: municipality.theme, copy: municipality.copy } : {};
    const input = deepMerge(deepMerge(base, shared), override);
    const result = schema.safeParse(input);
    const extra = result.success
      ? [...unknownKeys(input, result.data).map((p) => `${p}: onbekende instelling`), ...extraIssues(result.data)]
      : [];
    if (!result.success || extra.length) {
      const issues = result.success ? extra : result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
      throw new Error(`Ongeldige tenant "${override.slug}":\n  ${issues.join("\n  ")}`);
    }
    return result.data;
  };
}
