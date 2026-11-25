import type { MultiPolygon, Polygon } from "geojson";

import type { AddressQuery, AddressResult, Wijk } from "./address-lookup";

// Kadaster open data via PDOK (free, no key). The Locatieserver part is a trimmed copy of Homeplan's
// `app/lib/address-lookup.server.ts` (apps never import from each other); keep the two in step.
const locatieserver = "https://api.pdok.nl/bzk/locatieserver/search/v3_1/free";
// CBS Wijken en Buurten on PDOK. A new edition every year: bump the year when PDOK publishes it.
const wijkenApi = "https://api.pdok.nl/cbs/wijken-en-buurten-2025/ogc/v1/collections/wijken/items";
const timeoutMs = 8000;
const wijkTimeoutMs = 5000;
const maxListedAdditions = 12;

type LocatieAdres = {
  huisletter?: string;
  huisnummertoevoeging?: string;
  weergavenaam: string;
  wijkcode?: string;
  centroide_ll: string;
};

type WijkFeature = {
  properties: { wijkcode: string; wijknaam: string; gemeentenaam: string };
  geometry: Polygon | MultiPolygon | null;
};

async function getJson<T>(url: string, params: Record<string, string>, timeout = timeoutMs): Promise<T> {
  const target = new URL(url);
  for (const [key, value] of Object.entries(params)) target.searchParams.set(key, value);
  const response = await fetch(target, { signal: AbortSignal.timeout(timeout), headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${target.pathname}`);
  return (await response.json()) as T;
}

export const normaliseAddition = (value: string) => value.toUpperCase().replace(/[\s-]/g, "");
const additionOf = (adres: LocatieAdres) => `${adres.huisletter ?? ""}${adres.huisnummertoevoeging ?? ""}`;

/**
 * Solr filter for the addition, so a match is found even where one number has hundreds of
 * additions (holiday parks). "S27" can be huisletter S + toevoeging 27, or toevoeging "S27".
 */
export function additionFilter(addition: string) {
  // A purely negative clause only works in Solr next to a positive one, hence *:*.
  if (!addition) return "*:* -huisletter:[* TO *] -huisnummertoevoeging:[* TO *]";
  const options = [`huisnummertoevoeging:"${addition}"`];
  const [, letter, rest] = /^([A-Z])(.*)$/.exec(addition) ?? [];
  if (letter) options.push(rest ? `(huisletter:"${letter}" AND huisnummertoevoeging:"${rest}")` : `huisletter:"${letter}"`);
  return options.join(" OR ");
}

/** "POINT(4.46 52.04)" → [4.46, 52.04]. */
export function parsePoint(wkt: string): [number, number] | null {
  const match = /^POINT\(([-\d.]+) ([-\d.]+)\)$/.exec(wkt.trim());
  return match ? [Number(match[1]), Number(match[2])] : null;
}

async function searchAddresses(postcode: string, houseNumber: string, filter?: string) {
  // Do not send f=json: the Locatieserver answers it with a 400.
  const search = await getJson<{ response: { docs: LocatieAdres[] } }>(locatieserver, {
    q: `postcode:${postcode.replace(/\s/g, "").toUpperCase()} AND huisnummer:${houseNumber}`,
    fq: ["type:adres", filter].filter(Boolean).join(" AND "),
    fl: "huisletter,huisnummertoevoeging,weergavenaam,wijkcode,centroide_ll",
    rows: "100",
  });
  return search.response.docs;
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

async function lookup({ postcode, houseNumber, houseNumberAddition }: AddressQuery): Promise<AddressResult> {
  // The addition is validated as [A-Za-z0-9-], so it is safe inside the Solr filter.
  const wanted = normaliseAddition(houseNumberAddition);
  const candidates = await searchAddresses(postcode, houseNumber, `(${additionFilter(wanted)})`);
  const match = candidates.find((adres) => normaliseAddition(additionOf(adres)) === wanted);
  const point = match && parsePoint(match.centroide_ll);
  if (!match || !point) {
    const all = await searchAddresses(postcode, houseNumber);
    const additions = all.map(additionOf).filter(Boolean).sort();
    return { status: "not-found", additions: additions.slice(0, maxListedAdditions) };
  }
  const wijk = match.wijkcode ? await wijkFor(match.wijkcode) : null;
  return { status: "found", address: match.weergavenaam, point, wijk };
}

const cacheTtlMs = 24 * 60 * 60 * 1000;
const cacheLimit = 500;
const cache = new Map<string, { at: number; result: AddressResult }>();

/** Finds an address and its CBS wijk by postcode + huisnummer (+ toevoeging). Cached per address for a day. */
export async function lookupAddress(query: AddressQuery): Promise<AddressResult> {
  const key = [query.postcode, query.houseNumber, query.houseNumberAddition].map(normaliseAddition).join("|");
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < cacheTtlMs) return hit.result;

  const result = await lookup(query);
  // Don't keep a result without wijk for a day: the CBS call may only have failed for a moment.
  if (result.status === "found" && !result.wijk) return result;
  if (cache.size >= cacheLimit) cache.delete(cache.keys().next().value!);
  cache.set(key, { at: Date.now(), result });
  return result;
}
