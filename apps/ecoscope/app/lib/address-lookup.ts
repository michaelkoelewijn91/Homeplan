import type { MultiPolygon, Polygon } from "geojson";
import { z } from "zod";

/** Free text from the "Zoek op adres of postcode" field: a street + number, a postcode, or both. */
export const addressSearchSchema = z
  .string()
  .trim()
  .min(1, "Vul een adres of postcode in.")
  .max(100, "Maximaal 100 tekens.");

/** Id of a PDOK Locatieserver adres (`adr-…`) or postcode (`pcd-…`) document. */
export const locationIdSchema = z.string().regex(/^(adr|pcd)-[0-9a-f]{32}$/);

/** One suggestion under the search field. */
export type AddressSuggestion = { id: string; label: string; kind: "adres" | "postcode" };

/** Answer of the `/api/address/suggest` resource route. */
export type SuggestResult = { status: "ok"; suggestions: AddressSuggestion[] } | { status: "error" };

/** A CBS wijk (Wijken en Buurten, via PDOK), with its boundary in WGS84. */
export type Wijk = { code: string; name: string; municipality: string; geometry: Polygon | MultiPolygon };

/** Answer of the `/api/address` resource route. */
export type AddressResult =
  | {
      status: "found";
      address: string;
      /** The address point (for a postcode: its centre), [lon, lat] (WGS84). */
      point: [number, number];
      /** Null when the address has no wijk or the CBS call failed: the map then shows the point only. */
      wijk: Wijk | null;
    }
  | { status: "not-found" }
  | { status: "invalid" }
  | { status: "error" };

/** Look up a chosen suggestion (`id`) or the best match for typed text (`q`). */
export const addressLookupPath = (by: { id: string } | { q: string }) => `/api/address?${new URLSearchParams(by)}`;

export const addressSuggestPath = (q: string) => `/api/address/suggest?${new URLSearchParams({ q })}`;
