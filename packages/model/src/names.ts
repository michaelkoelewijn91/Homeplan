import type { CookingType, GlassType, HeatingType, InsulationLevel, MeasureKey, VentilationType } from "./building";

// Names of the measures and building states, shared by Homeplan's dictionaries (`t.measures`, `t.building`) and
// Ecoscope (Dutch only). Every other label lives in the app's own dictionary.

type Locale = "nl" | "en";

export type BuildingNames = {
  insulation: Record<InsulationLevel | "absent", string>;
  glass: Record<GlassType, string>;
  heating: Record<HeatingType, string>;
  ventilation: Record<VentilationType, string>;
  cooking: Record<CookingType, string>;
};

export const measureNames: Record<Locale, Record<MeasureKey, string>> = {
  nl: {
    facade: "Gevelisolatie",
    floor: "Vloerisolatie",
    flatRoof: "Plat dak isoleren",
    pitchedRoof: "Schuin dak isoleren",
    glazing: "HR++ glas",
    airSealing: "Kieren dichten",
    ventilation: "Vraaggestuurde ventilatie",
    showerRecovery: "Douche-wtw",
    solarBoiler: "Zonneboiler",
    induction: "Inductie koken",
    hp: "Warmtepomp",
    lowTemp: "Lage-temperatuurverwarming",
    solar: "Zonnepanelen",
    battery: "Thuisbatterij",
    ev: "Laadpaal",
  },
  en: {
    facade: "Wall insulation",
    floor: "Floor insulation",
    flatRoof: "Flat roof insulation",
    pitchedRoof: "Pitched roof insulation",
    glazing: "HR++ glazing",
    airSealing: "Draught-proofing",
    ventilation: "Demand-controlled ventilation",
    showerRecovery: "Shower heat recovery",
    solarBoiler: "Solar water heater",
    induction: "Induction cooking",
    hp: "Heat pump",
    lowTemp: "Low-temperature heating",
    solar: "Solar panels",
    battery: "Home battery",
    ev: "Charging point",
  },
};

/** Name of the heat pump measure once its type is known. */
export const heatPumpNames: Record<Locale, { hybrid: string; full: string }> = {
  nl: { hybrid: "Hybride warmtepomp", full: "Volledig elektrische warmtepomp" },
  en: { hybrid: "Hybrid heat pump", full: "All-electric heat pump" },
};

export const buildingNames: Record<Locale, BuildingNames> = {
  nl: {
    insulation: {
      none: "Geen isolatie",
      limited: "Beperkte isolatie",
      fair: "Redelijke isolatie",
      good: "Goede isolatie",
      excellent: "Zeer goede isolatie",
      absent: "Niet aanwezig",
    },
    glass: { single: "Enkel glas", double: "Dubbel glas", hrpp: "HR++ glas", triple: "Triple glas" },
    heating: { boiler: "Cv-ketel op gas", hybrid: "Hybride warmtepomp", heatPump: "Volledige warmtepomp" },
    ventilation: {
      natural: "Natuurlijke ventilatie",
      mechanical: "Mechanische afzuiging",
      demand: "Vraaggestuurd (CO₂)",
      balanced: "Balansventilatie met wtw",
      decentral: "Decentrale balansventilatie",
    },
    cooking: { gas: "Koken op gas", electric: "Elektrisch of keramisch", induction: "Inductie" },
  },
  en: {
    insulation: {
      none: "No insulation",
      limited: "Limited insulation",
      fair: "Fair insulation",
      good: "Good insulation",
      excellent: "Very good insulation",
      absent: "Not present",
    },
    glass: { single: "Single glazing", double: "Double glazing", hrpp: "HR++ glazing", triple: "Triple glazing" },
    heating: { boiler: "Gas boiler", hybrid: "Hybrid heat pump", heatPump: "Full heat pump" },
    ventilation: {
      natural: "Natural ventilation",
      mechanical: "Mechanical extraction",
      demand: "Demand-controlled (CO₂)",
      balanced: "Balanced ventilation with heat recovery",
      decentral: "Decentralised balanced ventilation",
    },
    cooking: { gas: "Gas cooking", electric: "Electric or ceramic", induction: "Induction" },
  },
};
