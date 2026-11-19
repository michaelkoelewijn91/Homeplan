import { data } from "react-router";

import { registryProblems, tenantsByHost, tenantsBySlug } from "./registry";
import type { Tenant } from "./schema";

const problems = registryProblems();
if (problems.length) throw new Error(`Tenant registry: ${problems.join(" ")}`);

/**
 * Picks the tenant for a request:
 * 1. `TENANT=<slug>` env forces one tenant (single-tenant deploys, static export).
 * 2. In development, `?tenant=<slug>` switches tenant for previewing.
 * 3. The request hostname (x-forwarded-host behind a proxy) is looked up in the registry.
 * 4. Unknown host: `DEFAULT_TENANT=<slug>` env if set, the default tenant in dev, otherwise 404.
 */
export function resolveTenant(request: Request): Tenant {
  const forced = process.env.TENANT;
  if (forced) return bySlug(forced);

  const url = new URL(request.url);
  if (import.meta.env.DEV) {
    const param = url.searchParams.get("tenant");
    if (param) return bySlug(param);
  }

  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? url.host)
    .split(",")[0]
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, "");
  const match = tenantsByHost.get(host);
  if (match) return match;

  const fallback = process.env.DEFAULT_TENANT ?? (import.meta.env.DEV ? "default" : undefined);
  if (fallback) return bySlug(fallback);
  throw data("Onbekende gemeente", { status: 404 });
}

function bySlug(slug: string): Tenant {
  const tenant = tenantsBySlug.get(slug);
  if (!tenant) throw data(`Onbekende tenant "${slug}"`, { status: 404 });
  return tenant;
}
