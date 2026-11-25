import { createDefineTenant } from "@sustainability/tenants";

import { defaultTenant } from "./default";
import { tenantSchema } from "./schema";

export { deepMerge } from "@sustainability/tenants";

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Every number in the calc config must be finite and non-negative. Returns the offending paths. */
export function invalidCalcNumbers(value: unknown, path = "calc"): string[] {
  if (typeof value === "number") return Number.isFinite(value) && value >= 0 ? [] : [path];
  if (Array.isArray(value)) return value.flatMap((v, i) => invalidCalcNumbers(v, `${path}[${i}]`));
  if (isPlainObject(value)) return Object.entries(value).flatMap(([k, v]) => invalidCalcNumbers(v, `${path}.${k}`));
  return [];
}

/** Builds a full, validated tenant from a municipality override. Throws with a readable message when invalid. */
export const defineTenant = createDefineTenant(tenantSchema, defaultTenant, (t) =>
  invalidCalcNumbers(t.calc).map((p) => `${p}: moet een getal ≥ 0 zijn`),
);
