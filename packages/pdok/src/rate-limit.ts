/** The Workers Rate Limiting binding (`ratelimits` in wrangler.jsonc), as far as used here. */
export type RateLimiter = {
  limit(options: { key: string }): Promise<{ success: boolean }>;
};

/**
 * True when the client (by IP) made too many lookup calls. The limit is per Cloudflare data centre and approximate:
 * enough against scripted abuse of the open lookups, not an exact quota. Without a binding (tests) or a client IP
 * nothing is limited, and a failing limiter never blocks.
 */
export async function isRateLimited(request: Request, limiter: RateLimiter | undefined): Promise<boolean> {
  const ip = request.headers.get("cf-connecting-ip");
  if (!limiter || !ip) return false;
  try {
    return !(await limiter.limit({ key: ip })).success;
  } catch (error) {
    console.warn("Rate limit check failed", error);
    return false;
  }
}

/** Headers for a rate-limited (429) answer. */
export const rateLimitedHeaders = {
  "Retry-After": "60",
  "Cache-Control": "no-store",
};
