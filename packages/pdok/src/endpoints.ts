// The open data endpoints both apps read. Keyless unless noted.

/** Kadaster Locatieserver (PDOK): append `/free`, `/suggest` or `/lookup`. */
export const locatieserver = "https://api.pdok.nl/bzk/locatieserver/search/v3_1";
/** BAG OGC API (PDOK): fast by id (~60 ms), slow for a bbox or filter. */
export const bagApi = "https://api.pdok.nl/kadaster/bag/ogc/v2/collections";
/** BAG WFS (PDOK): fast for a bbox (~0.1 s), and it leaves out panden that are demolished or never built. */
export const bagWfs = "https://service.pdok.nl/lv/bag/wfs/v2_0";
/** LV WOZ, the (undocumented) API behind wozwaardeloket.nl: append `/<nummeraanduiding id>`. */
export const wozApi = "https://api.kadaster.nl/lvwoz/wozwaardeloket-api/v1/wozwaarde/nummeraanduiding";
/** 3DBAG API (TU Delft): one pand with its LoD 2.2 roof model, ~1 s. Append `/NL.IMBAG.Pand.<id>`. */
export const bag3dApi = "https://api.3dbag.nl/collections/pand/items";
/** 3DBAG WFS: bouwlagen and daktype for a bbox, ~0.2 s for 400 × 400 m. */
export const bag3dWfs = "https://data.3dbag.nl/api/BAG3D/wfs";
/** EP-Online Public API (RVO): registered energielabels. Needs a free key (https://epbdwebservices.rvo.nl/). */
export const epOnlineApi = "https://public.ep-online.nl/api/v5";

/** CBS Wijken en Buurten edition. A new one every year: bump it when PDOK publishes it. */
export const cbsYear = 2025;
/** Items of a CBS Wijken en Buurten collection on PDOK. */
export const cbsItems = (collection: "gemeenten" | "wijken" | "buurten") =>
  `https://api.pdok.nl/cbs/wijken-en-buurten-${cbsYear}/ogc/v1/collections/${collection}/items`;
