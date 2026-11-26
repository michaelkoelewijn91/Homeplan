import { createPlanModel, type PlanModel } from "@sustainability/homescan";
import { useRouteLoaderData } from "react-router";

import type { loader as rootLoader } from "~/root";
import { defaultTenant } from "./default";
import type { Tenant } from "./schema";

/** The current tenant (from the root loader); falls back to the default tenant, e.g. in the error boundary. */
export function useTenant(): Tenant {
  return useRouteLoaderData<typeof rootLoader>("root")?.tenant ?? defaultTenant;
}

const models = new WeakMap<Tenant, PlanModel>();

function planModelFor(tenant: Tenant): PlanModel {
  let model = models.get(tenant);
  if (!model) {
    model = createPlanModel({
      calc: tenant.calc,
      steps: tenant.steps,
      schemes: tenant.schemes,
      inputDefaults: tenant.inputDefaults,
      packages: tenant.packages,
    });
    models.set(tenant, model);
  }
  return model;
}

/** Prices, defaults, steps and the calculation for the current tenant. */
export function usePlanModel(): PlanModel {
  return planModelFor(useTenant());
}

/** `:root` custom properties for the tenant theme; they override the defaults in app/app.css. */
export { themeCss } from "@sustainability/tenants";
