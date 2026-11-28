#!/usr/bin/env node
// Lists every Worker in the app's wrangler.jsonc (run in the app folder): the top-level one ("" = no CLOUDFLARE_ENV) plus one per env.
//   sustainability-workers           → JSON for the GitHub Actions matrix: [{"name":"homeplan","env":""},…]
//   sustainability-workers --deploy  → deploys them one by one (`pnpm deploy:all`), stops at the first failure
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
