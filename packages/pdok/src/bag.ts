import { wozApi } from "./endpoints";
import { getJson } from "./http";

/** True when a BAG `gebruiksdoel` (comma-separated) includes a woonfunctie. */
export const isResidential = (gebruiksdoel: string | null) => gebruiksdoel?.split(",").includes("woonfunctie") ?? false;

/** BAG pand statuses of panden that are not (or no longer) standing. */
export const gonePand = new Set(["Pand gesloopt", "Niet gerealiseerd pand", "Pand ten onrechte opgevoerd"]);
/** BAG verblijfsobject statuses of verblijfsobjecten that are not (or no longer) there. */
export const goneVbo = new Set(["Niet gerealiseerd verblijfsobject", "Verblijfsobject ingetrokken", "Verblijfsobject ten onrechte opgevoerd"]);

/** Roof shape from the 3DBAG `b3_dak_type`; `no points`, `could not detect` and `unknown` stay unknown. */
export type RoofShape = "slanted" | "flat" | "multiple flat";
export const roofShapes: Record<string, RoofShape> = {
  slanted: "slanted",
  horizontal: "flat",
  "single horizontal": "flat",
  "multiple horizontal": "multiple flat",
};

type WozAnswer = { wozWaarden?: { peildatum: string; vastgesteldeWaarde: number | null }[] };

/** Latest vastgestelde WOZ-waarde for a nummeraanduiding, or null when unknown or the API fails. Never rejects. */
export async function latestWoz(nummeraanduidingId: string, timeout = 3000): Promise<{ waarde: number; peildatum: string } | null> {
  try {
    // The WOZ API answers geo+json with a 406.
    const answer = await getJson<WozAnswer>(`${wozApi}/${nummeraanduidingId}`, {}, { timeout, accept: "application/json" });
    const latest = (answer.wozWaarden ?? [])
      .filter((entry) => entry.vastgesteldeWaarde)
      .sort((a, b) => b.peildatum.localeCompare(a.peildatum))[0];
    return latest?.vastgesteldeWaarde ? { waarde: latest.vastgesteldeWaarde, peildatum: latest.peildatum } : null;
  } catch (error) {
    console.warn("WOZ lookup failed", nummeraanduidingId, error);
    return null;
  }
}
