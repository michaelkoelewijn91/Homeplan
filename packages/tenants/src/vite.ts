import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

/** Shared municipality assets (logo, favicon, fonts), served at /tenants/<slug>/…. */
export const tenantAssetsDir = fileURLToPath(new URL("../assets", import.meta.url));

const contentTypes: Record<string, string> = {
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".css": "text/css",
};

/** Asset paths relative to `tenantAssetsDir`, with forward slashes. */
export function tenantAssetFiles(): string[] {
  return (readdirSync(tenantAssetsDir, { recursive: true }) as string[])
    .filter((rel) => statSync(join(tenantAssetsDir, rel)).isFile())
    .map((rel) => rel.split(sep).join("/"));
}

/**
 * Serves the shared municipality assets at /tenants/ in dev and emits them into the client build,
 * as if they were in the app's public/ folder.
 */
export function tenantAssets(): Plugin {
  return {
    name: "sustainability-tenant-assets",
    configureServer(server) {
      server.middlewares.use("/tenants", (req, res, next) => {
        const file = join(tenantAssetsDir, decodeURIComponent((req.url ?? "").split("?")[0]));
        if (!file.startsWith(tenantAssetsDir + sep) || !existsSync(file) || !statSync(file).isFile()) return next();
        res.setHeader("Content-Type", contentTypes[extname(file).toLowerCase()] ?? "application/octet-stream");
        createReadStream(file).pipe(res);
      });
    },
    generateBundle() {
      if (this.environment.name !== "client") return;
      for (const rel of tenantAssetFiles()) {
        this.emitFile({ type: "asset", fileName: `tenants/${rel}`, source: readFileSync(join(tenantAssetsDir, rel)) });
      }
    },
  };
}
