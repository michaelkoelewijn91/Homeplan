/**
 * A lookup cache in two layers: a small in-memory map per isolate (also merges concurrent misses into one call), and
 * the Workers Cache API (`caches.default`, shared by every isolate in a Cloudflare data centre). The Cache API only
 * works on a custom domain; on workers.dev, in dev and in tests its calls do nothing and the memory layer remains.
 * Values must survive JSON.
 */
export type Cached<T> = (key: string, compute: () => Promise<T>) => Promise<T>;

type CacheOptions<T> = {
  /** How long a value stays fresh, in seconds. */
  ttl: number;
  /** Most values kept in memory (oldest out first). */
  limit?: number;
  /** False: return the value without caching it (e.g. a partial answer after a failed sub-call). */
  keep?: (value: T) => boolean;
};

/** `caches.default` on Workers; undefined in Node (tests) or when the runtime has none. */
function edgeCache(): Cache | undefined {
  return (globalThis as { caches?: { default?: Cache } }).caches?.default;
}

/** A cache named `name`: the name keeps each lookup's keys apart in the shared Cache API. */
export function createCache<T>(name: string, { ttl, limit = 500, keep = () => true }: CacheOptions<T>): Cached<T> {
  const memory = new Map<string, { at: number; value: Promise<T> }>();
  const remember = (key: string, value: Promise<T>) => {
    memory.delete(key);
    if (memory.size >= limit) memory.delete(memory.keys().next().value!);
    memory.set(key, { at: Date.now(), value });
  };

  async function load(key: string, compute: () => Promise<T>): Promise<T> {
    const edge = edgeCache();
    const url = `https://cache.internal/${name}/${encodeURIComponent(key)}`;
    if (edge) {
      try {
        const hit = await edge.match(url);
        if (hit) return (await hit.json()) as T;
      } catch (error) {
        console.warn(`Cache read ${name} failed`, error);
      }
    }
    const value = await compute();
    if (edge && keep(value)) {
      try {
        const body = JSON.stringify(value);
        await edge.put(
          url,
          new Response(body, {
            headers: {
              "Content-Type": "application/json",
              "Cache-Control": `max-age=${ttl}`,
            },
          }),
        );
      } catch (error) {
        console.warn(`Cache write ${name} failed`, error);
      }
    }
    return value;
  }

  return async (key, compute) => {
    const hit = memory.get(key);
    if (hit && Date.now() - hit.at < ttl * 1000) return hit.value;
    const value = load(key, compute);
    remember(key, value);
    try {
      const result = await value;
      if (!keep(result)) memory.delete(key);
      return result;
    } catch (error) {
      // Never keep a failure: the next call tries again.
      if (memory.get(key)?.value === value) memory.delete(key);
      throw error;
    }
  };
}
