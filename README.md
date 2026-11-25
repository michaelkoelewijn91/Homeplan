# Sustainability monorepo

pnpm-workspace met [Turborepo](https://turborepo.com).

| Map | Wat |
| --- | --- |
| [apps/homeplan](apps/homeplan) | Homeplan: whitelabel woningscan voor gemeenten (React Router 8 + Cloudflare Workers) |
| `packages/` | Gedeelde code (nog leeg) |

## Aan de slag

```bash
pnpm install                    # alle apps
pnpm dev                        # alle apps in dev-modus (turbo)
pnpm build | typecheck | lint | test
pnpm --filter homeplan <script> # één script van één app
```

Gebruik altijd `pnpm`, nooit `npm` of `yarn`. Per app: zie de README in de app-map.
