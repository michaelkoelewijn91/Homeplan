# Stack

- **React Router 8**, framework mode (SSR enabled in `react-router.config.ts`), built on Vite 8
- **Tailwind CSS 4**, via the `@tailwindcss/vite` plugin
- **Radix UI** primitives via the unified `radix-ui` package (unstyled; styled with Tailwind)
- **react-hook-form** + **Zod** (via `@hookform/resolvers`) for forms and validation
- **ESLint** (flat config in `eslint.config.js`: `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`)
- **Cloudflare Workers** hosting via `@cloudflare/vite-plugin` + `wrangler` (see [deploy.md](deploy.md))
- **pnpm** as the package manager — always use `pnpm`, never `npm` or `yarn`, and keep `pnpm-lock.yaml` as the only lockfile

Tests: Vitest (`vitest.config.ts`, files `app/**/*.test.ts`).
