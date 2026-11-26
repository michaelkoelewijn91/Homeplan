import type { MultiPolygon, Polygon } from "geojson";

import type { AddressResult, AddressSuggestion, Wijk } from "./address-lookup";
import { getJson } from "./pdok.server";

// Kadaster open data via PDOK (free, no key): the Locatieserver suggest + lookup endpoints.
const locatieserver = "https://api.pdok.nl/bzk/locatieserver/search/v3_1";
// CBS Wijken en Buurten on PDOK. A new edition every year: bump the year when PDOK publishes it.
const wijkenApi = "https://api.pdok.nl/cbs/wijken-en-buurten-2025/ogc/v1/collections/wijken/items";
const wijkTimeoutMs = 5000;
const maxSuggestions = 8;

type LocatieDoc = {
  type: "adres" | "postcode";
  weergavenaam: string;
  postcode?: string;
  wijkcode?: string;
  centroide_ll: string;
};

type WijkFeature = {
  properties: { wijkcode: string; wijknaam: string; gemeentenaam: string };
  geometry: Polygon | MultiPolygon | null;
};

/** Keeps letters, digits and the punctuation of Dutch addresses; drops Solr syntax ("*", ":", quotes, brackets…). */
export const cleanQuery = (text: string) =>
  text
    .replace(/[^\p{L}\p{N}\s'.,/-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

/** "POINT(4.46 52.04)" → [4.46, 52.04]. */
export function parsePoint(wkt: string): [number, number] | null {
  const match = /^POINT\(([-\d.]+) ([-\d.]+)\)$/.exec(wkt.trim());
  return match ? [Number(match[1]), Number(match[2])] : null;
}

/** Addresses and postcodes matching typed text, best first. "2719HV", "Hazelaarzoom 4 Zoetermeer" and "2719hv 4" all work. */
export async function suggestAddresses(text: string, rows = maxSuggestions): Promise<AddressSuggestion[]> {
  const q = cleanQuery(text);
  if (!q) return [];
  const answer = await getJson<{ response: { docs: { id: string; type: AddressSuggestion["kind"]; weergavenaam: string }[] } }>(
    `${locatieserver}/suggest`,
    { q, fq: "type:(adres OR postcode)", fl: "id,type,weergavenaam", rows: String(rows) },
  );
  return answer.response.docs.map((doc) => ({ id: doc.id, label: doc.weergavenaam, kind: doc.type }));
}

/** A postcode document has no wijkcode: take the one of an address at that postcode. */
async function wijkcodeOfPostcode(postcode: string) {
  const search = await getJson<{ response: { docs: { wijkcode?: string }[] } }>(`${locatieserver}/free`, {
    q: `postcode:${postcode}`,
    fq: "type:adres",
    fl: "wijkcode",
    rows: "1",
  });
  return search.response.docs[0]?.wijkcode;
}

const wijkCacheLimit = 200;
const wijkCache = new Map<string, Wijk>();

/** The wijk boundary for a wijkcode, or null when unknown or the CBS call fails. Never rejects. */
async function wijkFor(code: string): Promise<Wijk | null> {
  const hit = wijkCache.get(code);
  if (hit) return hit;
  try {
    const answer = await getJson<{ features: WijkFeature[] }>(wijkenApi, { f: "json", wijkcode: code, limit: "1" }, wijkTimeoutMs);
    const feature = answer.features[0];
    if (!feature?.geometry) return null;
    const wijk: Wijk = {
      code,
      name: feature.properties.wijknaam,
      municipality: feature.properties.gemeentenaam,
      geometry: feature.geometry,
    };
    if (wijkCache.size >= wijkCacheLimit) wijkCache.delete(wijkCache.keys().next().value!);
    wijkCache.set(code, wijk);
    return wijk;
  } catch (error) {
    console.warn("Wijk lookup failed", code, error);
    return null;
  }
}

async function lookup(id: string): Promise<AddressResult> {
  const answer = await getJson<{ response: { docs: LocatieDoc[] } }>(`${locatieserver}/lookup`, {
    id,
    fl: "type,weergavenaam,postcode,wijkcode,centroide_ll",
  });
  const doc = answer.response.docs[0];
  const point = doc && parsePoint(doc.centroide_ll);
  if (!doc || !point) return { status: "not-found" };
  const wijkcode = doc.wijkcode ?? (doc.type === "postcode" && doc.postcode ? await wijkcodeOfPostcode(doc.postcode) : undefined);
  const wijk = wijkcode ? await wijkFor(wijkcode) : null;
  return { status: "found", address: doc.weergavenaam, point, wijk };
}

const cacheTtlMs = 24 * 60 * 60 * 1000;
const cacheLimit = 500;
const cache = new Map<string, { at: number; result: AddressResult }>();

/** Finds an address or postcode and its CBS wijk, by Locatieserver id or as the best match for typed text. Cached per id for a day. */
export async function lookupAddress(by: { id: string } | { q: string }): Promise<AddressResult> {
  const id = "id" in by ? by.id : (await suggestAddresses(by.q, 1))[0]?.id;
  if (!id) return { status: "not-found" };
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < cacheTtlMs) return hit.result;

  const result = await lookup(id);
  // Don't keep a result without wijk for a day: the CBS call may only have failed for a moment.
  if (result.status === "found" && !result.wijk) return result;
  if (cache.size >= cacheLimit) cache.delete(cache.keys().next().value!);
  cache.set(id, { at: Date.now(), result });
  return result;
}
