// Pure parts of `scripts/energielabels.mjs` (the monthly EP-Online import), here so vitest can test them.
// Not imported by the app. Relative imports only: the script loads this file with Vite's `runnerImport`.
import type { EnergyLabel } from "@sustainability/model/calculation";
import type { MultiPolygon, Polygon, Position } from "geojson";

import { toEnergieLabel, type LabelsByPand } from "./energielabel";

/**
 * A calculation for a building permit ("Vergunningsaanvraag", "Vergunningsaanvraag/melding WKB") is not a label.
 * Labels from before NTA 8800 (2021) have no status and still count while valid.
 */
const isPermit = (status: string) => status.startsWith("Vergunningsaanvraag");

type Label = { registered: string; label: EnergyLabel; panden: string[] };

/**
 * Reads the EP-Online totaalbestand (CSV, `;`-separated: two metadata lines, then a header) line by line and keeps,
 * per verblijfsobject, the newest valid label of a woning (`Gebouwklasse` W) in one of `pandIds`. Private labels are
 * not in the public file. `today` is YYYYMMDD; labels with `GeldigTot` before it have expired.
 *
 * Labels from before 2021 have no `BAGPandIDs`, only the verblijfsobject: `pandenOfVbo` (BAG) gives its panden.
 */
export async function collectLabels(
  lines: AsyncIterable<string> | Iterable<string>,
  pandIds: Set<string>,
  pandenOfVbo: Map<string, string[]>,
  today: string,
) {
  let columns: Map<string, number> | null = null;
  const byVbo = new Map<string, Label>();
  for await (const line of lines) {
    const cells = line.split(";");
    if (!columns) {
      if (cells.includes("Energieklasse") && cells.includes("BAGPandIDs")) columns = new Map(cells.map((name, i) => [name.trim(), i]));
      continue;
    }
    const cell = (name: string) => cells[columns!.get(name)!]?.trim() ?? "";
    if (cell("Gebouwklasse") !== "W" || isPermit(cell("Status")) || cell("GeldigTot") < today) continue;
    const label = toEnergieLabel(cell("Energieklasse"));
    const vbo = cell("BAGVerblijfsobjectID");
    if (!label || !vbo) continue;
    const listed = cell("BAGPandIDs")
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean);
    const panden = (listed.length ? listed : (pandenOfVbo.get(vbo) ?? [])).filter((id) => pandIds.has(id));
    if (!panden.length) continue;
    // YYYYMMDD compares as text.
    const registered = cell("Registratiedatum");
    const known = byVbo.get(vbo);
    if (!known || registered > known.registered) byVbo.set(vbo, { registered, label, panden });
  }
  if (!columns) throw new Error("No EP-Online header found (Energieklasse, BAGPandIDs)");

  const byPand: LabelsByPand = {};
  for (const { label, panden, registered } of byVbo.values()) {
    const jaar = /^\d{4}/.test(registered) ? Number(registered.slice(0, 4)) : null;
    for (const pand of panden) {
      const entry = (byPand[pand] ??= { counts: {}, jaar: null });
      entry.counts[label] = (entry.counts[label] ?? 0) + 1;
      // The newest registration of the pand's woningen.
      if (jaar !== null && (entry.jaar === null || jaar > entry.jaar)) entry.jaar = jaar;
    }
  }
  return byPand;
}

/** Ray casting on one ring ([lon, lat]). */
function inRing([x, y]: Position, ring: Position[]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Whether `point` lies in the (multi)polygon, holes excluded. */
export function inPolygon(point: Position, geometry: Polygon | MultiPolygon) {
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  return polygons.some(([outer, ...holes]) => inRing(point, outer) && !holes.some((hole) => inRing(point, hole)));
}

/** Mean of the outer ring's corners: inside for the footprint of a house, good enough to place it in a gemeente. */
export function footprintPoint(geometry: Polygon | MultiPolygon): Position {
  const ring = geometry.type === "Polygon" ? geometry.coordinates[0] : geometry.coordinates[0][0];
  const corners = ring.slice(0, -1);
  return [corners.reduce((sum, [x]) => sum + x, 0) / corners.length, corners.reduce((sum, [, y]) => sum + y, 0) / corners.length];
}
