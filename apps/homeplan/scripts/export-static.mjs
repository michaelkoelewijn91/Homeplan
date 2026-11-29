// Renders the production build of the home route to a static folder that works as an Artifact.
// Usage (from apps/homeplan, after `pnpm build`):
//   node scripts/export-static.mjs <outDir> [--tenant <slug>] [--locale <nl|en>]
// Without --tenant the default tenant (Homeplan) is exported; without --locale, Dutch.
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createRequestHandler } from "react-router";

const args = process.argv.slice(2);
const tenantFlag = args.indexOf("--tenant");
const tenant = tenantFlag >= 0 ? args.splice(tenantFlag, 2)[1] : "default";
const localeFlag = args.indexOf("--locale");
const locale = localeFlag >= 0 ? args.splice(localeFlag, 2)[1] : "nl";
const outDir = args[0];
if (!outDir || !tenant || !locale) {
  console.error("Usage: export-static.mjs <outDir> [--tenant <slug>] [--locale <nl|en>]");
  process.exit(1);
}
// The server resolves the tenant per request; TENANT forces one (see app/tenants/resolve.server.ts).
process.env.TENANT = tenant;
// Rendered at "/", so LOCALE forces the language (see app/i18n/resolve.server.ts). The page has one language.
process.env.LOCALE = locale;
// No server behind an Artifact: the root loader turns off features that need one (address lookup).
process.env.STATIC_EXPORT = "1";

const root = process.cwd();
// With the Cloudflare Vite plugin, build/server/index.js is the Worker entry (`export default { fetch }`);
// without it, it is a plain React Router server build.
const build = await import(pathToFileURL(join(root, "build/server/index.js")).href);
const request = new Request("http://localhost/");
const response =
  typeof build.default?.fetch === "function"
    ? await build.default.fetch(request, { ...process.env }, { waitUntil() {}, passThroughOnException() {} })
    : await createRequestHandler(build, "production")(request);
if (response.status !== 200) {
  console.error(`Render failed with status ${response.status}`);
  process.exit(1);
}

// The Artifact is served from a sub path, so assets must be relative and the router basename must follow the page URL.
const html = (await response.text())
  .replaceAll('"/assets/', '"./assets/')
  .replaceAll('"/tenants/', '"./tenants/')
  .replaceAll('"/favicon.ico"', '"./favicon.ico"')
  .replace('"basename":"/"', '"basename":location.pathname');
if (!html.includes('"basename":location.pathname')) {
  console.error("Could not rewrite the router basename; check the rendered HTML.");
  process.exit(1);
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "index.html"), html);
// _headers is for Workers Static Assets only; a static export has no use for it.
cpSync(join(root, "build/client"), outDir, { recursive: true, filter: (src) => !src.endsWith("_headers") });
console.log(`Exported tenant "${tenant}" (${locale}) to ${outDir}`);
