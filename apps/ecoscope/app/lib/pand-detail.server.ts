import { parsePoint } from "./locatieserver.server";
import type { Gebied, Ligging, PandAdres, PandDetail, Woz } from "./pand-detail";
import { isResidential } from "./panden.server";
import { getJson } from "./pdok.server";

// The details of one pand for the woning panel, all free and keyless:
// BAG WFS verblijfsobjecten filtered on the pand (~0.1 s), the Locatieserver for buurt, wijk, provincie, percelen and
// the nummeraanduiding (~0.2 s), and LV WOZ per address (the undocumented API behind wozwaardeloket.nl, as Homeplan).
const bagWfs = "https://service.pdok.nl/lv/bag/wfs/v2_0";
const locatieserver = "https://api.pdok.nl/bzk/locatieserver/search/v3_1/free";
const wozApi = "https://api.kadaster.nl/lvwoz/wozwaardeloket-api/v1/wozwaarde/nummeraanduiding";
const wozTimeoutMs = 3000;
/** An apartment building can have hundreds of addresses; the panel lists this many. */
export const adresLimit = 100;
/** One WOZ call per address: only for the first few, so a big building stays quick and polite to the API. */
export const wozLimit = 12;
/** Verblijfsobject ids per Locatieserver request. */
const adresChunk = 50;
const goneVbo = new Set(["Niet gerealiseerd verblijfsobject", "Verblijfsobject ingetrokken", "Verblijfsobject ten onrechte opgevoerd"]);

type VboFeature = {
  properties: {
    identificatie: string;
    oppervlakte: number | null;
    status: string;
    gebruiksdoel: string | null;
    openbare_ruimte: string;
    huisnummer: number;
    huisletter: string | null;
    toevoeging: string | null;
    postcode: string | null;
    woonplaats: string;
    pandstatus: string | null;
  };
};

type AdresDoc = {
  adresseerbaarobject_id: string;
  nummeraanduiding_id: string;
  weergavenaam: string;
  gemeentecode: string;
  gemeentenaam?: string;
  wijkcode?: string;
  wijknaam?: string;
  buurtcode?: string;
  buurtnaam?: string;
  provinciecode?: string;
  provincienaam?: string;
  gekoppeld_perceel?: string[];
  centroide_ll?: string;
  centroide_rd?: string;
};

type WozAnswer = { wozWaarden?: { peildatum: string; vastgesteldeWaarde: number | null }[] };

const gebied = (code?: string, naam?: string): Gebied | null => (code && naam ? { code, naam } : null);

/** "Jan Campertlaan 38A-2, 2741AB Waddinxveen", from the BAG fields, for an address the Locatieserver lacks. */
const bagAdres = ({ openbare_ruimte, huisnummer, huisletter, toevoeging, postcode, woonplaats }: VboFeature["properties"]) =>
  `${openbare_ruimte} ${huisnummer}${huisletter ?? ""}${toevoeging ? `-${toevoeging}` : ""}, ${[postcode, woonplaats].filter(Boolean).join(" ")}`;

/** Street, then house number as a number, then the rest: "2" before "10". */
const byAdres = (a: VboFeature["properties"], b: VboFeature["properties"]) =>
  a.openbare_ruimte.localeCompare(b.openbare_ruimte, "nl") ||
  a.huisnummer - b.huisnummer ||
  `${a.huisletter ?? ""}${a.toevoeging ?? ""}`.localeCompare(`${b.huisletter ?? ""}${b.toevoeging ?? ""}`, "nl", { numeric: true });

/** Latest vastgestelde WOZ-waarde, or null when unknown or the API fails (never rejects). Same rules as Homeplan's `wozFor`. */
async function wozFor(nummeraanduiding: string): Promise<Woz | null> {
  try {
    const answer = await getJson<WozAnswer>(`${wozApi}/${nummeraanduiding}`, {}, wozTimeoutMs);
    const latest = (answer.wozWaarden ?? [])
      .filter((entry) => entry.vastgesteldeWaarde)
      .sort((a, b) => b.peildatum.localeCompare(a.peildatum))[0];
    return latest?.vastgesteldeWaarde ? { waarde: latest.vastgesteldeWaarde, peildatum: latest.peildatum } : null;
  } catch (error) {
    console.warn("WOZ lookup failed", nummeraanduiding, error);
    return null;
  }
}

/** The Locatieserver adres documents of these verblijfsobjecten, by verblijfsobject id (the hoofdadres when there are more). */
async function adresDocs(vbos: string[]): Promise<Map<string, AdresDoc>> {
  // The ids go in `fq`: `q` takes at most 400 characters (~18 ids). Chunks keep the URL short and stay under the
  // 100 rows a request returns (an address can have a nevenadres, so twice the ids).
  const chunks = Array.from({ length: Math.ceil(vbos.length / adresChunk) }, (_, i) => vbos.slice(i * adresChunk, (i + 1) * adresChunk));
  const answers = await Promise.all(
    chunks.map((ids) =>
      getJson<{ response: { docs: AdresDoc[] } }>(locatieserver, {
        q: "*:*",
        fq: `type:adres AND adresseerbaarobject_id:(${ids.join(" OR ")})`,
        fl: "adresseerbaarobject_id,nummeraanduiding_id,weergavenaam,gemeentecode,gemeentenaam,wijkcode,wijknaam,buurtcode,buurtnaam,provinciecode,provincienaam,gekoppeld_perceel,centroide_ll,centroide_rd",
        rows: String(ids.length * 2),
      }),
    ),
  );
  const docs = new Map<string, AdresDoc>();
  for (const doc of answers.flatMap(({ response }) => response.docs)) {
    if (!docs.has(doc.adresseerbaarobject_id)) docs.set(doc.adresseerbaarobject_id, doc);
  }
  return docs;
}

function liggingOf(doc: AdresDoc | undefined): Ligging | null {
  if (!doc) return null;
  const rd = doc.centroide_rd ? parsePoint(doc.centroide_rd) : null;
  return {
    buurt: gebied(doc.buurtcode, doc.buurtnaam),
    wijk: gebied(doc.wijkcode, doc.wijknaam),
    gemeente: gebied(doc.gemeentecode, doc.gemeentenaam),
    provincie: gebied(doc.provinciecode, doc.provincienaam),
    percelen: doc.gekoppeld_perceel ?? [],
    rd: rd && [Math.round(rd[0] * 100) / 100, Math.round(rd[1] * 100) / 100],
    ll: doc.centroide_ll ? parsePoint(doc.centroide_ll) : null,
  };
}

async function fetchDetail(id: string): Promise<PandDetail | null> {
  const answer = await getJson<{ features: VboFeature[] }>(bagWfs, {
    service: "WFS",
    version: "2.0.0",
    request: "GetFeature",
    typeNames: "bag:verblijfsobject",
    outputFormat: "application/json",
    propertyName: "identificatie,oppervlakte,status,gebruiksdoel,openbare_ruimte,huisnummer,huisletter,toevoeging,postcode,woonplaats,pandstatus",
    FILTER: `<Filter><PropertyIsEqualTo><PropertyName>pandidentificatie</PropertyName><Literal>${id}</Literal></PropertyIsEqualTo></Filter>`,
  });
  const vbos = answer.features
    .map(({ properties }) => properties)
    .filter((vbo) => !goneVbo.has(vbo.status) && isResidential(vbo.gebruiksdoel))
    .sort(byAdres);
  if (!vbos.length) return null;

  const shown = vbos.slice(0, adresLimit);
  const docs = await adresDocs(shown.map(({ identificatie }) => identificatie));
  const adressen: PandAdres[] = await Promise.all(
    shown.map(async (vbo, index) => {
      const doc = docs.get(vbo.identificatie);
      return {
        vbo: vbo.identificatie,
        nummeraanduiding: doc?.nummeraanduiding_id ?? null,
        adres: doc?.weergavenaam ?? bagAdres(vbo),
        oppervlakte: vbo.oppervlakte || null,
        status: vbo.status,
        woz: doc && index < wozLimit ? await wozFor(doc.nummeraanduiding_id) : null,
      };
    }),
  );
  return {
    id,
    status: vbos[0].pandstatus ?? null,
    adressen,
    adressenTotaal: vbos.length,
    wozGezocht: Math.min(wozLimit, shown.length),
    ligging: liggingOf(docs.get(shown[0].identificatie)),
  };
}

const cacheTtlMs = 24 * 60 * 60 * 1000;
const cacheLimit = 500;
const cache = new Map<string, { at: number; detail: PandDetail | null }>();

/**
 * The details of a residential BAG pand (cached for a day): its addresses with oppervlakte, status and WOZ, and where
 * it lies. Null when the pand has no residential verblijfsobject, or lies outside the gemeente `gemeentecode` (null:
 * anywhere).
 */
export async function pandDetailFor(id: string, gemeentecode: string | null): Promise<PandDetail | null> {
  let hit = cache.get(id);
  if (!hit || Date.now() - hit.at >= cacheTtlMs) {
    hit = { at: Date.now(), detail: await fetchDetail(id) };
    if (cache.size >= cacheLimit) cache.delete(cache.keys().next().value!);
    cache.set(id, hit);
  }
  const { detail } = hit;
  if (detail && gemeentecode && detail.ligging?.gemeente?.code !== gemeentecode) return null;
  return detail;
}
