import { describe, expect, it } from "vitest";

import { activeCounts, defaultFilters, matches, type Filters } from "~/lib/filters";

const with_ = (patch: Partial<Filters>): Filters => ({ ...defaultFilters, ...patch });

describe("matches", () => {
  it("passes every pand with the defaults", () => {
    expect(matches({ bouwjaar: null, woningen: 1 }, defaultFilters)).toBe(true);
    expect(matches({ bouwjaar: 1930, woningen: 12 }, defaultFilters)).toBe(true);
  });

  it("filters on woningtype", () => {
    const filters = with_({ types: ["eengezins"] });
    expect(matches({ bouwjaar: 1990, woningen: 1 }, filters)).toBe(true);
    expect(matches({ bouwjaar: 1990, woningen: 8 }, filters)).toBe(false);
  });

  it("filters on bouwjaar, inclusive, and drops unknown years once a limit is set", () => {
    const filters = with_({ bouwjaarVan: "1950", bouwjaarTot: "1980" });
    expect(matches({ bouwjaar: 1950, woningen: 1 }, filters)).toBe(true);
    expect(matches({ bouwjaar: 1980, woningen: 1 }, filters)).toBe(true);
    expect(matches({ bouwjaar: 1981, woningen: 1 }, filters)).toBe(false);
    expect(matches({ bouwjaar: null, woningen: 1 }, filters)).toBe(false);
  });

  it("ignores a bouwjaar that is still being typed", () => {
    expect(matches({ bouwjaar: 1900, woningen: 1 }, with_({ bouwjaarVan: "19" }))).toBe(true);
  });
});

describe("activeCounts", () => {
  it("counts filters away from the default per category", () => {
    expect(activeCounts(defaultFilters)).toEqual({ woning: 0, energie: 0 });
    expect(activeCounts(with_({ types: ["appartement"], bouwjaarTot: "2000", zonnepanelen: "met" }))).toEqual({
      woning: 2,
      energie: 1,
    });
  });
});
