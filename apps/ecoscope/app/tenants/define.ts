import { createDefineTenant } from "@sustainability/tenants";

import { defaultTenant } from "./default";
import { tenantSchema } from "./schema";

/** Builds a full tenant: default → shared municipality (same slug, from @sustainability/tenants) → override. */
export const defineTenant = createDefineTenant(tenantSchema, defaultTenant);
