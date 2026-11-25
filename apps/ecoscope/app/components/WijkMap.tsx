import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";

import type { Feature, Geometry, MultiPolygon, Polygon } from "geojson";
import type { GeoJSON, LayerGroup, Map as LeafletMap, MarkerClusterGroup, Polygon as Outline } from "leaflet";
import { useEffect, useRef, useState } from "react";

import type { AddressResult } from "~/lib/address-lookup";
import { matches, type Filters } from "~/lib/filters";
import { cellsFor, maxCells, minPandenZoom, pandenPath, type Pand, type PandenResult } from "~/lib/panden";

type Found = Extract<AddressResult, { status: "found" }>;
type PandProps = Pick<Pand, "id" | "bouwjaar" | "woningen">;
/** The clicked woning, as the map knows it. */
export type SelectedPand = PandProps;
/** Loaded woningen and how many of them pass the filters. */
export type PandenCount = { shown: number; loaded: number };
type Handle = {
  L: typeof import("leaflet");
  map: LeafletMap;
  /** Wijk outline, redrawn per search. */
  layers: LayerGroup;
  /** Woningen as outlines, shown from `outlineZoom`. */
  panden: GeoJSON<PandProps>;
  /** The same woningen as clustered points, shown below `outlineZoom`. */
  clusters: MarkerClusterGroup;
};
type Note = "zoom" | "loading" | "error" | null;

/** The Netherlands, shown until an address is found. */
const netherlands: [[number, number], [number, number]] = [
  [50.75, 3.36],
  [53.55, 7.23],
];
const addressZoom = 17;
/** Clusters until almost street level, outlines from here. Woningen already load from `minPandenZoom`. */
const outlineZoom = 19;
const fallbackBrand = "#1e5b44";

const notes: Record<Exclude<Note, null>, string> = {
  zoom: "Zoom in om woningen te laden",
  loading: "Woningen laden…",
  error: "Woningen laden lukt nu niet",
};

/**
 * OpenStreetMap with the found address, its CBS wijk and the woningen around it (BAG panden, loaded per
 * grid cell from zoom 16) that pass `filters`. Zoomed out, the woningen show as clusters. A woning is
 * clickable: `onSelect` gets it. Fills its parent. Leaflet needs `window`, so it loads in an effect.
 */
export function WijkMap({
  found,
  filters,
  selectedId,
  onSelect,
  onCount,
}: {
  found: Found | null;
  filters: Filters;
  selectedId: string | null;
  onSelect: (pand: SelectedPand) => void;
  onCount: (count: PandenCount | null) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [handle, setHandle] = useState<Handle | null>(null);
  const [note, setNote] = useState<Note>(null);
  // Read inside Leaflet callbacks, which are bound once.
  const selected = useRef(selectedId);
  const select = useRef(onSelect);
  const count = useRef(onCount);
  const filter = useRef(filters);
  /** Redraws the loaded woningen with the current filters; set while an address is shown. */
  const redraw = useRef<(() => void) | null>(null);
  const brand = useRef(fallbackBrand);
  const paths = useRef(new Map<string, Outline>());
  useEffect(() => {
    select.current = onSelect;
    count.current = onCount;
  }, [onSelect, onCount]);
  useEffect(() => {
    filter.current = filters;
    redraw.current?.();
  }, [filters]);

  useEffect(() => {
    let cancelled = false;
    let instance: LeafletMap | undefined;
    void loadLeaflet().then((L) => {
      if (cancelled || !container.current) return;
      brand.current = getComputedStyle(container.current).getPropertyValue("--color-brand").trim() || fallbackBrand;
      instance = L.map(container.current, { zoomControl: false }).fitBounds(netherlands);
      L.control.zoom({ position: "topright", zoomInTitle: "Inzoomen", zoomOutTitle: "Uitzoomen" }).addTo(instance);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-bijdragers',
      }).addTo(instance);
      // Stacking: wijk (overlayPane, 400) < woningen.
      instance.createPane("panden").style.zIndex = "410";
      const style = (feature?: Feature<Geometry, PandProps>) =>
        feature?.properties.id === selected.current
          ? { color: brand.current, weight: 3, fillColor: brand.current, fillOpacity: 0.5 }
          : { color: brand.current, weight: 1, fillColor: brand.current, fillOpacity: 0.08 };
      const panden: Handle["panden"] = L.geoJSON<PandProps>(undefined, {
        pane: "panden",
        style,
        bubblingMouseEvents: false,
        onEachFeature: ({ properties }, layer) => {
          const path = layer as Outline;
          paths.current.set(properties.id, path);
          if (properties.bouwjaar) path.bindTooltip(`Bouwjaar ${properties.bouwjaar}`, { sticky: true });
          path.on({
            click: () => select.current(properties),
            mouseover: () => properties.id !== selected.current && path.setStyle({ weight: 2 }),
            mouseout: () => panden.resetStyle(path),
          });
        },
      });
      const clusters = L.markerClusterGroup({
        showCoverageOnHover: false,
        maxClusterRadius: 60,
        iconCreateFunction: (cluster) => clusterIcon(L, brand.current, cluster.getChildCount()),
      });
      setHandle({ L, map: instance, layers: L.layerGroup().addTo(instance), panden, clusters });
    });
    return () => {
      cancelled = true;
      instance?.remove();
    };
  }, []);

  useEffect(() => {
    if (handle) show(handle, brand.current, found);
  }, [handle, found]);

  // Load the woningen for the view whenever it moves, once an address is found.
  useEffect(() => {
    if (!handle || !found) return;
    const { L, map, panden, clusters } = handle;
    const pathsById = paths.current;
    const point = L.divIcon({ className: "", iconSize: [12, 12], html: dot(brand.current, 12) });
    const toggle = () => {
      const detailed = map.getZoom() >= outlineZoom;
      map.removeLayer(detailed ? clusters : panden);
      map.addLayer(detailed ? panden : clusters);
    };
    const loaded = new Set<string>();
    const all = new Map<string, Pand>();
    const inFlight = new Map<string, AbortController>();
    let failed = false;

    // Rebuilt as a whole: on a new cell and on every filter change.
    const draw = () => {
      panden.clearLayers();
      clusters.clearLayers();
      pathsById.clear();
      const markers = [];
      for (const pand of all.values()) {
        if (!matches(pand, filter.current)) continue;
        const properties: PandProps = { id: pand.id, bouwjaar: pand.bouwjaar, woningen: pand.woningen };
        const feature: Feature<Polygon | MultiPolygon, PandProps> = { type: "Feature", properties, geometry: pand.geometry };
        panden.addData(feature);
        const center = pathsById.get(pand.id)?.getBounds().getCenter();
        if (!center) continue;
        markers.push(
          L.marker(center, { icon: point, keyboard: false, title: pand.bouwjaar ? `Bouwjaar ${pand.bouwjaar}` : "" }).on("click", () => {
            select.current(properties);
            map.setView(center, outlineZoom);
          }),
        );
      }
      clusters.addLayers(markers);
      count.current({ shown: markers.length, loaded: all.size });
    };
    redraw.current = draw;

    const update = () => setNote(inFlight.size ? "loading" : failed ? "error" : null);
    const load = () => {
      const bounds = map.getBounds();
      const cells = cellsFor([bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()]);
      if (map.getZoom() < minPandenZoom || cells.length > maxCells) return setNote("zoom");
      failed = false;
      for (const cell of cells) {
        if (loaded.has(cell) || inFlight.has(cell)) continue;
        const controller = new AbortController();
        inFlight.set(cell, controller);
        fetch(pandenPath(cell), { signal: controller.signal })
          .then(async (response) => {
            const result = (await response.json()) as PandenResult;
            if (result.status !== "ok") throw new Error(`Panden ${cell}: ${result.status}`);
            loaded.add(cell);
            // Panden on a cell edge come back for both cells; the map keeps one.
            for (const pand of result.panden) all.set(pand.id, pand);
            draw();
          })
          .catch((error: unknown) => {
            if (controller.signal.aborted) return;
            console.warn(error);
            failed = true; // Retried on the next move.
          })
          .finally(() => {
            if (controller.signal.aborted) return;
            inFlight.delete(cell);
            update();
          });
      }
      update();
    };

    map.on("zoomend", toggle);
    map.on("moveend", load);
    toggle();
    load();
    return () => {
      map.off("zoomend", toggle);
      map.off("moveend", load);
      for (const controller of inFlight.values()) controller.abort();
      panden.clearLayers();
      clusters.clearLayers();
      pathsById.clear();
      panden.remove();
      clusters.remove();
      redraw.current = null;
      count.current(null);
      setNote(null);
    };
  }, [handle, found]);

  // Restyle the old and the new selection.
  useEffect(() => {
    const previous = selected.current;
    selected.current = selectedId;
    if (!handle) return;
    for (const id of [previous, selectedId]) {
      const path = id && paths.current.get(id);
      if (path) handle.panden.resetStyle(path);
    }
    if (selectedId) paths.current.get(selectedId)?.bringToFront();
  }, [handle, selectedId]);

  const label = found?.wijk
    ? `Kaart van de wijk ${found.wijk.name} met ${found.address} en de woningen eromheen`
    : found
      ? `Kaart met ${found.address} en de woningen eromheen`
      : "Kaart van Nederland";
  return (
    <div className="relative h-full w-full">
      <div ref={container} role="region" aria-label={label} className="relative z-0 h-full w-full bg-line" />
      {found?.wijk && (
        <p className="pointer-events-none absolute top-5 left-5 z-10 flex h-11 items-center gap-2.5 rounded-full border border-line-soft bg-white px-[18px] text-sm font-medium text-ink">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="text-brand"
          >
            <path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z" />
            <circle cx="12" cy="9" r="2.5" />
          </svg>
          Wijk {found.wijk.name}
        </p>
      )}
      <p
        aria-live="polite"
        className="pointer-events-none absolute top-5 left-1/2 z-10 -translate-x-1/2 rounded-full border border-line-soft bg-white px-4 py-2 text-sm font-medium text-ink empty:hidden"
      >
        {note && notes[note]}
      </p>
    </div>
  );
}

/** Leaflet plus the markercluster plugin, which extends the global `L` and so needs it set first. */
async function loadLeaflet() {
  const { default: L } = await import("leaflet");
  (window as unknown as { L: typeof L }).L = L;
  await import("leaflet.markercluster");
  return L;
}

const dot = (brand: string, size: number) =>
  `<span style="display:block;width:${size}px;height:${size}px;border-radius:9999px;background:${brand};border:2px solid #fff;box-shadow:0 1px 3px rgb(0 0 0 / .3)"></span>`;

/** A brand-coloured circle with the number of woningen, sized by count. */
function clusterIcon(L: Handle["L"], brand: string, count: number) {
  const size = count < 10 ? 30 : count < 100 ? 36 : 44;
  return L.divIcon({
    className: "",
    iconSize: [size, size],
    html: `<span style="display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:9999px;background:${brand};color:#fff;font:600 13px/1 var(--font-sans);border:3px solid rgb(255 255 255 / .8);box-shadow:0 1px 4px rgb(0 0 0 / .3)">${count}</span>`,
  });
}

function show({ L, map, layers }: Handle, brand: string, found: Found | null) {
  layers.clearLayers();
  if (!found) return;
  const [lon, lat] = found.point;
  if (found.wijk) {
    L.geoJSON(found.wijk.geometry, {
      interactive: false,
      style: { color: brand, weight: 3, fill: false },
    }).addTo(layers);
  }
  map.setView([lat, lon], addressZoom);
}
