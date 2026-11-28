import { env } from "cloudflare:workers";
import { exportJWK, generateKeyPair, SignJWT, type JWK } from "jose";
import { RouterContextProvider } from "react-router";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { authMiddleware, finishLogin, startLogin, userContext } from "./auth.server";

const origin = "https://ecoscope-waddinxveen.example.dev";
const domain = "tenant.eu.auth0.com";
const clientId = "client-waddinxveen";
let privateKey: CryptoKey;
let jwk: JWK;
let claims: Record<string, unknown>;
let audience: string;

beforeAll(async () => {
  ({ privateKey, publicKey: jwk } = await generateKeyPair("RS256").then(async (keys) => ({ ...keys, publicKey: await exportJWK(keys.publicKey) })));
  jwk = { ...jwk, kid: "k1", alg: "RS256", use: "sig" };
});

beforeEach(() => {
  process.env.TENANT = "waddinxveen";
  Object.assign(env, { AUTH0_DOMAIN: domain, AUTH0_CLIENT_ID: clientId, AUTH0_CLIENT_SECRET: "secret", AUTH0_CONNECTION: "ecoscope-waddinxveen", SESSION_SECRET: "s".repeat(32) });
  claims = { name: "Ann", email: "ann@waddinxveen.nl" };
  audience = clientId;
  // Auth0: its JWKS and the token endpoint, which answers with an ID token carrying `claims` and the nonce of the login.
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url === `https://${domain}/.well-known/jwks.json`) return Response.json({ keys: [jwk] });
    if (url === `https://${domain}/oauth/token`) {
      expect(new URLSearchParams(String(init?.body)).get("client_secret")).toBe("secret");
      const idToken = await new SignJWT({ ...claims, nonce: pendingNonce })
        .setProtectedHeader({ alg: "RS256", kid: "k1" })
        .setIssuer(`https://${domain}/`)
        .setAudience(audience)
        .setSubject("auth0|ann")
        .setIssuedAt()
        .setExpirationTime("1h")
        .sign(privateKey);
      return Response.json({ id_token: idToken });
    }
    throw new Error(`Unexpected fetch ${url}`);
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.TENANT;
});

let pendingNonce = "";

/** "Inloggen" and Auth0's redirect back: the callback response. */
async function loginRoundTrip(state?: string) {
  const start = await startLogin(new Request(`${origin}/login`, { method: "POST" }), "/overzicht");
  const authorize = new URL(start.headers.get("Location")!);
  expect(authorize.origin).toBe(`https://${domain}`);
  expect(authorize.searchParams.get("client_id")).toBe(clientId);
  expect(authorize.searchParams.get("connection")).toBe("ecoscope-waddinxveen");
  expect(authorize.searchParams.get("redirect_uri")).toBe(`${origin}/auth/callback`);
  pendingNonce = authorize.searchParams.get("nonce")!;
  const cookie = start.headers.get("Set-Cookie")!.split(";")[0];
  const callback = `${origin}/auth/callback?code=abc&state=${state ?? authorize.searchParams.get("state")}`;
  return finishLogin(new Request(callback, { headers: { Cookie: cookie } }));
}

const sessionCookie = (response: Response) =>
  response.headers.getSetCookie().find((cookie) => /^(__Host-)?ecoscope_session=[^;]/.test(cookie))?.split(";")[0];

async function guard(path: string, cookie?: string) {
  const context = new RouterContextProvider();
  const next = vi.fn(async () => new Response("ok"));
  const request = new Request(`${origin}${path}`, { headers: cookie ? { Cookie: cookie } : {} });
  try {
    const response = await authMiddleware({ request, context, params: {}, url: new URL(request.url), pattern: "/" } as never, next);
    return { response: response as Response, next, context };
  } catch (thrown) {
    return { response: thrown as Response, next, context };
  }
}

describe("login round trip", () => {
  it("logs in a user of this gemeente and lets the guard through", async () => {
    const callback = await loginRoundTrip();
    expect(callback.status).toBe(302);
    expect(callback.headers.get("Location")).toBe("/overzicht");
    const cookie = sessionCookie(callback);
    expect(cookie).toBeDefined();

    const { response, next, context } = await guard("/overzicht", cookie);
    expect(await response.text()).toBe("ok");
    expect(next).toHaveBeenCalled();
    expect(context.get(userContext)).toMatchObject({ sub: "auth0|ann", tenant: "waddinxveen", email: "ann@waddinxveen.nl" });
  });

  it("refuses an ID token for another gemeente's application", async () => {
    audience = "client-zoeterwoude";
    const callback = await loginRoundTrip();
    expect(callback.headers.get("Location")).toBe("/login?error=failed");
    expect(sessionCookie(callback)).toBeUndefined();
  });

  it("shows Auth0's refusal (e.g. an account of another gemeente's database)", async () => {
    const callback = await finishLogin(new Request(`${origin}/auth/callback?error=access_denied&state=x`));
    expect(callback.headers.get("Location")).toBe("/login?error=denied");
  });

  it("refuses a callback with another state", async () => {
    expect((await loginRoundTrip("forged")).headers.get("Location")).toBe("/login?error=expired");
  });

  it("does not accept the session of one gemeente in another", async () => {
    const cookie = sessionCookie(await loginRoundTrip());
    process.env.TENANT = "zoeterwoude";
    const { response, next } = await guard("/", cookie);
    expect(next).not.toHaveBeenCalled();
    expect(response.headers.get("Location")).toBe("/login");
  });
});

describe("authMiddleware without a login", () => {
  it("sends pages to the login page, keeping where you were", async () => {
    expect((await guard("/overzicht?x=1")).response.headers.get("Location")).toBe("/login?redirectTo=%2Foverzicht%3Fx%3D1");
  });

  it("answers 401 on /api", async () => {
    const { response, next } = await guard("/api/panden?scope=x");
    expect(response.status).toBe(401);
    expect(next).not.toHaveBeenCalled();
  });

  it("leaves the login page open", async () => {
    expect((await guard("/login")).next).toHaveBeenCalled();
  });

  it("refuses a forged session cookie", async () => {
    const { next } = await guard("/", "ecoscope_session=eyJ1c2VyIjp7fX0%3D.forged; __Host-ecoscope_session=eyJ1c2VyIjp7fX0%3D.forged");
    expect(next).not.toHaveBeenCalled();
  });

  it("fails closed when the login is not configured", async () => {
    Object.assign(env, { AUTH0_CLIENT_SECRET: "" });
    const { response, next } = await guard("/");
    expect(response.status).toBe(503);
    expect(next).not.toHaveBeenCalled();
  });
});
