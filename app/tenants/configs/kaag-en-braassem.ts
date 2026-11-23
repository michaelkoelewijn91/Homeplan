import { defineTenant } from "../define";

/**
 * Gemeente Kaag en Braassem. Huisstijl (paars #662382, groen #95c11e, Roboto),
 * logo en favicon overgenomen van kaagenbraassem.nl.
 */
export default defineTenant({
  slug: "kaag-en-braassem",
  hosts: ["kaag-en-braassem.localhost"],

  brand: {
    name: "Energiecheck Kaag en Braassem",
    logo: {
      src: "/tenants/kaag-en-braassem/logo.png",
      alt: "Gemeente Kaag en Braassem",
      height: 40,
    },
    showName: false,
    favicon: "/tenants/kaag-en-braassem/favicon.ico",
    poweredBy: true,
  },

  meta: {
    title: "Energiecheck Kaag en Braassem — bereken wat verduurzamen oplevert",
    description:
      "Bereken wat zonnepanelen, een thuisbatterij en een warmtepomp jouw woning in Kaag en Braassem opleveren.",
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
    houseColor: "#95c11e",
  },

  copy: {
    homeIntro:
      "Ontdek in een paar minuten wat verduurzamen jouw woning in Kaag en Braassem oplevert.",
    help: {
      title: "Hulp nodig bij de volgende stap?",
      text: "Het Energieloket Kaag en Braassem geeft gratis advies over zonnepanelen, isolatie, warmte-oplossingen, subsidies en de duurzaamheidslening.",
      link: {
        label: "Naar het Energieloket",
        url: "https://www.kaagenbraassem.nl/Inwoners_en_ondernemers/Duurzaamheid/Regionaal_Energieloket",
      },
    },
    footer: {
      text: "Een dienst van de gemeente Kaag en Braassem.",
      links: [
        {
          label: "Privacy",
          url: "https://www.kaagenbraassem.nl/Inwoners_en_ondernemers/Bestuur_en_organisatie/Privacy",
        },
        {
          label: "Cookies",
          url: "https://www.kaagenbraassem.nl/Inwoners_en_ondernemers/Bestuur_en_organisatie/Over_deze_website/Cookies",
        },
      ],
    },
  },

  // Gemeentelijke subsidie (isolatieprogramma) valt buiten de stappen van de planner;
  // de duurzaamheidslening loopt via het Energieloket en wordt alleen als informatie getoond.
  schemes: [
    {
      id: "duurzaamheidslening",
      kind: "loan",
      name: "Duurzaamheidslening",
      description:
        "Lenen tegen een lage rente voor het verduurzamen van jouw woning. Vraag advies aan bij het Energieloket.",
      url: "https://www.kaagenbraassem.nl/Inwoners_en_ondernemers/Duurzaamheid/Regionaal_Energieloket",
      appliesTo: "any",
      amount: { type: "fixed", value: 0 },
    },
  ],
});
