import { describe, expect, it } from "vitest";

import {
  assumedBuilding,
  baseBuildingDefaults,
  buildingAreas,
  defaultPackages,
  insulationThicknessMm,
  measureApplies,
  measureKeys,
  measureOrder,
  recommendedPackage,
  resolveBuilding,
  resolveVariants,
  withDefaultPackages,
  type Building,
} from "./building";
import { defaultCalc } from "./calculation";

const homes = defaultCalc.homes;
const calc = defaultCalc.building;

/** A 1930s terraced home (jaren-30 rijtjeshuis) with its usual label F. */
const thirties = assumedBuilding({ year: 1932, type: "terraced", label: "F", roofKind: "pitched" }, homes);
/** A 1978 corner home, label D. */
const seventies = assumedBuilding({ year: 1978, type: "corner", label: "D", roofKind: "pitched" }, homes);
/** A new-build detached home from 2021, built without gas. */
const newBuild = assumedBuilding({ year: 2021, type: "detached", label: "A", roofKind: "mixed" }, homes);
/** A 1965 portiekflat. */
const flat = assumedBuilding({ year: 1965, type: "apartment", label: "E", roofKind: "flat" }, homes);

describe("assumedBuilding", () => {
  it("assumes an uninsulated 1930s home with a boiler, gas cooking and natural ventilation", () => {
    expect(thirties).toEqual({
      facade: "none",
      floor: "none",
      flatRoof: "absent",
      pitchedRoof: "limited",
      glassGround: "double",
      glassUpper: "double",
      heating: "boiler",
      ventilation: "natural",
      cooking: "gas",
      showerRecovery: false,
    } satisfies Building);
  });

  it("assumes a 1978 home has some facade and roof insulation but no floor insulation", () => {
    expect(seventies).toMatchObject({ facade: "limited", floor: "none", pitchedRoof: "limited", ventilation: "mechanical" });
  });

  it("assumes a gasless new-build with a heat pump, induction and both roof parts", () => {
    expect(newBuild).toMatchObject({
      facade: "excellent",
      floor: "good",
      flatRoof: "excellent",
      pitchedRoof: "excellent",
      heating: "heatPump",
      cooking: "induction",
      ventilation: "demand",
    });
  });

  it("gives an apartment no own floor or roof", () => {
    expect(flat).toMatchObject({ floor: "absent", flatRoof: "absent", pitchedRoof: "absent", facade: "none" });
  });

  it("takes the roof kind into account", () => {
    const roof = (roofKind: "pitched" | "flat" | "mixed") => {
      const b = assumedBuilding({ year: 1995, type: "semi", label: "C", roofKind }, homes);
      return [b.flatRoof, b.pitchedRoof];
    };
    expect(roof("pitched")).toEqual(["absent", "fair"]);
    expect(roof("flat")).toEqual(["fair", "absent"]);
    expect(roof("mixed")).toEqual(["fair", "fair"]);
  });

  it("ignores a label that is one class better or any class worse than usual for the period", () => {
    for (const label of ["E", "F", "G"] as const) {
      expect(assumedBuilding({ year: 1932, type: "terraced", label, roofKind: "pitched" }, homes), label).toEqual(thirties);
    }
  });

  it("raises insulation and glass when the label is two or more classes better than usual", () => {
    // F is usual for 1932: D is two classes better (one step up), B four (three steps up).
    const d = assumedBuilding({ year: 1932, type: "terraced", label: "D", roofKind: "pitched" }, homes);
    expect(d).toMatchObject({ facade: "limited", floor: "limited", pitchedRoof: "fair", glassGround: "hrpp", glassUpper: "hrpp" });
    const b = assumedBuilding({ year: 1932, type: "terraced", label: "B", roofKind: "pitched" }, homes);
    expect(b).toMatchObject({ facade: "good", floor: "good", pitchedRoof: "excellent", glassGround: "triple" });
    // Installations stay those of the period.
    expect(b).toMatchObject({ heating: "boiler", ventilation: "natural", cooking: "gas" });
  });

  it("caps a raised level at the best one", () => {
    const a = assumedBuilding({ year: 1900, type: "detached", label: "A", roofKind: "pitched" }, homes);
    expect(a).toMatchObject({ facade: "excellent", floor: "excellent", pitchedRoof: "excellent", glassGround: "triple", glassUpper: "triple" });
  });

  it("uses the period a build year falls in, including the first year of a period", () => {
    const heating = (year: number) => assumedBuilding({ year, type: "terraced", label: "A", roofKind: "pitched" }, homes).heating;
    expect(heating(2017)).toBe("boiler");
    expect(heating(2018)).toBe("heatPump");
    const facade = (year: number) => assumedBuilding({ year, type: "terraced", label: "G", roofKind: "pitched" }, homes).facade;
    expect(facade(1974)).toBe("none");
    expect(facade(1975)).toBe("limited");
    expect(facade(1991)).toBe("limited");
    expect(facade(1992)).toBe("fair");
  });
});

describe("resolveBuilding", () => {
  it("keeps every assumption when the user hasn't answered", () => {
    expect(resolveBuilding(baseBuildingDefaults, seventies)).toEqual(seventies);
  });

  it("puts the user's answers over the assumptions, field by field", () => {
    const answered = resolveBuilding({ ...baseBuildingDefaults, floor: "good", heating: "hybrid", showerRecovery: true }, seventies);
    expect(answered).toEqual({ ...seventies, floor: "good", heating: "hybrid", showerRecovery: true });
  });

  it("keeps a false answer instead of falling back to the assumption", () => {
    const b = resolveBuilding({ ...baseBuildingDefaults, showerRecovery: false }, { ...seventies, showerRecovery: true });
    expect(b.showerRecovery).toBe(false);
  });
});

describe("buildingAreas", () => {
  it("estimates a 1978 corner home of 120 m² with a pitched roof", () => {
    const a = buildingAreas({ type: "corner", area: 120 }, seventies, calc, homes);
    // Footprint 60 m², wall 4 × √60 × 0.75 × 2.7 m × 2 storeys × 0.8, minus 18% of the floor area as glass.
    expect(a.facade).toBeCloseTo(4 * Math.sqrt(60) * 0.75 * 2.7 * 2 * 0.8 - 21.6, 6);
    expect(a.facade).toBeCloseTo(78.79, 2);
    expect(a.floor).toBeCloseTo(48, 6);
    expect(a.flatRoof).toBe(0);
    expect(a.pitchedRoof).toBeCloseTo(54, 6);
    expect(a.glassGround).toBeCloseTo(11.88, 6);
    expect(a.glassUpper).toBeCloseTo(9.72, 6);
  });

  it("splits a mixed roof between the flat and the pitched part", () => {
    const b = { ...thirties, flatRoof: "none", pitchedRoof: "limited" } satisfies Building;
    const a = buildingAreas({ type: "terraced", area: 100 }, b, calc, homes);
    expect(a.flatRoof).toBeCloseTo(50 * 0.3, 6);
    expect(a.pitchedRoof).toBeCloseTo(50 * 0.7 * 0.9, 6);
  });

  it("gives an apartment no floor or roof and puts all glass on its one storey", () => {
    const a = buildingAreas({ type: "apartment", area: 70 }, flat, calc, homes);
    expect(a).toMatchObject({ floor: 0, flatRoof: 0, pitchedRoof: 0, glassUpper: 0 });
    expect(a.glassGround).toBeCloseTo(12.6, 6);
    expect(a.facade).toBeCloseTo(4 * Math.sqrt(70) * 0.5 * 2.7 * 0.8 - 12.6, 6);
  });

  it("gives a detached home more facade than a terraced home of the same size", () => {
    const area = (type: "terraced" | "corner" | "detached") => buildingAreas({ type, area: 130 }, seventies, calc, homes).facade;
    expect(area("terraced")).toBeLessThan(area("corner"));
    expect(area("corner")).toBeLessThan(area("detached"));
  });

  it("keeps the same glass area whatever the home type, and never a negative facade", () => {
    const glass = (type: "terraced" | "apartment") => {
      const a = buildingAreas({ type, area: 90 }, type === "apartment" ? flat : thirties, calc, homes);
      return a.glassGround + a.glassUpper;
    };
    expect(glass("terraced")).toBeCloseTo(glass("apartment"), 6);
    // Glass grows with the floor area, the wall with its square root: a (huge) single-storey floor ends up with more glass than wall.
    expect(buildingAreas({ type: "apartment", area: 600 }, flat, calc, homes).facade).toBe(0);
  });
});

describe("insulationThicknessMm", () => {
  it("shows a realistic thickness per level, rounded to 5 mm", () => {
    const mm = (["none", "limited", "fair", "good", "excellent"] as const).map((l) => insulationThicknessMm(l, calc));
    expect(mm).toEqual([0, 35, 75, 110, 165]);
    for (const value of mm) expect(value % 5).toBe(0);
  });
});

describe("resolveVariants", () => {
  it("defaults to cavity wall insulation when there is a cavity", () => {
    expect(resolveVariants(null, true)).toEqual({
      facade: "cavity",
      floor: "underside",
      flatRoof: "onTop",
      pitchedRoof: "inside",
      glazing: "hrpp",
      ventilation: "demand",
    });
  });

  it("insulates on the inside of a home without a cavity, also when cavity was chosen", () => {
    expect(resolveVariants(null, false).facade).toBe("inside");
    expect(resolveVariants({ facade: "cavity" }, false).facade).toBe("inside");
    expect(resolveVariants({ facade: "outside" }, false).facade).toBe("outside");
  });

  it("keeps the chosen variants and fills in the rest", () => {
    expect(resolveVariants({ glazing: "tripleFrames", ventilation: "balanced" }, true)).toMatchObject({
      facade: "cavity",
      glazing: "tripleFrames",
      ventilation: "balanced",
      floor: "underside",
    });
  });
});

describe("measureApplies", () => {
  const applies = (b: Building, panels = 0) => measureKeys.filter((k) => measureApplies(k, b, panels));

  it("offers everything but a flat roof to a 1930s terraced home", () => {
    expect(applies(thirties)).toEqual(measureKeys.filter((k) => k !== "flatRoof"));
  });

  it("offers no floor or roof insulation to an apartment", () => {
    const keys = applies(flat);
    expect(keys).not.toContain("floor");
    expect(keys).not.toContain("flatRoof");
    expect(keys).not.toContain("pitchedRoof");
    expect(keys).toContain("facade");
  });

  it("offers a new-build gasless home no insulation, heat pump or solar boiler", () => {
    const expected: string[] = ["airSealing", "showerRecovery", "lowTemp", "solar", "battery", "ev"];
    expect(applies(newBuild)).toEqual(measureKeys.filter((k) => expected.includes(k)));
  });

  it("treats good insulation as done and fair as worth improving", () => {
    expect(measureApplies("facade", { ...seventies, facade: "fair" }, 0)).toBe(true);
    expect(measureApplies("facade", { ...seventies, facade: "good" }, 0)).toBe(false);
    expect(measureApplies("floor", { ...seventies, floor: "absent" }, 0)).toBe(false);
  });

  it("offers glazing while any storey still has single or double glass", () => {
    expect(measureApplies("glazing", { ...seventies, glassGround: "hrpp", glassUpper: "double" }, 0)).toBe(true);
    expect(measureApplies("glazing", { ...seventies, glassGround: "single", glassUpper: "triple" }, 0)).toBe(true);
    expect(measureApplies("glazing", { ...seventies, glassGround: "hrpp", glassUpper: "triple" }, 0)).toBe(false);
  });

  it("offers a heat pump only next to a boiler, and a solar boiler next to a hybrid too", () => {
    const hybrid = { ...seventies, heating: "hybrid" } satisfies Building;
    expect(measureApplies("hp", hybrid, 0)).toBe(false);
    expect(measureApplies("solarBoiler", hybrid, 0)).toBe(true);
  });

  it("offers no new solar panels when there are panels already", () => {
    expect(measureApplies("solar", seventies, 0)).toBe(true);
    expect(measureApplies("solar", seventies, 8)).toBe(false);
  });
});

describe("measure order", () => {
  it("stacks every measure exactly once", () => {
    expect([...measureOrder].sort()).toEqual([...measureKeys].sort());
  });

  it("insulates before the heat pump, and the heat pump comes before solar and battery", () => {
    const at = (k: (typeof measureKeys)[number]) => measureOrder.indexOf(k);
    for (const k of ["facade", "floor", "flatRoof", "pitchedRoof", "glazing", "ventilation"] as const) expect(at(k)).toBeLessThan(at("hp"));
    expect(at("hp")).toBeLessThan(at("lowTemp"));
    expect(at("lowTemp")).toBeLessThan(at("solar"));
    expect(at("solar")).toBeLessThan(at("battery"));
  });
});

describe("packages", () => {
  it("recommends the heat pump package for a label A–C home and the basics otherwise", () => {
    expect(recommendedPackage(defaultPackages, { label: "C", year: 1995 }).id).toBe("warmtepomp");
    expect(recommendedPackage(defaultPackages, { label: "A", year: 2016 }).id).toBe("warmtepomp");
    expect(recommendedPackage(defaultPackages, { label: "D", year: 1978 }).id).toBe("basis");
    expect(recommendedPackage(defaultPackages, { label: "G", year: 1932 }).id).toBe("basis");
  });

  it("falls back to the first package when no rule matches", () => {
    const [basis, warmtepomp] = defaultPackages;
    expect(recommendedPackage([warmtepomp, basis], { label: "E", year: 1960 }).id).toBe("warmtepomp");
  });

  it("applies builtBefore as an exclusive year and combines it with labelIn", () => {
    const old = { ...defaultPackages[0], id: "oud", recommendWhen: { labelIn: ["E", "F", "G"] as ("E" | "F" | "G")[], builtBefore: 1946 } };
    const packages = [...defaultPackages, old];
    expect(recommendedPackage(packages, { label: "F", year: 1932 }).id).toBe("oud");
    expect(recommendedPackage(packages, { label: "F", year: 1946 }).id).toBe("basis");
    expect(recommendedPackage(packages, { label: "C", year: 1932 }).id).toBe("warmtepomp");
  });

  it("never lists a measure as both required and optional", () => {
    for (const p of defaultPackages) expect(p.required.filter((k) => p.optional.includes(k)), p.id).toEqual([]);
  });

  it("fills a tenant package with the same id from the defaults", () => {
    const [basis, warmtepomp] = withDefaultPackages([{ id: "basis" }, { id: "warmtepomp", optional: ["solar"] }]) as typeof defaultPackages;
    expect(basis).toEqual(defaultPackages[0]);
    expect(warmtepomp).toEqual({ ...defaultPackages[1], optional: ["solar"] });
  });

  it("merges a translated name as a whole and leaves new packages and non-arrays alone", () => {
    const [basis, eigen] = withDefaultPackages([{ id: "basis", name: { nl: "Start" } }, { id: "eigen" }]) as Record<string, unknown>[];
    expect(basis.name).toEqual({ nl: "Start" });
    expect(eigen).toEqual({ id: "eigen" });
    expect(withDefaultPackages(null)).toBeNull();
    expect(withDefaultPackages({ id: "basis" })).toEqual({ id: "basis" });
  });
});
