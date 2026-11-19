// Renders the production build of the home route to a static folder that works as an Artifact.
// Usage (from the project root, after `pnpm build`): node .claude/skills/publish-artifact/scripts/export-static.mjs <outDir>
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createRequestHandler } from "react-router";

const outDir = process.argv[2];
if (!outDir) {
  console.error("Usage: export-static.mjs <outDir>");
  process.exit(1);
}

const root = process.cwd();
const build = await import(pathToFileURL(join(root, "build/server/index.js")).href);
const response = await createRequestHandler(build, "production")(new Request("http://localhost/"));
if (response.status !== 200) {
  console.error(`Render failed with status ${response.status}`);
  process.exit(1);
}

// The Artifact is served from a sub path, so assets must be relative and the router basename must follow the page URL.
const html = (await response.text())
  .replaceAll('"/assets/', '"./assets/')
  .replace('"basename":"/"', '"basename":location.pathname');
if (!html.includes('"basename":location.pathname')) {
  console.error("Could not rewrite the router basename; check the rendered HTML.");
  process.exit(1);
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "index.html"), html);
cpSync(join(root, "build/client"), outDir, { recursive: true });
console.log(`Exported to ${outDir}`);
