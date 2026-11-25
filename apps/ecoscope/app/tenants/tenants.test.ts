import { municipalities } from "@sustainability/tenants";
import { describe, expect, it } from "vitest";

import { registryProblems, tenants } from "./registry";

describe("ecoscope tenants", () => {
  it("has one tenant per shared municipality, with its theme", () => {
    expect(registryProblems()).toEqual([]);
    for (const m of municipalities) {
      const tenant = tenants.find((t) => t.slug === m.slug);
      expect(tenant?.theme.colors.brand).toBe(m.theme.colors.brand);
      expect(tenant?.brand.logo).toEqual(m.brand.logo);
    }
  });
});
