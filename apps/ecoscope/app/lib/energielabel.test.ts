import { describe, expect, it } from "vitest";

import { dominantLabel, estimateLabel, pandLabel, readLabels, toEnergieLabel } from "./energielabel";
import { collectLabels, footprintPoint, inPolygon } from "./energielabel-import";

describe("toEnergieLabel", () => {
  it("accepts the NTA 8800 classes and folds A+++++ into A++++", () => {
    expect(toEnergieLabel("A+++")).toBe("A+++");
    expect(toEnergieLabel(" c ")).toBe("C");
    expect(toEnergieLabel("A+++++")).toBe("A++++");
    expect(toEnergieLabel("")).toBeNull();
    expect(toEnergieLabel("H")).toBeNull();
  });
});

describe("dominantLabel", () => {
  it("takes the most common class, the worse one on a tie", () => {
    expect(dominantLabel({ B: 3, C: 1 })).toBe("B");
    expect(dominantLabel({ B: 2, C: 2 })).toBe("C");
    expect(dominantLabel({})).toBeNull();
  });
});

describe("pandLabel", () => {
  it("prefers registered labels and estimates from the bouwjaar otherwise", () => {
    expect(pandLabel({ counts: { A: 1 }, jaar: 2023 }, 1930)).toEqual({ labels: { A: 1 }, label: "A", labelGeschat: false, labelJaar: 2023 });
    expect(pandLabel(undefined, 1930)).toEqual({ labels: {}, label: "F", labelGeschat: true, labelJaar: null });
    expect(pandLabel(undefined, 2020)).toMatchObject({ label: "A", labelGeschat: true });
    expect(pandLabel(undefined, null)).toEqual({ labels: {}, label: null, labelGeschat: false, labelJaar: null });
    expect(estimateLabel(1975)).toBe("D");
  });
});

describe("collectLabels", () => {
  const header =
    "Registratiedatum;GeldigTot;Status;Gebouwklasse;BAGVerblijfsobjectID;BAGPandIDs;Energieklasse";
  const lines = [
    "PublicatieDatum;01-11-2026",
    "LaatstVerwerkteMutatievolgnummer;1",
    header,
    // Newest label of vbo 1 wins.
    "20240101;20340101;Bestaand;W;vbo1;pand1;C",
    "20250101;20350101;Bestaand;W;vbo1;pand1;B",
    // Pre-2021: no status, no pand; found through the BAG.
    "20201231;20301231;;W;vbo2;;D",
    // Skipped: utiliteit, permit, expired, other gemeente, no label.
    "20250101;20350101;Bestaand;U;vbo3;pand1;A",
    "20250101;20350101;Vergunningsaanvraag/melding WKB;W;vbo4;pand1;A",
    "20160101;20260101;;W;vbo5;pand1;A",
    "20250101;20350101;Bestaand;W;vbo6;elsewhere;A",
    "20250101;20350101;Bestaand;W;vbo7;pand1;",
    // In two panden.
    "20250101;20350101;Oplevering;W;vbo8;pand1,pand2;A+++++",
  ];

  it("counts the newest valid woning label per verblijfsobject, per pand", async () => {
    const labels = await collectLabels(lines, new Set(["pand1", "pand2"]), new Map([["vbo2", ["pand2"]]]), "20261126");
    expect(labels).toEqual({
      pand1: { counts: { B: 1, "A++++": 1 }, jaar: 2025 },
      pand2: { counts: { D: 1, "A++++": 1 }, jaar: 2025 },
    });
  });

  it("fails without the header", async () => {
    await expect(collectLabels(["a;b"], new Set(), new Map(), "20261126")).rejects.toThrow();
  });
});

describe("inPolygon", () => {
  const square = { type: "Polygon" as const, coordinates: [[[0, 0], [4, 0], [4, 4], [0, 4], [0, 0]], [[1, 1], [2, 1], [2, 2], [1, 2], [1, 1]]] };

  it("finds points inside, outside and in a hole", () => {
    expect(inPolygon([3, 3], square)).toBe(true);
    expect(inPolygon([5, 3], square)).toBe(false);
    expect(inPolygon([1.5, 1.5], square)).toBe(false);
    expect(footprintPoint(square)).toEqual([2, 2]);
  });
});

describe("readLabels", () => {
  it("reads both the KV with counts only and with the registratiejaar", () => {
    expect(readLabels({ old: { B: 2 }, current: { counts: { C: 1 }, jaar: 2022 } })).toEqual({
      old: { counts: { B: 2 }, jaar: null },
      current: { counts: { C: 1 }, jaar: 2022 },
    });
  });
});
