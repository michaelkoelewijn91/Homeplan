import { rateLimitedHeaders } from "@sustainability/pdok";
import { data } from "react-router";

import { addressSearchSchema, locationIdSchema, type AddressResult } from "~/lib/address-lookup";
import { lookupAddress } from "~/lib/address-lookup.server";
import { tooManyLookups } from "~/lib/rate-limit.server";
import { gemeentecodeOf } from "~/tenants/gemeente";
import { resolveTenant } from "~/tenants/resolve.server";
import type { Route } from "./+types/api.address";

/** Resource route: GET /api/address?id=<suggestion id> or ?q=<typed text> → AddressResult (address + wijk), within the tenant's gemeente. */
export async function loader({ request }: Route.LoaderArgs) {
  if (await tooManyLookups(request)) return data<AddressResult>({ status: "error" }, { status: 429, headers: rateLimitedHeaders });
  const gemeentecode = gemeentecodeOf(resolveTenant(request));
  const params = new URL(request.url).searchParams;
  const id = locationIdSchema.safeParse(params.get("id"));
  const q = addressSearchSchema.safeParse(params.get("q") ?? "");
  if (!id.success && !q.success) return data<AddressResult>({ status: "invalid" }, { status: 400 });

  try {
    const result = await lookupAddress(id.success ? { id: id.data } : { q: q.data! }, gemeentecode);
    return data<AddressResult>(result, { headers: { "Cache-Control": "private, max-age=86400" } });
  } catch (error) {
    console.error("Address lookup failed", error);
    return data<AddressResult>({ status: "error" }, { status: 502 });
  }
}
