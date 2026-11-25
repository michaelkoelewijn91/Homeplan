import type { Pand } from "~/lib/panden";

export const woningTypes = ["eengezins", "appartement"] as const;
export type WoningType = (typeof woningTypes)[number];
export const woningTypeLabels: Record<WoningType, string> = {
  eengezins: "Eengezinswoning",
  appartement: "Appartementen",
};

export const energieLabels = ["A", "B", "C", "D", "E", "F", "G"] as const;
export type EnergieLabel = (typeof energieLabels)[number];

export const zonnepanelenOptions = ["alle", "met", "zonder"] as const;
export type Zonnepanelen = (typeof zonnepanelenOptions)[number];

/** What the filter panel sets. Bouwjaar stays the typed text; empty means no limit. */
export type Filters = {
  types: WoningType[];
  bouwjaarVan: string;
  bouwjaarTot: string;
  /** Not applied yet: the map has no energielabel data. */
  labels: EnergieLabel[];
  /** Not applied yet: the map has no zonnepanelen data. */
  zonnepanelen: Zonnepanelen;
};

export const defaultFilters: Filters = {
  types: [...woningTypes],
  bouwjaarVan: "",
  bouwjaarTot: "",
  labels: [...energieLabels],
  zonnepanelen: "alle",
};

/** A BAG pand with more than one verblijfsobject is an apartment building. */
export const woningType = (pand: Pick<Pand, "woningen">): WoningType => (pand.woningen > 1 ? "appartement" : "eengezins");

const year = (value: string) => (/^\d{4}$/.test(value.trim()) ? Number(value.trim()) : null);

/** Whether a pand passes the filters the map has data for (type and bouwjaar). */
export function matches(pand: Pick<Pand, "bouwjaar" | "woningen">, filters: Filters): boolean {
  if (!filters.types.includes(woningType(pand))) return false;
  const van = year(filters.bouwjaarVan);
  const tot = year(filters.bouwjaarTot);
  if (van === null && tot === null) return true;
  if (pand.bouwjaar === null) return false;
  return (van === null || pand.bouwjaar >= van) && (tot === null || pand.bouwjaar <= tot);
}

/** Number of filters set away from the default, per category of the panel. */
export function activeCounts(filters: Filters) {
  return {
    woning:
      Number(filters.types.length < woningTypes.length) +
      Number(year(filters.bouwjaarVan) !== null || year(filters.bouwjaarTot) !== null),
    energie: Number(filters.labels.length < energieLabels.length) + Number(filters.zonnepanelen !== "alle"),
  };
}
