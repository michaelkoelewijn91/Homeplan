import { pickLocalized, type Localized } from "@sustainability/tenants";
import { useRouteLoaderData } from "react-router";

import type { loader as rootLoader } from "~/root";
import { defaultTenant } from "./default";
import type { Tenant } from "./schema";

/** The current tenant (from the root loader); falls back to the default tenant, e.g. in the error boundary. */
export function useTenant(): Tenant {
  return useRouteLoaderData<typeof rootLoader>("root")?.tenant ?? defaultTenant;
}

/** Ecoscope is Dutch-only for now. */
export const nl = (value: Localized) => pickLocalized(value, "nl");

export { themeCss } from "@sustainability/tenants";
