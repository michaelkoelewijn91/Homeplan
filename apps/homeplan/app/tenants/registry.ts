import { appTenantConfigs, createRegistry } from "@sustainability/tenants";

import { defineTenant } from "./define";
import { defaultTenant } from "./default";
import type { Tenant } from "./schema";

/**
 * All tenants: the default plus every municipality with a `homeplan` section in
 * @sustainability/tenants (packages/tenants/src/municipalities/<slug>.ts).
 */
export const registry = createRegistry<Tenant>([defaultTenant, ...appTenantConfigs("homeplan").map(defineTenant)]);

export const { tenants, bySlug: tenantsBySlug, byHost: tenantsByHost, problems: registryProblems } = registry;
