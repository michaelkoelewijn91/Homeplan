import type { Municipality } from "../municipality";

/**
 * Gemeente Hillegom. Huisstijl (wijnrood #9a233c, groen #008e5b uit het wapen, iets lichter voor contrast; Overpass),
 * logo en favicon overgenomen van hillegom.nl.
 */
export const hillegom: Municipality = {
  slug: "hillegom",
  name: "Hillegom",
  gemeentecode: "0534",

  brand: {
    logo: {
      src: "/tenants/hillegom/logo.png",
      alt: { nl: "Gemeente Hillegom", en: "Municipality of Hillegom" },
      height: 40,
    },
    favicon: "/tenants/hillegom/favicon.png",
  },

  theme: {
    colors: {
      ink: "#2a1519",
      brand: "#9a233c",
      brandContrast: "#ffffff",
      accent: "#009a63",
      accentContrast: "#2a1519",
      surface: "#fbf6f7",
      line: "#eddde1",
      muted: "#5e4f53",
    },
    fonts: {
      sans: '"Overpass", Arial, ui-sans-serif, system-ui, sans-serif',
      display: '"Overpass", Arial, ui-sans-serif, system-ui, sans-serif',
      stylesheet: "https://fonts.googleapis.com/css2?family=Overpass:wght@400;600;700&display=swap",
    },
  },

  copy: {
    help: {
      title: { nl: "Hulp nodig bij de volgende stap?", en: "Need help with the next step?" },
      text: {
        nl: "Energieloket Hillegom (onderdeel van het Regionaal Energieloket) geeft gratis en onafhankelijk advies over isoleren, duurzaam verwarmen, subsidies en leningen. Ook kun je gratis een energiecoach aan huis vragen.",
        en: "Energieloket Hillegom (part of the Regionaal Energieloket) gives free, independent advice on insulation, sustainable heating, subsidies and loans. You can also ask for a free energy coach to visit your home.",
      },
      link: {
        label: { nl: "Naar het Energieloket", en: "Go to the Energieloket" },
        url: "https://regionaalenergieloket.nl/hillegom",
      },
    },
    footer: {
      text: { nl: "Een dienst van de gemeente Hillegom.", en: "A service of the municipality of Hillegom." },
      links: [
        { label: { nl: "Privacy", en: "Privacy" }, url: "https://hillegom.nl/over-deze-website/privacyverklaring/" },
        { label: { nl: "Cookies", en: "Cookies" }, url: "https://hillegom.nl/over-deze-website/cookies/" },
        {
          label: { nl: "Toegankelijkheid", en: "Accessibility" },
          url: "https://hillegom.nl/over-deze-website/toegankelijkheidsverklaring/",
        },
      ],
    },
    consent: { terms: null, privacy: "https://hillegom.nl/over-deze-website/privacyverklaring/" },
  },

  /** Homeplan (energiecheck): naam, meta, huiskleur, teksten, pakketten en regelingen. */
  homeplan: {
    hosts: ["hillegom.localhost"],

    brand: {
      name: "Energiecheck Hillegom",
      showName: false,
      poweredBy: true,
    },

    meta: {
      title: {
        nl: "Energiecheck Hillegom — bereken wat verduurzamen oplevert",
        en: "Energiecheck Hillegom — see what making your home sustainable saves",
      },
      description: {
        nl: "Bereken wat isoleren, zonnepanelen, een thuisbatterij en een warmtepomp jouw woning in Hillegom opleveren.",
        en: "Work out what insulation, solar panels, a home battery and a heat pump save your home in Hillegom.",
      },
    },

    theme: {
      houseColor: "#cfe5d7",
    },

    copy: {
      homeIntro: {
        nl: "Ontdek in een paar minuten wat verduurzamen jouw woning in Hillegom oplevert.",
        en: "Find out in a few minutes what making your home in Hillegom more sustainable saves you.",
      },
      // De isolatiesubsidie is niet als scheme gemodelleerd: het maximum van € 1.500 geldt per woning voor alle
      // maatregelen samen, en bouwjaar, WOZ, label en het aantal slecht geïsoleerde bouwdelen kan de planner niet toetsen.
      disclaimer: {
        nl: "De isolatiesubsidie van de gemeente Hillegom (maximaal € 1.500 per woning) is niet meegerekend, omdat die afhangt van onder meer bouwjaar, WOZ-waarde en energielabel. Kijk bij het Energieloket of je ervoor in aanmerking komt.",
        en: "The Hillegom insulation subsidy (up to €1,500 per home) is not included, because it depends on build year, WOZ value and energy label, among other things. Check with the Energieloket whether you qualify.",
      },
    },

    // Een warmtenet met aardwarmte is volgens regionaal onderzoek kansrijk in de dorpskernen van de Bollenstreek.
    // Het warmtenet zelf zit niet in de berekening: aansluitkosten en tarieven zijn niet bekend.
    packages: [
      // Een pakket met het id van een standaardpakket vult dat pakket aan; { id } alleen = ongewijzigd.
      { id: "basis" },
      {
        id: "warmtenet",
        name: { nl: "Voorbereid op een warmtenet", en: "Ready for a heat network" },
        description: {
          nl: "Hillegom onderzoekt samen met de andere Bollenstreekgemeenten een warmtenet met aardwarmte, maar of het in jouw buurt komt is nog niet zeker. Met deze maatregelen staat je woning er goed voor, wat de uitkomst ook wordt. De kosten en besparing van een aansluiting zijn niet meegerekend.",
          en: "Hillegom is studying a geothermal heat network together with the other Bollenstreek municipalities, but whether it will reach your neighbourhood is not yet certain. With these measures your home is well prepared, whatever the outcome. The costs and savings of a connection are not included.",
        },
        required: ["facade", "floor", "ventilation", "induction"],
        optional: ["flatRoof", "pitchedRoof", "glazing", "airSealing", "showerRecovery", "solar", "battery", "ev"],
        recommendWhen: { labelIn: ["A", "B", "C"] },
      },
      { id: "warmtepomp", recommendWhen: null },
    ],

    // Alleen informatie: een lening wordt niet van de investering afgetrokken.
    schemes: [
      {
        id: "duurzaamheidslening",
        kind: "loan",
        name: { nl: "Duurzaamheidslening", en: "Sustainability loan" },
        description: {
          nl: "Lenen tegen een lage rente (nu 1,7%) voor bijvoorbeeld isolatie of zonnepanelen, van € 2.500 tot € 15.000.",
          en: "Borrow at a low interest rate (currently 1.7%) for insulation or solar panels, for example, from €2,500 to €15,000.",
        },
        url: "https://hillegom.nl/diensten-en-informatie/zorg-ondersteuning/leningen-en-subsidies/duurzaamheidslening/",
        appliesTo: "any",
        amount: { type: "fixed", value: 0 },
      },
    ],
  },

  /** Ecoscope: naam en meta (overige instellingen komen van de standaard-tenant van Ecoscope). */
  ecoscope: {
    hosts: ["hillegom.localhost"],
    brand: { name: "Ecoscope" },
    meta: { title: "Ecoscope Hillegom", description: "Ecoscope voor de gemeente Hillegom." },
  },
};
