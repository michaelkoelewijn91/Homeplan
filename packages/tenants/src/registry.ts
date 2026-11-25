import type { BaseTenant } from "./schema";

export type TenantRegistry<T extends BaseTenant> = ReturnType<typeof createRegistry<T>>;

/** Lookups over all tenants of an app. The tenant with slug "default" is the base product. */
export function createRegistry<T extends BaseTenant>(tenants: T[]) {
  const bySlug = new Map(tenants.map((t) => [t.slug, t]));
  const byHost = new Map(tenants.flatMap((t) => t.hosts.map((host) => [host.toLowerCase(), t] as const)));

  /** Two tenants with the same host or slug; check this at startup. */
  function problems(): string[] {
    const list: string[] = [];
    if (bySlug.size !== tenants.length) list.push("Twee tenants hebben dezelfde slug.");
    const hosts = tenants.flatMap((t) => t.hosts.map((h) => h.toLowerCase()));
    if (new Set(hosts).size !== hosts.length) list.push("Twee tenants claimen dezelfde host.");
    return list;
  }

  /** Explicit `hosts` first, then `<slug>.<baseDomain>`; `baseDomain` itself (and `www.`) is the default tenant. */
  function forHost(host: string, baseDomain?: string): T | undefined {
    const explicit = byHost.get(host);
    if (explicit) return explicit;

    const base = baseDomain?.trim().toLowerCase();
    if (!base) return undefined;
    if (host === base || host === `www.${base}`) return bySlug.get("default");
    if (!host.endsWith(`.${base}`)) return undefined;
    const slug = host.slice(0, -base.length - 1);
    return slug.includes(".") ? undefined : bySlug.get(slug);
  }

  return { tenants, bySlug, byHost, problems, forHost };
}
