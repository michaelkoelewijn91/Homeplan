# Stack

**Monorepo**: pnpm workspace (`apps/*`, `packages/*`) + **Turborepo** (`turbo.json` in the root). One `pnpm-lock.yaml` in the root. Below is the Homeplan stack (`apps/homeplan`); every path is relative to that folder.

- **React Router 8**, framework mode (SSR enabled in `react-router.config.ts`), built on Vite 8
- **Tailwind CSS 4**, via the `@tailwindcss/vite` plugin
- **Radix UI** primitives via the unified `radix-ui` package (unstyled; styled with Tailwind). Ecoscope has it too, so both apps use the same primitives
- **react-hook-form** + **Zod** (via `@hookform/resolvers`) for forms and validation
- **ESLint** (flat config shared by both apps in `packages/config/eslint.js`, re-exported by `eslint.config.js`: `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`)
- **Cloudflare Workers** hosting via `@cloudflare/vite-plugin` + `wrangler` (see [deploy.md](deploy.md))
- **pnpm** as the package manager — always use `pnpm`, never `npm` or `yarn`, and keep the root `pnpm-lock.yaml` as the only lockfile

Tests: Vitest (`vitest.config.ts` → `packages/config/vitest.ts`, files `app/**/*.test.ts`).
