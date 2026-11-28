import { describe, expect, it } from "vitest";

import { bboxAround, classify } from "./panden";
import { firstAddress, heightOf } from "./panden.server";

describe("bboxAround", () => {
  // Two addresses at 2742GC (Waddinxveen).
  const points: [number, number][] = [
    [4.64355, 52.05464],
    [4.6445, 52.0552],
  ];
  it("spans the points plus the margin on every side, without floating point noise", () => {
    const [west, south, east, north] = bboxAround(points, 30);
    expect((4.64355 - west) * 111_320 * Math.cos((52.0549 * Math.PI) / 180)).toBeCloseTo(30, 0);
    expect((north - 52.0552) * 111_320).toBeCloseTo(30, 0);
    expect(east).toBeGreaterThan(4.6445);
    expect(south).toBeLessThan(52.05464);
    expect(bboxAround(points, 30)).toEqual(bboxAround(points, 30).map((value) => Number(value.toFixed(6))));
  });
  it("works for one point", () => {
    const [west, south, east, north] = bboxAround([points[0]], 0);
    expect([west, south, east, north]).toEqual([4.64355, 52.05464, 4.64355, 52.05464]);
  });
});

describe("classify", () => {
  // 6 × 8 m blocks in metres; x is where the block starts.
  const block = (id: string, x: number, woningen = 1) => ({
    id,
    woningen,
    rings: [[[x, 0], [x + 6, 0], [x + 6, 8], [x, 8], [x, 0]] as [number, number][]],
  });

  it("follows Homeplan's rules", () => {
    const types = classify([
      // A row of four: two hoekwoningen and two tussenwoningen.
      block("a", 0),
      block("b", 6),
      block("c", 12),
      block("d", 18),
      // A pair.
      block("e", 40),
      block("f", 46),
      // Alone, and a flat.
      block("g", 70),
      block("h", 90, 12),
    ]);
    expect(Object.fromEntries(types)).toEqual({
      a: "hoekwoning",
      b: "tussenwoning",
      c: "tussenwoning",
      d: "hoekwoning",
      e: "twee-onder-een-kap",
      f: "twee-onder-een-kap",
      g: "vrijstaand",
      h: "appartement",
    });
  });

  it("counts footprints within 0.3 m as touching", () => {
    expect(classify([block("a", 0), block("b", 6.2)]).get("a")).toBe("twee-onder-een-kap");
    expect(classify([block("a", 0), block("b", 6.5)]).get("a")).toBe("vrijstaand");
  });
});

describe("heightOf", () => {
  it("is the highest roof point above the ground, 1 decimal", () =>
    expect(heightOf({ b3_h_max: 4.14558696746826, b3_h_maaiveld: -5.06099987030029 })).toBe(9.2));
  it("is null when unknown or implausible", () => {
    expect(heightOf({ b3_h_max: null, b3_h_maaiveld: 0 })).toBeNull();
    expect(heightOf({ b3_h_max: 1, b3_h_maaiveld: 2 })).toBeNull();
  });
});

describe("firstAddress", () => {
  it("takes the lowest street and number in natural order", () => {
    expect(firstAddress(["Laan 10", "Laan 2", "Laan 2A"])).toBe("Laan 2");
    expect(firstAddress(["Beuk 3", "Aak 7"])).toBe("Aak 7");
  });
  it("is null without addresses", () => {
    expect(firstAddress([])).toBeNull();
  });
});
