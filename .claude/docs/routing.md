# Routing and data loading

- Routes are declared in `app/routes.ts`; route modules live in `app/routes/`. The app shell (document, `<Links>`, `<Scripts>`, error boundary) is `app/root.tsx`.
- Route modules use React Router's generated types: import from `./+types/<route-name>` (e.g. `Route.LoaderArgs`, `Route.ComponentProps`). These are generated into `.react-router/` (gitignored) by `react-router typegen`, which `pnpm typecheck` runs, so run it after adding or renaming routes.
- Load data with route `loader`/`clientLoader` and mutate with `action`, rather than fetching in components with `useEffect`.
- The `root.tsx` loader resolves the tenant per request (`app/tenants/resolve.server.ts`); read it with `useTenant()`.

## React Router skill

`.claude/skills/react-router/` is the official React Router agent skill (shipped with `create-react-router`). Use it for routing, loaders/actions, forms, fetchers, SSR/SPA, and middleware questions; it points to the installed package's docs for version-specific details.
