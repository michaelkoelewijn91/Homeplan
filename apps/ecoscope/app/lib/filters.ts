import { energieLabels, type EnergieLabel } from "~/lib/energielabel";
import { dakTypes, woningTypes, type DakType, type Pand, type WoningType } from "~/lib/panden";

export { dakTypes, woningTypes, type DakType, type WoningType };

export const woningTypeLabels: Record<WoningType, string> = {
  vrijstaand: "Vrijstaand",
  "twee-onder-een-kap": "2-onder-1-kap",
  hoekwoning: "Hoekwoning",
  tussenwoning: "Tussenwoning",
  appartement: "Appartementen",
};

export const dakTypeLabels: Record<DakType, string> = { plat: "Plat", schuin: "Schuin" };

/** Bouwlagen per option; the last one is that many or more. */
export const bouwlagenOptions = ["1", "2", "3", "4+"] as const;
export type Bouwlagen = (typeof bouwlagenOptions)[number];
const bouwlagenOption = (bouwlagen: number): Bouwlagen => (bouwlagen >= 4 ? "4+" : (String(bouwlagen) as Bouwlagen));

export { energieLabels, type EnergieLabel };

export const zonnepanelenOptions = ["alle", "met", "zonder"] as const;
export type Zonnepanelen = (typeof zonnepanelenOptions)[number];

/** What the filter panel sets. Ranges stay the typed text; empty means no limit. */
export type Filters = {
  types: WoningType[];
  bouwjaarVan: string;
  bouwjaarTot: string;
  oppervlakteVan: string;
  oppervlakteTot: string;
  bouwlagen: Bouwlagen[];
  daken: DakType[];
  /** Whole metres, ground to the highest roof point. */
  hoogteVan: string;
  hoogteTot: string;
  labels: EnergieLabel[];
  /** Year the (newest) label was registered; set, it keeps only registered labels. */
  labelJaarVan: string;
  labelJaarTot: string;
  /** Count woningen without a registered label by their estimate (from the bouwjaar); off = registered labels only. */
  geschat: boolean;
  /** Not applied yet: there is no open data on where panels lie. */
  zonnepanelen: Zonnepanelen;
};

export const defaultFilters: Filters = {
  types: [...woningTypes],
  bouwjaarVan: "",
  bouwjaarTot: "",
  oppervlakteVan: "",
  oppervlakteTot: "",
  bouwlagen: [...bouwlagenOptions],
  daken: [...dakTypes],
  hoogteVan: "",
  hoogteTot: "",
  labels: [...energieLabels],
  labelJaarVan: "",
  labelJaarTot: "",
  geschat: true,
  zonnepanelen: "alle",
};

const year = (value: string) => (/^\d{4}$/.test(value.trim()) ? Number(value.trim()) : null);
const whole = (value: string) => (/^\d{1,4}$/.test(value.trim()) ? Number(value.trim()) : null);

/** Whether `value` lies in [van, tot] (either may be open). Unknown values drop out once a limit is set. */
function inRange(value: number | null, van: number | null, tot: number | null) {
  if (van === null && tot === null) return true;
  if (value === null) return false;
  return (van === null || value >= van) && (tot === null || value <= tot);
}

/** Whether `value` is one of `chosen`. With every option chosen nothing is filtered, so unknown values pass too. */
function inSet<T>(value: T | null, chosen: readonly T[], all: readonly T[]) {
  if (chosen.length === all.length) return true;
  return value !== null && chosen.includes(value);
}

type Filterable = Pick<
  Pand,
  "type" | "bouwjaar" | "oppervlakte" | "bouwlagen" | "dak" | "hoogte" | "label" | "labelGeschat" | "labelJaar"
>;

/** Whether a pand passes the filters the map has data for (all but zonnepanelen). */
export function matches(pand: Filterable, filters: Filters): boolean {
  return (
    filters.types.includes(pand.type) &&
    inRange(pand.bouwjaar, year(filters.bouwjaarVan), year(filters.bouwjaarTot)) &&
    inRange(pand.oppervlakte, whole(filters.oppervlakteVan), whole(filters.oppervlakteTot)) &&
    inSet(pand.bouwlagen === null ? null : bouwlagenOption(pand.bouwlagen), filters.bouwlagen, bouwlagenOptions) &&
    inSet(pand.dak, filters.daken, dakTypes) &&
    inRange(pand.hoogte, whole(filters.hoogteVan), whole(filters.hoogteTot)) &&
    inSet(pand.label, filters.labels, energieLabels) &&
    inRange(pand.labelJaar, year(filters.labelJaarVan), year(filters.labelJaarTot)) &&
    (filters.geschat || (pand.label !== null && !pand.labelGeschat))
  );
}

/** Number of filters set away from the default, per category of the panel. */
export function activeCounts(filters: Filters) {
  return {
    woning:
      Number(filters.types.length < woningTypes.length) +
      Number(year(filters.bouwjaarVan) !== null || year(filters.bouwjaarTot) !== null) +
      Number(whole(filters.oppervlakteVan) !== null || whole(filters.oppervlakteTot) !== null),
    gebouw:
      Number(filters.bouwlagen.length < bouwlagenOptions.length) +
      Number(filters.daken.length < dakTypes.length) +
      Number(whole(filters.hoogteVan) !== null || whole(filters.hoogteTot) !== null),
    energie:
      Number(filters.labels.length < energieLabels.length) +
      Number(year(filters.labelJaarVan) !== null || year(filters.labelJaarTot) !== null) +
      Number(!filters.geschat) +
      Number(filters.zonnepanelen !== "alle"),
  };
}

/** Slider bounds for a range filter: whole numbers, `max - min` a multiple of `step`. */
export type Bounds = { min: number; max: number; step: number };
/** What the loaded woningen hold: the panel only shows these options, ranges (as slider bounds) and checks. */
export type Available = {
  types: WoningType[];
  bouwjaar: Bounds | null;
  oppervlakte: Bounds | null;
  bouwlagen: Bouwlagen[];
  daken: DakType[];
  hoogte: Bounds | null;
  labels: EnergieLabel[];
  labelJaar: Bounds | null;
  /** Some woning has an estimated label, so "Ook geschatte labels" changes something. */
  geschat: boolean;
};

/** The lowest and highest known value, widened to whole `step`s; null without two distinct values. */
function boundsOf(values: Iterable<number | null>, step: number): Bounds | null {
  let low = Infinity;
  let high = -Infinity;
  for (const value of values) {
    if (value === null || !Number.isFinite(value)) continue;
    low = Math.min(low, value);
    high = Math.max(high, value);
  }
  const min = Math.floor(low / step) * step;
  const max = Math.ceil(high / step) * step;
  return Number.isFinite(min) && Number.isFinite(max) && max > min ? { min, max, step } : null;
}

/** The options of `all` (in their order) that occur among `values`. */
const present = <T,>(all: readonly T[], values: (T | null)[]) => all.filter((option) => values.includes(option));

/** What the filters can choose from among the loaded woningen (all of them, so filtering never changes it). */
export function availableFilters(panden: Iterable<Filterable>): Available {
  const list = [...panden];
  return {
    types: present(woningTypes, list.map((pand) => pand.type)),
    bouwjaar: boundsOf(list.map((pand) => pand.bouwjaar), 1),
    oppervlakte: boundsOf(list.map((pand) => pand.oppervlakte), 5),
    bouwlagen: present(bouwlagenOptions, list.map((pand) => (pand.bouwlagen === null ? null : bouwlagenOption(pand.bouwlagen)))),
    daken: present(dakTypes, list.map((pand) => pand.dak)),
    hoogte: boundsOf(list.map((pand) => pand.hoogte), 1),
    labels: present(energieLabels, list.map((pand) => pand.label)),
    labelJaar: boundsOf(list.map((pand) => pand.labelJaar), 1),
    geschat: list.some((pand) => pand.label !== null && pand.labelGeschat),
  };
}
