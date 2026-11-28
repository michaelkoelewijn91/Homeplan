import type { HomeType } from "./plan";

/** A building footprint in metres (RD, or any local flat projection): outer rings only. */
export type Footprint = { id: string; rings: [number, number][][]; /** Woningen in the building; more than 1 is an apartment building. */ homes?: number };

/** Footprints closer than this (metres) count as sharing a wall. */
const touchDistance = 0.3;

const pointSegmentDistance = ([px, py]: [number, number], [ax, ay]: [number, number], [bx, by]: [number, number]) => {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSq)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
};

const pointNearRings = (point: [number, number], rings: [number, number][][]) =>
  rings.some((ring) => ring.some((a, i) => i > 0 && pointSegmentDistance(point, ring[i - 1], a) < touchDistance));

/** True when two footprints share (part of) a wall. */
export function touches(a: Pick<Footprint, "rings">, b: Pick<Footprint, "rings">) {
  return (
    a.rings.some((ring) => ring.some((point) => pointNearRings(point, b.rings))) ||
    b.rings.some((ring) => ring.some((point) => pointNearRings(point, a.rings)))
  );
}

/**
 * Home type per footprint, from the residential buildings around it: more than one home = apartment, no neighbour =
 * detached, two or more = terraced, one = corner when that neighbour is itself in a row (has another neighbour),
 * otherwise semi-detached. Pass every residential building around, so the ones at the edge see their neighbours.
 */
export function classifyHomeTypes(footprints: Footprint[]): Map<string, HomeType> {
  // Bounding boxes + touchDistance first, so only nearby pairs are compared point by point.
  const boxes = footprints.map(({ rings }) => {
    const points = rings.flat();
    const xs = points.map(([x]) => x);
    const ys = points.map(([, y]) => y);
    return [Math.min(...xs) - touchDistance, Math.min(...ys) - touchDistance, Math.max(...xs) + touchDistance, Math.max(...ys) + touchDistance];
  });
  const neighbours = footprints.map(() => [] as number[]);
  for (let i = 0; i < footprints.length; i++) {
    for (let j = i + 1; j < footprints.length; j++) {
      const [a, b] = [boxes[i], boxes[j]];
      if (a[0] > b[2] || b[0] > a[2] || a[1] > b[3] || b[1] > a[3]) continue;
      if (!touches(footprints[i], footprints[j])) continue;
      neighbours[i].push(j);
      neighbours[j].push(i);
    }
  }
  return new Map(
    footprints.map(({ id, homes = 1 }, i): [string, HomeType] => {
      const around = neighbours[i];
      if (homes > 1) return [id, "apartment"];
      if (around.length === 0) return [id, "detached"];
      if (around.length >= 2) return [id, "terraced"];
      return [id, neighbours[around[0]].length > 1 ? "corner" : "semi"];
    }),
  );
}

/** Home type of one building among the residential buildings around it (which may include itself). */
export function classifyHomeType(home: Footprint, residentialAround: Footprint[]): HomeType {
  const others = residentialAround.filter((building) => building.id !== home.id);
  return classifyHomeTypes([home, ...others]).get(home.id)!;
}
