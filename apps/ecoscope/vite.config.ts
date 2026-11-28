import { appViteConfig } from "@sustainability/config/vite";

export default appViteConfig({
  // Leaflet is imported dynamically (client only); pre-bundle it so the first page load doesn't trigger a re-optimise.
  optimizeDeps: { include: ["leaflet"] },
});
