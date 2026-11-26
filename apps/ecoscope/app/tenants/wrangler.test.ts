import { experimental_readRawConfig } from "wrangler";
import { describe, expect, it } from "vitest";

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
