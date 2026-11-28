import { describe, expect, it } from "vitest";

import { classifyHomeType, touches, type Footprint } from "./home-type";

/** A 6 × 10 m house whose left wall sits at `x`. */
const house = (id: string, x: number, y = 0): Footprint => ({
  id,
  rings: [[[x, y], [x + 6, y], [x + 6, y + 10], [x, y + 10], [x, y]]],
});

describe("touches", () => {
  it("sees a shared wall", () => expect(touches(house("a", 0), house("b", 6))).toBe(true));
  it("ignores a gap of a metre", () => expect(touches(house("a", 0), house("b", 7))).toBe(false));
});

describe("classifyHomeType", () => {
  const row = [house("1", 0), house("2", 6), house("3", 12), house("4", 18)];

  it("detached without neighbours", () => {
    expect(classifyHomeType(house("x", 0), [house("x", 0), house("y", 20)])).toBe("detached");
  });
  it("terraced between two neighbours", () => expect(classifyHomeType(row[1], row)).toBe("terraced"));
  it("corner at the end of a row", () => expect(classifyHomeType(row[0], row)).toBe("corner"));
  it("semi when the one neighbour has no other neighbour", () => {
    const pair = [house("a", 0), house("b", 6)];
    expect(classifyHomeType(pair[0], pair)).toBe("semi");
  });
});
