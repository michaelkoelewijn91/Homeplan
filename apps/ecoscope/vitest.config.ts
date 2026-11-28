import { fileURLToPath } from "node:url";

import shared from "@sustainability/config/vitest";
import { mergeConfig } from "vitest/config";

export default mergeConfig(shared, {
  // Server modules import `cloudflare:workers` (only in workerd); tests get a plain object to fill.
  resolve: { alias: { "cloudflare:workers": fileURLToPath(new URL("./test/cloudflare-workers.ts", import.meta.url)) } },
});
