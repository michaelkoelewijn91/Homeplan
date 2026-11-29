import { cloudflare } from "@cloudflare/vite-plugin";
import { reactRouter } from "@react-router/dev/vite";
import { tenantAssets } from "@sustainability/tenants/vite";
import tailwindcss from "@tailwindcss/vite";
import { existsSync, readFileSync } from "node:fs";
import { defineConfig, type Plugin, type UserConfig } from "vite";

export type AppViteOptions = {
  /**
   * Load server-only secrets (e.g. EP_ONLINE_API_KEY) from a local .env into process.env for `pnpm dev`.
   * Vite itself only exposes VITE_* vars to import.meta.env. In production they are Worker vars/secrets
   * (wrangler.jsonc, `wrangler secret put`).
   */
  loadDotEnv?: boolean;
  optimizeDeps?: UserConfig["optimizeDeps"];
};

/** Vite config shared by the apps: React Router on workerd (Cloudflare), Tailwind and the tenant assets. */
export function appViteConfig({ loadDotEnv = false, optimizeDeps }: AppViteOptions = {}) {
  if (loadDotEnv && existsSync(".env")) process.loadEnvFile();
  // The app's own version (managed by Changesets), so it matches the deployed tag `<app>@<version>`.
  const { version } = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };

  return defineConfig({
    plugins: [
      cloudflare({ viteEnvironment: { name: "ssr" } }),
      tailwindcss(),
      tenantAssets(),
      appVersionHeaders(version),
      reactRouter(),
    ],
    // Read by the Worker entry (workers/app.ts) for the x-app-version response header.
    define: { __APP_VERSION__: JSON.stringify(version) },
    ...(optimizeDeps && { optimizeDeps }),
    resolve: {
      tsconfigPaths: true,
    },
  });
}

/**
 * Emits `_headers` into the client build, so static assets (served by Workers Static Assets, without the Worker)
 * also carry x-app-version. Same header as `withAppVersion` in ./worker.ts (not imported: Node loads this config
 * without resolving extensionless imports).
 */
function appVersionHeaders(version: string): Plugin {
  return {
    name: "sustainability-app-version-headers",
    generateBundle() {
      if (this.environment.name !== "client") return;
      this.emitFile({ type: "asset", fileName: "_headers", source: `/*\n  x-app-version: ${version}\n` });
    },
  };
}
