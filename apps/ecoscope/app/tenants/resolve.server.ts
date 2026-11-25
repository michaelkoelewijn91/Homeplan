import { resolveTenant as resolve } from "@sustainability/tenants";
import { data } from "react-router";

import { registry, registryProblems } from "./registry";
import type { Tenant } from "./schema";

const problems = registryProblems();
if (problems.length) throw new Error(`Tenant registry: ${problems.join(" ")}`);

/**
 * Picks the tenant for a request: `TENANT` env, `?tenant=<slug>` in dev, the hostname
 * (`<slug>.localhost`, `<slug>.<BASE_DOMAIN>`), then `DEFAULT_TENANT` (the default tenant in dev); otherwise 404.
 */
export function resolveTenant(request: Request): Tenant {
  const tenant = resolve(request, registry, {
    forced: process.env.TENANT,
    dev: import.meta.env.DEV,
    baseDomain: process.env.BASE_DOMAIN,
    fallback: process.env.DEFAULT_TENANT || (import.meta.env.DEV ? "default" : undefined),
    trustForwardedHost: process.env.TRUST_FORWARDED_HOST === "1",
  });
  if (!tenant) throw data("Onbekende gemeente", { status: 404 });
  return tenant;
}
