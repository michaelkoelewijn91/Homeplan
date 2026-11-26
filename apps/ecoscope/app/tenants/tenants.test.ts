import { municipalities } from "@sustainability/tenants";
import { describe, expect, it } from "vitest";

import { registryProblems, tenants } from "./registry";

describe("ecoscope tenants", () => {
  it("has one tenant per municipality with an ecoscope section, with its theme", () => {
    expect(registryProblems()).toEqual([]);
    for (const m of municipalities.filter((m) => m.ecoscope)) {
      const tenant = tenants.find((t) => t.slug === m.slug);
      expect(tenant?.meta.title).toBe(m.ecoscope?.meta?.title);
      expect(tenant?.theme.colors.brand).toBe(m.theme.colors.brand);
      expect(tenant?.brand.logo).toEqual(m.brand.logo);
    }
  });
});
