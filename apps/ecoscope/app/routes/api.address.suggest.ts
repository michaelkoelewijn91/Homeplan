import { rateLimitedHeaders } from "@sustainability/pdok";
import { data } from "react-router";

import { addressSearchSchema, type SuggestResult } from "~/lib/address-lookup";
import { suggestAddresses } from "~/lib/address-lookup.server";
import { tooManyLookups } from "~/lib/rate-limit.server";
import { gemeentecodeOf } from "~/tenants/gemeente";
import { resolveTenant } from "~/tenants/resolve.server";
import type { Route } from "./+types/api.address.suggest";

/** Resource route: GET /api/address/suggest?q=<typed text> → SuggestResult (addresses and postcodes in the tenant's gemeente, best first). */
export async function loader({ request }: Route.LoaderArgs) {
  if (await tooManyLookups(request)) return data<SuggestResult>({ status: "error" }, { status: 429, headers: rateLimitedHeaders });
  const gemeentecode = gemeentecodeOf(resolveTenant(request));
  const q = addressSearchSchema.safeParse(new URL(request.url).searchParams.get("q") ?? "");
  if (!q.success) return data<SuggestResult>({ status: "ok", suggestions: [] });

  try {
    const suggestions = await suggestAddresses(q.data, gemeentecode);
    return data<SuggestResult>({ status: "ok", suggestions }, { headers: { "Cache-Control": "private, max-age=3600" } });
  } catch (error) {
    console.error("Address suggest failed", error);
    return data<SuggestResult>({ status: "error" }, { status: 502 });
  }
}
