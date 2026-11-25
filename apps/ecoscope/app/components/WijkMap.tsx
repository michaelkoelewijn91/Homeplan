import "leaflet/dist/leaflet.css";

import type { LayerGroup, Map as LeafletMap } from "leaflet";
import { useEffect, useRef, useState } from "react";

import type { AddressResult } from "~/lib/address-lookup";

type Found = Extract<AddressResult, { status: "found" }>;
type Handle = { L: typeof import("leaflet"); map: LeafletMap; layers: LayerGroup };

/** The Netherlands, shown until an address is found. */
const netherlands: [[number, number], [number, number]] = [
  [50.75, 3.36],
  [53.55, 7.23],
];

/** OpenStreetMap with the found address and its CBS wijk highlighted. Leaflet needs `window`, so it loads in an effect. */
export function WijkMap({ found }: { found: Found | null }) {
  const container = useRef<HTMLDivElement>(null);
  const [handle, setHandle] = useState<Handle | null>(null);

  useEffect(() => {
    let cancelled = false;
    let instance: LeafletMap | undefined;
    void import("leaflet").then(({ default: L }) => {
      if (cancelled || !container.current) return;
      instance = L.map(container.current, { scrollWheelZoom: false }).fitBounds(netherlands);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(instance);
      setHandle({ L, map: instance, layers: L.layerGroup().addTo(instance) });
    });
    return () => {
      cancelled = true;
      instance?.remove();
    };
  }, []);

  useEffect(() => {
    if (handle && container.current) show(handle, container.current, found);
  }, [handle, found]);

  const label = found?.wijk
    ? `Kaart van de wijk ${found.wijk.name} met ${found.address}`
    : found
      ? `Kaart met ${found.address}`
      : "Kaart van Nederland";
  return (
    <div
      ref={container}
      role="region"
      aria-label={label}
      className="relative z-0 h-[420px] w-full overflow-hidden rounded-lg border border-line bg-line sm:h-[520px]"
    />
  );
}

function show({ L, map, layers }: Handle, container: HTMLElement, found: Found | null) {
  layers.clearLayers();
  if (!found) return;
  const brand = getComputedStyle(container).getPropertyValue("--color-brand").trim() || "#1e5b44";
  const [lon, lat] = found.point;
  if (found.wijk) {
    const area = L.geoJSON(found.wijk.geometry, { style: { color: brand, weight: 3, fillColor: brand, fillOpacity: 0.2 } }).addTo(layers);
    map.fitBounds(area.getBounds(), { padding: [24, 24] });
  } else {
    map.setView([lat, lon], 16);
  }
  L.circleMarker([lat, lon], { radius: 8, color: "#ffffff", weight: 2, fillColor: brand, fillOpacity: 1 })
    .bindTooltip(found.address)
    .addTo(layers);
}
