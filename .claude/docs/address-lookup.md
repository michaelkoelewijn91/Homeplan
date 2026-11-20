# Address lookup (Kadaster BAG via PDOK + LV WOZ)

"Zoek woning" on the home step takes a postcode and house number (+ optional addition), looks the home up in Kadaster open data (BAG) and the WOZ-waardeloket (LV WOZ), and prefills `type`, `year`, `area` and `woz`. Every source is free and needs no API key.

## Flow

```
AddressCheck.tsx ──useFetcher.load──▶ /api/address (resource route) ──▶ lookupAddress() (server)
  1. PDOK Locatieserver   postcode + huisnummer (+ addition filter) → adresseerbaarobject_id, nummeraanduiding_id
  2. BAG verblijfsobject  identificatie=<id>  → gebruiksdoel, oppervlakte, pand.href
  3. BAG pand             pand.href (crs=RD)  → bouwjaar, aantal_verblijfsobjecten, footprint
  4. BAG pand bbox        footprint + 30 m (RD) → residential neighbours → home type
  5. LV WOZ               nummeraanduiding_id → latest WOZ-waarde (runs in parallel with 2–4)
```

| File | Role |
| --- | --- |
| `app/lib/address-lookup.ts` | Shared types (`AddressQuery`, `AddressResult` union) + `addressLookupPath()`. Safe to import on the client |
| `app/lib/address-lookup.server.ts` | All PDOK and LV WOZ calls (`getJson()`, `wozFor()`), field mapping, in-memory cache (24 h, max 500 addresses) |
| `app/lib/home-type.ts` (+ `.test.ts`) | Pure geometry: `touches()`, `classifyHomeType()` |
| `app/routes/api.address.ts` | Resource route (GET, no component). Validates with `homePlanSchema.pick(...)` and returns `data<AddressResult>()`. 400 = invalid, 502 = PDOK failure |
| `app/components/planner/AddressCheck.tsx` | `useFetcher`. An effect on `fetcher.data` calls `setValue` for the fields it found (`type`, `year`, `area`, `woz`). `LookupNote` shows the result, incl. WOZ as `€ 420.000 (peildatum 1-1-2025)` |
| `app/root.tsx` | `addressLookup` flag (`false` when `STATIC_EXPORT=1`) |

PDOK and LV WOZ are only ever called from the server, never from the browser.

## WOZ implementation

- **Id**: the Locatieserver `fl` also asks for `nummeraanduiding_id` (the WOZ API is keyed on the nummeraanduiding, not the verblijfsobject).
- **Parallel**: `lookup()` starts `const woz = wozFor(match.nummeraanduiding_id)` right after the address match, before the BAG calls, and only awaits it at the end (`{ ...result, ...(await woz) }`, on both return paths of a `found` result). For `not-residential` the promise is just dropped.
- **Never rejects**: `wozFor()` catches every error (timeout, 404, 406, bad JSON), logs `WOZ lookup failed` and returns `undefined`. So WOZ never turns a result into `error` and the BAG fields still come through.
- **`getJson(url, params, { timeout, accept })`**: the defaults are `timeoutMs` (8 s) and `application/geo+json` for PDOK. `wozFor()` passes `wozTimeoutMs` (3 s) and `application/json`.
- **Value**: drop entries without `vastgesteldeWaarde`, sort by `peildatum` descending (ISO strings, so `localeCompare` works), take the first, and clamp it to the `woz` bounds of `homePlanSchema` (50.000–5.000.000).
- **UI**: `euro` (`Intl.NumberFormat` nl-NL EUR, no decimals) and `peildatum` (`Intl.DateTimeFormat` nl-NL, `timeZone: "UTC"` so 2025-01-01 never shifts to 31-12) format the note. The note says "gevonden in het Kadaster en het WOZ-loket" only when `woz` is present.
- **Cache caveat**: the 24 h cache stores the whole result, so a WOZ call that failed temporarily leaves that address without WOZ until the entry expires or the server restarts.


## Result statuses

| Status | When |
| --- | --- |
| `found` | `address`, plus `year?`, `area?`, `type?`, `woz?` + `wozPeildatum?`. A field the BAG cannot supply is left out, and the form keeps the user's value |
| `not-found` | No address matches. Includes up to 12 `additions` that do exist on that number |
| `not-residential` | `gebruiksdoel` has no `woonfunctie`, or the object is a ligplaats/standplaats |
| `invalid` | The query failed validation |
| `error` | A PDOK call (Locatieserver or verblijfsobject) failed. A failing WOZ call never causes this |

## Mapping

- **`area`**: `verblijfsobject.oppervlakte`, clamped to 30–350.
- **`year`**: `pand.bouwjaar`, clamped to 1900–`maxBuildYear` (the current year, exported from `home-plan.ts`).
- **`type`**:
  - `apartment` when `pand.aantal_verblijfsobjecten > 1`.
  - Otherwise, count the residential panden that touch the home (≤ 0.3 m apart, in RD metres):
    - 0 → `detached`
    - 2 or more → `terraced`
    - 1 → `corner` if that neighbour has a neighbour of its own, else `semi`
- **`woz`**: the `vastgesteldeWaarde` with the latest `peildatum`, clamped to 50.000–5.000.000. `wozPeildatum` (YYYY-MM-DD) is shown in the note.
- **Not available**: energy label (EP-Online/RVO, needs a key), number of residents.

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
- **LV WOZ**: `https://api.kadaster.nl/lvwoz/wozwaardeloket-api/v1/wozwaarde/nummeraanduiding/{nummeraanduiding_id}`.
  - This is the undocumented API behind wozwaardeloket.nl (Waarderingskamer). It needs no key, but it can change or be rate-limited without notice.
  - It is optional: a 3 s timeout, and on any failure `woz` is left out while the rest of the result stands.
  - Send `Accept: application/json`. With `application/geo+json` it answers 406.
  - Returns `wozWaarden[]` (`peildatum`, `vastgesteldeWaarde`) back to 2014, plus `grondoppervlakte`.
  - 404 = no WOZ object for that address (e.g. some units in a complex, like 3708AB 2-249).
  - If this API stops working, see [Fallback: CBS average WOZ per buurt](#fallback-cbs-average-woz-per-buurt).
- **3D BAG** (`api.3dbag.nl`) is deliberately not used:
  - It only gives the area of shared walls (`b3_opp_scheidingsmuur`), not how many neighbours there are.
  - Some panden return 404.
  - It does have roof data (`b3_dak_type`, `b3_h_nok`), which could be useful later for the 3D house.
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

- **Direct:** `curl "localhost:5173/api/address?postcode=2719HV&houseNumber=4&houseNumberAddition="`. That address is a corner house built in 1991, 139 m², WOZ € 576.000 (peildatum 2025).
- **Test addresses:**

  | Address | Expected |
  | --- | --- |
  | 8224JW 1B | semi |
  | 8245AB 1B | detached |
  | 2717EM 4 | terraced |
  | 3708AB 2-249 | apartment |
  | 8224JW 1X | not-found, additions A, B |
  | 2242JP 1S27 | not-residential (holiday park) |

- **Restart after changing lookup logic:** the in-memory cache keeps old answers for a day, so restart the dev server.
- **Shell loops:** in zsh, `set -- $var` doesn't word-split, so run test loops with `bash -c`.
