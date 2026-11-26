import type { MultiPolygon, Point, Polygon } from "geojson";

import { pandLabel, type LabelsByPand } from "./energielabel";
import { addressesOf, locate, type LocatieDoc } from "./locatieserver.server";
import { bboxAround, classify, toMetres, type DakType, type Pand } from "./panden";
import { getJson } from "./pdok.server";

// Kadaster BAG via the PDOK WFS (free, no key), like Homeplan's neighbours lookup. The OGC API `pand` collection
// has the same data but takes 6–60 s for a 400 × 400 m bbox (and sometimes answers 500); the WFS takes < 0.5 s.
const bagWfs = "https://service.pdok.nl/lv/bag/wfs/v2_0";
// 3DBAG WFS (free, no key): bouwlagen and daktype per pand, ~0.2 s for 400 × 400 m. Homeplan reads the same
// fields per pand from the 3DBAG API, which takes ~1 s each.
const bag3dWfs = "https://data.3dbag.nl/api/BAG3D/wfs";
/** Both WFSs return at most 1000 features per request (the BAG sometimes a few fewer), so page with `startIndex`. */
const pageSize = 1000;
/** A postcode is a few hundred panden at most; a long rural one spans a bbox with a few thousand. */
const maxPages = 5;
/** Load this much around the scope's addresses: the woningtype needs the neighbours of the panden at the edge. */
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
  properties: {
    identificatie: string;
    pandidentificatie: string | null;
    oppervlakte: number | null;
    gebruiksdoel: string | null;
    status: string;
  };
  geometry: Point | null;
};
type Bbox = [number, number, number, number];

type Bag3dFeature = {
  properties: {
    identificatie: string;
    b3_bouwlagen: number | null;
    b3_dak_type: string | null;
    b3_h_max: number | null;
    b3_h_maaiveld: number | null;
  };
};

/** Ground to highest roof point in metres, 1 decimal; null when unknown or implausible. */
export function heightOf({ b3_h_max: top, b3_h_maaiveld: ground }: Pick<Bag3dFeature["properties"], "b3_h_max" | "b3_h_maaiveld">) {
  if (top == null || ground == null || top <= ground) return null;
  return Math.round((top - ground) * 10) / 10;
}

/** Copy of Homeplan's `isResidential` (apps don't import from each other); keep the two in step. */
export const isResidential = (gebruiksdoel: string | null) => gebruiksdoel?.split(",").includes("woonfunctie") ?? false;

/** Every feature of a WFS GetFeature in `bbox`, page by page. */
async function features<T>(url: string, typeNames: string, [west, south, east, north]: Bbox, extra: Record<string, string> = {}) {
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
      console.warn(`${typeNames} in ${[west, south, east, north].join(",")}: stopped after ${maxPages} pages`);
      break;
    }
    const answer = await getJson<{ features: T[] }>(url, { ...params, startIndex: String(page * pageSize) });
    // The JSON has no reliable total (`numberMatched` is the page size), so read until a page is empty.
    if (!answer.features.length) break;
    all.push(...answer.features);
  }
  return all;
}

/**
 * The residential verblijfsobjecten in the bbox: which pand each lies in, and the mean woonoppervlakte (m²) per pand.
 * Unlike the 3DBAG part this one must work: it tells which panden the scope's addresses are in.
 */
async function verblijfsobjecten(bbox: Bbox) {
  const vbos = await features<VboFeature>(bagWfs, "bag:verblijfsobject", bbox, {
    propertyName: "identificatie,pandidentificatie,oppervlakte,gebruiksdoel,status",
  });
  const pandOf = new Map<string, string[]>();
  const sums = new Map<string, { total: number; count: number }>();
  // A verblijfsobject in several panden comes back once per pand, with that pand's id.
  for (const { properties } of vbos) {
    const { identificatie, pandidentificatie: pand, oppervlakte } = properties;
    if (!pand || goneVbo.has(properties.status) || !isResidential(properties.gebruiksdoel)) continue;
    pandOf.set(identificatie, [...(pandOf.get(identificatie) ?? []), pand]);
    if (!oppervlakte) continue;
    const sum = sums.get(pand) ?? { total: 0, count: 0 };
    sums.set(pand, { total: sum.total + oppervlakte, count: sum.count + 1 });
  }
  const oppervlaktes = new Map([...sums].map(([pand, { total, count }]) => [pand, Math.round(total / count)]));
  return { pandOf, oppervlaktes };
}

/** Bouwlagen, daktype and hoogte per pand id. Never rejects: without it the map still works. */
async function bag3d(bbox: Bbox): Promise<Map<string, { bouwlagen: number | null; dak: DakType | null; hoogte: number | null }>> {
  try {
    const panden = await features<Bag3dFeature>(bag3dWfs, "BAG3D:lod12", bbox, {
      propertyName: "identificatie,b3_bouwlagen,b3_dak_type,b3_h_max,b3_h_maaiveld",
    });
    return new Map(
      panden.map(({ properties }) => [
        // `NL.IMBAG.Pand.0637100000141064` → the BAG identificatie.
        properties.identificatie.replace(/^NL\.IMBAG\.Pand\./, ""),
        {
          bouwlagen: properties.b3_bouwlagen || null,
          dak: dakTypes[properties.b3_dak_type ?? ""] ?? null,
          hoogte: heightOf(properties),
        },
      ]),
    );
  } catch (error) {
    console.warn(`3DBAG in ${bbox.join(",")} failed`, error);
    return new Map();
  }
}

/** A pand before its energielabel is added (the labels differ per tenant; the BAG part is cached per scope). */
type BagPand = Omit<Pand, "labels" | "label" | "labelGeschat" | "labelJaar">;

/** The residential panden of a scope: those holding its addresses (only within the gemeente, for a postcode). */
async function fetchScope(doc: LocatieDoc, gemeentecode: string | null): Promise<BagPand[]> {
  const addresses = await addressesOf(doc, gemeentecode);
  if (!addresses.length) return [];
  const bbox = bboxAround(
    addresses.map(({ point }) => point),
    marginM,
  );
  const origin: [number, number] = [(bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2];

  const [bagPanden, { pandOf, oppervlaktes: areas }, heights] = await Promise.all([
    // GeoJSON in WGS84 as [lon, lat], which Leaflet draws as is.
    features<PandFeature>(bagWfs, "bag:pand", bbox, { srsName: "EPSG:4326" }),
    verblijfsobjecten(bbox),
    bag3d(bbox),
  ]);
  // The panden of the scope's residential addresses.
  const inScope = new Set(addresses.flatMap(({ vbo }) => pandOf.get(vbo) ?? []));

  // By id: a pand can come back on two pages.
  const residential = new Map<string, PandFeature & { geometry: Polygon | MultiPolygon }>();
  for (const feature of bagPanden) {
    const { properties, geometry } = feature;
    if (!geometry || gone.has(properties.status) || !isResidential(properties.gebruiksdoel)) continue;
    residential.set(properties.identificatie, { ...feature, geometry });
  }
  // Classified with every residential pand in the bbox, so the panden at the edge of the scope see their neighbours.
  const types = classify(
    [...residential.values()].map(({ properties, geometry }) => ({
      id: properties.identificatie,
      woningen: properties.aantal_verblijfsobjecten ?? 1,
      rings: toMetres(geometry, origin),
    })),
  );

  const panden: BagPand[] = [];
  for (const { properties, geometry } of residential.values()) {
    const id = properties.identificatie;
    if (!inScope.has(id)) continue;
    panden.push({
      id,
      bouwjaar: properties.bouwjaar,
      woningen: properties.aantal_verblijfsobjecten ?? 1,
      type: types.get(id)!,
      oppervlakte: areas.get(id) ?? null,
      bouwlagen: heights.get(id)?.bouwlagen ?? null,
      dak: heights.get(id)?.dak ?? null,
      hoogte: heights.get(id)?.hoogte ?? null,
      geometry,
    });
  }
  return panden;
}

const cacheTtlMs = 24 * 60 * 60 * 1000;
const cacheLimit = 300;
const cache = new Map<string, { at: number; panden: BagPand[] }>();

/**
 * The residential BAG panden of a search scope (a Locatieserver adres or postcode id) within the gemeente
 * `gemeentecode` (null: anywhere), with 3DBAG and verblijfsobject details (cached per gemeente + scope for a day) and
 * the energielabel: registered from `labels`, else estimated from the bouwjaar. Null when the scope is unknown or
 * lies outside the gemeente.
 */
export async function pandenFor(
  scope: string,
  gemeentecode: string | null,
  labels: LabelsByPand | Promise<LabelsByPand>,
): Promise<Pand[] | null> {
  const key = `${gemeentecode ?? "*"}|${scope}`;
  let panden = cache.get(key);
  if (!panden || Date.now() - panden.at >= cacheTtlMs) {
    const doc = await locate(scope, gemeentecode);
    if (!doc) return null;
    panden = { at: Date.now(), panden: await fetchScope(doc, gemeentecode) };
    if (cache.size >= cacheLimit) cache.delete(cache.keys().next().value!);
    cache.set(key, panden);
  }
  const byPand = await labels;
  return panden.panden.map((pand) => ({ ...pand, ...pandLabel(byPand[pand.id], pand.bouwjaar) }));
}
