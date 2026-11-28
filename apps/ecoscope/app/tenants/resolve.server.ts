import { createTenantResolver } from "@sustainability/tenants/server";
import { data } from "react-router";

import { registry } from "./registry";
import type { Tenant } from "./schema";

const resolve = createTenantResolver(registry);

/** Picks the tenant for a request (env, `?tenant=` in dev, hostname; see @sustainability/tenants/server); 404 when unknown. */
export function resolveTenant(request: Request): Tenant {
  const tenant = resolve(request);
  if (!tenant) throw data("Onbekende gemeente", { status: 404 });
  return tenant;
}
