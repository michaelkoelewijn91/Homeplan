import { homePlanSchema } from "@sustainability/model";
import { rateLimitedHeaders } from "@sustainability/pdok";
import { data } from "react-router";

import type { AddressResult } from "~/lib/address-lookup";
import { lookupAddress } from "~/lib/address-lookup.server";
import { tooManyLookups } from "~/lib/rate-limit.server";
import type { Route } from "./+types/api.address";

const querySchema = homePlanSchema.pick({ postcode: true, houseNumber: true, houseNumberAddition: true });

/** Resource route: GET /api/address?postcode=&houseNumber=&houseNumberAddition= → AddressResult. */
export async function loader({ request }: Route.LoaderArgs) {
  if (await tooManyLookups(request)) return data<AddressResult>({ status: "error" }, { status: 429, headers: rateLimitedHeaders });
  const params = new URL(request.url).searchParams;
  const query = querySchema.safeParse({
    postcode: params.get("postcode") ?? "",
    houseNumber: params.get("houseNumber") ?? "",
    houseNumberAddition: params.get("houseNumberAddition") ?? "",
  });
  if (!query.success) return data<AddressResult>({ status: "invalid" }, { status: 400 });

  try {
    const result = await lookupAddress(query.data);
    return data<AddressResult>(result, { headers: { "Cache-Control": "public, max-age=86400" } });
  } catch (error) {
    console.error("Address lookup failed", error);
    return data<AddressResult>({ status: "error" }, { status: 502 });
  }
}
