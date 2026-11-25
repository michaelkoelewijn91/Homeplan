import { describe, expect, it } from "vitest";

import { buildPeriodFor } from "./build-period";

describe("buildPeriodFor", () => {
  it.each([
    [1900, "prewar"],
    [1944, "prewar"],
    [1945, "reconstruction"],
    [1974, "growth"],
    [1987, "firstRules"],
    [1991, "stricter"],
    [2014, "wellInsulated"],
    [2015, "nearlyZero"],
    [2026, "nearlyZero"],
  ])("%i → %s", (year, id) => expect(buildPeriodFor(year)).toBe(id));
});
