import { describe, expect, it } from "vitest";

import { planModelFor } from "./energie";
import { energieOverzicht, kenmerken, labelVerdeling } from "./overzicht";
import type { Pand } from "./panden";

type Woning = Omit<Pand, "geometry">;
const woning = (over: Partial<Woning>): Woning => ({
  id: "0627100000014243",
  adres: "Dorpsstraat 1",
  bouwjaar: 1965,
  woningen: 1,
  type: "tussenwoning",
  oppervlakte: 120,
  bouwlagen: 2,
  dak: "schuin",
  hoogte: 9,
  labels: {},
  label: "E",
  labelGeschat: true,
  labelJaar: null,
  ...over,
});
const count = (rows: { naam: string; aantal: number }[], naam: string) => rows.find((row) => row.naam === naam)?.aantal;

describe("kenmerken", () => {
  const panden = [
    woning({ id: "1", bouwjaar: 1965, oppervlakte: 100 }),
    woning({ id: "2", bouwjaar: 1965, oppervlakte: 140, type: "hoekwoning" }),
    // An apartment building weighs as its 4 woningen.
    woning({ id: "3", bouwjaar: 1990, oppervlakte: 70, woningen: 4, type: "appartement" }),
    woning({ id: "4", bouwjaar: null, oppervlakte: null }),
  ];
  const k = kenmerken(panden);

  it("counts woningen, not panden", () => {
    expect(k.woningen).toBe(7);
    expect(k.panden).toBe(4);
    expect(count(k.types, "Appartementen")).toBe(4);
    expect(count(k.types, "Tussenwoning")).toBe(2);
  });

  it("takes the most common bouwjaar per woning", () => {
    expect(k.bouwjaar).toBe(1990);
  });

  it("weighs the mean oppervlakte per woning and skips unknowns", () => {
    expect(k.oppervlakte).toBe(Math.round((100 + 140 + 4 * 70) / 6));
  });

  it("groups bouwperiodes like the cartotheek, with unknowns apart", () => {
    expect(count(k.bouwperiode, "1965–1974")).toBe(2);
    expect(count(k.bouwperiode, "1988–1991")).toBe(4);
    expect(count(k.bouwperiode, "Onbekend")).toBe(1);
    expect(count(kenmerken(panden.slice(0, 3)).bouwperiode, "Onbekend")).toBeUndefined();
  });
});

describe("labelVerdeling", () => {
  it("splits registered, estimated and unregistered woningen", () => {
    const verdeling = labelVerdeling([
      woning({ label: "E", labelGeschat: true, woningen: 1 }),
      woning({ label: "C", labelGeschat: false, labels: { C: 2, B: 1 }, woningen: 5, labelJaar: 2021 }),
    ]);
    const row = (label: string) => verdeling.labels.find((r) => r.label === label)!;
    expect(row("E")).toMatchObject({ geregistreerd: 0, geschat: 1 });
    expect(row("C")).toMatchObject({ geregistreerd: 2, geschat: 0 });
    expect(row("B").geregistreerd).toBe(1);
    expect(verdeling.zonder).toBe(2);
    expect(verdeling.jaren).toEqual([{ naam: "2021", aantal: 3 }]);
  });
});

describe("energieOverzicht", () => {
  const model = planModelFor("waddinxveen");
  const panden = [woning({ id: "1" }), woning({ id: "2", type: "hoekwoning" }), woning({ id: "3", bouwjaar: null })];
  const overzicht = energieOverzicht(panden, model);

  it("sums the woningen the model can compute and counts the rest apart", () => {
    expect(overzicht.berekend).toBe(2);
    expect(overzicht.onbekend).toBe(1);
    expect(overzicht.nu.gas).toBeGreaterThan(1000);
  });

  it("counts building parts per state; a 1965 gevel is matig or slecht", () => {
    const gevel = overzicht.bouwdelen.find(({ naam }) => naam === "Gevel")!;
    expect(gevel.totaal).toBe(2);
    expect(gevel.matig).toBe(2);
  });

  it("totals every package over the woningen it improves", () => {
    expect(overzicht.scenarios.map(({ id }) => id)).toEqual(model.packages.map(({ id }) => id));
    for (const scenario of overzicht.scenarios) {
      expect(scenario.mogelijk + scenario.behaald).toBe(2);
      expect(scenario.na.gas).toBeLessThanOrEqual(scenario.nu.gas);
      const perMaatregel = scenario.perMaatregel.reduce((sum, { aankoop }) => sum + aankoop, 0);
      expect(perMaatregel).toBeCloseTo(scenario.investering, 0);
      expect(scenario.labels.reduce((sum, { aantal }) => sum + aantal, 0)).toBe(2);
    }
  });
});
