import { describe, expect, it } from "vitest";

import { energieVoor, planModelFor } from "./energie";
import type { Pand } from "./panden";

// Jan Campertlaan 38, Waddinxveen: hoekwoning from 1965, 139 m², label D, schuin dak.
const woning: Omit<Pand, "geometry"> = {
  id: "0627100000014243",
  adres: "Dorpsstraat 1",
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

  it("lists the building parts the model assumes, with their areas", () => {
    const { bouwdelen } = energie;
    // A 1965 hoekwoning: uninsulated facade and floor, limited roof insulation, a pitched roof only, a gas boiler.
    expect(bouwdelen.gevel.staat).toBe("none");
    expect(bouwdelen.vloer.staat).toBe("none");
    expect(bouwdelen.schuinDak.staat).toBe("limited");
    expect(bouwdelen.platDak).toEqual({ staat: "absent", oppervlakte: 0 });
    expect(bouwdelen.verwarming).toBe("boiler");
    for (const deel of [bouwdelen.gevel, bouwdelen.vloer, bouwdelen.schuinDak, bouwdelen.glasBeneden, bouwdelen.glasBoven]) {
      expect(deel.oppervlakte).toBeGreaterThan(0);
    }
    expect(bouwdelen.panelen.aantal).toBeGreaterThan(0);
    expect(bouwdelen.panelen.wp).toBe(bouwdelen.panelen.aantal * 430);
  });

  it("takes the default packages for a tenant without Homeplan", () => {
    expect(planModelFor("default").packages.map(({ id }) => id)).toEqual(["basis", "warmtepomp"]);
  });

  it("needs a bouwjaar and oppervlakte", () => {
    expect(energieVoor({ ...woning, bouwjaar: null }, model)).toBeNull();
    expect(energieVoor({ ...woning, oppervlakte: null }, model)).toBeNull();
  });
});
