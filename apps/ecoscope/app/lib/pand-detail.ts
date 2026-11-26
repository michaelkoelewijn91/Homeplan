import { z } from "zod";

/** A BAG pand identificatie: 16 digits. */
export const pandIdSchema = z.string().regex(/^\d{16}$/);

/** A code and name, as the Locatieserver gives them (CBS buurt and wijk, gemeente, provincie). */
export type Gebied = { code: string; naam: string };

/** Latest vastgestelde WOZ-waarde of an address (LV WOZ) and its peildatum (YYYY-MM-DD). */
export type Woz = { waarde: number; peildatum: string };

/** One residential verblijfsobject in the pand. */
export type PandAdres = {
  /** BAG verblijfsobject identificatie. */
  vbo: string;
  /** BAG nummeraanduiding identificatie; null when the Locatieserver does not know the address. */
  nummeraanduiding: string | null;
  /** "Jan Campertlaan 38, 2741AB Waddinxveen". */
  adres: string;
  /** Gebruiksoppervlakte in m². */
  oppervlakte: number | null;
  /** BAG status, like "Verblijfsobject in gebruik". */
  status: string;
  /** Only for the first `wozLimit` addresses; null when unknown or the WOZ API failed. */
  woz: Woz | null;
};

/** Where the pand lies, from its first address. */
export type Ligging = {
  buurt: Gebied | null;
  wijk: Gebied | null;
  gemeente: Gebied | null;
  provincie: Gebied | null;
  /** Kadastrale percelen the address lies on, like "WDV01-B-4748". */
  percelen: string[];
  /** Rijksdriehoek x, y (metres). */
  rd: [number, number] | null;
  /** WGS84 [lon, lat]. */
  ll: [number, number] | null;
};

/** Everything the woning panel shows on top of what the map already knows (`Pand`). */
export type PandDetail = {
  id: string;
  /** BAG pandstatus, like "Pand in gebruik". */
  status: string | null;
  /** Sorted by address; at most `adresLimit`, `adressenTotaal` says how many there are. */
  adressen: PandAdres[];
  adressenTotaal: number;
  /** WOZ is looked up for this many addresses at most (one call each). */
  wozGezocht: number;
  ligging: Ligging | null;
};

/** Answer of the `/api/pand` resource route. `invalid` also for a pand outside the tenant's gemeente. */
export type PandDetailResult = { status: "ok"; pand: PandDetail } | { status: "not-found" } | { status: "invalid" } | { status: "error" };

/** Same tenant rule as `pandenPath`: in dev the tenant comes from `?tenant=`. */
export const pandDetailPath = (id: string, tenant?: string) =>
  `/api/pand?${new URLSearchParams({ id, ...(import.meta.env.DEV && tenant ? { tenant } : {}) })}`;

/** Mean, lowest and highest of the WOZ-waarden found, with the newest peildatum; null without any. */
export function wozSummary(adressen: PandAdres[]) {
  const found = adressen.flatMap(({ woz }) => (woz ? [woz] : []));
  if (!found.length) return null;
  const values = found.map(({ waarde }) => waarde);
  return {
    gemiddeld: Math.round(values.reduce((sum, value) => sum + value, 0) / values.length),
    laagst: Math.min(...values),
    hoogst: Math.max(...values),
    peildatum: found.map(({ peildatum }) => peildatum).sort().at(-1)!,
    aantal: found.length,
  };
}
