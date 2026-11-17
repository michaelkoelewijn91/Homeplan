import { z } from "zod";

// Dummy model constants: rough averages, good enough for an estimate.
const YIELD_KWH_PER_KWP = 900; // yearly production per kWp installed, ideal roof
const COST_PER_WATT_PEAK = 1.2; // installed system cost, € per Wp
const FEED_IN_TARIFF = 0.08; // € per kWh paid for surplus delivered to the grid
const SHADING_LOSS = 0.15;
export const SYSTEM_LIFETIME_YEARS = 25;

export const orientations = {
  south: { label: "South", factor: 1 },
  "east-west": { label: "East / West", factor: 0.85 },
  north: { label: "North", factor: 0.6 },
} as const;

export const panelWattPeakOptions = [350, 400, 450] as const;

export const solarSavingsSchema = z.object({
  annualConsumption: z
    .number({ error: "Enter your yearly consumption" })
    .min(500, "At least 500 kWh")
    .max(50_000, "At most 50,000 kWh"),
  electricityPrice: z
    .number({ error: "Enter your electricity price" })
    .min(0.01, "At least €0.01 per kWh")
    .max(2, "At most €2.00 per kWh"),
  panelCount: z.number().int().min(1).max(40),
  panelWattPeak: z.union(panelWattPeakOptions.map((wp) => z.literal(wp))),
  orientation: z.enum(
    Object.keys(orientations) as [keyof typeof orientations],
    { error: "Pick a roof orientation" },
  ),
  partialShading: z.boolean(),
});

export type SolarSavingsInput = z.infer<typeof solarSavingsSchema>;

export const solarSavingsDefaults: SolarSavingsInput = {
  annualConsumption: 3500,
  electricityPrice: 0.3,
  panelCount: 10,
  panelWattPeak: 400,
  orientation: "south",
  partialShading: false,
};

export function calculateSolarSavings(input: SolarSavingsInput) {
  const systemKwp = (input.panelCount * input.panelWattPeak) / 1000;
  const yearlyProduction =
    systemKwp *
    YIELD_KWH_PER_KWP *
    orientations[input.orientation].factor *
    (input.partialShading ? 1 - SHADING_LOSS : 1);

  const selfConsumed = Math.min(yearlyProduction, input.annualConsumption);
  const surplus = yearlyProduction - selfConsumed;

  const yearlySavings =
    selfConsumed * input.electricityPrice + surplus * FEED_IN_TARIFF;
  const installationCost =
    input.panelCount * input.panelWattPeak * COST_PER_WATT_PEAK;

  return {
    systemKwp,
    yearlyProduction,
    coverage: yearlyProduction / input.annualConsumption,
    yearlySavings,
    installationCost,
    paybackYears: installationCost / yearlySavings,
    lifetimeNetSavings:
      yearlySavings * SYSTEM_LIFETIME_YEARS - installationCost,
  };
}
