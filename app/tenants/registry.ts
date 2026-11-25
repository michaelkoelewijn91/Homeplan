import kaagEnBraassem from "./configs/kaag-en-braassem";
import waddinxveen from "./configs/waddinxveen";
import zoeterwoude from "./configs/zoeterwoude";
import { defaultTenant } from "./default";
import type { Tenant } from "./schema";

/** All tenants. Add a municipality by creating app/tenants/configs/<slug>.ts and listing it here. */
export const tenants: Tenant[] = [defaultTenant, kaagEnBraassem, waddinxveen, zoeterwoude];

export const tenantsBySlug = new Map(tenants.map((t) => [t.slug, t]));

export const tenantsByHost = new Map(tenants.flatMap((t) => t.hosts.map((host) => [host.toLowerCase(), t] as const)));

/** Fails fast at startup when two tenants claim the same host or slug. */
export function registryProblems(): string[] {
  const problems: string[] = [];
  if (tenantsBySlug.size !== tenants.length) problems.push("Twee tenants hebben dezelfde slug.");
  const hosts = tenants.flatMap((t) => t.hosts.map((h) => h.toLowerCase()));
  if (new Set(hosts).size !== hosts.length) problems.push("Twee tenants claimen dezelfde host.");
  return problems;
}
