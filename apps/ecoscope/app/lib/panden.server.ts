import type { MultiPolygon, Polygon } from "geojson";

import { bboxAround, isWithin, pointKey, type Pand } from "./panden";
import { getJson } from "./pdok.server";

// Kadaster BAG via the PDOK WFS (free, no key). The OGC API `pand` collection Homeplan uses for the neighbours
// has the same data but takes 6–60 s for a 400 × 400 m bbox (and sometimes answers 500); the WFS takes < 0.5 s.
const wfs = "https://service.pdok.nl/lv/bag/wfs/v2_0";
/** The WFS returns at most 1000 features per request (sometimes a few fewer), so page with `startIndex`. */
const pageSize = 1000;
/** 400 × 400 m is a few hundred panden, ~1300 in the densest city centres. */
const maxPages = 5;
/** Panden that are not (or no longer) standing. */
const gone = new Set(["Pand gesloopt", "Niet gerealiseerd pand", "Pand ten onrechte opgevoerd"]);

type PandFeature = {
  properties: {
    identificatie: string;
    bouwjaar: number | null;
    aantal_verblijfsobjecten: number | null;
    gebruiksdoel: string | null;
    status: string;
  };
  geometry: Polygon | MultiPolygon | null;
};
type PandCollection = { features: PandFeature[] };

/** Copy of Homeplan's `isResidential` (apps don't import from each other); keep the two in step. */
export const isResidential = (gebruiksdoel: string | null) => gebruiksdoel?.split(",").includes("woonfunctie") ?? false;

async function fetchAround(point: [number, number]): Promise<Pand[]> {
  const [west, south, east, north] = bboxAround(point);
  const params = {
    service: "WFS",
    version: "2.0.0",
    request: "GetFeature",
    typeNames: "bag:pand",
    outputFormat: "application/json",
    // GeoJSON in WGS84 as [lon, lat], which Leaflet draws as is. The bbox CRS URN takes lat/lon order.
    srsName: "EPSG:4326",
    bbox: [south, west, north, east, "urn:ogc:def:crs:EPSG::4326"].join(","),
    count: String(pageSize),
  };

  // By id: a pand can come back on two pages.
  const panden = new Map<string, Pand>();
  for (let page = 0; ; page++) {
    if (page === maxPages) {
      console.warn(`Panden around ${pointKey(point)}: stopped after ${maxPages} pages`);
      break;
    }
    const { features } = await getJson<PandCollection>(wfs, { ...params, startIndex: String(page * pageSize) });
    // The JSON has no reliable total (`numberMatched` is the page size), so read until a page is empty.
    if (!features.length) break;
    for (const { properties, geometry } of features) {
      if (!geometry || gone.has(properties.status) || !isResidential(properties.gebruiksdoel)) continue;
      if (!isWithin(geometry, point)) continue; // The bbox corners lie outside the radius.
      panden.set(properties.identificatie, {
        id: properties.identificatie,
        bouwjaar: properties.bouwjaar,
        woningen: properties.aantal_verblijfsobjecten ?? 1,
        geometry,
      });
    }
  }
  return [...panden.values()];
}

const cacheTtlMs = 24 * 60 * 60 * 1000;
const cacheLimit = 300;
const cache = new Map<string, { at: number; panden: Pand[] }>();

/** The residential BAG panden within `radiusM` of an address point. Cached per point for a day. */
export async function pandenAround(point: [number, number]): Promise<Pand[]> {
  const key = pointKey(point);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < cacheTtlMs) return hit.panden;

  const panden = await fetchAround(point);
  if (cache.size >= cacheLimit) cache.delete(cache.keys().next().value!);
  cache.set(key, { at: Date.now(), panden });
  return panden;
}
