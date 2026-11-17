import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("solar", "routes/solar-savings.tsx"),
] satisfies RouteConfig;
