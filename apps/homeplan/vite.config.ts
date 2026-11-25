import { cloudflare } from "@cloudflare/vite-plugin";
import { reactRouter } from "@react-router/dev/vite";
import { tenantAssets } from "@sustainability/tenants/vite";
import tailwindcss from "@tailwindcss/vite";
import { existsSync } from "node:fs";
import { defineConfig } from "vite";

// Server-only secrets (e.g. EP_ONLINE_API_KEY) from a local .env into process.env for `pnpm dev`.
// Vite itself only exposes VITE_* vars to import.meta.env. In production they are Worker vars/secrets (wrangler.jsonc, `wrangler secret put`).
if (existsSync(".env")) process.loadEnvFile();

export default defineConfig({
  plugins: [cloudflare({ viteEnvironment: { name: "ssr" } }), tailwindcss(), tenantAssets(), reactRouter()],
  resolve: {
    tsconfigPaths: true,
  },
});
