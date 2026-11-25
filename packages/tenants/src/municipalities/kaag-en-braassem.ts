import type { Municipality } from "../municipality";

/**
 * Gemeente Kaag en Braassem. Huisstijl (paars #662382, groen #95c11e, Roboto),
 * logo en favicon overgenomen van kaagenbraassem.nl.
 */
export const kaagEnBraassem: Municipality = {
  slug: "kaag-en-braassem",
  name: "Kaag en Braassem",

  brand: {
    logo: {
      src: "/tenants/kaag-en-braassem/logo.png",
      alt: { nl: "Gemeente Kaag en Braassem", en: "Municipality of Kaag en Braassem" },
      height: 40,
    },
    favicon: "/tenants/kaag-en-braassem/favicon.ico",
  },

  theme: {
    colors: {
      ink: "#1f1328",
      brand: "#662382",
      brandContrast: "#ffffff",
      accent: "#95c11e",
      accentContrast: "#1f1328",
      surface: "#f7f5f9",
      line: "#e4dee9",
      muted: "#5c5266",
    },
    fonts: {
      sans: '"Roboto", Arial, ui-sans-serif, system-ui, sans-serif',
      display: '"Roboto", Arial, ui-sans-serif, system-ui, sans-serif',
      stylesheet:
        "https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&display=swap",
    },
  },

  copy: {
    help: {
      title: { nl: "Hulp nodig bij de volgende stap?", en: "Need help with the next step?" },
      text: {
        nl: "Het Energieloket Kaag en Braassem geeft gratis advies over zonnepanelen, isolatie, warmte-oplossingen, subsidies en de duurzaamheidslening.",
        en: "The Energieloket Kaag en Braassem gives free advice on solar panels, insulation, heating solutions, subsidies and the sustainability loan.",
      },
      link: {
        label: { nl: "Naar het Energieloket", en: "Go to the Energieloket" },
        url: "https://www.kaagenbraassem.nl/Inwoners_en_ondernemers/Duurzaamheid/Regionaal_Energieloket",
      },
    },
    footer: {
      text: { nl: "Een dienst van de gemeente Kaag en Braassem.", en: "A service of the municipality of Kaag en Braassem." },
      links: [
        {
          label: { nl: "Privacy", en: "Privacy" },
          url: "https://www.kaagenbraassem.nl/Inwoners_en_ondernemers/Bestuur_en_organisatie/Privacy",
        },
        {
          label: { nl: "Cookies", en: "Cookies" },
          url: "https://www.kaagenbraassem.nl/Inwoners_en_ondernemers/Bestuur_en_organisatie/Over_deze_website/Cookies",
        },
      ],
    },
    consent: { terms: null, privacy: "https://www.kaagenbraassem.nl/Inwoners_en_ondernemers/Bestuur_en_organisatie/Privacy" },
  },
};
