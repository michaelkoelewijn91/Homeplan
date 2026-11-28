import { energyLabels, type EnergyLabel } from "@sustainability/model/calculation";
import { defaultHomes, periodFor } from "@sustainability/model/homes";


/** Registered labels of a pand: how many of its woningen have each class. */
export type LabelCounts = Partial<Record<EnergyLabel, number>>;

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

/** An EP-Online `Energieklasse` as one of `energyLabels`. Since NTA 8800:2025 there is A+++++; it counts as A++++. */
export function toEnergieLabel(raw: string): EnergyLabel | null {
  const value = raw.trim().toUpperCase();
  if (/^A\+{5,}$/.test(value)) return "A++++";
  return (energyLabels as readonly string[]).includes(value) ? (value as EnergyLabel) : null;
}

/** The class most woningen in the pand have; on a tie the worse one, so a pand never looks better than it is. */
export function dominantLabel(counts: LabelCounts): EnergyLabel | null {
  let best: EnergyLabel | null = null;
  for (const label of energyLabels) {
    const count = counts[label] ?? 0;
    if (count > 0 && count >= (best ? counts[best]! : 0)) best = label;
  }
  return best;
}

/** Typical label for a bouwjaar: the planner's build period table (`@sustainability/model`, homes.ts). */
export function estimateLabel(bouwjaar: number | null): EnergyLabel | null {
  if (bouwjaar === null) return null;
  return periodFor(defaultHomes, bouwjaar).label;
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
