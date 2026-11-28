import { env } from "cloudflare:workers";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { createContext, createCookieSessionStorage, redirect, type MiddlewareFunction } from "react-router";

import { resolveTenant } from "~/tenants/resolve.server";
import {
  isApiPath,
  isOpenPath,
  isSameOriginMutation,
  loginTtlSeconds,
  routeUrl,
  pkceChallenge,
  randomToken,
  safeRedirect,
  sessionTtlSeconds,
  validSession,
  type SessionUser,
} from "./auth";

/**
 * Login with Auth0 (authorization code flow + PKCE). Every gemeente has its own Auth0 application and its own Auth0
 * database connection (`AUTH0_CONNECTION`, its user accounts), enabled for that application only: an account of
 * one gemeente does not exist for another's application. Each Worker has its own `AUTH0_CLIENT_ID` (var) and
 * `AUTH0_CLIENT_SECRET` (secret); the ID token must be for that client, and the session is bound to the gemeente.
 */

type AuthConfig = { domain: string; clientId: string; clientSecret: string; connection: string; sessionSecret: string };

/** The logged-in user, set by `authMiddleware` for every loader and action behind it. */
export const userContext = createContext<SessionUser | null>(null);

function authConfig(): AuthConfig | null {
  const {
    AUTH0_DOMAIN: domain,
    AUTH0_CLIENT_ID: clientId,
    AUTH0_CLIENT_SECRET: clientSecret,
    AUTH0_CONNECTION: connection,
    SESSION_SECRET: sessionSecret,
  } = env;
  if (!domain || !clientId || !clientSecret || !connection || !sessionSecret || sessionSecret.length < 32) return null;
  return { domain, clientId, clientSecret, connection, sessionSecret };
}

/** Local development only (`AUTH_DISABLED=1` in `.dev.vars`): `import.meta.env.DEV` is false in every build. */
const authDisabled = () => import.meta.env.DEV && env.AUTH_DISABLED === "1";

// `__Host-` cookies belong to exactly one host name (no Domain, Path=/, Secure): the browser never sends the
// cookie of one gemeente's Ecoscope to another. Plain names in `pnpm dev` (http://localhost).
const secure = !import.meta.env.DEV;
const cookieName = (name: string) => (secure ? `__Host-${name}` : name);

type LoginState = { state: string; nonce: string; verifier: string; redirectTo: string };

const storages = new Map<string, ReturnType<typeof createStorages>>();

function createStorages(secret: string) {
  const cookie = { httpOnly: true, secure, sameSite: "lax" as const, path: "/", secrets: [secret] };
  return {
    session: createCookieSessionStorage<{ user: SessionUser }>({
      cookie: { ...cookie, name: cookieName("ecoscope_session"), maxAge: sessionTtlSeconds },
    }),
    login: createCookieSessionStorage<LoginState>({ cookie: { ...cookie, name: cookieName("ecoscope_login"), maxAge: loginTtlSeconds } }),
  };
}

function storagesFor(config: AuthConfig) {
  let hit = storages.get(config.sessionSecret);
  if (!hit) storages.set(config.sessionSecret, (hit = createStorages(config.sessionSecret)));
  return hit;
}

const jwksByDomain = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

function jwks(domain: string) {
  let hit = jwksByDomain.get(domain);
  if (!hit) jwksByDomain.set(domain, (hit = createRemoteJWKSet(new URL(`https://${domain}/.well-known/jwks.json`))));
  return hit;
}

const nowSeconds = () => Math.floor(Date.now() / 1000);

const notConfigured = () => {
  console.error("Ecoscope login is not configured: set AUTH0_DOMAIN, AUTH0_CLIENT_ID, AUTH0_CONNECTION, AUTH0_CLIENT_SECRET and SESSION_SECRET");
  return new Response("Inloggen is voor deze gemeente nog niet ingesteld.", { status: 503, headers: { "Cache-Control": "no-store" } });
};

/** The valid login of this tenant in the request's session cookie, or null. */
async function currentUser(request: Request, tenant: string, config: AuthConfig): Promise<SessionUser | null> {
  const session = await storagesFor(config).session.getSession(request.headers.get("Cookie"));
  return validSession(session.get("user"), tenant, nowSeconds());
}

/**
 * The auth guard (root `middleware`, so it runs for every page, every `.data` request and every `/api` resource
 * route). Open: only the login page and the Auth0 round trip. No login: pages redirect to `/login`, `/api` answers
 * 401. A login of another gemeente counts as no login. Also refuses cross-origin POSTs (CSRF).
 */
export const authMiddleware: MiddlewareFunction<Response> = async ({ request, context }, next) => {
  if (!isSameOriginMutation(request)) return new Response("Forbidden", { status: 403 });
  const url = routeUrl(new URL(request.url));
  if (authDisabled() || isOpenPath(url.pathname)) return next();

  const tenant = resolveTenant(request);
  const config = authConfig();
  if (!config) return notConfigured();
  const user = await currentUser(request, tenant.slug, config);
  if (!user) {
    if (isApiPath(url.pathname)) {
      return Response.json({ status: "unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
    }
    const back = safeRedirect(url.pathname + url.search);
    throw redirect(back === "/" ? "/login" : `/login?redirectTo=${encodeURIComponent(back)}`);
  }
  context.set(userContext, user);
  return next();
};

/** True when the request already carries a valid login for its tenant (the login page then goes on to `/`). */
export async function isLoggedIn(request: Request): Promise<boolean> {
  if (authDisabled()) return true;
  const config = authConfig();
  return config ? (await currentUser(request, resolveTenant(request).slug, config)) !== null : false;
}

/** "Inloggen": to Auth0's login page for this gemeente's application, with state, nonce and PKCE in a short cookie. */
export async function startLogin(request: Request, redirectTo: string | null): Promise<Response> {
  const config = authConfig();
  if (!config) return notConfigured();
  const login = storagesFor(config).login;
  const session = await login.getSession();
  const state: LoginState = { state: randomToken(), nonce: randomToken(), verifier: randomToken(), redirectTo: safeRedirect(redirectTo) };
  for (const [key, value] of Object.entries(state)) session.set(key as keyof LoginState, value);

  const authorize = new URL(`https://${config.domain}/authorize`);
  authorize.search = new URLSearchParams({
    response_type: "code",
    client_id: config.clientId,
    // Straight to this gemeente's database (no connection picker). Auth0 refuses a connection that is not enabled
    // for this application, so changing it in the URL gets nobody in.
    connection: config.connection,
    redirect_uri: `${new URL(request.url).origin}/auth/callback`,
    scope: "openid profile email",
    state: state.state,
    nonce: state.nonce,
    code_challenge: await pkceChallenge(state.verifier),
    code_challenge_method: "S256",
  }).toString();
  return redirect(authorize.toString(), { headers: { "Set-Cookie": await login.commitSession(session) } });
}

type LoginFailure = "denied" | "expired" | "failed";

/** The callback from Auth0: checks the state, swaps the code for an ID token, verifies it and starts the session. */
export async function finishLogin(request: Request): Promise<Response> {
  const config = authConfig();
  if (!config) return notConfigured();
  const { login, session: sessions } = storagesFor(config);
  const loginSession = await login.getSession(request.headers.get("Cookie"));
  const clearLogin = await login.destroySession(loginSession);
  const fail = (reason: LoginFailure) => redirect(`/login?error=${reason}`, { headers: { "Set-Cookie": clearLogin } });

  const url = new URL(request.url);
  const error = url.searchParams.get("error");
  if (error) {
    console.warn("Auth0 login refused", error, url.searchParams.get("error_description"));
    return fail(error === "access_denied" ? "denied" : "failed");
  }
  const code = url.searchParams.get("code");
  const state = loginSession.get("state");
  if (!code || !state || url.searchParams.get("state") !== state) return fail("expired");

  const tenant = resolveTenant(request);
  let claims: Record<string, unknown>;
  try {
    const response = await fetch(`https://${config.domain}/oauth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        client_id: config.clientId,
        client_secret: config.clientSecret,
        code,
        redirect_uri: `${url.origin}/auth/callback`,
        code_verifier: loginSession.get("verifier") ?? "",
      }),
    });
    if (!response.ok) throw new Error(`Token endpoint answered HTTP ${response.status}`);
    const { id_token: idToken } = (await response.json()) as { id_token?: string };
    if (!idToken) throw new Error("No id_token in the token response");
    ({ payload: claims } = await jwtVerify(idToken, jwks(config.domain), {
      issuer: `https://${config.domain}/`,
      audience: config.clientId,
      algorithms: ["RS256"],
    }));
  } catch (error) {
    console.error("Auth0 login failed", error);
    return fail("failed");
  }
  if (claims.nonce !== loginSession.get("nonce")) return fail("expired");
  if (typeof claims.sub !== "string") return fail("failed");

  const session = await sessions.getSession();
  session.set("user", {
    sub: claims.sub,
    name: typeof claims.name === "string" ? claims.name : "",
    email: typeof claims.email === "string" ? claims.email : "",
    tenant: tenant.slug,
    expiresAt: nowSeconds() + sessionTtlSeconds,
  });
  const headers = new Headers();
  headers.append("Set-Cookie", clearLogin);
  headers.append("Set-Cookie", await sessions.commitSession(session));
  return redirect(safeRedirect(loginSession.get("redirectTo")), { headers });
}

/** "Uitloggen": ends the Ecoscope session and the Auth0 session, back to the login page. */
export async function logout(request: Request): Promise<Response> {
  const config = authConfig();
  if (!config) return redirect("/login");
  const { session: sessions } = storagesFor(config);
  const cleared = await sessions.destroySession(await sessions.getSession(request.headers.get("Cookie")));
  const end = new URL(`https://${config.domain}/v2/logout`);
  end.search = new URLSearchParams({ client_id: config.clientId, returnTo: `${new URL(request.url).origin}/login` }).toString();
  return redirect(end.toString(), { headers: { "Set-Cookie": cleared } });
}
