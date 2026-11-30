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
| `hillegom`                  | `hillegom.<account>.workers.dev`                  | `pnpm deploy:hillegom`         |
| `kaag-en-braassem` | `kaag-en-braassem.<account>.workers.dev` | `pnpm deploy:kaag-en-braassem` |
| `waddinxveen`               | `waddinxveen.<account>.workers.dev`               | `pnpm deploy:waddinxveen`      |

`pnpm deploy:all` deploys all of them, one by one (`sustainability-workers --deploy`, the `bin` of `packages/config/workers.mjs`, reads the list from `wrangler.jsonc`). `<account>` is the workers.dev subdomain of the Cloudflare account (chosen on first deploy / in the dashboard).

- Each env is a block under `env` in `wrangler.jsonc` with `"name": "<slug>"` (so the URL is `<slug>.<account>.workers.dev`, not wrangler's default `homeplan-<slug>`) and `TENANT=<slug>`. Vars are **not** inherited, so every env repeats `BASE_DOMAIN`/`DEFAULT_TENANT`.
- With the Vite plugin the env is chosen **at build time**: `CLOUDFLARE_ENV=<slug> pnpm build` writes the flattened config to `build/server/wrangler.json`, and `wrangler deploy` uses that. `wrangler deploy --env` does not work on the built output; use the `deploy:<slug>` scripts.
- Secrets are per Worker. CI uploads `EP_ONLINE_API_KEY` (GitHub secret) with every deploy of every Worker, so a new env gets it automatically (see "Release and deploy"). By hand: `pnpm wrangler secret put EP_ONLINE_API_KEY --env <slug>`.
- The top-level Worker has `DEFAULT_TENANT=default` because the workers.dev host matches no tenant. Clear it when the domain routes go live (unknown subdomains must 404 again).
- New municipality: add an `env.<slug>` block and a `deploy:<slug>` script; `deploy:all` and CI pick up the env automatically. When it moves to `<slug>.<BASE_DOMAIN>`, remove its env, script and Worker (`pnpm wrangler delete --name <slug>`).

## Release and deploy (GitHub Actions)

Versions and tags come from [Changesets](https://github.com/changesets/changesets). Nothing deploys to production automatically. Three steps:

1. **Changeset** (in the PR): run `pnpm changeset` at the repo root, pick the changed apps/packages and patch/minor/major, write one changelog line, commit the new `.changeset/*.md`. A PR without a changeset (docs, CI) releases nothing. A bump of a shared package (`@sustainability/tenants`, `model`, `pdok`, `config`) also patch-bumps the apps that depend on it, so they get a new tag.
2. **Version PR** (automatic): on every push to `main`, `.github/workflows/release.yml` (`changesets/action`) opens or updates the PR "Version packages" (branch `changeset-release/main`) with the new versions and `CHANGELOG.md`'s. Merging that PR runs the same workflow again, which now finds no pending changesets and runs the action's publish step (`publish-script: pnpm changeset git-tag`): one tag per new version, e.g. `homeplan@1.2.0`, `ecoscope@1.0.3`, `@sustainability/tenants@1.1.0`, plus a GitHub release per tag with that version's `CHANGELOG.md` entry (`create-github-releases`, on by default). The CLI reports the new tags through `CHANGESETS_OUTPUT`, which `changesets/action@v2` reads (v1 looks for a "New tag:" line that CLI v3 no longer prints). All packages are `private`: nothing goes to npm, and no `NPM_TOKEN` is needed; the "Version packages" PR text still says "published to npm automatically", which is the action's fixed wording. The run summary lists the new tags. A PR, tag or release made with `GITHUB_TOKEN` triggers no other workflow, so the workflow's last step starts CI on "Version packages" itself with `gh workflow run ci.yml --ref changeset-release/main` (`workflow_dispatch` is the one event `GITHUB_TOKEN` may trigger; needs `actions: write`). The run's check shows up on the PR. If it did not start: Actions → CI → Run workflow on `changeset-release/main`. The workflow needs Settings → Actions → General → "Allow GitHub Actions to create and approve pull requests".
3. **Deploy** (by hand): Actions → Deploy Homeplan → Run workflow → Use workflow from: `main` → Version, e.g. `1.2.0`, which deploys the tag `homeplan@1.2.0` (`homeplan@1.2.0` is accepted too; empty = the latest `homeplan@*` tag by version). `.github/workflows/deploy-homeplan.yml` only has `workflow_dispatch` (input `version`), `run-name`, permissions and concurrency; the jobs live in the reusable `.github/workflows/deploy-worker.yml` (`workflow_call`, inputs `app`, `version`, `ep-online-api-key`), shared with Ecoscope. Its first step fails when the run is not from the default branch, the version is malformed, or the tag `homeplan@<version>` does not exist (the error lists the latest tags); then it checks out that tag and every deploy job builds that exact commit. Deploy Ecoscope works the same way with `ecoscope@<version>`. An older version redeploys an older release (a rollback of every Worker). (The pre-Changesets tag `release-2026-11-29-ab66b98` cannot be deployed; roll back to `homeplan@1.0.0` or later.)
   - Why an input and not "Use workflow from → Tags": that picker always lists every branch and tag of the repo (all apps and packages) and GitHub cannot filter it per workflow. A `choice` input cannot be filled dynamically either (it would need a commit per release), and a `push: tags: [homeplan@*]` trigger would deploy automatically on every release. Tags made before this change still hold the old workflow, so picking such a tag in "Use workflow from" still deploys it the old way; just keep it on `main`.

- Job `plan` runs `pnpm exec sustainability-workers` in `apps/homeplan`, which lists every Worker in `wrangler.jsonc` (top-level + each `env`) as JSON.
- Job `deploy` is a matrix over that list: one job per Worker, in parallel (`max-parallel: 10` against Cloudflare API rate limits). Total time stays ~one build, however many municipalities.
- `fail-fast: false`: a failing Worker does not stop the others; that one stays on its previous version. Re-run only the failed jobs, or fix forward with a new PR.
- A new env in `wrangler.jsonc` is deployed automatically; no workflow change. GitHub caps a matrix at 256 jobs.

Needs three GitHub repository secrets: `CLOUDFLARE_API_TOKEN` (Cloudflare template "Edit Cloudflare Workers"), `CLOUDFLARE_ACCOUNT_ID` and `EP_ONLINE_API_KEY`.

- Every job in CI, previews, release and deploy installs through the composite action `.github/actions/setup` (pnpm from `packageManager`, Node from `.nvmrc`, a node_modules cache keyed on the lockfile with the pnpm store cache as fallback, `pnpm install --frozen-lockfile`). Change the Node version in `.nvmrc` only.
- Each deploy job writes `EP_ONLINE_API_KEY` to a temp JSON file and passes it to `wrangler deploy --secrets-file`, so the secret ships with the new version of every Worker (no `wrangler secret put` needed, also not for a new municipality). The job fails if the GitHub secret is missing.
- Rotate the key: update the GitHub secret, then Actions → Deploy Homeplan → Run workflow from `main` with Version empty (the latest `homeplan@…` tag).

## PR previews

Previews are opt-in per PR, with a label. A PR to `main` that has the label **`preview-homeplan`** gets its own Worker with the default tenant: `homeplan-pr-<number>` at `https://homeplan-pr-<number>.michaelkoelewijn91.workers.dev`. A PR without the label gets no preview.

The deploy and cleanup logic is shared with Ecoscope in the reusable workflow `.github/workflows/preview-worker.yml` (`workflow_call`, inputs `app`, `title`, `label`, `ep-online-api-key`). Change the deploy, comment or cleanup steps there, once for both apps. It is called from two places, and closed PRs are swept by a third, so that a PR without a preview label never starts a run of its own (GitHub cannot filter triggers on a label name; a `closed` or `synchronize` trigger would start a skipped run for every merge and push of every PR):

- `.github/workflows/preview.yml` ("Preview"), only on `labeled` / `unlabeled`: label added deploys, label removed deletes the Worker through the Cloudflare API (404 = nothing to delete) and marks the comment as removed. Jobs `homeplan` / `ecoscope` run only for their own label; any other label gives one skipped run.
- `ci.yml`, jobs `preview-homeplan` / `preview-ecoscope`: a push or reopen while the label is set redeploys. Without the label they are two skipped jobs in the CI run. Opening a PR with the label already set sends `labeled`, so it deploys once (through `preview.yml`).
- `.github/workflows/preview-sweep.yml` ("Preview sweep"), on every push to `main` (and a manual run): lists the Workers, and deletes every `(homeplan|ecoscope)-pr-<digits>` whose PR is closed, and marks its comment. A merge so cleans up its own preview in the sweep run the merge starts; a PR closed without merging is cleaned up at the next merge to `main`. It lives outside CI because CI does not run on pushes to `main`.
- Deploy: builds the top-level config, then rewrites `build/server/wrangler.json` (name `homeplan-pr-<number>`, no `routes`, no crons, `workers_dev: true`, `DEFAULT_TENANT=default`) and deploys it with `EP_ONLINE_API_KEY`. A bot comment on the PR holds the URL and is updated on every deploy.
- Concurrency per PR and app (`preview-homeplan-<number>`), shared by `preview.yml` and the CI jobs: a new push or label event cancels a running deploy. The workflows only ever create or delete names matching `homeplan-pr-<digits>` / `ecoscope-pr-<digits>`, so production Workers are never touched.
- Uses the same `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` / `EP_ONLINE_API_KEY` secrets. PRs from forks and Dependabot get no secrets, so they get no preview (CI still runs).
- The preview shares the rate-limit namespace (`1001`) with production; harmless for preview traffic.
- Leftover preview (e.g. a failed cleanup after removing the label): `pnpm wrangler delete --name homeplan-pr-<number>`, re-run the failed cleanup job, or (closed PR) run Actions → Preview sweep → Run workflow.

## App version header (`x-app-version`)

Every response of both apps carries `x-app-version: <version>`, the `version` of the app's `package.json` (set by Changesets), so it matches the deployed tag `<app>@<version>`. A PR preview shows the version on its branch (the last released one, as `version` only changes in "Version packages").

- `packages/config/vite.ts` reads `package.json` at build time and defines `__APP_VERSION__`. The Worker entry (`workers/app.ts`) sets the header on every Worker response (pages, `/api`, redirects, 404) with `withAppVersion` from `@sustainability/config/worker`.
- Static assets are served by Workers Static Assets without the Worker, so the same Vite config emits `build/client/_headers` (`/*` → `x-app-version`). Wrangler reads it and does not serve it as a file. `scripts/export-static.mjs` leaves it out of the static export.
- Check: `curl -sI https://<worker>.michaelkoelewijn91.workers.dev/ | grep -i x-app-version` (also on `/api/...` or an `/assets/...` file).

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
4. `pnpm cf-typegen`, add a changeset for `homeplan`, merge the PR and then the "Version packages" PR, then run Deploy Homeplan on the new `homeplan@…` tag: CI deploys the new Worker with `EP_ONLINE_API_KEY` from the GitHub secret. (Deploying by hand with `pnpm deploy:<slug>` instead? Then also run `pnpm wrangler secret put EP_ONLINE_API_KEY --env <slug>`.)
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
5. Add the GitHub secrets from "Release and deploy (GitHub Actions)".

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

`apps/ecoscope` is deployed exactly like Homeplan: same `wrangler.jsonc` layout (one env per municipality), `deploy:<slug>` / `deploy:all` scripts (shared `sustainability-workers`), and its own workflow `.github/workflows/deploy-ecoscope.yml` (by hand on an `ecoscope@…` tag, see "Release and deploy"; same GitHub secrets). Run the commands above from `apps/ecoscope`.

Worker names are prefixed with `ecoscope-` so they don't clash with Homeplan's Workers on the same account:

| Worker                        | URL                                                       |
| ----------------------------- | --------------------------------------------------------- |
| `ecoscope-homeplan` (default) | `https://ecoscope-homeplan.michaelkoelewijn91.workers.dev` |
| `ecoscope-<slug>`             | `https://ecoscope-<slug>.michaelkoelewijn91.workers.dev`   |

So for Ecoscope, `--name`/`tail`/`rollback` take `ecoscope-<slug>`, and a new env block is `"<slug>": { "name": "ecoscope-<slug>", "vars": { … "TENANT": "<slug>" } }`. Ecoscope uses no secrets (no `EP_ONLINE_API_KEY`: that key is only for the import script, in `apps/ecoscope/.env`).

### Ecoscope PR previews

The same setup as Homeplan's "PR previews" (`preview.yml` job `ecoscope`, `ci.yml` job `preview-ecoscope`, `preview-sweep.yml`) handles a PR to `main` with the label **`preview-ecoscope`** (no `paths` filter: the label decides): Worker `ecoscope-pr-<number>` with the default tenant at `https://ecoscope-pr-<number>.michaelkoelewijn91.workers.dev`, URL in a bot comment (`<!-- ecoscope-preview -->`), deleted when the label is removed or (by the sweep) the PR is closed or merged. It only creates or deletes names matching `ecoscope-pr-<digits>`.

- Passes `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` only (`ep-online-api-key` off); Ecoscope Workers have no secrets.
- Keeps the `ENERGIELABELS` binding to the production namespace, so the preview shows the real labels. That is safe because the app only reads it (`env.ENERGIELABELS.get` in `app/lib/energielabel.server.ts`); only `pnpm energielabels` writes. A PR that adds a write to that binding would write to production data from its preview: give the preview its own namespace first.
- Shares the rate-limit namespace (`1002`) with the Ecoscope production Workers.
- Leftover preview (e.g. a cancelled cleanup): `pnpm wrangler delete --name ecoscope-pr-<number>` from `apps/ecoscope`, or run CI by hand on `main` for the sweep.

### Ecoscope energielabels (KV)

Every Ecoscope Worker binds the same KV namespace `ENERGIELABELS` (id `8c19d73880de417dbbec94ef46ea1e3e`, in `wrangler.jsonc`), one key per tenant: `labels:<slug>`. Filled by `pnpm energielabels` (monthly; see the Ecoscope README "Energielabels"), not by a deploy.

Check what is in it:

- Dashboard: dash.cloudflare.com → Storage & Databases → Workers KV → `ENERGIELABELS` → KV Pairs (click a key for the JSON).
- CLI, from `apps/ecoscope`:
  - `pnpm exec wrangler kv key list --binding ENERGIELABELS --remote` (the keys)
  - `pnpm exec wrangler kv key get labels:waddinxveen --binding ENERGIELABELS --remote` (one tenant's labels)

A new import is live without a redeploy (the Worker caches it an hour per isolate). A missing key means every woning gets an estimated label.
