import { municipalitiesBySlug } from "@sustainability/tenants";

import type { Tenant } from "./schema";

/**
 * CBS gemeentecode of a tenant: searches and woningen stay within this gemeente. Null for the default tenant (dev
 * only), which searches all of the Netherlands.
 */
export const gemeentecodeOf = (tenant: Tenant) => municipalitiesBySlug.get(tenant.slug)?.gemeentecode ?? null;
