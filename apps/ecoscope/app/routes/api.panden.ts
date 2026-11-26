import { data } from "react-router";

import { labelsFor } from "~/lib/energielabel.server";
import { pointSchema, type PandenResult } from "~/lib/panden";
import { pandenAround } from "~/lib/panden.server";
import { resolveTenant } from "~/tenants/resolve.server";
import type { Route } from "./+types/api.panden";

/** Resource route: GET /api/panden?point=lon,lat → PandenResult (the woningen within `radiusM` of an address, see `~/lib/panden`). */
export async function loader({ request }: Route.LoaderArgs) {
  const tenant = resolveTenant(request);
  const point = pointSchema.safeParse(new URL(request.url).searchParams.get("point") ?? "");
  if (!point.success) return data<PandenResult>({ status: "invalid" }, { status: 400 });

  try {
    const panden = await pandenAround(point.data, labelsFor(tenant.slug));
    return data<PandenResult>({ status: "ok", panden }, { headers: { "Cache-Control": "public, max-age=86400" } });
  } catch (error) {
    console.error("Panden lookup failed", point.data, error);
    return data<PandenResult>({ status: "error" }, { status: 502 });
  }
}
