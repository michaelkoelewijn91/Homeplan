import { describe, expect, it } from "vitest";

import { faceOf, maxPanelsFor, solarClassOf, solarRoof, type Point3 } from "./roof";

/** A 5 × 4 m face with its lower edge on y = 0, rising to the north at `tilt` degrees (so it faces south). */
const southFace = (tilt: number): Point3[] => {
  const run = 4 * Math.cos((tilt * Math.PI) / 180);
  const rise = 4 * Math.sin((tilt * Math.PI) / 180);
  return [[0, 0, 0], [5, 0, 0], [5, run, rise], [0, run, rise]];
};

const fit = { panelAreaM2: 1.92, roofFill: { flat: 0.5, pitched: 0.75 } };

describe("faceOf", () => {
  it("measures a south face at 45°", () => {
    const face = faceOf(southFace(45));
    expect(face.area).toBeCloseTo(20);
    expect(face.tilt).toBeCloseTo(45);
    expect(face.azimuth).toBeCloseTo(180);
  });
  it("ignores the ring's winding", () => {
    expect(faceOf(southFace(30).reverse()).azimuth).toBeCloseTo(180);
  });
  it("sees a flat face", () => expect(faceOf(southFace(0)).tilt).toBeCloseTo(0));
});

describe("solarClassOf", () => {
  it("flat", () => expect(solarClassOf({ area: 1, tilt: 2, azimuth: 0 })).toBe("flat"));
  it("south", () => expect(solarClassOf({ area: 1, tilt: 40, azimuth: 200 })).toBe("south"));
  it("west", () => expect(solarClassOf({ area: 1, tilt: 40, azimuth: 260 })).toBe("eastwest"));
  it("north", () => expect(solarClassOf({ area: 1, tilt: 40, azimuth: 340 })).toBeNull());
  it("too steep", () => expect(solarClassOf({ area: 1, tilt: 75, azimuth: 180 })).toBeNull());
});

describe("solarRoof", () => {
  // 2719HV 4 in the 3DBAG: two flat faces and one steep face to the north-northwest.
  const corner = [
    { area: 32.8, tilt: 0.6, azimuth: 165 },
    { area: 12.6, tilt: 1.3, azimuth: 165 },
    { area: 40.3, tilt: 49.3, azimuth: 340 },
  ];
  it("takes the flat part of 2719HV 4", () => {
    const roof = solarRoof(corner);
    expect(roof).toEqual({ orient: "flat", flatM2: 45, pitchedM2: 0 });
    expect(maxPanelsFor(roof, fit)).toBe(12);
  });
  it("picks the largest suitable side", () => {
    expect(solarRoof([{ area: 30, tilt: 40, azimuth: 180 }, { area: 10, tilt: 2, azimuth: 0 }]).orient).toBe("south");
  });
  it("says north when nothing suits", () => {
    expect(solarRoof([{ area: 30, tilt: 40, azimuth: 0 }])).toEqual({ orient: "north", flatM2: 0, pitchedM2: 0 });
  });
});
