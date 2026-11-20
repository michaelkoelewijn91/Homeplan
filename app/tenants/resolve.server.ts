import { data } from "react-router";

import { registryProblems, tenantsByHost, tenantsBySlug } from "./registry";
import type { Tenant } from "./schema";

const problems = registryProblems();
if (problems.length) throw new Error(`Tenant registry: ${problems.join(" ")}`);

/**
 * Picks the tenant for a request:
 * 1. `TENANT=<slug>` env forces one tenant (single-tenant deploys, static export).
 * 2. In development, `?tenant=<slug>` switches tenant for previewing.
 * 3. The request hostname is matched: first the explicit `hosts` of each tenant, then the
 *    `<slug>.<BASE_DOMAIN>` convention (`BASE_DOMAIN` and `www.BASE_DOMAIN` give the default tenant).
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

  const match = tenantForHost(requestHost(request), process.env.BASE_DOMAIN);
  if (match) return match;

  const fallback = process.env.DEFAULT_TENANT || (import.meta.env.DEV ? "default" : undefined);
  if (fallback) return bySlug(fallback);
  throw data("Onbekende gemeente", { status: 404 });
}

/**
 * Hostname of the request, lowercased and without port. On Cloudflare the URL host is the real one;
 * `x-forwarded-host` can be set by any client, so it is only used behind a trusted proxy
 * (`TRUST_FORWARDED_HOST=1`).
 */
function requestHost(request: Request): string {
  const forwarded = process.env.TRUST_FORWARDED_HOST === "1" ? request.headers.get("x-forwarded-host") : null;
  return (forwarded ?? new URL(request.url).host).split(",")[0].trim().toLowerCase().replace(/:\d+$/, "");
}

/** Explicit `hosts` first, then `<slug>.<baseDomain>`; `baseDomain` itself (and `www.`) is the default tenant. */
export function tenantForHost(host: string, baseDomain?: string): Tenant | undefined {
  const explicit = tenantsByHost.get(host);
  if (explicit) return explicit;

  const base = baseDomain?.trim().toLowerCase();
  if (!base) return undefined;
  if (host === base || host === `www.${base}`) return tenantsBySlug.get("default");
  if (!host.endsWith(`.${base}`)) return undefined;
  const slug = host.slice(0, -base.length - 1);
  return slug.includes(".") ? undefined : tenantsBySlug.get(slug);
}

function bySlug(slug: string): Tenant {
  const tenant = tenantsBySlug.get(slug);
  if (!tenant) throw data(`Onbekende tenant "${slug}"`, { status: 404 });
  return tenant;
}
