/** Energielabel classes under NTA 8800 (the method since 2021, as EP-Online registers them), best first. */
export const energieLabels = ["A++++", "A+++", "A++", "A+", "A", "B", "C", "D", "E", "F", "G"] as const;
export type EnergieLabel = (typeof energieLabels)[number];

/** Registered labels of a pand: how many of its woningen have each class. */
export type LabelCounts = Partial<Record<EnergieLabel, number>>;

/** Registered labels of a pand and the year the newest of them was registered (null in KV from before 2026-11). */
export type PandLabels = { counts: LabelCounts; jaar: number | null };

/** Registered labels per BAG pand id, as `scripts/energielabels.mjs` stores them per tenant in KV. */
export type LabelsByPand = Record<string, PandLabels>;

/** KV written before the registratiejaar was added holds only the counts per pand; read both. */
export function readLabels(raw: Record<string, PandLabels | LabelCounts>): LabelsByPand {
  return Object.fromEntries(
    Object.entries(raw).map(([pand, entry]) => [pand, "counts" in entry ? (entry as PandLabels) : { counts: entry as LabelCounts, jaar: null }]),
  );
}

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

/**
 * What a pand shows: the registered labels and the year of the newest (`labelJaar`), else an estimate from the
 * bouwjaar (`labelGeschat`, no year).
 */
export function pandLabel(registered: PandLabels | undefined, bouwjaar: number | null) {
  const label = registered ? dominantLabel(registered.counts) : null;
  if (label) return { labels: registered!.counts, label, labelGeschat: false, labelJaar: registered!.jaar };
  const estimate = estimateLabel(bouwjaar);
  return { labels: {}, label: estimate, labelGeschat: estimate !== null, labelJaar: null };
}
