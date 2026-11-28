# Ecoscope: Overzicht (`/overzicht`)

All paths here are relative to `apps/ecoscope`. The Overzicht is the dashboard view next to the map, modelled on the "Dashboard" of the SmartTwin cartotheek (e.g. `cartotheek-waddinxveen.smarttwin.nl/cartotheek/consult/dashboard?q=2742CG`): figures and charts over every woning of the searched address or postcode. The name "Overzicht" was chosen on purpose; don't rename it to "Dashboard". The user-facing text is Dutch only, like the rest of Ecoscope.

Reference check: postcode **2742CG** (tenant `waddinxveen`) gives 14 woningen, most common bouwjaar 1965, mean 118 m², 10 tussenwoningen and 4 hoekwoningen, and buurt Groenswaard 1 with an income of € 33.600. That matches SmartTwin, so use it to verify changes.

## Routes and shared state

```
routes.ts
  layout("routes/layout.tsx", [
    index("routes/kaart.tsx"),               /            map + WoningPanel
    route("overzicht", "routes/overzicht.tsx"),  /overzicht   components/Overzicht.tsx
  ])
  route("api/buurt", "routes/api.buurt.ts")   CBS key figures of the buurt at a point
```

- `routes/layout.tsx` owns everything both views share and passes it through `<Outlet context>`. Children read it with `useEcoscope()` (`EcoscopeContext`):
  - `found` (the search)
  - `panden` (the `usePanden` state)
  - `shown` (the loaded panden that pass the filters)
  - `filters`
  - `buurt` (the `BuurtState`)
  - `selected` / `setSelected`
- The layout also holds the aside (search, filters, footer) and the **Kaart | Overzicht** switch. The switch is a pair of `NavLink`s that keeps `location.search`, so `?tenant=` survives in dev.
- **Load once per search, in the layout.** `lib/use-panden.ts` fetches `/api/panden`. The buurt is loaded by a `useFetcher` in the layout. Switching views must not fetch again; check the network tab.
  - Don't move a fetch into a child route: it unmounts on every switch.
  - Don't keep data in a `useFetcher({ key })` inside a child either: React Router drops an idle fetcher's data when its component unmounts.
- `WijkMap` no longer fetches. It takes `panden: PandenState` and remounts on every switch, then fits all woningen again. The previous zoom is not kept.
- The filter count ("x van y woningen") and `availableFilters` are computed in the layout, from `panden`.

## Data: `lib/overzicht.ts` (pure, tested in `overzicht.test.ts`)

**Count woningen, not panden.** A pand weighs as `pand.woningen`, so an apartment building counts as its apartments. This matches SmartTwin.

- `kenmerken(panden)`: woningen, panden, the most common bouwjaar (earliest on a tie) and the mean oppervlakte. It also groups the woningen by:
  - bouwperiode, using SmartTwin's groups (voor 1965, 1965–1974, …, 2021–heden)
  - oppervlakte
  - woningtype

  A group "Onbekend" appears only when some value is missing.
- `labelVerdeling(panden)`: per label, how many woningen are registered (`pand.labels`) and how many are estimated (`labelGeschat`). Also `zonder` (the unregistered rest of an apartment building, or no label at all) and registered woningen per `labelJaar`.
- `energieOverzicht(panden, planModelFor(slug))`: runs `energieVoor()` (`lib/energie.ts`, the Homeplan home scan model) per pand.
  - Totals for gas, stroom and CO₂, plus the mean EP2.
  - `bouwdelen`: woningen per state for schuin dak, plat dak, gevel, vloer and glas (`glasBeneden`). `matig` counts the states with status poor or fair.
  - `panelen`: panels that fit on the roofs.
  - `scenarios`: per package, see below.
  - A woning without bouwjaar or oppervlakte counts in `onbekend` and is left out of these totals.
- Scenarios. A woning "improves" when the package saves at least €5 a year (`minBesparing`). Per package:
  - `mogelijk`: woningen that improve; `behaald`: woningen that already have it all
  - `investering`, `subsidie`, `netto`, `besparing`: over the woningen that improve
  - `perMaatregel`: from `EnergieScenario.aankoop`, the purchase per measure taken from `@sustainability/model` `plan.measures[].purchase`
  - `na`: totals after the package (woningen that don't improve stay unchanged), and the labels after
- Everything runs client-side in `useMemo` on `shown`, so the Overzicht follows the filters.

## Buurt: `lib/buurt.ts`, `lib/buurt.server.ts`, `routes/api.buurt.ts`

- `GET /api/buurt?lon=&lat=` (dev: `&tenant=`) returns a `BuurtResult`. The point is `found.point` (the address, or the centre of the postcode), so a postcode that crosses buurten shows the buurt of that point.
- Steps:
  1. PDOK Wijken en Buurten `buurten` (`cbsItems("buurten")`, edition `cbsYear` in `@sustainability/pdok`): a tiny bbox around the point, then `containsPoint()` (ray casting) to find the buurt. Its `gemeentecode` must be `GM<tenant gemeentecode>`; otherwise the answer is `none`.
  2. CBS StatLine OData `85984NED` ("Kerncijfers wijken en buurten 2024") on `WijkenEnBuurten eq '<buurtcode>'`: inwoners, leeftijd, huishoudens, opleiding, arbeidsparticipatie, woningen (voorraad, WOZ, koop/huur), energy (mean stroom levering and gas per woning, % zonnestroom, % aardgasvrij), auto's.
  3. `85618NED` (2023) for `GemiddeldInkomenPerInwoner_81`, because CBS publishes income a year later. If this call fails, `inkomen` is null and the rest still shows.
- **CBS numbers its OData keys per table** (`AantalInwoners_5`, `GemiddeldInkomenPerInwoner_81`). When moving to a newer table, look the keys up again with `https://opendata.cbs.nl/ODataApi/odata/<table>/DataProperties` and update `keys` / `inkomenTable`. The rest of the PDOK data is still the 2025 edition.
- CBS values: null (secret) or negative sentinels become `null` (`cbsNumber`), and the UI leaves that field out. WOZ and income come in thousands, and `toBuurt` turns them into euros.
- Results are cached per point for a day. The route sends `Cache-Control: public, max-age=86400`.
- Energiearmoede (TNO) and vervoer from the cartotheek are not in yet.

## UI: `components/Overzicht.tsx`

- Sections, with a sticky section nav on the left (horizontal chips on mobile):
  - **Woningkenmerken**
  - **Energie**: totals, mean per woning compared with the buurt, energielabel, registratiejaar
  - **Isolatie en installaties**: a donut per building part, plus zonnepanelen
  - **Verbeterpakketten**: chips to pick one package
  - **Buurt <naam>**
  - A sources footer
- Empty states: no search, loading, error, no woningen, and "no woningen that pass the filters".
- Text says plainly what is an estimate: energy, bouwdelen and packages come from the Energiecheck model, not from inspection.

## Charts: shadcn charts

The charts follow https://ui.shadcn.com/charts and use the shadcn chart component on Recharts. **Keep them in line with those examples** (the user asked for this explicitly).

- `components/ui/chart.tsx` is shadcn's `chart` from the registry (`https://ui.shadcn.com/r/styles/new-york-v4/chart.json`), copied the shadcn way. It has two local changes:
  - `cn` comes from `~/lib/utils`.
  - The tooltip-cursor fills use `fill-surface`, because Ecoscope's `muted` is a text colour, not shadcn's light fill.

  Dependencies: `recharts` (^3.8, the version shadcn names), `clsx`, `tailwind-merge`. There is no shadcn CLI or `components.json`. shadcn's chart is the same for its Radix, Base UI and React Aria variants: it uses only React and Recharts, no UI primitives. For other shadcn components, take the Radix variant on `radix-ui` (as Homeplan does, see [styling-and-ui.md](styling-and-ui.md)).
- `components/charts.tsx` wraps the chart in components named after the shadcn example each one follows:

  | Component | shadcn example | Used for |
  | --- | --- | --- |
  | `Card` (title, note = description, `footer`) | shadcn Card | every chart |
  | `Stat` | header stats of "Bar Chart - Interactive" | key figures |
  | `HBars` | "Bar Chart - Horizontal" (+ value labels) | categories; `extra` stacks a paler part (estimated labels) |
  | `AreaTrend` | "Area Chart - Gradient" | ordered series: bouwperiode, registratiejaar (`perJaar()` fills missing years with 0) |
  | `Donut` | "Pie Chart - Donut with Text" | states per building part, huishoudens |
  | `Compare` + `CompareTrend` | "Bar Chart - Label" + the footer's trend line | now vs after a package |

- **Colours.**
  - Series use shadcn's chart palette, the "blue" theme: `chart(1…5)` → `--color-chart-1…5`, light to dark. The default bar colour is `chart(2)`.
  - **Energielabels keep the EU label colours** (`labelToken` in `components/label-style.ts`).
  - Building-part states go from lighter (worse) to darker (better).
  - Don't use the tenant's brand colour in charts.
- **Values stand at the bars** (the user's choice, so the charts read without hover), with light grid lines and muted axes. The shadcn tooltip shows on hover.
- The shadcn tokens the chart reads (`background`, `foreground`, `border`, `muted-foreground`) map onto the Ecoscope theme inside `@theme` in `app/app.css`. Ecoscope is light only; the shadcn site may show in dark mode.

### Pitfalls (each one happened)

- **Tailwind 4 `@theme` drops tokens that no utility class uses.** `--color-chart-*` is only read from inline styles, so it lives in a plain `:root {}` block in `app.css`. Inside `@theme` the bars came out black.
- **Recharts value labels wrap to the bar's width** and get cut off at the top. `valueLabel()` draws them as one-line SVG `<text>`, from a pre-formatted data field (`labelWaarde`, `labelExtra`, `label`). An empty string draws nothing.
- **`LabelList` on a stacked bar: never rely on `index`.** Zero-width entries are skipped, so the index shifts. Put the text in the data per bar instead.
- **Donut centre text:**
  - `dominant-baseline` doesn't carry over to a `<tspan>` in Chrome, so use two separate `<text>` elements, each with `dominantBaseline="central"`.
  - The legend must sit **outside** the `ChartContainer` (a plain list below it). Recharts centres the `Label` on the whole chart, so a legend inside shifts the ring up and away from the text.
  - The radii are percentages (`innerRadius="62%"`, `outerRadius="92%"`), so a narrow card never cuts the ring.
- Category axis width: `HBars` estimates it from the longest name (7.4 px per character + 14). Recharts cuts off or wraps ticks that don't fit.
- Animations stay on, as in shadcn. Labels appear once the animation is done, so wait about 2 s before a screenshot.
