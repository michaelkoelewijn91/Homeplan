import { baseTenantSchema, type BaseTenant, type TenantOverride as BaseTenantOverride } from "@sustainability/tenants";

/** Ecoscope has no tenant fields of its own (yet): the shared base is the whole schema. */
export const tenantSchema = baseTenantSchema;
export type Tenant = BaseTenant;
export type TenantOverride = BaseTenantOverride<Tenant>;
