import type { MultiPolygon, Point, Polygon } from "geojson";

import { pandLabel, type LabelsByPand } from "./energielabel";
import { bboxAround, classify, isWithin, pointKey, radiusM, toMetres, type DakType, type Pand } from "./panden";
import { getJson } from "./pdok.server";

// Kadaster BAG via the PDOK WFS (free, no key), like Homeplan's neighbours lookup. The OGC API `pand` collection
// has the same data but takes 6–60 s for a 400 × 400 m bbox (and sometimes answers 500); the WFS takes < 0.5 s.
const bagWfs = "https://service.pdok.nl/lv/bag/wfs/v2_0";
// 3DBAG WFS (free, no key): bouwlagen and daktype per pand, ~0.2 s for 400 × 400 m. Homeplan reads the same
// fields per pand from the 3DBAG API, which takes ~1 s each.
const bag3dWfs = "https://data.3dbag.nl/api/BAG3D/wfs";
/** Both WFSs return at most 1000 features per request (the BAG sometimes a few fewer), so page with `startIndex`. */
const pageSize = 1000;
/** 400 × 400 m is a few hundred panden, ~1300 in the densest city centres. */
const maxPages = 5;
/**
 * Load this much further than `radiusM`: the woningtype needs the neighbours of the panden at the edge, and a
 * verblijfsobject point can lie just outside its pand's corner.
 */
const marginM = 30;
/** Panden that are not (or no longer) standing. */
const gone = new Set(["Pand gesloopt", "Niet gerealiseerd pand", "Pand ten onrechte opgevoerd"]);
/** Verblijfsobjecten that are not (or no longer) there. */
const goneVbo = new Set(["Niet gerealiseerd verblijfsobject", "Verblijfsobject ingetrokken", "Verblijfsobject ten onrechte opgevoerd"]);
/** 3DBAG `b3_dak_type`; `no points`, `could not detect` and `unknown` stay unknown. */
const dakTypes: Record<string, DakType> = {
  slanted: "schuin",
  horizontal: "plat",
  "single horizontal": "plat",
  "multiple horizontal": "plat",
};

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
type VboFeature = {
  properties: { pandidentificatie: string | null; oppervlakte: number | null; gebruiksdoel: string | null; status: string };
  geometry: Point | null;
};
type Bag3dFeature = {
  properties: { identificatie: string; b3_bouwlagen: number | null; b3_dak_type: string | null };
};

/** Copy of Homeplan's `isResidential` (apps don't import from each other); keep the two in step. */
export const isResidential = (gebruiksdoel: string | null) => gebruiksdoel?.split(",").includes("woonfunctie") ?? false;

/** Every feature of a WFS GetFeature in the bbox around `point`, page by page. */
async function features<T>(url: string, typeNames: string, point: [number, number], extra: Record<string, string> = {}) {
  const [west, south, east, north] = bboxAround(point, radiusM + marginM);
  const params = {
    service: "WFS",
    version: "2.0.0",
    request: "GetFeature",
    typeNames,
    outputFormat: "application/json",
    // The bbox CRS URN takes lat/lon order.
    bbox: [south, west, north, east, "urn:ogc:def:crs:EPSG::4326"].join(","),
    count: String(pageSize),
    ...extra,
  };
  const all: T[] = [];
  for (let page = 0; ; page++) {
    if (page === maxPages) {
      console.warn(`${typeNames} around ${pointKey(point)}: stopped after ${maxPages} pages`);
      break;
    }
    const answer = await getJson<{ features: T[] }>(url, { ...params, startIndex: String(page * pageSize) });
    // The JSON has no reliable total (`numberMatched` is the page size), so read until a page is empty.
    if (!answer.features.length) break;
    all.push(...answer.features);
  }
  return all;
}

/** Mean woonoppervlakte (m²) per pand id. Never rejects: without it the map still works. */
async function oppervlaktes(point: [number, number]): Promise<Map<string, number>> {
  try {
    const vbos = await features<VboFeature>(bagWfs, "bag:verblijfsobject", point, {
      propertyName: "pandidentificatie,oppervlakte,gebruiksdoel,status",
    });
    const sums = new Map<string, { total: number; count: number }>();
    // By verblijfsobject: one in several panden comes back once per pand, with that pand's id.
    for (const { properties } of vbos) {
      const { pandidentificatie: pand, oppervlakte } = properties;
      if (!pand || !oppervlakte || goneVbo.has(properties.status) || !isResidential(properties.gebruiksdoel)) continue;
      const sum = sums.get(pand) ?? { total: 0, count: 0 };
      sums.set(pand, { total: sum.total + oppervlakte, count: sum.count + 1 });
    }
    return new Map([...sums].map(([pand, { total, count }]) => [pand, Math.round(total / count)]));
  } catch (error) {
    console.warn(`Verblijfsobjecten around ${pointKey(point)} failed`, error);
    return new Map();
  }
}

/** Bouwlagen and daktype per pand id. Never rejects: without it the map still works. */
async function bag3d(point: [number, number]): Promise<Map<string, { bouwlagen: number | null; dak: DakType | null }>> {
  try {
    const panden = await features<Bag3dFeature>(bag3dWfs, "BAG3D:lod12", point, {
      propertyName: "identificatie,b3_bouwlagen,b3_dak_type",
    });
    return new Map(
      panden.map(({ properties }) => [
        // `NL.IMBAG.Pand.0637100000141064` → the BAG identificatie.
        properties.identificatie.replace(/^NL\.IMBAG\.Pand\./, ""),
        { bouwlagen: properties.b3_bouwlagen || null, dak: dakTypes[properties.b3_dak_type ?? ""] ?? null },
      ]),
    );
  } catch (error) {
    console.warn(`3DBAG around ${pointKey(point)} failed`, error);
    return new Map();
  }
}

/** A pand before its energielabel is added (the labels differ per tenant; the BAG part is cached per point). */
type BagPand = Omit<Pand, "labels" | "label" | "labelGeschat">;

async function fetchAround(point: [number, number]): Promise<BagPand[]> {
  const [bagPanden, areas, heights] = await Promise.all([
    // GeoJSON in WGS84 as [lon, lat], which Leaflet draws as is.
    features<PandFeature>(bagWfs, "bag:pand", point, { srsName: "EPSG:4326" }),
    oppervlaktes(point),
    bag3d(point),
  ]);

  // By id: a pand can come back on two pages.
  const residential = new Map<string, PandFeature & { geometry: Polygon | MultiPolygon }>();
  for (const feature of bagPanden) {
    const { properties, geometry } = feature;
    if (!geometry || gone.has(properties.status) || !isResidential(properties.gebruiksdoel)) continue;
    residential.set(properties.identificatie, { ...feature, geometry });
  }
  // Classified with the margin, so the panden at the edge of the radius still see their neighbours.
  const types = classify(
    [...residential.values()].map(({ properties, geometry }) => ({
      id: properties.identificatie,
      woningen: properties.aantal_verblijfsobjecten ?? 1,
      rings: toMetres(geometry, point),
    })),
  );

  const panden: BagPand[] = [];
  for (const { properties, geometry } of residential.values()) {
    if (!isWithin(geometry, point)) continue;
    const id = properties.identificatie;
    panden.push({
      id,
      bouwjaar: properties.bouwjaar,
      woningen: properties.aantal_verblijfsobjecten ?? 1,
      type: types.get(id)!,
      oppervlakte: areas.get(id) ?? null,
      bouwlagen: heights.get(id)?.bouwlagen ?? null,
      dak: heights.get(id)?.dak ?? null,
      geometry,
    });
  }
  return panden;
}

const cacheTtlMs = 24 * 60 * 60 * 1000;
const cacheLimit = 300;
const cache = new Map<string, { at: number; panden: BagPand[] }>();

async function bagAround(point: [number, number]): Promise<BagPand[]> {
  const key = pointKey(point);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < cacheTtlMs) return hit.panden;

  const panden = await fetchAround(point);
  if (cache.size >= cacheLimit) cache.delete(cache.keys().next().value!);
  cache.set(key, { at: Date.now(), panden });
  return panden;
}

/**
 * The residential BAG panden within `radiusM` of an address point, with 3DBAG and verblijfsobject details (cached
 * per point for a day) and the energielabel: registered from `labels`, else estimated from the bouwjaar.
 */
export async function pandenAround(point: [number, number], labels: LabelsByPand | Promise<LabelsByPand>): Promise<Pand[]> {
  const [panden, byPand] = await Promise.all([bagAround(point), labels]);
  return panden.map((pand) => ({ ...pand, ...pandLabel(byPand[pand.id], pand.bouwjaar) }));
}
