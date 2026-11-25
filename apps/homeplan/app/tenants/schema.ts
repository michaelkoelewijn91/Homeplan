import {
  baseTenantSchema,
  copySchema,
  hex,
  requiredText,
  text,
  themeSchema,
  url,
  type TenantOverride as BaseTenantOverride,
} from "@sustainability/tenants";
import { z } from "zod";

import type { CalcConfig } from "~/config/calculation";
import { packageSchema } from "~/forms/building";
import { homePlanSchema, measureKeys, optionalSteps } from "~/forms/home-plan";

const schemeSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["subsidy", "loan"]),
  name: requiredText,
  description: text,
  url: url.nullable(),
  appliesTo: z.enum([...measureKeys, "any"]),
  amount: z.discriminatedUnion("type", [
    z.object({ type: z.literal("fixed"), value: z.number().nonnegative() }),
    z.object({ type: z.literal("percentage"), value: z.number().min(0).max(100), max: z.number().nonnegative().nullable() }),
  ]),
});

/** Homeplan tenant: the shared base (brand, meta, theme, copy) plus the planner's own settings. */
export const tenantSchema = baseTenantSchema
  .extend({
    theme: themeSchema.extend({
      /** colour of the user's own home in the 3D scene (everything else is white clay); a soft pastel works best */
      houseColor: hex,
    }),

    copy: copySchema.extend({
      /** replaces the intro on the first step; null = standard text */
      homeIntro: text.nullable(),
      wozHint: text,
      /** extra sentence after the standard disclaimer on the overview */
      disclaimer: text.nullable(),
    }),

    /** energy measures that are available (solar, battery, heatPump, ev); the scan steps are always on */
    steps: z.array(z.enum(optionalSteps)),

    /** improvement packages; arrays replace the default, so a municipality lists all packages it wants */
    packages: z.array(packageSchema).min(1),

    /** full calc config after merging; numbers are checked in define.ts */
    calc: z.custom<CalcConfig>((v) => typeof v === "object" && v !== null),

    /** starting values for the form (e.g. a typical home type or WOZ value in this municipality) */
    inputDefaults: homePlanSchema.partial(),

    /** municipal subsidies and loans */
    schemes: z.array(schemeSchema),
  })
  .superRefine((t, ctx) => {
    if (t.steps.includes("battery") && !t.steps.includes("solar")) {
      ctx.addIssue({ code: "custom", path: ["steps"], message: "De batterijstap heeft de zonnepanelenstap nodig." });
    }
    const ids = t.schemes.map((s) => s.id);
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({ code: "custom", path: ["schemes"], message: "Regeling-id's moeten uniek zijn." });
    }
    const packageIds = t.packages.map((p) => p.id);
    if (new Set(packageIds).size !== packageIds.length) {
      ctx.addIssue({ code: "custom", path: ["packages"], message: "Pakket-id's moeten uniek zijn." });
    }
    const stepOf = { solar: "solar", battery: "battery", hp: "heatPump", ev: "ev" } as const;
    t.packages.forEach((p, index) => {
      for (const key of [...p.required, ...p.optional]) {
        const step = stepOf[key as keyof typeof stepOf];
        if (step && !t.steps.includes(step)) {
          ctx.addIssue({ code: "custom", path: ["packages", index], message: `Pakket "${p.id}" noemt "${key}", maar die maatregel staat uit in steps.` });
        }
      }
    });
  });

export type Tenant = z.infer<typeof tenantSchema>;

/** What a municipality file provides: only what differs from the default tenant (arrays replace). */
export type TenantOverride = BaseTenantOverride<Tenant>;
