import { defineTenant } from "../define";

/**
 * Gemeente Kaag en Braassem: Homeplan-instellingen. Logo, huisstijl, help, footer en links
 * komen uit @sustainability/tenants (packages/tenants/src/municipalities/kaag-en-braassem.ts).
 */
export default defineTenant({
  slug: "kaag-en-braassem",
  hosts: ["kaag-en-braassem.localhost"],

  brand: {
    name: "Energiecheck Kaag en Braassem",
    showName: false,
    poweredBy: true,
  },

  meta: {
    title: {
      nl: "Energiecheck Kaag en Braassem — bereken wat verduurzamen oplevert",
      en: "Energiecheck Kaag en Braassem — see what making your home sustainable saves",
    },
    description: {
      nl: "Bereken wat zonnepanelen, een thuisbatterij en een warmtepomp jouw woning in Kaag en Braassem opleveren.",
      en: "Work out what solar panels, a home battery and a heat pump save your home in Kaag en Braassem.",
    },
  },

  theme: {
    houseColor: "#95c11e",
  },

  copy: {
    homeIntro: {
      nl: "Ontdek in een paar minuten wat verduurzamen jouw woning in Kaag en Braassem oplevert.",
      en: "Find out in a few minutes what making your home in Kaag en Braassem more sustainable saves you.",
    },
  },

  // Gemeentelijke subsidie (isolatieprogramma) valt buiten de stappen van de planner;
  // de duurzaamheidslening loopt via het Energieloket en wordt alleen als informatie getoond.
  schemes: [
    {
      id: "duurzaamheidslening",
      kind: "loan",
      name: { nl: "Duurzaamheidslening", en: "Sustainability loan" },
      description: {
        nl: "Lenen tegen een lage rente voor het verduurzamen van jouw woning. Vraag advies aan bij het Energieloket.",
        en: "Borrow at a low interest rate to make your home more sustainable. Ask the Energieloket for advice.",
      },
      url: "https://www.kaagenbraassem.nl/Inwoners_en_ondernemers/Duurzaamheid/Regionaal_Energieloket",
      appliesTo: "any",
      amount: { type: "fixed", value: 0 },
    },
  ],
});
