import { cloudflare } from "@cloudflare/vite-plugin";
import { reactRouter } from "@react-router/dev/vite";
import { tenantAssets } from "@sustainability/tenants/vite";
import tailwindcss from "@tailwindcss/vite";
import { existsSync } from "node:fs";
import { defineConfig, type UserConfig } from "vite";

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

  return defineConfig({
    plugins: [cloudflare({ viteEnvironment: { name: "ssr" } }), tailwindcss(), tenantAssets(), reactRouter()],
    ...(optimizeDeps && { optimizeDeps }),
    resolve: {
      tsconfigPaths: true,
    },
  });
}
