# Ecoscope

React Router 8 + Vite + Tailwind 4 on a Cloudflare Worker (same stack as Homeplan).

```bash
pnpm --filter ecoscope dev
```

## Tenants

Whitelabel per municipality via `@sustainability/tenants`: `app/tenants/registry.ts` makes one tenant per shared municipality (logo, favicon, theme, help, footer come from the package). Preview with `?tenant=<slug>` in dev or `http://<slug>.localhost:<port>`. Resolution is the same as Homeplan (`TENANT`, `BASE_DOMAIN`, `DEFAULT_TENANT`, `TRUST_FORWARDED_HOST`); `wrangler.jsonc` sets `DEFAULT_TENANT=default` so the workers.dev URL shows the default tenant. See [.claude/docs/tenants.md](../../.claude/docs/tenants.md).

## Adres + kaart

The home page asks for postcode + huisnummer (+ toevoeging) and shows the address and its CBS wijk on an OpenStreetMap map.

```
AddressCheck.tsx ──useFetcher.load──▶ /api/address (resource route) ──▶ lookupAddress() (server)
  1. PDOK Locatieserver   postcode + huisnummer (+ addition filter) → weergavenaam, centroide_ll, wijkcode
  2. CBS Wijken en Buurten (PDOK OGC API) wijkcode → wijknaam, gemeentenaam, MultiPolygon (WGS84)
WijkMap.tsx (Leaflet, OSM tiles) ← the found result: wijk outline in the brand colour, zoomed in on the address (17)
  on every map move (zoom ≥ 16) ──fetch──▶ /api/panden?cell=x,y ──▶ pandenIn() (server)
  3. BAG OGC API v2 `pand` (PDOK), bbox of the cell (WGS84) → residential panden → outlined, clickable woningen
```

- `app/lib/address-lookup.ts`: `addressQuerySchema` (client + server validation), `AddressResult`, `addressLookupPath()`.
- `app/lib/address-lookup.server.ts`: the Locatieserver part is a trimmed copy of Homeplan's lookup (apps don't import from each other); keep both in step. In-memory cache: 24 h per address, wijk geometry per wijkcode.
- The CBS dataset is yearly (`wijken-en-buurten-2025`); bump the year in `wijkenApi` when PDOK publishes a new one. A failing CBS call never fails the lookup: `wijk` is `null` and the map zooms to the address.
- Leaflet needs `window`, so `WijkMap` imports it in an effect; the server renders an empty box.
- Tiles come from `tile.openstreetmap.org` and must keep the "© OpenStreetMap contributors" attribution ([tile usage policy](https://operations.osmfoundation.org/policies/tiles/)). For heavy production traffic, switch to a tile provider with an SLA.
- `app/lib/pdok.server.ts`: shared `getJson()` (timeout, `Accept: application/json`).

### Woningen

- **Why per cell**: a whole wijk is thousands of panden; the BAG API takes 8–60 s for ~1 km² (paginated per 1000). A cell of ≈ 270 × 280 m (`cellSize` in `app/lib/panden.ts`, 0.004° × 0.0025°) takes ~2 s and holds ~200–500 panden. So the map loads the cells that cover the view, only from zoom 16 and at most 16 cells; below that it shows the loaded woningen as clusters and "Zoom in om woningen te laden". A fixed grid keeps the URLs (and caches) the same while panning.
- `app/lib/panden.ts` (client-safe): `Pand`, `PandenResult`, `cellsFor()`, `cellBbox()`, `cellSchema` (NL only), `pandenPath()`.
- `app/lib/panden.server.ts`: `pandenIn(cell)` fetches the cell (follows `next` up to 3 pages), keeps panden with `woonfunctie` in `gebruiksdoel` (`isResidential`, a copy of Homeplan's; keep in step) that still stand, and caches them per cell for a day (max 300 cells). `api/panden` also sends `Cache-Control: public, max-age=86400`.
- `WijkMap.tsx`: panden draw in their own pane above the wijk (outline only). Panden on a cell edge come back twice and are drawn once. Hover thickens the outline; click calls `onSelect(pandId)`, the selection is filled in the brand colour. Below zoom 19 (`outlineZoom`, the OSM max) the woningen loaded so far show as clusters (`leaflet.markercluster`, brand-coloured count), so from zoom 16 they load but still cluster, also right after a search (zoom 17); below 16 nothing new loads ("Zoom in om woningen te laden"). Clicking a single point selects that woning and zooms in to 19. The plugin extends the global `L`, so `loadLeaflet()` sets `window.L` before importing it. `home.tsx` keeps `selectedPand` (reset per search); the details of the woning are a later feature. Leaflet paths are not keyboard-focusable: solve that with the detail feature (e.g. a list of woningen).
- Test: `curl "localhost:5173/api/panden?cell=1116,20817"` (around 2719HV 4) → `status: "ok"` with ~140 panden; `cell=1,1` → 400.
- Test: `curl "localhost:5173/api/address?postcode=2719HV&houseNumber=4&houseNumberAddition="` → wijk `WK063710` Rokkeveen (Zoetermeer). `8224JW 1X` → not-found with additions A, B.

### Filters

`/api/panden?point=lon,lat` loads the woningen within `radiusM` (200 m) once per address; `app/lib/filters.ts` (`matches()`) filters them on the client. Three WFS calls run in parallel, each over the radius + 30 m (`marginM`), paged per 1000:

| Filter | Source | Field |
| --- | --- | --- |
| Woningtype | BAG WFS `bag:pand` | `classify()` in `panden.ts`: a copy of Homeplan's `classifyHomeType` (footprints ≤ 0.3 m apart touch); >1 verblijfsobject = appartement. The margin lets the panden at the edge see their neighbours |
| Bouwjaar | BAG WFS `bag:pand` | `bouwjaar` |
| Woonoppervlakte | BAG WFS `bag:verblijfsobject` | `oppervlakte` of the woonfunctie verblijfsobjecten per `pandidentificatie`; the rounded mean for an apartment building |
| Bouwlagen, daktype | 3DBAG WFS `BAG3D:lod12` (`data.3dbag.nl/api/BAG3D/wfs`, ~0.2 s) | `b3_bouwlagen`, `b3_dak_type` (`slanted` = schuin, `*horizontal` = plat, the rest unknown) |
| Energielabel, zonnepanelen | none yet | EP-Online answers per address only (and needs a key); there is no open data on installed panels. The filters show but do nothing |

- The verblijfsobject and 3DBAG calls never reject: when they fail, those fields are `null` (and cached that way for a day).
- A range left empty or all chips on = no filter, and then unknown values pass. Once a limit is set, unknown values drop out.
- Test: `curl "localhost:5173/api/panden?point=4.466835,52.041263"` → ~225 woningen; 2719HV 4 is pand `0637100000145840`: hoekwoning, 1991, 139 m², 3 bouwlagen, schuin.
