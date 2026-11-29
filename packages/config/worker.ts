/** Response header with the app version (package.json, set by Changesets), on every Worker and static asset response. */
export const APP_VERSION_HEADER = "x-app-version";

/**
 * Returns the response with `x-app-version` set. Copies the response first, because some responses
 * (e.g. `Response.redirect`, or a `fetch` result passed through) have immutable headers.
 */
export function withAppVersion(response: Response, version: string): Response {
  const result = new Response(response.body, response);
  result.headers.set(APP_VERSION_HEADER, version);
  return result;
}

