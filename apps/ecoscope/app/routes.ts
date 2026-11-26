import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("api/address", "routes/api.address.ts"),
  route("api/address/suggest", "routes/api.address.suggest.ts"),
  route("api/panden", "routes/api.panden.ts"),
] satisfies RouteConfig;
