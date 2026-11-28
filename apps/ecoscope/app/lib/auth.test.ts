import { describe, expect, it } from "vitest";

import { isApiPath, isOpenPath, isSameOriginMutation, loginError, pkceChallenge, randomToken, routeUrl, safeRedirect, validSession } from "./auth";

const user = { sub: "auth0|1", name: "Ann", email: "ann@waddinxveen.nl", tenant: "waddinxveen", expiresAt: 2_000 };

describe("validSession", () => {
  it("accepts a login of this gemeente before it expires", () => {
    expect(validSession(user, "waddinxveen", 1_000)).toEqual(user);
  });

  it("refuses a login of another gemeente", () => {
    expect(validSession(user, "zoeterwoude", 1_000)).toBeNull();
  });

  it("refuses an expired or incomplete login", () => {
    expect(validSession(user, "waddinxveen", 2_000)).toBeNull();
    expect(validSession({ ...user, sub: "" }, "waddinxveen", 1_000)).toBeNull();
    expect(validSession({ sub: "x", tenant: "waddinxveen" }, "waddinxveen", 1_000)).toBeNull();
    expect(validSession(undefined, "waddinxveen", 1_000)).toBeNull();
  });
});

describe("safeRedirect", () => {
  it.each([
    ["/overzicht?tenant=waddinxveen", "/overzicht?tenant=waddinxveen"],
    ["/", "/"],
    [null, "/"],
    ["", "/"],
    ["https://evil.example/", "/"],
    ["//evil.example/", "/"],
    ["/\\evil.example", "/"],
    ["overzicht", "/"],
    ["/login", "/"],
    ["/auth/callback?code=1", "/"],
  ])("%s → %s", (target, expected) => {
    expect(safeRedirect(target)).toBe(expected);
  });
});

describe("paths", () => {
  it("leaves only the login round trip open", () => {
    expect(["/login", "/auth/callback", "/logout"].every(isOpenPath)).toBe(true);
    expect(["/", "/overzicht", "/api/panden", "/login/x", "/loginx"].some(isOpenPath)).toBe(false);
  });

  it("knows the /api routes", () => {
    expect(isApiPath("/api/panden")).toBe(true);
    expect(isApiPath("/api")).toBe(true);
    expect(isApiPath("/apix")).toBe(false);
    expect(isApiPath("/overzicht")).toBe(false);
  });
});

describe("isSameOriginMutation", () => {
  const post = (origin?: string) =>
    new Request("https://ecoscope-waddinxveen.example.dev/logout", { method: "POST", headers: origin ? { origin } : {} });

  it("lets reads through", () => {
    expect(isSameOriginMutation(new Request("https://a.example/", { headers: { origin: "https://b.example" } }))).toBe(true);
  });

  it("accepts a POST from the same origin only", () => {
    expect(isSameOriginMutation(post("https://ecoscope-waddinxveen.example.dev"))).toBe(true);
    expect(isSameOriginMutation(post("https://ecoscope-zoeterwoude.example.dev"))).toBe(false);
    expect(isSameOriginMutation(post())).toBe(false);
  });
});

describe("tokens", () => {
  it("makes URL-safe random tokens", () => {
    const token = randomToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(randomToken()).not.toBe(token);
  });

  it("computes the PKCE S256 challenge (RFC 7636 appendix B)", async () => {
    expect(await pkceChallenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")).toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
  });
});

describe("loginError", () => {
  it("maps the callback's codes to a message", () => {
    expect(loginError(null)).toBeNull();
    expect(loginError("denied")).toContain("geen toegang");
    expect(loginError("whatever")).toBe(loginError("failed"));
  });
});

describe("routeUrl", () => {
  const of = (url: string) => routeUrl(new URL(url, "https://ecoscope.example.dev"));

  it("maps data requests of client-side navigations to their route", () => {
    expect(of("/overzicht.data?_routes=routes%2Foverzicht&tenant=waddinxveen")).toEqual({ pathname: "/overzicht", search: "?tenant=waddinxveen" });
    expect(of("/_root.data")).toEqual({ pathname: "/", search: "" });
    expect(of("/login.data")).toEqual({ pathname: "/login", search: "" });
  });

  it("leaves document and /api requests alone", () => {
    expect(of("/overzicht?tenant=x")).toEqual({ pathname: "/overzicht", search: "?tenant=x" });
    expect(of("/api/panden?scope=a")).toEqual({ pathname: "/api/panden", search: "?scope=a" });
  });
});
