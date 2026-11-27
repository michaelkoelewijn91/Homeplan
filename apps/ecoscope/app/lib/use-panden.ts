import { useEffect, useState } from "react";

import type { AddressResult } from "./address-lookup";
import { pandenPath, type Pand, type PandenResult } from "./panden";

type Found = Extract<AddressResult, { status: "found" }>;

/** The woningen of a search: loading, loaded (`panden`, maybe empty) or failed. Null without a search. */
export type PandenState = { status: "loading" } | { status: "ok"; panden: Pand[] } | { status: "error" } | null;

/**
 * Loads the woningen of the found address or postcode once per search (`/api/panden`), for the map and the overzicht
 * alike, so switching between them loads nothing again.
 */
export function usePanden(found: Found | null, slug: string): PandenState {
  const [loaded, setLoaded] = useState<{ found: Found; state: Exclude<PandenState, null> } | null>(null);

  useEffect(() => {
    if (!found) return;
    const controller = new AbortController();
    fetch(pandenPath(found.id, slug), { signal: controller.signal })
      .then(async (response) => {
        const result = (await response.json()) as PandenResult;
        if (result.status !== "ok") throw new Error(`Panden: ${result.status}`);
        setLoaded({ found, state: { status: "ok", panden: result.panden } });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.warn(error);
        setLoaded({ found, state: { status: "error" } });
      });
    return () => controller.abort();
  }, [found, slug]);

  if (!found) return null;
  return loaded?.found === found ? loaded.state : { status: "loading" };
}
