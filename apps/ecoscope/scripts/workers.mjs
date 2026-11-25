// Lists every Worker in wrangler.jsonc: the top-level one ("" = no CLOUDFLARE_ENV) plus one per env.
//   node scripts/workers.mjs           → JSON for the GitHub Actions matrix: [{"name":"ecoscope-homeplan","env":""},…]
//   node scripts/workers.mjs --deploy  → deploys them one by one (`pnpm deploy:all`), stops at the first failure
import { execSync } from "node:child_process";
import { experimental_readRawConfig } from "wrangler";

const { rawConfig } = experimental_readRawConfig({ config: "wrangler.jsonc" });
const workers = [
  { name: rawConfig.name, env: "" },
  ...Object.entries(rawConfig.env ?? {}).map(([env, cfg]) => ({ name: cfg.name ?? `${rawConfig.name}-${env}`, env })),
];

if (process.argv.includes("--deploy")) {
  for (const { name, env } of workers) {
    console.log(`\n▶ Deploying ${name}`);
    const childEnv = { ...process.env, CLOUDFLARE_ENV: env };
    if (!env) delete childEnv.CLOUDFLARE_ENV;
    execSync("pnpm run deploy", { stdio: "inherit", env: childEnv });
  }
} else {
  console.log(JSON.stringify(workers));
}
