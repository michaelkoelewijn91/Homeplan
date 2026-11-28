/// <reference types="vite/client" />
import type { TenantRegistry } from "./registry";
import { resolveTenant } from "./resolve";
import type { BaseTenant } from "./schema";

/**
 * Request → tenant for an app, configured from its env (throws at startup when the registry has problems):
 * 1. `TENANT=<slug>` env forces one tenant (single-tenant deploys, static export).
 * 2. In development, `?tenant=<slug>` switches tenant for previewing.
 * 3. The request hostname is matched: first the explicit `hosts` of each tenant, then the
 *    `<slug>.<BASE_DOMAIN>` convention (`BASE_DOMAIN` and `www.BASE_DOMAIN` give the default tenant).
 * 4. Unknown host: `DEFAULT_TENANT=<slug>` env if set, the default tenant in dev, otherwise `null` (the app answers 404).
 */
export function createTenantResolver<T extends BaseTenant>(registry: TenantRegistry<T>) {
  const problems = registry.problems();
  if (problems.length) throw new Error(`Tenant registry: ${problems.join(" ")}`);

  return (request: Request): T | null =>
    resolveTenant(request, registry, {
      forced: process.env.TENANT,
      dev: import.meta.env.DEV,
      baseDomain: process.env.BASE_DOMAIN,
      fallback: process.env.DEFAULT_TENANT || (import.meta.env.DEV ? "default" : undefined),
      trustForwardedHost: process.env.TRUST_FORWARDED_HOST === "1",
    });
}
