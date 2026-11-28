import { rateLimitedHeaders } from "@sustainability/pdok";
import { data } from "react-router";

import { pointSchema, type BuurtResult } from "~/lib/buurt";
import { buurtFor } from "~/lib/buurt.server";
import { tooManyLookups } from "~/lib/rate-limit.server";
import { gemeentecodeOf } from "~/tenants/gemeente";
import { resolveTenant } from "~/tenants/resolve.server";
import type { Route } from "./+types/api.buurt";

/**
 * Resource route: GET /api/buurt?lon=&lat= → BuurtResult: the CBS key figures of the buurt at that point, only within
 * the tenant's gemeente (`none` elsewhere). See `~/lib/buurt`.
 */
export async function loader({ request }: Route.LoaderArgs) {
  if (await tooManyLookups(request)) return data<BuurtResult>({ status: "error" }, { status: 429, headers: rateLimitedHeaders });
  const tenant = resolveTenant(request);
  const params = new URL(request.url).searchParams;
  const point = pointSchema.safeParse([params.get("lon"), params.get("lat")]);
  if (!point.success) return data<BuurtResult>({ status: "invalid" }, { status: 400 });

  try {
    const buurt = await buurtFor(point.data, gemeentecodeOf(tenant));
    const headers = { "Cache-Control": "private, max-age=86400" };
    return buurt ? data<BuurtResult>({ status: "ok", buurt }, { headers }) : data<BuurtResult>({ status: "none" }, { status: 404, headers });
  } catch (error) {
    console.error("Buurt lookup failed", point.data, error);
    return data<BuurtResult>({ status: "error" }, { status: 502 });
  }
}
