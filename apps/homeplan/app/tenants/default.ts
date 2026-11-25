import { defaultTheme } from "@sustainability/tenants";

import { defaultCalc } from "~/config/calculation";
import { defaultPackages } from "~/forms/building";
import { optionalSteps } from "~/forms/home-plan";
import { tenantSchema, type Tenant } from "./schema";

/**
 * The base product ("Homeplan"). Every municipality is an override on top of this,
 * so anything added here automatically becomes the default for all tenants.
 */
export const defaultTenant: Tenant = tenantSchema.parse({
  slug: "default",
  hosts: [],
  locales: ["nl", "en"],

  brand: {
    name: "Homeplan",
    logo: null,
    showName: true,
    favicon: "/favicon.ico",
    poweredBy: false,
  },

  meta: {
    title: { nl: "Homeplan — je woning verduurzamen", en: "Homeplan — make your home more sustainable" },
    description: {
      nl: "Bereken in een paar stappen wat zonnepanelen, een thuisbatterij, thuis laden en een warmtepomp je opleveren.",
      en: "Work out in a few steps what solar panels, a home battery, home charging and a heat pump save you.",
    },
    ogImage: null,
  },

  theme: { ...defaultTheme, houseColor: "#f3d79a" },

  copy: {
    homeIntro: null,
    wozHint: {
      nl: "Staat op de WOZ-beschikking van je gemeente.",
      en: "Shown on the WOZ assessment (WOZ-beschikking) from your municipality.",
    },
    disclaimer: null,
    help: null,
    footer: { text: null, links: [] },
    consent: { terms: null, privacy: null },
  },

  steps: [...optionalSteps],
  packages: defaultPackages,
  calc: defaultCalc,
  inputDefaults: {},
  schemes: [],
});
