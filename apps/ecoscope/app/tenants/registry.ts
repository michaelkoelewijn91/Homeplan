import { appTenantConfigs, createRegistry } from "@sustainability/tenants";

import { defineTenant } from "./define";
import { defaultTenant } from "./default";
import type { Tenant } from "./schema";

/**
 * All tenants: the default plus every municipality with an `ecoscope` section in
 * @sustainability/tenants (packages/tenants/src/municipalities/<slug>.ts).
 */
export const registry = createRegistry<Tenant>([defaultTenant, ...appTenantConfigs("ecoscope").map(defineTenant)]);

export const { tenants, problems: registryProblems } = registry;
