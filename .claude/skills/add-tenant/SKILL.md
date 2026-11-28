---
name: add-tenant
description: Add a new municipality (gemeente / tenant) to the whitelabel planner, taking its huisstijl, logo, favicon, energieloket, subsidies and footer links from the municipality's website, and setting up its workers.dev Worker (deploy config). Use when asked to add, onboard or set up a new gemeente, municipality or tenant, or to restyle an existing one from its website.
---

# Add a municipality (tenant)

Homeplan lives in `apps/homeplan`: every path and `pnpm` command in this skill is relative to that folder (or use `pnpm --filter homeplan <script>` from the root).

Read [.claude/docs/tenants.md](../../docs/tenants.md) first for the rules, and [home-scan.md](../../docs/home-scan.md) for measures and packages. Reference example: `packages/tenants/src/municipalities/kaag-en-braassem.ts` (repo root, real municipality). A municipality is one file, `packages/tenants/src/municipalities/<slug>.ts`: shared data (logo, favicon, colours, fonts, help, footer, consent) at the root, used by Homeplan **and** Ecoscope, plus a `homeplan` and an `ecoscope` section with each app's own settings. Fields and defaults: `packages/tenants/src/schema.ts`, `app/tenants/schema.ts`, `app/tenants/default.ts`.

Input: municipality name + website URL. Slug = kebab-case name (`kaag-en-braassem`).

## 1. Scrape the website (built-in browser)

Open the homepage, then run in `javascript_tool`:

```js
const cs=s=>{const e=document.querySelector(s);if(!e)return null;const c=getComputedStyle(e);return {color:c.color,bg:c.backgroundColor,font:c.fontFamily}};
const colors={};document.querySelectorAll('*').forEach(e=>{const c=getComputedStyle(e);[c.backgroundColor,c.color].forEach(v=>colors[v]=(colors[v]||0)+1)});
({logo:[...document.querySelectorAll('img[alt*=ogo i], img[src*=logo i], header img')].slice(0,3).map(e=>({src:e.currentSrc||e.src,alt:e.alt,w:e.naturalWidth,h:e.naturalHeight})),
 body:cs('body'),h1:cs('h1'),btn:cs('button, .btn, a.button'),
 icons:[...document.querySelectorAll('link[rel*=icon]')].map(l=>l.href),
 css:[...document.querySelectorAll('link[rel=stylesheet]')].map(l=>l.href),
 colors:Object.entries(colors).sort((a,b)=>b[1]-a[1]).slice(0,15),
 links:[...document.querySelectorAll('a')].map(a=>a.textContent.trim().replace(/\s+/g,' ').slice(0,60)+' | '+a.href).filter(s=>/privacy|cookie|toegankelijk|duurza|energie|subsid|lening/i.test(s))})
```

- **Colours**: most-used saturated colour = `brand`; a second brand colour = `accent`. CMS stylesheet URLs often list the palette (e.g. `?colors=662382;…;95c11e`).
- **Font**: from `body`/`h1`. Use the Google Fonts stylesheet if it exists there; otherwise a close Google font.
- **Logo**: prefer SVG; PNG fine. Note natural size.
- Follow the duurzaamheid links → find the **energieloket** page, **subsidies** page, **duurzaamheidslening**. Use `get_page_text` to read them.

## 2. Assets

```bash
A=../../packages/tenants/assets/<slug>   # shared by all apps, served at /tenants/<slug>/
mkdir -p $A
curl -sL -o $A/logo.bin "<logo url>"
curl -sL -o $A/favicon.bin "<favicon url>"
file $A/*.bin   # then rename to the real extension (.svg/.png/.ico)
```

## 3. Tenant file

`packages/tenants/src/municipalities/<slug>.ts` (a `Municipality`), then add it to `municipalities/index.ts`. Both apps pick it up from there.

**Root level** (both apps):

- `slug`, `name` ("Kaag en Braassem"), `gemeentecode` (CBS code without "GM", e.g. "1884"; check it in the CBS gemeenten collection, see Ecoscope's README "Energielabels").
- `brand`: logo (`/tenants/<slug>/…`, `height` ~36–40, `alt` "Gemeente …"), favicon.
- `theme.colors`: `ink` (very dark, tinted to brand), `brand`, `brandContrast`, `accent`, `accentContrast`, `surface` (very light brand tint), `line`, `muted`. Leave danger/notice at default. `fonts`: sans, display, stylesheet.
- `copy`: `help` (energieloket, link to the municipality's energieloket page), `footer` (text + Privacy/Cookies/Toegankelijkheid links that exist), `consent`.

**`homeplan`** section (merged over Homeplan's default tenant; unknown keys fail). Only set what differs from default:

- `hosts: ["<slug>.localhost"]` (+ real domain if the user gives one).
- `brand`: `name: "Energiecheck <Gemeente>"`, `poweredBy: true`. `showName: false` when the logo already contains the municipality name.
- `meta`: title + description. `theme.houseColor`: soft pastel of the brand/accent.
- `copy`: `homeIntro` (and `disclaimer` if needed).

All texts: write in **je/jouw** (the generic UI does), not u/uw. Give every text an English version as `{ nl: "…", en: "…" }` (plain strings work but show Dutch on `/en`); see [i18n.md](../../docs/i18n.md).
- `schemes`: only real, current municipal regelingen that match a measure in `packages/model/src/building.ts` (insulation, installations, `solar`, `battery`, `hp`, `ev`), or `any`. A cap shared by several measures must not be modelled per measure, because that overstates the amount. Loans: `kind: "loan"`, amount `{ type: "fixed", value: 0 }` (info only). Skip schemes for measures the planner doesn't have (e.g. groene daken) and say so in a code comment. Never invent amounts; national ISDE is already in `calc`.
- `steps`, `packages`, `calc`, `inputDefaults`: leave at default unless the site gives a reason. If a measure is switched off in `steps`, list `packages` without it. A municipality with a heat network plan can add its own package. Keep a default package with `{ id: "basis" }`, or change part of it with `{ id: "warmtepomp", recommendWhen: null }`.

**`ecoscope`** section: `hosts: ["<slug>.localhost"]`, `brand: { name: "Ecoscope" }`, `meta: { title: "Ecoscope <Gemeente>", description: "Ecoscope voor de gemeente <Gemeente>." }`.

## 4. Deploy config (workers.dev Worker)

Until the app runs on its own domain, every municipality has its own Worker at `<slug>.<account>.workers.dev`. Details: [.claude/docs/deploy.md](../../docs/deploy.md) ("Managing the Workers").

1. `wrangler.jsonc`, under `env`, add (copy the `kaag-en-braassem` block):
   ```jsonc
   "<slug>": {
     "name": "<slug>",
     "vars": { "BASE_DOMAIN": "", "DEFAULT_TENANT": "", "TENANT": "<slug>" }
   }
   ```
   `name` is required: without it wrangler names the Worker `homeplan-<slug>` and the URL changes. Vars are not inherited, so keep all three.
2. `package.json`: add `"deploy:<slug>": "CLOUDFLARE_ENV=<slug> pnpm run deploy"` (`deploy:all` and CI pick up the env from `wrangler.jsonc` automatically).
3. `pnpm cf-typegen` (updates `worker-configuration.d.ts`, which is committed).
4. Do the same in `apps/ecoscope` (`wrangler.jsonc` env with `"name": "ecoscope-<slug>"`, `deploy:<slug>` script, `pnpm cf-typegen`). Its URL is `ecoscope-<slug>.<account>.workers.dev`. It needs a login: its own Auth0 application and Auth0 database `ecoscope-<slug>`, the vars `AUTH0_DOMAIN`/`AUTH0_CLIENT_ID`/`AUTH0_CONNECTION` and `secrets.required` in the env block, an entry in the GitHub secret `ECOSCOPE_WORKER_SECRETS` (steps in the Ecoscope README, "Login (Auth0)"; creating the Auth0 application or database and setting secrets are outward-facing, so only when the user asks). Bindings are not inherited either: copy the env's `kv_namespaces` line (`ENERGIELABELS`, same id as the top level) too, or the map has no registered energielabels (`wrangler.test.ts` checks this).

Deploying happens in CI when the PR is merged: `.github/workflows/deploy-homeplan.yml` picks up the new env and uploads `EP_ONLINE_API_KEY` from the GitHub repository secret with the deploy, so no manual `wrangler secret put` is needed.

Deploying by hand is outward-facing: only when the user asks. Then the secret must be set by hand too:

```bash
pnpm deploy:<slug>
pnpm wrangler secret put EP_ONLINE_API_KEY --env <slug>   # the user enters the key; the Worker must exist first
pnpm build                                                # restore the default build in build/
```

Fill its energielabels (the key is in `apps/ecoscope/.env`; outward-facing too, so only when the user asks), from `apps/ecoscope`:

```bash
pnpm energielabels <slug>            # downloads the EP-Online totaalbestand, writes KV labels:<slug> (remote)
pnpm energielabels <slug> --local    # the same for `pnpm dev`
```

It needs the municipality's `gemeentecode`. Check: `pnpm exec wrangler kv key list --binding ENERGIELABELS --remote` lists `labels:<slug>`.

Check `https://<slug>.<account>.workers.dev` (account subdomain: `michaelkoelewijn91`): right huisstijl, and `/api/address?postcode=…&houseNumber=…&houseNumberAddition=` gives a sensible `year`.

## 5. Check

```bash
pnpm tenants:check && pnpm typecheck && pnpm lint
pnpm --filter @sustainability/tenants test   # shared data: assets exist, WCAG contrast
```

Both fail on WCAG AA contrast: darken `brand`/`muted` or switch `*Contrast` until it passes.

Preview: `preview_start` `dev`, open `/?tenant=<slug>`, screenshot. Check logo size, colours, intro text, and the help, schemes and footer on the last step (`actions`). The shared data also shows in Ecoscope without extra work: `preview_start` `ecoscope`, `/?tenant=<slug>` (logo, colours, help, footer).

## 6. Report

Short: files added (package municipality file + assets, wrangler/package.json), colours/font used, which regelingen were included and which skipped (and why), that the production domain still needs to be in `hosts` if not given, and the workers.dev URL (or the `pnpm deploy:<slug>` command if not deployed yet). Don't commit unless asked.
