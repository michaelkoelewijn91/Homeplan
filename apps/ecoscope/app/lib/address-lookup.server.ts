import { cbsItems, createCache, getJson } from "@sustainability/pdok";
import type { MultiPolygon, Polygon } from "geojson";

import type { AddressResult, AddressSuggestion, Wijk } from "./address-lookup";
import { locate, parsePoint, suggest, wijkcodeOfPostcode } from "./locatieserver.server";

// CBS Wijken en Buurten on PDOK (a new edition every year: bump `cbsYear` in @sustainability/pdok).
const wijkenApi = cbsItems("wijken");
const wijkTimeoutMs = 5000;
const maxSuggestions = 8;

type WijkFeature = {
  properties: { wijkcode: string; wijknaam: string; gemeentenaam: string };
  geometry: Polygon | MultiPolygon | null;
};

/** Addresses and postcodes matching typed text within the gemeente (null: all of the Netherlands), best first. */
export const suggestAddresses = (text: string, gemeentecode: string | null): Promise<AddressSuggestion[]> =>
  suggest(text, gemeentecode, maxSuggestions);

// A wijk boundary changes once a year (new CBS edition); null (unknown or failed) is not kept.
const wijkCache = createCache<Wijk | null>("ecoscope:wijk", { ttl: 7 * 24 * 60 * 60, limit: 200, keep: (wijk) => wijk !== null });

/** The wijk boundary for a wijkcode, or null when unknown or the CBS call fails. Never rejects. */
const wijkFor = (code: string): Promise<Wijk | null> => wijkCache(code, () => fetchWijk(code));

async function fetchWijk(code: string): Promise<Wijk | null> {
  try {
    const answer = await getJson<{ features: WijkFeature[] }>(wijkenApi, { f: "json", wijkcode: code, limit: "1" }, { timeout: wijkTimeoutMs });
    const feature = answer.features[0];
    if (!feature?.geometry) return null;
    const wijk: Wijk = {
      code,
      name: feature.properties.wijknaam,
      municipality: feature.properties.gemeentenaam,
      geometry: feature.geometry,
    };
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

// Don't keep a result without wijk for a day: the CBS call may only have failed for a moment.
const cache = createCache<AddressResult>("ecoscope:address", {
  ttl: 24 * 60 * 60,
  keep: (result) => result.status !== "found" || result.wijk !== null,
});

/**
 * Finds an address or postcode and its CBS wijk, by Locatieserver id or as the best match for typed text, only
 * within the gemeente `gemeentecode` (null: all of the Netherlands). Cached per gemeente + id for a day.
 */
export async function lookupAddress(by: { id: string } | { q: string }, gemeentecode: string | null): Promise<AddressResult> {
  const id = "id" in by ? by.id : (await suggest(by.q, gemeentecode, 1))[0]?.id;
  if (!id) return { status: "not-found" };
  return cache(`${gemeentecode ?? "*"}|${id}`, () => lookup(id, gemeentecode));
}
