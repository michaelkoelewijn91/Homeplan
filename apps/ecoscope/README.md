# Ecoscope

React Router 8 + Vite + Tailwind 4 on a Cloudflare Worker (same stack as Homeplan).

```bash
pnpm --filter ecoscope dev
```

## Tenants

Whitelabel per municipality via `@sustainability/tenants`: `app/tenants/registry.ts` makes one tenant per shared municipality (logo, favicon, theme, help, footer come from the package). Preview with `?tenant=<slug>` in dev or `http://<slug>.localhost:<port>`. Resolution is the same as Homeplan (`TENANT`, `BASE_DOMAIN`, `DEFAULT_TENANT`, `TRUST_FORWARDED_HOST`); `wrangler.jsonc` sets `DEFAULT_TENANT=default` so the workers.dev URL shows the default tenant. See [.claude/docs/tenants.md](../../.claude/docs/tenants.md).
