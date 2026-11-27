import { Overzicht } from "~/components/Overzicht";
import { nl, useTenant } from "~/tenants/context";

import { useEcoscope } from "./layout";

/** The found woningen summed up in figures and charts, next to the map (`/`). */
export default function OverzichtRoute() {
  const { meta } = useTenant();
  const { found, panden, shown, buurt } = useEcoscope();
  return (
    <div className="lg:absolute lg:inset-0 lg:overflow-y-auto">
      <title>{`Overzicht – ${nl(meta.title)}`}</title>
      <meta name="description" content={nl(meta.description)} />
      <Overzicht found={found} panden={panden} shown={shown} buurt={buurt} />
    </div>
  );
}
