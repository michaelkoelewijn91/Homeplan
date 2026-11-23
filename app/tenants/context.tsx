import { useRouteLoaderData } from "react-router";

import { createPlanModel, type PlanModel } from "~/forms/home-plan";
import type { loader as rootLoader } from "~/root";
import { defaultTenant } from "./default";
import type { Tenant } from "./schema";

/** The current tenant (from the root loader); falls back to the default tenant, e.g. in the error boundary. */
export function useTenant(): Tenant {
  return useRouteLoaderData<typeof rootLoader>("root")?.tenant ?? defaultTenant;
}

const models = new WeakMap<Tenant, PlanModel>();

export function planModelFor(tenant: Tenant): PlanModel {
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
export function themeCss(tenant: Tenant): string {
  const c = tenant.theme.colors;
  const vars: Record<string, string> = {
    "--color-ink": c.ink,
    "--color-brand": c.brand,
    "--color-brand-contrast": c.brandContrast,
    "--color-accent": c.accent,
    "--color-accent-contrast": c.accentContrast,
    "--color-surface": c.surface,
    "--color-line": c.line,
    "--color-muted": c.muted,
    "--color-danger": c.danger,
    "--color-notice": c.notice,
    "--color-notice-line": c.noticeLine,
    "--color-notice-ink": c.noticeInk,
    "--font-sans": tenant.theme.fonts.sans,
    "--font-display": tenant.theme.fonts.display,
  };
  // Values are schema-validated (hex colours, font lists); strip "<" anyway so nothing can close the <style> tag.
  const body = Object.entries(vars)
    .map(([k, v]) => `${k}:${v.replace(/[<>{}]/g, "")}`)
    .join(";");
  return `:root{${body}}`;
}
