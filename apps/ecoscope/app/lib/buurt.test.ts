import { describe, expect, it } from "vitest";

import { containsPoint, pointSchema } from "./buurt";
import { cbsNumber, toBuurt } from "./buurt.server";

describe("containsPoint", () => {
  const square = [[[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]]];
  const withHole = [[square[0][0], [[4, 4], [6, 4], [6, 6], [4, 6], [4, 4]]]];
  it("finds a point inside, not outside or in a hole", () => {
    expect(containsPoint(square, [5, 5])).toBe(true);
    expect(containsPoint(square, [11, 5])).toBe(false);
    expect(containsPoint(withHole, [5, 5])).toBe(false);
    expect(containsPoint(withHole, [2, 2])).toBe(true);
  });
});

describe("pointSchema", () => {
  it("takes a point in the Netherlands only", () => {
    expect(pointSchema.safeParse(["4.65", "52.04"]).success).toBe(true);
    expect(pointSchema.safeParse([null, null]).success).toBe(false);
    expect(pointSchema.safeParse(["-74", "40.7"]).success).toBe(false);
  });
});

describe("toBuurt", () => {
  it("drops CBS sentinels and secrets, and turns thousands into euros", () => {
    expect(cbsNumber(-99999997)).toBeNull();
    expect(cbsNumber(null)).toBeNull();
    expect(cbsNumber(42)).toBe(42);
    const buurt = toBuurt("BU06270101", "Groenswaard 1", { AantalInwoners_5: 1080, GemiddeldeWOZWaardeVanWoningen_39: 424, k_0Tot15Jaar_8: null }, 33.6);
    expect(buurt.inwoners).toBe(1080);
    expect(buurt.woningen.wozGemiddeld).toBe(424_000);
    expect(buurt.leeftijd[0].aantal).toBeNull();
    expect(buurt.inkomen).toEqual({ perInwoner: 33_600, jaar: 2023 });
  });
});
