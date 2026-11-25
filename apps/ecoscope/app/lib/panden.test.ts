import { describe, expect, it } from "vitest";

import { bboxAround, classify, isWithin, pointSchema, radiusM } from "./panden";
import { isResidential } from "./panden.server"// 2719HV 4 (Zoetermeer).
const point: [number, number] = [4.4665, 52.0442];
const square = (lon: number, lat: number) => ({
  type: "Polygon" as const,
  coordinates: [[[lon, lat], [lon + 0.0001, lat], [lon + 0.0001, lat + 0.0001], [lon, lat + 0.0001], [lon, lat]]],
});

describe("bboxAround", () => {
  it("gives a square of 2 × radiusM around the point, without floating point noise", () => {
    const [west, south, east, north] = bboxAround(point);
    expect((east - west) * 111_320 * Math.cos((52.0442 * Math.PI) / 180)).toBeCloseTo(2 * radiusM, 0);
    expect((north - south) * 111_320).toBeCloseTo(2 * radiusM, 0);
    expect(bboxAround(point)).toEqual(bboxAround(point).map((value) => Number(value.toFixed(6))));
  });
});

describe("isWithin", () => {
  it("keeps panden with a corner inside the radius", () => {
    expect(isWithin(square(4.4665, 52.0442), point)).toBe(true);
    expect(isWithin(square(4.4665, 52.0442 + 0.0017), point)).toBe(true); // ≈ 189 m north
    expect(isWithin(square(4.4665, 52.0442 + 0.0019), point)).toBe(false); // ≈ 212 m north
  });
  it("drops panden in the bbox corners, outside the radius", () => {
    const [west, south] = bboxAround(point);
    expect(isWithin(square(west, south), point)).toBe(false);
  });
});

describe("pointSchema", () => {
  it("accepts a point in the Netherlands", () => {
    expect(pointSchema.safeParse("4.4665,52.0442").data).toEqual(point);
  });
  it("rejects bad or foreign points", () => {
    expect(pointSchema.safeParse("4.4665").success).toBe(false);
    expect(pointSchema.safeParse("-4.4665,52.0442").success).toBe(false);
    expect(pointSchema.safeParse("2.35,48.85").success).toBe(false);
    expect(pointSchema.safeParse("4.4665,52.0442&x=1").success).toBe(false);
  });
});

;

describe("isResidential", () => {
  it("needs woonfunctie in the gebruiksdoel", () => {
    expect(isResidential("woonfunctie")).toBe(true);
    expect(isResidential("winkelfunctie,woonfunctie")).toBe(true);
    expect(isResidential("kantoorfunctie")).toBe(false);
    expect(isResidential(null)).toBe(false);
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
