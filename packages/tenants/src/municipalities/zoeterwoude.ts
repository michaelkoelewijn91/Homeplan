import type { Municipality } from "../municipality";

/**
 * Gemeente Zoeterwoude. Huisstijl (blauw #0d50b8 / #114088, geel #f7be0d, Source Sans),
 * logo en favicon overgenomen van zoeterwoude.nl.
 */
export const zoeterwoude: Municipality = {
  slug: "zoeterwoude",
  name: "Zoeterwoude",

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
};
