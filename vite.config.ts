import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { existsSync } from "node:fs";
import { defineConfig } from "vite";

// Server-only secrets (e.g. EP_ONLINE_API_KEY) from a local .env into process.env for `pnpm dev`.
// Vite itself only exposes VITE_* vars to import.meta.env. In production, set them in the environment.
if (existsSync(".env")) process.loadEnvFile();

export default defineConfig({
  plugins: [tailwindcss(), reactRouter()],
  resolve: {
    tsconfigPaths: true,
  },
});
