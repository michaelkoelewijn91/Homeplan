/**
 * Login for Ecoscope (Auth0, one application per gemeente). Pure helpers, no Worker imports, so they are unit
 * tested; the request handling is in `auth.server.ts`. See "Login (Auth0)" in the Ecoscope README.
 */

/** ID-token claim the Auth0 Action "Ecoscope tenant check" sets (`auth0/tenant-check.js`): the user's gemeente. */
export const tenantClaim = "https://ecoscope.homeplan/tenant";

/** Absolute lifetime of a login: after this you log in again, also when active. */
export const sessionTtlSeconds = 8 * 60 * 60;

/** Lifetime of the state cookie between "Inloggen" and the callback from Auth0. */
export const loginTtlSeconds = 10 * 60;

/**
 * The route path of a request: a client-side navigation fetches `/overzicht.data` (`/_root.data` for `/`) with a
 * `_routes` param, which the middleware sees as such. Used for the open paths and the redirect after login.
 */
export function routeUrl(url: URL): { pathname: string; search: string } {
  let pathname = url.pathname.endsWith(".data") ? url.pathname.slice(0, -".data".length) : url.pathname;
  if (pathname === "/_root" || pathname === "") pathname = "/";
  const params = new URLSearchParams(url.search);
  params.delete("_routes");
  const search = params.toString();
  return { pathname, search: search ? `?${search}` : "" };
}

/** Paths reachable without a login: the login page and the two steps of the Auth0 round trip. */
const openPaths = new Set(["/login", "/auth/callback", "/logout"]);

export const isOpenPath = (pathname: string) => openPaths.has(pathname);

/** The `/api` resource routes answer 401 JSON instead of a redirect to the login page. */
export const isApiPath = (pathname: string) => pathname === "/api" || pathname.startsWith("/api/");

/** Who is logged in, as kept in the session cookie. */
export type SessionUser = {
  sub: string;
  name: string;
  email: string;
  /** Slug of the gemeente this login is for. */
  tenant: string;
  /** Unix time (s) after which the login is no longer valid. */
  expiresAt: number;
};

/** The user as shown in the UI (root loader). */
export type ViewUser = Pick<SessionUser, "name" | "email">;

/** A valid login for this tenant at `now` (unix seconds), else null. */
export function validSession(user: Partial<SessionUser> | undefined, tenant: string, now: number): SessionUser | null {
  if (!user?.sub || !user.tenant || typeof user.expiresAt !== "number") return null;
  if (user.tenant !== tenant || user.expiresAt <= now) return null;
  return { sub: user.sub, name: user.name ?? "", email: user.email ?? "", tenant: user.tenant, expiresAt: user.expiresAt };
}

/**
 * Only same-site paths after login (`/overzicht?tenant=…`), never `//evil.example` or `https://…`: no open redirect.
 * Anything else, and the login routes themselves, give `/`.
 */
export function safeRedirect(target: string | null | undefined): string {
  if (!target || !target.startsWith("/") || target.startsWith("//") || target.startsWith("/\\")) return "/";
  try {
    const url = new URL(target, "https://ecoscope.invalid");
    if (url.origin !== "https://ecoscope.invalid" || isOpenPath(url.pathname)) return "/";
    return url.pathname + url.search;
  } catch {
    return "/";
  }
}

/** CSRF: a request that changes something (POST, …) must come from a page of this same origin. */
export function isSameOriginMutation(request: Request): boolean {
  if (request.method === "GET" || request.method === "HEAD") return true;
  const origin = request.headers.get("origin");
  return origin !== null && origin === new URL(request.url).origin;
}

const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/** A random URL-safe string (state, nonce, PKCE verifier) of `bytes` random bytes. */
export function randomToken(bytes = 32): string {
  return base64url(crypto.getRandomValues(new Uint8Array(bytes)));
}

/** PKCE S256 challenge of a verifier (RFC 7636). */
export async function pkceChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return base64url(new Uint8Array(digest));
}

/** Messages on the login page, by `?error=` (set by the callback). Unknown codes give the general one. */
export const loginErrors = {
  denied: "Dit account heeft geen toegang tot de Ecoscope van deze gemeente.",
  expired: "Het inloggen duurde te lang of is onderbroken. Probeer het opnieuw.",
  failed: "Inloggen lukt nu niet. Probeer het later opnieuw.",
} as const;

export function loginError(code: string | null): string | null {
  if (!code) return null;
  return code in loginErrors ? loginErrors[code as keyof typeof loginErrors] : loginErrors.failed;
}
