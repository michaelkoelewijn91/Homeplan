import { useCallback, useRef, useState } from "react";

import { WijkMap, type SelectedPand } from "~/components/WijkMap";
import { lijstToggleId, woningButton, WoningLijst } from "~/components/WoningLijst";
import { WoningPanel } from "~/components/WoningPanel";
import { nl, useTenant } from "~/tenants/context";

import { useEcoscope } from "./layout";

/**
 * The found woningen on the map, and as a list for keyboard and screen reader; a clicked or picked one opens in the
 * panel. Picked from the list, focus moves into the panel and back to the list when it closes.
 */
export default function Kaart() {
  const { meta } = useTenant();
  const { found, shown, filters, panden, selected, setSelected } = useEcoscope();
  const [listOpen, setListOpen] = useState(false);
  // Where the selection came from: the list moves focus, a map click leaves it where it is.
  const [fromList, setFromList] = useState(false);
  const view = useRef<HTMLDivElement>(null);
  const selectOnMap = useCallback(
    (pand: SelectedPand) => {
      setFromList(false);
      setSelected(pand);
    },
    [setSelected],
  );
  const pick = useCallback(
    (pand: SelectedPand) => {
      setFromList(true);
      setSelected(pand);
    },
    [setSelected],
  );
  const deselect = useCallback(() => {
    const id = selected?.id;
    setSelected(null);
    // Focus was in the panel (its close button, or Escape there): give it back instead of losing it to the page.
    requestAnimationFrame(() => {
      const active = document.activeElement;
      if (active && active !== document.body && view.current?.contains(active)) return;
      const button = fromList && id ? view.current?.querySelector<HTMLElement>(woningButton(id)) : null;
      const target = button?.offsetParent
        ? button
        : fromList
          ? document.getElementById(lijstToggleId)
          : view.current?.querySelector<HTMLElement>(".leaflet-container");
      target?.focus();
    });
  }, [fromList, selected, setSelected]);

  return (
    <div ref={view} className="relative h-[70vh] min-h-[480px] lg:h-full lg:min-h-0">
      <title>{nl(meta.title)}</title>
      <meta name="description" content={nl(meta.description)} />
      <WijkMap
        found={found}
        panden={panden}
        filters={filters}
        selectedId={selected?.id ?? null}
        onSelect={selectOnMap}
        aside={
          shown && (
            <WoningLijst panden={shown} open={listOpen} onOpenChange={setListOpen} selectedId={selected?.id ?? null} onPick={pick} />
          )
        }
      />
      {selected && <WoningPanel pand={selected} onClose={deselect} focusTitle={fromList} />}
    </div>
  );
}
