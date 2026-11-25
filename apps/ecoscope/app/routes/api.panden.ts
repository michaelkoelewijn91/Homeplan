import { data } from "react-router";

import { cellSchema, type PandenResult } from "~/lib/panden";
import { pandenIn } from "~/lib/panden.server";
import type { Route } from "./+types/api.panden";

/** Resource route: GET /api/panden?cell=x,y → PandenResult (the woningen in one grid cell, see `~/lib/panden`). */
export async function loader({ request }: Route.LoaderArgs) {
  const cell = cellSchema.safeParse(new URL(request.url).searchParams.get("cell") ?? "");
  if (!cell.success) return data<PandenResult>({ status: "invalid" }, { status: 400 });

  try {
    const panden = await pandenIn(cell.data);
    return data<PandenResult>({ status: "ok", panden }, { headers: { "Cache-Control": "public, max-age=86400" } });
  } catch (error) {
    console.error("Panden lookup failed", cell.data, error);
    return data<PandenResult>({ status: "error" }, { status: 502 });
  }
}
