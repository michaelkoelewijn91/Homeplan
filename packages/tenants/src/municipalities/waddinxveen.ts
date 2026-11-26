import type { Municipality } from "../municipality";

/**
 * Gemeente Waddinxveen. Huisstijl (blauw #107eae, geel #f9dc00, Open Sans),
 * logo en favicon overgenomen van waddinxveen.nl.
 */
export const waddinxveen: Municipality = {
  slug: "waddinxveen",
  name: "Waddinxveen",
  gemeentecode: "0627",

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

  /** Homeplan (energiecheck): naam, meta, huiskleur, teksten, pakketten en regelingen. */
  homeplan: {
    hosts: ["waddinxveen.localhost"],

    brand: {
      name: "Energiecheck Waddinxveen",
      showName: false,
      poweredBy: true,
    },

    meta: {
      title: {
        nl: "Energiecheck Waddinxveen — bereken wat verduurzamen oplevert",
        en: "Energiecheck Waddinxveen — see what making your home sustainable saves",
      },
      description: {
        nl: "Bereken wat isoleren, zonnepanelen, een thuisbatterij en een warmtepomp jouw woning in Waddinxveen opleveren.",
        en: "Work out what insulation, solar panels, a home battery and a heat pump save your home in Waddinxveen.",
      },
    },

    theme: {
      houseColor: "#f6e27a",
    },

    copy: {
      homeIntro: {
        nl: "Ontdek in een paar minuten wat verduurzamen jouw woning in Waddinxveen oplevert.",
        en: "Find out in a few minutes what making your home in Waddinxveen more sustainable saves you.",
      },
      // De isolatiesubsidie is niet als scheme gemodelleerd: het maximum van € 1.500 geldt per woning voor alle
      // maatregelen samen, en bouwjaar, WOZ, label en diervriendelijk isoleren kan de planner niet toetsen.
      disclaimer: {
        nl: "De Waddinxveense Isolatiesubsidie (maximaal € 1.500 per woning) is niet meegerekend, omdat die afhangt van onder meer bouwjaar, WOZ-waarde en energielabel. Vraag deze aan voordat je begint.",
        en: "The Waddinxveen insulation subsidy (up to €1,500 per home) is not included, because it depends on build year, WOZ value and energy label, among other things. Apply for it before you start.",
      },
    },

    // Het warmtenet zelf zit niet in de berekening: aansluitkosten en tarieven zijn niet bekend.
    packages: [
      // Een pakket met het id van een standaardpakket vult dat pakket aan; { id } alleen = ongewijzigd.
      { id: "basis" },
      {
        id: "warmtenet",
        name: { nl: "Voorbereid op een warmtenet", en: "Ready for a heat network" },
        description: {
          nl: "Waddinxveen onderzoekt waar een warmtenet mogelijk is, maar of het in jouw buurt komt is nog niet zeker. Met deze maatregelen staat je woning er goed voor, wat de uitkomst ook wordt. De kosten en besparing van een aansluiting zijn niet meegerekend.",
          en: "Waddinxveen is studying where a heat network is possible, but whether it will reach your neighbourhood is not yet certain. With these measures your home is well prepared, whatever the outcome. The costs and savings of a connection are not included.",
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
        id: "stimuleringslening",
        kind: "loan",
        name: { nl: "Stimuleringslening duurzaam en langer thuis", en: "Incentive loan for sustainable, longer living at home" },
        description: {
          nl: "Lenen tegen een lage rente voor bijvoorbeeld isolatie, zonnepanelen of een warmtepomp. Niet voor een thuisbatterij.",
          en: "Borrow at a low interest rate for insulation, solar panels or a heat pump, for example. Not for a home battery.",
        },
        url: "https://www.waddinxveen.nl/direct-regelen/wonen-verhuizen-en-verbouwen/wonen/stimuleringslening-duurzaam-en-langer-thuis/",
        appliesTo: "any",
        amount: { type: "fixed", value: 0 },
      },
    ],
  },

  /** Ecoscope: naam en meta (overige instellingen komen van de standaard-tenant van Ecoscope). */
  ecoscope: {
    hosts: ["waddinxveen.localhost"],
    brand: { name: "Ecoscope" },
    meta: { title: "Ecoscope Waddinxveen", description: "Ecoscope voor de gemeente Waddinxveen." },
  },
};
