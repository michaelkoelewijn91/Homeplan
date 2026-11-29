# Sustainability monorepo

pnpm-workspace met [Turborepo](https://turborepo.com). Beide apps zijn whitelabel (één deployment, veel gemeenten) en draaien op React Router 8 + Vite + Tailwind 4 op Cloudflare Workers.

| Map | Wat |
| --- | --- |
| [apps/homeplan](apps/homeplan) | Homeplan: woningscan en verduurzamingsplan per woning, met 3D-huis (dakvorm en bouwlagen uit 3DBAG) |
| [apps/ecoscope](apps/ecoscope) | Ecoscope: woningen op de kaart en in een (toetsenbord-toegankelijke) lijst, plus `/overzicht` met CBS-buurtcijfers |
| [packages/tenants](packages/tenants) | `@sustainability/tenants`: whitelabel-kern, gemeentedata en -assets; tenant-resolver in `@sustainability/tenants/server` |
| [packages/model](packages/model) | `@sustainability/model`: rekenmodel van de woningscan (gebouw, maatregelen, plan) |
| [packages/pdok](packages/pdok) | `@sustainability/pdok`: Kadaster/PDOK (BAG), LV WOZ, 3DBAG, CBS en EP-Online, plus de lookup-cache |
| [packages/config](packages/config) | `@sustainability/config`: gedeelde Vite-, Vitest- en ESLint-config en het `sustainability-workers` deploy-script |

Apps importeren nooit uit elkaar; gedeelde code staat in `packages/`. De `/api`-routes van beide apps hebben rate limiting (120 calls per minuut per IP).

## Aan de slag

```bash
pnpm install                    # alle apps en packages
pnpm dev                        # alle apps in dev-modus (turbo)
pnpm build | typecheck | lint | test
pnpm --filter homeplan <script> # één script van één app (of: pnpm homeplan <script>)
```

Gebruik altijd `pnpm`, nooit `npm` of `yarn`. Per app: zie de README in de app-map.

## CI en deploy

- Elke PR naar `main` draait [CI](.github/workflows/ci.yml) (job `checks`, meldt zich altijd, dus geschikt als verplichte check). Wijzigt de PR een app, package, root-buildbestand of de CI-setup, dan draaien typecheck, lint, test en build voor alle apps en packages, en moet er een changeset zijn; PRs die alleen docs, `.claude/` of andere workflows raken slagen meteen. CI draait ook op elke merge naar `main` (vult de cache) en kan altijd met de hand (Actions → CI → Run workflow).
- Versies via [Changesets](https://github.com/changesets/changesets): zet in elke PR een changeset (`pnpm changeset`). Na de merge houdt [Release](.github/workflows/release.yml) een PR "Version packages" bij; merge je die, dan komen er tags als `homeplan@1.2.0` / `ecoscope@1.0.3`. Productie deployt alleen met de hand vanaf zo'n tag: Actions → [Deploy Homeplan](.github/workflows/deploy-homeplan.yml) / [Deploy Ecoscope](.github/workflows/deploy-ecoscope.yml) → Run workflow (Use workflow from: `main`) → vul bij Version het versienummer in, bijv. `1.2.0` (leeg = nieuwste tag van die app). Een oudere versie is een rollback. Niets deployt automatisch.
- Een PR wordt niet vanzelf gemerged, ook niet als CI groen is: alleen als daar expliciet om gevraagd wordt. Een merge op `main` deployt niets; de deploy op een tag gaat naar alle gemeenten tegelijk.
- Een PR-preview op workers.dev komt er alleen met het label `preview-homeplan` of `preview-ecoscope`; label weghalen, sluiten of mergen verwijdert de Worker weer.

Meer documentatie: [CLAUDE.md](CLAUDE.md) en [.claude/docs](.claude/docs).
