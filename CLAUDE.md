# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**Always** use `pnpm` — never `npm` or `yarn`.

## Monorepo

pnpm workspace + Turborepo. Apps live in `apps/<name>` (Homeplan: `apps/homeplan`, Ecoscope: `apps/ecoscope`, same stack), shared code in `packages/` (`@sustainability/tenants`: the whitelabel core plus the municipality data and assets both apps share, see [Tenants](.claude/docs/tenants.md); `@sustainability/model`: the home scan calculation model, see [Home scan](.claude/docs/home-scan.md); `@sustainability/pdok`: the Kadaster/PDOK, 3DBAG, CBS and EP-Online endpoints and lookups both apps use, see [Address lookup](.claude/docs/address-lookup.md); `@sustainability/config`: the Vite, Vitest and ESLint configs and the `sustainability-workers` deploy script both apps use). Run app scripts in the app folder or with `pnpm --filter <app> <script>`; root `pnpm dev|build|typecheck|lint|test` runs them for every app via turbo. Apps never import from each other.

The docs and skills below are about **Homeplan**: their file paths (`app/…`, `public/…`, `wrangler.jsonc`, …) are relative to `apps/homeplan`; `packages/…` paths are relative to the repo root.

## Release workflow (always applies)

Nothing deploys automatically: a merge to `main` only versions and tags; production is deployed by hand from a tag. Details in [Deploy](.claude/docs/deploy.md) ("Release and deploy", "PR previews").

1. **PR**: every change goes through a PR from a feature branch. A PR that changes an app or package gets a changeset (`pnpm changeset` at the repo root, or write `.changeset/<name>.md` with frontmatter `"<package>": patch|minor|major` and one changelog line). Docs- or CI-only PRs need none. CI fails a PR that changes an app or package without one (`pnpm changeset status`; for a docs-only change inside an app or package, add `pnpm changeset --empty`). A bump of a shared package also patch-bumps the apps that use it.
2. **Merge**: never merge a PR (also not "Version packages") on your own, even when CI is green. Merge only when the user explicitly asks to merge that PR. No GitHub review approval is needed.
3. **Version packages PR**: after a merge to `main`, `.github/workflows/release.yml` opens or updates the PR "Version packages" (branch `changeset-release/main`) with new versions and `CHANGELOG.md`'s. `release.yml` then starts CI on it itself (`workflow_dispatch`, as a PR made with `GITHUB_TOKEN` triggers nothing); if that fails: Actions → CI → Run workflow on `changeset-release/main`. Never run `pnpm changeset version` or `pnpm changeset git-tag` by hand.
4. **Tags and releases**: merging "Version packages" runs the publish step of `changesets/action` (`pnpm changeset git-tag`): it tags each new version as `<package>@<version>`, e.g. `homeplan@1.2.0`, `ecoscope@1.0.3`, `@sustainability/tenants@1.1.0`, and creates a GitHub release per tag with its changelog entry. All packages are private: nothing is published to npm (the PR text "published to npm automatically" is the action's fixed wording), and nothing deploys.
5. **Deploy (by hand)**: Actions → Deploy Homeplan (or Deploy Ecoscope) → Run workflow → Use workflow from: `main` → Version `1.2.0` (deploys tag `homeplan@1.2.0` / `ecoscope@1.2.0`; empty = the app's latest tag). It deploys every municipality's Worker, refuses to run from anything but `main`, and fails early on an unknown version. An older version is a rollback.
6. **Previews**: opt-in per PR with the label `preview-homeplan` (Worker `homeplan-pr-<number>` on workers.dev) or `preview-ecoscope` (Worker `ecoscope-pr-<number>`). The URL appears in a bot comment; removing the label or closing/merging the PR deletes the preview Worker.

## Index

Read the relevant file before working in that area:

- [Stack](.claude/docs/stack.md) — frameworks, libraries, and package manager in use
- [Commands](.claude/docs/commands.md) — install, dev, build, start, typecheck, lint
- [Routing and data loading](.claude/docs/routing.md) — read before adding or changing routes, loaders, or actions (also points to the React Router skill)
- [Styling and UI](.claude/docs/styling-and-ui.md) — read before touching Tailwind theme or Radix components
- [Forms](.claude/docs/forms.md) — read before building or changing a form or its action
- [Home scan](.claude/docs/home-scan.md) — read before changing the flow, steps, building score, measures, packages, calculation, ISDE or cost values
- [Languages / i18n](.claude/docs/i18n.md) — read before adding or changing any user-facing text (NL + EN, `/` and `/en`)
- [Tenants / whitelabel](.claude/docs/tenants.md) — the app is whitelabel (one deployment, many municipalities); read before any UI, copy, colour, calc or step change, and to add a municipality
- [Deploy](.claude/docs/deploy.md) — read before releasing or deploying, managing the Cloudflare Workers (envs, secrets, vars, logs, rollback), or touching `wrangler.jsonc`, `workers/` or tenant subdomains
- [Address lookup](.claude/docs/address-lookup.md) — read before touching "Zoek mijn woning", `/api/address`, the Kadaster/PDOK (BAG) integration, the WOZ-waarde lookup (LV WOZ), roof/solar data (3DBAG) or the energielabel (EP-Online)
- [Ecoscope Overzicht](.claude/docs/ecoscope-overzicht.md) — read before touching Ecoscope's `/overzicht` view, its layout route and shared state, `lib/overzicht.ts`, `/api/buurt` (CBS) or its shadcn charts (`components/charts.tsx`, `components/ui/chart.tsx`); paths relative to `apps/ecoscope`
- [Add a municipality](.claude/skills/add-tenant/SKILL.md) — read before adding a new gemeente/tenant from its website
- [3D house](.claude/skills/house-3d/SKILL.md) — read before touching `app/components/house/`
- [Publish as Artifact](.claude/skills/publish-artifact/SKILL.md) — read before building and publishing the app as a claude.ai Artifact
- [Turborepo](.claude/skills/turborepo/SKILL.md) — read before touching `turbo.json`, workspace scripts, caching or CI (points to the docs bundled in `node_modules/turbo/docs`)
- [Code style](.claude/docs/code-style.md) — path alias and ESLint rules
- [Git workflow](.claude/docs/git-workflow.md) — read before any commit or push
- [Response style](.claude/docs/response-style.md) — always follow: how compact replies should be
