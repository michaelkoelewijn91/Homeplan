import { env } from "cloudflare:workers";

import { labelsKey, type LabelsByPand } from "./energielabel";

/** KV changes once a month (`pnpm energielabels`); an hour per isolate keeps reads rare without going stale for long. */
const cacheTtlMs = 60 * 60 * 1000;
const cache = new Map<string, { at: number; labels: LabelsByPand }>();

/**
 * The registered energielabels of a tenant's gemeente, per BAG pand id (KV `labels:<slug>`). Never rejects: without
 * them every pand gets an estimated label.
 */
export async function labelsFor(slug: string): Promise<LabelsByPand> {
  const hit = cache.get(slug);
  if (hit && Date.now() - hit.at < cacheTtlMs) return hit.labels;
  try {
    const labels = (await env.ENERGIELABELS.get<LabelsByPand>(labelsKey(slug), { type: "json", cacheTtl: 3600 })) ?? {};
    cache.set(slug, { at: Date.now(), labels });
    return labels;
  } catch (error) {
    console.warn(`Energielabels for ${slug} failed`, error);
    return {};
  }
}
