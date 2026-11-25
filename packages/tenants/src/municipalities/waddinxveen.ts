import type { Municipality } from "../municipality";

/**
 * Gemeente Waddinxveen. Huisstijl (blauw #107eae, geel #f9dc00, Open Sans),
 * logo en favicon overgenomen van waddinxveen.nl.
 */
export const waddinxveen: Municipality = {
  slug: "waddinxveen",
  name: "Waddinxveen",

  brand: {
    logo: {
      src: "/tenants/waddinxveen/logo.svg",
      alt: { nl: "Gemeente Waddinxveen", en: "Municipality of Waddinxveen" },
      height: 38,
    },
    favicon: "/tenants/waddinxveen/favicon.png",
  },

  theme: {
    colors: {
      ink: "#10242e",
      brand: "#107eae",
      brandContrast: "#ffffff",
      accent: "#f9dc00",
      accentContrast: "#10242e",
      surface: "#f4f8fa",
      line: "#dce6eb",
      muted: "#52626b",
    },
    fonts: {
      sans: '"Open Sans", Arial, ui-sans-serif, system-ui, sans-serif',
      display: '"Open Sans", Arial, ui-sans-serif, system-ui, sans-serif',
      stylesheet: "https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;600;700&display=swap",
    },
  },

  copy: {
    help: {
      title: { nl: "Hulp nodig bij de volgende stap?", en: "Need help with the next step?" },
      text: {
        nl: "Het Regionaal Energieloket geeft gratis en onafhankelijk advies over isoleren, duurzaam verwarmen, subsidies en de Waddinxveense Isolatiesubsidie. Ook kun je gratis een energiecoach aan huis vragen.",
        en: "The Regionaal Energieloket gives free, independent advice on insulation, sustainable heating, subsidies and the Waddinxveen insulation subsidy. You can also ask for a free energy coach to visit your home.",
      },
      link: {
        label: { nl: "Naar het Energieloket", en: "Go to the Energieloket" },
        url: "https://regionaalenergieloket.nl/waddinxveen",
      },
    },
    footer: {
      text: { nl: "Een dienst van de gemeente Waddinxveen.", en: "A service of the municipality of Waddinxveen." },
      links: [
        { label: { nl: "Privacy en cookies", en: "Privacy and cookies" }, url: "https://www.waddinxveen.nl/privacy-en-cookies/" },
        { label: { nl: "Toegankelijkheid", en: "Accessibility" }, url: "https://www.waddinxveen.nl/toegankelijkheidsverklaring/" },
      ],
    },
    consent: { terms: null, privacy: "https://www.waddinxveen.nl/privacy-en-cookies/" },
  },
};
