/** Energielabel classes under NTA 8800 (the method since 2021, as EP-Online registers them), best first. */
export const energieLabels = ["A++++", "A+++", "A++", "A+", "A", "B", "C", "D", "E", "F", "G"] as const;
export type EnergieLabel = (typeof energieLabels)[number];

/** Registered labels of a pand: how many of its woningen have each class. */
export type LabelCounts = Partial<Record<EnergieLabel, number>>;

/** Registered labels per BAG pand id, as `scripts/energielabels.mjs` stores them per tenant in KV. */
export type LabelsByPand = Record<string, LabelCounts>;

/** KV key of one tenant's labels. */
export const labelsKey = (slug: string) => `labels:${slug}`;

/** An EP-Online `Energieklasse` as one of `energieLabels`. Since NTA 8800:2025 there is A+++++; it counts as A++++. */
export function toEnergieLabel(raw: string): EnergieLabel | null {
  const value = raw.trim().toUpperCase();
  if (/^A\+{5,}$/.test(value)) return "A++++";
  return (energieLabels as readonly string[]).includes(value) ? (value as EnergieLabel) : null;
}

/** The class most woningen in the pand have; on a tie the worse one, so a pand never looks better than it is. */
export function dominantLabel(counts: LabelCounts): EnergieLabel | null {
  let best: EnergieLabel | null = null;
  for (const label of energieLabels) {
    const count = counts[label] ?? 0;
    if (count > 0 && count >= (best ? counts[best]! : 0)) best = label;
  }
  return best;
}

/**
 * Typical label for a bouwjaar. Copy of Homeplan's `calc.usageEstimate.labelByYear` / `labelNewest`
 * (apps/homeplan/app/config/calculation.ts); keep the two in step.
 */
const labelByYear: { before: number; label: EnergieLabel }[] = [
  { before: 1946, label: "F" },
  { before: 1975, label: "E" },
  { before: 1992, label: "D" },
  { before: 2006, label: "C" },
  { before: 2015, label: "B" },
];
const labelNewest: EnergieLabel = "A";

export function estimateLabel(bouwjaar: number | null): EnergieLabel | null {
  if (bouwjaar === null) return null;
  return labelByYear.find((step) => bouwjaar < step.before)?.label ?? labelNewest;
}

/** What a pand shows: the registered labels, else an estimate from the bouwjaar (`labelGeschat`). */
export function pandLabel(counts: LabelCounts | undefined, bouwjaar: number | null) {
  const registered = counts ? dominantLabel(counts) : null;
  if (registered) return { labels: counts!, label: registered, labelGeschat: false };
  const estimate = estimateLabel(bouwjaar);
  return { labels: {}, label: estimate, labelGeschat: estimate !== null };
}
