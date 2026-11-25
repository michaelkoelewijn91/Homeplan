import { type RouteConfig, route } from "@react-router/dev/routes";

export default [
  route("api/address", "routes/api.address.ts"),
  // One route for every language ("/" = Dutch, "/en" = English), so switching keeps the form state.
  route(":lang?", "routes/home.tsx"),
] satisfies RouteConfig;
