import { describe, expect, it } from "vitest";

import { defaultCalc } from "~/config/calculation";
import { deepMerge } from "~/tenants/define";
import { createPlanModel, optionalSteps, type LocalScheme } from "./home-plan";

const base = createPlanModel({ calc: defaultCalc, steps: optionalSteps, schemes: [] });

const scheme = (s: Partial<LocalScheme> & Pick<LocalScheme, "id" | "appliesTo" | "amount">): LocalScheme => ({
  kind: "subsidy",
  name: s.id,
  description: "",
  url: null,
  ...s,
});

describe("default model", () => {
  it("matches the reference plan for the default input", () => {
    const plan = base.calculatePlan(base.defaults);
    expect(Math.round(plan.yearlySavings)).toBe(1855);
    expect(plan.investment).toBe(4600 + 4250 + 1350 + 4800);
    expect(plan.netInvestment).toBe(plan.investment - 2100);
    expect(plan.localSubsidy).toBe(0);
  });

  it("per-measure savings add up to the total", () => {
    const plan = base.calculatePlan(base.defaults);
    const sum = plan.measures.reduce((s, m) => s + m.savings, 0);
    expect(sum).toBeCloseTo(plan.yearlySavings, 6);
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
    expect(model.steps.map((s) => s.id)).toEqual(["home", "usage", "solar", "heatPump", "overview"]);
    const input = model.coerceInput({ ...model.defaults, ev: true, battery: 10 });
    expect(input.ev).toBe(false);
    expect(input.battery).toBe(0);
    const plan = model.calculatePlan(input);
    expect(plan.measures.map((m) => m.key)).toEqual(["solar", "hp"]);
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
    const plan = model.calculatePlan(model.defaults);
    const ref = base.calculatePlan(base.defaults);
    expect(plan.localSubsidy).toBe(1500);
    expect(plan.netInvestment).toBe(ref.netInvestment - 1500);
    expect(plan.measures.find((m) => m.key === "solar")!.investment).toBe(4600 - 1000);
    expect(plan.measures.find((m) => m.key === "hp")!.investment).toBe(4800 - 2100 - 500);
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
    const plan = model.calculatePlan({ ...model.defaults, ev: false });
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
    const plan = model.calculatePlan(model.defaults);
    const ref = base.calculatePlan(base.defaults);
    expect(plan.localSubsidy).toBeCloseTo(ref.netInvestment * 0.1, 6);
    expect(model.loans.map((l) => l.id)).toEqual(["loan"]);
  });
});
