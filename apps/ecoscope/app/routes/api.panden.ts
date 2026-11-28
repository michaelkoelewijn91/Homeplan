import { rateLimitedHeaders } from "@sustainability/pdok";
import { data } from "react-router";

import { locationIdSchema } from "~/lib/address-lookup";
import { labelsFor } from "~/lib/energielabel.server";
import type { PandenResult } from "~/lib/panden";
import { pandenFor } from "~/lib/panden.server";
import { tooManyLookups } from "~/lib/rate-limit.server";
import { gemeentecodeOf } from "~/tenants/gemeente";
import { resolveTenant } from "~/tenants/resolve.server";
import type { Route } from "./+types/api.panden";

/**
 * Resource route: GET /api/panden?scope=<adres or postcode id> → PandenResult: the woningen of that address or
 * postcode, only within the tenant's gemeente (another gemeente's scope is `invalid`). See `~/lib/panden`.
 */
export async function loader({ request }: Route.LoaderArgs) {
  if (await tooManyLookups(request)) return data<PandenResult>({ status: "error" }, { status: 429, headers: rateLimitedHeaders });
  const tenant = resolveTenant(request);
  const scope = locationIdSchema.safeParse(new URL(request.url).searchParams.get("scope"));
  if (!scope.success) return data<PandenResult>({ status: "invalid" }, { status: 400 });

  try {
    const panden = await pandenFor(scope.data, gemeentecodeOf(tenant), labelsFor(tenant.slug));
    if (!panden) return data<PandenResult>({ status: "invalid" }, { status: 404 });
    return data<PandenResult>({ status: "ok", panden }, { headers: { "Cache-Control": "private, max-age=86400" } });
  } catch (error) {
    console.error("Panden lookup failed", scope.data, error);
    return data<PandenResult>({ status: "error" }, { status: 502 });
  }
}
