import type { Orientation } from "~/forms/home-plan";

/** A 3D point in RD metres (x east, y north, z up). */
export type Point3 = [number, number, number];

export type RoofFace = {
  /** m² of the sloped surface itself */
  area: number;
  /** degrees from horizontal */
  tilt: number;
  /** compass bearing the face looks to, degrees (0 = north, 90 = east, 180 = south) */
  azimuth: number;
};

/** Area, tilt and azimuth of a planar polygon (outer ring, open or closed) via its Newell normal. */
export function faceOf(ring: Point3[]): RoofFace {
  const n = [0, 0, 0];
  for (let i = 0; i < ring.length; i++) {
    const [ax, ay, az] = ring[i];
    const [bx, by, bz] = ring[(i + 1) % ring.length];
    n[0] += (ay - by) * (az + bz);
    n[1] += (az - bz) * (ax + bx);
    n[2] += (ax - bx) * (ay + by);
  }
  const length = Math.hypot(n[0], n[1], n[2]);
  if (!length) return { area: 0, tilt: 0, azimuth: 0 };
  // A roof face looks up; flip a normal that points down so the azimuth is the side it faces.
  const sign = n[2] < 0 ? -1 : 1;
  const [x, y, z] = n.map((value) => (value * sign) / length);
  return {
    area: length / 2,
    tilt: (Math.acos(Math.min(1, z)) * 180) / Math.PI,
    azimuth: ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360,
  };
}

/** Faces flatter than this count as a flat roof (panels on frames). */
export const flatTiltMax = 10;
/** Steeper faces (walls of dormers, mansard sides) are left out. */
const pitchedTiltMax = 60;

type SolarClass = Exclude<Orientation, "north">;

/** Which panel orientation a face suits, or null when it faces north or is too steep. */
export function solarClassOf(face: RoofFace): SolarClass | null {
  if (face.tilt < flatTiltMax) return "flat";
  if (face.tilt > pitchedTiltMax) return null;
  if (face.azimuth >= 135 && face.azimuth <= 225) return "south";
  if (face.azimuth >= 90 && face.azimuth <= 270) return "eastwest";
  return null;
}

/** Roof area that suits solar panels, split into flat and pitched, plus the dominant orientation. */
export type SolarRoof = { orient: Orientation; flatM2: number; pitchedM2: number };

export function solarRoof(faces: RoofFace[]): SolarRoof {
  const byClass: Record<SolarClass, number> = { flat: 0, south: 0, eastwest: 0 };
  for (const face of faces) {
    const solarClass = solarClassOf(face);
    if (solarClass) byClass[solarClass] += face.area;
  }
  const [best, bestArea] = (Object.entries(byClass) as [SolarClass, number][]).sort((a, b) => b[1] - a[1])[0];
  return {
    orient: bestArea > 0 ? best : "north",
    flatM2: Math.round(byClass.flat),
    pitchedM2: Math.round(byClass.south + byClass.eastwest),
  };
}

export type PanelFit = { panelAreaM2: number; roofFill: { flat: number; pitched: number } };

/** Rough number of panels that fit: flat roofs need spacing between the frames, pitched roofs lose their edges. */
export const maxPanelsFor = (roof: Pick<SolarRoof, "flatM2" | "pitchedM2">, fit: PanelFit) =>
  Math.round((roof.flatM2 * fit.roofFill.flat + roof.pitchedM2 * fit.roofFill.pitched) / fit.panelAreaM2);
