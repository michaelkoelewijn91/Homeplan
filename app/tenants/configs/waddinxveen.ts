import { defaultPackages } from "~/forms/building";

import { defineTenant } from "../define";

const [basis, warmtepomp] = defaultPackages;

/**
 * Gemeente Waddinxveen. Huisstijl (blauw #107eae, geel #f9dc00, Open Sans),
 * logo en favicon overgenomen van waddinxveen.nl.
 */
export default defineTenant({
  slug: "waddinxveen",
  hosts: ["waddinxveen.localhost"],

  brand: {
    name: "Energiecheck Waddinxveen",
    logo: {
      src: "/tenants/waddinxveen/logo.svg",
      alt: "Gemeente Waddinxveen",
      height: 38,
    },
    showName: false,
    favicon: "/tenants/waddinxveen/favicon.png",
    poweredBy: true,
  },

  meta: {
    title: "Energiecheck Waddinxveen — bereken wat verduurzamen oplevert",
    description:
      "Bereken wat isoleren, zonnepanelen, een thuisbatterij en een warmtepomp jouw woning in Waddinxveen opleveren.",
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
    houseColor: "#f6e27a",
  },

  copy: {
    homeIntro: "Ontdek in een paar minuten wat verduurzamen jouw woning in Waddinxveen oplevert.",
    // De isolatiesubsidie is niet als scheme gemodelleerd: het maximum van € 1.500 geldt per woning voor alle
    // maatregelen samen, en bouwjaar, WOZ, label en diervriendelijk isoleren kan de planner niet toetsen.
    disclaimer:
      "De Waddinxveense Isolatiesubsidie (maximaal € 1.500 per woning) is niet meegerekend, omdat die afhangt van onder meer bouwjaar, WOZ-waarde en energielabel. Vraag deze aan voordat je begint.",
    help: {
      title: "Hulp nodig bij de volgende stap?",
      text: "Het Regionaal Energieloket geeft gratis en onafhankelijk advies over isoleren, duurzaam verwarmen, subsidies en de Waddinxveense Isolatiesubsidie. Ook kun je gratis een energiecoach aan huis vragen.",
      link: {
        label: "Naar het Energieloket",
        url: "https://regionaalenergieloket.nl/waddinxveen",
      },
    },
    footer: {
      text: "Een dienst van de gemeente Waddinxveen.",
      links: [
        { label: "Privacy en cookies", url: "https://www.waddinxveen.nl/privacy-en-cookies/" },
        { label: "Toegankelijkheid", url: "https://www.waddinxveen.nl/toegankelijkheidsverklaring/" },
      ],
    },
  },

  // Het warmtenet zelf zit niet in de berekening: aansluitkosten en tarieven zijn niet bekend.
  packages: [
    basis,
    {
      id: "warmtenet",
      name: "Voorbereid op een warmtenet",
      description:
        "Waddinxveen onderzoekt waar een warmtenet mogelijk is, maar of het in jouw buurt komt is nog niet zeker. Met deze maatregelen staat je woning er goed voor, wat de uitkomst ook wordt. De kosten en besparing van een aansluiting zijn niet meegerekend.",
      required: ["facade", "floor", "ventilation", "induction"],
      optional: ["flatRoof", "pitchedRoof", "glazing", "airSealing", "showerRecovery", "solar", "battery", "ev"],
      recommendWhen: { labelIn: ["A", "B", "C"] },
    },
    { ...warmtepomp, recommendWhen: null },
  ],

  // Alleen informatie: een lening wordt niet van de investering afgetrokken.
  schemes: [
    {
      id: "stimuleringslening",
      kind: "loan",
      name: "Stimuleringslening duurzaam en langer thuis",
      description:
        "Lenen tegen een lage rente voor bijvoorbeeld isolatie, zonnepanelen of een warmtepomp. Niet voor een thuisbatterij.",
      url: "https://www.waddinxveen.nl/direct-regelen/wonen-verhuizen-en-verbouwen/wonen/stimuleringslening-duurzaam-en-langer-thuis/",
      appliesTo: "any",
      amount: { type: "fixed", value: 0 },
    },
  ],
});
