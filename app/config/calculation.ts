export const energyLabels = ["A", "B", "C", "D", "E", "F", "G"] as const;
export type EnergyLabel = (typeof energyLabels)[number];

/**
 * Alle waarden waarmee de rekentool rekent, op één plek.
 * Grove Nederlandse gemiddelden voor een indicatieve schatting, geen offerte.
 * Bedragen in euro's, energie in kWh, gas in m³, CO₂ in kg.
 *
 * Dit zijn de standaardwaarden. Een gemeente (tenant) kan elk getal overschrijven
 * via `calc` in haar tenant-config; zie app/tenants/.
 */
export const defaultCalc = {
  /** standaard energietarieven die de gebruiker als startwaarde ziet */
  prices: {
    /** € per kWh stroom */
    electricity: 0.29,
    /** € per m³ gas */
    gas: 1.32,
  },

  energy: {
    /** kWh energie-inhoud per m³ aardgas */
    gasKwhPerM3: 9.77,
    /** rendement van een cv-ketel */
    boilerEfficiency: 0.9,
    /** € per jaar vastrecht voor de gasaansluiting */
    gasStandingCharge: 290,
    /** € per kWh terugleververgoeding na het einde van de saldering (2027) */
    feedInTariff: 0.07,
    /** € per kWh bij publieke laadpalen */
    publicChargingPrice: 0.55,
  },

  co2: {
    /** kg CO₂ per m³ aardgas */
    perM3Gas: 1.78,
    /** kg CO₂ per kWh, gemiddelde netmix */
    perKwh: 0.27,
  },

  usageEstimate: {
    /** m³ gas per m² woonoppervlak per jaar, per energielabel */
    gasPerM2: { A: 5, B: 7, C: 9.5, D: 11.5, E: 13, F: 14.5, G: 16 },
    /** correctie op gasverbruik per woningtype */
    homeTypeFactor: { apartment: 0.75, terraced: 0.9, corner: 1, semi: 1.05, detached: 1.2 },
    /** stroomverbruik: basis + per persoon + per m² (kWh per jaar) */
    elecBase: 900,
    elecPerPerson: 650,
    elecPerM2: 4,
    /** geschat label als het onbekend is: gebouwd vóór `before` → `label`; daarna `newest` */
    labelByYear: [
      { before: 1946, label: "F" },
      { before: 1975, label: "E" },
      { before: 1992, label: "D" },
      { before: 2006, label: "C" },
      { before: 2015, label: "B" },
    ] as { before: number; label: EnergyLabel }[],
    labelNewest: "A" as EnergyLabel,
  },

  solar: {
    /** kWp per paneel (430 Wp) */
    panelKwp: 0.43,
    /** m² per paneel (ca. 1,72 × 1,13 m), voor de schatting hoeveel panelen er op het dak passen */
    panelAreaM2: 1.92,
    /** deel van het geschikte dakoppervlak dat je kunt vullen: plat dak (frames met tussenruimte) en schuin dak (randen vrij) */
    roofFill: { flat: 0.5, pitched: 0.75 },
    /** kWh opbrengst per kWp per jaar, per dakoriëntatie */
    yieldPerKwp: { south: 950, eastwest: 800, flat: 850, north: 600 },
    /** installatiekosten: per paneel + vast bedrag */
    costPerPanel: 320,
    costFixed: 1400,
    /** aandeel van de opwek dat je direct zelf verbruikt */
    baseSelfUse: 0.3,
    /** extra direct eigenverbruik door slim thuisladen van de EV */
    smartChargingSelfUseBonus: 0.08,
    /** eigenverbruik is maximaal dit aandeel van de totale vraag */
    maxSelfUseShareOfDemand: 0.8,
  },

  battery: {
    /** kosten: per kWh capaciteit + vast bedrag */
    costPerKwh: 550,
    costFixed: 1500,
    /** kWh per jaar die een batterij verschuift per kWh capaciteit */
    shiftPerKwh: 250,
  },

  heatPump: {
    /** aandeel van het gas dat een hybride warmtepomp vervangt */
    hybridGasShare: 0.6,
    /** rendement (COP) hybride en volledig elektrische warmtepomp */
    hybridCop: 4,
    fullCop: 3.5,
    /** aanschafkosten en subsidie per type */
    none: { cost: 0, subsidy: 0 },
    hybrid: { cost: 4800, subsidy: 2100 },
    full: { cost: 14500, subsidy: 3500 },
  },

  ev: {
    /** kWh per gereden km */
    kwhPerKm: 0.17,
    /** kosten thuislaadpaal */
    chargerCost: 1350,
  },
};

export type CalcConfig = typeof defaultCalc;
