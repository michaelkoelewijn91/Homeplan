# Ecoscope

React Router 8 + Vite + Tailwind 4 on a Cloudflare Worker (same stack as Homeplan).

```bash
pnpm --filter ecoscope dev
```

## Tenants

Whitelabel per municipality via `@sustainability/tenants`: `app/tenants/registry.ts` makes one tenant per municipality with an `ecoscope` section in `packages/tenants/src/municipalities/<slug>.ts` (logo, favicon, theme, help, footer from its root level; hosts, name, meta from the section). Preview with `?tenant=<slug>` in dev or `http://<slug>.localhost:<port>`. Resolution is the same as Homeplan (`TENANT`, `BASE_DOMAIN`, `DEFAULT_TENANT`, `TRUST_FORWARDED_HOST`); `wrangler.jsonc` sets `DEFAULT_TENANT=default` so the workers.dev URL shows the default tenant. See [.claude/docs/tenants.md](../../.claude/docs/tenants.md).

## Adres + kaart

The home page asks for postcode + huisnummer (+ toevoeging) and shows the address and its CBS wijk on an OpenStreetMap map.

```
AddressCheck.tsx ──useFetcher.load──▶ /api/address (resource route) ──▶ lookupAddress() (server)
  1. PDOK Locatieserver   postcode + huisnummer (+ addition filter) → weergavenaam, centroide_ll, wijkcode
  2. CBS Wijken en Buurten (PDOK OGC API) wijkcode → wijknaam, gemeentenaam, MultiPolygon (WGS84)
WijkMap.tsx (Leaflet, OSM tiles) ← the found result: wijk outline and a dashed 200 m circle in the brand colour, fitted to the circle
  once per address ──fetch──▶ /api/panden?point=lon,lat ──▶ pandenAround() (server)
  3. BAG WFS `bag:pand` + `bag:verblijfsobject`, 3DBAG WFS (radius + 30 m) → residential panden → clustered, clickable woningen
```

- `app/lib/address-lookup.ts`: `addressQuerySchema` (client + server validation), `AddressResult`, `addressLookupPath()`.
- `app/lib/address-lookup.server.ts`: the Locatieserver part is a trimmed copy of Homeplan's lookup (apps don't import from each other); keep both in step. In-memory cache: 24 h per address, wijk geometry per wijkcode.
- The CBS dataset is yearly (`wijken-en-buurten-2025`); bump the year in `wijkenApi` when PDOK publishes a new one. A failing CBS call never fails the lookup: `wijk` is `null` and the map zooms to the address.
- Leaflet needs `window`, so `WijkMap` imports it in an effect; the server renders an empty box.
- Tiles come from `tile.openstreetmap.org` and must keep the "© OpenStreetMap contributors" attribution ([tile usage policy](https://operations.osmfoundation.org/policies/tiles/)). For heavy production traffic, switch to a tile provider with an SLA.
- `app/lib/pdok.server.ts`: shared `getJson()` (timeout, `Accept: application/json`).

### Woningen

- **Why a radius**: a whole wijk is thousands of panden. The map loads the residential panden within `radiusM` (200 m, `app/lib/panden.ts`) of the address, once per search; panning loads nothing new. A pand counts when any corner of its footprint lies inside the circle (`isWithin()`).
- **Why the WFS**: PDOK's BAG OGC API (`api.pdok.nl/kadaster/bag/ogc/v2/collections/pand`) took 6–40 s for the 400 × 400 m bbox and answered 500 after 60 s in a city centre. The BAG WFS has the same panden and fields and answers in < 0.5 s; it leaves out demolished panden. It returns at most 1000 features per request and its JSON has no reliable total, so the server pages with `startIndex` until a page is empty (max 5) and dedupes by id. See "BAG WFS" in [address-lookup.md](../../.claude/docs/address-lookup.md).
- `app/lib/panden.ts` (client-safe): `Pand`, `PandenResult`, `radiusM`, `pointSchema` (NL only), `pointKey()`, `bboxAround()`, `isWithin()`, `classify()`, `pandenPath()`.
- `app/lib/panden.server.ts`: `pandenAround(point)` (see [Filters](#filters) for the calls), keeps panden with `woonfunctie` in `gebruiksdoel` (`isResidential`, a copy of Homeplan's; keep in step) that still stand, and caches them per point for a day (max 300 points, per isolate). `api/panden` also sends `Cache-Control: public, max-age=86400`. For fresh data: disable the browser cache and redeploy (new isolates).
- `WijkMap.tsx`: one fetch per address ("Woningen laden…", or "Woningen laden lukt nu niet" on failure). Panden draw in their own pane above the wijk (outline only). Hover thickens the outline; click calls `onSelect(pand)`, the selection is filled in the brand colour. Below zoom 19 (`outlineZoom`, the OSM max) the woningen show as clusters (`leaflet.markercluster`, brand-coloured count); clicking a single point selects that woning and zooms in to 19. The plugin extends the global `L`, so `loadLeaflet()` sets `window.L` before importing it. `home.tsx` keeps the selected woning (reset per search) and shows it in `WoningCard`. Leaflet paths are not keyboard-focusable: solve that with a list of woningen later.
- Test: `curl "localhost:5173/api/address?postcode=2719HV&houseNumber=4&houseNumberAddition="` → wijk `WK063710` Rokkeveen (Zoetermeer). `8224JW 1X` → not-found with additions A, B.

### Filters

`/api/panden?point=lon,lat` loads the woningen within `radiusM` (200 m) once per address; `app/lib/filters.ts` (`matches()`) filters them on the client. Three WFS calls run in parallel, each over the radius + 30 m (`marginM`), paged per 1000:

| Filter | Source | Field |
| --- | --- | --- |
| Woningtype | BAG WFS `bag:pand` | `classify()` in `panden.ts`: a copy of Homeplan's `classifyHomeType` (footprints ≤ 0.3 m apart touch); >1 verblijfsobject = appartement. The margin lets the panden at the edge see their neighbours |
| Bouwjaar | BAG WFS `bag:pand` | `bouwjaar` |
| Woonoppervlakte | BAG WFS `bag:verblijfsobject` | `oppervlakte` of the woonfunctie verblijfsobjecten per `pandidentificatie`; the rounded mean for an apartment building |
| Bouwlagen, daktype | 3DBAG WFS `BAG3D:lod12` (`data.3dbag.nl/api/BAG3D/wfs`, ~0.2 s) | `b3_bouwlagen`, `b3_dak_type` (`slanted` = schuin, `*horizontal` = plat, the rest unknown) |
| Energielabel | EP-Online totaalbestand → KV (see [Energielabels](#energielabels)) | Most common registered label per pand, else estimated from `bouwjaar` |
| Zonnepanelen | none yet | There is no open data on installed panels. The filter shows but does nothing |

- The verblijfsobject and 3DBAG calls never reject: when they fail, those fields are `null` (and cached that way for a day).
- A range left empty or all chips on = no filter, and then unknown values pass. Once a limit is set, unknown values drop out.
- Test: `curl "localhost:5173/api/panden?point=4.466835,52.041263"` → ~225 woningen; 2719HV 4 is pand `0637100000145840`: hoekwoning, 1991, 139 m², 3 bouwlagen, schuin.

### Energielabels

EP-Online answers per address (with a key), too slow for a few hundred panden per search. So `pnpm energielabels` imports the monthly **totaalbestand** (≈ 240 MB zip, 1.6 GB CSV, `/api/v5/Mutatiebestand/DownloadInfo?fileType=csv`) into KV, one key per tenant (`labels:<slug>`, ~200 kB): `{ "<pand id>": { "B": 3, "C": 1 } }`.

- **Only the tenant's gemeente**: `gemeentecode` in `packages/tenants/src/municipalities/<slug>.ts` → CBS gemeente boundary → BAG WFS panden whose footprint lies inside it. Not by pand-id prefix: after a herindeling (Kaag en Braassem) old panden keep the old gemeentecode. Panden over the border get an estimate.
- **Which labels**: woningen (`Gebouwklasse` W), not expired (`GeldigTot`), no permit calculations (`Status` Vergunningsaanvraag…), newest per verblijfsobject. Labels from before 2021 have no `BAGPandIDs`, so the BAG verblijfsobjecten link them to their pand. Private labels are not in the public file. `A+++++` (NTA 8800:2025) counts as A++++.
- **Per pand** (`pandLabel()`, `app/lib/energielabel.ts`): the most common registered class (the worse one on a tie); without any, an estimate from the bouwjaar (`labelGeschat`, a copy of Homeplan's `labelByYear`; keep in step). The map fills each pand in its label colour (dashed and paler when estimated), the WoningCard shows the spread for an apartment building, and the filter's "Ook geschatte labels" (off = registered labels only).
- **Server**: `labelsFor(slug)` (`energielabel.server.ts`) reads KV (cached an hour per isolate; a failure means every label is estimated); `pandenAround()` adds the labels to the cached BAG panden. In dev, `?tenant=<slug>` is passed on to `/api/panden`.
- **Run it** (monthly, after the 1st): `EP_ONLINE_API_KEY` in `apps/ecoscope/.env` (see `.env.example`), then `pnpm energielabels` (remote KV), `pnpm energielabels waddinxveen --local` (dev KV), `--file <zip>` to reuse a download, `--dry` for only `.wrangler/energielabels/<slug>.json`. Needs `unzip`. Takes about a minute.
- **Check KV**: dashboard Storage & Databases → Workers KV → `ENERGIELABELS`, or `wrangler kv key list --binding ENERGIELABELS --remote`; see "Ecoscope energielabels (KV)" in [deploy.md](../../.claude/docs/deploy.md).
- **Terms**: the EP-Online key is personal and stays out of the Worker. RVO allows indirect use of individual labels (like housing sites), not passing on (parts of) the file itself; confirm a public map with RVO (beheer-eponline@rvo.nl) before going live.

