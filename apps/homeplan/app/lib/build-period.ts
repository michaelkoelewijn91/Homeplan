/** Bouwperiodes; name, range, summary and typical improvements live in `t.buildPeriods`. Rough rules of thumb, not advice. */
const periods = [
  { id: "prewar", until: 1944 },
  { id: "reconstruction", until: 1964 },
  { id: "growth", until: 1974 },
  { id: "firstRules", until: 1987 },
  { id: "stricter", until: 2000 },
  { id: "wellInsulated", until: 2014 },
  { id: "nearlyZero", until: Infinity },
] as const;

/** Every bouwperiode, oldest first. */
export const buildPeriodIds = periods.map((p) => p.id);

export type BuildPeriodId = (typeof periods)[number]["id"];

export function buildPeriodFor(year: number): BuildPeriodId {
  return periods.find((p) => year <= p.until)!.id;
}
