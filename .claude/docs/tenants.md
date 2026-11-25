# Tenants (whitelabel per municipality)

Each app (Homeplan, Ecoscope) is one deployment serving many municipalities. "Homeplan" is just Homeplan's **default tenant**; every municipality is a partial override on top of it, partly shared between the apps (see below). Components never check which tenant they render; they read semantic theme tokens and `useTenant()` / `usePlanModel()`.

## Where things live

The shared package **`@sustainability/tenants`** (`packages/tenants/`, repo root) holds the tenant core **and the municipality data both apps share**: logo, favicon, theme colours and fonts, energy-desk help, footer and consent links, plus their assets. Homeplan and Ecoscope each extend it with their own fields. `defineTenant` merges three layers: the app's default tenant → the shared municipality with the same slug → the app's own tenant file.

| Shared (package `municipalities/<slug>.ts`) | Per app (`app/tenants/configs/<slug>.ts`) |
| --- | --- |
| `name`, `brand.logo`, `brand.favicon`, `theme.colors`, `theme.fonts`, `copy.help`, `copy.footer`, `copy.consent`; assets in `packages/tenants/assets/<slug>/` | `hosts`, `locales`, `brand.name` / `showName` / `poweredBy`, `meta`, Homeplan's `theme.houseColor`, `copy.homeIntro` / `wozHint` / `disclaimer`, `steps`, `packages`, `calc`, `inputDefaults`, `schemes` |

| File | Role |
| --- | --- |
| `packages/tenants/src/municipalities/<slug>.ts` | Shared municipality data (`Municipality` type in `municipality.ts`); listed in `municipalities/index.ts` |
| `packages/tenants/assets/<slug>/` | Logo, favicon, self-hosted fonts. Served at `/tenants/<slug>/…` by the `tenantAssets()` Vite plugin (`@sustainability/tenants/vite`) in dev and emitted into each app's client build |
| `packages/tenants/src/schema.ts` | Shared primitives (`hex`, `url`, `text`, `requiredText`, `link`), `themeSchema`, `copySchema` and `baseTenantSchema` / `BaseTenant`: slug, hosts, locales, brand, meta, theme (colours, fonts), copy (help, footer, consent). `TenantOverride<T>` |
| `packages/tenants/src/theme.ts` | `defaultTheme` (platform colours and fonts) and `themeCss()` |
| `packages/tenants/src/define.ts` | `deepMerge` (arrays replace) and `createDefineTenant(schema, base, extraIssues)` (merges the shared municipality by slug) |
| `packages/tenants/src/registry.ts` | `createRegistry(tenants)`: by slug / by host, duplicate check, `forHost(host, baseDomain)` |
| `packages/tenants/src/resolve.ts` | `resolveTenant(request, registry, options)`: forced / dev param / host / fallback; returns `null` when not found. No env access: the app passes the values |
| `packages/tenants/src/translations.ts`, `i18n.ts` | `missingTranslations(tenant, extraTexts)`, `locales` + `localized` text helpers |
| `app/tenants/schema.ts` | Homeplan `tenantSchema` = `baseTenantSchema.extend({ theme: + houseColor, copy: + homeIntro/wozHint/disclaimer, steps, packages, calc, inputDefaults, schemes })` + refinements; `Tenant` / `TenantOverride` |
| `app/tenants/default.ts` | The base product. New config keys get their default here |
| `app/tenants/define.ts` | `defineTenant(override)` (package factory + calc number check), `invalidCalcNumbers` |
| `app/tenants/configs/<slug>.ts` | Homeplan settings per municipality, on top of the shared data (`kaag-en-braassem.ts` is the reference example) |
| `app/tenants/registry.ts` | List of all tenants (`createRegistry`) |
| `app/tenants/resolve.server.ts` | Picks the tenant per request from env (used by the `root.tsx` loader); 404 when not found |
| `app/tenants/context.tsx` | `useTenant()`, `usePlanModel()`, re-exports `themeCss()` |
| `apps/ecoscope/app/tenants/` | Ecoscope: base schema only; `registry.ts` makes one tenant per shared municipality automatically |

`app/i18n/config.ts` and `app/i18n/localized.ts` re-export the shared locale and text helpers, so `~/i18n/*` imports keep working. A field every app needs goes in the package's `baseTenantShape` (and its value per municipality in `municipalities/<slug>.ts`); a Homeplan-only field goes in `app/tenants/schema.ts`. After changing the package run `pnpm test` / `pnpm typecheck` from the repo root (both the package and the apps).

## Tenant resolution (per request)

1. `TENANT=<slug>` env forces one tenant (single-tenant deploy, static export).
2. Dev only: `?tenant=<slug>` (e.g. `http://localhost:5173/?tenant=kaag-en-braassem`), or use `http://kaag-en-braassem.localhost:5173`.
3. Hostname (URL host, port stripped; `x-forwarded-host` only with `TRUST_FORWARDED_HOST=1`) matched against `hosts`, then `<slug>.<BASE_DOMAIN>` (apex/`www` = default). See [deploy.md](deploy.md).
4. Unknown host: `DEFAULT_TENANT=<slug>` if set; default tenant in dev; otherwise **404**.

## Adding a municipality

Step-by-step from a municipality's website (huisstijl, logo, regelingen): the [add-tenant skill](../skills/add-tenant/SKILL.md).

1. Shared data: copy `packages/tenants/src/municipalities/kaag-en-braassem.ts` to `<slug>.ts` (logo, favicon, colours, fonts, help, footer, consent) and list it in `municipalities/index.ts`. Ecoscope picks it up automatically.
2. Put assets in `packages/tenants/assets/<slug>/` and reference them as `/tenants/<slug>/…`.
3. Homeplan: copy `app/tenants/configs/kaag-en-braassem.ts` to `app/tenants/configs/<slug>.ts`; set `slug`, `hosts`, `brand.name`, `meta`, `houseColor`, intro and schemes. Only specify what differs.
4. Add it to the `tenants` array in `app/tenants/registry.ts`.
5. Run `pnpm test` from the repo root (package: assets, WCAG contrast; Homeplan `tenants:check`: schema, calc numbers ≥ 0, assets exist, unique hosts/slugs, WCAG AA contrast of the colour pairs).
6. Preview with `?tenant=<slug>` in dev, in Homeplan and Ecoscope.
7. Until there is a domain: add an `env.<slug>` block with `"name": "<slug>"` in `wrangler.jsonc`, a `deploy:<slug>` script (also in `deploy:all`), run `pnpm cf-typegen`, then `pnpm deploy:<slug>` and the EP-Online secret. Exact steps: [add-tenant skill](../skills/add-tenant/SKILL.md) step 4 and [deploy.md](deploy.md#managing-the-workers-how-to).

## What a tenant can change

- **Brand**: name, logo (`null` = built-in house mark), favicon, "Mogelijk gemaakt door Homeplan". Logo and favicon are shared (package).
- **Theme**: 12 base colours + font families + font stylesheet (shared, package) + `houseColor` (Homeplan) (the user's home in the 3D scene; a soft pastel). Shades (hover, borders, dark panel) are derived in `app/app.css` with `color-mix()`, so a tenant never supplies them. `ink` must stay dark (white text and the live-estimate panel sit on it).
- **Copy**: help CTA (e.g. energy desk), footer text and links, consent links (shared, package); first-step intro, WOZ hint, extra disclaimer (Homeplan). Generic UI text lives in `app/i18n/messages/`, not in the tenant ([i18n.md](i18n.md)).
- **Languages**: `locales` (default `["nl", "en"]`; Dutch is required). Every tenant text (brand, meta, copy, schemes, packages) is a plain string (Dutch) or `{ nl, en }`; a missing English text shows the Dutch one. `pnpm tenants:check` lists missing translations as a warning.
- **Energy measures**: `steps` lists the energy measures that are on (`solar`, `battery`, `heatPump`, `ev`). The six scan steps (`address`, `confirm`, `household`, `score`, `package`, `actions`) are always shown. Battery needs solar. A switched-off measure is pinned to "not in plan" (`createPlanModel` in `app/forms/home-plan.ts`).
- **Packages**: `packages` lists the improvement packages (`required`, `optional`, declarative `recommendWhen`; see `app/forms/building.ts`). The array replaces the default, and a package may not name a measure that is off in `steps`. The first package whose rule matches is recommended, otherwise the first package.
- **Calc**: any number in `app/config/calculation.ts` (`defaultCalc`), including starting energy prices.
- **inputDefaults**: starting form values (home type, WOZ…).
- **Schemes**: municipal subsidies (fixed or capped percentage, per measure or on the total) are deducted from the investment and payback; loans are shown as information only. `appliesTo` is any measure key from `app/forms/building.ts`, or `any`. National ISDE is in `calc.heatPump` and `calc.measures`; its rules are in [home-scan.md](home-scan.md).

## Rules when changing code

- Colours: use theme tokens only (`bg-brand`, `text-muted-strong`, …). ESLint fails on `[#hex]` / `rgba(` in `.tsx`. The EU energy-label colours are the one deliberate exception.
- Numbers used in the calculation belong in `defaultCalc`, read through `usePlanModel().calc`, never imported statically in components.
- Components never branch on the tenant (`if (tenant.slug === …)` is forbidden). They read `useTenant()` (brand, copy, theme) and `usePlanModel()` (calc, steps, defaults, calculation, packages, schemes). Anything that must differ per municipality becomes a field: in the package (`baseTenantShape`, value in `municipalities/<slug>.ts`, default in `defaultTheme` or each app's `default.ts`) when every app needs it, otherwise in the app's `app/tenants/schema.ts` with its default in `default.ts`. Tenant-specific text goes in `copy`.
- Steps have fixed ids and positions (`allSteps` in `app/forms/home-plan.ts`), and the 3D scene uses that index. See [home-scan.md](home-scan.md) for the flow.
- Everything in a tenant must stay serializable: it travels from the root loader to the client.
- After changing tenants, municipalities or a schema: `pnpm test`, `pnpm typecheck`, `pnpm lint` from the repo root (runs the package and both apps; Homeplan's `pnpm tenants:check` is part of its `test`). Human-facing docs: [README](../../README.md).
