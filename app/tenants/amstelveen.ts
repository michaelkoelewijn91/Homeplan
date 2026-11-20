import { defineTenant } from "./define";

/**
 * Gemeente Amstelveen. Huisstijl (blauw #225d89, lichtblauw accent #7fb8de, Open Sans),
 * logo en favicon overgenomen van amstelveen.nl.
 */
export default defineTenant({
  slug: "amstelveen",
  hosts: ["amstelveen.localhost"],

  brand: {
    name: "Energiecheck Amstelveen",
    logo: {
      src: "/tenants/amstelveen/logo.svg",
      alt: "Gemeente Amstelveen",
      height: 52,
    },
    showName: false,
    favicon: "/tenants/amstelveen/favicon.ico",
    poweredBy: true,
  },

  meta: {
    title: "Energiecheck Amstelveen — bereken wat verduurzamen oplevert",
    description:
      "Bereken wat zonnepanelen, een thuisbatterij en een warmtepomp jouw woning in Amstelveen opleveren.",
  },

  theme: {
    colors: {
      ink: "#222f4b",
      brand: "#225d89",
      brandContrast: "#ffffff",
      accent: "#7fb8de",
      accentContrast: "#222f4b",
      surface: "#f4f8fa",
      line: "#d5e4ec",
      muted: "#4f5d6b",
    },
    fonts: {
      sans: '"Open Sans", Arial, Helvetica, ui-sans-serif, system-ui, sans-serif',
      display: '"Open Sans", Arial, Helvetica, ui-sans-serif, system-ui, sans-serif',
      stylesheet:
        "https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;600;700&display=swap",
    },
    houseColor: "#b8d3e6",
  },

  copy: {
    homeIntro: "Ontdek in een paar minuten wat verduurzamen jouw woning in Amstelveen oplevert.",
    help: {
      title: "Hulp nodig bij de volgende stap?",
      text: "Het Energieloket Amstelveen geeft gratis advies over isoleren, zonne-energie, verwarmen, subsidies en leningen, en helpt je een vakspecialist te vinden.",
      link: {
        label: "Naar het Energieloket",
        url: "https://energieloket.amstelveen.nl/",
      },
    },
    footer: {
      text: "Een dienst van de gemeente Amstelveen.",
      links: [
        { label: "Privacy", url: "https://www.amstelveen.nl/privacy-en-informatiebeveiliging" },
        { label: "Toegankelijkheid", url: "https://www.amstelveen.nl/toegankelijkheid-van-deze-website" },
      ],
    },
  },

  // Subsidie Energiebesparing 2026: 30% van de factuurkosten, max. € 5.000 per woning per jaar,
  // aanvragen tot 7 december 2026. Alleen op de warmtepomp gezet: het maximum geldt voor alle
  // maatregelen samen, dus per maatregel modelleren zou het bedrag overschatten. Zonnepanelen tellen
  // alleen mee als ze "duurzaam geproduceerd" zijn; de thuisbatterij alleen als zoutbatterij.
  // Isolatiesubsidie en Groen op Gebouwen vallen buiten de stappen van de planner. Er is geen
  // gemeentelijke duurzaamheidslening (alleen de landelijke Warmtefonds-lening).
  schemes: [
    {
      id: "subsidie-energiebesparing",
      kind: "subsidy",
      name: "Subsidie Energiebesparing Amstelveen",
      description:
        "30% van de kosten van een (hybride) warmtepomp, tot maximaal € 5.000 per woning per jaar. Ook voor isolatie en duurzaam geproduceerde zonnepanelen. Te combineren met de ISDE.",
      url: "https://www.amstelveen.nl/subsidie-energiebesparing-aanvragen",
      appliesTo: "hp",
      amount: { type: "percentage", value: 30, max: 5000 },
    },
  ],
});
