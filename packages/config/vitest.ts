import { defineConfig } from "vitest/config";

/** Vitest config shared by the apps; separate from vite.config.ts so tests don't boot the React Router plugin. */
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: { include: ["app/**/*.test.ts"] },
});
