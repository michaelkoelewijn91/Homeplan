import { defineConfig } from "vitest/config";

// Separate from vite.config.ts so tests don't boot the React Router plugin.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: { include: ["app/**/*.test.ts"] },
});
