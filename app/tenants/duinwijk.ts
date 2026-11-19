import { defineTenant } from "./define";

/**
 * Demo municipality (fictional) — shows what a tenant can override.
 * Copy this file as a starting point for a real municipality; see .claude/docs/tenants.md.
 */
export default defineTenant({
  slug: "duinwijk",
  hosts: ["duinwijk.localhost", "verduurzamen.duinwijk.example"],

  brand: {
    name: "Energiecheck Duinwijk",
    logo: {
      src: "/tenants/duinwijk/logo.svg",
      alt: "Gemeente Duinwijk",
      height: 36,
    },
    showName: true,
    favicon: "/tenants/duinwijk/favicon.svg",
    poweredBy: true,
  },

  meta: {
    title: "Energiecheck Duinwijk — bereken wat verduurzamen oplevert",
    description:
      "Bereken wat zonnepanelen en een warmtepomp jouw woning in Duinwijk opleveren, inclusief gemeentelijke regelingen.",
  },

  theme: {
    colors: {
      ink: "#14213d",
      brand: "#0b5fa5",
      brandContrast: "#ffffff",
      accent: "#ffc93c",
      accentContrast: "#14213d",
      surface: "#f2f5f9",
      line: "#dbe2ea",
      muted: "#56627a",
    },
    fonts: {
      sans: '"Source Sans 3", ui-sans-serif, system-ui, sans-serif',
      display:
        '"Merriweather Sans", "Source Sans 3", ui-sans-serif, system-ui, sans-serif',
      stylesheet:
        "https://fonts.googleapis.com/css2?family=Merriweather+Sans:wght@500;600;700&family=Source+Sans+3:wght@400;500;600;700&display=swap",
    },
  },

  copy: {
    homeIntro:
      "Ontdek in een paar minuten wat verduurzamen jouw woning in Duinwijk oplevert — inclusief de regelingen van de gemeente.",
    disclaimer:
      "Gemeentelijke regelingen gelden zolang het budget strekt; check altijd de actuele voorwaarden.",
    help: {
      title: "Hulp nodig bij de volgende stap?",
      text: "Het Energieloket Duinwijk geeft gratis en onafhankelijk advies over isoleren, zonnepanelen en warmtepompen.",
      link: {
        label: "Maak een afspraak",
        url: "https://example.org/energieloket",
      },
    },
    footer: {
      text: "Een dienst van de gemeente Duinwijk.",
      links: [
        { label: "Privacy", url: "https://example.org/privacy" },
        {
          label: "Toegankelijkheid",
          url: "https://example.org/toegankelijkheid",
        },
      ],
    },
  },

  // Duinwijk has no home-charging policy yet, so the EV step is hidden.
  steps: ["solar", "battery", "heatPump"],

  calc: {
    prices: { electricity: 0.27 },
    solar: { costPerPanel: 300 },
  },

  inputDefaults: { type: "corner", woz: 350_000 },

  schemes: [
    {
      id: "duurzaamheidssubsidie-wp",
      kind: "subsidy",
      name: "Subsidie warmtepomp Duinwijk",
      description: "Aanvulling op de ISDE voor (hybride) warmtepompen.",
      url: "https://example.org/subsidie-warmtepomp",
      appliesTo: "hp",
      amount: { type: "fixed", value: 750 },
    },
    {
      id: "zon-op-dak",
      kind: "subsidy",
      name: "Zon op Dak-bijdrage",
      description:
        "15% van de installatiekosten van zonnepanelen, maximaal € 600.",
      url: "https://example.org/zon-op-dak",
      appliesTo: "solar",
      amount: { type: "percentage", value: 15, max: 600 },
    },
    {
      id: "duurzaamheidslening",
      kind: "loan",
      name: "Duurzaamheidslening",
      description:
        "Lenen tegen een lage rente voor alle maatregelen, vanaf € 2.500.",
      url: "https://example.org/duurzaamheidslening",
      appliesTo: "any",
      amount: { type: "fixed", value: 0 },
    },
  ],
});
