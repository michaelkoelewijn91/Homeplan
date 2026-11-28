import { rateLimitedHeaders } from "@sustainability/pdok";
import { data } from "react-router";

import { pandIdSchema, type PandDetailResult } from "~/lib/pand-detail";
import { pandDetailFor } from "~/lib/pand-detail.server";
import { tooManyLookups } from "~/lib/rate-limit.server";
import { gemeentecodeOf } from "~/tenants/gemeente";
import { resolveTenant } from "~/tenants/resolve.server";
import type { Route } from "./+types/api.pand";

/**
 * Resource route: GET /api/pand?id=<BAG pand id> → PandDetailResult: the details of one woning for the panel, only
 * within the tenant's gemeente (another gemeente's pand is `not-found`). See `~/lib/pand-detail`.
 */
export async function loader({ request }: Route.LoaderArgs) {
  if (await tooManyLookups(request)) return data<PandDetailResult>({ status: "error" }, { status: 429, headers: rateLimitedHeaders });
  const id = pandIdSchema.safeParse(new URL(request.url).searchParams.get("id"));
  if (!id.success) return data<PandDetailResult>({ status: "invalid" }, { status: 400 });

  try {
    const pand = await pandDetailFor(id.data, gemeentecodeOf(resolveTenant(request)));
    if (!pand) return data<PandDetailResult>({ status: "not-found" }, { status: 404 });
    return data<PandDetailResult>({ status: "ok", pand }, { headers: { "Cache-Control": "private, max-age=86400" } });
  } catch (error) {
    console.error("Pand detail lookup failed", id.data, error);
    return data<PandDetailResult>({ status: "error" }, { status: 502 });
  }
}
