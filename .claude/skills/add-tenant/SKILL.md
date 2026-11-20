---
name: add-tenant
description: Add a new municipality (gemeente / tenant) to the whitelabel planner, taking its huisstijl, logo, favicon, energieloket, subsidies and footer links from the municipality's website. Use when asked to add, onboard or set up a new gemeente, municipality or tenant, or to restyle an existing one from its website.
---

# Add a municipality (tenant)

Read [.claude/docs/tenants.md](../../docs/tenants.md) first for the rules. Reference example: `app/tenants/kaag-en-braassem.ts` (real municipality). Every option and its default is in `app/tenants/schema.ts` and `app/tenants/default.ts`.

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

Create `app/tenants/<slug>.ts` with `defineTenant`. Only set what differs from default:

- `slug`, `hosts: ["<slug>.localhost"]` (+ real domain if the user gives one).
- `brand`: `name: "Energiecheck <Gemeente>"`, logo (`height` ~36–40), favicon, `poweredBy: true`. `showName: false` when the logo already contains the municipality name.
- `meta`: title + description.
- `theme.colors`: `ink` (very dark, tinted to brand), `brand`, `brandContrast`, `accent`, `accentContrast`, `surface` (very light brand tint), `line`, `muted`. Leave danger/notice at default. `fonts`: sans, display, stylesheet.
- `copy`: `homeIntro`, `help` (energieloket, link to the municipality's energieloket page), `footer` (text + Privacy/Cookies/Toegankelijkheid links that exist). Write in **je/jouw** (the generic UI does), not u/uw.
- `schemes`: only real, current municipal regelingen that match a planner measure (`solar`, `battery`, `hp`, `ev`, or `any`). Loans: `kind: "loan"`, amount `{ type: "fixed", value: 0 }` (info only). Skip schemes for measures the planner doesn't have (e.g. isolatie) and say so in a code comment. Never invent amounts; national ISDE is already in `calc`.
- `steps`, `calc`, `inputDefaults`: leave at default unless the site gives a reason.

Then add it to the `tenants` array in `app/tenants/registry.ts`.

Until the app runs on its own domain, also give the municipality a workers.dev Worker: an `env.<slug>` block in `wrangler.jsonc` (copy an existing one, set `TENANT`), a `deploy:<slug>` script in `package.json`, and add it to `deploy:all`. See `.claude/docs/deploy.md`.

## 4. Check

```bash
pnpm tenants:check && pnpm typecheck && pnpm lint
```

`tenants:check` fails on WCAG AA contrast: darken `brand`/`muted` or switch `*Contrast` until it passes.

Preview: `preview_start` `dev`, open `/?tenant=<slug>`, screenshot. Check logo size, colours, intro text, and the help/footer on the last step.

## 5. Report

Short: files added, colours/font used, which regelingen were included and which skipped (and why), and that the production domain still needs to be in `hosts` if not given. Don't commit unless asked.
