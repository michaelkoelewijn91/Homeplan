import type { MultiPolygon, Polygon } from "geojson";

import type { AddressResult, AddressSuggestion, Wijk } from "./address-lookup";
import { locate, parsePoint, suggest, wijkcodeOfPostcode } from "./locatieserver.server";
import { getJson } from "./pdok.server";

// CBS Wijken en Buurten on PDOK. A new edition every year: bump the year when PDOK publishes it.
const wijkenApi = "https://api.pdok.nl/cbs/wijken-en-buurten-2025/ogc/v1/collections/wijken/items";
const wijkTimeoutMs = 5000;
const maxSuggestions = 8;

type WijkFeature = {
  properties: { wijkcode: string; wijknaam: string; gemeentenaam: string };
  geometry: Polygon | MultiPolygon | null;
};

/** Addresses and postcodes matching typed text within the gemeente (null: all of the Netherlands), best first. */
export const suggestAddresses = (text: string, gemeentecode: string | null): Promise<AddressSuggestion[]> =>
  suggest(text, gemeentecode, maxSuggestions);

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

async function lookup(id: string, gemeentecode: string | null): Promise<AddressResult> {
  const doc = await locate(id, gemeentecode);
  const point = doc && parsePoint(doc.centroide_ll);
  if (!doc || !point) return { status: "not-found" };
  const wijkcode = doc.wijkcode ?? (doc.type === "postcode" && doc.postcode ? await wijkcodeOfPostcode(doc.postcode) : undefined);
  const wijk = wijkcode ? await wijkFor(wijkcode) : null;
  return { status: "found", id, kind: doc.type, address: doc.weergavenaam, point, wijk };
}

const cacheTtlMs = 24 * 60 * 60 * 1000;
const cacheLimit = 500;
const cache = new Map<string, { at: number; result: AddressResult }>();

/**
 * Finds an address or postcode and its CBS wijk, by Locatieserver id or as the best match for typed text, only
 * within the gemeente `gemeentecode` (null: all of the Netherlands). Cached per gemeente + id for a day.
 */
export async function lookupAddress(by: { id: string } | { q: string }, gemeentecode: string | null): Promise<AddressResult> {
  const id = "id" in by ? by.id : (await suggest(by.q, gemeentecode, 1))[0]?.id;
  if (!id) return { status: "not-found" };
  const key = `${gemeentecode ?? "*"}|${id}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < cacheTtlMs) return hit.result;

  const result = await lookup(id, gemeentecode);
  // Don't keep a result without wijk for a day: the CBS call may only have failed for a moment.
  if (result.status === "found" && !result.wijk) return result;
  if (cache.size >= cacheLimit) cache.delete(cache.keys().next().value!);
  cache.set(key, { at: Date.now(), result });
  return result;
}
