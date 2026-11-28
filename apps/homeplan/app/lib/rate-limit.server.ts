import { isRateLimited } from "@sustainability/pdok";
import { env } from "cloudflare:workers";

/** True when this client made too many /api lookups (binding `API_RATE_LIMITER` in wrangler.jsonc). */
export const tooManyLookups = (request: Request): Promise<boolean> => isRateLimited(request, env.API_RATE_LIMITER);
