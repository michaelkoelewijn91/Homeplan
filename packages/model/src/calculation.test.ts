import { describe, expect, it } from "vitest";

import { baseLabel, baseLabels, defaultCalc, energyLabels } from "./calculation";

const ascending = (values: number[]) => values.every((v, i) => i === 0 || v >= values[i - 1]);
const descending = (values: number[]) => values.every((v, i) => i === 0 || v <= values[i - 1]);

describe("labels", () => {
  it("count A+ … A++++ as A and keep A–G as they are", () => {
    expect(["A++++", "A+++", "A++", "A+", "A"].map((l) => baseLabel(l as (typeof energyLabels)[number]))).toEqual(["A", "A", "A", "A", "A"]);
    for (const label of baseLabels) expect(baseLabel(label)).toBe(label);
  });

  it("list A–G as the tail of the NTA 8800 classes, best first", () => {
    expect(energyLabels.slice(-baseLabels.length)).toEqual([...baseLabels]);
  });
});

describe("NTA 8800 (defaultCalc.nta8800)", () => {
  const { bands, fallbackEp2 } = defaultCalc.nta8800;
  const classFor = (ep2: number) => energyLabels.find((l) => l !== "G" && ep2 <= bands[l]) ?? "G";

  it("has a band for every class but G, rising from A++++ to F", () => {
    expect(Object.keys(bands)).toEqual(energyLabels.filter((l) => l !== "G"));
    expect(ascending(Object.values(bands))).toBe(true);
  });

  it("starts each class on an EP2 that falls inside that class", () => {
    for (const label of energyLabels) expect(classFor(fallbackEp2[label]), label).toBe(label);
  });

  it("puts the official boundaries in the better class", () => {
    expect(classFor(160)).toBe("A");
    expect(classFor(160.1)).toBe("B");
    expect(classFor(380)).toBe("F");
    expect(classFor(381)).toBe("G");
  });
});

describe("usage estimate", () => {
  it("expects more gas per m² for every worse label", () => {
    const { gasPerM2 } = defaultCalc.usageEstimate;
    expect(Object.keys(gasPerM2)).toEqual([...baseLabels]);
    expect(ascending(baseLabels.map((l) => gasPerM2[l]))).toBe(true);
  });

  it("gives a 1975 corner home of 120 m² (label D) a typical Dutch gas use", () => {
    const m3 = defaultCalc.usageEstimate.gasPerM2.D * 120 * defaultCalc.homes.types.corner.gasFactor;
    expect(m3).toBe(1380);
  });
});

describe("building physics", () => {
  const b = defaultCalc.building;

  it("insulates better (higher Rc) for every higher level", () => {
    expect(ascending(["none", "limited", "fair", "good", "excellent"].map((l) => b.rc[l as keyof typeof b.rc]))).toBe(true);
  });

  it("loses less heat (lower U) for every better glass type", () => {
    expect(descending([b.glassU.single, b.glassU.double, b.glassU.hrpp, b.glassU.triple])).toBe(true);
  });

  it("keeps shares and factors between 0 and 1", () => {
    const shares = [
      b.glassShareOfFloor,
      b.groundGlassShare,
      b.wallNetFactor,
      b.floorLossFactor,
      b.floorShareOfFootprint,
      b.roofPitchFactor,
      b.pitchedShareWhenBoth,
      b.showerRecoverySaving,
      defaultCalc.measures.solarBoilerHotWaterSaving,
      defaultCalc.measures.airSealingHeatFactor,
      defaultCalc.heatPump.hybridGasShare,
      defaultCalc.solar.baseSelfUse,
      defaultCalc.solar.maxSelfUseShareOfDemand,
      defaultCalc.solar.roofFill.flat,
      defaultCalc.solar.roofFill.pitched,
      ...Object.values(b.ventilation).map((v) => v.heatFactor),
    ];
    for (const share of shares) {
      expect(share).toBeGreaterThan(0);
      expect(share).toBeLessThanOrEqual(1);
    }
  });

  it("only lets heat-recovery ventilation lower the ventilation heat loss", () => {
    const { natural, mechanical, demand, balanced, decentral } = b.ventilation;
    expect(natural.heatFactor).toBe(1);
    expect(mechanical.heatFactor).toBe(1);
    expect(balanced.heatFactor).toBeLessThan(decentral.heatFactor);
    expect(decentral.heatFactor).toBeLessThan(demand.heatFactor);
    expect(natural.kwh).toBe(0);
  });
});

describe("costs and ISDE", () => {
  const m = defaultCalc.measures;

  it("never pays more ISDE per m² than the measure costs, even doubled", () => {
    const pairs: [keyof typeof m.isdePerM2, keyof typeof m.costPerM2][] = [
      ["facadeCavity", "facadeCavity"],
      ["facadeOther", "facadeInner"],
      ["facadeOther", "facadeOuter"],
      ["floor", "floor"],
      ["floorCrawlspace", "floorCrawlspace"],
      ["flatRoof", "flatRoof"],
      ["flatRoof", "flatRoofInside"],
      ["pitchedRoof", "pitchedRoof"],
      ["atticFloor", "atticFloor"],
      ["glazing", "glazing"],
      ["glazing", "glazingTriple"],
      ["glazing", "glazingHrppFrames"],
      ["glazingTripleFrames", "glazingTripleFrames"],
    ];
    for (const [isde, cost] of pairs) expect(m.isdePerM2[isde] * m.isdeCombinationFactor, `${isde} vs ${cost}`).toBeLessThan(m.costPerM2[cost]);
  });

  it("keeps every ISDE limit a valid range", () => {
    for (const [part, { min, max }] of Object.entries(m.isdeLimits)) {
      expect(min, part).toBeGreaterThan(0);
      expect(max, part).toBeGreaterThan(min);
    }
  });

  it("gives less heat pump subsidy than the heat pump costs, and none without one", () => {
    const hp = defaultCalc.heatPump;
    expect(hp.none).toEqual({ cost: 0, subsidy: 0 });
    expect(hp.hybrid.subsidy).toBeLessThan(hp.hybrid.cost);
    expect(hp.full.subsidy).toBeLessThan(hp.full.cost);
    expect(hp.full.subsidy).toBeGreaterThan(hp.hybrid.subsidy);
  });

  it("makes the large solar boiler cost and earn more than the small one", () => {
    expect(m.cost.solarBoilerLarge).toBeGreaterThan(m.cost.solarBoilerSmall);
    expect(m.isdeSolarBoiler.large).toBeGreaterThan(m.isdeSolarBoiler.small);
    expect(m.isdeSolarBoiler.large).toBeLessThan(m.cost.solarBoilerLarge);
  });
});

describe("solar", () => {
  it("yields most on a south roof and least on a north roof", () => {
    const y = defaultCalc.solar.yieldPerKwp;
    expect(Math.max(...Object.values(y))).toBe(y.south);
    expect(Math.min(...Object.values(y))).toBe(y.north);
  });

  it("gives 10 panels on a south roof a realistic yield and price", () => {
    const s = defaultCalc.solar;
    expect(10 * s.panelKwp * s.yieldPerKwp.south).toBeCloseTo(4085, 6);
    expect(10 * s.costPerPanel + s.costFixed).toBe(4600);
  });
});
