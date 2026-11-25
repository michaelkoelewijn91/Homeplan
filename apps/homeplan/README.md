# Homeplan — whitelabel rekentool

Woningscan waarmee bewoners in zes stappen zien hoe hun woning ervoor staat, welk verbeterpakket past en wat dat kost en oplevert: adres, woning, huishouden, woningscore, verbeterpakket en vervolgstappen. Isolatie, installaties, zonnepanelen, batterij, warmtepomp en thuis laden zijn maatregelen binnen een pakket. De tool is whitelabel: één deployment bedient meerdere gemeenten, elk met een eigen huisstijl, eigen teksten, eigen pakketten, eigen regelingen en eigen rekenwaarden.

Flow, rekenmodel, ISDE-regels en bronnen: [.claude/docs/home-scan.md](../../.claude/docs/home-scan.md).

## Aan de slag

Deze app staat in de monorepo onder `apps/homeplan`. Installeer vanuit de root (`pnpm install`) en draai de commando's hieronder in `apps/homeplan`, of vanuit de root met `pnpm --filter homeplan <script>`.

```bash
pnpm install          # in de root van de repo
pnpm dev              # http://localhost:5173
pnpm build && pnpm start
pnpm typecheck
pnpm lint
pnpm test             # alle tests
pnpm tenants:check    # alleen de gemeente-configs controleren
pnpm --filter @sustainability/tenants test   # gedeelde gemeentegegevens (assets, contrast)
```

Gebruik altijd `pnpm`, nooit `npm` of `yarn`.

## Hoe tenants werken

Een **tenant** is één klant, meestal een gemeente. "Homeplan" zelf is de **standaard-tenant** ([app/tenants/default.ts](app/tenants/default.ts)). Een gemeente bestaat uit twee bestanden die alleen beschrijven wat afwijkt van die standaard: de gedeelde gegevens (ook voor Ecoscope) in `packages/tenants/src/municipalities/<slug>.ts` en de Homeplan-instellingen in `app/tenants/configs/<slug>.ts`. De rest erft ze automatisch.

Per request kiest de server welke tenant het is, op basis van de hostnaam. Componenten weten niet welke gemeente ze tonen. Ze gebruiken alleen thema-kleuren (`bg-brand`, `text-ink`, …) en de hooks `useTenant()` en `usePlanModel()`.

```
app/tenants/
  schema.ts            Homeplan-velden (stappen, pakketten, calc, regelingen) bovenop de gedeelde basis
  default.ts           de basis (Homeplan)
  define.ts            defineTenant(): voegt een override samen met de basis en valideert
  registry.ts          lijst van alle tenants
  resolve.server.ts    kiest de tenant per request
  context.tsx          useTenant(), usePlanModel()
  configs/             één bestand per gemeente
    kaag-en-braassem.ts  echte gemeente, gebruik als voorbeeld
```

Het gedeelde pakket `@sustainability/tenants` (`packages/tenants/` in de root van de repo) bevat de tenant-kern én de gegevens per gemeente die Homeplan en Ecoscope delen: logo, favicon, kleuren, fonts, energieloket, footer- en privacylinks (`src/municipalities/<slug>.ts`, assets in `assets/<slug>/`, geserveerd op `/tenants/<slug>/`). `app/tenants/configs/<slug>.ts` bevat alleen de Homeplan-instellingen.

### Welke tenant krijg je?

De server kijkt in deze volgorde:

1. **`TENANT=<slug>`** (env): forceert één tenant. Handig voor een deploy met maar één gemeente, of voor een statische export.
2. **`?tenant=<slug>`**: alleen in development. Voorbeeld: `http://localhost:5173/?tenant=kaag-en-braassem`. Je kunt ook `http://kaag-en-braassem.localhost:5173` gebruiken.
3. **Hostnaam**: eerst de `hosts` van alle tenants, daarna `<slug>.<BASE_DOMAIN>` (bijv. `kaag-en-braassem.homeplan.nl`; het kale domein en `www.` geven de standaard-tenant). De poort wordt genegeerd. `x-forwarded-host` telt alleen met `TRUST_FORWARDED_HOST=1`.
4. **Onbekende host**:
   - Is `DEFAULT_TENANT=<slug>` gezet, dan krijg je die tenant.
   - In development krijg je de standaard-tenant.
   - In productie krijg je een **404**.

## Een gemeente toevoegen

1. **Gedeeld** (Homeplan én Ecoscope): kopieer `packages/tenants/src/municipalities/kaag-en-braassem.ts` (repo-root) naar `<slug>.ts`: naam, logo, favicon, kleuren, fonts, energieloket (`help`), footer en privacylinks. Zet hem in de lijst in `municipalities/index.ts`.
2. Zet logo en favicon in `packages/tenants/assets/<slug>/`. Verwijs ernaar als `/tenants/<slug>/logo.svg`; de `tenantAssets()`-plugin in `vite.config.ts` serveert ze daar.
3. **Homeplan**: kopieer [app/tenants/configs/kaag-en-braassem.ts](app/tenants/configs/kaag-en-braassem.ts) naar `app/tenants/configs/<slug>.ts` (zelfde `slug`). Vul `hosts`, `brand.name`, `meta`, `theme.houseColor` en `copy.homeIntro` in, en daarnaast alleen wat afwijkt (regelingen, pakketten, rekenwaarden).
4. Voeg de tenant toe aan de `tenants`-lijst in [app/tenants/registry.ts](app/tenants/registry.ts). Ecoscope hoeft niets: die maakt zelf een tenant per gedeelde gemeente.
5. Draai `pnpm test` in de root (gedeelde gegevens én `tenants:check`).
6. Bekijk het resultaat lokaal via `http://localhost:5173/?tenant=<slug>`.
7. Zolang er geen eigen domein is: geef de gemeente een eigen Worker op `<slug>.<account>.workers.dev` (`env`-blok met `"name": "<slug>"` in `wrangler.jsonc`, script `deploy:<slug>`, zie [deploy.md](../../.claude/docs/deploy.md#managing-the-workers-how-to)). Met een eigen domein staat de gemeente na een deploy direct op `<slug>.<BASE_DOMAIN>`. Een eigen domein van de gemeente (bijv. `verduurzamen.gemeente.nl`) moet in `hosts` staan en via Cloudflare for SaaS naar ons wijzen.

Minimaal voorbeeld, gedeeld (`packages/tenants/src/municipalities/voorbeeldstad.ts`):

```ts
import type { Municipality } from "../municipality";

export const voorbeeldstad: Municipality = {
  slug: "voorbeeldstad",
  name: "Voorbeeldstad",
  brand: { logo: { src: "/tenants/voorbeeldstad/logo.svg", alt: "Gemeente Voorbeeldstad", height: 36 }, favicon: "/tenants/voorbeeldstad/favicon.svg" },
  theme: { colors: { brand: "#0b5fa5", accent: "#ffc93c" }, fonts: { sans: "Arial, sans-serif", display: "Arial, sans-serif", stylesheet: null } },
  copy: {},
};
```

en Homeplan (`app/tenants/configs/voorbeeldstad.ts`):

```ts
import { defineTenant } from "../define";

export default defineTenant({
  slug: "voorbeeldstad",
  hosts: ["verduurzamen.voorbeeldstad.nl"],
  brand: { name: "Energiecheck Voorbeeldstad" },
});
```

`defineTenant` voegt samen in drie lagen: de standaard-tenant, dan de gedeelde gemeente met dezelfde `slug`, dan het Homeplan-bestand. Objecten worden diep gemerged. Lijsten (`hosts`, `steps`, `packages`, `schemes`, footer-`links`) vervangen de standaard in zijn geheel.

## Wat je per gemeente kunt instellen

**Gedeeld** = in `packages/tenants/src/municipalities/<slug>.ts` (ook Ecoscope), de rest in `app/tenants/configs/<slug>.ts`.

| Onderdeel | Velden | Toelichting |
| --- | --- | --- |
| **Merk** | `brand.name`, `logo` (gedeeld), `showName`, `favicon` (gedeeld), `poweredBy` | `logo: null` toont het ingebouwde huisje. `poweredBy` zet "Mogelijk gemaakt door Homeplan" in de footer. |
| **Meta** | `meta.title`, `description`, `ogImage` | Paginatitel en deelafbeelding. |
| **Kleuren** | `theme.colors` (gedeeld), `theme.houseColor` | 12 basiskleuren, zie hieronder. `houseColor` is de kleur van je eigen huis in de 3D-scène. |
| **Fonts** (gedeeld) | `theme.fonts.sans`, `display`, `stylesheet` | `stylesheet` is een Google Fonts-URL, een zelf-gehost CSS-bestand onder `/tenants/<slug>/`, of `null` voor systeemfonts. |
| **Teksten** | `copy.homeIntro`, `wozHint`, `disclaimer`; gedeeld: `help`, `footer`, `consent` | `help` is een kaart bij de vervolgstappen, bijv. voor het Energieloket. `disclaimer` wordt achter de standaardtekst gezet. |
| **Energiemaatregelen** | `steps` | Welke energiemaatregelen beschikbaar zijn: `solar`, `battery`, `heatPump`, `ev`. De zes scanstappen staan altijd aan. De batterij vereist zonnepanelen. |
| **Pakketten** | `packages` | Verbeterpakketten met `required`, `optional` en `recommendWhen`. De lijst vervangt de standaard en mag geen maatregel noemen die in `steps` uit staat. |
| **Rekenwaarden** | `calc` | Elk getal uit [app/config/calculation.ts](app/config/calculation.ts) kan overschreven worden, ook de startprijzen voor stroom en gas (`calc.prices`). |
| **Startwaarden** | `inputDefaults` | Waarmee het formulier begint, bijv. `{ type: "corner", woz: 350_000 }`. |
| **Regelingen** | `schemes` | Gemeentelijke subsidies en leningen, zie hieronder. |

### Kleuren

| Token | Gebruik |
| --- | --- |
| `ink` | Tekst, primaire knop, het donkere live-paneel. Moet donker zijn. |
| `brand` / `brandContrast` | Merkkleur (voortgang, links, actieve stap) en de tekst die erop staat. |
| `accent` / `accentContrast` | Accent op donker (grote bedragen, badges, highlight in het 3D-huis) en de tekst die erop staat. |
| `surface` | Paginaachtergrond. |
| `line`, `muted` | Randen en secundaire tekst. |
| `danger` | Foutmeldingen. |
| `notice`, `noticeLine`, `noticeInk` | Waarschuwingsblokken. |

Hover-, rand- en paneeltinten worden automatisch afgeleid in [app/app.css](app/app.css). Die hoef je dus niet op te geven. `pnpm tenants:check` en de tests van het gedeelde pakket controleren of de belangrijkste kleurparen het contrast van WCAG AA (4,5:1) halen. De standaardkleuren staan in `defaultTheme` (`packages/tenants/src/theme.ts`).

### Lokale regelingen

```ts
schemes: [
  {
    id: "subsidie-warmtepomp",
    kind: "subsidy",                 // "subsidy" of "loan"
    name: "Subsidie warmtepomp",
    description: "Aanvulling op de ISDE.",
    url: "https://…",
    appliesTo: "hp",                 // een maatregel uit app/forms/building.ts, of "any"
    amount: { type: "fixed", value: 750 },
    // of: { type: "percentage", value: 15, max: 600 }   (max: null = geen plafond)
  },
],
```

- Een **subsidy** gaat van de investering van de bijbehorende maatregel af. Daardoor dalen ook de netto investering en de terugverdientijd.
  - `appliesTo: "any"` rekent over het totaal dat overblijft na de subsidies per maatregel.
  - Een subsidie is nooit hoger dan de investering.
  - Een subsidie telt alleen mee als de maatregel in het plan zit.
- Een **loan** wordt alleen als informatie getoond en verandert de berekening niet.
- De landelijke ISDE-subsidie staat in `calc.heatPump` en `calc.measures`.

## Regels voor ontwikkelaars

- **Geen losse kleuren.** Gebruik altijd thema-tokens. ESLint keurt `[#hex]` en `rgba(` in `.tsx` af. De enige uitzondering zijn de officiële kleuren van het EU-energielabel.
- **Rekengetallen staan in `defaultCalc`.** Lees ze in componenten via `usePlanModel().calc` en importeer ze nooit direct.
- **Geen `if (tenant.slug === …)`.** Moet iets per gemeente verschillen, voeg dan een veld toe aan [schema.ts](app/tenants/schema.ts) en geef het een standaardwaarde in [default.ts](app/tenants/default.ts). Hebben alle apps het nodig, dan hoort het in het gedeelde schema (`packages/tenants/src/schema.ts`).
- **Een tenant moet serialiseerbaar blijven** (geen functies). Hij gaat van de root-loader naar de client.

## Deployen (Cloudflare Workers)

Eén Worker bedient alle gemeenten, elk op een eigen subdomein. Eenmalige inrichting, env-variabelen en lokale checks: [.claude/docs/deploy.md](../../.claude/docs/deploy.md).

```bash
pnpm wrangler login
pnpm wrangler secret put EP_ONLINE_API_KEY
pnpm run deploy
```

Zolang er geen eigen domein is, krijgt elke gemeente een eigen Worker op `<slug>.<account>.workers.dev`: `pnpm deploy:<slug>` of `pnpm deploy:all`.

## Demo als Artifact publiceren

```bash
pnpm build
node .claude/skills/publish-artifact/scripts/export-static.mjs <map> --tenant kaag-en-braassem
```

Zonder `--tenant` wordt de standaard-tenant geëxporteerd. Zie [.claude/skills/publish-artifact/SKILL.md](../../.claude/skills/publish-artifact/SKILL.md).
