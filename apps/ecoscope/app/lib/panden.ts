import type { MultiPolygon, Polygon } from "geojson";
import { z } from "zod";

import type { EnergieLabel, LabelCounts } from "./energielabel";

export const woningTypes = ["vrijstaand", "twee-onder-een-kap", "hoekwoning", "tussenwoning", "appartement"] as const;
export type WoningType = (typeof woningTypes)[number];

export const dakTypes = ["plat", "schuin"] as const;
export type DakType = (typeof dakTypes)[number];

/** A BAG pand with a woonfunctie, footprint in WGS84. */
export type Pand = {
  id: string;
  bouwjaar: number | null;
  /** `aantal_verblijfsobjecten`: more than 1 is an apartment building. */
  woningen: number;
  /** From the woningen around it, the same rules as Homeplan's `classifyHomeType`. */
  type: WoningType;
  /** Gebruiksoppervlakte (m²) of the woning, the rounded mean for an apartment building. BAG verblijfsobjecten. */
  oppervlakte: number | null;
  /** 3DBAG `b3_bouwlagen` (an estimate from the height). */
  bouwlagen: number | null;
  /** 3DBAG `b3_dak_type`; unknown when the 3DBAG could not tell. */
  dak: DakType | null;
  /** Registered EP-Online labels of its woningen (count per class); empty when none is registered. */
  labels: LabelCounts;
  /** The most common registered label, else an estimate from the bouwjaar (`labelGeschat`); null without either. */
  label: EnergieLabel | null;
  labelGeschat: boolean;
  geometry: Polygon | MultiPolygon;
};

/** Answer of the `/api/panden` resource route. */
export type PandenResult = { status: "ok"; panden: Pand[] } | { status: "invalid" } | { status: "error" };

/** Woningen load once per address: the panden within this many metres of it. */
export const radiusM = 200;

/** The Netherlands, [lon, lat]. Anything outside is rejected by the route. */
const bounds = { lon: [3.2, 7.3], lat: [50.7, 53.6] } as const;

const metresPerDegreeLat = 111_320;
const metresPerDegreeLon = (lat: number) => metresPerDegreeLat * Math.cos((lat * Math.PI) / 180);

/** "lon,lat" with at most 6 decimals (≈ 10 cm), so floating point never leaks into the cache key or URL. */
export const pointKey = ([lon, lat]: [number, number]) => `${lon.toFixed(6)},${lat.toFixed(6)}`;

export const pointSchema = z
  .string()
  .regex(/^\d{1,2}\.\d{1,6},\d{2}\.\d{1,6}$/)
  .transform((value) => value.split(",").map(Number) as [number, number])
  .refine(([lon, lat]) => lon >= bounds.lon[0] && lon <= bounds.lon[1] && lat >= bounds.lat[0] && lat <= bounds.lat[1]);

/** [west, south, east, north] of the square of `radius` metres around `point`. */
export function bboxAround([lon, lat]: [number, number], radius = radiusM) {
  const dLon = radius / metresPerDegreeLon(lat);
  const dLat = radius / metresPerDegreeLat;
  return [lon - dLon, lat - dLat, lon + dLon, lat + dLat].map((value) => Number(value.toFixed(6)));
}

/** Whether any corner of the footprint lies within `radius` metres of `point` (flat-earth, fine at this scale). */
export function isWithin(geometry: Polygon | MultiPolygon, [lon, lat]: [number, number], radius = radiusM) {
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  const kx = metresPerDegreeLon(lat);
  return polygons.some((rings) =>
    rings[0].some(([x, y]) => Math.hypot((x - lon) * kx, (y - lat) * metresPerDegreeLat) <= radius),
  );
}

/** Outer rings of a footprint in metres around `origin` (flat-earth, fine at this scale). */
export function toMetres(geometry: Polygon | MultiPolygon, [lon, lat]: [number, number]): [number, number][][] {
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  const kx = metresPerDegreeLon(lat);
  return polygons.map((rings) => rings[0].map(([x, y]) => [(x - lon) * kx, (y - lat) * metresPerDegreeLat]));
}

/** Footprints closer than this (metres) share a wall. Same as Homeplan's `home-type.ts`. */
const touchDistance = 0.3;

const pointSegmentDistance = ([px, py]: [number, number], [ax, ay]: [number, number], [bx, by]: [number, number]) => {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSq)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
};
const nearRings = (point: [number, number], rings: [number, number][][]) =>
  rings.some((ring) => ring.some((a, i) => i > 0 && pointSegmentDistance(point, ring[i - 1], a) < touchDistance));
const touches = (a: [number, number][][], b: [number, number][][]) =>
  a.some((ring) => ring.some((point) => nearRings(point, b))) || b.some((ring) => ring.some((point) => nearRings(point, a)));

type Footprint = { id: string; woningen: number; rings: [number, number][][] };

/**
 * Woningtype per pand, from the residential panden around it. Copy of Homeplan's `classifyHomeType` (apps don't
 * import from each other); keep the two in step. More than one woning = appartement, no neighbour = vrijstaand,
 * two or more = tussenwoning, one = hoekwoning when that neighbour has a neighbour of its own, else 2-onder-1-kap.
 */
export function classify(footprints: Footprint[]): Map<string, WoningType> {
  // Bounding boxes + touchDistance first, so only nearby pairs are compared point by point.
  const boxes = footprints.map(({ rings }) => {
    const points = rings.flat();
    const xs = points.map(([x]) => x);
    const ys = points.map(([, y]) => y);
    return [Math.min(...xs) - touchDistance, Math.min(...ys) - touchDistance, Math.max(...xs) + touchDistance, Math.max(...ys) + touchDistance];
  });
  const neighbours = footprints.map(() => [] as number[]);
  for (let i = 0; i < footprints.length; i++) {
    for (let j = i + 1; j < footprints.length; j++) {
      const [a, b] = [boxes[i], boxes[j]];
      if (a[0] > b[2] || b[0] > a[2] || a[1] > b[3] || b[1] > a[3]) continue;
      if (!touches(footprints[i].rings, footprints[j].rings)) continue;
      neighbours[i].push(j);
      neighbours[j].push(i);
    }
  }
  return new Map(
    footprints.map(({ id, woningen }, i): [string, WoningType] => {
      const around = neighbours[i];
      if (woningen > 1) return [id, "appartement"];
      if (around.length === 0) return [id, "vrijstaand"];
      if (around.length >= 2) return [id, "tussenwoning"];
      return [id, neighbours[around[0]].length > 1 ? "hoekwoning" : "twee-onder-een-kap"];
    }),
  );
}

/**
 * The panden route for a point. The energielabels differ per tenant: in dev the tenant comes from `?tenant=` (see
 * `resolveTenant`), so pass it on; in production the host or `TENANT` decides.
 */
export const pandenPath = (point: [number, number], tenant?: string) =>
  `/api/panden?${new URLSearchParams({ point: pointKey(point), ...(import.meta.env.DEV && tenant ? { tenant } : {}) })}`;
