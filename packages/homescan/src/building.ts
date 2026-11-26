import { deepMerge, isPlainObject, localized } from "@sustainability/tenants";
import { z } from "zod";

import { baseLabels, type BaseLabel, type CalcConfig } from "./calculation";

// Static metadata for the home scan: building parts, installations, measures and packages.
// Every number lives in the tenant's CalcConfig.

const keys = <T extends object>(record: T) => Object.keys(record) as [keyof T & string, ...(keyof T & string)[]];

export type ScoreStatus = "poor" | "fair" | "good" | "none";

export const insulationLevels = {
  none: "poor",
  limited: "poor",
  fair: "fair",
  good: "good",
  excellent: "good",
} as const satisfies Record<string, ScoreStatus>;
export type InsulationLevel = keyof typeof insulationLevels;

export const roofLevels = { ...insulationLevels, absent: "none" } as const satisfies Record<string, ScoreStatus>;
type RoofLevel = keyof typeof roofLevels;

export const glassTypes = { single: "poor", double: "fair", hrpp: "good", triple: "good" } as const satisfies Record<string, ScoreStatus>;
export type GlassType = keyof typeof glassTypes;

export const heatingTypes = { boiler: "fair", hybrid: "good", heatPump: "good" } as const satisfies Record<string, ScoreStatus>;
type HeatingType = keyof typeof heatingTypes;

export const ventilationTypes = {
  natural: "poor",
  mechanical: "fair",
  demand: "good",
  balanced: "good",
  decentral: "good",
} as const satisfies Record<string, ScoreStatus>;
type VentilationType = keyof typeof ventilationTypes;

export const cookingTypes = { gas: "poor", electric: "fair", induction: "good" } as const satisfies Record<string, ScoreStatus>;
type CookingType = keyof typeof cookingTypes;

const roofKinds = ["pitched", "flat", "mixed"] as const;
type RoofKind = (typeof roofKinds)[number];

/** Scan fields; `null` means "use our assumption", so assumptions keep following the build year and label. */
export const buildingShape = {
  roofKind: z.enum(roofKinds),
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
  label: BaseLabel;
  typicalLabel: BaseLabel;
  roofKind: RoofKind;
}): Building {
  const period = periods.find((p) => input.year < p.before) ?? newest;
  const classes = baseLabels.indexOf(input.typicalLabel) - baseLabels.indexOf(input.label);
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
    // New homes are built without a gas connection since 1 July 2018 (Gaswet), so they heat with a heat pump.
    heating: input.year >= 2018 ? "heatPump" : "boiler",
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

export const measureKeys = [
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
  "hp",
  "lowTemp",
  "solar",
  "battery",
  "ev",
] as const;
export type MeasureKey = (typeof measureKeys)[number];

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
  facade: ["cavity", "inside", "outside"],
  floor: ["underside", "crawlspace"],
  flatRoof: ["onTop", "inside"],
  pitchedRoof: ["inside", "outside", "atticFloor"],
  glazing: ["hrpp", "triple", "hrppFrames", "tripleFrames"],
  ventilation: ["demand", "balanced", "decentral"],
} as const;

export type VariantMeasure = keyof typeof measureVariants;
export const variantMeasures = Object.keys(measureVariants) as VariantMeasure[];
export type MeasureVariants = { [K in VariantMeasure]: (typeof measureVariants)[K][number] };

export const measureVariantsSchema = z
  .object({
    facade: z.enum(measureVariants.facade).optional(),
    floor: z.enum(measureVariants.floor).optional(),
    flatRoof: z.enum(measureVariants.flatRoof).optional(),
    pitchedRoof: z.enum(measureVariants.pitchedRoof).optional(),
    glazing: z.enum(measureVariants.glazing).optional(),
    ventilation: z.enum(measureVariants.ventilation).optional(),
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

const belowGood = (level: RoofLevel) => level === "none" || level === "limited" || level === "fair";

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
  name: localized(z.string().min(1)),
  description: localized(z.string().min(1)),
  /** Selected when the package is chosen. */
  required: z.array(z.enum(measureKeys)),
  /** Offered as an extra, off by default. */
  optional: z.array(z.enum(measureKeys)),
  /** Declarative rule; the first package whose rule matches is recommended, otherwise the first package. */
  recommendWhen: z
    .object({
      labelIn: z.array(z.enum(baseLabels)).optional(),
      builtBefore: z.number().int().optional(),
    })
    .nullable(),
});
export type ImprovementPackage = z.infer<typeof packageSchema>;

export const defaultPackages: ImprovementPackage[] = [
  {
    id: "basis",
    name: { nl: "Basis op orde", en: "Get the basics right" },
    description: {
      nl: "Eerst de grootste warmtelekken dichten. Je woning wordt comfortabeler en je gasrekening daalt direct.",
      en: "Seal the biggest heat leaks first. Your home gets more comfortable and your gas bill drops right away.",
    },
    required: ["facade", "floor", "flatRoof", "pitchedRoof"],
    optional: ["glazing", "airSealing", "ventilation", "showerRecovery", "solarBoiler", "induction", "solar", "battery", "ev"],
    recommendWhen: null,
  },
  {
    id: "warmtepomp",
    name: { nl: "Klaar voor een warmtepomp", en: "Ready for a heat pump" },
    description: {
      nl: "Goed isoleren en ventileren, zodat je woning geschikt is om (grotendeels) van het gas af te gaan.",
      en: "Insulate and ventilate well, so your home is ready to (largely) stop using gas.",
    },
    required: ["facade", "floor", "flatRoof", "pitchedRoof", "glazing", "ventilation", "hp"],
    optional: ["airSealing", "lowTemp", "induction", "showerRecovery", "solarBoiler", "solar", "battery", "ev"],
    recommendWhen: { labelIn: ["A", "B", "C"] },
  },
];

export function recommendedPackage(packages: readonly ImprovementPackage[], home: { label: BaseLabel; year: number }) {
  const match = packages.find(({ recommendWhen: rule }) => {
    if (!rule) return false;
    if (rule.labelIn && !rule.labelIn.includes(home.label)) return false;
    if (rule.builtBefore !== undefined && home.year >= rule.builtBefore) return false;
    return true;
  });
  return match ?? packages[0];
}

/**
 * A tenant's package list with the defaults filled in: a package with the id of a default package is merged over that
 * package (`{ id: "basis" }` = unchanged). Anything that is not an array passes through for the schema to reject.
 */
export function withDefaultPackages(packages: unknown): unknown {
  if (!Array.isArray(packages)) return packages;
  return packages.map((p: unknown) => {
    const base = defaultPackages.find((d) => isPlainObject(p) && d.id === p.id);
    return base ? deepMerge(base, p) : p;
  });
}
