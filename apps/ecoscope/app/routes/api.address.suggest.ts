import { data } from "react-router";

import { addressSearchSchema, type SuggestResult } from "~/lib/address-lookup";
import { suggestAddresses } from "~/lib/address-lookup.server";
import type { Route } from "./+types/api.address.suggest";

/** Resource route: GET /api/address/suggest?q=<typed text> → SuggestResult (addresses and postcodes, best first). */
export async function loader({ request }: Route.LoaderArgs) {
  const q = addressSearchSchema.safeParse(new URL(request.url).searchParams.get("q") ?? "");
  if (!q.success) return data<SuggestResult>({ status: "ok", suggestions: [] });

  try {
    const suggestions = await suggestAddresses(q.data);
    return data<SuggestResult>({ status: "ok", suggestions }, { headers: { "Cache-Control": "public, max-age=3600" } });
  } catch (error) {
    console.error("Address suggest failed", error);
    return data<SuggestResult>({ status: "error" }, { status: 502 });
  }
}
