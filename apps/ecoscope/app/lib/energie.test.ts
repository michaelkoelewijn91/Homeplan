import { describe, expect, it } from "vitest";

import { energieVoor, planModelFor } from "./energie";
import type { Pand } from "./panden";

// Jan Campertlaan 38, Waddinxveen: hoekwoning from 1965, 139 m², label D, schuin dak.
const woning: Omit<Pand, "geometry"> = {
  id: "0627100000014243",
  bouwjaar: 1965,
  woningen: 1,
  type: "hoekwoning",
  oppervlakte: 139,
  bouwlagen: 3,
  dak: "schuin",
  hoogte: 9.5,
  labels: { D: 1 },
  label: "D",
  labelGeschat: false,
  labelJaar: 2020,
};

describe("energieVoor", () => {
  const model = planModelFor("waddinxveen");
  const energie = energieVoor(woning, model)!;

  it("starts from the registered label", () => {
    expect(energie.nu.label).toBe("D");
    expect(energie.nu.gas).toBeGreaterThan(1000);
    expect(energie.nu.co2).toBeGreaterThan(0);
  });

  it("runs every package of the gemeente, each better than today", () => {
    expect(energie.scenarios.map(({ id }) => id)).toEqual(model.packages.map(({ id }) => id));
    expect(energie.scenarios.map(({ id }) => id)).toContain("warmtenet");
    for (const scenario of energie.scenarios) {
      expect(scenario.maatregelen.length).toBeGreaterThan(0);
      expect(scenario.gas).toBeLessThan(energie.nu.gas);
      expect(scenario.co2).toBeLessThan(energie.nu.co2);
      expect(scenario.netto).toBe(scenario.investering - scenario.subsidie);
    }
  });

  it("takes the default packages for a tenant without Homeplan", () => {
    expect(planModelFor("default").packages.map(({ id }) => id)).toEqual(["basis", "warmtepomp"]);
  });

  it("needs a bouwjaar and oppervlakte", () => {
    expect(energieVoor({ ...woning, bouwjaar: null }, model)).toBeNull();
    expect(energieVoor({ ...woning, oppervlakte: null }, model)).toBeNull();
  });
});
