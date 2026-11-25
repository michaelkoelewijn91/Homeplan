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
WijkMap.tsx (Leaflet, OSM tiles) ← the found result: wijk outline in the brand colour + a marker on the address
```

- `app/lib/address-lookup.ts`: `addressQuerySchema` (client + server validation), `AddressResult`, `addressLookupPath()`.
- `app/lib/address-lookup.server.ts`: the Locatieserver part is a trimmed copy of Homeplan's lookup (apps don't import from each other); keep both in step. In-memory cache: 24 h per address, wijk geometry per wijkcode.
- The CBS dataset is yearly (`wijken-en-buurten-2025`); bump the year in `wijkenApi` when PDOK publishes a new one. A failing CBS call never fails the lookup: `wijk` is `null` and the map zooms to the address.
- Leaflet needs `window`, so `WijkMap` imports it in an effect; the server renders an empty box.
- Tiles come from `tile.openstreetmap.org` and must keep the "© OpenStreetMap contributors" attribution ([tile usage policy](https://operations.osmfoundation.org/policies/tiles/)). For heavy production traffic, switch to a tile provider with an SLA.
- Test: `curl "localhost:5173/api/address?postcode=2719HV&houseNumber=4&houseNumberAddition="` → wijk `WK063710` Rokkeveen (Zoetermeer). `8224JW 1X` → not-found with additions A, B.
