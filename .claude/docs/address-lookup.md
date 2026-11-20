# Address lookup (Kadaster BAG via PDOK)

"Zoek woning" on the home step takes a postcode and house number (+ optional addition), looks the home up in Kadaster open data and prefills `type`, `year` and `area`. Every source is free and needs no API key.

## Flow

```
AddressCheck.tsx ──useFetcher.load──▶ /api/address (resource route) ──▶ lookupAddress() (server)
  1. PDOK Locatieserver   postcode + huisnummer (+ addition filter) → adresseerbaarobject_id
  2. BAG verblijfsobject  identificatie=<id>  → gebruiksdoel, oppervlakte, pand.href
  3. BAG pand             pand.href (crs=RD)  → bouwjaar, aantal_verblijfsobjecten, footprint
  4. BAG pand bbox        footprint + 30 m (RD) → residential neighbours → home type
```

| File | Role |
| --- | --- |
| `app/lib/address-lookup.ts` | Shared types (`AddressQuery`, `AddressResult` union) + `addressLookupPath()`. Safe to import on the client |
| `app/lib/address-lookup.server.ts` | All PDOK calls, field mapping, in-memory cache (24 h, max 500 addresses) |
| `app/lib/home-type.ts` (+ `.test.ts`) | Pure geometry: `touches()`, `classifyHomeType()` |
| `app/routes/api.address.ts` | Resource route (GET, no component). Validates with `homePlanSchema.pick(...)` and returns `data<AddressResult>()`. 400 = invalid, 502 = PDOK failure |
| `app/components/planner/AddressCheck.tsx` | `useFetcher`. An effect on `fetcher.data` calls `setValue` for the fields it found. `LookupNote` shows the result |
| `app/root.tsx` | `addressLookup` flag (`false` when `STATIC_EXPORT=1`) |

PDOK is only ever called from the server, never from the browser.

## Result statuses

| Status | When |
| --- | --- |
| `found` | `address`, plus `year?`, `area?`, `type?`. A field the BAG cannot supply is left out, and the form keeps the user's value |
| `not-found` | No address matches. Includes up to 12 `additions` that do exist on that number |
| `not-residential` | `gebruiksdoel` has no `woonfunctie`, or the object is a ligplaats/standplaats |
| `invalid` | The query failed validation |
| `error` | A PDOK call failed |

## Mapping

- **`area`**: `verblijfsobject.oppervlakte`, clamped to 30–350.
- **`year`**: `pand.bouwjaar`, clamped to 1900–`maxBuildYear` (the current year, exported from `home-plan.ts`).
- **`type`**:
  - `apartment` when `pand.aantal_verblijfsobjecten > 1`.
  - Otherwise, count the residential panden that touch the home (≤ 0.3 m apart, in RD metres):
    - 0 → `detached`
    - 2 or more → `terraced`
    - 1 → `corner` if that neighbour has a neighbour of its own, else `semi`
- **Not available from the Kadaster**: energy label (EP-Online/RVO, needs a key), WOZ value, number of residents.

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
- **3D BAG** (`api.3dbag.nl`) is deliberately not used:
  - It only gives the area of shared walls (`b3_opp_scheidingsmuur`), not how many neighbours there are.
  - Some panden return 404.
  - It does have roof data (`b3_dak_type`, `b3_h_nok`), which could be useful later for the 3D house.
- **BRK** (owner, parcel, purchase price) costs money per query and needs a Kadaster contract. It is out of scope.

## Static Artifact export

The export script sets `STATIC_EXPORT=1`, so the root loader returns `addressLookup: false`. The check then shows "niet beschikbaar" and never calls `/api/address`, which doesn't exist without a server.

## Testing

- **Direct:** `curl "localhost:5173/api/address?postcode=2719HV&houseNumber=4&houseNumberAddition="`. That address is a corner house built in 1991, 139 m².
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
