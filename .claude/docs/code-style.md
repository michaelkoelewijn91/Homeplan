# Code style

- Path alias `~/*` maps to the app's own `app/*` (see each app's `tsconfig.json`, e.g. `apps/homeplan/app/*`). Apps never import from each other; shared code goes in `packages/` and is imported by package name (e.g. `@sustainability/tenants`, added as `"workspace:*"`). Packages ship TS source (no build step) and never import from an app.
- ESLint ignores unused args/vars prefixed with `_`. Don't use empty destructuring like `meta({}: Route.MetaArgs)`; `no-empty-pattern` rejects it.
