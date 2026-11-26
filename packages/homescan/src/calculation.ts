/** Energy label classes under NTA 8800, best first. */
export const energyLabels = ["A++++", "A+++", "A++", "A+", "A", "B", "C", "D", "E", "F", "G"] as const;
export type EnergyLabel = (typeof energyLabels)[number];
/** A–G: the classes our gas estimate and build-year assumptions are keyed on. */
export const baseLabels = ["A", "B", "C", "D", "E", "F", "G"] as const;
export type BaseLabel = (typeof baseLabels)[number];
/** A+ … A++++ count as A for everything keyed on A–G. */
export const baseLabel = (label: EnergyLabel): BaseLabel => (label.startsWith("A") ? "A" : (label as BaseLabel));

/**
 * Alle waarden waarmee de rekentool rekent, op één plek.
 * Grove Nederlandse gemiddelden voor een indicatieve schatting, geen offerte.
 * Bedragen in euro's, energie in kWh, gas in m³, CO₂ in kg.
 *
 * Dit zijn de standaardwaarden. Een gemeente (tenant) kan elk getal overschrijven
 * via `calc` in haar tenant-config; zie apps/homeplan/app/tenants/.
 */
export const defaultCalc = {
  /** standaard energietarieven die de gebruiker als startwaarde ziet */
  prices: {
    /** € per kWh stroom (gemiddelde grote energiebedrijven 2025) */
    electricity: 0.26,
    /** € per m³ gas (ACM 2026) */
    gas: 1.26,
  },

  energy: {
    /** kWh energie-inhoud per m³ aardgas */
    gasKwhPerM3: 9.78,
    /** rendement van een cv-ketel (ACM) */
    boilerEfficiency: 0.87,
    /** € per jaar vastrecht voor de gasaansluiting: netbeheer G4 (Stedin 2026, € 274) + levering (ACM 2026, € 98) */
    gasStandingCharge: 372,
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
    ] as { before: number; label: BaseLabel }[],
    labelNewest: "A" as BaseLabel,
  },

  /**
   * Energielabel volgens NTA 8800: de klasse volgt uit EP2, het primair fossiel energiegebruik (kWh/m² per jaar).
   * Klassegrenzen en primaire-energiefactoren: NTA 8800 / Regeling energieprestatie gebouwen (officieel).
   * Warm water per m² en de startwaarde per label: eigen schatting, niet geverifieerd.
   */
  nta8800: {
    /** bovengrens EP2 per klasse; boven de grens van F is het G */
    bands: { "A++++": 0, "A+++": 50, "A++": 75, "A+": 105, A: 160, B: 190, C: 250, D: 290, E: 335, F: 380 },
    /** EP2 waarmee we starten als er geen geregistreerde waarde is: ongeveer het midden van de klasse */
    fallbackEp2: { "A++++": 0, "A+++": 25, "A++": 63, "A+": 90, A: 133, B: 175, C: 220, D: 270, E: 313, F: 358, G: 420 },
    /** primaire-energiefactor: gas op calorische waarde, stroom van het net (ook voor teruggeleverde zonnestroom) */
    primaryFactor: { gas: 1, electricity: 1.45 },
    /** forfaitaire warmtevraag voor warm water (kWh warmte per m² gebruiksoppervlak per jaar) */
    hotWaterKwhPerM2: 15,
  },

  /** Warmteverlies per bouwdeel; het energielabel kalibreert de uitkomst. */
  building: {
    /** effectieve graaduren per jaar (kKh), na aftrek van zon en interne warmte */
    heatingKkh: 60,
    /** m³ gas per persoon per jaar voor warm water */
    hotWaterM3PerPerson: 60,
    /** m³ gas per jaar om te koken */
    cookingM3: 40,
    /** kWh per jaar om elektrisch te koken */
    electricCookingKwh: 180,
    /** deel van het warm water dat een douche-wtw bespaart */
    showerRecoverySaving: 0.3,
    /** effectieve Rc-waarde per isolatieniveau (m²K/W); "geen" ligt boven de theoretische waarde omdat slecht geïsoleerde woningen in de praktijk minder stoken */
    rc: { none: 0.7, limited: 1.3, fair: 2.5, good: 3.5, excellent: 5 },
    /** warmtegeleiding van gangbaar isolatiemateriaal (W/mK), alleen om een indicatieve dikte te tonen */
    insulationLambda: 0.035,
    /** theoretische Rc van een ongeïsoleerde constructie (m²K/W), alleen om een indicatieve dikte te tonen */
    bareConstructionRc: 0.35,
    /** U-waarde per glassoort (W/m²K) */
    glassU: { single: 5.2, double: 2.8, hrpp: 1.2, triple: 0.8 },
    /** deel van de gevelomtrek dat aan buitenlucht grenst */
    exposure: { apartment: 0.5, terraced: 0.5, corner: 0.75, semi: 0.75, detached: 1 },
    storeyHeight: 2.7,
    /** m² glas per m² woonoppervlak */
    glassShareOfFloor: 0.18,
    groundGlassShare: 0.55,
    /** deel van de bruto gevel dat echt geïsoleerd wordt */
    wallNetFactor: 0.8,
    /** een vloer grenst aan de kruipruimte, die warmer is dan buiten: zoveel van het verlies blijft over */
    floorLossFactor: 0.5,
    /** deel van het grondvlak met een te isoleren vloer */
    floorShareOfFootprint: 0.8,
    /** m² te isoleren schuin dak per m² grondvlak (de woonlaag onder het dak is vaak kleiner dan de begane grond) */
    roofPitchFactor: 0.9,
    /** deel van het dak dat schuin is als er ook een plat deel is */
    pitchedShareWhenBoth: 0.7,
    /** kWh warmte per m² woonoppervlak per jaar voor ventilatie bij factor 1 */
    ventilationHeatKwhPerM2: 26,
    /** warmtefactor en stroomverbruik (kWh/jaar) per ventilatiesysteem */
    ventilation: {
      natural: { heatFactor: 1, kwh: 0 },
      mechanical: { heatFactor: 1, kwh: 250 },
      demand: { heatFactor: 0.75, kwh: 180 },
      balanced: { heatFactor: 0.3, kwh: 300 },
      /** eigen schatting: wtw per ruimte, meestal niet in de hele woning */
      decentral: { heatFactor: 0.5, kwh: 200 },
    },
  },

  /**
   * Kosten: afgeleid van Milieu Centraal (hoekwoning, nov. 2026), behalve plat dak, gevel aan binnen-/buitenzijde en
   * ventilatie: dat zijn eigen schattingen.
   * ISDE: tarieven 2026 van RVO. Controleer ze jaarlijks; per 2027 wijzigt de regeling.
   */
  measures: {
    costPerM2: {
      facadeCavity: 21,
      facadeInner: 130,
      floor: 46,
      flatRoof: 125,
      pitchedRoof: 117,
      glazing: 214,
      // Eigen schattingen, niet geverifieerd (Milieu Centraal publiceert hiervoor geen bedragen).
      facadeOuter: 180,
      floorCrawlspace: 30,
      flatRoofInside: 95,
      atticFloor: 50,
      glazingTriple: 270,
      glazingHrppFrames: 650,
      glazingTripleFrames: 680,
    },
    /** vóór dit bouwjaar is er meestal geen spouw */
    cavityFromYear: 1925,
    cost: {
      ventilation: 3200,
      showerRecovery: 800,
      induction: 1600,
      // Zonneboiler: Milieu Centraal (2,5 m² / 120 l en 4 m² / 180 l). De rest: eigen schatting, niet geverifieerd.
      solarBoilerSmall: 4100,
      solarBoilerLarge: 5800,
      ventilationBalanced: 7000,
      ventilationDecentral: 4200,
      airSealing: 500,
      lowTemp: 3000,
    },
    /** vanaf dit aantal bewoners rekenen we met de grote zonneboiler */
    solarBoilerLargeFromPersons: 4,
    /** deel van het warm water dat een zonneboiler bespaart (Milieu Centraal) */
    solarBoilerHotWaterSaving: 0.45,
    /** ISDE zonneboiler (voorbeeldbedragen Milieu Centraal); alleen voor woningen van vóór dit bouwjaar */
    isdeSolarBoiler: { small: 1200, large: 1800, builtBefore: 2019 },
    /** eigen schatting: kierdichting verlaagt het ventilatieverlies met deze factor, voor woningen van vóór dit bouwjaar */
    airSealingHeatFactor: 0.9,
    airSealingBuiltBefore: 2006,
    /** eigen schatting: hogere COP van een warmtepomp met lage-temperatuurafgifte */
    lowTempCopBonus: 0.3,
    /** ISDE per m² bij één maatregel; `facadeOther` is gevelisolatie zonder spouw */
    isdePerM2: {
      facadeCavity: 5.25,
      facadeOther: 20.25,
      floor: 5.5,
      floorCrawlspace: 3,
      flatRoof: 16.25,
      pitchedRoof: 16.25,
      atticFloor: 4,
      glazing: 25,
      glazingTripleFrames: 111,
    },
    /** factor op de isolatie-ISDE bij twee of meer isolatiemaatregelen, of isolatie met een warmtepomp */
    isdeCombinationFactor: 2,
    /** subsidiabele m² per maatregel; plat en schuin dak tellen samen */
    isdeLimits: {
      facade: { min: 10, max: 170 },
      floor: { min: 20, max: 130 },
      roof: { min: 20, max: 200 },
      atticFloor: { min: 20, max: 130 },
      glazing: { min: 3, max: 45 },
    },
    /** vast ISDE-bedrag voor ventilatie, alleen samen met minstens één isolatiemaatregel */
    isdeVentilation: 400,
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
    /** rendement (COP) hybride en volledig elektrische warmtepomp (volledig: SmartTwin-tarievencheck 2026) */
    hybridCop: 4,
    fullCop: 3.78,
    /** aanschafkosten en subsidie per type */
    none: { cost: 0, subsidy: 0 },
    hybrid: { cost: 6200, subsidy: 2125 },
    full: { cost: 12000, subsidy: 3025 },
  },

  ev: {
    /** kWh per gereden km */
    kwhPerKm: 0.17,
    /** kosten thuislaadpaal */
    chargerCost: 1350,
  },
};

export type CalcConfig = typeof defaultCalc;
