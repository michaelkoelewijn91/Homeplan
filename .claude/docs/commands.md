# Commands

```bash
pnpm install          # install dependencies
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
