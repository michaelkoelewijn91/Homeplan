import { classifyHomeTypes, type EnergyLabel, type HomeType } from "@sustainability/model";
import type { MultiPolygon, Polygon } from "geojson";

import type { LabelCounts } from "./energielabel";

export const woningTypes = ["vrijstaand", "twee-onder-een-kap", "hoekwoning", "tussenwoning", "appartement"] as const;
export type WoningType = (typeof woningTypes)[number];

export const dakTypes = ["plat", "schuin"] as const;
export type DakType = (typeof dakTypes)[number];

/** A BAG pand with a woonfunctie, footprint in WGS84. */
export type Pand = {
  id: string;
  /** Street and number of its first address in the scope ("Spireaweide 2"), in natural order; null when unknown. */
  adres: string | null;
  bouwjaar: number | null;
  /** `aantal_verblijfsobjecten`: more than 1 is an apartment building. */
  woningen: number;
  /** From the woningen around it, the model's `classifyHomeTypes`. */
  type: WoningType;
  /** Gebruiksoppervlakte (m²) of the woning, the rounded mean for an apartment building. BAG verblijfsobjecten. */
  oppervlakte: number | null;
  /** 3DBAG `b3_bouwlagen` (an estimate from the height). */
  bouwlagen: number | null;
  /** 3DBAG `b3_dak_type`; unknown when the 3DBAG could not tell. */
  dak: DakType | null;
  /** Height in metres from the ground to the highest roof point (3DBAG `b3_h_max` − `b3_h_maaiveld`), 1 decimal. */
  hoogte: number | null;
  /** Registered EP-Online labels of its woningen (count per class); empty when none is registered. */
  labels: LabelCounts;
  /** The most common registered label, else an estimate from the bouwjaar (`labelGeschat`); null without either. */
  label: EnergyLabel | null;
  labelGeschat: boolean;
  /** Year the newest registered label was registered; null for an estimate (or KV from before it was stored). */
  labelJaar: number | null;
  geometry: Polygon | MultiPolygon;
};

/** Answer of the `/api/panden` resource route. `invalid` also when the scope lies outside the tenant's gemeente. */
export type PandenResult = { status: "ok"; panden: Pand[] } | { status: "invalid" } | { status: "error" };

const metresPerDegreeLat = 111_320;
const metresPerDegreeLon = (lat: number) => metresPerDegreeLat * Math.cos((lat * Math.PI) / 180);

/** [west, south, east, north] around `points`, `margin` metres wider on every side, rounded to 6 decimals (≈ 10 cm). */
export function bboxAround(points: [number, number][], margin: number): [number, number, number, number] {
  const lons = points.map(([lon]) => lon);
  const lats = points.map(([, lat]) => lat);
  const [south, north] = [Math.min(...lats), Math.max(...lats)];
  const dLon = margin / metresPerDegreeLon((south + north) / 2);
  const dLat = margin / metresPerDegreeLat;
  const round = (value: number) => Number(value.toFixed(6));
  return [round(Math.min(...lons) - dLon), round(south - dLat), round(Math.max(...lons) + dLon), round(north + dLat)];
}

/** Outer rings of a footprint in metres around `origin` (flat-earth, fine at this scale). */
export function toMetres(geometry: Polygon | MultiPolygon, [lon, lat]: [number, number]): [number, number][][] {
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  const kx = metresPerDegreeLon(lat);
  return polygons.map((rings) => rings[0].map(([x, y]) => [(x - lon) * kx, (y - lat) * metresPerDegreeLat]));
}

const woningTypeOf: Record<HomeType, WoningType> = {
  detached: "vrijstaand",
  semi: "twee-onder-een-kap",
  corner: "hoekwoning",
  terraced: "tussenwoning",
  apartment: "appartement",
};

/** Woningtype per pand, from the residential panden around it (the model's `classifyHomeTypes`, as Homeplan). */
export function classify(footprints: { id: string; woningen: number; rings: [number, number][][] }[]): Map<string, WoningType> {
  const types = classifyHomeTypes(footprints.map(({ id, woningen, rings }) => ({ id, rings, homes: woningen })));
  return new Map([...types].map(([id, type]) => [id, woningTypeOf[type]]));
}

/**
 * The panden route for a search scope (a Locatieserver adres or postcode id). Woningen stay within the tenant's
 * gemeente: in dev the tenant comes from `?tenant=` (see `resolveTenant`), so pass it on; in production the host or
 * `TENANT` decides.
 */
export const pandenPath = (scope: string, tenant?: string) =>
  `/api/panden?${new URLSearchParams({ scope, ...(import.meta.env.DEV && tenant ? { tenant } : {}) })}`;
