import type { TenantRegistry } from "./registry";
import type { BaseTenant } from "./schema";

export type ResolveOptions = {
  /** `TENANT` env: forces one tenant (single-tenant deploys, static export) */
  forced?: string;
  /** development mode: `?tenant=<slug>` switches tenant */
  dev?: boolean;
  /** `BASE_DOMAIN` env: `<slug>.<baseDomain>` serves that tenant */
  baseDomain?: string;
  /** slug for an unknown host (`DEFAULT_TENANT` env, or "default" in dev) */
  fallback?: string;
  /** `TRUST_FORWARDED_HOST=1`: read `x-forwarded-host` (only behind a trusted proxy) */
  trustForwardedHost?: boolean;
};

/**
 * Hostname of the request, lowercased and without port. On Cloudflare the URL host is the real one;
 * `x-forwarded-host` can be set by any client, so it is only used behind a trusted proxy.
 */
export function requestHost(request: Request, trustForwardedHost = false): string {
  const forwarded = trustForwardedHost ? request.headers.get("x-forwarded-host") : null;
  return (forwarded ?? new URL(request.url).host).split(",")[0].trim().toLowerCase().replace(/:\d+$/, "");
}

/**
 * Picks the tenant for a request; `null` means not found (the app answers 404):
 * 1. `forced` slug.
 * 2. In development, `?tenant=<slug>`.
 * 3. The request hostname: explicit `hosts` first, then `<slug>.<baseDomain>`.
 * 4. Unknown host: the `fallback` slug.
 */
export function resolveTenant<T extends BaseTenant>(
  request: Request,
  registry: TenantRegistry<T>,
  options: ResolveOptions = {},
): T | null {
  const bySlug = (slug: string) => registry.bySlug.get(slug) ?? null;
  if (options.forced) return bySlug(options.forced);

  if (options.dev) {
    const param = new URL(request.url).searchParams.get("tenant");
    if (param) return bySlug(param);
  }

  const match = registry.forHost(requestHost(request, options.trustForwardedHost), options.baseDomain);
  if (match) return match;

  return options.fallback ? bySlug(options.fallback) : null;
}
