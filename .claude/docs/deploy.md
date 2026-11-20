# Deploy (Cloudflare Workers)

One Worker (`homeplan`, config in `wrangler.jsonc`, entry `workers/app.ts`) serves every municipality. The `@cloudflare/vite-plugin` in `vite.config.ts` makes `pnpm dev` and `pnpm build` run on workerd, so dev matches production. React Router uses its web entry (`renderToReadableStream`); `@react-router/node`/`serve` are gone.

## Status (2026-11-20)

- Done in code: Cloudflare plugin, Worker entry, `wrangler.jsonc`, `<slug>.<BASE_DOMAIN>` resolution (+ tests in `app/tenants/resolve.test.ts`), static export adapted to the Worker build, `pnpm-workspace.yaml` allows the esbuild/workerd install scripts.
- Verified locally (workerd): apex → default, `kaag-en-braassem.` / `duinwijk.` → right tenant, unknown or nested subdomain → 404 (also with a spoofed `x-forwarded-host`), `/api/address` and tenant assets work. `pnpm dev` shows the right tenant on `*.localhost` and `?tenant=`.
- workers.dev envs per municipality added (see "For now: workers.dev"). Verified with `wrangler deploy --dry-run` and a local run of the `duinwijk` env build.
- **Not done yet**: no domain chosen, nothing deployed. Open steps: "One-time setup" below. Use `pnpm run deploy`: `pnpm deploy` is a built-in pnpm command.

## For now: workers.dev (no own domain)

Until there is a domain, every municipality gets its own Worker on the free workers.dev URL:

| Worker | URL | Deploy |
| --- | --- | --- |
| `homeplan` (default tenant) | `homeplan.<account>.workers.dev` | `pnpm run deploy` |
| `homeplan-kaag-en-braassem` | `homeplan-kaag-en-braassem.<account>.workers.dev` | `pnpm deploy:kaag-en-braassem` |
| `homeplan-duinwijk` | `homeplan-duinwijk.<account>.workers.dev` | `pnpm deploy:duinwijk` |

`pnpm deploy:all` deploys all of them. `<account>` is the workers.dev subdomain of the Cloudflare account (chosen on first deploy / in the dashboard).

- Each env is a block under `env` in `wrangler.jsonc` with `TENANT=<slug>`. Vars are **not** inherited, so every env repeats `BASE_DOMAIN`/`DEFAULT_TENANT`.
- With the Vite plugin the env is chosen **at build time**: `CLOUDFLARE_ENV=<slug> pnpm build` writes the flattened config to `build/server/wrangler.json`, and `wrangler deploy` uses that. `wrangler deploy --env` does not work on the built output; use the `deploy:<slug>` scripts.
- Secrets are per Worker: `pnpm wrangler secret put EP_ONLINE_API_KEY --env <slug>` for every env.
- The top-level Worker has `DEFAULT_TENANT=default` because the workers.dev host matches no tenant. Clear it when the domain routes go live (unknown subdomains must 404 again).
- New municipality: add an `env.<slug>` block, a `deploy:<slug>` script and extend `deploy:all`. When it moves to `<slug>.<BASE_DOMAIN>`, remove its env, script and Worker (`pnpm wrangler delete --name homeplan-<slug>`).

## Tenants on subdomains

`resolveTenant()` (`app/tenants/resolve.server.ts`) matches the request host: explicit `hosts` of a tenant first, then `<slug>.<BASE_DOMAIN>`. `BASE_DOMAIN` and `www.BASE_DOMAIN` give the default tenant. Unknown or nested subdomains (`a.b.<domein>`) → 404. A new tenant needs no `hosts` entry to work on its subdomain.

`x-forwarded-host` is ignored unless `TRUST_FORWARDED_HOST=1` (clients can set it themselves; on Cloudflare the URL host is the real one).

## Env

| Name | Where | Purpose |
| --- | --- | --- |
| `BASE_DOMAIN` | `vars` in `wrangler.jsonc` | Apex for `<slug>.<BASE_DOMAIN>` |
| `EP_ONLINE_API_KEY` | secret: `pnpm wrangler secret put EP_ONLINE_API_KEY` | Energielabel lookup |
| `TENANT`, `DEFAULT_TENANT`, `TRUST_FORWARDED_HOST` | optional vars | See `resolve.server.ts` |

`nodejs_compat` (compat date ≥ 2025-04-01) fills `process.env` from vars and secrets. After changing `wrangler.jsonc`, run `pnpm cf-typegen` (also part of `pnpm typecheck`).

## One-time setup (manual, by the owner)

1. Add the domain as a Cloudflare zone (switch nameservers).
2. DNS: proxied records for the apex and `*` (e.g. `AAAA 100::`).
3. Fill `BASE_DOMAIN` and uncomment `routes` in `wrangler.jsonc` (`<domein>/*` and `*.<domein>/*`). Universal SSL covers `*.<domein>` one level deep.
4. `pnpm wrangler login`, `pnpm wrangler secret put EP_ONLINE_API_KEY`, set `DEFAULT_TENANT` to `""`, `pnpm run deploy`.
5. Optional: connect the GitHub repo in Workers Builds (deploy on push to `main`, preview URL per branch).

## Own domains of municipalities (later)

E.g. `verduurzamen.gemeente.nl`: Cloudflare for SaaS (Custom Hostnames) on our zone; the municipality CNAMEs to us, Cloudflare issues the certificate. Put the hostname in the tenant's `hosts`; no code change.

## Local checks

```bash
pnpm build
pnpm wrangler dev -c build/server/wrangler.json --var BASE_DOMAIN:homeplan.nl
curl --resolve duinwijk.homeplan.nl:8787:127.0.0.1 http://duinwijk.homeplan.nl:8787/
```

## Caveats

- **No time at module level.** Workers freeze the clock at 1970 while a module loads (`new Date()` / `Date.now()` outside a request). Read the time inside a function that runs per request, like `maxBuildYear()` in `app/forms/home-plan.ts`. `pnpm dev` does not show this; a production build under `wrangler dev` does.

- The address-lookup cache (`Map` in `address-lookup.server.ts`) lives per isolate: volatile and not shared. Fine for now; Cache API/KV if hit rate matters.
- Server bundle is ~1.1 MB + three.js (~600 kB gzip total), well within the Worker size limit.
- The same per-tenant Worker setup (env with `TENANT=<slug>`) also serves a municipality that needs isolation later.
