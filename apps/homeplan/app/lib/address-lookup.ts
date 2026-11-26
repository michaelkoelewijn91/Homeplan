import type { EnergyLabel, HomeType } from "@sustainability/homescan";

import type { SolarRoof } from "./roof";

/** Roof shapes from the 3DBAG; labels in `t.roofTypes`. */
export const roofTypes = ["slanted", "flat", "multiple flat"] as const;
export type RoofType = (typeof roofTypes)[number];

export type AddressQuery = { postcode: string; houseNumber: string; houseNumberAddition: string };

/** Answer of the `/api/address` resource route (BAG open data via PDOK). */
export type AddressResult =
  | {
      status: "found";
      address: string;
      /** Only set when the BAG gives a usable value; missing fields stay as the user left them. */
      year?: number;
      area?: number;
      type?: HomeType;
      /** Latest vastgestelde WOZ-waarde (LV WOZ) and its peildatum (YYYY-MM-DD). */
      woz?: number;
      wozPeildatum?: string;
      /** Latest registered energielabel (EP-Online) and its end date (YYYY-MM-DD). */
      label?: EnergyLabel;
      labelValidUntil?: string;
      /** EP2 of that label (primair fossiel energiegebruik, kWh/m² per jaar); only on NTA 8800 labels. */
      ep2?: number;
      /** From the 3DBAG: estimated number of storeys, roof shape, steepest roof face (degrees), ridge height (m). */
      floors?: number;
      roofType?: RoofType;
      roofPitchMax?: number;
      height?: number;
      /** Roof area that suits solar panels. Left out for apartments: the roof is shared. */
      solar?: SolarRoof;
    }
  /** `additions`: up to 12 huisletters/toevoegingen that do exist at this postcode + number, to hint a typo. */
  | { status: "not-found"; additions: string[] }
  | { status: "not-residential"; address: string }
  | { status: "invalid" }
  | { status: "error" };

export const addressLookupPath = (query: AddressQuery) =>
  `/api/address?${new URLSearchParams({
    postcode: query.postcode,
    houseNumber: query.houseNumber,
    houseNumberAddition: query.houseNumberAddition,
  })}`;
