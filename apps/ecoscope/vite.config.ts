import { cloudflare } from "@cloudflare/vite-plugin";
import { reactRouter } from "@react-router/dev/vite";
import { tenantAssets } from "@sustainability/tenants/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [cloudflare({ viteEnvironment: { name: "ssr" } }), tailwindcss(), tenantAssets(), reactRouter()],
  // Leaflet is imported dynamically (client only); pre-bundle it so the first page load doesn't trigger a re-optimise.
  optimizeDeps: { include: ["leaflet"] },
  resolve: {
    tsconfigPaths: true,
  },
});
