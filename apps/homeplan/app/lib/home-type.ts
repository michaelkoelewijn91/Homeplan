import type { HomeType } from "@sustainability/homescan";

/** A building footprint in RD (EPSG:28992) metres: outer rings only. */
export type Footprint = { id: string; rings: [number, number][][] };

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
export function touches(a: Footprint, b: Footprint) {
  return (
    a.rings.some((ring) => ring.some((point) => pointNearRings(point, b.rings))) ||
    b.rings.some((ring) => ring.some((point) => pointNearRings(point, a.rings)))
  );
}

/**
 * Derives the home type from the residential buildings around it:
 * no neighbour = detached, two or more = terraced, one = corner when that neighbour
 * is itself in a row (has another neighbour), otherwise semi-detached.
 */
export function classifyHomeType(home: Footprint, residentialAround: Footprint[]): HomeType {
  const others = residentialAround.filter((building) => building.id !== home.id);
  const neighbours = others.filter((building) => touches(home, building));
  if (neighbours.length === 0) return "detached";
  if (neighbours.length >= 2) return "terraced";
  const [neighbour] = neighbours;
  return others.some((building) => building.id !== neighbour.id && touches(neighbour, building)) ? "corner" : "semi";
}
