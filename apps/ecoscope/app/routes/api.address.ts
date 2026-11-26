import { data } from "react-router";

import { addressSearchSchema, locationIdSchema, type AddressResult } from "~/lib/address-lookup";
import { lookupAddress } from "~/lib/address-lookup.server";
import type { Route } from "./+types/api.address";

/** Resource route: GET /api/address?id=<suggestion id> or ?q=<typed text> → AddressResult (address + wijk). */
export async function loader({ request }: Route.LoaderArgs) {
  const params = new URL(request.url).searchParams;
  const id = locationIdSchema.safeParse(params.get("id"));
  const q = addressSearchSchema.safeParse(params.get("q") ?? "");
  if (!id.success && !q.success) return data<AddressResult>({ status: "invalid" }, { status: 400 });

  try {
    const result = await lookupAddress(id.success ? { id: id.data } : { q: q.data! });
    return data<AddressResult>(result, { headers: { "Cache-Control": "public, max-age=86400" } });
  } catch (error) {
    console.error("Address lookup failed", error);
    return data<AddressResult>({ status: "error" }, { status: 502 });
  }
}
