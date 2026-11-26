import { describe, expect, it } from "vitest";

import { pandIdSchema, wozSummary, type PandAdres } from "./pand-detail";

const adres = (woz: PandAdres["woz"]): PandAdres => ({ vbo: "1", nummeraanduiding: "2", adres: "A 1, 1234AB X", oppervlakte: 80, status: "", woz });

describe("wozSummary", () => {
  it("is null without any WOZ-waarde", () => {
    expect(wozSummary([adres(null)])).toBeNull();
  });
  it("averages the found values and takes the newest peildatum", () => {
    expect(
      wozSummary([
        adres({ waarde: 300_000, peildatum: "2024-01-01" }),
        adres(null),
        adres({ waarde: 401_000, peildatum: "2025-01-01" }),
      ]),
    ).toEqual({ gemiddeld: 350_500, laagst: 300_000, hoogst: 401_000, peildatum: "2025-01-01", aantal: 2 });
  });
});

describe("pandIdSchema", () => {
  it("takes 16 digits only", () => {
    expect(pandIdSchema.safeParse("0627100000014243").success).toBe(true);
    expect(pandIdSchema.safeParse("0627100000014243)").success).toBe(false);
  });
});
