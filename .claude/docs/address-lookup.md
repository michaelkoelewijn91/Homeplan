# Address lookup (Kadaster BAG via PDOK + LV WOZ + 3DBAG + EP-Online)

"Zoek mijn woning" on the `address` step takes a postcode and house number (+ optional addition), looks the home up in Kadaster open data (BAG), the WOZ-waardeloket (LV WOZ), the 3DBAG and EP-Online, prefills `type`, `year`, `area`, `woz`, `label`, `ep2`, `roofKind`, `orient` and `panels`, and enables "Verder" to the `confirm` step (it no longer advances by itself). The solar settings on the `package` step show bouwlagen, daktype and a zon-op-dak indicatie (`RoofFacts`). Every source is free; only EP-Online needs a (free) key. The full flow is in [home-scan.md](home-scan.md).

The same data as huizenchecker.nl / the duurzame.tools Huischeck API, taken from the open sources directly (that API is paid and rate-limited).

## Setup: EP-Online API key

Everything except the energielabel works without configuration. For the label:

1. Request a key at https://epbdwebservices.rvo.nl/ (free, self-service, takes a minute). Fill in your details. The key appears **once** on screen and is not mailed, so copy it straight away into a password manager.
2. Wait ~5 minutes before the first call.
3. Set it as `EP_ONLINE_API_KEY`: locally in `.env` (git-ignored; see `.env.example`; `vite.config.ts` (`loadDotEnv: true`) loads it into `process.env` for `pnpm dev`), and as a Worker secret in production (CI uploads it from the GitHub secret `EP_ONLINE_API_KEY` on every deploy, see [deploy.md](deploy.md)).
4. Restart the dev server (the env is read per call, but the 24 h cache keeps answers without a label).
5. Check: `curl "localhost:5173/api/address?postcode=2719HV&houseNumber=4&houseNumberAddition="` should include `"label":"B"`. A `EP-Online lookup failed … HTTP 401` warning in the server log means the key is wrong or not active yet.

The key expires after a year without use. A new one is requested the same way. Instructions: the RVO manual "Handleiding EP-Online: opvragen van bestanden" (https://www.rvo.nl/sites/default/files/2025-02/handleiding-ep-online-opvragen-van-bestanden.pdf).

## Flow

```
AddressCheck.tsx ──useFetcher.load──▶ /api/address (resource route) ──▶ lookupAddress() (server)
  1. PDOK Locatieserver   postcode + huisnummer (+ addition filter) → adresseerbaarobject_id, nummeraanduiding_id
  2. BAG verblijfsobject  identificatie=<id>  → gebruiksdoel, oppervlakte, pand.href
  3. BAG pand             pand.href (crs=RD)  → bouwjaar, aantal_verblijfsobjecten, footprint
  4. BAG WFS pand bbox    footprint + 30 m (RD) → residential neighbours → home type
  5. LV WOZ               nummeraanduiding_id → latest WOZ-waarde (runs in parallel with 2–4)
  6. EP-Online            adresseerbaarobject_id → latest energielabel (parallel with 2–4, only with EP_ONLINE_API_KEY)
  7. 3DBAG                pand identificatie → bouwlagen, daktype, roof faces (parallel with 4)
```

| File | Role |
| --- | --- |
| `app/lib/address-lookup.ts` | Shared types (`AddressQuery`, `AddressResult` union) + `addressLookupPath()`. Safe to import on the client |
| `app/lib/address-lookup.server.ts` | All PDOK, LV WOZ, 3DBAG and EP-Online calls (`wozFor()`, `bag3dFor()`, `labelFor()`), field mapping, 24 h cache via `createCache` from `@sustainability/pdok` (memory + Cache API, see Deploy "Lookup cache and rate limit") |
| `packages/pdok/src/` (`@sustainability/pdok`, shared with Ecoscope) | Endpoints (`endpoints.ts`, incl. the CBS edition `cbsYear`), `getJson()` (`http.ts`), `isResidential`, `gonePand`/`goneVbo`, `roofShapes` (3DBAG `b3_dak_type`) and `latestWoz()` (`bag.ts`) |
| `packages/model/src/home-type.ts` (+ `.test.ts`, shared with Ecoscope) | Pure geometry: `touches()`, `classifyHomeTypes()` (batch), `classifyHomeType()` |
| `app/lib/roof.ts` (+ `.test.ts`) | Pure geometry: `faceOf()` (Newell normal → area, tilt, azimuth), `solarRoof()`, `maxPanelsFor()`. Safe on the client |
| `app/lib/build-period.ts` (+ `.test.ts`) | Static bouwperiode table + verbeterpunten by build year (our own copy) |
| `app/components/planner/HouseFacts.tsx` | `RoofFacts` (bouwlagen, daktype, zon-op-dak; top of the **solar settings** in `MeasureSettings`) and `BuildPeriodCard` (`confirm` step, follows the `year` field, so it also works without a lookup or in the static export) |
| `app/components/planner/lookup-context.tsx` | `LookupProvider` (in `routes/home.tsx`, around the form) keeps the last found home across steps; the fetcher lives in `AddressCheck` and dies when the `address` step unmounts. `useFoundHome()` returns it only while postcode/huisnummer/toevoeging still match the address it was found for. Used by the solar settings (`RoofFacts`) and the `confirm` step (found facts and EP-Online "geldig tot") |
| `app/routes/api.address.ts` | Resource route (GET, no component). Validates with `homePlanSchema.pick(...)` and returns `data<AddressResult>()`. 400 = invalid, 502 = PDOK failure |
| `app/components/planner/AddressCheck.tsx` | `useFetcher`. An effect on `fetcher.data` handles a `found` result: it resets the scan answers and package, calls `setValue` for the fields it found (`type`, `year`, `area`, `woz`, `orient`, `panels`), derives `roofKind`, sets `label` to the registered label or `"unknown"`, and stays on the step. Every finished lookup (any status, or "niet beschikbaar") is stored in `LookupProvider` (`checked`); `useAddressChecked()` gates the "Verder" button in `routes/home.tsx` (`NextButton`) on the `address` step until a lookup finished for the current address. Non-`found` notes tell the user to fill in the details by hand. `LookupNote` shows the result, incl. WOZ as `€ 420.000 (peildatum 1-1-2025)` |
| `app/root.tsx` | `addressLookup` flag (`false` when `STATIC_EXPORT=1`) |

PDOK, LV WOZ, 3DBAG and EP-Online are only ever called from the server, never from the browser.

## WOZ implementation

- **Id**: the Locatieserver `fl` also asks for `nummeraanduiding_id` (the WOZ API is keyed on the nummeraanduiding, not the verblijfsobject).
- **Parallel**: `lookup()` starts `const woz = wozFor(match.nummeraanduiding_id)` right after the address match, before the BAG calls, and only awaits it at the end (`{ ...result, ...(await woz) }`, on both return paths of a `found` result). For `not-residential` the promise is just dropped.
- **Never rejects**: `latestWoz()` (in `@sustainability/pdok`, used by `wozFor()`) catches every error (timeout, 404, 406, bad JSON), logs `WOZ lookup failed` and returns `undefined`. So WOZ never turns a result into `error` and the BAG fields still come through.
- **`getJson(url, params, { timeout, accept })`** (`@sustainability/pdok`): the defaults are 8 s and `application/json`. Homeplan passes `geo` (`application/geo+json`) for its BAG and Locatieserver calls; `wozFor()` passes `wozTimeoutMs` (3 s) and `application/json`.
- **Value**: drop entries without `vastgesteldeWaarde`, sort by `peildatum` descending (ISO strings, so `localeCompare` works), take the first, and clamp it to the `woz` bounds of `homePlanSchema` (50.000–5.000.000).
- **UI**: `euro` (`Intl.NumberFormat` nl-NL EUR, no decimals) and `peildatum` (`Intl.DateTimeFormat` nl-NL, `timeZone: "UTC"` so 2025-01-01 never shifts to 31-12) format the note. The note says "gevonden in het Kadaster en het WOZ-loket" only when `woz` is present.
- **Cache caveat**: the 24 h cache stores the whole result, so a WOZ call that failed temporarily leaves that address without WOZ until the entry expires or the server restarts.


## Result statuses

| Status | When |
| --- | --- |
| `found` | `address`, plus `year?`, `area?`, `type?`, `woz?` + `wozPeildatum?`, `label?` + `labelValidUntil?` + `ep2?`, `floors?`, `roofType?`, `roofPitchMax?`, `height?`, `solar?`. A field the BAG cannot supply is left out, and the form keeps its value. The exception is `label`: without one the form switches to `"unknown"` |
| `not-found` | No address matches. Includes up to 12 `additions` that do exist on that number |
| `not-residential` | `gebruiksdoel` has no `woonfunctie`, or the object is a ligplaats/standplaats |
| `invalid` | The query failed validation |
| `error` | A PDOK call (Locatieserver or verblijfsobject) failed. A failing WOZ call never causes this |

## Mapping

- **`area`**: `verblijfsobject.oppervlakte`, clamped to 30–350.
- **`year`**: `pand.bouwjaar`, clamped to 1900–`maxBuildYear()` (the current year, a function in `home-plan.ts`; see the clock caveat in [deploy.md](deploy.md)).
- **`type`**:
  - `apartment` when `pand.aantal_verblijfsobjecten > 1`.
  - Otherwise, count the residential panden that touch the home (≤ 0.3 m apart, in RD metres):
    - 0 → `detached`
    - 2 or more → `terraced`
    - 1 → `corner` if that neighbour has a neighbour of its own, else `semi`
- **`woz`**: the `vastgesteldeWaarde` with the latest `peildatum`, clamped to 50.000–5.000.000. `wozPeildatum` (YYYY-MM-DD) is shown in the note.
- **`label`**: EP-Online `Energieklasse` of the newest `Registratiedatum`, A++++ … G (anything else is left out). `labelValidUntil` = `Geldig_tot` (date part). `ep2` = `PrimaireFossieleEnergie` (kWh/m² per jaar), only on NTA 8800 labels (from 2021); the form keeps it in `ep2` and the calculation starts the label from it (see [home-scan.md](home-scan.md)).
- **`floors`**: 3DBAG `b3_bouwlagen` (an estimate). **`height`**: `b3_h_dak_max − b3_h_maaiveld`.
- **`roofType`**: `b3_dak_type` `slanted` → `slanted`, `horizontal`/`single horizontal` → `flat`, `multiple horizontal` → `multiple flat`; others (`no points`, `could not detect`) are left out. Labels in `roofTypes` (`address-lookup.ts`). `roofPitchMax` = steepest roof face, only for `slanted`. The client maps both flat types to `roofKind: "flat"` and everything else to `"pitched"`.
- **`solar`** `{ orient, flatM2, pitchedM2 }` from the LoD 2.2 roof faces (`roof.ts`):
  - A face suits panels when it is flat (tilt < 10°), or tilts ≤ 60° and faces 90–270° (east–south–west). 135–225° = `south`, the rest `eastwest`.
  - `orient` = the class with the most area; nothing suitable → `north` with 0 m².
  - Left out for `apartment`: the 3DBAG roof is the whole building's.
  - The client turns it into panels with `maxPanelsFor()` and the tenant calc (`solar.panelAreaM2` 1.92, `solar.roofFill` flat 0.5 / pitched 0.75), rounded. `panels` is only prefilled when that is ≥ 4 (clamped to 40). 2719HV 4 → 45 m² flat → 12 panels, the same as huizenchecker.nl.
- **Bouwperiode** is not part of the lookup: `buildPeriodFor(year)` on the client.
- **Not available**: number of residents.

## Endpoints and gotchas (tested Nov 2026)

- **Locatieserver**: `https://api.pdok.nl/bzk/locatieserver/search/v3_1/free`, takes ~0.1 s.
  - Use `q=postcode:1234AB AND huisnummer:1`, `fq=type:adres` and `fl=adresseerbaarobject_id,huisletter,huisnummertoevoeging,weergavenaam`.
  - Do **not** send `f=json`: the Locatieserver answers it with a 400. Only the BAG OGC API takes `f=json`.
  - Filter the addition in Solr. Some numbers have hundreds of additions (holiday parks) and `rows` is capped at 100.
  - "S27" can be huisletter `S` + toevoeging `27`, or toevoeging `S27`. `additionFilter()` checks both.
  - For "no addition", use `*:* -huisletter:[* TO *] -huisnummertoevoeging:[* TO *]`. A purely negative clause inside `AND (...)` returns nothing unless it starts with `*:*`.
  - `huis_nlt` is tokenized, so don't filter on it.
- **BAG OGC API v2**: `https://api.pdok.nl/kadaster/bag/ogc/v2/collections/{verblijfsobject,pand}/items`.
  - Filtering `verblijfsobject` on `postcode`+`huisnummer` works, but takes **~7.5 s** (and timed out). Filtering on `identificatie` takes ~60 ms. That is why the Locatieserver comes first.
  - For metres, pass `crs` and `bbox-crs` = `http://www.opengis.net/def/crs/EPSG/0/28992` (RD). The default is WGS84.
  - `pand` has `aantal_verblijfsobjecten` and `bouwjaar`. `verblijfsobject.pand.href` is a full URL you can fetch directly.
  - Do **not** use it for a bbox of panden: that takes 2–20 s even for 100 × 100 m (60 s and a 500 for a city centre), and it includes demolished panden. Use the BAG WFS below.
- **BAG WFS**: `https://service.pdok.nl/lv/bag/wfs/v2_0?service=WFS&version=2.0.0&request=GetFeature&typeNames=bag:pand&outputFormat=application/json`. Used for the neighbours in `homeTypeFor()` (and by Ecoscope for the woningen around an address). Tested Nov 2026.
  - ~0.1 s for the home + 30 m, < 0.5 s for 400 × 400 m. Same fields as the OGC `pand` collection (`identificatie`, `bouwjaar`, `status`, `gebruiksdoel`, `aantal_verblijfsobjecten`), only standing panden.
  - RD: `srsName=EPSG:28992&bbox=<minx>,<miny>,<maxx>,<maxy>,urn:ogc:def:crs:EPSG::28992`. WGS84: `srsName=EPSG:4326` gives GeoJSON as [lon, lat], but the bbox with `urn:ogc:def:crs:EPSG::4326` is in **lat/lon** order.
  - At most 1000 features per request (sometimes a few fewer). Page with `startIndex`; the JSON has no reliable total (`numberMatched` equals the page), so read until a page is empty and dedupe by `identificatie`. `resultType=hits` gives the real count.
- **LV WOZ**: `https://api.kadaster.nl/lvwoz/wozwaardeloket-api/v1/wozwaarde/nummeraanduiding/{nummeraanduiding_id}`.
  - This is the undocumented API behind wozwaardeloket.nl (Waarderingskamer). It needs no key, but it can change or be rate-limited without notice.
  - It is optional: a 3 s timeout, and on any failure `woz` is left out while the rest of the result stands.
  - Send `Accept: application/json`. With `application/geo+json` it answers 406.
  - Returns `wozWaarden[]` (`peildatum`, `vastgesteldeWaarde`) back to 2014, plus `grondoppervlakte`.
  - 404 = no WOZ object for that address (e.g. some units in a complex, like 3708AB 2-249).
  - If this API stops working, see [Fallback: CBS average WOZ per buurt](#fallback-cbs-average-woz-per-buurt).
- **3DBAG**: `https://api.3dbag.nl/collections/pand/items/NL.IMBAG.Pand.{pand identificatie}`, ~1 s, no key. Used for roof data and storeys only, not for the home type (it only gives the area of shared walls, `b3_opp_scheidingsmuur`, not how many neighbours there are).
  - Answer is CityJSON: `{ metadata.transform, feature: { vertices, CityObjects } }`. Vertices are integers: multiply by `transform.scale` and add `transform.translate` (RD metres).
  - Attributes sit on the `Building` object; the geometry (LoD 1.2, 1.3, 2.2) on its `BuildingPart`(s). Roof faces = the faces of the LoD 2.2 solid whose `semantics.values[shell][face]` points to a `RoofSurface`.
  - `b3_h_nok` is often `null`; use `b3_h_dak_max`. There is no slope attribute: compute it from the faces.
  - Some panden return 404. 4 s timeout, never rejects (`bag3dFor()`), the rest of the result stands.
  - The roof data drives the 3D house: `roofKind` (flat or pitched) and `floors` (an extra storey), see the [house-3d skill](../skills/house-3d/SKILL.md).
- **EP-Online**: `https://public.ep-online.nl/api/v5/PandEnergielabel/AdresseerbaarObject/{verblijfsobject id}` (or `/PandEnergielabel/Adres?postcode=&huisnummer=&huisletter=&huisnummertoevoeging=`). Swagger: `https://public.ep-online.nl/swagger` (spec at `/swagger/v5/swagger.json`).
  - Header `Authorization: <key>` (just the key, no "Bearer"). Without it: 401. Key in env **`EP_ONLINE_API_KEY`**; when unset, `labelFor()` makes no call and `label` is left out.
  - Free key, self-service at `https://epbdwebservices.rvo.nl/`. It is shown once (not mailed), works after ~5 min and expires after a year without use. Manual: RVO "handleiding EP-Online opvragen van bestanden" (2025).
  - Answers an array of `PandEnergielabelV5` (PascalCase: `Energieklasse`, `Geldig_tot`, `Registratiedatum`, `Gebouwtype`, `Energiebehoefte`, …). 404 = no label registered.
  - Bulk alternative (not used): monthly total file (CSV/XML/XLSX) + daily mutations via `/api/v5/Mutatiebestand/DownloadInfo`.
- **BRK** (owner, parcel, purchase price) costs money per query and needs a Kadaster contract. It is out of scope.

## Fallback: CBS average WOZ per buurt

This is not built. Use it if the LV WOZ API closes, needs a key or keeps failing. It gives a **neighbourhood average**, not the home's own value. So label it as an estimate in the UI ("gemiddelde WOZ-waarde in je buurt"). Tested Nov 2026.

- **Region codes**: add `buurtcode,wijkcode,gemeentecode` to the Locatieserver `fl`. For 2719HV 4 that gives `BU06371011`, `WK063710` and `0637`. Prefix the gemeentecode yourself: `GM0637`.
- **Source**: CBS "Kerncijfers wijken en buurten", OData v3, free, no key.
  - `https://opendata.cbs.nl/ODataApi/odata/{tabel}/TypedDataSet?$filter=startswith(WijkenEnBuurten,'BU06371011')&$select=WijkenEnBuurten,SoortRegio_2,GemiddeldeWOZWaardeVanWoningen_39`
- **There is a new table every year, and the IDs change**:
  - 2025 = `86165NED`, 2024 = `85984NED`, 2023 = `85618NED`.
  - The column suffix changes too (`_39` in 2025). Look it up in `{tabel}/DataProperties` (the key that contains `WOZ`), or match it with a prefix on `GemiddeldeWOZWaardeVanWoningen`.
  - Find the newest table in the CBS catalogue (`https://opendata.cbs.nl/ODataCatalog/Tables?$filter=substringof('Kerncijfers wijken en buurten',Title)`). Do not hard-code the table ID without a note.
  - In the 2024 and 2023 tables this buurt had no WOZ value yet. The value can be missing in older or newly published tables.
- **Gotchas**:
  - The values are in **thousands of euros** (`480` = € 480.000).
  - `WijkenEnBuurten` and `SoortRegio_2` are padded with trailing spaces (`'WK063710  '`). So filter with `startswith(...)`, not `eq`. `eq` works for a buurtcode only because it is exactly 10 characters, and it returns nothing for wijk and gemeente. Trim before comparing.
  - The WOZ peildatum is the year before the table year. The 2025 table uses 1 January 2024. So it runs one year behind the WOZ-loket.
  - CBS gives no average when a region has fewer than 20 homes, fewer than 20 known WOZ values, or less than 85% known. In that case it is `null`.
- **Chain**: try the buurt, then the wijk, then the gemeente. For 2719HV 4 that is buurt 480, wijk 423 and gemeente 375 (× € 1.000). For reference, the home's own LV WOZ is € 576.000 (peildatum 2025). Expect the buurt average to differ by tens of percent.
- **Cache**: one table holds the whole country (~17k regions) and changes once a year. So cache per code for a long time (days), or load the whole WOZ column once per table.
- **Shape when built**:
  - Make `wozFor()` fall back to a `cbsWozFor(buurtcode, wijkcode, gemeentecode)` that, like `wozFor()`, never rejects.
  - Extend `AddressResult.found` with `wozSource: "loket" | "cbs-buurt" | "cbs-wijk" | "cbs-gemeente"`. Then `LookupNote` can say whether the value is the home's own WOZ or an average.
  - Clamp it to 50.000–5.000.000, the same as the loket value.

## Static Artifact export

The export script sets `STATIC_EXPORT=1`, so the root loader returns `addressLookup: false`. The check then shows "niet beschikbaar" and never calls `/api/address`, which doesn't exist without a server.

## Testing

- **Direct:** `curl "localhost:5173/api/address?postcode=2719HV&houseNumber=4&houseNumberAddition="`. That address is a corner house built in 1991, 139 m², WOZ € 576.000 (peildatum 2025), 3 bouwlagen, schuin dak tot 49°, solar `{ orient: "flat", flatM2: 45, pitchedM2: 0 }`, energielabel B (with a key).
- **Test addresses:**

  | Address | Expected |
  | --- | --- |
  | 8224JW 1B | semi |
  | 8245AB 1B | detached |
  | 2717EM 4 | terraced |
  | 3708AB 2-249 | apartment |
  | 8224JW 1X | not-found, additions A, B |
  | 2242JP 1S27 | not-residential (holiday park) |

- **Restart after changing lookup logic:** the lookup cache keeps old answers for a day, so restart the dev server.
- **Shell loops:** in zsh, `set -- $var` doesn't word-split, so run test loops with `bash -c`.
