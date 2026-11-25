import { describe, expect, it } from "vitest";

import { cellBbox, cellSchema, cellsFor } from "./panden";
import { isResidential } from "./panden.server";

describe("cellsFor", () => {
  it("covers a view with whole cells", () => {
    // Around 2719HV 4 (Zoetermeer).
    expect(cellsFor([4.4655, 52.0432, 4.4685, 52.0452])).toEqual(["1116,20817", "1116,20818", "1117,20817", "1117,20818"]);
  });
  it("returns one cell for a view inside it", () => {
    expect(cellsFor([4.4641, 52.0426, 4.4642, 52.0427])).toEqual(["1116,20817"]);
  });
});

describe("cellBbox", () => {
  it("gives the cell bounds without floating point noise", () => {
    expect(cellBbox([1116, 20817])).toEqual([4.464, 52.0425, 4.468, 52.045]);
  });
});

describe("cellSchema", () => {
  it("accepts a cell in the Netherlands", () => {
    expect(cellSchema.safeParse("1116,20817").data).toEqual([1116, 20817]);
  });
  it("rejects bad or foreign cells", () => {
    expect(cellSchema.safeParse("1116").success).toBe(false);
    expect(cellSchema.safeParse("-1,20817").success).toBe(false);
    expect(cellSchema.safeParse("100,20817").success).toBe(false);
    expect(cellSchema.safeParse("1116,20817&x=1").success).toBe(false);
  });
});

describe("isResidential", () => {
  it("needs woonfunctie in the gebruiksdoel", () => {
    expect(isResidential("woonfunctie")).toBe(true);
    expect(isResidential("winkelfunctie,woonfunctie")).toBe(true);
    expect(isResidential("kantoorfunctie")).toBe(false);
    expect(isResidential(null)).toBe(false);
  });
});
