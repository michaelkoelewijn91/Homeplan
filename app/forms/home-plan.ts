import { z } from "zod";

import { energyLabels, type CalcConfig, type EnergyLabel } from "~/config/calculation";
import { euro, int, percent } from "~/lib/format";

export { energyLabels, type EnergyLabel };

// Static option metadata (labels/copy). Every number lives in the tenant's CalcConfig,
// so the calculation is built per tenant with createPlanModel().

export const homeTypes = {
  apartment: { label: "Appartement", sub: "Flat of bovenwoning", noun: "appartement" },
  terraced: { label: "Tussenwoning", sub: "Tussen twee woningen", noun: "tussenwoning" },
  corner: { label: "Hoekwoning", sub: "Aan het eind van een rij", noun: "hoekwoning" },
  semi: { label: "Twee-onder-een-kap", sub: "Eén gedeelde muur", noun: "twee-onder-een-kapwoning" },
  detached: { label: "Vrijstaand", sub: "Geen gedeelde muren", noun: "vrijstaande woning" },
} as const;
export type HomeType = keyof typeof homeTypes;

export const orientations = {
  south: { label: "Zuid", sub: "Hoogste opbrengst" },
  eastwest: { label: "Oost-west", sub: "Verdeeld over de dag" },
  flat: { label: "Plat dak", sub: "Panelen op frames" },
  north: { label: "Noord", sub: "Lagere opbrengst" },
} as const;
export type Orientation = keyof typeof orientations;

export const batteryOptions = [
  { value: 0, label: "Geen", sub: "Sla ik nu over" },
  { value: 5, label: "5 kWh", sub: "Voor de meeste avonden" },
  { value: 10, label: "10 kWh", sub: "Avond en nacht" },
  { value: 15, label: "15 kWh", sub: "Grote woningen en EV’s" },
] as const;

export const heatPumps = {
  none: { label: "Cv-ketel houden" },
  hybrid: { label: "Hybride warmtepomp" },
  full: { label: "Volledig elektrisch" },
} as const;
export type HeatPump = keyof typeof heatPumps;

const keys = <T extends object>(record: T) =>
  Object.keys(record) as [keyof T & string, ...(keyof T & string)[]];

/**
 * Newest build year the form accepts (this year). A function, not a constant: Cloudflare Workers freeze the
 * clock at 1970 while a module loads, so a module-level `new Date()` would cap every build year at 1970.
 */
export const maxBuildYear = () => new Date().getFullYear();

export const homePlanSchema = z.object({
  postcode: z
    .string()
    .trim()
    .min(1, "Vul je postcode in")
    .regex(/^[1-9][0-9]{3} ?[A-Za-z]{2}$/, "Vul een geldige postcode in, bijv. 1234 AB"),
  houseNumber: z
    .string()
    .trim()
    .min(1, "Vul je huisnummer in")
    .regex(/^[1-9][0-9]{0,4}$/, "Alleen cijfers"),
  houseNumberAddition: z
    .string()
    .trim()
    .max(6, "Maximaal 6 tekens")
    .regex(/^[A-Za-z0-9-]*$/, "Alleen letters en cijfers"),
  type: z.enum(keys(homeTypes)),
  year: z.number().int().min(1900).refine((year) => year <= maxBuildYear(), "Bouwjaar ligt in de toekomst"),
  area: z.number().min(30).max(350),
  label: z.enum([...energyLabels, "unknown"]),
  woz: z
    .number({ error: "Vul de WOZ-waarde in" })
    .min(50_000, "Minimaal € 50.000")
    .max(5_000_000, "Maximaal € 5.000.000"),
  persons: z.number().int().min(1).max(8),
  elec: z.number().min(800).max(9000).nullable(),
  gas: z.number().min(0).max(4000).nullable(),
  pe: z
    .number({ error: "Vul je stroomtarief in" })
    .min(0.05, "Minimaal € 0,05 per kWh")
    .max(1.5, "Maximaal € 1,50 per kWh"),
  pg: z
    .number({ error: "Vul je gastarief in" })
    .min(0.2, "Minimaal € 0,20 per m³")
    .max(4, "Maximaal € 4,00 per m³"),
  solarOn: z.boolean(),
  orient: z.enum(keys(orientations)),
  panels: z.number().int().min(4).max(40),
  battery: z.union(batteryOptions.map((option) => z.literal(option.value))),
  ev: z.boolean(),
  km: z.number().min(5000).max(40_000),
  home: z.number().min(0).max(100),
  smart: z.boolean(),
  hp: z.enum(keys(heatPumps)),
});

export type HomePlanInput = z.infer<typeof homePlanSchema>;

/** Starting values; energy prices come from the tenant's calc config (see createPlanModel). */
export const baseInputDefaults: Omit<HomePlanInput, "pe" | "pg"> = {
  postcode: "",
  houseNumber: "",
  houseNumberAddition: "",
  type: "terraced",
  year: 1985,
  area: 120,
  label: "C",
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
};

// ------------------------------------------------------------------ steps

/** All steps in order. The index is the step's fixed position, used by the 3D camera presets. */
export const allSteps = [
  { id: "home", label: "Woning", fields: ["postcode", "houseNumber", "houseNumberAddition", "type", "year", "area", "label", "woz", "persons"] },
  { id: "usage", label: "Verbruik", fields: ["elec", "gas", "pe", "pg"] },
  { id: "solar", label: "Zonnepanelen", fields: ["solarOn", "orient", "panels"] },
  { id: "battery", label: "Batterij", fields: ["battery"] },
  { id: "heatPump", label: "Warmtepomp", fields: ["hp"] },
  { id: "ev", label: "Laadpaal", fields: ["ev", "km", "home", "smart"] },
  { id: "overview", label: "Overzicht", fields: [] },
] as const satisfies readonly { id: string; label: string; fields: readonly (keyof HomePlanInput)[] }[];

export type StepId = (typeof allSteps)[number]["id"];
export type Step = (typeof allSteps)[number];

/** Steps a tenant may switch off. The others are always shown. */
export const optionalSteps = ["solar", "battery", "heatPump", "ev"] as const;
export type OptionalStep = (typeof optionalSteps)[number];

/** Input values that mean "this upgrade is not part of the plan", used when a step is switched off. */
const offValues: Record<OptionalStep, Partial<HomePlanInput>> = {
  solar: { solarOn: false },
  battery: { battery: 0 },
  heatPump: { hp: "none" },
  ev: { ev: false },
};

// ------------------------------------------------------------------ local subsidies

export const measureKeys = ["solar", "battery", "hp", "ev"] as const;
export type MeasureKey = (typeof measureKeys)[number];

export type LocalScheme = {
  id: string;
  kind: "subsidy" | "loan";
  name: string;
  description: string;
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

export type PlanModelOptions = {
  calc: CalcConfig;
  /** Optional steps that are switched on. */
  steps: readonly OptionalStep[];
  schemes: readonly LocalScheme[];
  inputDefaults?: Partial<HomePlanInput>;
};

type Scenario = { ev?: boolean; hp?: boolean; solar?: boolean; battery?: boolean };

/** Builds everything that depends on tenant configuration: option prices, defaults, steps and the calculation. */
export function createPlanModel({ calc, steps: enabled, schemes, inputDefaults }: PlanModelOptions) {
  const factor = calc.usageEstimate.homeTypeFactor;
  const yieldPerKwp = calc.solar.yieldPerKwp;
  const chargerCost = calc.ev.chargerCost;

  const heatPumpOptions = {
    none: { ...heatPumps.none, sub: "Je verwarming blijft zoals hij is", ...calc.heatPump.none },
    hybrid: {
      ...heatPumps.hybrid,
      sub: `Werkt samen met je cv-ketel en bespaart zo’n ${percent(calc.heatPump.hybridGasShare)} gas`,
      ...calc.heatPump.hybrid,
    },
    full: { ...heatPumps.full, sub: "Vervangt gas helemaal — geen gasaansluiting meer", ...calc.heatPump.full },
  } satisfies Record<HeatPump, { label: string; sub: string; cost: number; subsidy: number }>;

  const batteryCost = (capacity: number) =>
    capacity > 0 ? capacity * calc.battery.costPerKwh + calc.battery.costFixed : 0;
  const solarCost = (panels: number) => panels * calc.solar.costPerPanel + calc.solar.costFixed;

  const isOn = (id: StepId) => !(optionalSteps as readonly string[]).includes(id) || enabled.includes(id as OptionalStep);
  const steps = allSteps.filter((s) => isOn(s.id));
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

  function labelForYear(year: number): EnergyLabel {
    const { labelByYear, labelNewest } = calc.usageEstimate;
    return labelByYear.find((step) => year < step.before)?.label ?? labelNewest;
  }

  function estimateUsage(input: { type: HomeType; year: number; area: number; label: EnergyLabel | "unknown"; persons: number }) {
    const label = input.label === "unknown" ? labelForYear(input.year) : input.label;
    const { gasPerM2, elecBase, elecPerPerson, elecPerM2 } = calc.usageEstimate;
    return {
      label,
      gas: Math.round((input.area * gasPerM2[label] * factor[input.type]) / 10) * 10,
      elec: Math.round((elecBase + elecPerPerson * input.persons + input.area * elecPerM2) / 50) * 50,
    };
  }

  function calculatePlan(input: HomePlanInput) {
    const estimate = estimateUsage(input);
    const elec = input.elec ?? estimate.elec;
    const gas = input.gas ?? estimate.gas;
    const { energy, co2, solar, heatPump } = calc;
    const evKwh = input.ev ? input.km * calc.ev.kwhPerKm : 0;
    const orientYield = yieldPerKwp[input.orient];
    const systemKwp = input.panels * solar.panelKwp;
    const hp = input.hp;
    const heatKwh = (m3: number) => m3 * energy.gasKwhPerM3 * energy.boilerEfficiency;

    // Yearly cost and CO₂ with a given set of upgrades switched on.
    const scenario = (s: Scenario) => {
      let gasLeft = gas;
      let heatPumpKwh = 0;
      let gasStanding: number = energy.gasStandingCharge;
      if (s.hp && hp === "hybrid") {
        const replaced = gas * heatPump.hybridGasShare;
        gasLeft -= replaced;
        heatPumpKwh = heatKwh(replaced) / heatPump.hybridCop;
      }
      if (s.hp && hp === "full") {
        heatPumpKwh = heatKwh(gas) / heatPump.fullCop;
        gasLeft = 0;
        gasStanding = 0;
      }
      const homeKwh = s.ev ? (evKwh * input.home) / 100 : 0;
      const publicKwh = evKwh - homeKwh;
      const demand = elec + heatPumpKwh + homeKwh;
      const production = s.solar && input.solarOn ? systemKwp * orientYield : 0;
      const selfRate =
        solar.baseSelfUse + (s.ev && input.ev && input.smart && input.home > 0 ? solar.smartChargingSelfUseBonus : 0);
      let selfUse = production * selfRate;
      if (s.battery && input.battery > 0 && production > 0) {
        selfUse += Math.min(input.battery * calc.battery.shiftPerKwh, production - selfUse);
      }
      selfUse = Math.min(selfUse, demand * solar.maxSelfUseShareOfDemand);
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
      };
    };

    // Switch upgrades on one by one so the per-upgrade savings add up to the total.
    const c0 = scenario({});
    const c1 = scenario({ ev: true });
    const c2 = scenario({ ev: true, hp: true });
    const c3 = scenario({ ev: true, hp: true, solar: true });
    const c4 = scenario({ ev: true, hp: true, solar: true, battery: true });

    const payback = (investment: number, savings: number) =>
      savings > 0 && investment > 0 ? investment / savings : null;

    const solarInvestment = input.solarOn ? solarCost(input.panels) : 0;
    const homeCharging = input.ev && input.home > 0;
    const { cost: heatPumpCost, subsidy } = heatPumpOptions[hp];

    // Gross investment per measure, after national (ISDE) subsidy for the heat pump.
    const gross: Record<MeasureKey, number> = {
      solar: solarInvestment,
      battery: batteryCost(input.battery),
      hp: hp !== "none" ? heatPumpCost - subsidy : 0,
      ev: homeCharging ? chargerCost : 0,
    };

    // Local (municipal) subsidies: per measure first, then those on the total.
    const localSubsidies: { id: string; name: string; url: string | null; amount: number }[] = [];
    const localPerMeasure: Record<MeasureKey, number> = { solar: 0, battery: 0, hp: 0, ev: 0 };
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

    const detailAfterLocal = (key: MeasureKey, base: string) =>
      localPerMeasure[key] > 0 ? `${base} · ${euro(localPerMeasure[key])} gemeentelijke subsidie` : base;

    const measures = [
      input.solarOn && {
        key: "solar" as const,
        name: "Zonnepanelen",
        detail: detailAfterLocal("solar", `${input.panels} panelen · ${int(c3.production)} kWh/jaar`),
        savings: c2.cost - c3.cost,
        investment: gross.solar - localPerMeasure.solar,
      },
      input.battery > 0 && {
        key: "battery" as const,
        name: "Thuisbatterij",
        detail: detailAfterLocal("battery", `${input.battery} kWh capaciteit`),
        savings: c3.cost - c4.cost,
        investment: gross.battery - localPerMeasure.battery,
      },
      hp !== "none" && {
        key: "hp" as const,
        name: hp === "hybrid" ? "Hybride warmtepomp" : "Volledig elektrische warmtepomp",
        detail: `Na ${euro(subsidy + localPerMeasure.hp)} subsidie`,
        savings: c1.cost - c2.cost,
        investment: gross.hp - localPerMeasure.hp,
      },
      homeCharging && {
        key: "ev" as const,
        name: "Thuis laden EV",
        detail: detailAfterLocal("ev", `${input.home}% van ${int(input.km)} km thuis geladen`),
        savings: c0.cost - c1.cost,
        investment: gross.ev - localPerMeasure.ev,
      },
    ]
      .filter((m) => m !== false)
      .map((m) => ({ ...m, payback: payback(m.investment, m.savings) }));

    const investment = solarInvestment + batteryCost(input.battery) + (homeCharging ? chargerCost : 0) + heatPumpCost;
    const netInvestment = investment - subsidy - localSubsidy;
    const yearlySavings = c0.cost - c4.cost;
    const productionAll = systemKwp * orientYield;

    return {
      label: estimate.label,
      estimate,
      elec,
      gas,
      evKwh,
      evPublicCost: evKwh * energy.publicChargingPrice,
      systemKwp,
      production: input.solarOn ? productionAll : 0,
      coverage: productionAll / c2.demand,
      selfUseWithout: c3.production ? c3.selfUse / c3.production : 0,
      selfUseWith: c4.production ? c4.selfUse / c4.production : 0,
      gasSaved: gas - c2.gasLeft,
      heatPumpKwh: c2.heatPumpKwh,
      /** national (ISDE) subsidy */
      subsidy,
      /** municipal subsidies that apply to this plan */
      localSubsidies,
      localSubsidy,
      localPerMeasure,
      measures,
      costNow: c0.cost,
      costAfter: c4.cost,
      afterRatio: c0.cost > 0 ? Math.max(0.03, Math.min(1, c4.cost / c0.cost)) : 1,
      yearlySavings,
      investment,
      netInvestment,
      paybackYears: payback(netInvestment, yearlySavings),
      co2Reduction: c0.co2 ? (c0.co2 - c4.co2) / c0.co2 : 0,
      gasLeft: c4.gasLeft,
      wozShare: input.woz > 0 ? netInvestment / input.woz : null,
    };
  }

  return {
    calc,
    steps,
    defaults,
    heatPumps: heatPumpOptions,
    yieldPerKwp,
    chargerCost,
    batteryCost,
    solarCost,
    schemes,
    loans: schemes.filter((s) => s.kind === "loan"),
    coerceInput,
    labelForYear,
    estimateUsage,
    calculatePlan,
  };
}

export type PlanModel = ReturnType<typeof createPlanModel>;
export type HomePlan = ReturnType<PlanModel["calculatePlan"]>;
