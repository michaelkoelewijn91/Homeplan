# Code style

- Path alias `~/*` maps to `app/*` (see `tsconfig.json`).
- ESLint ignores unused args/vars prefixed with `_`. Don't use empty destructuring like `meta({}: Route.MetaArgs)`; `no-empty-pattern` rejects it.
