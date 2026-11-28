import { type RouteConfig, index, layout, route } from "@react-router/dev/routes";

// Every route sits under root, whose `middleware` (the auth guard, `~/lib/auth.server`) runs first; only `login`,
// `auth/callback` and `logout` are open.
export default [
  layout("routes/layout.tsx", [index("routes/kaart.tsx"), route("overzicht", "routes/overzicht.tsx")]),
  route("login", "routes/login.tsx"),
  route("auth/callback", "routes/auth.callback.ts"),
  route("logout", "routes/logout.ts"),
  route("api/address", "routes/api.address.ts"),
  route("api/address/suggest", "routes/api.address.suggest.ts"),
  route("api/panden", "routes/api.panden.ts"),
  route("api/pand", "routes/api.pand.ts"),
  route("api/buurt", "routes/api.buurt.ts"),
] satisfies RouteConfig;
