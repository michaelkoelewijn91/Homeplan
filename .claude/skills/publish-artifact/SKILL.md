---
name: publish-artifact
description: Build the Homeplan app and publish it as a claude.ai Artifact (or update the existing one). Use when asked to run the build and make/update an artifact, share the planner as a page, or publish a new version of the app.
---

# Build and publish the app as an Artifact

Homeplan lives in `apps/homeplan`: every path and `pnpm` command in this skill is relative to that folder (or use `pnpm --filter homeplan <script>` from the root).

The app is SSR (React Router). An Artifact can only host static files, so we render the home route once from the server build and publish that HTML plus `build/client` as a multi-file Artifact.

## Existing artifact

Update this one unless the user asks for a new one (keeps the link people already have):

- **Homeplan — je woning verduurzamen**: https://claude.ai/artifact/TpLExfN5j1h2w7r78yMR8x

Tenant demos (one artifact per tenant, export with `--tenant <slug>`):

- **kaag-en-braassem**: https://claude.ai/artifact/N7p51b5Rdi1WeGDs1Y4P8A

`?tenant=` on an artifact URL does nothing: the tenant is baked in at export time, and the param only works on the dev server. The same goes for the language: an export is one language (`--locale en` for English, default Dutch) without the language switch, so an English demo is its own artifact.

If it is gone, find it with `Artifact` `action: "list"`.

## Steps

1. Build:
   ```bash
   pnpm --filter homeplan build
   ```
2. Export to a folder in the scratchpad (never inside the repo):
   ```bash
   (cd apps/homeplan && node scripts/export-static.mjs <scratchpad>/site [--tenant <slug>] [--locale en])
   ```
   Without `--tenant` it exports the default tenant (Homeplan); a municipality demo gets its own artifact, so never publish a tenant export to the default artifact's URL. The script renders `/`, rewrites `"/assets/` → `"./assets/` (and `/tenants/`, `/favicon.ico`) and the router `basename` → `location.pathname`, and copies `build/client` (assets + favicon) next to `index.html`.
3. List the current files of the artifact (`Artifact` `action: "list"`, `scope: "files"`, `url`). Asset names are hashed, so compare with the new `site/assets/`.
4. Publish to the same `url`:
   - `file_path`: `<scratchpad>/site/index.html`, `root`: `<scratchpad>/site`
   - `files`: every file in `site/assets/` plus `favicon.ico` (and for a tenant export its `tenants/<slug>/` files), mapped to the same path (`"assets/x.js": "assets/x.js"`)
   - set every **old** hashed file that is no longer in the build to `null` so it is removed
   - `overwrite_unread`: the existing paths you replace or remove without having read them
   - no `icon` on an update
5. Give the user the link. Mention if you did not open the published page to check it.

## Gotchas

- `assets/manifest-*.js` keeps absolute `/assets/` paths. That's fine: route discovery is `initial`, so the inline manifest in `index.html` is what the router uses.
- `house-world-*.js` is loaded with a relative dynamic `import()`, so it works from the sub path without rewriting.
- Run the script from `apps/homeplan` (the script lives in `apps/homeplan/scripts/`): it resolves `react-router` and `build/` from there. Pass an absolute `<scratchpad>` path.
- The export sets `STATIC_EXPORT=1`, so the root loader returns `addressLookup: false`: the address check shows "not available" instead of calling the `/api/address` resource route, which needs the server.
