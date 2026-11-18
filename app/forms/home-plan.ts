import { z } from "zod";

import { euro, int } from "~/lib/format";

// Model constants: rough Dutch averages for an indicative estimate, not a quote.
const PANEL_KWP = 0.43; // 430 Wp panels
const FEED_IN_TARIFF = 0.07; // € per kWh delivered back after net metering ends (2027)
const PUBLIC_CHARGING_PRICE = 0.55; // € per kWh at public charge points
const GAS_STANDING_CHARGE = 290; // € per year for the gas connection
const GAS_KWH_PER_M3 = 9.77;
const BOILER_EFFICIENCY = 0.9;
const HYBRID_GAS_SHARE = 0.6; // share of gas a hybrid heat pump replaces
const EV_KWH_PER_KM = 0.17;
const BATTERY_SHIFT_PER_KWH = 250; // kWh per year a battery shifts per kWh capacity
const CO2_PER_M3_GAS = 1.78; // kg
const CO2_PER_KWH = 0.27; // kg, grid mix
export const CHARGER_COST = 1350;

export const homeTypes = {
  apartment: { label: "Appartement", sub: "Flat of bovenwoning", noun: "appartement", factor: 0.75 },
  terraced: { label: "Tussenwoning", sub: "Tussen twee woningen", noun: "tussenwoning", factor: 0.9 },
  corner: { label: "Hoekwoning", sub: "Aan het eind van een rij", noun: "hoekwoning", factor: 1 },
  semi: { label: "Twee-onder-een-kap", sub: "Eén gedeelde muur", noun: "twee-onder-een-kapwoning", factor: 1.05 },
  detached: { label: "Vrijstaand", sub: "Geen gedeelde muren", noun: "vrijstaande woning", factor: 1.2 },
} as const;
type HomeType = keyof typeof homeTypes;

export const energyLabels = ["A", "B", "C", "D", "E", "F", "G"] as const;
export type EnergyLabel = (typeof energyLabels)[number];
// Yearly gas use per m² by label.
const gasPerM2: Record<EnergyLabel, number> = { A: 5, B: 7, C: 9.5, D: 11.5, E: 13, F: 14.5, G: 16 };

export const orientations = {
  south: { label: "Zuid", sub: "Hoogste opbrengst", yield: 950 },
  eastwest: { label: "Oost-west", sub: "Verdeeld over de dag", yield: 800 },
  flat: { label: "Plat dak", sub: "Panelen op frames", yield: 850 },
  north: { label: "Noord", sub: "Lagere opbrengst", yield: 600 },
} as const;
type Orientation = keyof typeof orientations;

export const batteryOptions = [
  { value: 0, label: "Geen", sub: "Sla ik nu over" },
  { value: 5, label: "5 kWh", sub: "Voor de meeste avonden" },
  { value: 10, label: "10 kWh", sub: "Avond en nacht" },
  { value: 15, label: "15 kWh", sub: "Grote woningen en EV’s" },
] as const;
export const batteryCost = (capacity: number) =>
  capacity > 0 ? capacity * 550 + 1500 : 0;

export const heatPumps = {
  none: { label: "Cv-ketel houden", sub: "Je verwarming blijft zoals hij is", cost: 0, subsidy: 0 },
  hybrid: { label: "Hybride warmtepomp", sub: "Werkt samen met je cv-ketel en bespaart zo’n 60% gas", cost: 4800, subsidy: 2100 },
  full: { label: "Volledig elektrisch", sub: "Vervangt gas helemaal — geen gasaansluiting meer", cost: 14500, subsidy: 3500 },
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
  "Laadpaal",
  "Warmtepomp",
  "Overzicht",
] as const;

/** Fields each step validates before moving on. */
export const stepFields: (keyof HomePlanInput)[][] = [
  ["type", "year", "area", "label", "woz", "persons"],
  ["elec", "gas", "pe", "pg"],
  ["solarOn", "orient", "panels"],
  ["battery"],
  ["ev", "km", "home", "smart"],
  ["hp"],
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
  if (year < 1946) return "F";
  if (year < 1975) return "E";
  if (year < 1992) return "D";
  if (year < 2006) return "C";
  if (year < 2015) return "B";
  return "A";
}

export function estimateUsage(input: { type: HomeType; year: number; area: number; label: EnergyLabel | "unknown"; persons: number }) {
  const label = input.label === "unknown" ? labelForYear(input.year) : input.label;
  return {
    label,
    gas: Math.round((input.area * gasPerM2[label] * homeTypes[input.type].factor) / 10) * 10,
    elec: Math.round((900 + 650 * input.persons + input.area * 4) / 50) * 50,
  };
}

type Scenario = { ev?: boolean; hp?: boolean; solar?: boolean; battery?: boolean };

export function calculatePlan(input: HomePlanInput) {
  const estimate = estimateUsage(input);
  const elec = input.elec ?? estimate.elec;
  const gas = input.gas ?? estimate.gas;
  const evKwh = input.ev ? input.km * EV_KWH_PER_KM : 0;
  const yieldPerKwp = orientations[input.orient as Orientation].yield;
  const systemKwp = input.panels * PANEL_KWP;
  const hp = input.hp as HeatPump;

  // Yearly cost and CO₂ with a given set of upgrades switched on.
  const scenario = (s: Scenario) => {
    let gasLeft = gas;
    let heatPumpKwh = 0;
    let gasStanding = GAS_STANDING_CHARGE;
    if (s.hp && hp === "hybrid") {
      const replaced = gas * HYBRID_GAS_SHARE;
      gasLeft -= replaced;
      heatPumpKwh = (replaced * GAS_KWH_PER_M3 * BOILER_EFFICIENCY) / 4;
    }
    if (s.hp && hp === "full") {
      heatPumpKwh = (gas * GAS_KWH_PER_M3 * BOILER_EFFICIENCY) / 3.5;
      gasLeft = 0;
      gasStanding = 0;
    }
    const homeKwh = s.ev ? (evKwh * input.home) / 100 : 0;
    const publicKwh = evKwh - homeKwh;
    const demand = elec + heatPumpKwh + homeKwh;
    const production = s.solar && input.solarOn ? systemKwp * yieldPerKwp : 0;
    const selfRate = 0.3 + (s.ev && input.ev && input.smart && input.home > 0 ? 0.08 : 0);
    let selfUse = production * selfRate;
    if (s.battery && input.battery > 0 && production > 0) {
      selfUse += Math.min(input.battery * BATTERY_SHIFT_PER_KWH, production - selfUse);
    }
    selfUse = Math.min(selfUse, demand * 0.8);
    const imported = demand - selfUse;
    const exported = production - selfUse;
    return {
      cost:
        imported * input.pe -
        exported * FEED_IN_TARIFF +
        publicKwh * PUBLIC_CHARGING_PRICE +
        gasLeft * input.pg +
        gasStanding,
      co2: gasLeft * CO2_PER_M3_GAS + Math.max(0, imported + publicKwh - exported) * CO2_PER_KWH,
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

  const solarCost = input.solarOn ? input.panels * 320 + 1400 : 0;
  const homeCharging = input.ev && input.home > 0;
  const { cost: heatPumpCost, subsidy } = heatPumps[hp];

  const measures = [
    input.solarOn && {
      key: "solar",
      name: "Zonnepanelen",
      detail: `${input.panels} panelen · ${int(c3.production)} kWh/jaar`,
      savings: c2.cost - c3.cost,
      investment: solarCost,
    },
    input.battery > 0 && {
      key: "battery",
      name: "Thuisbatterij",
      detail: `${input.battery} kWh capaciteit`,
      savings: c3.cost - c4.cost,
      investment: batteryCost(input.battery),
    },
    homeCharging && {
      key: "ev",
      name: "Thuis laden EV",
      detail: `${input.home}% van ${int(input.km)} km thuis geladen`,
      savings: c0.cost - c1.cost,
      investment: CHARGER_COST,
    },
    hp !== "none" && {
      key: "hp",
      name: hp === "hybrid" ? "Hybride warmtepomp" : "Volledig elektrische warmtepomp",
      detail: `Na ${euro(subsidy)} subsidie`,
      savings: c1.cost - c2.cost,
      investment: heatPumpCost - subsidy,
    },
  ]
    .filter((m) => m !== false)
    .map((m) => ({ ...m, payback: payback(m.investment, m.savings) }));

  const investment = solarCost + batteryCost(input.battery) + (homeCharging ? CHARGER_COST : 0) + heatPumpCost;
  const netInvestment = investment - subsidy;
  const yearlySavings = c0.cost - c4.cost;
  const productionAll = systemKwp * yieldPerKwp;

  return {
    label: estimate.label,
    estimate,
    elec,
    gas,
    evKwh,
    evPublicCost: evKwh * PUBLIC_CHARGING_PRICE,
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
