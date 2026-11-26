import type { Municipality } from "../municipality";

/**
 * Gemeente Zoeterwoude. Huisstijl (blauw #0d50b8 / #114088, geel #f7be0d, Source Sans),
 * logo en favicon overgenomen van zoeterwoude.nl.
 */
export const zoeterwoude: Municipality = {
  slug: "zoeterwoude",
  name: "Zoeterwoude",
  gemeentecode: "0638",

  brand: {
    logo: {
      src: "/tenants/zoeterwoude/logo.svg",
      alt: { nl: "Gemeente Zoeterwoude", en: "Municipality of Zoeterwoude" },
      height: 40,
    },
    favicon: "/tenants/zoeterwoude/favicon.svg",
  },

  theme: {
    colors: {
      ink: "#0f1a2e",
      brand: "#0d50b8",
      brandContrast: "#ffffff",
      accent: "#f7be0d",
      accentContrast: "#0f1a2e",
      surface: "#f4f7fc",
      line: "#dbe3f0",
      muted: "#4f5b6e",
    },
    fonts: {
      sans: '"Source Sans 3", "Source Sans Pro", Arial, ui-sans-serif, system-ui, sans-serif',
      display: '"Source Sans 3", "Source Sans Pro", Arial, ui-sans-serif, system-ui, sans-serif',
      stylesheet: "https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@400;600;700&display=swap",
    },
  },

  copy: {
    help: {
      title: { nl: "Hulp nodig bij de volgende stap?", en: "Need help with the next step?" },
      text: {
        nl: "Het Regionaal Energieloket Zoeterwoude geeft gratis en onafhankelijk advies over isolatie, zonnepanelen, een warmtepomp, subsidies en leningen.",
        en: "The Regionaal Energieloket Zoeterwoude gives free, independent advice on insulation, solar panels, heat pumps, subsidies and loans.",
      },
      link: {
        label: { nl: "Naar het Energieloket", en: "Go to the Energieloket" },
        url: "https://zoeterwoude.regionaalenergieloket.nl/",
      },
    },
    footer: {
      text: { nl: "Een dienst van de gemeente Zoeterwoude.", en: "A service of the municipality of Zoeterwoude." },
      links: [
        { label: { nl: "Privacy", en: "Privacy" }, url: "https://www.zoeterwoude.nl/privacy" },
        { label: { nl: "Toegankelijkheid", en: "Accessibility" }, url: "https://www.zoeterwoude.nl/toegankelijkheid" },
      ],
    },
    consent: { terms: null, privacy: "https://www.zoeterwoude.nl/privacy" },
  },

  /** Homeplan (energiecheck): naam, meta, huiskleur, teksten, pakketten en regelingen. */
  homeplan: {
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
  },

  /** Ecoscope: naam en meta (overige instellingen komen van de standaard-tenant van Ecoscope). */
  ecoscope: {
    hosts: ["zoeterwoude.localhost"],
    brand: { name: "Ecoscope" },
    meta: { title: "Ecoscope Zoeterwoude", description: "Ecoscope voor de gemeente Zoeterwoude." },
  },
};
