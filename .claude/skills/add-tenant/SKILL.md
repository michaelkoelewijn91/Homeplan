---
name: add-tenant
description: Add a new municipality (gemeente / tenant) to the whitelabel planner, taking its huisstijl, logo, favicon, energieloket, subsidies and footer links from the municipality's website, and setting up its workers.dev Worker (deploy config). Use when asked to add, onboard or set up a new gemeente, municipality or tenant, or to restyle an existing one from its website.
---

# Add a municipality (tenant)

Homeplan lives in `apps/homeplan`: every path and `pnpm` command in this skill is relative to that folder (or use `pnpm --filter homeplan <script>` from the root).

Read [.claude/docs/tenants.md](../../docs/tenants.md) first for the rules, and [home-scan.md](../../docs/home-scan.md) for measures and packages. Reference example: `app/tenants/configs/kaag-en-braassem.ts` (real municipality). Every option and its default is in `app/tenants/schema.ts` and `app/tenants/default.ts`.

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
mkdir -p public/tenants/<slug>
curl -sL -o public/tenants/<slug>/logo.bin "<logo url>"
curl -sL -o public/tenants/<slug>/favicon.bin "<favicon url>"
file public/tenants/<slug>/*.bin   # then rename to the real extension (.svg/.png/.ico)
```

## 3. Tenant file

Create `app/tenants/configs/<slug>.ts` with `defineTenant`. Only set what differs from default:

- `slug`, `hosts: ["<slug>.localhost"]` (+ real domain if the user gives one).
- `brand`: `name: "Energiecheck <Gemeente>"`, logo (`height` ~36–40), favicon, `poweredBy: true`. `showName: false` when the logo already contains the municipality name.
- `meta`: title + description.
- `theme.colors`: `ink` (very dark, tinted to brand), `brand`, `brandContrast`, `accent`, `accentContrast`, `surface` (very light brand tint), `line`, `muted`. Leave danger/notice at default. `fonts`: sans, display, stylesheet.
- `copy`: `homeIntro`, `help` (energieloket, link to the municipality's energieloket page), `footer` (text + Privacy/Cookies/Toegankelijkheid links that exist). Write in **je/jouw** (the generic UI does), not u/uw. Give every text an English version as `{ nl: "…", en: "…" }` (plain strings work but show Dutch on `/en`); see [i18n.md](../../docs/i18n.md).
- `schemes`: only real, current municipal regelingen that match a measure in `app/forms/building.ts` (insulation, installations, `solar`, `battery`, `hp`, `ev`), or `any`. A cap shared by several measures must not be modelled per measure, because that overstates the amount. Loans: `kind: "loan"`, amount `{ type: "fixed", value: 0 }` (info only). Skip schemes for measures the planner doesn't have (e.g. groene daken) and say so in a code comment. Never invent amounts; national ISDE is already in `calc`.
- `steps`, `packages`, `calc`, `inputDefaults`: leave at default unless the site gives a reason. If a measure is switched off in `steps`, list `packages` without it. A municipality with a heat network plan can add its own package.

Then add it to the `tenants` array in `app/tenants/registry.ts`.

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

Deploying is outward-facing: only when the user asks.

```bash
pnpm deploy:<slug>
pnpm wrangler secret put EP_ONLINE_API_KEY --env <slug>   # the user enters the key; the Worker must exist first
pnpm build                                                # restore the default build in build/
```

Check `https://<slug>.<account>.workers.dev` (account subdomain: `michaelkoelewijn91`): right huisstijl, and `/api/address?postcode=…&houseNumber=…&houseNumberAddition=` gives a sensible `year`.

## 5. Check

```bash
pnpm tenants:check && pnpm typecheck && pnpm lint
```

`tenants:check` fails on WCAG AA contrast: darken `brand`/`muted` or switch `*Contrast` until it passes.

Preview: `preview_start` `dev`, open `/?tenant=<slug>`, screenshot. Check logo size, colours, intro text, and the help, schemes and footer on the last step (`actions`).

## 6. Report

Short: files added, colours/font used, which regelingen were included and which skipped (and why), that the production domain still needs to be in `hosts` if not given, and the workers.dev URL (or the `pnpm deploy:<slug>` command if not deployed yet). Don't commit unless asked.
