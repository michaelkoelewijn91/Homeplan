import type { MultiPolygon, Polygon } from "geojson";

import { containsPoint, type Buurt } from "./buurt";
import { getJson } from "./pdok.server";

// Which buurt lies at a point: CBS Wijken en Buurten on PDOK (same edition as the wijk in address-lookup.server.ts).
const buurtenApi = "https://api.pdok.nl/cbs/wijken-en-buurten-2025/ogc/v1/collections/buurten/items";
// Its key figures: CBS StatLine OData, "Kerncijfers wijken en buurten". Bump the tables (and the keys: CBS numbers
// them per table) when a newer year has the figures filled in.
const kerncijfers = { table: "85984NED", jaar: 2024 };
const inkomenTable = { table: "85618NED", jaar: 2023, key: "GemiddeldInkomenPerInwoner_81" };
const odata = (table: string) => `https://opendata.cbs.nl/ODataApi/odata/${table}/TypedDataSet`;
const timeout = 6000;
/** Degrees around the point to look for buurten (≈ 1 m); the exact one is chosen by point-in-polygon. */
const nudge = 0.00001;

type BuurtFeature = {
  properties: { buurtcode: string; buurtnaam: string; gemeentecode: string };
  geometry: Polygon | MultiPolygon | null;
};

/** The 2024 keys this module reads, by our name. */
const keys = {
  inwoners: "AantalInwoners_5",
  k0: "k_0Tot15Jaar_8",
  k15: "k_15Tot25Jaar_9",
  k25: "k_25Tot45Jaar_10",
  k45: "k_45Tot65Jaar_11",
  k65: "k_65JaarOfOuder_12",
  huishoudens: "HuishoudensTotaal_29",
  eenpersoons: "Eenpersoonshuishoudens_30",
  zonderKinderen: "HuishoudensZonderKinderen_31",
  metKinderen: "HuishoudensMetKinderen_32",
  huishoudgrootte: "GemiddeldeHuishoudensgrootte_33",
  dichtheid: "Bevolkingsdichtheid_34",
  voorraad: "Woningvoorraad_35",
  woz: "GemiddeldeWOZWaardeVanWoningen_39",
  koop: "Koopwoningen_47",
  huur: "HuurwoningenTotaal_48",
  corporatie: "InBezitWoningcorporatie_49",
  stroom: "GemiddeldeElektriciteitslevering_53",
  gas: "GemiddeldAardgasverbruik_55",
  aardgasvrij: "AardgasvrijeWoningen_57",
  zonnestroom: "WoningenMetZonnestroom_59",
  laag: "BasisonderwijsVmboMbo1_67",
  midden: "HavoVwoMbo24_68",
  hoog: "HboWo_69",
  arbeid: "Nettoarbeidsparticipatie_71",
  autos: "PersonenautoSParticulierenPerHh_107",
} as const;

type Row = Partial<Record<string, number | string | null>>;

/** A CBS number; null for a missing, secret (null) or negative sentinel value. */
export const cbsNumber = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null);

/** One buurt's row of a CBS table, or null. */
async function row(table: string, code: string, select: string[]): Promise<Row | null> {
  const answer = await getJson<{ value: Row[] }>(
    odata(table),
    { $filter: `WijkenEnBuurten eq '${code}'`, $select: ["WijkenEnBuurten", ...select].join(",") },
    timeout,
  );
  return answer.value[0] ?? null;
}

/** Our `Buurt` from a row of the 2024 key figures. */
export function toBuurt(code: string, naam: string, r: Row, inkomen: number | null): Buurt {
  const n = (key: keyof typeof keys) => cbsNumber(r[keys[key]]);
  const thousands = (value: number | null) => (value === null ? null : Math.round(value * 1000));
  const perInwoner = thousands(inkomen);
  return {
    code,
    naam,
    jaar: kerncijfers.jaar,
    inwoners: n("inwoners"),
    huishoudens: n("huishoudens"),
    dichtheid: n("dichtheid"),
    huishoudgrootte: n("huishoudgrootte"),
    leeftijd: [
      { groep: "0–15 jaar", aantal: n("k0") },
      { groep: "15–25 jaar", aantal: n("k15") },
      { groep: "25–45 jaar", aantal: n("k25") },
      { groep: "45–65 jaar", aantal: n("k45") },
      { groep: "65 jaar en ouder", aantal: n("k65") },
    ],
    huishoudtypen: [
      { type: "Eenpersoons", aantal: n("eenpersoons") },
      { type: "Zonder kinderen", aantal: n("zonderKinderen") },
      { type: "Met kinderen", aantal: n("metKinderen") },
    ],
    opleiding: [
      { niveau: "Laag (basis, vmbo, mbo 1)", aantal: n("laag") },
      { niveau: "Midden (havo, vwo, mbo 2–4)", aantal: n("midden") },
      { niveau: "Hoog (hbo, wo)", aantal: n("hoog") },
    ],
    arbeidsparticipatie: n("arbeid"),
    woningen: {
      voorraad: n("voorraad"),
      wozGemiddeld: thousands(n("woz")),
      koopPct: n("koop"),
      huurPct: n("huur"),
      corporatiePct: n("corporatie"),
    },
    energie: { stroom: n("stroom"), gas: n("gas"), zonnestroomPct: n("zonnestroom"), aardgasvrijPct: n("aardgasvrij") },
    autosPerHuishouden: n("autos"),
    inkomen: perInwoner === null ? null : { perInwoner, jaar: inkomenTable.jaar },
  };
}

/** The buurt that holds `point`, within the gemeente (null: anywhere). Null when there is none. */
async function buurtAt(point: [number, number], gemeentecode: string | null) {
  const [lon, lat] = point;
  const answer = await getJson<{ features: BuurtFeature[] }>(
    buurtenApi,
    { f: "json", bbox: [lon - nudge, lat - nudge, lon + nudge, lat + nudge].join(","), limit: "10" },
    timeout,
  );
  const feature = answer.features.find(({ geometry }) => {
    if (!geometry) return false;
    return containsPoint(geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates, point);
  });
  if (!feature) return null;
  if (gemeentecode && feature.properties.gemeentecode !== `GM${gemeentecode}`) return null;
  return { code: feature.properties.buurtcode, naam: feature.properties.buurtnaam };
}

const cacheTtlMs = 24 * 60 * 60 * 1000;
const cacheLimit = 300;
const cache = new Map<string, { at: number; buurt: Buurt | null }>();

/**
 * The CBS key figures of the buurt at `point` (the search's address, or a postcode's centre), only within the
 * gemeente. Null when no buurt lies there. Cached per buurt point for a day. Income comes from an older table; when
 * that call fails, `inkomen` is null and the rest still shows.
 */
export async function buurtFor(point: [number, number], gemeentecode: string | null): Promise<Buurt | null> {
  const key = `${gemeentecode ?? "*"}|${point.join(",")}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < cacheTtlMs) return hit.buurt;

  const plek = await buurtAt(point, gemeentecode);
  let buurt: Buurt | null = null;
  if (plek) {
    const [figures, income] = await Promise.all([
      row(kerncijfers.table, plek.code, Object.values(keys)),
      row(inkomenTable.table, plek.code, [inkomenTable.key]).catch((error: unknown) => {
        console.warn("CBS income lookup failed", plek.code, error);
        return null;
      }),
    ]);
    if (figures) buurt = toBuurt(plek.code, plek.naam, figures, cbsNumber(income?.[inkomenTable.key]));
  }
  if (cache.size >= cacheLimit) cache.delete(cache.keys().next().value!);
  cache.set(key, { at: Date.now(), buurt });
  return buurt;
}
