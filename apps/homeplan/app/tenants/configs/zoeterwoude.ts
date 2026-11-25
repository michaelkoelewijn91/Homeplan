import { defineTenant } from "../define";

/**
 * Gemeente Zoeterwoude: Homeplan-instellingen. Logo, huisstijl, help, footer en links
 * komen uit @sustainability/tenants (packages/tenants/src/municipalities/zoeterwoude.ts).
 */
export default defineTenant({
  slug: "zoeterwoude",
  hosts: ["zoeterwoude.localhost"],

  brand: {
    name: "Energiecheck Zoeterwoude",
    showName: false,
    poweredBy: true,
  },

  meta: {
    title: {
      nl: "Energiecheck Zoeterwoude — bereken wat verduurzamen oplevert",
      en: "Energiecheck Zoeterwoude — see what making your home sustainable saves",
    },
    description: {
      nl: "Bereken wat zonnepanelen, een thuisbatterij en een warmtepomp jouw woning in Zoeterwoude opleveren.",
      en: "Work out what solar panels, a home battery and a heat pump save your home in Zoeterwoude.",
    },
  },

  theme: {
    houseColor: "#f7d56b",
  },

  copy: {
    homeIntro: {
      nl: "Ontdek in een paar minuten wat verduurzamen jouw woning in Zoeterwoude oplevert.",
      en: "Find out in a few minutes what making your home in Zoeterwoude more sustainable saves you.",
    },
  },

  // Geen gemeentelijke regelingen opgenomen:
  // - Subsidie Nationaal Isolatieprogramma (max. €1.600) liep t/m 22 december 2025 en gold alleen
  //   bij label D–G en WOZ < €524.000.
  // - Geen gemeentelijke duurzaamheidslening; het Energieloket verwijst naar de landelijke
  //   Energiebespaarlening van het Warmtefonds.
  schemes: [],
});
