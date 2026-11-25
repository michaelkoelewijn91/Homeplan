import { createRegistry } from "@sustainability/tenants";

import kaagEnBraassem from "./configs/kaag-en-braassem";
import waddinxveen from "./configs/waddinxveen";
import zoeterwoude from "./configs/zoeterwoude";
import { defaultTenant } from "./default";
import type { Tenant } from "./schema";

/** All tenants. Add a municipality by creating app/tenants/configs/<slug>.ts and listing it here. */
export const registry = createRegistry<Tenant>([defaultTenant, kaagEnBraassem, waddinxveen, zoeterwoude]);

export const { tenants, bySlug: tenantsBySlug, byHost: tenantsByHost, problems: registryProblems } = registry;
