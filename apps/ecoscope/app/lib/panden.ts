import type { MultiPolygon, Polygon } from "geojson";
import { z } from "zod";

/** A BAG pand with a woonfunctie, footprint in WGS84. */
export type Pand = {
  id: string;
  bouwjaar: number | null;
  /** `aantal_verblijfsobjecten`: more than 1 is an apartment building. */
  woningen: number;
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

export const pandenPath = (point: [number, number]) => `/api/panden?${new URLSearchParams({ point: pointKey(point) })}`;
