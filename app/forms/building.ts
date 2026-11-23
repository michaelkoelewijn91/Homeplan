import { z } from "zod";

import { energyLabels, type CalcConfig, type EnergyLabel } from "~/config/calculation";

// Static metadata for the home scan: building parts, installations, measures and packages.
// Every number lives in the tenant's CalcConfig.

const keys = <T extends object>(record: T) => Object.keys(record) as [keyof T & string, ...(keyof T & string)[]];

export type ScoreStatus = "poor" | "fair" | "good" | "none";

export const insulationLevels = {
  none: { label: "Geen isolatie", status: "poor" },
  limited: { label: "Beperkte isolatie", status: "poor" },
  fair: { label: "Redelijke isolatie", status: "fair" },
  good: { label: "Goede isolatie", status: "good" },
  excellent: { label: "Zeer goede isolatie", status: "good" },
} as const satisfies Record<string, { label: string; status: ScoreStatus }>;
export type InsulationLevel = keyof typeof insulationLevels;

export const roofLevels = {
  ...insulationLevels,
  absent: { label: "Niet aanwezig", status: "none" },
} as const satisfies Record<string, { label: string; status: ScoreStatus }>;
export type RoofLevel = keyof typeof roofLevels;

export const glassTypes = {
  single: { label: "Enkel glas", status: "poor" },
  double: { label: "Dubbel glas", status: "fair" },
  hrpp: { label: "HR++ glas", status: "good" },
  triple: { label: "Triple glas", status: "good" },
} as const satisfies Record<string, { label: string; status: ScoreStatus }>;
export type GlassType = keyof typeof glassTypes;

export const heatingTypes = {
  boiler: { label: "Cv-ketel op gas", status: "fair" },
  hybrid: { label: "Hybride warmtepomp", status: "good" },
  heatPump: { label: "Volledige warmtepomp", status: "good" },
} as const satisfies Record<string, { label: string; status: ScoreStatus }>;
export type HeatingType = keyof typeof heatingTypes;

export const ventilationTypes = {
  natural: { label: "Natuurlijke ventilatie", status: "poor" },
  mechanical: { label: "Mechanische afzuiging", status: "fair" },
  demand: { label: "Vraaggestuurd (CO₂)", status: "good" },
  balanced: { label: "Balansventilatie met wtw", status: "good" },
  decentral: { label: "Decentrale balansventilatie", status: "good" },
} as const satisfies Record<string, { label: string; status: ScoreStatus }>;
export type VentilationType = keyof typeof ventilationTypes;

export const cookingTypes = {
  gas: { label: "Koken op gas", status: "poor" },
  electric: { label: "Elektrisch of keramisch", status: "fair" },
  induction: { label: "Inductie", status: "good" },
} as const satisfies Record<string, { label: string; status: ScoreStatus }>;
export type CookingType = keyof typeof cookingTypes;

export const roofKinds = { pitched: "Schuin dak", flat: "Plat dak", mixed: "Schuin en plat" } as const;
export type RoofKind = keyof typeof roofKinds;

/** Scan fields; `null` means "use our assumption", so assumptions keep following the build year and label. */
export const buildingShape = {
  roofKind: z.enum(keys(roofKinds)),
  facade: z.enum(keys(insulationLevels)).nullable(),
  floor: z.enum(keys(roofLevels)).nullable(),
  flatRoof: z.enum(keys(roofLevels)).nullable(),
  pitchedRoof: z.enum(keys(roofLevels)).nullable(),
  glassGround: z.enum(keys(glassTypes)).nullable(),
  glassUpper: z.enum(keys(glassTypes)).nullable(),
  heating: z.enum(keys(heatingTypes)).nullable(),
  ventilation: z.enum(keys(ventilationTypes)).nullable(),
  cooking: z.enum(keys(cookingTypes)).nullable(),
  showerRecovery: z.boolean().nullable(),
  existingPanels: z.number().int().min(0).max(40),
};

export const buildingFields = Object.keys(buildingShape) as (keyof typeof buildingShape)[];

export type BuildingInput = { [K in keyof typeof buildingShape]: z.infer<(typeof buildingShape)[K]> };

export const baseBuildingDefaults: BuildingInput = {
  roofKind: "pitched",
  facade: null,
  floor: null,
  flatRoof: null,
  pitchedRoof: null,
  glassGround: null,
  glassUpper: null,
  heating: null,
  ventilation: null,
  cooking: null,
  showerRecovery: null,
  existingPanels: 0,
};

export type Building = {
  facade: InsulationLevel;
  floor: RoofLevel;
  flatRoof: RoofLevel;
  pitchedRoof: RoofLevel;
  glassGround: GlassType;
  glassUpper: GlassType;
  heating: HeatingType;
  ventilation: VentilationType;
  cooking: CookingType;
  showerRecovery: boolean;
};

const insulationOrder: InsulationLevel[] = ["none", "limited", "fair", "good", "excellent"];
const glassOrder: GlassType[] = ["single", "double", "hrpp", "triple"];

type Period = { before: number; facade: InsulationLevel; floor: InsulationLevel; roof: InsulationLevel; ground: GlassType; upper: GlassType; ventilation: VentilationType };

/** Typical state of a home by build year. Rough rules of thumb, always editable on the score step. */
const periods: Period[] = [
  { before: 1945, facade: "none", floor: "none", roof: "none", ground: "double", upper: "single", ventilation: "natural" },
  { before: 1975, facade: "none", floor: "none", roof: "limited", ground: "double", upper: "double", ventilation: "natural" },
  { before: 1992, facade: "limited", floor: "limited", roof: "limited", ground: "double", upper: "double", ventilation: "mechanical" },
  { before: 2006, facade: "fair", floor: "fair", roof: "good", ground: "hrpp", upper: "double", ventilation: "mechanical" },
  { before: 2015, facade: "good", floor: "good", roof: "good", ground: "hrpp", upper: "hrpp", ventilation: "mechanical" },
];
const newest: Omit<Period, "before"> = { facade: "excellent", floor: "excellent", roof: "excellent", ground: "hrpp", upper: "hrpp", ventilation: "demand" };

const raise = <T>(order: T[], value: T, by: number) => order[Math.min(order.length - 1, order.indexOf(value) + by)];

/**
 * What we assume about a home. A label clearly better than usual for its age (two or more classes) means earlier
 * improvements, so the assumed levels move up with it.
 */
export function assumedBuilding(input: {
  year: number;
  type: string;
  label: EnergyLabel;
  typicalLabel: EnergyLabel;
  roofKind: RoofKind;
}): Building {
  const period = periods.find((p) => input.year < p.before) ?? newest;
  const classes = energyLabels.indexOf(input.typicalLabel) - energyLabels.indexOf(input.label);
  const up = Math.max(0, classes - 1);
  const apartment = input.type === "apartment";
  const roof = raise(insulationOrder, period.roof, up);
  return {
    facade: raise(insulationOrder, period.facade, up),
    floor: apartment ? "absent" : raise(insulationOrder, period.floor, up),
    flatRoof: apartment || input.roofKind === "pitched" ? "absent" : roof,
    pitchedRoof: apartment || input.roofKind === "flat" ? "absent" : roof,
    glassGround: raise(glassOrder, period.ground, up),
    glassUpper: raise(glassOrder, period.upper, up),
    heating: "boiler",
    ventilation: period.ventilation,
    cooking: input.year >= 2018 ? "induction" : "gas",
    showerRecovery: false,
  };
}

/** The user's answers on top of our assumptions. */
export function resolveBuilding(input: BuildingInput, assumed: Building): Building {
  return {
    facade: input.facade ?? assumed.facade,
    floor: input.floor ?? assumed.floor,
    flatRoof: input.flatRoof ?? assumed.flatRoof,
    pitchedRoof: input.pitchedRoof ?? assumed.pitchedRoof,
    glassGround: input.glassGround ?? assumed.glassGround,
    glassUpper: input.glassUpper ?? assumed.glassUpper,
    heating: input.heating ?? assumed.heating,
    ventilation: input.ventilation ?? assumed.ventilation,
    cooking: input.cooking ?? assumed.cooking,
    showerRecovery: input.showerRecovery ?? assumed.showerRecovery,
  };
}

/** Rough surface areas in m², from the floor area and home type. */
export function buildingAreas(input: { type: keyof CalcConfig["building"]["exposure"]; area: number }, building: Building, calc: CalcConfig["building"]) {
  const storeys = input.type === "apartment" ? 1 : 2;
  const footprint = input.area / storeys;
  const wallGross = 4 * Math.sqrt(footprint) * calc.exposure[input.type] * calc.storeyHeight * storeys * calc.wallNetFactor;
  const glass = input.area * calc.glassShareOfFloor;
  const hasFlat = building.flatRoof !== "absent";
  const hasPitched = building.pitchedRoof !== "absent";
  const pitchedShare = hasFlat && hasPitched ? calc.pitchedShareWhenBoth : hasPitched ? 1 : 0;
  return {
    facade: Math.max(0, wallGross - glass),
    floor: building.floor === "absent" ? 0 : footprint * calc.floorShareOfFootprint,
    flatRoof: hasFlat ? footprint * (1 - pitchedShare) : 0,
    pitchedRoof: hasPitched ? footprint * pitchedShare * calc.roofPitchFactor : 0,
    glassGround: storeys === 1 ? glass : glass * calc.groundGlassShare,
    glassUpper: storeys === 1 ? 0 : glass * (1 - calc.groundGlassShare),
  };
}

/** Indicative insulation thickness in mm for a level, rounded to 5 mm. Display only; the calculation uses Rc. */
export function insulationThicknessMm(level: InsulationLevel, calc: CalcConfig["building"]) {
  if (level === "none") return 0;
  const metres = Math.max(0, calc.rc[level] - calc.bareConstructionRc) * calc.insulationLambda;
  return Math.round((metres * 1000) / 5) * 5;
}

// ------------------------------------------------------------------ measures

export const measures = {
  facade: { name: "Gevelisolatie", sub: "Spouw vullen of gevel isoleren", group: "insulation" },
  floor: { name: "Vloerisolatie", sub: "Isolatie onder de begane grond", group: "insulation" },
  flatRoof: { name: "Plat dak isoleren", sub: "Isolatie op de dakbedekking", group: "insulation" },
  pitchedRoof: { name: "Schuin dak isoleren", sub: "Isolatie aan de binnenkant", group: "insulation" },
  glazing: { name: "HR++ glas", sub: "Enkel en dubbel glas vervangen", group: "insulation" },
  airSealing: { name: "Kieren dichten", sub: "Minder tocht langs ramen, deuren en naden", group: "insulation" },
  ventilation: { name: "Vraaggestuurde ventilatie", sub: "Ventileert op basis van CO₂", group: "installation" },
  showerRecovery: { name: "Douche-wtw", sub: "Hergebruikt warmte van douchewater", group: "installation" },
  solarBoiler: { name: "Zonneboiler", sub: "Verwarmt je tapwater met de zon", group: "installation" },
  induction: { name: "Inductie koken", sub: "Koken zonder gas", group: "installation" },
  hp: { name: "Warmtepomp", sub: "Hybride of volledig elektrisch", group: "energy" },
  lowTemp: { name: "Lage-temperatuurverwarming", sub: "Grotere radiatoren of vloerverwarming", group: "energy" },
  solar: { name: "Zonnepanelen", sub: "Wek je eigen stroom op", group: "energy" },
  battery: { name: "Thuisbatterij", sub: "Bewaar zonnestroom voor later", group: "energy" },
  ev: { name: "Laadpaal", sub: "Laad je elektrische auto thuis", group: "energy" },
} as const;
export type MeasureKey = keyof typeof measures;
export const measureKeys = Object.keys(measures) as [MeasureKey, ...MeasureKey[]];

/** Order in which measures are stacked: insulate first, then installations, then generate. */
export const measureOrder: readonly MeasureKey[] = [
  "facade",
  "floor",
  "flatRoof",
  "pitchedRoof",
  "glazing",
  "airSealing",
  "ventilation",
  "showerRecovery",
  "solarBoiler",
  "induction",
  "ev",
  "hp",
  "lowTemp",
  "solar",
  "battery",
];

export const insulationMeasures = ["facade", "floor", "flatRoof", "pitchedRoof", "glazing"] as const satisfies readonly MeasureKey[];

// ------------------------------------------------------------------ variants

/** Ways to carry out a measure. One building part gets one variant, so it can never be counted twice. */
export const measureVariants = {
  facade: {
    cavity: { name: "Spouwmuurisolatie", sub: "De spouw van buitenaf vullen" },
    inside: { name: "Gevelisolatie binnenzijde", sub: "Een geïsoleerde voorzetwand" },
    outside: { name: "Gevelisolatie buitenzijde", sub: "Isolatie met nieuwe afwerking, vaak met vergunning" },
  },
  floor: {
    underside: { name: "Vloerisolatie", sub: "Isolatie onder de begane grond" },
    crawlspace: { name: "Bodemisolatie kruipruimte", sub: "Isolatie op de bodem, voor een lage kruipruimte" },
  },
  flatRoof: {
    onTop: { name: "Plat dak isoleren", sub: "Isolatie op de dakbedekking" },
    inside: { name: "Plat dak isoleren binnenzijde", sub: "Alleen als het van buitenaf niet kan: kans op vocht" },
  },
  pitchedRoof: {
    inside: { name: "Schuin dak isoleren", sub: "Isolatie aan de binnenkant" },
    outside: { name: "Schuin dak isoleren buitenzijde", sub: "Handig als de dakpannen toch vervangen worden" },
    atticFloor: { name: "Zoldervloer isoleren", sub: "Alleen voor een onverwarmde zolder" },
  },
  glazing: {
    hrpp: { name: "HR++ glas", sub: "In je bestaande kozijnen" },
    triple: { name: "Triple glas", sub: "Als je kozijnen het gewicht aankunnen" },
    hrppFrames: { name: "Nieuwe kozijnen met HR++", sub: "Kozijnen en glas samen vervangen" },
    tripleFrames: { name: "Nieuwe kozijnen met triple glas", sub: "De beste isolatie voor je ramen" },
  },
  ventilation: {
    demand: { name: "Vraaggestuurde ventilatie", sub: "Ventileert op basis van CO₂" },
    balanced: { name: "Balansventilatie met wtw", sub: "Centraal systeem met kanalen door de woning" },
    decentral: { name: "Decentrale balansventilatie", sub: "Wtw-units per ruimte, zonder kanalen" },
  },
} as const;

export type VariantMeasure = keyof typeof measureVariants;
export const variantMeasures = Object.keys(measureVariants) as VariantMeasure[];
export type MeasureVariants = { [K in VariantMeasure]: keyof (typeof measureVariants)[K] & string };

export const measureVariantsSchema = z
  .object({
    facade: z.enum(keys(measureVariants.facade)).optional(),
    floor: z.enum(keys(measureVariants.floor)).optional(),
    flatRoof: z.enum(keys(measureVariants.flatRoof)).optional(),
    pitchedRoof: z.enum(keys(measureVariants.pitchedRoof)).optional(),
    glazing: z.enum(keys(measureVariants.glazing)).optional(),
    ventilation: z.enum(keys(measureVariants.ventilation)).optional(),
  })
  .nullable();

/** The chosen variants, with defaults filled in. A home without a cavity can't get cavity insulation. */
export function resolveVariants(chosen: z.infer<typeof measureVariantsSchema>, hasCavity: boolean): MeasureVariants {
  const facade = chosen?.facade ?? (hasCavity ? "cavity" : "inside");
  return {
    facade: facade === "cavity" && !hasCavity ? "inside" : facade,
    floor: chosen?.floor ?? "underside",
    flatRoof: chosen?.flatRoof ?? "onTop",
    pitchedRoof: chosen?.pitchedRoof ?? "inside",
    glazing: chosen?.glazing ?? "hrpp",
    ventilation: chosen?.ventilation ?? "demand",
  };
}

/** Name and description of a measure in its chosen variant. */
export function measureLabel(key: MeasureKey, variants: MeasureVariants): { name: string; sub: string } {
  if (!(key in measureVariants)) return measures[key];
  const measure = key as VariantMeasure;
  return (measureVariants[measure] as Record<string, { name: string; sub: string }>)[variants[measure]];
}

export const belowGood = (level: RoofLevel) => level === "none" || level === "limited" || level === "fair";

/** Measures that would change something for this home. */
export function measureApplies(key: MeasureKey, b: Building, existingPanels: number) {
  switch (key) {
    case "facade":
    case "floor":
    case "flatRoof":
    case "pitchedRoof":
      return belowGood(b[key]);
    case "glazing":
      return b.glassGround === "single" || b.glassGround === "double" || b.glassUpper === "single" || b.glassUpper === "double";
    case "ventilation":
      return b.ventilation === "natural" || b.ventilation === "mechanical";
    case "showerRecovery":
      return !b.showerRecovery;
    case "induction":
      return b.cooking !== "induction";
    case "hp":
      return b.heating === "boiler";
    case "solar":
      return existingPanels === 0;
    case "solarBoiler":
      return b.heating !== "heatPump";
    case "airSealing":
    case "lowTemp":
    case "battery":
    case "ev":
      return true;
  }
}

// ------------------------------------------------------------------ packages

export const packageSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  description: z.string().min(1),
  /** Selected when the package is chosen. */
  required: z.array(z.enum(measureKeys)),
  /** Offered as an extra, off by default. */
  optional: z.array(z.enum(measureKeys)),
  /** Declarative rule; the first package whose rule matches is recommended, otherwise the first package. */
  recommendWhen: z
    .object({
      labelIn: z.array(z.enum(energyLabels)).optional(),
      builtBefore: z.number().int().optional(),
    })
    .nullable(),
});
export type ImprovementPackage = z.infer<typeof packageSchema>;

export const defaultPackages: ImprovementPackage[] = [
  {
    id: "basis",
    name: "Basis op orde",
    description: "Eerst de grootste warmtelekken dichten. Je woning wordt comfortabeler en je gasrekening daalt direct.",
    required: ["facade", "floor", "flatRoof", "pitchedRoof"],
    optional: ["glazing", "airSealing", "ventilation", "showerRecovery", "solarBoiler", "induction", "solar", "battery", "ev"],
    recommendWhen: null,
  },
  {
    id: "warmtepomp",
    name: "Klaar voor een warmtepomp",
    description: "Goed isoleren en ventileren, zodat je woning geschikt is om (grotendeels) van het gas af te gaan.",
    required: ["facade", "floor", "flatRoof", "pitchedRoof", "glazing", "ventilation", "hp"],
    optional: ["airSealing", "lowTemp", "induction", "showerRecovery", "solarBoiler", "solar", "battery", "ev"],
    recommendWhen: { labelIn: ["A", "B", "C"] },
  },
];

export function recommendedPackage(packages: readonly ImprovementPackage[], home: { label: EnergyLabel; year: number }) {
  const match = packages.find(({ recommendWhen: rule }) => {
    if (!rule) return false;
    if (rule.labelIn && !rule.labelIn.includes(home.label)) return false;
    if (rule.builtBefore !== undefined && home.year >= rule.builtBefore) return false;
    return true;
  });
  return match ?? packages[0];
}
