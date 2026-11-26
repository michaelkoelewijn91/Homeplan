import { describe, expect, it } from "vitest";

import { activeCounts, defaultFilters, matches, type Filters } from "~/lib/filters";
import type { Pand } from "~/lib/panden";

const with_ = (patch: Partial<Filters>): Filters => ({ ...defaultFilters, ...patch });
const pand = (
  patch: Partial<Pand> = {},
): Pick<Pand, "type" | "bouwjaar" | "oppervlakte" | "bouwlagen" | "dak" | "label" | "labelGeschat"> => ({
  type: "tussenwoning",
  bouwjaar: 1990,
  oppervlakte: 120,
  bouwlagen: 2,
  dak: "schuin",
  label: "C",
  labelGeschat: false,
  ...patch,
});
const unknown = pand({ bouwjaar: null, oppervlakte: null, bouwlagen: null, dak: null, label: null });

describe("matches", () => {
  it("filters on energielabel and drops unknown labels once a class is left out", () => {
    const filters = with_({ labels: ["A", "B", "C"] });
    expect(matches(pand(), filters)).toBe(true);
    expect(matches(pand({ label: "D" }), filters)).toBe(false);
    expect(matches(pand({ label: null }), filters)).toBe(false);
  });

  it("counts estimated labels unless geschat is off", () => {
    const estimated = pand({ label: "B", labelGeschat: true });
    expect(matches(estimated, with_({ labels: ["B"] }))).toBe(true);
    expect(matches(estimated, with_({ labels: ["B"], geschat: false }))).toBe(false);
    expect(matches(estimated, with_({ geschat: false }))).toBe(false);
    expect(matches(pand(), with_({ geschat: false }))).toBe(true);
  });

  it("passes every pand with the defaults, unknown values too", () => {
    expect(matches(pand(), defaultFilters)).toBe(true);
    expect(matches(unknown, defaultFilters)).toBe(true);
  });

  it("filters on woningtype", () => {
    const filters = with_({ types: ["vrijstaand", "tussenwoning"] });
    expect(matches(pand(), filters)).toBe(true);
    expect(matches(pand({ type: "appartement" }), filters)).toBe(false);
  });

  it("filters on bouwjaar, inclusive, and drops unknown years once a limit is set", () => {
    const filters = with_({ bouwjaarVan: "1950", bouwjaarTot: "1980" });
    expect(matches(pand({ bouwjaar: 1950 }), filters)).toBe(true);
    expect(matches(pand({ bouwjaar: 1980 }), filters)).toBe(true);
    expect(matches(pand({ bouwjaar: 1981 }), filters)).toBe(false);
    expect(matches(pand({ bouwjaar: null }), filters)).toBe(false);
  });

  it("ignores a bouwjaar that is still being typed", () => {
    expect(matches(pand({ bouwjaar: 1900 }), with_({ bouwjaarVan: "19" }))).toBe(true);
  });

  it("filters on woonoppervlakte", () => {
    const filters = with_({ oppervlakteVan: "100", oppervlakteTot: "150" });
    expect(matches(pand({ oppervlakte: 100 }), filters)).toBe(true);
    expect(matches(pand({ oppervlakte: 151 }), filters)).toBe(false);
    expect(matches(pand({ oppervlakte: null }), filters)).toBe(false);
    expect(matches(pand({ oppervlakte: 80 }), with_({ oppervlakteTot: "90" }))).toBe(true);
  });

  it("filters on bouwlagen, with 4+ for anything higher", () => {
    const filters = with_({ bouwlagen: ["1", "4+"] });
    expect(matches(pand({ bouwlagen: 1 }), filters)).toBe(true);
    expect(matches(pand({ bouwlagen: 2 }), filters)).toBe(false);
    expect(matches(pand({ bouwlagen: 12 }), filters)).toBe(true);
    expect(matches(pand({ bouwlagen: null }), filters)).toBe(false);
  });

  it("filters on daktype", () => {
    const filters = with_({ daken: ["plat"] });
    expect(matches(pand({ dak: "plat" }), filters)).toBe(true);
    expect(matches(pand({ dak: "schuin" }), filters)).toBe(false);
    expect(matches(pand({ dak: null }), filters)).toBe(false);
  });
});

describe("activeCounts", () => {
  it("counts filters away from the default per category", () => {
    expect(activeCounts(defaultFilters)).toEqual({ woning: 0, gebouw: 0, energie: 0 });
    expect(
      activeCounts(
        with_({ types: ["appartement"], bouwjaarTot: "2000", oppervlakteVan: "50", daken: ["plat"], zonnepanelen: "met" }),
      ),
    ).toEqual({ woning: 3, gebouw: 1, energie: 1 });
  });
});
