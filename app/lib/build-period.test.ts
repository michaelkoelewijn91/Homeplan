import { describe, expect, it } from "vitest";

import { buildPeriodFor } from "./build-period";

describe("buildPeriodFor", () => {
  it.each([
    [1900, "tot 1945"],
    [1944, "tot 1945"],
    [1945, "1945–1964"],
    [1974, "1965–1974"],
    [1987, "1975–1987"],
    [1991, "1988–2000"],
    [2014, "2001–2014"],
    [2015, "vanaf 2015"],
    [2026, "vanaf 2015"],
  ])("%i → %s", (year, range) => expect(buildPeriodFor(year).range).toBe(range));
});
