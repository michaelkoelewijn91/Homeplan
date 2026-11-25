# Code style

- Path alias `~/*` maps to the app's own `app/*` (see each app's `tsconfig.json`, e.g. `apps/homeplan/app/*`). Apps never import from each other; shared code goes in `packages/`.
- ESLint ignores unused args/vars prefixed with `_`. Don't use empty destructuring like `meta({}: Route.MetaArgs)`; `no-empty-pattern` rejects it.
