import type { HomeType } from "~/forms/home-plan";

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
