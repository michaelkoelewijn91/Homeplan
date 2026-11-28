import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";

import { energyLabels, type EnergyLabel } from "@sustainability/model";
import type { Feature, Geometry, MultiPolygon, Polygon } from "geojson";
import type { GeoJSON, LatLngBounds, LayerGroup, Map as LeafletMap, MarkerClusterGroup, Polygon as Outline } from "leaflet";
import { Tooltip } from "radix-ui";
import { useEffect, useRef, useState, type ReactNode } from "react";

import type { AddressResult } from "~/lib/address-lookup";
import { matches, type Filters } from "~/lib/filters";
import type { Pand } from "~/lib/panden";
import type { PandenState } from "~/lib/use-panden";

import { labelFill, labelToken } from "./label-style";

type Found = Extract<AddressResult, { status: "found" }>;
type PandProps = Omit<Pand, "geometry">;
/** The clicked woning, as the map knows it. */
export type SelectedPand = PandProps;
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
type Note = "loading" | "error" | "empty" | null;

/** The Netherlands, shown until an address is found. */
const netherlands: [[number, number], [number, number]] = [
  [50.75, 3.36],
  [53.55, 7.23],
];
/** Shown around a found address until its woningen are in. */
const addressZoom = 18;
/** Zoom levels and clustering as in the SmartTwin cartotheek: clusters below 18, every woning as outline from there. */
const outlineZoom = 18;
const maxZoom = 20;
/** OpenStreetMap has no tiles past this; Leaflet scales them up. */
const maxTileZoom = 19;
const fallbackBrand = "#1e5b44";
/** How to use the map by keyboard (one map per page). */
const hintId = "kaart-uitleg";
/** Outline of every woning; the fill is its energielabel colour. */
const outlineColor = "#15201a";
/** Woningen without any label (no registration, no bouwjaar). */
const noLabelColor = "#9aa29d";

/** Hover text of a woning on the map. */
const describe = ({ adres, bouwjaar, label, labelGeschat }: PandProps) =>
  [adres, bouwjaar && `Bouwjaar ${bouwjaar}`, label && `Label ${label}${labelGeschat ? " (geschat)" : ""}`].filter(Boolean).join(" · ");

const notes: Record<Exclude<Note, null>, string> = {
  loading: "Woningen laden…",
  error: "Woningen laden lukt nu niet",
  empty: "Geen woningen op dit adres",
};

/**
 * OpenStreetMap with the found address or postcode, its CBS wijk and its woningen (BAG panden, loaded once per
 * search by the layout, see `usePanden`) that pass `filters`. Zoomed out, the woningen show as clusters. A woning is
 * clickable: `onSelect` gets it, and a selected woning is moved into view (also when picked elsewhere, such as the
 * woningenlijst in `aside`, top left under the wijk). Fills its parent. Leaflet needs `window`, so it loads in an effect.
 */
export function WijkMap({
  found,
  panden: state,
  filters,
  selectedId,
  onSelect,
  aside,
}: {
  found: Found | null;
  panden: PandenState;
  filters: Filters;
  selectedId: string | null;
  onSelect: (pand: SelectedPand) => void;
  /** Shown top left, under the wijk (the woningenlijst). */
  aside?: ReactNode;
}) {
  const container = useRef<HTMLDivElement>(null);
  const corner = useRef<HTMLDivElement>(null);
  const [handle, setHandle] = useState<Handle | null>(null);
  const loaded = state?.status === "ok" ? state.panden : null;
  const note: Note = !state ? null : state.status === "loading" ? "loading" : state.status === "error" ? "error" : state.panden.length ? null : "empty";
  // Read inside Leaflet callbacks, which are bound once.
  const selected = useRef(selectedId);
  const select = useRef(onSelect);
  const filter = useRef(filters);
  /** Redraws the loaded woningen with the current filters; set while an address is shown. */
  const redraw = useRef<(() => void) | null>(null);
  const brand = useRef(fallbackBrand);
  /** Hex per label, read from the `--color-label-*` tokens (Leaflet styles take plain colours). */
  const labelColors = useRef(new Map<EnergyLabel, string>());
  const fillOf = (label: EnergyLabel | null) => (label && labelColors.current.get(label)) || noLabelColor;
  const paths = useRef(new Map<string, Outline>());
  useEffect(() => {
    select.current = onSelect;
  }, [onSelect]);
  useEffect(() => {
    filter.current = filters;
    redraw.current?.();
  }, [filters]);

  useEffect(() => {
    let cancelled = false;
    let instance: LeafletMap | undefined;
    let resizeObserver: ResizeObserver | undefined;
    void loadLeaflet().then((L) => {
      if (cancelled || !container.current) return;
      const css = getComputedStyle(container.current);
      brand.current = css.getPropertyValue("--color-brand").trim() || fallbackBrand;
      for (const label of energyLabels) labelColors.current.set(label, css.getPropertyValue(labelToken[label]).trim());
      instance = L.map(container.current, { zoomControl: false, maxZoom }).fitBounds(netherlands);
      L.control.zoom({ position: "bottomleft", zoomInTitle: "Inzoomen", zoomOutTitle: "Uitzoomen" }).addTo(instance);
      // Leaflet makes the map itself focusable (arrows pan, + and − zoom); tell what it is and how to use it.
      container.current.setAttribute("aria-describedby", hintId);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom,
        maxNativeZoom: maxTileZoom,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-bijdragers',
      }).addTo(instance);
      // Stacking: wijk (overlayPane, 400) < woningen.
      instance.createPane("panden").style.zIndex = "410";
      // Filled in the label colour: solid for a registered label, paler and dashed for an estimate.
      const style = (feature?: Feature<Geometry, PandProps>) => {
        const pand = feature?.properties;
        const fillColor = fillOf(pand?.label ?? null);
        if (pand?.id === selected.current) return { color: brand.current, weight: 4, opacity: 1, dashArray: undefined, fillColor, fillOpacity: 0.9 };
        return pand?.labelGeschat
          ? { color: outlineColor, weight: 1, opacity: 0.6, dashArray: "3 3", fillColor, fillOpacity: 0.45 }
          : { color: outlineColor, weight: 1, opacity: 0.6, dashArray: undefined, fillColor, fillOpacity: 0.85 };
      };
      const panden: Handle["panden"] = L.geoJSON<PandProps>(undefined, {
        pane: "panden",
        style,
        bubblingMouseEvents: false,
        onEachFeature: ({ properties }, layer) => {
          const path = layer as Outline;
          paths.current.set(properties.id, path);
          const text = describe(properties);
          if (text) path.bindTooltip(text, { sticky: true });
          path.on({
            click: () => select.current(properties),
            mouseover: () => properties.id !== selected.current && path.setStyle({ weight: 2 }),
            mouseout: () => panden.resetStyle(path),
          });
        },
      });
      // Default cluster radius (80px); a cluster click zooms to its woningen, never spiderfies.
      const clusters = L.markerClusterGroup({
        showCoverageOnHover: false,
        spiderfyOnMaxZoom: false,
        zoomToBoundsOnClick: true,
        iconCreateFunction: (cluster) => clusterIcon(L, brand.current, cluster.getChildCount()),
      });
      // Leaflet only follows window resizes; this also catches the sidebar folding open or closed.
      const map = instance;
      resizeObserver = new ResizeObserver(() => map.invalidateSize());
      resizeObserver.observe(container.current);
      setHandle({ L, map: instance, layers: L.layerGroup().addTo(instance), panden, clusters });
    });
    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      instance?.remove();
    };
  }, []);

  useEffect(() => {
    if (handle) show(handle, brand.current, found);
  }, [handle, found]);

  // Draw the loaded woningen of the address or postcode.
  useEffect(() => {
    if (!handle || !loaded) return;
    const { L, map, panden, clusters } = handle;
    const pathsById = paths.current;
    const toggle = () => {
      const detailed = map.getZoom() >= outlineZoom;
      map.removeLayer(detailed ? clusters : panden);
      map.addLayer(detailed ? panden : clusters);
    };

    // Rebuilt as a whole: once loaded and on every filter change.
    const draw = () => {
      panden.clearLayers();
      clusters.clearLayers();
      pathsById.clear();
      const markers = [];
      for (const pand of loaded) {
        if (!matches(pand, filter.current)) continue;
        const { geometry, ...properties } = pand;
        const feature: Feature<Polygon | MultiPolygon, PandProps> = { type: "Feature", properties, geometry };
        panden.addData(feature);
        const center = pathsById.get(pand.id)?.getBounds().getCenter();
        if (!center) continue;
        const icon = L.divIcon({ className: "", iconSize: [12, 12], html: dot(fillOf(pand.label), 12, pand.labelGeschat) });
        markers.push(
          L.marker(center, { icon, keyboard: false, title: describe(properties) }).on("click", () => {
            select.current(properties);
            map.setView(center, outlineZoom);
          }),
        );
      }
      clusters.addLayers(markers);
    };
    redraw.current = draw;
    draw();
    // Zoom in as far as every loaded woning fits (as the cartotheek does), also those the filters hide, so a filter
    // change never moves the map.
    if (loaded.length) map.fitBounds(L.geoJSON(loaded.map((pand) => pand.geometry)).getBounds(), { padding: [20, 20] });

    map.on("zoomend", toggle);
    toggle();
    return () => {
      map.off("zoomend", toggle);
      panden.clearLayers();
      clusters.clearLayers();
      pathsById.clear();
      panden.remove();
      clusters.remove();
      redraw.current = null;
    };
  }, [handle, loaded]);

  // Restyle the old and the new selection.
  useEffect(() => {
    const previous = selected.current;
    selected.current = selectedId;
    if (!handle) return;
    for (const id of [previous, selectedId]) {
      const path = id && paths.current.get(id);
      if (path) handle.panden.resetStyle(path);
    }
    const path = selectedId && paths.current.get(selectedId);
    if (!path) return;
    path.bringToFront();
    bringIntoView(handle, path.getBounds(), corner.current);
  }, [handle, selectedId]);

  const label = found?.wijk
    ? `Kaart van de wijk ${found.wijk.name} met de woningen van ${found.address}`
    : found
      ? `Kaart met de woningen van ${found.address}`
      : "Kaart van Nederland";
  return (
    <div className="relative h-full w-full">
      {/* Before the map, so the woningenlijst comes first by Tab. */}
      <div ref={corner} className="pointer-events-none absolute top-5 bottom-24 left-5 z-10 flex flex-col items-start gap-2">
        {found?.wijk && (
          <p className="flex h-11 shrink-0 items-center gap-2.5 rounded-full border border-line-soft bg-white px-[18px] text-sm font-medium text-ink">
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
        {aside}
      </div>
      <div ref={container} role="region" aria-label={label} className="relative z-0 h-full w-full bg-line" />
      <p id={hintId} hidden>
        Schuif met de pijltjestoetsen, zoom met plus en min. Kies een woning in de woningenlijst.
      </p>
      <p
        aria-live="polite"
        className="pointer-events-none absolute top-5 left-1/2 z-10 -translate-x-1/2 rounded-full border border-line-soft bg-white px-4 py-2 text-sm font-medium text-ink empty:hidden"
      >
        {note && notes[note]}
      </p>
      {/* The woning panel takes its place. */}
      {found && !selectedId && <Legend />}
    </div>
  );
}

/** What the woning colours mean. */
function Legend() {
  return (
    <div className="absolute right-5 bottom-8 z-10 flex flex-col gap-2 rounded-2xl border border-line-soft bg-white px-3.5 py-3 text-xs text-ink">
      <span className="font-semibold">Energielabel</span>
      <Tooltip.Provider delayDuration={100}>
        <ul className="flex gap-0.5" aria-label="Kleuren per energielabel">
          {energyLabels.map((label) => (
            <Tooltip.Root key={label}>
              <Tooltip.Trigger asChild>
                <li
                  className={`flex h-5 min-w-5 cursor-default items-center justify-center rounded-[5px] border px-0.5 text-[10px] font-bold ${labelFill[label]}`}
                >
                  {/* A+ … A++++ as plain swatches: their names don't fit. */}
                  {label.length > 1 ? <span className="sr-only">{label}</span> : label}
                </li>
              </Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Content
                  side="top"
                  sideOffset={6}
                  className="z-50 rounded-lg bg-ink px-2 py-1 text-xs font-semibold text-white shadow-[0_4px_12px_-4px_var(--color-shadow)]"
                >
                  Label {label}
                  <Tooltip.Arrow className="fill-ink" />
                </Tooltip.Content>
              </Tooltip.Portal>
            </Tooltip.Root>
          ))}
        </ul>
      </Tooltip.Provider>
      <span className="flex items-center gap-2 text-muted-strong">
        <span aria-hidden="true" className="h-3 w-5 rounded-[3px] border border-dashed border-ink/60 bg-label-b/30" />
        Gestippeld: geschat op bouwjaar
      </span>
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

/** A woning as a point in its label colour; an estimated label is paler with a dashed ring. */
const dot = (color: string, size: number, geschat: boolean) =>
  `<span style="display:block;width:${size}px;height:${size}px;border-radius:9999px;background:${color};opacity:${geschat ? 0.6 : 1};border:2px ${geschat ? "dashed" : "solid"} #fff;box-shadow:0 1px 3px rgb(0 0 0 / .3)"></span>`;

/** A brand-coloured circle with the number of woningen, sized by count. */
function clusterIcon(L: Handle["L"], brand: string, count: number) {
  const size = count < 10 ? 30 : count < 100 ? 36 : 44;
  return L.divIcon({
    className: "",
    iconSize: [size, size],
    // Leaflet makes it a focusable button (Enter zooms in); the hidden text gives it a name.
    html: `<span style="display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:9999px;background:${brand};color:#fff;font:600 13px/1 var(--font-sans);border:3px solid rgb(255 255 255 / .8);box-shadow:0 1px 4px rgb(0 0 0 / .3)">${count}<span class="sr-only"> woningen, inzoomen</span></span>`,
  });
}

/**
 * Pans (and zooms in to at least `outlineZoom`) so `bounds` lies clear of what covers the map: the open woningenlijst
 * in `corner`, the woning panel on the right (wide screens) or at the bottom (small screens).
 */
function bringIntoView({ L, map }: Handle, bounds: LatLngBounds, corner: HTMLElement | null) {
  const { x: width, y: height } = map.getSize();
  const wide = window.matchMedia("(min-width: 1024px)").matches;
  // The open list (its content only renders while open).
  const list = corner?.querySelector("section");
  const left = wide && list ? list.getBoundingClientRect().right - map.getContainer().getBoundingClientRect().left + 20 : 20;
  let topLeft = L.point(left, 80);
  let bottomRight = L.point(wide ? 420 : 20, wide ? 40 : height * 0.62 + 20);
  if (width - topLeft.x - bottomRight.x < 80 || height - topLeft.y - bottomRight.y < 80) [topLeft, bottomRight] = [L.point(20, 20), L.point(20, 20)];
  const nw = map.latLngToContainerPoint(bounds.getNorthWest());
  const se = map.latLngToContainerPoint(bounds.getSouthEast());
  const clear = nw.x >= topLeft.x && nw.y >= topLeft.y && se.x <= width - bottomRight.x && se.y <= height - bottomRight.y;
  if (clear && map.getZoom() >= outlineZoom) return;
  map.fitBounds(bounds, { paddingTopLeft: topLeft, paddingBottomRight: bottomRight, maxZoom: Math.max(map.getZoom(), outlineZoom) });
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
  // Until the woningen are in; then the map fits them.
  map.setView([lat, lon], found.kind === "adres" ? addressZoom : 17);
}
