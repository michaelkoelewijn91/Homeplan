import type { Localized } from "@sustainability/tenants";
import { z } from "zod";

import { baseLabel, energyLabels, type BaseLabel, type CalcConfig, type EnergyLabel } from "./calculation";
import {
  assumedBuilding,
  baseBuildingDefaults,
  buildingAreas,
  buildingFields,
  buildingShape,
  defaultPackages,
  insulationMeasures,
  measureApplies,
  measureKeys,
  measureOrder,
  measureVariantsSchema,
  recommendedPackage,
  resolveBuilding,
  resolveVariants,
  type Building,
  type ImprovementPackage,
  type MeasureKey,
  type MeasureVariants,
} from "./building";

export { energyLabels, measureKeys, type EnergyLabel, type MeasureKey };

// Option ids; their labels live in Homeplan's app/i18n/messages. Every number lives in the tenant's CalcConfig,
// so the calculation is built per tenant with createPlanModel().

export const homeTypes = ["apartment", "terraced", "corner", "semi", "detached"] as const;
export type HomeType = (typeof homeTypes)[number];

export const orientations = ["south", "eastwest", "flat", "north"] as const;
export type Orientation = (typeof orientations)[number];

export const batterySizes = [0, 5, 10, 15] as const;

export const heatPumps = ["none", "hybrid", "full"] as const;
type HeatPump = (typeof heatPumps)[number];

/** Validation messages are keys; the form translates them with `t.errors`. */
export const formErrors = [
  "postcodeRequired",
  "postcodeInvalid",
  "houseNumberRequired",
  "digitsOnly",
  "additionTooLong",
  "lettersAndDigitsOnly",
  "yearInFuture",
  "wozRequired",
  "wozMin",
  "wozMax",
  "electricityPriceRequired",
  "electricityPriceMin",
  "electricityPriceMax",
  "gasPriceRequired",
  "gasPriceMin",
  "gasPriceMax",
] as const;
export type FormError = (typeof formErrors)[number];
const error = (key: FormError) => key;

/**
 * Newest build year the form accepts (this year). A function, not a constant: Cloudflare Workers freeze the
 * clock at 1970 while a module loads, so a module-level `new Date()` would cap every build year at 1970.
 */
export const maxBuildYear = () => new Date().getFullYear();

export const homePlanSchema = z.object({
  postcode: z
    .string()
    .trim()
    .min(1, error("postcodeRequired"))
    .regex(/^[1-9][0-9]{3} ?[A-Za-z]{2}$/, error("postcodeInvalid")),
  houseNumber: z
    .string()
    .trim()
    .min(1, error("houseNumberRequired"))
    .regex(/^[1-9][0-9]{0,4}$/, error("digitsOnly")),
  houseNumberAddition: z
    .string()
    .trim()
    .max(6, error("additionTooLong"))
    .regex(/^[A-Za-z0-9-]*$/, error("lettersAndDigitsOnly")),
  type: z.enum(homeTypes),
  year: z.number().int().min(1900).refine((year) => year <= maxBuildYear(), error("yearInFuture")),
  area: z.number().min(30).max(350),
  label: z.enum([...energyLabels, "unknown"]),
  /** EP2 (kWh/m² per jaar) of the registered label; only used while `label` still matches its class. */
  ep2: z.number().min(-500).max(2000).nullable(),
  woz: z
    .number({ error: error("wozRequired") })
    .min(50_000, error("wozMin"))
    .max(5_000_000, error("wozMax")),
  persons: z.number().int().min(1).max(8),
  elec: z.number().min(800).max(9000).nullable(),
  gas: z.number().min(0).max(4000).nullable(),
  pe: z
    .number({ error: error("electricityPriceRequired") })
    .min(0.05, error("electricityPriceMin"))
    .max(1.5, error("electricityPriceMax")),
  pg: z
    .number({ error: error("gasPriceRequired") })
    .min(0.2, error("gasPriceMin"))
    .max(4, error("gasPriceMax")),
  solarOn: z.boolean(),
  orient: z.enum(orientations),
  panels: z.number().int().min(4).max(40),
  battery: z.union(batterySizes.map((size) => z.literal(size))),
  ev: z.boolean(),
  km: z.number().min(5000).max(40_000),
  home: z.number().min(0).max(100),
  smart: z.boolean(),
  hp: z.enum(heatPumps),
  ...buildingShape,
  /** Chosen package; null = the recommended one. */
  packageId: z.string().nullable(),
  /** Ticked measures; null = the package's required measures. */
  selectedMeasures: z.array(z.enum(measureKeys)).nullable(),
  /** How each measure is carried out; null or a missing key = the default variant. */
  measureVariants: measureVariantsSchema,
});

export type HomePlanInput = z.infer<typeof homePlanSchema>;

/** Starting values; energy prices come from the tenant's calc config (see createPlanModel). */
const baseInputDefaults: Omit<HomePlanInput, "pe" | "pg"> = {
  postcode: "",
  houseNumber: "",
  houseNumberAddition: "",
  type: "terraced",
  year: 1985,
  area: 120,
  label: "C",
  ep2: null,
  woz: 385_000,
  persons: 3,
  elec: null,
  gas: null,
  solarOn: true,
  orient: "south",
  panels: 10,
  battery: 5,
  ev: true,
  km: 15_000,
  home: 80,
  smart: true,
  hp: "hybrid",
  ...baseBuildingDefaults,
  packageId: null,
  selectedMeasures: null,
  measureVariants: null,
};

// ------------------------------------------------------------------ steps

/** All steps in order. The index is the step's fixed position, used by the 3D camera presets. Labels: `t.steps`. */
export const allSteps = [
  { id: "address", fields: ["postcode", "houseNumber", "houseNumberAddition"] },
  { id: "confirm", fields: ["type", "year", "area", "label", "woz"] },
  { id: "household", fields: ["persons", "elec", "gas", "pe", "pg"] },
  { id: "score", fields: buildingFields },
  { id: "package", fields: ["packageId", "selectedMeasures", "measureVariants", "orient", "panels", "battery", "hp", "km", "home", "smart"] },
  { id: "actions", fields: [] },
] as const satisfies readonly { id: string; fields: readonly (keyof HomePlanInput)[] }[];

export type StepId = (typeof allSteps)[number]["id"];
export type Step = (typeof allSteps)[number];

/** Energy measures a tenant may switch off (the name `steps` in the tenant config is kept for compatibility). */
export const optionalSteps = ["solar", "battery", "heatPump", "ev"] as const;
type OptionalStep = (typeof optionalSteps)[number];

/** Input values that mean "this upgrade is not part of the plan", used when a step is switched off. */
const offValues: Record<OptionalStep, Partial<HomePlanInput>> = {
  solar: { solarOn: false },
  battery: { battery: 0 },
  heatPump: { hp: "none" },
  ev: { ev: false },
};

// ------------------------------------------------------------------ local subsidies

export type LocalScheme = {
  id: string;
  kind: "subsidy" | "loan";
  name: Localized;
  description: Localized;
  url: string | null;
  /** Which measure it applies to; "any" applies to the total investment. */
  appliesTo: MeasureKey | "any";
  /** For a subsidy: the amount deducted. Ignored for a loan (shown as information only). */
  amount: { type: "fixed"; value: number } | { type: "percentage"; value: number; max: number | null };
};

const schemeAmount = (scheme: LocalScheme, investment: number) => {
  if (scheme.kind !== "subsidy" || investment <= 0) return 0;
  const a = scheme.amount;
  const raw = a.type === "fixed" ? a.value : Math.min((investment * a.value) / 100, a.max ?? Infinity);
  return Math.min(investment, raw);
};

// ------------------------------------------------------------------ the model

type PlanModelOptions = {
  calc: CalcConfig;
  /** Optional steps that are switched on. */
  steps: readonly OptionalStep[];
  schemes: readonly LocalScheme[];
  inputDefaults?: Partial<HomePlanInput>;
  packages?: readonly ImprovementPackage[];
};

const stepOfMeasure: Partial<Record<MeasureKey, OptionalStep>> = { solar: "solar", battery: "battery", hp: "heatPump", ev: "ev" };

/** Builds everything that depends on tenant configuration: option prices, defaults, steps and the calculation. */
export function createPlanModel({ calc, steps: enabled, schemes, inputDefaults, packages = defaultPackages }: PlanModelOptions) {
  const factor = calc.usageEstimate.homeTypeFactor;
  const yieldPerKwp = calc.solar.yieldPerKwp;
  const chargerCost = calc.ev.chargerCost;

  const heatPumpOptions = {
    none: calc.heatPump.none,
    hybrid: calc.heatPump.hybrid,
    full: calc.heatPump.full,
  } satisfies Record<HeatPump, { cost: number; subsidy: number }>;

  const batteryCost = (capacity: number) =>
    capacity > 0 ? capacity * calc.battery.costPerKwh + calc.battery.costFixed : 0;
  const solarCost = (panels: number) => panels * calc.solar.costPerPanel + calc.solar.costFixed;

  const steps = allSteps;
  const measureEnabled = (key: MeasureKey) => {
    const step = stepOfMeasure[key];
    return !step || enabled.includes(step);
  };
  const forced: Partial<HomePlanInput> = Object.assign(
    {},
    ...optionalSteps.filter((id) => !enabled.includes(id)).map((id) => offValues[id]),
  );

  const defaults: HomePlanInput = {
    ...baseInputDefaults,
    pe: calc.prices.electricity,
    pg: calc.prices.gas,
    ...inputDefaults,
    ...forced,
  };

  /** Replaces every invalid field with its default, so the live estimate keeps working while typing; pins switched-off steps. */
  function coerceInput(values: Partial<Record<keyof HomePlanInput, unknown>>): HomePlanInput {
    const result: Record<string, unknown> = { ...defaults };
    for (const key of Object.keys(homePlanSchema.shape) as (keyof HomePlanInput)[]) {
      const parsed = homePlanSchema.shape[key].safeParse(values[key]);
      if (parsed.success) result[key] = parsed.data;
    }
    return { ...(result as HomePlanInput), ...forced };
  }

  function labelForYear(year: number): BaseLabel {
    const { labelByYear, labelNewest } = calc.usageEstimate;
    return labelByYear.find((step) => year < step.before)?.label ?? labelNewest;
  }

  function estimateUsage(input: { type: HomeType; year: number; area: number; label: EnergyLabel | "unknown"; persons: number }) {
    const label: EnergyLabel = input.label === "unknown" ? labelForYear(input.year) : input.label;
    const { gasPerM2, elecBase, elecPerPerson, elecPerM2 } = calc.usageEstimate;
    return {
      label,
      gas: Math.round((input.area * gasPerM2[baseLabel(label)] * factor[input.type]) / 10) * 10,
      elec: Math.round((elecBase + elecPerPerson * input.persons + input.area * elecPerM2) / 50) * 50,
    };
  }

  /** The home as we assume it, with the user's answers on top. */
  function buildingFor(input: HomePlanInput) {
    const typicalLabel = labelForYear(input.year);
    const label = input.label === "unknown" ? typicalLabel : baseLabel(input.label);
    const assumed = assumedBuilding({ year: input.year, type: input.type, label, typicalLabel, roofKind: input.roofKind });
    return { assumed, building: resolveBuilding(input, assumed) };
  }

  /** Which package is active and which of its measures apply and are ticked. */
  function selectionFor(input: HomePlanInput) {
    const { building } = buildingFor(input);
    const label = estimateUsage(input).label;
    const recommended = recommendedPackage(packages, { label: baseLabel(label), year: input.year });
    const active = packages.find((p) => p.id === input.packageId) ?? recommended;
    const hasHeatPump = building.heating !== "boiler";
    const usable = (key: MeasureKey) => {
      if (!measureEnabled(key) || !measureApplies(key, building, input.existingPanels)) return false;
      if (key === "airSealing") return input.year < calc.measures.airSealingBuiltBefore;
      if (key === "lowTemp") return hasHeatPump || measureEnabled("hp");
      return true;
    };
    const required = active.required.filter(usable);
    const optional = active.optional.filter((key) => usable(key) && !required.includes(key));
    const chosen = new Set<MeasureKey>((input.selectedMeasures ?? required).filter(usable));
    // A battery needs panels, either already on the roof or in this plan.
    const batteryPossible = input.existingPanels > 0 || chosen.has("solar");
    if (!batteryPossible) chosen.delete("battery");
    const lowTempPossible = hasHeatPump || chosen.has("hp");
    if (!lowTempPossible) chosen.delete("lowTemp");
    // A solar boiler saves little next to a fully electric heat pump.
    const solarBoilerPossible = !(chosen.has("hp") && input.hp === "full");
    if (!solarBoilerPossible) chosen.delete("solarBoiler");
    return {
      recommended,
      active,
      required,
      optional,
      selected: measureOrder.filter((key) => chosen.has(key)),
      batteryPossible,
      lowTempPossible,
      solarBoilerPossible,
    };
  }

  /** Space heating in m³ gas-equivalent for a building state, before calibration. */
  function spaceHeatM3(input: HomePlanInput, b: Building, sealed = false) {
    const c = calc.building;
    const a = buildingAreas(input, b, c);
    const opaque = (area: number, level: keyof typeof c.rc | "absent") => (level === "absent" ? 0 : area / c.rc[level]);
    const wPerK =
      opaque(a.facade, b.facade) +
      opaque(a.floor, b.floor) * c.floorLossFactor +
      opaque(a.flatRoof, b.flatRoof) +
      opaque(a.pitchedRoof, b.pitchedRoof) +
      a.glassGround * c.glassU[b.glassGround] +
      a.glassUpper * c.glassU[b.glassUpper];
    const sealing = sealed ? calc.measures.airSealingHeatFactor : 1;
    const kwh = (wPerK * c.heatingKkh) + input.area * c.ventilationHeatKwhPerM2 * c.ventilation[b.ventilation].heatFactor * sealing;
    return kwh / (calc.energy.gasKwhPerM3 * calc.energy.boilerEfficiency);
  }

  /** The building after a set of measures. */
  function improved(b: Building, on: ReadonlySet<MeasureKey>, variants: MeasureVariants): Building {
    const insulate = <T extends string>(key: MeasureKey, level: T) =>
      on.has(key) && (level === "none" || level === "limited" || level === "fair") ? ("good" as const) : level;
    const newGlass = variants.glazing === "triple" || variants.glazing === "tripleFrames" ? "triple" : "hrpp";
    const glass = (type: Building["glassGround"]) => (on.has("glazing") && (type === "single" || type === "double") ? newGlass : type);
    return {
      ...b,
      facade: insulate("facade", b.facade),
      floor: insulate("floor", b.floor),
      flatRoof: insulate("flatRoof", b.flatRoof),
      pitchedRoof: insulate("pitchedRoof", b.pitchedRoof),
      glassGround: glass(b.glassGround),
      glassUpper: glass(b.glassUpper),
      ventilation: on.has("ventilation") && (b.ventilation === "natural" || b.ventilation === "mechanical") ? variants.ventilation : b.ventilation,
      cooking: on.has("induction") ? "induction" : b.cooking,
      showerRecovery: b.showerRecovery || on.has("showerRecovery"),
    };
  }

  /** NTA 8800 class for an EP2 value (kWh/m² per jaar). */
  function labelForEp2(ep2: number): EnergyLabel {
    const { bands } = calc.nta8800;
    return energyLabels.find((l) => l !== "G" && ep2 <= bands[l]) ?? "G";
  }

  function calculatePlan(rawInput: HomePlanInput) {
    const selection = selectionFor(rawInput);
    const on = new Set(selection.selected);
    // The measure ticks decide what is in the plan; the settings only say how.
    const input: HomePlanInput = {
      ...rawInput,
      solarOn: on.has("solar") && rawInput.solarOn,
      battery: on.has("battery") ? rawInput.battery || 5 : 0,
      hp: on.has("hp") ? (rawInput.hp === "none" ? "hybrid" : rawInput.hp) : "none",
      ev: on.has("ev") && rawInput.ev,
    };
    const estimate = estimateUsage(input);
    const { assumed, building } = buildingFor(input);
    const { energy, co2, solar, heatPump } = calc;
    const c = calc.building;
    const hp = input.hp;
    const hasCavity = input.year >= calc.measures.cavityFromYear;
    const variants = resolveVariants(input.measureVariants, hasCavity);

    const hotWater = c.hotWaterM3PerPerson * input.persons;
    const cookingNow = building.cooking === "gas" ? c.cookingM3 : 0;
    const assumedCooking = assumed.cooking === "gas" ? c.cookingM3 : 0;
    // Calibrate on the label: our assumed home uses exactly the gas that belongs to its label.
    const targetSpace = Math.max(estimate.gas - hotWater - assumedCooking, estimate.gas * 0.15);
    const calibration = targetSpace / Math.max(spaceHeatM3(input, assumed), 1);

    const heatWith = (b: Building, shower: boolean, sealed = false, solarBoiler = false) =>
      spaceHeatM3(input, b, sealed) * calibration +
      hotWater * (shower ? 1 - c.showerRecoverySaving : 1) * (solarBoiler ? 1 - calc.measures.solarBoilerHotWaterSaving : 1);
    const heatNow = heatWith(building, building.showerRecovery);
    const heatKwh = (m3: number) => m3 * energy.gasKwhPerM3 * energy.boilerEfficiency;
    /** Gas burnt and heat pump kWh for a heat demand with a given heating system. */
    const heatSplit = (heat: number, system: Building["heating"] | "hybridNew" | "fullNew", copBonus = 0) => {
      if (system === "hybrid" || system === "hybridNew") {
        return { gas: heat * (1 - heatPump.hybridGasShare), kwh: heatKwh(heat * heatPump.hybridGasShare) / (heatPump.hybridCop + copBonus) };
      }
      if (system === "heatPump" || system === "fullNew") return { gas: 0, kwh: heatKwh(heat) / (heatPump.fullCop + copBonus) };
      return { gas: heat, kwh: 0 };
    };

    const splitNow = heatSplit(heatNow, building.heating);

    // NTA 8800 view of the same home: standard hot water instead of the residents', no cooking or household use,
    // and all solar on the building credited (also what is fed back).
    const nta = calc.nta8800;
    const hotWaterNta = (input.area * nta.hotWaterKwhPerM2) / (energy.gasKwhPerM3 * energy.boilerEfficiency);
    const modelGasNow = splitNow.gas + cookingNow;
    // Real usage from the energy bill overrides the model; measures then save the same share of it.
    const gasScale = rawInput.gas !== null && modelGasNow > 0 ? rawInput.gas / modelGasNow : 1;
    const gas = rawInput.gas ?? Math.round(modelGasNow / 10) * 10;
    const elec = rawInput.elec ?? estimate.elec + splitNow.kwh + (building.cooking === "gas" ? 0 : c.electricCookingKwh);

    const evKwh = input.ev ? input.km * calc.ev.kwhPerKm : 0;
    const orientYield = yieldPerKwp[input.orient];
    const existingKwp = input.existingPanels * solar.panelKwp;
    const systemKwp = input.panels * solar.panelKwp;

    // Yearly cost and CO₂ with a given set of measures switched on.
    const scenario = (active: ReadonlySet<MeasureKey>, carKwh = evKwh) => {
      const after = improved(building, active, variants);
      const heat = heatWith(after, after.showerRecovery, active.has("airSealing"), active.has("solarBoiler"));
      const system = active.has("hp") ? (hp === "full" ? "fullNew" : "hybridNew") : building.heating;
      const split = heatSplit(heat, system, active.has("lowTemp") ? calc.measures.lowTempCopBonus : 0);
      const cookingGas = after.cooking === "gas" ? c.cookingM3 : 0;
      const gasLeft = (split.gas + cookingGas) * gasScale;
      const gasStanding = gasLeft > 0.5 ? energy.gasStandingCharge : 0;
      const fans = c.ventilation[after.ventilation].kwh - c.ventilation[building.ventilation].kwh;
      const cookingKwh = after.cooking !== "gas" && building.cooking === "gas" ? c.electricCookingKwh : 0;
      const heatPumpKwh = split.kwh;
      const charging = active.has("ev");
      const homeKwh = charging ? (carKwh * input.home) / 100 : 0;
      const publicKwh = carKwh - homeKwh;
      const demand = elec - splitNow.kwh + heatPumpKwh + fans + cookingKwh + homeKwh;
      const production = (existingKwp + (active.has("solar") && input.solarOn ? systemKwp : 0)) * orientYield;
      const selfRate = solar.baseSelfUse + (charging && input.smart && input.home > 0 ? solar.smartChargingSelfUseBonus : 0);
      let selfUse = production * selfRate;
      if (active.has("battery") && input.battery > 0 && production > 0) {
        selfUse += Math.min(input.battery * calc.battery.shiftPerKwh, production - selfUse);
      }
      selfUse = Math.min(selfUse, demand * solar.maxSelfUseShareOfDemand);
      const ntaHeat =
        spaceHeatM3(input, after, active.has("airSealing")) * calibration +
        hotWaterNta * (after.showerRecovery ? 1 - c.showerRecoverySaving : 1) * (active.has("solarBoiler") ? 1 - calc.measures.solarBoilerHotWaterSaving : 1);
      const ntaSplit = heatSplit(ntaHeat, system, active.has("lowTemp") ? calc.measures.lowTempCopBonus : 0);
      const imported = demand - selfUse;
      const exported = production - selfUse;
      return {
        cost:
          imported * input.pe -
          exported * energy.feedInTariff +
          publicKwh * energy.publicChargingPrice +
          gasLeft * input.pg +
          gasStanding,
        co2: gasLeft * co2.perM3Gas + Math.max(0, imported + publicKwh - exported) * co2.perKwh,
        gasLeft,
        heatPumpKwh,
        demand,
        production,
        selfUse,
        /** Primary fossil energy for heating, hot water and fans per NTA 8800, before solar (kWh per year). */
        primaryUse:
          ntaSplit.gas * energy.gasKwhPerM3 * nta.primaryFactor.gas +
          (ntaSplit.kwh + c.ventilation[after.ventilation].kwh) * nta.primaryFactor.electricity,
        /** Primary energy credited for all solar on the building, also what is fed back (kWh per year). */
        primarySolar: production * nta.primaryFactor.electricity,
      };
    };

    // Switch measures on one by one so the per-measure savings add up to the total.
    const c0 = scenario(new Set());
    const current = scenario(new Set(), 0);
    const stack = new Set<MeasureKey>();
    const savingsOf = {} as Record<MeasureKey, number>;
    let last = c0;
    for (const key of measureOrder) {
      if (!on.has(key)) continue;
      stack.add(key);
      const next = scenario(stack);
      savingsOf[key] = last.cost - next.cost;
      last = next;
    }
    const end = last;

    const payback = (investment: number, savings: number) =>
      savings > 0 && investment > 0 ? investment / savings : null;

    const areas = buildingAreas(input, building, c);
    const glazingArea =
      (building.glassGround === "single" || building.glassGround === "double" ? areas.glassGround : 0) +
      (building.glassUpper === "single" || building.glassUpper === "double" ? areas.glassUpper : 0);
    const measureArea = { facade: areas.facade, floor: areas.floor, flatRoof: areas.flatRoof, pitchedRoof: areas.pitchedRoof, glazing: glazingArea };
    const { costPerM2, cost: fixedCost, isdePerM2, isdeCombinationFactor, isdeLimits, isdeVentilation, isdeSolarBoiler } = calc.measures;
    const insulationCostPerM2 = {
      facade: { cavity: costPerM2.facadeCavity, inside: costPerM2.facadeInner, outside: costPerM2.facadeOuter }[variants.facade],
      floor: { underside: costPerM2.floor, crawlspace: costPerM2.floorCrawlspace }[variants.floor],
      flatRoof: { onTop: costPerM2.flatRoof, inside: costPerM2.flatRoofInside }[variants.flatRoof],
      pitchedRoof: { inside: costPerM2.pitchedRoof, outside: costPerM2.pitchedRoof, atticFloor: costPerM2.atticFloor }[variants.pitchedRoof],
      glazing: {
        hrpp: costPerM2.glazing,
        triple: costPerM2.glazingTriple,
        hrppFrames: costPerM2.glazingHrppFrames,
        tripleFrames: costPerM2.glazingTripleFrames,
      }[variants.glazing],
    };
    const ventilationCost = { demand: fixedCost.ventilation, balanced: fixedCost.ventilationBalanced, decentral: fixedCost.ventilationDecentral }[variants.ventilation];
    const largeSolarBoiler = input.persons >= calc.measures.solarBoilerLargeFromPersons;

    const solarInvestment = input.solarOn ? solarCost(input.panels) : 0;
    const homeCharging = input.ev && input.home > 0;
    const { cost: heatPumpCost, subsidy: heatPumpSubsidy } = heatPumpOptions[hp];

    /** Purchase cost per measure. */
    const purchase = Object.fromEntries(measureKeys.map((k) => [k, 0])) as Record<MeasureKey, number>;
    const isde = Object.fromEntries(measureKeys.map((k) => [k, 0])) as Record<MeasureKey, number>;
    const atticFloor = variants.pitchedRoof === "atticFloor";
    const isdeRate = {
      facade: variants.facade === "cavity" ? isdePerM2.facadeCavity : isdePerM2.facadeOther,
      floor: variants.floor === "crawlspace" ? isdePerM2.floorCrawlspace : isdePerM2.floor,
      flatRoof: isdePerM2.flatRoof,
      pitchedRoof: atticFloor ? isdePerM2.atticFloor : isdePerM2.pitchedRoof,
      glazing: variants.glazing === "tripleFrames" ? isdePerM2.glazingTripleFrames : isdePerM2.glazing,
    };
    // Flat and pitched roof share one minimum and maximum; an attic floor has its own.
    const roofM2 = (on.has("flatRoof") ? measureArea.flatRoof : 0) + (on.has("pitchedRoof") && !atticFloor ? measureArea.pitchedRoof : 0);
    const subsidisedM2 = (key: (typeof insulationMeasures)[number]) => {
      const isAttic = key === "pitchedRoof" && atticFloor;
      const isRoof = !isAttic && (key === "flatRoof" || key === "pitchedRoof");
      const limit = isAttic ? isdeLimits.atticFloor : isRoof ? isdeLimits.roof : isdeLimits[key as "facade" | "floor" | "glazing"];
      const total = isRoof ? roofM2 : measureArea[key];
      return total < limit.min ? 0 : measureArea[key] * Math.min(1, limit.max / total);
    };
    const eligibleInsulation = insulationMeasures.filter((k) => on.has(k) && subsidisedM2(k) > 0);
    // ISDE doubles with two or more insulation measures, or insulation plus a heat pump or solar boiler. Ventilation doesn't count.
    const isdeFactor = eligibleInsulation.length >= 2 || on.has("hp") || on.has("solarBoiler") ? isdeCombinationFactor : 1;
    for (const key of insulationMeasures) {
      if (!on.has(key)) continue;
      purchase[key] = measureArea[key] * insulationCostPerM2[key];
      isde[key] = Math.min(purchase[key], subsidisedM2(key) * isdeRate[key] * isdeFactor);
    }
    if (on.has("ventilation")) {
      purchase.ventilation = ventilationCost;
      if (eligibleInsulation.length > 0) isde.ventilation = Math.min(purchase.ventilation, isdeVentilation);
    }
    if (on.has("showerRecovery")) purchase.showerRecovery = fixedCost.showerRecovery;
    if (on.has("induction")) purchase.induction = fixedCost.induction;
    if (on.has("airSealing")) purchase.airSealing = fixedCost.airSealing;
    if (on.has("lowTemp")) purchase.lowTemp = fixedCost.lowTemp;
    if (on.has("solarBoiler")) {
      purchase.solarBoiler = largeSolarBoiler ? fixedCost.solarBoilerLarge : fixedCost.solarBoilerSmall;
      if (input.year < isdeSolarBoiler.builtBefore) isde.solarBoiler = largeSolarBoiler ? isdeSolarBoiler.large : isdeSolarBoiler.small;
    }
    purchase.solar = solarInvestment;
    purchase.battery = batteryCost(input.battery);
    purchase.hp = hp !== "none" ? heatPumpCost : 0;
    purchase.ev = homeCharging ? chargerCost : 0;
    isde.hp = hp !== "none" ? heatPumpSubsidy : 0;

    // Gross investment per measure, after national (ISDE) subsidy.
    const gross = Object.fromEntries(measureKeys.map((k) => [k, purchase[k] - isde[k]])) as Record<MeasureKey, number>;

    // Local (municipal) subsidies: per measure first, then those on the total.
    const localSubsidies: { id: string; name: Localized; url: string | null; amount: number }[] = [];
    const localPerMeasure = Object.fromEntries(measureKeys.map((k) => [k, 0])) as Record<MeasureKey, number>;
    for (const scheme of schemes) {
      if (scheme.kind !== "subsidy" || scheme.appliesTo === "any") continue;
      const amount = schemeAmount(scheme, gross[scheme.appliesTo] - localPerMeasure[scheme.appliesTo]);
      if (amount <= 0) continue;
      localPerMeasure[scheme.appliesTo] += amount;
      localSubsidies.push({ id: scheme.id, name: scheme.name, url: scheme.url, amount });
    }
    const afterMeasureSubsidies = measureKeys.reduce((sum, k) => sum + gross[k] - localPerMeasure[k], 0);
    let generalSubsidy = 0;
    for (const scheme of schemes) {
      if (scheme.kind !== "subsidy" || scheme.appliesTo !== "any") continue;
      const amount = schemeAmount(scheme, afterMeasureSubsidies - generalSubsidy);
      if (amount <= 0) continue;
      generalSubsidy += amount;
      localSubsidies.push({ id: scheme.id, name: scheme.name, url: scheme.url, amount });
    }
    const localSubsidy = localSubsidies.reduce((sum, s) => sum + s.amount, 0);

    const measures = measureOrder
      .filter((key) => on.has(key) && (key !== "ev" || homeCharging))
      .map((key) => {
        const investment = gross[key] - localPerMeasure[key];
        const savings = savingsOf[key] ?? 0;
        return {
          key,
          /** m² of the building part, for insulation measures. */
          area: key in measureArea ? measureArea[key as keyof typeof measureArea] : null,
          /** national (ISDE) subsidy on this measure */
          isde: isde[key],
          /** municipal subsidy on this measure */
          local: localPerMeasure[key],
          purchase: purchase[key],
          savings,
          investment,
          payback: payback(investment, savings),
        };
      });

    const investment = measureKeys.reduce((sum, k) => sum + purchase[k], 0);
    const subsidy = measureKeys.reduce((sum, k) => sum + isde[k], 0);
    const netInvestment = investment - subsidy - localSubsidy;
    const yearlySavings = c0.cost - end.cost;
    const productionAll = (existingKwp + systemKwp) * orientYield;
    const labelNow = estimate.label;
    // Start from the registered EP2 while the label still matches it, else from the middle of the class.
    const ep2Registered = input.ep2 !== null && input.label !== "unknown" && labelForEp2(input.ep2) === labelNow;
    const ep2Now = ep2Registered ? input.ep2! : nta.fallbackEp2[labelNow];
    // NTA 8800 assumes standard use, often well above real use, so the building part scales by our model's ratio;
    // solar is a physical yield and counts in full.
    const useNow = ep2Now + current.primarySolar / input.area;
    const useRatio = current.primaryUse > 0 ? end.primaryUse / current.primaryUse : 1;
    const ep2After = useNow * useRatio - end.primarySolar / input.area;

    return {
      label: labelNow,
      labelAfter: labelForEp2(ep2After),
      /** EP2 (kWh/m² per jaar) now and after the plan; the change comes from our model, NTA 8800 style. */
      ep2Now,
      ep2After,
      ep2Registered,
      estimate,
      building,
      assumed,
      areas,
      selection,
      /** How each measure is carried out, with defaults filled in. */
      variants,
      hasCavity,
      /** The form values as entered, including settings of measures that are not ticked. */
      input: rawInput,
      /** Input with the measure ticks applied; drives the 3D house. */
      effectiveInput: input,
      /** The home as it is today, without anything from the plan. */
      current: {
        cost: current.cost,
        gas: current.gasLeft,
        elec: current.demand,
        production: current.production,
        co2: current.co2,
      },
      after: {
        cost: end.cost,
        gas: end.gasLeft,
        elec: end.demand,
        production: end.production,
        co2: end.co2,
      },
      elec,
      gas,
      evKwh,
      evPublicCost: evKwh * energy.publicChargingPrice,
      systemKwp,
      production: end.production,
      coverage: productionAll / Math.max(end.demand, 1),
      selfUseWithout: end.production ? Math.min(end.production * solar.baseSelfUse, end.demand) / end.production : 0,
      selfUseWith: end.production ? end.selfUse / end.production : 0,
      gasSaved: gas - end.gasLeft,
      heatPumpKwh: end.heatPumpKwh,
      /** national (ISDE) subsidy */
      subsidy,
      /** municipal subsidies that apply to this plan */
      localSubsidies,
      localSubsidy,
      localPerMeasure,
      measures,
      costNow: c0.cost,
      costAfter: end.cost,
      afterRatio: c0.cost > 0 ? Math.max(0.03, Math.min(1, end.cost / c0.cost)) : 1,
      yearlySavings,
      investment,
      netInvestment,
      paybackYears: payback(netInvestment, yearlySavings),
      co2Reduction: c0.co2 ? (c0.co2 - end.co2) / c0.co2 : 0,
      gasLeft: end.gasLeft,
      wozShare: input.woz > 0 ? netInvestment / input.woz : null,
    };
  }

  return {
    calc,
    steps,
    defaults,
    heatPumps: heatPumpOptions,
    chargerCost,
    batteryCost,
    solarCost,
    schemes,
    coerceInput,
    estimateUsage,
    buildingFor,
    packages,
    selectionFor,
    calculatePlan,
  };
}

export type PlanModel = ReturnType<typeof createPlanModel>;
export type HomePlan = ReturnType<PlanModel["calculatePlan"]>;
