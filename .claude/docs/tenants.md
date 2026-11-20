# Tenants (whitelabel per municipality)

The app is one deployment serving many municipalities. "Homeplan" is just the **default tenant**; every municipality is a partial override on top of it. Components never check which tenant they render; they read semantic theme tokens and `useTenant()` / `usePlanModel()`.

## Where things live

| File | Role |
| --- | --- |
| `app/tenants/schema.ts` | Zod `tenantSchema` + `Tenant` / `TenantOverride` types: brand, meta, theme, copy, steps, calc, inputDefaults, schemes |
| `app/tenants/default.ts` | The base product. New config keys get their default here |
| `app/tenants/define.ts` | `defineTenant(override)`: deep merge over default (arrays replace) + validation |
| `app/tenants/<slug>.ts` | One file per municipality (`kaag-en-braassem.ts` is the reference example) |
| `app/tenants/registry.ts` | List of all tenants; host → tenant lookup |
| `app/tenants/resolve.server.ts` | Picks the tenant per request (used by the `root.tsx` loader) |
| `app/tenants/context.tsx` | `useTenant()`, `usePlanModel()`, `themeCss()` |
| `public/tenants/<slug>/` | Logo, favicon, og-image, self-hosted fonts |

## Tenant resolution (per request)

1. `TENANT=<slug>` env forces one tenant (single-tenant deploy, static export).
2. Dev only: `?tenant=<slug>` (e.g. `http://localhost:5173/?tenant=kaag-en-braassem`), or use `http://kaag-en-braassem.localhost:5173`.
3. Hostname (URL host, port stripped; `x-forwarded-host` only with `TRUST_FORWARDED_HOST=1`) matched against `hosts`, then `<slug>.<BASE_DOMAIN>` (apex/`www` = default). See [deploy.md](deploy.md).
4. Unknown host: `DEFAULT_TENANT=<slug>` if set; default tenant in dev; otherwise **404**.

## Adding a municipality

Step-by-step from a municipality's website (huisstijl, logo, regelingen): the [add-tenant skill](../skills/add-tenant/SKILL.md).

1. Copy `app/tenants/kaag-en-braassem.ts` to `app/tenants/<slug>.ts`; set `slug`, `hosts`, `brand.name`. Only specify what differs from the default.
2. Put assets in `public/tenants/<slug>/` and reference them as `/tenants/<slug>/…`.
3. Add it to the `tenants` array in `app/tenants/registry.ts`.
4. Run `pnpm tenants:check`: schema, calc numbers ≥ 0, assets exist, unique hosts/slugs, WCAG AA contrast of the colour pairs.
5. Preview with `?tenant=<slug>` in dev.
6. Until there is a domain: add an `env.<slug>` block with `"name": "<slug>"` in `wrangler.jsonc`, a `deploy:<slug>` script (also in `deploy:all`), run `pnpm cf-typegen`, then `pnpm deploy:<slug>` and the EP-Online secret. Exact steps: [add-tenant skill](../skills/add-tenant/SKILL.md) step 4 and [deploy.md](deploy.md#managing-the-workers-how-to).

## What a tenant can change

- **Brand**: name, logo (`null` = built-in house mark), favicon, "Mogelijk gemaakt door Homeplan".
- **Theme**: 12 base colours + font families + font stylesheet + `houseColor` (the user's home in the 3D scene; a soft pastel). Shades (hover, borders, dark panel) are derived in `app/app.css` with `color-mix()`, so a tenant never supplies them. `ink` must stay dark (white text and the live-estimate panel sit on it).
- **Copy**: first-step intro, WOZ hint, extra disclaimer, help CTA (e.g. energy desk), footer text and links. Generic UI text stays in the components; there is no i18n.
- **Steps**: `steps` lists the optional steps that are on (`solar`, `battery`, `heatPump`, `ev`). Battery needs solar. A switched-off step's inputs are pinned to "not in plan" (`createPlanModel` in `app/forms/home-plan.ts`).
- **Calc**: any number in `app/config/calculation.ts` (`defaultCalc`), including starting energy prices.
- **inputDefaults**: starting form values (home type, WOZ…).
- **Schemes**: municipal subsidies (fixed or capped percentage, per measure or on the total) are deducted from the investment and payback; loans are shown as information only. National ISDE stays in `calc.heatPump`.

## Rules when changing code

- Colours: use theme tokens only (`bg-brand`, `text-muted-strong`, …). ESLint fails on `[#hex]` / `rgba(` in `.tsx`. The EU energy-label colours are the one deliberate exception.
- Numbers used in the calculation belong in `defaultCalc`, read through `usePlanModel().calc`, never imported statically in components.
- Components never branch on the tenant (`if (tenant.slug === …)` is forbidden). They read `useTenant()` (brand, copy, theme) and `usePlanModel()` (calc, steps, defaults, calculation, schemes). Anything that must differ per municipality becomes a field in `schema.ts` with its default in `default.ts`; tenant-specific text goes in `copy`.
- Steps have fixed ids (`allSteps` in `app/forms/home-plan.ts`). The 3D scene uses the fixed step index, not the position in the filtered list.
- Everything in a tenant must stay serializable: it travels from the root loader to the client.
- After changing tenants or the schema: `pnpm tenants:check`, `pnpm test`, `pnpm typecheck`, `pnpm lint`. Human-facing docs: [README](../../README.md).
