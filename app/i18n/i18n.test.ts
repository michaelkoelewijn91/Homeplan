import { afterEach, describe, expect, it, vi } from "vitest";

import { defaultTenant } from "~/tenants/default";
import { defineTenant } from "~/tenants/define";
import { localeFromPath, localePath } from "./config";
import { pickLocalized } from "./localized";
import { messages } from "./messages";
import { resolveLocale } from "./resolve.server";

/** Paths of empty strings in a dictionary. Functions are checked by their types only. */
function emptyTexts(value: unknown, path = ""): string[] {
  if (typeof value === "string") return value.trim() ? [] : [path];
  if (Array.isArray(value)) return value.flatMap((v, i) => emptyTexts(v, `${path}[${i}]`));
  if (value && typeof value === "object") return Object.entries(value).flatMap(([k, v]) => emptyTexts(v, path ? `${path}.${k}` : k));
  return [];
}

const request = (path: string) => new Request(`http://localhost${path}`);
const responseStatus = (fn: () => unknown) => {
  try {
    fn();
  } catch (thrown) {
    if (thrown instanceof Response) return thrown.status;
    if (thrown && typeof thrown === "object" && "init" in thrown) return (thrown as { init: { status: number } }).init.status;
    throw thrown;
  }
  return null;
};

describe("messages", () => {
  it.each(Object.entries(messages))("%s has no empty texts", (_locale, dictionary) => {
    expect(emptyTexts(dictionary)).toEqual([]);
  });
});

describe("locale paths", () => {
  it("maps locales to paths and back", () => {
    expect(localePath("nl")).toBe("/");
    expect(localePath("en")).toBe("/en");
    expect(localeFromPath("/en")).toBe("en");
    expect(localeFromPath("/")).toBe("nl");
    expect(localeFromPath("/fr")).toBe("nl");
  });
});

describe("resolveLocale", () => {
  afterEach(() => vi.unstubAllEnvs());
  const dutchOnly = defineTenant({ slug: "x", hosts: [], brand: { name: "X" }, locales: ["nl"] });

  it("uses the path segment", () => {
    expect(resolveLocale(request("/"), undefined, defaultTenant)).toBe("nl");
    expect(resolveLocale(request("/en"), "en", defaultTenant)).toBe("en");
  });

  it("redirects /nl to /, keeping the query", () => {
    try {
      resolveLocale(request("/nl?tenant=x"), "nl", defaultTenant);
      expect.unreachable();
    } catch (thrown) {
      expect(thrown).toBeInstanceOf(Response);
      expect((thrown as Response).headers.get("Location")).toBe("/?tenant=x");
    }
  });

  it("404s on unknown or switched-off locales", () => {
    expect(responseStatus(() => resolveLocale(request("/fr"), "fr", defaultTenant))).toBe(404);
    expect(responseStatus(() => resolveLocale(request("/en"), "en", dutchOnly))).toBe(404);
  });

  it("is forced by LOCALE", () => {
    vi.stubEnv("LOCALE", "en");
    expect(resolveLocale(request("/"), undefined, defaultTenant)).toBe("en");
  });
});

describe("localized tenant text", () => {
  it("falls back to Dutch", () => {
    expect(pickLocalized("Hallo", "en")).toBe("Hallo");
    expect(pickLocalized({ nl: "Hallo" }, "en")).toBe("Hallo");
    expect(pickLocalized({ nl: "Hallo", en: "Hello" }, "en")).toBe("Hello");
    expect(pickLocalized({ nl: "Hallo", en: "Hello" }, "nl")).toBe("Hallo");
  });

  it("never mixes a tenant's Dutch with the default's English", () => {
    const t = defineTenant({ slug: "x", hosts: [], brand: { name: "X" }, copy: { wozHint: { nl: "Eigen tekst" } } });
    expect(t.copy.wozHint).toEqual({ nl: "Eigen tekst" });
    const plain = defineTenant({ slug: "x", hosts: [], brand: { name: "X" }, copy: { wozHint: "Eigen tekst" } });
    expect(plain.copy.wozHint).toBe("Eigen tekst");
  });

  it("requires Dutch in the tenant's locales", () => {
    expect(() => defineTenant({ slug: "x", hosts: [], brand: { name: "X" }, locales: ["en"] })).toThrow(/locales/);
  });
});
