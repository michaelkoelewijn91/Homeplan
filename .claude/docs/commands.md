# Commands

## Root (Turborepo, all apps)

```bash
pnpm install                     # install every workspace package; one pnpm-lock.yaml in the root
pnpm dev                         # turbo run dev (every app)
pnpm build                       # turbo run build
pnpm typecheck                   # turbo run typecheck
pnpm lint                        # turbo run lint
pnpm test                        # turbo run test
pnpm --filter <app> <script>     # one script of one app, e.g. pnpm --filter homeplan dev
pnpm add <dep> --filter <app>    # add a dependency to one app (never to the root unless it is repo tooling)
```

## Homeplan (run in `apps/homeplan`, or from the root with `pnpm --filter homeplan <script>`)

```bash
pnpm dev              # dev server with HMR at http://localhost:5173
pnpm build            # production build into build/client and build/server
pnpm start            # build + serve the production build on workerd (vite preview)
pnpm run deploy       # build + wrangler deploy to Cloudflare (see deploy.md)
pnpm cf-typegen       # regenerate worker-configuration.d.ts after changing wrangler.jsonc
pnpm typecheck        # react-router typegen && tsc
pnpm lint             # eslint .
pnpm test             # vitest run
pnpm tenants:check    # validate every tenant config (schema, assets, contrast)
```

## Shared tenants package (`packages/tenants`)

```bash
pnpm --filter @sustainability/tenants test        # municipalities: assets exist, WCAG contrast; merge/registry/resolve
pnpm --filter @sustainability/tenants typecheck
pnpm --filter @sustainability/tenants lint
```

No build step: apps import its TS source directly.
