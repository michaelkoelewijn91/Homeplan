import { isLocalizedObject } from "~/i18n/localized";
import { defaultTenant } from "./default";
import { tenantSchema, type Tenant, type TenantOverride } from "./schema";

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

/** Every number in the calc config must be finite and non-negative. Returns the offending paths. */
export function invalidCalcNumbers(value: unknown, path = "calc"): string[] {
  if (typeof value === "number") return Number.isFinite(value) && value >= 0 ? [] : [path];
  if (Array.isArray(value)) return value.flatMap((v, i) => invalidCalcNumbers(v, `${path}[${i}]`));
  if (isPlainObject(value)) return Object.entries(value).flatMap(([k, v]) => invalidCalcNumbers(v, `${path}.${k}`));
  return [];
}

/** Builds a full, validated tenant from a municipality override. Throws with a readable message when invalid. */
export function defineTenant(override: TenantOverride): Tenant {
  const merged = deepMerge(defaultTenant, override);
  const result = tenantSchema.safeParse(merged);
  const badNumbers = result.success ? invalidCalcNumbers(result.data.calc) : [];
  if (!result.success || badNumbers.length) {
    const issues = result.success
      ? badNumbers.map((p) => `${p}: moet een getal ≥ 0 zijn`)
      : result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
    throw new Error(`Ongeldige tenant "${override.slug}":\n  ${issues.join("\n  ")}`);
  }
  return result.data;
}
