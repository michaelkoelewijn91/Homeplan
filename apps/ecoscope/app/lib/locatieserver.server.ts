import { getJson, locatieserver } from "@sustainability/pdok";

import type { AddressSuggestion } from "./address-lookup";

// Kadaster open data via PDOK (free, no key): the Locatieserver suggest, lookup and free endpoints.

/** A Locatieserver adres or postcode document, the fields Ecoscope reads. */
export type LocatieDoc = {
  type: "adres" | "postcode";
  weergavenaam: string;
  gemeentecode: string;
  postcode?: string;
  /** Adres only: the BAG verblijfsobject id. */
  adresseerbaarobject_id?: string;
  /** Adres only. */
  wijkcode?: string;
  centroide_ll: string;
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

/** Solr filter for adressen and postcodes, within one gemeente when `gemeentecode` is set. */
const scopeFilter = (gemeentecode: string | null) =>
  ["type:(adres OR postcode)", gemeentecode && `gemeentecode:${gemeentecode}`].filter(Boolean).join(" AND ");

/**
 * Addresses and postcodes matching typed text, best first, only within the gemeente `gemeentecode` (null: all of
 * the Netherlands). "2742GC", "Spireaweide 2 Waddinxveen" and "2742gc 2" all work.
 */
export async function suggest(text: string, gemeentecode: string | null, rows: number): Promise<AddressSuggestion[]> {
  const q = cleanQuery(text);
  if (!q) return [];
  const answer = await getJson<{ response: { docs: { id: string; type: AddressSuggestion["kind"]; weergavenaam: string }[] } }>(
    `${locatieserver}/suggest`,
    { q, fq: scopeFilter(gemeentecode), fl: "id,type,weergavenaam", rows: String(rows) },
  );
  return answer.response.docs.map((doc) => ({ id: doc.id, label: doc.weergavenaam, kind: doc.type }));
}

/** The adres or postcode document with this id, or null when unknown or outside the gemeente `gemeentecode`. */
export async function locate(id: string, gemeentecode: string | null): Promise<LocatieDoc | null> {
  const answer = await getJson<{ response: { docs: LocatieDoc[] } }>(`${locatieserver}/lookup`, {
    id,
    fl: "type,weergavenaam,gemeentecode,postcode,adresseerbaarobject_id,wijkcode,centroide_ll",
  });
  const doc = answer.response.docs[0];
  if (!doc || (doc.type !== "adres" && doc.type !== "postcode")) return null;
  return gemeentecode && doc.gemeentecode !== gemeentecode ? null : doc;
}

/** A postcode document has no wijkcode: take the one of an address at that postcode. */
export async function wijkcodeOfPostcode(postcode: string) {
  const search = await getJson<{ response: { docs: { wijkcode?: string }[] } }>(`${locatieserver}/free`, {
    q: `postcode:${postcode}`,
    fq: "type:adres",
    fl: "wijkcode",
    rows: "1",
  });
  return search.response.docs[0]?.wijkcode;
}

/** The free endpoint returns at most 100 rows; a postcode has up to a few hundred addresses. */
const freePageSize = 100;
const maxFreePages = 10;

/** A BAG verblijfsobject id, its point ([lon, lat]) and its street and number ("Spireaweide 2"). */
type ScopeAddress = { vbo: string; point: [number, number]; adres: string };

/** Every address of a scope: the adres itself, or every address at a postcode within the gemeente `gemeentecode`. */
export async function addressesOf(doc: LocatieDoc, gemeentecode: string | null): Promise<ScopeAddress[]> {
  const toAddress = (adres: Pick<LocatieDoc, "adresseerbaarobject_id" | "centroide_ll" | "weergavenaam">) => {
    const point = parsePoint(adres.centroide_ll);
    // "Spireaweide 2, 2742GC Waddinxveen" → "Spireaweide 2".
    const street = adres.weergavenaam.split(",")[0].trim();
    return adres.adresseerbaarobject_id && point ? [{ vbo: adres.adresseerbaarobject_id, point, adres: street }] : [];
  };
  if (doc.type === "adres") return toAddress(doc);
  if (!doc.postcode || !/^\d{4}[A-Z]{2}$/.test(doc.postcode)) return [];

  const all: ScopeAddress[] = [];
  for (let page = 0; page < maxFreePages; page++) {
    const answer = await getJson<{ response: { numFound: number; docs: Pick<LocatieDoc, "adresseerbaarobject_id" | "centroide_ll" | "weergavenaam">[] } }>(
      `${locatieserver}/free`,
      {
        q: `postcode:${doc.postcode}`,
        // Gemeentecode too: a postcode can cross a gemeente border.
        fq: ["type:adres", gemeentecode && `gemeentecode:${gemeentecode}`].filter(Boolean).join(" AND "),
        fl: "adresseerbaarobject_id,centroide_ll,weergavenaam",
        rows: String(freePageSize),
        start: String(page * freePageSize),
      },
    );
    all.push(...answer.response.docs.flatMap(toAddress));
    if ((page + 1) * freePageSize >= answer.response.numFound) break;
  }
  return all;
}
