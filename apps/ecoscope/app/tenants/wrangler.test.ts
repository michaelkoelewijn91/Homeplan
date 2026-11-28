import { readFileSync } from "node:fs";

import { experimental_readRawConfig } from "wrangler";
import { describe, expect, it } from "vitest";

import { tenantClaim } from "~/lib/auth";

// Bindings are not inherited by wrangler envs: a municipality's Worker without ENERGIELABELS shows only estimated labels.
const { rawConfig } = experimental_readRawConfig({ config: "wrangler.jsonc" });
const kv = (config: { kv_namespaces?: { binding: string; id?: string }[] }) =>
  config.kv_namespaces?.find((namespace) => namespace.binding === "ENERGIELABELS");

describe("wrangler.jsonc", () => {
  it("binds ENERGIELABELS at the top level", () => {
    expect(kv(rawConfig)?.id).toMatch(/^[0-9a-f]{32}$/);
  });

  it.each(Object.entries(rawConfig.env ?? {}))("binds the same ENERGIELABELS in env %s", (_, env) => {
    expect(kv(env)?.id).toBe(kv(rawConfig)?.id);
  });
});

// Login: every Worker has its own Auth0 application (one per gemeente), so no two Workers share a client id.
const auth = (config: { vars?: Record<string, unknown>; secrets?: { required?: string[] } }) => ({
  domain: config.vars?.AUTH0_DOMAIN,
  clientId: config.vars?.AUTH0_CLIENT_ID,
  secrets: config.secrets?.required ?? [],
});
const workers = [["(top level)", rawConfig] as const, ...Object.entries(rawConfig.env ?? {})];

describe("wrangler.jsonc login", () => {
  it.each(workers)("configures Auth0 in %s", (_, config) => {
    const { domain, clientId, secrets } = auth(config);
    expect(domain).toMatch(/\.auth0\.com$/);
    expect(clientId).toMatch(/^[A-Za-z0-9]{32}$/);
    expect(secrets).toEqual(expect.arrayContaining(["AUTH0_CLIENT_SECRET", "SESSION_SECRET"]));
  });

  it("gives every Worker its own Auth0 application", () => {
    const ids = workers.map(([, config]) => auth(config).clientId);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

// The Auth0 Action (auth0/tenant-check.js) maps each client id to its gemeente; it must match wrangler.jsonc.
describe("auth0/tenant-check.js", () => {
  const source = readFileSync(new URL("../../auth0/tenant-check.js", import.meta.url), "utf8");

  it.each(workers)("maps the Auth0 application of %s to its gemeente", (_, config) => {
    const tenant = config.vars?.TENANT ?? config.vars?.DEFAULT_TENANT;
    expect(source).toMatch(new RegExp(`"?${String(config.vars?.AUTH0_CLIENT_ID)}"?: "${String(tenant)}"`));
  });

  it("sets the claim the Worker checks", () => {
    expect(source).toContain(`const CLAIM = "${tenantClaim}"`);
  });
});
