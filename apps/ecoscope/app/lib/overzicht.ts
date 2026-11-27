import { glassTypes, roofLevels, type MeasureKey, type PlanModel, type ScoreStatus } from "@sustainability/homescan";
import type { Localized } from "@sustainability/tenants";

import { energieVoor, maatregelNamen, staatNamen, type Bouwdelen, type Energie } from "./energie";
import { energieLabels, type EnergieLabel } from "./energielabel";
import { woningTypeLabels } from "./filters";
import { woningTypes, type Pand } from "./panden";

/**
 * The overzicht of the found woningen, like a cartotheek dashboard: sums and spreads over every woning (a pand counts
 * as its number of woningen, `pand.woningen`, so an apartment building weighs as its apartments).
 */

type Woning = Omit<Pand, "geometry">;
export type Telling = { naam: string; aantal: number }[];

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/** Bouwperiodes as the cartotheek groups them. */
const bouwperiodes: { naam: string; tot: number }[] = [
  { naam: "Voor 1965", tot: 1965 },
  { naam: "1965–1974", tot: 1975 },
  { naam: "1975–1982", tot: 1983 },
  { naam: "1983–1987", tot: 1988 },
  { naam: "1988–1991", tot: 1992 },
  { naam: "1992–2013", tot: 2014 },
  { naam: "2014–2020", tot: 2021 },
  { naam: "2021–heden", tot: Infinity },
];
/** Gebruiksoppervlakte (m²) groups. */
const oppervlaktes: { naam: string; tot: number }[] = [
  { naam: "Tot 50 m²", tot: 50 },
  { naam: "50–75 m²", tot: 75 },
  { naam: "75–100 m²", tot: 100 },
  { naam: "100–125 m²", tot: 125 },
  { naam: "125–150 m²", tot: 150 },
  { naam: "150–200 m²", tot: 200 },
  { naam: "200 m² en meer", tot: Infinity },
];
const onbekend = "Onbekend";

/** Woningen per group of `value`; an "Onbekend" row only when some woning has no value. */
function groepen(panden: Woning[], value: (pand: Woning) => number | null, groups: { naam: string; tot: number }[]): Telling {
  const rows = groups.map(({ naam }) => ({ naam, aantal: 0 }));
  let unknown = 0;
  for (const pand of panden) {
    const v = value(pand);
    if (v === null) unknown += pand.woningen;
    else rows[groups.findIndex(({ tot }) => v < tot)].aantal += pand.woningen;
  }
  return unknown ? [...rows, { naam: onbekend, aantal: unknown }] : rows;
}

export type Kenmerken = {
  woningen: number;
  panden: number;
  /** The bouwjaar most woningen have (the earliest on a tie). */
  bouwjaar: number | null;
  /** Mean gebruiksoppervlakte per woning (m²), rounded. */
  oppervlakte: number | null;
  bouwperiode: Telling;
  oppervlakteGroepen: Telling;
  types: Telling;
};

export function kenmerken(panden: Woning[]): Kenmerken {
  const perJaar = new Map<number, number>();
  for (const { bouwjaar, woningen } of panden) if (bouwjaar) perJaar.set(bouwjaar, (perJaar.get(bouwjaar) ?? 0) + woningen);
  let bouwjaar: number | null = null;
  for (const [jaar, aantal] of perJaar) {
    const best = bouwjaar === null ? -1 : perJaar.get(bouwjaar)!;
    if (aantal > best || (aantal === best && jaar < bouwjaar!)) bouwjaar = jaar;
  }
  const metOppervlakte = panden.filter((pand) => pand.oppervlakte !== null);
  const woningenMet = sum(metOppervlakte.map((pand) => pand.woningen));
  return {
    woningen: sum(panden.map((pand) => pand.woningen)),
    panden: panden.length,
    bouwjaar,
    oppervlakte: woningenMet ? Math.round(sum(metOppervlakte.map((pand) => pand.oppervlakte! * pand.woningen)) / woningenMet) : null,
    bouwperiode: groepen(panden, (pand) => pand.bouwjaar, bouwperiodes),
    oppervlakteGroepen: groepen(panden, (pand) => pand.oppervlakte, oppervlaktes),
    types: woningTypes.map((type) => ({
      naam: woningTypeLabels[type],
      aantal: sum(panden.filter((pand) => pand.type === type).map((pand) => pand.woningen)),
    })),
  };
}

export type LabelVerdeling = {
  /** Woningen per label: registered at EP-Online, or estimated from the bouwjaar. */
  labels: { label: EnergieLabel; geregistreerd: number; geschat: number }[];
  /** Woningen with neither (no registration and no bouwjaar, or the unregistered rest of an apartment building). */
  zonder: number;
  /** Registered woningen per year of their pand's newest registration. */
  jaren: Telling;
};

export function labelVerdeling(panden: Woning[]): LabelVerdeling {
  const rows = energieLabels.map((label) => ({ label, geregistreerd: 0, geschat: 0 }));
  const row = (label: EnergieLabel) => rows[energieLabels.indexOf(label)];
  const perJaar = new Map<number, number>();
  let zonder = 0;
  for (const pand of panden) {
    if (pand.labelGeschat && pand.label) {
      row(pand.label).geschat += pand.woningen;
      continue;
    }
    const registered = sum(energieLabels.map((label) => pand.labels[label] ?? 0));
    for (const label of energieLabels) row(label).geregistreerd += pand.labels[label] ?? 0;
    zonder += Math.max(0, pand.woningen - registered);
    if (registered && pand.labelJaar) perJaar.set(pand.labelJaar, (perJaar.get(pand.labelJaar) ?? 0) + registered);
  }
  const jaren = [...perJaar].sort(([a], [b]) => a - b).map(([jaar, aantal]) => ({ naam: String(jaar), aantal }));
  return { labels: rows, zonder, jaren };
}

/** Yearly totals over the woningen (gas m³, stroom kWh, CO₂ kg) and the mean EP2 (kWh/m²) per woning. */
export type Totalen = { gas: number; stroom: number; co2: number; ep2: number };
export type Staat = { key: string; naam: string; status: ScoreStatus; aantal: number };
export type BouwdeelOverzicht = {
  naam: string;
  /** Woningen per state, worst first; only states that occur. */
  staten: Staat[];
  /** Woningen that have this part (glass, a flat roof…). */
  totaal: number;
  /** Of those, matig or slecht geïsoleerd (status poor or fair). */
  matig: number;
};
export type MaatregelKosten = { key: MeasureKey; naam: string; aankoop: number };
export type ScenarioOverzicht = {
  id: string;
  naam: Localized;
  /** Woningen the package improves (saves at least €10 a year). */
  mogelijk: number;
  /** Woningen where it saves nothing: they already have it all. */
  behaald: number;
  /** Purchase, subsidy and net over the improved woningen (€). */
  investering: number;
  subsidie: number;
  netto: number;
  /** Yearly saving over the improved woningen (€). */
  besparing: number;
  perMaatregel: MaatregelKosten[];
  /** Totals today and after the package (the others unchanged). */
  nu: Totalen;
  na: Totalen;
  /** Woningen per label after the package. */
  labels: { label: EnergieLabel; aantal: number }[];
};
export type EnergieOverzicht = {
  /** Woningen the model could compute (it needs a bouwjaar and an oppervlakte). */
  berekend: number;
  /** Woningen it could not. */
  onbekend: number;
  nu: Totalen;
  bouwdelen: BouwdeelOverzicht[];
  /** Solar panels that would fit on the roofs, and their peak power (kWp). */
  panelen: { aantal: number; kwp: number; woningen: number };
  scenarios: ScenarioOverzicht[];
};

/** Isolation states, worst first, with their score. */
const isolatieStaten = ["none", "limited", "fair", "good", "excellent"] as const;
const glasStaten = ["single", "double", "hrpp", "triple"] as const;

type Isolatiedeel = "schuinDak" | "platDak" | "gevel" | "vloer";
const isolatiedelen: { key: Isolatiedeel; naam: string }[] = [
  { key: "schuinDak", naam: "Schuin dak" },
  { key: "platDak", naam: "Plat dak" },
  { key: "gevel", naam: "Gevel" },
  { key: "vloer", naam: "Begane grondvloer" },
];

const leeg = (): Totalen => ({ gas: 0, stroom: 0, co2: 0, ep2: 0 });
/** Saves less than this a year (€): no improvement, as the woning panel rounds it. */
const minBesparing = 5;

/**
 * Energy, building parts and every improvement package over the woningen, with the planner's model per pand
 * (`energieVoor`: for an apartment building an average woning in it, times its woningen).
 */
export function energieOverzicht(panden: Woning[], model: PlanModel): EnergieOverzicht {
  const berekend: { energie: Energie; w: number }[] = [];
  let onbekendeWoningen = 0;
  for (const pand of panden) {
    const energie = energieVoor(pand, model);
    if (energie) berekend.push({ energie, w: pand.woningen });
    else onbekendeWoningen += pand.woningen;
  }
  const woningen = sum(berekend.map(({ w }) => w));

  const nu = leeg();
  for (const { energie: { nu: stand }, w } of berekend) {
    nu.gas += stand.gas * w;
    nu.stroom += stand.stroom * w;
    nu.co2 += stand.co2 * w;
    nu.ep2 += stand.ep2 * w;
  }
  if (woningen) nu.ep2 /= woningen;

  const telStaten = <T extends string>(states: readonly T[], status: Record<T, ScoreStatus>, names: Record<T, string>, pick: (b: Bouwdelen) => { staat: T | "absent"; oppervlakte: number }, naam: string): BouwdeelOverzicht => {
    const counts = new Map<T, number>();
    for (const { energie, w } of berekend) {
      const deel = pick(energie.bouwdelen);
      if (deel.staat === "absent" || deel.oppervlakte <= 0) continue;
      counts.set(deel.staat, (counts.get(deel.staat) ?? 0) + w);
    }
    const staten = states.filter((state) => counts.get(state)).map((state) => ({ key: state, naam: names[state], status: status[state], aantal: counts.get(state)! }));
    return {
      naam,
      staten,
      totaal: sum(staten.map(({ aantal }) => aantal)),
      matig: sum(staten.filter(({ status: s }) => s === "poor" || s === "fair").map(({ aantal }) => aantal)),
    };
  };
  const bouwdelen = [
    ...isolatiedelen.map(({ key, naam }) => telStaten(isolatieStaten, roofLevels, staatNamen.isolatie, (b) => b[key], naam)),
    telStaten(glasStaten, glassTypes, staatNamen.glas, (b) => b.glasBeneden, "Glas"),
  ];

  const panelen = { aantal: 0, kwp: 0, woningen: 0 };
  for (const { energie, w } of berekend) {
    const { aantal, wp } = energie.bouwdelen.panelen;
    panelen.aantal += aantal * w;
    panelen.kwp += (wp * w) / 1000;
    if (aantal > 0) panelen.woningen += w;
  }

  const scenarios = model.packages.map((pakket): ScenarioOverzicht => {
    const result: ScenarioOverzicht = {
      id: pakket.id,
      naam: pakket.name,
      mogelijk: 0,
      behaald: 0,
      investering: 0,
      subsidie: 0,
      netto: 0,
      besparing: 0,
      perMaatregel: [],
      nu,
      na: leeg(),
      labels: [],
    };
    const perMaatregel = new Map<MeasureKey, number>();
    const labels = new Map<EnergieLabel, number>();
    for (const { energie, w } of berekend) {
      const scenario = energie.scenarios.find((s) => s.id === pakket.id);
      const improves = !!scenario && scenario.besparing >= minBesparing;
      const stand = improves ? scenario : energie.nu;
      result.na.gas += stand.gas * w;
      result.na.stroom += stand.stroom * w;
      result.na.co2 += stand.co2 * w;
      result.na.ep2 += stand.ep2 * w;
      labels.set(stand.label, (labels.get(stand.label) ?? 0) + w);
      if (!improves) {
        result.behaald += w;
        continue;
      }
      result.mogelijk += w;
      result.investering += scenario.investering * w;
      result.subsidie += scenario.subsidie * w;
      result.netto += scenario.netto * w;
      result.besparing += scenario.besparing * w;
      for (const [key, aankoop] of Object.entries(scenario.aankoop) as [MeasureKey, number][]) {
        perMaatregel.set(key, (perMaatregel.get(key) ?? 0) + aankoop * w);
      }
    }
    if (woningen) result.na.ep2 /= woningen;
    result.perMaatregel = [...perMaatregel]
      .filter(([, aankoop]) => aankoop > 0)
      .map(([key, aankoop]) => ({ key, naam: maatregelNamen[key], aankoop }));
    result.labels = energieLabels.filter((label) => labels.get(label)).map((label) => ({ label, aantal: labels.get(label)! }));
    return result;
  });

  return { berekend: woningen, onbekend: onbekendeWoningen, nu, bouwdelen, panelen, scenarios };
}
