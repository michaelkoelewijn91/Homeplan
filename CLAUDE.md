# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Stack

- **React Router 8**, framework mode (SSR enabled in `react-router.config.ts`), built on Vite 8
- **Tailwind CSS 4**, via the `@tailwindcss/vite` plugin
- **Radix UI** primitives via the unified `radix-ui` package (unstyled; styled with Tailwind)
- **react-hook-form** + **Zod** (via `@hookform/resolvers`) for forms and validation
- **ESLint** (flat config in `eslint.config.js`: `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`)
- **pnpm** as the package manager — always use `pnpm`, never `npm` or `yarn`, and keep `pnpm-lock.yaml` as the only lockfile

No test framework has been chosen yet.

## Commands

```bash
pnpm install          # install dependencies
pnpm dev              # dev server with HMR at http://localhost:5173
pnpm build            # production build into build/client and build/server
pnpm start            # serve the production build
pnpm typecheck        # react-router typegen && tsc
pnpm lint             # eslint .
```

## Architecture conventions

- Routes are declared in `app/routes.ts`; route modules live in `app/routes/`. The app shell (document, `<Links>`, `<Scripts>`, error boundary) is `app/root.tsx`.
- Route modules use React Router's generated types: import from `./+types/<route-name>` (e.g. `Route.LoaderArgs`, `Route.ComponentProps`). These are generated into `.react-router/` (gitignored) by `react-router typegen`, which `pnpm typecheck` runs, so run it after adding or renaming routes.
- Load data with route `loader`/`clientLoader` and mutate with `action`, rather than fetching in components with `useEffect`.
- Tailwind is imported in `app/app.css` with `@import "tailwindcss";`. Theme customization goes in that file's `@theme` block; there is no `tailwind.config.js`.
- Radix: import primitives as namespaces from the single `radix-ui` package (`import { Dialog, Tooltip } from "radix-ui"`), not from individual `@radix-ui/react-*` packages. Style them with Tailwind classes, using `data-[state=open]:` etc. variants for Radix state attributes. Radix Themes is not installed.
- Forms: define each form's shape and validation as a Zod schema, derive its type with `z.infer<typeof schema>`, and pass `zodResolver(schema)` (from `@hookform/resolvers/zod`) to `useForm`. Reuse the same schema in the route `action` with `schema.safeParse` so client and server validation match.
- Path alias `~/*` maps to `app/*` (see `tsconfig.json`).
- ESLint ignores unused args/vars prefixed with `_`. Don't use empty destructuring like `meta({}: Route.MetaArgs)`; `no-empty-pattern` rejects it.
- `app/welcome/` and the home route are the React Router template's starter content, meant to be replaced.

## React Router skill

`.claude/skills/react-router/` is the official React Router agent skill (shipped with `create-react-router`). Use it for routing, loaders/actions, forms, fetchers, SSR/SPA, and middleware questions; it points to the installed package's docs for version-specific details.
