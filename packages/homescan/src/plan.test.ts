import { deepMerge } from "@sustainability/tenants";
import { describe, expect, it } from "vitest";

import { defaultCalc, energyLabels } from "./calculation";
import { createPlanModel, optionalSteps, type LocalScheme } from "./plan";

const energy = ["solar", "battery", "hp", "ev"] as const;
const base = createPlanModel({ calc: defaultCalc, steps: optionalSteps, schemes: [] });
/** The default home with only the four energy measures ticked. */
const energyInput = (model: ReturnType<typeof createPlanModel>) => ({ ...model.defaults, selectedMeasures: [...energy] });

const scheme = (s: Partial<LocalScheme> & Pick<LocalScheme, "id" | "appliesTo" | "amount">): LocalScheme => ({
  kind: "subsidy",
  name: s.id,
  description: "",
  url: null,
  ...s,
});

describe("default model", () => {
  it("matches the reference plan for the default input", () => {
    const plan = base.calculatePlan(energyInput(base));
    expect(Math.round(plan.yearlySavings)).toBeGreaterThan(1000);
    expect(plan.investment).toBe(4600 + 4250 + 1350 + 6200);
    expect(plan.netInvestment).toBe(plan.investment - 2125);
    expect(plan.localSubsidy).toBe(0);
  });

  it("per-measure savings add up to the total", () => {
    const plan = base.calculatePlan({ ...base.defaults, selectedMeasures: ["facade", "floor", "pitchedRoof", "glazing", "ventilation", "induction", ...energy] });
    const sum = plan.measures.reduce((s, m) => s + m.savings, 0);
    expect(sum).toBeCloseTo(plan.yearlySavings, 6);
  });
});

describe("assumed heating", () => {
  it("assumes a heat pump for homes built without a gas connection (from 2018)", () => {
    const heating = (year: number) => base.buildingFor({ ...base.defaults, year, label: "unknown" }).building.heating;
    expect(heating(2017)).toBe("boiler");
    expect(heating(2020)).toBe("heatPump");
  });
});

describe("build periods (homes.ts)", () => {
  it("start at 0 and run in ascending order", () => {
    const from = defaultCalc.homes.periods.map((p) => p.from);
    expect(from[0]).toBe(0);
    expect(from).toEqual([...from].sort((a, b) => a - b));
  });

  it("follow a tenant override", () => {
    const periods = defaultCalc.homes.periods.map((p) => ({ ...p, ventilation: "balanced" as const }));
    const model = createPlanModel({ calc: deepMerge(defaultCalc, { homes: { periods } }), steps: optionalSteps, schemes: [] });
    expect(model.buildingFor({ ...model.defaults, year: 1930, label: "unknown" }).building.ventilation).toBe("balanced");
  });
});

describe("calc overrides", () => {
  it("uses tenant prices as form defaults and in costs", () => {
    const calc = deepMerge(defaultCalc, { prices: { electricity: 0.4 }, solar: { costPerPanel: 100 } });
    const model = createPlanModel({ calc, steps: optionalSteps, schemes: [] });
    expect(model.defaults.pe).toBe(0.4);
    expect(model.defaults.pg).toBe(defaultCalc.prices.gas);
    expect(model.solarCost(10)).toBe(10 * 100 + defaultCalc.solar.costFixed);
  });
});

describe("step toggles", () => {
  it("pins switched-off steps to neutral values, even if the form says otherwise", () => {
    const model = createPlanModel({ calc: defaultCalc, steps: ["solar", "heatPump"], schemes: [] });
    expect(model.steps.map((s) => s.id)).toEqual(["address", "confirm", "household", "score", "package", "actions"]);
    const input = model.coerceInput({ ...model.defaults, ev: true, battery: 10, selectedMeasures: [...energy] });
    expect(input.ev).toBe(false);
    expect(input.battery).toBe(0);
    const plan = model.calculatePlan(input);
    expect(plan.measures.map((m) => m.key)).toEqual(["hp", "solar"]);
  });
});

describe("local schemes", () => {
  it("deducts fixed and capped percentage subsidies per measure", () => {
    const model = createPlanModel({
      calc: defaultCalc,
      steps: optionalSteps,
      schemes: [
        scheme({ id: "hp", appliesTo: "hp", amount: { type: "fixed", value: 500 } }),
        scheme({ id: "solar", appliesTo: "solar", amount: { type: "percentage", value: 50, max: 1000 } }),
      ],
    });
    const plan = model.calculatePlan(energyInput(model));
    const ref = base.calculatePlan(energyInput(base));
    expect(plan.localSubsidy).toBe(1500);
    expect(plan.netInvestment).toBe(ref.netInvestment - 1500);
    expect(plan.measures.find((m) => m.key === "solar")!.investment).toBe(4600 - 1000);
    expect(plan.measures.find((m) => m.key === "hp")!.investment).toBe(6200 - 2125 - 500);
  });

  it("never deducts more than the investment, and skips measures not in the plan", () => {
    const model = createPlanModel({
      calc: defaultCalc,
      steps: optionalSteps,
      schemes: [
        scheme({ id: "big", appliesTo: "battery", amount: { type: "fixed", value: 99_999 } }),
        scheme({ id: "ev", appliesTo: "ev", amount: { type: "fixed", value: 300 } }),
      ],
    });
    const plan = model.calculatePlan({ ...energyInput(model), ev: false });
    expect(plan.localSubsidies.map((s) => [s.id, s.amount])).toEqual([["big", 4250]]);
  });

  it("applies 'any' schemes to the remaining total and ignores loans", () => {
    const model = createPlanModel({
      calc: defaultCalc,
      steps: optionalSteps,
      schemes: [
        scheme({ id: "loan", kind: "loan", appliesTo: "any", amount: { type: "fixed", value: 5000 } }),
        scheme({ id: "all", appliesTo: "any", amount: { type: "percentage", value: 10, max: null } }),
      ],
    });
    const plan = model.calculatePlan(energyInput(model));
    const ref = base.calculatePlan(energyInput(base));
    expect(plan.localSubsidy).toBeCloseTo(ref.netInvestment * 0.1, 6);
  });
});

describe("home scan", () => {
  // Reference home: corner house from 1965, 126 m², label D, two residents.
  const home = { ...base.defaults, type: "corner", year: 1965, area: 126, label: "D", persons: 2 } as const;
  const plain = { ...home, selectedMeasures: [] };

  it("assumes the state of a home from its build year", () => {
    const { building } = base.buildingFor({ ...home });
    expect(building.facade).toBe("none");
    expect(building.floor).toBe("none");
    expect(building.glassGround).toBe("double");
    expect(base.buildingFor({ ...home, year: 2020, label: "A" }).building.facade).toBe("excellent");
  });

  it("moves the assumption up when the label is clearly better than usual", () => {
    expect(base.buildingFor({ ...home, label: "B" }).building.facade).toBe("fair");
  });

  it("uses the label's gas estimate for the assumed home, and less after an answer", () => {
    const assumed = base.calculatePlan(plain);
    expect(assumed.current.gas).toBeCloseTo(base.estimateUsage(home).gas, 0);
    expect(base.calculatePlan({ ...plain, facade: "good" }).current.gas).toBeLessThan(assumed.current.gas);
  });

  it("insulating saves gas and improves the label", () => {
    const plan = base.calculatePlan({ ...home, selectedMeasures: ["facade", "floor", "pitchedRoof", "glazing"] });
    expect(plan.after.gas).toBeLessThan(plan.current.gas);
    expect(plan.ep2After).toBeLessThan(plan.ep2Now);
    expect(energyLabels.indexOf(plan.labelAfter)).toBeLessThan(energyLabels.indexOf("D"));
    expect(plan.subsidy).toBeGreaterThan(0);
  });

  describe("NTA 8800 label", () => {
    const rank = (label: (typeof energyLabels)[number]) => energyLabels.indexOf(label);

    it("keeps the label and EP2 without measures", () => {
      const plan = base.calculatePlan(plain);
      expect(plan.ep2After).toBeCloseTo(plan.ep2Now, 6);
      expect(plan.labelAfter).toBe("D");
    });

    it("uses the NTA 8800 class limits", () => {
      // A registered EP2 only counts when it falls in the class of the label.
      const labelFor = (ep2: number, label: (typeof energyLabels)[number]) =>
        base.calculatePlan({ ...plain, label, ep2 }).ep2Registered;
      expect(labelFor(250, "C")).toBe(true);
      expect(labelFor(250.5, "C")).toBe(false);
      expect(labelFor(250.5, "D")).toBe(true);
      expect(labelFor(0, "A++++")).toBe(true);
      expect(labelFor(381, "G")).toBe(true);
    });

    it("starts from the registered EP2 only while the label matches", () => {
      expect(base.calculatePlan({ ...plain, ep2: 200 }).ep2Now).toBe(270);
      expect(base.calculatePlan({ ...plain, ep2: 285 }).ep2Now).toBe(285);
      expect(base.calculatePlan({ ...plain, ep2: 285 }).ep2Registered).toBe(true);
    });

    it("credits solar panels, also what is fed back", () => {
      const plan = base.calculatePlan({ ...home, selectedMeasures: ["solar"], panels: 14 });
      expect(plan.ep2Now - plan.ep2After).toBeGreaterThan(30);
      expect(rank(plan.labelAfter)).toBeLessThan(rank("D"));
    });

    it("ignores cooking, the car and the battery", () => {
      const solar = base.calculatePlan({ ...home, selectedMeasures: ["solar"] });
      expect(base.calculatePlan({ ...home, selectedMeasures: ["induction"] }).ep2After).toBeCloseTo(solar.ep2Now, 6);
      expect(base.calculatePlan({ ...home, selectedMeasures: ["solar", "battery", "ev"] }).ep2After).toBeCloseTo(solar.ep2After, 6);
    });

    it("reaches an A+ class with insulation, a full heat pump and solar", () => {
      const plan = base.calculatePlan({
        ...home,
        hp: "full",
        panels: 16,
        selectedMeasures: ["facade", "floor", "pitchedRoof", "glazing", "ventilation", "hp", "solar"],
      });
      expect(rank(plan.labelAfter)).toBeLessThan(rank("A"));
    });
  });

  it("doubles insulation ISDE with a second measure", () => {
    const one = base.calculatePlan({ ...home, selectedMeasures: ["floor"] });
    const two = base.calculatePlan({ ...home, selectedMeasures: ["floor", "facade"] });
    const floorIsde = (p: typeof one) => p.measures.find((m) => m.key === "floor")!;
    expect(floorIsde(one).purchase - floorIsde(one).investment).toBeCloseTo((floorIsde(two).purchase - floorIsde(two).investment) / 2, 6);
  });

  it("recommends a package from the label and fills in its required measures", () => {
    expect(base.selectionFor({ ...home }).active.id).toBe("basis");
    const insulated = base.selectionFor({ ...home, year: 2000, label: "C" });
    expect(insulated.active.id).toBe("warmtepomp");
    expect(insulated.selected).toContain("hp");
  });

  it("drops a battery without panels", () => {
    expect(base.selectionFor({ ...home, selectedMeasures: ["battery"] }).selected).toEqual([]);
    expect(base.selectionFor({ ...home, existingPanels: 8, selectedMeasures: ["battery"] }).selected).toEqual(["battery"]);
  });

  it("scales savings onto real gas usage from the bill", () => {
    const plan = base.calculatePlan({ ...home, gas: 2000, selectedMeasures: ["facade"] });
    expect(plan.current.gas).toBeCloseTo(2000, 6);
    expect(plan.after.gas).toBeLessThan(2000);
  });

  it("doubles insulation ISDE when combined with a heat pump, but not with ventilation", () => {
    const isdeOf = (p: ReturnType<typeof base.calculatePlan>) => { const m = p.measures.find((x) => x.key === "floor")!; return m.purchase - m.investment; };
    const alone = isdeOf(base.calculatePlan({ ...home, selectedMeasures: ["floor"] }));
    expect(isdeOf(base.calculatePlan({ ...home, selectedMeasures: ["floor", "hp"] }))).toBeCloseTo(alone * 2, 6);
    expect(isdeOf(base.calculatePlan({ ...home, selectedMeasures: ["floor", "ventilation"] }))).toBeCloseTo(alone, 6);
  });

  it("gives ventilation ISDE only together with insulation", () => {
    expect(base.calculatePlan({ ...home, selectedMeasures: ["ventilation"] }).subsidy).toBe(0);
    const both = base.calculatePlan({ ...home, selectedMeasures: ["ventilation", "floor"] });
    const floor = both.measures.find((m) => m.key === "floor")!;
    expect(both.subsidy - (floor.purchase - floor.investment)).toBe(400);
  });

  it("applies the RVO area limits", () => {
    const small = base.calculatePlan({ ...home, area: 30, type: "terraced", selectedMeasures: ["floor"] });
    expect(small.subsidy).toBe(0);
    const big = base.calculatePlan({ ...home, area: 350, type: "detached", selectedMeasures: ["glazing"] });
    expect(big.subsidy).toBeCloseTo(45 * 25, 6);
  });

  it("stays near the published cost of an average corner house", () => {
    const cost = (key: "facade" | "floor" | "pitchedRoof" | "glazing") =>
      base.calculatePlan({ ...home, selectedMeasures: [key] }).measures[0].purchase;
    const published = { facade: 1800, floor: 2200, pitchedRoof: 6500, glazing: 4700 } as const;
    for (const key of Object.keys(published) as (keyof typeof published)[]) {
      expect(Math.abs(cost(key) / published[key] - 1), key).toBeLessThan(0.15);
    }
    const saved = (key: "facade" | "floor") => {
      const p = base.calculatePlan({ ...home, label: "unknown", selectedMeasures: [key] });
      return p.current.gas - p.after.gas;
    };
    expect(Math.abs(saved("facade") / 400 - 1)).toBeLessThan(0.2);
    expect(Math.abs(saved("floor") / 130 - 1)).toBeLessThan(0.3);
  });

  describe("measure variants", () => {
    const all = ["facade", "floor", "pitchedRoof", "glazing", "airSealing", "ventilation", "solarBoiler", "hp", "lowTemp"] as const;
    const variantSets = [
      { facade: "outside", floor: "crawlspace", pitchedRoof: "outside", glazing: "triple", ventilation: "balanced" },
      { facade: "inside", pitchedRoof: "atticFloor", glazing: "tripleFrames", ventilation: "decentral" },
      { glazing: "hrppFrames" },
    ] as const;
    const row = (p: ReturnType<typeof base.calculatePlan>, key: string) => p.measures.find((m) => m.key === key)!;

    it("calculates the defaults exactly as without a choice", () => {
      const selectedMeasures = ["facade", "floor", "pitchedRoof", "glazing", "ventilation"] as const;
      const none = base.calculatePlan({ ...home, selectedMeasures: [...selectedMeasures], measureVariants: null });
      const explicit = base.calculatePlan({
        ...home,
        selectedMeasures: [...selectedMeasures],
        measureVariants: { facade: "cavity", floor: "underside", pitchedRoof: "inside", glazing: "hrpp", ventilation: "demand" },
      });
      expect(explicit.investment).toBe(none.investment);
      expect(explicit.subsidy).toBe(none.subsidy);
      expect(explicit.yearlySavings).toBe(none.yearlySavings);
    });

    it("keeps per-measure savings adding up with every variant", () => {
      for (const measureVariants of variantSets) {
        const plan = base.calculatePlan({ ...home, selectedMeasures: [...all], measureVariants });
        expect(plan.measures.reduce((s, m) => s + m.savings, 0)).toBeCloseTo(plan.yearlySavings, 6);
      }
    });

    it("uses the RVO rate of the chosen variant", () => {
      const isde = (key: "floor" | "pitchedRoof" | "glazing", measureVariants: NonNullable<typeof home.measureVariants> | Record<string, string>) => {
        const m = row(base.calculatePlan({ ...home, selectedMeasures: [key], measureVariants: measureVariants as never }), key);
        return m.purchase - m.investment;
      };
      const area = base.calculatePlan({ ...home, selectedMeasures: [] }).areas;
      expect(isde("floor", { floor: "crawlspace" })).toBeCloseTo(area.floor * 3, 6);
      expect(isde("pitchedRoof", { pitchedRoof: "atticFloor" })).toBeCloseTo(area.pitchedRoof * 4, 6);
      expect(isde("glazing", { glazing: "triple" })).toBeCloseTo(isde("glazing", { glazing: "hrpp" }), 6);
      expect(isde("glazing", { glazing: "tripleFrames" })).toBeGreaterThan(isde("glazing", { glazing: "hrpp" }));
    });

    it("never offers cavity insulation without a cavity", () => {
      const plan = base.calculatePlan({ ...home, year: 1910, selectedMeasures: ["facade"], measureVariants: { facade: "cavity" } });
      expect(plan.variants.facade).toBe("inside");
    });

    it("only allows low-temperature heating with a heat pump", () => {
      expect(base.selectionFor({ ...home, selectedMeasures: ["lowTemp"] }).selected).toEqual([]);
      expect(base.selectionFor({ ...home, selectedMeasures: ["hp", "lowTemp"] }).selected).toContain("lowTemp");
      expect(base.selectionFor({ ...home, heating: "hybrid", selectedMeasures: ["lowTemp"] }).selected).toEqual(["lowTemp"]);
    });

    it("drops a solar boiler next to a full heat pump", () => {
      expect(base.selectionFor({ ...home, hp: "hybrid", selectedMeasures: ["hp", "solarBoiler"] }).selected).toContain("solarBoiler");
      expect(base.selectionFor({ ...home, hp: "full", selectedMeasures: ["hp", "solarBoiler"] }).selected).toEqual(["hp"]);
    });

    it("doubles insulation ISDE with a solar boiler", () => {
      const floorIsde = (selectedMeasures: ("floor" | "solarBoiler")[]) => {
        const m = row(base.calculatePlan({ ...home, selectedMeasures }), "floor");
        return m.purchase - m.investment;
      };
      expect(floorIsde(["floor", "solarBoiler"])).toBeCloseTo(floorIsde(["floor"]) * 2, 6);
    });
  });
});
