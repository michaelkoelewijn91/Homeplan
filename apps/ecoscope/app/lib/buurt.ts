import { z } from "zod";

/**
 * CBS key figures of the buurt around a search ("Kerncijfers wijken en buurten"). Every number is null when CBS keeps
 * it secret or doesn't have it. Counts are as CBS rounds them (to 5).
 */
export type Buurt = {
  code: string;
  naam: string;
  /** Year of the key figures (`inkomen` has its own). */
  jaar: number;
  inwoners: number | null;
  huishoudens: number | null;
  /** Inwoners per km² land. */
  dichtheid: number | null;
  huishoudgrootte: number | null;
  /** Inwoners per age group. */
  leeftijd: { groep: string; aantal: number | null }[];
  /** Huishoudens per kind. */
  huishoudtypen: { type: string; aantal: number | null }[];
  /** Inwoners of 15–75 by highest education. */
  opleiding: { niveau: string; aantal: number | null }[];
  /** Nettoarbeidsparticipatie (%). */
  arbeidsparticipatie: number | null;
  woningen: {
    voorraad: number | null;
    /** € (CBS gives thousands). */
    wozGemiddeld: number | null;
    koopPct: number | null;
    huurPct: number | null;
    corporatiePct: number | null;
  };
  /** Mean per woning per year. */
  energie: {
    stroom: number | null;
    gas: number | null;
    zonnestroomPct: number | null;
    aardgasvrijPct: number | null;
  };
  autosPerHuishouden: number | null;
  /** Mean income per inwoner (€), from an older table: CBS publishes income later. */
  inkomen: { perInwoner: number; jaar: number } | null;
};

/** Answer of `/api/buurt`. `none`: no buurt at that point within the tenant's gemeente. */
export type BuurtResult = { status: "ok"; buurt: Buurt } | { status: "none" } | { status: "invalid" } | { status: "error" };

/** The buurt of the current search in the client: null while loading (or without a search). */
export type BuurtState = BuurtResult | null;

/** A point in the Netherlands, [lon, lat] (WGS84). */
export const pointSchema = z.tuple([z.coerce.number().min(3).max(7.5), z.coerce.number().min(50.5).max(53.8)]);

/** The buurt route for a point (the search's address or postcode centre); in dev it passes `?tenant=` on. */
export const buurtPath = ([lon, lat]: [number, number], tenant?: string) =>
  `/api/buurt?${new URLSearchParams({ lon: String(lon), lat: String(lat), ...(import.meta.env.DEV && tenant ? { tenant } : {}) })}`;

/** Whether `[lon, lat]` lies in a (multi)polygon: ray casting over every ring (holes flip it back). */
export function containsPoint(polygons: number[][][][], [x, y]: [number, number]): boolean {
  let inside = false;
  for (const rings of polygons) {
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i];
        const [xj, yj] = ring[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      }
    }
  }
  return inside;
}
