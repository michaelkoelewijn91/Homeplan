import type { MultiPolygon, Polygon } from "geojson";
import { z } from "zod";

/** Postcode + huisnummer (+ toevoeging); the same rules as the Homeplan address step. */
export const addressQuerySchema = z.object({
  postcode: z
    .string()
    .trim()
    .min(1, "Vul je postcode in.")
    .regex(/^[1-9][0-9]{3} ?[A-Za-z]{2}$/, "Vul een postcode in als 1234 AB."),
  houseNumber: z
    .string()
    .trim()
    .min(1, "Vul je huisnummer in.")
    .regex(/^[1-9][0-9]{0,4}$/, "Alleen cijfers."),
  houseNumberAddition: z
    .string()
    .trim()
    .max(6, "Maximaal 6 tekens.")
    .regex(/^[A-Za-z0-9-]*$/, "Alleen letters en cijfers."),
});

export type AddressQuery = z.infer<typeof addressQuerySchema>;

/** A CBS wijk (Wijken en Buurten, via PDOK), with its boundary in WGS84. */
export type Wijk = { code: string; name: string; municipality: string; geometry: Polygon | MultiPolygon };

/** Answer of the `/api/address` resource route. */
export type AddressResult =
  | {
      status: "found";
      address: string;
      /** The address point, [lon, lat] (WGS84). */
      point: [number, number];
      /** Null when the address has no wijk or the CBS call failed: the map then shows the point only. */
      wijk: Wijk | null;
    }
  /** `additions`: up to 12 huisletters/toevoegingen that do exist at this postcode + number, to hint a typo. */
  | { status: "not-found"; additions: string[] }
  | { status: "invalid" }
  | { status: "error" };

export const addressLookupPath = (query: AddressQuery) =>
  `/api/address?${new URLSearchParams({
    postcode: query.postcode,
    houseNumber: query.houseNumber,
    houseNumberAddition: query.houseNumberAddition,
  })}`;

export const formatPostcode = (value: string) =>
  value.toUpperCase().replace(/\s+/g, "").replace(/^(\d{4})([A-Z]{2})$/, "$1 $2");
