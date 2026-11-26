import type { Municipality } from "../municipality";

/**
 * Gemeente Kaag en Braassem. Huisstijl (paars #662382, groen #95c11e, Roboto),
 * logo en favicon overgenomen van kaagenbraassem.nl.
 */
export const kaagEnBraassem: Municipality = {
  slug: "kaag-en-braassem",
  name: "Kaag en Braassem",
  gemeentecode: "1884",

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

  /** Homeplan (energiecheck): naam, meta, huiskleur, teksten, pakketten en regelingen. */
  homeplan: {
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
  },

  /** Ecoscope: naam en meta (overige instellingen komen van de standaard-tenant van Ecoscope). */
  ecoscope: {
    hosts: ["kaag-en-braassem.localhost"],
    brand: { name: "Ecoscope" },
    meta: { title: "Ecoscope Kaag en Braassem", description: "Ecoscope voor de gemeente Kaag en Braassem." },
  },
};
