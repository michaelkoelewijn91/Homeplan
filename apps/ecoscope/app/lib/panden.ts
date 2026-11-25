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

/**
 * Panden load per cell of a fixed grid (≈ 270 × 280 m), so the server and HTTP caches are reused
 * while panning. A whole wijk at once takes the BAG API 8–60 s; one cell ~2 s.
 */
export const cellSize = { lon: 0.004, lat: 0.0025 };
/** Below this zoom there are too many panden to draw: the map asks to zoom in. */
export const minPandenZoom = 16;
/** Never load more cells than this for one view (a large screen at zoom 16 needs ~12). */
export const maxCells = 16;

/** The Netherlands, in cells. Anything outside is rejected by the route. */
const bounds = { x: [800, 1825], y: [20280, 21440] } as const;

export const cellSchema = z
  .string()
  .regex(/^\d{3,5},\d{3,5}$/)
  .transform((value) => value.split(",").map(Number) as [number, number])
  .refine(([x, y]) => x >= bounds.x[0] && x <= bounds.x[1] && y >= bounds.y[0] && y <= bounds.y[1]);

/** The cell keys ("x,y") that cover a view, given as [west, south, east, north]. */
export function cellsFor([west, south, east, north]: [number, number, number, number]): string[] {
  const keys: string[] = [];
  for (let x = Math.floor(west / cellSize.lon); x <= Math.floor(east / cellSize.lon); x++)
    for (let y = Math.floor(south / cellSize.lat); y <= Math.floor(north / cellSize.lat); y++) keys.push(`${x},${y}`);
  return keys;
}

/** [west, south, east, north] of a cell. Rounded so floating point never leaks into the cache key or URL. */
export const cellBbox = ([x, y]: [number, number]) =>
  [x * cellSize.lon, y * cellSize.lat, (x + 1) * cellSize.lon, (y + 1) * cellSize.lat].map((value) => Number(value.toFixed(6)));

export const pandenPath = (cell: string) => `/api/panden?${new URLSearchParams({ cell })}`;
