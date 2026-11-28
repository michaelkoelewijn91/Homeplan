# Ecoscope

React Router 8 + Vite + Tailwind 4 on a Cloudflare Worker (same stack as Homeplan).

```bash
pnpm --filter ecoscope dev
```

## Tenants

Whitelabel per municipality via `@sustainability/tenants`: `app/tenants/registry.ts` makes one tenant per municipality with an `ecoscope` section in `packages/tenants/src/municipalities/<slug>.ts` (logo, favicon, theme, help, footer from its root level; hosts, name, meta from the section). Preview with `?tenant=<slug>` in dev or `http://<slug>.localhost:<port>`. Resolution is the same as Homeplan (`TENANT`, `BASE_DOMAIN`, `DEFAULT_TENANT`, `TRUST_FORWARDED_HOST`); `wrangler.jsonc` sets `DEFAULT_TENANT=default` so the workers.dev URL shows the default tenant. See [.claude/docs/tenants.md](../../.claude/docs/tenants.md).

## Login (Auth0)

Every page and every `/api` route needs a login, and a login only works for its own gemeente. No registration: accounts are made in Auth0 by the beheerder.

- **Per gemeente its own Auth0 application and its own Auth0 database** (Auth0 tenant `homeplan`, domain `AUTH0_DOMAIN`). Applications: "Ecoscope - Waddinxveen", "- Zoeterwoude", "- Kaag en Braassem", and "Ecoscope - Default (dev en previews)" for `ecoscope-homeplan`, the PR previews (callback `https://*.michaelkoelewijn91.workers.dev/auth/callback`) and `pnpm dev` (`http://localhost:5173`). Databases (Auth0 database connections, the user accounts): `ecoscope-<slug>` (`ecoscope-default` for the default application). Per env in `wrangler.jsonc`: `AUTH0_CLIENT_ID` and `AUTH0_CONNECTION`; `wrangler.test.ts` checks that no two Workers share either.
- **Isolation**: a gemeente's database is enabled for its own application only, so an account of Waddinxveen does not exist for Zoeterwoude's application (Auth0 refuses it; a changed `connection` in the URL too). The Worker accepts only ID tokens for its own client id, and every request checks that the session belongs to its gemeente (`__Host-` cookie, bound to one host).
- **Flow** (`app/lib/auth.server.ts`): `/login` (page in huisstijl, button "Inloggen") → Auth0 Universal Login (authorization code + PKCE, state and nonce in a 10-minute cookie) → `/auth/callback` (code → ID token at `/oauth/token` with the client secret, verified against Auth0's JWKS with `jose`) → session cookie `__Host-ecoscope_session` (signed with `SESSION_SECRET`, HttpOnly, Secure, SameSite=Lax, 8 hours, bound to one host) → back to where you were (`redirectTo`, same-site paths only). "Uitloggen" (POST `/logout`) ends the session and the Auth0 session.
- **Guard**: `authMiddleware`, the root `middleware`, so it runs for pages, `.data` requests and the `/api` resource routes. Open: `/login`, `/auth/callback`, `/logout`. No login: pages redirect to `/login?redirectTo=…`, `/api` answers 401 `{ "status": "unauthorized" }`. Cross-origin POSTs get 403 (CSRF). Missing config or secrets: 503 on everything (fails closed). The `/api` answers are `Cache-Control: private` now, so no shared cache keeps them.
- Brute force, password rules and lockout are Auth0's (Attack Protection in the dashboard).

### Set up (once, in the Auth0 dashboard)

1. Authentication → Database → Create DB Connection, once per gemeente: `ecoscope-waddinxveen`, `ecoscope-zoeterwoude`, `ecoscope-kaag-en-braassem`, `ecoscope-default`. In each: **Disable Sign Ups** on, and under Applications enable **only** the matching Ecoscope application.
2. Per Ecoscope application → Connections: only its own database on. Turn off `Username-Password-Authentication` and any social login (Auth0 turns these on for a new application).
3. Per user: User Management → Users → Create User, and pick the database of their gemeente.
4. GitHub secret `ECOSCOPE_WORKER_SECRETS` (JSON, one entry per Worker name; client secrets from each application's Settings, `SESSION_SECRET` e.g. `openssl rand -base64 48`, a different one per Worker):
   ```json
   {
     "ecoscope-homeplan": { "AUTH0_CLIENT_SECRET": "…", "SESSION_SECRET": "…" },
     "ecoscope-kaag-en-braassem": { "AUTH0_CLIENT_SECRET": "…", "SESSION_SECRET": "…" },
     "ecoscope-waddinxveen": { "AUTH0_CLIENT_SECRET": "…", "SESSION_SECRET": "…" },
     "ecoscope-zoeterwoude": { "AUTH0_CLIENT_SECRET": "…", "SESSION_SECRET": "…" }
   }
   ```
   `deploy-ecoscope.yml` uploads each Worker's entry with every deploy and stops that Worker's deploy when its entry is missing; the previews get the `ecoscope-homeplan` entry.

New gemeente: create its Auth0 application (Regular Web Application, callback `https://ecoscope-<slug>.<account>.workers.dev/auth/callback`, logout URL `…/login`) and its database `ecoscope-<slug>` (steps 1 and 2), put `AUTH0_DOMAIN`, `AUTH0_CLIENT_ID`, `AUTH0_CONNECTION` and `secrets.required` in the env block, and add its entry to `ECOSCOPE_WORKER_SECRETS`.

### Local dev

`apps/ecoscope/.dev.vars` (gitignored) with the default application's secret:

```
AUTH0_CLIENT_SECRET=…
SESSION_SECRET=<32+ random characters>
# AUTH_DISABLED=1   # skip the login in `pnpm dev` only (never in a build), e.g. to preview tenants with ?tenant=
```

Log in at `http://localhost:5173` with a user of the `ecoscope-default` database. A login is for one gemeente, so `?tenant=<slug>` sends you back to the login page unless `AUTH_DISABLED=1`.

## Routes: Kaart en Overzicht

`routes/layout.tsx` holds the search, the filters, the loaded woningen (`usePanden`) and the CBS buurt (`/api/buurt`), and hands them to its two views through `useEcoscope()` (outlet context): `/` (`routes/kaart.tsx`, the map) and `/overzicht` (`routes/overzicht.tsx`). The "Kaart | Overzicht" switch above them keeps `?tenant=`. Switching keeps the search and filters and loads nothing again; the map fits all woningen again when it comes back.

### Overzicht

Full instructions (shared state, data, CBS, chart style and pitfalls): [.claude/docs/ecoscope-overzicht.md](../../.claude/docs/ecoscope-overzicht.md).

Like the dashboard of a cartotheek: figures and charts over the found woningen that pass the filters (`components/Overzicht.tsx`, charts in `components/charts.tsx` with the [shadcn chart](https://ui.shadcn.com/charts) in `components/ui/chart.tsx` on Recharts; its shadcn tokens map onto the theme in `app.css`). Sums in `app/lib/overzicht.ts` count **woningen, not panden**: a pand weighs as `pand.woningen`.

- **Woningkenmerken** (`kenmerken()`): woningen, most common bouwjaar, mean gebruiksoppervlakte, woningen per bouwperiode (the cartotheek's groups), oppervlakte and woningtype.
- **Energie** (`energieOverzicht()`, `labelVerdeling()`): gas, stroom, CO₂ of all woningen and the mean EP2, from `energieVoor()` per pand (woningen without bouwjaar or oppervlakte are counted apart); mean gas and stroom per woning against the buurt's CBS figures; energielabels registered vs estimated, and the year of registration.
- **Isolatie**: per building part the share matig/slecht (status poor or fair) with a donut per state, and the panels that fit on the roofs.
- **Verbeterpakketten**: per package of the tenant the woningen it improves (saves ≥ €5 a year), total and mean investment (gross and after subsidy), yearly saving, purchase per measure, gas/stroom/CO₂ now vs after and the labels after.
- **Buurt** (`/api/buurt?lon=&lat=` → `buurtFor()` in `app/lib/buurt.server.ts`): the CBS buurt at the search point (PDOK Wijken en Buurten buurten, bbox + point-in-polygon, only within the tenant's gemeente), then its "Kerncijfers wijken en buurten" from CBS StatLine OData: `85984NED` (2024) for inwoners, huishoudens, leeftijd, opleiding, woningen, energy; `85618NED` (2023) for the mean income per inwoner. Cached a day. CBS numbers its OData keys per table (`AantalInwoners_5`): when bumping a table, check the keys in `keys` (`/DataProperties`). Secret or missing values (null or negative) are left out.
- Energiearmoede and vervoer from the cartotheek are not in yet.

## Adres + kaart

The home page has one "Zoek op adres of postcode" field and shows the woningen of that address or postcode, with its CBS wijk, on an OpenStreetMap map. **Everything stays within the tenant's gemeente** (`gemeentecode` of its municipality, `gemeentecodeOf()` in `app/tenants/gemeente.ts`): suggestions, lookups and woningen. Waddinxveen cannot search Lisse. The default tenant (dev only) has no gemeente and searches all of the Netherlands.

```
AddressCheck.tsx (combobox) ──fetch──▶ /api/address/suggest?q= ──▶ PDOK Locatieserver suggest (type adres|postcode, gemeentecode)
  choose / submit ──useFetcher.load──▶ /api/address?id= | ?q= ──▶ lookupAddress() (server)
  1. PDOK Locatieserver lookup id → weergavenaam, gemeentecode (checked), centroide_ll, wijkcode (postcode: from one of its addresses)
  2. CBS Wijken en Buurten (PDOK OGC API) wijkcode → wijknaam, gemeentenaam, MultiPolygon (WGS84)
WijkMap.tsx (Leaflet, OSM tiles) ← the found result: wijk outline, then fitted to the woningen
  once per search ──fetch──▶ /api/panden?scope=<adr-…|pcd-…> ──▶ pandenFor() (server)
  3. Locatieserver free: the scope's addresses (an adres: itself; a postcode: all, gemeentecode filter, paged per 100)
  4. BAG WFS `bag:pand` + `bag:verblijfsobject`, 3DBAG WFS over the bbox of those addresses + 30 m
     → the residential panden that hold the scope's addresses → clustered, clickable woningen
```

- `app/lib/address-lookup.ts`: `addressSearchSchema`, `locationIdSchema` (`adr-`/`pcd-` + 32 hex), `AddressResult` (`found` carries the `id` that `/api/panden` loads), `addressLookupPath()`, `addressSuggestPath()`. In dev both pass `?tenant=`.
- `app/lib/locatieserver.server.ts`: `suggest()`, `locate()` (null outside the gemeente), `addressesOf()`, `cleanQuery()` (drops Solr syntax). `app/lib/address-lookup.server.ts`: CBS wijk + in-memory cache (24 h per gemeente + id, wijk geometry per wijkcode).
- The CBS dataset is yearly; bump `cbsYear` in `packages/pdok/src/endpoints.ts` when PDOK publishes a new one (used by the wijk, the buurt and `scripts/energielabels.mjs`). A failing CBS call never fails the lookup: `wijk` is `null` and the map zooms to the address.
- Leaflet needs `window`, so `WijkMap` imports it in an effect; the server renders an empty box.
- Tiles come from `tile.openstreetmap.org` and must keep the "© OpenStreetMap contributors" attribution ([tile usage policy](https://operations.osmfoundation.org/policies/tiles/)). For heavy production traffic, switch to a tile provider with an SLA.
- `@sustainability/pdok` (`packages/pdok`, shared with Homeplan): the endpoints, `getJson()` (timeout, `Accept: application/json`), `isResidential`, `gonePand`/`goneVbo`, `roofShapes` and `latestWoz()`.

### Woningen

- **Only the searched scope, no radius**: an address shows its own pand, a postcode every pand with an address at that postcode (within the gemeente; a postcode can cross the border). The Locatieserver lists the addresses (fast, already filtered on gemeentecode). The BAG WFS could filter `verblijfsobject` on `postcode` too, but took 4–5 s per page. The WFS calls then cover only the bbox of those addresses + 30 m (`marginM`): the margin lets the panden at the edge see their neighbours for the woningtype. Panning loads nothing new.
- **Why the WFS**: PDOK's BAG OGC API (`api.pdok.nl/kadaster/bag/ogc/v2/collections/pand`) took 6–40 s for the 400 × 400 m bbox and answered 500 after 60 s in a city centre. The BAG WFS has the same panden and fields and answers in < 0.5 s; it leaves out demolished panden. It returns at most 1000 features per request and its JSON has no reliable total, so the server pages with `startIndex` until a page is empty (max 5) and dedupes by id. See "BAG WFS" in [address-lookup.md](../../.claude/docs/address-lookup.md).
- `app/lib/panden.ts` (client-safe): `Pand`, `PandenResult`, `bboxAround(points, margin)`, `classify()`, `pandenPath(scope)`.
- `app/lib/panden.server.ts`: `pandenFor(scope, gemeentecode)` (see [Filters](#filters) for the calls; null = unknown or another gemeente → 404 `invalid`), keeps panden with `woonfunctie` in `gebruiksdoel` (`isResidential` from `@sustainability/pdok`) that still stand, and caches them per gemeente + scope for a day (max 300, per isolate). `api/panden` also sends `Cache-Control: public, max-age=86400`. For fresh data: disable the browser cache and redeploy (new isolates).
- `WijkMap.tsx`: draws the woningen that `usePanden` (`app/lib/use-panden.ts`) loaded once per search in the layout ("Woningen laden…", "Woningen laden lukt nu niet" on failure, "Geen woningen op dit adres" for e.g. a shop), then fits the map to all loaded woningen. Panden draw in their own pane above the wijk (outline only). Hover thickens the outline; click calls `onSelect(pand)`, the selection is filled in the brand colour. Below zoom 18 (`outlineZoom`) the woningen show as clusters (`leaflet.markercluster`, brand-coloured count); clicking a single point selects that woning and zooms in to 18. The plugin extends the global `L`, so `loadLeaflet()` sets `window.L` before importing it. The layout keeps the selected woning (reset per search) and the map route shows it in `WoningPanel`; a selected woning is moved into view, clear of the open list and the panel (`bringIntoView`).
- **Keyboard and screen reader**: Leaflet paths cannot take focus, so `WoningLijst.tsx` lists the woningen that pass the filters (sorted by address, `Pand.adres`: the first scope address of the pand, from the Locatieserver `weergavenaam`) as buttons, folded open from "Woningenlijst" top left on the map, before the map in Tab order. Picking one selects it as a map click does, moves focus to the panel title, and closing the panel (Escape or ×) gives focus back to that button (`routes/kaart.tsx`; after a map click, back to the map). The map itself is focusable (arrows pan, + and − zoom) with a hidden hint (`aria-describedby`); clusters are buttons named "N woningen, inzoomen". Below `lg` the list hides while the panel is open.
- Test: `curl "localhost:5173/api/address/suggest?q=2742gc&tenant=waddinxveen"` → postcode `pcd-15e98b2f27481412b283fcc5dfcab6bb` (Spireaweide) first; `?q=hazelaarzoom&tenant=waddinxveen` → none (Zoetermeer).

### Filters

`/api/panden?scope=` loads the woningen of the searched address or postcode once per search; `app/lib/filters.ts` (`matches()`) filters them on the client. Three WFS calls run in parallel, each over the bbox of the scope's addresses + 30 m (`marginM`), paged per 1000:

| Filter | Source | Field |
| --- | --- | --- |
| Woningtype | BAG WFS `bag:pand` | `classify()` in `panden.ts`: the model's `classifyHomeTypes` (as Homeplan; footprints ≤ 0.3 m apart touch), mapped to the Dutch woningtypes; >1 verblijfsobject = appartement. The margin lets the panden at the edge see their neighbours |
| Bouwjaar | BAG WFS `bag:pand` | `bouwjaar` |
| Woonoppervlakte | BAG WFS `bag:verblijfsobject` | `oppervlakte` of the woonfunctie verblijfsobjecten per `pandidentificatie`; the rounded mean for an apartment building |
| Bouwlagen, daktype, hoogte | 3DBAG WFS `BAG3D:lod12` (`data.3dbag.nl/api/BAG3D/wfs`, ~0.2 s) | `b3_bouwlagen`, `b3_dak_type` (`slanted` = schuin, `*horizontal` = plat, the rest unknown), hoogte = `b3_h_max` − `b3_h_maaiveld` (m, 1 decimal; `heightOf()`), filtered in whole metres |
| Energielabel | EP-Online totaalbestand → KV (see [Energielabels](#energielabels)) | Most common registered label per pand, else estimated from `bouwjaar` |
| Label geregistreerd in | EP-Online totaalbestand → KV | `Registratiedatum` year of the pand's newest counted label (`labelJaar`). Estimated labels have none, so a set range keeps registered labels only |
| Zonnepanelen | none yet | There is no open data on installed panels. The filter shows but does nothing |

- The 3DBAG call never rejects: when it fails, those fields are `null` (and cached that way for a day). The verblijfsobject call must work: it links the addresses to their panden.
- A range left empty or all chips on = no filter, and then unknown values pass. Once a limit is set, unknown values drop out.
- Test: `curl "localhost:5173/api/panden?scope=pcd-15e98b2f27481412b283fcc5dfcab6bb&tenant=waddinxveen"` → 8 woningen (2742GC, 1977, hoek- and tussenwoningen). The Zoetermeer postcode `pcd-8104ee8c3aa49944c7f7736106240dc8` with that tenant → 404.

### Energielabels

EP-Online answers per address (with a key), too slow for a few hundred panden per search. So `pnpm energielabels` imports the monthly **totaalbestand** (≈ 240 MB zip, 1.6 GB CSV, `/api/v5/Mutatiebestand/DownloadInfo?fileType=csv`) into KV, one key per tenant (`labels:<slug>`, ~200 kB): `{ "<pand id>": { "counts": { "B": 3, "C": 1 }, "jaar": 2024 } }` (`jaar`: registration year of the newest of them). `readLabels()` still reads the older format with only the counts (no year), so the app works before the next import.

- **Only the tenant's gemeente**: `gemeentecode` in `packages/tenants/src/municipalities/<slug>.ts` → CBS gemeente boundary → BAG WFS panden whose footprint lies inside it. Not by pand-id prefix: after a herindeling (Kaag en Braassem) old panden keep the old gemeentecode. Panden over the border get an estimate.
- **Which labels**: woningen (`Gebouwklasse` W), not expired (`GeldigTot`), no permit calculations (`Status` Vergunningsaanvraag…), newest per verblijfsobject. Labels from before 2021 have no `BAGPandIDs`, so the BAG verblijfsobjecten link them to their pand. Private labels are not in the public file. `A+++++` (NTA 8800:2025) counts as A++++.
- **Per pand** (`pandLabel()`, `app/lib/energielabel.ts`): the most common registered class (the worse one on a tie); without any, an estimate from the bouwjaar (`labelGeschat`, a copy of Homeplan's `labelByYear`; keep in step). The map fills each pand in its label colour (dashed and paler when estimated), the WoningCard shows the spread for an apartment building, and the filter's "Ook geschatte labels" (off = registered labels only).
- **Server**: `labelsFor(slug)` (`energielabel.server.ts`) reads KV (cached an hour per isolate; a failure means every label is estimated); `pandenFor()` adds the labels to the cached BAG panden. In dev, `?tenant=<slug>` is passed on to `/api/panden`.
- **Run it** (monthly, after the 1st): `EP_ONLINE_API_KEY` in `apps/ecoscope/.env` (see `.env.example`), then `pnpm energielabels` (remote KV), `pnpm energielabels waddinxveen --local` (dev KV), `--file <zip>` to reuse a download, `--dry` for only `.wrangler/energielabels/<slug>.json`. Needs `unzip`. Takes about a minute.
- **Check KV**: dashboard Storage & Databases → Workers KV → `ENERGIELABELS`, or `wrangler kv key list --binding ENERGIELABELS --remote`; see "Ecoscope energielabels (KV)" in [deploy.md](../../.claude/docs/deploy.md).
- **Terms**: the EP-Online key is personal and stays out of the Worker. RVO allows indirect use of individual labels (like housing sites), not passing on (parts of) the file itself; confirm a public map with RVO (beheer-eponline@rvo.nl) before going live.

