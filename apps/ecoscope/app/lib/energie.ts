import {
  createPlanModel,
  defaultCalc,
  defaultPackages,
  maxBuildYear,
  optionalSteps,
  packageSchema,
  withDefaultPackages,
  type EnergyLabel,
  type HomePlanInput,
  type HomePlan,
  type HomeType,
  type ImprovementPackage,
  type LocalScheme,
  type MeasureKey,
  type PlanModel,
} from "@sustainability/homescan";
import { appTenantConfigs, deepMerge, type Localized } from "@sustainability/tenants";
import { z } from "zod";

import type { Pand, WoningType } from "./panden";

/**
 * Energy per woning with Homeplan's home scan model (`@sustainability/homescan`): today and after each improvement
 * package of the gemeente, from what the map knows (type, bouwjaar, oppervlakte, label, daktype). Everything else is
 * the planner's assumption for that bouwjaar and label (3 bewoners, standard tariffs, no panels yet).
 */

const homeTypes: Record<WoningType, HomeType> = {
  vrijstaand: "detached",
  "twee-onder-een-kap": "semi",
  hoekwoning: "corner",
  tussenwoning: "terraced",
  appartement: "apartment",
};

/** Homeplan measure names (Homeplan's `t.measures`), Dutch only like the rest of Ecoscope. */
export const maatregelNamen: Record<MeasureKey, string> = {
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
  hp: "Hybride warmtepomp",
  lowTemp: "Lage-temperatuurverwarming",
  solar: "Zonnepanelen",
  battery: "Thuisbatterij",
  ev: "Laadpaal",
};

/** Homeplan's names for the state of a building part or installation (Homeplan's `t.building`). */
export const staatNamen = {
  isolatie: {
    none: "Geen isolatie",
    limited: "Beperkte isolatie",
    fair: "Redelijke isolatie",
    good: "Goede isolatie",
    excellent: "Zeer goede isolatie",
    absent: "Niet aanwezig",
  },
  glas: { single: "Enkel glas", double: "Dubbel glas", hrpp: "HR++ glas", triple: "Triple glas" },
  verwarming: { boiler: "Cv-ketel op gas", hybrid: "Hybride warmtepomp", heatPump: "Volledige warmtepomp" },
  // Hot water follows the heating: a hybrid heat pump leaves it to the boiler.
  warmWater: { boiler: "Cv-ketel op gas", hybrid: "Cv-ketel op gas", heatPump: "Warmtepomp" },
  ventilatie: {
    natural: "Natuurlijke ventilatie",
    mechanical: "Mechanische afzuiging",
    demand: "Vraaggestuurd (CO₂)",
    balanced: "Balansventilatie met wtw",
    decentral: "Decentrale balansventilatie",
  },
  koken: { gas: "Koken op gas", electric: "Elektrisch of keramisch", induction: "Inductie" },
} as const;

/** A home's yearly energy:label and EP2 (kWh/m², NTA 8800), gas (m³), stroom (kWh), CO₂ (kg) and cost (€). */
export type EnergieStand = { label: EnergyLabel; ep2: number; gas: number; stroom: number; co2: number; kosten: number };

export type EnergieScenario = EnergieStand & {
  id: string;
  naam: Localized;
  /** The package's required measures that apply to this woning, in the order they are stacked. */
  maatregelen: MeasureKey[];
  /** Purchase cost per measure of `maatregelen` (€, before subsidy). */
  aankoop: Partial<Record<MeasureKey, number>>;
  /** Purchase cost, ISDE and municipal subsidy, and what remains (€). */
  investering: number;
  subsidie: number;
  netto: number;
  besparing: number;
  terugverdientijd: number | null;
};

/** A building part as the model assumes it today: its state (Homeplan's level key) and area in m². */
type Bouwdeel<T extends string> = { staat: T; oppervlakte: number };
type Building = HomePlan["building"];

/**
 * The building parts and installations of a woning, like a cartotheek's "bouwdelen": the planner's assumption from
 * bouwjaar, type and label (no inspection data), with the model's rough surface areas.
 */
export type Bouwdelen = {
  gevel: Bouwdeel<Building["facade"]>;
  glasBeneden: Bouwdeel<Building["glassGround"]>;
  /** Area 0 for a woning with one storey (an apartment). */
  glasBoven: Bouwdeel<Building["glassUpper"]>;
  platDak: Bouwdeel<Building["flatRoof"]>;
  schuinDak: Bouwdeel<Building["pitchedRoof"]>;
  vloer: Bouwdeel<Building["floor"]>;
  verwarming: Building["heating"];
  ventilatie: Building["ventilation"];
  koken: Building["cooking"];
  /** Panels that would fit on the roof and their peak power (Wp). */
  panelen: { aantal: number; wp: number };
};

export type Energie = { nu: EnergieStand; scenarios: EnergieScenario[]; bouwdelen: Bouwdelen };

const models = new Map<string, PlanModel>();

/** The planner model of a tenant: its Homeplan calc, packages and schemes (the defaults for a tenant without Homeplan). */
export function planModelFor(slug: string): PlanModel {
  const hit = models.get(slug);
  if (hit) return hit;
  const config = appTenantConfigs("homeplan").find((tenant) => tenant.slug === slug) as
    | { calc?: unknown; packages?: unknown; steps?: unknown; schemes?: unknown }
    | undefined;
  const packages = z.array(packageSchema).min(1).safeParse(withDefaultPackages(config?.packages));
  const steps = z.array(z.enum(optionalSteps)).safeParse(config?.steps);
  const model = createPlanModel({
    calc: deepMerge(defaultCalc, config?.calc),
    steps: steps.success ? steps.data : optionalSteps,
    // Loans are information only; Ecoscope doesn't list them. Subsidies count, as in the planner.
    schemes: Array.isArray(config?.schemes) ? (config.schemes as LocalScheme[]) : [],
    packages: packages.success ? (packages.data as ImprovementPackage[]) : defaultPackages,
  });
  models.set(slug, model);
  return model;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Today and every package for one woning (for an apartment building: an average woning in it). Null without a
 * bouwjaar or oppervlakte: the model is keyed on both.
 */
export function energieVoor(pand: Omit<Pand, "geometry">, model: PlanModel): Energie | null {
  if (!pand.bouwjaar || !pand.oppervlakte) return null;
  const input: HomePlanInput = model.coerceInput({
    ...model.defaults,
    type: homeTypes[pand.type],
    year: clamp(pand.bouwjaar, 1900, maxBuildYear()),
    area: clamp(pand.oppervlakte, 30, 350),
    // An estimated label is the planner's own estimate from the bouwjaar: leave it to the model.
    label: pand.label && !pand.labelGeschat ? pand.label : "unknown",
    ep2: null,
    roofKind: pand.dak === "plat" ? "flat" : "pitched",
  });

  const today = model.calculatePlan({ ...input, selectedMeasures: [] });
  const nu: EnergieStand = {
    label: today.label,
    ep2: today.ep2Now,
    gas: today.current.gas,
    stroom: today.current.elec,
    co2: today.current.co2,
    kosten: today.costNow,
  };
  const { building: b, areas: a } = today;
  const { panelAreaM2, panelKwp, roofFill } = model.calc.solar;
  const aantal = Math.max(0, Math.floor((a.flatRoof * roofFill.flat + a.pitchedRoof * roofFill.pitched) / panelAreaM2));
  const bouwdelen: Bouwdelen = {
    gevel: { staat: b.facade, oppervlakte: a.facade },
    glasBeneden: { staat: b.glassGround, oppervlakte: a.glassGround },
    glasBoven: { staat: b.glassUpper, oppervlakte: a.glassUpper },
    platDak: { staat: b.flatRoof, oppervlakte: a.flatRoof },
    schuinDak: { staat: b.pitchedRoof, oppervlakte: a.pitchedRoof },
    vloer: { staat: b.floor, oppervlakte: a.floor },
    verwarming: b.heating,
    ventilatie: b.ventilation,
    koken: b.cooking,
    panelen: { aantal, wp: Math.round(aantal * panelKwp * 1000) },
  };

  const scenarios = model.packages.map((pakket): EnergieScenario => {
    const plan = model.calculatePlan({ ...input, packageId: pakket.id, selectedMeasures: null });
    return {
      id: pakket.id,
      naam: pakket.name,
      maatregelen: plan.measures.map(({ key }) => key),
      aankoop: Object.fromEntries(plan.measures.map(({ key, purchase }) => [key, purchase])),
      label: plan.labelAfter,
      ep2: plan.ep2After,
      gas: plan.after.gas,
      stroom: plan.after.elec,
      co2: plan.after.co2,
      kosten: plan.costAfter,
      investering: plan.investment,
      subsidie: plan.subsidy + plan.localSubsidy,
      netto: plan.netInvestment,
      besparing: plan.yearlySavings,
      terugverdientijd: plan.paybackYears,
    };
  });
  return { nu, scenarios, bouwdelen };
}
