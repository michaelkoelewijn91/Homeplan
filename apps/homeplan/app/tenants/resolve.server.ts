import { resolveTenant as resolve } from "@sustainability/tenants";
import { data } from "react-router";

import { registry, registryProblems } from "./registry";
import type { Tenant } from "./schema";

const problems = registryProblems();
if (problems.length) throw new Error(`Tenant registry: ${problems.join(" ")}`);

/**
 * Picks the tenant for a request (logic in @sustainability/tenants):
 * 1. `TENANT=<slug>` env forces one tenant (single-tenant deploys, static export).
 * 2. In development, `?tenant=<slug>` switches tenant for previewing.
 * 3. The request hostname is matched: first the explicit `hosts` of each tenant, then the
 *    `<slug>.<BASE_DOMAIN>` convention (`BASE_DOMAIN` and `www.BASE_DOMAIN` give the default tenant).
 * 4. Unknown host: `DEFAULT_TENANT=<slug>` env if set, the default tenant in dev, otherwise 404.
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

/** Explicit `hosts` first, then `<slug>.<baseDomain>`; `baseDomain` itself (and `www.`) is the default tenant. */
export const tenantForHost = registry.forHost;
