import { withAppVersion } from "@sustainability/config/worker";
import { createRequestHandler } from "react-router";

/** The app version from package.json, injected at build time (packages/config/vite.ts). */
declare const __APP_VERSION__: string;

const requestHandler = createRequestHandler(() => import("virtual:react-router/server-build"), import.meta.env.MODE);

export default {
  async fetch(request) {
    return withAppVersion(await requestHandler(request), __APP_VERSION__);
  },
} satisfies ExportedHandler<Env>;
