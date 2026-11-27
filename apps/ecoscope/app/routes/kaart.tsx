import { useCallback } from "react";

import { WijkMap } from "~/components/WijkMap";
import { WoningPanel } from "~/components/WoningPanel";
import { nl, useTenant } from "~/tenants/context";

import { useEcoscope } from "./layout";

/** The found woningen on the map; a clicked one opens in the panel. */
export default function Kaart() {
  const { meta } = useTenant();
  const { found, panden, filters, selected, setSelected } = useEcoscope();
  const deselect = useCallback(() => setSelected(null), [setSelected]);
  return (
    <div className="relative h-[70vh] min-h-[480px] lg:h-full lg:min-h-0">
      <title>{nl(meta.title)}</title>
      <meta name="description" content={nl(meta.description)} />
      <WijkMap found={found} panden={panden} filters={filters} selectedId={selected?.id ?? null} onSelect={setSelected} />
      {selected && <WoningPanel pand={selected} onClose={deselect} />}
    </div>
  );
}
