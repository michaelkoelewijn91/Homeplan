import { energyLabels, maxBuildYear, type EnergyLabel, type HomeType } from "@sustainability/homescan";

import type { AddressQuery, AddressResult, RoofType } from "./address-lookup";
import { classifyHomeType, type Footprint } from "./home-type";
import { faceOf, solarRoof, type Point3, type RoofFace } from "./roof";

// Kadaster open data via PDOK (free, no key). The Locatieserver finds the address fast; the BAG OGC API
// gives the details (filtering the BAG on postcode + huisnummer takes ~8 s, by id it takes ~60 ms).
const locatieserver = "https://api.pdok.nl/bzk/locatieserver/search/v3_1/free";
const bagApi = "https://api.pdok.nl/kadaster/bag/ogc/v2/collections";
// The BAG WFS for the panden around the home: the OGC API takes 2–20 s for a bbox, the WFS ~0.1 s,
// and the WFS leaves out panden that are demolished or never built.
const bagWfs = "https://service.pdok.nl/lv/bag/wfs/v2_0";
// LV WOZ, the (undocumented, keyless) API behind wozwaardeloket.nl. Optional: if it fails, the lookup still succeeds.
const wozApi = "https://api.kadaster.nl/lvwoz/wozwaardeloket-api/v1/wozwaarde/nummeraanduiding";
const wozTimeoutMs = 3000;
// 3DBAG (TU Delft): roof shape and storeys per BAG pand. Free, no key, optional.
const bag3dApi = "https://api.3dbag.nl/collections/pand/items";
const bag3dTimeoutMs = 4000;
// EP-Online Public API (RVO): registered energielabels. Needs a free key (https://epbdwebservices.rvo.nl/), optional.
const epOnlineApi = "https://public.ep-online.nl/api/v5/PandEnergielabel/AdresseerbaarObject";
const epOnlineTimeoutMs = 3000;
const rd = "http://www.opengis.net/def/crs/EPSG/0/28992";
const timeoutMs = 8000;
/** Search radius (metres) around the home for neighbours, wide enough to see the neighbour's neighbours. */
const neighbourhoodMargin = 30;

type Geometry = { type: "Polygon"; coordinates: [number, number][][] } | { type: "MultiPolygon"; coordinates: [number, number][][][] };
type Feature<P> = { id: string; properties: P; geometry: Geometry | null };
type FeatureCollection<P> = { features: Feature<P>[] };

type LocatieAdres = {
  nummeraanduiding_id: string;
  adresseerbaarobject_id: string;
  huisletter?: string;
  huisnummertoevoeging?: string;
  weergavenaam: string;
};

type Verblijfsobject = {
  gebruiksdoel: string | null;
  oppervlakte: number | null;
  "pand.href"?: string[];
};
type WozAnswer = { wozWaarden?: { peildatum: string; vastgesteldeWaarde: number | null }[] };

type CityJson = {
  metadata: { transform: { scale: Point3; translate: Point3 } };
  feature: {
    vertices: Point3[];
    CityObjects: Record<
      string,
      {
        type: string;
        attributes?: { b3_bouwlagen?: number | null; b3_dak_type?: string | null; b3_h_dak_max?: number | null; b3_h_maaiveld?: number | null };
        geometry?: {
          lod: string;
          boundaries: number[][][][];
          semantics?: { surfaces: { type: string }[]; values: (number | null)[][] };
        }[];
      }
    >;
  };
};

type EpLabel = {
  Energieklasse: string | null;
  Geldig_tot: string | null;
  Registratiedatum: string | null;
  /** EP2 in kWh/m² per jaar; only on NTA 8800 labels (from 2021). */
  PrimaireFossieleEnergie: number | null;
};

type Pand = { identificatie: string; bouwjaar: number | null; aantal_verblijfsobjecten: number | null; gebruiksdoel: string | null };

async function getJson<T>(
  url: string,
  params: Record<string, string>,
  { timeout = timeoutMs, accept = "application/geo+json" } = {},
): Promise<T> {
  const target = new URL(url);
  for (const [key, value] of Object.entries(params)) target.searchParams.set(key, value);
  const response = await fetch(target, { signal: AbortSignal.timeout(timeout), headers: { Accept: accept } });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${target.pathname}`);
  return (await response.json()) as T;
}

const isResidential = (gebruiksdoel: string | null) => gebruiksdoel?.split(",").includes("woonfunctie") ?? false;
const normaliseAddition = (value: string) => value.toUpperCase().replace(/[\s-]/g, "");
const additionOf = (adres: LocatieAdres) => `${adres.huisletter ?? ""}${adres.huisnummertoevoeging ?? ""}`;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const outerRings = (geometry: Geometry | null): [number, number][][] =>
  !geometry ? [] : geometry.type === "Polygon" ? geometry.coordinates.slice(0, 1) : geometry.coordinates.map((polygon) => polygon[0]);

const toFootprint = (feature: Feature<Pand>): Footprint => ({ id: feature.properties.identificatie, rings: outerRings(feature.geometry) });

async function homeTypeFor(pand: Feature<Pand>): Promise<HomeType | undefined> {
  if ((pand.properties.aantal_verblijfsobjecten ?? 1) > 1) return "apartment";
  const home = toFootprint(pand);
  const points = home.rings.flat();
  if (!points.length) return undefined;
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const bbox = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
    .map((value, i) => value + (i < 2 ? -neighbourhoodMargin : neighbourhoodMargin))
    .join(",");
  // At most 1000 features per request; a home plus 30 m is a few dozen panden.
  const around = await getJson<FeatureCollection<Pand>>(bagWfs, {
    service: "WFS",
    version: "2.0.0",
    request: "GetFeature",
    typeNames: "bag:pand",
    outputFormat: "application/json",
    srsName: "EPSG:28992",
    bbox: `${bbox},urn:ogc:def:crs:EPSG::28992`,
    count: "1000",
  });
  const residential = around.features.filter((feature) => isResidential(feature.properties.gebruiksdoel)).map(toFootprint);
  return classifyHomeType(home, residential);
}

/**
 * Solr filter for the addition, so a match is found even where one number has hundreds of
 * additions (holiday parks). "S27" can be huisletter S + toevoeging 27, or toevoeging "S27".
 */
function additionFilter(addition: string) {
  // A purely negative clause only works in Solr next to a positive one, hence *:*.
  if (!addition) return "*:* -huisletter:[* TO *] -huisnummertoevoeging:[* TO *]";
  const options = [`huisnummertoevoeging:"${addition}"`];
  const [, letter, rest] = /^([A-Z])(.*)$/.exec(addition) ?? [];
  if (letter) options.push(rest ? `(huisletter:"${letter}" AND huisnummertoevoeging:"${rest}")` : `huisletter:"${letter}"`);
  return options.join(" OR ");
}

/** Latest vastgestelde WOZ-waarde for a nummeraanduiding, or undefined when unknown or the API fails. */
async function wozFor(nummeraanduidingId: string): Promise<{ woz: number; wozPeildatum: string } | undefined> {
  try {
    const answer = await getJson<WozAnswer>(`${wozApi}/${nummeraanduidingId}`, {}, {
      timeout: wozTimeoutMs,
      // The WOZ API answers geo+json with a 406.
      accept: "application/json",
    });
    const latest = (answer.wozWaarden ?? [])
      .filter((entry) => entry.vastgesteldeWaarde)
      .sort((a, b) => b.peildatum.localeCompare(a.peildatum))[0];
    if (!latest?.vastgesteldeWaarde) return undefined;
    return { woz: clamp(latest.vastgesteldeWaarde, 50_000, 5_000_000), wozPeildatum: latest.peildatum };
  } catch (error) {
    console.warn("WOZ lookup failed", error);
    return undefined;
  }
}

const bag3dRoofTypes: Record<string, RoofType> = {
  slanted: "slanted",
  horizontal: "flat",
  "single horizontal": "flat",
  "multiple horizontal": "multiple flat",
};

type Bag3d = Pick<Extract<AddressResult, { status: "found" }>, "floors" | "roofType" | "roofPitchMax" | "height" | "solar">;

/** Roof faces of the LoD 2.2 model: dequantised vertices, RoofSurface faces of every BuildingPart. */
function roofFaces(answer: CityJson): RoofFace[] {
  const { scale, translate } = answer.metadata.transform;
  const vertex = (i: number): Point3 => {
    const v = answer.feature.vertices[i];
    return [v[0] * scale[0] + translate[0], v[1] * scale[1] + translate[1], v[2] * scale[2] + translate[2]];
  };
  const faces: RoofFace[] = [];
  for (const object of Object.values(answer.feature.CityObjects)) {
    const lod22 = object.geometry?.find((g) => g.lod === "2.2");
    if (!lod22?.semantics) continue;
    const { surfaces, values } = lod22.semantics;
    lod22.boundaries.forEach((shell, s) =>
      shell.forEach((face, f) => {
        const kind = values[s]?.[f];
        if (kind == null || surfaces[kind]?.type !== "RoofSurface") return;
        faces.push(faceOf(face[0].map(vertex)));
      }),
    );
  }
  return faces.filter((face) => face.area > 0.5);
}

/** Storeys, roof shape and solar roof area from the 3DBAG, or undefined when unknown or the API fails. */
async function bag3dFor(pandId: string): Promise<Bag3d | undefined> {
  try {
    const answer = await getJson<CityJson>(`${bag3dApi}/NL.IMBAG.Pand.${pandId}`, {}, {
      timeout: bag3dTimeoutMs,
      accept: "application/json",
    });
    const building = Object.values(answer.feature.CityObjects).find((object) => object.type === "Building");
    const a = building?.attributes ?? {};
    const faces = roofFaces(answer);
    const result: Bag3d = {};
    if (a.b3_bouwlagen && a.b3_bouwlagen > 0) result.floors = a.b3_bouwlagen;
    const roofType = a.b3_dak_type ? bag3dRoofTypes[a.b3_dak_type] : undefined;
    if (roofType) result.roofType = roofType;
    if (roofType === "slanted" && faces.length) result.roofPitchMax = Math.round(Math.max(...faces.map((face) => face.tilt)));
    if (a.b3_h_dak_max != null && a.b3_h_maaiveld != null) {
      result.height = Math.round((a.b3_h_dak_max - a.b3_h_maaiveld) * 10) / 10;
    }
    if (faces.length) result.solar = solarRoof(faces);
    return result;
  } catch (error) {
    console.warn("3DBAG lookup failed", error);
    return undefined;
  }
}

/** "a++" → "A++"; anything outside A++++ … G → undefined. */
const toEnergyLabel = (klasse: string | null): EnergyLabel | undefined => {
  const label = klasse?.trim().toUpperCase();
  return energyLabels.find((l) => l === label);
};

/** Latest registered energielabel for a verblijfsobject. Skipped without EP_ONLINE_API_KEY; never rejects. */
async function labelFor(adresseerbaarObjectId: string): Promise<{ label: EnergyLabel; labelValidUntil?: string; ep2?: number } | undefined> {
  const key = process.env.EP_ONLINE_API_KEY;
  if (!key) return undefined;
  try {
    const response = await fetch(`${epOnlineApi}/${adresseerbaarObjectId}`, {
      signal: AbortSignal.timeout(epOnlineTimeoutMs),
      headers: { Accept: "application/json", Authorization: key },
    });
    // 404 = no label registered for this address.
    if (response.status === 404) return undefined;
    if (!response.ok) throw new Error(`HTTP ${response.status} from EP-Online`);
    const labels = (await response.json()) as EpLabel[];
    const latest = labels
      .filter((entry) => toEnergyLabel(entry.Energieklasse))
      .sort((a, b) => (b.Registratiedatum ?? "").localeCompare(a.Registratiedatum ?? ""))[0];
    if (!latest) return undefined;
    const ep2 = latest.PrimaireFossieleEnergie;
    return {
      label: toEnergyLabel(latest.Energieklasse)!,
      labelValidUntil: latest.Geldig_tot?.slice(0, 10),
      ...(typeof ep2 === "number" && Number.isFinite(ep2) ? { ep2 } : {}),
    };
  } catch (error) {
    console.warn("EP-Online lookup failed", error);
    return undefined;
  }
}

const maxListedAdditions = 12;

async function searchAddresses(postcode: string, houseNumber: string, filter?: string) {
  const search = await getJson<{ response: { docs: LocatieAdres[] } }>(locatieserver, {
    q: `postcode:${postcode.replace(/\s/g, "").toUpperCase()} AND huisnummer:${houseNumber}`,
    fq: ["type:adres", filter].filter(Boolean).join(" AND "),
    fl: "nummeraanduiding_id,adresseerbaarobject_id,huisletter,huisnummertoevoeging,weergavenaam",
    rows: "100",
  });
  return search.response.docs;
}

async function lookup({ postcode, houseNumber, houseNumberAddition }: AddressQuery): Promise<AddressResult> {
  // The addition is validated as [A-Za-z0-9-], so it is safe inside the Solr filter.
  const wanted = normaliseAddition(houseNumberAddition);
  const candidates = await searchAddresses(postcode, houseNumber, `(${additionFilter(wanted)})`);
  const match = candidates.find((adres) => normaliseAddition(additionOf(adres)) === wanted);
  if (!match) {
    const all = await searchAddresses(postcode, houseNumber);
    const additions = all.map(additionOf).filter(Boolean).sort();
    return { status: "not-found", additions: additions.slice(0, maxListedAdditions) };
  }

  // Ligplaatsen and standplaatsen have an address but no verblijfsobject.
  const address = match.weergavenaam;
  // Run alongside the BAG calls; never reject.
  const woz = wozFor(match.nummeraanduiding_id);
  const label = labelFor(match.adresseerbaarobject_id);
  const extras = async () => ({ ...(await woz), ...(await label) });
  const objects = await getJson<FeatureCollection<Verblijfsobject>>(`${bagApi}/verblijfsobject/items`, {
    f: "json",
    identificatie: match.adresseerbaarobject_id,
  });
  const vbo = objects.features[0]?.properties;
  if (!vbo || !isResidential(vbo.gebruiksdoel)) return { status: "not-residential", address };

  const result: Extract<AddressResult, { status: "found" }> = { status: "found", address };
  if (vbo.oppervlakte) result.area = clamp(vbo.oppervlakte, 30, 350);

  const pandUrl = vbo["pand.href"]?.[0];
  if (!pandUrl) return { ...result, ...(await extras()) };
  try {
    const pand = await getJson<Feature<Pand>>(pandUrl, { f: "json", crs: rd });
    if (pand.properties.bouwjaar) result.year = clamp(pand.properties.bouwjaar, 1900, maxBuildYear());
    const [type, bag3d] = await Promise.all([homeTypeFor(pand), bag3dFor(pand.properties.identificatie)]);
    result.type = type;
    if (bag3d) {
      // An apartment shares the roof with the whole building, so its solar area says nothing about this home.
      const { solar, ...rest } = bag3d;
      Object.assign(result, rest, type === "apartment" ? {} : { solar });
    }
  } catch (error) {
    // Address + area are still useful without the building details.
    console.warn("BAG pand lookup failed", error);
  }
  return { ...result, ...(await extras()) };
}

const cacheTtlMs = 24 * 60 * 60 * 1000;
const cacheLimit = 500;
const cache = new Map<string, { at: number; result: AddressResult }>();

/** Looks up a home in the BAG by postcode + huisnummer (+ toevoeging). Cached per address for a day. */
export async function lookupAddress(query: AddressQuery): Promise<AddressResult> {
  const key = [query.postcode, query.houseNumber, query.houseNumberAddition].map(normaliseAddition).join("|");
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < cacheTtlMs) return hit.result;

  const result = await lookup(query);
  if (cache.size >= cacheLimit) cache.delete(cache.keys().next().value!);
  cache.set(key, { at: Date.now(), result });
  return result;
}
