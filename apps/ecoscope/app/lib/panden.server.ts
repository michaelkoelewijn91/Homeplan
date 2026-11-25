import type { MultiPolygon, Polygon } from "geojson";

import { bboxAround, isWithin, pointKey, type Pand } from "./panden";
import { getJson } from "./pdok.server";

// Kadaster BAG via PDOK (free, no key): the same `pand` collection Homeplan uses for the neighbours
// (`homeTypeFor()` in its `app/lib/address-lookup.server.ts`). Default CRS is WGS84, which Leaflet draws as is.
const pandApi = "https://api.pdok.nl/kadaster/bag/ogc/v2/collections/pand/items";
const pageSize = 1000;
/** 100 m around an address is at most a few hundred panden; follow `next` a few times for the densest city centres. */
const maxPages = 3;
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
type PandPage = { features: PandFeature[]; links?: { rel: string; href: string }[] };

/** Copy of Homeplan's `isResidential` (apps don't import from each other); keep the two in step. */
export const isResidential = (gebruiksdoel: string | null) => gebruiksdoel?.split(",").includes("woonfunctie") ?? false;

async function fetchAround(point: [number, number]): Promise<Pand[]> {
  const panden: Pand[] = [];
  let page = await getJson<PandPage>(pandApi, { f: "json", bbox: bboxAround(point).join(","), limit: String(pageSize) });
  for (let pages = 1; ; pages++) {
    for (const { properties, geometry } of page.features) {
      if (!geometry || gone.has(properties.status) || !isResidential(properties.gebruiksdoel)) continue;
      if (!isWithin(geometry, point)) continue; // The bbox corners lie outside the radius.
      panden.push({
        id: properties.identificatie,
        bouwjaar: properties.bouwjaar,
        woningen: properties.aantal_verblijfsobjecten ?? 1,
        geometry,
      });
    }
    const next = page.links?.find((link) => link.rel === "next")?.href;
    if (!next || pages >= maxPages) return panden;
    page = await getJson<PandPage>(next);
  }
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
