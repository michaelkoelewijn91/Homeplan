# Deploy (Cloudflare Workers)

All paths here are relative to `apps/homeplan`. **Ecoscope** (`apps/ecoscope`) has the same setup; see "Ecoscope" at the end.

One Worker (`homeplan`, config in `wrangler.jsonc`, entry `workers/app.ts`) serves every municipality. The `@cloudflare/vite-plugin` in the shared Vite config (`vite.config.ts` → `@sustainability/config/vite`) makes `pnpm dev` and `pnpm build` run on workerd, so dev matches production. React Router uses its web entry (`renderToReadableStream`); `@react-router/node`/`serve` are gone.

## Status (2026-11-20)

- Done in code: Cloudflare plugin, Worker entry, `wrangler.jsonc`, `<slug>.<BASE_DOMAIN>` resolution (+ tests in `packages/tenants/src/tenants.test.ts`), static export adapted to the Worker build, `pnpm-workspace.yaml` allows the esbuild/workerd install scripts.
- Verified locally (workerd): apex → default, `kaag-en-braassem.` → right tenant, unknown or nested subdomain → 404 (also with a spoofed `x-forwarded-host`), `/api/address` and tenant assets work. Tenant assets come from `packages/tenants/assets/` and are copied into `build/client/tenants/` by the `tenantAssets()` Vite plugin. `pnpm dev` shows the right tenant on `*.localhost` and `?tenant=`.
- workers.dev envs per municipality added (see "For now: workers.dev"). Verified with `wrangler deploy --dry-run` and a local run of an env build.
- **Not done yet**: no domain chosen. Open steps: "One-time setup" below. Use `pnpm run deploy`: `pnpm deploy` is a built-in pnpm command.

## For now: workers.dev (no own domain)

Until there is a domain, every municipality gets its own Worker on the free workers.dev URL:

| Worker                      | URL                                               | Deploy                         |
| --------------------------- | ------------------------------------------------- | ------------------------------ |
| `homeplan` (default tenant) | `homeplan.<account>.workers.dev`                  | `pnpm run deploy`              |
| `kaag-en-braassem` | `kaag-en-braassem.<account>.workers.dev` | `pnpm deploy:kaag-en-braassem` |

`pnpm deploy:all` deploys all of them, one by one (`sustainability-workers --deploy`, the `bin` of `packages/config/workers.mjs`, reads the list from `wrangler.jsonc`). `<account>` is the workers.dev subdomain of the Cloudflare account (chosen on first deploy / in the dashboard).

- Each env is a block under `env` in `wrangler.jsonc` with `"name": "<slug>"` (so the URL is `<slug>.<account>.workers.dev`, not wrangler's default `homeplan-<slug>`) and `TENANT=<slug>`. Vars are **not** inherited, so every env repeats `BASE_DOMAIN`/`DEFAULT_TENANT`.
- With the Vite plugin the env is chosen **at build time**: `CLOUDFLARE_ENV=<slug> pnpm build` writes the flattened config to `build/server/wrangler.json`, and `wrangler deploy` uses that. `wrangler deploy --env` does not work on the built output; use the `deploy:<slug>` scripts.
- Secrets are per Worker. CI uploads `EP_ONLINE_API_KEY` (GitHub secret) with every deploy of every Worker, so a new env gets it automatically (see "Automatic deploy"). By hand: `pnpm wrangler secret put EP_ONLINE_API_KEY --env <slug>`.
- The top-level Worker has `DEFAULT_TENANT=default` because the workers.dev host matches no tenant. Clear it when the domain routes go live (unknown subdomains must 404 again).
- New municipality: add an `env.<slug>` block and a `deploy:<slug>` script; `deploy:all` and CI pick up the env automatically. When it moves to `<slug>.<BASE_DOMAIN>`, remove its env, script and Worker (`pnpm wrangler delete --name <slug>`).

## Automatic deploy (GitHub Actions)

`.github/workflows/deploy-homeplan.yml` (repo root) runs when a PR that touches `apps/homeplan/**`, `packages/**`, the lockfile or the workspace file is merged into `main` (or by hand: Actions → Deploy Homeplan → Run workflow). Direct pushes to `main` do not deploy. A new app gets its own workflow with its own `paths` filter.

- Job `plan` runs `pnpm exec sustainability-workers` in `apps/homeplan`, which lists every Worker in `wrangler.jsonc` (top-level + each `env`) as JSON.
- Job `deploy` is a matrix over that list: one job per Worker, in parallel (`max-parallel: 10` against Cloudflare API rate limits). Total time stays ~one build, however many municipalities.
- `fail-fast: false`: a failing Worker does not stop the others; that one stays on its previous version. Re-run only the failed jobs, or fix forward with a new PR.
- A new env in `wrangler.jsonc` is deployed automatically; no workflow change. GitHub caps a matrix at 256 jobs.

Needs three GitHub repository secrets: `CLOUDFLARE_API_TOKEN` (Cloudflare template "Edit Cloudflare Workers"), `CLOUDFLARE_ACCOUNT_ID` and `EP_ONLINE_API_KEY`.

- Each deploy job writes `EP_ONLINE_API_KEY` to a temp JSON file and passes it to `wrangler deploy --secrets-file`, so the secret ships with the new version of every Worker (no `wrangler secret put` needed, also not for a new municipality). The job fails if the GitHub secret is missing.
- Rotate the key: update the GitHub secret, then Actions → Deploy Homeplan → Run workflow.

## PR previews

`.github/workflows/preview-homeplan.yml` gives every PR to `main` its own Worker with the default tenant: `homeplan-pr-<number>` at `https://homeplan-pr-<number>.michaelkoelewijn91.workers.dev`.

The logic is shared with Ecoscope in the reusable workflow `.github/workflows/preview-worker.yml` (`workflow_call`, inputs `app`, `title`, `ep-online-api-key`). `preview-homeplan.yml` and `preview-ecoscope.yml` only hold the triggers (and `paths`), permissions, concurrency and which secrets to pass. Change the deploy, comment or cleanup steps there, once for both apps.

- Opened, pushed or reopened: builds the top-level config, then rewrites `build/server/wrangler.json` (name `homeplan-pr-<number>`, no `routes`, no crons, `workers_dev: true`, `DEFAULT_TENANT=default`) and deploys it with `EP_ONLINE_API_KEY`. A bot comment on the PR holds the URL and is updated on every push.
- Closed or merged: deletes the Worker through the Cloudflare API (404 = nothing to delete) and marks the comment as removed. The workflow only ever creates or deletes names matching `homeplan-pr-<digits>`, so production Workers are never touched.
- Uses the same `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` / `EP_ONLINE_API_KEY` secrets. PRs from forks and Dependabot get no secrets, so they get no preview (CI still runs).
- The preview shares the rate-limit namespace (`1001`) with production; harmless for preview traffic.
- Leftover preview (e.g. a cancelled cleanup): `pnpm wrangler delete --name homeplan-pr-<number>`, or re-run the cleanup job of the closed PR.

## Managing the Workers (how-to)

Run everything from `apps/homeplan`, logged in once with `pnpm wrangler login` (`pnpm wrangler whoami` checks it). Replace `<slug>` with the env name (e.g. `kaag-en-braassem`). The Worker name equals the slug. For the default Worker, leave out `--env <slug>` and use `homeplan` where a name is asked.

**Deploy**

```bash
pnpm deploy:<slug>                  # one municipality (build with CLOUDFLARE_ENV=<slug> + wrangler deploy)
pnpm run deploy                     # default Worker (homeplan)
pnpm deploy:all                     # all of them
```

After an env deploy, run `pnpm build` again before `wrangler dev` or the static export: `build/` still holds that env's config.

**Secrets** (stored per Worker in Cloudflare, never in git; CI sets `EP_ONLINE_API_KEY` on every deploy, so these are only for manual fixes and local deploys; a Worker must exist before it can get a secret)

```bash
pnpm wrangler secret put EP_ONLINE_API_KEY --env <slug>    # set or replace (prompts for the value)
pnpm wrangler secret list --env <slug>                     # names only, never values
pnpm wrangler secret delete EP_ONLINE_API_KEY --env <slug>
```

A new secret takes effect at once (new version, no redeploy). The 24 h lookup cache keeps old answers until it expires (per isolate, and per data centre once the Cache API is active).

**Vars** (non-secret config: `TENANT`, `BASE_DOMAIN`, `DEFAULT_TENANT`, `TRUST_FORWARDED_HOST`)

Change them in `wrangler.jsonc` (per env block, they are not inherited), run `pnpm cf-typegen`, commit, then redeploy that env. Do not edit vars in the Cloudflare dashboard: the next deploy overwrites them.

**Check and debug**

```bash
curl "https://<slug>.michaelkoelewijn91.workers.dev/api/address?postcode=2371KT&houseNumber=35&houseNumberAddition="
pnpm wrangler tail <slug>                   # live logs (e.g. "EP-Online lookup failed … HTTP 401")
pnpm wrangler deployments list --name <slug>
```

Logs and metrics are also in the dashboard (Workers & Pages → the Worker → Observability).

**Roll back**

```bash
pnpm wrangler rollback --name <slug>        # to the previous version; pass a version id for an older one
```

**Add a municipality** (until it runs on `<slug>.<BASE_DOMAIN>`)

1. Add the tenant as usual (add-tenant skill).
2. In `wrangler.jsonc`, copy an `env` block: `"<slug>": { "name": "<slug>", "vars": { "BASE_DOMAIN": "", "DEFAULT_TENANT": "", "TENANT": "<slug>" } }`.
3. In `package.json`, add `"deploy:<slug>": "CLOUDFLARE_ENV=<slug> pnpm run deploy"` (`deploy:all` and CI read the env list from `wrangler.jsonc`).
4. `pnpm cf-typegen`, then merge the PR: CI deploys the new Worker with `EP_ONLINE_API_KEY` from the GitHub secret. (Deploying by hand with `pnpm deploy:<slug>` instead? Then also run `pnpm wrangler secret put EP_ONLINE_API_KEY --env <slug>`.)
5. Open `https://<slug>.michaelkoelewijn91.workers.dev` and test "Zoek mijn woning".

**Remove a Worker** (municipality moved to its subdomain, or gone)

Remove its env block and `deploy:<slug>` script, then `pnpm wrangler delete --name <slug>`. This deletes the Worker and its secrets and cannot be undone.

## Tenants on subdomains

`resolveTenant()` (`app/tenants/resolve.server.ts`, via `createTenantResolver` in `@sustainability/tenants/server`, which passes the env vars to `resolveTenant`) matches the request host: explicit `hosts` of a tenant first, then `<slug>.<BASE_DOMAIN>`. `BASE_DOMAIN` and `www.BASE_DOMAIN` give the default tenant. Unknown or nested subdomains (`a.b.<domein>`) → 404. A new tenant needs no `hosts` entry to work on its subdomain.

`x-forwarded-host` is ignored unless `TRUST_FORWARDED_HOST=1` (clients can set it themselves; on Cloudflare the URL host is the real one).

## Env

| Name                                               | Where                                                | Purpose                         |
| -------------------------------------------------- | ---------------------------------------------------- | ------------------------------- |
| `BASE_DOMAIN`                                      | `vars` in `wrangler.jsonc`                           | Apex for `<slug>.<BASE_DOMAIN>` |
| `EP_ONLINE_API_KEY`                                | secret, set by CI from the GitHub secret             | Energielabel lookup             |
| `TENANT`, `DEFAULT_TENANT`, `TRUST_FORWARDED_HOST` | optional vars                                        | See `packages/tenants/src/resolve.server.ts` |

`nodejs_compat` (compat date ≥ 2025-04-01) fills `process.env` from vars and secrets. After changing `wrangler.jsonc`, run `pnpm cf-typegen` (also part of `pnpm typecheck`).

## One-time setup (manual, by the owner)

1. Add the domain as a Cloudflare zone (switch nameservers).
2. DNS: proxied records for the apex and `*` (e.g. `AAAA 100::`).
3. Fill `BASE_DOMAIN` and uncomment `routes` in `wrangler.jsonc` (`<domein>/*` and `*.<domein>/*`). Universal SSL covers `*.<domein>` one level deep.
4. `pnpm wrangler login`, `pnpm wrangler secret put EP_ONLINE_API_KEY`, set `DEFAULT_TENANT` to `""`, `pnpm run deploy`.
5. Add the GitHub secrets from "Automatic deploy (GitHub Actions)".

## Own domains of municipalities (later)

E.g. `verduurzamen.gemeente.nl`: Cloudflare for SaaS (Custom Hostnames) on our zone; the municipality CNAMEs to us, Cloudflare issues the certificate. Put the hostname in the tenant's `hosts`; no code change.

## Local checks

```bash
pnpm build
pnpm wrangler dev -c build/server/wrangler.json --var BASE_DOMAIN:homeplan.nl
curl --resolve kaag-en-braassem.homeplan.nl:8787:127.0.0.1 http://kaag-en-braassem.homeplan.nl:8787/
```

## Caveats

- **No time at module level.** Workers freeze the clock at 1970 while a module loads (`new Date()` / `Date.now()` outside a request). Read the time inside a function that runs per request, like `maxBuildYear()` in `packages/model/src/plan.ts`. `pnpm dev` does not show this; a production build under `wrangler dev` does.

- **Lookup cache and rate limit** (both apps, from `@sustainability/pdok`):
  - `createCache(name, { ttl, limit, keep })` (`packages/pdok/src/cache.ts`) wraps every PDOK/CBS/3DBAG lookup: an in-memory map per isolate (merges concurrent misses) in front of the Workers Cache API (`caches.default`, shared per data centre). The Cache API only works on a custom domain; on workers.dev it is a no-op, so until the domain is live only the memory layer helps. Names are prefixed per app (`homeplan:address`, `ecoscope:panden`, …) so the apps never share keys on one zone. KV was skipped: its free tier allows 1,000 writes a day, too few for a write per cache miss.
  - Rate limit: the `API_RATE_LIMITER` binding (`ratelimits` in `wrangler.jsonc`, repeated per env; namespace `1001` Homeplan, `1002` Ecoscope) allows 120 `/api` calls per minute per client IP (per data centre, approximate). Each `/api` loader calls `tooManyLookups(request)` (`app/lib/rate-limit.server.ts`) first and answers `{ status: "error" }` with 429 and `Retry-After: 60`. Change the limit in `wrangler.jsonc` (every env), run `pnpm cf-typegen`, redeploy. Works on workers.dev and in `wrangler dev`.
- Server bundle is ~1.1 MB + three.js (~600 kB gzip total), well within the Worker size limit.
- The same per-tenant Worker setup (env with `TENANT=<slug>`) also serves a municipality that needs isolation later.

## Ecoscope

`apps/ecoscope` is deployed exactly like Homeplan: same `wrangler.jsonc` layout (one env per municipality), `deploy:<slug>` / `deploy:all` scripts (shared `sustainability-workers`), and its own workflow `.github/workflows/deploy-ecoscope.yml` (runs on merged PRs touching `apps/ecoscope/**`, `packages/**`, lockfile, workspace file; same GitHub secrets). Run the commands above from `apps/ecoscope`.

Worker names are prefixed with `ecoscope-` so they don't clash with Homeplan's Workers on the same account:

| Worker                        | URL                                                       |
| ----------------------------- | --------------------------------------------------------- |
| `ecoscope-homeplan` (default) | `https://ecoscope-homeplan.michaelkoelewijn91.workers.dev` |
| `ecoscope-<slug>`             | `https://ecoscope-<slug>.michaelkoelewijn91.workers.dev`   |

So for Ecoscope, `--name`/`tail`/`rollback` take `ecoscope-<slug>`, and a new env block is `"<slug>": { "name": "ecoscope-<slug>", "vars": { … "TENANT": "<slug>", "AUTH0_DOMAIN": …, "AUTH0_CLIENT_ID": "<its own Auth0 application>", "AUTH0_CONNECTION": "ecoscope-<slug>" }, "secrets": { "required": ["AUTH0_CLIENT_SECRET", "SESSION_SECRET"] } }`. Ecoscope has no `EP_ONLINE_API_KEY` (that key is only for the import script, in `apps/ecoscope/.env`), but every Worker has two login secrets, `AUTH0_CLIENT_SECRET` and `SESSION_SECRET`, different per Worker: `deploy-ecoscope.yml` uploads them with every deploy from the JSON GitHub secret `ECOSCOPE_WORKER_SECRETS` (`{"<worker name>": {"AUTH0_CLIENT_SECRET": …, "SESSION_SECRET": …}}`) and fails that Worker's job when its entry is missing. Rotate: update the GitHub secret, then run the workflow. See "Login (Auth0)" in the Ecoscope README.

### Ecoscope PR previews

`.github/workflows/preview-ecoscope.yml` calls the same `preview-worker.yml` as Homeplan's "PR previews" for every PR to `main` that touches Ecoscope (same `paths` as `deploy-ecoscope.yml`): Worker `ecoscope-pr-<number>` with the default tenant at `https://ecoscope-pr-<number>.michaelkoelewijn91.workers.dev`, URL in a bot comment (`<!-- ecoscope-preview -->`), deleted when the PR is closed or merged. It only creates or deletes names matching `ecoscope-pr-<digits>`.

- Passes `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` and, with `worker-secrets: true`, `ECOSCOPE_WORKER_SECRETS` as `WORKER_SECRETS`: the preview gets the login secrets of `ecoscope-homeplan` and uses the Auth0 application "Ecoscope - Default (dev en previews)" with the database `ecoscope-default`, whose callbacks allow `https://*.michaelkoelewijn91.workers.dev`. Log in with a user of that database. Never a gemeente's application.
- Keeps the `ENERGIELABELS` binding to the production namespace, so the preview shows the real labels. That is safe because the app only reads it (`env.ENERGIELABELS.get` in `app/lib/energielabel.server.ts`); only `pnpm energielabels` writes. A PR that adds a write to that binding would write to production data from its preview: give the preview its own namespace first.
- Shares the rate-limit namespace (`1002`) with the Ecoscope production Workers.
- A PR touching Homeplan only gets no Ecoscope preview. If a PR stops touching Ecoscope after its preview was deployed, the close run is skipped too: delete it with `pnpm wrangler delete --name ecoscope-pr-<number>` from `apps/ecoscope`.

### Ecoscope energielabels (KV)

Every Ecoscope Worker binds the same KV namespace `ENERGIELABELS` (id `8c19d73880de417dbbec94ef46ea1e3e`, in `wrangler.jsonc`), one key per tenant: `labels:<slug>`. Filled by `pnpm energielabels` (monthly; see the Ecoscope README "Energielabels"), not by a deploy.

Check what is in it:

- Dashboard: dash.cloudflare.com → Storage & Databases → Workers KV → `ENERGIELABELS` → KV Pairs (click a key for the JSON).
- CLI, from `apps/ecoscope`:
  - `pnpm exec wrangler kv key list --binding ENERGIELABELS --remote` (the keys)
  - `pnpm exec wrangler kv key get labels:waddinxveen --binding ENERGIELABELS --remote` (one tenant's labels)

A new import is live without a redeploy (the Worker caches it an hour per isolate). A missing key means every woning gets an estimated label.
