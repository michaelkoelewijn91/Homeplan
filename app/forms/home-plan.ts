import { z } from "zod";

import { calc } from "~/config/calculation";
import { euro, int, percent } from "~/lib/format";

// All model values live in ~/config/calculation.
export const CHARGER_COST = calc.ev.chargerCost;

const factor = calc.usageEstimate.homeTypeFactor;
export const homeTypes = {
  apartment: { label: "Appartement", sub: "Flat of bovenwoning", noun: "appartement", factor: factor.apartment },
  terraced: { label: "Tussenwoning", sub: "Tussen twee woningen", noun: "tussenwoning", factor: factor.terraced },
  corner: { label: "Hoekwoning", sub: "Aan het eind van een rij", noun: "hoekwoning", factor: factor.corner },
  semi: { label: "Twee-onder-een-kap", sub: "Eén gedeelde muur", noun: "twee-onder-een-kapwoning", factor: factor.semi },
  detached: { label: "Vrijstaand", sub: "Geen gedeelde muren", noun: "vrijstaande woning", factor: factor.detached },
} as const;
type HomeType = keyof typeof homeTypes;

export const energyLabels = ["A", "B", "C", "D", "E", "F", "G"] as const;
export type EnergyLabel = (typeof energyLabels)[number];

const yieldPerKwp = calc.solar.yieldPerKwp;
export const orientations = {
  south: { label: "Zuid", sub: "Hoogste opbrengst", yield: yieldPerKwp.south },
  eastwest: { label: "Oost-west", sub: "Verdeeld over de dag", yield: yieldPerKwp.eastwest },
  flat: { label: "Plat dak", sub: "Panelen op frames", yield: yieldPerKwp.flat },
  north: { label: "Noord", sub: "Lagere opbrengst", yield: yieldPerKwp.north },
} as const;
type Orientation = keyof typeof orientations;

export const batteryOptions = [
  { value: 0, label: "Geen", sub: "Sla ik nu over" },
  { value: 5, label: "5 kWh", sub: "Voor de meeste avonden" },
  { value: 10, label: "10 kWh", sub: "Avond en nacht" },
  { value: 15, label: "15 kWh", sub: "Grote woningen en EV’s" },
] as const;
export const batteryCost = (capacity: number) =>
  capacity > 0 ? capacity * calc.battery.costPerKwh + calc.battery.costFixed : 0;

export const solarCost = (panels: number) => panels * calc.solar.costPerPanel + calc.solar.costFixed;

export const heatPumps = {
  none: { label: "Cv-ketel houden", sub: "Je verwarming blijft zoals hij is", ...calc.heatPump.none },
  hybrid: {
    label: "Hybride warmtepomp",
    sub: `Werkt samen met je cv-ketel en bespaart zo’n ${percent(calc.heatPump.hybridGasShare)} gas`,
    ...calc.heatPump.hybrid,
  },
  full: { label: "Volledig elektrisch", sub: "Vervangt gas helemaal — geen gasaansluiting meer", ...calc.heatPump.full },
} as const;
type HeatPump = keyof typeof heatPumps;

const keys = <T extends object>(record: T) =>
  Object.keys(record) as [keyof T & string, ...(keyof T & string)[]];

export const homePlanSchema = z.object({
  type: z.enum(keys(homeTypes)),
  year: z.number().int().min(1900).max(2025),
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

export const homePlanDefaults: HomePlanInput = {
  type: "terraced",
  year: 1985,
  area: 120,
  label: "C",
  woz: 385_000,
  persons: 3,
  elec: null,
  gas: null,
  pe: 0.29,
  pg: 1.32,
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

export const steps = [
  "Woning",
  "Verbruik",
  "Zonnepanelen",
  "Batterij",
  "Warmtepomp",
  "Laadpaal",
  "Overzicht",
] as const;

/** Fields each step validates before moving on. */
export const stepFields: (keyof HomePlanInput)[][] = [
  ["type", "year", "area", "label", "woz", "persons"],
  ["elec", "gas", "pe", "pg"],
  ["solarOn", "orient", "panels"],
  ["battery"],
  ["hp"],
  ["ev", "km", "home", "smart"],
  [],
];

/** Takes form values and replaces every invalid field with its default, so the live estimate keeps working while typing. */
export function coercePlanInput(values: Partial<Record<keyof HomePlanInput, unknown>>): HomePlanInput {
  const result: Record<string, unknown> = { ...homePlanDefaults };
  for (const key of Object.keys(homePlanSchema.shape) as (keyof HomePlanInput)[]) {
    const parsed = homePlanSchema.shape[key].safeParse(values[key]);
    if (parsed.success) result[key] = parsed.data;
  }
  return result as HomePlanInput;
}

export function labelForYear(year: number): EnergyLabel {
  const { labelByYear, labelNewest } = calc.usageEstimate;
  return labelByYear.find((step) => year < step.before)?.label ?? labelNewest;
}

export function estimateUsage(input: { type: HomeType; year: number; area: number; label: EnergyLabel | "unknown"; persons: number }) {
  const label = input.label === "unknown" ? labelForYear(input.year) : input.label;
  const { gasPerM2, elecBase, elecPerPerson, elecPerM2 } = calc.usageEstimate;
  return {
    label,
    gas: Math.round((input.area * gasPerM2[label] * homeTypes[input.type].factor) / 10) * 10,
    elec: Math.round((elecBase + elecPerPerson * input.persons + input.area * elecPerM2) / 50) * 50,
  };
}

type Scenario = { ev?: boolean; hp?: boolean; solar?: boolean; battery?: boolean };

export function calculatePlan(input: HomePlanInput) {
  const estimate = estimateUsage(input);
  const elec = input.elec ?? estimate.elec;
  const gas = input.gas ?? estimate.gas;
  const { energy, co2, solar, heatPump } = calc;
  const evKwh = input.ev ? input.km * calc.ev.kwhPerKm : 0;
  const yieldPerKwp = orientations[input.orient as Orientation].yield;
  const systemKwp = input.panels * solar.panelKwp;
  const hp = input.hp as HeatPump;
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
    const production = s.solar && input.solarOn ? systemKwp * yieldPerKwp : 0;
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
  const { cost: heatPumpCost, subsidy } = heatPumps[hp];

  const measures = [
    input.solarOn && {
      key: "solar",
      name: "Zonnepanelen",
      detail: `${input.panels} panelen · ${int(c3.production)} kWh/jaar`,
      savings: c2.cost - c3.cost,
      investment: solarInvestment,
    },
    input.battery > 0 && {
      key: "battery",
      name: "Thuisbatterij",
      detail: `${input.battery} kWh capaciteit`,
      savings: c3.cost - c4.cost,
      investment: batteryCost(input.battery),
    },
    hp !== "none" && {
      key: "hp",
      name: hp === "hybrid" ? "Hybride warmtepomp" : "Volledig elektrische warmtepomp",
      detail: `Na ${euro(subsidy)} subsidie`,
      savings: c1.cost - c2.cost,
      investment: heatPumpCost - subsidy,
    },
    homeCharging && {
      key: "ev",
      name: "Thuis laden EV",
      detail: `${input.home}% van ${int(input.km)} km thuis geladen`,
      savings: c0.cost - c1.cost,
      investment: CHARGER_COST,
    },
  ]
    .filter((m) => m !== false)
    .map((m) => ({ ...m, payback: payback(m.investment, m.savings) }));

  const investment = solarInvestment + batteryCost(input.battery) + (homeCharging ? CHARGER_COST : 0) + heatPumpCost;
  const netInvestment = investment - subsidy;
  const yearlySavings = c0.cost - c4.cost;
  const productionAll = systemKwp * yieldPerKwp;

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
    subsidy,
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

export type HomePlan = ReturnType<typeof calculatePlan>;
