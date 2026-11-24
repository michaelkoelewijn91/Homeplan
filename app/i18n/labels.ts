import type { CalcConfig } from "~/config/calculation";
import type { MeasureKey, MeasureVariants, VariantMeasure } from "~/forms/building";
import type { HomePlan } from "~/forms/home-plan";
import type { Format } from "~/lib/format";
import type { Messages } from "./messages";

/** Name and description of a measure in its chosen variant. */
export function measureLabel(t: Messages, key: MeasureKey, variants: MeasureVariants): { name: string; sub: string } {
  if (!(key in t.measureVariants)) return t.measures[key];
  const measure = key as VariantMeasure;
  return (t.measureVariants[measure] as Record<string, { name: string; sub: string }>)[variants[measure]];
}

type PlanMeasure = HomePlan["measures"][number];

/** Name of a measure in the plan; the heat pump is named after its type. */
export function measureName(t: Messages, measure: PlanMeasure, plan: HomePlan): string {
  const hp = plan.effectiveInput.hp;
  if (measure.key === "hp" && hp !== "none") return t.heatPumpNames[hp];
  return measureLabel(t, measure.key, plan.variants).name;
}

/** Short facts behind a measure in the plan ("ca. 54 m² · € 1.200 ISDE"), or its description. */
export function measureDetail(t: Messages, f: Format, measure: PlanMeasure, plan: HomePlan, calc: CalcConfig): string {
  const d = t.measureDetail;
  const input = plan.effectiveInput;
  const parts: string[] = [];
  if (measure.area !== null) parts.push(d.area(f.int(measure.area)));
  if (measure.key === "solar") parts.push(d.panels(input.panels), d.kwhPerYear(f.int(plan.systemKwp * calc.solar.yieldPerKwp[input.orient])));
  if (measure.key === "battery") parts.push(d.batteryCapacity(input.battery));
  if (measure.key === "hp" && input.hp !== "none") parts.push(d.hp[input.hp]);
  if (measure.key === "ev") parts.push(d.evHome(input.home, f.int(input.km)));
  if (measure.isde > 0) parts.push(d.isde(f.euro(measure.isde)));
  if (measure.local > 0) parts.push(d.local(f.euro(measure.local)));
  return parts.join(" · ") || measureLabel(t, measure.key, plan.variants).sub;
}
