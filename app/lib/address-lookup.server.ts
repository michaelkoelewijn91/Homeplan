import { maxBuildYear, type HomeType } from "~/forms/home-plan";
import type { AddressQuery, AddressResult } from "./address-lookup";
import { classifyHomeType, type Footprint } from "./home-type";

// Kadaster open data via PDOK (free, no key). The Locatieserver finds the address fast; the BAG OGC API
// gives the details (filtering the BAG on postcode + huisnummer takes ~8 s, by id it takes ~60 ms).
const locatieserver = "https://api.pdok.nl/bzk/locatieserver/search/v3_1/free";
const bagApi = "https://api.pdok.nl/kadaster/bag/ogc/v2/collections";
const rd = "http://www.opengis.net/def/crs/EPSG/0/28992";
const timeoutMs = 8000;
/** Search radius (metres) around the home for neighbours, wide enough to see the neighbour's neighbours. */
const neighbourhoodMargin = 30;

type Geometry = { type: "Polygon"; coordinates: [number, number][][] } | { type: "MultiPolygon"; coordinates: [number, number][][][] };
type Feature<P> = { id: string; properties: P; geometry: Geometry | null };
type FeatureCollection<P> = { features: Feature<P>[] };

type LocatieAdres = {
  adresseerbaarobject_id: string;
  huisletter?: string;
  huisnummertoevoeging?: string;
  weergavenaam: string;
};

type Verblijfsobject = {
  gebruiksdoel: string | null;
  oppervlakte: number | null;
  "pand.href"?: string[];
};
type Pand = { identificatie: string; bouwjaar: number | null; aantal_verblijfsobjecten: number | null; gebruiksdoel: string | null };

async function getJson<T>(url: string, params: Record<string, string>): Promise<T> {
  const target = new URL(url);
  for (const [key, value] of Object.entries(params)) target.searchParams.set(key, value);
  const response = await fetch(target, { signal: AbortSignal.timeout(timeoutMs), headers: { Accept: "application/geo+json" } });
  if (!response.ok) throw new Error(`PDOK ${response.status} for ${target.pathname}`);
  return (await response.json()) as T;
}

const isResidential = (gebruiksdoel: string | null) => gebruiksdoel?.split(",").includes("woonfunctie") ?? false;
const normaliseAddition = (value: string) => value.toUpperCase().replace(/[\s-]/g, "");
const additionOf = (adres: LocatieAdres) => `${adres.huisletter ?? ""}${adres.huisnummertoevoeging ?? ""}`;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const outerRings = (geometry: Geometry | null): [number, number][][] =>
  !geometry ? [] : geometry.type === "Polygon" ? geometry.coordinates.slice(0, 1) : geometry.coordinates.map((polygon) => polygon[0]);

const toFootprint = (feature: Feature<Pand>): Footprint => ({ id: feature.properties.identificatie, rings: outerRings(feature.geometry) });

async function homeTypeFor(pand: Feature<Pand>): Promise<HomeType | undefined> {
  if ((pand.properties.aantal_verblijfsobjecten ?? 1) > 1) return "apartment";
  const home = toFootprint(pand);
  const points = home.rings.flat();
  if (!points.length) return undefined;
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const bbox = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
    .map((value, i) => value + (i < 2 ? -neighbourhoodMargin : neighbourhoodMargin))
    .join(",");
  const around = await getJson<FeatureCollection<Pand>>(`${bagApi}/pand/items`, {
    f: "json",
    crs: rd,
    "bbox-crs": rd,
    bbox,
    limit: "1000",
  });
  const residential = around.features.filter((feature) => isResidential(feature.properties.gebruiksdoel)).map(toFootprint);
  return classifyHomeType(home, residential);
}

/**
 * Solr filter for the addition, so a match is found even where one number has hundreds of
 * additions (holiday parks). "S27" can be huisletter S + toevoeging 27, or toevoeging "S27".
 */
function additionFilter(addition: string) {
  // A purely negative clause only works in Solr next to a positive one, hence *:*.
  if (!addition) return "*:* -huisletter:[* TO *] -huisnummertoevoeging:[* TO *]";
  const options = [`huisnummertoevoeging:"${addition}"`];
  const [, letter, rest] = /^([A-Z])(.*)$/.exec(addition) ?? [];
  if (letter) options.push(rest ? `(huisletter:"${letter}" AND huisnummertoevoeging:"${rest}")` : `huisletter:"${letter}"`);
  return options.join(" OR ");
}

const maxListedAdditions = 12;

async function searchAddresses(postcode: string, houseNumber: string, filter?: string) {
  const search = await getJson<{ response: { docs: LocatieAdres[] } }>(locatieserver, {
    q: `postcode:${postcode.replace(/\s/g, "").toUpperCase()} AND huisnummer:${houseNumber}`,
    fq: ["type:adres", filter].filter(Boolean).join(" AND "),
    fl: "adresseerbaarobject_id,huisletter,huisnummertoevoeging,weergavenaam",
    rows: "100",
  });
  return search.response.docs;
}

async function lookup({ postcode, houseNumber, houseNumberAddition }: AddressQuery): Promise<AddressResult> {
  // The addition is validated as [A-Za-z0-9-], so it is safe inside the Solr filter.
  const wanted = normaliseAddition(houseNumberAddition);
  const candidates = await searchAddresses(postcode, houseNumber, `(${additionFilter(wanted)})`);
  const match = candidates.find((adres) => normaliseAddition(additionOf(adres)) === wanted);
  if (!match) {
    const all = await searchAddresses(postcode, houseNumber);
    const additions = all.map(additionOf).filter(Boolean).sort();
    return { status: "not-found", additions: additions.slice(0, maxListedAdditions) };
  }

  // Ligplaatsen and standplaatsen have an address but no verblijfsobject.
  const address = match.weergavenaam;
  const objects = await getJson<FeatureCollection<Verblijfsobject>>(`${bagApi}/verblijfsobject/items`, {
    f: "json",
    identificatie: match.adresseerbaarobject_id,
  });
  const vbo = objects.features[0]?.properties;
  if (!vbo || !isResidential(vbo.gebruiksdoel)) return { status: "not-residential", address };

  const result: Extract<AddressResult, { status: "found" }> = { status: "found", address };
  if (vbo.oppervlakte) result.area = clamp(vbo.oppervlakte, 30, 350);

  const pandUrl = vbo["pand.href"]?.[0];
  if (!pandUrl) return result;
  try {
    const pand = await getJson<Feature<Pand>>(pandUrl, { f: "json", crs: rd });
    if (pand.properties.bouwjaar) result.year = clamp(pand.properties.bouwjaar, 1900, maxBuildYear);
    result.type = await homeTypeFor(pand);
  } catch (error) {
    // Address + area are still useful without the building details.
    console.warn("BAG pand lookup failed", error);
  }
  return result;
}

const cacheTtlMs = 24 * 60 * 60 * 1000;
const cacheLimit = 500;
const cache = new Map<string, { at: number; result: AddressResult }>();

/** Looks up a home in the BAG by postcode + huisnummer (+ toevoeging). Cached per address for a day. */
export async function lookupAddress(query: AddressQuery): Promise<AddressResult> {
  const key = [query.postcode, query.houseNumber, query.houseNumberAddition].map(normaliseAddition).join("|");
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < cacheTtlMs) return hit.result;

  const result = await lookup(query);
  if (cache.size >= cacheLimit) cache.delete(cache.keys().next().value!);
  cache.set(key, { at: Date.now(), result });
  return result;
}
